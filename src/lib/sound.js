// Short two-tone chime for new notifications and task reminders.
// Browsers only allow sound after the user has clicked or pressed a key,
// so we unlock audio on the first interaction.

const MUTE_KEY = 'tourdesk_sound_muted';
let ctx = null;

export const soundMuted = () => localStorage.getItem(MUTE_KEY) === '1';
export const setSoundMuted = (on) => localStorage.setItem(MUTE_KEY, on ? '1' : '0');

function audio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  return ctx;
}

export function unlockSound() {
  const c = audio();
  if (c && c.state === 'suspended') c.resume();
}

export function playChime() {
  if (soundMuted()) return;
  const c = audio();
  if (!c) return;
  if (c.state === 'suspended') c.resume();
  const t = c.currentTime;
  [[880, 0], [1174, 0.18]].forEach(([freq, delay]) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t + delay);
    gain.gain.exponentialRampToValueAtTime(0.3, t + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.35);
    osc.connect(gain).connect(c.destination);
    osc.start(t + delay);
    osc.stop(t + delay + 0.4);
  });
}
