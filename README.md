# One Page Quest Treasurer

An unofficial, fan-made companion app for the solo dice game **One Page Quest**.
It rolls your dice, detects the combination you fix, and calculates **Power** and **Gold** for you, so you can focus on the game instead of the arithmetic.

> Not affiliated with or endorsed by the designer or publisher of *One Page Quest*.

## Features

### Dice Rolls

- **1 to 5 dice** (button *Dice: N*, default 5).
- **Tap a die to fix / unfix it.** Fixed dice are highlighted and are not rerolled.
- **Reroll** rerolls all unfixed dice, with a short spin animation.
- **Undo** steps back through your previous rolls (up to 20 steps).
- **New Hand** unfixes everything and rolls all dice again.
- **Enter Faces** lets you type in a roll you made with real dice:
  all six faces are shown at the top, tap one to add it to the selection below the divider
  (up to the current number of dice), tap a die in the selection to remove it again.
  *Apply Roll* becomes active once the selection is complete.
- **Automatic combination detection** for exactly the fixed dice:
  Pair, Two Pair, Three of a kind, Parity (5 dice, three different values, all odd or all even),
  Full House, Four of a kind, Five of a kind.
- **Power calculation:** `Strength x Accuracy`, where Strength and Accuracy are the sum of the
  fixed dice's face values plus the combination's bonus. Strength above 20 is rounded down to the nearest ten.
  Gold earned is shown below the result.

### Faces and Combos tabs

- Edit the **Strength / Accuracy / Gold** value of every die face and every combination (range 0-20).
- Tap a number to open the inline `-` / `+` editor; tap anywhere else to close it.
- **Reset defaults** (with confirmation) for each table separately.
- Your values are saved automatically on your device.

### Display

- **Dark theme by default**, switchable to a light theme with the sun/moon button (choice is remembered).
- **Color coding** of the table values (button top left): green for low values through yellow and orange to red for high values. Can be switched off.
- Designed mobile-first (portrait phone), works on desktop too.

### Offline

- Works **offline** after the first visit.

## Install on your phone (recommended)

### Android

1. Open https://hannes77a.github.io/OnePageQuest-Treasurer/ in **Google Chrome**.
2. Tap the **three-dot menu (`⋮`)** in the top-right corner.
3. Tap **Add to Home screen** → **Install** / **Add**.
4. The **One Page Quest Treasurer** icon now appears on your home screen.

### iPhone / iPad

1. Open https://hannes77a.github.io/OnePageQuest-Treasurer/ in **Safari**.
2. Tap the **Share icon** (square with an upward arrow) at the bottom of the screen.
3. Scroll down and tap **Add to Home Screen**.
4. Confirm the name and tap **Add** in the top-right corner.

## Updates

The app updates itself in the background. After a new version has been published, **close and reopen** the app once (sometimes twice) to see it.

## 

## Disclaimer

This is an unofficial, fan-made companion app for *One Page Quest*. It is not affiliated with, endorsed by, or sponsored by the game's designer or publisher. All code and icons in this repository are original. *One Page Quest* and its rules belong to their respective owners. T
