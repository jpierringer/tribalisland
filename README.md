# Tribal Island

A 3D tribal simulation game for the browser, for Mac, Windows, phones and tablets. Lead Hero to the waterfall, light a campfire, hunt boar, knap stone tools, welcome Peng and grow a village.

Play: https://jpierringer.github.io/tribalisland/

## Layout

- `index.html`: the built game. GitHub Pages serves this. Do not edit it by hand.
- `assets/`: the characters and animals, one compressed file each. Browsers keep them between updates.
- `tribal-island-single-file.html`: made by the build, not stored here. The whole game in one file, for opening with a double click. It still needs the web for the 3D engine.
- `src/`: the game code and the page template, joined in file-name order.
- `manifest.webmanifest`, `favicon.ico`, `assets/icons/`: the app icon in every size, for the browser tab and the Home Screen. `tools/build_icons.py` draws them.
- `tools/build.py`: builds `index.html`, `assets/` and the single-file copy. The `build_hero.py` and `build_boar.py` scripts make the character models.
- `ext/`: source body meshes and motion capture used by those scripts.
- `tests/`: scripted play-throughs using Playwright.

## Build

    npm install
    npm run build

The version shown in the bottom right corner of the game comes from `package.json`, plus the build time. Raise it for every update, and add an entry at the top of `CHANGELOG.md`: the game shows it under Settings, What's new, and the build stops without it.

The character models are already built. To rebuild them:

    python3 tools/build_hero.py      # Hero
    python3 tools/build_hero.py f    # Peng
    python3 tools/build_boar.py      # boar, sow and piglets

## Credits

Body meshes from MakeHuman (see `ext/mh/LICENSE.md`). Motion capture from the CMU Graphics Lab Motion Capture Database. Rendering by three.js.
