# One Page Quest Treasurer

A companion web app for the dice game **One Page Quest**. Roll or enter your dice, track upgraded face and combination values, and automatically calculate your exact attack Power.

## Features

- **Dice Rolls**
  - Roll 1–5 dice (default: 5) with tap-to-fix highlighting.
  - **Reroll** non-fixed dice, **Undo** the last reroll, or start a **New Hand**.
  - **Enter Faces** modal for players using physical dice.
- **Faces & Combos Tables**
  - Customize **Strength**, **Accuracy**, and **Gold** values (0–20) for all 6 die faces and all 7 combinations (*Pair*, *Two Pair*, *Three of a kind*, *Parity*, *Full House*, *Four of a kind*, *Five of a kind*).
  - Changes are saved automatically in your browser (`localStorage`), with a confirmation-protected **Reset defaults** option.
- **Automatic Power Calculation**
  - Detects exact combinations from your fixed dice (including *Parity*: 5 dice all even or all odd with all 3 different values represented).
  - Applies the Strength rounding rule: if total Strength > 20, it is rounded down to the nearest multiple of 10 (e.g., 36 → 30, 89 → 80).
  - Displays `Strength [sum] x Accuracy [sum] = Power [score]` with the final score highlighted.
- **Light & Dark Theme**
  - Toggle between dark and light mode anytime via the header icon.

---

## Add as an App Icon on Your Phone

Hosted on GitHub Pages, you can add the web app to your home screen so it opens like a native app:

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

---

## Disclaimer

This is an unofficial, fan-made companion app for *One Page Quest*. It is not affiliated with, endorsed by, or sponsored by the game's designer or publisher. All code and icons in this repository are original.
