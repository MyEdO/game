/**
 * RÉCOLTER ET CHASSER (MyEdO/game#5491, MyEdO/game#7466) : les sites à une journée de marche du groupe, le gibier et les
 * herbes de saison qu'un de leurs milieux abrite, et l'étape de choix qui dépense le DR du Test, une dose de chaque herbe
 * au plus. MSRC 04 l.57-70 ; DSLF 124 l.30-39
 */
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { ChoiceSpec } from './rollSeam';
import { milieuxAuSite } from './milieuxDeLaCarte';
import { baseHoursPerDay, devisDeTrajet } from './travelFlow';
import { arcsDesRoutes, auNouveauMonde, distancesDepuis, ouSeTient, regionDe, trouveDans, type MapRoute, type OuSurLaCarte } from './worldMap';
import { catalogueDu } from '../engine/catalogueDu';
import { currentSeason } from '../engine/travelStages';
import type { Availability } from '../engine/types';
import { isTradable } from '../engine/disponibilite';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { trappingsEnVente } from '../data/schemas/catalogue/objets';
import { t } from '../i18n';

/** La dépense en cours d'une récolte : le DR qui reste, les herbes encore offertes, le coût en DR de chaque
 *  Disponibilité. */
export interface EtatDeRecolte {
  dr: number;
  herbes: string[];
  coutEnDR: Record<Availability, number>;
}

/** Le genre de l'étape de choix de la récolte. */
export const RECOLTE = 'recolte';
/** L'option qui clôt la récolte. */
export const TERMINER = 'terminer';

/** Les sites où le groupe récolte et chasse : où il se tient, et depuis un lieu, les lieux qu'il atteint à pied en
 *  une journée de route (`baseHoursPerDay`), chaque route marchable (mode `pied`) à son heure de marche (`devisDeTrajet`),
 *  et les routes qui en partent. MSRC 04 l.61 ; LDB 51 l.193-195 */
export function sitesAUneJournee(s: Jeu & Partial<CatalogueDeLaPartie>): OuSurLaCarte[] {
  const ou = ouSeTient(s);
  const carte = s.worldMap;
  if (!ou || !carte || !('lieu' in ou)) return ou ? [ou] : [];
  const heures = new Map(carte.routes.filter((r) => r.modes.includes('pied'))
    .map((r) => [r.id, r.km / devisDeTrajet(s, 'groupe', r, r.a.id, 'pied').kmh] as const)
    .filter(([, h]) => Number.isFinite(h)));
  const marchables = carte.routes.filter((r) => heures.has(r.id));
  const depuis = (lieu: string): MapRoute[] => marchables.filter((r) => r.a.id === lieu || r.b.id === lieu);
  const budget = baseHoursPerDay(carte);
  const { distance } = distancesDepuis(ou.lieu, (lieu) => arcsDesRoutes(depuis(lieu), lieu, (r) => heures.get(r.id)!));
  const atteints = [...distance].filter(([, h]) => h <= budget).map(([lieu]) => lieu);
  const routes = marchables.filter((r) => atteints.includes(r.a.id) || atteints.includes(r.b.id));
  return [...atteints.map((lieu) => ({ lieu })), ...routes.map((r) => ({ route: r.id }))];
}

/** Les herbes que les zones `zones` offrent : chaque objet offert (`trappingsEnVente`) à `milieux` et `saisons`, de la
 *  saison courante, dont un milieu se trouve dans ceux des zones (`trouveDans`), et qui a une Disponibilité marchande
 *  (`isTradable`). MSRC 04 l.17, l.61 */
export function herbesARecolter(s: Jeu & Partial<CatalogueDeLaPartie>, zones: readonly OuSurLaCarte[]): string[] {
  const cat = catalogueDu(s);
  const saison = currentSeason(s.gameTime, cat);
  const milieux = zones.flatMap((z) => milieuxAuSite(s.worldMap, z, cat));
  return trappingsEnVente(cat)
    .filter((o) => o.milieux && isTradable(o.availability) && o.saisons?.includes(saison) && trouveDans(milieux, o.milieux, cat))
    .map((o) => o.id);
}

/** Le gibier que les sites `sites` offrent, par id d'objet : chaque objet offert (`trappingsEnVente`) à `gibier` dont un
 *  milieu se trouve dans ceux des sites (`trouveDans`), hors du Nouveau Monde (`auNouveauMonde`). DSLF 124 l.30-39 */
export function gibierAuxSites(s: Jeu & Partial<CatalogueDeLaPartie>, sites: readonly OuSurLaCarte[]): string[] {
  const cat = catalogueDu(s);
  const giboyeux = sites.filter((ou) => !auNouveauMonde(s.worldMap, regionDe(s.worldMap, ou)));
  const milieux = giboyeux.flatMap((ou) => milieuxAuSite(s.worldMap, ou, cat));
  return trappingsEnVente(cat).filter((o) => o.gibier && o.milieux && trouveDans(milieux, o.milieux, cat)).map((o) => o.id);
}

/** Le coût en DR de l'herbe `herbe` : celui de sa Disponibilité au barème de la récolte `r`. MSRC 04 l.63, l.65-70 */
function coutDe(s: Partial<CatalogueDeLaPartie>, r: EtatDeRecolte, herbe: string): number {
  const av = entreeDe('trappings', herbe, catalogueDu(s))?.availability;
  return isTradable(av) ? r.coutEnDR[av] : Number.POSITIVE_INFINITY;
}

/** La récolte `r` après la prise de l'herbe `herbe` : son coût retiré du DR, l'herbe retirée des offertes. */
export function apresLaPrise(s: Partial<CatalogueDeLaPartie>, r: EtatDeRecolte, herbe: string): EtatDeRecolte {
  return { ...r, dr: r.dr - coutDe(s, r, herbe), herbes: r.herbes.filter((h) => h !== herbe) };
}

/** Le choix de la récolte `r` que fait le héros `porteurId`, sous l'id `id` : chaque herbe offerte que son DR paie, puis
 *  « Terminer », qui perd le reste ; `undefined` sans herbe abordable. MSRC 04 l.63 */
export function choixDeRecolte(s: Partial<CatalogueDeLaPartie>, id: string, porteurId: string, r: EtatDeRecolte): ChoiceSpec | undefined {
  const cat = catalogueDu(s);
  const abordables = r.herbes.filter((h) => coutDe(s, r, h) <= r.dr);
  if (!abordables.length) return undefined;
  return {
    id,
    kind: RECOLTE,
    label: t('recolte.choix', { dr: r.dr }),
    icon: 'magie/composante',
    actorId: porteurId,
    options: [
      ...abordables.map((h) => ({ key: h, label: t('recolte.dose', { herbe: entreeDe('trappings', h, cat)?.label ?? h, dr: coutDe(s, r, h) }) })),
      { key: TERMINER, label: t('recolte.terminer') },
    ],
    defaultChoice: abordables[0],
    meta: { differeLaSuite: true, recolte: r },
  };
}
