import { picture, rgb } from "./pixels.ts";

/** Grey and white pixels in turn, 256 a side: how Windows 98 filled its scroll bars and the buttons that stay in. */
export const checker = () => picture("checker", 256, 256, (x, y) => ((Math.floor(x) + Math.floor(y)) % 2 ? rgb("#ffffff") : rgb("#c0c0c0")));
