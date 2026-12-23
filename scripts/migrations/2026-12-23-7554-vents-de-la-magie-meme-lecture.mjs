/**
 * Migration #7554 — 35 entrées tirées des Vents de la Magie ADRESSENT leur prose
 * (`desc` → `descRef`) : le livre en garde la seule copie. Leur prose et le passage du livre se lisent pareil, aux
 * blancs, à l'emphase Markdown et à la typographie près (guillemets, apostrophes, tirets, puces, points de suspension).
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES` et de `MONTAGES`  (les SEULS écrits)
 *   - `Source/**`                                  (les chapitres cités)
 *   - `src/data/books.json`                        (id de livre → dossier d'extraction)
 *
 * TABLES FIGÉES, mesurées le 2026-12-23. `ADRESSES` : un passage, blocs entiers ou case de table. `MONTAGES` : la prose
 * réunit des passages disjoints d'un chapitre. Le rendu de chaque adresse est PROUVÉ égal à la prose entière,
 * sans perte ni ajout (`jouerParLecture`, `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative. IDEMPOTENT : une entrée
 * adressée n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

export const ADRESSES = Object.freeze({
  'src/data/careers.json': {
    alchimiste: { ch: '05', sec: 'symbolisme-de-l-ordre-dore', secOcc: 1, b0: 3, finSec: 'magister-horst-bergmann', finSecOcc: 1, b1: 1 },
    'alchimiste-ordinaire': { ch: '03', sec: 'alchimiste-ordinaire', secOcc: 1, b0: 1, finSec: 'dimbo-cendreplaine-conteur-de-l-haffenstadt', finSecOcc: 1, b1: 1 },
    bedeau: { ch: '03', sec: 'le-lancement-de-sorts-pour-les-alchimistes', secOcc: 1, b0: 6, finSec: 'professeur-pfaff-universite-d-altdorf', finSecOcc: 1, b1: 1 },
    hierophante: { ch: '04', sec: 'un-vent-difficile', secOcc: 1, b0: 4, finSec: 'hierophante-gertrude-langtrosser', finSecOcc: 1, b1: 1 },
  },
  'src/data/spells.json': {
    'lueur-eblouissante': { ch: '04', sec: 'lueur-eblouissante', secOcc: 1, b0: 4, b1: 5 },
    'armure-de-fer-blanc': { ch: '05', sec: 'armure-de-fer-blanc', secOcc: 1, b0: 3, b1: 4 },
    'transformation-en-arbre': { ch: '06', sec: 'transformation-en-arbre', secOcc: 1, b0: 4, b1: 5 },
    'le-labyrinthe-de-cristal': { ch: '09', sec: 'le-labyrinthe-de-cristal', secOcc: 1, b0: 4, b1: 5 },
    'tete-enflammee': { ch: '10', sec: 'tete-enflammee', secOcc: 1, b0: 3, b1: 5 },
    'bete-indomptee': { ch: '11', sec: 'bete-indomptee', secOcc: 1, b0: 4, b1: 7 },
    silence: { ch: '02', sec: 'silence', secOcc: 1, b0: 3, b1: 4 },
  },
  'src/data/trappings.json': {
    'potion-d-invisibilite': { ch: '12', sec: 'potion-d-invisibilite', secOcc: 1, b0: 0, b1: 7 },
    'potion-de-focalisation': { ch: '12', sec: 'potion-de-focalisation', secOcc: 1, b0: 0, b1: 4 },
    'saphir-veritable': { ch: '12', sec: 'pierres-de-pouvoir', secOcc: 1, b0: 3, finSec: 'proprietes-des-pierres-de-pouvoir', finSecOcc: 1, b1: 1 },
    mortegemme: { ch: '12', sec: 'pierres-de-pouvoir', secOcc: 1, b0: 3, finSec: 'proprietes-des-pierres-de-pouvoir', finSecOcc: 1, b1: 1 },
    ambrespectre: { ch: '12', sec: 'pierres-de-pouvoir', secOcc: 1, b0: 3, finSec: 'proprietes-des-pierres-de-pouvoir', finSecOcc: 1, b1: 1 },
    luminante: { ch: '12', sec: 'pierres-de-pouvoir', secOcc: 1, b0: 3, finSec: 'proprietes-des-pierres-de-pouvoir', finSecOcc: 1, b1: 1 },
    'rubis-igne': { ch: '12', sec: 'pierres-de-pouvoir', secOcc: 1, b0: 3, finSec: 'proprietes-des-pierres-de-pouvoir', finSecOcc: 1, b1: 1 },
    'pierre-d-or': { ch: '12', sec: 'pierres-de-pouvoir', secOcc: 1, b0: 3, finSec: 'proprietes-des-pierres-de-pouvoir', finSecOcc: 1, b1: 1 },
    'cristal-de-brume': { ch: '12', sec: 'pierres-de-pouvoir', secOcc: 1, b0: 3, finSec: 'proprietes-des-pierres-de-pouvoir', finSecOcc: 1, b1: 1 },
    vitaellum: { ch: '12', sec: 'pierres-de-pouvoir', secOcc: 1, b0: 3, finSec: 'proprietes-des-pierres-de-pouvoir', finSecOcc: 1, b1: 1 },
    'cotte-de-mailles-de-bravoure-usurpee': { ch: '12', sec: 'cotte-de-mailles-de-bravoure-usurpee', secOcc: 1, b0: 0, b1: 5 },
    'epee-de-retenue': { ch: '12', sec: 'epee-de-retenue', secOcc: 1, b0: 0, b1: 5 },
    'fleau-d-attention-non-sollicitee': { ch: '12', sec: 'fleau-d-attention-non-sollicitee', secOcc: 1, b0: 0, b1: 5 },
    'hache-de-fureur-incessante': { ch: '12', sec: 'hache-de-fureur-incessante', secOcc: 1, b0: 0, b1: 6 },
    'poings-d-ignominie': { ch: '12', sec: 'poings-d-ignominie', secOcc: 1, b0: 0, b1: 6 },
  },
});

export const MONTAGES = Object.freeze({
  'src/data/careers.json': {
    'magister-vigilant': { ch: '03', parts: [{ sec: 'magister-vigilant', secOcc: 1, b0: 1, b1: 2 }, { sec: 'seigneur-vigilant-or-2', secOcc: 1, b0: 3, b1: 6 }] },
  },
  'src/data/creatures.json': {
    'elementaire-incarne-du-feu': { ch: '13', parts: [{ sec: 'elementaire-incarne-du-feu', secOcc: 2, b0: 0, b1: 1 }, { sec: 'elementaire-incarne-du-feu', secOcc: 1, b0: 4, b1: 5 }, { sec: 'elementaire-incarne-du-feu', secOcc: 1, b0: 7, b1: 7 }] },
    'elementaire-incarne-de-la-mort': { ch: '13', parts: [{ sec: 'elementaire-incarne-de-la-mort', secOcc: 1, b0: 0, b1: 1 }, { sec: 'elementaire-incarne-de-la-mort', secOcc: 2, b0: 2, b1: 6 }] },
  },
  'src/data/talents.json': {
    'empreint-d-azyr': { ch: '13', parts: [{ sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 2, b1: 3 }, { sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 5, b1: 5 }] },
    'empreint-de-chamon': { ch: '13', parts: [{ sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 2, b1: 3 }, { sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 6, b1: 6 }] },
    'empreint-de-ghur': { ch: '13', parts: [{ sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 2, b1: 3 }, { sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 7, b1: 7 }] },
    'empreint-de-ghyran': { ch: '13', parts: [{ sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 2, b1: 3 }, { sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 8, b1: 8 }] },
    'empreint-de-hysh': { ch: '13', parts: [{ sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 2, b1: 3 }, { sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 9, b1: 9 }] },
    'empreint-de-shyish': { ch: '13', parts: [{ sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 2, b1: 3 }, { sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 10, b1: 10 }] },
  },
});

if (import.meta.main) jouerParLecture(ADRESSES, MONTAGES);
