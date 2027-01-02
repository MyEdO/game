/** Les règles chiffrées que les bancs lisent, valeurs du livre ; `REGLES_DU_BANC` : celles de tout héros bâti, tout déplacement, tout Avantage de départ et toute allure de voyage (`catalogueDeTest`). */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { EntreeVivante } from '../data/schemas/datasets';

const source = { book: 'livre-de-base', page: 1 } as const;
const desc = 'Règle du banc.';

type RegleDuBanc = EntreeVivante<Catalogue['regles.json'][number]>;

export const REGLES_DU_BANC: readonly RegleDuBanc[] = [
  /** LDB 15 l.18-31 */
  { id: 'mouvement', type: 'regles', label: 'Mouvement', desc, source, metresParPoint: { marche: 2, course: 4 } },
  /** LDB 15 l.76 */
  { id: 'saut', type: 'regles', label: 'Saut', desc, source, allongeDuSaut: { aLaReussiteCm: 15, parDRCm: 30, auPlusM: 2 } },
  /** LDB 07 l.124-131 */
  { id: 'completer-une-carriere', type: 'regles', label: 'Compléter une carrière', desc, source, completerUneCarriere: { nombreDeCompetences: 8, augmentationsParNiveau: 5 } },
  /** AA 84 l.51-63 */
  { id: 'avantage-initial', type: 'regles', label: 'Avantage initial', desc, source, avantageInitial: {
    manoeuvrabilite: 2, menace: { dangereuse: 1, tresDangereuse: 3, extreme: 5 }, surnombre: { plus: 1, double: 2, triple: 3 }, surprise: 2, terrain: { leger: 1, lourd: 2 },
  } },
  /** EDOC 043 l.5-9 */
  { id: 'vitesse-de-voyage', type: 'regles', label: 'Vitesse de voyage', desc, source, alluresDeVoyage: {
    pas: { kmhParPoint: 1.5, heures: 12, parBonus: 0 }, trot: { kmhParPoint: 2.5, heures: 0, parBonus: 1 }, galop: { kmhParPoint: 3, heures: 0, parBonus: 0.5 },
  } },
  /** LDB 04 l.91 ; LDB 05 l.210-211 ; LDB 06 l.21-25, l.168, l.219 ; ADE II 18 l.9 ; CRB 006 l.7 ; CRB 008 l.59 ; CRB 013 l.11-13 ; CRB 014 l.11-17 ; CRB 015 l.12, l.29 ; CRB 016 l.15-21, l.69 */
  { id: 'creer-un-personnage', type: 'regles', label: 'Créer un personnage', desc, source, creationDUnPersonnage: {
    '4e': {
      especeTiree: { px: 20 }, premiereCarriere: { px: 50 }, troisCarrieres: { px: 25 }, jetsGardes: { px: 50 }, jetsReassignes: { px: 25 }, signeAstral: { px: 25 },
      jetsDeCarriere: 3, augmentationsDeCarriere: 5, destinDesPremiersTirages: 0, bourse: { gold: 0, silver: 0, brass: 0 },
      points: { total: 100, min: 4, max: 18 }, competencesDEspece: { plus5: 3, plus3: 3 }, competencesDeCarriere: { quota: 40, plafond: 10, pas: 1 },
    },
    '5e': {
      especeTiree: { fortune: 1 }, premiereCarriere: { dotations: 2 }, troisCarrieres: { dotations: 1 }, jetsGardes: { bonusDeCarriere: 6 }, jetsReassignes: { bonusDeCarriere: 3 },
      jetsDeCarriere: 3, augmentationsDeCarriere: 0, destinDesPremiersTirages: 1, bourse: { gold: 2, silver: 10, brass: 20 },
      points: { total: 100, min: 4, max: 16 }, competencesDEspece: { plus5: 5, plus3: 0 }, competencesDeCarriere: { quota: 40, plafond: 15, pas: 5 },
    },
  } },
];

/** LDB 66 l.5, l.28 ; TAV 18 l.29-31 */
export const NUIT_DU_BANC: RegleDuBanc = {
  id: 'nuit-a-l-auberge', type: 'regles', label: 'Nuit à l’auberge', desc, source, nuitALAuberge: {
    qualities: { pietre: { prixPct: 50, courantePct: 10 }, normale: { prixPct: 100, courantePct: 0 }, grande: { prixPct: 200, courantePct: 0 } },
    chambres: { chambre: { lits: 2, prixPct: 100 }, grande: { lits: 4, prixPct: 200 }, belle: { lits: 2, prixPct: 200 } },
  },
};

/** CRB 101 l.17 */
export const APPARENCES_DU_BANC: EntreeVivante<Catalogue['reglesOptionnelles.json'][number]> = {
  id: 'conserver-les-apparences', type: 'reglesOptionnelles', label: 'Conserver les apparences', citation: 'LDB 08 l.93-101', group: 'Social', kind: 'flag', default: false,
};

export const PART_DE_L_HOMME_DE_MAIN_DU_BANC: EntreeVivante<Catalogue['reglesOptionnelles.json'][number]> = {
  id: 'part-de-l-homme-de-main-pct', type: 'reglesOptionnelles', label: 'Part d’un homme de main', citation: 'CRB 101 l.17', group: 'Marché', kind: 'param', default: 50, min: 0, max: 100,
};
