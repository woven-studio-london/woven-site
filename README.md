# woven-site

The Woven Studio landing page, in English (`index.html`) and Traditional Chinese (`zh-hant/index.html`),
the founders' photos and a vendored copy of the Woven Studio design system in `ds/`. No build step and no
third-party requests: the fonts are self-hosted.

## Design system

`ds/` is the web layer of the Woven Studio design system, copied from the design system artifact
(<https://claude.ai/artifact/VeEY75BVz6RjgBWxk3BX95>, version `1795530811-8da3`):

| File | What it is |
|---|---|
| `ds/tokens.json` | The tokens, unchanged. |
| `ds/tokens.css` | CSS custom properties and `@font-face` rules generated from `tokens.json`. Regenerate it, don't edit it. |
| `ds/bundle.css` | The `n-` component classes, unchanged except that the Google Fonts `@import` is removed. |
| `ds/fonts/` | Albert Sans (variable) and Federo, with their SIL OFL licences in `ds/licenses/`. |

The page takes every colour, font, space and radius from these tokens, and uses the system's
components where one exists: `.n-display` for Federo (tagline, nav wordmark, footer lockup),
`.n-deco-rule`, `.n-mark` for the Crown, `.n-btn`, `.n-badge` and `.n-on-navy` on the navy
sections. Page-specific layout (the framed title page, the sunburst, the thread, the numbered parts) is
written in `studio.css` on top of the tokens.

Where the page departs from the design system (the oversized tagline, the sunburst behind it, Federo
three times, the mark drawn and highlighted as a diagram, navy sheets top and bottom, the stepped brass
frame, the thread and the numbered plates), it does so under the approved marketing-page exceptions in
HQ's ADR 0005 (`woven-studio/docs/decisions/0005-marketing-page-exceptions.md`).

To update the system: copy the new `tokens.json`, `components/bundle.css` and `fonts/` from the
artifact, drop the `@import` line from `bundle.css`, and regenerate `tokens.css`.

## Preview

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Languages

`index.html` (English) and `zh-hant/index.html` (Traditional Chinese, for readers in Hong Kong and Taiwan) share
`studio.css` and `studio.js`. Edit both pages together: the copy differs, the markup should not. The script's
words (Copy, Copied, the GoatCounter opt-out) sit in `data-` attributes on each page, so the script carries no copy.
When you change `studio.css` or `studio.js`, bump the `?v=` on their links in both pages.

- **Switch:** EN / 繁中 in the nav, as on the JTBF pages; each page links the other with `hreflang`
  (`en-GB`, `zh-Hant`, and `x-default` pointing at English).
- **Chinese type:** Federo has no Chinese glyphs, so the Federo headings fall back through `--font-display` to Noto Sans TC,
  PingFang TC or Microsoft JhengHei. `studio.css` sets the Chinese big type a step smaller under `:lang(zh)`.
- **Copy:** written in Chinese rather than translated, in neutral vocabulary that reads naturally in both places,
  with 「」 quotes (HQ `docs/studio/marketing.md`, "Audiences and languages").

## Sections

The page is laid out as a programme. One brass thread runs down its spine from the title page to the closing
sheet, drawn as you scroll (`studio.js`); blocks marked `.over` sit on the thread and hide it.

1. Title page: a navy sheet in a stepped brass frame, the tagline in Federo over a sunburst, the intro sentence beneath.
2. I, the work: one card per work (icon, name, one line). Two to a row either side of the thread; a single work sits
   centred. To add a work, add an `<li>` to `.works` in both pages.
3. II, how we work: the Crown as a diagram. The weft is our three principles, the warps our five disciplines;
   hovering one lights its thread. Below 900px the diagram becomes two lists, each item with a small mark.
4. III, the founders: "Where people meet technology." Christine sits one side of the spine and Morris the other,
   each an `article.founder` card with a small portrait, the name set as a label (`h3.eyebrow`), a short line and a
   LinkedIn link (`a.profile`). Portraits are 640px square and black and white in the file itself (`photos/`).
5. IV, the closing sheet: contact, socials and the studio lockup.

Without JavaScript or with reduced motion nothing animates: the head sets `html.motion` only when motion is welcome.

Colours and type follow the Woven Studio design system (`@woven-studio-london/tokens`).

## JTBF landing page

`jtbf/index.html` (English) and `jtbf/zh-hant/index.html` (Traditional Chinese) share `jtbf/jtbf.css` and
`jtbf/waitlist.js`, and use the same `ds/` tokens and `n-` components as the studio page, under ADR 0005.
Edit both pages together: the copy differs, the markup should not.
When you change `jtbf.css` or `waitlist.js`, bump the `?v=` on their links in both pages so browsers fetch the new file.

- **The scroll stage** (`jtbf/home.css`, `jtbf/home.js`, on top of `jtbf.css`): the top of the page is one pinned screen driven by scroll.
  A few firms' logos orbit the waitlist on a spiral; the logo's red dot grows into a red field where a statement lights up word by word;
  the dot then lands on the logo's two bars, which become a four-bar chart, and hops from step to step (Find, Tailor, Apply, Track).
  Without JavaScript, or with reduced motion, the same markup shows as three plain bands (hero, statement, steps): the head sets
  `html.motion` only when motion is welcome, and every moving rule hangs off that class. Below the stage the sections lift in as they
  arrive and a marquee of more firms runs under "Who it's for". Bump `?v=` on `home.css` and `home.js` in both pages when they change.
- **Company logos:** `jtbf/logos/*.png` (128 px) are copies from [Logo.dev](https://logo.dev), named by JTBF company slug, so the page
  still makes no third-party requests. The first 24 in the page's markup are the hero spiral; the rest are the marquee. To add one:
  `https://img.logo.dev/<domain>?token=<the publishable key in jtbf-personal-api/frontend/js/config.js>&size=128&format=png`.
  The footer credits Logo.dev; keep that line.
- **Chinese page flag:** the Traditional Chinese page is behind the `zhHant` flag in `jtbf/flags.js` (Morris, 2026-12-08). While it is off,
  the EN / 繁中 switch is hidden, `zh-hant/` is `noindex` and sends visitors to the English page, and neither page carries `hreflang` links.
  Preview it in one browser with `/jtbf/zh-hant/?flag=zh-hant` (`?flag=-zh-hant` turns it back off). To launch it: set `zhHant: true`,
  remove the `noindex` meta and the redirect script from `zh-hant/index.html`, and restore the three `hreflang` links and
  `og:locale:alternate` in both heads.
- **Waitlist:** a Kit (kit.com) form. Each page posts to its own Kit form, so the confirmation email
  arrives in the page's language: English to "JTBF waitlist" (ID `10246510`), Chinese to "JTBF waitlist (繁中)"
  (ID `10247013`). Both use double opt-in, and the ID sits in each form's `action`. Change the emails in both forms. A hidden `fields[language]` input (`en` or `zh-hant`) fills the Kit custom
  field `language`. Without JavaScript the form posts straight to Kit; with it, `waitlist.js` submits in place,
  shows the thank-you (double opt-in: "check your inbox") and counts a GoatCounter event `jtbf-waitlist-signup`.
- **Icon:** `jtbf/icon.svg` is `assets/icon.svg` from `woven-jtbf` (main); `apple-touch-icon.png` is its PNG at 180 px.
  `og.png` (1200 x 630) is a screenshot of `jtbf/og.html`: edit that file, re-render it, and bump `?v=` on `og:image` in both pages.
- **How it works clips (no longer on the page):** `jtbf/how/step-1..4.mp4` (600 px square, muted, on the page's cream) with a poster `.jpg` each, cut from the
  14 December Threads video (HQ `marketing/assets/jtbf-four-steps/four-steps.html`) by `jtbf/how/render-clips.cjs`,
  without its header and caption band. No app screens (Morris, 2026-11-30), so they stay true as the app changes.
  `waitlist.js` plays them one at a time, step 1 to 4 and round again, while the steps are on screen; the others show their poster. With reduced motion only the posters show. Both pages use the same clips.
- **Before launch:** no prices and no exact launch date in public: "January 2027" / 「2027 年 1 月」 (Morris, 2026-11-26).

## JTBF brand guideline

`jtbf/brand/` is the public edition of the JTBF brand guideline (Morris, 2026-12-24), linked from the footer of both JTBF pages. It is built, not
written by hand: change the words in `jtbf-brand/source/` (beside the repos), then run `node source/build.mjs && node source/site.mjs <this repo>`.
The build leaves out internal notes and only uses pictures that have already been posted.

## JTBF legal and support pages

`jtbf/privacy/`, `jtbf/terms/` and `jtbf/delete-account/` are written by `woven-jtbf` (`pnpm legal:pages ../woven-site`, from `src/legal/`):
change the wording there, not here. `jtbf/support/` (the App Store Support URL) is written by hand in the same markup and `legal.css`.
Each page's footer links the others, Support included; the generator doesn't know the support page yet, so re-add its footer link after a regenerate
until `scripts/legal-pages.mjs` writes it. No prices and no launch date on these pages.

## Keepsake page

`keepsake/index.html` is the Weft bowl, the studio's stoneware keepsake, at `wovenstudio.london/keepsake/`.
It is unlisted: no other page links to it, and it is marked `noindex` so search engines leave it out; share the address directly. It is one self-contained page
(inline CSS and SVG, and the 3D bowl in an inline script) built from the Weft bowl spec artifact
(<https://claude.ai/artifact/MumvhdBqRmCpiWzQWqhpQb>), with the fonts taken from `ds/fonts/` and three.js r128
(MIT) vendored as `keepsake/three.min.js`, so it makes no third-party requests. It has no GoatCounter.

## Icons

`favicon.svg` is the Crown in one ink (brand-navy, white in dark mode), as `docs/studio/brand.md` asks for favicons. `apple-touch-icon.png` (180 × 180) is the reversed Crown on brand-navy, for home-screen bookmarks.

## Still to fill

- JTBF's icon is copied from `woven-jtbf` branch `jtbf/app-icon`; update it here if it changes.

## Short links

`jtbf/ig/`, `jtbf/th/`, `jtbf/x/` and `jtbf/li/` are redirect pages for the profile links on
Instagram, Threads, X and LinkedIn: `wovenstudio.london/jtbf/ig` forwards to `/jtbf/` with the
`utm_medium=bio` tags from HQ's `marketing/metrics.md`, so GoatCounter still sees the source.
GitHub Pages has no server redirects, so each is a tiny page with a meta refresh and
`location.replace`, marked `noindex` with the landing page as canonical.

## Search engines

`robots.txt` lets every crawler in and points at `sitemap.xml`. The sitemap lists the indexable pages
only: when a page is added, or a `noindex` comes off (for example `jtbf/zh-hant/` when its feature flag
turns on), add it there. The two studio pages carry `Organization` structured data in their `<head>`;
keep its profile links the same as the footer's. Targets and findings live in HQ `marketing/seo.md`.

`google4fd2369caa05b2e2.html` proves to Google Search Console that the studio account owns the site: never
delete it. `og.png` (1200 x 630) is the studio's link preview, a screenshot of `og.html`: edit that file,
re-render it, and bump `?v=` on `og:image` in `index.html` and `zh-hant/index.html`.

## Lam Lam Tongue menu

Lam Lam Tongue's home is `lamlamtongue/index.html`; each event is its own page, `lamlamtongue-<event><year>/index.html`, sharing
`lamlamtongue/menu.css`, `event.css` and the scripts beside them. An event page changes with the date: the invitation before, the menu on the
day, the photos after. Photos live in a private folder in the studio's Google Drive, reached through a Google script (`woven-lamlamtongue/drive`, at the
address in each page's `llt-photos` meta tag), never in this public repo; if it's down the menu still shows. Dates, area and seats are in
`lamlamtongue/events.js`; each event's guest code (8 letters and numbers, typed on the event page to open the photos) is only in the script, never here. Seats are asked for on the event page and answered on the host's page while `registration: true` is set both in `events.js` and in the script's own list; `events.js` alone only shows the form. Set it in `events.js` only once the script can send email (`woven-lamlamtongue/drive/README.md`). Before an event has a date, `interest: true` with `dates` (and optional `notes` under a day) makes its page ask who's interested and which days they could make; the host's page adds the answers up. The script's list needs the same `interest` and `dates` first. Once the date is set, swap them for `starts`, `ends` and `opens`, and give the page its menu, as in `lamlamtongue-christmas2026/`. `lamlamtongue/host/` is the host's page. `lamlamtongue/brand/index.html`
is the public copy of the brand guideline, written by `lamlamtongue-brand/source/web.py`: edit the guideline, not this copy.
To add an event, copy an event page, change `data-event` and its title (the `h1`; the bar above it leads home), add it to `events.js` and to the script's own list, and add its poster to the home page. Bump `?v=` when a script or stylesheet changes.
A past event is a component: `pastEvent({ title, when, line, href, photos, frames })` in `lamlamtongue/past-event.js`, styled by `past-event.css`. It returns the event's words, photo grid and candlelit look, ready to add to any Lam Lam Tongue page; the notes at the top of the file explain each part. The home page uses it for every event that is over, with the photo order and framing from `photos` in `events.js`.

The menu below was first a page of its own. `lamlamtongue-christmas2026/index.html` is a Christmas party menu at `wovenstudio.london/lamlamtongue-christmas2026/`, in the **Playful** variant: colours are copied
by name into `menu.css` from `woven-platform` `packages/tokens/src/variants.ts`, with Limelight in `lamlamtongue/fonts/` and Jost from `jtbf/fonts/`.
It is unlisted: no other page links to it, it is marked `noindex`, and it stays out of the sitemap.
Its logo is in `lamlamtongue/brand/`: the two-line logotype (the page title on narrow screens), the horizontal one (from 700 px), the lips-and-tongue mark and `icon.svg`, each drawn as vectors. `favicon.svg` is the mark with wider gaps for tab size; `apple-touch-icon.png` (180 px, square corners) is `icon.svg`. The tomato red (`#ee4b3a` on dark, `#e23b2e` on light) belongs to this brand, not to the Playful variant.
Each course is a `<section class="course">`; `arch` puts one featured course under the arch. Bump `?v=` on `menu.css` when it changes.
Diet and allergen tags are icons only (`.tags`), from the symbols at the top of the page, with the legend in the footer. Confirmed on 2026-12-22, and on 2026-12-24 for the changed dishes; check them again if a recipe changes.
The link preview `lamlamtongue/og.png` (1200 x 630) is a screenshot of `og.html` and names no event, so other Lam Lam Tongue pages can use it. Bump `?v=` on `og:image` when it is re-rendered.
