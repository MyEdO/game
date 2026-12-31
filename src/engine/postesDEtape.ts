/**
 * Les POSTES d'une Étape de voyage, calculs PURS : le poste que tient un héros, l'issue agrégée de ceux d'une Étape, et qui tient d'office
 * quoi, en route comme au camp. EDOC 053 l.5 ; DSLF 116 l.5-13 ; DSLF 118 l.23
 */
import { testsDeLActivite, type ActivityDef, type TravelActivityResult, travelActivitySpec, activiteTenue, refusCandidatActivite } from './equipageDEtape';
import type { StageOutcome } from './equipageDEtape';
import { drDesEffets } from './porteeDUnTest';
import { seuilModule } from './probabilitesDeTest';
import { type Combatant, sommeDesModificateursDR } from './types';
import type { Flow } from './flowCore';
import { bestSkilledOption, contexteDesEtats } from './skills';
import { maxBy } from './pick';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { cibleDuTest } from './tests';
import { getTestPolicy } from './testPolicy';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { drDuPorteur } from './apportsDeLaFiche';
import { forageYield, type Fourrage, type ProfilDeVoyage, type Weather } from './travelStages';
import { degreDuCiel } from './ciel';
import { garanti } from '../lib/garanti';
import {
  activityById,
  activitiesFor,
} from './activities';

// ── Postes d'une Étape : héros → 1 Activité, ou deux jumelles (`StagePosting.jumeau`) ; un poste a 0..N titulaires ──

/** Agrégation d'une issue d'Activité quand 0..N héros tiennent le poste (EDOC 053 l.5) :
 *  - `gate` : un SEUL succès suffit à tout le groupe (Plein air, Aux aguets, Trouver un abri, camp reposant, Récupérer au camp) ;
 *  - `spend` : DR à répartir sur chaque succès, porteur conservé (Monter un camp) ;
 *  - `extended` : Test ÉTENDU, chaque jet compte, réussi ou non (Établir des cartes, EDOC 053 l.35 ; LDB 12 l.170-185) ;
 *  - `revers` : un SEUL échec qui la porte la vaut à tout le groupe (guet raté, Lustria 83 l.80) ;
 *  - `meilleur` : la meilleure issue de l'Étape vaut seule, réussie ou non (Naviguer, DSLF 118 l.23 ; Camper, DSLF 119 l.33 ; Cuisiner, DSLF 119 l.7) ;
 *  - `unanime` : elle ne vaut que si tous les voyageurs la tiennent, réussie ou non (Hâte, DSLF 118 l.11). */
export type StageOutcomeAgg = 'gate' | 'spend' | 'extended' | 'revers' | 'meilleur' | 'unanime';

/** Mode d'agrégation de chaque issue d'Activité ; `null` : l'issue revient à chaque titulaire, à la résolution de son
 *  poste. EDOC 053 l.27, l.46, l.50 */
export const STAGE_OUTCOME_AGG: Record<StageOutcome, StageOutcomeAgg | null> = {
  suppressExposure: 'gate',
  noSurprise: 'gate',
  abri: 'gate',
  campCare: 'spend',
  mapMade: 'extended',
  rencontreInversee: 'revers',
  routeTrouvee: 'meilleur',
  pasDouble: 'unanime',
  campMonte: 'meilleur',
  campReposant: 'gate',
  repasCuit: 'meilleur',
  reposAuCamp: 'gate',
  countsAsRest: null,
  reverseToken: null,
  gatherInfo: null,
};

/** L'agrégation d'une issue que le bilan de l'Étape retient une fois pour tous ses voyageurs, au lieu de la donner à son titulaire ;
 *  `undefined` pour toute autre. PUR. DSLF 118 l.11, l.23 */
export const issueDuBilan = ({ stageOutcome }: { stageOutcome?: StageOutcome }): 'meilleur' | 'unanime' | undefined => {
  const mode = stageOutcome && STAGE_OUTCOME_AGG[stageOutcome];
  return mode === 'meilleur' || mode === 'unanime' ? mode : undefined;
};

/** Les issues de bilan que nul ne tient à l'Étape sans lui valoir leur pire échec : la route, le camp. DSLF 118 l.23, l.49 ; DSLF 117 l.14 */
const PIRE_SANS_TENANT: ReadonlySet<StageOutcome | undefined> = new Set<StageOutcome>(['routeTrouvee', 'campMonte']);

/** Ce que vaut à l'Étape l'Activité `def` que nul ne tient : sa pire conséquence (`pireConsequence`) quand s'en passer vaut un échec ; rien
 *  sinon. PUR. DSLF 118 l.23, l.49 ; DSLF 117 l.14 */
export const prixDeLAbsence = (def: Pick<ActivityDef, 'issues' | 'stageOutcome'>): Flow | undefined => (PIRE_SANS_TENANT.has(def.stageOutcome) ? pireConsequence(def) : undefined);

/** Poste tenu par un héros : l'Activité, et ce qui la précise, la compétence choisie (Pratiquer une Compétence) ou le
 *  `gibier` visé, un id d'objet (chasse ; petit gibier sans). Rôle de marche PERSISTANT (`Combatant.travelRole`) comme
 *  poste d'une Étape (`TravelPlan.postes`). Son `jumeau` est l'Activité qu'il mène de front (`ActivityDef.jumelage`). DSLF 116 l.13 ; DSLF 121 l.13-15 */
export interface StagePosting { activityId: string; freeSkill?: RefDesignee; gibier?: string; jumeau?: Omit<StagePosting, 'jumeau'> }

/** Les Activités que tient le poste `poste`, chacune seule : la sienne, puis celle de son `jumeau`. PUR. DSLF 116 l.13 */
export const activitesDuPoste = ({ jumeau, ...seul }: StagePosting): Omit<StagePosting, 'jumeau'>[] => (jumeau ? [seul, jumeau] : [seul]);

/** Un même voyageur peut-il mener `a` et `b` de front. PUR. DSLF 116 l.13 */
export const seJumellent = (a: Pick<ActivityDef, 'id' | 'jumelage'>, b: Pick<ActivityDef, 'id' | 'jumelage'>): boolean =>
  a.id !== b.id && a.jumelage !== undefined && a.jumelage === b.jumelage;

/** Le fourrage de l'Activité `def` : sa méthode et son rendement. PUR. */
export const fourrageDe = ({ id, fourrage, rendement, facteurAuCritique }: Pick<ActivityDef, 'id' | 'fourrage' | 'rendement' | 'facteurAuCritique'>): Fourrage =>
  ({ fourrage: garanti(fourrage, id, 'méthode de fourrage'), rendement, facteurAuCritique });

/** L'Activité `def` vise-t-elle un gibier : son fourrage est une chasse. PUR. DSLF 121 l.13-15 */
export const viseUnGibier = (def: Pick<ActivityDef, 'fourrage'>): boolean => def.fourrage === 'chasse';

/** Une bête de chasse aide-t-elle au Test de l'Activité `def` qui vise le gibier `gibier`, petit gibier sans : une chasse
 *  (`viseUnGibier`), hors d'un gibier qui se pêche. PUR. DSLF 126 l.61 ; DSLF 127 l.43 */
export const chasseAvecDesBetes = (def: Pick<ActivityDef, 'fourrage'>, gibier: string | undefined, cat: Catalogue): boolean =>
  viseUnGibier(def) && !entreeDe('trappings', gibier, cat)?.gibier?.peche;

/** Un jet d'un Test ÉTENDU d'Étape : son auteur, son Activité et son issue. */
export type JetDEtendu = Pick<TravelActivityResult, 'actorId' | 'activityId' | 'success' | 'sl'> & Required<Pick<TravelActivityResult, 'roll'>>;

/** Les DR qu'un résultat réussi donne à répartir : son auteur, son DR, et le camp qui les offre (`ActivityDef.camp`). */
export type DrARepartir = Pick<TravelActivityResult, 'actorId' | 'sl' | 'camp'>;

/** Issues d'Étape agrégées pour l'appelant : portes de groupe, DR à répartir et jets d'un Test étendu. */
export interface StageAggregation {
  /** Portes OUVERTES (≥ 1 succès, ou ≥ 1 échec d'un `revers`) — ex. `suppressExposure`, `noSurprise`. */
  gates: StageOutcome[];
  /** DR à répartir par résultat réussi, dans l'ordre des tests — ex. `campCare` —, un camp de DR nul compris (`camp`). */
  aRepartir: Partial<Record<StageOutcome, DrARepartir[]>>;
  /** Jets d'un Test ÉTENDU par issue, dans l'ordre, réussis ou non, chacun avec son auteur et son Activité — ex.
   *  `mapMade` ; cumulés par `extendedTestSteps` (LDB 12 l.170-185). */
  etendus: Partial<Record<StageOutcome, JetDEtendu[]>>;
  /** Le résultat retenu de chaque issue de bilan (`issueDuBilan`) : le meilleur, ou le premier de ceux que tous tiennent. */
  retenus: Partial<Record<StageOutcome, TravelActivityResult>>;
}

/** Agrège les issues des Activités d'une Étape selon `STAGE_OUTCOME_AGG`, tenues par ses `voyageurs` (leurs ids). Hors Test étendu
 *  et issue de bilan, un échec n'apporte pas l'issue (mais a déjà donné l'Exténué via `result.extenue`). PUR. */
export function aggregateActivityOutcomes(results: TravelActivityResult[], voyageurs: readonly string[] = []): StageAggregation {
  const gates = new Set<StageOutcome>();
  const aRepartir: StageAggregation['aRepartir'] = {};
  const etendus: StageAggregation['etendus'] = {};
  const retenus: StageAggregation['retenus'] = {};
  for (const r of results) {
    if (!r.stageOutcome) continue;
    const mode = STAGE_OUTCOME_AGG[r.stageOutcome];
    if (mode === 'extended') {
      if (r.roll != null) (etendus[r.stageOutcome] ??= []).push({ actorId: r.actorId, activityId: r.activityId, success: r.success, sl: r.sl, roll: r.roll });
      continue;
    }
    if (mode === 'meilleur') {
      const tenu = retenus[r.stageOutcome];
      if (!tenu || (r.success === tenu.success ? r.sl > tenu.sl : r.success)) retenus[r.stageOutcome] = r;
      continue;
    }
    if (mode === 'unanime') {
      const tenants = new Set(results.flatMap((x) => (x.stageOutcome === r.stageOutcome ? [x.actorId] : [])));
      if (voyageurs.length && voyageurs.every((id) => tenants.has(id))) retenus[r.stageOutcome] ??= r;
      continue;
    }
    if (mode === 'revers') {
      if (!r.success) gates.add(r.stageOutcome);
      continue;
    }
    if (!r.success) continue;
    switch (mode) {
      case 'gate': gates.add(r.stageOutcome); break;
      case 'spend':
        if (r.sl > 0 || r.camp) (aRepartir[r.stageOutcome] ??= []).push({ actorId: r.actorId, sl: r.sl, ...(r.camp ? { camp: r.camp } : {}) });
        break;
    }
  }
  return { gates: [...gates], aRepartir, etendus, retenus };
}

/** La pire conséquence de l'Activité `def` : celle de sa bande d'échec au plus bas DR ; aucune sans. PUR.
 *  DSLF 118 l.23, l.49 */
export const pireConsequence = (def: Pick<ActivityDef, 'issues'>): Flow | undefined =>
  maxBy((def.issues ?? []).filter((b) => b.on === 'echec' && b.consequence), (b) => -(b.drMax ?? Infinity))?.item.consequence;

/** Un guet réussi veille-t-il parmi les `results` de l'Étape ? EDOC 053 l.31 ; LSS 36 l.21 */
export const guetVeille = (results: TravelActivityResult[]): boolean => aggregateActivityOutcomes(results).gates.includes('noSurprise');

/** L'une des Activités aux issues `results` a trouvé un abri aux voyageurs de l'Étape. PUR. Lustria 83 l.72 */
export const abriTrouve = (results: TravelActivityResult[]): boolean => aggregateActivityOutcomes(results).gates.includes('abri');

// ── Rôle de marche PERSISTANT : « les mêmes tiennent toujours le même poste » ────────────────────

/** Parmi les `activites` offertes (`activitesDeVoyage`) à Test fixe (hors compétence libre, sans Test, ou issue de bilan, `issueDuBilan`), la meilleure que
 *  `hero` peut TENTER (`bestSkilledOption`, first-max) et dont l'accès lui est ouvert (`refusCandidatActivite`), avec sa
 *  valeur ; `null` si aucune n'est tentable. LDB 09 l.30. PUR. */
export const meilleureActivite = (hero: Combatant, activites: readonly ActivityDef[], cat: Catalogue) =>
  bestSkilledOption(hero, activites.filter((d) => !d.freeSkill && !issueDuBilan(d) && d.tests?.length && refusCandidatActivite(hero, d, cat)?.motif !== 'accesReserve'), testsDeLActivite, cat);

/** La cible qu'atteint `hero` au Test de l'Activité `def` : le plus haut dé qui la réussit (`seuilModule`), les modificateurs
 *  de DR de ses effets, de ses États et de ses passifs comptés (`drDesEffets`, `drDuPorteur`) ; 0 quand il ne peut pas la
 *  tenter, 100 sans Test. PUR. CRB 024 l.58-63 ; CRB 042 l.13 */
export function cibleAtteinte(hero: Combatant, def: ActivityDef, cat: Catalogue): number {
  const spec = travelActivitySpec(hero, def, {}, cat);
  if (!spec || spec.refus) return 0;
  if (spec.target == null) return 100;
  const dr = sommeDesModificateursDR([...drDesEffets(hero, contexteDesEtats(hero, spec.test, undefined, cat), cat), ...drDuPorteur(hero, { teste: spec.test }, false, {}, cat).toute]);
  return seuilModule(cibleDuTest(spec.value, spec.difficulty, spec.skillMod, getTestPolicy(cat)), { solde: 0, dr }, undefined, cat);
}

/** La cible du Test sous laquelle un héros ne prend pas d'office une Activité dont l'échec l'épuise pour de bon : autant
 *  de chances de réussir que d'échouer. Lustria 83 l.68 ; valeur maison MyEdO/game#7616 */
export const CIBLE_DU_ROLE_EPUISANT = 50;

/** L'échec de l'Activité `def` coûte-t-il à qui la tente : un État, ou les effets d'un palier d'échec. PUR. */
const echecCouteux = (def: ActivityDef): boolean => !!def.failExtenue || !!def.issues?.some((o) => o.on === 'echec' && !!o.ops?.length);

/** L'échec de l'Activité `def` coûte-t-il un État que le repos laisse à qui la tente : chaque profil de voyage qui la nomme
 *  porte le passif `etatTenace`. PUR. Lustria 83 l.66 ; LSS 36 l.9 */
function epuisePourDeBon(def: ActivityDef, cat: Catalogue): boolean {
  const siens = collectionDuCatalogue('profilsDeVoyage', cat).filter((p) => p.activites?.some((id) => id === def.id));
  return echecCouteux(def) && siens.length > 0 && siens.every((p) => p.passive?.some((op) => op.op === 'etatTenace'));
}

/** Rôle de marche INFÉRÉ d'un héros, ses vivres couvrant la route : sa `meilleureActivite`, aucune quand son échec l'épuise
 *  pour de bon (`epuisePourDeBon`) et que sa cible est sous `CIBLE_DU_ROLE_EPUISANT`. Défaut quand le joueur n'a pas épinglé
 *  de `travelRole`. EDOC 053 l.5 ; Lustria 83 l.66-68. PUR. */
export function defaultTravelRole(hero: Combatant, activites: readonly ActivityDef[], cat: Catalogue): string | null {
  const m = meilleureActivite(hero, activites, cat);
  const renonce = m && epuisePourDeBon(m.option, cat) && cibleAtteinte(hero, m.option, cat) < CIBLE_DU_ROLE_EPUISANT;
  return m && !renonce ? m.option.id : null;
}

/** Les bouches que nourrit la moindre réussite de l'Activité `def` qui en nourrit : de justesse, sinon à 1 DR ; 0 hors d'un
 *  fourrage. PUR. LDB 09 l.560-562 ; DSLF 118 l.7, l.15 */
const bouchesNourries = (def: Pick<ActivityDef, 'id' | 'fourrage' | 'rendement'> | undefined, cat: Catalogue): number => {
  if (!def?.fourrage) return 0;
  const f = fourrageDe(def);
  return forageYield({ success: true, sl: 0 }, f, cat) || forageYield({ success: true, sl: 1 }, f, cat);
};

/** La cible du Test sous laquelle un héros n'est pas envoyé d'office fourrager. Valeur maison MyEdO/game#7616 */
export const CIBLE_A_TENTER = 30;

/** La cible du Test sous laquelle nul n'est envoyé d'office tenter une Activité de site dont l'échec coûte
 *  (`echecCouteux`). Valeur maison MyEdO/game#7616 */
export const CIBLE_AU_SITE = 20;

/** Une compagnie sur place envoie-t-elle d'office `hero` à l'Activité de site `def`, qu'il réussit à `cible` : sans rien à
 *  y perdre, à la moindre chance ; sinon, à `CIBLE_AU_SITE` au moins. PUR. MyEdO/game#7616 */
export const seTenteAuSite = (def: ActivityDef, cible: number): boolean => cible >= (echecCouteux(def) ? CIBLE_AU_SITE : 1);

/** Le fourrage inféré de ceux de `heros` qui partent chercher à manger : du mieux placé au moins bien, sa meilleure
 *  Activité de fourrage (`meilleureActivite`, la plus nourrissante à valeur égale) à `CIBLE_A_TENTER` au moins,
 *  jusqu'à nourrir `bouches` (`bouchesNourries`). Valeur maison MyEdO/game#7616. PUR. */
function fourrageursInferes(heros: readonly Combatant[], activites: readonly ActivityDef[], bouches: number, cat: Catalogue): Map<string, string> {
  if (bouches <= 0) return new Map();
  const fourrages = activites.filter((d) => d.fourrage).sort((a, b) => bouchesNourries(b, cat) - bouchesNourries(a, cat));
  const candidats = heros.flatMap((h) => {
    const m = meilleureActivite(h, fourrages, cat);
    const cible = m ? cibleAtteinte(h, m.option, cat) : 0;
    return m && cible >= CIBLE_A_TENTER ? [{ id: h.id, option: m.option, cible }] : [];
  }).sort((a, b) => b.cible - a.cible);
  const partent = new Map<string, string>();
  let reste = bouches;
  for (const { id, option } of candidats) {
    if (reste <= 0) break;
    partent.set(id, option.id);
    reste -= bouchesNourries(option, cat);
  }
  return partent;
}

/** Ceux de `heros` qui tiennent d'office une Activité dont la meilleure issue vaut pour tous (`issueDuBilan`), hors de celles que
 *  `tenues` nomme : chacune à qui la réussit le mieux (`cibleAtteinte`), une par héros, à `CIBLE_A_TENTER` au moins quand s'en passer ne
 *  coûte rien (`prixDeLAbsence`), leurs `compagnons` compris à l'accès. PUR. DSLF 118 l.23 */
export function guidesInferes(heros: readonly Combatant[], activites: readonly ActivityDef[], tenues: ReadonlySet<string>, cat: Catalogue, compagnons: readonly Combatant[] = heros): Map<string, string> {
  const guides = new Map<string, string>();
  for (const def of activites) {
    if (issueDuBilan(def) !== 'meilleur' || tenues.has(def.id)) continue;
    const guide = maxBy(heros.filter((h) => !guides.has(h.id) && !refusCandidatActivite(h, def, cat, compagnons)), (h) => cibleAtteinte(h, def, cat))?.item;
    if (guide && (prixDeLAbsence(def) || cibleAtteinte(guide, def, cat) >= CIBLE_A_TENTER)) guides.set(guide.id, def.id);
  }
  return guides;
}

/** Un poste est TENU s'il nomme une Activité connue, tenue (`activiteTenue`), et, s'il vise un gibier, une chasse
 *  (`viseUnGibier`) et un objet qui en est un ; son jumeau aussi, d'une Activité qui se mène de front avec la sienne
 *  (`seJumellent`). PUR. DSLF 116 l.13 */
export function postingTenu(posting: StagePosting, cat: Catalogue = catalogueDuProcessus()): boolean {
  const def = activityById(posting.activityId, cat);
  const jumeau = posting.jumeau && activityById(posting.jumeau.activityId, cat);
  return !!def && activiteTenue(def, posting.freeSkill)
    && (!posting.jumeau || (!!jumeau && seJumellent(def, jumeau) && postingTenu(posting.jumeau, cat)))
    && (posting.gibier === undefined || (viseUnGibier(def) && !!entreeDe('trappings', posting.gibier, cat)?.gibier));
}

/** Poste ÉPINGLÉ d'un héros (`Combatant.travelRole`) s'il est tenu (`postingTenu`), parmi les `activites` offertes
 *  (`activitesDeVoyage`) et ouvert au héros (`refusCandidatActivite`) : un épinglage non tenu, non offert ou à l'accès fermé
 *  n'en est pas un, ni au roster ni à l'Étape ; de deux Activités de front, celle qui reste ouverte se tient seule. PUR. */
export function posteEpingle(hero: Combatant, activites: readonly ActivityDef[], cat: Catalogue, compagnons?: readonly Combatant[]): StagePosting | undefined {
  const poste = hero.travelRole;
  if (!poste || !postingTenu(poste, cat)) return undefined;
  const [seul, jumeau] = activitesDuPoste(poste).filter(({ activityId }) => {
    const def = activites.find((a) => a.id === activityId);
    return def && refusCandidatActivite(hero, def, cat, compagnons)?.motif !== 'accesReserve';
  });
  return seul && (jumeau ? { ...seul, jumeau } : seul);
}

/** Assignation d'Étape initialisée depuis les RÔLES persistants, parmi les `activites` offertes : chaque héros tient son `travelRole`,
 *  ou son rôle inféré : guider les autres (`guidesInferes`), un fourrage tant que `bouches` restent à nourrir, celles que nourrissent les rôles tenus déduites
 *  (`fourrageursInferes`), sinon le sien au mieux (`defaultTravelRole`). C'est la copie de départ d'un trajet (surchargeable par
 *  poste/par Étape) — un voyage normal = 0 clic d'assignation. PUR. */
export function stageAssignmentFromRoles(party: Combatant[], activites: readonly ActivityDef[], cat: Catalogue, bouches = 0): Record<string, StagePosting> {
  const out: Record<string, StagePosting> = {};
  const epingles = new Map(party.flatMap((h) => {
    const poste = posteEpingle(h, activites, cat, party);
    return poste ? [[h.id, poste] as const] : [];
  }));
  const tenus = [...epingles.values()].flatMap(activitesDuPoste).map((p) => p.activityId);
  const tenues = bouches && tenus.reduce((n, id) => n + bouchesNourries(activityById(id, cat), cat), 0);
  const libres = party.filter((h) => !epingles.has(h.id));
  const guides = guidesInferes(libres, activites, new Set(tenus), cat, party);
  const fourrageurs = fourrageursInferes(libres.filter((h) => !guides.has(h.id)), activites, bouches - tenues, cat);
  for (const hero of party) {
    const pin = epingles.get(hero.id);
    const inferred = pin ? null : guides.get(hero.id) ?? fourrageurs.get(hero.id) ?? defaultTravelRole(hero, activites, cat);
    const posting = pin ?? (inferred ? { activityId: inferred } : null);
    if (posting && postingTenu(posting, cat)) out[hero.id] = posting;
  }
  return out;
}

/** Les Activités de voyage (`activitiesFor`) qu'offre l'un des `profils` : celles qu'il nomme, toutes s'il n'en nomme aucune, hors
 *  celles dont l'issue vaut au bilan (`issueDuBilan`) ;
 *  hors celles que le temps `temps` de l'Étape ferme, ou les seules qu'il admet, et celles qui réparent ce que le bateau n'a pas
 *  d'abîmé (`abimes`). PUR. EDOC 053 l.5 ; LSS 36 l.7, l.39 ; Lustria 83 l.60, l.68, l.96 */
export function activitesDeVoyage(profils: readonly Pick<ProfilDeVoyage, 'activites'>[], cat: Catalogue, temps?: Weather, abimes: readonly NonNullable<ActivityDef['repare']>[] = []): ActivityDef[] {
  const { activitesFermees: fermees = [], activitesSeules: seules } = temps === undefined ? {} : degreDuCiel('temps', temps, cat);
  const nommee = (ids: readonly string[], id: string): boolean => ids.includes(id);
  return activitiesFor('voyage', cat).filter((def) => (!def.repare || abimes.includes(def.repare)) && profils.some(({ activites }) => (activites ? nommee(activites, def.id) : !issueDuBilan(def))) && !nommee(fermees, def.id) && (!seules || nommee(seules, def.id)));
}
