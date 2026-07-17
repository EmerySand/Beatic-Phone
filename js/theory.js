// Music theory helpers: keys, scales, chords, progressions.
window.BP = window.BP || {};

BP.Theory = (function () {
  const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

  // 8-note pentatonic scales (two octaves' worth) — everything played from
  // these grids stays in key, so beats sound musical by construction.
  const PENTATONIC = {
    minor: [0, 3, 5, 7, 10, 12, 15, 17],
    major: [0, 2, 4, 7, 9, 12, 14, 16],
  };

  // Diatonic chord palette per mode (6 choices shown in the chord grid).
  const CHORD_SETS = {
    minor: {
      labels: ['i', 'III', 'iv', 'v', 'VI', 'VII'],
      offsets: [0, 3, 5, 7, 8, 10],
      quality: ['m', 'M', 'm', 'm', 'M', 'M'],
    },
    major: {
      labels: ['I', 'ii', 'iii', 'IV', 'V', 'vi'],
      offsets: [0, 2, 4, 5, 7, 9],
      quality: ['M', 'm', 'm', 'M', 'M', 'm'],
    },
  };

  // Starter progressions, as indices into the chord palette above.
  const PROGRESSIONS = {
    minor: [
      [0, 4, 1, 5], // i–VI–III–VII
      [0, 2, 4, 3], // i–iv–VI–v
      [0, 5, 4, 3], // i–VII–VI–v
      [0, 4, 3, 5], // i–VI–v–VII
      [0, 1, 4, 5], // i–III–VI–VII
    ],
    major: [
      [0, 4, 5, 3], // I–V–vi–IV
      [0, 5, 3, 4], // I–vi–IV–V
      [0, 3, 5, 4], // I–IV–vi–V
      [0, 3, 1, 4], // I–IV–ii–V
      [0, 2, 3, 4], // I–iii–IV–V
    ],
  };

  const BASS_ROWS = 8;
  const CHORD_COUNT = 6;

  function randomKey() {
    return {
      root: Math.floor(Math.random() * 12),
      mode: Math.random() < 0.55 ? 'minor' : 'major',
    };
  }

  function keyName(key) {
    return NOTE_NAMES[key.root] + ' ' + key.mode;
  }

  // Bass lives around C2–B2 plus the scale offset.
  function bassMidi(pattern, row) {
    return 36 + pattern.key.root + PENTATONIC[pattern.key.mode][row];
  }

  function bassNoteName(pattern, row) {
    return NOTE_NAMES[bassMidi(pattern, row) % 12];
  }

  // Root-position triads voiced around C3–B3.
  function chordMidis(pattern, idx) {
    const key = pattern.key;
    const set = CHORD_SETS[key.mode];
    const root = 48 + ((key.root + set.offsets[idx]) % 12);
    const third = set.quality[idx] === 'm' ? 3 : 4;
    return [root, root + third, root + 7];
  }

  function chordName(pattern, idx) {
    const key = pattern.key;
    const set = CHORD_SETS[key.mode];
    const root = NOTE_NAMES[(key.root + set.offsets[idx]) % 12];
    return root + (set.quality[idx] === 'm' ? 'm' : '');
  }

  function chordLabel(pattern, idx) {
    return CHORD_SETS[pattern.key.mode].labels[idx];
  }

  function randomProgression(mode) {
    const list = PROGRESSIONS[mode];
    return list[Math.floor(Math.random() * list.length)].slice();
  }

  return {
    NOTE_NAMES,
    BASS_ROWS,
    CHORD_COUNT,
    randomKey,
    keyName,
    bassMidi,
    bassNoteName,
    chordMidis,
    chordName,
    chordLabel,
    randomProgression,
  };
})();
