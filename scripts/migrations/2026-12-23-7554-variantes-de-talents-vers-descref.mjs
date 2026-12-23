/**
 * Migration #7554 — les VARIANTES réglées des Talents (AA 13, VDM 12) ADRESSENT leur prose (`desc` → `descRef`) : le
 * livre en garde la seule copie.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`  (les SEULS écrits)
 *   - `Source/**`                 (les chapitres cités)
 *   - `src/data/books.json`       (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE, mesurée le 2026-12-23. Le rendu de chaque adresse est PROUVÉ égal à la prose entière, sans perte ni
 * ajout (`jouerParLecture`, `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit,
 * sortie 1 nominative. IDEMPOTENT : une variante adressée n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

/** Le bloc `bloc` de la section qui porte l'id du Talent, dans la variante que garde `regle` : talent → rang du bloc. */
const variantes = (regle, ch, blocs) => Object.fromEntries(Object.entries(blocs).map(([talent, bloc]) =>
  [`${talent}.variants.${regle}`, { ch, sec: talent, secOcc: 1, b0: bloc, b1: bloc }]));

export const ADRESSES = Object.freeze({
  'src/data/talents.json': {
    ...variantes('combat-aa-avantage-groupe', '13', {
      artilleur: 1,
      battement: 2,
      'cavalier-emerite': 2,
      'coude-a-coude': 2,
      distraire: 2,
      'frappe-blessante': 1,
      fuite: 3,
      impitoyable: 1,
      'porte-bouclier': 3,
      'rechargement-rapide': 1,
      renversement: 2,
    }),
    ...variantes('magie-vdm-incantation', '12', { concocter: 2 }),
  },
});

if (import.meta.main) jouerParLecture(ADRESSES);
