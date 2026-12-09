// Gentle audio: Web Speech narration (if the device has a voice) + soft synthesized chimes.
// Captions are ALWAYS shown too, so nothing depends on audio being available.
let ctx;
const voiceOn = () => document.documentElement.dataset.voice !== 'off';
export function setVoice(on) { document.documentElement.dataset.voice = on ? 'on' : 'off'; if (!on) stopSpeech(); }
export function speak(text) {
  try {
    if (!voiceOn() || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[“”]/g, ''));
    u.lang = 'en-GB'; u.rate = 0.85; u.pitch = 1.25;
    speechSynthesis.speak(u);
  } catch { /* narration is optional */ }
}
export const stopSpeech = () => { try { speechSynthesis.cancel(); } catch {} };
export function chime(kind = 'ok') {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === 'ok' ? [523, 659, 784] : kind === 'win' ? [523, 659, 784, 1047] : [392, 440];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.11;
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.4);
    });
  } catch { /* audio is optional */ }
}
export function confetti() {
  const box = document.createElement('div'); box.className = 'confetti';
  const cols = ['#f4c94a', '#2aa6a0', '#d7263d', '#8cc084', '#c38bd4'];
  for (let i = 0; i < 36; i++) { const p = document.createElement('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = cols[i % 5]; p.style.animationDelay = Math.random() * .6 + 's'; box.appendChild(p); }
  document.body.appendChild(box); setTimeout(() => box.remove(), 3400);
}
