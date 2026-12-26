/** MDG 15 l.266-272 */
import { activityById, activitiesFor, travelActivitySpec, type ActivityDef } from '../engine/activities';
import { appliquerIssueActivite, applyOpsDeLActivite } from './activityIssue';
import { issueDeTest } from '../engine/issueDeTest';
import { pushStep } from './cascade';
import { peutTenter, refusNePeutTenter } from '../engine/skills';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDeFait, type Applique } from '../engine/faits';
import { campOf } from '../engine/relations';
import { toBrass, fromBrass, PA_PER_CO } from '../engine/money';
import { faitsDuMouvement, payFromGroup, payWithAllocation, soloPayer, distributeCredit, porteursDeLaCotisation, totalDesBourses } from './bourseFlow';
import { currentPort, refusAQuai } from './portFlow';
import { refuserGeste } from './refusVisible';
import { cargoTotalEnc, removeCargo } from '../engine/cargo';
import { blessuresPayeesParLesPieces, piecesDeLaReparation } from '../engine/shipBuild';
import { reparationMaritime } from '../engine/seaNavigation';
import { ligneDeRegle } from '../engine/reglesChiffrees';
import { shipHasNavalTrait, vesselNavalTraits } from '../engine/navalTraits';
import { bourseOf } from '../engine/bourse';
import { commerceDOpportunite, opportunityTradePct } from '../engine/seaVoyage';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel as libelleDeRef } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { texteDeLEnjeu } from '../data/schemas/catalogue/enjeux';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { t } from '../i18n';
import { sommeDesModificateursDR, verser, type Combatant, type ModificateursDuTest } from '../engine/types';
import type { TravelRecapDay } from './travelFlow';
import type { Get, Set } from './flowTypes';
import type { CampaignVessel, Jeu } from './etat';
import type { CascadeStep } from './pendings';
import type { BuiltCascadeStep } from './stepBrand';
import { choiceStep, composeRollLabel, effectiveTarget, idDansLaSequence, monoStep, openSequence, pousseSi, quantityStep, type RollRequest } from './rollSeam';
import {
  blessuresDeCoqueARestaurer, coqueDuNavireDeCampagne, debiterPiecesDetachees, encDePiecesDetachees,
  etapeDEquipage, fixerLesCritiquesDuNavire, noteSeaLine, openSeaHalt, patchSea,
  poserLesActivitesDuNavire, reprendreLaProgressionApresLaVoile,
} from './seaVoyageFlow';
import { appliquerAuNavire } from './navireOps';
import { actorIn } from './monde/combatants';
import { garanti } from '../lib/garanti';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { nomDe } from '../engine/nom';
import { progresDeLEtape } from './progresEtendu';
import { TIME_COST } from '../engine/timeCost';
import { marquerLaVoileImprovisee } from '../engine/critiquesAuRegistre';
import { noteDuCritiqueDeNavire, reparationDeVoile, voileImproviseeDuNavire } from '../engine/shipCritical';
import {
  type SourceDuFait,
  entreeDeGeste,
  entreeDeRefus,
  type RaisonDuRefus,
} from '../engine/journal';
import { recapDe } from './recapLine';
import { encLibreNominale, nomDuNavire, type CarrierStateSlice } from './carriers';

/** Choix d'un héros pour la semaine : une Activité du catalogue 'mer' (+ mise du Commerce d'opportunité). */
export interface SeaActivityPick {
  activityId: string;
  /** Commerce d'opportunité (l.276) : couronnes d'or investies. */
  investGold?: number;
  /** Planque gratuite lors de la Cartographie (l.292) : couronnes d'or cachées. */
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
 *  mises (MDG 15 l.276) et leurs planques (l.292). PUR. */
function boursesLibres(s: CarrierStateSlice & Pick<Jeu, 'pendingSeaActivities'> & Partial<CatalogueDeLaPartie>, pid: string): number {
  const engage = Object.entries(s.pendingSeaActivities?.picks ?? {}).reduce((n, [id, p]) => (id === pid || !p ? n : n + (p.investGold ?? 0) + (p.stashGold ?? 0)), 0);
  return Math.floor(toBrass(totalDesBourses(porteursDeLaCotisation(s))) / PA_PER_CO) - engage;
}

/** Plafond de mise du Commerce d'opportunité du héros `pid`, en CO (MDG 15 l.276) : l'Enc libre non surchargé du navire
 *  (`encLibreNominale`), borné par les bourses du groupe que les autres choix de la semaine laissent libres. PUR. */
export function plafondDeMiseDOpportunite(s: CarrierStateSlice & Pick<Jeu, 'pendingSeaActivities'> & Partial<CatalogueDeLaPartie>, pid: string): number {
  return Math.max(0, Math.min(encLibreNominale(s, catalogueDu(s)), boursesLibres(s, pid)));
}

/** Plafond de la planque de Cartographie du héros `hero`, en CO (MDG 15 l.292) : sa bourse, bornée par les bourses du
 *  groupe que les autres choix de la semaine laissent libres. PUR. */
export function plafondDePlanque(s: CarrierStateSlice & Pick<Jeu, 'pendingSeaActivities'> & Partial<CatalogueDeLaPartie>, hero: Combatant): number {
  return Math.max(0, Math.min(Math.floor(toBrass(bourseOf(hero)) / PA_PER_CO), boursesLibres(s, hero.id)));
}

/** Raison de BLOCAGE d'une Activité en mer pour un héros (affordance expliquée, jamais muette). PUR. */
export function seaActivityBlocked(s: CarrierStateSlice & Partial<CatalogueDeLaPartie>, def: ActivityDef): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  if (def.resolver === 'shipMaintenance' && !entreeDe('vehicles', s.vessel?.vehicleId, cat)?.ship) return { motif: 'entretienSansNavire' };
  if (def.resolver === 'crewTraining') return { motif: 'aucunMarinAEntrainer' }; // MDG 14
  if (def.resolver === 'opportunityTrade' && encLibreNominale(s, cat) <= 0) return { motif: 'navireSansEncLibre' };
  return null;
}

/** Test d'une Activité en mer à compétence FIXE (MDG 15 l.274-290) ; le chemin générique dérive la
 *  sienne du héros (`travelActivitySpec`). Spec par ID (#1341). */
function seaActivityTest(def: ActivityDef, cat: Catalogue): { skill: RefDesignee } | undefined {
  if (def.resolver === 'seaChart') { const sk = def.tests?.[0]?.skill; return sk && { skill: sk }; }
  if (def.resolver === 'opportunityTrade') return { skill: commerceDOpportunite(cat).test.skill };
  return undefined;
}

/** Refus NOMMÉ de CE héros pour une Activité en mer dont il ne peut pas tenter le Test (`peutTenter`) :
 *  l'Activité est un choix (MDG 15 l.268), offerte FERMÉE avec sa raison. LDB 09 l.30 ; #2588. PUR. */
export function seaActivityRefus(hero: Combatant, def: ActivityDef, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | undefined {
  if (def.resolver === 'crewTraining' || def.resolver === 'shipMaintenance') return undefined;
  const test = seaActivityTest(def, cat);
  const refus = test ? (peutTenter(hero, test, cat) ? undefined : refusNePeutTenter(hero, test)) : travelActivitySpec(hero, def, {}, cat)!.refus;
  return refus;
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

/** Étape MONO « Cartographie » (l.288-290, `merActiviteCarte`) : Métier (Cartographe), Complexe (−10). */
function buildSeaChartStep(hero: Combatant, def: ActivityDef, pick: SeaActivityPick, cat: Catalogue): BuiltCascadeStep | undefined {
  const chart = seaActivityTest(def, cat)!;
  const test: RollRequest['test'] = chart;
  const difficulty = def.tests?.[0]?.difficulty ?? 'complexe';
  return monoStep({
    id: `merActiviteCarte-${hero.id}`, kind: 'merActiviteCarte', actor: hero,
    label: composeRollLabel(hero, dataLabel(def.label), test, cat), difficulty, rollLabel: libelleDeRef('skills', chart.skill, undefined, cat),
    // L'enjeu d'une Activité EST l'Activité choisie : il vit sur SA fiche (`ActivityDef.stake`).
    stake: stakeRef('activite', def.id, undefined, cat),
    ligne: { test },
    meta: { stashGold: pick.stashGold ?? 0, activityId: def.id },
  }, cat);
}

/** Étape MONO chemin GÉNÉRIQUE data-driven (`merActiviteGenerique`) : `travelActivitySpec` choisit la
 *  meilleure compétence TENTABLE de l'acteur, la porte lance le Test.
 *  `undefined` = Activité SANS Test (Récupérer…), appliquée d'office ici : aucune étape à jouer. La spec
 *  est toujours rendue : le schéma d'édition refuse `freeSkill` à une Activité de contexte 'mer'
 *  (`superRefine` de `data/schemas/defs/activities.ts`).
 *
 *  EXPORTÉE pour être mesurée SEULE : aucune entrée de contexte 'mer' d'`activities.json` n'emprunte
 *  ce résolveur au catalogue livré. Ses tests posent une Activité 'mer' dérivée d'une entrée réelle au
 *  catalogue par le seam `setDataset` (`activiteMer.testkit.ts`). */
export function buildSeaGenericStep(get: Get, set: Set, hero: Combatant, def: ActivityDef): BuiltCascadeStep | undefined {
  const spec = travelActivitySpec(hero, def, {}, get().catalogue)!;
  if (spec.target == null) {
    const { applique } = appliquerIssueActivite(get, set, hero, def, spec, null);
    set({ party: [...get().party] });
    noteSeaLine(get, set, recapDe(applique).map((l) => l.entree));
    return undefined;
  }
  const difficulty = spec.difficulty;
  const test: RollRequest['test'] = spec.test;
  return monoStep({
    id: `merActiviteGenerique-${hero.id}`, kind: 'merActiviteGenerique', actor: hero,
    label: composeRollLabel(hero, def.label, test, get().catalogue), difficulty, rollLabel: def.label,
    // Idem : l'enjeu descend à l'Activité jouée, quelle qu'elle soit (fail-closed si elle n'en a pas).
    stake: stakeRef('activite', def.id, undefined, get().catalogue),
    ligne: { test, surLaCible: spec.mods },
    meta: { activityId: def.id },
  }, get().catalogue);
}

function buildSeaActivitiesCascade(get: Get, set: Set, picks: Record<string, SeaActivityPick | null>): { steps: BuiltCascadeStep[]; file: string[] } {
  const steps: BuiltCascadeStep[] = [];
  const file: string[] = [];
  for (const { hero, pick, def } of eligibleSeaActivityPicks(get, picks)) {
    if (def.resolver === 'opportunityTrade' || def.resolver === 'shipMaintenance') {
      file.push(hero.id);
      continue;
    }
    const step = def.resolver === 'seaChart' ? buildSeaChartStep(hero, def, pick, get().catalogue) : buildSeaGenericStep(get, set, hero, def);
    pousseSi(steps, step);
  }
  return { steps, file };
}

/** MDG 15 l.268 */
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
  const debits = garanti(payFromGroup(get, set, fromBrass(invest * PA_PER_CO), { motif: 'commerce' }), hero.id, 'mise que les bourses couvrent (`plafondDeMiseDOpportunite`)');
  const mise = faitsDuMouvement(get(), debits, -1, { entite: { kind: 'activite', id: def.id } });
  get().ecrireAuJournal(mise);
  noteSeaLine(get, set, mise);
  const { catalogue, ouvrirLeTestEtendu } = get();
  const opportunite = commerceDOpportunite(catalogue);
  const test: RollRequest['test'] = { skill: opportunite.test.skill };
  ouvrirLeTestEtendu({
    actorId: hero.id, label: dataLabel(def.label), skillLabel: libelleDeRef('skills', opportunite.test.skill, undefined, catalogue), skill: opportunite.test.skill,
    ...effectiveTarget(hero, test, opportunite.test.difficulty), drCible: opportunite.drCible,
    tentativesMax: opportunite.tentativesMax,
    outcome: { kind: 'merActiviteOpportunite', meta: { activityId: def.id, mises: Object.fromEntries(Object.entries(debits).map(([id, part]) => [id, toBrass(part)])) } },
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
      if (def.resolver === 'opportunityTrade') { openNextOpportunityTrade(get, set, hero, pick, def); return; }
      if (def.resolver === 'shipMaintenance') { ouvrirChoixEntretien(get, set, hero, def); return; }
    }
    continueSeaActivitiesAfterCascade(get, set);
    return;
  }
  poserLesActivitesDuNavire(set, null);
  if (!pending.day) return;
  const plan = get().travelPlan;
  const activityLines = plan?.sea?.lines ?? [];
  const day: TravelRecapDay = { ...pending.day, lines: [...pending.day.lines, ...recapDe(activityLines)] };
  if (plan?.sea) patchSea(get, set, { lines: [] });
  openSeaHalt(get, set, day);
}

export function seaActivitiesCatalog(escale: string | undefined, cat: Catalogue): ActivityDef[] {
  const catalogue = activitiesFor('mer', cat);
  return escale === undefined ? catalogue : catalogue.filter((def) => def.resolver === 'shipMaintenance');
}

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

/** Les choix de la semaine (`CorpsDesChoix`, MDG 15 l.268), chacun pour le héros `pid`, parmi les valeurs que l'état
 *  ouvre (`OUVERTS_DU_CHOIX`) : l'Activité, qui efface la mise et la planque de la précédente, la mise du Commerce
 *  d'opportunité (l.276), la planque de la Cartographie (l.292). */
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
  lissage: boolean;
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
    if (port.ref && entreeDe('navalPorts', port.ref, s.catalogue)?.chantierNavalSpecialise) {
      verser(mod, ligneDeRegle('lieu-de-l-entretien-du-navire', 'chantier-specialise', undefined, get().catalogue));
    }
  } else {
    if (!s.travelPlan?.sea || !coqueDuNavireDeCampagne(s.travelPlan, vessel)) return { motif: 'entretienSansNavire' };
    verser(mod, ligneDeRegle('lieu-de-l-entretien-du-navire', 'en-mer', undefined, get().catalogue));
  }

  const { current: courant, max: maximum, missing: manquantes } = blessuresDeCoqueARestaurer(vessel, get().catalogue);
  return {
    vessel, taille: profil.ship.lengthM, courant, maximum, manquantes, mod,
    usure: Math.min(manquantes, vessel.usure ?? 0),
    lissage: shipHasNavalTrait(vesselNavalTraits(vessel, s.catalogue), 'lissage'),
    pieces: encDePiecesDetachees(vessel, s.party, catalogueDu(s)),
    bois: cargoTotalEnc(vessel.cargo ?? [], BOIS_DE_REPARATION),
  };
}

function plafondDesBlessures(etat: EtatDEntretien, cat: Catalogue): number {
  return Math.min(etat.manquantes, blessuresPayeesParLesPieces(etat.pieces, etat.lissage, cat));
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
  if (typeof meta?.activityId !== 'string') return undefined;
  return {
    activityId: meta.activityId,
    usureTentee: meta.usureTentee === true,
    blessuresTraitees: meta.blessuresTraitees === true,
    critiquesTentes: Array.isArray(meta.critiquesTentes) ? meta.critiquesTentes.map(String) : [],
  };
}

function refusDesTestsDEntretien(hero: Combatant, def: ActivityDef, cat: Catalogue): RaisonDuRefus | undefined {
  const spec = travelActivitySpec(hero, def, { contexte: 'reparation' }, cat);
  return spec?.refus ?? (spec?.target == null || !texteDeLEnjeu({ dataset: 'activite', kind: def.id }, cat) ? { motif: 'entretienIndisponible' } : undefined);
}

function choixDEntretien(get: Get, hero: Combatant, def: ActivityDef, suite: SuiteDEntretien): BuiltCascadeStep | RaisonDuRefus | undefined {
  const etat = etatDEntretien(get);
  if ('motif' in etat) return etat;
  const refusMetier = refusDesTestsDEntretien(hero, def, get().catalogue);
  const refusDesBlessures: RaisonDuRefus | undefined = etat.manquantes <= 0 ? { motif: 'aucuneBlessureARestaurer' }
    : plafondDesBlessures(etat, get().catalogue) <= 0 ? { motif: 'entretienSansPieces', enc: piecesDeLaReparation(1, etat.lissage, get().catalogue) } : undefined;
  const critiques = etat.vessel.criticals ?? [];
  const enMer = get().pendingSeaActivities?.escale === undefined;
  const premierMat = enMer ? critiques.findIndex((cle) => reparationDeVoile(cle, get().catalogue) !== undefined) : -1;
  const refusDuMat: RaisonDuRefus | undefined = voileImproviseeDuNavire(critiques, get().catalogue) ? { motif: 'entretienMatATerre' } : undefined;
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
        detail: t('sact.entretienBareme', { enc: piecesDeLaReparation(1, etat.lissage, get().catalogue), n: reparationMaritime(get().catalogue).piecesBlessuresParTranche }),
        refus: refusDesBlessures,
      }] : []),
      ...critiques.flatMap((cle, index) => {
        if (suite.critiquesTentes?.includes(String(index))) return [];
        const voilure = enMer ? reparationDeVoile(cle, get().catalogue) : undefined;
        if (voilure) return index === premierMat ? [{
          key: String(index), label: t('sact.entretienVoileImprovisee'),
          detail: t('sact.entretienVoileProgression', { courant: 0, cible: voilure.dr }),
          refus: refusDuMat,
        }] : [];
        return [{
          key: String(index), label: t('sact.entretienCritique', { note: noteDuCritiqueDeNavire(cle, get().catalogue) }),
          detail: t('sact.entretienCoutMateriaux', { enc: etat.taille }), refus: refusDuCritique(etat) ?? refusMetier,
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
  const spec = travelActivitySpec(hero, def, { mods: etat.mod.mods, contexte: 'reparation' }, get().catalogue);
  const modificateurDR = sommeDesModificateursDR(etat.mod.modsDR);
  if (!spec || spec.target == null || spec.refus) return undefined;
  const label = kind === 'merEntretienUsure'
    ? t('sact.entretienUsure') : t('sact.entretienCritique', { note: noteDuCritiqueDeNavire(String(meta?.cibleCritique), get().catalogue) });
  return monoStep({
    id: idDansLaSequence(get, kind, 'seaActivities'), kind, actor: hero, icon: ICONE_ENTRETIEN, contexte: 'reparation',
    label: composeRollLabel(hero, label, spec.test, get().catalogue),
    difficulty: kind === 'merEntretienCritique' ? 'difficile' : spec.difficulty,
    ligne: { test: spec.test, surLaCible: spec.mods },
    stake: stakeRef('activite', def.id, undefined, get().catalogue),
    meta: { ...meta, ...(modificateurDR ? { modificateurDR } : {}) },
  }, get().catalogue);
}

function critiqueVise(step: CascadeStep, etat: Pick<EtatDEntretien, 'vessel'>, index: number): string | undefined {
  const snapshot = step.meta?.critiques;
  const critiques = etat.vessel.criticals ?? [];
  return Array.isArray(snapshot) && snapshot.length === critiques.length && critiques.every((note, i) => note === snapshot[i])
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
    const voilure = cle !== undefined && get().pendingSeaActivities?.escale === undefined ? reparationDeVoile(cle, get().catalogue) : undefined;
    if (voilure) {
      if (voileImproviseeDuNavire(etat.vessel.criticals, get().catalogue)) return repriseDEntretien(get, set, hero, def, suite, { motif: 'entretienMatATerre' });
      const enCours = { ...suite, critiquesTentes: [...(suite.critiquesTentes ?? []), choix] };
      const test = testDeLaVoileImprovisee(get, def, {
        ...enCours, equipageVoileImprovisee: true, ouvrageDR: 0, herosEntretien: hero.id,
        indexCritique: index, critiques: [...(etat.vessel.criticals ?? [])],
      }, voilure);
      if (test) { pushStep(set, () => test, 'seaActivities'); return; }
      return repriseDEntretien(get, set, hero, def, enCours, { motif: 'entretienVoileSansEquipage' });
    }
    refus = cle === undefined ? { motif: 'entretienTravauxCaducs' } : refusDuCritique(etat) ?? refusMetier;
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
  // MDG 15 l.304
  set({ party: debit.party, vessel: { ...debit.vessel, usure: undefined } });
  faits.push(...appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount: etat.usure }] }, {
    idNeuf: get().forgerUnId, auteurId: null, source: source.entite,
  }));
}

function soinDesBlessures(get: Get, set: Set, etat: EtatDEntretien, n: number, faits: Applique, source: SourceDuFait): RaisonDuRefus | undefined {
  if (n < 1 || n > plafondDesBlessures(etat, get().catalogue)) return { motif: 'entretienTravauxCaducs' };
  const enc = piecesDeLaReparation(n, etat.lissage, get().catalogue);
  const debit = debiterPiecesDetachees(etat.vessel, get().party, enc, source, get().catalogue);
  if (!debit) return { motif: 'entretienSansPieces', enc };
  faits.push(...debit.faits);
  // MDG 15 l.306
  set({ party: debit.party, vessel: debit.vessel });
  faits.push(...appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount: n }] }, {
    idNeuf: get().forgerUnId, auteurId: null, source: source.entite,
  }));
}

interface DevisDuCritique { index: number; note: string; pieces: number; bois: number }

function devisDuCritique(step: CascadeStep, etat: EtatDEntretien, pieces: number): DevisDuCritique | RaisonDuRefus {
  const index = Number(step.meta?.indexCritique);
  const note = critiqueVise(step, etat, index);
  const { min, max } = ventilationDuCritique(etat);
  if (note === undefined) return { motif: 'entretienTravauxCaducs' };
  if (!(pieces >= min && pieces <= max)) return { motif: 'entretienSansMateriaux', enc: etat.taille };
  return { index, note, pieces, bois: etat.taille - pieces };
}

function soinDuCritique(
  get: Get, set: Set, etat: EtatDEntretien, devis: DevisDuCritique, suite: SuiteDEntretien, hero: Combatant,
  faits: Applique, source: SourceDuFait,
): RaisonDuRefus | undefined {
  const { index, note, pieces, bois } = devis;
  const debit = debiterPiecesDetachees(etat.vessel, get().party, pieces, source, get().catalogue);
  if (!debit) return { motif: 'entretienSansMateriaux', enc: etat.taille };
  const cale = removeCargo(debit.vessel.cargo ?? [], BOIS_DE_REPARATION, bois);
  if (cale.removed !== bois) return { motif: 'entretienSansMateriaux', enc: etat.taille };
  faits.push(...debit.faits);
  // MDG 15 l.306
  const critiques = (etat.vessel.criticals ?? []).filter((_, i) => i !== index);
  set({ party: debit.party });
  faits.push(...fixerLesCritiquesDuNavire(get, set, { ...debit.vessel, cargo: cale.lots }, critiques));
  suite.critiquesTentes = (suite.critiquesTentes ?? []).map(Number).filter((i) => i !== index)
    .map((i) => String(i > index ? i - 1 : i));
  faits.push(entreeDeGeste({ id: hero.id, nom: nomDe(hero) }, { verbe: 'reparerLeCritique', critique: dataLabel(noteDuCritiqueDeNavire(note, get().catalogue)), pieces, bois }));
}

/** MDG 13 l.718 ; MDG 14 l.116-124 ; LDB 12 l.170-174 */
function testDeLaVoileImprovisee(
  get: Get, def: ActivityDef, meta: NonNullable<CascadeStep['meta']>, voilure: NonNullable<ReturnType<typeof reparationDeVoile>>,
): BuiltCascadeStep | undefined {
  const step = etapeDEquipage(get, voilure.testType.id, 'merEntretienCritique', stakeRef('activite', def.id, undefined, get().catalogue), { difficulty: voilure.difficulty, icon: ICONE_ENTRETIEN, extendedDrTarget: voilure.dr });
  if (!step?.participants?.some((part) => !part.refus)) return undefined;
  return { ...step, meta: { ...step.meta, ...meta } };
}

function appliquerVoileImprovisee(get: Get, set: Set, step: CascadeStep, def: ActivityDef, suite: SuiteDEntretien) {
  const hero = actorIn(get(), String(step.meta?.herosEntretien));
  if (!hero) return;
  const reprendLeJour = step.meta?.repriseProgression === true;
  const reprendre = (refus?: RaisonDuRefus, faits: Applique = []) => {
    if (!reprendLeJour) return repriseDEntretien(get, set, hero, def, suite, refus, faits);
    const lignes = [...faits, ...lignesDEntretien(refus)];
    noteSeaLine(get, set, lignes);
    return { applique: lignes, insert: reprendreLaProgressionApresLaVoile(get, set) };
  };
  const vessel = get().vessel;
  const index = Number(step.meta?.indexCritique);
  const cle = vessel ? critiqueVise(step, { vessel }, index) : undefined;
  const voilure = cle === undefined ? undefined : reparationDeVoile(cle, get().catalogue);
  if (!vessel || !voilure || cle === undefined) return reprendre({ motif: 'entretienTravauxCaducs' });
  if (step.options && step.chosen !== 'poursuivre') return reprendre();
  if (voileImproviseeDuNavire(vessel.criticals, get().catalogue)) return reprendre({ motif: 'entretienMatATerre' });
  if (step.options) {
    if (!step.meta) return reprendre();
    const prochain = testDeLaVoileImprovisee(get, def, step.meta, voilure);
    return prochain ? { insert: [prochain] } : reprendre({ motif: 'entretienVoileSansEquipage' });
  }
  if (!step.result) return;
  const cible = garanti(step.extendedDrTarget, step.id, 'total DR de la voile improvisée');
  const resultat = progresDeLEtape(step.result, Number(step.meta?.ouvrageDR ?? 0), cible, get().catalogue);
  get().avancerLeTemps(TIME_COST.combatRound);
  const voile = { sorte: 'etendu', test: 'voile', objet: nomDuNavire(vessel, get().catalogue), cible } as const;
  if (resultat.echoue) return reprendre(undefined, [{ ...voile, cumul: 0, echoue: true }]); // CRB 076 l.113
  if (resultat.done) {
    const actuel = get().vessel;
    const cleActuelle = actuel && critiqueVise(step, { vessel: actuel }, index);
    if (!actuel || cleActuelle !== cle) return reprendre({ motif: 'entretienTravauxCaducs' });
    const critiques = (actuel.criticals ?? []).map((c) => reparationDeVoile(c, get().catalogue) ? marquerLaVoileImprovisee(c) : c);
    return reprendre(undefined, [...fixerLesCritiquesDuNavire(get, set, actuel, critiques), { ...voile, cumul: resultat.total }]);
  }
  const prochain = choiceStep({
    id: idDansLaSequence(get, 'merEntretienCritique', reprendLeJour ? 'travelDay' : 'seaActivities'), kind: 'merEntretienCritique',
    label: t('sact.entretienVoileProgression', { courant: resultat.total, cible }),
    icon: ICONE_ENTRETIEN, actorId: hero.id,
    options: [
      { key: 'poursuivre', label: t('sact.entretienVoileContinuer') },
      { key: 'terminer', label: t('sact.entretienTerminer'), detail: t('sact.entretienVoilePerdue', { courant: resultat.total }) },
    ],
    meta: { ...step.meta, ouvrageDR: resultat.total },
  });
  const avance: Applique = [{ ...voile, cumul: resultat.total }];
  if (reprendLeJour) noteSeaLine(get, set, avance);
  return { applique: avance, ...(prochain ? { insert: [prochain] } : {}) };
}

function appliquerEntretien(get: Get, set: Set, step: CascadeStep, hero: Combatant | undefined) {
  const suite = suiteDEntretien(step);
  const def = suite && activityById(suite.activityId, get().catalogue);
  if (step.meta?.equipageVoileImprovisee === true && suite && def?.resolver === 'shipMaintenance') {
    return appliquerVoileImprovisee(get, set, step, def, suite);
  }
  if (!hero || hero.dead || hero.outOfRencontre || !suite) return;
  if (def?.resolver !== 'shipMaintenance') return { applique: [entreeDeRefus({ motif: 'entretienIndisponible' })] };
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
  const devis = devisDuCritique(step, etat, Number(step.meta?.piecesCritique));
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
    merEntretienUsure: appliquerEntretien,
    merEntretienBlessures: appliquerEntretien,
    merEntretienMateriaux: appliquerEntretien,
    merEntretienCritique: appliquerEntretien,
    /** MDG 15 l.288-292 */
    'merActiviteCarte': (get, set, step, hero) => {
      if (!step.result || !hero) return;
      const stashGold = typeof step.meta?.stashGold === 'number' ? step.meta.stashGold : 0;
      const applique: Applique = [];
      if (step.result.success) {
        const def = garanti(typeof step.meta?.activityId === 'string' ? activityById(step.meta.activityId, get().catalogue) : undefined, String(step.meta?.activityId), 'Activité de cartographie en mer');
        const valeur = Math.max(0, step.result.sl);
        applique.push(...applyOpsDeLActivite(get, set, hero, def, [{ op: 'giveTrapping', objet: { id: 'carte-marine' }, price: { gold: valeur, silver: 0, brass: 0 } }], issueDeTest(step.result, { requis: 0 }, get().catalogue)));
        if (stashGold > 0) {
          const stashBrass = stashGold * PA_PER_CO;
          const debits = soloPayer(hero.id, fromBrass(stashBrass));
          payWithAllocation(get, set, { debits, motif: 'planque' });
          set({ bank: [...get().bank, { uid: get().forgerUnId('it'), heroId: hero.id, kind: 'planque', brass: stashBrass, rate: 50, chartSecured: true }] });
          const source: SourceDuFait = { entite: { kind: 'activite', id: def.id } };
          applique.push(...faitsDuMouvement(get(), debits, -1, source), entreeDeFait(hero, { genre: 'depot', cible: hero.id, camp: campOf(hero), depot: 'planque', montant: stashBrass, valeur: 1, decouverte: 50 }, source));
        }
      }
      set({ party: [...get().party] });
      return { applique };
    },
    /** Chemin GÉNÉRIQUE data-driven (`merActiviteGenerique`) : recompose `travelActivitySpec` (déterministe,
     *  pas de RNG) depuis `meta.activityId` et applique l'issue de l'Activité au jet DÉJÀ résolu
     *  (`appliquerIssueActivite`, source unique terre et mer). */
    'merActiviteGenerique': (get, set, step, hero) => {
      if (!step.result || !hero) return;
      const def = typeof step.meta?.activityId === 'string' ? activityById(step.meta.activityId, get().catalogue) : undefined;
      const spec = def ? travelActivitySpec(hero, def, {}, get().catalogue) : null;
      if (!def || !spec) return;
      const { applique } = appliquerIssueActivite(get, set, hero, def, spec, step.result);
      set({ party: [...get().party] });
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  issuesDeTestEtendu: {
    /** Issue de DOMAINE du Commerce d'opportunité (#273 Étape 1, Test étendu 3 tentatives max) : % récupéré
     *  par la table verbatim (`opportunityTradePct`), qu'il ait atteint 10 DR ou buté sur `tentativesMax`. */
    'merActiviteOpportunite': (get, set, p, total) => {
      const { activityId, mises = {} } = p.outcome?.meta ?? {};
      const pct = opportunityTradePct(total, get().catalogue);
      const rendus = Object.entries(mises).map(([id, mise]) => [id, Math.floor((mise * pct) / 100)] as const).filter(([, rendu]) => rendu > 0);
      const credits = Object.fromEntries(rendus.map(([id, rendu]) => [id, fromBrass(rendu)]));
      distributeCredit(get, set, fromBrass(rendus.reduce((n, [, rendu]) => n + rendu, 0)), credits);
      const retour = faitsDuMouvement(get(), credits, 1, { entite: { kind: 'activite', id: String(activityId) } });
      noteSeaLine(get, set, retour);
      continueSeaActivitiesAfterCascade(get, set);
      return { applique: retour };
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
} satisfies FragmentDeTables;
