#pragma once
#include <stdint.h>

struct JSContext;

void workbench_on_guest_ready(void *context, struct JSContext *js);
uint32_t workbench_buttons(void *context);
