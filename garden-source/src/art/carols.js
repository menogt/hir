/** Traditional carols (public domain) for the Winter music box, as "note:beats". */
const TUNES = [
  { beat: 0.36, notes: 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2 E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 G4:1 G4:1 F4:1 D4:1 C4:4' }, // Jingle Bells
  { beat: 0.62, notes: 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1.5 G4:.5 E4:1 G4:1.5 F4:.5 D4:1 C4:5' }, // Silent Night
  { beat: 0.38, notes: 'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 C4:1 B3:1 C4:2 D4:1.5 E4:.5 F4:1 D4:1 E4:1.5 F4:.5 G4:1 D4:1 E4:.5 F#4:.5 G4:1 A4:.5 B4:.5 C5:1 B4:1 A4:1 G4:2 G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 E4:1 D4:1 C4:2' } // Deck the Halls
].map(({ beat, notes }) =>
  notes.split(' ').map((n) => {
    const [, letter, sharp, octave, beats] = n.match(/([A-G])(#?)(\d):(.+)/);
    const semitone = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter] + (sharp ? 1 : 0) + (Number(octave) - 4) * 12 - 9;
    return { freq: 440 * 2 ** (semitone / 12) * 2, wait: Number(beats) * beat };
  })
);

let tune = 0;
let index = 0;
/** @returns {{ freq: number, wait: number }} the next note and the seconds until the one after it (a long rest between carols) */
export function nextCarolNote() {
  const notes = TUNES[tune];
  const note = notes[index++];
  if (index < notes.length) return note;
  index = 0;
  tune = (tune + 1) % TUNES.length;
  return { freq: note.freq, wait: note.wait + 9 };
}
