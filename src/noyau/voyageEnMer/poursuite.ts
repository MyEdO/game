import { cielSubiPar } from '../meteoDuLieu';
import { progresDeLEtape } from '../progresEtendu';
import { shipboardSouls } from '../registresDuBord';
import { nomDuNavire } from '../carriers';
import { ouvrirLeRepos } from '../ouvertureDuRepos';
import type { TravelRecapDay } from '../devisDeTrajet';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { hullShipSize, metresParPoint, voieEnVigueur } from '../../engine/coque';
import { propulsionsDuNavire } from '../../engine/shipBuild';
import { isDoubleRoll, estJete } from '../../engine/tests';
import { getTestPolicy } from '../../engine/testPolicy';
import { refusPersonneNePeutTenter } from '../../engine/skills';
import type { TestDesigne } from '../../engine/skills';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { sectionDuVent, windAdjustedM } from '../../engine/navigationAuVent';
import { ecartDeLaManche, voileSansProfil, echappementAuLarge, difficulteDeLAncre, navigationMaritime } from '../../engine/seaNavigation';
import { pursuitOutcome } from '../../engine/pursuit';
import { findWhirlpool } from '../../engine/seaPerils';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { UNDERCREW_DR, capToSuccesMinime } from '../../engine/crewMorale';
import type { Combatant } from '../../engine/types';
import type { CascadeStep } from '../pendings/cascade';
import type { Get, Set } from '../flowTypes';
import { composeRollLabel } from '../libellesDeJet';
import { monoStep, choiceStep, openChoice, idDansLaSequence } from '../rollSeam';
import { testeurPrevu } from '../jetDeGroupe';
import type { BuiltCascadeStep } from '../stepBrand';
import { ouvrirLesCritiques, rompreAuTestManque } from '../critiqueDeNavire';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { entreeDeCompte, entreeDeJalon, entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import type { Applique } from '../../engine/faits';
import { buildVoyageCrewStep } from './equipage';
import { helmSkill, buildNavProgressionStep } from './allure';
import { deriveSousLeVent, porteUneAncre } from './detroit';
import { noteSeaLine, patchSea, meteoDuJour, tell } from './journal';
import { effectiveSeaM } from './perils';
import { startChaseBoarding } from './abordage';
import { damageVesselHull } from './coque';
import type { SeaBoarding } from './etat';
import { navireIntact } from '../../engine/seaVoyage';
import { vehicleCombatant } from '../../engine/vehicle';
import { effetDuVentDuJour } from '../shipCrew';
import { extendedTestStep } from '../../engine/testEtendu';
import { designeLeLieu } from '../worldMap';

/** La Progression du jour laisse au joueur le choix ouvert par MDG 73 l.9 (« vous POUVEZ effectuer un
 *  Test d'équipage AU LIEU d'un Test de Navigation ») : aucune des deux voies ne se prend en silence.
 *  La voie Navigation que personne ne peut tenter reste OFFERTE, fermée avec son refus (LDB 09 l.30).
 *  `defaultChoice` = l'équipage, la voie du grand vaisseau — c'est elle qui s'applique en cadence
 *  COMMANDÉE (`jouerLaJournee` commandée), où le joueur n'est pas à la manœuvre. Le PORTEUR est le barreur
 *  (`seaDecider`) : c'est lui que la décision engage. */
export function buildProgressionChoiceStep(get: Get): BuiltCascadeStep | undefined {
  if (!buildVoyageCrewStep(get, 'progression', 'equipage-progression')) return undefined;
  const helm = helmSkill(get);
  const navRefus = buildNavProgressionStep(get) ? undefined : refusPersonneNePeutTenter({ skill: helm });
  return choiceStep({
    id: 'merProgressionChoix', kind: 'merProgressionChoix', icon: 'voyage/ancre',
    actorId: seaDecider(get),
    label: t('step.seaProgression'),
    options: [
      { key: 'crew', label: t('opt.testEquipage'), detail: t('sv.detailCrew') },
      { key: 'nav', label: t('opt.testNavigation'), detail: t('sv.detailNav'), ...(navRefus ? { refus: navRefus } : {}) },
    ],
    defaultChoice: 'crew',
    stakeRule: { category: 'regles', id: 'test-equipage-progression' },
  });
}

/** Le genre de l'étape où le groupe jette l'Ancre ou dérive, voiles affalées. */
export const ANCRE_OU_DERIVE = 'mer-ancre-ou-derive';

/** Jeter l'Ancre ou dériver, voiles affalées ; `undefined` sans Ancre à bord, ou quand la dérive ne change pas les milles du trajet.
 *  `defaultChoice` : l'Ancre, sauf si le vent pousse vers la destination. MDG 63 l.130 */
export function buildAnchorChoiceStep(get: Get): BuiltCascadeStep | undefined {
  const { milles } = deriveSousLeVent(get);
  if (!milles || !porteUneAncre(get)) return undefined;
  const lieu = designeLeLieu(get().worldMap, get().travelPlan!.toPlaceId).nom;
  return choiceStep({
    id: idDansLaSequence(get, ANCRE_OU_DERIVE, 'travelDay'), kind: ANCRE_OU_DERIVE, icon: 'voyage/ancre',
    actorId: seaDecider(get),
    label: t('step.seaAncre'),
    options: [
      { key: 'ancre', label: t('sv.jeterLAncre'), detail: t('sv.detailAncre') },
      { key: 'derive', label: t('sv.deriver'), detail: t(milles > 0 ? 'sv.detailDeriveVers' : 'sv.detailDeriveLoin', { milles: Math.abs(milles), lieu }) },
    ],
    defaultChoice: milles > 0 ? 'derive' : 'ancre',
  });
}

/** Halte de nuit EN MER (machinerie de repos, patron travelFlow) : on dort À BORD, couchage unique.
 *  `travelDay` = le jour qu'elle clôt. MDG 15 l.9 ; MDG 40 l.33 */
export function openSeaHalt(get: Get, set: Set, travelDay: TravelRecapDay): void {
  const vessel = garanti(get().vessel, get().travelPlan?.routeId, 'navire de campagne');
  ouvrirLeRepos(get, set, { places: { bord: true }, lieu: { nom: nomDuNavire(vessel, get().catalogue) }, travelHalt: true, travelDay });
}

// ── Appliers des Tests d'équipage de VOYAGE (#275 Ronde 2 cran 3 — PILOTE RÉEL,
//    câblé par `buildSeaDayCascade`/`buildPostProgressionSteps`/`runSeaDay`) ────────────────────

/** MDG 63 l.124-130 ; MDG 72 l.9, MDG 73 l.37-41 */
export function affalerConsequence(get: Get, set: Set, step: CascadeStep): { applique: Applique } | undefined {
  if (!step.result || step.result.success || navireIntact(get().vessel?.modificateurs, get().gameTime)) return;
  return { applique: ouvrirLesCritiques(get, set, { file: [sectionDuVent(get().catalogue).affaler.failCritLocation] }) };
}

/** Ce que le Test d'équipage de l'étape `step`, manqué, brise à bord (`rompreAuTestManque`). MDG 70 l.74 */
export function rompreEnMer(get: Get, set: Set, step: CascadeStep): Applique {
  const coque = get().travelPlan?.vehicle;
  const applique = coque && step.result && !navireIntact(get().vessel?.modificateurs, get().gameTime) && step.meta?.crewTestType !== undefined ? rompreAuTestManque(get, set, coque, step.meta.crewTestType, step.result) : [];
  noteSeaLine(get, set, applique);
  return applique;
}

/** L'issue d'une manche de crise : celle du Test d'équipage, ou un échec au plancher de Manque de bras quand l'étape
 *  n'a pas d'issue (aucun titulaire, `etapeDEquipageOuDuMonde`). MDG 72 l.50 */
export function issueDeCrise(step: CascadeStep): { success: boolean; sl: number; isDouble: boolean } {
  return { success: step.result?.success ?? false, sl: step.result?.sl ?? capToSuccesMinime(UNDERCREW_DR), isDouble: estJete(step.result) && isDoubleRoll(step.result.roll) };
}

/** Le genre de l'étape où le groupe lève l'Ancre devant un Poursuivant. */
export const LEVER_L_ANCRE = 'mer-lever-l-ancre';

/** Le Test étendu de Force d'une manche de Poursuite dont le navire est à l'Ancre ; `undefined` sans elle, ou levée. MDG 56 l.21 */
export function etapeDuCabestan(get: Get): BuiltCascadeStep | undefined {
  const { catalogue: cat, party, travelPlan } = get();
  const { crisis, causeDuJour } = travelPlan!.sea!;
  const { drCible } = navigationMaritime(cat).poursuite.ancre;
  if (crisis?.kind !== 'poursuite' || !causeDuJour || !('ancre' in causeDuJour) || !causeDuJour.ancre || (crisis.cabestan ?? 0) >= drCible) return undefined;
  const coque = garanti(travelPlan!.vehicle, travelPlan!.routeId, 'navire du trajet');
  const test = { characteristic: 'force' as const };
  return monoStep({
    id: idDansLaSequence(get, LEVER_L_ANCRE), kind: LEVER_L_ANCRE, icon: 'voyage/ancre',
    label: composeRollLabel(undefined, t('sv.leverLAncre'), test, cat),
    difficulty: difficulteDeLAncre(garanti(hullShipSize(coque, cat), coque.creatureId, 'Taille du navire à l’Ancre'), cat),
    groupe: { membres: party }, test, ligne: { ciel: (h) => cielSubiPar(get(), h.id) },
    extendedDrTarget: drCible, extendedDrDone: crisis.cabestan ?? 0,
    stake: stakeRef('voyage', LEVER_L_ANCRE, undefined, cat),
  }, cat);
}

/** Le tour de cabestan de l'étape `step`, puis la voile du Poursuivant devant un navire qui ne bouge pas. MDG 56 l.21 ; MDG 65 l.25 */
export function tournerLeCabestan(get: Get, set: Set, step: CascadeStep): { applique: Applique; insert: BuiltCascadeStep[] } | undefined {
  const crise = get().travelPlan?.sea?.crisis;
  if (crise?.kind !== 'poursuite' || !step.result) return undefined;
  const cible = garanti(step.extendedDrTarget, step.id, 'total DR du cabestan');
  const { total, echoue } = progresDeLEtape(step.result, crise.cabestan ?? 0, cible, get().catalogue);
  patchSea(get, set, { crisis: { ...crise, cabestan: total } });
  const ancre = { sorte: 'etendu', test: 'ancre', objet: dataLabel(nomDuNavire(garanti(get().vessel, step.id, 'navire de campagne'), get().catalogue)), cumul: total, cible } as const;
  const applique: EntreeDuJournal[] = [echoue ? { ...ancre, echoue: true } : ancre];
  noteSeaLine(get, set, applique);
  const voile = voileDuPoursuivantDeLaManche(get, { sl: 0, success: false, arrete: true });
  return { applique, insert: voile ? [voile] : [] };
}

/** L'étape du Test de Navigation du navire hostile d'une course-poursuite. MDG 65 l.25 */
export const VOILE_ADVERSE = 'mer-voile-du-poursuivant';

/** Le Test de Navigation du navire hostile d'une manche de Poursuite, après celui de l'`equipage`.
 *  MDG 65 l.25 */
export function voileDuPoursuivantDeLaManche(get: Get, equipage: { sl: number; success: boolean; arrete?: boolean }): BuiltCascadeStep | undefined {
  const crise = get().travelPlan?.sea?.crisis;
  if (crise?.kind !== 'poursuite') return undefined;
  const cat = get().catalogue;
  const test: TestDesigne = { skill: crise.foeTest };
  return monoStep({
    id: idDansLaSequence(get, VOILE_ADVERSE), kind: VOILE_ADVERSE, monde: dataLabel(crise.label), icon: 'voyage/navire-a-voile',
    label: composeRollLabel(undefined, crise.label, test, cat), difficulty: 'intermediaire',
    ligne: { valeur: crise.foeSkill, test },
    stake: stakeRef('voyage', VOILE_ADVERSE, undefined, cat),
    meta: { drDeLEquipage: equipage.sl, equipageRate: !equipage.success, ...(equipage.arrete ? { navireArrete: true } : {}) },
  }, cat);
}

/** Le M d'une manche des voiles que le vent du jour ne meut pas, d'un bord comme de l'autre. MDG 63 l.112-122 */
const VOILES_SANS_VENT = 1;

/** Une manche de POURSUITE (MDG 65 l.3-19) : l'issue du Test de l'équipage et celle du navire hostile actualisent la
 *  Distance. Peut ouvrir l'abordage (« caught », `startChaseBoarding` → `interrupted`), sous le pilote du jour. */
export function jouerLaMancheDePoursuite(get: Get, set: Set, issue: Record<'equipage' | 'poursuivant', { dr: number; rate: boolean; arrete?: boolean }>): EntreeDuJournal[] {
  const c = get().travelPlan?.sea?.crisis;
  if (c?.kind !== 'poursuite') return [];
  const cat = get().catalogue;
  const eff = effectiveSeaM(get);
  const myM = eff.m ?? VOILES_SANS_VENT;
  const plan = get().travelPlan!;
  const parPoint = metresParPoint(voieEnVigueur(plan.vehicle!, plan, cat), cat);
  const gain = ecartDeLaManche({ m: myM, ...issue.equipage, arrete: issue.equipage.arrete || eff.propulsion.avarie.bloque }, { m: c.foeM, ...issue.poursuivant }, parPoint, cat);
  const distance = c.distance + gain;
  const j: EntreeDuJournal[] = [entreeDeCompte({ flux: 'poursuite', quoi: 'manche', enMer: true, ecart: gain })];
  const outcome = pursuitOutcome(distance, c.escapeAt);
  if (outcome === 'escaped') {
    patchSea(get, set, { crisis: undefined, boarding: undefined });
    // MDG 65 l.11
    j.push(entreeDeJalon({ flux: 'poursuite', moment: 'cloture', enMer: true, issue: 'escaped' }));
  } else if (outcome === 'caught') {
    patchSea(get, set, { crisis: undefined });
    // MDG 65 l.68
    j.push(entreeDeJalon({ flux: 'poursuite', moment: 'cloture', enMer: true, issue: 'caught' }));
    startChaseBoarding(get, set);
  } else {
    patchSea(get, set, { crisis: { ...c, distance } });
  }
  noteSeaLine(get, set, j);
  return j;
}

/** Une manche de TOURBILLON (MDG 67 l.55-69) à l'issue `issue` (`issueDeCrise`) : la coque encaisse, l'évasion
 *  progresse. */
export function jouerLaMancheDeTourbillon(get: Get, set: Set, issue: { success: boolean; sl: number; isDouble: boolean }): EntreeDuJournal[] {
  const plan = get().travelPlan;
  const c = plan?.sea?.crisis;
  if (c?.kind !== 'tourbillon') return [];
  const w = findWhirlpool(c.whirlpoolId, get().catalogue)!;
  // LDB 12 l.174 ; MDG 67 l.69, l.74-78 ; CRB 076 l.113 ; #6162 (maison)
  const { total: progress, done, echoue } = extendedTestStep(c.progress, { success: issue.success, sl: issue.sl + w.manDR, isDouble: issue.isDouble }, c.need, getTestPolicy(get().catalogue));
  const faits = damageVesselHull(get, set, plan!.vehicle!, w.ic, { label: w.label });
  const evasion = { sorte: 'etendu', test: 'evasion', objet: dataLabel(w.label), cible: c.need } as const;
  const j: EntreeDuJournal[] = [{ ...evasion, cumul: progress, ...(echoue ? { echoue: true } : {}) }, ...faits];
  if (done) patchSea(get, set, { crisis: undefined });
  else patchSea(get, set, { crisis: { ...c, progress } });
  noteSeaLine(get, set, j);
  return j;
}

/** Valeur du Test de Navigation du navire hostile `b` à la `competence` de sa propulsion : la meilleure de son chef et de
 *  son équipage, à défaut la donnée `voileSansProfil`. MDG 60 l.7-9, MDG 65 l.25 */
function navigationDuPoursuivant(b: SeaBoarding, competence: RefDesignee, cat: Catalogue): number {
  const scores = [b.chefRef, b.crewRef].flatMap((id) => (entreeDe('creatures', id, cat)?.skills ?? []).filter((s) => s.id === competence.id).map((s) => s.value));
  return scores.length ? Math.max(...scores) : voileSansProfil(cat);
}

/** Fuite = COURSE-POURSUITE (MDG 65 l.3) devant le navire hostile `b`, à son M de conception sous le
 *  vent du jour (`windAdjustedM`), à la route du navire de campagne : le seuil d'évasion suit le ciel du jour. MDG 65 l.11-19, l.64. */
export function startSeaPursuit(get: Get, set: Set, b: SeaBoarding): void {
  const sea = get().travelPlan!.sea!;
  const escapeAt = echappementAuLarge(meteoDuJour(sea).weather, get().catalogue);
  const cat = get().catalogue;
  const { m, competence, propulsion } = garanti(propulsionsDuNavire(b.shipRef, undefined, get().travelPlan!.vehicle!.voie, cat)[0], b.shipRef, 'propulsion du navire hostile');
  const coque = garanti(vehicleCombatant(garanti(entreeDe('vehicles', b.shipRef, cat), b.shipRef, 'fiche du navire hostile'), b.shipRef, undefined, cat), b.shipRef, 'coque du navire hostile');
  const foeM = windAdjustedM(m, effetDuVentDuJour(coque, { heading: sea.heading, ...meteoDuJour(sea) }, cat), propulsion.vent) ?? VOILES_SANS_VENT;
  patchSea(get, set, {
    crisis: { kind: 'poursuite', label: b.label, distance: Math.floor(escapeAt / 2), escapeAt, foeM, foeTest: competence, foeSkill: navigationDuPoursuivant(b, competence, get().catalogue) },
  });
  // MDG 65 l.11-19
  tell(get, set, [entreeDeJalon({ flux: 'poursuite', moment: 'ouverture', enMer: true, distance: Math.floor(escapeAt / 2), evasion: escapeAt })]);
}

/** PORTEUR d'une décision de BORD (interpellation pirate, tribut) : celui qui mènerait la manœuvre —
 *  celui que l'équipage propose à la barre (`helmSkill`), à défaut le premier vivant. La porte de choix exige un
 *  porteur : sans lui, aucun siège ne la tient et elle se résout sur place à son `defaultChoice` (`openChoice`). */
export function seaDecider(get: Get): string {
  const party = get().party;
  const helm = helmSkill(get);
  return testeurPrevu({ membres: party, sansSoutien: true }, { skill: helm }, get().catalogue)?.id ?? party.find((h) => !h.dead)?.id ?? '';
}

/** NAVIRE HOSTILE en vue (op `navireHostile`) : il n'approche que s'il juge le navire de campagne vulnérable —
 *  son effectif atteint `cible-vulnerable-pct` % des âmes à bord, ou il aligne plus de grands canons (valeur
 *  maison) ; sinon il passe son chemin. Rend les lignes. MDG 79 l.62, l.68 */
export function navireHostileEnVue(get: Get, set: Set, coque: Combatant, o: Extract<GameOp, { op: 'navireHostile' }>, label: string): EntreeDuJournal[] {
  const ames = shipboardSouls(get()).total;
  const vulnerable = o.crew.count * 100 >= ames * regle('cible-vulnerable-pct', get().catalogue) || (o.grandsCanons ?? 0) > (coque.postes?.length ?? 0);
  if (!vulnerable) return [entreeDeSansObjet(dataLabel(label), { op: 'navireHostile' })];
  openPirateHail(get, set, { shipRef: o.navire.id, crewRef: o.crew.id, ...(o.chef ? { chefRef: o.chef.id } : {}), nombre: o.crew.count, label, ...(o.tributLivre ? { tributLivre: o.tributLivre } : {}) }, o.exigence === 'fouille');
  return [];
}

/** Interpellation du navire hostile (A5.3 #327) : séquence d'une SEULE étape de CHOIX — fuir / combattre, et se
 *  soumettre quand il exige de fouiller la cale (`fouille`) ; sa fermeture rend la main à la pile (`reprendreLaPile`). Le pillage
 *  (`pirate-pillage-pct`) et le tribut à Stromfels sont RAW-mués (MDG 79 l.68 décrit l'extorsion sans la
 *  chiffrer) → paramètre maison + choix joueur. */
function openPirateHail(get: Get, set: Set, b: SeaBoarding, fouille: boolean): void {
  patchSea(get, set, { boarding: b });
  openChoice(get, set, {
    title: dataLabel(b.label), icon: 'nautique/vent', purpose: 'test',
    id: 'merPiratesSommation', kind: 'merPiratesSommation', actorId: seaDecider(get), label: dataLabel(b.label),
    defaultChoice: 'fuir',
    options: [
      // MDG 65 l.11-19
      { key: 'fuir', label: t('opt.fuir'), detail: t('sv.detailFuir') },
      { key: 'combattre', label: t('opt.combattre'), detail: t('sv.detailCombattre') },
      ...(fouille ? [{ key: 'soumettre', label: t('opt.soumettre'), detail: t('sv.detailSoumettre', { pct: regle('pirate-pillage-pct', get().catalogue) }) }] : []),
    ],
  });
}
