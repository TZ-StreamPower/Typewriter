/* Procedural sound (Web Audio). Everything is synthesised at runtime: no recordings, no licences.
 * PROVISIONAL: these are design placeholders; no reference footage exists for movable-type sound.
 * iOS Safari: the context must be created/resumed inside a user gesture -> unlock() on first touch. */
(function (root) {
  'use strict';
  let ctx = null, noiseBuf = null, master = null, on = true, lastRub = 0;
  try { on = localStorage.getItem('mt-sound') !== '0'; } catch (e) { /* ignore */ }

  function unlock() {
    try {
      if (!ctx) {
        const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
        ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume();
      const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);   // iOS "unlock" blip (silent)
    } catch (e) { /* audio is optional */ }
  }
  const ready = () => on && ctx && ctx.state === 'running';

  function noise(dur, type, f0, f1, gain, q, at) {
    const t = ctx.currentTime + (at || 0), s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur); f.Q.value = q || 1;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 0.5, dur + 0.05);
  }
  function tone(freq, end, dur, gain, at) {
    const t = ctx.currentTime + (at || 0), o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(end, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  const haptic = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* iOS Safari: unsupported, silent fallback */ } };

  root.MTSound = {
    unlock, get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem('mt-sound', on ? '1' : '0'); } catch (e) { /* ignore */ } if (on) unlock(); return on; },
    /** wooden block set into the frame: a short dull knock plus a dry click */
    tock(strength) { haptic(8); if (!ready()) return; const k = strength || 1; tone(170 + Math.random() * 30, 90, 0.09, 0.5 * k); noise(0.05, 'bandpass', 1500, 900, 0.35 * k, 1.4); },
    /** picking a block up: lighter */
    pick() { haptic(4); if (!ready()) return; tone(260, 190, 0.05, 0.18); noise(0.03, 'bandpass', 2200, 1600, 0.16, 1.2); },
    /** brush on inked type: wet, low swish; rate follows stroke speed */
    ink(speed) { const n = performance.now(); if (n - lastRub < 90) return; lastRub = n; if (!ready()) return; noise(0.16, 'lowpass', 900 + speed * 400, 500, 0.12 + Math.min(0.2, speed * 0.08), 0.7); },
    /** dry brush rubbing paper: airy, higher */
    rub(speed) { const n = performance.now(); if (n - lastRub < 70) return; lastRub = n; if (!ready()) return; noise(0.12, 'bandpass', 2400 + speed * 600, 1800, 0.1 + Math.min(0.22, speed * 0.08), 0.9); },
    /** paper settling onto the frame */
    lay() { haptic(10); if (!ready()) return; noise(0.5, 'highpass', 900, 2800, 0.22, 0.5); noise(0.25, 'lowpass', 400, 200, 0.14, 0.6, 0.38); },
    /** paper peeling away from the type */
    peel() { haptic([12, 30, 8]); if (!ready()) return; noise(0.7, 'bandpass', 1200, 4200, 0.2, 0.8); for (let i = 0; i < 5; i++) noise(0.02, 'highpass', 3000, 3000, 0.18, 0.5, 0.05 + i * 0.12 + Math.random() * 0.05); },
    /** print revealed: a soft settle, deliberately quiet */
    done() { haptic(15); if (!ready()) return; tone(520, 480, 0.35, 0.05); tone(780, 740, 0.4, 0.03, 0.06); },
  };
})(window);
