/**
 * RÉCOLTER ET CHASSER (MyEdO/game#5491, MyEdO/game#7466) : les sites à une journée de marche du groupe, le gibier et les
 * herbes de saison qu'un de leurs milieux abrite, et l'étape de choix qui dépense le DR du Test, une dose de chaque herbe
 * au plus ; l'étape qui choisit le gibier de chaque Test d'une chasse entre deux aventures.
 * MSRC 04 l.57-70 ; DSLF 121 l.13-17 ; DSLF 124 l.30-39
 */
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { ChoiceSpec } from './rollSeam';
import type { VoyageursDuTrajet } from './compagnies';
import { betesHorsRencontre } from './monde/combatants';
import { milieuxAuSite } from './milieuxDeLaCarte';
import { baseHoursPerDay, devisDeTrajet } from './travelFlow';
import { arcsDesRoutes, auNouveauMonde, distancesDepuis, ouSeTient, regionDe, type MapRoute, type OuSurLaCarte } from './worldMap';
import { trouveDans } from '../engine/milieux';
import { catalogueDu } from '../engine/catalogueDu';
import { activityById, travelActivitySpec, voiesDuGibier } from '../engine/activities';
import { peutTenter } from '../engine/skills';
import type { ActiviteDuTest } from '../engine/flowCore';
import { currentSeason, priseDeChasse } from '../engine/travelStages';
import { libelleDeDifficulte, type Availability, type Combatant } from '../engine/types';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import type { PorteurDuFlow } from './pendings';
import { garanti } from '../lib/garanti';
import { isTradable } from '../engine/disponibilite';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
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

/** Les bêtes de chasse des `voyageurs` : celles qui les suivent (`betesHorsRencontre`), en état d'agir (`peutTenter`),
 *  qu'un Trait à `disciplineDeChasse` dit dressées. DSLF 126 l.61 ; DSLF 127 l.43 */
export function betesDeChasse(s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): Combatant[] {
  const cat = catalogueDu(s);
  return betesHorsRencontre(s, voyageurs).filter((b) => peutTenter(b, {}, cat) && b.traits?.some((x) => entreeDe('traits', x.id, cat)?.disciplineDeChasse));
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

/** La chasse en cours : l'Activité dont elle joue le Test, et les Tests qui restent. DSLF 121 l.17 */
export type Chasse = Extract<Effect, { type: 'chasser' }>;

/** Le genre de l'étape de choix de la chasse. */
export const CHASSE = 'chasse';
/** L'option qui clôt la chasse. */
export const RENTRER = 'rentrer';
/** L'option qui chasse le petit gibier. DSLF 121 l.13 */
export const PETIT_GIBIER = 'petitGibier';

/** Le Test que joue `chasseur` pour la chasse `c` au `gibier`, le petit gibier sans lui (`travelActivitySpec`). */
function testDeChasse(chasseur: Combatant, c: Chasse, gibier: string | undefined, cat: Catalogue) {
  const def = garanti(activityById(c.activite.id, cat), c.activite.id, 'Activité de chasse');
  const spec = travelActivitySpec(chasseur, def, { voies: voiesDuGibier(def, gibier, cat) }, cat);
  return { def, spec: garanti(spec?.target == null ? undefined : spec, c.activite.id, 'Test de l’Activité de chasse') };
}

/** Le choix que fait `chasseur`, porteur du Flow `porteur`, avant un Test de la chasse `c`, sous l'id `id` : le petit gibier,
 *  chaque bête des sites à une journée (`gibierAuxSites`) à sa Difficulté, ou rentrer. DSLF 121 l.13-17 */
export function choixDeChasse(s: Jeu & Partial<CatalogueDeLaPartie>, id: string, chasseur: Combatant, porteur: PorteurDuFlow, c: Chasse): ChoiceSpec {
  const cat = catalogueDu(s);
  const difficulte = (gibier?: string) => libelleDeDifficulte(testDeChasse(chasseur, c, gibier, cat).spec.difficulty, coeurDeLaPartie(cat));
  return {
    id,
    kind: CHASSE,
    label: t('chasse.choix', { tests: c.tests }),
    icon: 'action/tirer',
    actorId: chasseur.id,
    options: [
      { key: PETIT_GIBIER, label: t('chasse.petitGibier', { difficulte: difficulte() }) },
      ...gibierAuxSites(s, sitesAUneJournee(s)).map((g) => ({ key: g, label: t('chasse.gibier', { gibier: entreeDe('trappings', g, cat)?.label ?? g, difficulte: difficulte(g) }) })),
      { key: RENTRER, label: t('chasse.rentrer') },
    ],
    defaultChoice: PETIT_GIBIER,
    meta: { differeLaSuite: true, chasse: c, flowPorteur: porteur },
  };
}

/** L'Activité dont l'option `choix` de la chasse `c` joue le Test, le gibier qu'elle vise et les milieux des sites à une
 *  journée (`sitesAUneJournee`). DSLF 118 l.17 ; DSLF 121 l.13-17 */
export const activiteDuChoix = (s: Jeu & Partial<CatalogueDeLaPartie>, c: Chasse, choix: string): ActiviteDuTest =>
  ({ id: c.activite.id, gibier: gibierDuChoix(choix), milieux: [...new Set(sitesAUneJournee(s).flatMap((ou) => milieuxAuSite(s.worldMap, ou, catalogueDu(s))))] });

/** Le gibier de l'option `choix` ; aucun au petit gibier. DSLF 121 l.13-15 */
const gibierDuChoix = (choix: string): string | undefined => (choix === PETIT_GIBIER ? undefined : choix);

/** Le Flow d'un Test de la chasse `c` que joue `chasseur` sur l'option `choix` : la prise à la réussite (`priseDeChasse`),
 *  rien à l'échec, puis la chasse aux Tests qui restent. DSLF 121 l.17 */
export function flowDeLaChasse(chasseur: Combatant, c: Chasse, choix: string, cat: Catalogue): Flow {
  const gibier = gibierDuChoix(choix);
  const { def, spec } = testDeChasse(chasseur, c, gibier, cat);
  const prise = priseDeChasse(garanti(def.fourrage, def.id, 'méthode de fourrage'), gibier, cat);
  return { kind: 'sequence', etapes: [
    {
      kind: 'test', test: { ...spec.test, difficulty: spec.difficulty },
      reussite: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [prise] } },
      echec: { kind: 'sequence', etapes: [] },
    },
    ...(c.tests > 1 ? [{ kind: 'effet' as const, effet: { ...c, tests: c.tests - 1 } }] : []),
  ] };
}
