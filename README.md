# CLACK 2.0 — Built by you.

Interactive 3D mechanical keyboard configurator with procedural switch sounds, real-time customization and typing performance analytics.

![CLACK Model 01 in Retro Cream](docs/home.png)

Drag the 82-key Model 01 to rotate it or play a chord on your physical keyboard. Open Studio to paint individual keys, swap switches and separate the assembly into six layers. Changes carry through to Sound Lab and Typing Test.

## Local setup

Use Node.js 24 LTS and npm. Run these commands from the project directory.

```sh
npm ci
npm run setup
npm run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). For a production build, run `npm run build` and then `npm start`.

Local setup creates a SQLite database and updates the 30 official designs. On Vercel without a database, builds, favorites and typing results stay in the browser. A dedicated PostgreSQL database enables accounts and publishing on Vercel. [Инструкция для Vercel](DEPLOY-RU.md).

## Keyboard ASMR

Open ASMR or follow the link in Sound Lab. Press Play to start a continuous typing session. Choose one of six patterns, set 30–180 WPM and mix the keys, spacebar and ambient sound independently. Eight soundscapes run locally in Web Audio. There is no music. Choose a camera, lighting and sleep timer, then use immersive mode or fullscreen. Move the pointer to reveal controls and press Escape to exit. Your preferences persist locally.

## Studio

![Tokyo Midnight with the Pixel Cat LCD and rotary knob](docs/tokyo.png)

The default layout is 75% with 82 keys. The knob takes the upper right corner and the display a free spot next to the keys, so the case keeps its size. On small layouts a few navigation keys make room for them. Switch to 60% (61), 65% (68), 80% (87) or [100% (104)](docs/full-size.png) using the size selector. Color presets retain the layout and sound. Older shared designs and saved builds without a size open in their original 60% layout.

[Studio controls](docs/studio.png) · [Mobile layout](docs/mobile.png)

![Keyboard assembly, individual switch housings and PCB](docs/assembly.png)

- Choose from ten palettes, eight complete builds, six case materials (ABS, polycarbonate, anodized aluminum, brushed metal, acrylic and wood), five plates (aluminum, brass, FR4, polycarbonate and POM) and three build levels: Basic, Premium and Custom. Keycaps supports six materials, five profiles, EN/RU engraving, custom ink, spacebar text and image uploads. Details adds a case logo, an LCD with eight modes and a rotary volume knob. Turn it by dragging or scrolling, or press it to mute CLACK. Paint a key by selecting it in Keycaps or use the brush to color several in one stroke.
- Use the wheel, touch gestures or camera controls to inspect the keyboard. Exploded view includes keycaps, switches, mounting plate, PCB, acoustic foam and the bottom case.
- Select static, breathing, wave, reactive or rainbow lighting. Photo mode offers background color, light intensity, a clean view and PNG export.
- Use Ctrl/Cmd + Z to undo, Shift + Ctrl/Cmd + Z to redo and Ctrl/Cmd + S to save. Escape closes dialogs or exits special views.
- Share creates an independent design link with the configuration in the address, so messengers can show a picture of the keyboard. Uploaded artwork is stored with builds and excluded from URLs. Recipients need access to the same origin. A loopback address only works on the computer running CLACK.

## Sound and typing

![Sound Lab](docs/sound-lab.png)

Choose a switch, then adjust its tone independently with Stock, Creamy, Thocky, Clacky, Marbly or Muted. In Sound Lab, Play sample compares the same sequence at three speeds or isolates the spacebar alongside other keys. Compare two sounds puts two keyboards side by side: keep typing and press ← or → to go from one to the other. The fifteen switches on offer are real recordings of particular keyboards, grouped into Creamy, Thocky, Clacky, Tactile, Clicky and Muted. Each one is loaded only when selected and leveled to the same loudness ([sources, edits and licenses](public/sounds/CREDITS.md)). If a file fails to load, a synthesized voice takes over. Nine older sounds, synthesized with filtered noise bursts and decaying resonators, still play in builds that already use them. Their six named profiles use nominal force and travel references from [Akko Yellow](https://en.akkogear.com/product/akko-v3-cream-yellow-pro-switch-45pcs/), [Akko Blue](https://en.akkogear.com/product/akko-v3-cream-blue-pro-switch-45pcs/), [Gateron](https://www.gateron.co/blogs/news/which-gateron-switch-should-i-choose), [Gateron Milky](https://www.gateron.co/products/gateron-switch-tester) and [Cherry](https://www.cherry.de/en-us/product/mx2a-silent-red). Larger keys have a different pitch and return sound. The case and plate add a light tone filter, which is a simulation and not a measurement of those materials. Playback begins after interaction. A lightweight SVG preview replaces WebGL when unavailable.

[Typing Test](docs/typing.png) uses local English and Russian word lists. Choose 15, 30 or 60 seconds, or 25 or 50 words. The first character starts the test. WPM uses correct characters in the final entry divided by five and elapsed minutes. Raw WPM counts all character attempts. Accuracy includes corrected mistakes. Consistency reflects the variation in per-second keystroke counts. The heatmap shows which expected keys were missed.

Only summary statistics are stored. Typed strings and error maps stay in memory. The profile shows history, best and average scores.

## Accounts and gallery

![Gallery of official designs](docs/gallery.png)

Guests save designs and results in their current browser. Create an account in Profile for server-side storage, publishing and likes. After signing in, Profile offers to add the builds saved in this browser to the account.

Publish in Studio shows the Gallery card, the build name and the author name before anything is sent. The Gallery loads twelve builds at a time. An account can publish 10 new builds a day and keep 50 public. Readers can report a build. Accounts listed in `ADMIN_EMAILS` review the reports and hide or restore builds. An author name leads to `/author/<id>`, a page with all published builds of that person.

The server uses salted scrypt password hashes and expiring HTTP-only session cookies. Changing the password in Profile signs out every other device. Private builds are scoped to their owner. Public builds can be copied and modified independently. SVG gallery thumbnails use the same layout and color configuration as the interactive viewer.

## Code map

| Path | Responsibility |
| --- | --- |
| `app/` | Next.js App Router, React screens and Tailwind CSS styles |
| `app/api/[...path]/route.ts` | JSON endpoints, Zod validation, access checks |
| `components/` | WebGL viewport, React Three Fiber, Drei lighting, GSAP and Motion |
| `lib/board.ts`, `lib/model.ts` | ANSI layout, presets, custom geometry, instancing and legend atlas |
| `lib/audio.ts`, `lib/typing.ts` | Web Audio synthesis and scoring |
| `lib/store.ts`, `lib/library.ts` | Zustand draft, undo history, browser and account saves |
| `lib/db.ts`, `prisma/`, `scripts/` | Prisma adapters, SQLite and PostgreSQL schemas and setup |
| `tests/` | Vitest and Playwright checks |

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm run e2e
```

Run browser tests only on a disposable test database, never against production. Playwright starts the production app on port 3051.
