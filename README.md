# audiovibe studio

A browser based simulator for live sound mixing consoles and stage boxes. You sign in, open a project, add a console and its I/O devices to your rig, pick a sound source, run cables between jacks, route signals and listen to the result, all in the browser.

The goal is to let a sound engineer set up and route a show before the gig, on a faithful model of the real hardware.

Live site: [web-nine-azure-23.vercel.app](https://web-nine-azure-23.vercel.app)

> **Proprietary software. All rights reserved.** The source is visible here for reference only. No one may copy, modify, distribute or use it without the written permission of the copyright holder. See [LICENSE](LICENSE).

## Devices

| Package | Device | Type |
| --- | --- | --- |
| `cl5` | Yamaha CL5 | Digital mixing console |
| `dm7` | Yamaha DM7 | Digital mixing console |
| `pm7` | Yamaha RIVAGE PM7 (CSD-R7) | Digital mixing console |
| `x32` | Behringer X32 | Digital mixing console |
| `rio3224d` | Yamaha Rio3224-D | Dante I/O rack |
| `rio3224d2` | Yamaha Rio3224-D2 | Dante I/O rack |
| `rio3224d3` | Yamaha Rio3224-D3 | Dante I/O rack |
| `rpio622` | Yamaha RPio622 | I/O rack for RIVAGE PM |
| `splitter32` | Generic 32 channel analog splitter | Passive 1:2 splitter |

Each device is its own package with its own front, rear and screen views, drawn to match the original hardware.

## Features

* Project panel with Google sign in, saved projects and an equipment list
* Each device opens in its own tab, with front and rear panels and working touch screens and menus
* Cable patching between real jack names, Dante links between consoles and stage boxes
* Up to three consoles per project (FOH, MON, REC), with the source fed to each automatically
* Real time audio engine in AudioWorklet: head amps, EQ, dynamics, effects racks, buses and metering
* Sound sources: built in multitracks, your own uploaded files, or live channels from a DAW through the **audiovibe Send** plugin (VST3 and AU)
* Turkish and English interface, light and dark themes

## Repository layout

```
apps/web            Vite + React 19 + TypeScript web app (the panel)
packages/devices/*  One package per device (consoles, stage boxes, splitter)
packages/device-kit Shared device contract, rack parts and tests
packages/engine     Shared audio engine (AudioWorklet, streaming, caching)
packages/daw-plugin audiovibe Send DAW plugin (JUCE, C++)
supabase/           Database migrations
docs/               Design, roadmap and hand off notes (mostly in Turkish)
```

## Running locally

Requires Node.js 22 or newer and pnpm 10.

```
pnpm install
pnpm dev
```

Other commands: `pnpm build`, `pnpm test`, `pnpm lint`.

Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` the panel opens in a local preview mode that keeps projects in the browser. Running the code is subject to the [LICENSE](LICENSE).

## Tech stack

React 19, TypeScript, Vite, Zustand, Tailwind CSS, Web Audio (AudioWorklet), Supabase, Vercel, JUCE for the DAW plugin.

## License

Copyright (c) 2026 Mert Çoban. All rights reserved.

This is not open source software. Viewing the code on GitHub does not grant any license to copy, modify, distribute or use it. See [LICENSE](LICENSE) for the full terms and for third party notices.

## Trademarks

Yamaha, CL5, DM7, RIVAGE, Rio and RPio are trademarks of Yamaha Corporation. Behringer and X32 are trademarks of Music Tribe. Dante is a trademark of Audinate. All other trademarks belong to their respective owners. This project is independent and is not affiliated with, endorsed by or sponsored by any of these companies.

## Contact

[@mertcobn](https://github.com/mertcobn) on GitHub.

---

## Türkçe özet

audiovibe studio, canlı ses mikserlerinin ve stage box'ların tarayıcıda çalışan bir simülatörüdür. Ses mühendisi konserden önce mikseri ve cihazları burada kurar, kablolarını çeker, yönlendirir ve dinler. Desteklenen cihazlar: Yamaha CL5, DM7, RIVAGE PM7, Behringer X32, Yamaha Rio3224-D, -D2, -D3, RPio622 ve 32 kanallı analog splitter.

Bu yazılım tescillidir ve tüm hakları saklıdır. Kod yalnızca incelenmek üzere görünür durumdadır; telif sahibinin yazılı izni olmadan kopyalanamaz, değiştirilemez, dağıtılamaz ve hiçbir amaçla kullanılamaz. Ayrıntılar [LICENSE](LICENSE) dosyasındadır.
