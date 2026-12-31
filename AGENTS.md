# The page of Vivarium

It presents a wallpaper that exists for macOS (https://github.com/Jumacbook/vivarium-macos) and for Omarchy
(https://github.com/Jumacbook/vivarium-omarchy), and runs it. GitHub Pages serves this folder as it is.

## What is where

| | |
|---|---|
| `index.html`, `style.css` | the page, in English and in French |
| `main.js` | starts everything: the tanks open when somebody comes near them |
| `stage.js` | one clock for both tanks, thirty frames a second, stopped when there is nothing to draw; how sharp the picture is |
| `hero.js`, `lettering.js` | the tank at the top, its title written with walls, the panel |
| `hand.js` | the mouse, or a finger, over a tank |
| `bestiary.js`, `web.js` | the tank beside the cards, and who eats whom |
| `language.js` | the switch between both languages, and numbers |
| `engine.js`, `painter.js` | a tank: the simulation in `engine.wasm`, and its drawing with WebGL 2 |
| `engine/web.blood` | what the page needs from the simulation on top of the wallpaper: the title, the small tanks of the bestiary |
| `engine.wasm`, `shaders` | made by `build.sh`: never edit them here |

## A new version of the wallpaper

`./build.sh` takes the simulation and the shaders from the Omarchy version, in `../vivarium-omarchy` or in the folder that you give it.
It needs Blood 0.0.25, and clang and wasm-ld from LLVM. Then look at what the page says itself, and change it too if needed:

- the settings, their limits and defaults: the panel in `index.html`, `USUAL` in `engine.js`, `dials` in `hero.js`;
- the order of the numbers that a frame receives: `write` in `engine.js`, `read` in `main.blood`;
- the colours of the species: `SKINS` in `engine.js`, `SKIN` in `web.js`, and on each card `--skin`, `--flesh`, `--vein` and the code that is printed;
- who eats whom: the cards, and `LINKS` in `web.js`;
- the pictures: the portraits of the species and the thumbnails of the panel are those of the macOS app (`specimen-*.png` and `preview-*.png`
  in its Resources), turned into WebP; `skin-*.webp`, `still.webp` and `card.jpg` are taken from the tank, `desktop-*.webp` on a real desktop;
- the number of the version in the commands for Omarchy. The macOS link always gives the latest one.

## Rules

- Every text exists in both languages, side by side, and the French one says "tu". Short sentences, everyday words, nothing that the
  wallpaper doesn't do.
- Black is for the tanks, white for what is printed. Every other colour belongs to a species, and is only used for it.
- The panel has the icons of the apps, in the colour of the text. They are drawn again for this page, on a square of 24 with one round
  pen: Apple's own symbols may not be used on a website.
- Creatures move at the speed of the desktop from the first picture. What has to happen before they look right is played before they show.
- No framework, no dependency, no tracker, nothing loaded from another site.
- The page costs nothing when no tank is in sight, when it is paused, or in a hidden tab. For those who asked their system for less motion,
  it opens paused.
- Without scripts or without WebGL 2, everything can still be read, with a picture in place of the tank: see `still` in `style.css`.
- No name of a user, folder or computer anywhere.
- Look at each change in a real browser, wide and as narrow as a phone, in both languages.
