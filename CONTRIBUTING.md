# Contributing to Cutloom

Use Node.js 24. Run `npm ci`, then `npm start`. Keep the editor usable without credentials. Add a regression test under `test/` for changes to selection, transitions or vision response validation.

Before opening a pull request, run `npm run check`. To reformat changed sources, run `npx prettier --write src test server.mjs build.mjs`.

For a change to playback or rendering, check the following in the local app.

1. Load Afterglow. Confirm four shots and 12.40 seconds with Fade blur.
2. Change the tempo, use Auto Cut, reorder a shot and undo the edit.
3. Import two short videos. Trim one, turn on its audio and export in 9:16.
4. Play the downloaded MP4. Check duration, aspect ratio, audio and the transition boundary.
5. Describe the result, OS, browser and Node version in the pull request.

Use media that you have permission to share. Exclude credentials, client footage, render outputs, personal data and local paths from issues and patches. For bugs, include the smallest reproducible example and the expected and observed behavior.
