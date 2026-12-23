# How we filmed it

## Filming a website at 60 fps

The boot screens last under a second and run on timers and CSS animations. A screen recorder drops frames and softens small text. So we slowed the site down twelve times (CSS animations through Chrome's Animation domain, `setTimeout` stretched by the same factor) and took screenshots as fast as Chrome could give them, writing down the page time of each one. ffmpeg then puts every frame back on the page's clock: 60 fps, 3840 pixels wide, every frame sharp.

```bash
node tools/capture.mjs --url "http://localhost:4400/?year=2026" --width 1600 --height 930 --scale 2.4 \
  --wait "[data-screen]" --action tools/examples/jump-to-2020.js \
  --until "!document.querySelector('.boot')" --out travel-2020.mp4
```

## The real screen inside a generated room

The rooms, desks and computers come from an image model, and image models garble small text. So we ask the model to paint every screen flat green, find the green, take its four corners and stretch the real screenshot over it in perspective. Then the green glow on the bezels goes, and anything that looks like a logo or like invented lettering is covered or blurred.

```bash
node tools/green-screen.mjs room.png cover.jpg desk-1993.jpg,desk-1998.jpg,desk-2003.jpg 3200
node tools/extend-16x9.mjs cover.jpg cover-16x9.jpg 1800 0.62
```

![1998](../images/1998-desk_3200.jpg)

## Sound

The site makes its own sounds with Web Audio. We ran that same code inside an `OfflineAudioContext`, so every boot chime comes out as a clean file, identical to what a visitor hears.

The music is synthesized too: 120 beats a minute, one bar per year, built on the chord of each year's boot chime. Square waves in 1993, glass in 2026.

```bash
node tools/synth-music.mjs out/
```

## Motion

[HyperFrames](https://github.com/heygen-com/hyperframes) renders HTML to video frame by frame. The camera moves into the screens and out again; at every jump the whole frame folds into a white line, like an old tube switching off, which is what the site itself does when it changes year.

## Tools

`tools/` needs Node 22, ffmpeg and ImageMagick 7. Run `npm install` in `tools/` first.

| Tool | What it does |
| --- | --- |
| `capture.mjs` | Films any page interaction at a true 60 fps by slowing the page down |
| `green-screen.mjs` | Replaces green screens in a photo with real screenshots, in perspective |
| `extend-16x9.mjs` | Takes a wide panorama to 16:9 by extending wall and floor, without stretching |
| `synth-music.mjs` | Renders the music of "The journey" with Web Audio |
| `examples/` | The three performances: travel to 2020, open a window and put it away, open an app on the phone |
