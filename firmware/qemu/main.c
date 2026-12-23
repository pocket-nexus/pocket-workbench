/* The generic runtime without a board, for tools/firmware-qemu.ts: the screen
 * is memory, and the picture goes to the console. The limits are those of the
 * StickS3 (@pocketjs/targets, targets/m5stack-sticks3/host/main.c). */
#include "esp_heap_caps.h"
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "pocket_app/app.h"
#include "pocket_modules_gen.h"
#include <inttypes.h>
#include <stdio.h>
#include <string.h>

#define WIDTH 135U
#define HEIGHT 240U
#define STRIDE (WIDTH * 2U)

static const char *TAG = "qemu";
static uint8_t *pixels;
static pocket_rect region;
static pocket_surface surface;

static int32_t descriptor(void *context, pocket_display_descriptor *out) {
  (void)context;
  *out = (pocket_display_descriptor){.struct_size = sizeof(*out),
                                     .role = POCKET_DISPLAY_ROLE_PRIMARY,
                                     .width = WIDTH,
                                     .height = HEIGHT,
                                     .pixel_format = POCKET_PIXEL_FORMAT_RGB565,
                                     .stride_bytes = STRIDE,
                                     .target_kind = POCKET_TARGET_CPU_VISIBLE,
                                     .flags = POCKET_DISPLAY_FRAME_STORAGE |
                                              POCKET_DISPLAY_PARTIAL_REFRESH,
                                     .refresh_width = WIDTH,
                                     .refresh_height = 1,
                                     .window_x_alignment = WIDTH,
                                     .window_y_alignment = 1};
  return POCKET_STATUS_OK;
}

static int32_t acquire(void *context, const pocket_rect *rows,
                       pocket_target *out) {
  (void)context;
  if (rows->x || rows->width != WIDTH || rows->y + rows->height > HEIGHT)
    return POCKET_STATUS_INVALID;
  region = *rows;
  surface = (pocket_surface){.struct_size = sizeof(surface),
                             .pixels = pixels + rows->y * STRIDE,
                             .byte_length = rows->height * STRIDE,
                             .region = &region,
                             .stride_bytes = STRIDE,
                             .pixel_format = POCKET_PIXEL_FORMAT_RGB565};
  *out = (pocket_target){.struct_size = sizeof(*out),
                         .kind = POCKET_TARGET_CPU_VISIBLE,
                         .region = &region,
                         .pixel_format = POCKET_PIXEL_FORMAT_RGB565,
                         .surface = &surface};
  return POCKET_STATUS_OK;
}

static int32_t flush(void *context, const pocket_rect *regions, size_t count,
                     uint64_t *token) {
  (void)context;
  (void)regions;
  (void)count;
  *token = 1;
  return POCKET_STATUS_OK;
}

static int32_t wait_flush(void *context, uint64_t token) {
  (void)context;
  (void)token;
  return POCKET_STATUS_OK;
}

static uint32_t vsync(void *context) {
  (void)context;
  return POCKET_VSYNC_NONE;
}

static const pocket_display_output_v1 display = {.struct_size = sizeof(display),
                                                 .descriptor = descriptor,
                                                 .acquire = acquire,
                                                 .flush = flush,
                                                 .wait = wait_flush,
                                                 .vsync = vsync};

static void print_picture(void) {
  static char line[STRIDE * 2 + 1];
  for (uint32_t y = 0; y < HEIGHT; y++) {
    for (uint32_t x = 0; x < STRIDE; x++)
      snprintf(line + x * 2, 3, "%02x", pixels[y * STRIDE + x]);
    printf("row %" PRIu32 " %s\n", y, line);
  }
}

void app_main(void) {
  pixels = heap_caps_calloc(HEIGHT, STRIDE, MALLOC_CAP_SPIRAM);
  assert(pixels);
  pocket_modules_init();

  pocket_app_config config;
  pocket_app_config_defaults(&config);
  config.display.kind = POCKET_APP_DISPLAY_CUSTOM;
  config.display.custom = &display;
  config.display.custom_buffer_bytes = HEIGHT * STRIDE;
  config.heap_limit = 2 * 1024 * 1024;
  config.js_heap_limit = 4 * 1024 * 1024;
  config.js_stack_limit = 96 * 1024;
  config.js_prefer_psram = true;
  config.task_stack_bytes = 128 * 1024;
  config.task_stack_caps = MALLOC_CAP_SPIRAM;
  config.before_frame = pocket_modules_before_frame;
  config.on_request = pocket_modules_on_request;
  config.after_frame = pocket_modules_after_frame;
  if (pocket_modules_has_on_guest_ready())
    config.on_guest_ready = pocket_modules_on_guest_ready;

  pocket_app *app = NULL;
  ESP_ERROR_CHECK(pocket_app_start(&config, &app));
  pocket_modules_on_app_start(app);

  pocket_app_stats stats = {0};
  while (stats.frames < 60) {
    vTaskDelay(pdMS_TO_TICKS(200));
    ESP_ERROR_CHECK(pocket_app_get_stats(app, &stats));
  }
  print_picture();
  ESP_LOGI(TAG,
           "%" PRIu32 " frames, %" PRIu32 " errors, stack free %" PRIu32
           ", internal %u, PSRAM %u free at least",
           stats.frames, stats.frame_errors, stats.stack_free_min,
           (unsigned)heap_caps_get_free_size(MALLOC_CAP_INTERNAL),
           (unsigned)heap_caps_get_minimum_free_size(MALLOC_CAP_SPIRAM));
}
