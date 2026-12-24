/** La porte d'infraction et la Conscience hors du clic d'attaque : la pièce que l'on sert, l'attaque gratuite, la Riposte,
 *  l'arme saisie au vol. LDB 40 l.25-31 ; LDB 41 l.76 ; CRB 066 l.77 ; MyEdO/game#7680 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { applyAttackResult, castSpell, jouerLeSortLance, poursuivreLaFuite, resumeCleaveChain, runEnemyAI } from './combatFlow';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { fenetreDIncantation } from './fenetreDIncantation';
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
import { PASSE } from './laissezPasser.testkit';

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
    } as unknown as AttackResult, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } });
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
  const trahit = (id: string, cible: Combatant) => enfreint(mage, faitsDuSort(mage, [cible], sort(id, CAT), CAT, 'aChoisir'), 0, CAT);
  expect([trahit('arme-aethyrique', mage), trahit('la-faux-de-shyish', mage), trahit('l-epee-ardente-de-rhuin', autre), trahit('lumiere', mage)]).toEqual([true, true, false, false]);
});

/** L'herbe rase, sans scène à lumière ni obstacle. */
const glacis = () => banc.setState({ facing: {}, lightLevel: 1, scene: buildScene({ id: 'glacis', label: 'Glacis', size: [20, 20], terrain: 'herbe', heroStart: [3, 9], ambientLight: 'jour' }) } as never);

describe('le sort qui arme son lanceur pèse une fois l’arme en main (LDB 31 l.39 ; LDB 40 l.25-31)', () => {
  const competences = (groupes: string[]) => [
    { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 },
    ...groupes.map((spec, i) => ({ id: 'corps-a-corps', spec, characteristic: 'capacite-de-combat', advances: 10 - i })),
  ] as never;
  const mage = (dieu: string, ...groupes: string[]) => tenuPar(dieu, 'pretre', {
    weapons: [], items: [], loadouts: [{ id: 'set-h' }], activeLoadoutId: 'set-h', spells: ['arme-aethyrique'], talents: [talent('magie-des-arcanes', 'lumiere')] as never, skills: competences(groupes),
  } as never);
  const lanceur = () => (g().battle ? vif() : g().party.find((c) => c.id === 'h')!);
  const etat = () => [lanceur().weapons.length, lanceur().sinPoints ?? 0, lanceur().infractionsConsenties?.length ?? 0];
  /** Mène l'incantation jusqu'à son terme, `forme` à l'arme choisie ; rend les portes ouvertes en route. */
  function incanter(infraction: string, forme?: string): number {
    let portes = 0;
    for (let i = 0; i < 40 && (g().pendingCast || g().pendingCascade); i++) {
      const cur = g().pendingCascade?.participants[g().pendingCascade!.cursor];
      if (g().pendingCast && cur?.kind !== 'infraction') {
        if (!g().pendingCast!.result) g().jetLancer('incantation');
        if (forme) g().jetRegler('incantation', 'formeConjuree', forme);
        g().jetValider('incantation');
      } else {
        portes += cur?.kind === 'infraction' ? 1 : 0;
        const table = poseSurDeNonTombe(20);
        avanceEtapeCascade(g, table, (s) => (s.kind === 'infraction' ? infraction : undefined));
      }
      banc.avancer(1);
    }
    return portes;
  }
  const horsCombat = (h: Combatant) => banc.setState({ mode: 'exploration', battle: null, party: [h], scene: emptyScene('fenetres', 40, 40), partyPos: { x: 2, y: 2 }, pendingCascade: null, gameTime: 10 * MINUTES_PER_DAY } as never);

  it.each([['renoncer', [0, 0, 0]], ['persister', [1, 2, 0]]])('en combat, un seul avertissement ; %s', (cle, attendu) => {
    bataille(mage('shallya'), nain({ pos: { x: 20, y: 20 } }));
    deDeCombat(5);
    g().incanterLeSort('h', 'arme-aethyrique');
    g().cliquerLeCombattant('h', { confirm: true });
    expect([kinds(), incanter(cle), etat()]).toEqual([['infraction'], 1, attendu]);
  });

  it.each([['renoncer', [0, 0, 0]], ['persister', [1, 2, 0]]])('hors combat de même ; %s', (cle, attendu) => {
    horsCombat(mage('shallya'));
    deDeCombat(5);
    g().incanterLeSort('h', 'arme-aethyrique');
    expect([kinds(), incanter(cle), etat()]).toEqual([['infraction'], 1, attendu]);
  });

  it.each([['hallebarde', 1, 2], ['baton-de-combat', 0, 0]])('au choix des formes, l’avertissement porte sur l’arme choisie : %s', (forme, portes, peche) => {
    bataille(mage('shallya', 'armes-d-hast'), nain({ pos: { x: 20, y: 20 } }));
    deDeCombat(5);
    g().incanterLeSort('h', 'arme-aethyrique');
    g().cliquerLeCombattant('h', { confirm: true });
    expect(kinds()).not.toContain('infraction');
    expect([incanter('persister', forme), etat()]).toEqual([portes, [1, peche, 0]]);
  });

  describe('sans toucher au réglage, l’écran, la porte et la main ont la même forme (LDB 47 l.321)', () => {
    const tenue = () => lanceur().weapons[0]?.label;
    /** L'arme que la fenêtre montre choisie, et celles qu'elle offre. */
    const montree = () => { const { choisie, options } = fenetreDIncantation(g())!.forme!; return { choisie, offertes: options.map((o) => o.valeur) }; };

    it.each([['en combat', true], ['hors combat', false]])('deux spécialités, une forme permise : elle se pose d’office, sans porte ni Péché, %s', (_nom, enCombat) => {
      const h = mage('shallya', 'base', 'armes-d-hast');
      if (enCombat) bataille(h, nain({ pos: { x: 20, y: 20 } })); else horsCombat(h);
      deDeCombat(5);
      g().incanterLeSort('h', 'arme-aethyrique');
      if (enCombat) g().cliquerLeCombattant('h', { confirm: true });
      const { choisie, offertes } = montree();
      expect([offertes[0], choisie]).toEqual(['arme-simple', 'baton-de-combat']);
      expect([incanter('persister'), etat(), tenue()]).toEqual([0, [1, 0, 0], expect.stringContaining('Bâton de combat')]);
    });

    it('la première forme offerte, réprouvée, prise au réglage : la porte parle, le Péché tombe', () => {
      bataille(mage('shallya', 'base', 'armes-d-hast'), nain({ pos: { x: 20, y: 20 } }));
      deDeCombat(5);
      g().incanterLeSort('h', 'arme-aethyrique');
      g().cliquerLeCombattant('h', { confirm: true });
      expect([incanter('persister', 'arme-simple'), etat(), tenue()]).toEqual([1, [1, 2, 0], expect.stringContaining('Arme simple')]);
    });

    it.each([[['base', 'armes-d-hast'], 'Bâton de combat'], [['base'], 'Arme simple']])('le lanceur de l’IA prend une forme permise s’il en a une : %j', (groupes, nom) => {
      const h = mage('shallya', ...groupes);
      bataille({ ...h, kind: 'ennemi' }, combattant({ id: 'heros', pos: { x: 20, y: 20 } }));
      deDeCombat(5);
      castSpell(banc.getState, banc.setState, vif(), vif(), 'arme-aethyrique');
      expect([incanter('persister'), tenue()]).toEqual([0, expect.stringContaining(nom)]);
    });

    it('le Sort joué sans fenêtre donne la même forme', () => {
      bataille(mage('shallya', 'base', 'armes-d-hast'), nain({ pos: { x: 20, y: 20 } }));
      jouerLeSortLance(banc.getState, banc.setState, vif(), vif(), entreeDe('spells', 'arme-aethyrique', CAT)!, 3);
      expect(tenue()).toContain('Bâton de combat');
    });
  });
});

describe('la Fuite accorde un coup, elle ne l’impose pas (LDB 15 l.63)', () => {
  /** Le Nain hostile fuit devant `h`. */
  function fuite(h: Combatant): void {
    const n = nain();
    engage(h, n);
    bataille(n, h, loin());
    banc.setState({ pendingDisengage: { moverId: 'nain', foeId: 'h', canSacrifice: false, phase: 'choix', atk: null, def: null, result: null } } as never);
    deDeCombat(20);
    g().jetRegler('desengagement', 'fuir', true);
  }
  /** Tranche le coup, puis mène la fuite. */
  function menerLaFuite(coup?: string, de = 5): CascadeStep[] {
    const vues: CascadeStep[] = [];
    for (let i = 0; i < 20 && (g().pendingCascade || g().pendingDisengage); i++) {
      if (g().pendingDisengage?.phase === 'fuir') { for (const id of ['h', 'nain']) g().jetLancer('fuite', id); g().jetValider('fuite'); } else vues.push(...mener(coup ? { frapperLesFuyards: coup } : {}, de));
      banc.avancer(1);
    }
    return vues;
  }
  const issue = () => [vif('nain').wounds.current < 30, vif().sinPoints ?? 0, spendableAdvantage(g().battle, vif()) > 0, g().battle!.rupture?.voie];
  const choix = () => g().pendingCascade!.participants.find((e) => e.kind === 'frapperLesFuyards')!;

  it('le joueur frappe par défaut, ou laisse filer ; l’Avantage lui reste', () => {
    fuite(combattant({ id: 'h', pos: { x: 2, y: 2 } }));
    expect([choix().options!.map((o) => o.key), choix().defaultChoice]).toEqual([['frapper', 'laisser'], 'frapper']);
    menerLaFuite('laisser');
    expect(issue()).toEqual([false, 0, true, 'fuite']);
    fuite(combattant({ id: 'h', pos: { x: 2, y: 2 } }));
    menerLaFuite('frapper');
    expect(issue()[0]).toBe(true);
  });

  it('le prêtre est averti sur « frapper », et laisse filer par défaut ; frapper vaut consentement et pèse', () => {
    fuite(tenuPar('sigmar', 'pretre'));
    expect([choix().options!.find((o) => o.key === 'frapper')!.detail, choix().defaultChoice]).toEqual([expect.stringMatching(AVERTI), 'laisser']);
    const vues = menerLaFuite('frapper');
    expect([combien(vues, 'infraction'), issue().slice(0, 2)]).toEqual([0, [true, 2]]);
  });

  it.each([[95, false], [5, true]])('sous la garde de Sigmar, le Test de Conscience précède le coup ; raté, le Nain file (dé %i)', (de, frappe) => {
    fuite(tenuPar('sigmar', 'garde'));
    const vues = menerLaFuite('frapper', de);
    expect([combien(vues, 'protection'), issue()[0], issue()[3]]).toEqual([1, frappe, 'fuite']);
  });

  it.each([['sigmar', false], ['ulric', true]])('l’IA que son dieu détourne laisse filer : %s', (dieu, frappe) => {
    const [h, n] = [tenuPar(dieu, 'pretre', { kind: 'ennemi' }), nain({ kind: 'heros' })];
    engage(h, n);
    bataille(n, h, combattant({ id: 'loin', kind: 'ennemi', pos: { x: 30, y: 30 } }));
    deDeCombat(20);
    banc.setState({ pendingDisengage: { moverId: 'nain', foeId: 'h', canSacrifice: false, phase: 'choix', atk: null, def: null, result: null } } as never);
    g().jetRegler('desengagement', 'fuir', true);
    menerLaFuite();
    expect(issue()).toEqual([frappe, 0, true, 'fuite']);
  });

  it('au bord du plateau, l’offre de courir après lui avertit aussi sur le coup (AA 10 l.434)', () => {
    const [h, n] = [tenuPar('sigmar', 'pretre', { pos: { x: 2, y: 4 } }), nain({ pos: { x: 1, y: 4 } })];
    engage(h, n);
    bataille(n, h);
    glacis();
    banc.setState({ pendingDisengage: { moverId: 'nain', foeId: 'h', canSacrifice: false, phase: 'choix', atk: null, def: null, result: null } } as never);
    g().jetRegler('desengagement', 'fuir', true);
    const { options, defaultChoice } = choix();
    expect([options!.map((o) => [o.key, AVERTI.test(o.detail ?? '')]), defaultChoice]).toEqual([[['frapper', true], ['laisser', false], ['poursuivre', false]], 'laisser']);
  });
});

describe('le croyant de l’IA au contact d’une cible interdite (LDB 40 l.25-31 ; LDB 15 l.49)', () => {
  function tour({ autre = true, groupe = 'nain', de = 20, chars = {} }: { autre?: boolean; groupe?: string; de?: number; chars?: object } = {}): void {
    const h = tenuPar('sigmar', 'pretre', { kind: 'ennemi', characteristics: { ...CARS, ...chars } });
    const n = combattant({ id: 'nain', pos: { x: 3, y: 2 }, groups: [groupe] } as never);
    bataille(h, n, ...(autre ? [combattant({ id: 'humain', pos: { x: 12, y: 9 } })] : []));
    glacis();
    engage(h, n);
    deDeCombat(de);
    runEnemyAI(banc.getState, banc.setState, 'h');
    banc.jusquA((s) => !!s.pendingDefense || s.battle?.turn !== 0);
  }
  const vise = () => g().pendingDefense?.defenderId;

  it('une cible permise hors d’atteinte, il se désengage vers elle, sans pécher', () => {
    tour({ chars: { agilite: 95 }, de: 3 });
    expect([vise(), vif().pos, vif().sinPoints ?? 0, vif('nain').wounds.current]).toEqual([undefined, expect.not.objectContaining({ x: 2, y: 2 }), 0, 30]);
  });

  it('l’Esquive fermée, il se met sur la défensive', () => {
    banc = ouvrirLeBanc({ catalogue: CAT });
    const h = tenuPar('sigmar', 'pretre', { kind: 'ennemi', movement: 0 });
    const n = combattant({ id: 'nain', pos: { x: 3, y: 2 }, groups: ['nain'] } as never);
    bataille(h, n, combattant({ id: 'humain', pos: { x: 12, y: 9 } }));
    glacis();
    engage(h, n);
    runEnemyAI(banc.getState, banc.setState, 'h');
    expect([vif().defensiveStance, vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual([true, 30, 0]);
  });

  it.each([[{ autre: false }], [{ groupe: 'humain' }]])('toutes ses cibles interdites, ou aucune, il se bat : %o', (cas) => {
    tour(cas);
    expect(vise()).toBe('nain');
  });
});

it('le balayage de l’IA saute qui son dieu protège, sans y perdre un enchaînement (LDB 14 l.9 ; LDB 40 l.25-31)', () => {
  const h = tenuPar('sigmar', 'pretre', { kind: 'ennemi' });
  const [touche, n, humain] = [combattant({ id: 'touche', pos: { x: 2, y: 3 } }), combattant({ id: 'nain', pos: { x: 3, y: 2 }, groups: ['nain'] } as never), combattant({ id: 'humain', pos: { x: 1, y: 2 } })];
  bataille(h, touche, n, humain);
  resumeCleaveChain(banc.getState, banc.setState, vif(), vif('touche'), { hitIds: ['touche'], n: 0, bcc: 1, fm: false }, true);
  expect([g().pendingDefense?.defenderId, vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual(['humain', 30, 0]);
});

it('supprimer la panoplie en main n’arme pas la suivante sans la porte (LDB 31 l.39)', () => {
  const [baton, lame] = ['baton-de-combat', 'arme-simple'].map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid: id }));
  const h = tenuPar('shallya', 'pretre', { weapons: [], items: [baton, lame], loadouts: [{ id: 'a', main: baton.uid }, { id: 'b', main: lame.uid }], activeLoadoutId: 'a' });
  recomputeLoadout(h, CAT);
  banc.setState({ mode: 'exploration', battle: null, party: [h], pendingCascade: null } as never);
  const etat = () => { const p = g().party[0]; return [p.activeLoadoutId, p.sinPoints ?? 0]; };
  g().supprimerLaPanoplie('h', 'a');
  expect([kinds(), etat()]).toEqual([['infraction'], ['a', 0]]);
  mener({ infraction: 'persister' });
  expect(etat()).toEqual(['b', 2]);
});

describe('Au contact et l’Empoignade passent la porte de leur verbe (LDB 62 l.176 ; LDB 14 l.161)', () => {
  it.each([['ouvrirLAuContact'], ['ouvrirLEmpoignade']] as const)('%s : le prêtre est averti, et le Péché tombe au Test joué', (verbe) => {
    const [h, n] = [tenuPar('sigmar', 'pretre'), nain()];
    engage(h, n);
    if (verbe === 'ouvrirLEmpoignade') { h.grapplingWith = ['nain']; n.grapplingWith = ['h']; }
    n.weapons = [{ ...arme('pique'), reach: 'longue' } as never];
    bataille(h, n, loin());
    g()[verbe]('nain');
    expect(kinds()).toEqual(['infraction']);
    mener({ infraction: 'persister', ouvertureDEmpoignade: 'tester' });
    expect(vif().sinPoints).toBe(2);
  });
});
