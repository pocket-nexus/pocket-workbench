import { createSignal } from "solid-js";
import { onFrame } from "@pocketjs/framework/solid/lifecycle";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** The time of day as each system writes it. Looks once a second, changes once a minute. */
export function createClock() {
  const read = () => { const d = new Date(), h = d.getHours(), m = String(d.getMinutes()).padStart(2, "0"); return { day: DAYS[d.getDay()]!, time: `${h % 12 || 12}:${m} ${h < 12 ? "AM" : "PM"}` }; };
  const [now, setNow] = createSignal(read(), { equals: (a, b) => a.time === b.time }); let frames = 0;
  onFrame(() => { if (++frames % 60 === 0) setNow(read()); });
  return now;
}
