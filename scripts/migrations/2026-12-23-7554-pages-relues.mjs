/**
 * Migration #7554 — les entrées dont le passage a été rétabli d'après la page du livre ADRESSENT leur prose (`desc` →
 * `descRef`) : le livre en garde la seule copie.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`  (les SEULS écrits)
 *   - `Source/**`                 (les chapitres cités)
 *   - `src/data/books.json`       (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE, mesurée le 2026-12-23. `mots` nomme ce que le livre dit de plus que la copie, `[ancien, nouveau]` : le
 * rendu de l'adresse est PROUVÉ égal à la prose entière, sans perte ni ajout (`jouerParLecture`,
 * `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative.
 * IDEMPOTENT : une entrée adressée n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

/** La case « Notes » de la rangée d'un port, à l'index des ports du chapitre. */
const notes = (row) => ({ ch: '15', sec: 'generer-les-cargaisons-disponibles', secOcc: 1, row, col: 'Notes' });

export const ADRESSES = Object.freeze({
  'src/data/careers.json': {
    mendiant: { ch: '08', parts: [{ sec: 'prince-marchand-or-3', secOcc: 1, b0: 3, b1: 5 }, { sec: 'roi-des-mendiants-argent-2', secOcc: 1, b0: 3, b1: 9 }] },
  },
  'src/data/naval-ports.json': {
    'l-anguille': notes("L'Anguille"),
    marienburg: notes('Marienburg'),
    salzenmund: notes('Salzenmund'),
    dietershafen: notes('Dietershafen'),
    hargendorf: notes('Hargendorf'),
    'neues-emskrank': notes('Neues Emskrank'),
    norden: notes('Norden'),
    salkalten: notes('Salkalten'),
    'autel-de-la-moisson-ecarlate': notes('Autel de la Moisson écarlate'),
    'kirkjugardur-langskipa': notes('Kirkjugarður Langskipa'),
    eyristaad: notes('Eyristaad'),
    svunum: notes('Svunum'),
  },
  'src/data/traits.json': {
    'hurlement-de-la-bete-indomptable': { ch: '04', sec: 'predateur-sanglant', secOcc: 1, b0: 6, b1: 6, mots: [['le hurlement du', '**Hurlement de la Bête indomptable :** le hurlement du']] },
    'frisson-paralysant': { ch: '04', sec: 'spectre', secOcc: 1, b0: 4, b1: 4, mots: [['en combat, les', '**Frisson paralysant :** en combat, les']] },
  },
});

if (import.meta.main) jouerParLecture(ADRESSES);
