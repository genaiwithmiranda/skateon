// Spelar in alla repliker med macOS-rösten Alva -> vendor/voice.mp3 + src/voice-index.js
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Mp3Encoder } from '@breezystack/lamejs';
import { NUMBERS, LETTERS, SPELL_WORDS, RHYMES } from '../src/words.js';

const L = {
  welcome: 'Hej! Välkommen till Skateön!',
  how: 'Tryck dit du vill åka. Och tryck på den stora knappen för att hoppa!',
  how_keys: 'Åk med pilarna. Och hoppa med mellanslag!',
  balloons: 'Ser du ballongerna? Där finns det uppdrag!',
  praise1: 'Ja, precis!', praise2: 'Bra!', praise3: 'Toppen!', praise4: 'Snyggt!', praise5: 'Du kan ju!',
  oops1: 'Nästan! Prova en till.', oops2: 'Hoppsan! Testa en annan.', oops3: 'Inte den. Prova igen!',
  trick_kick: 'Kickflip!', trick_spin: 'Snurrhopp!', trick_grab: 'Vilket grepp!', trick_big: 'Jättehopp!', wohoo: 'Wohoo!',
  goal: 'Mål!', strike: 'Alla föll!', night: 'God natt, solen!', day: 'God morgon!',
  stars10: 'Tio stjärnor!', stars20: 'Tjugo stjärnor!', stars30: 'Trettio stjärnor!', stars40: 'Fyrtio stjärnor! Du hittade alla!',
  later: 'Vi kan fortsätta en annan gång!',
  crown: 'Du har klarat alla uppdrag! Här får du en guldkrona!',

  crab_hi: 'Hej hej! Jag heter Krabban Klas. Vill du hjälpa mig att räkna?',
  crab_which: 'Hur många badbollar ser du? Åk till rätt siffra!',
  crab_look: 'Titta, badbollar!',
  crab_done: 'Tack för hjälpen! Här får du min badring!',
  crab_again: 'Tack för hjälpen! Vad bra du räknar!',

  owl_hi: 'Hoho! Jag heter Ugglan Ulla. Ska vi leta efter bokstäver?',
  owl_name: 'Nu stavar vi ditt namn! Åk till bokstäverna i rätt ordning.',
  owl_name_done: 'Titta! Det är ditt namn!',
  owl_done: 'Så fint! Här får du ett par ugglevingar!',
  owl_again: 'Så fint! Kom tillbaka och leta fler bokstäver!',

  fox_hi: 'Tjena! Jag heter Räven Ralf, och jag målar. Vill du blanda färger?',
  fox_red: 'Åk genom den röda färgen!', fox_yellow: 'Åk genom den gula färgen!', fox_blue: 'Åk genom den blåa färgen!',
  fox_want_orange: 'Nu vill jag ha orange. Vilka två färger ska vi blanda?',
  fox_want_green: 'Nu vill jag ha grönt. Vilka två färger ska vi blanda?',
  fox_want_purple: 'Nu vill jag ha lila. Vilka två färger ska vi blanda?',
  fox_got_orange: 'Rött och gult blir orange!', fox_got_green: 'Gult och blått blir grönt!', fox_got_purple: 'Rött och blått blir lila!',
  fox_but_orange: 'Vad fint! Men jag behöver orange. Prova igen!', fox_but_green: 'Vad fint! Men jag behöver grönt. Prova igen!', fox_but_purple: 'Vad fint! Men jag behöver lila. Prova igen!',
  fox_tip_orange: 'Ett tips! Blanda rött och gult.', fox_tip_green: 'Ett tips! Blanda gult och blått.', fox_tip_purple: 'Ett tips! Blanda rött och blått.',
  fox_done: 'Vilket konstverk! Nu får du ett regnbågsspår efter din bräda!',
  fox_again: 'Vilket konstverk! Kom och måla snart igen!',

  cow_hi: 'Muu! Jag heter Kossan Kajsa. Vill du rimma med mig?',
  cow_done: 'Du är en riktig rimmare! Här får du en ko-bräda!',
  cow_again: 'Du är en riktig rimmare! Kom och rimma snart igen!',

  moose_hi: 'Hallå där! Jag är Älgen Elvis. Vill du hjälpa mig med trafiken?',
  moose_rule: 'Vänta när det är rött. Åk när det är grönt!',
  moose_wait: 'Vänta på grönt ljus.',
  moose_go: 'Nu är det grönt! Åk!',
  moose_red: 'Stopp! Det är rött. Vi väntar lite.',
  moose_cross: 'Snyggt! Du väntade på grönt.',
  moose_back: 'Nu åker vi tillbaka!',
  moose_done: 'Vad säkert du åker! Här får du ett par älghorn till hjälmen!',
  moose_again: 'Vad säkert du åker! Tack för hjälpen!',
};
NUMBERS.forEach((w, i) => { if (i) L['n' + i] = w + '!'; });
for (let i = 3; i <= 8; i++) L['collect' + i] = `Samla ${NUMBERS[i]} snäckor!`;
for (let i = 3; i <= 8; i++) L['got' + i] = `${NUMBERS[i]} snäckor! Precis rätt!`;
for (const [c, w] of Object.entries(LETTERS)) {
  const l = c.toLowerCase();            // en ensam versal läses fel av rösten
  L['l_' + c] = l;
  L['find_' + c] = `Hitta bokstaven ${l}. ${l}, som i ${w}!`;
}
for (const w of SPELL_WORDS) { L['spell_' + w] = `Nu stavar vi ${w.toLowerCase()}!`; L['spelled_' + w] = `${w.toLowerCase()}! Du stavade till ${w.toLowerCase()}!`; }
for (const [a, b] of RHYMES) {
  L['rhyme_' + a] = `Vad rimmar på ${a}?`;
  L['rhymed_' + a] = `${a} och ${b}. Det rimmar!`;
  L['w_' + a] = a; L['w_' + b] = b;
}

const run = promisify(execFile);
const RATE = 22050, SPEED = '158', DIR = 'node_modules/.cache/rost';
mkdirSync(DIR, { recursive: true });

// En replik -> mp3. Sparas efter innehåll, så bara ändrade repliker spelas in på nytt.
async function clip(key, text) {
  const id = join(DIR, createHash('sha1').update(SPEED + '|' + text).digest('hex'));
  if (existsSync(id + '.mp3')) return readFileSync(id + '.mp3');
  await run('say', ['-v', 'Alva', '-r', SPEED, '-o', id + '.aiff', text]);
  await run('afconvert', ['-f', 'WAVE', '-d', `LEI16@${RATE}`, '-c', '1', id + '.aiff', id + '.wav']);
  const buf = readFileSync(id + '.wav');
  let p = 12; while (buf.toString('latin1', p, p + 4) !== 'data') p += 8 + buf.readUInt32LE(p + 4);
  const n = Math.min(buf.readUInt32LE(p + 4), buf.length - p - 8) >> 1;
  let pcm = new Int16Array(n); for (let i = 0; i < n; i++) pcm[i] = buf.readInt16LE(p + 8 + i * 2);
  let a = 0, b = n - 1; while (a < n && Math.abs(pcm[a]) < 180) a++; while (b > a && Math.abs(pcm[b]) < 180) b--;
  if (b - a < 1000) throw new Error('tyst replik: ' + key);
  const body = pcm.subarray(Math.max(0, a - 300), Math.min(n, b + 900));
  pcm = new Int16Array(body.length + 1500); pcm.set(body, 300);
  let peak = 1; for (const v of pcm) peak = Math.max(peak, Math.abs(v));
  const gain = 27000 / peak; for (let i = 0; i < pcm.length; i++) pcm[i] = pcm[i] * gain;
  const enc = new Mp3Encoder(1, RATE, 48), out = [];
  for (let i = 0; i < pcm.length; i += 1152) { const o = enc.encodeBuffer(pcm.subarray(i, i + 1152)); if (o.length) out.push(Buffer.from(o)); }
  const tail = enc.flush(); if (tail.length) out.push(Buffer.from(tail));
  const mp3 = Buffer.concat(out);
  writeFileSync(id + '.mp3', mp3); rmSync(id + '.aiff'); rmSync(id + '.wav');
  return mp3;
}

const keys = Object.keys(L), clips = {}, queue = [...keys];
await Promise.all(Array.from({ length: 4 }, async () => { for (let k; (k = queue.shift());) clips[k] = await clip(k, L[k]); }));
const index = {}; let offset = 0;
for (const k of keys) { index[k] = [offset, clips[k].length, L[k]]; offset += clips[k].length; }
writeFileSync('vendor/voice.mp3', Buffer.concat(keys.map(k => clips[k])));
writeFileSync('src/voice-index.js', '// Skapad av tools/voice.mjs: replik -> [byte, längd, text]\nexport const VOICE = {\n' +
  Object.entries(index).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n') + '\n};\n');
console.log(keys.length, 'repliker', Math.round(offset / 1024) + ' kB');
