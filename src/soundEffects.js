let audioCtx = null;
let isMuted = false;

function getAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

export function toggleMute() {
  isMuted = !isMuted;
  return isMuted;
}

// 1. Glass clink + cascading magical chime on click
export function playTransmuteSound(notes) {
  if (isMuted) return;
  const ctx = getAudioContext();
  const now = ctx.currentTime;

  // High-pitched crystalline glass "tink"
  const glassOsc = ctx.createOscillator();
  const glassGain = ctx.createGain();
  glassOsc.type = 'sine';
  glassOsc.frequency.setValueAtTime(2450, now);
  glassOsc.frequency.exponentialRampToValueAtTime(3200, now + 0.06);
  glassGain.gain.setValueAtTime(0.12, now);
  glassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  glassOsc.connect(glassGain).connect(ctx.destination);
  glassOsc.start(now);
  glassOsc.stop(now + 0.09);

  // Ascending magical chime arpeggio
  notes.forEach((freq, index) => {
    const startTime = now + index * 0.055;
    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(0.08, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.75);

    const harmonicGain = ctx.createGain();
    harmonicGain.gain.setValueAtTime(0.2, startTime);

    osc.connect(gain);
    harmonic.connect(harmonicGain).connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    harmonic.start(startTime);
    osc.stop(startTime + 0.8);
    harmonic.stop(startTime + 0.8);
  });
}

// 2. Soft low hum when hovering onto the flask
export function playHoverSound() {
  const ctx = getAudioContext();
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(260, now);
  osc.frequency.exponentialRampToValueAtTime(390, now + 0.22);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.035, now + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.25);

  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.26);
}
