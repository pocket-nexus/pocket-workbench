/* The application of the generic runtime: the bundle in the `app` partition,
 * mapped and read in place. Without one that can run, the application built
 * into the program (firmware/waiting) says why. */
#include "driver/gpio.h"
#include "esp_app_desc.h"
#include "esp_attr.h"
#include "esp_log.h"
#include "esp_partition.h"
#include "esp_system.h"
#include "pocket/guest_idf.h"
#include "pocket/package_facts.h"
#include "pocket_app/app.h"
#include "workbench_slot.h"
#include <inttypes.h>
#include <string.h>

static const char *TAG = "workbench";

/* contracts/spec/bundle.ts */
#define BUNDLE_MAGIC 0x44424b50U
#define BUNDLE_HEADER 64U
#define BUNDLE_SECTION 16U
#define BUNDLE_FOOTER 8U
#define BUNDLE_SECTIONS_MAX 64U

#define APP_NAME_MAX 64U

/* Survives a panic, not a loss of power: the low half of the hash of the
 * bundle whose start has not ended yet, and how often it was tried. */
static RTC_NOINIT_ATTR struct {
  uint32_t mark, hash, tries;
} starting;
#define STARTING_MARK 0x57425354U
#define STARTS_MAX 2U

static const char *reason = "";

const pocket_app_image *__real_pocket_app_embedded(void);
const pocket_app_image *__wrap_pocket_app_embedded(void);
esp_err_t __real_pocket_app_start(const pocket_app_config *config,
                                  pocket_app **out);
esp_err_t __wrap_pocket_app_start(const pocket_app_config *config,
                                  pocket_app **out);

/* The bytes the bundle's header and section table claim, 0 without a bundle. */
static size_t bundle_size(const esp_partition_t *slot) {
  uint32_t header[4], last[4];
  if (esp_partition_read(slot, 0, header, sizeof(header)) != ESP_OK ||
      header[0] != BUNDLE_MAGIC || header[3] == 0 ||
      header[3] > BUNDLE_SECTIONS_MAX ||
      esp_partition_read(slot, BUNDLE_HEADER + (header[3] - 1) * BUNDLE_SECTION,
                         last, sizeof(last)) != ESP_OK)
    return 0;
  const uint64_t end =
      (((uint64_t)last[2] + last[3] + 15U) & ~15ULL) + BUNDLE_FOOTER;
  return end > slot->size ? 0 : (size_t)end;
}

static const char *open_failure(int32_t code) {
  switch (code) {
  case POCKET_PACKAGE_OPEN_TRUNCATED:
  case POCKET_PACKAGE_OPEN_BAD_MAGIC:
  case POCKET_PACKAGE_OPEN_HASH_MISMATCH:
  case POCKET_PACKAGE_OPEN_BAD_LAYOUT:
    return "damaged";
  default:
    return "other";
  }
}

const pocket_app_image *__wrap_pocket_app_embedded(void) {
  static pocket_app_image image;
  static char name[APP_NAME_MAX];
  if (image.struct_size)
    return &image;
  image = *__real_pocket_app_embedded();
  ESP_LOGI(TAG, "runtime %s %.12s", esp_app_get_description()->project_name,
           esp_app_get_elf_sha256_str());

  const esp_partition_t *slot =
      esp_partition_find_first((esp_partition_type_t)0x40,
                               (esp_partition_subtype_t)0x00, "app");
  const size_t size = slot ? bundle_size(slot) : 0;
  if (!size) {
    reason = "empty";
    ESP_LOGW(TAG, "slot: no app");
    return &image;
  }
  const void *data = NULL;
  esp_partition_mmap_handle_t map;
  const esp_err_t err = esp_partition_mmap(slot, 0, size,
                                           ESP_PARTITION_MMAP_DATA, &data, &map);
  if (err != ESP_OK) {
    reason = "other";
    ESP_LOGE(TAG, "slot: cannot map %u bytes: %s", (unsigned)size,
             esp_err_to_name(err));
    return &image;
  }
  pocket_idf_package_facts facts = {.struct_size = sizeof(facts)};
  const int32_t code = pocket_idf_package_open(
      data, size, image.facts, image.host_abi, image.profile_hash, &facts);
  if (code != POCKET_PACKAGE_OPEN_OK) {
    reason = open_failure(code);
    ESP_LOGE(TAG, "slot: %s bundle, code %" PRId32, reason, code);
    esp_partition_munmap(map);
    return &image;
  }

  const esp_reset_reason_t reset = esp_reset_reason();
  const bool crashed = reset == ESP_RST_PANIC || reset == ESP_RST_INT_WDT ||
                       reset == ESP_RST_TASK_WDT || reset == ESP_RST_WDT;
  const uint32_t hash = (uint32_t)facts.package_hash;
  if (!crashed || starting.mark != STARTING_MARK || starting.hash != hash) {
    starting.mark = STARTING_MARK;
    starting.hash = hash;
    starting.tries = 0;
  }
  if (starting.tries >= STARTS_MAX) {
    reason = "failed";
    starting.mark = 0;
    ESP_LOGE(TAG, "slot: the app stopped the board %u times while it started",
             STARTS_MAX);
    esp_partition_munmap(map);
    return &image;
  }
  starting.tries++;

  const size_t length = facts.app_id_length < sizeof(name) - 1
                            ? facts.app_id_length
                            : sizeof(name) - 1;
  memcpy(name, facts.app_id, length);
  image.name = name;
  image.bundle = data;
  image.bundle_size = size;
  image.logical_width = facts.view_width;
  image.logical_height = facts.view_height;
  ESP_LOGI(TAG, "slot: %s, %u bytes at 0x%" PRIx32 ", hash %08" PRIx32, name,
           (unsigned)size, slot->address, hash);
  return &image;
}

/* The page's script holds the whole framework, and QuickJS keeps the source of
 * every function: it needs more memory than an app that `pocket build`
 * bundles, for which the boards set their limits. */
esp_err_t __wrap_pocket_app_start(const pocket_app_config *config,
                                  pocket_app **out) {
  pocket_app_config own = *config;
  const size_t least = CONFIG_WORKBENCH_JS_HEAP;
  if (least > own.js_heap_limit)
    own.js_heap_limit = least;
  const esp_err_t err = __real_pocket_app_start(&own, out);
  if (err == ESP_OK)
    starting.mark = 0;
  return err;
}

/* Read by firmware/waiting only. */
void workbench_on_guest_ready(void *context, struct JSContext *js) {
  (void)context;
  if (!*reason)
    return;
  JSValue global = JS_GetGlobalObject(js);
  JS_SetPropertyStr(js, global, "__slot", JS_NewString(js, reason));
  JS_FreeValue(js, global);
}

static bool held(int pin) {
  return pin >= 0 && gpio_get_level((gpio_num_t)pin) == 0;
}

/* The board support component has configured the pins. */
uint32_t workbench_buttons(void *context) {
  (void)context;
  return (held(CONFIG_WORKBENCH_KEY_A) ? POCKET_BTN_CIRCLE : 0U) |
         (held(CONFIG_WORKBENCH_KEY_B) ? POCKET_BTN_CROSS : 0U);
}
