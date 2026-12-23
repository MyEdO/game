/**
 * Migration #7554 — 17 entrées dont la prose recopiée portait une coquille que le livre n'a pas ADRESSENT leur prose
 * (`desc` → `descRef`) : le livre en garde la seule copie.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`  (les SEULS écrits)
 *   - `Source/**`                 (les chapitres cités)
 *   - `src/data/books.json`       (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE, mesurée le 2026-12-23. `mots` nomme chaque coquille, `[ancien, nouveau]` : ces mots corrigés, le rendu de
 * l'adresse est PROUVÉ égal à la prose entière, sans perte ni ajout (`jouerParLecture`,
 * `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative.
 * IDEMPOTENT : une entrée adressée n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

export const ADRESSES = Object.freeze({
  'src/data/careers.json': {
    noble: { ch: '08', sec: 'noble-elfe-sylvain-haut-elfe-humain-nain', secOcc: 1, b0: 0, b1: 5, mots: [['préf ère', 'préfère']] },
  },
  'src/data/creatures.json': {
    orc: { ch: '80', parts: [{ sec: 'orc', secOcc: 1, b0: 0, b1: 0 }, { sec: 'orc', secOcc: 1, b0: 4, b1: 5 }], mots: [['terrifiant.Nous être les meilleurs.', 'terrifiant.']] },
    mutant: { ch: '83', sec: 'mutant', secOcc: 1, b0: 0, b1: 0, mots: [['hommes bêtes', 'hommes-bêtes']] },
  },
  'src/data/spells.json': {
    'benediction-de-bataille': { ch: '41', sec: 'benediction-de-bataille', secOcc: 1, b0: 2, b1: 2, mots: [['Capacité de Combat', 'Capacité de Combat.']] },
    'don-de-vie': { ch: '48', sec: 'don-de-vie', secOcc: 1, b0: 3, b1: 4, mots: [['pleine maturité', 'pleine maturité.']] },
    degradation: { ch: '49', sec: 'degradation', secOcc: 1, b0: 3, b1: 4, mots: [['en une nuit', 'en une nuit.'], ['DR jours', 'DR jours.']] },
    'malediction-de-douleur-paralysante': { ch: '49', sec: 'malediction-de-douleur-paralysante', secOcc: 1, b0: 4, b1: 6, mots: [['Dégâts de chute', 'Dégâts de chute.'], ['le lâche automatiquement', 'le lâche automatiquement.'], ["subir l'État À Terre", "subir l'État À Terre."], ['la durée du Sort', 'la durée du Sort.']] },
    'benediction-de-souffle': { ch: '41', sec: 'benediction-de-souffle', secOcc: 1, b0: 3, b1: 3, mots: [['règles de suffocation', 'règles de suffocation.']] },
    'benediction-de-tenacite': { ch: '41', sec: 'benediction-de-tenacite', secOcc: 1, b0: 3, b1: 3, mots: [['Etat', 'État']] },
    'recolte-de-rhya': { ch: '43', sec: 'recolte-de-rhya', secOcc: 1, b0: 1, b1: 1, mots: [['round', 'Round']] },
    choc: { ch: '47', sec: 'choc', secOcc: 1, b0: 4, b1: 4, mots: [['État Sonné', 'État Sonné.']] },
    eblouissant: { ch: '47', sec: 'eblouissant', secOcc: 1, b0: 3, b1: 3, mots: [['round', 'Round']] },
    'benediction-de-charisme': { ch: '41', sec: 'benediction-de-charisme', secOcc: 1, b0: 1, b1: 1, mots: [['en Sociabilité', 'en Sociabilité.']] },
  },
  'src/data/talents.json': {
    'empreint-de-la-magie': { ch: '13', sec: 'nouveau-talent', secOcc: 1, b0: 1, b1: 1, mots: [['Ce bonus', 'Ce Bonus']] },
    artiste: { ch: '10', sec: 'artiste', secOcc: 1, b0: 2, b1: 2, mots: [['(Au choix)', '(au choix)']] },
    haine: { ch: '10', sec: 'haine-groupe', secOcc: 1, b0: 2, b1: 2, mots: [['consumé par la Haine', 'consumé par la haine']] },
  },
  'src/data/traits.json': {
    regeneration: { ch: '85', sec: 'regeneration', secOcc: 1, b0: 0, b1: 2, mots: [['pénalités et les États', 'pénalités et États']] },
  },
});

if (import.meta.main) jouerParLecture(ADRESSES);
