# The Hunt App

A Tibia toolkit for Windows and Android: loot splits, hunting spots, hunt prep, boss timers, market prices and a pile of calculators, all in one place.

## Download

Always the latest version:

| | |
|---|---|
| **Windows (portable, no install)** | [Releases](https://github.com/renancamilo1212/the-hunt-app/releases/latest): `TheHuntApp-Portable-<version>.exe` |
| **Windows (installer)** | [Releases](https://github.com/renancamilo1212/the-hunt-app/releases/latest): `TheHuntApp-Setup-<version>.exe` |
| **Android** | [TheHuntApp.apk](https://github.com/renancamilo1212/the-hunt-app/releases/latest/download/TheHuntApp.apk) |

- Updates install over the top and keep your data.
- The version you're on is shown under the app name in the menu.

## What's in it

**Home:** your character, today's boosted creature and boss, today's hunts, price alerts, and quick links.

**Party**
- **Loot split:** paste the party hunt analyser and get who pays whom.

**Live**
- **Daily board:** boosted creature, boosted boss, Rashid's city and server-save countdown.
- **Friends online:** who's on, with level-up alerts.
- **Market prices:** item prices for your world, price history, alerts, and reading prices from a Market screenshot.
- **Boosted hunt:** where to hunt today's boosted creature, ranked for your level and vocation.
- **Suggested hunts:** hunting places for your level, split into **solo** and **duo** (pick your partner's vocation and level).
- **Suggested quests:** quests for your level with rewards, dangers and a solo-or-team hint. Tick the ones you've done (per character).
- **Hunt prep:** pick a creature or a hunting spot and get what to wear, what to hit with and what to bring.

**Trackers**
- **Boss timers:** cooldowns with alerts. Boss kills are logged from Tibia's own screenshots.
- **Reminders**
- **Hunt history:** profit and exp per hour, per spot.
- **Level history**
- **Bestiary:** kill progress from your hunts, plus every creature's loot with measured drop chances. Search an item to see who drops it.

**Planners**
- Charm planner
- Wheel of Destiny
- Wheel optimizer
- Weapon proficiency
- Suggested gear

**Calculators**
- Exercise weapons
- Offline training
- Imbuements
- Weekly tasks
- Charm damage
- Exp share
- Stamina
- Blessings
- Levelling
- Leech
- Forge
- Damage calculator

**App**
- **Settings & backup:** save everything to a file and restore it on another PC.
- **Auto-update:** the Windows app checks GitHub every few hours, downloads the new version in the background (size and SHA-256 checked) and installs it when you quit or click **Restart now**. The Android app shows a banner with the download link.

### Windows extras
- **Shift + Numpad Enter** brings the app up from anywhere (you can change the hotkey).
- Tray icon with timers, compact always-on-top overlay, and start-with-Windows.
- Desktop notifications for bosses, reminders, friends and price alerts.
- **Ctrl + K** searches everything.

### Android extras
- Phone notifications for boss timers and reminders, even with the app closed.

## Where the data comes from
- **TibiaData** ([api.tibiadata.com](https://api.tibiadata.com)): characters, worlds, boosted creature and boss.
- **TibiaWiki** ([tibia.fandom.com](https://tibia.fandom.com)): creatures, items, hunting places and sprites.
- **Tibia's own screenshots folder:** read only, for level-ups and boss kills.

The app **never** touches the Tibia client: no memory reading, no packets, no input sent to the game, and no changes to your Tibia settings. It's not a bot.

Requests identify themselves honestly as `HuntDosMininu/1.0`.

## Building it yourself

Everything lives in [`the-hunt-app/`](the-hunt-app).

```powershell
cd the-hunt-app
npm install
npm test
npm start        # run it
npm run dist     # build the Windows exe into dist/
npm run loot     # refresh the creature and drop data from TibiaWiki (GitHub also does this on the 1st of every month)
```

To build the Android APK you need JDK 21 and the Android SDK. Then run `sh build-apk.sh` from `the-hunt-app/mobile`. It writes `dist/TheHuntApp-<version>.apk`.

Pushing to `main` makes GitHub Actions build both and publish a release for the version in `package.json`.

## Support

If the app helps you, you can [buy me a coffee](https://buymeacoffee.com/firebass). It goes to feeding my cat 🐈‍⬛

---

Tibia, its art and its sprites belong to CipSoft GmbH. This is a fan-made, personal-use tool that isn't affiliated with or endorsed by CipSoft.
