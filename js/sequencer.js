// Step-sequencer UI. Renders a pattern into a container and (optionally)
// lets the user edit it. Returns { setPlayhead, refresh }.
window.BP = window.BP || {};

BP.buildSequencer = function (container, pattern, opts) {
  opts = opts || {};
  const T = BP.Theory;
  const readonly = !!opts.readonly;

  container.innerHTML = '';
  container.classList.add('sequencer');
  container.classList.toggle('mini', !!opts.mini);
  container.classList.toggle('readonly', readonly);

  const drumCells = {}; // id -> [16 cells]
  const bassCells = []; // row -> [16 cells]
  const chordCells = []; // row -> [4 cells]
  const stepCols = []; // step -> cells in that 16th column (drums + bass)
  const chordCols = [[], [], [], []]; // beat -> chord cells in that column
  for (let s = 0; s < BP.STEPS; s++) stepCols.push([]);

  function makeSection(title, cssClass) {
    const sec = document.createElement('div');
    sec.className = 'seq-section ' + cssClass;
    const head = document.createElement('div');
    head.className = 'seq-title';
    head.textContent = title;
    sec.appendChild(head);
    container.appendChild(sec);
    return sec;
  }

  function makeRow(section, label, nCols) {
    const row = document.createElement('div');
    row.className = 'seq-row cols-' + nCols;
    const lab = document.createElement('div');
    lab.className = 'seq-label';
    lab.textContent = label;
    row.appendChild(lab);
    section.appendChild(row);
    return row;
  }

  function makeCell(row, step, groupOf4) {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'cell';
    if (groupOf4 && step % 4 === 0 && step > 0) cell.classList.add('beat-start');
    if (readonly) cell.disabled = true;
    row.appendChild(cell);
    return cell;
  }

  // Drums ------------------------------------------------------------------
  const drumSec = makeSection('Drums', 'sec-drums');
  BP.DRUMS.forEach(function (d) {
    const row = makeRow(drumSec, d.label, BP.STEPS);
    drumCells[d.id] = [];
    for (let s = 0; s < BP.STEPS; s++) {
      const cell = makeCell(row, s, true);
      drumCells[d.id].push(cell);
      stepCols[s].push(cell);
      if (!readonly) {
        cell.addEventListener('click', function () {
          const arr = pattern.drums[d.id];
          arr[s] = !arr[s];
          cell.classList.toggle('on', arr[s]);
          if (arr[s]) BP.Audio.previewDrum(d.id);
        });
      }
    }
  });

  // Bass (top row = highest note, monophonic per step) ----------------------
  const bassSec = makeSection('Bass', 'sec-bass');
  for (let r = T.BASS_ROWS - 1; r >= 0; r--) {
    const row = makeRow(bassSec, T.bassNoteName(pattern, r), BP.STEPS);
    bassCells[r] = [];
    for (let s = 0; s < BP.STEPS; s++) {
      const cell = makeCell(row, s, true);
      bassCells[r].push(cell);
      stepCols[s].push(cell);
      if (!readonly) {
        cell.addEventListener(
          'click',
          (function (rr, ss) {
            return function () {
              if (pattern.bass[ss] === rr) {
                pattern.bass[ss] = null;
              } else {
                pattern.bass[ss] = rr;
                BP.Audio.previewBass(pattern, rr);
              }
              refreshBassColumn(ss);
            };
          })(r, s)
        );
      }
    }
  }

  // Chords (one slot per beat, monophonic per column) ------------------------
  const chordSec = makeSection('Chords · one per beat', 'sec-chords');
  for (let r = T.CHORD_COUNT - 1; r >= 0; r--) {
    const label = T.chordLabel(pattern, r) + ' · ' + T.chordName(pattern, r);
    const row = makeRow(chordSec, label, 4);
    chordCells[r] = [];
    for (let col = 0; col < 4; col++) {
      const cell = makeCell(row, col, false);
      chordCells[r].push(cell);
      chordCols[col].push(cell);
      if (!readonly) {
        cell.addEventListener(
          'click',
          (function (rr, cc) {
            return function () {
              if (pattern.chords[cc] === rr) {
                pattern.chords[cc] = null;
              } else {
                pattern.chords[cc] = rr;
                BP.Audio.previewChord(pattern, rr);
              }
              refreshChordColumn(cc);
            };
          })(r, col)
        );
      }
    }
  }

  // Refresh helpers ----------------------------------------------------------
  function refreshBassColumn(s) {
    for (let r = 0; r < T.BASS_ROWS; r++) {
      bassCells[r][s].classList.toggle('on', pattern.bass[s] === r);
    }
  }

  function refreshChordColumn(col) {
    for (let r = 0; r < T.CHORD_COUNT; r++) {
      chordCells[r][col].classList.toggle('on', pattern.chords[col] === r);
    }
  }

  function refresh() {
    BP.DRUMS.forEach(function (d) {
      for (let s = 0; s < BP.STEPS; s++) {
        drumCells[d.id][s].classList.toggle('on', pattern.drums[d.id][s]);
      }
    });
    for (let s = 0; s < BP.STEPS; s++) refreshBassColumn(s);
    for (let col = 0; col < 4; col++) refreshChordColumn(col);
  }

  let lastStep = -1;
  function setPlayhead(step) {
    if (lastStep >= 0) {
      stepCols[lastStep].forEach(function (c) {
        c.classList.remove('playhead');
      });
      chordCols[Math.floor(lastStep / 4)].forEach(function (c) {
        c.classList.remove('playhead');
      });
    }
    lastStep = step;
    if (step >= 0) {
      stepCols[step].forEach(function (c) {
        c.classList.add('playhead');
      });
      chordCols[Math.floor(step / 4)].forEach(function (c) {
        c.classList.add('playhead');
      });
    }
  }

  refresh();
  return { setPlayhead: setPlayhead, refresh: refresh };
};

// Pattern model ---------------------------------------------------------------

BP.newPattern = function () {
  const drums = {};
  BP.DRUMS.forEach(function (d) {
    drums[d.id] = new Array(BP.STEPS).fill(false);
  });
  const tempos = [90, 96, 100, 104, 110, 116, 122, 128];
  return {
    bpm: tempos[Math.floor(Math.random() * tempos.length)],
    swing: 0,
    key: BP.Theory.randomKey(),
    drums: drums,
    bass: new Array(BP.STEPS).fill(null),
    chords: [null, null, null, null],
  };
};

BP.patternEmpty = function (pattern) {
  const hasDrum = BP.DRUMS.some(function (d) {
    return pattern.drums[d.id].some(Boolean);
  });
  const hasBass = pattern.bass.some(function (v) {
    return v != null;
  });
  const hasChord = pattern.chords.some(function (v) {
    return v != null;
  });
  return !hasDrum && !hasBass && !hasChord;
};

BP.clearPattern = function (pattern) {
  BP.DRUMS.forEach(function (d) {
    pattern.drums[d.id].fill(false);
  });
  pattern.bass.fill(null);
  pattern.chords = [null, null, null, null];
};
