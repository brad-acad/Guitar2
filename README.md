# 🎸 Fretboard — Learn Guitar

Interactive guitar learning app with chords, blues riffs, scales, lessons, and a metronome.

---

## Setup (Mac)

### Step 1: Install Node.js (one time only)

1. Go to https://nodejs.org → click Download → run the installer

### Step 2: Run locally

```
cd ~/Downloads/guitar-app
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

---

## Deploy Online (so it works on iPhone/iPad)

### Using Vercel (free, 2 minutes):

1. Build the app:
   ```
   npm run build
   ```
2. Go to https://vercel.com → sign up → Add New → Project
3. Drag the `dist` folder in
4. Done! You get a URL like `guitar-app.vercel.app`

### Add to iPhone/iPad Home Screen:

1. Open the Vercel URL in **Safari** on your iPhone or iPad
2. Tap the **Share button** (the square with the arrow pointing up)
3. Scroll down and tap **"Add to Home Screen"**
4. Tap **"Add"**

That's it! It now appears as an app on your home screen — full screen, no browser bars, with its own icon. It also works offline after the first load.

---

## What's Inside

- 📚 **Lessons** — 6 structured lessons from first chord to barre chords
- 🎵 **Blues Riffs** — 6 blues riffs with tab notation and audio playback
- 🎼 **Scales** — 5 essential scales with interactive fretboard diagrams
- 🎶 **Chords** — Full chord library with audio
- ⏱ **Metronome** — Adjustable BPM with visual beat indicators
