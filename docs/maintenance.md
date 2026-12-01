# Maintenance guide

## Add or update a brand

UI typography uses the local Satoshi family via `--ui-font` in
`styles/core/foundation.css`. `styles/typography.css` owns heading/action roles
and brand exceptions: Medium (500) headings/actions, Regular (400) body copy,
and authored casing except for lowercase navigation labels. Keep client fonts in `--brand-serif` / `--brand-sans`,
never in `--sans` / `--serif`, which would change controls and running copy.
APAR's Fit wordmark, supplied logo artwork, and existing brand signatures remain
independent. Small labels use at least 14px; form text uses at least 20px.

1. Edit `lib/cases/brands/<slug>.tsx`; new modules export a `CaseData` value. Keep supplied copy, colours and font stacks intact.
2. Register new modules in `lib/cases/index.ts` in the intended client order. That server-only index drives static routes, featured client cards and testimonial content. Update next links deliberately; the tests accept both case links and the `/clients` return route.
3. Add optimized artwork under `public/work/<slug>/`. The default names are `hero.jpg`, `1.jpg`, `2.jpg` and so on. `CURATED_CASE_MEDIA` in `lib/cases/motion.ts` supports named WebP exports instead.
4. Match `approach.gallery` entries to the media list. `assets.server.ts` checks files and reads image dimensions during static generation. Missing imagery keeps its brand fallback.
5. A homepage feature is a separate editorial choice in `components/home/featured/index.tsx`; add the `-480.webp` and `-960.webp` variants alongside its full WebP. Keep the existing card ratio and breakpoints.
6. Run `npm run check`, `npm run check:production`, and `npm run docs:tree`. Inspect the changed route on desktop and phone when browser access is available.

## Manish Jewellers assets

The dedicated case is `lib/cases/brands/manish-jewellers.tsx`. Its optimized
photos live in `public/work/manish-jewellers/curated/`; the hero and gallery
order are registered in `lib/cases/motion.ts`. Preserve the natural image ratios
and transparent gold portrait. The approved brand colour is `#793f48`.

To regenerate from the supplied originals, run:

```sh
node scripts/export-manish-media.mjs '<shoot-folder>' '<monogram-file>'
```

The export caps images at 1600 × 1800, keeps transparency and records provenance
in `docs/case-media-sources.json`. Originals stay outside `public/`. MJ has one
client-directory card and a labelled campaign-line testimonial. It is excluded
from the homepage Featured Work grid and moving client logos; existing bento
imagery is unchanged. Use approved client wording before replacing its campaign
line with a testimonial attribution.

## Interface icons

Choose website UI icons from the [21st.dev Lucide collection](https://21st.dev/community/icons/lucide).
Use the [21st.dev Tabler collection](https://21st.dev/community/icons/tabler) for social brand marks.
For Lucide icons, use the installed `lucide-react` package. For shared controls, register the icon in
`components/ui/icon-sprite.tsx` and use `UiIcon` so it inherits the control’s size and colour.
Give icon-only buttons an accessible name and keep decorative SVGs hidden from screen readers.

## Structure and boundaries

Shared spacing lives in `styles/core/foundation.css`: `--space-section` for
section padding, `--space-section-sm` for shorter transitions, `--space-heading`
between headings and content, and `--space-content` for related copy/actions.
`--space-page-top` includes room for the fixed navigation. `styles/mobile.css`
sets the phone rhythm. Keep full-screen artwork, the two-column desktop work
grid and the one-card phone layout on their own geometry; these tokens do not
replace image aspect ratios or scene heights.

Navigation and footer links retain the text-only treatment with larger hit
areas. Navigation underlines animate transforms and also identify the current
route and keyboard focus. The aesthetic selector uses labelled toggle buttons
(not tabs without tab panels); its visible dots sit inside larger click targets.

The homepage bento is defined in `components/home/home-image-bento.tsx`; each entry owns its brand link, crop and named grid area. Desktop and phone compositions live in `styles/home-flow.css`. Export additions with `node scripts/export-home-bento.mjs --image <source-file> <output-name> <width>` to create 640px and full-size WebPs without copying originals into production. Match the exported dimensions in the entry and keep both layouts' grid areas in sync.

- `app/`: route composition, metadata and the private voice upload endpoint.
- `components/`: UI grouped by feature; shared motion and media have their own folders. Import concrete files rather than broad barrels that pull unrelated effects into a browser bundle.
- `lib/cases/types.ts`: shared type-only contracts. Do not import types from rendering components.
- `lib/cases/index.ts` and `assets.server.ts`: server-only content and disk access. Client code receives the fields it needs as props.
- `styles/core/`: the former global stylesheet split into named sections. These files concatenate in the exact original order via `styles/globals.css`.
- `styles/mobile.css`: final override layer. Static phone text, native scrolling and one featured card at a time are intentional.
- `styles/surfaces.css`: restrained editorial accents and desktop hover surfaces. Shared page backgrounds use `--surface` (white) and `--surface-soft`; no paper-grain overlay is applied. Client artwork and the dark galaxy exhibit retain their own palettes.
- `design-source/`: editable and original files. The active logo fonts still live in `public/fit-devnagari/`; unused font experiments are archived outside public assets.

Do not shorten code by compressing shaders, merging unrelated effects or hiding ownership. A small module with clear lifecycle cleanup is easier to maintain than fewer long lines.

## Performance checks

`npm run check:production` measures gzip bytes for each route's JavaScript and CSS, including ancestor layouts. The limits in `performance-budgets.json` are regression ceilings, not targets to inflate to. Investigate increases before changing a limit. The report does not include photographs, runtime scene downloads or user network/CPU conditions.

Keep responsive `srcSet` images, explicit image dimensions, lazy loading below the fold, and viewport/visibility gating for scenes. Do not move source originals into `public/`, eagerly import Three.js scenes at the layout, or re-enable text animation on phones.

Phone layouts use the shared 900px/touch motion policy. Navigation switches earlier, at 1100px, to leave room for all desktop links. Below 601px the Work index uses normal flex flow and disconnects masonry observers. Test a menu open/resize cycle when changing either boundary; it must release the scroll lock and keyboard focus.

`SmoothScroll` owns the only Lenis instance and uses GSAP's ticker (no second
RAF loop). Desktop same-document anchors are intercepted before Next's link
handler; other routes, query changes, modified clicks and locked menus retain
their normal navigation. The URL hash is preserved and a completed glide moves
focus without scrolling again. Existing scroll margins/padding are respected.
`SlowMo` only updates visible media frames and removes its velocity ticker when
motion settles. Both integrations clean up on breakpoint/route changes.

The root `.gitignore` preserves local uploads outside version control; `.vercelignore` also excludes originals from direct CLI uploads. Git-based deployments already omit ignored local archives. The site still deliberately ships its optimized photos, fonts, models and videos.

## Verification and delivery

The offline tests check case links, image/video existence, image dimensions, resolved source imports, client/server separation and galaxy stroke recovery. Browser scripts live in `e2e/` and require a permitted browser connection. A build passing is not visual proof.

Before an authorized push: run the checks, inspect `git diff --check`, review changed files, and verify the intended remote and branch. Keep existing user changes and raw source files separate from generated output. Do not change backend credentials, storage, fonts or brand palettes as a cleanup shortcut.

Historical decisions in `docs/adr/` retain the filenames and trade-offs from when they were written. Use this guide and the current tree for present-day file locations.
