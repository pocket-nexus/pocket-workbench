# What the bench is made of

The code, the eight apps, the laptop's desktop with its icons and wallpapers, and the models of the MosaicoX, the
D125 Demo 132, the laptop and the stands were made for this project and are under the [MIT licence](LICENSE).
The rest comes from others:

| What | Where | Licence |
| --- | --- | --- |
| Shells of the Tab5, StopWatch, StickS3, AtomS3, AtomS3R and CoreP4X (`assets/src/shells.json`) | [m5stack/M5_Hardware](https://github.com/m5stack/M5_Hardware), M5Stack | MIT |
| Desk lamp, multimeter, plant, microscope, screwdriver, pliers, tape measure, notebook, pencil cup | [Poly Haven](https://polyhaven.com): `desk_lamp_arm_01`, `retro_multimeter`, `potted_plant_04`, `industrial_microscope`, `screwdriver`, `pliers`, `measuring_tape_01`, `binder_notebook`, `stationery_supplies` | CC0 |
| Wood of the table and the stands | Poly Haven: `kitchen_wood`, `oak_veneer_01` | CC0 |
| The room that surfaces mirror, and its light | Poly Haven: `carpentry_shop_02` | CC0 |
| PocketJS runtime, compiler and fonts | [`@pocketjs/framework`](https://www.npmjs.com/package/@pocketjs/framework) | MIT; Inter, JetBrains Mono: OFL 1.1; W95FA: OFL 1.1 |
| three.js, Babel, opentype.js, fflate | npm | MIT |
| Loader for real boards, with the flasher stubs in it | [`esptool-js`](https://www.npmjs.com/package/esptool-js), Espressif | Apache-2.0; its pako: MIT and Zlib |
| In the runtimes for real boards (`assets/firmware/` on the site) | [ESP-IDF](https://github.com/espressif/esp-idf), Espressif | Apache-2.0; parts of others as its [copyright page](https://docs.espressif.com/projects/esp-idf/en/v6.0/esp32s3/COPYRIGHT.html) lists them |
| | Espressif's components for LCDs, touch, audio codecs and Ethernet PHYs | Apache-2.0 |
| | [QuickJS-ng](https://github.com/quickjs-ng/quickjs) | MIT |
| | Board support of M5Stack's boards in [`@pocketjs/targets`](https://www.npmjs.com/package/@pocketjs/targets) | MIT; parts BSD-2-Clause and BSD-3-Clause, in the `licenses` folders there |

`tools/scene/bake.ts` turns the models into `assets/bench.glb` and its light maps. The originals are not in this
repository; download them under the names above (1k glTF as `.glb`, 2k textures as `<name>_{diff,nor,rough}.jpg`, the 2k
`.hdr`) and give the tool that folder.

The desktop's three looks are drawn after desktops of around 1998 to 2003 for the love of them. No picture, sound or code
of those systems is used. Windows is a trademark of Microsoft, macOS and Aqua are trademarks of Apple, and the boards'
names belong to their makers. None of them is connected with this project.
