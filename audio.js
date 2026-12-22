'use strict';
// ============================================================
//  Áudio do jogo, todo sintetizado na hora (WebAudio): sem arquivos, sem custo.
//  Sound.sfx(nome) toca um efeito; Sound.setMusic(true/false) liga a trilha.
//  A trilha é uma musiquinha alegre em loop (baixo, acordes e melodia de marimba).
// ============================================================
const Sound = (() => {
  let ac = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  let sfxOn = true, musicOn = true, musicTimer = 0, nextBeat = 0, beat = 0;

  let sfxVol = 1, musicVol = 1;
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = 0.55 * sfxVol; sfxBus.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = 0.0; musicBus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    if (musicOn) startMusic();
  }

  // ---- blocos de som ----
  function tone(f, t, dur, { type = 'sine', vol = 0.3, bus = sfxBus, slide = 0, attack = 0.005 } = {}) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  // marimba: fundamental + harmônico 4x curto
  function mallet(f, t, vol = 0.25, bus = sfxBus, dur = 0.5) {
    tone(f, t, dur, { vol, bus });
    tone(f * 4, t, dur * 0.25, { vol: vol * 0.25, bus });
  }
  function noise(t, dur, { vol = 0.2, freq = 1200, q = 1, sweep = 0 } = {}) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfxBus); s.start(t); s.stop(t + dur);
  }
  const N = n => 440 * Math.pow(2, (n - 69) / 12);   // nota MIDI -> Hz

  let pickStep = 0, pickAt = 0;
  const FX = {
    tap(t) { tone(660, t, 0.06, { type: 'triangle', vol: 0.18 }); },
    place(t) { tone(220, t, 0.14, { vol: 0.35, slide: 0.5 }); noise(t, 0.05, { vol: 0.12, freq: 2500 }); },
    // pegar bloco: "pop" que sobe de tom quando vários seguidos (sensação de combo)
    pick(t) {
      if (t - pickAt > 0.6) pickStep = 0;
      pickAt = t; pickStep = Math.min(pickStep + 1, 12);
      const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
      tone(N(72 + scale[pickStep]), t, 0.07, { vol: 0.12, slide: 1.25 });
    },
    deliver(t) { tone(N(84) + Math.random() * 30, t, 0.05, { type: 'triangle', vol: 0.05 }); },
    boxDone(t) { mallet(N(79), t, 0.2); mallet(N(84), t + 0.08, 0.2); },
    err(t) { tone(140, t, 0.18, { type: 'square', vol: 0.08, slide: 0.8 }); },
    coin(t) { tone(N(88), t, 0.08, { type: 'square', vol: 0.06 }); tone(N(93), t + 0.07, 0.25, { type: 'square', vol: 0.06 }); },
    whoosh(t) { noise(t, 0.35, { vol: 0.25, freq: 400, q: 0.8, sweep: 6 }); },
    star(t) { [0, 4, 7, 12].forEach((n, i) => tone(N(84 + n), t + i * 0.04, 0.3, { vol: 0.08, type: 'triangle' })); },
    // vitória: fanfarra subindo + acorde final
    win(t) {
      [60, 64, 67, 72, 76, 79].forEach((n, i) => mallet(N(n), t + i * 0.09, 0.22));
      [72, 76, 79, 84].forEach(n => tone(N(n), t + 0.6, 1.2, { type: 'triangle', vol: 0.09, attack: 0.02 }));
      noise(t + 0.6, 0.6, { vol: 0.06, freq: 6000, q: 0.5 });
    },
    // derrota: três notas descendo, meio "ops"
    lose(t) { [67, 63, 60].forEach((n, i) => tone(N(n), t + i * 0.22, 0.32, { type: 'triangle', vol: 0.18, slide: i === 2 ? 0.92 : 1 })); },
    levelStart(t) { [67, 72, 76].forEach((n, i) => mallet(N(n), t + i * 0.07, 0.16, sfxBus, 0.35)); },
  };

  function sfx(name) {
    if (!ac || !sfxOn || !FX[name]) return;
    try { FX[name](ac.currentTime + 0.005); } catch (e) {}
  }

  // ---- trilha: C – Am – F – G, 104 bpm, 8 compassos, melodia pentatônica fixa ----
  const BPM = 104, SPB = 60 / BPM / 2;  // colcheias
  const CHORDS = [[48, 60, 64, 67], [45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62]];
  // melodia (MIDI, 0 = pausa), 16 colcheias por compasso-par
  const MEL = [
    76, 0, 79, 0, 81, 79, 76, 0, 74, 0, 72, 74, 76, 0, 0, 0,
    72, 0, 76, 0, 79, 0, 81, 79, 77, 0, 76, 0, 74, 0, 0, 0,
    76, 0, 79, 0, 84, 0, 81, 79, 77, 76, 74, 0, 72, 0, 74, 0,
    79, 0, 77, 76, 74, 0, 72, 0, 74, 0, 76, 0, 72, 0, 0, 0,
  ];
  function scheduleMusic() {
    while (nextBeat < ac.currentTime + 0.25) {
      const step = beat % 64, bar = Math.floor(beat / 8) % 4, ch = CHORDS[bar], t = nextBeat;
      if (beat % 8 === 0) tone(N(ch[0]), t, SPB * 3.5, { type: 'triangle', vol: 0.22, bus: musicBus, attack: 0.01 });
      if (beat % 8 === 4) tone(N(ch[0] + 7), t, SPB * 2.5, { type: 'triangle', vol: 0.16, bus: musicBus, attack: 0.01 });
      if (beat % 2 === 1) for (const n of ch.slice(1)) tone(N(n), t, SPB * 0.9, { vol: 0.045, bus: musicBus });
      const m = MEL[step];
      if (m && Math.floor(beat / 64) % 2 === 0) mallet(N(m), t, 0.13, musicBus, 0.45);
      if (m && Math.floor(beat / 64) % 2 === 1 && step % 4 === 0) mallet(N(m - 12), t, 0.1, musicBus, 0.6);  // 2ª volta mais calma
      if (beat % 4 === 2) noise(t, 0.04, { vol: 0.025, freq: 7000, q: 0.7 });
      nextBeat += SPB; beat++;
    }
  }
  function startMusic() {
    if (!ac || musicTimer) return;
    nextBeat = ac.currentTime + 0.1;
    musicBus.gain.cancelScheduledValues(ac.currentTime);
    musicBus.gain.setTargetAtTime(0.5 * musicVol, ac.currentTime, 0.4);
    musicTimer = setInterval(scheduleMusic, 90);
  }
  function stopMusic() {
    if (!ac || !musicTimer) return;
    clearInterval(musicTimer); musicTimer = 0;
    musicBus.gain.setTargetAtTime(0.0001, ac.currentTime, 0.15);
  }

  // pausa o som quando o app vai para segundo plano
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) ac.suspend(); else ac.resume();
  });

  return {
    init, sfx,
    setSfx(on) { sfxOn = on; },
    setMusic(on) { musicOn = on; if (on) startMusic(); else stopMusic(); },
    // volume de 0 a 1 (0 = mudo)
    setSfxVol(v) { sfxVol = v; if (sfxBus) sfxBus.gain.setTargetAtTime(0.55 * v, ac.currentTime, 0.03); },
    setMusicVol(v) { musicVol = v; if (musicBus && musicTimer) { musicBus.gain.cancelScheduledValues(ac.currentTime); musicBus.gain.setTargetAtTime(0.5 * v, ac.currentTime, 0.05); } },
    // abaixa a música um instante (vitória, derrota)
    duck(sec = 2) {
      if (!ac || !musicTimer) return;
      const t = ac.currentTime;
      musicBus.gain.cancelScheduledValues(t);
      musicBus.gain.setTargetAtTime(0.12 * musicVol, t, 0.08);
      musicBus.gain.setTargetAtTime(0.5 * musicVol, t + sec, 0.5);
    },
  };
})();
