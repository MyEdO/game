/**
 * RÉCOLTER ET CHASSER (MyEdO/game#5491, MyEdO/game#7466) : les sites à une journée de marche du groupe, le gibier et les
 * herbes de saison qu'un de leurs milieux abrite, et l'étape de choix qui dépense le DR du Test, une dose de chaque herbe
 * au plus ; l'étape qui choisit le gibier de chaque Test d'une chasse entre deux aventures, et les délits et rondes de celle
 * qui se fait sur des terres gardées.
 * MSRC 08 l.7-20 ; DSLF 121 l.13-17 ; DSLF 124 l.30-39 ; DSLF 132 l.87
 */
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { ChoiceSpec } from './rollSeam';
import type { VoyageursDuTrajet } from './compagnies';
import { betesHorsRencontre, possessionEnJeu } from './monde/combatants';
import { milieuxAuSite } from './milieuxDeLaCarte';
import { baseHoursPerDay, devisDeTrajet } from './devisDeTrajet';
import { arcsDesRoutes, distancesDepuis } from './routesDuPlan';
import { kmDeLaRoute } from './mesureDesRoutes';
import { auNouveauMonde, ouSeTient, regionDe, type MapRoute, type OuSurLaCarte } from './worldMap';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { trouveDans } from '../engine/milieux';
import { catalogueDu } from '../engine/catalogueDu';
import { activityById, voiesDuGibier } from '../engine/activities';
import { travelActivitySpec } from '../engine/equipageDEtape';
import { fourrageDe } from '../engine/postesDEtape';
import { peutTenter } from '../engine/skills';
import { EMPTY_FLOW } from '../engine/flowCore';
import { type ActiviteDuTest } from '../engine/conditionsDuFlux';
import { priseDeChasse } from '../engine/travelStages';
import { currentSeason } from '../engine/saisons';
import { libelleDeDifficulte, type Availability, type Combatant } from '../engine/types';
import type { Effect, FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { PorteurDuFlow } from './pendings/dialogue';
import { garanti } from '../lib/garanti';
import { isTradable } from '../engine/disponibilite';
import { coeurDeLaPartie, entreeDe, libelleDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { trappingsEnVente } from '../data/schemas/catalogue/objets';
import { graviteSchema, type Gravite } from '../data/schemas/grammaire/justice';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';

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
 *  et les routes qui en partent. MSRC 08 l.11 ; LDB 51 l.193-195 */
export function sitesAUneJournee(s: Jeu & Partial<CatalogueDeLaPartie>): OuSurLaCarte[] {
  const ou = ouSeTient(s);
  const carte = s.worldMap;
  if (!ou || !carte || !('lieu' in ou)) return ou ? [ou] : [];
  const heures = new Map(carte.routes.filter((r) => r.modes.includes('pied'))
    .map((r) => [r.id, kmDeLaRoute(carte, r) / devisDeTrajet(s, 'groupe', r, r.a.id, 'pied').kmh] as const)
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
 *  (`isTradable`). MSRC 07 l.5, MSRC 08 l.11 */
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

/** Les bêtes de chasse des `voyageurs` : les bêtes possédées qui les suivent (`betesHorsRencontre`), en état d'agir (`peutTenter`),
 *  qu'un Trait à `disciplineDeChasse` dit dressées. DSLF 126 l.61 ; DSLF 127 l.43 */
export function betesDeChasse(s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet): Combatant[] {
  const cat = catalogueDu(s);
  return betesHorsRencontre(s, voyageurs).filter((b) => possessionEnJeu(s, b.id)?.nature === 'bete' && peutTenter(b, {}, cat) && b.traits?.some((x) => entreeDe('traits', x.id, cat)?.disciplineDeChasse));
}

/** Le coût en DR de l'herbe `herbe` : celui de sa Disponibilité au barème de la récolte `r`. MSRC 08 l.13, l.15-20 */
function coutDe(s: Partial<CatalogueDeLaPartie>, r: EtatDeRecolte, herbe: string): number {
  const av = entreeDe('trappings', herbe, catalogueDu(s))?.availability;
  return isTradable(av) ? r.coutEnDR[av] : Number.POSITIVE_INFINITY;
}

/** La récolte `r` après la prise de l'herbe `herbe` : son coût retiré du DR, l'herbe retirée des offertes. */
export function apresLaPrise(s: Partial<CatalogueDeLaPartie>, r: EtatDeRecolte, herbe: string): EtatDeRecolte {
  return { ...r, dr: r.dr - coutDe(s, r, herbe), herbes: r.herbes.filter((h) => h !== herbe) };
}

/** Le choix de la récolte `r` que fait le héros `porteurId`, sous l'id `id` : chaque herbe offerte que son DR paie, puis
 *  « Terminer », qui perd le reste ; `undefined` sans herbe abordable. MSRC 08 l.13 */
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
      ...abordables.map((h) => ({ key: h, label: t('recolte.dose', { herbe: libelleDe('trappings', h, cat), dr: coutDe(s, r, h) }) })),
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

/** Le Test que joue `chasseur` pour la chasse `c` au `gibier`, le petit gibier sans lui (`travelActivitySpec`) ; plus facile
 *  des crans du domaine au gibier visé. */
function testDeChasse(chasseur: Combatant, c: Chasse, gibier: string | undefined, cat: Catalogue) {
  const def = garanti(activityById(c.activite.id, cat), c.activite.id, 'Activité de chasse');
  const spec = travelActivitySpec(chasseur, def, { voies: voiesDuGibier(def, gibier, cat, c.terresGardees?.crans) }, cat);
  return { def, spec: garanti(spec?.target == null ? undefined : spec, c.activite.id, 'Test de l’Activité de chasse') };
}

/** Le choix que fait `chasseur`, porteur du Flow `porteur`, avant un Test de la chasse `c`, sous l'id `id` : le petit gibier,
 *  chaque bête des sites à une journée (`gibierAuxSites`), ou le gibier noble sur un domaine, à sa Difficulté et au délit
 *  qu'il coûte, ou rentrer. DSLF 121 l.13-17 ; DSLF 122 l.11 */
export function choixDeChasse(s: Jeu & Partial<CatalogueDeLaPartie>, id: string, chasseur: Combatant, porteur: PorteurDuFlow, c: Chasse): ChoiceSpec {
  const cat = catalogueDu(s);
  const difficulte = (gibier?: string) => libelleDeDifficulte(testDeChasse(chasseur, c, gibier, cat).spec.difficulty, coeurDeLaPartie(cat));
  const gibiers = c.terresGardees ? trappingsEnVente(cat).filter((o) => o.gibier?.noble).map((o) => o.id) : gibierAuxSites(s, sitesAUneJournee(s));
  const auDelit = (prise: PlayerText, gibier?: string) => {
    const delit = delitDeLaPrise(c, gibier);
    return delit ? t('chasse.delit', { prise, gravite: libelleDeValeur(graviteSchema, delit).toLowerCase() }) : prise;
  };
  return {
    id,
    kind: CHASSE,
    label: t('chasse.choix', { tests: c.tests }),
    icon: 'action/tirer',
    actorId: chasseur.id,
    options: [
      { key: PETIT_GIBIER, label: auDelit(t('chasse.petitGibier', { difficulte: difficulte() })) },
      ...gibiers.map((g) => ({ key: g, label: auDelit(t('chasse.gibier', { gibier: libelleDe('trappings', g, cat), difficulte: difficulte(g) }), g) })),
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

/** La gravité du délit que commet la prise de `gibier`, petit gibier sans, à la chasse `c` ; aucun hors d'un domaine.
 *  DSLF 122 l.9-11 */
const delitDeLaPrise = (c: Chasse, gibier: string | undefined): Gravite | undefined => (gibier === undefined ? c.terresGardees?.delit : c.terresGardees?.delitNoble);

const surLeChasseur = (op: GameOp): FlowDeScene => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [op] } });
/** Le chasseur répond d'un délit. */
const REPOND_D_UN_DELIT = { kind: 'casier', gravite: 'mineur' } as const;

/** Le Flow du retour de la chasse `c` : sur un domaine, le délit resté inconnu s'éteint. DSLF 122 l.9 */
export const flowDuRetour = (c: Chasse): FlowDeScene => (c.terresGardees ? surLeChasseur({ op: 'delitSolde', issue: 'ignore' }) : EMPTY_FLOW);

/** Le Flow d'un Test de la chasse `c` que joue `chasseur` sur l'option `choix` : la prise à la réussite (`priseDeChasse`),
 *  rien à l'échec, puis la chasse aux Tests qui restent, ou le retour (`flowDuRetour`). Sur un domaine, la prise est un délit,
 *  et la ronde se tire tant que le chasseur en répond ; pris, la ronde a soldé son délit et il ne chasse plus.
 *  DSLF 121 l.17 ; DSLF 131 l.85 ; DSLF 132 l.87 */
export function flowDeLaChasse(chasseur: Combatant, c: Chasse, choix: string, cat: Catalogue): FlowDeScene {
  const gibier = gibierDuChoix(choix);
  const { def, spec } = testDeChasse(chasseur, c, gibier, cat);
  const prise = surLeChasseur(priseDeChasse(fourrageDe(def), gibier, cat));
  const delit = delitDeLaPrise(c, gibier);
  const suite: FlowDeScene = c.tests > 1 ? { kind: 'effet', effet: { ...c, tests: c.tests - 1 } } : flowDuRetour(c);
  return { kind: 'sequence', etapes: [
    {
      kind: 'test', test: { ...spec.test, difficulty: spec.difficulty },
      reussite: delit ? { kind: 'sequence', etapes: [prise, surLeChasseur({ op: 'delit', gravite: delit })] } : prise,
      echec: EMPTY_FLOW,
    },
    c.terresGardees ? {
      kind: 'si', condition: REPOND_D_UN_DELIT,
      alors: { kind: 'sequence', etapes: [
        surLeChasseur({ op: 'tirageCommun', table: c.terresGardees.ronde, target: 'heros' }),
        { kind: 'si', condition: REPOND_D_UN_DELIT, alors: suite, sinon: EMPTY_FLOW },
      ] },
      sinon: suite,
    } : suite,
  ] };
}
