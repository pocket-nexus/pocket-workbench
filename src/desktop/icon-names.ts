// The desktop's pictures, drawn once for each theme (tools/icons).
export const ICON_NAMES = [
  "computer", "folder", "folder-open", "file-code", "file-image", "file-text", "editor", "devices", "devtools", "console", "screen", "appearance", "help", "globe", "trash", "settings", "usb",
  "board-tab5", "board-stopwatch", "board-sticks3", "board-atoms3", "board-atoms3r", "board-corep4x", "board-mosaicox", "board-d125",
  "run", "pause", "step", "stop", "reboot", "power", "save", "revert", "inspect", "camera", "search", "rewind", "info", "warning", "error", "check",
] as const;
export type IconName = (typeof ICON_NAMES)[number];
