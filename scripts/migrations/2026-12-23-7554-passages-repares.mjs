/**
 * Migration #7554 — les entrées dont le passage du livre était mal extrait ADRESSENT leur prose (`desc` → `descRef`) : le
 * passage réparé en garde la seule copie.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`  (les SEULS écrits)
 *   - `Source/**`                 (les chapitres cités)
 *   - `src/data/books.json`       (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE, mesurée le 2026-12-23. `mots` nomme ce que la copie écrivait autrement que le livre, `[ancien, nouveau]` :
 * le rendu de l'adresse est PROUVÉ égal à la prose entière, sans perte ni ajout (`jouerParLecture`,
 * `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative.
 * IDEMPOTENT : une entrée adressée n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

export const ADRESSES = Object.freeze({
  'src/data/careers.json': {
    espion: { ch: '08', sec: 'ambassadeur-or-5', secOcc: 1, b0: 2, b1: 6, mots: [['Dois- je', 'Dois-je']] },
    piquier: { ch: '04', sec: 'un-conte-au-coin-du-feu', secOcc: 1, b0: 5, b1: 8 },
  },
  'src/data/creatures.json': {
    'long-drong-silver': { ch: '16', parts: [{ sec: 'long-drong-silver-capitaine-des-pirates-tueurs', secOcc: 1, b0: 0, b1: 7 }, { sec: 'long-drong-silver-capitaine-des-pirates-tueurs-m-cc-ct-f-e-i-ag-dex-int-fm-soc-b-3-72-62-56-69-40-29-32-40-71-52-30', secOcc: 1, b0: 4, b1: 5 }], mots: [["un Test de Résistance à l'alcool", "un Test de Résistan,ce à l'alcool"]] },
  },
  'src/data/locations.json': {
    auerswald: { ch: '55', sec: 'auerswald', secOcc: 1, b0: 0, b1: 2, mots: [['soient- elles', 'soient-elles']] },
  },
  'src/data/species.json': {
    'halflings-bordecharde': { ch: '02', sec: 'bordecharde', secOcc: 1, b0: 0, b1: 1, mots: [['soient- elles', 'soient-elles']] },
    gnomes: { ch: '14', sec: 'gnomes', secOcc: 1, b0: 0, finSec: 'sur-les-ogres', finSecOcc: 1, b1: 1, mots: [['Sur les halflings...', 'Sur les halflings......'], ['“Vous', '"Vous'], ['hein ?”', 'hein ?"']] },
  },
  'src/data/spells.json': {
    'configuration-du-terrain': { ch: '48', sec: 'configuration-du-terrain', secOcc: 1, b0: 3, b1: 3 },
  },
  'src/data/talents.json': {
    'sens-aiguise': { ch: '10', sec: 'sens-aiguise-sens', secOcc: 1, b0: 1, b1: 1 },
    'maniement-de-deux-armes': { ch: '10', sec: 'maniement-de-deux-armes', secOcc: 1, b0: 2, b1: 2 },
  },
});

if (import.meta.main) jouerParLecture(ADRESSES);
