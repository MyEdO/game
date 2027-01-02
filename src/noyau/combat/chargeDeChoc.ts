/**
 * La Charge d'un couple dont la monture porte la capacité `chargeDeChoc` : elle renverse les créatures plus petites sur son passage,
 * qui esquivent ou frappent, chacune de celles qu'elle renverse la ralentit, et elle frappe au bout. AA 68 l.23-27
 */
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { derivedStake } from '../../data/schemas/catalogue/enjeuDeCascade';
import { combatValue } from '../../engine/modeDeCombat';
import { canTakeAction } from '../../engine/porteeDUnTest';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { chargeAdvantage, setEngaged } from '../../engine/engagement';
import { EMPTY_FLOW, flowFromEffects, testFlow } from '../../engine/flowCore';
import { casesDansLaPortee } from '../../engine/grid';
import { nomDe } from '../../engine/nom';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { effectivelyHostile } from '../../engine/relations';
import { sizeGap, tailleCourante } from '../../engine/size';
import { testValue } from '../../engine/skills';
import { isInanimate } from '../../engine/structures';
import { traitCapability } from '../../engine/traits/dispatch';
import type { Combatant, EffectSource, Weapon } from '../../engine/types';
import { echelleDe } from '../../geometry/grid';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { libelleDeLEntite } from '../codex/mots/noms';
import { drainPendingLog } from '../effets/journal';
import { journaliser } from '../combatLog';
import { armerLaSuite } from './tourDeLIA';
import { maybeRunEnemyTurn } from './passageDuTour';
import { attackPlan } from './resolution';
import { budgetDeCharge } from './deplacement';
import { declarerLaCharge } from './gratuites';
import { markActed, noteApproachMove, porteursDuDeplacement, scellerLeDeplacement } from './tourPilote';
import type { AttackOption } from '../effetsDeManoeuvre';
import { tourEnCoursDe, type BattleState } from '../etatDeBataille';
import type { Get, Set } from '../flowTypes';
import { aAgiCeRound, inBattleId } from '../monde/combatants';
import { enPas, moveEnv, premierHeurt } from '../monde/combatGeometry';
import { distanceAuSol } from '../monde/footprint';
import { enCourant, reachable, tileKey, type Pt } from '../monde/path';
import { meleeWeaponInRange, prendreToutLeMouvement, mountOf, mouvementDeMarche } from '../mount';
import { agressionDe, enfreint, franchirLaPorte } from '../infraction';
import { jouerLAgression } from '../declenchement';
import type { CascadeStep } from '../pendings/cascade';
import type { ChargeDeChoc } from '../pendings/fuite';
import type { AttaqueDue } from '../pendings/attaque';
import { pushChoice } from '../rollSeam';
import { tenuParUnHumain } from '../sieges';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { frapperAuBout, menerAuBout } from './approche';
import { emettreLeDeplacement } from '../combatPlacement';
import { memeCase } from '../monde/seating';
import { routeTriggeredTest } from './testsSubis';
import { runCombatFlow } from './triggeredTest';

const FICHE = 'cavalerie-de-choc';
const SOURCE: EffectSource = { kind: 'regle', id: FICHE };
/** La clé du choix qui ne frappe personne. */
const ESQUIVER = 'esquiver';

const ficheDe = (cat: Catalogue) => garanti(entreeDe('regles', FICHE, cat)?.renversement, FICHE, 'renversement de la Charge');

/** Les créatures que le couple de `chargeur` renverse s'il leur passe dessus : adverses, debout, plus petites que `monture`. */
const renversables = (battle: BattleState, chargeur: Combatant, monture: Combatant, passees: readonly string[], cat: Catalogue): Combatant[] =>
  battle.combatants.filter((c) => !!c.pos && !c.mountId && !passees.includes(c.id) && !isInanimate(c) && !isOutOfAction(c, cat)
    && effectivelyHostile(chargeur, c) && sizeGap(tailleCourante(c), tailleCourante(monture), cat) < 0);

/** Ouvre la Charge de `chargeur` sur `cible` par `chemin` quand sa monture y renverse quelqu'un (`premierHeurt`) : le joueur renverse ou
 *  écarte, l'IA renverse. Rend `false` quand la Charge ne renverse personne. AA 68 l.23 ; LDB 85 l.373-374 */
export function ouvrirLaChargeDeChoc(
  get: Get, set: Set, chargeur: Combatant, cible: Combatant, chemin: readonly Pt[], option: Pick<AttackOption, 'freeManeuverId' | 'weaponUid' | 'reach' | 'forceMelee'> & Pick<AttaqueDue, 'coutPaye'>,
): boolean {
  const { battle, scene, catalogue: cat } = get();
  const monture = battle && mountOf(battle, chargeur);
  if (!battle || !scene || !chargeur.pos || !monture || !traitCapability(monture, 'chargeDeChoc', cat)) return false;
  const pas = enPas(scene, chemin);
  const heurt = premierHeurt(scene, monture, pas, renversables(battle, chargeur, monture, [cible.id], cat), cat);
  if (!heurt) return false;
  const { freeManeuverId, weaponUid, reach, forceMelee, coutPaye } = option;
  const portee = budgetDeCharge(battle, chargeur, null, echelleDe(scene), cat);
  const charge: ChargeDeChoc = {
    chargeurId: chargeur.id, cibleId: cible.id, depart: { ...chargeur.pos }, chemin: pas, portee, budget: portee, passees: [cible.id],
    offre: { ...(freeManeuverId ? { freeManeuverId } : {}), ...(weaponUid ? { weaponUid } : {}), ...(reach != null ? { reach } : {}), ...(forceMelee ? { forceMelee } : {}), ...(coutPaye ? { coutPaye } : {}) },
  };
  set({ battle: { ...battle, ...prendreToutLeMouvement(battle, chargeur, echelleDe(scene), cat), action: null, preview: null } });
  noteApproachMove(chargeur, charge.depart, pas[pas.length - 1]);
  set({ battle: scellerLeDeplacement(get, set) }); // LDB 21 l.27
  if (!tenuParUnHumain(get(), chargeur.id)) reprendreLaChargeDeChoc(get, set, chargeur, charge, true);
  else pushChoice(set, (index) => ({
    id: `chargeDeChoc-${chargeur.id}-${index}`, kind: 'chargeDeChoc', actorId: chargeur.id, icon: 'journal/charge',
    label: t('step.chargeDeChoc'), stake: derivedStake(SOURCE, cat),
    options: [
      { key: 'renverser', label: t('choix.renverser'), detail: t('choix.renverser.detail') },
      { key: 'ecarter', label: t('choix.ecarter'), detail: t('choix.ecarter.detail') },
    ],
    defaultChoice: 'renverser', meta: { chargeDeChoc: charge },
  }));
  return true;
}

/** Les créatures que la Charge `c` renverse si elle va au bout de son chemin. */
function surLePassage(get: Get, chargeur: Combatant, c: ChargeDeChoc): Combatant[] {
  const { battle, scene, catalogue: cat } = get();
  const monture = battle && mountOf(battle, chargeur);
  if (!battle || !scene || !monture) return [];
  const heurtes: Combatant[] = [];
  for (;;) {
    const heurt = premierHeurt(scene, monture, c.chemin, renversables(battle, chargeur, monture, [...c.passees, ...heurtes.map((x) => x.id)], cat), cat);
    if (!heurt) return heurtes;
    heurtes.push(heurt.corps);
  }
}

/** La Charge `charge` que retenait le choix de `chargeur`, ou son Test : `renverse`, elle renverse les créatures de son passage, acte de cavalier
 *  que juge la porte ; sinon elles comptent toutes pour passées, comme pour qui, sans joueur, verrait son dieu protéger l'une d'elles.
 *  LDB 40 l.25-31 ; LDB 41 l.76 ; LDB 85 l.373-374 ; AA 68 l.23 */
export function reprendreLaChargeDeChoc(get: Get, set: Set, chargeur: Combatant, charge: ChargeDeChoc, renverse: boolean): void {
  const { battle, gameTime, catalogue: cat } = get();
  const faits = renverse ? surLePassage(get, chargeur, charge).map(agressionDe) : [];
  const passe = !renverse || (!tenuParUnHumain(get(), chargeur.id) && enfreint(chargeur, faits, gameTime, cat)) ? 'perdu'
    : franchirLaPorte(get, set, chargeur, faits, { mode: 'renversement', charge }, { enchaine: true });
  if (passe === 'attend') return;
  suivre(get, set, chargeur, passe === 'perdu' ? { ...charge, passees: (battle?.combatants ?? []).map((x) => x.id) } : { ...charge, passe });
}

const verser = (get: Get, set: Set): void => { journaliser(get, set, [], undefined, { extra: drainPendingLog(get, set) }); };

/** Le pas joué va au journal, et la Charge `charge` reprend quand rien ne tient plus la main, une fois glissés les corps de `glisses`
 *  (`armerLaSuite`). `pendant` : ce qui se joue avant sa reprise, et peut la ralentir (`ralentirLaCharge`). */
function suivre(get: Get, set: Set, chargeur: Combatant, charge: ChargeDeChoc, glisses?: readonly string[], pendant?: () => void): void {
  verser(get, set);
  armerLaSuite(get, set, chargeur, { kind: 'chargeDeChoc', charge }, 0, glisses, pendant && (() => { pendant(); verser(get, set); }));
}

/** Une créature renversée ôte `ralentissement` au Mouvement qui reste à la Charge de `monture`. AA 68 l.25 */
export function ralentirLaCharge(get: Get, monture: Combatant | undefined): void {
  const { battle, scene, catalogue: cat } = get();
  const geste = battle && monture?.riderId ? tourEnCoursDe(battle, monture.riderId)?.suite?.geste : undefined;
  if (geste?.kind !== 'chargeDeChoc') return;
  geste.charge = { ...geste.charge, budget: Math.max(0, geste.charge.budget - casesDansLaPortee(ficheDe(cat).ralentissement, echelleDe(scene))) };
}

/** La Charge `c` avance d'un temps : la créature qui a frappé encaisse, le couple va jusqu'à la suivante, qui répond, puis il frappe au bout. Le couple défait ou l'un des deux hors de combat, elle s'arrête. AA 68 l.23-27 */
export function poursuivreLaChargeDeChoc(get: Get, set: Set, c: ChargeDeChoc): void {
  const { battle, scene, catalogue: cat } = get();
  const chargeur = inBattleId(battle, c.chargeurId);
  const monture = battle && chargeur && mountOf(battle, chargeur);
  if (!battle || !scene || battle.over || !chargeur?.pos) return;
  if (!monture || isOutOfAction(chargeur, cat) || isOutOfAction(monture, cat)) return frapper(get, set, c, chargeur, undefined);
  const { riposteDe, ...libre } = c;
  const riposteuse = inBattleId(battle, riposteDe);
  if (riposteuse && !isOutOfAction(riposteuse, cat)) {
    return suivre(get, set, chargeur, libre, undefined, () => {
      runCombatFlow({ get, set, target: riposteuse, caster: monture, label: libelleDeLEntite(SOURCE, cat), opsCtx: { source: SOURCE } }, renversement(cat));
    });
  }
  const atteinte = reachable(scene, chargeur.pos, c.budget, enCourant(moveEnv(scene, battle, monture, cat)), cat);
  const cout = (p: Pt, i: number): number | undefined => (i ? atteinte.get(tileKey(p.x, p.y, p.z ?? 0)) : 0);
  const auPlusLoin = (fin: number): number => c.chemin.slice(0, fin).reduce((loin, p, i) => (cout(p, i) === undefined ? loin : i), 0);
  const bout = auPlusLoin(c.chemin.length);
  const heurt = premierHeurt(scene, monture, c.chemin.slice(0, bout + 1), renversables(battle, chargeur, monture, c.passees, cat), cat);
  const arret = heurt ? auPlusLoin(heurt.pas) : bout;
  if (arret > 0) {
    const troncon = c.chemin.slice(0, arret + 1);
    const reste: ChargeDeChoc = { ...libre, chemin: c.chemin.slice(arret), budget: c.budget - cout(c.chemin[arret], arret)! };
    const part = memeCase(chargeur.pos, c.depart);
    const { glisses } = menerAuBout(get, set, chargeur, troncon[arret], troncon, 'charge');
    if (part) emettreLeDeplacement(get, set, chargeur);
    return suivre(get, set, chargeur, reste, glisses);
  }
  if (heurt) renverser(get, set, libre, chargeur, monture, heurt.corps);
  else conclure(get, set, libre, chargeur);
}

/** Les Dégâts d'une créature renversée, lus sur la monture qui la renverse et qu'elle ralentit. AA 68 l.23-25 ; LDB 13 l.137-145 */
const renversement = (cat: Catalogue): Flow =>
  flowFromEffects<Effect>([{ type: 'ops', on: 'target', ops: [{ op: 'ralentirLaCharge' }, { op: 'wounds', amount: ficheDe(cat).damage, ignoreTB: false, ignoreAP: false, localisationAuHasard: true }] }]);

/** L'arme en main dont `victime` peut frapper `corps`, à l'Allonge ; aucune si elle a déjà agi ce Round ou ne peut agir. AA 68 l.27 */
const armeDeLaRiposte = (get: Get, victime: Combatant, corps: Combatant): Weapon | undefined => {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || aAgiCeRound(battle, victime.id) || !canTakeAction(victime, cat)) return undefined;
  const arme = meleeWeaponInRange(scene, battle, victime, corps, cat);
  return arme?.hand ? arme : undefined;
};

/** `victime`, renversée par la Charge `c`, à qui `chargeur` s'en prend, esquive ou frappe la monture ou son cavalier : au choix du joueur qui la tient ; l'IA frappe
 *  quand son arme vaut mieux que son Esquive, le corps le plus entamé. AA 68 l.23, l.27 ; LDB 40 l.25-31 */
function renverser(get: Get, set: Set, c: ChargeDeChoc, chargeur: Combatant, monture: Combatant, victime: Combatant): void {
  const cat = get().catalogue;
  const suite: ChargeDeChoc = { ...c, passees: [...c.passees, victime.id] };
  journaliser(get, set, jouerLAgression(get, set, garanti(c.passe, victime.id, 'laissez-passer du renversement'), chargeur, victime), 'etat', { actorId: chargeur.id });
  const frappables = [monture, chargeur].flatMap((corps) => { const arme = armeDeLaRiposte(get, victime, corps); return arme ? [{ corps, arme }] : []; });
  if (frappables.length && tenuParUnHumain(get(), victime.id)) {
    return pushChoice(set, (index) => ({
      id: `reponseALaCharge-${victime.id}-${index}`, kind: 'reponseALaCharge', actorId: victime.id, icon: 'journal/charge',
      label: t('step.reponseALaCharge', { monture: nomDe(monture) }), stake: derivedStake(SOURCE, cat),
      options: [{ key: ESQUIVER, label: t('choix.esquiverLaCharge') }, ...frappables.map(({ corps }) => ({ key: corps.id, label: t('choix.frapperLaCharge', { cible: nomDe(corps) }) }))],
      defaultChoice: ESQUIVER, meta: { chargeDeChoc: { ...suite, riposteDe: victime.id } },
    }));
  }
  const esquive = testValue(victime, { skill: testDeRegle(FICHE, 'esquiver', cat).skill }, undefined, cat);
  const mieux = frappables.filter(({ arme }) => combatValue(victime, 'melee', arme, cat) > esquive).map(({ corps }) => corps);
  repondre(get, set, suite, chargeur, victime.id, mieux.reduce<Combatant | undefined>((m, corps) => (m && m.wounds.current <= corps.wounds.current ? m : corps), undefined)?.id);
}

/** La créature `victimeId`, renversée par `c`, frappe `cibleId`, puis encaisse si la Charge se poursuit ; sans cible, elle tente l'Esquive.
 *  AA 68 l.23, l.27 */
function repondre(get: Get, set: Set, c: ChargeDeChoc, chargeur: Combatant, victimeId: string | undefined, cibleId: string | undefined): void {
  const { battle, catalogue: cat } = get();
  const victime = inBattleId(battle, victimeId), monture = battle && mountOf(battle, chargeur);
  if (!victime || !monture) return suivre(get, set, chargeur, c);
  if (cibleId === undefined) {
    return suivre(get, set, chargeur, c, undefined, () => {
      routeTriggeredTest(get, set, victime, monture, testFlow<Effect>(testDeRegle(FICHE, 'esquiver', cat), EMPTY_FLOW, renversement(cat)),
        { idNeuf: get().forgerUnId, caster: monture, auteurId: monture.id, source: SOURCE });
    });
  }
  runCombatFlow({
    get, set, target: victime, caster: victime, label: libelleDeLEntite(SOURCE, cat), opsCtx: { source: SOURCE },
    freeAttack: { targetId: cibleId, cap: (victime.freeAttacksThisRound?.[FICHE] ?? 0) + 1, key: FICHE },
  }, flowFromEffects<Effect>([{ type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] }]));
  suivre(get, set, chargeur, { ...c, riposteDe: victime.id });
}

/** Le couple au bout de sa Charge : les créatures adverses à l'Allonge sont Engagées, et elle frappe la cible rejointe, sinon l'une
 *  d'elles, au choix du joueur. AA 68 l.25 */
function conclure(get: Get, set: Set, c: ChargeDeChoc, chargeur: Combatant): void {
  const { battle, catalogue: cat } = get();
  const visee = inBattleId(battle, c.cibleId);
  const aLAllonge = (battle?.combatants ?? []).filter((x) => !!x.pos && !isInanimate(x) && !isOutOfAction(x, cat) && effectivelyHostile(chargeur, x)
    && attackPlan(get, chargeur, x, c.offre).kind === 'attaque');
  const cibles = c.chemin.length === 1 ? aLAllonge.filter((x) => x === visee) : aLAllonge;
  const preferee = cibles.find((x) => x === visee) ?? cibles[0];
  journaliser(get, set, aLAllonge.flatMap((x) => setEngaged(chargeur, x, cat)), 'detail', { actorId: chargeur.id });
  if (cibles.length < 2 || !preferee || !tenuParUnHumain(get(), chargeur.id)) return frapper(get, set, c, chargeur, preferee);
  pushChoice(set, (index) => ({
    id: `cibleDeLaCharge-${chargeur.id}-${index}`, kind: 'cibleDeLaCharge', actorId: chargeur.id, icon: 'action/attaquer', label: t('step.cibleDeLaCharge'),
    options: cibles.map((x) => ({ key: x.id, label: nomDe(x) })), defaultChoice: preferee.id, meta: { chargeDeChoc: c },
  }));
}

/** La Charge finie se déclare sur `cible` et frappe ; sans cible, son Mouvement et l'Action qu'elle engageait sont pris. AA 68 l.25 ;
 *  LDB 15 l.35-37 */
function frapper(get: Get, set: Set, c: ChargeDeChoc, chargeur: Combatant, cible: Combatant | undefined): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return;
  if (!cible?.pos) {
    chargeur.chargedThisTurn = true;
    set({ battle: { ...markActed(get, set), action: null } });
    return maybeRunEnemyTurn(get, set);
  }
  const echelle = echelleDe(scene), { coutPaye, freeManeuverId, weaponUid } = c.offre;
  const elance = { ...(mountOf(battle, chargeur) ?? chargeur), pos: c.depart };
  declarerLaCharge(get, set, chargeur, cible, chargeAdvantage(mouvementDeMarche(battle, chargeur, cat), distanceAuSol(scene, elance, { ...cible, pos: cible.pos }, cat), c.portee, echelle));
  frapperAuBout(get, set, chargeur, cible, { attackerId: chargeur.id, targetId: cible.id, location: null, result: null, ...(freeManeuverId ? { freeManeuverId } : {}), ...(weaponUid ? { weaponUid } : {}) },
    coutPaye, porteursDuDeplacement(battle, chargeur));
}

/** Reprend la Charge que l'étape `step` faisait attendre, sur l'option choisie. */
const reprendre = (get: Get, step: CascadeStep, suite: (c: ChargeDeChoc, chargeur: Combatant, choix: string) => void): undefined => {
  const c = step.meta?.chargeDeChoc;
  const chargeur = c && inBattleId(get().battle, c.chargeurId);
  if (c && chargeur && step.chosen !== undefined) suite(c, chargeur, step.chosen);
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['chargeDeChoc', 'reponseALaCharge', 'cibleDeLaCharge'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    chargeDeChoc: (get, set, step) => reprendre(get, step, (c, chargeur, choix) =>
      reprendreLaChargeDeChoc(get, set, chargeur, c, choix === 'renverser')),
    reponseALaCharge: (get, set, step) => reprendre(get, step, ({ riposteDe, ...c }, chargeur, choix) => repondre(get, set, c, chargeur, riposteDe, choix === ESQUIVER ? undefined : choix)),
    cibleDeLaCharge: (get, set, step) => reprendre(get, step, (c, chargeur, choix) => frapper(get, set, c, chargeur, inBattleId(get().battle, choix))),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
