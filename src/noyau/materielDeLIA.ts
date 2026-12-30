/** Les gestes de l’automate sur son matériel, sa monture et ses sorts tenus. */
import { voileDuLieu } from './meteoDuLieu';
import { localisationTouchee } from '../engine/localisationDuCoup';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ActionId } from '../data';
import { surFichesFigees } from '../engine/fichesFigees';
import { spellOps, type Flow } from '../engine/flowCore';
import { forceDuPorteur } from '../engine/characteristics';
import { coupSansJet } from '../engine/toucheResolue';
import { isActionLocked } from '../engine/conditions';
import { retirerLEtat, retirerLesPions } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { dissipateSpell } from '../engine/dispel';
import { elanDe, poserLElan } from '../engine/elan';
import { slBonus } from '../engine/formule';
import { bouclierUtilisable } from '../engine/items/lots';
import { choisirLaMunition, loadWeapon } from '../engine/items/munitions';
import { recevoirEnMainLibre } from '../engine/items/reception';
import { paDuBouclier } from '../engine/armourBypass';
import { maxBy } from '../engine/pick';
import { effectivelyHostile } from '../engine/relations';
import { testDeRegle } from '../engine/reglesChiffrees';
import { type TestDesigne } from '../engine/skills';
import { reserveALIA } from '../engine/talentEffects';
import { cibleDe, reverseRoll } from '../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty, type ItemInstance } from '../engine/types';
import { effectiveWeaponDamage } from '../engine/weaponDamage';
import { chambrePleine } from '../engine/weaponLoad';
import { garanti } from '../lib/garanti';
import { actionGate } from './actionRegistry';
import { type Offre } from './verbesDeLaBarre';
import type { GesteDuNoyau } from './actionsDuNoyau';
import { jetDeLEtape } from './jetDeLEtape';
import { alliesSansBouclier, prixDeLaReaction } from './combat/porteBouclier';
import { adversairesEngages } from './combat/surnombre';
import { casesDuMouvement } from './combat/deplacement';
import { buildAiInput, contexteDesCoups } from './combat/vueIA';
import { firedWeapon } from './combat/arme';
import { etapeDeDissipation } from './combat/etapesDuMage';
import { sortsDissipables } from './combat/incantation';
import { type BattleState } from './etatDeBataille';
import type { Get } from './flowTypes';
import { degatsDeLaFrappe } from './monde/ai/frappe';
import { decisionNotee } from './monde/ai';
import { type CauseDeLaDecision, type DecisionDeLIA, type EnemyTurnInput } from './monde/ai/contrat';
import { bestAttackEV, opValue } from './monde/aiSpellValue';
import { cloneSousLesOps, HORIZON_DE_BENEFICE, type OpEvalCtx } from './monde/pesees';
import { valeurDUnAvantage, valeurDeLaManoeuvre } from './monde/valeurDUneManoeuvre';
import { chanceDuTest, drsMedians } from './monde/chanceDuTest';
import { hitProbability } from './monde/chanceDeToucher';
import { inBattleId } from './monde/combatants';
import { decorInapercu } from './visionDuGroupe';
import { aPorteeDe } from './monde/exploreNav';
import { distanceDeCombat } from './monde/lineOfSight';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { echelleDe } from '../geometry/grid';
import { tileFromKey } from './monde/path';
import { chevaucher, DIRIGER, dismount, montureNonDressee, mountOf, prendreToutLeMouvement } from './mount';
import type { SoinPret } from './pendings/soin';
import { chancesDuJet } from './soldeDuJet';

type Etat = ReturnType<Get>;

/** Le moment du tour de l'IA qu'une note regarde : l'acteur, l'entrée de sa décision, et cette décision. */
export interface MomentDeLIA { get: Get; moi: Combatant; input: EnemyTurnInput; decision: DecisionDeLIA }

export interface Plateau extends MomentDeLIA {
  s: Etat;
  battle: BattleState;
  cat: Catalogue;
  /** L'adversaire de référence : celui que vise la décision, sinon le premier. */
  foe: Combatant | null;
  ops: OpEvalCtx & { elan: number };
  /** Le meilleur coup attendu d'un combattant sur un autre (`bestAttackEV`), mesuré une fois. */
  coup(c: Combatant, foe: Combatant | null): number;
}

/** Une façon de jouer l'offre, et ce qu'elle vaut. */
export interface Evaluation {
  /** Ce qu'elle rapporte en Blessures-équivalent, l'unité d'`opValue`, que `DecisionDeLIA.peser` pèse. */
  valeur?: number;
  /** Ce que la décision y gagne ou y perd, déjà pesé, à l'échelle de `DecisionDeLIA.utilite`. */
  utilite?: number;
  /** Les seules Blessures que l'adverse `cible` y perd (`DecisionDeLIA.peser`) ; absentes : aucune. */
  blessures?: () => number;
  /** Celui qui reçoit l'effet, l'acteur à défaut. */
  cible?: Combatant;
  /** Le geste, celui de l'offre à défaut. */
  geste?: GesteDuNoyau;
  /** Le combattant à cliquer, l'offre armée. */
  clic?: Combatant;
  /** Le soin à ouvrir d'un trait au clic. */
  soin?: SoinPret;
  /** Le choix à prendre dans l'étape que le geste ouvre. */
  choix?: string;
  /** Ce que le geste prend, le coût de l'offre à défaut. */
  economie?: Offre['economie'];
  /** Ce que le geste lève de ce qui impose la décision. */
  leve?: CauseDeLaDecision;
  /** Le geste marche, puis prend l'Action. */
  marche?: true;
  /** Chaque Round sans lui coûte des Blessures, ou il tient le cap d'un véhicule lancé : il passe avant toute décision qui n'est pas imposée. */
  urgent?: true;
  /** L'Action mène elle-même le véhicule : retenue, elle remplace le cap à tenir. */
  mene?: true;
}

export type ValeurDuGeste = (x: Plateau, offre: Offre) => readonly Evaluation[];

// ── Les mesures partagées ────────────────────────────────────────────────────────────────────────────────────

/** Ce que gagne `sujet` à être changé par `changer` pendant `rounds` Rounds : ses coups espérés en plus, ceux de ses
 *  engagés, à défaut de son adversaire de référence, en moins, et l'Avantage que la réserve de son camp y prend (`valeurDUnAvantage`). */
export function gainDuClone(x: Plateau, sujet: Combatant, rounds: number, changer: (clone: Combatant) => Combatant | void): number {
  const clone = structuredClone(sujet);
  const change = changer(clone) ?? clone;
  const foe = effectivelyHostile(x.moi, sujet) ? x.moi : x.foe;
  const engages = adversairesEngages({ active: sujet, battle: x.battle }, x.cat);
  const menaces = engages.length ? engages : foe ? [foe] : [];
  return surFichesFigees([change], () => {
    const attaque = bestAttackEV(change, foe, x.cat) - x.coup(sujet, foe);
    return rounds * (attaque + menaces.reduce((n, m) => n + x.coup(m, sujet) - bestAttackEV(m, change, x.cat), 0)) + (elanDe(change) - elanDe(sujet)) * valeurDUnAvantage(sujet, foe, x.cat);
  });
}

/** Ce que `sujet` changé vaut à l'acteur : son gain, ou, adverse, sa perte. */
const pourLActeur = (x: Plateau, sujet: Combatant, gain: number): number => (effectivelyHostile(x.moi, sujet) ? -gain : gain);

/** Ce que vaut `decision` à `moi` : une approche ou un rechargement, au moins la frappe qu'il prépare ; la Focalisation, qui n'a
 *  pas de cible, avec la menace qu'elle vise, comme un geste sur soi (`DecisionDeLIA.peser`). */
export function noteDe({ action, utilite, peser }: DecisionDeLIA, moi: Combatant, foe: Combatant | null, cat: Catalogue): number {
  const prepare = (action.kind === 'deplacement' && !action.fuite) || action.kind === 'rechargement';
  if (action.kind === 'focalisation') return utilite + peser(moi, 0);
  if (!prepare || !foe) return utilite;
  const frappe = bestAttackEV(moi, foe, cat);
  return Math.max(utilite, peser(foe, frappe, () => frappe));
}

/** Ce que vaut la décision de l'acteur (`noteDe`) sur une bataille clonée que `changer` a transformée. */
export function noteApres(x: Plateau, changer: (battle: BattleState, moi: Combatant) => Partial<BattleState> | void): number {
  const battle: BattleState = { ...x.battle, combatants: structuredClone(x.battle.combatants) };
  const moi = garanti(inBattleId(battle, x.moi.id), x.moi.id, 'acteur de la bataille clonée');
  const apres = { ...battle, ...changer(battle, moi) };
  const etat = { ...x.s, battle: apres };
  return noteDe(decisionNotee(buildAiInput(moi, () => etat)), moi, x.foe, x.cat);
}

export const chanceDuSien = (x: Plateau, test: TestDesigne, difficulty: Difficulty = DIFFICULTE_PAR_DEFAUT): number => chanceDuTest(test, x.moi, x.moi, difficulty, x.cat);
export const armeDeMelee = (c: Combatant) => c.weapons.find((w) => w.type === 'melee');
/** L'élan que `sujet` ne peut plus dépenser. */
export const sansElan = (perdu: number) => (clone: Combatant): void => poserLElan(clone, Math.max(0, elanDe(clone) - perdu));

/** L'acteur, libre de tout contact, peut-il marcher, puis jouer l'Action `action` là où il arrive ? */
export const marcheEtAgit = ({ s, battle, moi, cat, input }: Plateau, action: ActionId): boolean => input.movement > 0 && !adversairesEngages({ active: moi, battle }, cat).length
  && actionGate(action, { active: moi, battle, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s }).ok;

/** Les Blessures que `c` attend de `foe` à la tête, là où les PA dépendent du dé (`paIgnoresParLaTouche`), en moyenne des cent
 *  dés. LDB 14 l.30 ; LDB 63 l.84 */
function coupsALaTete(x: Plateau, foe: Combatant, c: Combatant): number {
  const arme = armeDeMelee(foe);
  if (!arme) return 0;
  const touche = Math.round(100 * hitProbability(foe, c, arme, { kind: 'melee' }, x.cat));
  const degats = effectiveWeaponDamage(arme, forceDuPorteur(foe, x.cat), x.cat);
  return Array.from({ length: touche }, (_, i) => i + 1).filter((de) => localisationTouchee(reverseRoll(de), c, x.cat) === 'tete')
    .reduce((n, de) => n + coupSansJet(arme, foe, c, 'tete', degats, { roll: de, critical: false }, x.cat).blessures, 0) / 100;
}

/** ADE3 25 l.34 */
export function basculerLaVisiere(x: Plateau, { geste }: Offre): readonly Evaluation[] {
  const bascule = (c: Combatant): void => {
    const casque = c.items?.find((i) => i.uid === geste?.args[0]);
    if (casque) casque.visiereOuverte = casque.visiereOuverte ? undefined : true;
  };
  const apres = structuredClone(x.moi);
  bascule(apres);
  const engages = adversairesEngages({ active: x.moi, battle: x.battle }, x.cat);
  const tete = (engages.length ? engages : x.foe ? [x.foe] : []).reduce((n, foe) => n + coupsALaTete(x, foe, x.moi) - coupsALaTete(x, foe, apres), 0);
  return [{ valeur: gainDuClone(x, x.moi, HORIZON_DE_BENEFICE, bascule) + HORIZON_DE_BENEFICE * tete }];
}

/** Une munition qui frappe mieux que celle retenue, sans décharger l'arme. LDB 62 l.333 */
export function approvisionner(x: Plateau, { args: { weaponUid, ammoUid } }: Offre): readonly Evaluation[] {
  const { s, moi, foe, cat, battle: { combatants: combattants } } = x;
  const arme = moi.weapons.find((w) => w.uid === weaponUid);
  if (!arme || !foe || chambrePleine(moi, arme)) return [];
  const servi = moi.mannedPoste?.item.uid === weaponUid;
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  const ctx = contexteDesCoups(x.get), voile = voileDuLieu(s, moi);
  const tir = (choisir: boolean): number => {
    const tireur = structuredClone(moi);
    const arc = garanti(tireur.weapons.find((w) => w.uid === weaponUid), ammoUid ?? '', 'arme à approvisionner');
    const poste = servi ? tireur.mannedPoste : undefined;
    if (choisir) choisirLaMunition(resolveTrapping, tireur, arc, ammoUid, poste, cat);
    loadWeapon(resolveTrapping, tireur, arc, poste, cat);
    return Math.max(0, degatsDeLaFrappe(ctx, tireur, foe, firedWeapon(resolveTrapping, s.scene, tireur, foe, arc.uid, combattants, undefined, undefined, cat, false, voile), { dist: distanceDeCombat(s.scene, moi, foe, cat, voile) }, cat));
  };
  return [{ valeur: HORIZON_DE_BENEFICE * (tir(true) - tir(false)) }];
}

/** Ce que gagne l'acteur à tenir l'objet `objet`. */
const enMain = (x: Plateau, objet: ItemInstance): number => gainDuClone(x, x.moi, HORIZON_DE_BENEFICE, (c) => recevoirEnMainLibre(c, structuredClone(objet), [], undefined, x.cat));

/** L'arme au sol que l'acteur reprend en main. CRB 036 l.80 */
export function reprendreLArme(x: Plateau, { args: { entityId, pickKey } }: Offre): readonly Evaluation[] {
  const [objet] = (entityId !== undefined && x.s.objetsAuSol[entityId]) || [];
  return objet && objet.uid === pickKey ? [{ valeur: enMain(x, objet) }] : [];
}

/** La marche jusqu'à portée d'un objet au sol : elle engage l'Action qui le reprend. LDB 10 l.304 ; CRB 036 l.80 */
export const marcherVersLArme: ValeurDuGeste = (x) => {
  const { s, battle, moi, cat } = x;
  const { scene } = s;
  if (!scene || !marcheEtAgit(x, 'ramassage')) return [];
  const loin = scene.entities.filter((e) => s.objetsAuSol[e.id] && !decorInapercu(s, e) && !aPorteeDe(scene, moi.pos!, e, cat));
  if (!loin.length) return [];
  const cases = [...casesDuMouvement(scene, battle, moi, cat)].map(([cle, cout]) => ({ vers: tileFromKey(cle), cout }));
  return loin.flatMap((e): Evaluation[] => {
    const valeur = enMain(x, s.objetsAuSol[e.id][0]);
    const but = valeur > 0 && maxBy(cases.filter(({ vers }) => aPorteeDe(scene, vers, e, cat)), ({ cout }) => -cout);
    return but ? [{ valeur, marche: true, economie: 'action', geste: { verbe: 'cliquerLaCase', args: [but.item.vers, undefined, { confirm: true }] } }] : [];
  });
};

/** L'arme rendue à l'acteur, contre l'adversaire qu'elle ne tient plus. LDB 62 l.256 */
export function libererLArme(x: Plateau, { args: { weaponUid } }: Offre): readonly Evaluation[] {
  return [{
  utilite: noteApres(x, (battle) => { for (const c of battle.combatants) retirerLesPions(c, (p) => p.armeQuiEntrave === weaponUid, [], x.cat); }) - noteDe(x.decision, x.moi, x.foe, x.cat),
  valeur: x.battle.combatants.reduce((n, c) => n + pourLActeur(x, c, gainDuClone(x, c, HORIZON_DE_BENEFICE, (clone) => { retirerLesPions(clone, (p) => p.armeQuiEntrave === weaponUid, [], x.cat); })), 0),
}];
}

/** Les PA du bouclier prêtés jusqu'à la fin du Round, contre leur prix. CRB 021 l.592 */
export function preterLeBouclier(x: Plateau, { args }: Offre): readonly Evaluation[] {
  const allie = alliesSansBouclier(x.s.scene, x.battle, x.moi, x.cat).find((c) => c.id === args.targetId);
  const prix = prixDeLaReaction(x.ops.elan, x.moi, bouclierUtilisable(x.moi, x.cat), 'porteBouclierPreteSesPa', x.cat);
  if (!allie || prix === null) return [];
  const pa = paDuBouclier(x.moi, x.cat);
  return [{ cible: allie, valeur: gainDuClone(x, allie, 1, (c) => cloneSousLesOps(c, [{ op: 'ap', amount: pa, durationRounds: 1 }], { kind: 'action', id: 'protection-du-bouclier' }, x.cat)) + gainDuClone(x, x.moi, 1, sansElan(prix)) }];
}

// ── La magie, la réserve et la monture ────────────────────────────────────────────────────────────────────────

/** Ce que le Sort donne aux adversaires ou ôte aux siens, à la chance du Test, au NI qu'un Round en atteint.
 *  LDB 46 l.161-165 */
export function dissiper(x: Plateau, { args: { spellId, casterId } }: Offre): readonly Evaluation[] {
  const { s, battle, moi, cat } = x;
  const vise = sortsDissipables(s).find((d) => d.spellId === spellId && d.casterId === casterId);
  const etape = vise && etapeDeDissipation(x.get, moi, vise);
  if (!vise || !etape?.teste || 'puissance' in etape.teste) return [];
  const chance = chancesDuJet(s, { ...jetDeLEtape(etape), teste: etape.teste }, cibleDe(etape)) * Math.min(1, Math.max(1, drsMedians(cat).drDOption) / Math.max(1, vise.ni));
  const lanceur = inBattleId(battle, casterId) ?? moi;
  const duSortSeul: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: spellOps(entreeDe('spells', vise.spellId, cat)?.effects, 'target').filter((op) => op.op !== 'condition') } };
  const duSort = battle.combatants.filter((c) => !c.dead).reduce((n, c) => {
    if (c.summon && c.summon.spellId === spellId && c.summon.byId === casterId) return n - pourLActeur(x, c, HORIZON_DE_BENEFICE * bestAttackEV(c, effectivelyHostile(moi, c) ? moi : x.foe, cat));
    const apres = structuredClone(c);
    dissipateSpell([apres], vise.spellId, casterId, [], cat);
    // Ses États se comptent par ce que vaut de les lui retirer, le reste par ce que le Sort sert son lanceur.
    const pions = c.conditions.reduce((m, { id }) => {
      const value = stacks(c, id, cat) - stacks(apres, id, cat);
      return value > 0 ? m + opValue({ op: 'removeCondition', id: { id }, value }, moi, c, x.ops) : m;
    }, 0);
    const porte = (c.activeEffects?.length ?? 0) > (apres.activeEffects?.length ?? 0);
    const servi = porte ? valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'victime', flow: duSortSeul }] }, lanceur, [apres], { ...x.ops, sourceSpellId: vise.spellId }) : 0;
    return n + pourLActeur(x, c, pions) - pourLActeur(x, lanceur, servi);
  }, 0);
  return [{ valeur: chance * duSort }];
}

/** Un Point de Détermination contre ce que la décision y gagne ; celui d'un héros reste à son joueur. LDB 17 l.59-61 */
export function depenserLaDetermination(atteint: (c: Combatant) => boolean, changer: (c: Combatant, cat: Catalogue) => void): ValeurDuGeste {
  return (x) => (reserveALIA(x.moi) && atteint(x.moi)
  ? [{ utilite: noteApres(x, (_, moi) => changer(moi, x.cat)) - noteDe(x.decision, x.moi, x.foe, x.cat) }] : []);
}

/** La frappe de la monture, son Test réussi si elle n'est pas dressée. AA 67 l.15, l.29-38 */
export function dirigerLaMonture(x: Plateau, { args: { targetId } }: Offre): readonly Evaluation[] {
  const monture = mountOf(x.battle, x.moi);
  const cible = inBattleId(x.battle, targetId);
  if (!monture || !cible) return [];
  const chance = montureNonDressee(monture, x.cat) ? chanceDuSien(x, { skill: chevaucher(monture, x.cat) }, testDeRegle(DIRIGER, 'diriger', x.cat).difficulty) : 1;
  const valeur = chance * bestAttackEV(monture, cible, x.cat);
  return [{ cible, valeur, blessures: () => valeur }];
}

/** Les Rounds de l'horizon où l'acteur monte une bête calmée, au rythme que son Test en retire les pions. AA 67 l.48 */
export function calmerLaMonture(x: Plateau, { geste }: Offre): readonly Evaluation[] {
  const monture = mountOf(x.battle, x.moi);
  const etat = geste?.args[0];
  const calme = entreeDe('regles', 'calmer-la-monture', x.cat)?.calmeDeLaMonture;
  if (!monture || typeof etat !== 'string' || !calme) return [];
  const test = testDeRegle('calmer-la-monture', 'calmer', x.cat);
  const parRound = chanceDuSien(x, { skill: chevaucher(monture, x.cat) }, test.difficulty) * (calme.aLaReussite + slBonus(drsMedians(x.cat), calme.parDR));
  const rounds = parRound > 0 ? Math.ceil(stacks(monture, etat, x.cat) / parRound) : Infinity;
  if (rounds >= HORIZON_DE_BENEFICE) return [];
  const enSelle = noteApres(x, (battle, moi) => { retirerLEtat(garanti(mountOf(battle, moi), moi.id, 'monture à calmer'), etat, 'tous', x.cat); return { acted: false }; });
  return [{ leve: 'montureEmportee', utilite: (HORIZON_DE_BENEFICE - rounds) * (enSelle - noteDe(x.decision, x.moi, x.foe, x.cat)) }];
}

/** Le combat à pied, son Mouvement pris ce Round, plutôt que la monture qui fuit, n'agit plus ou ne mène nulle part. LDB 14 l.173 ; AA 67 l.48 */
export function mettrePiedATerre(x: Plateau): readonly Evaluation[] {
  const { scene } = x.s;
  const monture = mountOf(x.battle, x.moi);
  const { imposee, action } = x.decision;
  if (!monture || !scene || !(imposee === 'montureEmportee' || isActionLocked(monture, x.cat) || (action.kind === 'fin' && !x.battle.acted))) return [];
  const aPied = (mouvementPris: boolean): number => noteApres(x, (battle, moi) => {
    dismount(battle, scene, moi, []);
    return mouvementPris ? prendreToutLeMouvement(battle, moi, echelleDe(scene), x.cat) : {};
  });
  const enSelle = HORIZON_DE_BENEFICE * noteDe(x.decision, x.moi, x.foe, x.cat);
  return [{ leve: 'montureEmportee', utilite: aPied(true) + (HORIZON_DE_BENEFICE - 1) * aPied(false) - enSelle }];
}
