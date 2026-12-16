# Decision Studio for Figma

Turn three brand colors and a set of fonts into Figma variables and styles. Review contrast and see which variables will be added or updated before you change the file.

[Project website](https://decision-studio.ecision.workers.dev/) · [Build locally](#build-and-try-locally) · [Roadmap](ROADMAP.md) · [Contribute](CONTRIBUTING.md) · [Color library](https://github.com/Balii06/decision-studio-core)

| 01 · Choose colors and type | 02 · Review the proposed changes |
| --- | --- |
| ![Setup panel with three brand colors and a live type specimen](free-setup.png) | ![Review panel showing variable counts and contrast checks](free-review.png) |

### From preview to Figma

Try the sample palette with **#6366F1**, **#EC4899** and **#8B5CF6**. Inspect the contrast pairs and variable counts. Go back to adjust the colors or choose **Generate in Figma** to apply the changes. Find the result in Variables and Styles.

<details>
<summary>Watch the setup, review and generation walkthrough (GIF)</summary>

![Decision Studio moves from color setup to a change summary, generation progress and a list of created styles](walkthrough.gif)

</details>

The screenshots and animation show the Review Pilot build with sample data. Controls and counts can vary in the community build. Contrast checks cover the tested color pairs. Verify your final layouts separately.

### What's included

The Free workflow creates light-theme foundations. Pro adds component generation and options for spacing and corner styles.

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
