# Contributing to Decision Studio

Design feedback, reproducible bugs, documentation fixes and code changes are welcome.

## Report a problem

Search [existing issues](https://github.com/Balii06/decision-studio/issues) first. Include the build, operating system, sample inputs, steps, expected result and actual result. For contrast reports, include both hex colors and the text role. For repeated generation, include the counts before and after the second run.

Use a blank file or a sanitized duplicate. Remove client names, private designs, license keys and account details from screenshots. For security concerns, contact info.decisionstudio@gmail.com privately.

## Submit a change

1. Fork the repository and create a branch from main.
2. Use Node.js 22. Run `npm ci` and `npm run build`.
3. Import `dist/community/manifest.json` in Figma desktop. Test on a blank file, then on a duplicate if the change affects existing variables.
4. Add a regression test for changed behavior and run `npm run check`. Keep generated files, local credentials and dependencies out of the commit.
5. Open a pull request describing the problem, the change and the checks you ran. Include before and after screenshots for interface changes and mention any steps you could not test.

For larger proposals, [open an issue](https://github.com/Balii06/decision-studio/issues/new) first so we can discuss the workflow. See the [roadmap](ROADMAP.md) for suggested areas to explore.
