# Hesaban guidelines

Hesaban is a curated set of high-craft interactive pages for math, from high school through university. These nine principles are the shared vision for every topic page.

## Core Principles

1. **Curated, high-craft pages (high school math and up):** Each topic gets a thoughtfully designed standalone page—spanning high school through university math—rather than a generic textbook dump. Probability, exponents and logarithms, calculus, linear algebra, and later subjects should each feel designed for a reader who wants the idea to land.

2. **Visualization and interactivity first:** Lead with live animations, simulations, and hands-on controls (sliders, replay, simulate again) so readers see and feel how the math behaves instead of reading walls of prose. Captions support the picture; the picture carries the explanation.

3. **Built for quick review and experimentation:** Designed as a fast refresher and intuition playground rather than a learn-from-scratch course—keep copy concise, scannable, and synced to the visuals. A reader should be able to watch the idea, change a parameter, and check what happens.

4. **Consistent experience across every page:** Every topic shares the same visual language, navigation, playback controls, and feel so moving between subjects feels seamless. Use the navy (`#123663`) and warm gold (`#f5b82e`) palette, the shared top navigation, and the same bilingual page chrome. Interactive lesson pages load `shared/hesaban-player.css` and `shared/hesaban-player.js` so the header, language switcher, Animate / Slides toggle, Play/Pause icons, Slow / Normal / Fast speed control, and mobile layout stay one source of truth.

5. **Memorable, sticky examples:** Anchor each topic in one vivid, unifying real-world scenario (like the Store Scenario tying all the probability distributions together) so the mental model sticks for years. New topics should find an equally concrete through-line.

## Contributor Standards

6. **Concrete numbers alongside formulas:** Pair every equation with a worked, relatable example so abstract symbols immediately map to intuition. Show the numbers from the same scenario the graphics are using.

7. **True bilingual parity (English & Farsi):** Every page ships in both English and natural, idiomatic Farsi with proper right-to-left layout and left-to-right isolated math notation. Keep formulas wrapped with `dir="ltr"` and `unicode-bidi: isolate` inside Farsi text.

8. **Zero friction, anywhere:** Static, self-contained HTML with no backend or logins, crisp on both laptop and phone (no awkward scrolling between graphic and explanation), with optional, subtle sound cues (no voice). Pages should also open from a local static server or `file://`.

9. **Animate and Slides modes:** Every interactive topic page offers a compact Animate / Slides toggle (انیمیشن / اسلاید), persisted in `localStorage` as `hesabanViewMode` and via `?mode=slides`. Slides mode turns the walkthrough into a static deck: each caption beat is one slide, Next/Prev step beat-by-beat across chapters, and the canvas shows the completed keyframe immediately with no timed playback. Animate mode also offers Slow / Normal / Fast (`آهسته` / `عادی` / `سریع`, `0.55x` / `1x` / `1.8x`) persisted as `hesabanAnimSpeed`; the shared player hides that speed control in Slides mode.

Read this file before adding or revising a topic. Then follow the practical steps in [CONTRIBUTING.md](CONTRIBUTING.md).
