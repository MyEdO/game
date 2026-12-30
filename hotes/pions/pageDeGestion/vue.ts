/** Les vues que montre la page de gestion d'une compagnie. MyEdO/game#5236 */
import type { ZonesDuCompendium } from '../../../src/hote/compendium';
import type { TenueAuCommerce } from '../../../src/hote/commerce';
import type { DomaineEnVue } from '../../../src/hote/domaines';
import type { ZonesDeLaSuite } from '../../../src/hote/ecran/ensemble';
import type { ZonesDeLEcran } from '../../../src/hote/ecran/zones';
import type { RecitEnScene } from '../../../src/hote/recit';
import type { RencontreEnScene } from '../../../src/hote/rencontreEnScene';
import type { ZonesDesSauvegardes } from '../../../src/hote/sauvegardes';
import type { DepartDeLaCompagnie } from '../../kit/compagnie';
import type { GesteDePage } from '../../kit/elements';
import type { monterLeGabarit } from '../../kit/gabarits';
import type { PagesDuLieu } from '../../kit/lieuOuvert';
import type { MondeAMontrer } from '../carte';
import type { Menu } from '../pause';

export type ZonesDuPanneau = ZonesDeLEcran & Partial<ZonesDeLaSuite>;

/** La consigne du moment : l'objectif, et ce qui y mène. */
export interface Consigne { objectif: string; aide: string }

export type Vue = { refus: string | null; menu?: Menu } & (
  | { type: 'repos' }
  | { type: 'recit'; zones: Parameters<typeof monterLeGabarit<'recit'>>[1]; surLaCarte?: true }
  | { type: 'recitDeScene'; recit: RecitEnScene }
  | { type: 'accueil'; zones: Parameters<typeof monterLeGabarit<'accueil'>>[1] }
  | { type: 'gestion'; zones: ZonesDeLEcran; depart: DepartDeLaCompagnie }
  | { type: 'faction'; decor: readonly string[]; pressee?: string; retour: GesteDePage; zones: Parameters<typeof monterLeGabarit<'faction'>>[1] }
  | { type: 'salon'; zones: Parameters<typeof monterLeGabarit<'salon'>>[1]; aide: string }
  | { type: 'table'; decor: readonly string[]; retour: GesteDePage; zones: Parameters<typeof monterLeGabarit<'table'>>[1] }
  | { type: 'compendium'; zones: ZonesDuCompendium }
  | { type: 'sauvegardes'; zones: ZonesDesSauvegardes & Pick<ZonesDeLEcran, 'partie.menu'>; confirmation: string }
  | { type: 'lieu'; zones: ZonesDuPanneau; consigne?: Consigne; sortie?: PagesDuLieu['sortie']; avis?: string; colonie?: DomaineEnVue }
  | { type: 'panneau'; disposition?: string; scene?: { rencontre: RencontreEnScene | null; gravure?: string | null }; garde?: true; monde: MondeAMontrer | null; surLaCarte?: true; auCarnet?: () => void; quitterLeLieu?: () => void; rolesDeRoute?: string; auLieu?: Omit<PagesDuLieu, 'volet'>; commerce?: (tenue: TenueAuCommerce) => Partial<ZonesDeLEcran> | null; pagesDuLieu?: Record<PageDuLieu, (tenue: TenueAuCommerce) => Partial<ZonesDeLEcran> | null>; page?: PageDuLieu; duJet?: Partial<ZonesDeLEcran> | null; zones: ZonesDuPanneau; etape?: Consigne & { fond?: DomaineEnVue } }
);

/** Les pages que l'écran d'un lieu ouvre, la plaque qui y mène et leur décor. */
export const PLAQUES_DU_LIEU = { tenir: 'ecran.lieuTenu.tenir', gouverner: 'ecran.gouverner.gouverner', garder: 'ecran.prisonniers.prisonniers' } as const;
export type PageDuLieu = keyof typeof PLAQUES_DU_LIEU;

export type Panneau = Extract<Vue, { type: 'panneau' }>;

/** La vue `v` se dessine-t-elle à l'écran du lieu, sous la disposition `disposition` ? */
export const alEcranDuLieu = (v: Panneau, disposition: string): boolean =>
  v.disposition === 'ecranDuLieu'
  || (!disposition && !v.etape && !!v.monde?.lieux.some((l) => l.ici) && !v.zones['dialogue.orateur'].length);
