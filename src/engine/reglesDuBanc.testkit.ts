/** Les règles chiffrées que les bancs lisent, valeurs du livre ; `REGLES_DU_BANC` : celles de tout déplacement (`catalogueDeTest`). */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { EntreeVivante } from '../data/schemas/datasets';

const source = { book: 'livre-de-base', page: 1 } as const;
const desc = 'Règle du banc.';

type RegleDuBanc = EntreeVivante<Catalogue['regles.json'][number]>;

export const REGLES_DU_BANC: readonly RegleDuBanc[] = [
  /** LDB 15 l.76 */
  { id: 'saut', type: 'regles', label: 'Saut', desc, source, allongeDuSaut: { aLaReussiteCm: 15, parDRCm: 30, auPlusM: 2 } },
];

/** LDB 66 l.5, l.28 ; TAV 18 l.29-31 */
export const NUIT_DU_BANC: RegleDuBanc = {
  id: 'nuit-a-l-auberge', type: 'regles', label: 'Nuit à l’auberge', desc, source, nuitALAuberge: {
    qualities: { pietre: { prixPct: 50, courantePct: 10 }, normale: { prixPct: 100, courantePct: 0 }, grande: { prixPct: 200, courantePct: 0 } },
    chambres: { chambre: { lits: 2, prixPct: 100 }, grande: { lits: 4, prixPct: 200 }, belle: { lits: 2, prixPct: 200 } },
  },
};

/** CRB 101 l.17 */
export const PART_DE_L_HOMME_DE_MAIN_DU_BANC: EntreeVivante<Catalogue['reglesOptionnelles.json'][number]> = {
  id: 'part-de-l-homme-de-main-pct', type: 'reglesOptionnelles', label: 'Part d’un homme de main', citation: 'CRB 101 l.17', group: 'Marché', kind: 'param', default: 50, min: 0, max: 100,
};
