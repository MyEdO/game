import { minutesParSemaine } from '../../engine/clock';
import { lierLesTirages } from '../../engine/tiragesDeFlow';
import { nomDe } from '../../engine/nom';
import type { PlayerText } from '../../i18n/playerText';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { CoupDeTouche, ToucheSansJet, RebondDeChaine } from '../pendings/critique';
import type { PendingMiscastStep } from '../pendings/incident';
import type { CascadeStepMeta } from '../pendings/metaDEtape';
import type { EffetDuCoup } from '../pendings/suiteDuCoup';
import type { SortSurLaCible, ToucheDeProjectile, LancerDuSort, SortJoue } from '../pendings/coup';
import type { ContactDuSort } from '../pendings/incantation';
import type { Combatant, HitLocation, AireDEffet } from '../../engine/types';
import { localisationTouchee } from '../../engine/localisationDuCoup';
import { t as tr } from '../../i18n';
import { toucheAuJetPose, lieuDeLaTouche } from '../../engine/toucheResolue';
import type { AttackResult } from '../../engine/modeDeCombat';
import { campAdvantageHooks } from './advantagePool';
import { encDeLObjet } from '../../engine/qualities/dispatch';
import { riderDesAttributs } from '../declenchement';
import { enfreint, faitsDuSort } from '../infraction';
import { immuniseAuSort } from '../../engine/traits/dispatch';
import {
  toucheParLIncantation,
  spellRangeTiles,
  durationClockMinutes,
  zdeDiameterMeters,
  formeDeLaZdE,
  facteurDesSorts,
  formeDeLigne,
  niSansFocalisation,
} from '../../engine/magic';
import { prayerBannedOn, castInfo, castInfoIsPrayer } from '../../engine/canauxDeMagie';
import { evaluateMissile, spellDRModFor, spellSLFor, sousLeNi, castTestOf, incantationCritique } from '../../engine/testDeMagie';
import type { CastResult } from '../../engine/magic';
import type { MissileResult } from '../../engine/testDeMagie';
import { overcastSourceOf, overcastDurationParts, jetsSurLeTableauPermis, valeurSurincantee } from '../../engine/overcast';
import { cleDeDe } from '../../engine/faitsDOp';
import type { OptionDuLancement } from '../../engine/optionsDuLancement';
import { caseOuSeTient } from '../visionState';
import { valeurSansTirage, valeurAuDR, valeurAuxDes } from '../../engine/formule';
import { certainFlowOps } from '../../engine/marcheDuFlux';
import { spellFlowFor, spellOps } from '../../engine/flowCore';
import type { FlowTest } from '../../engine/flowCore';
import type { Duration } from '../../engine/duration';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { combatConditionCtx } from './flowEval';
import { applyOps } from '../../engine/ops';
import { entreeSansObjet, reussiteSansObjet } from '../../engine/ops/sansObjet';
import { sourceDuCtx, durationFromCtx, type OpsCtx } from '../../engine/ops/contexte';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { auDomaineDuLancement, domaineDuLancement } from '../../engine/grimoire';
import { lierLePeche } from '../../engine/miscast';
import { reverseRoll, bumpSL } from '../../engine/tests';
import type { TestResult } from '../../engine/tests';
import { getTestPolicy } from '../../engine/testPolicy';
import { dataLabel } from '../../data/schemas/dataLabel';
import { isStructure, structureFaceCells } from '../../engine/structures';
import { actorIn, tientLeTour } from '../monde/combatants';
import { choixDeCiblesDuSort, filtreDeCiblesDuSort } from '../reglagesDIncantation';
import { garanti } from '../../lib/garanti';
import { objetTenu } from '../../engine/items/gabarit';
import { retirerLesUnites } from '../../engine/items/inventaire';
import { crochetDuSol } from '../objetsAuSol';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { discTiles, entreeDeZone, inMapBounds, clampZoneTiles, casesDeLaZdE, casesCouvrent, solPose, zoneCovers, zonesEnJeu } from '../monde/zones';
import type { BattleZone, PoseCouverte, PoseDeZone } from '../monde/zones';
import { decorDeLaScene, plusGrandeDimensionM } from '../monde/decorVise';
import { relanceLaLocalisation } from '../../engine/critical';
import { issueDeMarge } from '../../engine/issueDeTest';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { TIME_COST } from '../../engine/timeCost';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { echelleDe } from '../../geometry/grid';
import { distanceDeCombat } from '../monde/lineOfSight';
import { provenanceDuCoup } from '../planDeNavire';
import { magieDuLieu } from '../magieDuLieu';
import type { Pt } from '../monde/path';
import { distanceEntre, porteeEnCases } from '../../engine/grid';
import { DE_CENT } from '../../engine/dice';
import type { DiceSpec } from '../../engine/dice';
import { ancreDeLaZdE, toucheApresSaPose, vortexDuSort } from '../../engine/spellRange';
import { bodyFootCellsByZ } from '../sceneEdit/toitures';
import { invoquerLesVortex, obstaclesNus } from './vortex';
import { combatantsWithinRadius } from '../monde/combatGeometry';
import { drainPendingLog, revealPurpose } from '../effets/journal';
import { runCombatFlow } from './triggeredTest';
import { reactionsALaPerte } from './testsSubis';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { causeDuProjectile } from './compteDuCoupSuspendu';
import { pushMono } from '../rollSeam';
import { pushDie } from '../etapesSansTest';
import { entreeDEtapeDuSort, entreeDeGeste, entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import type { JeuAvecCatalogue, SpellData } from './arme';
import { accorderLesSols, SANS_DECISION } from './coup';
import { sourceDuLancer } from './critique';
import { collapseStructure } from './critiqueDeStructure';
import { refusDuDetourne } from './arme';
import { zoneDuLancer, zoneDeLOp } from './zoneDuSort';
import { naitreLaTouche } from '../../engine/modeDeCombat';

/** La touche du coup `coup`, au même jet, calculée contre `cible` : le marin d'un Critique de coque à l'Équipage, le corps où un
 *  coup est renvoyé. MDG 68 l.20 ; VDM 69 l.50 ; LDB 85 l.360-361 ; LDB 14 l.181 ; #1595 c.6228605059 (b). */
export function toucheDuMemeJet(s: JeuAvecCatalogue, coup: CoupDeTouche, attaquant: Combatant, cible: Combatant): ToucheSansJet {
  const cat = catalogueDu(s);
  const qui = { attackerId: attaquant.id, targetId: cible.id };
  if (coup.mode === 'melee') {
    const { res, weapon } = coup;
    const jet = garanti(res.attackerDetail ?? res.jetDePiece, attaquant.id, "jet d'attaque du coup reporté");
    const portee = toucheAuJetPose(attaquant, cible, weapon, jet, res.netSL, { ...provenanceDuCoup(s, attaquant, cible), catalogue: cat }, !!res.retenu, res.dmgProxy);
    return { ...qui, mode: 'melee', weapon, res: portee };
  }
  const { touche } = coup;
  const mres = evaluateMissile(attaquant, cible, touche.spell, touche.mres, undefined, touche.overcastDamageSteps, cat);
  return { ...qui, mode: 'projectile', touche: { ...touche, targetId: cible.id, mres, ...nouvelleLocalisationDuProjectile(touche, cible, cat), ...SANS_DECISION } };
}

export type SouffleDuSort = NonNullable<SpellData['breathAttack']>;
export type LigneDeSouffle = NonNullable<SouffleDuSort['types']>[number];

/** Les minutes de l'intermède qui passent jusqu'à la fin de la semaine de l'Activité que `heroId` accomplit, la dernière de ses Activités
 *  valant la dernière semaine ; 0 hors d'un intermède. VDM 13 l.9 ; valeur maison, #6925 */
function minutesDeLaSemaineDActivite({ interlude, catalogue }: ReturnType<Get>, heroId: string): number {
  const h = interlude?.perHero[heroId];
  return !interlude || !h ? 0 : (h.left <= 0 ? interlude.semaines : Math.min(interlude.semaines, h.activitesPrises?.length ?? 0)) * minutesParSemaine(catalogue);
}

/** Durée d'un lancement au DR `sl` DU LANCER, SOURCE UNIQUE de ses effets, de sa zone et de son
 *  invocation : Rounds `base × mult + bonus`, sinon échéance d'horloge `base × mult`, `mult` sur la durée imprimée quand
 *  une option l'a changée (`valeurSurincantee`). LDB 47 l.15 ; #1695 ; LRCC 23 l.457-465. */
export function dureeDuLancer(get: Get, caster: Combatant, spell: SortJoue, sl: number, mult = 1, bonusRounds = 0): Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'> {
  const { catalogue: cat, gameTime } = get();
  const facteur = facteurDesSorts(caster, spell, 'duree', cat);
  const enMinutes = (d: SortJoue['duration'] | undefined, fois: number, depuis: number): number | null => (d?.kind === 'rounds'
    ? valeurAuDR(d.value, caster, { issue: issueDeMarge(sl), drDIncantation: sl }, cat) * TIME_COST.combatRound * facteur * fois
    : durationClockMinutes(d, caster, depuis, sl, cat, spell.desDuSort?.duree, facteur * fois));
  const source = overcastSourceOf(spell);
  const imprimee = mult > 1 ? spell.initiales?.duration : undefined;
  const base = enMinutes(spell.duration, valeurSurincantee(source, 1, mult, cat, imprimee ? 0 : undefined), gameTime);
  if (base == null) return {};
  const minutes = base + (imprimee ? enMinutes(imprimee, valeurSurincantee(source, 0, mult, cat, 1), gameTime + base) ?? 0 : 0);
  return spell.duration?.kind === 'rounds'
    ? { defaultDurationRounds: minutes / TIME_COST.combatRound + bonusRounds }
    : { defaultUntilTime: gameTime + minutesDeLaSemaineDActivite(get(), caster.id) + minutes };
}

/** Ce que dure une zone posée par le Sort `spell` lancé pour `duree` : autant que lui, le Round d'un Sort instantané, ou sans échéance
 *  pour une durée spéciale. LDB 47 l.15 ; VDM 63 l.269 ; LDB 48 l.250 */
export const dureeDeLaZone = (spell: SortJoue, duree: ReturnType<typeof dureeDuLancer>): Duration =>
  Object.keys(duree).length || spell.duration?.kind === 'special' ? durationFromCtx(duree) : { scale: 'rounds', left: 1 };

/** Ce que demande à `caster` le Test `test` qu'une règle de son Sort lui fait jeter (`resoudreFlowTest`). */
const decisionDuLanceur = (caster: Combatant, test: FlowTest, cat: Catalogue) =>
  resoudreFlowTest(test, { cc: combatConditionCtx(caster, { caster, catalogue: cat }), sujet: caster, catalogue: cat });

/** Pousse le Test que l'option `option` demande à `caster` ; l'incantation figée en retient l'issue. HEPG 42 l.95, l.247 */
export function pousserLEpreuve(set: SetFn, caster: Combatant, option: OptionDuLancement, sort: { id: string }, cat: Catalogue): void {
  const { sujet: test, difficulty } = decisionDuLanceur(caster, garanti(option.epreuve, option.cle, 'Test de l’option').test, cat);
  pushMono(set, {
    id: `epreuveDOption-${caster.id}`, kind: 'epreuveDOption', label: dataLabel(option.label), groupe: { membres: [caster] },
    test: [{ test, difficulty }], difficulty, stake: stakeRef('flux', 'epreuve-d-option-test', undefined, cat),
    meta: { source: { kind: 'sort', id: sort.id }, optionDuSort: option.cle },
  }, cat);
}

/** Lie les valeurs tirées (`{tire, de}`) des effets de `spell`, ses dés tombés (`desDuSort`), et rend le premier qui manque :
 *  ses effets attendent alors, non liés. HEPG 42 l.163 */
export function lierLesDesDuSort(spell: SortJoue, caster: Combatant, cat: Catalogue): { cle: string; spec: DiceSpec } | undefined {
  let manque: { cle: string; spec: DiceSpec } | undefined;
  const effects = lierLesTirages(spell.effects, (de, nom) => valeurAuxDes(de, caster, (spec, rang) => {
    const cle = cleDeDe(rang, nom);
    const tombe = spell.desDuSort?.[cle];
    if (tombe === undefined) manque ??= { cle, spec };
    return tombe ?? 0;
  }, cat));
  if (!manque) spell.effects = effects;
  return manque;
}

/** Le premier dé que le lancer de `spell` attend encore, un pour toutes ses cibles : celui de sa durée, puis celui de chaque
 *  valeur liée de ses effets ; `garanti`, d'abord celui de la Localisation d'un Projectile, que nul jet ne donne.
 *  VDM 33 l.72 ; HEPG 42 l.163 ; LDB 46 l.104 */
export function deDuSortDu(spell: SortJoue, caster: Combatant, cat: Catalogue, garanti = false): { cle: string; spec: DiceSpec; label: PlayerText } | undefined {
  if (garanti && toucheSansJet(spell) && !spell.localisation && spell.desDuSort?.localisation === undefined) return { cle: 'localisation', spec: DE_CENT, label: tr('step.localisation') };
  const duree = vortexDuSort(spell.effects)?.duration ?? spell.duration;
  if (duree?.kind === 'clock' && duree.de && spell.desDuSort?.duree === undefined) return { cle: 'duree', spec: duree.de, label: tr('sort.dureeDuSort', { sort: spell.label }) };
  const lie = lierLesDesDuSort({ ...spell }, caster, cat);
  return lie && { ...lie, label: tr('eff.valeurLiee.de', { label: spell.label }) };
}

/** Pousse à la porte le premier dé que le Sort `spell` de `caster` attend (`deDuSortDu`) ; `sortGaranti` : le lancer garanti que
 *  son applier (`deDuSort`) reprend, sinon l'incantation figée (`incantationEnCours`), lancée sans jet sous `garanti`. */
export function pousserLeDeDuSort(set: SetFn, caster: Combatant, spell: SortJoue, cat: Catalogue, sortGaranti?: CascadeStepMeta['sortGaranti'], garanti = !!sortGaranti): void {
  const du = deDuSortDu(spell, caster, cat, garanti);
  if (!du) return;
  pushDie(set, {
    id: `deDuSort-${caster.id}-${du.cle}`, kind: 'deDuSort', actorId: caster.id, icon: 'magie/puissance', spec: du.spec, label: du.label,
    meta: { cleDuDe: du.cle, ...(sortGaranti ? { sortGaranti } : {}) },
  }, revealPurpose('sequence', false));
}

/** L'identité d'un lancement, marquée sur ce qu'il laisse, avec son NI pour un Sort, qui se dissipe. Elle
 *  porte la ZdE RÉSOLUE, après `pasDeZone` pas de Surincantation, lue par une aura de garde (Dôme, Bouclier anti-flèches) au lieu de la
 *  re-déclarer. LDB 46 l.161-163. */
export function sourceDuSort(s: Jeu, spell: SortJoue, caster: Combatant, pasDeZone: number, cat: Catalogue): NonNullable<OpsCtx['sourceSpell']> {
  const zdeDiam = zdeDiameterMeters(spell, caster, pasDeZone, cat);
  return {
    spellId: spell.id, ...(castInfoIsPrayer(spell) ? {} : { ni: garanti(niSansFocalisation(spell, caster, magieDuLieu(s, caster), cat), spell.id, 'NI du Sort lancé') }), casterId: caster.id, label: spell.label,
    domaine: domaineDuLancement(caster, spell, cat),
    ...(zdeDiam != null ? { zde: { diametreM: zdeDiam, rayonM: zdeDiam / 2 } } : {}),
  };
}

/** Ce qu'un lancement fixe pour UNE passe de son Flow. */
export interface PasseDuLancer {
  /** DR du Test d'Incantation. */
  sl: number;
  /** L'issue du Test courant quand il n'est pas celui d'Incantation : celle de la cible qui s'y oppose. */
  issue?: IssueDeTest;
  /** Le jet du lancer : sa Maladresse, son Incantation Critique (`incantationCritique`). LDB 46 l.26-34 */
  maladresse?: boolean;
  critique?: boolean;
  /** DR versés à l'option du Sort. CRB 070 l.77 */
  duree: Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'>;
  overcastDurationSteps?: number;
  /** VDM 10 l.198 */
  overcastDamageSteps?: number;
  /** Le jet du lancer sur la cible : son d100 place le Projectile émis par le Flow, son DR s'oppose au Test opposé à la
   *  Compétence du lancer. LDB 46 l.104 ; ADE3 34 l.65 ; CRB 067 l.482 */
  jet?: TestResult;
  /** DR alloués à l'option du Sort. LDB 47 l.17 */
  drDOption: number;
  chosenTableRolls?: number;
  sourceSpell?: OpsCtx['sourceSpell'];
  formeChoisie?: string;
  /** L'objet de la cible que vise le sort (`ObjetVise.uid`), ou tous (`objetEnJeu`). CRB 071 l.444 */
  objetVise?: string | readonly string[];
  aire?: OpsCtx['aire'];
  /** Localisation de la touche d'un Projectile. ISS 15 l.39 */
  location?: HitLocation;
  /** L'emplacement de coque touché par un Projectile. EER 014 l.49 */
  emplacement?: string;
  /** Blessures que la touche d'un Projectile inflige à la cible. CRB 071 l.87 ; Salzenmund 56 l.71 */
  woundsDealt?: number;
  /** Centre de la zone visée. LDB 50 l.94 */
  centreDeZone?: OpsCtx['centreDeZone'];
  /** Les cases qu'elle couvre. LDB 47 l.28 */
  casesDeZone?: OpsCtx['casesDeZone'];
}

/** Le contexte d'ops d'une passe de Flow de sort : SITE UNIQUE des passes cible, lanceur, Projectile
 *  et lancer garanti. `source` porte le lancer que lit `sortsActifs` (LDB 46 l.122). Les crochets de Corruption viennent de `applyLeafOps`. */
export function ctxDuLancer(get: Get, set: SetFn, caster: Combatant, spell: SortJoue, p: PasseDuLancer): OpsCtx {
  return {
    idNeuf: get().forgerUnId, caster, auteurId: caster.id, tourDeLAuteur: tientLeTour(get().battle, caster.id), round: get().battle?.round, label: spell.label, now: get().gameTime, issue: p.issue ?? issueDeMarge(p.sl, p.maladresse), ...(p.critique ? { incantationCritique: true } : {}), drDIncantation: p.sl, drDOption: p.drDOption,
    overcastDurationSteps: jetsSurLeTableauPermis(overcastSourceOf(spell), p.overcastDurationSteps ?? 0, get().catalogue), overcastDamageSteps: p.overcastDamageSteps, chosenTableRolls: p.chosenTableRolls,
    ...(p.jet === undefined ? {} : { jet: { roll: p.jet.roll, critical: false }, jetDeLAuteur: { ...p.jet, teste: { skill: castInfo(spell).skill } } }),
    ...p.duree,
    ...(p.sourceSpell ? { sourceSpell: p.sourceSpell } : {}), sourceSpellId: spell.id, ...(spell.lancement ? { lancement: spell.lancement } : {}),
    source: sourceDuLancer(caster.id, spell, p.sl, p.drDOption),
    ...(p.formeChoisie ? { formeChoisie: p.formeChoisie } : {}), ...(p.aire ? { aire: p.aire } : {}),
    ...(spell.cibleObjet ? { objet: p.objetVise ?? [] } : {}),
    ...(p.location ? { location: p.location, origineDuCoup: 'attaque' } : {}),
    ...(p.emplacement ? { emplacement: p.emplacement } : {}),
    ...(p.woundsDealt !== undefined ? { woundsDealt: p.woundsDealt } : {}),
    ...(p.centreDeZone ? { centreDeZone: p.centreDeZone } : {}), ...(p.casesDeZone ? { casesDeZone: p.casesDeZone } : {}),
    ...campAdvantageHooks(get), ...crochetDuSol(get, set),
  };
}

/** Un lancement sans pose de Zone ne reçoit que l'option de ciblage par défaut, et le filtre de ses cibles désignées. */
export function filtreHorsPoseDuSort(spell: SortJoue) {
  return spell.target?.kind === 'count' || choixDeCiblesDuSort(spell.target).length ? filtreDeCiblesDuSort(spell.target) : undefined;
}

/** Un lancer garanti de `spell` touche-t-il d'un Projectile dès l'Incantation ? LDB 46 l.104 */
export const toucheSansJet = (spell: SortJoue): boolean => toucheParLIncantation(spell) && !agitApresSaPose(spell);

/**
 * Exécute un sous-Flow de sort EN COMBAT via l'exécuteur UNIQUE `runCombatFlow` (after-aware) puis
 * RAMÈNE ses entrées de journal pour qu'`applyCast` les place INLINE dans son `logLines` (ordre du
 * journal de sort préservé).
 *
 * Pourquoi ce détour file→drain : `runCombatFlow` est le seul exécuteur qui porte la CONTINUATION
 * `after` d'un nœud `test` enfoui — un sort à Test interne (Lot 4) suspend alors en APPENDANT une étape
 * `testDeclenche` à la cascade `cast` active, comme Critique/Maladresse de sort. Il
 * pousse son journal dans la file différée `pendingLogQueue` ; `drainPendingLog` la vide ici et rend ses
 * entrées — la file capte AUSSI les lignes des hooks profonds déclenchés par les ops du sort
 * (`onGainCondition` d'un ennemi → Mâchoires), donc elles ne sont plus orphelines.
 *
 * L'ENTITÉ PORTEUSE (`source: {kind:'spell', id}`) entre dans l'`opsCtx` ICI, une fois pour les trois
 * appelants : c'est elle que les `ActiveEffect` posés portent, et c'est d'elle que les `FlowTest`
 * authorés dans `spells.json` DÉRIVENT leur enjeu (#1262 V2 L6d) — « ce qui se joue » EST le sort. */
export function runCastFlow(get: Get, set: SetFn, target: Combatant, caster: Combatant, ecrit: Flow, opsCtx: OpsCtx): EntreeDuJournal[] {
  const flow = lierLePeche(ecrit, caster.sinPoints ?? 0) as Flow; // MDG 50 l.55
  const source = sourceDuCtx(opsCtx);
  const withSpell: OpsCtx = { ...opsCtx, ...(source ? { source } : {}) };
  // Le lancer est un geste délibéré : un effet certain sans objet sur cette cible se DIT, `applyOps` le tait.
  const certaines = certainFlowOps(flow);
  const sansObjet = reussiteSansObjet(target, certaines ?? (spellOps(flow, 'caster').length ? [] : spellOps(flow, 'target')), withSpell);
  // Aucune issue du Flow ne change la cible : ni Test ni choix à jouer.
  if (sansObjet && !certaines) return [entreeSansObjet(target, sansObjet)];
  runCombatFlow({ get, set, target, caster, label: withSpell.label ?? nomDe(caster), opsCtx: withSpell, ...(source && 'id' in source ? { freeAttack: { key: source.id } } : {}) }, flow);
  return [...(sansObjet ? [entreeSansObjet(target, sansObjet)] : []), ...drainPendingLog(get, set).map((e) => e.entree)];
}

/** L'ÉTAT DE FENÊTRE d'une touche de Projectile (#1508) — ce que l'appelant doit savoir pour décider
 *  s'il joue MAINTENANT ce qui suit la touche (le rebond d'« Attaques en chaîne ») ou s'il le laisse à
 *  la reprise. `appliquee` = la touche est close (y compris « rien à appliquer » : immunité de Domaine,
 *  DR retombé sous le NI, coup ignoré par une sauvegarde) ; les `suspendue-*` NOMMENT la fenêtre
 *  qui rendra la main (`suspendue-sauvegarde` : la sauvegarde, ou le Destin avant les Dégâts ; `suspendue-victime` : le dé
 *  du marin frappé, `victimeDuTir`), et chacune porte la touche dans SA charge. */
type IssueDeTouche = 'appliquee' | 'suspendue-sauvegarde' | 'suspendue-deviation' | 'suspendue-victime' | 'cible-absente';

/** Ce que rend l'application d'une touche : ses lignes de journal ET son état de fenêtre. */
export interface ToucheAppliquee {
  issue: IssueDeTouche;
  lignes: EntreeDuJournal[];
  /** Les Blessures que la cible reçoit de la touche close. */
  blessures: number;
  /** La touche close, sur celui qu'elle a frappé : le rebond en part. MDG 68 l.20 ; LDB 47 l.338 */
  touche?: ToucheDeProjectile;
}

/** La touche `ch`, sa Localisation de Coup Critique une fois tirée portée au DR que le Sort garde contre `cible` (`lieuDeLaTouche`).
 *  PDTC 78 l.222 */
export function aSaLocalisation(ch: ToucheDeProjectile, caster: Combatant, cible: Combatant, cat: Catalogue): ToucheDeProjectile {
  if (!ch.critLocation || ch.critLocation === 'aTirer') return ch;
  const sl = spellSLFor(ch.mres.sl, cible, ch.zoneTalentMod, cat, auDomaineDuLancement(caster, ch.spell, cat));
  return { ...ch, critLocation: lieuDeLaTouche(cible, ch.critLocation, sl, cat) };
}

/** La touche d'un Projectile magique dans le vocabulaire partagé des touches (`AttackResult`), décisions de ses fenêtres
 *  comprises : l'attaque est MAGIQUE, elle n'a pas d'arme. */
export function coupDuProjectile({ mres, critLocation, sauvegarde, destin, absorption, amorti, report }: ToucheDeProjectile, issue: NonNullable<MissileResult['issue']>): AttackResult {
  return naitreLaTouche({
    attackerRoll: mres.roll ?? 0, netSL: 0, critical: false,
    advantageTo: null, defenderDefeated: false, issue,
    ...(mres.location ? { location: mres.location } : {}),
    ...(mres.emplacement ? { emplacement: mres.emplacement } : {}),
    ...(mres.damage != null ? { damage: mres.damage } : {}),
    ...(mres.woundsLost != null ? { woundsLost: mres.woundsLost } : {}),
    ...(mres.incidents ? { incidents: mres.incidents } : {}),
    ...(mres.degatsTransferes ? { degatsTransferes: true } : {}),
    ...(sauvegarde ? { sauvegarde } : {}),
    ...(destin ? { destin } : {}),
    ...(absorption !== undefined ? { absorption } : {}),
    ...(amorti !== undefined ? { amorti } : {}),
    ...(report !== undefined ? { report } : {}),
  }, critLocation ?? 'gardee');
}

/** Les effets de la touche d'un Projectile, ses Blessures critiques jouées : ceux du Sort sur la cible, le drain du lanceur, les
 *  réactions à la perte, l'attribut de Domaine et le cœur d'un vortex. */
export function effetsDuProjectile(get: Get, set: SetFn, { touche: ch, lieu, infligees, types }: Extract<EffetDuCoup, { genre: 'projectile' }>): EntreeDuJournal[] {
  const caster = actorIn(get(), ch.casterId);
  const cible = actorIn(get(), ch.targetId);
  if (!caster || !cible) return [];
  const { spell, mres } = ch;
  const lignes: EntreeDuJournal[] = [];
  // Effets ADDITIONNELS d'un Projectile sur la cible (« Grands feux d'U'Zhul » : +2 En flammes, À
  // Terre ; « Drain » : soigne le lanceur) — lus depuis `spell.effects` (Flow éditable, feuilles
  // `on:'target'`).
  const dureeDeLaTouche = (): Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'> => {
    const { mult, bonusRounds } = overcastDurationParts(overcastSourceOf(spell), ch.overcastDurationSteps ?? 0, get().catalogue);
    return dureeDuLancer(get, caster, spell, mres.sl, mult, bonusRounds);
  };
  const jouerLesEffets = (flow: Flow): EntreeDuJournal[] => {
    // Surincantation de DURÉE sur un PROJECTILE (#1695) : la touche transporte les pas alloués
    // (`ch.overcastDurationSteps`) — la règle se relit à sa SOURCE UNIQUE (`overcastDurationParts`),
    // appliquée par `dureeDuLancer` comme dans la branche non-projectile. Sans elle, les effets
    // durables d'un Projectile (dont ses États PORTÉS) ignoraient les DR dépensés sur la Durée.
    const sl = spellSLFor(mres.sl, cible, ch.zoneTalentMod, get().catalogue, auDomaineDuLancement(caster, spell, get().catalogue));
    return runCastFlow(get, set, cible, caster, flow, ctxDuLancer(get, set, caster, spell, {
      sl, duree: dureeDeLaTouche(),
      jet: jetSubi(mres, sl, get().catalogue), overcastDurationSteps: ch.overcastDurationSteps, overcastDamageSteps: ch.overcastDamageSteps, drDOption: ch.drDOption, chosenTableRolls: ch.chosenTableRolls,
      sourceSpell: ch.sourceSpell, critique: incantationCritique(mres, spell, get().catalogue), formeChoisie: ch.formeChoisie, objetVise: ch.objetVise, location: lieu, emplacement: mres.emplacement?.id, woundsDealt: infligees,
    }));
  };
  if (spellOps(spell.effects, 'target').length) lignes.push(...jouerLesEffets(spellFlowFor(spell.effects, 'target')));
  // Les ops du lanceur que mesurent les Blessures infligées se jouent touche par touche. LDB 48 l.510, l.568 ; CRB 071 l.87
  const opsDuDrain = spellOps(spell.effects, 'caster').filter((o) => o.op === 'lifeSteal' || o.op === 'gainFocus');
  if (opsDuDrain.length) lignes.push(...applyOps(caster, opsDuDrain, { idNeuf: get().forgerUnId, caster, auteurId: caster.id, catalogue: get().catalogue, label: spell.label, woundsDealt: infligees, sourceSpellId: spell.id, source: sourceDuLancer(caster.id, spell, mres.sl) }));
  if (infligees > 0) lignes.push(...reactionsALaPerte(get, set, cible, infligees, types));
  lignes.push(...riderDesAttributs(get, set, caster, spell, cible, { issue: issueDeMarge(ch.margeSurLeNi), woundsDealt: infligees, drDIncantation: mres.sl, location: lieu, sort: () => ({ ...dureeDeLaTouche(), sourceSpellId: spell.id, ...(ch.sourceSpell ? { sourceSpell: ch.sourceSpell } : {}) }) }));
  if (ch.coeur) lignes.push(...jouerLesEffets(ch.coeur));
  return lignes;
}

/** La nouvelle Localisation d'une touche de Projectile sur `cible` est-elle due à sa naissance (`relanceLaLocalisation`) ?
 *  LDB 18 l.53, l.55 ; AA 45 l.5, l.11 ; #1595 c.6226467544. */
export function nouvelleLocalisationDuProjectile(touche: Pick<ToucheDeProjectile, 'critWound'> & { spell: Pick<SortJoue, 'localisation'> }, cible: Combatant, cat: Catalogue): Pick<ToucheDeProjectile, 'critLocation'> {
  const coup = { coupCritique: causeDuProjectile(touche), prise: true, current: cible.wounds.current };
  return { critLocation: !touche.spell.localisation && relanceLaLocalisation(cible, coup, undefined, cat) ? 'aTirer' : undefined };
}

/** Ce qui retient le Sort `spell` de `caster` d'atteindre `cible`, FILTRE UNIQUE par cible de tout lancement, Projectile
 *  ou non : la portée que seule une option non prise atteignait (`horsDePortee`, CRB 072 l.148), le contact manqué (`contactManque`, LDB 46 l.108), l'opposition remportée (`resiste`), la Prière interdite (LDB 40 l.64), l'immunité au Sort (VDM 80 l.16,
 *  VDM 80 l.53 ; ZI 35 l.27 ; RM 06 l.119-121), le NI sous la Résistance à la Magie (LDB 85 l.302 ; LDB 10 l.1022 ; LDB 46 l.24). Rend ses lignes
 *  et le modificateur de DR de la Résistance ; une cible qu'il n'atteint pas n'a ni effet ni fenêtre de Destin. #6166 */
export function atteinteDuSort(
  get: Get, caster: Combatant, spell: SpellData, cible: Combatant,
  p: { mres: Pick<CastResult, 'sl' | 'niRequired' | 'resistance'>; zoneTalentMod: number; resiste?: boolean; contactManque?: boolean; horsDePortee?: boolean },
): { atteint: boolean; lignes: EntreeDuJournal[]; drMod: number } {
  const cat = get().catalogue;
  const sans = (lignes: EntreeDuJournal[]) => ({ atteint: false, lignes, drMod: 0 });
  if (p.horsDePortee) return sans([entreeDeSansObjet(nomDe(cible), { motif: 'sortTropCourt', sort: spell.id })]);
  if (p.contactManque) return sans([entreeDeSansObjet(nomDe(cible), { motif: 'contactManque', sort: spell.id })]);
  if (p.resiste) return sans([entreeDeSansObjet(nomDe(cible), { motif: 'sortResiste', sort: spell.id })]);
  if (prayerBannedOn(cible, caster, spell, cat)) return sans([entreeDeSansObjet(nomDe(cible), { motif: 'priereInterdite', sort: spell.id })]);
  if (immuniseAuSort(cible, { famille: spell.famille, domaine: domaineDuLancement(caster, spell, cat) }, cat)) return sans([entreeDeSansObjet(nomDe(cible), { motif: 'immuniteAuxSorts', sort: spell.id })]);
  const subi = auDomaineDuLancement(caster, spell, cat);
  const drMod = spellDRModFor(cible, p.zoneTalentMod, cat, subi);
  const lignes = drMod === 0 ? [] : [entreeDEtapeDuSort({ etape: 'resistanceALaMagie', cible: { id: cible.id, nom: nomDe(cible) }, reduction: -drMod })];
  const sous = sousLeNi(p.mres, cible, p.zoneTalentMod, cat, subi);
  if (!sous) return { atteint: true, lignes, drMod };
  return sans([...lignes, entreeDeSansObjet(nomDe(cible), { motif: 'sortSousLeNi', sort: spell.id, ...sous })]);
}

/** L'attribut de Domaine du Sort `s`, qui a coûté `blessures` à sa cible, puis le cœur du vortex qui le porte ; le Projectile
 *  qu'émet le Sort porte déjà l'attribut de sa touche. VDM 63 l.301 */
export function effetsDuDomaineEtDuCoeur(get: Get, set: SetFn, s: SortSurLaCible, blessures: number): EntreeDuJournal[] {
  const caster = actorIn(get(), s.casterId);
  const cible = actorIn(get(), s.targetId);
  if (!caster || !cible) return [];
  const lignes = spellOps(s.spell.effects, 'target').some((o) => o.op === 'wounds' && o.projectile) ? [] : riderDesAttributs(get, set, caster, s.spell, cible, {
    issue: issueDeMarge(s.margeSurLeNi), woundsDealt: blessures, drDIncantation: s.sl, location: localisationTouchee(reverseRoll(s.jet.roll), cible, get().catalogue),
    sort: () => ({ ...s.duree, sourceSpellId: s.spell.id, ...(s.sourceSpell ? { sourceSpell: s.sourceSpell } : {}) }),
  });
  if (s.coeur) lignes.push(...jouerLeFlowDuSort(get, set, caster, cible, s, s.coeur));
  return lignes;
}

/** Joue `flow`, un effet du Sort `s`, sur `cible`. */
export const jouerLeFlowDuSort = (get: Get, set: SetFn, caster: Combatant, cible: Combatant, s: SortSurLaCible, flow: Flow): EntreeDuJournal[] => runCastFlow(get, set, cible, caster, flow, ctxDuLancer(get, set, caster, s.spell, {
  sl: s.sl, jet: s.jet, ...(s.issue ? { issue: s.issue } : {}), duree: s.duree, overcastDurationSteps: s.overcastDurationSteps, overcastDamageSteps: s.overcastDamageSteps, drDOption: s.drDOption,
  chosenTableRolls: s.chosenTableRolls, sourceSpell: s.sourceSpell, critique: s.critique, formeChoisie: s.formeChoisie, objetVise: s.objetVise, ...(s.aire ? { aire: s.aire } : {}),
}));

type OpDeChaine = Extract<GameOp, { op: 'chain' }>;
/** L'op `chain` du Sort, jouée par le lanceur. LDB 47 l.338 ; CRB 070 l.467 */
export const opDeChaine = (spell: Pick<SortJoue, 'effects'>): OpDeChaine | undefined => spellOps(spell.effects, 'caster').find((o): o is OpDeChaine => o.op === 'chain');

type MesuresDuRebond = Pick<RebondDeChaine, 'hopTiles' | 'initialRange' | 'ligne'>;
/** Les distances, en cases, que respecte chaque rebond : depuis la cible précédente, et depuis le lanceur (`null` : libre) ; et la
 *  ligne du lanceur à `premiere` que suit celui qui traverse. LDB 48 l.43 */
export function mesuresDuRebond(get: Get, caster: Combatant, spell: SortJoue, chaine: OpDeChaine, premiere: Combatant | undefined): MesuresDuRebond {
  const { scene, catalogue } = get();
  const echelle = echelleDe(scene);
  const longueur = chaine.enLigne ? spellRangeTiles({ ...spell, range: (spell.initiales ?? spell).range }, caster, echelle, catalogue) : null;
  return {
    ...(longueur !== null && caster.pos && premiere?.pos ? { ligne: casesDeLaZdE({ ...formeDeLigne(1, 0, echelle), longueur }, caster.pos, premiere.pos, premiere.pos.z, scene) } : {}),
    hopTiles: porteeEnCases(Math.max(0, valeurSansTirage(chaine.hopM, caster, catalogue)), echelleDe(scene)),
    initialRange: chaine.dansLaPortee ? spellRangeTiles({ ...spell, range: (spell.initiales ?? spell).range }, caster, echelleDe(scene), catalogue) : null,
  };
}

/** La cible du prochain rebond de `spell` : la plus proche de `prev`, de tout camp, ni touchée ni le lanceur, et que le dieu du
 *  lanceur ne protège pas (LDB 40 l.25-31) ; sur une ligne, la première qu'elle traverse au-delà de `prev`.
 *  À distance égale, la première dans l'ordre du combat (`attaques-en-chaine › maison`). LDB 47 l.338 ; LDB 48 l.43 ; CRB 070 l.467 */
export function prochainRebond(get: Get, caster: Combatant, prev: Combatant, touchees: readonly string[], mesures: MesuresDuRebond, spell: SortJoue): Combatant | undefined {
  const { battle, scene, gameTime, catalogue } = get();
  if (!battle || !prev.pos) return undefined;
  const { ligne } = mesures;
  const ecart = (c: Combatant): number => distanceDeCombat(scene, caster, c, catalogue);
  const surLaLigne = (c: Combatant): boolean => !ligne || (casesCouvrent(ligne, c, scene, catalogue) && ecart(c) >= ecart(prev));
  return combatantsWithinRadius(
    scene, prev.pos, prev.altitude, mesures.hopTiles, battle.combatants,
    (c) => c.id !== caster.id && !touchees.includes(c.id) && !isOutOfAction(c, catalogue) && !refusDuDetourne(get, caster, c) && surLaLigne(c)
      && (mesures.initialRange == null || ecart(c) <= mesures.initialRange)
      && !enfreint(caster, faitsDuSort(caster, [c], spell, catalogue, 'aChoisir'), gameTime, catalogue),
    (_centre, c) => distanceDeCombat(scene, prev, c, catalogue), catalogue,
  )[0];
}

/** Le Test de contact `contact` a-t-il manqué sa cible ? LDB 46 l.108 */
export const contactManque = (contact: ContactDuSort | undefined): boolean => contact?.touche === false;

/** La Localisation qu'un Test de contact donne au Projectile, `undefined` sans lui. VDM 10 l.99-101 */
export const lieuDuContact = (contact: ContactDuSort | undefined, cible: Combatant, cat: Catalogue): HitLocation | undefined =>
  contact && localisationTouchee(reverseRoll(contact.jet), cible, cat);

/** LA TOUCHE du Projectile `lancer` sur `cible` telle qu'elle voyage : la cible initiale, une cible supplémentaire de
 *  Surincantation, un maillon de rebond et ce que balaie un vortex. */
export const toucheDuLancer = (lancer: LancerDuSort, cible: Combatant, mres: ToucheDeProjectile['mres'], zoneTalentMod: number, contact?: ContactDuSort): ToucheDeProjectile => {
  const { res: _res, duree: _duree, spell, ...fixe } = lancer;
  return { ...fixe, spell: structuredClone(spell), de: lancer.casterId, targetId: cible.id, mres, zoneTalentMod, ...(contactManque(contact) ? { contactManque: true } : {}) }; // #2097
};

/** Le jet du lancer `res` au DR `sl` que subit la cible : celui auquel elle s’oppose. ADE3 34 l.65 ; CRB 067 l.482 */
export const jetSubi = (res: CastResult, sl: number, cat: Catalogue): TestResult =>
  (sl === res.sl ? castTestOf(res, cat) : bumpSL(castTestOf(res, cat), sl - res.sl, getTestPolicy(cat), cat));

/** Joue les effets que le Sort `lancer` réserve aux structures (`SpellTarget.structures`) sur chaque structure, mur ou porte que
 *  la pose franchit, les faces de son arête qui sont sur la carte comprises, et abat celles qui s'effondrent. LRCC 23 l.195-197 */
export function toucherLesStructures(get: Get, set: SetFn, caster: Combatant, { spell, res, drDOption, duree, sourceSpell }: LancerDuSort, { centre, cases }: PoseCouverte): EntreeDuJournal[] {
  const { battle, scene, catalogue: cat } = get();
  const flow = spell.target?.kind === 'area' ? spell.target.structures : undefined;
  if (!flow || !battle || !scene) return [];
  const cible = (pos: Pt): boolean => zoneCovers({ tiles: cases, altitude: centre.altitude }, { pos }, scene, cat);
  const franchies = [...battle.combatants.filter((c) => isStructure(c) && !isOutOfAction(c, cat)), ...obstaclesNus(scene, cat)]
    .filter((s) => (s.zoneTenue ? zonesEnJeu({ battle }, cat).some((z) => z.id === s.id && z.tiles.some(cible)) : (s.structureEdge ? structureFaceCells(s).filter((pos) => inMapBounds(scene.dimensions, pos)) : [s.pos!]).every(cible)));
  return franchies.flatMap((s) => {
    const lignes = runCastFlow(get, set, s, caster, flow, ctxDuLancer(get, set, caster, spell, { sl: res.sl, drDOption, duree, ...(sourceSpell ? { sourceSpell } : {}) }));
    if (s.effondree) collapseStructure(get, set, s);
    return lignes;
  });
}

/** Joue les effets que le Sort `lancer` réserve à ceux qui se tiennent entre le lanceur et sa Zone d'Effet (`SpellTarget.enChemin`), sur la
 *  largeur de celle-ci, ses `cibles` exclues. HCVM p.503 */
export function toucherEnChemin(get: Get, set: SetFn, caster: Combatant, lancer: LancerDuSort, { centre, cases }: PoseCouverte, cibles: readonly Combatant[]): EntreeDuJournal[] {
  const { battle, scene, catalogue: cat } = get(), { spell } = lancer;
  const flow = spell.target?.kind === 'area' ? spell.target.enChemin : undefined;
  if (!flow || !battle || !scene || !caster.pos) return [];
  const echelle = echelleDe(scene);
  const forme = formeDeLaZdE(spell, caster, { zone: 0, range: 0 }, echelle, cat);
  if (forme?.kind !== 'disque') return [];
  const chemin = casesDeLaZdE({ ...formeDeLigne(1, 0, echelle), largeur: 2 * forme.rayon, longueur: Math.ceil(distanceEntre(echelle, caster.pos, centre)) }, caster.pos, centre, centre.z, scene);
  return jouerSurLesCases(get, set, caster, lancer, flow, chemin, (c) => c.id !== caster.id && !cibles.some((x) => x.id === c.id) && !casesCouvrent(cases, c, scene, cat));
}

/** Joue `flow`, un effet du lancer `lancer`, sur chacun encore au combat que `cases` couvrent et que `retenu` admet. */
function jouerSurLesCases(get: Get, set: SetFn, caster: Combatant, { spell, res, drDOption, duree, sourceSpell }: LancerDuSort, flow: Flow, cases: PoseCouverte['cases'], retenu: (c: Combatant) => boolean): EntreeDuJournal[] {
  const { battle, scene, catalogue: cat } = get();
  return (battle?.combatants ?? []).filter((c) => !isStructure(c) && !isOutOfAction(c, cat) && casesCouvrent(cases, c, scene, cat) && retenu(c))
    .flatMap((c) => runCastFlow(get, set, c, caster, flow, ctxDuLancer(get, set, caster, spell, { sl: res.sl, drDOption, duree, ...(sourceSpell ? { sourceSpell } : {}) })));
}

/** Ouvre le sol entre la première des `cibles` du Sort `lancer` et chacune des autres (`SpellTarget.entreLesCibles`), et joue ses effets
 *  sur ceux qui s'y tiennent. Lustria 53 l.162 */
export function ouvrirEntreLesCibles(get: Get, set: SetFn, caster: Combatant, lancer: LancerDuSort, [premiere, ...autres]: readonly Combatant[]): EntreeDuJournal[] {
  const { target } = lancer.spell, crevasse = target?.kind === 'decor' ? target.entreLesCibles : undefined;
  if (!crevasse || !get().battle || !premiere?.pos) return [];
  const depart = premiere.pos;
  return autres.flatMap(({ pos }) => {
    const { scene } = get(), echelle = echelleDe(scene);
    const longueur = pos ? Math.ceil(distanceEntre(echelle, depart, pos)) - 1 : 0;
    if (!pos || longueur <= 0) return [];
    const cases = casesDeLaZdE({ ...formeDeLigne(1, 0, echelle), largeur: porteeEnCases(crevasse.largeurM, echelle), longueur }, depart, pos, depart.z, scene);
    const lignes = jouerSurLesCases(get, set, caster, lancer, crevasse.flow, cases, () => true);
    accorderLesSols(get, set, undefined, [solPose({ hauteurM: -crevasse.profondeurM }, cases)]);
    return lignes;
  });
}

/** L'écrit à achever `uid` porte le Sort lancé sans Incantation Imparfaite, ou il est détruit ; sans effet sur un écrit que
 *  la première des deux Imparfaites d'un même lancer a déjà détruit. VDM 74 l.27 */
export function conclureLInscription(caster: Combatant, { uid, sort }: NonNullable<PendingMiscastStep['inscription']>, reussie: boolean, a: EntreeDuJournal[], cat: Catalogue): void {
  const ecrit = caster.items?.find((i) => i.uid === uid);
  if (!ecrit) return;
  const parLEsprit = !!ecrit.etat?.esprit; // VDM 77 l.28
  if (parLEsprit && !reussie) return;
  if (!reussie) return retirerLesUnites(caster, { [uid]: 1 }, a, { entite: { kind: 'sort', id: sort.id } }, cat);
  if (parLEsprit) ecrit.sortRetenu = sort.id;
  else delete ecrit.ebauche;
  a.push(entreeDeGeste({ id: caster.id, nom: nomDe(caster) }, { verbe: 'inscrire', sort, objet: objetTenu(ecrit) }));
}

/** Le centre d'une ZdE ancrée au lanceur, à son altitude : sa case, ou celle de l'objet posé où il frappe la rune.
 *  DPG 34 l.445-453 ; LDB 85 l.437 */
export function ancreDuLanceur({ lecture }: SortJoue, { pos, altitude }: Pick<Combatant, 'pos' | 'altitude'>): PoseDeZone['centre'] | undefined {
  const ancre = lecture && 'pos' in lecture ? lecture.pos : pos;
  return ancre && { ...ancre, altitude };
}

/** Le centre de la ZdE d'un sort sans placeur, relevé AVANT que son Flow ne joue : le lanceur ou la cible qui l'ancre ; un
 *  sort ancré à un point n'en a pas ; hors combat, la place du groupe. */
export function centreDirectDeLaZone(get: Get, spell: SortJoue, caster: Combatant, ancre: Combatant | undefined): PoseDeZone['centre'] | undefined {
  if (!get().battle) return { ...get().partyPos };
  const ancrage = ancreDeLaZdE(spell);
  if (ancrage === 'caster') return ancreDuLanceur(spell, caster);
  return ancrage !== 'point' && ancre?.pos ? { ...ancre.pos, altitude: ancre.altitude } : undefined;
}

/** La pose de la ZdE du sort à son centre direct, après `paliers` pas de Surincantation de Zone. */
export function poseDirecte(get: Get, caster: Combatant, spell: SortJoue, centre: PoseDeZone['centre'] | undefined, paliers: number): PoseDeZone | undefined {
  if (!centre) return undefined;
  const forme = formeDeLaZdE(spell, caster, { zone: paliers, range: 0 }, echelleDe(get().scene), get().catalogue);
  return { centre, ...(forme ? { cases: casesDeLaZdE(forme, caseOuSeTient(get(), caster) ?? centre, centre, centre.z, get().scene), forme } : {}) };
}

/** L'aire en disque du Sort autour de `centre`, où valent ses ops `dansLAire` ; aucune hors du champ de bataille. HEPG 46 l.243 */
export function aireDuSort(get: Get, caster: Combatant, spell: SortJoue, centre: PoseDeZone['centre'] | undefined, paliers: number): AireDEffet | undefined {
  const forme = get().battle && centre && formeDeLaZdE(spell, caster, { zone: paliers, range: 0 }, echelleDe(get().scene), get().catalogue);
  return forme && forme.kind === 'disque' ? { ...centre, rayon: forme.rayon } : undefined;
}

/** Le décor `cible` dépasse-t-il la taille que `spell`, lancé à `sl` par `caster`, sait saisir ? CRB 070 l.537 */
export const decorTropGrand = ({ scene, objetsAuSol, catalogue: cat }: Jeu & CatalogueDeLaPartie, caster: Combatant, { target }: SortJoue, sl: number, cible: Combatant): boolean => {
  if (target?.kind !== 'decor' || target.tailleMax === undefined || !scene || !decorDeLaScene(scene, cible.id)) return false;
  const lot = target.encMax !== undefined ? objetsAuSol[cible.id] : undefined;
  const mesure = lot ? lot.reduce((n, i) => n + encDeLObjet(i, cat), 0) : plusGrandeDimensionM(scene, cible.id, cat);
  return mesure > valeurAuDR(lot && target.encMax !== undefined ? target.encMax : target.tailleMax, caster, { issue: issueDeMarge(sl), drDIncantation: sl }, cat);
};

/** Le reste du bâtiment que tient la structure `visee` d'un Sort qui vise un bâtiment : les murs et portes du corps d'architecture
 *  (`bodyFootCellsByZ`) dont elle est, bâtis ou nus, et ceux qui s'y trouvent. Lustria 53 l.151 */
export function resteDuBatiment({ battle, scene, catalogue: cat }: Pick<Jeu, 'scene'> & { battle: { combatants: readonly Combatant[] } | null } & CatalogueDeLaPartie, spell: SortJoue, visee: Combatant | undefined): Combatant[] {
  if (spell.target?.kind !== 'decor' || !spell.target.quoi.includes('batiment') || !battle || !scene || !visee) return [];
  const borde = (s: Combatant, cases: ReadonlySet<string> | undefined): boolean => !!cases && structureFaceCells(s).some((f) => cases.has(`${f.x},${f.y}`));
  const corps = (scene.architecture ?? []).map(bodyFootCellsByZ).filter((parZ) => borde(visee, parZ.get(visee.structureEdge?.z ?? 0)));
  return [...battle.combatants.filter((c) => !isOutOfAction(c, cat)), ...obstaclesNus(scene, cat)].filter((c) => c.id !== visee.id && corps.some((parZ) => (isStructure(c)
    ? borde(c, parZ.get(c.structureEdge?.z ?? 0))
    : !!c.pos && !!parZ.get(c.pos.z ?? 0)?.has(`${Math.round(c.pos.x)},${Math.round(c.pos.y)}`))));
}

/** Un Sort qui n'agit qu'après sa pose : sur ce que ses zones couvrent (`toucheApresSaPose`), ou à son impact différé.
 *  VDM 10 l.78 ; VDM 45 l.230 ; LDB 48 l.147 ; CRB 071 l.237 */
export const agitApresSaPose = (spell: SortJoue): boolean => !!spell.impactDiffere || toucheApresSaPose(spell.effects);

/** Pose au point `pose` la zone de l'impact différé du lancer `lancer`, visible jusqu'à lui. LDB 48 l.147-149 ; CRB 071 l.237-239 */
export function poserLImpact(get: Get, set: SetFn, caster: Combatant, lancer: LancerDuSort, paliers: number, pose: PoseDeZone['centre'] | undefined, logLines: EntreeDuJournal[]): void {
  const { spell, res } = lancer;
  const { battle, scene } = get();
  const { forme } = zoneDuLancer(get, caster, lancer, paliers);
  if (!battle || !pose || !spell.impactDiffere || !forme) {
    logLines.push(entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansPlace' }));
    return;
  }
  const { altitude, ...centre } = pose;
  const zone: BattleZone = {
    id: get().forgerUnId('zone'), label: spell.label, tiles: casesDeLaZdE(forme, centre, centre, centre.z, scene), ...(altitude ? { altitude } : {}), duration: { scale: 'rounds', left: spell.impactDiffere.rounds + 1 },
    casterId: caster.id, drDIncantation: res.sl, source: sourceDuLancer(caster.id, spell, res.sl),
    impact: structuredClone({ centre, forme, lancer }), // #2097
  };
  set({ battle: { ...battle, zones: [...(battle.zones ?? []), zone] } });
  logLines.push(entreeDeZone(zone, 'posee', get().gameTime));
}

/** Invoque les vortex du lancer `lancer` (op `zone` à `vortex`), au rayon de sa Zone d'Effet surincantée de `paliers` pas : au
 *  contact du lanceur, à la direction qu'il choisit (`invoquerLesVortex`), ou au `centre` visé (`vortex.auPoint`).
 *  VDM 10 l.78 ; HEPG 42 l.225 */
export function poserLesVortex(get: Get, set: SetFn, caster: Combatant, lancer: LancerDuSort, paliers: number, centre: PoseDeZone['centre'] | undefined, logLines: EntreeDuJournal[]): void {
  const { spell, res } = lancer;
  const { battle, scene } = get();
  const { pz, forme } = zoneDuLancer(get, caster, lancer, paliers);
  const depart = pz?.vortex?.auPoint ? centre : caster.pos && { ...caster.pos, altitude: caster.altitude };
  if (!battle || !depart || !pz?.vortex || forme?.kind !== 'disque') {
    logLines.push(entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansPlace' }));
    return;
  }
  const tiles = pz.vortex.auPoint ? clampZoneTiles(discTiles(depart, forme.rayon, depart.z, echelleDe(scene)), scene?.dimensions) : [];
  const zone = zoneDeLOp(get, caster, pz, spell.label, { tiles, altitude: depart.altitude }, depart, dureeDeLaZone(spell, lancer.duree), { drDIncantation: res.sl, drDOption: lancer.drDOption }, sourceDuLancer(caster.id, spell, res.sl), spell.domain?.id);
  logLines.push(...invoquerLesVortex(get, set, caster, zone, {
    centre: { ...depart }, rayon: forme.rayon, deplaceAu: battle.round - (pz.vortex.auPoint ? 1 : 0), mouvement: pz.vortex,
    ...(pz.vortex.dirige?.pendantRounds === undefined ? {} : { libreAu: battle.round + valeurSansTirage(pz.vortex.dirige.pendantRounds, caster, get().catalogue) }),
    lancer: structuredClone(pz.vortex.duration ? { ...lancer, duree: dureeDuLancer(get, caster, { ...spell, duration: pz.vortex.duration }, res.sl) } : lancer), // #2097
    ...(spell.duration?.kind === 'instant' ? { ephemere: true } : {}),
  }));
}
