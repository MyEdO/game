/**
 * L'attaque de la seconde arme au cœur 5e, par le chemin de l'attaque gratuite : offerte après le coup de l'une des deux
 * armes tenues, payée au Momentum comme l'attaque achetée du Turn, gratuite et hors du compte du Turn pour un porteur
 * `secondeArmeSansMomentum`, jamais enchaînée, frappée de l'autre main (Pistolet compris), non opposée quand le premier
 * coup a touché et que l'arme porte la Parade. Le cœur 4e garde le Maniement de deux armes du LDB.
 * CRB 036 l.209-215 ; CRB 037 l.17, l.21 ; CRB 021 l.230-232 ; CRB 086 l.246 ; #6163
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { elanDe, poserLElan } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { issueDuCoupDeTest } from '../engine/journal.testkit';
import type { Combatant, Main, Weapon } from '../engine/types';
import { catalogueDuBanc, JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { lesDesA } from './battleRng.testkit';
import { bus, EVT, type ChargeDAttaque } from './bus';
import { applyAttackResult } from './combat/toucheDuCoup';
import { buildAiInput } from './combat/vueIA';
import { fenetreDAttaque } from './fenetreDAttaque';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee, idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { emptyScene } from './monde/sceneNeuve';

const SOURCE = { book: 'core-rulebook-5e', page: 167 } as const;
const PARADE = 'parade-de-fixture';
const DEUX_ARMES = 'deux-armes-de-fixture';
const TIR_AU_CONTACT = 'tir-au-contact-de-fixture';
const ASSAUT = 'assaut-de-fixture';
const FIXTURES = {
  'qualities.json': [
    { id: PARADE, type: 'qualities', label: 'Parade de fixture', polarite: 'atout', subType: 'arme', desc: '', source: SOURCE, capabilities: { parade: true } },
    { id: TIR_AU_CONTACT, type: 'qualities', label: 'Tir au contact de fixture', polarite: 'atout', subType: 'arme', desc: '', source: SOURCE, capabilities: { canFireWhileEngaged: true } },
  ],
  'talents.json': [
    { id: DEUX_ARMES, type: 'talents', label: 'Deux armes de fixture', max: 1, test: null, desc: '', specs: [], source: SOURCE, combat: { secondeArmeSansMomentum: true } },
    // Une attaque gratuite à la touche, achetée au Momentum (le patron d'Assaut féroce).
    { id: ASSAUT, type: 'talents', label: 'Assaut de fixture', max: 1, test: null, desc: '', specs: [], source: SOURCE,
      effects: [{ trigger: 'onHit', on: 'soi', attackType: 'melee', flow: {
        kind: 'si', condition: { kind: 'compare', subject: { who: 'caster', field: 'advantage' }, op: '>=', value: 1 },
        alors: { kind: 'choix', invite: 'Assaut', icon: 'action/attaque-gratuite', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate', coutEnAvantage: 1 }] } } }, { id: 'non', label: 'Non' }] },
      } }] },
  ],
} satisfies Parameters<typeof catalogueAvec>[0];
const CAT_5E: Catalogue = catalogueAvec(FIXTURES, JEU_DE_TEST_5E.composition);

const arme = (uid: string, hand: Main, over: Partial<Weapon> = {}): Weapon =>
  ({ uid, label: uid, type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [], hand, hands: 1, ...over });
const CHARS = { 'capacite-de-combat': 50, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const ARMURE = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
const combattant = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant>): Combatant => (blessuresSurLeProfil({
  id, name: id, camp, pos: { x, y: 0 }, size: 'moyenne', characteristics: CHARS, skills: [], talents: [], advantage: elanFixe(0),
  conditions: [], wounds: blessuresDeBase(30), armour: ARMURE, weapons: [], ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), ...over,
}) as unknown as Combatant);

const touche = (over: Partial<AttackResult> = {}): AttackResult => ({
  hit: true, attackerRoll: 30, netSL: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, woundsLost: 0, location: 'corps',
  attackerDetail: { roll: 30, target: 50, success: true, sl: 2 }, defenderDetail: { roll: 80, target: 30, success: false, sl: -5, mode: 'parade' }, issue: issueDuCoupDeTest(over.hit ?? true), ...over,
} as unknown as AttackResult);
const rate = (): AttackResult => touche({
  hit: false, attackerRoll: 90, netSL: -5, advantageTo: 'defenseur',
  attackerDetail: { roll: 90, target: 50, success: false, sl: -4 } as never, defenderDetail: { roll: 10, target: 30, success: true, sl: 2, mode: 'parade' } as never,
});

let banc: Banc;
/** Un coup d'arme vu par l'hôte (`EVT.ANIM_ATTACK`) : l'arme, sa main, sa portée, s'il a été opposé et ses DR comptés. */
interface CoupDArme { uid?: string; hand?: Main; kind: 'melee' | 'distance'; opposee: boolean; dr?: number }
let coups: CoupDArme[];
let lache: () => void;
beforeEach(() => {
  coups = [];
  lache = bus.on(EVT.ANIM_ATTACK, (c: ChargeDAttaque) => {
    if (c.kind === 'melee' || c.kind === 'distance') coups.push({ uid: c.weapon.uid, hand: c.weapon.hand, kind: c.kind, opposee: !!c.result.defenderDetail, dr: c.result.attackerDetail?.drComptes });
  });
});
afterEach(() => lache());

/** Le duel de l'attaquant `a` (case 0) contre `d` (case 1), sous `cat`. */
function duel(a: Combatant, d: Combatant, cat: Catalogue = CAT_5E): { a: Combatant; d: Combatant } {
  banc = ouvrirLeBanc({ catalogue: cat });
  seedBattleRng(1);
  banc.setState({
    scene: emptyScene('scene-test', 8, 4), gameTime: 12 * 60,
    battle: { combatants: [a, d], order: [a.id, d.id], turn: 0, round: 1, log: [], acted: false, movementUsed: 0, movedPreAction: false, loadoutSwapped: false, reachable: new Map() } as never,
  });
  const b = banc.getState().battle!;
  return { a: b.combatants.find((c) => c.id === a.id)!, d: b.combatants.find((c) => c.id === d.id)! };
}
const vif = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const etapes = (): string[] => (banc.getState().pendingCascade?.participants ?? []).filter((s) => !s.committed).map((s) => s.kind);

/** Le héros `h` valide son attaque de l'arme `uid` contre `f`, au résultat posé `res`. */
function attaquer(uid: string, res: AttackResult): void {
  banc.setState({ ...attaquePosee({ attackerId: 'h', targetId: 'f', weaponUid: uid, location: 'corps', result: res } as never) });
  banc.getState().jetValider('cascade');
}
/** Le héros jette, puis valide, la frappe que sa fenêtre d'attaque tient. */
function lancerLaFrappe(): void {
  expect(attaqueEnCours(banc.getState())?.result, 'la fenêtre attend le jet du héros').toBeNull();
  lancerLAttaque(banc.getState());
  banc.getState().jetValider('cascade');
}
/** Le héros répond `reponse` à l'offre de la seconde arme. */
function repondre(reponse: 'oui' | 'non'): void {
  const p = banc.getState().pendingCascade!;
  const offre = p.participants[p.cursor];
  expect(offre.kind, 'l’offre de la seconde arme').toBe('choixDeclenche');
  banc.getState().jetRegler('cascade', 'choix', reponse, offre.id);
  banc.getState().jetValider('cascade');
}

const heros = (over: Partial<Combatant> = {}) => combattant('h', 'groupe', 0, { weapons: [arme('m', 'main'), arme('o', 'secondaire')], ...over });
const ennemi = () => combattant('f', 'ennemis', 1, { weapons: [arme('griffe', 'main')] });

describe('Seconde arme au cœur 5e (CRB 036 l.214)', () => {
  it('le Momentum gagné par le premier coup paie l’offre ; l’achat est l’attaque du Turn, frappée de l’autre main', () => {
    duel(heros(), ennemi());
    attaquer('m', touche());
    expect([elanDe(vif('h')), etapes()], 'Momentum acquis, puis l’offre').toEqual([1, ['choixDeclenche']]);
    repondre('oui');
    lancerLaFrappe();
    expect(vif('h').freeAttacksThisTurn?.momentum, 'l’attaque achetée du Turn').toBe(1);
    expect(vif('h').freeAttacksThisRound?.['secondeArme']).toBe(1);
    expect(coups.map((c) => [c.uid, c.hand]), 'la seconde frappe part de la main secondaire').toEqual([['m', 'main'], ['o', 'secondaire']]);
    expect(coups[1].dr, 'la main faible, −2 DR (CRB 036 l.215)').toBe(-2);
    expect(etapes(), 'pas d’enchaînement après l’attaque de la seconde arme').toEqual([]);
  });

  it('une seconde offre dans le même Turn est refusée (CRB 037 l.21)', () => {
    duel(heros(), ennemi());
    attaquer('m', touche());
    repondre('oui');
    lancerLaFrappe();
    poserLElan(vif('h'), 1);
    attaquer('m', touche());
    expect(etapes()).toEqual([]);
  });

  it('l’offre suit aussi un coup de la main secondaire, vers l’arme de la main principale', () => {
    duel(heros(), ennemi());
    attaquer('o', touche());
    repondre('oui');
    lancerLaFrappe();
    expect(coups.map((c) => c.uid)).toEqual(['o', 'm']);
    expect(coups[1].dr, 'la main principale, sans main faible').toBeUndefined();
  });

  it('après un raté qui a vidé le Momentum, pas d’offre (CRB 037 l.17)', () => {
    const { a } = duel(heros(), ennemi());
    poserLElan(a, 1);
    attaquer('m', rate());
    expect([elanDe(vif('h')), etapes()]).toEqual([0, []]);
  });

  it('Dual Wielder : offre après un raté, sans Momentum et hors du compte du Turn, jamais enchaînée (CRB 021 l.232)', () => {
    duel(heros({ talents: [{ talentId: idDeFixture('talent', DEUX_ARMES), times: 1 }] }), ennemi());
    attaquer('m', rate());
    expect(etapes()).toEqual(['choixDeclenche']);
    repondre('oui');
    lancerLaFrappe();
    expect(vif('h').freeAttacksThisTurn?.momentum, 'le Turn n’est pas marqué').toBeUndefined();
    expect(coups.map((c) => c.uid)).toEqual(['m', 'o']);
    expect(etapes(), 'pas d’enchaînement').toEqual([]);
  });

  it.each([
    ['arme Parry, premier coup touché : non opposée', [{ id: PARADE }], touche(), false],
    ['arme sans Parry : opposée', [], touche(), true],
  ] as const)('%s (CRB 086 l.246)', (_cas, qualites, premier, opposee) => {
    duel(heros({ weapons: [arme('m', 'main'), arme('o', 'secondaire', { qualities: [...qualites] })] }), ennemi());
    attaquer('m', premier);
    repondre('oui');
    lancerLaFrappe();
    expect(coups[1]?.opposee).toBe(opposee);
  });

  it('Dual Wielder, arme Parry après un premier coup raté : opposée (CRB 086 l.246)', () => {
    duel(heros({ talents: [{ talentId: idDeFixture('talent', DEUX_ARMES), times: 1 }], weapons: [arme('m', 'main'), arme('o', 'secondaire', { qualities: [{ id: PARADE }] })] }), ennemi());
    attaquer('m', rate());
    repondre('oui');
    lancerLaFrappe();
    expect(coups[1]?.opposee).toBe(true);
  });

  it('après le oui à une attaque gratuite à la touche qui a payé le Momentum, pas d’offre (CRB 037 l.21)', () => {
    duel(heros({ talents: [{ talentId: idDeFixture('talent', ASSAUT), times: 1 }] }), ennemi());
    attaquer('m', touche());
    expect(etapes(), 'l’offre de l’Assaut seule').toEqual(['choixDeclenche']);
    repondre('oui');
    lancerLaFrappe();
    expect(vif('h').freeAttacksThisTurn?.momentum, 'l’Assaut est l’achat du Turn').toBe(1);
    expect(etapes(), 'aucune étape « Frapper de l’autre main »').toEqual([]);
    expect(coups.map((c) => c.uid)).toEqual(['m', 'm']);
  });

  it('après le non à une attaque gratuite à la touche, l’offre de la seconde arme suit (CRB 036 l.214)', () => {
    duel(heros({ talents: [{ talentId: idDeFixture('talent', ASSAUT), times: 1 }] }), ennemi());
    attaquer('m', touche());
    repondre('non');
    expect(etapes()).toEqual(['choixDeclenche']);
    repondre('oui');
    lancerLaFrappe();
    expect(coups.map((c) => c.uid)).toEqual(['m', 'o']);
  });

  it('l’arme de l’autre main n’atteint plus la cible de la première : pas d’offre (lecture maison #6163)', () => {
    duel(heros({ pos: { x: 2, y: 0 }, weapons: [arme('m', 'main', { reach: 'Très longue' }), arme('o', 'secondaire')] }), { ...ennemi(), pos: { x: 4, y: 0 } });
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [...b.combatants, combattant('f2', 'ennemis', 1, {})], order: [...b.order, 'f2'] } });
    attaquer('m', touche());
    expect(coups.map((c) => c.uid), 'la première frappe, à l’Allonge').toEqual(['m']);
    expect(etapes()).toEqual([]);
  });

  it('la touche qui ouvre le balayage du héros n’ouvre pas d’offre', () => {
    duel(heros(), ennemi());
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [...b.combatants, combattant('f2', 'ennemis', 0, { pos: { x: 0, y: 1 } })], order: [...b.order, 'f2'] } });
    attaquer('m', touche({ cleave: true } as Partial<AttackResult>));
    expect(banc.getState().pendingCleave?.attackerId, 'le balayage est ouvert').toBe('h');
    expect(etapes(), 'le balayage seul tient la main').toEqual(['jetDAttaque']);
  });

  it('sans arme dans l’autre main, pas d’offre', () => {
    duel(heros({ weapons: [arme('m', 'main')] }), ennemi());
    attaquer('m', touche());
    expect(etapes()).toEqual([]);
  });
});

/** L'attaque gratuite acceptée par un héros tenu se jette dans sa fenêtre d'attaque. LDB 85 l.41-43 ; #1474 */
describe('La fenêtre de l’attaque gratuite d’un héros tenu', () => {
  const pa = () => attaqueEnCours(banc.getState());
  const parade = () => duel(heros({ weapons: [arme('m', 'main'), arme('o', 'secondaire', { qualities: [{ id: PARADE }] })] }), ennemi());

  it('le oui ouvre la fenêtre, aucun dé n’est tombé ; l’arme et le prix sont acquis, l’annulation est refusée', () => {
    parade();
    attaquer('m', touche());
    repondre('oui');
    expect([coups.length, pa()?.result, pa()?.weapon?.uid], 'le seul premier coup a été porté').toEqual([1, null, 'o']);
    const f = fenetreDAttaque(banc.getState())!;
    expect([f.annulation, f.choixDArme, f.deuxArmes, f.empoigner, f.defense]).toEqual([{ motif: 'coupEngage' }, null, null, null, null]);
    banc.getState().jetRegler('cascade', 'arme', 'm', idDeLAttaque(banc.getState()));
    banc.getState().jetAnnuler('cascade');
    expect(pa()?.weapon?.uid, 'la frappe reste due').toBe('o');
    lancerLaFrappe();
    expect(coups.map((c) => c.uid)).toEqual(['m', 'o']);
    expect([pa(), banc.getState().battle!.acted], 'l’Action de l’attaque principale reste prise').toEqual([null, true]);
  });

  it('la frappe que nul n’oppose le reste à la relance (CRB 086 l.246)', () => {
    parade();
    attaquer('m', touche());
    repondre('oui');
    vif('h').fortune = 1;
    lesDesA(5, 95, () => lancerLAttaque(banc.getState()));
    expect(pa()?.result?.defenderDetail, 'au jet').toBeUndefined();
    lesDesA(5, 12, () => banc.getState().jetRelancer('cascade', idDeLAttaque(banc.getState())));
    expect([pa()?.rerolled, pa()?.result?.attackerRoll, pa()?.result?.defenderDetail]).toEqual([true, 12, undefined]);
    banc.getState().jetValider('cascade');
    expect(coups[1]?.opposee).toBe(false);
  });

  it('le héros en Auto-combat frappe sans fenêtre', () => {
    duel(heros({ aiControlled: true }), ennemi());
    const { a, d } = { a: vif('h'), d: vif('f') };
    applyAttackResult(banc.getState, banc.setState, a, d, a.weapons[0], touche(), { suite: { passe: PASSE, gratuitesALaTouche: true } });
    expect([pa(), coups.map((c) => c.uid)]).toEqual([null, ['m', 'o']]);
  });
});

describe('Seconde arme de l’IA au cœur 5e', () => {
  const machine = (weapons: Weapon[]) => combattant('e', 'ennemis', 0, { weapons });
  const cible = () => combattant('c', 'groupe', 1, { aiControlled: true, weapons: [arme('epee', 'main')] });

  it('l’IA prend l’offre quand elle peut la payer', () => {
    const { a, d } = duel(machine([arme('m', 'main'), arme('o', 'secondaire')]), cible());
    applyAttackResult(banc.getState, banc.setState, a, d, a.weapons[0], touche(), { suite: { passe: PASSE, gratuitesALaTouche: true } });
    expect(vif('e').freeAttacksThisTurn?.momentum).toBe(1);
    expect(coups.map((c) => c.uid)).toEqual(['m', 'o']);
  });

  it.each([
    ['sans attaque gratuite à la touche', [DEUX_ARMES], ['m', 'o']],
    ['après l’Assaut qui ouvre la défense du héros', [DEUX_ARMES, ASSAUT], ['m', 'm', 'o']],
  ] as const)('Dual Wielder %s : l’autre main frappe (CRB 021 l.232 ; CRB 036 l.214)', (_cas, talents, frappes) => {
    const e = combattant('e', 'ennemis', 0, { weapons: [arme('m', 'main'), arme('o', 'secondaire')], talents: talents.map((t) => ({ talentId: idDeFixture('talent', t), times: 1 })) });
    const { a, d } = duel(e, combattant('c', 'groupe', 1, { weapons: [arme('epee', 'main')] }));
    banc.setState({ party: [d], net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {} } } as never);
    applyAttackResult(banc.getState, banc.setState, a, d, a.weapons[0], touche(), { suite: { passe: PASSE, gratuitesALaTouche: true } });
    for (let k = 0; k < 20 && defenseEnCours(banc.getState()); k++) {
      const g = banc.getState();
      if (!defenseEnCours(g)!.result) { g.jetLancer('cascade', idDeLaDefense(g)); g.jetImposerLeResultat('cascade', 97, idDeLaDefense(g)); }
      banc.getState().jetValider('cascade');
    }
    expect(coups.map((c) => c.uid)).toEqual([...frappes]);
  });

  it('l’arme qui tire au contact, dans la main secondaire, frappe (CRB 036 l.209)', () => {
    const pistolet = arme('p', 'secondaire', { type: 'distance', range: 20, qualities: [{ id: TIR_AU_CONTACT }] });
    const { a, d } = duel(machine([arme('m', 'main'), pistolet]), cible());
    applyAttackResult(banc.getState, banc.setState, a, d, a.weapons[0], touche(), { suite: { passe: PASSE, gratuitesALaTouche: true } });
    expect(coups.map((c) => [c.uid, c.kind])).toEqual([['m', 'melee'], ['p', 'distance']]);
  });
});

describe('Le Maniement de deux armes du LDB, réservé à son talent (LDB 10 l.763-769)', () => {
  it('au cœur 4e, le coup d’une des deux armes n’ouvre aucune offre de seconde arme', () => {
    duel(heros(), ennemi(), catalogueDuBanc());
    poserLElan(vif('h'), 1);
    attaquer('m', touche());
    expect(etapes()).toEqual([]);
  });

  it.each([
    ['cœur 4e sans le Maniement de deux armes', () => catalogueDuBanc(), []],
    ['cœur 5e avec Dual Wielder', () => CAT_5E, [{ talentId: idDeFixture('talent', DEUX_ARMES), times: 1 }]],
  ] as const)('%s : « des deux armes » n’est offert ni à la fenêtre, ni à la bascule, ni à l’IA', (_cas, cat, talents) => {
    duel(heros({ talents: [...talents] }), ennemi(), cat());
    banc.setState({ ...attaquePosee({ attackerId: 'h', targetId: 'f', weaponUid: 'm', location: 'corps' } as never) });
    expect(fenetreDAttaque(banc.getState())?.deuxArmes, 'la fenêtre').toBeFalsy();
    banc.getState().jetRegler('cascade', 'deuxArmes', true, idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())?.dualMode, 'la bascule').toBeUndefined();
    expect(buildAiInput(vif('h'), banc.getState).paireDesDeuxArmes, 'l’entrée de l’IA').toBeUndefined();
  });
});
