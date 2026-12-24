/** La porte d'infraction et la Conscience hors du clic d'attaque : la pièce que l'on sert, l'attaque gratuite, la Riposte,
 *  l'arme saisie au vol. LDB 40 l.25-31 ; LDB 41 l.76 ; CRB 066 l.77 ; MyEdO/game#7680 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { applyAttackResult, poursuivreLaFuite, runEnemyAI } from './combatFlow';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { enfreint, faitsDuSort } from './infraction';
import { spendableAdvantage } from './combat/advantagePool';
import { buildScene } from './mapSpec';
import { emptyScene } from './monde/scene';
import type { CascadeStep } from './pendings';
import type { AttackResult } from '../engine/combat';
import { MINUTES_PER_DAY } from '../engine/clock';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { engage } from '../engine/engagement';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste, itemFromTrappingById, recomputeLoadout, unarmedWeapon } from '../engine/items';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { drFixe } from '../engine/tests.testkit';

const CAT = catalogueDuBanc();
const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 40 };
const arme = (uid: string, qualities: { id: string }[] = []) => ({ label: uid, type: 'melee', subType: 'base', damage: { plusBF: true, flat: 0 }, qualities, uid }) as never as Weapon;

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); setDesFixes(true); });
afterEach(() => { resetDesFixes(); });
const g = () => banc.getState();
const vif = (id = 'h') => g().battle!.combatants.find((c) => c.id === id)!;
const kinds = () => g().pendingCascade?.participants.slice(g().pendingCascade!.cursor).map((e) => e.kind) ?? [];

const combattant = (p: Partial<Combatant> & { id: string }): Combatant => blessuresSurLeProfil({
  label: p.id, kind: 'heros', characteristics: CARS, wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], movement: 4, size: 'moyenne',
  weapons: [arme('epee')], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], fortune: 0, resilience: 0, ...structuredClone(p),
}) as Combatant;
/** Ce que porte `h` : la foi de `dieu`, qui l'avertit, ou la garde de Conscience de `dieu`, qui le teste. */
type Tenu = 'pretre' | 'garde';
const talent = (talentId: string, spec?: string) => ({ talentId, ...(spec ? { spec } : {}), times: 1 });
function tenuPar(dieu: string, tenu: Tenu, p: Partial<Combatant> = {}): Combatant {
  const { flow } = garde();
  return combattant({
    id: 'h', pos: { x: 2, y: 2 }, ...p,
    talents: [...(tenu === 'pretre' ? [talent('beni', dieu)] : []), ...(p.talents ?? [])] as Combatant['talents'],
    ...(tenu === 'garde' ? { activeEffects: [{ label: 'Conscience', bonus: 0, duration: { scale: 'rounds', left: 6 }, source: { kind: 'sort', id: 'benediction-de-conscience' }, gardeDesCommandements: { dieu, flow } }] as never } : {}),
  });
}
/** Le Flow de la garde que pose la Bénédiction de Conscience du catalogue. */
function garde(): { flow: never } {
  const cherche = (v: unknown): { flow: never } | undefined => {
    if (!v || typeof v !== 'object') return undefined;
    if ('op' in v && v.op === 'gardeDesCommandements') return v as never;
    for (const x of Object.values(v)) { const trouve = cherche(x); if (trouve) return trouve; }
    return undefined;
  };
  return cherche(entreeDe('spells', 'benediction-de-conscience', CAT)!.effects)!;
}
function bataille(...tous: Combatant[]): void {
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: tous.filter((c) => c.kind === 'heros'), scene: emptyScene('fenetres', 40, 40), pendingCascade: null, gameTime: 10 * MINUTES_PER_DAY,
    battle: { combatants: tous, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], crewActed: {}, zones: [], over: null } as never,
  });
}
const loin = () => combattant({ id: 'loin', kind: 'ennemi', pos: { x: 30, y: 30 } });
const nain = (p: Partial<Combatant> = {}) => combattant({ id: 'nain', kind: 'ennemi', pos: { x: 3, y: 2 }, groups: ['nain'], ...p } as never);
/** Mène la séquence : `choix` tranche les étapes à choix, `de` les Tests de Conscience ; rend les étapes jouées. */
function mener(choix: Record<string, string>, de = 5): CascadeStep[] {
  const vues: CascadeStep[] = [];
  for (let i = 0; i < 60 && g().pendingCascade; i++) {
    const { participants, cursor } = g().pendingCascade!;
    if (participants[cursor] && vues[vues.length - 1]?.id !== participants[cursor].id) vues.push(participants[cursor]);
    const table = poseSurDeNonTombe(20);
    avanceEtapeCascade(g, (s) => (s.kind === 'protection' ? de : table(s)), (s) => choix[s.kind]);
    banc.avancer(1);
  }
  return vues;
}
const combien = (vues: CascadeStep[], kind: string) => vues.filter((e) => e.kind === kind).length;
const AVERTI = /Infraction \(.+\) : .+ 2 Points de Péché/;

describe('servir une pièce (LDB 31 l.39)', () => {
  const affut = (...crewIds: string[]) => combattant({ id: 'affut', kind: 'pnj', pos: { x: 3, y: 2 }, weapons: [], postes: [hydratePoste({ engin: { id: 'mortier' }, crewIds } as never, idsDeTest('it'))] } as never);
  const etat = () => [!!vif().mannedPoste, vif().weapons.filter((w) => w.mountSide || w.uid === vif('affut').postes![0].item.uid).length, vif().sinPoints ?? 0];

  it.each([['du bouton', () => g().servirLePoste()], ['du clic sur la pièce', () => g().cliquerLeCombattant('affut', { confirm: true })]])('le prêtre de Shallya est averti %s ; il renonce, ou persiste et le paie', (_nom, geste) => {
    bataille(tenuPar('shallya', 'pretre', { weapons: [] }), affut(), loin());
    geste();
    expect([kinds(), etat()]).toEqual([['infraction'], [false, 0, 0]]);
    mener({ infraction: 'renoncer' });
    expect(etat()).toEqual([false, 0, 0]);
    geste();
    mener({ infraction: 'persister' });
    expect(etat()).toEqual([true, 1, 2]);
  });

  it('le renfort d’une pièce servie est averti de même ; le prêtre d’un dieu qui ne la réprouve pas la sert sans fenêtre', () => {
    const chef = combattant({ id: 'c', pos: { x: 4, y: 2 }, weapons: [] });
    bataille(tenuPar('shallya', 'pretre', { weapons: [] }), affut('c'), chef, loin());
    vif('c').mannedPoste = vif('affut').postes![0];
    g().servirLePoste();
    expect(kinds()).toEqual(['infraction']);
    bataille(tenuPar('sigmar', 'pretre', { weapons: [] }), affut(), loin());
    g().servirLePoste();
    expect([kinds(), etat()]).toEqual([[], [true, 1, 0]]);
  });

  it.each([[95, [false, 0, 0]], [5, [true, 1, 0]]])('sous la garde de Shallya, le Test de Conscience la retient (dé %i)', (de, attendu) => {
    bataille(tenuPar('shallya', 'garde', { weapons: [] }), affut(), loin());
    g().servirLePoste();
    expect([kinds(), etat()]).toEqual([['protection'], [false, 0, 0]]);
    mener({}, de);
    expect(etat()).toEqual(attendu);
  });

  it.each<[string, Tenu, number, boolean]>([
    ['shallya', 'pretre', 5, false], ['sigmar', 'pretre', 5, true], ['shallya', 'garde', 95, false], ['shallya', 'garde', 5, true],
  ])('l’IA la sert selon le dieu et sa Conscience : %s, %s, dé %i', (dieu, tenu, de, sert) => {
    const h = tenuPar(dieu, tenu, { kind: 'ennemi', weapons: [unarmedWeapon()], movement: 0 });
    bataille(h, { ...affut(), kind: 'ennemi' }, combattant({ id: 'loin', pos: { x: 3, y: 9 }, weapons: [unarmedWeapon()] }));
    banc.setState({ facing: {}, lightLevel: 1, scene: buildScene({ id: 'glacis', label: 'Glacis', size: [20, 20], terrain: 'herbe', heroStart: [3, 9], ambientLight: 'jour' }) } as never);
    deDeCombat(de);
    runEnemyAI(banc.getState, banc.setState, 'h');
    expect(!!vif().mannedPoste).toBe(sert);
  });
});

it.each([[95, 'tir'], [5, 'melee']])('l’IA que garde Shallya teste sa Conscience avant de changer d’armes (dé %i)', (de, set) => {
  const [arc, lame] = ['arc', 'arme-simple'].map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid: id }));
  const h = tenuPar('shallya', 'garde', { kind: 'ennemi', weapons: [], items: [arc, lame], loadouts: [{ id: 'tir', main: arc.uid }, { id: 'melee', main: lame.uid }], activeLoadoutId: 'tir' });
  recomputeLoadout(h, CAT);
  bataille(h, combattant({ id: 'x', pos: { x: 3, y: 2 } }));
  deDeCombat(de);
  runEnemyAI(banc.getState, banc.setState, 'h');
  expect(vif().activeLoadoutId).toBe(set);
});

describe('l’attaque gratuite acceptée (LDB 32 l.26 ; CRB 035 l.57)', () => {
  /** Le Nain hostile fuit devant `h`, qui a le Momentum. */
  function fuite(tenu: Tenu): void {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const [h, n] = [tenuPar('sigmar', tenu, { advantage: elanFixe(2) }), nain()];
    engage(h, n);
    bataille(h, n, loin());
    deDeCombat(20);
    poursuivreLaFuite(banc.getState, banc.setState, { moverId: 'nain', foeId: 'h', frappeurs: ['h'], brises: 0 } as never);
  }

  it('le « oui » dit le commandement et son prix, et vaut consentement : une seule fenêtre, puis le Péché', () => {
    fuite('pretre');
    const { options, defaultChoice } = g().pendingCascade!.participants[0];
    expect([options!.find((o) => o.key === 'oui')!.detail, options!.find((o) => o.key === 'non')!.detail ?? '', defaultChoice]).toEqual([expect.stringMatching(AVERTI), expect.not.stringMatching(AVERTI), 'non']);
    const vues = mener({ choixDeclenche: 'oui' });
    expect([combien(vues, 'infraction'), vif('nain').wounds.current < 30, vif().sinPoints]).toEqual([0, true, 2]);
  });

  it('le « non » ne coûte rien', () => {
    fuite('pretre');
    mener({ choixDeclenche: 'non' });
    expect([vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual([30, 0]);
  });

  it.each([[95, false], [5, true]])('sous la garde de Sigmar, le Test de Conscience précède la frappe ; raté, rien n’est payé (dé %i)', (de, part) => {
    fuite('garde');
    const vues = mener({ choixDeclenche: 'oui' }, de);
    expect([combien(vues, 'protection'), vif('nain').wounds.current < 30, part || spendableAdvantage(g().battle, vif()) > 0, vif().sinPoints ?? 0, !!g().battle!.rupture]).toEqual([1, part, true, 0, true]);
  });

  it.each<[Tenu, string]>([['pretre', 'infraction'], ['garde', 'protection']])('l’Assaut féroce qui suit le coup principal ne redemande rien (%s)', (tenu, porte) => {
    const [h, n] = [tenuPar('sigmar', tenu, { talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3), characteristics: { ...CARS, 'capacite-de-combat': 95 } }), nain({ conditions: [{ id: 'surpris', value: 1 }] as never })];
    engage(h, n);
    bataille(h, n, loin());
    deDeCombat(12);
    g().cliquerLeCombattant('nain', { confirm: true });
    let portes = 0;
    for (let i = 0; i < 60 && (g().pendingCascade || g().pendingAttack); i++) {
      const pa = g().pendingAttack;
      if (pa) { if (!pa.result) g().jetLancer('attaque'); g().jetValider('attaque'); } else portes += combien(mener({ infraction: 'persister', choixDeclenche: 'oui' }), porte);
      banc.avancer(1);
    }
    expect([portes, Object.values(vif().freeAttacksThisRound ?? {}).some((n2) => !!n2), vif().sinPoints ?? 0]).toEqual([1, true, tenu === 'pretre' ? 2 : 0]);
  });
});

describe('la Riposte (LDB 10 l.1037)', () => {
  /** `h` vient de gagner sa défense à la rapière contre le Nain. */
  function defense(tenu: Tenu): void {
    const [h, n] = [tenuPar('sigmar', tenu, { weapons: [arme('rapiere', [{ id: 'rapide' }])], talents: [talent('riposte')] as never }), nain()];
    engage(h, n);
    bataille(n, h, loin());
    applyAttackResult(banc.getState, banc.setState, vif('nain'), vif(), vif('nain').weapons[0], {
      hit: false, attackerRoll: 64, defenderRoll: 12, netSL: 4, critical: false, advantageTo: 'defenseur', defenderDefeated: false, issue: MANQUE_DE_TEST, parryWeapon: vif().weapons[0],
      defenderDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 12, success: true, sl: drFixe(5), mods: [], mode: 'parade' },
      attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 64, success: false, sl: drFixe(-1), mods: [] },
    } as unknown as AttackResult, { suite: { enchainement: { mode: 'aucun' } } });
  }

  it.each([['renoncer', false, 0], ['persister', true, 2]] as const)('le prêtre est averti avant de frapper ; %s', (cle, frappe, peche) => {
    defense('pretre');
    expect([kinds()[0], vif('nain').wounds.current]).toEqual(['infraction', 30]);
    const vues = mener({ infraction: cle });
    expect([combien(vues, 'infraction'), vif('nain').wounds.current < 30, vif().sinPoints ?? 0]).toEqual([1, frappe, peche]);
  });

  it.each([[95, false], [5, true]])('sous la garde de Sigmar, le Test de Conscience la retient (dé %i)', (de, frappe) => {
    defense('garde');
    const vues = mener({}, de);
    expect([combien(vues, 'protection'), vif('nain').wounds.current < 30]).toEqual([1, frappe]);
  });
});

describe('l’arme saisie au vol (LDB 10 l.308 ; LDB 31 l.39)', () => {
  /** `acteur` gagne de loin son Désarmer sur l'épée de `e`, une main libre. */
  function desarmer(acteur: Combatant): void {
    const lame = itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, CAT)!;
    const e = combattant({ id: 'e', kind: acteur.kind === 'heros' ? 'ennemi' : 'heros', pos: { x: 3, y: 2 }, weapons: [], items: [{ ...lame, uid: 'lame' }], loadouts: [{ id: 'set-e', main: 'lame' }], activeLoadoutId: 'set-e' } as never);
    const h = { ...acteur, items: [], loadouts: [{ id: 'set-h' }], activeLoadoutId: 'set-h' } as Combatant;
    for (const c of [h, e]) recomputeLoadout(c, CAT);
    engage(h, e);
    bataille(h, e, loin());
    deDeCombat(99);
    if (h.kind === 'heros') g().tenterDeDesarmer('e'); else runEnemyAI(banc.getState, banc.setState, 'h');
  }
  const FORT = { characteristics: { ...CARS, 'capacite-de-combat': 90 }, weapons: [], talents: [talent('desarmer')] as never };
  const tient = () => vif().weapons.some((w) => w.uid === 'lame');
  /** Mène le Désarmer, son Test réussi de loin. */
  function menerLeDesarmer(choix: Record<string, string>, de = 5): CascadeStep[] {
    const vues: CascadeStep[] = [];
    for (let i = 0; i < 40 && g().pendingCascade; i++) {
      const { participants, cursor } = g().pendingCascade!;
      if (participants[cursor]) vues.push(participants[cursor]);
      const table = poseSurDeNonTombe(5);
      avanceEtapeCascade(g, (s) => (s.kind === 'desarmer' ? 1 : s.kind === 'protection' ? de : table(s)), (s) => choix[s.kind]);
      banc.avancer(1);
    }
    return vues;
  }

  it('« la saisir » annonce l’infraction, n’est plus le défaut, et le Péché tombe l’arme en main', () => {
    desarmer(tenuPar('shallya', 'pretre', FORT));
    const vues = menerLeDesarmer({ issueDuDesarmer: 'saisir' });
    const etape = vues.find((e) => e.kind === 'issueDuDesarmer')!;
    expect([etape.options!.find((o) => o.key === 'saisir')!.detail, etape.defaultChoice === 'saisir', combien(vues, 'infraction')]).toEqual([expect.stringMatching(AVERTI), false, 0]);
    expect([tient(), vif().sinPoints]).toEqual([true, 2]);
  });

  it('le prêtre d’un dieu qui ne la réprouve pas la saisit par défaut, sans annonce', () => {
    desarmer(tenuPar('sigmar', 'pretre', FORT));
    const etape = menerLeDesarmer({}).find((e) => e.kind === 'issueDuDesarmer')!;
    expect([etape.options!.find((o) => o.key === 'saisir')!.detail, etape.defaultChoice, tient(), vif().sinPoints ?? 0]).toEqual([undefined, 'saisir', true, 0]);
  });

  it.each([[95, false], [5, true]])('sous la garde de Shallya, le Test de Conscience raté la laisse tomber (dé %i)', (de, saisie) => {
    desarmer(tenuPar('shallya', 'garde', FORT));
    const vues = menerLeDesarmer({ issueDuDesarmer: 'saisir' }, de);
    expect([combien(vues, 'protection') > 0, tient(), vif('e').weapons.some((w) => w.uid === 'lame')]).toEqual([true, saisie, false]);
  });
});

it('le sort qui se donne une arme la prend en main (LDB 31 l.39 ; LDB 41 l.76)', () => {
  const [mage, autre] = [tenuPar('shallya', 'pretre'), nain()];
  const sort = (id: string, cat: Catalogue) => entreeDe('spells', id, cat)!;
  const trahit = (id: string, cible: Combatant) => enfreint(mage, faitsDuSort(mage, [cible], sort(id, CAT), CAT), 0, CAT);
  expect([trahit('arme-aethyrique', mage), trahit('la-faux-de-shyish', mage), trahit('l-epee-ardente-de-rhuin', autre), trahit('lumiere', mage)]).toEqual([true, true, false, false]);
});
