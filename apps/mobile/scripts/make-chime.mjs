// Generates assets/sounds/chime.wav: two soft descending sine notes with a
// quick attack and a long, gentle decay. Run: node scripts/make-chime.mjs
import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';

const RATE = 44100;
const notes = [
  { freq: 880, start: 0, length: 0.9 },
  { freq: 659.25, start: 0.28, length: 1.3 },
];
const total = 1.7;
const samples = new Float32Array(Math.floor(RATE * total));

for (const { freq, start, length } of notes) {
  const first = Math.floor(start * RATE);
  const count = Math.floor(length * RATE);
  for (let i = 0; i < count && first + i < samples.length; i++) {
    const t = i / RATE;
    const attack = Math.min(1, t / 0.012);
    const decay = Math.exp(-3.4 * (t / length));
    // A touch of the octave above for warmth.
    const tone =
      Math.sin(2 * Math.PI * freq * t) +
      0.18 * Math.sin(2 * Math.PI * freq * 2 * t);
    samples[first + i] += 0.32 * attack * decay * tone;
  }
}

const data = Buffer.alloc(samples.length * 2);
samples.forEach((s, i) =>
  data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2),
);
const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(1, 22);
header.writeUInt32LE(RATE, 24);
header.writeUInt32LE(RATE * 2, 28);
header.writeUInt16LE(2, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(data.length, 40);
writeFileSync(
  new URL('../assets/sounds/chime.wav', import.meta.url),
  Buffer.concat([header, data]),
);
console.log('wrote chime.wav', header.length + data.length, 'bytes');
