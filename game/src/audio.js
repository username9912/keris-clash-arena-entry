// Synthesized sound with WebAudio: hits, blocks, swings, projectiles
// and round stings. No audio files, so the game stays fully offline.
// The context is created lazily on the first user gesture. Every
// sound is a short oscillator or noise burst, so nothing loads.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const t = ac.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, freq) {
    const ac = ensure();
    if (!ac || muted) return;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const gain = ac.createGain();
    const t = ac.currentTime;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    swing() { noise(0.09, 0.16, 1400); },
    hit(heavy) {
      noise(heavy ? 0.16 : 0.1, heavy ? 0.5 : 0.34, heavy ? 500 : 800);
      tone(heavy ? 120 : 170, heavy ? 0.16 : 0.1, 'square', 0.22, 55);
    },
    block() {
      tone(620, 0.08, 'triangle', 0.2, 380);
      noise(0.06, 0.14, 2200);
    },
    projectile() { tone(320, 0.28, 'sawtooth', 0.16, 880); },
    clash() {
      tone(980, 0.18, 'square', 0.2, 240);
      noise(0.14, 0.3, 2600);
    },
    grab() { tone(90, 0.2, 'square', 0.3, 45); noise(0.12, 0.25, 400); },
    jump() { tone(240, 0.1, 'sine', 0.08, 420); },
    ko() {
      tone(180, 0.7, 'sawtooth', 0.32, 40);
      noise(0.5, 0.4, 300);
    },
    bell() {
      tone(880, 0.5, 'sine', 0.25);
      tone(1320, 0.4, 'sine', 0.14);
    },
    select() { tone(520, 0.07, 'triangle', 0.16, 700); },
    win() {
      tone(523, 0.16, 'triangle', 0.2);
      setTimeout(() => tone(659, 0.16, 'triangle', 0.2), 130);
      setTimeout(() => tone(784, 0.3, 'triangle', 0.22), 260);
    },
  };
}
