// What the pet does, without a screen: one step a frame, 30 frames a second.
import { PLANTS } from "./art";

const SHOWER = 50;
const FALLS_ASLEEP_AFTER = 20 * 30;
const RAIN_TO_GROW = 36;
const LAST_PLANT = PLANTS.length - 1;

export interface Heart { x: number; age: number }
export interface Pet {
  /** frames since it was made */
  age: number;
  /** frames since the key was last used */
  quiet: number;
  /** frames since it was last petted */
  petted: number;
  /** frames of this shower still to come */
  shower: number;
  raining: boolean;
  /** frames of rain so far */
  water: number;
  hearts: Heart[];
}

export const newPet = (): Pet => ({ age: 0, quiet: 0, petted: 1000, shower: 0, raining: false, water: 0, hearts: [] });
export const asleep = (pet: Pet) => pet.quiet > FALLS_ASLEEP_AFTER;
export const plant = (pet: Pet) => Math.min(LAST_PLANT, Math.floor(pet.water / RAIN_TO_GROW));

export function step(pet: Pet, wish?: "pat" | "rain"): Pet {
  const shower = wish === "rain" ? SHOWER : Math.max(0, pet.shower - 1);
  const next: Pet = {
    age: pet.age + 1,
    quiet: wish || shower ? 0 : pet.quiet + 1,
    petted: pet.petted + 1,
    shower,
    raining: shower > 0,
    water: pet.water,
    hearts: pet.hearts.map((heart) => ({ ...heart, age: heart.age + 1 })).filter((heart) => heart.age < 30),
  };
  if (wish === "pat") {
    next.petted = 0;
    next.hearts.push({ x: ((pet.age * 7) % 15) - 7, age: 0 });
  }
  // A shower on the open flower plants a new one.
  if (next.raining && !pet.raining && plant(pet) === LAST_PLANT) next.water = 0;
  else if (next.raining) next.water = pet.water + 1;
  if (plant(next) === LAST_PLANT && plant(pet) < LAST_PLANT) {
    next.petted = 0;
    for (const x of [-12, -7, -2, 3, 8, 12]) next.hearts.push({ x, age: -Math.abs(x) });
  }
  return next;
}

/** Frame by frame after a pat: how high it is, and how much its head sinks into its hips. Both in pet pixels. */
const HOP = {
  lift: [0, 0, 2, 4, 5, 6, 6, 5, 4, 2, 0, 0, 1, 2, 2, 1, 0, 0, 0],
  sink: [2, 2, -1, -1, 0, 0, 0, 0, -1, -1, 2, 3, 0, 0, 0, 0, 2, 1, 0],
};

/** It breathes slower in its sleep, blinks now and then and looks around. */
function sink(pet: Pet) {
  if (pet.petted < HOP.sink.length) return HOP.sink[pet.petted]!;
  if (pet.raining) return pet.age % 8 < 4 ? 1 : 0;
  return asleep(pet) ? (pet.age % 80 < 40 ? 2 : 1) : pet.age % 48 < 24 ? 1 : 0;
}

function eyes(pet: Pet) {
  if (asleep(pet)) return "shut";
  if (pet.raining || pet.petted < 36) return "happy";
  return pet.age % 97 < 4 ? "shut" : "open";
}

export function look(pet: Pet) {
  const clock = pet.age % 210;
  return {
    lift: HOP.lift[pet.petted] ?? 0,
    sink: sink(pet),
    eyes: eyes(pet),
    mouth: asleep(pet) ? "sleep" : pet.raining || pet.petted < HOP.lift.length ? "open" : "smile",
    glance: clock < 30 ? -1 : clock > 110 && clock < 140 ? 1 : 0,
  } as const;
}
