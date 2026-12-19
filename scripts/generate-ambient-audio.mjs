
// Generates a gentle, seamless 20-second acoustic-piano-like major-7th ambient WAV loop
import fs from "node:fs";
import path from "node:path";

const outDir = path.join(process.cwd(), "public", "audio");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "atelier-ambient.wav");

const sampleRate = 16000;
const durationSec = 20;
const totalSamples = sampleRate * durationSec;
const pcm = new Int16Array(totalSamples);

// Warm Fmaj7 - Em7 - Dm7 - Cmaj7 progression (5s per chord, seamless loop)
const chords = [
  [174.61, 220.0, 261.63, 329.63, 392.0], // Fmaj9
  [164.81, 196.0, 246.94, 293.66, 392.0], // Em7
  [146.83, 174.61, 220.0, 261.63, 329.63], // Dm9
  [130.81, 196.0, 246.94, 261.63, 329.63], // Cmaj7
];

for (let i = 0; i < totalSamples; i++) {
  const t = i / sampleRate;
  const chordIdx = Math.floor(t / 5) % chords.length;
  const localT = t % 5;
  const chord = chords[chordIdx];

  // Smooth fade in/out across each chord and loop seam
  const chordEnv =
    Math.min(1, localT / 0.8) * Math.min(1, (5 - localT) / 1.1);
  const loopEnv =
    Math.min(1, t / 0.6) * Math.min(1, (durationSec - t) / 0.6);

  let sample = 0;
  for (let n = 0; n < chord.length; n++) {
    const freq = chord[n];
    // Gentle staggered harp/piano pluck
    const delay = n * 0.28;
    const nt = localT - delay;
    if (nt > 0) {
      const pluckEnv = Math.exp(-nt * 0.85) * Math.min(1, nt / 0.04);
      const tone =
        Math.sin(2 * Math.PI * freq * t) * 0.72 +
        Math.sin(2 * Math.PI * freq * 2 * t) * 0.14;
      sample += tone * pluckEnv * (n === 0 ? 0.24 : 0.13);
    }
  }

  // Subtle sustained pad floor for calm warmth
  const pad =
    (Math.sin(2 * Math.PI * chord[0] * 0.5 * t) * 0.06 +
      Math.sin(2 * Math.PI * chord[2] * t) * 0.03) *
    chordEnv;

  const mixed = (sample + pad) * loopEnv * 0.55;
  const clamped = Math.max(-1, Math.min(1, mixed));
  pcm[i] = Math.round(clamped * 32767);
}

// Write 16-bit mono WAV header
const byteLength = pcm.length * 2;
const buffer = Buffer.alloc(44 + byteLength);
buffer.write("RIFF", 0);
buffer.writeUInt32LE(36 + byteLength, 4);
buffer.write("WAVE", 8);
buffer.write("fmt ", 12);
buffer.writeUInt32LE(16, 16); // PCM chunk size
buffer.writeUInt16LE(1, 20); // PCM format
buffer.writeUInt16LE(1, 22); // mono
buffer.writeUInt32LE(sampleRate, 24);
buffer.writeUInt32LE(sampleRate * 2, 28); // byte rate
buffer.writeUInt16LE(2, 32); // block align
buffer.writeUInt16LE(16, 34); // bits per sample
buffer.write("data", 36);
buffer.writeUInt32LE(byteLength, 40);

for (let i = 0; i < pcm.length; i++) {
  buffer.writeInt16LE(pcm[i], 44 + i * 2);
}

fs.writeFileSync(outFile, buffer);
console.log(`Generated ${outFile} (${Math.round(buffer.length / 1024)} KB)`);
