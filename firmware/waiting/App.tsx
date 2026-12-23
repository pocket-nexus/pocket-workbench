// What a board shows while its slot has no app that can run. workbench_slot/slot.c gives the reason.
import { For } from "solid-js";
import { Text, View } from "@pocketjs/framework/solid/components";

const LINES: Record<string, string[]> = {
  empty: ["Ready for an app.", "Send one from"],
  damaged: ["The app did not", "arrive complete.", "Send it again from"],
  failed: ["The app crashed", "while it started.", "Send another from"],
  other: ["The app is not for", "this runtime.", "Send it again from"],
};
const lines = LINES[(globalThis as { __slot?: string }).__slot ?? ""] ?? LINES.empty!;

export default function App() {
  return (
    <View class="w-full h-full flex-col items-center justify-center gap-[6] bg-[#14121f]">
      <View class="w-[20] h-[20] rounded-full bg-[#ffb454] animate-pulse" />
      <View class="h-[8]" />
      <For each={lines}>{(line) => <Text class="text-sm text-[#d9d4ea]">{line}</Text>}</For>
      <Text class="text-sm font-bold text-white">workbench.</Text>
      <Text class="text-sm font-bold text-white">pocketjs.dev</Text>
    </View>
  );
}
