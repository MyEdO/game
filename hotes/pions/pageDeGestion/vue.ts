/** Les vues que montre la page de gestion d'une compagnie. MyEdO/game#5236 */
import type { ZonesDuCompendium } from '../../../src/hote/compendium';
import type { TenueAuCommerce } from '../../../src/hote/commerce';
import type { ComptoirEnScene, RegardAuComptoir } from '../../../src/hote/comptoirEnScene';
import type { DomaineEnVue } from '../../../src/hote/domaines';
import type { ZonesDeLaSuite } from '../../../src/hote/ecran/ensemble';
import type { ZonesDeLEcran } from '../../../src/hote/ecran/zones';
import type { RecitEnScene } from '../../../src/hote/recit';
import type { RencontreEnScene } from '../../../src/hote/rencontreEnScene';
import type { VueDeLAccueil } from '../../kit/accueilDeScene';
import type { VueDeLaTable, VueDuSalon } from '../../kit/enLigneDeScene';
import type { VueDeLaFaction } from '../../kit/factionDeScene';
import type { monterLeGabarit } from '../../kit/gabarits';
import type { GesteEnRond } from '../../kit/kit';
import type { VueDuLieu } from '../../kit/lieuDeScene';
import type { MondeAMontrer } from '../carte';
import type { DepartDuGroupe } from '../partieDeGestion';
import type { MenuEnScene } from '../pauseDeScene';

export type ZonesDuPanneau = ZonesDeLEcran & Partial<ZonesDeLaSuite>;

/** La consigne du moment : l'objectif, et ce qui y mène. */
export interface Consigne { objectif: string; aide: string }

export type Vue = { refus: string | null; menu?: MenuEnScene } & (
  | { type: 'repos' }
  | { type: 'recit'; zones: Parameters<typeof monterLeGabarit<'recit'>>[1]; surLaCarte?: true }
  | { type: 'recitDeScene'; recit: RecitEnScene }
  | { type: 'accueil' } & Pick<VueDeLAccueil, 'zones'>
  | { type: 'faction' } & Omit<VueDeLaFaction, 'refus'>
  | { type: 'salon' } & Omit<VueDuSalon, 'refus'>
  | { type: 'table' } & Omit<VueDeLaTable, 'refus'>
  | { type: 'compendium'; zones: ZonesDuCompendium }
  | { type: 'lieu'; zones: ZonesDuPanneau; consigne?: Consigne; sortie?: GesteEnRond; avis?: string; colonie?: DomaineEnVue }
  | { type: 'panneau'; disposition?: string; scene?: { rencontre: RencontreEnScene | null; gravure?: string | null }; garde?: true; monde: MondeAMontrer | null; auCarnet?: () => void; auLieu?: Pick<VueDuLieu, 'sortie' | 'appel' | 'nouvelles'>; comptoir?: (regard: RegardAuComptoir) => ComptoirEnScene | null; depart?: DepartDuGroupe | null; commerce?: (tenue: TenueAuCommerce) => Partial<ZonesDeLEcran> | null; duJet?: Partial<ZonesDeLEcran> | null; zones: ZonesDuPanneau; etape?: Consigne & { fond?: DomaineEnVue } }
);

export type Panneau = Extract<Vue, { type: 'panneau' }>;

/** La vue `v` se dessine-t-elle à l'écran du lieu, sous la disposition `disposition` ? */
export const alEcranDuLieu = (v: Panneau, disposition: string): boolean =>
  v.disposition === 'ecranDuLieu'
  || (!disposition && !v.etape && !!v.monde?.lieux.some((l) => l.ici) && !v.zones['dialogue.orateur'].length);
