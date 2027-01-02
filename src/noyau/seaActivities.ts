/** MDG 80 l.3-9 */
import { nombreDInscrits } from './registresDuBord';
import { activityById, activitiesFor, specsAuTest } from '../engine/activities';
import { travelActivitySpec, travelActivitySpecs, type ActivityDef } from '../engine/equipageDEtape';
import { testDeclare, travailDeMer } from '../engine/resolutionDActivite';
import { appliquerIssueActivite, applyOpsDeLActivite, voiesDeLActivite } from './activityIssue';
import { issueDeTest } from '../engine/issueDeTest';
import { pushStep } from './cascade';
import { peutTenter, refusNePeutTenter } from '../engine/skills';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDeFait, type Applique } from '../engine/faits';
import { campOf } from '../engine/relations';
import { toBrass, fromBrass, PA_PER_CO, type Money } from '../engine/money';
import { payFromGroup, debitBourse, distributeCredit, bourseDeLaCotisation } from './bourseFlow';
import { ouvrirLaFormation, refusDeLaFormation } from './entrainementDEquipage';
import { currentPort, refusAQuai } from './portFlow';
import { refuserGeste } from './refusVisible';
import { cargoTotalEnc, removeCargo } from '../engine/cargo';
import { blessuresPayeesParLesPieces, piecesDeLaReparation } from '../engine/shipBuild';
import { reparationMaritime } from '../engine/seaNavigation';
import { ligneDeRegle, testDeRegle } from '../engine/reglesChiffrees';
import { facteurDeReparation, vesselNavalTraits } from '../engine/navalTraits';
import { bourseOf } from '../engine/bourse';
import { commerceDOpportunite, opportunityTradePct } from '../engine/seaVoyage';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel as libelleDeRef } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { t } from '../i18n';
import { DIFFICULTE_PAR_DEFAUT, sommeDesModificateursDR, verser, type Combatant, type Difficulty, type ModificateursDuTest } from '../engine/types';
import type { TravelRecapDay } from './devisDeTrajet';
import type { Get, Set } from './flowTypes';
import type { CampaignVessel, Jeu } from './etat';
import type { CascadeStep } from './pendings/cascade';
import type { BuiltCascadeStep } from './stepBrand';
import { choiceStep, idDansLaSequence, monoStep, openSequence, quantityStep } from './rollSeam';
import { composeRollLabel } from './libellesDeJet';
import { groupeDUnSeul } from './jetDeGroupe';
import { pousseSi } from './bandes';
import { type RollRequest } from './jetMonte';
import { jetDuPorteurSeul } from './effets/testEtendu';
import { blessuresDeCoqueARestaurer } from './voyageEnMer/croisiere';
import { coqueDuNavireDeCampagne, fixerLesCritiquesDuNavire } from './voyageEnMer/coque';
import { debiterPiecesDetachees, encDePiecesDetachees } from './voyageEnMer/reparationDuGroupe';
import { noteSeaLine, patchSea } from './voyageEnMer/journal';
import { openSeaHalt } from './voyageEnMer/poursuite';
import { poserLesActivitesDuNavire } from './voyageEnMer/journee';
import { appliquerAuNavire } from './navireOps';
import { garanti } from '../lib/garanti';
import { membreParId } from './compagnies';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { nomDe } from '../engine/nom';
import { refermer } from './stateFields';
import { entreeDuCritiqueDeNavire } from '../engine/critiquesAuRegistre';
import { type SourceDuFait, entreeDeGeste, entreeDeRefus } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { recapDe } from './recapLine';
import { encLibreNominale, type CarrierStateSlice } from './carriers';
import { entrepris } from './gardesDuTest';
import type { GestesDe } from './classesDesActions';

/** Choix d'un héros pour la semaine : une Activité du catalogue 'mer' (+ mise du Commerce d'opportunité). */
export interface SeaActivityPick {
  activityId: string;
  /** Commerce d'opportunité (MDG 80 l.13) : couronnes d'or investies. */
  investGold?: number;
  /** Planque gratuite lors de la Cartographie (MDG 80 l.29) : couronnes d'or cachées. */
  stashGold?: number;
}

export type PendingSeaActivities = {
  picks: Record<string, SeaActivityPick | null>;
  file?: string[];
  /** File des Tests étendus dans les parties sauvegardées avant l'Entretien. */
  opportunityQueue?: string[];
} & (
  | { day: TravelRecapDay; escale?: never }
  | { escale: string; day?: never }
);

export function activitesDuNavireEnResolution(pending: PendingSeaActivities | null): boolean {
  return pending?.file !== undefined || pending?.opportunityQueue !== undefined;
}

/** Les bourses des porteurs du groupe (`porteursDeLaCotisation`), en CO, moins ce qu'y engagent déjà les choix de la semaine des héros autres que `pid` : leurs
 *  mises (MDG 80 l.13) et leurs planques (l.29). PUR. */
function boursesLibres(s: CarrierStateSlice & Pick<Jeu, 'pendingSeaActivities'> & Partial<CatalogueDeLaPartie>, pid: string): number {
  const engage = Object.entries(s.pendingSeaActivities?.picks ?? {}).reduce((n, [id, p]) => (id === pid || !p ? n : n + (p.investGold ?? 0) + (p.stashGold ?? 0)), 0);
  return Math.floor(toBrass(bourseDeLaCotisation(s)) / PA_PER_CO) - engage;
}

/** Les mises du Commerce d'opportunité choisies pour la semaine, ensemble : une dépense commune aux parts réglables. MDG 80 l.13 ; MyEdO/game#3004. PUR. */
export const misesDeLaSemaine = (s: Pick<Jeu, 'pendingSeaActivities'>): Money =>
  fromBrass(Object.values(s.pendingSeaActivities?.picks ?? {}).reduce((n, p) => n + (p?.investGold ?? 0), 0) * PA_PER_CO);

/** Plafond de mise du Commerce d'opportunité du héros `pid`, en CO (MDG 80 l.13) : l'Enc libre non surchargé du navire
 *  (`encLibreNominale`), borné par les bourses du groupe que les autres choix de la semaine laissent libres. PUR. */
export function plafondDeMiseDOpportunite(s: CarrierStateSlice & Pick<Jeu, 'pendingSeaActivities'> & Partial<CatalogueDeLaPartie>, pid: string): number {
  return Math.max(0, Math.min(encLibreNominale(s, catalogueDu(s)), boursesLibres(s, pid)));
}

/** Plafond de la planque de Cartographie du héros `hero`, en CO (MDG 80 l.29) : sa bourse, bornée par les bourses du
 *  groupe que les autres choix de la semaine laissent libres. PUR. */
export function plafondDePlanque(s: CarrierStateSlice & Pick<Jeu, 'pendingSeaActivities'> & Partial<CatalogueDeLaPartie>, hero: Combatant): number {
  return Math.max(0, Math.min(Math.floor(toBrass(bourseOf(hero)) / PA_PER_CO), boursesLibres(s, hero.id)));
}

/** Raison de BLOCAGE d'une Activité en mer pour un héros (affordance expliquée, jamais muette). PUR. */
export function seaActivityBlocked(s: CarrierStateSlice & Partial<CatalogueDeLaPartie>, def: ActivityDef): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  if (travailDeMer(def)?.type === 'entretenirLeNavire' && !entreeDe('vehicles', s.vessel?.vehicleId, cat)?.ship) return { motif: 'entretienSansNavire' };
  if (travailDeMer(def)?.type === 'entrainerLEquipage' && !(s.vessel && nombreDInscrits(s.vessel))) return { motif: 'aucunMarinAEntrainer' }; // MDG 80 l.33
  if (travailDeMer(def)?.type === 'commerceDOpportunite' && encLibreNominale(s, cat) <= 0) return { motif: 'navireSansEncLibre' };
  return null;
}

/** Test d'une Activité en mer à compétence FIXE (MDG 80 l.11-27) ; le chemin générique dérive la
 *  sienne du héros (`travelActivitySpec`). Spec par ID (#1341). */
function seaActivityTest(def: ActivityDef): { skill: RefDesignee; difficulty: Difficulty } | undefined {
  const travail = travailDeMer(def)?.type;
  const test = travail === 'cartographierLaMer' || travail === 'commerceDOpportunite' ? testDeclare(def) : undefined;
  return test?.skill && { skill: test.skill, difficulty: test.difficulty ?? DIFFICULTE_PAR_DEFAUT };
}

/** Refus NOMMÉ de CE héros pour une Activité en mer dont il ne peut pas tenter le Test (`peutTenter`), ou qui ne peut
 *  rien enseigner à l'équipage (`refusDeLaFormation`) : l'Activité est un choix (MDG 80 l.5), offerte FERMÉE avec sa raison.
 *  LDB 09 l.30 ; MDG 80 l.33 ; #2588. PUR. */
export function seaActivityRefus(s: CarrierStateSlice & Partial<CatalogueDeLaPartie>, hero: Combatant, def: ActivityDef): RaisonDuRefus | undefined {
  const cat = catalogueDu(s);
  if (travailDeMer(def)?.type === 'entretenirLeNavire') return undefined;
  if (travailDeMer(def)?.type === 'entrainerLEquipage') return refusDeLaFormation(s, hero, def);
  const skill = seaActivityTest(def)?.skill;
  if (!skill) return travelActivitySpec(hero, def, {}, cat)!.refus;
  return peutTenter(hero, { skill }, cat) ? undefined : refusNePeutTenter(hero, { skill });
}

/** L'Activité choisie de chaque héros de la semaine (`!dead`) : un choix que l'état ouvre encore, la validation de la
 *  semaine fermée sinon (`semaineAReprendre`). PUR. */
function eligibleSeaActivityPicks(get: Get, picks: Record<string, SeaActivityPick | null>): { hero: Combatant; pick: SeaActivityPick; def: ActivityDef }[] {
  const s = get();
  const out: { hero: Combatant; pick: SeaActivityPick; def: ActivityDef }[] = [];
  for (const hero of s.party) {
    if (hero.dead || hero.outOfRencontre) continue;
    const pick = picks[hero.id];
    if (pick) out.push({ hero, pick, def: garanti(activityById(pick.activityId, s.catalogue), pick.activityId, 'Activité en mer') });
  }
  return out;
}

/** Étape MONO « Cartographie » (MDG 80 l.26-28, `merActiviteCarte`) : Métier (Cartographe), Complexe (−10). */
function buildSeaChartStep(hero: Combatant, def: ActivityDef, pick: SeaActivityPick, cat: Catalogue): BuiltCascadeStep | undefined {
  const { skill, difficulty } = seaActivityTest(def)!;
  const test: RollRequest['test'] = { skill };
  return monoStep({
    id: `merActiviteCarte-${hero.id}`, kind: 'merActiviteCarte', actor: hero,
    label: composeRollLabel(hero, dataLabel(def.label), test, cat), difficulty, rollLabel: libelleDeRef('skills', skill, undefined, cat),
    // L'enjeu d'une Activité EST l'Activité choisie : il vit sur SA fiche (`ActivityDef.stake`).
    stake: stakeRef('activite', def.id, undefined, cat),
    ligne: { test },
    meta: { stashGold: pick.stashGold ?? 0, activityId: def.id },
  }, cat);
}

/** Étape MONO chemin GÉNÉRIQUE data-driven (`merActiviteGenerique`) : le Test sur l'une des compétences TENTABLES de
 *  l'acteur, au choix (`voiesDeLActivite`).
 *  `undefined` = Activité SANS Test (Récupérer…), appliquée d'office ici : aucune étape à jouer. La spec
 *  est toujours rendue : le schéma d'édition refuse la compétence libre à une Activité de contexte 'mer'
 *  (`superRefine` de `data/schemas/defs/regles/activities.ts`).
 *
 *  EXPORTÉE pour être mesurée SEULE : aucune entrée de contexte 'mer' d'`activities.json` n'emprunte
 *  ce résolveur au catalogue livré. Ses tests posent une Activité 'mer' dérivée d'une entrée réelle au
 *  catalogue par le seam `setDataset` (`activiteMer.testkit.ts`). */
export function buildSeaGenericStep(get: Get, set: Set, hero: Combatant, def: ActivityDef): BuiltCascadeStep | undefined {
  const { catalogue } = get();
  const specs = travelActivitySpecs(hero, def, {}, catalogue);
  const jouables = specsAuTest(specs);
  if (!jouables.length) {
    const { applique } = appliquerIssueActivite(get, set, hero, def, garanti(specs[0], def.id, 'spec de l’Activité en mer'), null);
    set({ party: [...get().party] });
    noteSeaLine(get, set, recapDe(applique).map((l) => l.entree));
    return undefined;
  }
  return monoStep({
    id: `merActiviteGenerique-${hero.id}`, kind: 'merActiviteGenerique', label: composeRollLabel(hero, def.label, {}, catalogue),
    groupe: groupeDUnSeul(hero), test: voiesDeLActivite(jouables), difficulty: DIFFICULTE_PAR_DEFAUT,
    // Idem : l'enjeu descend à l'Activité jouée, quelle qu'elle soit (fail-closed si elle n'en a pas).
    stake: stakeRef('activite', def.id, undefined, catalogue),
    meta: { activityId: def.id },
  }, catalogue);
}

function buildSeaActivitiesCascade(get: Get, set: Set, picks: Record<string, SeaActivityPick | null>): { steps: BuiltCascadeStep[]; file: string[] } {
  const steps: BuiltCascadeStep[] = [];
  const file: string[] = [];
  for (const { hero, pick, def } of eligibleSeaActivityPicks(get, picks)) {
    if (travailDeMer(def)?.type === 'commerceDOpportunite' || travailDeMer(def)?.type === 'entretenirLeNavire' || travailDeMer(def)?.type === 'entrainerLEquipage') {
      file.push(hero.id);
      continue;
    }
    const step = travailDeMer(def)?.type === 'cartographierLaMer' ? buildSeaChartStep(hero, def, pick, get().catalogue) : buildSeaGenericStep(get, set, hero, def);
    pousseSi(steps, step);
  }
  return { steps, file };
}

/** MDG 80 l.5 */
function validerLaSemaine(get: Get, set: Set): void {
  const pending = garanti(get().pendingSeaActivities, 'activitesEnMer', 'Activités du navire ouvertes');
  const { steps, file } = buildSeaActivitiesCascade(get, set, pending.picks);
  poserLesActivitesDuNavire(set, { ...pending, file });
  if (!steps.length || openSequence(get, set, { title: t('sact.weekTitle'), icon: 'voyage/ancre', purpose: 'seaActivities', steps })) {
    continueSeaActivitiesAfterCascade(get, set);
  }
}

function openNextOpportunityTrade(get: Get, set: Set, hero: Combatant, pick: SeaActivityPick, def: ActivityDef): void {
  const invest = pick.investGold ?? 0;
  if (invest <= 0) {
    noteSeaLine(get, set, [entreeDeRefus({ motif: 'sansMise', qui: nomDe(hero) })]);
    continueSeaActivitiesAfterCascade(get, set);
    return;
  }
  const { sommes, faits: mise } = garanti(payFromGroup(get, set, fromBrass(invest * PA_PER_CO), { motif: 'commerce', suite: true, source: { entite: { kind: 'activite', id: def.id } } }), hero.id, 'mise que les bourses couvrent (`plafondDeMiseDOpportunite`)');
  get().ecrireAuJournal(mise);
  noteSeaLine(get, set, mise);
  const { catalogue, ouvrirLeTestEtendu } = get();
  const opportunite = commerceDOpportunite(catalogue);
  ouvrirLeTestEtendu({
    jet: jetDuPorteurSeul(hero, garanti(seaActivityTest(def), def.id, 'Test du commerce d’opportunité'), catalogue), label: def.label, drCible: opportunite.drCible,
    tentativesMax: opportunite.tentativesMax,
    outcome: { kind: 'merActiviteOpportunite', meta: { activityId: def.id, mises: Object.fromEntries(Object.entries(sommes).map(([id, part]) => [id, toBrass(part)])) } },
    stake: stakeRef('activite', def.id, undefined, catalogue),
  });
}

export function continueSeaActivitiesAfterCascade(get: Get, set: Set): void {
  const pending = get().pendingSeaActivities;
  if (!pending) return;
  const [pid, ...reste] = pending.file ?? pending.opportunityQueue ?? [];
  if (pid !== undefined) {
    poserLesActivitesDuNavire(set, { ...pending, file: reste });
    const hero = get().party.find((h) => h.id === pid && !h.dead && !h.outOfRencontre);
    const pick = pending.picks[pid];
    const def = pick ? activityById(pick.activityId, get().catalogue) : undefined;
    if (hero && pick && def) {
      if (travailDeMer(def)?.type === 'commerceDOpportunite') { openNextOpportunityTrade(get, set, hero, pick, def); return; }
      if (travailDeMer(def)?.type === 'entretenirLeNavire') { ouvrirChoixEntretien(get, set, hero, def); return; }
      if (travailDeMer(def)?.type === 'entrainerLEquipage') {
        if (ouvrirLaFormation(get, set, hero, def)) continueSeaActivitiesAfterCascade(get, set);
        return;
      }
    }
    continueSeaActivitiesAfterCascade(get, set);
    return;
  }
  poserLesActivitesDuNavire(set, null);
  if (get().partsReglees) set(refermer('partsReglees'));
  if (!pending.day) return;
  const plan = get().travelPlan;
  const activityLines = plan?.sea?.lines ?? [];
  const day: TravelRecapDay = { ...pending.day, lines: [...pending.day.lines, ...recapDe(activityLines)] };
  if (plan?.sea) patchSea(get, set, { lines: [] });
  openSeaHalt(get, set, day);
}

export function seaActivitiesCatalog(escale: string | undefined, cat: Catalogue): ActivityDef[] {
  const catalogue = activitiesFor('mer', cat);
  return escale === undefined ? catalogue : catalogue.filter((def) => travailDeMer(def)?.type === 'entretenirLeNavire');
}

/** Les actions que `creerActionsDesActivitesEnMer` joue. */
export interface ActionsDesActivitesEnMer {
  /** MDG 80 l.39-43 */
  ouvrirEntretienDuNavire: () => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ouvrirEntretienDuNavire: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDesActivitesEnMer>;

export function creerActionsDesActivitesEnMer(get: Get, set: Set) {
  return {
    ouvrirEntretienDuNavire: () => {
      const s = get();
      const port = currentPort(get);
      const refus = refusAQuai(s);
      if (refus || !port) { refuserGeste(get, set, refus ?? { motif: 'sansPort' }); return; }
      if (s.pendingSeaActivities || s.pendingCascade) { refuserGeste(get, set, { motif: 'mainTenue' }); return; }
      if (s.mode !== 'exploration') { refuserGeste(get, set, { motif: 'batailleEnCours' }); return; }
      poserLesActivitesDuNavire(set, { picks: {}, escale: port.placeId });
    },
  };
}

// ── Seam de jet (#273 Étape 2) — appliers des étapes migrées vers la cascade ──────────────────────

/** Les choix de la semaine (`CorpsDesChoix`, MDG 80 l.5), chacun pour le héros `pid`, parmi les valeurs que l'état
 *  ouvre (`OUVERTS_DU_CHOIX`) : l'Activité, qui efface la mise et la planque de la précédente, la mise du Commerce
 *  d'opportunité (MDG 80 l.13), la planque de la Cartographie (l.29). */
export function choixDeLaSemaineEnMer(get: Get, set: Set) {
  const choisir = (pid: string, pick: SeaActivityPick | null) => {
    const pending = garanti(get().pendingSeaActivities, 'activitesEnMer', 'semaine en mer ouverte');
    poserLesActivitesDuNavire(set, { ...pending, picks: { ...pending.picks, [pid]: pick } });
  };
  const choisie = (pid: string): SeaActivityPick => garanti(get().pendingSeaActivities?.picks[pid], pid, 'Activité choisie');
  return {
    activitesEnMer: {
      activite: (activite, pid) => choisir(pid, activite === null ? null : { activityId: activite }),
      investir: (investGold, pid) => choisir(pid, { ...choisie(pid), investGold }),
      cacher: (stashGold, pid) => choisir(pid, { ...choisie(pid), stashGold }),
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** La validation de la semaine (`ValidationsDeFenetre`). */
export function validationsDeLaSemaineEnMer(get: Get, set: Set) {
  return { activitesEnMer: () => validerLaSemaine(get, set) } satisfies Partial<ValidationsDeFenetre>;
}

const BOIS_DE_REPARATION = 'bois-mer';
const ICONE_ENTRETIEN = 'voyage/reparer';

interface EtatDEntretien {
  vessel: CampaignVessel;
  taille: number;
  courant: number;
  maximum: number;
  manquantes: number;
  usure: number;
  mod: ModificateursDuTest;
  facteur: number;
  pieces: number;
  bois: number;
}

function etatDEntretien(get: Get): EtatDEntretien | RaisonDuRefus {
  const s = get();
  const vessel = s.vessel;
  const profil = vessel && entreeDe('vehicles', vessel.vehicleId, s.catalogue);
  if (!vessel || !profil?.ship || !profil.hull) return { motif: 'entretienSansNavire' };
  const pending = s.pendingSeaActivities;
  if (!pending) return { motif: 'entretienIndisponible' };

  const mod: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
  if (pending.escale !== undefined) {
    const port = currentPort(get);
    if (refusAQuai(s) || port?.placeId !== pending.escale) return { motif: 'pasAQuai' };
    if (port.navalPort && entreeDe('navalPorts', port.navalPort.id, s.catalogue)?.chantierNavalSpecialise) {
      verser(mod, ligneDeRegle('lieu-de-l-entretien-du-navire', 'chantier-specialise', undefined, get().catalogue));
    }
  } else {
    if (!s.travelPlan?.sea || !coqueDuNavireDeCampagne(s.travelPlan, vessel)) return { motif: 'entretienSansNavire' };
    verser(mod, ligneDeRegle('lieu-de-l-entretien-du-navire', 'en-mer', undefined, get().catalogue));
  }

  const { current: courant, max: maximum, missing: manquantes } = blessuresDeCoqueARestaurer(vessel, get().catalogue);
  return {
    vessel, taille: profil.ship.longueurM, courant, maximum, manquantes, mod,
    usure: Math.min(manquantes, vessel.usure ?? 0),
    facteur: facteurDeReparation(vesselNavalTraits(vessel, s.catalogue), s.catalogue),
    pieces: encDePiecesDetachees(vessel, s.party, catalogueDu(s)),
    bois: cargoTotalEnc(vessel.cargo ?? [], BOIS_DE_REPARATION),
  };
}

function plafondDesBlessures(etat: EtatDEntretien, cat: Catalogue): number {
  return Math.min(etat.manquantes, blessuresPayeesParLesPieces(etat.pieces, etat.facteur, cat));
}

function ventilationDuCritique({ taille, bois, pieces }: EtatDEntretien): { min: number; max: number } {
  return { min: Math.max(1, Math.ceil(taille - bois)), max: Math.min(taille - 1, Math.floor(pieces)) };
}

function refusDeLUsure(etat: EtatDEntretien): RaisonDuRefus | undefined {
  if (etat.usure <= 0) return { motif: 'entretienSansUsure' };
  if (etat.pieces < etat.taille) return { motif: 'entretienSansPieces', enc: etat.taille };
}

function refusDuCritique(etat: EtatDEntretien): RaisonDuRefus | undefined {
  const { min, max } = ventilationDuCritique(etat);
  if (min > max) return { motif: 'entretienSansMateriaux', enc: etat.taille };
}

interface SuiteDEntretien {
  activityId: string;
  usureTentee?: boolean;
  blessuresTraitees?: boolean;
  critiquesTentes?: string[];
}

function suiteDEntretien(step: CascadeStep): SuiteDEntretien | undefined {
  const meta = step.meta;
  if (meta?.activityId === undefined) return undefined;
  return {
    activityId: meta.activityId,
    usureTentee: meta.usureTentee === true,
    blessuresTraitees: meta.blessuresTraitees === true,
    critiquesTentes: meta.critiquesTentes ?? [],
  };
}

function refusDesTestsDEntretien(hero: Combatant, def: ActivityDef, cat: Catalogue): RaisonDuRefus | undefined {
  const spec = travelActivitySpec(hero, def, { contexte: 'reparation' }, cat);
  return spec?.refus ?? (spec?.target == null || !texteDeLEnjeu({ dataset: 'activite', kind: def.id }, cat) ? { motif: 'entretienIndisponible' } : undefined);
}

/** Le nom du Critique `cle`. */
const nomDuCritique = (get: Get, cle: string) => dataLabel(entreeDuCritiqueDeNavire(cle, get().catalogue).entree.label);

/** Ce qui ferme aux matériaux du bord la réparation du Critique `cle` : ce qu'il a emporté se remplace, ce que sa ligne ne rend que de
 *  fortune veut la terre, comme la cale sèche. MDG 70 l.57-112 ; MDG 80 l.43 */
function refusDuLieu(get: Get, cle: string): RaisonDuRefus | undefined {
  const { catalogue, pendingSeaActivities } = get();
  const { reparation } = entreeDuCritiqueDeNavire(cle, catalogue).entree;
  if (reparation === 'remplacer') return { motif: 'aRemplacer' };
  if (pendingSeaActivities?.escale !== undefined || typeof reparation !== 'object') return undefined;
  return reparation.lieu === 'caleSeche' ? { motif: 'reparationEnCaleSeche' } : reparation.fortune ? { motif: 'entretienMatATerre' } : undefined;
}

function choixDEntretien(get: Get, hero: Combatant, def: ActivityDef, suite: SuiteDEntretien): BuiltCascadeStep | RaisonDuRefus | undefined {
  const etat = etatDEntretien(get);
  if ('motif' in etat) return etat;
  const refusMetier = refusDesTestsDEntretien(hero, def, get().catalogue);
  const refusDesBlessures: RaisonDuRefus | undefined = etat.manquantes <= 0 ? { motif: 'aucuneBlessureARestaurer' }
    : plafondDesBlessures(etat, get().catalogue) <= 0 ? { motif: 'entretienSansPieces', enc: piecesDeLaReparation(1, etat.facteur, get().catalogue) } : undefined;
  const critiques = etat.vessel.criticals ?? [];
  return choiceStep({
    id: idDansLaSequence(get, 'merEntretienChoix', 'seaActivities'), kind: 'merEntretienChoix',
    label: dataLabel(def.label), icon: ICONE_ENTRETIEN, actorId: hero.id,
    options: [
      ...(!suite.usureTentee ? [{
        key: 'usure', label: t('sact.entretienUsure'), detail: t('sact.entretienCoutPieces', { enc: etat.taille }),
        refus: refusDeLUsure(etat) ?? refusMetier,
      }] : []),
      ...(!suite.blessuresTraitees ? [{
        key: 'blessures', label: t('sact.entretienBlessures'),
        detail: t('sact.entretienBareme', { enc: piecesDeLaReparation(1, etat.facteur, get().catalogue), n: reparationMaritime(get().catalogue).piecesBlessuresParTranche }),
        refus: refusDesBlessures,
      }] : []),
      ...critiques.flatMap((cle, index) => {
        if (suite.critiquesTentes?.includes(String(index))) return [];
        return [{
          key: String(index), label: t('sact.entretienCritique', { critique: nomDuCritique(get, cle) }),
          detail: t('sact.entretienCoutMateriaux', { enc: etat.taille }), refus: refusDuLieu(get, cle) ?? refusDuCritique(etat) ?? refusMetier,
        }];
      }),
      { key: 'terminer', label: t('sact.entretienTerminer') },
    ],
    defaultChoice: 'terminer',
    meta: { ...suite, critiques },
  });
}

function ouvrirChoixEntretien(get: Get, set: Set, hero: Combatant, def: ActivityDef): void {
  const step = choixDEntretien(get, hero, def, { activityId: def.id });
  if (step && 'motif' in step) {
    refuserGeste(get, set, step);
    continueSeaActivitiesAfterCascade(get, set);
    return;
  }
  if (!step || openSequence(get, set, { title: dataLabel(def.label), icon: ICONE_ENTRETIEN, purpose: 'seaActivities', steps: [step] })) {
    continueSeaActivitiesAfterCascade(get, set);
  }
}

function lignesDEntretien(refus?: RaisonDuRefus) {
  return refus ? [entreeDeRefus(refus)] : [];
}

function repriseDEntretien(get: Get, set: Set, hero: Combatant, def: ActivityDef, suite: SuiteDEntretien, refus?: RaisonDuRefus, faits: Applique = []) {
  const choix = choixDEntretien(get, hero, def, suite);
  const raison = refus ?? (choix && 'motif' in choix ? choix : undefined);
  if (choix && !('motif' in choix)) pushStep(set, () => choix, 'seaActivities');
  const lignes = [...faits, ...lignesDEntretien(raison)];
  return lignes.length ? { applique: lignes } : undefined;
}

function testDEntretien(
  get: Get, hero: Combatant, def: ActivityDef, kind: 'merEntretienUsure' | 'merEntretienCritique',
  etat: EtatDEntretien, meta: CascadeStep['meta'],
): BuiltCascadeStep | undefined {
  const specs = specsAuTest(travelActivitySpecs(hero, def, { mods: etat.mod.mods, contexte: 'reparation' }, get().catalogue));
  const modificateurDR = sommeDesModificateursDR(etat.mod.modsDR);
  if (!specs.length) return undefined;
  const label = kind === 'merEntretienUsure'
    ? t('sact.entretienUsure') : t('sact.entretienCritique', { critique: nomDuCritique(get, garanti(meta?.cibleCritique, hero.id, 'Critique visé')) });
  return monoStep({
    id: idDansLaSequence(get, kind, 'seaActivities'), kind, icon: ICONE_ENTRETIEN, contexte: 'reparation', label: composeRollLabel(hero, label, {}, get().catalogue),
    groupe: groupeDUnSeul(hero), test: voiesDeLActivite(specs, kind === 'merEntretienCritique' ? testDeRegle('lieu-de-l-entretien-du-navire', 'reparer-un-critique', get().catalogue).difficulty : undefined), difficulty: DIFFICULTE_PAR_DEFAUT,
    stake: stakeRef('activite', def.id, undefined, get().catalogue),
    meta: { ...meta, ...(modificateurDR ? { modificateurDR } : {}) },
  }, get().catalogue);
}

function critiqueVise(step: CascadeStep, etat: Pick<EtatDEntretien, 'vessel'>, index: number): string | undefined {
  const snapshot = step.meta?.critiques;
  const critiques = etat.vessel.criticals ?? [];
  return snapshot && snapshot.length === critiques.length && critiques.every((cle, i) => cle === snapshot[i])
    ? critiques[index] : undefined;
}

function preparerTravaux(get: Get, set: Set, step: CascadeStep, hero: Combatant, def: ActivityDef, suite: SuiteDEntretien) {
  const choix = step.chosen;
  if (!choix || choix === 'terminer') return;
  const etat = etatDEntretien(get);
  if ('motif' in etat) return { applique: [entreeDeRefus(etat)] };
  const refusMetier = refusDesTestsDEntretien(hero, def, get().catalogue);
  let suivant: BuiltCascadeStep | undefined;
  let refus: RaisonDuRefus | undefined;

  if (choix === 'usure') {
    refus = refusDeLUsure(etat) ?? refusMetier;
    if (!refus) suivant = testDEntretien(get, hero, def, 'merEntretienUsure', etat, { ...suite, usureTentee: true });
  } else if (choix === 'blessures') {
    const max = plafondDesBlessures(etat, get().catalogue);
    if (max <= 0) refus = { motif: 'entretienTravauxCaducs' };
    else suivant = quantityStep({
      id: idDansLaSequence(get, 'merEntretienBlessures', 'seaActivities'), kind: 'merEntretienBlessures',
      actorId: hero.id, icon: ICONE_ENTRETIEN, label: t('sact.entretienBlessures'),
      min: 1, max, unit: t('sact.entretienUniteBlessures'), meta: { ...suite, blessuresTraitees: true },
    });
  } else {
    const index = Number(choix);
    const cle = critiqueVise(step, etat, index);
    refus = cle === undefined ? { motif: 'entretienTravauxCaducs' } : refusDuLieu(get, cle) ?? refusDuCritique(etat) ?? refusMetier;
    if (!refus) suivant = quantityStep({
      id: idDansLaSequence(get, 'merEntretienMateriaux', 'seaActivities'), kind: 'merEntretienMateriaux',
      actorId: hero.id, icon: ICONE_ENTRETIEN, label: t('sact.entretienVentilation', { enc: etat.taille }),
      ...ventilationDuCritique(etat), unit: t('sact.entretienUnitePieces'),
      meta: {
        ...suite, cibleCritique: cle, indexCritique: index, critiques: [...(etat.vessel.criticals ?? [])],
        critiquesTentes: [...(suite.critiquesTentes ?? []), choix],
      },
    });
  }
  if (suivant) {
    pushStep(set, () => suivant, 'seaActivities');
    return;
  }
  return repriseDEntretien(get, set, hero, def, suite, refus);
}

function soinDUsure(get: Get, set: Set, etat: EtatDEntretien, faits: Applique, source: SourceDuFait): RaisonDuRefus | undefined {
  const refus = refusDeLUsure(etat);
  if (refus) return refus;
  const debit = debiterPiecesDetachees(etat.vessel, get().party, etat.taille, source, get().catalogue);
  if (!debit) return { motif: 'entretienSansPieces', enc: etat.taille };
  faits.push(...debit.faits);
  // MDG 80 l.41
  set({ party: debit.party, vessel: { ...debit.vessel, usure: undefined } });
  faits.push(...appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount: etat.usure }] }, {
    idNeuf: get().forgerUnId, auteurId: null, source: source.entite,
  }));
}

function soinDesBlessures(get: Get, set: Set, etat: EtatDEntretien, n: number, faits: Applique, source: SourceDuFait): RaisonDuRefus | undefined {
  if (n < 1 || n > plafondDesBlessures(etat, get().catalogue)) return { motif: 'entretienTravauxCaducs' };
  const enc = piecesDeLaReparation(n, etat.facteur, get().catalogue);
  const debit = debiterPiecesDetachees(etat.vessel, get().party, enc, source, get().catalogue);
  if (!debit) return { motif: 'entretienSansPieces', enc };
  faits.push(...debit.faits);
  // MDG 80 l.43
  set({ party: debit.party, vessel: debit.vessel });
  faits.push(...appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount: n }] }, {
    idNeuf: get().forgerUnId, auteurId: null, source: source.entite,
  }));
}

interface DevisDuCritique { index: number; cle: string; pieces: number; bois: number }

function devisDuCritique(step: CascadeStep, etat: EtatDEntretien, pieces: number): DevisDuCritique | RaisonDuRefus {
  const index = garanti(step.meta?.indexCritique, step.id, 'rang du Critique');
  const cle = critiqueVise(step, etat, index);
  const { min, max } = ventilationDuCritique(etat);
  if (cle === undefined) return { motif: 'entretienTravauxCaducs' };
  if (!(pieces >= min && pieces <= max)) return { motif: 'entretienSansMateriaux', enc: etat.taille };
  return { index, cle, pieces, bois: etat.taille - pieces };
}

function soinDuCritique(
  get: Get, set: Set, etat: EtatDEntretien, devis: DevisDuCritique, suite: SuiteDEntretien, hero: Combatant,
  faits: Applique, source: SourceDuFait,
): RaisonDuRefus | undefined {
  const { index, cle, pieces, bois } = devis;
  const debit = debiterPiecesDetachees(etat.vessel, get().party, pieces, source, get().catalogue);
  if (!debit) return { motif: 'entretienSansMateriaux', enc: etat.taille };
  const cale = removeCargo(debit.vessel.cargo ?? [], BOIS_DE_REPARATION, bois);
  if (cale.removed !== bois) return { motif: 'entretienSansMateriaux', enc: etat.taille };
  faits.push(...debit.faits);
  // MDG 80 l.43
  const critiques = (etat.vessel.criticals ?? []).filter((_, i) => i !== index);
  set({ party: debit.party });
  faits.push(...fixerLesCritiquesDuNavire(get, set, { ...debit.vessel, cargo: cale.lots }, critiques));
  suite.critiquesTentes = (suite.critiquesTentes ?? []).map(Number).filter((i) => i !== index)
    .map((i) => String(i > index ? i - 1 : i));
  faits.push(entreeDeGeste({ id: hero.id, nom: nomDe(hero) }, { verbe: 'reparerLeCritique', critique: nomDuCritique(get, cle), pieces, bois }));
}

function appliquerEntretien(get: Get, set: Set, step: CascadeStep, hero: Combatant | undefined) {
  const suite = suiteDEntretien(step);
  const def = suite && activityById(suite.activityId, get().catalogue);
  if (!hero || hero.dead || hero.outOfRencontre || !suite) return;
  if (!def || travailDeMer(def)?.type !== 'entretenirLeNavire') return { applique: [entreeDeRefus({ motif: 'entretienIndisponible' })] };
  if (step.kind === 'merEntretienChoix') return preparerTravaux(get, set, step, hero, def, suite);
  const etat = etatDEntretien(get);
  if ('motif' in etat) return { applique: [entreeDeRefus(etat)] };

  const source: SourceDuFait = { entite: { kind: 'activite', id: def.id } };
  const faits: Applique = [];
  if (step.kind === 'merEntretienBlessures') {
    return repriseDEntretien(get, set, hero, def, suite, soinDesBlessures(get, set, etat, step.amount ?? 0, faits, source), faits);
  }
  if (step.kind === 'merEntretienMateriaux') {
    const pieces = step.amount ?? 0;
    const devis = devisDuCritique(step, etat, pieces);
    const refus = 'motif' in devis ? devis : refusDesTestsDEntretien(hero, def, get().catalogue);
    if (refus) return repriseDEntretien(get, set, hero, def, suite, refus);
    const test = testDEntretien(get, hero, def, 'merEntretienCritique', etat, { ...step.meta, piecesCritique: pieces });
    if (test) {
      pushStep(set, () => test, 'seaActivities');
      return;
    }
    return repriseDEntretien(get, set, hero, def, suite);
  }
  if (!step.result?.success) return repriseDEntretien(get, set, hero, def, suite, { motif: 'testDeReparationManque' });
  const skill = step.teste?.skill;
  if (skill && !peutTenter(hero, { skill, contexte: 'reparation' }, get().catalogue)) {
    return repriseDEntretien(get, set, hero, def, suite, refusNePeutTenter(hero, { skill }));
  }
  if (step.kind === 'merEntretienUsure') {
    return repriseDEntretien(get, set, hero, def, suite, soinDUsure(get, set, etat, faits, source), faits);
  }
  const devis = devisDuCritique(step, etat, garanti(step.meta?.piecesCritique, step.id, 'pièces du Critique'));
  const refus = 'motif' in devis ? devis : soinDuCritique(get, set, etat, devis, suite, hero, faits, source);
  return repriseDEntretien(get, set, hero, def, suite, refus, faits);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  'merActiviteCarte', 'merActiviteGenerique', 'merEntretienChoix', 'merEntretienUsure', 'merEntretienBlessures',
  'merEntretienMateriaux', 'merEntretienCritique',
] as const;
/** Les issues de Test étendu que ce module déclare (table `issuesDeTestEtendu`). */
export const ISSUES_DE_TEST_ETENDU = ['merActiviteOpportunite'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    merEntretienChoix: appliquerEntretien,
    merEntretienUsure: entrepris(appliquerEntretien),
    merEntretienBlessures: appliquerEntretien,
    merEntretienMateriaux: appliquerEntretien,
    merEntretienCritique: entrepris(appliquerEntretien),
    /** MDG 80 l.25-29 */
    'merActiviteCarte': entrepris((get, set, step, hero) => {
      if (!step.result || !hero) return;
      const stashGold = step.meta?.stashGold ?? 0;
      const applique: Applique = [];
      if (step.result.success) {
        const def = garanti(activityById(garanti(step.meta?.activityId, step.id, 'Activité'), get().catalogue), step.meta?.activityId, 'Activité de cartographie en mer');
        const valeur = Math.max(0, step.result.sl);
        const avant = new Set(hero.items?.map((i) => i.uid));
        applique.push(...applyOpsDeLActivite(get, set, hero, def, [{ op: 'giveTrapping', objet: { id: 'carte-marine' }, montant: { brass: valeur * PA_PER_CO } }], issueDeTest(step.result, { requis: 0 }, get().catalogue)));
        if (stashGold > 0) {
          const stashBrass = stashGold * PA_PER_CO;
          const carte = garanti(membreParId(get(), hero.id)?.items?.find((i) => !avant.has(i.uid)), hero.id, 'carte née de la confection').uid;
          const source: SourceDuFait = { entite: { kind: 'activite', id: def.id } };
          applique.push(...debitBourse(get, set, hero.id, fromBrass(stashBrass), { motif: 'planque', source }) ?? []);
          set({ bank: [...get().bank, { uid: get().forgerUnId('it'), heroId: hero.id, kind: 'planque', brass: stashBrass, rate: 50, carte }] });
          applique.push(entreeDeFait(hero, { genre: 'depot', cible: hero.id, camp: campOf(hero), depot: 'planque', montant: stashBrass, valeur: 1, decouverte: 50 }, source));
        }
      }
      set({ party: [...get().party] });
      return { applique };
    }),
    /** Chemin GÉNÉRIQUE data-driven (`merActiviteGenerique`) : recompose `travelActivitySpec` (déterministe,
     *  pas de RNG) depuis `meta.activityId` et applique l'issue de l'Activité au jet DÉJÀ résolu
     *  (`appliquerIssueActivite`, source unique terre et mer). */
    'merActiviteGenerique': entrepris((get, set, step, hero) => {
      if (!step.result || !hero) return;
      const def = step.meta?.activityId !== undefined ? activityById(step.meta.activityId, get().catalogue) : undefined;
      const spec = def ? travelActivitySpec(hero, def, { teste: step.teste }, get().catalogue) : null;
      if (!def || !spec) return;
      const { applique } = appliquerIssueActivite(get, set, hero, def, spec, step.result);
      set({ party: [...get().party] });
      return { applique };
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  issuesDeTestEtendu: {
    /** Issue de DOMAINE du Commerce d'opportunité (#273 Étape 1, Test étendu 3 tentatives max) : % récupéré
     *  par la table verbatim (`opportunityTradePct`), qu'il ait atteint 10 DR ou buté sur `tentativesMax`. */
    'merActiviteOpportunite': (get, set, { total, outcome }) => {
      const { activityId, mises = {} } = outcome?.meta ?? {};
      const pct = opportunityTradePct(total, get().catalogue);
      const rendus = Object.entries(mises).map(([id, mise]) => [id, Math.floor((mise * pct) / 100)] as const).filter(([, rendu]) => rendu > 0);
      const credits = Object.fromEntries(rendus.map(([id, rendu]) => [id, fromBrass(rendu)]));
      const retour = distributeCredit(get, set, fromBrass(rendus.reduce((n, [, rendu]) => n + rendu, 0)), { entite: { kind: 'activite', id: String(activityId) } }, credits);
      noteSeaLine(get, set, retour);
      continueSeaActivitiesAfterCascade(get, set);
      return { applique: retour };
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
} satisfies FragmentDeTables;
