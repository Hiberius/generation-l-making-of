# Generation L: the making of

![Seven computers. One agency.](images/seven-computers_16x9_3200.jpg)

Generation L is a lead generation agency in València. Its website is a computer that travels in time: seven years from 1993 to 2026, each with its own machine, boot screen, fonts, sounds, games and phone.

This repository is how we present it: the film, the images, the brand book, and the tools we built to make them. The code of the site itself stays private.

**[generationl.agency](https://generationl.agency)** · **[web.generationl.agency](https://web.generationl.agency)**

## The name

Gen X. Gen Y. Gen Z. Gen L.

Online, an L is a loss. You take the L when the deal falls through. Here an L is a lead: a person who asked to be called. Turn the name round and it says what we do: Generation L, L generation, lead generation.

## The site

Seven skins, one structure. Same windows, same apps, same words in every year. What changes is the skin: wallpaper, fonts, boot screen, sound, game and phone.

| Year | Skin | Titles in | Game |
| --- | --- | --- | --- |
| 1993 | Pixel | Pixelify Sans | Lead Maze |
| 1998 | Platinum | Georgia | Pipeline Pinball |
| 2003 | Gel | Georgia | Lead Snake |
| 2008 | Glass | Varela Round | Lead Stack |
| 2014 | Flat | Roboto | Funnel Merge |
| 2020 | Soft | Inter | Five Letters |
| 2026 | Liquid | Funnel Display | Qualify |

Every visit starts in a random year, and sometimes the computer jumps by itself. The desktop holds what an agency site needs, as apps: case studies with real numbers in Clients, prices in Services, a Lead Calculator, L Code that answers questions, a camera that shoots like the year. On a phone, the same site becomes the phone of that year.

Built from scratch with Astro and TypeScript, served by Cloudflare, tested with Vitest and Playwright.

## The film

Nine short capsules. Each one stands on its own and tells its part in its own way; in a row they make a film of about ninety seconds. The words on screen only ever say what you can see.

| # | Capsule | Status |
| --- | --- | --- |
| 1 | The name | coming |
| 2 | What we do | coming |
| 3 | The journey | [done](film/03_the-journey_1080p60.mp4) |
| 4 | The phone | coming |
| 5 | Play | coming |
| 6 | Real work | coming |
| 7 | The web offer | coming |
| 8 | How it is built | coming |
| 9 | Closing | coming |

## How we made it

### Filming a website at 60 fps

The boot screens last under a second and run on timers and CSS animations. A screen recorder drops frames and softens small text. So we slowed the site down twelve times (CSS animations through Chrome's Animation domain, `setTimeout` stretched by the same factor) and took screenshots as fast as Chrome could give them, writing down the page time of each one. ffmpeg then puts every frame back on the page's clock: 60 fps, 3840 pixels wide, every frame sharp.

```bash
node tools/capture.mjs --url "http://localhost:4400/?year=2026" --width 1600 --height 930 --scale 2.4 \
  --wait "[data-screen]" --action tools/examples/jump-to-2020.js \
  --until "!document.querySelector('.boot')" --out travel-2020.mp4
```

### The real screen inside a generated room

The rooms, desks and computers come from an image model, and image models garble small text. So we ask the model to paint every screen flat green, find the green, take its four corners and stretch the real screenshot over it in perspective. Then the green glow on the bezels goes, and anything that looks like a logo or like invented lettering is covered or blurred.

```bash
node tools/green-screen.mjs room.png cover.jpg desk-1993.jpg,desk-1998.jpg,desk-2003.jpg 3200
node tools/extend-16x9.mjs cover.jpg cover-16x9.jpg 1800 0.62
```

![1998](images/1998-desk_3200.jpg)

### Sound

The site makes its own sounds with Web Audio. We ran that same code inside an `OfflineAudioContext`, so every boot chime comes out as a clean file, identical to what a visitor hears.

The music is synthesized too: 120 beats a minute, one bar per year, built on the chord of each year's boot chime. Square waves in 1993, glass in 2026.

```bash
node tools/synth-music.mjs out/
```

### Motion

[HyperFrames](https://github.com/heygen-com/hyperframes) renders HTML to video frame by frame. The camera moves into the screens and out again; at every jump the whole frame folds into a white line, like an old tube switching off, which is what the site itself does when it changes year.

## Tools

`tools/` needs Node 22, ffmpeg and ImageMagick 7. Run `npm install` in `tools/` first.

| Tool | What it does |
| --- | --- |
| `capture.mjs` | Films any page interaction at a true 60 fps by slowing the page down |
| `green-screen.mjs` | Replaces green screens in a photo with real screenshots, in perspective |
| `extend-16x9.mjs` | Takes a wide panorama to 16:9 by extending wall and floor, without stretching |
| `synth-music.mjs` | Renders the music of "The journey" with Web Audio |

## Licence

The tools are MIT licensed (see `LICENSE`). Images, film and brand book are © 2026 Generation L: free to use for press and reviews with a credit and a link to generationl.agency (see `MEDIA.md`).
