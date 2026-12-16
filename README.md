# Decision Studio for Figma

Turn brand colors into a design system directly in Figma. Preview color scales, inspect contrast and review semantic roles before applying variables and styles. The Pro generator also builds component libraries with configurable spacing and corner styles.

This repository contains the Free and Pro plugin client. Pro activation still requires a valid license. The hosted licensing service and payment infrastructure are separate from this repository.

## Build and try locally

Use Node.js 22, npm and the Figma desktop app.

1. Run `npm ci` in the repository root.
2. Run `npm run build`.
3. In Figma desktop, choose **Plugins → Development → Import plugin from manifest** and select `dist/community/manifest.json`.
4. Open a blank design file, run Decision Studio and preview a brand color. Review the changes before applying them. Use a duplicate when testing an existing design system.

Run `npm run check` for type checking, linting, generator and interface tests, a pilot startup test and the community build.

## Source guide

- `code.ts` handles Figma messages, document operations and licensing.
- `src/` contains the color engine, tokens, generators and review logic.
- `ui.html` and `inhouse/` contain the interface. The build script combines these files.
- `tests/` contains automated checks.

## License

Copyright © 2026 Muhammad Bilal (Balii06). The original Free and Pro client code in this repository is available under the [MIT License](LICENSE). Third-party materials retain their own terms, including [Manrope](inhouse/fonts/OFL.txt). The license does not grant access to hosted services or include the private backend.
