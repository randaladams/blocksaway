# Blocks Away

A block puzzle game for Android. No ads, no accounts. The app goes online only when you tap **Check for update** in Settings.

- **Adventure:** 10 pixel pictures, each its own puzzle. Every square is a level: win it to uncover it. Levels start again at 1 in each picture and climb from easy to very hard. Levels ask for gems or a total number of blocks.
- **Clean sweep:** empty the whole board for a bonus.
- **Daily challenge:** a new puzzle each day on Easy and Hard, rotating between gem hunt, high score and limited moves. Everyone gets the same pieces.
- **Classic:** endless play for a high score.

## Get the app

On your Android phone, download [BlocksAway.apk](https://github.com/randaladams/blocksaway/releases/latest/download/BlocksAway.apk) and open it. Android will ask you to allow installs from your browser.

Every push to `main` builds a new version and updates that link. Installing it over the old one keeps your progress.

## Work on it

| Folder | What's there |
| --- | --- |
| `web/` | The whole game. Open `web/index.html` in a browser to play. |
| `web/js/engine.js` | Rules, pieces and scoring |
| `web/js/levels.js` | Level difficulty, goals and daily challenges |
| `web/js/pictures.js` | The pixel pictures, drawn as text |
| `web/js/art.js`, `stage.js` | Artwork, board drawing and controls |
| `android/` | The Android app that wraps `web/`. Open this folder in Android Studio. |
| `test/run.js` | `node test/run.js` checks the rules, every level and a year of daily challenges |

The keyboard works too: arrow keys, Enter and Escape. A TV remote sends the same keys.

`android/app/test.keystore` is a public test key. Create a private one before publishing to a store.

Fonts: Lilita One and Nunito, both under the SIL Open Font License.
