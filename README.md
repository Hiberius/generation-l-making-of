# Generation L: a website that is a computer, from 1993 to 2026

![Seven phones, one for each year, opening the same app in seven different ways](images/seven-phones.webp)

Generation L is a lead generation agency in València, in the trade since 2009. Its website is a computer: a desktop, windows you can drag, a Dock, a phone, seven games. It exists in seven years, and every visit lands in one of them at random.

**[Sit down at it](https://generationl.agency?utm_source=github)** · [Play with the motion](motion/) · [Watch the film](film/) · [Work with us](#work-with-us)

## Seven years, seven ways to open a window

The words, the apps and the prices are the same in every year. What changes is the skin and the way things move: in 1993 a computer could only draw an outline, in 2008 it wanted you to notice the glass.

![The desktop in all seven years: a window opens from its icon and goes away](images/seven-computers.webp)

| Year | A window opens | It goes away | On the phone |
| --- | --- | --- | --- |
| **1993** Pixel | Dotted outlines jump from the icon, seven frames | Rolls up into its title bar | The screen redraws line by line |
| **1998** Platinum | Solid outlines, twelve frames | Rolls up in twelve steps | Redraws in finer lines |
| **2003** Gel | Grows out of the icon and settles | Pours into the Dock through a funnel | Slides up in seven steps |
| **2008** Glass | Grows, shadow and all | Lies down on the glass shelf | Grows out of its icon |
| **2014** Flat | Pops, 160 milliseconds | Slides down | You dive into the icon |
| **2020** Soft | Blooms from the direction of the icon | Melts into the Dock | Grows with round corners |
| **2026** Liquid | The icon becomes the window, on a spring | Becomes a thumbnail | Springs open |

Every film on this page is the real site, filmed at 60 frames a second.

## Take the motion home

[`motion/`](motion/) is the engine that moves those windows, without the site around it. Two files, no dependencies, MIT.

```js
import { windowMotion } from './windows.js';

const motion = windowMotion(desktop, () => 2003);

motion.open(win, icon);                               // grows out of the icon
motion.toDock(win, item, () => { win.hidden = true; }); // pours through a funnel
motion.fromDock(win, item);                           // and back
```

The 2026 spring is a damped oscillator written out as a CSS `linear()` easing. The 2003 funnel is a `clip-path` with 26 points. The 1993 trail is seven empty boxes that switch on in turn. Visitors who ask for less motion get none.

```bash
cd motion && npm start   # then open http://localhost:4480/demo.html
```

## The numbers

Measured on 23 December 2026.

| | |
| --- | --- |
| Pages | 60, each one a real address that works without JavaScript |
| Animation libraries | 0 |
| JavaScript | 36 KB, gzipped: desktop, phone and all seven years. Games load when you open them |
| Largest paint | 0.3 s on a computer, 0.5 s on a phone with a slow processor and a slow line |
| Frame rate | 60 fps in Chrome. A window can drop a frame or two as it opens |
| Tests | 350 on the site, plus browser checks in Chromium and WebKit for every year |

Astro and TypeScript, static pages on Cloudflare, a small database for the visitors' notes and photos.

## What is on the desktop

An agency site needs case studies, prices and a way to get in touch. Here they are apps.

- [**Clients**](https://generationl.agency/clients?utm_source=github): case studies with the numbers from the campaign
- [**Industries**](https://generationl.agency/industries?utm_source=github): cars, finance, insurance, legal, energy, education and the rest
- [**Lead prices 2026**](https://generationl.agency/methods/lead-prices-2026?utm_source=github): what a lead costs, sector by sector
- [**Lead Calculator**](https://generationl.agency/lead-calculator?utm_source=github): what a customer costs you once the phone has been answered
- [**Games**](https://generationl.agency/games?utm_source=github): Lead Maze in 1993, Pipeline Pinball in 1998, five more after that
- **Camera**, **Visitors**, **L Code**: take a photo with the camera of the year, leave a note, ask the terminal a question

## The name

Gen X. Gen Y. Gen Z. Gen L.

Online, an L is a loss. You take the L when the deal falls through. Here an L is a lead: a person who asked to be called.

## How it was made

Directed by [Christian Calabrò](https://github.com/Hiberius), written with Claude in Claude Code. Opus 5.5, Sonnet 5.5 and Fable 5 built the site; Opus 5.6 wrote the motion you see above. The rooms and the desks in the photographs come from an image model, the screens inside them are screenshots, and the music of [the journey](film/03_the-journey_1080p60.mp4) is synthesized in code.

[`docs/filming.md`](docs/filming.md) explains how to film a website at a true 60 fps, and how to put a real screen inside a generated room. The tools are in [`tools/`](tools/).

![Seven computers. One agency.](images/seven-computers_16x9_3200.jpg)

## Work with us

If you got this far you have a rough idea of how we work. We take on:

| | |
| --- | --- |
| **Lead generation** | Campaigns, forms, checks and delivery, paid per lead or per booking |
| **Paid media** | Meta and Google accounts, run by us and checked every hour |
| **Code** | Websites, internal tools, CRMs, automations |
| **Design** | Brand, interface, motion |
| **Creative direction** | An idea, and somebody who sees it through to the last pixel |
| **Strategy** | What to sell, to whom, at what price per customer |
| **Information security** | Reviews and hardening of sites, forms and APIs |

Write to **[christian@generationl.agency](mailto:christian@generationl.agency)** or [ask for a proposal](https://generationl.agency/get-a-proposal?utm_source=github). Christian answers.

## Licence

`motion/` and `tools/` are MIT (see [LICENSE](LICENSE)). Images and films are © 2026 Generation L: free to use for press and reviews, with a credit and a link to generationl.agency (see [MEDIA.md](MEDIA.md)). The code of the site stays private.
