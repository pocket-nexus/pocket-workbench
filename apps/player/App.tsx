import { Show, createEffect, on } from "solid-js";
import { animate, jump } from "@pocketjs/framework/animation";
import { Focusable, Image, Text, View, type NodeMirror } from "@pocketjs/framework/solid/components";
import { Shelf } from "./Shelf";
import { Waveform } from "./Waveform";
import { createPlayer } from "./player";
import { TRACKS } from "./tracks";

const FLOOR = "#07060c";

export default function App() {
  const player = createPlayer();
  const { place, index, track, playing, go, toggle } = player;
  let room!: NodeMirror, words!: NodeMirror, button!: NodeMirror;

  // The room takes the colours of the record.
  createEffect(() => {
    animate(room, "gradFrom", track().ground, { dur: 500 });
    animate(button, "bgColor", track().accent, { dur: 500 });
  });
  // The words arrive from the side the cover comes from.
  createEffect(on(place, (now, before = now) => {
    jump(words, "translateX", now < before ? -40 : 40);
    jump(words, "opacity", 0);
    animate(words, "translateX", 0, { dur: 420 });
    animate(words, "opacity", 1, { dur: 420 });
  }));

  return (
    <View ref={room} class="w-full h-full bg-gradient-to-b from-[#1b1730] to-[#07060c]" style={{ gradTo: FLOOR }}>
      <Text class="absolute left-[28] top-[16] text-base font-bold text-white">{`${index() + 1} of ${TRACKS.length}`}</Text>
      <View class="absolute left-[252] top-[17] w-[200] flex-row justify-end">
        <Text class="text-sm text-[#b9b3c7]">Demo without sound</Text>
      </View>

      <Shelf player={player} />

      <View ref={words} class="absolute left-0 top-[280] w-[480] flex-col items-center">
        <Text class="text-2xl font-bold text-white">{track().title}</Text>
        <Text class="text-base text-[#b9b3c7]">{track().artist}</Text>
      </View>

      <Waveform player={player} />

      <Focusable class="absolute left-[116] top-[412] w-[56] h-[56] rounded-full active:bg-[#ffffff20] items-center justify-center" onPress={() => go(place() - 1)}>
        <Image src="previous.svg" class="w-[32] h-[32]" />
      </Focusable>
      <Focusable ref={button} class="absolute left-[208] top-[408] w-[64] h-[64] rounded-full active:scale-90 transition-transform duration-100" onPress={toggle}>
        <Show when={playing()} fallback={<Image src="play.svg" class="absolute left-[16] top-[16] w-[32] h-[32]" />}>
          <View class="absolute left-[20] top-[19] w-[8] h-[26] rounded-[3] bg-[#0b0a10]" />
          <View class="absolute left-[36] top-[19] w-[8] h-[26] rounded-[3] bg-[#0b0a10]" />
        </Show>
      </Focusable>
      <Focusable class="absolute left-[308] top-[412] w-[56] h-[56] rounded-full active:bg-[#ffffff20] items-center justify-center" onPress={() => go(place() + 1)}>
        <Image src="next.svg" class="w-[32] h-[32]" />
      </Focusable>
    </View>
  );
}
