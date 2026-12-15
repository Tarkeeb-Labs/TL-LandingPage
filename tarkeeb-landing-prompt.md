Build a landing page for **Tarkeeb Labs** that matches the specification below exactly.

## Stack and files

- Plain HTML, CSS and JavaScript. No framework, build step or dependencies other than Google Fonts.
- Files: `index.html`, `styles.css`, `script.js`.
- UTF-8 throughout, with `<meta charset="utf-8">`, a viewport meta tag, `<html lang="en">` and the title `Tarkeeb Labs`.

## Look

Neutral and plain. No gradients, shadows, images, icons or accent colour.

| Token | Value |
|---|---|
| Page background | `#f7f7f5` |
| Main text, primary button background | `#1c1c1a` |
| Muted text, link hover | `#55554f` |
| About body text | `#3d3d38` |
| Divider lines (1px solid) | `#deded8` |
| Outline button border | `#b9b9b1` |
| Primary button text | `#ffffff` |
| UI font | `Inter, system-ui, sans-serif` |

- `body { margin: 0 }`. The background fills at least the full viewport height.
- Header, `<main>` and footer are centred with `max-width: 1120px`, 24px side padding and `box-sizing: content-box`.
- Heading and paragraph margins are 0 unless stated.
- Links use the main text colour. Nav links and the primary button have no underline.

Load fonts with this link:

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Noto+Naskh+Arabic:wght@500&family=Noto+Nastaliq+Urdu:wght@500&family=Noto+Sans+Bengali:wght@500&family=Noto+Sans+Devanagari:wght@500&family=Noto+Sans+Gujarati:wght@500&family=Noto+Sans+Gurmukhi:wght@500&family=Noto+Sans+Kannada:wght@500&family=Noto+Sans+Malayalam:wght@500&family=Noto+Sans+Meetei+Mayek:wght@500&family=Noto+Sans+Ol+Chiki:wght@500&family=Noto+Sans+Oriya:wght@500&family=Noto+Sans+Tamil:wght@500&family=Noto+Sans+Telugu:wght@500&display=swap">
```

## Page structure, in order

Use the copy exactly as written.

### 1. Header
Flex row that wraps, space between, items centred, 12px gap, 20px top and bottom padding, bottom divider.
- Left: `Tarkeeb Labs` (18px, weight 600)
- Right: nav with `About` (`#about`) and `Contact` (`#contact`), 15px, 24px gap, 12px vertical padding on each link

### 2. Hero
Flex row that wraps, items centred, 48px gap, padding 72px top and 88px bottom.

**Left column** (`flex: 1 1 420px; min-width: 0`, vertical, 24px gap):
- `h1`: `There's always a way.` (56px, line-height 1.1, weight 600, letter-spacing -0.02em)
- Paragraph (19px, line-height 1.6, muted, max-width 480px): `Tarkeeb Labs builds practical solutions to India's problems, using whatever each one needs: software, AI, hardware or simply a better process.`
- Primary button linking to `#contact`: `Tell us a problem` (inline-block, padding 14px 24px, radius 6px, 16px, weight 500)

**Right column** (`flex: 1 1 360px; min-width: 0`, vertical, centred, 16px gap): the word slideshow and its button.

### 3. About (`id="about"`)
Top divider, flex row that wraps, 32px gap, 72px vertical padding.
- `h2` (`flex: 1 1 280px`, 30px, line-height 1.25, weight 600): `What is a tarkeeb?`
- Text column (`flex: 2 1 420px; min-width: 0`, vertical, 16px gap, 18px, line-height 1.65):
  - `Tarkeeb means a clever way to get something done.`
  - `We start with a real problem faced by people in India, understand it up close, and then choose the tool. Sometimes that's technology. Sometimes it's something much simpler.`

### 4. Steps
Top divider, grid `repeat(auto-fit, minmax(240px, 1fr))`, 32px gap, 56px vertical padding. Each has an `h3` (18px, weight 600, 8px bottom margin) and a muted paragraph (16px, line-height 1.6).

| Heading | Text |
|---|---|
| `1. Find the problem` | `Begin with something people actually struggle with.` |
| `2. Understand it` | `Look at it up close, with the people who live it.` |
| `3. Choose the tool` | `Use the simplest thing that solves it well.` |

### 5. Contact (`id="contact"`)
Top divider, vertical, 16px gap, 72px vertical padding.
- `h2` (30px, weight 600): `Har mushkil ki ek tarkeeb.`
- Muted paragraph (18px, line-height 1.6): `Facing a problem worth solving? Write to us at [YOUR EMAIL].`

Keep `[YOUR EMAIL]` as a placeholder.

### 6. Footer
Top divider, 24px padding, 14px, muted: `Tarkeeb Labs · Made here, for here.`

## Vertical word slideshow

The word "Tarkeeb" scrolls upward through the 22 scheduled languages of India, looping forever.

**Container:** full column width, 420px high, `position: relative`, `overflow: hidden`, top and bottom dividers. Give it `role="img"` and `aria-label="The word Tarkeeb written in the 22 scheduled languages of India, one after another"`.

**Each item:** absolutely positioned at `top: 140px`, `left: 0`, `right: 0`, height 140px, flex column centred both ways, 4px gap, `aria-hidden="true"`.
- Word: 56px, weight 500, `white-space: nowrap`, with its own font, `lang` and `dir`. Line-height 1.9 for Nastaliq, 1.4 for all others.
- Language name below: 13px, muted.
- `transition: transform 0.6s ease, opacity 0.6s ease`

**Position logic**, for item `k`, active index `i`, `n = 22`:

```js
let d = (k - i + n) % n;
if (d > n / 2) d -= n;
// translateY: d * 140 px
// item opacity: d === 0 ? 1 : Math.abs(d) === 1 ? 0.18 : 0
// language name opacity: d === 0 ? 1 : 0
```

Every item stays in the DOM, so the loop has no visible jump.

**Timing:** start at index 0 and advance every 2000ms. Keep the interval in one constant.

**Pause button:** below the container, labelled `Pause` while playing and `Play` while paused. Minimum height 44px, padding 0 20px, transparent background, outline border, radius 6px, 14px, inherited font, pointer cursor.

**Reduced motion:** if `prefers-reduced-motion: reduce` matches on load, start paused.

**Data.** Copy these strings exactly. Do not retype, translate, normalise or "correct" them. Keep this order.

```js
const DEVA = "'Noto Sans Devanagari', sans-serif";
const NASTALIQ = "'Noto Nastaliq Urdu', serif";

// [language, lang code, word, font family, direction (default ltr)]
const WORDS = [
  ['Hindi','hi','तरकीब',DEVA],
  ['Tamil','ta','தர்கீப்',"'Noto Sans Tamil', sans-serif"],
  ['Bengali','bn','তরকীব',"'Noto Sans Bengali', sans-serif"],
  ['Konkani','kok','तरकीब',DEVA],
  ['Telugu','te','తర్కీబ్',"'Noto Sans Telugu', sans-serif"],
  ['Urdu','ur','ترکیب',NASTALIQ,'rtl'],
  ['Marathi','mr','तरकीब',DEVA],
  ['Kannada','kn','ತರ್ಕೀಬ್',"'Noto Sans Kannada', sans-serif"],
  ['Gujarati','gu','તરકીબ',"'Noto Sans Gujarati', sans-serif"],
  ['Nepali','ne','तरकीब',DEVA],
  ['Malayalam','ml','തർകീബ്',"'Noto Sans Malayalam', sans-serif"],
  ['Punjabi','pa','ਤਰਕੀਬ',"'Noto Sans Gurmukhi', sans-serif"],
  ['Sanskrit','sa','तरकीब',DEVA],
  ['Odia','or','ତରକୀବ',"'Noto Sans Oriya', sans-serif"],
  ['Assamese','as','তৰকীব',"'Noto Sans Bengali', sans-serif"],
  ['Bodo','brx','तरकीब',DEVA],
  ['Santali','sat','ᱛᱟᱨᱠᱤᱵ',"'Noto Sans Ol Chiki', sans-serif"],
  ['Maithili','mai','तरकीब',DEVA],
  ['Sindhi','sd','ترڪيب',"'Noto Naskh Arabic', serif",'rtl'],
  ['Dogri','doi','तरकीब',DEVA],
  ['Manipuri (Meitei)','mni','ꯇꯔꯀꯤꯕ',"'Noto Sans Meetei Mayek', sans-serif"],
  ['Kashmiri','ks','ترکیٖب',NASTALIQ,'rtl']
];
```

## Done when

Check each of these in a browser before reporting back, and say which you could not check.

1. All 22 words render in their correct scripts, with no missing-glyph boxes and nothing clipped.
2. Right-to-left words (Urdu, Sindhi, Kashmiri) join correctly.
3. The slideshow loops smoothly past the last item, and Pause and Play work by mouse and keyboard.
4. Reduced motion starts the slideshow paused.
5. At 375px and 1280px wide there is no horizontal scroll, and columns stack on the narrow screen.
6. Nav links and the primary button reach the right sections, and keyboard focus is visible.
