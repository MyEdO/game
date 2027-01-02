/**
 * Migration #7619 — cinq carrières ADRESSENT leur prose (`desc` → `descRef`) : le livre en garde la seule copie. Leur
 * second passage, ou le premier, suit une ligne à intitulé au saut de page (`recollable`,
 * `src/data/schemas/source/decoupe/chapitre.ts`).
 *
 * ENTRÉES :
 *   - `src/data/careers.json`  (le SEUL écrit)
 *   - `Source/**`              (les chapitres cités)
 *   - `src/data/books.json`    (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE, mesurée le 2026-12-23. `mots` nomme ce que la copie écrivait autrement que le livre, `[ancien, nouveau]` :
 * le rendu de l'adresse est PROUVÉ égal à la prose entière, sans perte ni ajout (`jouerParLecture`,
 * `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative.
 * IDEMPOTENT : une entrée adressée n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

export const ADRESSES = Object.freeze({
  'src/data/careers.json': {
    'rodeur-fantome': { ch: '07', parts: [{ sec: 'arpenteur-des-karak-argent-4', secOcc: 1, b0: 3, b1: 3 }, { sec: 'courroux-de-la-foret-argent-3', secOcc: 1, b0: 3, b1: 6 }] },
    'gardien-de-troupeaux-de-rhinox': { ch: '02', parts: [{ sec: 'capitaine-mangeur-d-hommes-argent-5', secOcc: 1, b0: 2, b1: 3 }, { sec: 'maitre-des-rhinox-or-1', secOcc: 1, b0: 2, b1: 4 }] },
    'pretre-marin-de-manann': { ch: '09', parts: [{ sec: 'pretre-marin-de-manann-humain', secOcc: 1, b0: 0, finSec: 'baron-wolder-noble-de-l-ostland', finSecOcc: 1, b1: 1 }, { sec: 'seigneur-des-vagues-or-2', secOcc: 1, b0: 2, b1: 4 }], mots: [["– Baron Wolder, noble de l'Ostland", "**– Baron Wolder, noble de l'Ostland**"]] },
    'nautonier-cotier': { ch: '09', parts: [{ sec: 'nautonier', secOcc: 1, b0: 1, b1: 4 }, { sec: 'maitre-pilote-argent-5', secOcc: 1, b0: 3, b1: 5 }] },
    officier: { ch: '09', parts: [{ sec: 'officier', secOcc: 1, b0: 1, b1: 6 }, { sec: 'amiral-or-5', secOcc: 1, b0: 4, b1: 5 }] },
  },
});

if (import.meta.main) jouerParLecture(ADRESSES);
