/**
 * LES GESTES DE L'IA (#5042) — chaque offre que la barre du joueur ouvre à l'actif (`offresDeLActif`), classée par une table
 * totale (`CLASSEMENT`), notée à l'échelle de la décision (`DecisionDeLIA.peser`), et la meilleure jouée (`gesteVoulu`).
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ActionId } from '../data';
import type { ModeDeTouche } from '../data/schemas/grammaire/valeurs/combat';
import { gainDeLaCompetence } from '../engine/skillCombatApps';
import { surFichesFigees } from '../engine/fichesFigees';
import { memoParIdentite } from '../lib/memoParIdentite';
import { flowPorteUneOp, spellEffectOps } from '../engine/flowCore';
import { armeADesarmer, armeDeLaParadeOuDeLaMain } from '../engine/combat';
import { combatValue } from '../engine/modeDeCombat';
import { armeLeModeDeTouche, distraireDe } from '../engine/combatFeatures/dispatch';
import { canTakeAction } from '../engine/porteeDUnTest';
import { recoveredStacks, stacks } from '../engine/pionsDEtat';
import { hasCondition, poseDeterminationCanceller } from '../engine/conditions';
import { isOutOfAction, pionsQuiBlessent, regleDeLaPose, retirerLEtat, releaseConditionLocks } from '../engine/poseDesEtats';
import { consommableDe, usageConsommeLObjet } from '../engine/consumables';
import { attaqueDeCle, selfManeuversOf, type ManoeuvreComposee } from '../engine/creatureAttacks';
import { etatsDuModeDeTouche } from '../engine/critical';
import { elanDe, poserLElan, regleDElanJoue } from '../engine/elan';
import { estDistrait } from '../engine/effetsActifs';
import { meleeReachTiles } from '../engine/engagement';
import { effectiveMovement } from '../engine/encumbrance';
import { sizeGap } from '../engine/size';
import { actesDeSoinOfferts, cappedHealAmount, healWoundsDelta, pionsRetiresParSoins, soinSansTest } from '../engine/healing';
import { munitionQuiManque } from '../engine/items/munitions';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { opSansObjet } from '../engine/ops/sansObjet';
import { ignorerLIvresse } from '../engine/drunkenness';
import { opIsDamage, opIsHostileControl } from '../engine/polariteDesOps';
import { maxBy } from '../engine/pick';
import { PSY } from '../engine/psych/registry';
import { isFrenzied, sousPeur, spendResolveForPsychImmunity } from '../engine/psychology';
import { campOf, effectivelyHostile } from '../engine/relations';
import { testValue, type TestDesigne } from '../engine/skills';
import { suffocationTick } from '../engine/suffocation';
import { effetsAgissants } from '../engine/suspension';
import { traitsPortes } from '../engine/talentsPossedes';
import { cibleDe } from '../engine/tests';
import { probabiliteDeReussite } from '../engine/probabilitesDeTest';
import { receiveMedicalAid } from '../engine/evolutionDesTraumas';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Weapon } from '../engine/types';
import { garanti } from '../lib/garanti';
import { offresDeLActif, type Offre } from './verbesDeLaBarre';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import { jetDeLEtape } from './jetDeLEtape';
import { resolveRecoverTest } from './combat/recover';
import { DR_DU_DESARMEMENT } from './combat/hitModifiers';
import { adversairesEngages } from './combat/surnombre';
import { renversementAPrendre, spendableAdvantage } from './combat/advantagePool';
import { groupAdvantage } from '../engine/advantagePool';
import { adversairesDuCoup, etatsDuCoupTordu, meilleurEtat, testDuCoup } from './combat/coupsDAvantage';
import { bestAdjacentReachable, casesDuMouvement } from './combat/deplacement';
import { aUneActionADonner, etapeDeFrenesie } from './combat/etapes';
import { buildAiInput, contexteDesCoups } from './combat/vueIA';
import { crowdEligible } from './combat/arme';
import { immuniseALaPeurDe } from './combat/psychologie';
import { conduiteAuChoixDuJoueur } from './combat/gratuites';
import {
  adversairesADesarmer,
  adversairesAIntimider,
  alliesDuRang,
  battementFoes,
  battementRemoval,
  distraireFoes,
  meilleurTestDuDistraire,
} from './battement';
import {
  animauxADresser,
  animauxAInfluencer,
  ciblesGagnees,
  dressageContre,
  sensiblesACharmer,
  bestDefenseMode,
  valeurDeSaDefense,
  ciblesDeManoeuvre,
  refusDeCibleDeManoeuvre,
  roundsDeLaFumee,
} from './combatManeuvers';
import { avantageDebite, availableAttacks, frappesDArmeDuTour, gratuitesRestantes, type AttackOption } from './effetsDeManoeuvre';
import { armeDeChoc } from './conduiteDeCoque';
import type { IdDIntimidation, IdDuCoupDAvantage } from './designations';
import { tourEnCoursDe, type BattleState } from './etatDeBataille';
import { approcheDe, frappeDeLAction } from './frappeDeLaDecision';
import { voileDuLieu } from './meteoDuLieu';
import { adversairesDe, degatsDeLaFrappe, frappeEsperee } from './monde/ai/frappe';
import { chooseEnemyAction, decisionNotee } from './monde/ai';
import { nouveauMemoDeLaDecision, type EnemyAction, type EnemyTurnInput } from './monde/ai/contrat';
import { bestAttackEV, harmOfOps, issuesDeLaManoeuvre, malDeLaFumee, opValue } from './monde/aiSpellValue';
import { cloneSousLesOps, FRIENDLY_FIRE_AVERSION, poidsDuMal, HORIZON_DE_BENEFICE, soinPerdu } from './monde/pesees';
import { prixALaReserve, valeurDUnAvantage, valeurDeLaManoeuvre } from './monde/valeurDUneManoeuvre';
import { chanceDeLOppose, chanceDuTest, drsMedians } from './monde/chanceDuTest';
import { hitProbability } from './monde/chanceDeToucher';
import { inBattleId, porteurParId } from './monde/combatants';
import { alliesAEncourager, gainAuCalme, teamCommandTargets } from './monde/commandTeam';
import { auContact, distanceDeContact } from './monde/footprint';
import { distanceDeCombat } from './monde/lineOfSight';
import { vehiculeDeBord } from './monde/shipPostes';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { echelleDe } from '../geometry/grid';
import { mountOf, mouvementDonne } from './mount';
import { cibleImposee } from './refusDuTour';
import { parametresDuSoin, remedeDuSoin, soinAEngager } from './acteDeSoin';
import { porteurDeLObjet } from './monde/carrier';
import { aiDriven } from './netOwnership';
import type { SoinPret } from './pendings/soin';
import { estSoignable, estUneOuverture, objetsAEngager, ouvertureDuSoin, refusDuModeDuSoin, soinOuvert, soinSousLActe, soinSousLaFourniture } from './soin';
import { chancesDuJet } from './soldeDuJet';
import { effectSourcesOf } from './triggeredEffects';
import { maneuverEffects } from './declenchement';
import { opsDeLUsage, sourceDeLUsage } from './verdictDeConsommation';
import { ciblesDeLaVisee } from './visee';
import {
  approvisionner,
  armeDeMelee,
  basculerLaVisiere,
  calmerLaMonture,
  chanceDuSien,
  depenserLaDetermination,
  dirigerLaMonture,
  dissiper,
  type Evaluation,
  gainDuClone,
  libererLArme,
  marcheEtAgit,
  marcherVersLArme,
  mettrePiedATerre,
  type MomentDeLIA,
  noteApres,
  noteDe,
  type Plateau,
  preterLeBouclier,
  reprendreLArme,
  sansElan,
  type ValeurDuGeste,
} from './materielDeLIA';
import { COND } from '../engine/etatsNommes';

const CALME: TestDesigne = { skill: { id: 'calme' } };
/** `decision` : la lecture qui la joue déjà ; `horsDeLIA` : pourquoi l'IA ne la joue pas. */
type Classement = ValeurDuGeste | { decision: string } | { horsDeLIA: string };

/** Le geste retenu : sa clé (`TourEnCours.gestesJoues`), ce qu'il prend, son jeu par les verbes du joueur. */
export interface GesteRetenu { cle: string; actionId: string; economie: Offre['economie']; cibleId?: string; jouer: (a: ActionsDuNoyau) => void }

/** Les ops que les talents et objets de l'acteur jouent au déclencheur `trigger`. */
const opsAuDeclencheur = (x: Plateau, trigger: string): GameOp[] =>
  effectSourcesOf(x.moi, objetDuNarratif(x.s.campaignNarratif, x.cat), undefined, x.cat).flatMap(({ effects }) => effects.filter((e) => e.trigger === trigger).flatMap((e) => spellEffectOps(e.flow)));
/** `c`, l'élan qu'il peut dépenser en main, celui de la réserve de son camp compris. LDB 14 l.213 ; AA 86 l.17 */
const deSaReserve = (x: Plateau, c: Combatant): Combatant => { const porteur = structuredClone(c); poserLElan(porteur, spendableAdvantage(x.battle, c)); return porteur; };

// ── La Frénésie et la manœuvre sur soi gratuite ───────────────────────────────────────────────────────────────

/** Les Blessures espérées de `frenetique`, entré en Frénésie à la place de l'Action décidée `b` ou avant elle
 *  (`actionPrise`), et la cible que la Frénésie lui impose ; `null` : `b` n'est ni une frappe ni une approche hors fuite,
 *  ou la Frénésie n'a pas de cible. LDB 21 l.33 ; LDB 15 l.35 */
function frappeDeLaFrenesie({ get, input, decision: { action: b } }: MomentDeLIA, frenetique: Combatant, actionPrise: boolean): { cible: Combatant; frappe: number } | null {
  if (b.kind !== 'melee' && b.kind !== 'tir' && (b.kind !== 'deplacement' || b.fuite)) return null;
  const { scene, catalogue: cat } = get();
  const cible = cibleImposee(get(), () => voileDuLieu(get(), frenetique), frenetique, cat);
  if (!cible) return null;
  const battle: BattleState = { ...get().battle!, acted: actionPrise };
  const apres: EnemyTurnInput = { ...input, enemy: frenetique, cibleImposee: cible, sansAction: actionPrise, memoDeLaDecision: nouveauMemoDeLaDecision() };
  const contact = distanceDeContact(scene, frenetique, cible, cat) <= meleeReachTiles(frenetique.weapons, echelleDe(scene));
  const action: EnemyAction = contact ? { kind: 'melee', targetId: cible.id } : chooseEnemyAction(apres);
  return { cible, frappe: frappesDArmeDuTour(battle, frenetique, cat).reduce((total, { gratuite }) => total + frappeDeLAction(get, battle, apres, action, gratuite), 0) };
}

/** LDB 21 l.31-35 */
const entrerEnFrenesie: ValeurDuGeste = (x) => {
  const etape = etapeDeFrenesie(x.get, x.moi);
  if (!etape?.teste || 'puissance' in etape.teste) return [];
  const frenetique: Combatant = { ...x.moi, psychState: [...(x.moi.psychState ?? []), { type: PSY.frenesie }] };
  const furieux = frappeDeLaFrenesie(x, frenetique, true);
  if (!furieux) return [];
  const chance = chancesDuJet(x.s, { ...jetDeLEtape(etape), teste: etape.teste }, cibleDe(etape));
  const frappe = frappeDeLAction(x.get, x.battle, x.input, x.decision.action);
  const approche = x.coup(x.moi, furieux.cible);
  // La décision frappe : frappe contre frappe. Elle approche : approche contre approche, le Test raté laissant la marche.
  const valeur = frappe > 0
    ? chance * furieux.frappe
    : chance * Math.max(furieux.frappe, bestAttackEV(frenetique, furieux.cible, x.cat)) + (1 - chance) * approche;
  // La place que gagne la marche décidée, la marche d'après le Test la gagne aussi.
  const marchee = frappe || approche;
  const place = x.decision.action.kind === 'deplacement'
    ? Math.max(0, noteDe(x.decision, x.moi, x.foe, x.cat) - x.decision.peser(furieux.cible, marchee, () => marchee)) : 0;
  return [{ cible: furieux.cible, valeur, blessures: () => valeur, utilite: place }];
};

/** La frappe espérée, le prix payé et les ops subies par un clone, chaque issue à sa chance, moins celle de la décision,
 *  et ce que la manœuvre vaut elle-même. Qui conduit un véhicule lancé tient le cap d'abord. LDB 85 l.282 ; SWC 05 l.103 ; #7491 */
const manoeuvrerSurSoi: ValeurDuGeste = (x, { args }) => {
  const { get, moi, input, decision, battle, cat, s } = x;
  const def = selfManeuversOf(moi, cat).find((m) => m.id === args.maneuverId);
  if (!def || !input.manoeuvresSurSoiOffertes.includes(def.id) || gratuitesRestantes(moi, { def }, cat) <= 0) return [];
  if (maneuverEffects(def).some((e) => flowPorteUneOp(e.flow, (o) => o.op === 'avancerLaCoque'))) return [{ valeur: Number.EPSILON, urgent: true }];
  const reste = x.ops.elan - garanti(avantageDebite(battle, moi, def), def.id, 'prix de la manœuvre offerte');
  const restant: EnemyTurnInput = def.movement ? { ...input, movement: 0 } : input;
  let frappe = 0;
  let frenetique = false;
  for (const { poids, ops } of issuesDeLaManoeuvre(def, moi, moi, reste, cat, { combatants: battle.combatants, scene: s.scene, lieu: input.lieu })) {
    const clone = cloneSousLesOps(moi, ops.map((o) => o.op), { kind: 'manoeuvre', id: def.id }, cat);
    poserLElan(clone, reste);
    if (isFrenzied(clone) && !isFrenzied(moi)) {
      const furieux = frappeDeLaFrenesie({ ...x, input: restant }, clone, false);
      if (!furieux) return [];
      frenetique = true;
      frappe += poids * furieux.frappe;
      continue;
    }
    const apres: EnemyTurnInput = { ...restant, enemy: clone, memoDeLaDecision: nouveauMemoDeLaDecision() };
    frappe += poids * frappeDeLAction(get, def.movement ? { ...battle, ...mouvementDonne(s.scene, battle, moi, cat) } : battle, apres, chooseEnemyAction(apres));
  }
  const gain = frappe - frappeDeLAction(get, battle, input, decision.action);
  if (gain < 0) return [];
  const propre = valeurDeLaManoeuvre(def, moi, [moi], { ...x.ops, arrivee: input.arriveesDesManoeuvres?.[def.id] });
  return [{ valeur: gain + Math.max(frenetique ? Number.EPSILON : 0, propre) }];
};

// ── Le soin ───────────────────────────────────────────────────────────────────────────────────────────────────

/** Les soins que l'acteur peut mener au bout sur `patient` : chaque acte que la fenêtre offre (`refusDuModeDuSoin`), l'objet
 *  dont il vit engagé (`soinAEngager`), pris à un combattant que l'IA conduit. */
function soinsJouables({ s, moi }: Plateau, patient: Combatant): SoinPret[] {
  const ouverture = ouvertureDuSoin(s, moi, patient);
  if (!estUneOuverture(ouverture)) return [];
  const ouvert = soinOuvert(s, moi, patient, ouverture);
  return actesDeSoinOfferts(s.catalogue).flatMap((mode): SoinPret[] => {
    if (mode !== ouvert.mode && refusDuModeDuSoin(s, ouvert, mode)) return [];
    const soin = mode === ouvert.mode ? ouvert : soinSousLActe(s, ouvert, mode);
    if (!soinAEngager(soin)) return [soin];
    return objetsAEngager(s, soin).filter((uid) => aiDriven(s, garanti(porteurParId(s, porteurDeLObjet(s, uid) ?? ''), uid, 'porteur de l’objet engagé')))
      .map((uid) => soinSousLaFourniture(s, soin, uid));
  });
}

/** Ce que rend à `patient` le soin `soin` de l'acteur, à la chance de son Test : les Blessures, plafonnées, et la force
 *  d'attaque de qui se relève ; les pions d'État retirés ; ce que l'Aide Médicale lève. LDB 09 l.260-262 ; LDB 16 l.76 ;
 *  LDB 18 l.306-309 */
function valeurDuSoin(x: Plateau, patient: Combatant, soin: SoinPret): number {
  const { s, moi, cat } = x;
  const remede = remedeDuSoin(s, soin);
  if (remede) return valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'victime', flow: remede.flow }] }, moi, [patient], x.ops);
  const { drDOption: dr } = drsMedians(cat);
  const chance = soinSansTest(soin.test, cat, null, soin.mode) ? 1 : probabiliteDeReussite(cibleDe(soin.ligne), undefined, cat);
  const etat = entreeDe('etats', soin.mode, cat);
  if (etat?.retireParSoins) {
    return chance * opValue({ op: 'removeCondition', id: { id: etat.id }, value: pionsRetiresParSoins(etat.retireParSoins, dr, stacks(patient, etat.id, cat), true, parametresDuSoin(s, soin), cat, soin.intBonus) }, moi, patient, x.ops);
  }
  if (soin.mode === 'aideMedicale') return chance * gainDuClone(x, patient, HORIZON_DE_BENEFICE, (c) => { receiveMedicalAid(c); releaseConditionLocks(c, 'medicalAid', cat); });
  if (soin.mode !== 'blessures') return 0;
  const rendues = Math.max(0, cappedHealAmount(patient, healWoundsDelta(soin.intBonus, dr, true, soin.test), cat));
  return chance * (rendues + (rendues > 0 && patient.wounds.current <= 0 ? HORIZON_DE_BENEFICE * bestAttackEV(patient, x.foe, cat) : 0));
}

const siens = (x: Plateau): Combatant[] => x.battle.combatants.filter((c) => campOf(c) === campOf(x.moi) && !c.dead && !c.exitReason);

/** Un autre des siens a son tour et de quoi agir : le sursis d'un Round lui profite. */
const unDesSiensAgit = (x: Plateau): boolean => siens(x).some((c) => c.id !== x.moi.id && x.battle.order.includes(c.id) && !isOutOfAction(c, x.cat) && canTakeAction(c, x.cat));

const soigner: ValeurDuGeste = (x) => siens(x)
  .filter((c) => c.id === x.moi.id || auContact(x.s.scene, x.moi, c, x.cat))
  .flatMap((c) => soinsJouables(x, c).map((soin) => ({ valeur: valeurDuSoin(x, c, soin), cible: c, clic: c, soin })));

/** La marche jusqu'au contact d'un allié à soigner : elle engage l'Action du soin qui la suit. */
const marcherVersLeBlesse: ValeurDuGeste = (x) => {
  const { s, battle, moi, cat } = x;
  if (!s.scene || !marcheEtAgit(x, 'soins')) return [];
  const blesses = siens(x).filter((c) => c.pos && c.id !== moi.id && !auContact(s.scene, moi, c, cat) && estSoignable(s, moi, c));
  if (!blesses.length) return [];
  const corps = mountOf(battle, moi) ?? moi;
  const cases = casesDuMouvement(s.scene, battle, corps, cat);
  return blesses.flatMap((c): Evaluation[] => {
    const valeur = Math.max(0, ...soinsJouables(x, c).map((soin) => valeurDuSoin(x, c, soin)));
    const vers = valeur > 0 && bestAdjacentReachable(cases, s.scene, corps, c, cat);
    return vers ? [{ valeur, cible: c, marche: true, economie: 'action', geste: { verbe: 'cliquerLaCase', args: [vers, undefined, { confirm: true }] } }] : [];
  });
};

/** Les ops de l'usage à la réussite de ses Tests, moins le soin qu'une dose perdrait et le mal de toutes ses issues, celui
 *  qu'une op diffère compté au seul camp du groupe, qui vit après le combat ; celles qui ne chiffrent rien valent ce
 *  qu'elles ajoutent à la note de la décision. LDB 13 l.106 ; #7545 */
const utiliserLObjet: ValeurDuGeste = (x, { args: { itemUid, usage } }) => {
  const { s, moi, cat, get, input } = x;
  const resoudre = objetDuNarratif(s.campaignNarratif, cat);
  const item = garanti(moi.items?.find((i) => i.uid === itemUid), itemUid, 'consommable offert');
  const flow = consommableDe(item, resoudre, cat, usage);
  const ops = flow && opsDeLUsage(s, moi, flow, 'reussite');
  const toutes = flow && opsDeLUsage(s, moi, flow, 'toutes');
  if (!ops || !toutes) return [];
  const notees = ops.filter((o) => !opIsDamage(o) && !opIsHostileControl(o, cat)).map((op) => ({ op, valeur: opValue(op, moi, moi, { ...x.ops, refEnemy: adversairesDe(input)[0] ?? null }) }));
  const subies = campOf(moi) === 'groupe' ? toutes.flatMap((op) => (op.op === 'delayed' ? op.ops : [op])) : toutes;
  const gache = usageConsommeLObjet(item, resoudre, cat) ? soinPerdu(ops, moi, cat) : 0;
  const direct = notees.reduce((n, { valeur }) => n + valeur, 0) - gache - harmOfOps(moi, moi, subies, cat, input.lieu);
  const muettes = notees.flatMap(({ op, valeur }) => (valeur === 0 ? [op] : []));
  if (!muettes.length) return [{ valeur: direct }];
  return [{ valeur: direct, utilite: decisionNotee(buildAiInput(cloneSousLesOps(moi, muettes, sourceDeLUsage(item, usage, cat), cat), get)).utilite - x.decision.utilite }];
};

/** Ce que perd `c` à devenir `apres` : ses Blessures, et sa force d'attaque s'il en tombe. */
const pertesDe = (x: Plateau, c: Combatant, apres: Combatant): number =>
  c.wounds.current - apres.wounds.current + (apres.wounds.current > 0 ? 0 : HORIZON_DE_BENEFICE * x.coup(c, x.foe));

/** Ce que coûtent à `c`, sur l'horizon, les Rounds d'un État de `pions` pions (`pertesDe`). LDB 16 l.84 ; LDB 85 l.174 */
function coutDeLEtat(x: Plateau, c: Combatant, etat: string, pions: number): number {
  const ops = (entreeDe('etats', etat, x.cat)?.effects ?? []).filter((e) => e.trigger === 'onRoundEnd').flatMap((e) => spellEffectOps(e.flow)).filter(opIsDamage);
  const blessent = Math.min(pions, pionsQuiBlessent(c, etat, x.cat));
  if (!ops.length || blessent <= 0) return 0;
  let clone = c;
  for (let round = 0; round < HORIZON_DE_BENEFICE && clone.wounds.current > 0; round++) clone = cloneSousLesOps(clone, ops, { kind: 'etat', id: etat }, x.cat, { stacks: blessent });
  return pertesDe(x, c, clone);
}

/** L'État que l'Action retire par son Test : ce que ses pions retirés ne coûtent plus (`coutDeLEtat`), et ce que la décision y
 *  gagne. LDB 16 l.66, l.84 ; ZI 13 l.51 */
const seRemettre: ValeurDuGeste = (x, { def: { rule, autrement } }) => {
  const { moi, battle, cat } = x;
  const etat = garanti(rule?.id, 'seRemettre', 'État de l’action');
  const rt = garanti(resolveRecoverTest(moi, etat, battle, cat, autrement), etat, 'Test de récupération offert');
  const entrave = rt.opposition && (rt.opposition.value ?? testValue(garanti(inBattleId(battle, rt.opposition.jet.porteur), etat, 'source de l’entrave'), rt.opposition.jet.teste, undefined, cat));
  const chance = entrave === undefined ? chanceDuTest({ ...rt.teste, drRequis: rt.requireSL }, moi, moi, rt.difficulty, cat) : chanceDeLOppose(testValue(moi, rt.teste, undefined, cat), entrave);
  const pions = stacks(moi, etat, cat);
  const retires = recoveredStacks(drsMedians(cat).drDOption, pions, true, entreeDe('etats', etat, cat)?.recover?.parDR);
  const libre = noteApres(x, (_, clone) => { retirerLEtat(clone, etat, retires, cat); }) - noteDe(x.decision, moi, x.foe, cat);
  const epargne = coutDeLEtat(x, moi, etat, pions) - coutDeLEtat(x, moi, etat, pions - retires);
  return [{ valeur: chance * epargne, utilite: chance * libre, ...(epargne > 0 ? { urgent: true } : {}) }];
};

/** Debout pour l'horizon, hors du passage qui le tient couché (`prendreSaPosture`). LDB 16 l.35, l.39 ; LSS 38 l.15, l.25 */
const seRelever: ValeurDuGeste = (x) => (regleDeLaPose(x.moi.conditions.find((c) => c.id === COND.aTerre), x.cat)?.passage ? []
  : [{ valeur: gainDuClone(x, x.moi, HORIZON_DE_BENEFICE, (c) => { retirerLEtat(c, COND.aTerre, 'tous', x.cat); }) }]);

/** Ce que coûterait à la cible son Round de suffocation (`pertesDe`). MDG 82 l.19 ; LDB 18 l.344 */
const asperger: ValeurDuGeste = (x, { args: { targetId } }) => {
  const cible = garanti(inBattleId(x.battle, targetId), 'aspersion', 'cible offerte');
  const etouffe = structuredClone(cible);
  suffocationTick(etouffe, x.cat);
  return [{ cible, valeur: pertesDe(x, cible, etouffe) }];
};

// ── Les gestes de l'élan et du commandement ───────────────────────────────────────────────────────────────────

/** Un pas d'élan de plus à l'acteur, le Round qu'il dure au moins. LDB 09 l.108, l.219 */
const gainDUnPas = memoParIdentite((x: Plateau): number => gainDuClone(x, x.moi, 1, (c) => poserLElan(c, elanDe(c) + 1)));

/** Ce que l'acteur perd à ne garder que tel élan, mesuré une fois par plateau et par élan gardé. */
const gainAGarder = memoParIdentite((x: Plateau) => {
  const gains = new Map<number, number>();
  return (garde: number): number => gains.get(garde) ?? garanti(gains.set(garde, gainDuClone(x, x.moi, 1, (c) => poserLElan(c, garde))).get(garde), x.moi.id, 'élan gardé mesuré');
});

const gagnerLAvantage: ValeurDuGeste = (x, { args: { skillId } }) => (skillId === undefined ? [] : [{
  valeur: chanceDuSien(x, { skill: { id: skillId } }) * gainDUnPas(x) * gainDeLaCompetence(drsMedians(x.cat).drDOption, x.cat),
}]);

/** Ce que gagnent `allies` et ce que perd l'acteur quand son élan leur passe. CRB 021 l.228 ; CRB 037 l.29 ; LDB 09 l.128 */
function donDElan(x: Plateau, allies: readonly Combatant[], donne: number, garde: number): number {
  const recu = allies.reduce((n, a) => n + gainDuClone(x, a, 1, (c) => poserLElan(c, elanDe(c) + donne)), 0);
  return recu + gainAGarder(x)(garde);
}

const transmettreLeMomentum: ValeurDuGeste = (x, { args }) => {
  const allie = inBattleId(x.battle, args.targetId);
  if (!allie) return [];
  const chance = chanceDuSien(x, { skill: { id: 'commandement' } });
  const donne = regleDElanJoue('commandementDuLDB', x.cat) ? Math.min(x.ops.elan, 1 + drsMedians(x.cat).drDOption) : x.ops.elan;
  return [{ cible: allie, valeur: chance * donDElan(x, [allie], donne, x.ops.elan - donne) }];
};

const transmettreAuRang: ValeurDuGeste = (x) => [{ valeur: donDElan(x, alliesDuRang(x.s.scene, x.battle, x.moi, x.cat), x.ops.elan, 0) }];

/** L'équipe tire à la valeur de son commandant. AA 86 l.29-35 */
const dirigerLEquipe: ValeurDuGeste = (x) => {
  const sienne = combatValue(x.moi, 'distance', undefined, x.cat);
  const gain = teamCommandTargets(x.s.scene, x.moi, x.battle.combatants, x.cat).reduce((n, chef) => {
    const valeur = combatValue(chef, 'distance', chef.weapons.find((w) => w.uid === chef.mannedPoste?.item.uid), x.cat);
    return n + x.coup(chef, x.foe) * Math.max(0, sienne - valeur) / Math.max(1, valeur);
  }, 0);
  return [{ valeur: chanceDuSien(x, { skill: { id: 'commandement' } }) * gain }];
};

/** L'allié que sa Peur tient, ou que son État brise, rendu au combat. LDB 09 l.124-126 ; CRB 037 l.27 */
const encourager: ValeurDuGeste = (x, { args, geste }) => {
  const allie = inBattleId(x.battle, args.targetId);
  if (!allie) return [];
  const rendu = (): number => chanceDuSien(x, { skill: { id: 'commandement' } }) * Math.max(1, x.coup(allie, x.foe)) * HORIZON_DE_BENEFICE;
  if (!regleDElanJoue('commandementDuLDB', x.cat)) {
    const etat = geste?.args[1];
    if (typeof etat !== 'string' || !alliesAEncourager(x.s.scene, x.moi, x.battle.combatants, etat, x.cat).includes(allie)) return [];
    return [{ cible: allie, valeur: rendu() / Math.max(1, stacks(allie, etat, x.cat)) }];
  }
  const craint = (allie.psychState ?? []).some(sousPeur) && !effetsAgissants(allie).some((e) => e.testModContexte === 'psych');
  return craint ? [{ cible: allie, valeur: rendu() * gainAuCalme(allie, x.cat) }] : [];
};

// ── Les gestes contre un adversaire ───────────────────────────────────────────────────────────────────────────

const battre: ValeurDuGeste = (x) => {
  const arme = armeDeMelee(x.moi);
  if (!arme) return [];
  const retire = battementRemoval(drsMedians(x.cat).drDOption, x.cat);
  return battementFoes(x.moi, x.battle, x.cat).filter((c) => spendableAdvantage(x.battle, c) > 0).map((c) => ({
    cible: c, geste: { verbe: 'faireUnBattement', args: [c.id] },
    valeur: hitProbability(x.moi, c, arme, { kind: 'melee' }, x.cat) * -gainDuClone(x, deSaReserve(x, c), HORIZON_DE_BENEFICE, sansElan(retire)),
  }));
};

/** Le coup `id` payé à la réserve, sur chacun de ceux qu'il vise : ce que `gagner` ôte à l'adversaire à la chance du Test opposé, moins
 *  l'Avantage qu'il prend à le perdre et le prix. AA 84 l.33-34 */
const coupPaye = (id: IdDuCoupDAvantage, gagner: (x: Plateau, cible: Combatant) => number): ValeurDuGeste => (x, { def }) => {
  const test = testDuCoup(id);
  const prix = prixALaReserve(x.moi, x.foe, garanti(def.coutEnAvantage, id, 'coût en Avantage'), spendableAdvantage(x.battle, x.moi), x.cat);
  return adversairesDuCoup(id, x.moi, x.battle.combatants, x.cat).map((c) => {
    const chance = chanceDeLOppose(testValue(x.moi, test, undefined, x.cat), testValue(c, test, undefined, x.cat));
    return { cible: c, geste: { verbe: 'tenterUnCoup', args: [id, c.id] }, valeur: chance * gagner(x, c) - (1 - chance) * valeurDUnAvantage(c, x.moi, x.cat) - prix };
  });
};

/** AA 84 l.33 */
const battreDeForce = coupPaye('battre', (x, c) => (spendableAdvantage(x.battle, c) > 0 ? valeurDUnAvantage(c, x.moi, x.cat) : 0) + Math.max(0, harmOfOps(x.moi, c, [{ op: 'condition', id: { id: COND.aTerre } }], x.cat, x.input.lieu)));

/** AA 84 l.34 */
const coupTordu = coupPaye('coup-tordu', (x, c) => valeurDUnAvantage(x.moi, x.foe, x.cat) + (meilleurEtat(x.moi, c, etatsDuCoupTordu(x.battle, x.moi, c, x.cat), x.cat)?.mal ?? 0));

/** LDB 10 l.362 ; AA 86 l.51 ; CRB 021 l.199 */
const distraire: ValeurDuGeste = (x) => {
  const skill = meilleurTestDuDistraire(x.moi, x.cat);
  if (!skill) return [];
  const aPortee = (c: Combatant): boolean => distraireDe(x.moi, x.cat)?.range !== undefined || auContact(x.s.scene, x.moi, c, x.cat);
  return distraireFoes(x.s.scene, x.moi, x.battle, x.cat).filter((c) => !estDistrait(c) && spendableAdvantage(x.battle, c) > 0 && aPortee(c)).map((c) => ({
    cible: c, geste: { verbe: 'tenterDeDistraire', args: [c.id] },
    valeur: chanceDeLOppose(testValue(x.moi, { skill }, undefined, x.cat), testValue(c, CALME, undefined, x.cat)) * -gainDuClone(x, c, 1, sansElan(elanDe(c))),
  }));
};

const sansLArme = (uid: string | undefined) => (clone: Combatant): void => { clone.weapons = clone.weapons.filter((w) => w.uid !== uid); };

/** LDB 10 l.304 */
const desarmer: ValeurDuGeste = (x) => {
  const resoudre = objetDuNarratif(x.s.campaignNarratif, x.cat);
  const arme = armeDeMelee(x.moi);
  return adversairesADesarmer(x.moi, x.battle.combatants, resoudre, x.cat).map((c) => ({
    cible: c, geste: { verbe: 'tenterDeDesarmer', args: [c.id] },
    valeur: chanceDeLOppose(combatValue(x.moi, 'melee', arme, x.cat), combatValue(c, 'melee', armeDeMelee(c), x.cat))
      * -gainDuClone(x, c, HORIZON_DE_BENEFICE, sansLArme(armeADesarmer(c, resoudre, x.cat)?.uid)),
  }));
};

/** Les Rounds de l'horizon où la Peur tient `c`, un Test de Calme à la fin de chacun. LDB 21 l.25 */
function roundsDePeur(c: Combatant, cat: Catalogue): number {
  const reste = 1 - chanceDuTest(CALME, c, c, DIFFICULTE_PAR_DEFAUT, cat);
  return Array.from({ length: HORIZON_DE_BENEFICE }, (_, i) => reste ** i).reduce((n, p) => n + p, 0);
}

/** La Peur que l'acteur inspire : au plus Bonus de Force + DR adversaires.
 *  LDB 09 l.273 ; CRB 037 l.33 */
const intimider: ValeurDuGeste = (x) => {
  const { s, battle, moi, cat } = x;
  const libres = adversairesAIntimider(battle, s.scene, voileDuLieu(s, moi), moi, cat)
    .filter((c) => !(c.psychState ?? []).some((p) => sousPeur(p) && p.sourceId === moi.id) && !immuniseALaPeurDe(battle, c, moi, cat));
  return parLInfluence(x, 'intimider', { skill: { id: 'intimidation' } }, CALME, libres, perteDePeur(x));
};

const FORCE_MENTALE: TestDesigne = { characteristic: 'force-mentale' };

/** Ce que perdent, à leurs coups échangés avec l'acteur, les adversaires que sa Peur tient ; seul, son premier Round n'est qu'un
 *  sursis (`unDesSiensAgit`). LDB 21 l.27 */
const perteDePeur = (x: Plateau): ((gagnees: readonly Combatant[]) => number) => {
  const perteDe = memoParIdentite((c: Combatant): number => (auContact(x.s.scene, x.moi, c, x.cat) || c.weapons.some((w) => w.type === 'distance') ? -gainDuClone(x, c, roundsDePeur(c, x.cat) - (unDesSiensAgit(x) ? 0 : 1), (clone) => { clone.psychState = [...(clone.psychState ?? []), { type: PSY.peur, sourceId: x.moi.id }]; }) : 0));
  return (gagnees) => gagnees.reduce((n, c) => n + perteDe(c), 0);
};

/** Le Test opposé `test` de l'acteur contre `contre`, sur chacune des `cibles` : le `gain` de l'emporter sur elle et sur celles
 *  qu'il gagne avec elle (`ciblesGagnees`). */
function parLInfluence({ moi, cat }: Plateau, action: IdDIntimidation, test: TestDesigne, contre: TestDesigne, cibles: readonly Combatant[], gain: (gagnees: readonly Combatant[]) => number): Evaluation[] {
  const { drDOption } = drsMedians(cat);
  return cibles.map((c) => ({
    cible: c, geste: { verbe: 'tenterDIntimider', args: [action, c.id] },
    valeur: chanceDeLOppose(testValue(moi, test, undefined, cat), testValue(c, contre, undefined, cat))
      * gain(ciblesGagnees(action, [c, ...cibles.filter((d) => d !== c)], moi, drDOption, cat)),
  }));
}

/** LDB 09 l.204 */
const dresser: ValeurDuGeste = (x) => animauxADresser(x.battle, x.s.scene, voileDuLieu(x.s, x.moi), x.moi, x.cat)
  .filter((c) => !immuniseALaPeurDe(x.battle, c, x.moi, x.cat))
  .flatMap((c) => parLInfluence(x, 'dresser', { skill: { id: 'dressage', spec: dressageContre(x.moi, c, x.cat) } }, FORCE_MENTALE, [c], perteDePeur(x)));

/** LDB 09 l.217-219 */
const influencerLesAnimaux: ValeurDuGeste = (x) => parLInfluence(x, 'emprise-sur-les-animaux', { skill: { id: 'emprise-sur-les-animaux' } }, FORCE_MENTALE,
  animauxAInfluencer(x.battle, x.s.scene, voileDuLieu(x.s, x.moi), x.moi, x.cat), () => gainDUnPas(x));

/** LDB 09 l.101-108 */
const charmer: ValeurDuGeste = (x) => parLInfluence(x, 'charmer', { skill: { id: 'charme' } }, CALME,
  sensiblesACharmer(x.battle, x.s.scene, voileDuLieu(x.s, x.moi), x.moi, x.cat), () => gainDUnPas(x)).slice(0, 1);

/** L'attaque de trait `o`, dont la manœuvre est `def`, visant `cible` et touchant `atteints` : ce qu'elle vaut, son prix et sa
 *  fumée compris, le mal fait aux siens pesé `FRIENDLY_FIRE_AVERSION`. LDB 85 l.170, l.318-331 ; CRB 115 l.41, l.118 */
function noteDeLAttaque(x: Plateau, o: AttackOption, def: ManoeuvreComposee, cible: Combatant, atteints: readonly Combatant[]): Evaluation {
  const { s, battle, moi, cat } = x;
  const indice = attaqueDeCle(traitsPortes(moi, cat), o.id, cat, moi)?.indice;
  const coque = vehiculeDeBord(battle.combatants, moi, cat);
  const choc = coque && armeDeChoc(s, coque, cible, cat);
  const aSonAction = (c: Combatant): boolean => c.id !== moi.id && aUneActionADonner(battle, c);
  const sur = (touches: readonly Combatant[], degatsSeuls?: true): number => valeurDeLaManoeuvre(def, moi, touches, { ...x.ops, refEnemy: cible, indice, degatsSeuls, choc, aSonAction });
  const siens = (c: Combatant): boolean => !effectivelyHostile(moi, c);
  const tousComptes = sur(atteints);
  const tort = Math.max(0, sur(atteints.filter((c) => !siens(c))) - tousComptes);
  const fumee = roundsDeLaFumee(moi, def, cat) > 0 ? atteints.reduce((n, c) => n + poidsDuMal(moi, c) * malDeLaFumee(moi, def, c, cat, x.input.lieu), 0) : 0;
  return {
    cible, economie: o.cost.action ? 'action' : 'gratuit', valeur: tousComptes - (FRIENDLY_FIRE_AVERSION - 1) * tort + fumee,
    blessures: () => sur([cible], true),
  };
}

/** L'attaque de trait immédiate et gratuite, sur tous ceux qu'elle atteint d'ici ; celle qui prend l'Action est à la décision
 *  (`attaquesDeZone`). LDB 85 l.170 ; CRB 115 l.118 */
const attaquerEnZone: ValeurDuGeste = (x, { args: { attackId } }) => {
  const { s, battle, moi, cat } = x;
  const o = availableAttacks(s.scene, moi, battle, cat).find((a) => a.id === attackId);
  if (!o?.def || o.cost.action || conduiteAuChoixDuJoueur(o.def)) return [];
  const { affected } = ciblesDeManoeuvre(s.scene, battle, voileDuLieu(s, moi), s.possessions, moi, o.def, undefined, cat);
  // Celui qu'elle a le plus de chances de mettre hors de combat dit sa place parmi les gestes.
  const cible = maxBy(adversairesDe(x.input).filter((c) => affected.some((a) => a.id === c.id)), (c) => -c.wounds.current)?.item;
  return cible && !affected.some((c) => x.input.cibleInterdite?.(c.id)) ? [noteDeLAttaque(x, o, o.def, cible, affected)] : [];
};

/** La manœuvre ciblée d'une attaque de trait, sur chaque adversaire qu'elle atteint d'ici. #7491 ; CRB 115 l.374 */
const attaquerDuTrait: ValeurDuGeste = (x, { args: { attackId } }) => {
  const { s, battle, moi, cat } = x;
  const o = availableAttacks(s.scene, moi, battle, cat).find((a) => a.id === attackId);
  const def = o?.def;
  const enfume = !!def && roundsDeLaFumee(moi, def, cat) > 0;
  if (!o || !def || conduiteAuChoixDuJoueur(def) || (!maneuverEffects(def).length && !enfume)) return [];
  const voile = voileDuLieu(s, moi);
  return adversairesDe(x.input).flatMap((c): Evaluation[] => {
    if (!c.pos || refusDeCibleDeManoeuvre(s.scene, battle, voile, s.possessions, moi, def, c, cat) || (def.ciblage === 'melee' && !auContact(s.scene, moi, c, cat))) return [];
    const { affected } = ciblesDeManoeuvre(s.scene, battle, voile, s.possessions, moi, def, c, cat);
    if (!affected.some((a) => a.id === c.id) || affected.some((a) => x.input.cibleInterdite?.(a.id))) return [];
    if (!enfume && maneuverEffects(def).flatMap((e) => spellEffectOps(e.flow)).every((op) => opSansObjet(c, op, { catalogue: cat }))) return [];
    return [{ ...noteDeLAttaque(x, o, def, c, affected), clic: c, ...(def.ciblage === 'surLaRoute' ? { mene: true } : {}) }];
  });
};

/** Le coup visé, la cible retenue. LDB 14 l.61 ; CRB 036 l.175 */
const viser: ValeurDuGeste = (x) => {
  const { s, battle, moi, cat, input } = x;
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const arme = moi.weapons.find((w) => w.type === 'distance' && munitionQuiManque(resolveTrapping, moi, w, cat) === undefined);
  if (!arme || !s.scene) return [];
  const ctx = contexteDesCoups(x.get);
  const frappe = (c: Combatant, tireur: Combatant): number => Math.max(0, degatsDeLaFrappe(ctx, tireur, c, arme, { dist: distanceDeCombat(s.scene, tireur, c, cat, voileDuLieu(s, tireur)) }, cat));
  const retenues = ciblesDeLaVisee(battle, s.scene, voileDuLieu(s, moi), moi, cat);
  return (retenues ?? adversairesDe(input).slice(0, 1)).map((c) => ({
    cible: c, ...(retenues ? { choix: c.id } : {}), valeur: frappe(c, { ...moi, aiming: retenues ? { cible: c.id } : true }) - frappe(c, moi),
  }));
};

// ── Les modes, les postures et l'équipement ───────────────────────────────────────────────────────────────────

/** L'adversaire de Taille supérieure, que ni le Battement ni le Désarmement n'atteint. CRB 021 l.63, l.195 */
const plusGrand = (x: Plateau, c: Combatant): boolean => sizeGap(c.size, x.moi.size, x.cat) > 0;

/** L'effet du coup porté au mode sur `cible`, en échange des Dégâts de la touche. CRB 021 l.63, l.191, l.195, l.592 ;
 *  LDB 62 l.270-272 */
const EFFET_DU_MODE: Record<ModeDeTouche, (x: Plateau, cible: Combatant) => number> = {
  desarmement: (x, c) => {
    const arme = armeLeModeDeTouche(x.moi, 'desarmement', x.cat) && !plusGrand(x, c) ? armeDeLaParadeOuDeLaMain(c, undefined, objetDuNarratif(x.s.campaignNarratif, x.cat), x.cat) : undefined;
    return arme ? -gainDuClone(x, c, HORIZON_DE_BENEFICE, sansLArme(arme.uid)) : 0;
  },
  // Chacun des siens au contact en profite, lui au prochain Tour. CRB 021 l.63
  battement: (x, c) => {
    if (bestDefenseMode(c, x.cat, x.battle.combatants) !== 'parade' || plusGrand(x, c)) return 0;
    const battu = cloneSousLesOps(c, opsAuDeclencheur(x, 'onBattement'), { kind: 'action', id: 'battement-de-lame' }, x.cat);
    return adversairesEngages({ active: c, battle: x.battle }, x.cat).reduce((n, sien) => n + bestAttackEV(sien, battu, x.cat) - x.coup(sien, c), 0);
  },
  coupBas: (x, c) => etatsDuModeDeTouche('coupBas', x.cat).filter((etat) => !hasCondition(c, etat, x.cat)).reduce((n, id) => n + opValue({ op: 'condition', id: { id }, value: 1 }, x.moi, c, x.ops), 0),
  // Ce que la prise ajoute au gain de la touche. LDB 10 l.1008 ; AA 86 l.93
  renversement: (x, c) => (renversementAPrendre(x.battle, x.moi, c, x.cat) ? opValue({ op: 'gainAdvantage', amount: groupAdvantage(x.cat) ? 1 : elanDe(c) - 1 }, x.moi, x.moi, x.ops) : 0),
  // Qui ne peut revenir au contact y perd ses coups.
  repousse: (x, c) => opValue({ op: 'push', metres: drsMedians(x.cat).drDOption }, x.moi, c, x.ops)
    + (effectiveMovement(c, x.cat) > 0 || c.weapons.some((w) => w.type === 'distance') ? 0 : HORIZON_DE_BENEFICE * x.coup(c, x.moi)),
};

/** La chance que la frappe l'emporte sur la meilleure défense de `c` au DR du Désarmement (`DR_DU_DESARMEMENT`). CRB 021 l.195 */
const chanceDeDesarmer = (x: Plateau, c: Combatant, arme: Weapon): number =>
  chanceDeLOppose(combatValue(x.moi, 'melee', arme, x.cat) - 10 * DR_DU_DESARMEMENT, valeurDeSaDefense(c, x.cat, x.battle.combatants));

const armerLeMode: ValeurDuGeste = (x, { def: { modeDeTouche: mode } }) => {
  const { action } = x.decision;
  if (!mode || action.kind !== 'melee' || x.moi.modeDeTouche === mode) return [];
  const cible = inBattleId(x.battle, action.targetId);
  const arme = x.moi.weapons.find((w) => w.uid !== undefined && w.uid === action.weaponUid) ?? armeDeMelee(x.moi);
  if (!cible || !arme) return [];
  // La frappe rendue, sa mise hors de combat comprise.
  const frappe = Math.max(x.decision.peser(cible, frappeEsperee(x.input, action)), x.decision.utilite) - x.decision.peser(cible, 0);
  const touche = hitProbability(x.moi, cible, arme, { kind: 'melee' }, x.cat);
  // Sous le seuil du Désarmement, la touche garde ses Dégâts. CRB 021 l.195
  const chance = mode === 'desarmement' ? Math.min(touche, chanceDeDesarmer(x, cible, arme)) : touche;
  return [{ cible, valeur: chance * EFFET_DU_MODE[mode](x, cible), utilite: touche > 0 ? -frappe * chance / touche : 0 }];
};

/** Le tir décidé, sous la posture et sans elle ; les siens que la foule expose comptés à charge. LDB 14 l.70, l.104, l.114 */
const prendreLaPosture: ValeurDuGeste = (x, { def: { stance } }) => {
  const { action } = x.decision;
  const cible = action.kind === 'tir' ? inBattleId(x.battle, action.targetId) : undefined;
  const arme = action.kind === 'tir' ? x.moi.weapons.find((w) => (action.weaponUid ? w.uid === action.weaponUid : w.type === 'distance')) : undefined;
  if (!stance || !cible || !arme || x.battle.stances?.[x.moi.id]?.[stance]) return [];
  const tir = (opts?: { dansLeTas?: boolean; tirImmobile?: boolean }): number => {
    const crowd = opts?.dansLeTas ? crowdEligible(x.s.scene, x.battle, x.moi, cible, x.cat) : [];
    const exposes = crowd.filter((c) => c.id !== x.moi.id && !effectivelyHostile(x.moi, c)).length / Math.max(1, crowd.length);
    return degatsDeLaFrappe(contexteDesCoups(x.get, opts), x.moi, cible, arme, { dist: distanceDeCombat(x.s.scene, x.moi, cible, x.cat, voileDuLieu(x.s, x.moi)) }, x.cat) * (1 - exposes * (1 + FRIENDLY_FIRE_AVERSION));
  };
  return [{ cible, valeur: tir({ [stance]: true }) - tir() }];
};

/** Un sursis : les coups de ses engagés le feraient tomber ce Round, et un autre des siens s'en sert ; la garde vaut les
 *  Blessures et la chute qu'elle écarte (`pertesDe`). LDB 13 « OPTION : Sur la défensive » ; CRB 034 l.43 */
const prendreLaDefensive: ValeurDuGeste = (x) => {
  const { moi, cat } = x;
  const engages = adversairesEngages({ active: moi, battle: x.battle }, cat);
  const subies = (c: Combatant): number => engages.reduce((n, m) => n + bestAttackEV(m, c, cat), 0);
  const chute = (blessures: number): number => Math.min(1, blessures / moi.wounds.current) * HORIZON_DE_BENEFICE * bestAttackEV(moi, x.foe, cat);
  const avant = subies(moi);
  if (avant < moi.wounds.current || !unDesSiensAgit(x)) return [];
  const apres = subies({ ...moi, defensiveStance: true });
  return [{ valeur: avant - apres + chute(avant) - chute(apres) }];
};

// ── La table ──────────────────────────────────────────────────────────────────────────────────────────────────

const LECTURE = { decision: 'decisionNotee' } as const;
const DU_NAVIRE = { decision: 'runShipAI' } as const;
const DE_L_ENTREE = { decision: 'runEnemyAI' } as const;
const SORTIE_DE_FENETRE = { horsDeLIA: 'la sortie d’une fenêtre, jouée d’office' } as const;

/** TOUTE action du registre, notée, jouée par une autre lecture, ou hors de l'IA : une entrée de plus sans classement ne
 *  compile pas. #5042 */
export const CLASSEMENT: Readonly<Record<ActionId, Classement>> = {
  attaque: LECTURE,
  charge: LECTURE,
  course: LECTURE,
  saut: LECTURE,
  mouvement: (x, offre) => [...marcherVersLeBlesse(x, offre), ...marcherVersLArme(x, offre)],
  visee: viser,
  visiere: basculerLaVisiere,
  'reveil-de-rune': { decision: 'reveillerDOffice' },
  rechargement: LECTURE,
  'liberation-de-l-arme': libererLArme,
  munition: approvisionner,
  repousse: armerLeMode,
  'battement-de-lame': armerLeMode,
  desarmement: armerLeMode,
  'coup-bas': armerLeMode,
  'renverser-l-avantage': armerLeMode,
  'protection-du-bouclier': preterLeBouclier,
  'posture-tir': prendreLaPosture,
  'posture-tas': prendreLaPosture,
  soins: soigner,
  aspersion: asperger,
  'usage-objet': utiliserLObjet,
  defensive: prendreLaDefensive,
  'action-de-plus': { decision: 'poursuivreLeTour' },
  'action-supplementaire': { decision: 'acheteUneAction' },
  desengagement: { decision: 'voieDuDesengagement' },
  'sortie-du-combat': LECTURE,
  incantation: LECTURE,
  'incantation-gratuite': { decision: 'incantationLibreVoulue' },
  'sort-sans-test': LECTURE,
  'lecture-de-parchemin': LECTURE,
  'frappe-de-rune': LECTURE,
  focalisation: LECTURE,
  'evacuation-de-l-energie': { horsDeLIA: 'rend une énergie que la décision dépense' },
  dissipation: { horsDeLIA: 'arme un mode ; le Sort se dissipe par dissipation-sort' },
  'dissipation-sort': dissiper,
  avantage: gagnerLAvantage,
  relevement: seRelever,
  'mise-a-terre': { decision: 'prendreSaPosture' },
  roulade: seRemettre,
  liberation: seRemettre,
  'degagement-de-l-etrier': seRemettre,
  'sangle-tranchee': seRemettre,
  'secours-a-la-coque': DU_NAVIRE,
  'geste-offert': LECTURE,
  'geste-offert-de-mouvement': LECTURE,
  'geste-offert-gratuit': LECTURE,
  battement: battre,
  battre: battreDeForce,
  'coup-tordu': coupTordu,
  distraire,
  desarmer,
  frenesie: entrerEnFrenesie,
  'manoeuvre-sur-soi': LECTURE,
  'manoeuvre-sur-soi-gratuite': manoeuvrerSurSoi,
  'attaque-trait': attaquerDuTrait,
  'attaque-zone': attaquerEnZone,
  'determination-psychologie': depenserLaDetermination((c) => !!c.psychState?.length, (c, cat) => { spendResolveForPsychImmunity(c, [], cat); }),
  'determination-critique': depenserLaDetermination((c) => !!c.criticalWounds, (c, cat) => poseDeterminationCanceller(c, [], cat)),
  'determination-ivresse': depenserLaDetermination(() => true, (c) => ignorerLIvresse(c, [])),
  'determination-etat': LECTURE,
  'mise-en-selle': DE_L_ENTREE,
  'pied-a-terre': mettrePiedATerre,
  'diriger-la-monture': dirigerLaMonture,
  'diriger-la-monture-gratuite': { decision: 'faireAttaquerLaMonture' },
  'calmer-la-monture': calmerLaMonture,
  'prise-de-station': { horsDeLIA: 'les stations d’un bord sont au groupe' },
  'service-poste': LECTURE,
  'service-poste-a-bord': DE_L_ENTREE,
  'abandon-poste': DE_L_ENTREE,
  'abandon-poste-a-bord': DE_L_ENTREE,
  poussee: LECTURE,
  'direction-equipe': dirigerLEquipe,
  'transmettre-le-momentum': transmettreLeMomentum,
  encourager,
  intimider,
  dresser,
  'emprise-sur-les-animaux': influencerLesAnimaux,
  charmer,
  'momentum-au-rang': transmettreAuRang,
  ramassage: reprendreLArme,
  depot: { horsDeLIA: 'poser un objet ne rapporte rien au combat' },
  'manoeuvre-du-navire': DU_NAVIRE,
  bordee: DU_NAVIRE,
  'manoeuvre-de-l-appareil': DU_NAVIRE,
  decollage: DU_NAVIRE,
  atterrissage: DU_NAVIRE,
  'prendre-de-l-altitude': DU_NAVIRE,
  'perdre-de-l-altitude': DU_NAVIRE,
  plongee: DU_NAVIRE,
  remontee: DU_NAVIRE,
  'desamorcage-piece': DU_NAVIRE,
  'eteindre-la-coque': LECTURE,
  'chanson-de-marin': DU_NAVIRE,
  'rechargement-piece': DU_NAVIRE,
  'annulation-deplacement': { horsDeLIA: 'l’IA ne défait jamais son déplacement' },
  'fin-de-tour': { decision: 'advanceTurn' },
  'debut-de-round': { horsDeLIA: 'le quorum des sièges' },
  pause: { horsDeLIA: 'la demande d’un siège' },
  panoplie: { decision: 'panoplieDeLIA' },
  'fin-balayage': SORTIE_DE_FENETRE,
  'renoncement-frappe': SORTIE_DE_FENETRE,
  'validation-surincantation': SORTIE_DE_FENETRE,
  'retour-zone': SORTIE_DE_FENETRE,
  'renoncement-zone': SORTIE_DE_FENETRE,
  'annulation-bordee': SORTIE_DE_FENETRE,
  'validation-designation': SORTIE_DE_FENETRE,
  'sur-place': SORTIE_DE_FENETRE,
};

// ── Le choix ──────────────────────────────────────────────────────────────────────────────────────────────────

const SANS_PRISE: ReadonlySet<EnemyAction['kind']> = new Set(['fin', 'depenseDeRessource', 'servirLePoste', 'ouvrirLaPorte']);
/** Ce que prend la décision, et l'utilité qu'un geste doit passer pour la remplacer (`noteDe`) : une approche marchée
 *  qui ne frappe pas laisse l'Action. */
function priseDeLaDecision(x: Plateau): Record<'action' | 'mouvement', boolean> & { seuil: number } {
  const { action } = x.decision;
  const seuil = noteDe(x.decision, x.moi, x.foe, x.cat);
  if (SANS_PRISE.has(action.kind)) return { action: false, mouvement: false, seuil };
  if (action.kind !== 'deplacement') return { action: action.kind !== 'survol', mouvement: action.kind === 'survol', seuil };
  const course = approcheDe(x.get, x.battle, x.input, action).allure === 'course';
  return { action: course || frappeDeLAction(x.get, x.battle, x.input, action) > 0, mouvement: true, seuil };
}

function retenir(x: Plateau, offre: Offre, e: Evaluation): GesteRetenu | null {
  const geste = e.geste ?? offre.geste;
  if (!geste) return null;
  const { clic, choix, soin } = e;
  return {
    cle: JSON.stringify([geste.verbe, ...geste.args, clic?.id ?? null]),
    actionId: offre.actionId, economie: e.economie ?? offre.economie, ...(e.cible ? { cibleId: e.cible.id } : {}),
    jouer: (a) => {
      // Le mode déjà armé : l'offre le désarmerait.
      if (!clic || geste.verbe !== 'desarmerLeMode') (a[geste.verbe] as (...args: unknown[]) => void)(...geste.args);
      const etape = choix === undefined ? undefined : x.get().pendingCascade?.participants.find((p) => !p.committed && p.options?.some((o) => o.key === choix));
      if (etape && choix !== undefined) a.jetRegler('cascade', 'choix', choix, etape.id);
      if (soin) x.get().ouvrirLaGuerison(soin.targetId, soin);
      else if (clic?.pos) a.cliquerLaCase({ ...clic.pos }, clic.id, { confirm: true });
      if (clic && x.get().battle?.action) a.desarmerLeMode();
    },
  };
}

/** Le plateau que lisent les notes de ce moment. */
function plateauDe(moment: MomentDeLIA): Plateau {
  const { get, moi, input, decision } = moment;
  const s = get();
  const battle = garanti(s.battle, moi.id, 'combat du tour');
  const { action } = decision;
  const visee = 'targetId' in action ? action.targetId : 'thenTargetId' in action ? action.thenTargetId : undefined;
  const foe = inBattleId(battle, visee) ?? adversairesDe(input)[0] ?? null;
  const adverse = foe && effectivelyHostile(moi, foe) ? foe : null;
  const coups = memoParIdentite((_c: Combatant) => new Map<Combatant | null, number>());
  return {
    ...moment, s, battle, cat: s.catalogue, foe: adverse,
    coup: (c, sur) => coups(c).get(sur) ?? garanti(coups(c).set(sur, bestAttackEV(c, sur, s.catalogue)).get(sur), c.id, 'coup mesuré'),
    ops: { elan: spendableAdvantage(battle, moi), refEnemy: adverse, horizon: HORIZON_DE_BENEFICE, catalogue: s.catalogue, combatants: battle.combatants, scene: s.scene, lieu: input.lieu },
  };
}

/** Une offre ouverte de la barre que l'IA note au-dessus de 0, son utilité à l'échelle de la décision, et ce qu'elle y ajoute à ne
 *  rien faire. */
interface NoteDuGeste { offre: Offre; geste: GesteRetenu; e: Evaluation; utilite: number; gain: number }

/** Les notes des offres ouvertes sur le plateau `x`, celles des gestes déjà joués ce tour tues. */
function noter(x: Plateau): NoteDuGeste[] {
  const { s, battle, moi, decision } = x;
  const joues = new Set(tourEnCoursDe(battle, moi.id)?.gestesJoues);
  return surFichesFigees([moi, ...battle.combatants], () => offresDeLActif({ active: moi, battle, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s }).flatMap((offre) => {
    const classement = CLASSEMENT[offre.actionId as ActionId];
    if (typeof classement !== 'function' || !offre.gate.ok) return [];
    return classement(x, offre).flatMap((e) => {
      const { cible = moi, valeur = 0, utilite = 0 } = e;
      const gain = decision.poids * valeur + utilite;
      const geste = gain > 0 ? retenir(x, offre, e) : null;
      return geste && !joues.has(geste.cle) ? [{ offre, geste, e, gain, utilite: decision.peser(cible, valeur, e.blessures) + utilite }] : [];
    });
  }));
}

/** Les offres que l'IA note au-dessus de 0 à ce moment et leur gain, qu'elles l'emportent ou non sur la décision. #5042 @internal */
export const offresNotees = (moment: MomentDeLIA): { offre: Offre; gain: number }[] => noter(plateauDe(moment)).map(({ offre, gain }) => ({ offre, gain }));

/** La meilleure façon de jouer l'attaque de trait `attackId` à ce moment, ou `undefined` : elle ne vaut pas son prix. #5042 */
export const attaqueVoulue = (moment: MomentDeLIA, attackId: string): GesteRetenu | undefined =>
  maxBy(noter(plateauDe(moment)).filter(({ offre }) => offre.args.attackId === attackId), ({ utilite }) => utilite)?.item.geste;

/** Le meilleur geste de la barre que l'IA joue avant ou à la place de `decision`, ou `undefined` : ce qui ne prend rien à
 *  la décision se joue dès qu'il vaut quelque chose, le reste dès qu'il vaut plus qu'elle (`DecisionDeLIA.peser`), jamais
 *  à la place d'une décision imposée, hors le geste qui lève ce qui l'impose ; l'`urgent` passe avant tous, et cède le véhicule à l'Action retenue qui le mène. SWC 05 l.141 ; #5042 */
export function gesteVoulu(moment: MomentDeLIA): GesteRetenu | undefined {
  const { moi, decision } = moment;
  const { action } = decision;
  const x = plateauDe(moment);
  const { s, cat } = x;
  const notes = noter(x);
  if (!notes.length) return undefined;
  // À valeur égale, le plus proche.
  const ecart = (c: Combatant | undefined): number => (c ? distanceDeContact(s.scene, moi, c, cat) : 0);
  notes.sort((a, b) => ecart(a.e.cible) - ecart(b.e.cible));
  const pris = priseDeLaDecision(x);
  const leve = maxBy(notes.filter(({ e }) => e.leve && e.leve === decision.imposee), ({ utilite }) => utilite);
  if (leve) return leve.item.geste;
  const remplace = ({ geste, e }: NoteDuGeste): boolean => (geste.economie === 'action'
    ? pris.action || (!!e.marche && pris.mouvement) || (!!decision.imposee && action.kind === 'deplacement')
    : geste.economie === 'mouvement' && pris.mouvement);
  const retenue = maxBy(notes.filter((n) => n.geste.economie === 'action' && (!remplace(n) || n.utilite > pris.seuil)), ({ utilite }) => utilite)?.item;
  const urgent = maxBy(notes.filter((n) => (n.e.urgent || (n.e.mene && n === retenue)) && !decision.imposee), ({ utilite }) => utilite);
  if (urgent) return urgent.item.geste;
  // L'Action que la marche laisse se joue après elle, hors le geste sur l'allié au contact ou l'objet à portée, qu'elle éloignerait.
  const apresLaMarche = ({ offre, geste, e }: NoteDuGeste): boolean => geste.economie === 'action' && pris.mouvement && offre.args.entityId === undefined
    && !(e.cible && e.cible.id !== moi.id && !effectivelyHostile(moi, e.cible) && auContact(s.scene, moi, e.cible, cat));
  const enPlus = maxBy(notes.filter((n) => !remplace(n) && !apresLaMarche(n)), ({ utilite }) => utilite);
  if (enPlus) return enPlus.item.geste;
  if (decision.imposee) return undefined;
  const meilleur = maxBy(notes.filter(remplace), ({ utilite }) => utilite);
  return meilleur && meilleur.value > pris.seuil ? meilleur.item.geste : undefined;
}
