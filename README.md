# PLAYER 01 — AZIZA

An interactive, cinematic "player profile" website — a futuristic gaming dossier built entirely with HTML, CSS and JavaScript. No photos required.

---

## 1. Run it locally

Because the site loads audio and JS as separate files, open it through a local server rather than double-clicking `index.html` (some browsers block `fetch`/audio loading from `file://`).

Pick any of these:

```bash
# Python 3
cd player01-aziza
python3 -m http.server 8080

# Node (if you have npx)
cd player01-aziza
npx serve .
```

Then visit **http://localhost:8080** in your browser.

---

## 2. Add the music

Drop your chosen track here, named exactly:

```
assets/music/song.mp3
```

If the file is missing, the site keeps working — the player shows **"AUDIO SOURCE OFFLINE"** and every other feature (stats, ability, inventory, quiz, achievements, secret hunt) still functions normally.

To change the displayed track name, edit this line in `js/script.js` inside `AudioModule.init()`:

```js
trackEl.textContent = 'AZIZA_THEME.MP3';
```

## 3. Add sound effects (optional)

Place these files if you want click / unlock / glitch feedback sounds:

```
assets/sounds/click.mp3
assets/sounds/unlock.mp3
assets/sounds/glitch.mp3
```

Missing files are silently skipped — no errors, no broken buttons.

---

## 4. Edit AZIZA's stats

Open `index.html` and find `#stat-grid` inside `<section id="section-profile">`. Each stat is one `.stat-row`:

```html
<div class="stat-row" data-stat="99">
  <span class="stat-label">BEAUTY</span>
  <div class="stat-bar-track"><div class="stat-bar-fill"></div></div>
  <span class="stat-num" data-val="99">0</span>
</div>
```

Change `data-stat`, `data-val`, and the label text to adjust any stat. The bar and counter animate to whatever number you set automatically — no JS changes needed.

---

## 5. Edit the quiz questions

Open `js/script.js` and find the `QUESTIONS` array inside `initQuiz()`. Each entry is:

```js
{ q: 'Your question text', options: ['Option A', 'Option B', 'Option C', 'Option D'] }
```

Add, remove, or rewrite questions freely — the counter, progress bar and transitions adapt automatically to however many questions are in the array.

---

## 6. How the secret fragments work

Three hidden glyphs (`◆ ◇ ✦`) are placed around the site:

1. **◆** — top-right corner of the Character Profile panel.
2. **◇** — bottom-left corner of the Achievements panel.
3. **✦** — appears on the music player card once you type **A Z I Z A** on your keyboard anywhere on the page (this doubles as a hidden keyboard-combo easter egg).

Progress is saved to `localStorage` (`p01_fragments`) so a page refresh won't lose it. Once all three are collected, the site glitch-transitions into the **Secret Level** with the final reveal. Clicking **RESTART EXPERIENCE** clears saved progress and reloads.

To move a fragment, just move its `.frag-hidden` button in `index.html`, or restyle its position in `css/style.css` (search for `.frag-hidden`).

---

## 7. Customize colors

All colors live as CSS variables at the top of `css/style.css`:

```css
:root{
  --bg-0:#050509;
  --violet:#8b6bff;
  --glow:#a98bff;
  --blue:#4f8cff;
  --pink-warn:#ff5d8f;
  --green-ok:#57e6a1;
  ...
}
```

Change these values to re-theme the entire site consistently.

---

## 8. Customize the final message

Open `index.html` and find `#screen-secret`. Edit:

```html
<p class="reveal-line" id="reveal-line-1">There are millions of players in this world.</p>
<p class="reveal-line" id="reveal-line-2">But there is only one Player 01.</p>
<p class="reveal-name" id="reveal-name">AZIZA</p>
```

The reveal timing (pauses between lines) is controlled in `revealFinalMessage()` inside `js/script.js`.

---

## Project structure

```
/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── script.js
├── assets/
│   ├── music/
│   │   └── song.mp3        ← put your track here
│   └── sounds/
│       ├── click.mp3       ← optional
│       ├── unlock.mp3      ← optional
│       └── glitch.mp3      ← optional
└── README.md
```

## Notes

- Respects `prefers-reduced-motion` — animations are minimized automatically for users who request it.
- Fully responsive from 320px phones up to large desktops.
- Works with keyboard only (Tab / Enter / Arrow keys on the audio seek bar).
- No external frameworks besides GSAP (loaded from a CDN) — everything else is vanilla JS.
