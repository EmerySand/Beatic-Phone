// Game flow: menu → lobby → prompt round → alternating beat/describe rounds
// (pass-and-play, telephone-style) → reveal. Plus a solo jam mode.
window.BP = window.BP || {};

(function () {
  function $(id) {
    return document.getElementById(id);
  }

  function show(screenId) {
    BP.Audio.player.stop();
    document.querySelectorAll('.screen').forEach(function (s) {
      s.classList.toggle('active', s.id === screenId);
    });
    window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- Lobby

  const lobbyNames = [];

  function renderLobby() {
    const list = $('lobby-list');
    list.innerHTML = '';
    lobbyNames.forEach(function (name, i) {
      const li = document.createElement('li');
      const span = document.createElement('span');
      span.textContent = name;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn tiny ghost';
      btn.textContent = '✕';
      btn.addEventListener('click', function () {
        lobbyNames.splice(i, 1);
        renderLobby();
      });
      li.appendChild(span);
      li.appendChild(btn);
      list.appendChild(li);
    });
    $('lobby-start').disabled = lobbyNames.length < 2;
    $('lobby-count').textContent =
      lobbyNames.length < 2
        ? 'Add at least 2 players (3+ is where it gets funny)'
        : lobbyNames.length + ' players ready';
  }

  function addLobbyName() {
    const input = $('lobby-name');
    const name = input.value.trim().slice(0, 20);
    if (!name) return;
    if (lobbyNames.length >= 8) return;
    lobbyNames.push(name);
    input.value = '';
    input.focus();
    renderLobby();
  }

  // ------------------------------------------------------------ Game state

  let game = null;

  function startGame(names) {
    const N = names.length;
    // Work rounds after the prompt round: alternate beat/describe, always
    // end on a beat, and give every chain at least prompt→beat→describe→beat.
    let W = N - 1;
    if (W % 2 === 0) W += 1;
    if (W < 3) W = 3;
    game = {
      names: names.slice(),
      N: N,
      W: W,
      chains: names.map(function (_, i) {
        return { owner: i, items: [] };
      }),
      phase: 'prompt',
      round: 0,
      p: 0,
    };
    showHandoff();
  }

  function currentJob() {
    if (game.phase === 'prompt') {
      return { player: game.p, kind: 'prompt', chain: game.p, round: 0 };
    }
    const r = game.round;
    const p = game.p;
    const chain = ((p - r) % game.N + game.N) % game.N;
    return { player: p, kind: r % 2 === 1 ? 'beat' : 'desc', chain: chain, round: r };
  }

  function advance() {
    if (game.phase === 'prompt') {
      game.p++;
      if (game.p >= game.N) {
        game.phase = 'work';
        game.round = 1;
        game.p = 0;
      }
    } else {
      game.p++;
      if (game.p >= game.N) {
        game.round++;
        game.p = 0;
      }
      if (game.round > game.W) game.phase = 'reveal';
    }
    if (game.phase === 'reveal') {
      startReveal();
    } else {
      showHandoff();
    }
  }

  // ----------------------------------------------------------- Handoff

  function showHandoff() {
    const job = currentJob();
    $('handoff-name').textContent = game.names[job.player];
    const what = {
      prompt: "You'll write a prompt for someone to turn into a beat 📝",
      beat: "You'll turn what you read into a beat 🎛️",
      desc: "You'll listen to a beat and describe it in words 👂",
    }[job.kind];
    $('handoff-what').textContent = what;
    $('handoff-go').textContent = "I'm " + game.names[job.player] + ' — go!';
    show('screen-handoff');
  }

  $('handoff-go').addEventListener('click', function () {
    BP.Audio.unlock();
    const job = currentJob();
    if (job.kind === 'prompt') showPromptScreen(job);
    else if (job.kind === 'beat') showComposeScreen(job);
    else showListenScreen(job);
  });

  // ------------------------------------------------------- Prompt round

  function showPromptScreen(job) {
    $('prompt-input').value = BP.randomPromptIdea();
    show('screen-prompt');
    $('prompt-input').focus();
  }

  $('prompt-dice').addEventListener('click', function () {
    $('prompt-input').value = BP.randomPromptIdea();
  });

  $('prompt-done').addEventListener('click', function () {
    const text = $('prompt-input').value.trim().slice(0, 120);
    if (!text) {
      $('prompt-input').focus();
      return;
    }
    const job = currentJob();
    game.chains[job.chain].items.push({ type: 'prompt', author: job.player, text: text });
    advance();
  });

  // -------------------------------------------------------- Beat round

  let composePattern = null;
  let composeSeq = null;

  function roundBadge(job) {
    return 'Round ' + job.round + ' of ' + game.W;
  }

  function showComposeScreen(job) {
    const chain = game.chains[job.chain];
    const source = chain.items[chain.items.length - 1];
    $('compose-round').textContent = roundBadge(job) + ' · 🎛️ Make a beat';
    $('compose-kicker').textContent =
      source.type === 'prompt' ? 'The prompt' : 'Someone described a beat as…';
    $('compose-brief').textContent = '“' + source.text + '”';
    composePattern = BP.newPattern();
    wirePatternControls('compose', composePattern);
    composeSeq = BP.buildSequencer($('compose-seq'), composePattern, {});
    $('compose-hint').textContent = '';
    show('screen-compose');
  }

  $('compose-done').addEventListener('click', function () {
    if (BP.patternEmpty(composePattern)) {
      $('compose-hint').textContent = 'Add at least one note first! 🎵';
      return;
    }
    const job = currentJob();
    game.chains[job.chain].items.push({ type: 'beat', author: job.player, pattern: composePattern });
    composePattern = null;
    composeSeq = null;
    advance();
  });

  // ---------------------------------------------------- Describe round

  let listenPattern = null;
  let listened = false;

  function showListenScreen(job) {
    const chain = game.chains[job.chain];
    listenPattern = chain.items[chain.items.length - 1].pattern;
    listened = false;
    $('listen-round').textContent = roundBadge(job) + ' · 👂 Describe the beat';
    $('listen-text').value = '';
    $('listen-play').textContent = '▶ Play the beat';
    buildVisualizer();
    updateListenSubmit();
    show('screen-listen');
  }

  function buildVisualizer() {
    const viz = $('listen-viz');
    viz.innerHTML = '';
    for (let i = 0; i < 16; i++) {
      const bar = document.createElement('div');
      bar.className = 'viz-bar';
      viz.appendChild(bar);
    }
  }

  function bounceVisualizer(step) {
    const bars = $('listen-viz').children;
    for (let i = 0; i < bars.length; i++) {
      if (step < 0) {
        bars[i].style.height = '8%';
      } else {
        const boost = i === step ? 40 : 0;
        bars[i].style.height = Math.round(10 + Math.random() * 50 + boost) + '%';
      }
    }
  }

  $('listen-play').addEventListener('click', function () {
    const player = BP.Audio.player;
    if (player.playing && player.pattern === listenPattern) {
      player.stop();
      return;
    }
    listened = true;
    updateListenSubmit();
    $('listen-play').textContent = '⏸ Stop';
    player.start(listenPattern, {
      onStep: bounceVisualizer,
      onStop: function () {
        $('listen-play').textContent = '▶ Play the beat';
        bounceVisualizer(-1);
      },
    });
  });

  function updateListenSubmit() {
    const ok = listened && $('listen-text').value.trim().length > 0;
    $('listen-done').disabled = !ok;
    $('listen-hint').textContent = listened ? '' : 'Listen at least once before you describe it 🎧';
  }

  $('listen-text').addEventListener('input', updateListenSubmit);

  $('listen-done').addEventListener('click', function () {
    const text = $('listen-text').value.trim().slice(0, 200);
    if (!text || !listened) return;
    const job = currentJob();
    game.chains[job.chain].items.push({ type: 'desc', author: job.player, text: text });
    listenPattern = null;
    advance();
  });

  // ----------------------------------------------------------- Reveal

  const rv = { chain: 0, item: 0 };

  function startReveal() {
    $('reveal-intro').classList.remove('hidden');
    $('reveal-stage').classList.add('hidden');
    show('screen-reveal');
  }

  $('reveal-begin').addEventListener('click', function () {
    rv.chain = 0;
    rv.item = 0;
    $('reveal-intro').classList.add('hidden');
    $('reveal-stage').classList.remove('hidden');
    $('reveal-end').classList.add('hidden');
    $('reveal-next').classList.remove('hidden');
    renderRevealChainHeader();
    $('reveal-items').innerHTML = '';
    revealNext();
  });

  function renderRevealChainHeader() {
    const chain = game.chains[rv.chain];
    $('reveal-chain-title').textContent =
      '📀 Chain ' + (rv.chain + 1) + ' of ' + game.N + ' — started by ' + game.names[chain.owner];
  }

  function makeRevealItem(item) {
    const wrap = document.createElement('div');
    wrap.className = 'rv-item rv-' + item.type;
    const who = document.createElement('div');
    who.className = 'rv-who';
    const name = game.names[item.author];
    who.textContent =
      item.type === 'prompt'
        ? '📝 ' + name + ' wrote'
        : item.type === 'desc'
          ? '💬 ' + name + ' heard'
          : '🎧 ' + name + ' cooked this';
    wrap.appendChild(who);

    if (item.type === 'beat') {
      const meta = document.createElement('div');
      meta.className = 'rv-meta';
      meta.textContent =
        BP.Theory.keyName(item.pattern.key) + ' · ' + item.pattern.bpm + ' BPM';
      wrap.appendChild(meta);

      const seqDiv = document.createElement('div');
      wrap.appendChild(seqDiv);
      const seq = BP.buildSequencer(seqDiv, item.pattern, { readonly: true, mini: true });

      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = 'btn play';
      playBtn.textContent = '▶ Play';
      playBtn.addEventListener('click', function () {
        toggleRevealPlay(item.pattern, playBtn, seq);
      });
      wrap.appendChild(playBtn);
      wrap._autoplay = function () {
        toggleRevealPlay(item.pattern, playBtn, seq);
      };
    } else {
      const text = document.createElement('div');
      text.className = 'rv-text';
      text.textContent = '“' + item.text + '”';
      wrap.appendChild(text);
    }
    return wrap;
  }

  function toggleRevealPlay(pattern, btn, seq) {
    const player = BP.Audio.player;
    if (player.playing && player.pattern === pattern) {
      player.stop();
      return;
    }
    player.start(pattern, {
      onStep: seq.setPlayhead,
      onStop: function () {
        btn.textContent = '▶ Play';
        seq.setPlayhead(-1);
      },
    });
    btn.textContent = '⏸ Stop';
  }

  function revealNext() {
    BP.Audio.player.stop();

    if (rv.item >= game.chains[rv.chain].items.length) {
      // Move to next chain or finish.
      rv.chain++;
      if (rv.chain >= game.N) {
        $('reveal-next').classList.add('hidden');
        $('reveal-end').classList.remove('hidden');
        return;
      }
      rv.item = 0;
      renderRevealChainHeader();
      $('reveal-items').innerHTML = '';
    }

    const chain = game.chains[rv.chain];
    const el = makeRevealItem(chain.items[rv.item]);
    $('reveal-items').appendChild(el);
    rv.item++;
    el.scrollIntoView({ behavior: 'smooth', block: 'end' });
    if (el._autoplay) el._autoplay();

    $('reveal-next').textContent =
      rv.item < chain.items.length
        ? '➡ Next'
        : rv.chain < game.N - 1
          ? '📀 Next chain'
          : '🏁 Finish';
  }

  $('reveal-next').addEventListener('click', revealNext);

  $('reveal-again').addEventListener('click', function () {
    startGame(game.names);
  });

  $('reveal-menu').addEventListener('click', function () {
    show('screen-menu');
  });

  // ---------------------------------------------------- Shared controls

  // Wires play/tempo/swing/key/starter/clear controls for a screen prefix
  // ('compose' or 'jam') to the given pattern.
  function wirePatternControls(prefix, pattern) {
    $(prefix + '-bpm').value = pattern.bpm;
    $(prefix + '-bpm-val').textContent = pattern.bpm + ' BPM';
    $(prefix + '-swing').value = Math.round(pattern.swing * 100);
    $(prefix + '-swing-val').textContent = Math.round(pattern.swing * 100) + '%';
    $(prefix + '-key').textContent = '🎼 ' + BP.Theory.keyName(pattern.key);
    $(prefix + '-play').textContent = '▶ Play';
  }

  function setupPatternControlEvents(prefix, getPattern, getSeq) {
    $(prefix + '-play').addEventListener('click', function () {
      const player = BP.Audio.player;
      const pattern = getPattern();
      if (player.playing && player.pattern === pattern) {
        player.stop();
        return;
      }
      const btn = $(prefix + '-play');
      player.start(pattern, {
        onStep: function (s) {
          const seq = getSeq();
          if (seq) seq.setPlayhead(s);
        },
        onStop: function () {
          btn.textContent = '▶ Play';
          const seq = getSeq();
          if (seq) seq.setPlayhead(-1);
        },
      });
      btn.textContent = '⏸ Stop';
    });

    $(prefix + '-bpm').addEventListener('input', function () {
      const pattern = getPattern();
      pattern.bpm = parseInt(this.value, 10);
      $(prefix + '-bpm-val').textContent = pattern.bpm + ' BPM';
    });

    $(prefix + '-swing').addEventListener('input', function () {
      const pattern = getPattern();
      pattern.swing = parseInt(this.value, 10) / 100;
      $(prefix + '-swing-val').textContent = this.value + '%';
    });

    $(prefix + '-starter').addEventListener('click', function () {
      const pattern = getPattern();
      pattern.chords = BP.Theory.randomProgression(pattern.key.mode);
      const seq = getSeq();
      if (seq) seq.refresh();
    });

    $(prefix + '-clear').addEventListener('click', function () {
      const pattern = getPattern();
      BP.clearPattern(pattern);
      const seq = getSeq();
      if (seq) seq.refresh();
    });
  }

  setupPatternControlEvents(
    'compose',
    function () {
      return composePattern;
    },
    function () {
      return composeSeq;
    }
  );

  // ------------------------------------------------------------- Jam mode

  let jamPattern = null;
  let jamSeq = null;

  function startJam() {
    jamPattern = BP.newPattern();
    wirePatternControls('jam', jamPattern);
    jamSeq = BP.buildSequencer($('jam-seq'), jamPattern, {});
    show('screen-jam');
  }

  setupPatternControlEvents(
    'jam',
    function () {
      return jamPattern;
    },
    function () {
      return jamSeq;
    }
  );

  $('jam-new').addEventListener('click', startJam);

  $('jam-back').addEventListener('click', function () {
    show('screen-menu');
  });

  // ----------------------------------------------------------------- Menu

  $('btn-new-game').addEventListener('click', function () {
    BP.Audio.unlock();
    renderLobby();
    show('screen-lobby');
    $('lobby-name').focus();
  });

  $('btn-jam').addEventListener('click', function () {
    BP.Audio.unlock();
    startJam();
  });

  $('lobby-add').addEventListener('click', addLobbyName);
  $('lobby-name').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') addLobbyName();
  });
  $('lobby-back').addEventListener('click', function () {
    show('screen-menu');
  });
  $('lobby-start').addEventListener('click', function () {
    if (lobbyNames.length < 2) return;
    startGame(lobbyNames);
  });
})();
