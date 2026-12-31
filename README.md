# The page of Vivarium

[jumacbook.github.io/vivarium](https://jumacbook.github.io/vivarium/) presents Vivarium, a living wallpaper for
[macOS](https://github.com/Jumacbook/vivarium-macos) and [Omarchy](https://github.com/Jumacbook/vivarium-omarchy). The wallpaper runs in
the page: the same simulation, compiled to WebAssembly, and the same shaders.

![Creatures of every colour around the word Vivarium, built in dark stone](pictures/card.jpg)

It is a plain page: no framework, no dependency, nothing to build but the engine. To see it here, serve this folder and open the address
that it gives you:

```bash
python3 -m http.server
```

[AGENTS.md](AGENTS.md) says what is where, and how to take a new version of the wallpaper.

If you have an idea or a problem, open an issue: [here](https://github.com/Jumacbook/vivarium/issues) for the page,
[there](https://github.com/Jumacbook/vivarium-macos/issues) for the macOS version and
[there](https://github.com/Jumacbook/vivarium-omarchy/issues) for the Omarchy version.

## Licence

[MIT](LICENSE). `engine.wasm` contains parts of [Blood](https://github.com/anomalyco/blood), whose licences are in
[engine/blood](engine/blood). The `hash` function of the shaders comes from
[Hash without Sine](https://www.shadertoy.com/view/4djSRW) by David Hoskins, under the same MIT licence. The typeface is Rounded M+, under
the [SIL Open Font License](fonts/OFL.txt).
