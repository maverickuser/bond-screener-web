# 0009 — A five-step type scale with 16 px body text

Date: 2026-12-18
Status: accepted

## Context

The owner asked for the site's type to follow the conventions of sites known for their reading experience, such as Airbnb. An audit of `styles.css` after decision 0005 found:

- Eleven font sizes (12, 13, 14, 15, 16, 18, 19, 20 and 22 px, with 13 px used eight times), where such sites use a short named scale.
- Body text at 15 px. Consumer sites set body text at 16 px, the browser default, and keep 14 px for dense data and 12 px for captions.
- Text fields inherited 15 px. iOS Safari zooms the page into any focused field under 16 px.
- Headings with no shared rule: an `h3` (the chart's) fell back to the browser's size, and no heading had tightened tracking, which Inter's own guidance recommends at display sizes.
- No fallback metrics: while Inter loads (`font-display: swap`), the system font's other widths and heights move the text when Inter arrives.
- Default subpixel antialiasing on macOS, where Inter renders heavier than intended.

Inter itself stays: it is the type face of many such products, self-hosted, and decision 0005 kept it.

## Decision

- **Scale.** Five sizes as `:root` tokens: `--text-xs` 12 px (captions, table headers, second lines, the rating pill), `--text-sm` 14 px (table cells, chips, rail headings, banners, the footer), `--text-md` 16 px (body), `--text-lg` 18 px (section headings) and `--text-xl` 22 px (the page title). Every `font-size` uses one; the 13 px sizes become 14 px, except the rating pill, which becomes 12 px. The glossary title (19 px) and the row quantity stepper (20 px) become 18 px.
- **Line heights.** `--leading-tight` 1.25 for headings and chips, `--leading-snug` 1.4, `--leading-normal` 1.5 for body text and the footer.
- **Headings.** `h1` to `h3` are semibold at `--leading-tight`, 18 px with −0.014 em tracking, and `h1` 22 px with −0.019 em (Inter's dynamic metrics at those sizes); the 14 px rail heading takes −0.006 em and the 16 px How to buy heading −0.011 em. Weights stay 400 and 600, the two faces served.
- **Text fields.** `input`, `select` and `textarea` are at least 16 px, so iOS does not zoom on focus. `html` sets `text-size-adjust: 100%`, so iOS does not enlarge text on rotation.
- **Fallback.** A local `Inter Fallback` face (Arial) with `size-adjust: 104.3%`, `ascent-override: 92.9%`, `descent-override: 23.1%` and `line-gap-override: 0%`, measured in Chromium against Inter 4.1 on screener text, follows Inter in `--font-sans`, then the system UI fonts. It downloads nothing, so CSP `font-src 'self'` is unchanged.
- **Rendering.** `-webkit-font-smoothing: antialiased` and `-moz-osx-font-smoothing: grayscale` on `body`.

## Consequences

- Body text and text fields grow from 15 to 16 px; table density (14 px cells, 12 px second lines) is unchanged.
- At 16 px the How to buy card's ratings table, whose cells never wrapped, was wider than a 320–360 px phone (I-WEB-17 failed in CI by 1 px at 360 px). Its cells now wrap at 40 rem and below.
- U-WEB-20 checks the scale: every `font-size` is a token (or the text-field minimum), the body and text-field rules, heading weight, leading and tracking, only weights 400 and 600, and the fallback face.
- LLD 4.2 records the scale. No behaviour, API or contract change, and nothing is computed.
