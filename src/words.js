// Allt innehåll som uppdragen använder: siffror, bokstäver, rim och färger.
export const NUMBERS = ['noll', 'ett', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio'];

// Bokstav -> ord som börjar på den. Q och W finns med för barnets namn.
export const LETTERS = {
  A: 'apa', B: 'boll', C: 'citron', D: 'drake', E: 'elefant', F: 'fisk', G: 'gris', H: 'hus',
  I: 'igelkott', J: 'jordgubbe', K: 'katt', L: 'lejon', M: 'mus', N: 'näsa', O: 'orm', P: 'paraply',
  Q: 'quiz', R: 'robot', S: 'sol', T: 'tåg', U: 'uggla', V: 'val', W: 'wok', X: 'xylofon',
  Y: 'yoghurt', Z: 'zebra', Å: 'åsna', Ä: 'äpple', Ö: 'öra',
};
export const EASY_LETTERS = [...'ABDEFGHIKLMNOPRSTUVÅÄÖ'];

// Ord som Ugglan stavar när inget namn är ifyllt. Alla har en egen bild.
export const SPELL_WORDS = ['SOL', 'BIL', 'MUS', 'HUS', 'KO', 'TÅG', 'BOLL', 'KATT'];

// [frågeord, ord som rimmar]
export const RHYMES = [
  ['hus', 'mus'], ['katt', 'hatt'], ['sol', 'stol'], ['bil', 'pil'], ['ko', 'sko'],
  ['tåg', 'våg'], ['boll', 'troll'], ['glass', 'tass'], ['hand', 'tand'], ['ben', 'sten'],
];

export const PAINT = {
  red: { hex: '#e8392e', ord: 'röd' }, yellow: { hex: '#ffd02e', ord: 'gul' }, blue: { hex: '#2378e0', ord: 'blå' },
  orange: { hex: '#ff8a1f', ord: 'orange' }, green: { hex: '#35ad4b', ord: 'grön' }, purple: { hex: '#8d45c9', ord: 'lila' },
};
export const MIX = { 'red+yellow': 'orange', 'blue+yellow': 'green', 'blue+red': 'purple' };
