/**
 * Migration #7554 — 19 entrées ADRESSENT leur prose (`desc` → `descRef`) : le livre en garde la seule copie. Leur prose
 * et le passage du livre se lisent pareil, aux blancs, à l'emphase Markdown, à la ligature œ et à la typographie près.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`  (les SEULS écrits)
 *   - `Source/**`                 (les chapitres cités)
 *   - `src/data/books.json`       (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE, mesurée le 2026-12-23 : un passage en blocs entiers, ou les `parts` d'un montage. Le rendu de chaque adresse
 * est PROUVÉ égal à la prose entière, sans perte ni ajout (`jouerParLecture`, `scripts/migrations/lib/adressesFigees.mjs`).
 * Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative. IDEMPOTENT : une entrée adressée n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

export const ADRESSES = Object.freeze({
  'src/data/activities.json': {
    augure: { ch: '03', sec: 'augure-int', secOcc: 1, b0: 0, b1: 4 },
  },
  'src/data/careers.json': {
    'pilleur-de-tombes': { ch: '08', sec: 'roi-des-bandits-argent-2', secOcc: 1, b0: 4, b1: 12 },
    receleur: { ch: '08', sec: 'baron-du-crime-argent-5', secOcc: 1, b0: 2, b1: 8 },
  },
  'src/data/creatures.json': {
    fimir: { ch: '79', sec: 'fimir', secOcc: 1, b0: 0, b1: 0 },
    griffon: { ch: '79', sec: 'griffon', secOcc: 1, b0: 0, b1: 2 },
    gobelin: { ch: '80', parts: [{ sec: 'gobelin', secOcc: 1, b0: 0, b1: 0 }, { sec: 'gobelin', secOcc: 1, b0: 4, b1: 4 }] },
    banshee: { ch: '82', sec: 'banshee', secOcc: 1, b0: 0, b1: 0 },
    squelette: { ch: '82', parts: [{ sec: 'squelette', secOcc: 1, b0: 0, b1: 0 }, { sec: 'il-est-vivant-vivant', secOcc: 1, b0: 3, b1: 4 }] },
    vampire: { ch: '82', sec: 'vampire', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/skills.json': {
    augure: { ch: '03', sec: 'augure-int', secOcc: 1, b0: 0, b1: 4 },
  },
  'src/data/spells.json': {
    premonition: { ch: '07', sec: 'premonition', secOcc: 1, b0: 2, b1: 3 },
    'charme-changeant': { ch: '08', sec: 'charme-changeant', secOcc: 1, b0: 4, b1: 5 },
    chut: { ch: '08', sec: 'chut', secOcc: 1, b0: 4, b1: 5 },
    'contraindre-les-esprits': { ch: '09', sec: 'contraindre-les-esprits', secOcc: 1, b0: 2, b1: 3 },
    'gout-du-feu': { ch: '10', sec: 'gout-du-feu', secOcc: 1, b0: 3, b1: 4 },
    'transformation-de-kadon': { ch: '11', sec: 'transformation-de-kadon', secOcc: 1, b0: 3, b1: 6 },
    'vaporisation-de-musc': { ch: '11', sec: 'vaporisation-de-musc', secOcc: 1, b0: 3, b1: 6 },
    'ver-fretillant': { ch: '11', sec: 'ver-fretillant', secOcc: 1, b0: 4, b1: 6 },
  },
  'src/data/trappings.json': {
    'sel-sacre': { ch: '10', sec: 'sel-sacre', secOcc: 1, b0: 0, b1: 2 },
  },
});

if (import.meta.main) jouerParLecture(ADRESSES);
