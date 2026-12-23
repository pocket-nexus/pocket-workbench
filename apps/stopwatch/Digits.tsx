import { Index } from "solid-js";
import { Text, View } from "@pocketjs/framework/solid/components";

/** Large time in cells of one width, so that nothing moves when a 1 becomes a 2. */
export function Digits(props: { text: string }) {
  return (
    <View class="flex-row">
      <Index each={[...props.text]}>{(c) => (
        <View class={c() === ":" ? "w-[26] h-[96] flex-col items-center" : "w-[57] h-[96] flex-col items-center"}>
          <Text class="text-[92px] font-display-bold text-white">{c()}</Text>
        </View>
      )}</Index>
    </View>
  );
}
