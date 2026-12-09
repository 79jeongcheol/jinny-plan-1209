// Synthesized gentle xylophone / music-box melodies + Korean TTS voice alerts

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playNote(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak = 0.16,
  type: OscillatorType = 'triangle'
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.04);
}

/** Warm music-box chime for schedule transitions */
export function playAlarmMelody() {
  const ctx = getAudioContext();
  if (!ctx) return;
  // C5 - E5 - G5 - C6 - G5 - C6 gentle xylophone arpeggio
  const notes = [
    { f: 523.25, t: 0.0, d: 0.28 },
    { f: 659.25, t: 0.18, d: 0.28 },
    { f: 783.99, t: 0.36, d: 0.32 },
    { f: 1046.5, t: 0.56, d: 0.45 },
    { f: 783.99, t: 0.88, d: 0.25 },
    { f: 1046.5, t: 1.08, d: 0.65 },
  ];
  notes.forEach((n) => playNote(ctx, n.f, n.t, n.d, 0.15, 'triangle'));
}

/** Cheerful pop chime when awarding a sticker */
export function playStickerChime() {
  const ctx = getAudioContext();
  if (!ctx) return;
  playNote(ctx, 587.33, 0, 0.18, 0.14, 'sine'); // D5
  playNote(ctx, 880.0, 0.11, 0.32, 0.16, 'triangle'); // A5
}

/** Bright celebration fanfare for level up or coupon unlock */
export function playLevelUpFanfare() {
  const ctx = getAudioContext();
  if (!ctx) return;
  const notes = [
    { f: 523.25, t: 0.0, d: 0.18 },
    { f: 659.25, t: 0.14, d: 0.18 },
    { f: 783.99, t: 0.28, d: 0.18 },
    { f: 1046.5, t: 0.44, d: 0.55 },
    { f: 1318.5, t: 0.62, d: 0.6 },
  ];
  notes.forEach((n) => playNote(ctx, n.f, n.t, n.d, 0.15, 'triangle'));
}

/** Speak a friendly Korean sentence via Web Speech API */
export function speakKorean(text: string) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ko-KR';
    utterance.rate = 0.96;
    utterance.pitch = 1.1;
    const voices = window.speechSynthesis.getVoices();
    const koVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ko'));
    if (koVoice) {
      utterance.voice = koVoice;
    }
    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis errors in restricted environments
  }
}

export function stopSpeech() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
