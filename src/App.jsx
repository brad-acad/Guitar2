import { useState, useEffect, useRef, useCallback } from "react";

// ─── Audio Engine (Web Audio API) ───
const AudioEngine = (() => {
  let ctx = null;
  const getCtx = () => {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  };

  const playNote = (freq, duration = 1.2, delay = 0, volume = 0.12) => {
    const c = getCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    const filter = c.createBiquadFilter();
    osc.type = "triangle";
    osc.frequency.value = freq;
    filter.type = "lowpass";
    filter.frequency.value = 2200;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    const now = c.currentTime + delay;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.start(now);
    osc.stop(now + duration);
  };

  const playChord = (frequencies) => {
    frequencies.forEach((f, i) => playNote(f, 1.8, i * 0.04, 0.1));
  };

  const playClick = (accent = false) => {
    const c = getCtx();
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.value = accent ? 1200 : 800;
    osc.connect(gain);
    gain.connect(c.destination);
    const now = c.currentTime;
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.1);
  };

  const playBluesNote = (freq, duration = 0.4, delay = 0, volume = 0.18) => {
    const c = getCtx();
    const osc = c.createOscillator();
    const osc2 = c.createOscillator();
    const gain = c.createGain();
    const distortion = c.createWaveShaper();
    const filter = c.createBiquadFilter();
    osc.type = "sawtooth";
    osc.frequency.value = freq;
    osc2.type = "square";
    osc2.frequency.value = freq * 1.002;
    const samples = 256;
    const curve = new Float32Array(samples);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = (Math.PI + 3.5) * x / (Math.PI + 3.5 * Math.abs(x));
    }
    distortion.curve = curve;
    filter.type = "lowpass";
    filter.frequency.value = 1800;
    filter.Q.value = 2;
    osc.connect(distortion);
    osc2.connect(distortion);
    distortion.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    const now = c.currentTime + delay;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.setValueAtTime(volume * 0.8, now + duration * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  };

  return { playNote, playChord, playClick, playBluesNote, getCtx };
})();

// ─── Guitar Data ───
const STRING_OPEN = [329.63, 246.94, 196.0, 146.83, 110.0, 82.41];
const STRING_NOTES = ["e", "B", "G", "D", "A", "E"];
const fretFreq = (stringIdx, fret) => STRING_OPEN[stringIdx] * Math.pow(2, fret / 12);

const CHORDS = {
  Em: { name: "E minor", fingers: [0, 0, 0, 2, 2, 0], mute: [], difficulty: 1, category: "open", notes: "The easiest chord — just two fingers" },
  Am: { name: "A minor", fingers: [0, 1, 2, 2, 0, -1], mute: [5], difficulty: 1, category: "open", notes: "Another essential minor chord" },
  C: { name: "C major", fingers: [0, 1, 0, 2, 3, -1], mute: [5], difficulty: 1, category: "open", notes: "One of the most common chords in music" },
  D: { name: "D major", fingers: [2, 3, 2, 0, -1, -1], mute: [4, 5], difficulty: 1, category: "open", notes: "Bright, happy sound — only strum top 4 strings" },
  G: { name: "G major", fingers: [3, 0, 0, 0, 2, 3], mute: [], difficulty: 2, category: "open", notes: "A big, full-sounding chord" },
  E: { name: "E major", fingers: [0, 0, 1, 2, 2, 0], mute: [], difficulty: 1, category: "open", notes: "The foundation of rock guitar" },
  A: { name: "A major", fingers: [0, 2, 2, 2, 0, -1], mute: [5], difficulty: 1, category: "open", notes: "Keep those three fingers bunched together" },
  Dm: { name: "D minor", fingers: [1, 3, 2, 0, -1, -1], mute: [4, 5], difficulty: 2, category: "open", notes: "Melancholic and beautiful" },
  F: { name: "F major", fingers: [1, 1, 2, 3, 3, 1], mute: [], difficulty: 3, category: "barre", notes: "The notorious barre chord — takes practice!" },
  Bm: { name: "B minor", fingers: [-1, 3, 4, 4, 2, -1], mute: [0, 5], difficulty: 3, category: "barre", notes: "Barre at the 2nd fret" },
};

const getChordFreqs = (chordKey) => {
  const chord = CHORDS[chordKey];
  const freqs = [];
  chord.fingers.forEach((fret, i) => {
    if (fret >= 0 && !chord.mute.includes(i)) freqs.push(fretFreq(i, fret));
  });
  return freqs;
};

// ─── Scales Data ───
// positions: array of { string (0=high e, 5=low E), fret }
// root notes marked separately
const SCALES = [
  {
    id: 1, title: "A Minor Pentatonic", subtitle: "Position 1 — the most used scale in blues & rock",
    key: "Am", difficulty: 1,
    description: "This is the #1 scale every guitarist learns. Five notes, one position, endless possibilities. Nearly every blues solo, rock lick, and jam session starts here.",
    tip: "Use your index finger for fret 5 and your ring finger for fret 7 (or pinky for fret 8). Start from the low E string and work your way up, then back down. Play it slow until it's effortless.",
    positions: [
      { string: 5, fret: 5, root: true }, { string: 5, fret: 8 },
      { string: 4, fret: 5 }, { string: 4, fret: 7 },
      { string: 3, fret: 5 }, { string: 3, fret: 7 },
      { string: 2, fret: 5 }, { string: 2, fret: 7 },
      { string: 1, fret: 5 }, { string: 1, fret: 8 },
      { string: 0, fret: 5, root: true }, { string: 0, fret: 8 },
    ],
    fretRange: [4, 9],
    tabDisplay: [
      "e|--------5--8--|",
      "B|-----5--8-----|",
      "G|-----5--7-----|",
      "D|-----5--7-----|",
      "A|-----5--7-----|",
      "E|--5--8--------|",
    ],
  },
  {
    id: 2, title: "E Minor Pentatonic", subtitle: "Open position — great for beginners",
    key: "Em", difficulty: 1,
    description: "The same shape as A minor pentatonic but in open position using open strings. This is easier to play because you don't need to stretch as far, and it sounds great over any rock or blues in E.",
    tip: "The open strings are your friend here. Let them ring out. This is the scale behind classic riffs — once you know it, you'll hear it everywhere.",
    positions: [
      { string: 5, fret: 0, root: true }, { string: 5, fret: 3 },
      { string: 4, fret: 0 }, { string: 4, fret: 2 },
      { string: 3, fret: 0 }, { string: 3, fret: 2 },
      { string: 2, fret: 0 }, { string: 2, fret: 2 },
      { string: 1, fret: 0 }, { string: 1, fret: 3 },
      { string: 0, fret: 0, root: true }, { string: 0, fret: 3 },
    ],
    fretRange: [0, 4],
    tabDisplay: [
      "e|--0--3--------|",
      "B|--0--3--------|",
      "G|--0--2--------|",
      "D|--0--2--------|",
      "A|--0--2--------|",
      "E|--0--3--------|",
    ],
  },
  {
    id: 3, title: "A Blues Scale", subtitle: "Pentatonic + the blue note",
    key: "Am", difficulty: 2,
    description: "Take the A minor pentatonic and add one extra note — the flat 5th (the 'blue note'). This single addition transforms the scale from rock to pure blues. It creates tension that wants to resolve.",
    tip: "The blue note (fret 8 on the A string, or the ♭5) is your secret weapon. Don't land on it — pass through it. Slide into it and out of it. That passing tension is what makes blues sound like blues.",
    positions: [
      { string: 5, fret: 5, root: true }, { string: 5, fret: 8 },
      { string: 4, fret: 5 }, { string: 4, fret: 6, blue: true }, { string: 4, fret: 7 },
      { string: 3, fret: 5 }, { string: 3, fret: 7 },
      { string: 2, fret: 5 }, { string: 2, fret: 7 },
      { string: 1, fret: 5 }, { string: 1, fret: 8 },
      { string: 0, fret: 5, root: true }, { string: 0, fret: 8 },
    ],
    fretRange: [4, 9],
    tabDisplay: [
      "e|--------5--8------|",
      "B|-----5--8---------|",
      "G|-----5--7---------|",
      "D|-----5--7---------|",
      "A|-----5--6b-7------|",
      "E|--5--8------------|",
    ],
  },
  {
    id: 4, title: "G Major Scale", subtitle: "Open position — the happy scale",
    key: "G", difficulty: 2,
    description: "The major scale is the foundation of all Western music theory. In G, it sits beautifully in open position. This is what you play over happy, uplifting chord progressions.",
    tip: "Practise ascending (low to high) and descending (high to low). Try to make it sound musical — accent some notes, vary your speed. A scale shouldn't sound like an exercise.",
    positions: [
      { string: 5, fret: 3, root: true },
      { string: 4, fret: 0 }, { string: 4, fret: 2 }, { string: 4, fret: 3 },
      { string: 3, fret: 0 }, { string: 3, fret: 2 },
      { string: 2, fret: 0 }, { string: 2, fret: 2 }, { string: 2, fret: 3 },
      { string: 1, fret: 0 }, { string: 1, fret: 2 }, { string: 1, fret: 3 },
      { string: 0, fret: 0 }, { string: 0, fret: 2 }, { string: 0, fret: 3, root: true },
    ],
    fretRange: [0, 4],
    tabDisplay: [
      "e|--0--2--3---------|",
      "B|--0--2--3---------|",
      "G|--0--2--3---------|",
      "D|--0--2------------|",
      "A|--0--2--3---------|",
      "E|--3---------------|",
    ],
  },
  {
    id: 5, title: "A Minor Pentatonic Pos. 2", subtitle: "Move up the neck",
    key: "Am", difficulty: 3,
    description: "The second position of the minor pentatonic connects seamlessly to position 1. Learning multiple positions lets you solo across the entire fretboard instead of being stuck in one box.",
    tip: "The root note (A) is now on fret 7 of the D string and fret 10 of the B string. Practise connecting this to position 1 — play up through position 1 and slide into position 2.",
    positions: [
      { string: 5, fret: 8 }, { string: 5, fret: 10 },
      { string: 4, fret: 7, root: true }, { string: 4, fret: 10 },
      { string: 3, fret: 7 }, { string: 3, fret: 9 },
      { string: 2, fret: 7 }, { string: 2, fret: 10 },
      { string: 1, fret: 8 }, { string: 1, fret: 10, root: true },
      { string: 0, fret: 8 }, { string: 0, fret: 10 },
    ],
    fretRange: [6, 11],
    tabDisplay: [
      "e|-----8--10--------|",
      "B|-----8--10--------|",
      "G|-----7--10--------|",
      "D|-----7--9---------|",
      "A|-----7--10--------|",
      "E|-----8--10--------|",
    ],
  },
];

// ─── Blues Riffs Data ───
const BLUES_RIFFS = [
  {
    id: 1, title: "E Blues Shuffle", subtitle: "The foundation of blues rhythm",
    difficulty: 1, key: "E", tempo: 100,
    description: "This is THE blues riff. You've heard it in thousands of songs — from Chuck Berry to AC/DC. It's a two-note pattern on the low E string that shuffles back and forth.",
    tip: "Use your index finger on the 2nd fret and pinky on the 4th fret. Keep your picking hand steady with all downstrokes.",
    tab: [
      { string: 5, fret: 0, duration: 0.5 }, { string: 5, fret: 0, duration: 0.5 },
      { string: 5, fret: 2, duration: 0.5 }, { string: 5, fret: 2, duration: 0.5 },
      { string: 5, fret: 4, duration: 0.5 }, { string: 5, fret: 4, duration: 0.5 },
      { string: 5, fret: 2, duration: 0.5 }, { string: 5, fret: 2, duration: 0.5 },
    ],
    tabDisplay: ["e|----------------|","B|----------------|","G|----------------|","D|----------------|","A|----------------|","E|0-0-2-2-4-4-2-2-|"],
  },
  {
    id: 2, title: "A String Boogie", subtitle: "12-bar blues shuffle on A",
    difficulty: 1, key: "A", tempo: 100,
    description: "Same shuffle pattern as the E blues, but moved to the A string. Once you can play both, you can combine them for a full 12-bar blues.",
    tip: "Same finger pattern as Riff 1, just moved up one string. Index on 2nd fret, pinky on 4th fret of the A string.",
    tab: [
      { string: 4, fret: 0, duration: 0.5 }, { string: 4, fret: 0, duration: 0.5 },
      { string: 4, fret: 2, duration: 0.5 }, { string: 4, fret: 2, duration: 0.5 },
      { string: 4, fret: 4, duration: 0.5 }, { string: 4, fret: 4, duration: 0.5 },
      { string: 4, fret: 2, duration: 0.5 }, { string: 4, fret: 2, duration: 0.5 },
    ],
    tabDisplay: ["e|----------------|","B|----------------|","G|----------------|","D|----------------|","A|0-0-2-2-4-4-2-2-|","E|----------------|"],
  },
  {
    id: 3, title: "Pentatonic Blues Lick", subtitle: "Your first lead line",
    difficulty: 2, key: "Am", tempo: 90,
    description: "A classic pentatonic blues lick in A minor. It's the kind of line B.B. King and Clapton would play between vocal phrases. Learn this and you can start soloing.",
    tip: "Start with your index finger on the 5th fret. Use your ring finger for the 7th fret. Try bending the last note slightly upward — that's the blues feel.",
    tab: [
      { string: 1, fret: 5, duration: 0.5 }, { string: 1, fret: 8, duration: 0.5 },
      { string: 2, fret: 5, duration: 0.5 }, { string: 2, fret: 7, duration: 0.75 },
      { string: 3, fret: 5, duration: 0.5 }, { string: 3, fret: 7, duration: 0.75 },
      { string: 3, fret: 5, duration: 1.0 },
    ],
    tabDisplay: ["e|----------------|","B|5--8------------|","G|------5--7------|","D|----------5--7-5|","A|----------------|","E|----------------|"],
  },
  {
    id: 4, title: "Peter Gunn Riff", subtitle: "Iconic blues-rock riff",
    difficulty: 2, key: "E", tempo: 110,
    description: "One of the most recognisable riffs in music. A dark, driving single-note line on the low E string.",
    tip: "All on the low E string. Use your index finger to slide between positions. The groove matters more than speed.",
    tab: [
      { string: 5, fret: 0, duration: 0.5 }, { string: 5, fret: 2, duration: 0.5 },
      { string: 5, fret: 3, duration: 0.5 }, { string: 5, fret: 4, duration: 0.5 },
      { string: 5, fret: 0, duration: 0.5 }, { string: 5, fret: 2, duration: 0.5 },
      { string: 5, fret: 3, duration: 0.75 }, { string: 5, fret: 4, duration: 0.25 },
      { string: 5, fret: 3, duration: 0.5 }, { string: 5, fret: 2, duration: 0.5 },
    ],
    tabDisplay: ["e|--------------------|","B|--------------------|","G|--------------------|","D|--------------------|","A|--------------------|","E|0-2-3-4-0-2-3~4-3-2|"],
  },
  {
    id: 5, title: "Blues Turnaround", subtitle: "Classic blues ending phrase",
    difficulty: 2, key: "E", tempo: 85,
    description: "The turnaround is how you end a 12-bar blues cycle and loop back to the beginning. This chromatic walk-down is pure vintage blues.",
    tip: "This descends chromatically. Use a different finger for each fret: pinky on 4, ring on 3, middle on 2, index on 1.",
    tab: [
      { string: 2, fret: 3, duration: 0.5 }, { string: 3, fret: 4, duration: 0.5 },
      { string: 2, fret: 2, duration: 0.5 }, { string: 3, fret: 3, duration: 0.5 },
      { string: 2, fret: 1, duration: 0.5 }, { string: 3, fret: 2, duration: 0.5 },
      { string: 2, fret: 0, duration: 0.5 }, { string: 3, fret: 1, duration: 0.5 },
      { string: 5, fret: 0, duration: 1.5 },
    ],
    tabDisplay: ["e|------------------|","B|------------------|","G|3--2--1--0--------|","D|-4--3--2--1-------|","A|------------------|","E|------------0~~~~~|"],
  },
  {
    id: 6, title: "Minor Blues Run", subtitle: "Connecting the pentatonic dots",
    difficulty: 3, key: "Am", tempo: 80,
    description: "A longer blues phrase that moves through the A minor pentatonic scale. This teaches you how to connect notes into musical phrases.",
    tip: "Think of this as telling a story — start strong, build tension in the middle, then resolve. Don't rush it.",
    tab: [
      { string: 4, fret: 5, duration: 0.5 }, { string: 4, fret: 7, duration: 0.5 },
      { string: 3, fret: 5, duration: 0.5 }, { string: 3, fret: 7, duration: 0.5 },
      { string: 2, fret: 5, duration: 0.75 }, { string: 2, fret: 8, duration: 0.75 },
      { string: 2, fret: 5, duration: 0.5 }, { string: 3, fret: 7, duration: 0.5 },
      { string: 3, fret: 5, duration: 0.5 }, { string: 4, fret: 7, duration: 0.5 },
      { string: 4, fret: 5, duration: 1.5 },
    ],
    tabDisplay: ["e|--------------------------|","B|--------5---8--5----------|","G|----5-7-----------7--5----|","D|5-7--------------------7-5|","A|--------------------------|","E|--------------------------|"],
  },
];

const LESSONS = [
  { id: 1, title: "Your First Chord", subtitle: "E minor", description: "Let's start with the easiest chord on guitar. E minor only needs two fingers and sounds great.", chords: ["Em"], practice: ["Em", "Em", "Em", "Em"], tip: "Place your middle finger on the 2nd fret of the A string, and ring finger on the 2nd fret of the D string. Strum all six strings." },
  { id: 2, title: "Adding A minor", subtitle: "Em → Am", description: "A minor is similar to E minor with a slight shift. Practice moving between these two.", chords: ["Em", "Am"], practice: ["Em", "Am", "Em", "Am", "Em", "Am", "Em", "Am"], tip: "When switching from Em to Am, your fingers move up one string each. Try to keep them close to the fretboard." },
  { id: 3, title: "The Big Three", subtitle: "C, G, D", description: "These three chords unlock hundreds of songs. They're the backbone of popular music.", chords: ["C", "G", "D"], practice: ["G", "C", "D", "C", "G", "C", "D", "G"], tip: "The G→C→D progression is used in countless songs. Focus on smooth transitions." },
  { id: 4, title: "Rock Essentials", subtitle: "E, A, D", description: "The power trio of rock music. These open chords form the basis of blues and rock.", chords: ["E", "A", "D"], practice: ["E", "E", "A", "A", "D", "D", "A", "A"], tip: "This is a 12-bar blues pattern simplified. Try strumming down on each chord." },
  { id: 5, title: "Minor Feels", subtitle: "Am, Dm, Em", description: "Minor chords create mood and emotion. Learn to weave them together.", chords: ["Am", "Dm", "Em"], practice: ["Am", "Dm", "Am", "Em", "Am", "Dm", "Em", "Am"], tip: "Minor chords sound sad or moody. Many famous songs use exclusively minor chords." },
  { id: 6, title: "The Dreaded F", subtitle: "Barre chord intro", description: "Time to face the F chord. It's tough but essential. Take your time.", chords: ["F", "C", "G"], practice: ["C", "F", "C", "G", "C", "F", "G", "C"], tip: "For F, lay your index finger flat across all strings at the 1st fret. It takes weeks to get clean — that's normal!" },
];

// ─── Components ───

// Horizontal chord diagram — same orientation as tab (strings top-to-bottom, frets left-to-right)
const ChordDiagram = ({ chordKey, size = "large", onClick, isActive }) => {
  const chord = CHORDS[chordKey];
  const isLarge = size === "large";
  const frets = 5;
  const strings = 6;
  const labelW = isLarge ? 24 : 16; // space for string note labels on left
  const statusW = isLarge ? 20 : 12; // space for open/mute indicators
  const fretNumH = isLarge ? 18 : 12; // space for fret numbers on top
  const titleH = isLarge ? 24 : 14;
  const sh = isLarge ? 18 : 11; // string spacing (vertical)
  const fw = isLarge ? 36 : 20; // fret spacing (horizontal)
  const padT = titleH + fretNumH + (isLarge ? 4 : 2);
  const padL = labelW + statusW;
  const boardW = fw * frets;
  const boardH = sh * (strings - 1);
  const w = padL + boardW + (isLarge ? 16 : 8);
  const h = padT + boardH + (isLarge ? 16 : 10);

  return (
    <div onClick={onClick} style={{ cursor: onClick ? "pointer" : "default", transform: isActive ? "scale(1.02)" : "scale(1)", transition: "transform 0.2s ease" }}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <rect x={0} y={0} width={w} height={h} rx={isLarge ? 12 : 8} fill={isActive ? "#F0EDE8" : "#FFFFFF"} stroke={isActive ? "#FF8C42" : "#E0DCD5"} strokeWidth={isActive ? 2 : 1} />
        {/* Chord name */}
        <text x={w / 2} y={isLarge ? 18 : 11} textAnchor="middle" fill="#FF8C42" fontSize={isLarge ? 16 : 10} fontWeight="700" fontFamily="'JetBrains Mono', monospace">{chordKey}</text>
        {/* String note labels on left */}
        {Array.from({ length: strings }, (_, i) => (
          <text key={`sn${i}`} x={isLarge ? 14 : 8} y={padT + i * sh + (isLarge ? 5 : 3)} textAnchor="middle" fill="#999" fontSize={isLarge ? 11 : 7} fontFamily="'JetBrains Mono', monospace">{STRING_NOTES[i]}</text>
        ))}
        {/* Fret numbers on top */}
        {Array.from({ length: frets }, (_, i) => (
          <text key={`fn${i}`} x={padL + (i + 0.5) * fw} y={padT - (isLarge ? 6 : 4)} textAnchor="middle" fill="#AAA" fontSize={isLarge ? 10 : 7} fontFamily="'JetBrains Mono', monospace">{i + 1}</text>
        ))}
        {/* Nut (vertical line on left of fretboard) */}
        <rect x={padL} y={padT - 1} width={isLarge ? 4 : 2.5} height={boardH + 2} fill="#2D2A26" rx={1} />
        {/* Fret lines (vertical) */}
        {Array.from({ length: frets + 1 }, (_, i) => (
          <line key={`fl${i}`} x1={padL + i * fw} y1={padT} x2={padL + i * fw} y2={padT + boardH} stroke="#D0CBC4" strokeWidth={i === 0 ? 0 : 1} />
        ))}
        {/* Strings (horizontal) */}
        {Array.from({ length: strings }, (_, i) => (
          <line key={`sl${i}`} x1={padL} y1={padT + i * sh} x2={padL + boardW} y2={padT + i * sh} stroke="#5A5248" strokeWidth={isLarge ? 1.5 - i * 0.1 : 1} opacity={0.7} />
        ))}
        {/* Open / Mute indicators (between label and nut) */}
        {chord.fingers.map((fret, i) => {
          const y = padT + i * sh;
          const x = padL - (isLarge ? 10 : 6);
          if (chord.mute.includes(i) || fret === -1) {
            const s = isLarge ? 4 : 2.5;
            return <g key={`m${i}`}><line x1={x-s} y1={y-s} x2={x+s} y2={y+s} stroke="#888" strokeWidth={1.5}/><line x1={x+s} y1={y-s} x2={x-s} y2={y+s} stroke="#888" strokeWidth={1.5}/></g>;
          }
          if (fret === 0) return <circle key={`o${i}`} cx={x} cy={y} r={isLarge ? 4 : 2.5} fill="none" stroke="#5A5248" strokeWidth={1.5} />;
          return null;
        })}
        {/* Finger positions */}
        {chord.fingers.map((fret, i) => {
          if (fret <= 0 || chord.mute.includes(i)) return null;
          const x = padL + (fret - 0.5) * fw;
          const y = padT + i * sh;
          const r = isLarge ? 7 : 4;
          return (
            <g key={`p${i}`}>
              <circle cx={x} cy={y} r={r} fill="#FF8C42" />
              {isLarge && <text x={x} y={y + 4} textAnchor="middle" fill="#FFFFFF" fontSize={9} fontWeight="700" fontFamily="'JetBrains Mono', monospace">{fret}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

// Note name lookup: given string index and fret, return the note name
const ALL_NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const STRING_SEMITONES = [64, 59, 55, 50, 45, 40]; // MIDI note numbers for open strings: e4=64, B3=59, G3=55, D3=50, A2=45, E2=40
const getNoteName = (stringIdx, fret) => ALL_NOTES[(STRING_SEMITONES[stringIdx] + fret) % 12];

// Scale diagram — horizontal fretboard with dot positions
const ScaleDiagram = ({ scale, onPlayNote }) => {
  const fretMin = scale.fretRange[0];
  const fretMax = scale.fretRange[1];
  const fretCount = fretMax - fretMin;
  const strings = 6;
  const labelW = 28;
  const sh = 20;
  const fw = 42;
  const padT = 24;
  const padL = labelW + 8;
  const boardW = fw * fretCount;
  const boardH = sh * (strings - 1);
  const w = padL + boardW + 20;
  const h = padT + boardH + 20;

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ maxWidth: "100%", height: "auto" }}>
      <rect x={0} y={0} width={w} height={h} rx={12} fill="#FFFFFF" stroke="#E0DCD5" strokeWidth={1} />
      {/* String labels */}
      {Array.from({ length: strings }, (_, i) => (
        <text key={`sn${i}`} x={16} y={padT + i * sh + 5} textAnchor="middle" fill="#999" fontSize={11} fontFamily="'JetBrains Mono', monospace">{STRING_NOTES[i]}</text>
      ))}
      {/* Fret numbers */}
      {Array.from({ length: fretCount + 1 }, (_, i) => (
        <text key={`fn${i}`} x={padL + i * fw} y={padT - 8} textAnchor="middle" fill="#AAA" fontSize={10} fontFamily="'JetBrains Mono', monospace">{fretMin + i}</text>
      ))}
      {/* Nut if starting at fret 0 */}
      {fretMin === 0 && <rect x={padL} y={padT - 1} width={4} height={boardH + 2} fill="#2D2A26" rx={1} />}
      {/* Fret lines */}
      {Array.from({ length: fretCount + 1 }, (_, i) => (
        <line key={`fl${i}`} x1={padL + i * fw} y1={padT} x2={padL + i * fw} y2={padT + boardH} stroke="#D0CBC4" strokeWidth={1} />
      ))}
      {/* Strings */}
      {Array.from({ length: strings }, (_, i) => (
        <line key={`sl${i}`} x1={padL} y1={padT + i * sh} x2={padL + boardW} y2={padT + i * sh} stroke="#5A5248" strokeWidth={1.4 - i * 0.1} opacity={0.7} />
      ))}
      {/* Scale positions */}
      {scale.positions.map((pos, i) => {
        const x = pos.fret === 0 ? padL - 12 : padL + (pos.fret - fretMin - 0.5) * fw;
        const y = padT + pos.string * sh;
        const isRoot = pos.root;
        const isBlue = pos.blue;
        const noteName = getNoteName(pos.string, pos.fret);
        return (
          <g key={i} style={{ cursor: "pointer" }} onClick={() => onPlayNote && onPlayNote(pos.string, pos.fret)}>
            <circle cx={x} cy={y} r={9} fill={isRoot ? "#FF8C42" : isBlue ? "#6C5CE7" : "#4ECDC4"} />
            <text x={x} y={y + 4} textAnchor="middle" fill="#FFFFFF" fontSize={noteName.length > 1 ? 7 : 9} fontWeight="700" fontFamily="'JetBrains Mono', monospace">{noteName}</text>
          </g>
        );
      })}
    </svg>
  );
};

const TabDisplay = ({ lines }) => (
  <div style={{ background: "#F8F6F3", borderRadius: 12, padding: "16px 12px", fontFamily: "'JetBrains Mono', monospace", fontSize: 13, overflowX: "auto", border: "1px solid #F0EDE8" }}>
    {lines.map((line, i) => <div key={i} style={{ color: "#5A5248", whiteSpace: "pre", lineHeight: 1.7, letterSpacing: 1 }}>{line}</div>)}
  </div>
);

const RiffPlayer = ({ riff }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentNote, setCurrentNote] = useState(-1);
  const timeoutRefs = useRef([]);
  const stopPlayback = () => { timeoutRefs.current.forEach(clearTimeout); timeoutRefs.current = []; setIsPlaying(false); setCurrentNote(-1); };
  const playRiff = () => {
    if (isPlaying) { stopPlayback(); return; }
    setIsPlaying(true);
    const beatDuration = 60 / riff.tempo;
    let time = 0;
    riff.tab.forEach((note, i) => {
      const freq = fretFreq(note.string, note.fret);
      const dur = (note.duration || 1) * beatDuration;
      const t = setTimeout(() => { AudioEngine.playBluesNote(freq, dur * 0.9, 0, 0.16); setCurrentNote(i); }, time * 1000);
      timeoutRefs.current.push(t);
      time += dur;
    });
    timeoutRefs.current.push(setTimeout(() => { setIsPlaying(false); setCurrentNote(-1); }, time * 1000 + 200));
  };
  useEffect(() => () => stopPlayback(), []);
  const playNoteAt = (i) => {
    const note = riff.tab[i];
    AudioEngine.playBluesNote(fretFreq(note.string, note.fret), 0.5, 0, 0.16);
    setCurrentNote(i); setTimeout(() => setCurrentNote(-1), 500);
  };
  return (
    <div>
      <TabDisplay lines={riff.tabDisplay} />
      <div style={{ display: "flex", gap: 4, flexWrap: "wrap", margin: "12px 0", justifyContent: "center" }}>
        {riff.tab.map((note, i) => (
          <button key={i} onClick={() => playNoteAt(i)} style={{ width: 38, height: 38, borderRadius: 8, border: currentNote === i ? "2px solid #6C5CE7" : "1px solid #E0DCD5", background: currentNote === i ? "#6C5CE7" : "#FFFFFF", color: currentNote === i ? "#fff" : "#5A5248", fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all 0.15s" }}>{note.fret}</button>
        ))}
      </div>
      <p style={{ fontSize: 11, color: "#666", textAlign: "center", margin: "0 0 12px" }}>Tap each number to hear individual notes</p>
      <div style={{ textAlign: "center" }}>
        <button onClick={playRiff} style={{ ...pillBtnStyle, background: isPlaying ? "#FF6B6B" : "#6C5CE7", color: "#fff" }}>{isPlaying ? "⏹ Stop" : "▶ Play Riff"}</button>
        <div style={{ marginTop: 8 }}><span style={{ fontSize: 11, color: "#8A8580", fontFamily: "'JetBrains Mono', monospace" }}>{riff.tempo} BPM · Key of {riff.key}</span></div>
      </div>
    </div>
  );
};

const Metronome = () => {
  const [bpm, setBpm] = useState(80);
  const [playing, setPlaying] = useState(false);
  const [beat, setBeat] = useState(0);
  const intervalRef = useRef(null);
  const beatRef = useRef(0);
  const start = useCallback(() => {
    setPlaying(true); beatRef.current = 0; setBeat(0);
    AudioEngine.playClick(true);
    intervalRef.current = setInterval(() => { beatRef.current = (beatRef.current + 1) % 4; setBeat(beatRef.current); AudioEngine.playClick(beatRef.current === 0); }, 60000 / bpm);
  }, [bpm]);
  const stop = useCallback(() => { setPlaying(false); clearInterval(intervalRef.current); setBeat(0); }, []);
  useEffect(() => () => clearInterval(intervalRef.current), []);
  useEffect(() => { if (playing) { stop(); setTimeout(start, 50); } }, [bpm]);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
      <div style={{ display: "flex", gap: 8 }}>
        {[0,1,2,3].map(i => <div key={i} style={{ width: 20, height: 20, borderRadius: "50%", background: beat === i && playing ? (i === 0 ? "#FF8C42" : "#4ECDC4") : "#F0EDE8", border: `2px solid ${i === 0 ? "#FF8C42" : "#4ECDC4"}`, transition: "background 0.08s" }} />)}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button onClick={() => setBpm(b => Math.max(40, b - 5))} style={smallBtnStyle}>−</button>
        <span style={{ fontFamily: "'JetBrains Mono', monospace", color: "#2D2A26", fontSize: 20, minWidth: 70, textAlign: "center" }}>{bpm} <span style={{ fontSize: 12, opacity: 0.6 }}>BPM</span></span>
        <button onClick={() => setBpm(b => Math.min(200, b + 5))} style={smallBtnStyle}>+</button>
      </div>
      <button onClick={playing ? stop : start} style={{ ...pillBtnStyle, background: playing ? "#FF6B6B" : "#4ECDC4", color: "#FFF" }}>{playing ? "⏹ Stop" : "▶ Start"}</button>
    </div>
  );
};

const PracticeMode = ({ sequence, onComplete }) => {
  const [current, setCurrent] = useState(0);
  const [countdown, setCountdown] = useState(null);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const timerRef = useRef(null);
  const beatCount = useRef(0);
  const startPractice = () => {
    setRunning(true); setCurrent(0); setCompleted(false); beatCount.current = 0; setCountdown(4);
    let count = 4;
    const ci = setInterval(() => { count--; AudioEngine.playClick(count === 0); if (count <= 0) { clearInterval(ci); setCountdown(null); AudioEngine.playChord(getChordFreqs(sequence[0])); runBeats(); } else { setCountdown(count); } }, 750);
    timerRef.current = ci;
  };
  const runBeats = () => {
    let idx = 0; beatCount.current = 0;
    timerRef.current = setInterval(() => { beatCount.current++; if (beatCount.current % 4 === 0) { idx++; if (idx >= sequence.length) { clearInterval(timerRef.current); setRunning(false); setCompleted(true); if (onComplete) onComplete(); return; } setCurrent(idx); AudioEngine.playChord(getChordFreqs(sequence[idx])); } AudioEngine.playClick(beatCount.current % 4 === 0); }, 750);
  };
  const stopPractice = () => { clearInterval(timerRef.current); setRunning(false); setCountdown(null); setCurrent(0); };
  useEffect(() => () => clearInterval(timerRef.current), []);
  if (completed) return (
    <div style={{ textAlign: "center", padding: 24 }}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>🎸</div>
      <p style={{ color: "#4ECDC4", fontSize: 20, fontWeight: 700, margin: "0 0 8px" }}>Nice work!</p>
      <p style={{ color: "#5A5248", fontSize: 14, margin: "0 0 16px" }}>You completed the practice sequence</p>
      <button onClick={startPractice} style={{ ...pillBtnStyle, background: "#FF8C42", color: "#FFF" }}>Practice Again</button>
    </div>
  );
  return (
    <div style={{ textAlign: "center" }}>
      {countdown !== null && <div style={{ fontSize: 64, color: "#FF8C42", fontFamily: "'JetBrains Mono', monospace", fontWeight: 700, padding: "20px 0" }}>{countdown}</div>}
      {running && countdown === null && (
        <div style={{ padding: "12px 0" }}>
          <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
            {sequence.map((ch, i) => <div key={i} style={{ padding: "6px 14px", borderRadius: 8, background: i === current ? "#FF8C42" : i < current ? "#F0EDE8" : "#FFFFFF", color: i === current ? "#FFFFFF" : i < current ? "#666" : "#888", fontFamily: "'JetBrains Mono', monospace", fontSize: 14, fontWeight: i === current ? 700 : 400, transition: "all 0.2s" }}>{ch}</div>)}
          </div>
          <ChordDiagram chordKey={sequence[current]} size="large" isActive={true} />
          <p style={{ color: "#5A5248", fontSize: 13, marginTop: 12 }}>4 beats per chord · Listen and follow along</p>
        </div>
      )}
      {!running && (
        <div>
          <div style={{ display: "flex", justifyContent: "center", gap: 6, marginBottom: 16, flexWrap: "wrap" }}>
            {sequence.map((ch, i) => <span key={i} style={{ padding: "4px 10px", borderRadius: 6, background: "#F0EDE8", color: "#5A5248", fontFamily: "'JetBrains Mono', monospace", fontSize: 13 }}>{ch}</span>)}
          </div>
          <button onClick={startPractice} style={{ ...pillBtnStyle, background: "#4ECDC4", color: "#FFF" }}>▶ Start Practice</button>
        </div>
      )}
      {running && <button onClick={stopPractice} style={{ ...pillBtnStyle, background: "#FF6B6B", color: "#FFF", marginTop: 12 }}>⏹ Stop</button>}
    </div>
  );
};

// ─── Styles ───
const smallBtnStyle = { width: 36, height: 36, borderRadius: "50%", border: "1px solid #D0CBC4", background: "#F0EDE8", color: "#2D2A26", fontSize: 18, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'JetBrains Mono', monospace" };
const pillBtnStyle = { padding: "10px 24px", borderRadius: 24, border: "none", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "'JetBrains Mono', monospace", letterSpacing: 0.5 };
const tabBtnStyle = (active) => ({ padding: "8px 12px", borderRadius: 10, border: "none", background: active ? "#FF8C42" : "transparent", color: active ? "#FFFFFF" : "#888", fontSize: 11, fontWeight: 600, cursor: "pointer", fontFamily: "'JetBrains Mono', monospace", transition: "all 0.2s", whiteSpace: "nowrap" });

// ─── Main App ───
export default function GuitarTeacher() {
  const [tab, setTab] = useState("lessons");
  const [selectedChord, setSelectedChord] = useState("Em");
  const [currentLesson, setCurrentLesson] = useState(0);
  const [completedLessons, setCompletedLessons] = useState(new Set());
  const [lessonPhase, setLessonPhase] = useState("learn");
  const [currentRiff, setCurrentRiff] = useState(0);
  const [currentScale, setCurrentScale] = useState(0);
  const lesson = LESSONS[currentLesson];
  const riff = BLUES_RIFFS[currentRiff];
  const scale = SCALES[currentScale];

  const playScaleNote = (string, fret) => {
    const freq = fretFreq(string, fret);
    AudioEngine.playBluesNote(freq, 0.6, 0, 0.16);
  };

  const playFullScale = (sc) => {
    sc.positions.forEach((pos, i) => {
      const freq = fretFreq(pos.string, pos.fret);
      AudioEngine.playBluesNote(freq, 0.35, i * 0.3, 0.14);
    });
  };

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(180deg, #F8F6F3 0%, #FFFFFF 40%, #F5F3F0 100%)", color: "#2D2A26", fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet" />

      <div style={{ padding: "20px 20px 0", maxWidth: 960, margin: "0 auto", display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{ fontSize: 28 }}>🎸</div>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#FF8C42", fontFamily: "'JetBrains Mono', monospace" }}>Fretboard</h1>
          <p style={{ margin: 0, fontSize: 11, color: "#8A8580", letterSpacing: 2, textTransform: "uppercase" }}>Learn Guitar</p>
        </div>
      </div>

      <div style={{ display: "flex", gap: 3, padding: "16px 20px", maxWidth: 960, margin: "0 auto", overflowX: "auto" }}>
        {[{ key: "lessons", label: "📚 Lessons" }, { key: "riffs", label: "🎵 Blues" }, { key: "scales", label: "🎼 Scales" }, { key: "chords", label: "🎶 Chords" }, { key: "metronome", label: "⏱ Metro" }].map(t =>
          <button key={t.key} onClick={() => setTab(t.key)} style={tabBtnStyle(tab === t.key)}>{t.label}</button>
        )}
      </div>

      <div style={{ maxWidth: 960, margin: "0 auto", padding: "0 20px 40px" }}>

        {/* LESSONS */}
        {tab === "lessons" && (
          <div>
            <div style={{ display: "flex", gap: 6, marginBottom: 20, flexWrap: "wrap" }}>
              {LESSONS.map((l, i) => <button key={l.id} onClick={() => { setCurrentLesson(i); setLessonPhase("learn"); }} style={{ width: 36, height: 36, borderRadius: 10, border: currentLesson === i ? "2px solid #FF8C42" : "1px solid #E0DCD5", background: completedLessons.has(i) ? "#E8F5EC" : currentLesson === i ? "#F0EDE8" : "#FFFFFF", color: completedLessons.has(i) ? "#4ECDC4" : currentLesson === i ? "#FF8C42" : "#888", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "'JetBrains Mono', monospace" }}>{completedLessons.has(i) ? "✓" : l.id}</button>)}
            </div>
            <div style={{ background: "#FFFFFF", borderRadius: 16, padding: 24, border: "1px solid #F0EDE8" }}>
              <div style={{ fontSize: 11, color: "#FF8C42", textTransform: "uppercase", letterSpacing: 2, marginBottom: 4 }}>Lesson {lesson.id}</div>
              <h2 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700 }}>{lesson.title}</h2>
              <p style={{ margin: "0 0 16px", fontSize: 13, color: "#8A8580" }}>{lesson.subtitle}</p>
              {lessonPhase === "learn" && <>
                <p style={{ color: "#5A5248", fontSize: 15, lineHeight: 1.6, margin: "0 0 20px" }}>{lesson.description}</p>
                <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap", marginBottom: 20 }}>
                  {lesson.chords.map(ch => <div key={ch} style={{ textAlign: "center" }}><ChordDiagram chordKey={ch} size="large" isActive={selectedChord === ch} onClick={() => { setSelectedChord(ch); AudioEngine.playChord(getChordFreqs(ch)); }} /><p style={{ fontSize: 12, color: "#8A8580", marginTop: 4 }}>{CHORDS[ch].name}</p></div>)}
                </div>
                <div style={{ background: "#FFF7F0", borderRadius: 12, padding: 16, borderLeft: "3px solid #FF8C42", marginBottom: 20 }}>
                  <p style={{ margin: 0, fontSize: 13, color: "#5A5248", lineHeight: 1.6 }}><strong style={{ color: "#FF8C42" }}>💡 Tip:</strong> {lesson.tip}</p>
                </div>
                <div style={{ textAlign: "center" }}>
                  <p style={{ fontSize: 12, color: "#666", marginBottom: 8 }}>Tap any chord to hear it</p>
                  <button onClick={() => setLessonPhase("practice")} style={{ ...pillBtnStyle, background: "#4ECDC4", color: "#FFF" }}>Start Practice →</button>
                </div>
              </>}
              {lessonPhase === "practice" && <>
                <p style={{ color: "#5A5248", fontSize: 14, marginBottom: 16 }}>Follow along — play each chord when it's highlighted. 4 beats per chord.</p>
                <PracticeMode sequence={lesson.practice} onComplete={() => setCompletedLessons(prev => new Set([...prev, currentLesson]))} />
                <div style={{ textAlign: "center", marginTop: 16 }}><button onClick={() => setLessonPhase("learn")} style={{ ...pillBtnStyle, background: "transparent", color: "#8A8580", border: "1px solid #E0DCD5" }}>← Back to Lesson</button></div>
              </>}
            </div>
            {completedLessons.has(currentLesson) && currentLesson < LESSONS.length - 1 && <div style={{ textAlign: "center", marginTop: 16 }}><button onClick={() => { setCurrentLesson(c => c + 1); setLessonPhase("learn"); }} style={{ ...pillBtnStyle, background: "#FF8C42", color: "#FFF" }}>Next Lesson →</button></div>}
          </div>
        )}

        {/* BLUES RIFFS */}
        {tab === "riffs" && (
          <div>
            <div style={{ display: "flex", gap: 6, marginBottom: 20, flexWrap: "wrap" }}>
              {BLUES_RIFFS.map((r, i) => <button key={r.id} onClick={() => setCurrentRiff(i)} style={{ width: 36, height: 36, borderRadius: 10, border: currentRiff === i ? "2px solid #6C5CE7" : "1px solid #E0DCD5", background: currentRiff === i ? "#F3EEF9" : "#FFFFFF", color: currentRiff === i ? "#6C5CE7" : "#888", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "'JetBrains Mono', monospace" }}>{r.id}</button>)}
            </div>
            <div style={{ background: "#FFFFFF", borderRadius: 16, padding: 24, border: "1px solid #F0EDE8" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
                <div style={{ fontSize: 11, color: "#6C5CE7", textTransform: "uppercase", letterSpacing: 2 }}>Riff {riff.id}</div>
                <span style={{ padding: "3px 8px", borderRadius: 8, fontSize: 10, fontWeight: 600, background: riff.difficulty === 1 ? "#E8F5EC" : riff.difficulty === 2 ? "#FFF5E0" : "#FFF0EE", color: riff.difficulty === 1 ? "#4ECDC4" : riff.difficulty === 2 ? "#FFE66D" : "#FF6B6B" }}>
                  {riff.difficulty === 1 ? "Beginner" : riff.difficulty === 2 ? "Intermediate" : "Advanced"}
                </span>
              </div>
              <h2 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700 }}>{riff.title}</h2>
              <p style={{ margin: "0 0 16px", fontSize: 13, color: "#8A8580" }}>{riff.subtitle}</p>
              <p style={{ color: "#5A5248", fontSize: 15, lineHeight: 1.6, margin: "0 0 20px" }}>{riff.description}</p>
              <RiffPlayer riff={riff} />
              <div style={{ background: "#F3EEF9", borderRadius: 12, padding: 16, borderLeft: "3px solid #6C5CE7", marginTop: 20 }}>
                <p style={{ margin: 0, fontSize: 13, color: "#5A5248", lineHeight: 1.6 }}><strong style={{ color: "#6C5CE7" }}>💡 Tip:</strong> {riff.tip}</p>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16 }}>
              <button onClick={() => setCurrentRiff(c => Math.max(0, c - 1))} disabled={currentRiff === 0} style={{ ...pillBtnStyle, background: "transparent", color: currentRiff === 0 ? "#333" : "#888", border: "1px solid #E0DCD5", opacity: currentRiff === 0 ? 0.4 : 1 }}>← Previous</button>
              <button onClick={() => setCurrentRiff(c => Math.min(BLUES_RIFFS.length - 1, c + 1))} disabled={currentRiff === BLUES_RIFFS.length - 1} style={{ ...pillBtnStyle, background: currentRiff === BLUES_RIFFS.length - 1 ? "#333" : "#6C5CE7", color: "#fff", opacity: currentRiff === BLUES_RIFFS.length - 1 ? 0.4 : 1 }}>Next Riff →</button>
            </div>
          </div>
        )}

        {/* SCALES */}
        {tab === "scales" && (
          <div>
            <div style={{ display: "flex", gap: 6, marginBottom: 20, flexWrap: "wrap" }}>
              {SCALES.map((s, i) => <button key={s.id} onClick={() => setCurrentScale(i)} style={{ width: 36, height: 36, borderRadius: 10, border: currentScale === i ? "2px solid #4ECDC4" : "1px solid #E0DCD5", background: currentScale === i ? "#EDF9F8" : "#FFFFFF", color: currentScale === i ? "#4ECDC4" : "#888", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "'JetBrains Mono', monospace" }}>{s.id}</button>)}
            </div>
            <div style={{ background: "#FFFFFF", borderRadius: 16, padding: 24, border: "1px solid #F0EDE8" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
                <div style={{ fontSize: 11, color: "#4ECDC4", textTransform: "uppercase", letterSpacing: 2 }}>Scale {scale.id}</div>
                <span style={{ padding: "3px 8px", borderRadius: 8, fontSize: 10, fontWeight: 600, background: scale.difficulty === 1 ? "#E8F5EC" : scale.difficulty === 2 ? "#FFF5E0" : "#FFF0EE", color: scale.difficulty === 1 ? "#4ECDC4" : scale.difficulty === 2 ? "#FFE66D" : "#FF6B6B" }}>
                  {scale.difficulty === 1 ? "Beginner" : scale.difficulty === 2 ? "Intermediate" : "Advanced"}
                </span>
              </div>
              <h2 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700 }}>{scale.title}</h2>
              <p style={{ margin: "0 0 16px", fontSize: 13, color: "#8A8580" }}>{scale.subtitle}</p>
              <p style={{ color: "#5A5248", fontSize: 15, lineHeight: 1.6, margin: "0 0 20px" }}>{scale.description}</p>

              {/* Interactive fretboard diagram */}
              <div style={{ overflowX: "auto", marginBottom: 16 }}>
                <ScaleDiagram scale={scale} onPlayNote={playScaleNote} />
              </div>
              <p style={{ fontSize: 11, color: "#666", textAlign: "center", margin: "0 0 4px" }}>Tap any dot to hear the note</p>
              <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginBottom: 16 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "#8A8580" }}><span style={{ width: 10, height: 10, borderRadius: "50%", background: "#FF8C42", display: "inline-block" }}></span> Root</span>
                <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "#8A8580" }}><span style={{ width: 10, height: 10, borderRadius: "50%", background: "#4ECDC4", display: "inline-block" }}></span> Scale note</span>
                {scale.positions.some(p => p.blue) && <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "#8A8580" }}><span style={{ width: 10, height: 10, borderRadius: "50%", background: "#6C5CE7", display: "inline-block" }}></span> Blue note</span>}
              </div>

              {/* Tab notation */}
              <TabDisplay lines={scale.tabDisplay} />

              {/* Play scale button */}
              <div style={{ textAlign: "center", marginTop: 16 }}>
                <button onClick={() => playFullScale(scale)} style={{ ...pillBtnStyle, background: "#4ECDC4", color: "#FFF" }}>
                  ▶ Play Scale
                </button>
                <div style={{ marginTop: 8 }}><span style={{ fontSize: 11, color: "#8A8580", fontFamily: "'JetBrains Mono', monospace" }}>Key of {scale.key}</span></div>
              </div>

              {/* Tip */}
              <div style={{ background: "#F0F9F8", borderRadius: 12, padding: 16, borderLeft: "3px solid #4ECDC4", marginTop: 20 }}>
                <p style={{ margin: 0, fontSize: 13, color: "#5A5248", lineHeight: 1.6 }}><strong style={{ color: "#4ECDC4" }}>💡 Tip:</strong> {scale.tip}</p>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 16 }}>
              <button onClick={() => setCurrentScale(c => Math.max(0, c - 1))} disabled={currentScale === 0} style={{ ...pillBtnStyle, background: "transparent", color: currentScale === 0 ? "#333" : "#888", border: "1px solid #E0DCD5", opacity: currentScale === 0 ? 0.4 : 1 }}>← Previous</button>
              <button onClick={() => setCurrentScale(c => Math.min(SCALES.length - 1, c + 1))} disabled={currentScale === SCALES.length - 1} style={{ ...pillBtnStyle, background: currentScale === SCALES.length - 1 ? "#333" : "#4ECDC4", color: "#FFF", opacity: currentScale === SCALES.length - 1 ? 0.4 : 1 }}>Next Scale →</button>
            </div>
          </div>
        )}

        {/* CHORDS */}
        {tab === "chords" && (
          <div>
            <h3 style={{ margin: "0 0 4px", fontSize: 13, color: "#FF8C42", textTransform: "uppercase", letterSpacing: 2 }}>Open Chords</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 24 }}>
              {Object.entries(CHORDS).filter(([,v]) => v.category === "open").map(([key]) => <ChordDiagram key={key} chordKey={key} size="small" isActive={selectedChord === key} onClick={() => { setSelectedChord(key); AudioEngine.playChord(getChordFreqs(key)); }} />)}
            </div>
            <h3 style={{ margin: "0 0 4px", fontSize: 13, color: "#FF8C42", textTransform: "uppercase", letterSpacing: 2 }}>Barre Chords</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 24 }}>
              {Object.entries(CHORDS).filter(([,v]) => v.category === "barre").map(([key]) => <ChordDiagram key={key} chordKey={key} size="small" isActive={selectedChord === key} onClick={() => { setSelectedChord(key); AudioEngine.playChord(getChordFreqs(key)); }} />)}
            </div>
            <div style={{ background: "#FFFFFF", borderRadius: 16, padding: 24, border: "1px solid #F0EDE8", textAlign: "center" }}>
              <ChordDiagram chordKey={selectedChord} size="large" isActive={true} />
              <h3 style={{ margin: "12px 0 4px", fontSize: 18 }}>{CHORDS[selectedChord].name}</h3>
              <p style={{ color: "#8A8580", fontSize: 13, margin: "0 0 12px" }}>{CHORDS[selectedChord].notes}</p>
              <span style={{ padding: "4px 10px", borderRadius: 12, fontSize: 11, background: CHORDS[selectedChord].difficulty === 1 ? "#E8F5EC" : CHORDS[selectedChord].difficulty === 2 ? "#FFF5E0" : "#FFF0EE", color: CHORDS[selectedChord].difficulty === 1 ? "#4ECDC4" : CHORDS[selectedChord].difficulty === 2 ? "#FFE66D" : "#FF6B6B", fontWeight: 600 }}>
                {CHORDS[selectedChord].difficulty === 1 ? "Beginner" : CHORDS[selectedChord].difficulty === 2 ? "Intermediate" : "Advanced"}
              </span>
              <br />
              <button onClick={() => AudioEngine.playChord(getChordFreqs(selectedChord))} style={{ ...pillBtnStyle, background: "#FF8C42", color: "#FFF", marginTop: 16 }}>🔊 Play Chord</button>
            </div>
          </div>
        )}

        {/* METRONOME */}
        {tab === "metronome" && (
          <div style={{ background: "#FFFFFF", borderRadius: 16, padding: 32, border: "1px solid #F0EDE8", textAlign: "center" }}>
            <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>Metronome</h2>
            <p style={{ color: "#8A8580", fontSize: 13, margin: "0 0 24px" }}>Keep your strumming steady</p>
            <Metronome />
            <div style={{ marginTop: 24, padding: 16, background: "#FFF7F0", borderRadius: 12, textAlign: "left" }}>
              <p style={{ margin: 0, fontSize: 13, color: "#5A5248", lineHeight: 1.6 }}><strong style={{ color: "#FF8C42" }}>How to use:</strong> Start slow (60–80 BPM) and practice strumming in time. Once comfortable, gradually increase speed.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
