idf_component_register(
    SRCS "slot.c"
    INCLUDE_DIRS "include"
    REQUIRES pocket_app
    PRIV_REQUIRES esp_app_format esp_driver_gpio esp_partition esp_system log pocket_guest_quickjs pocket_runtime
)
pocket_strict_warnings(${COMPONENT_LIB})
# main.c asks pocket_app_embedded() for its application and starts it with pocket_app_start(); slot.c answers in place of
# both. The linker reads the library with the first original before it sees that slot.c calls it: -u takes it along.
target_link_options(${COMPONENT_LIB} INTERFACE "-Wl,--wrap=pocket_app_embedded" "-Wl,--wrap=pocket_app_start" "-Wl,-u,pocket_app_embedded")
