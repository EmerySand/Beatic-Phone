# 🎛️ Beatic Phone

The telephone game — but instead of drawing, you make beats.

Inspired by [Gartic Phone](https://garticphone.com/) and
[Ableton's Learning Music](https://learningmusic.ableton.com/) site: prompts get
turned into beats on a simple step sequencer, beats get described in words, and
descriptions get turned back into beats. By the time a chain comes home, "a
snail's high-speed police chase" has usually become something very different.

## How to play

Pass-and-play on one device (2–8 players, 3+ recommended, headphones make it funnier):

1. **📝 Prompt round** — everyone writes a prompt (or rolls a random one).
2. **🎛️ Beat round** — the next player gets the prompt (text only) and makes a
   beat for it on the sequencer.
3. **👂 Describe round** — the next player only *hears* the beat — the grid is
   hidden — and describes it in words.
4. Rounds alternate beat → describe → beat until each chain has visited enough
   players (chains always end on a beat).
5. **📀 The reveal** — everyone gathers around and steps through each chain:
   prompt, beat, description, beat… beats auto-play as they're revealed.

There's also a **🎧 Solo jam mode** if you just want to make beats.

## The beat maker

- **One bar, 16 steps**, with tempo (70–150 BPM) and swing controls.
- **Drums** — kick, snare, clap, closed/open hat, perc. All synthesized with the
  Web Audio API, no samples.
- **Bass** — an 8-note pentatonic grid in the pattern's key, so basslines stay
  musical by construction.
- **Chords** — one chord slot per beat, chosen from the six diatonic chords of
  the key. Hit **🎹 Starter chords** to drop a random progression
  (i–VI–III–VII, I–V–vi–IV, …) and build on top of it instead of starting from
  a blank grid.
- Each beat gets a random key (major or minor) and starting tempo, so every
  round has its own flavor.

## Running it

It's a fully static site with zero dependencies and zero build step:

- just open `index.html` in a browser, or
- serve the folder: `python3 -m http.server` (or `npx serve`) and open
  `http://localhost:8000`.

## Project layout

```
index.html        all screens (menu, lobby, handoff, prompt, compose, listen, reveal, jam)
css/style.css     the whole look
js/theory.js      keys, pentatonic scales, diatonic chords, starter progressions
js/prompts.js     random prompt ideas
js/audio.js       Web Audio synths + lookahead step scheduler
js/sequencer.js   sequencer UI component + pattern model
js/game.js        game state machine and screen wiring
```

## Ideas for later

- Online multiplayer (rooms + a small websocket server) so rounds run simultaneously
- Per-turn timers for extra chaos
- A "finish the beat" round variant: you get someone's chords/bass and add the drums
- More instruments (melody/pluck grid, FX), 2-bar patterns
- Export a chain's reveal as a shareable link or audio file
