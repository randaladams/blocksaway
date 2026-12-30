# Blocks Away

A block puzzle game for Android. No ads, no accounts, no internet permission.

- **Adventure:** 120 levels on Easy and another 120 on Hard. Collect gems; each win uncovers part of a pixel picture.
- **Daily challenge:** a new puzzle each day on Easy and Hard, rotating between gem hunt, high score and limited moves. Everyone gets the same pieces.
- **Classic:** endless play for a high score.

## Get the app

Every push to `main` builds an APK. Open the **Actions** tab, pick the newest *Android app* run, and download **BlocksAway-apk** (you need to be signed in to GitHub). Unzip it on your phone and open `BlocksAway.apk`.

## Work on it

| Folder | What's there |
| --- | --- |
| `web/` | The whole game. Open `web/index.html` in a browser to play. |
| `web/js/engine.js` | Rules, pieces and scoring |
| `web/js/levels.js` | Level difficulty and daily challenges |
| `web/js/pictures.js` | The pixel pictures, drawn as text |
| `web/js/art.js`, `stage.js` | Artwork, board drawing and controls |
| `android/` | The Android app that wraps `web/`. Open this folder in Android Studio. |
| `test/run.js` | `node test/run.js` checks the rules, all 240 levels and a year of daily challenges |

The keyboard works too: arrow keys, Enter and Escape. A TV remote sends the same keys.

`android/app/test.keystore` is a public test key. Create a private one before publishing to a store.

Fonts: Lilita One and Nunito, both under the SIL Open Font License.
