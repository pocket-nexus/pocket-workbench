// The switch beside the laptop: its look, and full screen. In full screen it waits behind the upper edge.
import type { ThemeId } from "../contract.ts";
const TOP = 56, AWAY = 1200, FIRST = 3000;
export interface Looks { /** the laptop is in front of the camera */ shown(on: boolean): void; full(on: boolean, /** black above the picture */ room: number): void; theme(id: ThemeId): void; /** the pointer, in full screen */ near(x: number, y: number): void }
export function looks(root: HTMLElement, grip: HTMLElement, use: { theme(id: ThemeId): void; full(on: boolean): void }): Looks {
  const themes = [...root.querySelectorAll<HTMLButtonElement>("[data-theme]")], button = root.querySelector<HTMLButtonElement>("#full")!, word = button.querySelector("span")!; let full = false, pinned = false, over = false, away: ReturnType<typeof setTimeout> | undefined;
  const open = (on: boolean) => { clearTimeout(away); root.classList.toggle("open", on); }, later = (ms = AWAY) => { clearTimeout(away); if (full && !pinned && !over) away = setTimeout(() => open(false), ms); };
  for (const b of themes) b.addEventListener("click", () => use.theme(b.dataset.theme as ThemeId)); button.addEventListener("click", () => use.full(!full));
  // A press here leaves the laptop's keyboard where it is.
  for (const e of [root, grip]) e.addEventListener("pointerdown", (x) => x.preventDefault()); root.addEventListener("mousedown", (e) => e.preventDefault());
  root.addEventListener("pointerenter", () => { over = true; clearTimeout(away); }); root.addEventListener("pointerleave", () => { over = false; later(); });
  grip.addEventListener("pointerenter", () => { open(true); later(); }); grip.addEventListener("click", () => { open(true); later(FIRST); });
  return {
    shown(on) { root.hidden = !on; },
    full(on, room) {
      const begins = on && !full; full = on; pinned = on && room >= TOP; root.classList.toggle("full", on); root.classList.toggle("pinned", pinned); root.style.top = pinned ? `${Math.round((room - 40) / 2)}px` : ""; grip.hidden = !on || pinned;
      word.textContent = on ? "Exit full screen" : "Full screen"; button.setAttribute("aria-label", word.textContent); if (begins) { over = false; open(true); later(FIRST); } if (!on) open(false);
    },
    theme(id) { for (const b of themes) b.setAttribute("aria-pressed", String(b.dataset.theme === id)); },
    near(x, y) { if (y <= 2 && Math.abs(x - innerWidth / 2) < 260) { open(true); later(); } },
  };
}
