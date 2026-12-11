# Qayyimni brand guide · دليل الهوية

Arabic-first. Every rule below works right-to-left first and mirrors for English.

## The idea

The Arabic name is **قَيّمني** (Qayyimni), with a fatha on ق. It means “evaluate me”: students ask it; teachers answer it. Use this spelling consistently; do not use the older **قِمّيني** form.

The product promise is one line: **الكلمة الأخيرة للمعلّم** — _the teacher has the last word_. AI suggests, the teacher decides, nothing is released until they approve.

The identity is built on the one detail of ق that tells that story: **its two dots** — read as a _signal pair_, which is also the visual metaphor of the product.

- the **first dot** (right, where Arabic reading starts) is the suggestion
- the **second dot** is the teacher's last word

That pair is the signature. It appears in the logo and as a bullet (`<TwoDots />`).

The look is **warm and Egyptian, and bright enough to work in all day**: a papyrus
canvas, ivory cards, palm green for the product's voice, clay for the teacher's
decision, and gold reserved for the few espresso surfaces. No gradients as
decoration on work surfaces, no glow, no glassmorphism, no oversized radii. Depth
is a 1px border and one soft shadow. Restraint is still the brand: a real
product, not a demo.

## Logo

| File (`public/brand/`)                                                                   | Use                                                   |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `logo-ar.svg`, `logo-en.svg`                                                             | Default lockups on light backgrounds                  |
| `logo-ar-on-dark.svg`, `logo-en-on-dark.svg`                                             | On espresso surfaces / photos darker than 40% luminance |
| `mark.svg`, `mark-on-dark.svg`, `mark-saffron.svg`                                       | Mark only (app icons, avatars, small spaces)          |
| `mark-glyph.svg`                                                                         | One-colour glyph, no tile (stamps, watermarks, print) |
| `wordmark-ar.svg`, `wordmark-en.svg`                                                     | Editable live-text wordmarks, `currentColor`          |
| `favicon.svg`, `/favicon.ico`, `apple-touch-icon.png`, `icon-maskable.svg`, `icon-*.png` | Browser and device icons (heavier stroke at 16px)     |
| `og-image.svg`, `og-image.png`                                                           | Source SVG and social share image, 1200×630           |

- Arabic lockups use the correctly vocalized live wordmark **قَيّمني**; English uses **Qayyimni**. SVG wordmarks keep the text editable; the app uses `<Brand />` so language and direction stay in sync. In the Arabic lockup the mark sits on the **right**; in English, on the **left**.
- In the app use `<Brand />` and `<BrandMark />` from `src/components/Brand.tsx`. Pass `onDark` on the espresso surfaces (landing hero, home hero, auth aside). The app shell's sidebar is a **light** surface in v3, so it uses the default light-surface mark.
- **Clear space:** at least the width of one dot (≈ 1/9 of the tile) on every side. **Minimum size:** 16 px for the mark, 96 px wide for a lockup.
- **Don't:** recolour the dots, stretch, rotate, add extra shadows or outlines, place the tile on a photo without a scrim, or letter-space the Arabic.

## Colour

Design system v3, **“Papyrus × Palm × Clay”** (2026-12-07). Tokens live in
`src/styles.css`; the hex below is the shipped value.

| Name                | Token                 | Hex       | Role                                                        |
| ------------------- | --------------------- | --------- | ----------------------------------------------------------- |
| **Papyrus** · بردي  | `--background`        | `#FAF3E6` | Warm sand page canvas                                       |
| **Ivory** · عاجي    | `--card`              | `#FFFDF7` | Cards, forms, popovers                                      |
| **Ink** · حبر       | `--foreground`        | `#241C14` | Text (≈ 15.1 : 1 on papyrus)                                |
| **Palm** · نخيل     | `--primary`           | `#1D6A4F` | The product's voice: buttons, links, suggestions (≈ 5.4 : 1) |
| **Clay** · طين      | `--accent`            | `#A8551F` | The teacher's decision (≈ 4.9 : 1)                          |
| **Clay Soft**       | `--accent-soft`       | `#FBE7D3` | The tint behind a decision control                          |
| **Espresso** · بُني | `--sidebar`           | `#2E2318` | The expressive surface: heroes and the auth aside           |
| **Gold** · ذهبي     | `--sidebar-primary`   | `#E0A93F` | Decoration on espresso ONLY                                 |
| **Sand** · رملي     | `--secondary`         | `#EADFCA` | Tints, quiet fills                                          |
| Brick / Green / Amber | `--destructive` / `--success` / `--warning` | `#B3291F` / `#2A7A4B` / `#D99A22` | Status only |

**Rules**

1. **Gold is never text or an icon on a light surface** (≈ 2 : 1). It lives on the espresso heroes, as a 4 px bar, a dot, or the `.signal` highlighter.
2. **Two roles, never mixed.** Palm = the product acted. Clay = the teacher decided. A screen that uses clay for its primary action uses clay nowhere else.
3. **One expressive surface per view.** The hero may carry the wash and the dot grid; the work area below it stays flat.
4. **No gradients as decoration on work surfaces, no glow, no blur** except the sticky landing header and tab bar.
5. Balance ≈ 70% papyrus + ivory, 20% ink, 10% everything else.
6. Contrast is checked, not eyeballed: body text ≥ 4.5 : 1, large text ≥ 3 : 1. `--warning-foreground` is a dark ink because it is used as text on amber tints.

### Surfaces

- **Espresso + gold:** the landing hero, the closing CTA band, the home `Hero` (`.console-hero`) and the auth aside.
- **Light papyrus:** the app shell. `.app-sidebar` re-scopes the `--sidebar-*` tokens to light values, so the same `text-sidebar-*` classes keep working while the shell stays bright. The brand tile stays espresso on it.
- **Flat:** every form, table and grading card.

## Typography

| Role    | Family                   | Weights  | Notes                                         |
| ------- | ------------------------ | -------- | --------------------------------------------- |
| Display | **Readex Pro**           | 600, 700 | Headlines, wordmark. Warm, open forms         |
| Body/UI | **IBM Plex Sans Arabic** | 400–600  | Text, forms, tables. Excellent Latin pairing  |
| Data    | **IBM Plex Mono**        | 500, 600 | Figures, kickers, chips — the "console" voice |

- Arabic line-height **1.25** on headlines, **1.7** on body. Arabic needs more air than Latin.
- **Never letter-space Arabic** (`:lang(ar)` resets tracking). Headlines use `text-wrap: balance`.
- Wrap mixed-direction snippets (`© 2026 Qayyimni`, numbers with units) in `dir="ltr"`.

## Shape and motion

- Radius `--radius` is 12 px; cards use it, the expressive surfaces use `--radius-xl` (18 px), controls use `--radius-md` (10 px).
- **Borders over shadows.** `border` (1 px, `--border`) is the default separator; `--shadow-soft` is a hairline; `--shadow-lift` belongs to heroes, popovers and sheets only.
- **Numbers** are set in IBM Plex Mono with tabular figures (`.figures`), so columns of marks line up.
- **Motion:** 120–200 ms colour, border and 1–2 px lift transitions. Nothing spins, bounces or scales on load. All animation is disabled under `prefers-reduced-motion`.
- **Print is not themed:** `@media print` drops every wash and dot grid; the exam pack is black on white and starts with the student sheet.

## Voice

Calm, exact, on the teacher's side. Short sentences. Say what the product does, then who decides.

| Do                                                | Don't                          |
| ------------------------------------------------- | ------------------------------ |
| «يقترح الذكاء الاصطناعي، ويعتمد المعلّم»          | «تصحيح آلي بالكامل»            |
| "AI suggests, the teacher decides."               | "Fully automated grading."     |
| Name the state: _suggested · approved · released_ | Hype: "revolutionary", "magic" |

Arabic first, Modern Standard with warm register. Egyptian-dialect words only in friendly microcopy, never in grades, rules or legal text.

## Regenerating assets

The SVGs in `public/brand/` are the source of truth. The mark geometry is in `src/components/Brand.tsx` (64×64 grid: loop `r=8.6` at `37,31.5`, basin `r=17.5`, stroke 5.5, dots `r=3.5`). If the mark changes, update the component and the SVGs together, then re-export the PNG and `.ico` files from `favicon.svg` and `mark.svg`.

Before shipping publicly, set absolute URLs for `og:image` and `twitter:image` in `src/routes/__root.tsx` once the production domain is known: some link scrapers ignore relative image URLs.
