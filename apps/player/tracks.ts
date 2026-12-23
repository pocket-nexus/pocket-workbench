export interface Track { title: string; artist: string; cover: string; seconds: number; accent: string; ground: string }

export const TRACKS: Track[] = [
  { title: "Low Sun", artist: "Paper Harbour", cover: "sun.png", seconds: 204, accent: "#ff8ab5", ground: "#4d1a4c" },
  { title: "Tideline", artist: "Quiet Ferry Club", cover: "tide.png", seconds: 250, accent: "#5fd6e8", ground: "#0e3f5e" },
  { title: "Orbit Study", artist: "Violet Static", cover: "orbit.png", seconds: 178, accent: "#ffd23f", ground: "#33206a" },
  { title: "Red Range", artist: "Cinder and Pine", cover: "range.png", seconds: 221, accent: "#ffae5c", ground: "#5a1c33" },
  { title: "Marigold", artist: "Window Garden", cover: "bloom.png", seconds: 185, accent: "#ffd65a", ground: "#2c2a80" },
];

export const BARS = 57;

/** A waveform for every track: made up, but the same one each time. Values from 0 to 1. */
export const WAVES = TRACKS.map((_, t) =>
  Array.from({ length: BARS }, (_, i) => {
    const fade = Math.min(1, (i + 2) / 8, (BARS + 1 - i) / 8);
    const phrase = 0.55 + 0.45 * Math.sin(i * (0.16 + t * 0.03) + t * 2);
    const beat = Math.abs(Math.sin(i * 12.9898 + t * 78.233) * 43758.5453) % 1;
    return fade * phrase * (0.35 + 0.65 * beat);
  }),
);
