# In-house UI

The development build adds this UI experiment to the shared generator. Community UI and published packages are unchanged.

Build with `node build.mjs --development`, then import `dist/development/manifest.json` through Figma's development plugin menu. Existing imports of the root manifest continue to use the original UI.

The `ui.css`, `panels.html`, and `ui.js` files are integrated by `scripts/build-inhouse-ui.mjs`. Integration points fail explicitly if the shared UI changes. The extra page-navigation handler in `code.ts` only runs in development.

The interface uses bundled Manrope (Google Fonts, https://github.com/google/fonts/tree/main/ofl/manrope). Its original font and OFL license are in `fonts/`; the build embeds both in the HTML so no font network request is needed. UI icons are original inline SVGs on a 24px grid. The interface font does not override the user's generated design-system fonts.

Run `node --test tests/inhouse-ui.test.mjs` for integration, input normalization, and semantic-preview checks. Also run the existing typecheck, lint, and generator tests.

Before promoting to Community, verify in Figma at 520 × 720 in both themes: saved font pairing, invalid supporting colors, Free and Pro previews, automatic contrast fixes, foundation reuse, generation with QA findings, and completion-page navigation. The sample illustrates semantic colors; it does not reproduce generated components or guarantee that Figma-local fonts are available to the HTML UI.
