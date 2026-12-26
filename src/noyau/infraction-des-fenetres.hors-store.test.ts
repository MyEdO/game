/** La porte d'infraction et la Conscience hors du clic d'attaque : la pièce que l'on sert, l'attaque gratuite, la Riposte,
 *  l'arme saisie au vol. LDB 40 l.25-31 ; LDB 41 l.76 ; CRB 066 l.77 ; MyEdO/game#7680 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { avecLesTables } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import {
  advanceTurn,
  aiAvailableFreeAttack,
  aiCreatureFreeAttacks,
  applyAttackResult,
  buildAiInput,
  castCommitZone,
  crochetDePoussee,
  poursuivreLesFrappes,
  applyCast,
  applyOups,
  armerLaSuite,
  castSpell,
  castZoneSpell,
  drainerLesGratuites,
  jouerLeSortLance,
  fuirDevant,
  resumeCleaveChain,
  runEnemyAI,
  runPreemptShots,
  jouerLApresCoup,
  surincantationDuMoteur,
  tirerLaBordeeDeLIA,
} from './combatFlow';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { confierLaSuite, runFlow } from './combatEffects';
import { runCombatFlow } from './combat/triggeredTest';
import { fenetreDIncantation } from './fenetreDIncantation';
import { actionDePlusOfferte, actionPrise } from './endTurnGuard';
import { enfreint, faitsDuSort } from './infraction';
import { spendableAdvantage } from './combat/advantagePool';
import { buildScene } from './mapSpec';
import { chooseEnemyAction } from './monde/ai';
import { emptyScene } from './monde/scene';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { CascadeStep } from './pendings';
import type { AttackResult } from '../engine/combat';
import { MINUTES_PER_DAY } from '../engine/clock';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { poserLEtat } from '../engine/conditions';
import { elanDe } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { engage } from '../engine/engagement';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hydratePoste, itemFromTrappingById, recomputeLoadout, unarmedWeapon, weaponFromItem } from '../engine/items';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { choixDuLancement } from '../engine/spellRange';
import { drFixe } from '../engine/tests.testkit';
import { catalogueDesVents, DOMAINE_A, SORT_A } from '../engine/ventsDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { cleDuConsentement } from '../engine/actesReconnus';
import { fermerLesGestes, infractionsDuGeste } from '../engine/magic';
import { focaliserJusquA } from './sortDeTest.testkit';
import { nomDe } from '../engine/nom';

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
function mener(choix: Record<string, string>, de = 5, arret: () => boolean = () => false): CascadeStep[] {
  const vues: CascadeStep[] = [];
  for (let i = 0; i < 60 && g().pendingCascade && !arret(); i++) {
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
    fuirDevant(banc.getState, banc.setState, vif('nain'), vif(), (suite) => suite());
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

  it.each([['shallya', 'arme-aethyrique', [undefined]], ['verena', 'carreau', [undefined]], ['verena', 'fauche-demon', []]])('inscrit sur un parchemin, il n’est pas lancé : ni avertissement ni Péché : %s, %s (VDM 12 l.79)', (dieu, spec, ecrits) => {
    const parchemin = itemFromTrappingById('parchemin-de-sort', idsDeTest, undefined, undefined, CAT)!;
    const h = { ...mage(dieu, 'base'), spells: [spec], items: [{ ...parchemin, uid: 'p', spec, ebauche: true }], talents: [talent('beni', dieu), talent('magie-des-arcanes', 'feu'), talent('magie-des-arcanes', 'lumiere'), talent('lire-ecrire')] } as never as Combatant;
    horsCombat(h);
    deDeCombat(5);
    g().incanterLeSort('h', spec, 'h', 'p');
    expect(kinds()).not.toContain('infraction');
    expect([!!g().pendingCast, incanter('persister'), etat().slice(1), lanceur().items!.map((i) => i.ebauche)]).toEqual([true, 0, [0, 0], ecrits]);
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

    it('la forme réprouvée s’annonce à son choix, avant le jet ; y renoncer garde la permise', () => {
      bataille(mage('shallya', 'base', 'armes-d-hast'), nain({ pos: { x: 20, y: 20 } }));
      deDeCombat(5);
      g().incanterLeSort('h', 'arme-aethyrique');
      g().cliquerLeCombattant('h', { confirm: true });
      g().jetRegler('incantation', 'formeConjuree', 'arme-simple');
      expect([kinds()[0], g().pendingCast!.result]).toEqual(['infraction', null]);
      avanceEtapeCascade(g, undefined, () => 'renoncer');
      banc.avancer(1);
      expect([montree().choisie, incanter('persister'), etat(), tenue()]).toEqual(['baton-de-combat', 0, [1, 0, 0], expect.stringContaining('Bâton de combat')]);
    });

    it.each([[['base', 'armes-d-hast'], 'Bâton de combat'], [['base'], 'Arme simple']])('le lanceur de l’IA prend une forme permise s’il en a une : %j', (groupes, nom) => {
      const h = mage('shallya', ...groupes);
      bataille({ ...h, kind: 'ennemi' }, combattant({ id: 'heros', pos: { x: 20, y: 20 } }));
      deDeCombat(5);
      castSpell(banc.getState, banc.setState, vif(), vif(), 'arme-aethyrique', null);
      expect([incanter('persister'), tenue()]).toEqual([0, expect.stringContaining(nom)]);
    });

    it('le Sort joué sans fenêtre donne la même forme', () => {
      bataille(mage('shallya', 'base', 'armes-d-hast'), nain({ pos: { x: 20, y: 20 } }));
      jouerLeSortLance(banc.getState, banc.setState, vif(), vif(), entreeDe('spells', 'arme-aethyrique', CAT)!, 3);
      expect(tenue()).toContain('Bâton de combat');
    });

    it('une op d’auteur, hors de tout Sort, donne la même forme', () => {
      horsCombat(mage('shallya', 'base', 'armes-d-hast'));
      runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'grantWeapon', label: 'Lame', damage: 3, chooseForm: true }] } } as never);
      expect(tenue()).toBe('Lame (Bâton de combat)');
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

describe('le Test de Conscience ne décide que du coup : ce qui le suivait reprend toujours (LDB 41 l.76)', () => {
  /** Les cas : le siège qui tient `h`, si le dieu de sa garde réprouve le coup, le dé de Conscience. */
  const CAS = ([true, false] as const).flatMap((ia) => ([true, false] as const).flatMap((protege) => [5, 95].map((de) => ({ ia, protege, de }))));
  const DE_LA_MACHINE = CAS.filter(({ ia }) => ia);
  const ARC = { ...arme('arc'), type: 'distance', subType: 'arc', range: 60, damage: { plusBF: false, flat: 4 } } as never as Weapon;
  const TOUCHE = { hit: true, attackerRoll: 21, netSL: 1, location: 'corps', damage: 6, woundsLost: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 21, success: true, sl: drFixe(3), mods: [] } } as unknown as AttackResult;
  const PAREE = { hit: false, attackerRoll: 64, defenderRoll: 12, netSL: 4, critical: false, advantageTo: 'defenseur', defenderDefeated: false, issue: MANQUE_DE_TEST, parryWeapon: arme('rapiere', [{ id: 'rapide' }]),
    defenderDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 12, success: true, sl: drFixe(5), mods: [], mode: 'parade' },
    attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 60, target: 60, roll: 64, success: false, sl: drFixe(-1), mods: [] } } as unknown as AttackResult;
  const camps = (ia: boolean) => (ia ? { h: 'ennemi', autre: 'heros' } : { h: 'heros', autre: 'ennemi' }) as { h: Combatant['kind']; autre: Combatant['kind'] };
  const cible = (ia: boolean, protege: boolean, p: Partial<Combatant> = {}) => combattant({ id: 'nain', kind: camps(ia).autre, pos: { x: 3, y: 2 }, groups: [protege ? 'nain' : 'humain'], wounds: blessuresDeBase(90), ...p } as never);
  /** `h`, gardé par Sigmar, au tour de `autres[0]`, son Action prise. */
  function champ(ia: boolean, de: number, garde: Partial<Combatant>, ...autres: Combatant[]): void {
    const h = tenuPar('sigmar', 'garde', { kind: camps(ia).h, ...garde });
    bataille(h, ...autres);
    banc.setState({ battle: { ...g().battle!, turn: 1, acted: true } });
    deDeCombat(de);
  }
  /** Les refus que dit le journal. */
  const refus = () => g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'refus' ? [entree.raison] : []));
  const jetsDeConscience = () => g().battle!.log.filter(({ entree }) => entree.sorte === 'jet' && JSON.stringify(entree).includes('force-mentale')).length;
  /** Mène jusqu'à leur terme les fenêtres ouvertes ; rend les Tests de Conscience joués. */
  function terme(de: number, choix: Record<string, string> = {}): number {
    let fenetres = 0;
    for (let i = 0; i < 60 && (g().pendingCascade || g().pendingDefense || g().pendingDisengage); i++) {
      if (g().pendingDefense) { if (!g().pendingDefense!.result) g().jetLancer('defense'); g().jetValider('defense'); }
      else if (g().pendingDisengage?.phase === 'fuir') { for (const id of ['h', 'nain']) g().jetLancer('fuite', id); g().jetValider('fuite'); }
      else fenetres += combien(mener(choix, de), 'protection');
      banc.avancer(1);
    }
    return Math.max(fenetres, jetsDeConscience());
  }
  const reste = () => [!!g().pendingCascade, !!g().pendingDefense, !!g().pendingDisengage, g().suspendedCascades.length];
  const VIDE = [false, false, false, 0];
  /** Un tireur au talent Tir rapide. */
  const tireur = (id: string, y: number, garde: Partial<Combatant> = {}) => combattant({ ...garde, id, kind: 'ennemi', pos: { x: 8, y }, weapons: [ARC], items: [{ uid: 'arc', label: 'Arc', kind: 'distance', qualities: [] }], loadouts: [{ id: 's', main: 'arc' }], activeLoadoutId: 's', talents: [talent('tir-rapide')] } as never);
  /** La restitution de l'Action, dernier maillon de ce qui suit le coup. */
  const SUITE = { passe: PASSE, enchainement: { mode: 'aucun' as const }, restitution: { prevActed: false } };

  it.each(CAS)('la Riposte : %o', ({ ia, protege, de }) => {
    const n = cible(ia, protege);
    champ(ia, de, { weapons: [arme('rapiere', [{ id: 'rapide' }])], talents: [talent('riposte')] as never }, n, loin());
    engage(vif(), vif('nain'));
    const signal = applyAttackResult(banc.getState, banc.setState, vif('nain'), vif(), vif('nain').weapons[0], PAREE, { suite: SUITE });
    if (ia) expect([signal, reste()]).toEqual([undefined, VIDE]);
    expect([terme(de), vif('nain').wounds.current < 90, g().battle!.acted, reste()]).toEqual([protege ? 1 : 0, !protege || de === 5, false, VIDE]);
  });

  it.each(CAS)('l’attaque gratuite de talent : %o', ({ ia, protege, de }) => {
    const n = cible(ia, protege, { conditions: [{ id: 'surpris', value: 1 }] as never });
    champ(ia, de, { talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3) }, n, loin());
    engage(vif(), vif('nain'));
    applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
    if (ia && protege && de === 95) expect(reste()).toEqual(VIDE);
    expect([terme(de, { choixDeclenche: 'oui' }), Object.values(vif().freeAttacksThisRound ?? {}).some((x) => !!x), g().battle!.acted, reste()]).toEqual([protege ? 1 : 0, !protege || de === 5, false, VIDE]);
  });

  it.each(CAS)('la volée : %o', ({ ia, protege, de }) => {
    const livre = { 'qualities.json': [{ ...qualiteDeFixture('volee-fx', {}), subType: 'arme', capabilities: { objetMagique: true, volee: { nombre: { n: 1, sides: 10 }, rayonMeters: 1.5 } } }] } as never;
    banc = ouvrirLeBanc({ catalogue: catalogueAvec(livre, { regles: SANS_DEROUTE }) });
    const n = cible(ia, protege, { pos: { x: 6, y: 2 } });
    champ(ia, de, { weapons: [{ ...ARC, qualities: [{ id: 'volee-fx' }] } as never] }, n, loin());
    jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: vif().weapons[0], res: TOUCHE, depuis: 'volee', suite: { ...SUITE, volee: { restantes: 2 } } });
    if (ia && protege && de === 95) expect(reste()).toEqual(VIDE);
    expect([terme(de), g().battle!.acted, reste()]).toEqual([protege ? 1 : 0, false, VIDE]);
  });

  it.each(DE_LA_MACHINE)('la 2ᵉ frappe des deux armes : %o', ({ ia, protege, de }) => {
    const lames = [{ ...arme('m'), hand: 'main', hands: 1 }, { ...arme('o'), hand: 'secondaire', hands: 1 }] as never as Weapon[];
    champ(ia, de, { weapons: lames, talents: [talent('maniement-de-deux-armes')] as never }, cible(ia, protege));
    engage(vif(), vif('nain'));
    applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, dualMain: { offWeaponUid: 'o', par: 'machine' } } });
    if (protege && de === 95) expect(reste()).toEqual(VIDE);
    expect([terme(de), g().battle!.acted, reste()]).toEqual([protege ? 1 : 0, false, VIDE]);
  });

  it.each(DE_LA_MACHINE)('le Tir rapide, puis celui du tireur suivant : %o', ({ protege, de }) => {
    bataille(cible(true, protege), tireur('h', 2, tenuPar('sigmar', 'garde')), tireur('second', 4));
    banc.setState({ battle: { ...g().battle!, turn: -1 } });
    deDeCombat(de);
    runPreemptShots(banc.getState, banc.setState);
    const tests = terme(de);
    const tire = g().battle!.log.some((l) => l.kind === 'tir' && l.actorId === 'h');
    expect([tests, tire, !!vif('second').loseNextAction, g().battle!.turn >= 0, reste()]).toEqual([protege ? 1 : 0, !protege || de === 5, true, true, VIDE]);
  });

  it.each(CAS)('l’arme que le coup fait lâcher : %o', ({ ia, protege, de }) => {
    const lame = { ...itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, CAT)!, uid: 'lame' };
    const n = cible(ia, false, { weapons: [], items: [lame], loadouts: [{ id: 'n', main: 'lame' }], activeLoadoutId: 'n' } as never);
    const h = tenuPar(protege ? 'shallya' : 'sigmar', 'garde', { kind: camps(ia).h, weapons: [], items: [], loadouts: [{ id: 'h' }], activeLoadoutId: 'h', advantage: elanFixe(3), talents: [talent('desarmer')] } as never);
    for (const c of [h, n]) recomputeLoadout(c, CAT);
    engage(h, n);
    bataille(h, n, loin());
    banc.setState({ battle: { ...g().battle!, turn: 1, acted: true } });
    deDeCombat(de);
    jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: unarmedWeapon(), res: { ...TOUCHE, suiteDuMode: 'desarmement' }, depuis: 'reaction', suite: SUITE });
    if (ia) expect(g().battle!.acted, 'la suite attend la chute de l’arme').toBe(protege && de === 95);
    expect([terme(de, { saisieEnLAir: 'saisir' }), vif().weapons.some((w) => w.uid === 'lame'), vif('nain').weapons.some((w) => w.uid === 'lame'), g().battle!.acted, reste()])
      .toEqual([protege ? 1 : 0, !protege || de === 5, false, false, VIDE]);
  });

  describe.each([['4e', catalogueDuBanc()], ['5e', catalogueDuJeu5e()]])('la Fuite, cœur %s (LDB 15 l.63 ; CRB 035 l.57)', (coeur, cat) => {
    it.each(CAS.flatMap((c) => [1, 2].map((adversaires) => ({ ...c, adversaires }))))('%o', ({ ia, protege, de, adversaires }) => {
      banc = ouvrirLeBanc({ catalogue: cat });
      const n = cible(ia, protege);
      const second = combattant({ id: 'second', kind: camps(ia).h, pos: { x: 4, y: 2 }, advantage: elanFixe(2) });
      champ(ia, de, { advantage: elanFixe(2) }, n, adversaires === 2 ? second : loin());
      engage(vif(), vif('nain'));
      if (adversaires === 2) engage(vif('second'), vif('nain'));
      banc.setState({ battle: { ...g().battle!, turn: 1, acted: false } });
      if (ia) g().rompreLEngagement();
      else banc.setState({ pendingDisengage: { moverId: 'nain', foeId: 'h', canSacrifice: false, phase: 'choix', atk: null, def: null, result: null } } as never);
      g().jetRegler('desengagement', 'fuir', true);
      const tests = terme(de, { frapperLesFuyards: 'frapper', choixDeclenche: 'oui' });
      const frappe = !protege || de === 5;
      const faits = g().battle!.log.map((l) => `${l.kind}:${l.actorId}`).filter((f, rang, tous) => /^(fuite|information|attaque|peur):/.test(f) && (f !== 'information:h' || f !== tous[rang - 1]));
      const conscience = protege ? ['information:h'] : [];
      const coup = frappe ? ['attaque:h'] : [];
      expect(faits, 'le Test, le coup, puis ce qui les suit, une seule fois').toEqual(coeur === '4e'
        ? [...conscience, 'fuite:nain', ...coup]
        : ['fuite:nain', ...conscience, ...coup, ...(adversaires === 2 ? ['attaque:second'] : []), 'peur:nain']);
      expect(vif('nain').conditions.find((c) => c.id === 'brise')?.value).toBe(coeur === '4e' ? undefined : adversaires);
      expect(['nain', 'h', 'second'].map((id) => g().battle!.combatants.find((c) => c.id === id)?.engagedWith?.length ?? 0)).toEqual([0, 0, 0]);
      if (coeur === '4e') expect(vif('nain').wounds.current < 90).toBe(de === 5);
      expect([tests, g().battle!.rupture?.voie, g().pendingDefense, reste()]).toEqual([protege ? 1 : 0, 'fuite', null, VIDE]);
    });
  });

  it.each([5, 95])('ce que le coup rendu ouvre reçoit la suite : le fuyard du joueur se défend avant de partir : dé %s (CRB 035 l.57)', (de) => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    champ(true, de, { advantage: elanFixe(2) }, cible(true, true), loin());
    banc.setState({ net: { ...g().net, gmSeat: 0 }, battle: { ...g().battle!, turn: 1, acted: false }, pendingDisengage: { moverId: 'nain', foeId: 'h', canSacrifice: false, phase: 'choix', atk: null, def: null, result: null } } as never);
    engage(vif(), vif('nain'));
    g().jetRegler('desengagement', 'fuir', true);
    const film: unknown[] = [];
    for (let i = 0; i < 20 && (g().pendingCascade || g().pendingDefense); i++) {
      film.push([g().pendingDefense ? 'defense' : kinds()[0], g().battle!.rupture?.voie]);
      if (g().pendingDefense) { g().jetLancer('defense'); g().jetValider('defense'); }
      else avanceEtapeCascade(g, (s) => (s.kind === 'protection' ? de : 20), (s) => ({ choixDeclenche: 'oui' } as Record<string, string>)[s.kind]);
      banc.avancer(1);
    }
    expect(film).toEqual([['choixDeclenche', undefined], ['protection', undefined], ...(de === 5 ? [['jetDAttaque', undefined], ['defense', undefined]] : [])]);
    expect([g().battle!.rupture?.voie, reste()]).toEqual(['fuite', VIDE]);
    expect(g().battle!.log.map((l) => `${l.kind}:${l.actorId}`)).toEqual(['fuite:nain', 'information:h', de === 5 ? 'attaque:h' : 'information:h', 'peur:nain']);
  });

  describe('ce que le dieu d’un prêtre conduit par l’IA retient (LDB 40 l.25-31)', () => {
    const pretre = () => tenuPar('sigmar', 'pretre', { kind: 'ennemi' });

    it.each([['4e', catalogueDuBanc()], ['5e', catalogueDuJeu5e()]])('le coup dû au fuyard, cœur %s : le refus se lit au journal, une fois (LDB 15 l.63 ; CRB 035 l.57)', (_coeur, cat) => {
      banc = ouvrirLeBanc({ catalogue: cat });
      bataille({ ...pretre(), advantage: elanFixe(2) }, cible(true, true), loin());
      engage(vif(), vif('nain'));
      deDeCombat(5);
      banc.setState({ battle: { ...g().battle!, turn: 1 }, pendingDisengage: { moverId: 'nain', foeId: 'h', canSacrifice: false, phase: 'choix', atk: null, def: null, result: null } } as never);
      g().jetRegler('desengagement', 'fuir', true);
      terme(5);
      expect([refus(), vif('nain').wounds.current, g().battle!.rupture?.voie, reste()]).toEqual([[{ motif: 'gesteFerme', qui: nomDe(vif()), culte: { id: 'sigmar' } }], 90, 'fuite', VIDE]);
    });

    it('la cible qu’il contourne de lui-même ne dit rien', () => {
      const autre = combattant({ id: 'autre', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90) });
      bataille(pretre(), cible(true, true), autre);
      glacis();
      for (const id of ['nain', 'autre']) engage(vif(), vif(id));
      deDeCombat(5);
      runEnemyAI(banc.getState, banc.setState, 'h');
      for (let i = 0; i < 5 && g().battle!.turn === 0; i++) { banc.jusquA((s) => !!s.pendingDefense || !!s.pendingCascade || s.battle?.turn !== 0); terme(5); }
      expect([g().battle!.log.some((l) => l.kind === 'attaque' && l.actorId === 'h'), vif('nain').wounds.current, refus()]).toEqual([true, 90, []]);
    });

    it('frénétique, les deux coups de son tour vont à l’autre, à égale distance du protégé plus blessé (LDB 21 l.33)', () => {
      const autre = combattant({ id: 'autre', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90) });
      bataille({ ...pretre(), psychState: [{ type: 'frenesie' }] } as never, cible(true, true, { wounds: blessuresDeBase(90, 80) }), autre);
      glacis();
      for (const id of ['nain', 'autre']) engage(vif(), vif(id));
      deDeCombat(5);
      runEnemyAI(banc.getState, banc.setState, 'h');
      const vises: string[] = [];
      for (let i = 0; i < 5 && g().battle!.turn === 0; i++) {
        banc.jusquA((s) => !!s.pendingDefense || s.battle!.turn !== 0);
        if (g().pendingDefense) vises.push(g().pendingDefense!.defenderId);
        terme(5);
      }
      expect([vises, vif('nain').wounds.current, refus(), reste()]).toEqual([['autre', 'autre'], 80, [], VIDE]);
    });
  });

  describe.each([['4e', catalogueDuBanc()], ['5e', catalogueDuJeu5e()]])('la porte d’un geste joué au milieu d’une séquence de combat s’y insère, cœur %s (LDB 40 l.25-31 ; LDB 41 l.76)', (_coeur, cat) => {
    const LAMES = [{ ...arme('m'), hand: 'main', hands: 1 }, { ...arme('o'), hand: 'secondaire', hands: 1 }] as never as Weapon[];
    const OFFRES = [
      { nom: 'le balayage', slot: 'pendingCleave', ferme: 'frappeMortelle', geste: () => g().frapperEnBalayage('nain'), res: { ...TOUCHE, cleave: true }, suite: { ...SUITE, enchainement: { mode: 'heros', wasChain: false } } },
      { nom: 'la seconde arme', slot: 'pendingDualStrike', ferme: 'secondeFrappe', geste: () => g().frapperDeLaSecondeArme('nain'), res: TOUCHE, suite: { ...SUITE, dualMain: { offWeaponUid: 'o', par: 'fenetre' } } },
    ] as const;
    type Offre = typeof OFFRES[number];
    /** Le coup de `h` sur `touche` offre la frappe suivante, `nain` à portée. */
    function offrir({ slot, res, suite }: Offre, h: Combatant): void {
      banc = ouvrirLeBanc({ catalogue: cat });
      const touche = combattant({ id: 'touche', kind: 'ennemi', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90) });
      bataille(h, cible(false, true), touche);
      for (const c of ['nain', 'touche']) engage(vif(), vif(c));
      deDeCombat(5);
      applyAttackResult(banc.getState, banc.setState, vif(), vif('touche'), vif().weapons[0], res as never, { suite: suite as never });
      expect([!!g()[slot], kinds(), g().suspendedCascades.length]).toEqual([true, ['jetDAttaque'], 0]);
    }
    /** Mène la fenêtre de la porte seule. */
    const trancher = (choix: string | undefined, de: number) => {
      avanceEtapeCascade(g, () => de, () => choix);
      banc.avancer(1);
    };

    it.each(OFFRES.flatMap((o) => ([['pretre', 'persister', 5], ['pretre', 'renoncer', 5], ['garde', undefined, 5], ['garde', undefined, 95]] as const).map((c) => [o.nom, ...c, o] as const)))('%s, %s, %s, dé %i', (_nom, tenu, choix, de, o) => {
      offrir(o, tenuPar('sigmar', tenu, { weapons: LAMES }));
      const part = choix === 'persister' || (tenu === 'garde' && de === 5);
      o.geste();
      expect([kinds(), g().suspendedCascades.length]).toEqual([[tenu === 'pretre' ? 'infraction' : 'protection', 'jetDAttaque'], 0]);
      trancher(choix, de);
      expect([!!g().pendingAttack, !!g()[o.slot], kinds(), g().suspendedCascades.length]).toEqual([part, true, ['jetDAttaque'], 0]);
      if (part) { if (!g().pendingAttack!.result) g().jetLancer('attaque'); g().jetValider('attaque'); terme(de); }
      if (g()[o.slot]) g().fenetreFermer(o.ferme);
      expect([reste(), !!g().pendingAttack]).toEqual([VIDE, false]);
    });

    it.each(OFFRES.map((o) => [o.nom, o] as const))('%s : renoncer, puis le même geste persisté', (_nom, o) => {
      offrir(o, tenuPar('sigmar', 'pretre', { weapons: LAMES }));
      for (const choix of ['renoncer', 'persister']) { o.geste(); trancher(choix, 5); }
      expect([g().pendingAttack?.targetId, kinds(), g().suspendedCascades.length]).toEqual(['nain', ['jetDAttaque'], 0]);
    });

    it('le Test de la seule main secondaire ensanglantée passe devant l’offre (AA 07 l.117)', () => {
      offrir(OFFRES[1], combattant({ id: 'h', pos: { x: 2, y: 2 }, weapons: LAMES, loadouts: [{ id: 'l', main: 'm', secondaire: 'o' }], activeLoadoutId: 'l', handGates: ['secondaire'], conditions: [{ id: 'hemorragique', value: 1 }] } as never));
      OFFRES[1].geste();
      expect([kinds(), g().suspendedCascades.length]).toEqual([['mainEnsanglantee', 'jetDAttaque'], 0]);
      trancher(undefined, 5);
      expect([g().pendingAttack?.targetId, kinds(), g().suspendedCascades.length]).toEqual(['nain', ['jetDAttaque'], 0]);
    });
  });

  it.each([1, 2])('la Fuite devant un siège humain, sans dieu : le dernier coup se joue avant le départ, %i adversaire(s) (CRB 035 l.57)', (adversaires) => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const frappeur = (id: string, x: number) => combattant({ id, kind: 'ennemi', pos: { x, y: 2 }, advantage: elanFixe(2) });
    bataille(frappeur('h', 2), cible(true, false), ...(adversaires === 2 ? [frappeur('second', 4)] : []), loin());
    for (const id of ['h', ...(adversaires === 2 ? ['second'] : [])]) engage(vif(id), vif('nain'));
    deDeCombat(5);
    banc.setState({ net: { ...g().net, gmSeat: 0 }, battle: { ...g().battle!, turn: 1 }, pendingDisengage: { moverId: 'nain', foeId: 'h', canSacrifice: false, phase: 'choix', atk: null, def: null, result: null } } as never);
    g().jetRegler('desengagement', 'fuir', true);
    terme(5, { choixDeclenche: 'oui' });
    expect(g().battle!.log.map((l) => `${l.kind}:${l.actorId}`)).toEqual(['fuite:nain', 'attaque:h', ...(adversaires === 2 ? ['attaque:second'] : []), 'peur:nain']);
    expect([vif('nain').engagedWith?.length ?? 0, g().battle!.rupture?.voie, reste()]).toEqual([0, 'fuite', VIDE]);
  });

  it('le coup qu’accorde un Test déclenché se joue avant la suite confiée au Test (CRB 035 l.57)', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    bataille(combattant({ id: 'h', kind: 'ennemi', pos: { x: 2, y: 2 } }), cible(true, false), loin());
    engage(vif(), vif('nain'));
    deDeCombat(5);
    banc.setState({ net: { ...g().net, gmSeat: 0 }, battle: { ...g().battle!, turn: 1 } });
    const frappe = { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] } } as const;
    runCombatFlow({ get: banc.getState, set: banc.setState, target: vif(), caster: vif(), label: 'Test', opsCtx: { source: { kind: 'talent', id: 'frappe-reactive' } }, freeAttack: { targetId: 'nain', cap: 1, key: 'fuite' } },
      { kind: 'test', test: { characteristic: 'initiative', difficulty: 'intermediaire' }, reussite: frappe, echec: { kind: 'sequence', etapes: [] } } as never);
    confierLaSuite(banc.setState, [{ verbe: 'completerLaFuite', moverId: 'nain', foeId: 'h', brises: 1 }]);
    terme(5);
    expect([g().battle!.log.map((l) => `${l.kind}:${l.actorId}`).filter((l) => /^(attaque|peur):/.test(l)), reste()]).toEqual([['attaque:h', 'peur:nain'], VIDE]);
  });

  it.each([[false, 1, 0], [true, 1, 1]])('renoncer à une cible de la volée vaut pour la volée entière : une autre à portée %s (ADE II 04 l.287 ; LDB 40 l.29-31)', (autre, avertis, choisis) => {
    const livre = { 'qualities.json': [{ ...qualiteDeFixture('volee-fx', {}), subType: 'arme', capabilities: { objetMagique: true, volee: { nombre: { n: 1, sides: 10 }, rayonMeters: 1.5 } } }] } as never;
    banc = ouvrirLeBanc({ catalogue: catalogueAvec(livre, { regles: SANS_DEROUTE }) });
    bataille(tenuPar('sigmar', 'pretre', { weapons: [{ ...ARC, qualities: [{ id: 'volee-fx' }] } as never] }), cible(false, true, { pos: { x: 6, y: 2 } }), ...(autre ? [cible(false, false, { id: 'autre', pos: { x: 6, y: 3 } })] : []), loin());
    deDeCombat(5);
    jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: vif().weapons[0], res: TOUCHE, depuis: 'volee', suite: { ...SUITE, volee: { restantes: 3 } } });
    const vues = mener({ infraction: 'renoncer', cibleDeLaVolee: 'nain' });
    expect([combien(vues, 'infraction'), combien(vues, 'cibleDeLaVolee'), vif('nain').wounds.current, autre && vif('autre').wounds.current < 90, reste()]).toEqual([avertis, choisis, 90, autre, VIDE]);
  });

  /** Une frappe accordée à `h` contre l'un de `cibles`. */
  const enFile = (cibles: string[]) => ({ frappeurId: 'h', cibles, cle: 'essai', label: 'Essai', flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] } } }) as never;

  describe.each([[true], [false]])('nulle cible que la machine choisit pour un prêtre ne vient de sous son dieu, une autre possible : %s (LDB 40 l.25-31)', (autre) => {
    const pretre = (p: Partial<Combatant> = {}) => tenuPar('sigmar', 'pretre', { kind: 'ennemi', ...p });
    const permis = (p: Partial<Combatant> = {}) => combattant({ id: 'autre', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90), ...p });
    /** `h` à son tour, son Action prise, devant `n` et, s'il en reste une autre, `p` ; tous au contact. */
    function poser(h: Combatant, n: Combatant, p: Combatant = permis()): void {
      bataille(h, n, ...(autre ? [p] : []), loin());
      glacis();
      banc.setState({ battle: { ...g().battle!, acted: true } });
      for (const c of [n, ...(autre ? [p] : [])]) engage(vif(), vif(c.id));
      deDeCombat(5);
    }
    const vise = () => { banc.jusquA((s) => !!s.pendingDefense || s.battle!.turn !== 0, 10); return g().pendingDefense?.defenderId; };
    const coups = (sorte: string) => g().battle!.log.filter((l) => l.kind === sorte && l.actorId === 'h').length;

    it('le Tir rapide prend l’autre, plus loin, ou ne part pas (LDB 11 l.97-103)', () => {
      bataille(cible(true, true), tireur('h', 2, pretre()), ...(autre ? [permis({ pos: { x: 2, y: 20 } })] : []));
      vif().talents = [...pretre().talents!, talent('tir-rapide')] as never;
      banc.setState({ battle: { ...g().battle!, turn: -1 } });
      deDeCombat(5);
      runPreemptShots(banc.getState, banc.setState);
      terme(5);
      expect([coups('tir') > 0, !!vif().loseNextAction, vif('nain').wounds.current, refus(), g().battle!.turn >= 0, reste()]).toEqual([autre, autre, 90, [], true, VIDE]);
    });

    it('la 2ᵉ frappe des deux armes, puis la suite du coup (LDB 10 l.767-773)', () => {
      const lames = [{ ...arme('m'), hand: 'main', hands: 1 }, { ...arme('o'), hand: 'secondaire', hands: 1 }] as never as Weapon[];
      poser(pretre({ weapons: lames }), cible(true, true, { characteristics: { ...CARS, endurance: 10 } }));
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, dualMain: { offWeaponUid: 'o', par: 'machine' } } });
      expect(g().pendingDefense?.defenderId).toBe(autre ? 'autre' : undefined);
      terme(5);
      expect([vif('nain').wounds.current, refus(), g().battle!.acted, reste()]).toEqual([88, [], false, VIDE]);
    });

    it('la volée épargne la principale protégée tant qu’une autre est à portée (ADE II 04 l.287)', () => {
      const livre = { 'qualities.json': [{ ...qualiteDeFixture('volee-fx', {}), subType: 'arme', capabilities: { objetMagique: true, volee: { nombre: { n: 1, sides: 10 }, rayonMeters: 1.5 } } }] } as never;
      banc = ouvrirLeBanc({ catalogue: catalogueAvec(livre, { regles: SANS_DEROUTE }) });
      poser(pretre({ weapons: [{ ...ARC, qualities: [{ id: 'volee-fx' }] } as never] }), cible(true, true, { pos: { x: 8, y: 2 } }), permis({ pos: { x: 8, y: 3 } }));
      jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: vif().weapons[0], res: TOUCHE, depuis: 'volee', suite: { ...SUITE, volee: { restantes: 2 } } });
      terme(5);
      expect([coups('tir'), vif('nain').wounds.current < 90, reste()]).toEqual([2, !autre, VIDE]);
    });

    it('la volée dont la principale est tombée ne se détourne pas sur une protégée (ADE II 04 l.287)', () => {
      const livre = { 'qualities.json': [{ ...qualiteDeFixture('volee-fx', {}), subType: 'arme', capabilities: { objetMagique: true, volee: { nombre: { n: 1, sides: 10 }, rayonMeters: 1.5 } } }] } as never;
      banc = ouvrirLeBanc({ catalogue: catalogueAvec(livre, { regles: SANS_DEROUTE }) });
      const tombe = combattant({ id: 'tombe', pos: { x: 8, y: 2 }, dead: true });
      bataille(pretre({ weapons: [{ ...ARC, qualities: [{ id: 'volee-fx' }] } as never] }), tombe, cible(true, true, { pos: { x: 8, y: 1 } }), ...(autre ? [permis({ pos: { x: 8, y: 3 } })] : []), loin());
      deDeCombat(5);
      jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'tombe', weapon: vif().weapons[0], res: TOUCHE, depuis: 'volee', suite: { ...SUITE, volee: { restantes: 1 } } });
      terme(5);
      expect([coups('tir'), vif('nain').wounds.current, refus(), reste()]).toEqual([autre ? 1 : 0, 90, [], VIDE]);
    });

    it('l’attaque gratuite de la Frénésie (LDB 21 l.33)', () => {
      poser(pretre({ psychState: [{ type: 'frenesie' }] as never }), cible(true, true, { wounds: blessuresDeBase(90, 80) }));
      const parti = aiAvailableFreeAttack(banc.getState, vif());
      expect([parti, vise(), vif('nain').wounds.current, refus()]).toEqual([autre, autre ? 'autre' : undefined, 80, []]);
    });

    it('l’attaque gratuite de créature (LDB 85 l.387)', () => {
      poser(pretre({ size: 'enorme', advantage: elanFixe(3), pendingFreeAttacks: ['pietinement'] } as never), cible(true, true));
      const parti = aiCreatureFreeAttacks(banc.getState, vif());
      expect([parti, vise(), vif('nain').wounds.current, refus()]).toEqual([autre, autre ? 'autre' : undefined, 90, []]);
    });

    it('le Souffle gratuit ne part pas quand sa zone couvre une protégée (LDB 85 l.314)', () => {
      const large = combattant({ id: 'large', pos: { x: 3, y: 2 }, characteristics: { ...CARS, force: 90 }, wounds: blessuresDeBase(90) });
      const souffleur = pretre({ traits: [{ id: 'souffle', value: 6 }], characteristics: { ...CARS, endurance: 90 }, advantage: elanFixe(3), pendingFreeAttacks: ['souffle'] } as never);
      bataille(souffleur, large, cible(true, true, { pos: { x: 6, y: 2 } }), ...(autre ? [permis({ pos: { x: 2, y: 6 }, characteristics: { ...CARS, force: 10 } })] : []));
      glacis();
      banc.setState({ battle: { ...g().battle!, acted: true } });
      deDeCombat(5);
      const parti = aiCreatureFreeAttacks(banc.getState, vif());
      terme(5);
      expect([parti, coups('attaque') > 0, vif('nain').wounds.current, refus()]).toEqual([autre, autre, 90, []]);
    });

    it('l’attaque gratuite de talent, contre la cible du coup (LDB 10 l.72)', () => {
      poser(pretre({ talents: [...pretre().talents!, talent('assaut-feroce')] as never, advantage: elanFixe(3) }), cible(true, true));
      const touchee = autre ? 'autre' : 'nain';
      applyAttackResult(banc.getState, banc.setState, vif(), vif(touchee), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
      expect([vise(), vif('nain').wounds.current, refus()]).toEqual([autre ? 'autre' : undefined, autre ? 90 : 88, []]);
    });

    it('la Riposte, contre qui le frappe (LDB 10 l.1037)', () => {
      poser(pretre({ weapons: [arme('rapiere', [{ id: 'rapide' }])], talents: [...pretre().talents!, talent('riposte')] as never }), cible(true, true));
      const assaillant = autre ? 'autre' : 'nain';
      applyAttackResult(banc.getState, banc.setState, vif(assaillant), vif(), vif(assaillant).weapons[0], PAREE, { suite: SUITE });
      terme(5);
      expect([vif(assaillant).wounds.current < 90, refus(), reste()]).toEqual([autre, [], VIDE]);
    });

    it('la réaction de Porte-bouclier en Dégâts (AA 13 l.84)', () => {
      reglerLaPartie('combat-aa-avantage-groupe', true);
      const bouclier = { ...weaponFromItem(itemFromTrappingById('bouclier', idsDeTest, undefined, undefined, CAT)!), uid: 'bouclier' } as Weapon;
      poser(pretre({ weapons: [arme('epee'), bouclier], talents: [...pretre().talents!, talent('porte-bouclier')] as never, advantage: elanFixe(9) }), cible(true, true));
      banc.setState({ battle: { ...g().battle!, advantagePools: { allies: 5, adversaires: 5 } } });
      const assaillant = autre ? 'autre' : 'nain';
      applyAttackResult(banc.getState, banc.setState, vif(assaillant), vif(), vif(assaillant).weapons[0], { ...PAREE, parryWeapon: bouclier }, { suite: SUITE });
      terme(5);
      expect([vif(assaillant).wounds.current < 90, refus(), reste()]).toEqual([autre, [], VIDE]);
    });

    it('le rebond des Attaques en chaîne (LDB 47 l.340)', () => {
      const touchee = combattant({ id: 'touchee', pos: { x: 6, y: 2 }, wounds: blessuresDeBase(8, 1) });
      bataille(pretre(), touchee, cible(true, true, { pos: { x: 6, y: 3 } }), ...(autre ? [permis({ pos: { x: 6, y: 4 } })] : []), loin());
      deDeCombat(5);
      const jet = { cast: true, roll: 30, target: 70, sl: drFixe(2), isCritical: false, isFumble: false, hit: true, woundsLost: 5, damage: 20, location: 'corps', defenderDefeated: false, issue: { ...TOUCHE_DE_TEST, sort: { id: 'attaques-en-chaine' } } };
      applyCast(banc.getState, banc.setState, PASSE, vif(), [vif('touchee')], entreeDe('spells', 'attaques-en-chaine', CAT)!, jet as never, true);
      terme(5);
      expect([vif('nain').wounds.current, autre && vif('autre').wounds.current < 90, refus()]).toEqual([90, autre, []]);
    });

    it('les cibles en plus de la Surincantation (LDB 47 l.28-31)', () => {
      bataille(pretre(), combattant({ id: 'touchee', pos: { x: 6, y: 2 } }), cible(true, true, { pos: { x: 6, y: 3 } }), ...(autre ? [permis({ pos: { x: 6, y: 6 } })] : []));
      glacis();
      const sort = entreeDe('spells', 'carreau', CAT)!;
      const jet = { cast: true, sl: drFixe(12), niRequired: 2, roll: 10, target: 85, isCritical: false, isFumble: false };
      const plan = surincantationDuMoteur(g(), { casterId: 'h', targetId: 'touchee', spellId: sort.id } as never, vif(), sort, jet as never, undefined);
      expect(plan.extraTargetIds ?? []).toEqual(autre ? ['autre'] : []);
    });

    it('la charge (LDB 15 l.35)', () => {
      bataille(pretre(), cible(true, true, { pos: { x: 7, y: 2 } }), ...(autre ? [permis({ pos: { x: 2, y: 8 } })] : []));
      glacis();
      deDeCombat(5);
      runEnemyAI(banc.getState, banc.setState, 'h');
      banc.jusquA((s) => !!s.pendingDefense || s.battle!.turn !== 0);
      expect([g().pendingDefense?.defenderId, vif().chargedThisTurn, refus()]).toEqual([autre ? 'autre' : 'nain', true, []]);
    });

    it('l’arme à Explosion ne vise personne dont l’aire prendrait une protégée (LDB 62 l.254)', () => {
      const bombarde = { ...ARC, subType: undefined, qualities: [{ id: 'a-explosion', value: 5 }] } as never;
      bataille(pretre({ weapons: [bombarde] }), cible(true, true, { pos: { x: 12, y: 2 } }), permis({ pos: { x: 12, y: 3 }, wounds: blessuresDeBase(90, 5) }), ...(autre ? [permis({ id: 'isole', pos: { x: 2, y: 14 } })] : []));
      glacis();
      const action = chooseEnemyAction(buildAiInput(vif(), g));
      expect(action.kind === 'tir' && action.targetId).toBe(autre && 'isole');
    });

    it('le survol (SWC 06 l.83)', () => {
      bataille(pretre({ traits: [{ id: 'sillage-de-feu' }] } as never), cible(true, true, { pos: { x: 6, y: 2 } }), ...(autre ? [permis({ pos: { x: 7, y: 2 } })] : []));
      glacis();
      banc.setState({ battle: { ...g().battle!, trajetDuTour: [6, 7].map((x) => ({ x, y: 2 })) } });
      expect(buildAiInput(vif(), g).attaquesDeZone!.map(({ id, cibles }) => [id, cibles().map((c) => c.id)])).toEqual([['pluie-de-braises', autre ? [] : ['nain']]]);
    });

    it('la frappe accordée en file (SWC 05)', () => {
      poser(pretre(), cible(true, true));
      poursuivreLesFrappes(banc.getState, banc.setState, { frappes: [enFile(autre ? ['nain', 'autre'] : ['nain'])], fin: [] });
      expect([vise(), vif('nain').wounds.current, refus().length]).toEqual([autre ? 'autre' : undefined, 90, autre ? 0 : 1]);
    });

    it('la frappe de la monture chevauchée (LDB 14 l.182)', () => {
      const cavalier = combattant({ id: 'cavalier', kind: 'ennemi', pos: { x: 2, y: 2 }, mountId: 'h' });
      bataille(pretre({ riderId: 'cavalier' }), cible(true, true), permis(autre ? {} : { pos: { x: 20, y: 20 } }), cavalier);
      glacis();
      for (const id of autre ? ['nain', 'autre'] : ['nain']) engage(vif(), vif(id));
      deDeCombat(20);
      runEnemyAI(banc.getState, banc.setState, 'h');
      expect([vise(), vif('nain').wounds.current]).toEqual([autre ? 'autre' : undefined, 90]);
    });
  });

  it.each([true, false])('la Fuite retentée à l’échec du même tour laisse filer sans nouveau Test : ia %s', (ia) => {
    const n = cible(ia, true);
    champ(ia, 95, {}, n, loin());
    let tests = 0;
    engage(vif(), vif('nain'));
    for (let i = 0; i < 2; i++) {
      banc.setState({ battle: { ...g().battle!, turn: 1, acted: false, rupture: undefined } });
      engage(vif(), vif('nain'));
      if (ia) g().rompreLEngagement();
      else banc.setState({ pendingDisengage: { moverId: 'nain', foeId: 'h', canSacrifice: false, phase: 'choix', atk: null, def: null, result: null } } as never);
      g().jetRegler('desengagement', 'fuir', true);
      tests = Math.max(tests, terme(95, { frapperLesFuyards: 'frapper' }));
      expect([tests, g().battle!.rupture?.voie, reste()]).toEqual([1, 'fuite', VIDE]);
    }
  });

  describe('l’Action qu’un Test raté coûte ne revient pas avant le tour suivant (LDB 41 l.76)', () => {
    /** Remet `h` à son tour, son Action libre. */
    const aSonTour = () => banc.setState({ battle: { ...g().battle!, turn: 0, acted: false } });
    /** L'Action de `h` : celle du tour en cours, celle de son prochain tour. */
    const action = () => [g().battle!.acted, vif().loseNextAction?.cause];
    /** L'Action de `h` après son Test au dé `de`, à son tour : perdue, ou rendue par la suite du coup. */
    const attendue = (protege: boolean, de: number) => [protege && de === 95, undefined];
    /** Passe les tours jusqu'au suivant de rang `rang` ; l'Action y est-elle prise dès l'ouverture ? */
    function auTourSuivant(rang = 0): boolean {
      for (let i = 0; i < 12 && (i === 0 || g().battle!.turn !== rang); i++) {
        if (g().pendingRoundStart) g().fenetreValider('debutDuRound');
        else advanceTurn(banc.getState, banc.setState);
      }
      expect(g().battle!.turn).toBe(rang);
      return g().battle!.acted;
    }

    it.each([['à son tour, celle de ce tour', 0, [true, undefined], [false, false]], ['hors de son tour, celle du suivant', 1, [false, 'perdue'], [true, false]]] as const)('%s', (_nom, turn, aussitot, ensuite) => {
      const n = cible(false, true, { conditions: [{ id: 'surpris', value: 1 }] as never });
      champ(false, 95, { talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3) }, n);
      engage(vif(), vif('nain'));
      banc.setState({ battle: { ...g().battle!, turn, acted: false } });
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
      expect([terme(95, { choixDeclenche: 'oui' }), action()]).toEqual([1, aussitot]);
      vif('nain').loseNextAction = vif('nain').loseNextMovement = undefined;
      expect([auTourSuivant(), auTourSuivant()]).toEqual(ensuite);
    });

    it.each([[95, [true, false, true]], [5, [false, true, false]]] as const)('aucune Action de plus après l’échec : dé %s (ADE II 04 l.238)', (de, attendu) => {
      const salee = { ...qualiteDeFixture('salee-fx', {}), subType: 'arme', passive: [{ op: 'actionSupplementaire', round: 1 }] };
      banc = ouvrirLeBanc({ catalogue: catalogueAvec({ 'qualities.json': [salee] } as never, { regles: SANS_DEROUTE }) });
      const lame = { uid: 'epee', label: 'Épée', kind: 'melee', subType: 'base', hands: 1, enc: 1, damage: { plusBF: true, flat: 0 }, qualities: [{ id: 'salee-fx' }] };
      champ(false, de, { weapons: [], items: [lame], loadouts: [{ id: 's', main: 'epee' }], activeLoadoutId: 's' } as never, cible(false, true));
      recomputeLoadout(vif(), g().catalogue);
      engage(vif(), vif('nain'));
      aSonTour();
      g().cliquerLeCombattant('nain', { confirm: true });
      mener({}, de, () => !!g().pendingAttack);
      const apresLeTest = g().battle!.acted;
      if (g().pendingAttack) g().jetAnnuler('attaque');
      banc.setState({ battle: { ...g().battle!, acted: true } });
      const offerte = actionDePlusOfferte(vif(), g().battle!, g().catalogue);
      g().prendreLActionDePlus();
      expect([apresLeTest, offerte, g().battle!.acted]).toEqual(attendu);
    });

    it('une arme à Salve encore chargée ne la rend pas (AA 10 l.262)', () => {
      const batterie = { ...ARC, uid: 'batterie', chambered: 3, qualities: [{ id: 'salve', value: 9 }] } as never as Weapon;
      champ(false, 95, { weapons: [arme('epee'), batterie], talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3) }, cible(false, true, { conditions: [{ id: 'surpris', value: 1 }] as never }), cible(false, false, { id: 'humain', pos: { x: 8, y: 6 } }));
      const tirer = () => { applyAttackResult(banc.getState, banc.setState, vif(), vif('humain'), vif().weapons[1], { ...TOUCHE, hit: false } as AttackResult, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } }); return g().battle!.acted; };
      engage(vif(), vif('nain'));
      aSonTour();
      const avant = tirer();
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
      expect([avant, terme(95, { choixDeclenche: 'oui' }), tirer()]).toEqual([false, 1, true]);
    });

    describe('l’Action prise rompt la Focalisation, la seule perte non (VDM 02 l.139)', () => {
      const AU_CONTACT = { conditions: [{ id: 'surpris', value: 1 }] as never };
      const batterie = { ...ARC, uid: 'batterie', chambered: 3, qualities: [{ id: 'salve', value: 9 }] } as never as Weapon;
      const frapper = (id: string, suite: object) => applyAttackResult(banc.getState, banc.setState, vif(), vif(id), vif().weapons[0], TOUCHE, { suite: { passe: PASSE, enchainement: { mode: 'aucun' }, ...suite } });
      const gratuite = (suite: object) => { frapper('nain', { ...suite, gratuitesALaTouche: true }); return terme(95, { choixDeclenche: 'oui' }); };
      const balayer = (prevActed: boolean) => {
        applyAttackResult(banc.getState, banc.setState, vif(), vif('touche'), vif().weapons[0], { ...TOUCHE, cleave: true } as never, { suite: { passe: PASSE, restitution: { prevActed }, enchainement: { mode: 'heros', wasChain: false } } });
        g().frapperEnBalayage('nain');
        const tests = terme(95);
        g().fenetreFermer('frappeMortelle');
        return tests;
      };
      const salve = () => { applyAttackResult(banc.getState, banc.setState, vif(), vif('touche'), batterie, { ...TOUCHE, hit: false } as AttackResult, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } }); };

      it.each<[string, () => number, number]>([
        ['rien de fait, puis une gratuite ratée : elle tient', () => gratuite({ restitution: { prevActed: false } }), 0],
        ['une attaque, puis sa gratuite ratée : rompue', () => gratuite({}), 1],
        ['une attaque, sa gratuite ratée, puis un tir à Salve : rompue', () => { const tests = gratuite({}); salve(); return tests; }, 1],
        ['un Test de Focalisation, puis une gratuite ratée : elle tient', () => { focaliserJusquA(g, 'h', SORT_A.id, 3); return gratuite({ restitution: { prevActed: true } }); }, 0],
        ['l’échec au milieu d’une chaîne gratuite : elle tient', () => balayer(false), 0],
        ['une attaque, puis l’échec au milieu d’une chaîne gratuite : rompue', () => { frapper('touche', {}); return balayer(true); }, 1],
      ])('%s', (_nom, jouer, interruptions) => {
        banc = ouvrirLeBanc({ catalogue: catalogueDesVents(catalogueAvec({} as never, { regles: SANS_DEROUTE }), { 'magie-vdm-incantation': true }) });
        champ(false, 95, {
          talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3), spells: [SORT_A.id], focus: { spell: SORT_A.id, dr: 2 }, weapons: [arme('epee'), batterie],
          skills: [{ id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 8 }] as never,
        }, cible(false, true, AU_CONTACT), combattant({ id: 'touche', kind: 'ennemi', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90) }));
        for (const id of ['nain', 'touche']) engage(vif(), vif(id));
        aSonTour();
        expect([jouer(), g().battle!.acted, !!vif().focus]).toEqual([1, true, true]);
        advanceTurn(banc.getState, banc.setState);
        expect((g().pendingCascade?.participants ?? []).filter((e) => e.kind === 'testDeclenche' && e.actorId === 'h')).toHaveLength(interruptions);
      });
    });

    describe('le servant d’une pièce, sans tour propre (MDG 14 l.37, l.53)', () => {
      const canon = { side: 'tribord', item: { uid: 'canon', label: 'Canon moyen', kind: 'distance', subType: 'armes-de-siege', damage: { flat: 14, plusBF: false }, range: 75, qualities: [{ id: 'recharge', value: 6 }] }, crewIds: ['h'] };
      const bordee = () => tirerLaBordeeDeLIA(banc.getState, banc.setState, vif('ship'), vif('ship'), 'nain');
      beforeEach(() => {
        const navire = combattant({ id: 'ship', kind: 'pnj', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', crewIds: ['h'], postes: [canon], pos: { x: 5, y: 5 }, weapons: [], wounds: blessuresDeBase(900) } as never);
        bataille(navire, tenuPar('sigmar', 'garde', { kind: 'pnj', pos: { x: 5, y: 5 }, shipRole: 'artilleur' }), cible(false, true, { pos: { x: 9, y: 5 }, weapons: [], movement: 0, wounds: blessuresDeBase(900) }), combattant({ id: 'pj', pos: { x: 1, y: 30 } }));
        banc.setState({ facing: { ship: 'N' }, battle: { ...g().battle!, order: ['ship', 'nain', 'pj'], baseOrder: ['ship', 'nain', 'pj'], turn: 0 } });
        deDeCombat(95);
      });

      it('l’échec coûte son Action du Round sur sa coque, rien de plus', () => {
        expect([bordee(), g().battle!.crewActed, vif().loseNextAction, g().battle!.acted, jetsDeConscience(), refus()]).toEqual([false, { ship: ['h'] }, undefined, false, 1, []]);
      });

      it('le geste refusé se lit au journal, sans nouveau Test, et rien à l’écran (LDB 41 l.76)', () => {
        bordee();
        expect([bordee(), jetsDeConscience(), g().refus ?? null, refus()]).toEqual([false, 1, null, [{ motif: 'gesteFerme', qui: nomDe(vif()), culte: { id: 'sigmar' }, jusqua: 'tour' }]]);
      });

      it('le dieu du servant prêtre retient la bordée ordonnée : le refus se lit au journal, sans Test (LDB 40 l.25-31)', () => {
        const { talents, activeEffects } = tenuPar('sigmar', 'pretre');
        Object.assign(vif(), { talents, activeEffects });
        expect([bordee(), jetsDeConscience(), g().refus ?? null, refus()]).toEqual([false, 0, null, [{ motif: 'gesteFerme', qui: nomDe(vif()), culte: { id: 'sigmar' } }]]);
      });

      it('le refus tombe à la fin du tour de sa coque : au Round suivant, un nouveau Test décide', () => {
        bordee();
        expect(vif().infractionsConsenties).toHaveLength(1);
        advanceTurn(banc.getState, banc.setState);
        expect([g().battle!.order[g().battle!.turn], vif().infractionsConsenties ?? []]).toEqual(['nain', []]);
        auTourSuivant();
        deDeCombat(5);
        expect([g().battle!.round, bordee(), jetsDeConscience(), refus()]).toEqual([2, true, 2, []]);
      });
    });

    it.each([['en tête du Round', ['h', 'nain', 'allie']], ['dans le Round', ['allie', 'h', 'nain']]] as const)('le refus tombe à la fin du tour sauté d’un combattant hors de combat, %s', (_nom, ordre) => {
      champ(false, 95, { talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3) }, cible(false, true, { conditions: [{ id: 'surpris', value: 1 }] as never }), combattant({ id: 'allie', pos: { x: 30, y: 30 } }));
      const rang = ordre.indexOf('nain');
      banc.setState({ battle: { ...g().battle!, order: [...ordre], baseOrder: [...ordre], turn: rang } });
      engage(vif(), vif('nain'));
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
      terme(95, { choixDeclenche: 'oui' });
      const pendant = vif().infractionsConsenties?.length;
      vif('nain').loseNextAction = undefined;
      poserLEtat(vif(), 'inconscient', 1, g().catalogue, { auteur: null });
      auTourSuivant(rang);
      expect([pendant, g().battle!.round, vif().infractionsConsenties ?? []]).toEqual([1, 2, []]);
    });

    describe('l’Action de plus, et la Focalisation que les Actions du tour rompent (VDM 02 l.139 ; ADE II 04 l.238)', () => {
      const lame = { uid: 'epee', label: 'Épée', kind: 'melee', subType: 'base', hands: 1, enc: 1, damage: { plusBF: true, flat: 0 }, qualities: [{ id: 'de-sel-et-de-saumure' }] };
      const batterie = { ...ARC, uid: 'batterie', chambered: 3, qualities: [{ id: 'salve', value: 9 }] } as never as Weapon;
      const offerte = () => actionDePlusOfferte(vif(), g().battle!, g().catalogue);
      /** `h`, une réserve de Focalisation en cours, à qui l'épée offre une Action de plus ; le tour est au nain. */
      beforeEach(() => {
        banc = ouvrirLeBanc({ catalogue: catalogueDesVents(catalogueAvec({} as never, { regles: SANS_DEROUTE }), { 'magie-vdm-incantation': true }) });
        const h = combattant({ id: 'h', pos: { x: 2, y: 2 }, weapons: [], items: [lame], loadouts: [{ id: 's', main: 'epee' }], activeLoadoutId: 's', spells: [SORT_A.id], focus: { spell: SORT_A.id, dr: 2 }, skills: [{ id: 'focalisation', spec: DOMAINE_A.id, characteristic: 'force-mentale', advances: 8 }] } as never);
        recomputeLoadout(h, g().catalogue);
        bataille(cible(false, true), h);
        engage(vif(), vif('nain'));
      });
      const attaquer = () => { applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } }); };
      const focaliser = () => { focaliserJusquA(g, 'h', SORT_A.id, (vif().focus?.dr ?? 0) + 1); };
      const dePlus = () => { expect(offerte()).toBe(true); g().prendreLActionDePlus(); };
      /** L'Interruption que coûte la fin du tour de `h`. */
      const interruptions = () => { advanceTurn(banc.getState, banc.setState); return (g().pendingCascade?.participants ?? []).filter((e) => e.kind === 'testDeclenche' && e.actorId === 'h').length; };

      it.each<[string, (() => void)[], number]>([
        ['attaquer, l’Action de plus laissée', [attaquer], 1],
        ['attaquer, l’Action de plus prise et non dépensée', [attaquer, dePlus], 1],
        ['attaquer, puis focaliser', [attaquer, dePlus, focaliser], 1],
        ['focaliser, puis attaquer', [focaliser, dePlus, attaquer], 1],
        ['focaliser, l’Action de plus prise et non dépensée', [focaliser, dePlus], 0],
        ['focaliser deux fois', [focaliser, dePlus, focaliser], 0],
        ['attaquer sans réserve, puis commencer à focaliser', [() => { vif().focus = undefined; }, attaquer, dePlus, focaliser], 0],
      ])('%s : interruptions', (_nom, gestes, attendu) => {
        advanceTurn(banc.getState, banc.setState);
        for (const geste of gestes) geste();
        expect([!!vif().focus, interruptions()]).toEqual([true, attendu]);
      });

      describe('perdue hors de son tour, une seule : celle de plus reste offerte (LDB 14 l.28)', () => {
        /** `h` ouvre son tour après un Oups qui lui a coûté sa prochaine Action. */
        beforeEach(() => {
          applyOups(banc.getState, banc.setState, vif(), vif().weapons[0], { tableau: 'oups', jetDuTest: 99 } as never, new Map([['tirage', 75]]));
          expect(vif().loseNextAction?.cause).toBe('perdue');
          advanceTurn(banc.getState, banc.setState);
        });

        it('prise, elle se joue ; il n’y en a pas d’autre', () => {
          const ouverture = [g().battle!.acted, offerte()];
          g().prendreLActionDePlus();
          const prise = [g().battle!.acted, offerte()];
          banc.setState({ battle: { ...g().battle!, acted: true } });
          expect([ouverture, prise, offerte()]).toEqual([[true, true], [false, false], false]);
        });

        it('un tir à Salve ne rend pas l’Action perdue (AA 10 l.262)', () => {
          applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), batterie, { ...TOUCHE, hit: false } as AttackResult, { suite: { passe: PASSE, enchainement: { mode: 'aucun' } } });
          expect(g().battle!.acted).toBe(true);
        });

        it.each<[string, (() => void)[], number]>([['laissée, la Focalisation tient', [], 0], ['prise pour focaliser, elle tient', [dePlus, focaliser], 0], ['prise pour attaquer, elle rompt', [dePlus, attaquer], 1]])('%s', (_nom, gestes, attendu) => {
          for (const geste of gestes) geste();
          expect([!!vif().focus, interruptions()]).toEqual([true, attendu]);
        });
      });
    });

    it.each(CAS)('l’attaque gratuite de talent : %o', ({ ia, protege, de }) => {
      champ(ia, de, { talents: [talent('assaut-feroce')] as never, advantage: elanFixe(3) }, cible(ia, protege, { conditions: [{ id: 'surpris', value: 1 }] as never }), loin());
      engage(vif(), vif('nain'));
      aSonTour();
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, gratuitesALaTouche: true } });
      expect([terme(de, { choixDeclenche: 'oui' }), action(), reste()]).toEqual([protege ? 1 : 0, attendue(protege, de), VIDE]);
    });

    it.each(CAS)('la volée : %o', ({ ia, protege, de }) => {
      const livre = { 'qualities.json': [{ ...qualiteDeFixture('volee-fx', {}), subType: 'arme', capabilities: { objetMagique: true, volee: { nombre: { n: 1, sides: 10 }, rayonMeters: 1.5 } } }] } as never;
      banc = ouvrirLeBanc({ catalogue: catalogueAvec(livre, { regles: SANS_DEROUTE }) });
      champ(ia, de, { weapons: [{ ...ARC, qualities: [{ id: 'volee-fx' }] } as never] }, cible(ia, protege, { pos: { x: 6, y: 2 } }), loin());
      aSonTour();
      jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: vif().weapons[0], res: TOUCHE, depuis: 'volee', suite: { ...SUITE, volee: { restantes: 2 } } });
      expect([terme(de), action(), reste()]).toEqual([protege ? 1 : 0, attendue(protege, de), VIDE]);
    });

    it.each(DE_LA_MACHINE)('la 2ᵉ frappe des deux armes : %o', ({ ia, protege, de }) => {
      const lames = [{ ...arme('m'), hand: 'main', hands: 1 }, { ...arme('o'), hand: 'secondaire', hands: 1 }] as never as Weapon[];
      champ(ia, de, { weapons: lames, talents: [talent('maniement-de-deux-armes')] as never }, cible(ia, protege));
      engage(vif(), vif('nain'));
      aSonTour();
      applyAttackResult(banc.getState, banc.setState, vif(), vif('nain'), vif().weapons[0], TOUCHE, { suite: { ...SUITE, dualMain: { offWeaponUid: 'o', par: 'machine' } } });
      expect([terme(de), action(), reste()]).toEqual([protege ? 1 : 0, attendue(protege, de), VIDE]);
    });

    it.each(CAS)('l’arme que le coup fait lâcher : %o', ({ ia, protege, de }) => {
      const lame = { ...itemFromTrappingById('arme-simple', idsDeTest, undefined, undefined, CAT)!, uid: 'lame' };
      const n = cible(ia, false, { weapons: [], items: [lame], loadouts: [{ id: 'n', main: 'lame' }], activeLoadoutId: 'n' } as never);
      const h = tenuPar(protege ? 'shallya' : 'sigmar', 'garde', { kind: camps(ia).h, weapons: [], items: [], loadouts: [{ id: 'h' }], activeLoadoutId: 'h', advantage: elanFixe(3), talents: [talent('desarmer')] } as never);
      for (const c of [h, n]) recomputeLoadout(c, CAT);
      engage(h, n);
      bataille(h, n, loin());
      deDeCombat(de);
      jouerLApresCoup(banc.getState, banc.setState, { attackerId: 'h', targetId: 'nain', weapon: unarmedWeapon(), res: { ...TOUCHE, suiteDuMode: 'desarmement' }, depuis: 'reaction', suite: SUITE });
      expect([terme(de, { saisieEnLAir: 'saisir' }), action(), reste()]).toEqual([protege ? 1 : 0, attendue(protege, de), VIDE]);
    });

    it.each(CAS)('le balayage d’une gratuite : %o', ({ ia, protege, de }) => {
      const n = cible(ia, protege);
      const touche = combattant({ id: 'touche', kind: camps(ia).autre, pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90) });
      champ(ia, de, {}, n, touche);
      for (const c of ['nain', 'touche']) engage(vif(), vif(c));
      aSonTour();
      applyAttackResult(banc.getState, banc.setState, vif(), vif('touche'), vif().weapons[0], { ...TOUCHE, cleave: true } as never, { suite: { ...SUITE, enchainement: ia ? { mode: 'auto' } : { mode: 'heros', wasChain: false } } });
      if (!ia) {
        expect([g().pendingCleave?.restitution, actionPrise(g().battle!, g().pendingCleave)]).toEqual([{ prevActed: false }, false]);
        g().frapperEnBalayage('nain');
      }
      const tests = terme(de);
      expect(actionPrise(g().battle!, g().pendingCleave), 'la console, chaîne ouverte ou fermée').toBe(protege && de === 95);
      if (g().pendingCleave) g().fenetreFermer('frappeMortelle');
      expect([tests, action(), reste()]).toEqual([protege ? 1 : 0, attendue(protege, de), VIDE]);
    });
  });

  it.each(DE_LA_MACHINE)('l’attaque déclarée, la main ensanglantée : le tour s’achève : %o', ({ protege, de }) => {
    const [h, n] = [tenuPar('sigmar', 'garde', { kind: 'ennemi', handGates: ['main'], conditions: [{ id: 'hemorragique', value: 1 }] } as never), cible(true, protege)];
    engage(h, n);
    bataille(h, n);
    glacis();
    deDeCombat(de);
    runEnemyAI(banc.getState, banc.setState, 'h');
    for (let i = 0; i < 5 && g().battle!.turn === 0; i++) { banc.jusquA((s) => !!s.pendingDefense || !!s.pendingCascade || s.battle?.turn !== 0); terme(de); }
    expect([g().battle!.turn, reste()]).toEqual([1, VIDE]);
  });

  describe('le geste du joueur, averti avant tout dé et tout coût (LDB 40 l.25-31)', () => {
    const autre = (p: Partial<Combatant> = {}) => combattant({ id: 'autre', kind: 'ennemi', pos: { x: 2, y: 3 }, wounds: blessuresDeBase(90), ...p });
    const lames = (id: string) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid: id });
    /** Ce que le geste coûte ou fait. */
    const etat = () => {
      const { acted, movementUsed, loadoutSwapped, log } = g().battle!;
      const { advantage, fortune, freeAttacksThisTurn, freeAttacksThisRound, sinPoints, activeLoadoutId } = vif();
      return structuredClone({ acted, movementUsed, loadoutSwapped, jets: log.filter(({ entree }) => entree.sorte === 'jet').length, advantage, fortune, freeAttacksThisTurn, freeAttacksThisRound, sinPoints, activeLoadoutId, nain: g().battle!.combatants.find((c) => c.id === 'nain')?.wounds.current });
    };
    const contre = (h: Partial<Combatant>, n: Combatant = cible(false, true)) => (tenu: Tenu) => {
      const p = tenuPar('sigmar', tenu, h);
      if (n.pos!.x === 3) engage(p, n);
      bataille(p, n, loin());
    };
    const POUSSEE = 'poussee';
    const GESTES = [
      { nom: 'la manœuvre sans Test (TOS 29 l.33)', geste: () => g().cliquerLeCombattant('nain', { confirm: true }), fait: () => vif('nain').wounds.current < 90,
        poser: (tenu: Tenu) => { contre({ traits: ['lame-cachee-de-khaine', 'sang-verse-pour-khaine'].map((id) => ({ id })), fortune: 2, advantage: elanFixe(2) } as never)(tenu); g().armerLAttaque('lame-cachee-de-khaine'); } },
      { nom: 'l’attaque de zone (LDB 85 l.170)', geste: () => g().lancerLAttaqueDeZone('hurlement-fantomatique'), fait: () => vif('nain').wounds.current < 90,
        poser: contre({ traits: [{ id: 'hurlement-fantomatique' }], advantage: elanFixe(3) } as never) },
      { nom: 'le survol (SWC 06 l.83)', geste: () => g().lancerLAttaqueDeZone('pluie-de-braises'), fait: () => !!vif('nain').conditions.length,
        poser: (tenu: Tenu) => { contre({ traits: [{ id: 'sillage-de-feu' }, { id: 'vol', value: 40 }] } as never, cible(false, true, { pos: { x: 4, y: 2 }, characteristics: { ...CARS, agilite: 10 } }))(tenu); glacis(); for (let i = 0; i < 2; i++) g().cliquerLaCase({ x: 6, y: 2 }); expect(g().battle!.trajetDuTour?.length).toBeGreaterThan(0); } },
      { nom: 'la prise d’une panoplie (LDB 31 l.39)', geste: () => g().prendreLaPanoplie('h', 'lame'), fait: () => vif().activeLoadoutId === 'lame',
        poser: (tenu: Tenu) => {
          const h = tenuPar('shallya', tenu, { items: [lames('baton-de-combat'), lames('arme-simple')], loadouts: [{ id: 'baton', main: 'baton-de-combat' }, { id: 'lame', main: 'arme-simple' }], activeLoadoutId: 'baton' } as never);
          recomputeLoadout(h, CAT);
          bataille(h, loin());
        } },
      { nom: 'le Sort de zone autour du lanceur (LDB 47 l.28)', geste: () => g().incanterLeSort('h', POUSSEE), fait: () => vif('nain').conditions.length > 0, poser: autourDe(POUSSEE) },
      { nom: 'l’Action de la monture que dirige le cavalier (AA 09 l.27)', geste: () => g().dirigerLaMonture('nain'), fait: () => vif('nain').wounds.current < 90,
        poser: (tenu: Tenu) => enSelle(tenuPar('sigmar', tenu, { mountId: 'monture' })) },
    ];
    /** `h` connaît `sort`, une protégée dans la zone ancrée sur lui. */
    function autourDe(sort: string) {
      return (tenu: Tenu): void => {
        banc = ouvrirLeBanc({ catalogue: FACILE });
        contre(mage(sort), cible(false, true, { pos: { x: 13, y: 12 } }))(tenu);
      };
    }
    /** Le cavalier `c` et sa monture de guerre Nerveuse, au contact d'une protégée et d'un autre. */
    function enSelle(c: Combatant, ...presents: Combatant[]): void {
      const monture = combattant({ id: 'monture', kind: c.kind, pos: { ...c.pos! }, riderId: 'h', characteristics: { ...CARS, 'capacite-de-combat': 90 }, traits: [{ id: 'dresse-guerre' }, { id: 'nerveux' }] as never });
      bataille(c, monture, ...(presents.length ? presents : [cible(false, true)]), loin());
    }
    /** Mène à son terme ce que la porte a laissé partir ; rend les portes rouvertes. */
    const finir = (): string[] => {
      const vues = mener({ choixDeclenche: 'oui' });
      if (g().pendingCast) { g().jetLancer('incantation'); g().jetImposerLeResultat('incantation', 13); g().jetValider('incantation'); vues.push(...mener({})); }
      return vues.map((e) => e.kind).filter((k) => k === 'infraction' || k === 'protection');
    };

    it.each(GESTES.map((o) => [o.nom, o] as const))('%s : renoncer ne coûte rien ; persister pèse une fois, l’acte accompli', (_nom, { poser, geste, fait }) => {
      poser('pretre');
      deDeCombat(20);
      const avant = etat();
      geste();
      expect([kinds(), etat()]).toEqual([['infraction'], avant]);
      expect([mener({ infraction: 'renoncer' }).length, etat(), reste(), fait()]).toEqual([1, avant, VIDE, false]);
      geste();
      avanceEtapeCascade(g, undefined, () => 'persister');
      banc.avancer(1);
      expect([finir(), fait(), vif().sinPoints, vif().infractionsConsenties?.length ?? 0, reste()]).toEqual([[], true, 2, 0, VIDE]);
    });

    it.each(GESTES.map((o) => [o.nom, o] as const))('%s : un seul Test de Conscience (LDB 41 l.76)', (_nom, { poser, geste, fait }) => {
      poser('garde');
      deDeCombat(20);
      geste();
      expect([finir(), fait(), vif().sinPoints ?? 0, reste()]).toEqual([['protection'], true, 0, VIDE]);
    });

    it.each<[Tenu, number, number, number]>([['pretre', 5, 2, 0], ['garde', 5, 0, 1]])('le balayage de la monture dirigée est l’acte du cavalier : jugé et payé une fois par victime (AA 09 l.27 ; LDB 85 l.362) ; %s', (tenu, de, peche, tests) => {
      enSelle(tenuPar('sigmar', tenu, { mountId: 'monture' }), autre({ pos: { x: 3, y: 2 }, wounds: blessuresDeBase(1) }), cible(false, true, { pos: { x: 3, y: 3 } }));
      vif('monture').size = 'grande';
      deDeCombat(20);
      g().dirigerLaMonture('autre');
      expect([finir(), g().pendingCleave?.attackerId]).toEqual([[], 'monture']);
      g().frapperEnBalayage('nain');
      const vues = mener({ infraction: 'persister' }, de);
      g().jetLancer('attaque');
      g().jetValider('attaque');
      vues.push(...mener({}));
      const portes = vues.map((e) => e.kind).filter((k) => k === 'infraction' || k === 'protection');
      expect([portes, vif('nain').wounds.current < 90, vif().sinPoints ?? 0]).toEqual([tests ? ['protection'] : ['infraction'], true, peche]);
    });

    it.each([[true, 'autre'], [false, undefined]])('la machine ne fait pas attaquer une protégée par la monture de son prêtre (AA 09 l.30) ; un autre au contact : %s', (avec, vise) => {
      enSelle(tenuPar('sigmar', 'pretre', { kind: 'ennemi', mountId: 'monture', talents: [talent('cavalier-emerite')] as never, skills: [{ id: 'chevaucher', spec: 'cheval', characteristic: 'agilite', advances: 30 }] as never }),
        cible(true, true), ...(avec ? [autre({ kind: 'heros' })] : []));
      deDeCombat(20);
      drainerLesGratuites(banc.getState, vif());
      expect([g().pendingDefense?.defenderId ?? (vif('autre')?.wounds.current < 90 ? 'autre' : undefined), vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual([vise, 90, 0]);
    });

    it('la machine ne balaie pas non plus une protégée de la monture dirigée (AA 09 l.27 ; LDB 85 l.362)', () => {
      enSelle(tenuPar('sigmar', 'pretre', { kind: 'ennemi', mountId: 'monture', talents: [talent('cavalier-emerite')] as never, skills: [{ id: 'chevaucher', spec: 'cheval', characteristic: 'agilite', advances: 30 }] as never }),
        autre({ kind: 'heros', pos: { x: 3, y: 2 }, wounds: blessuresDeBase(1), conditions: [{ id: 'surpris', value: 1 }] as never }), cible(true, true, { pos: { x: 3, y: 3 }, conditions: [{ id: 'surpris', value: 1 }] as never }));
      vif('monture').size = 'grande';
      deDeCombat(20);
      drainerLesGratuites(banc.getState, vif());
      terme(95);
      expect([vif('autre').wounds.current, vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual([0, 90, 0]);
    });

    describe('renoncer mène toujours à une sortie, sans pécher', () => {
      /** `h` a jeté `sort` ; `ensuite` règle ce que la fenêtre offre avant de valider. */
      const jete = (sort: string, presents: Combatant[], ensuite: () => void = () => {}, valider: () => void = () => g().jetValider('incantation')) => () => {
        banc = ouvrirLeBanc({ catalogue: FACILE });
        bataille(tenuPar('sigmar', 'pretre', mage(sort)), ...presents, loin());
        deDeCombat(20);
        incanter(sort, undefined, () => {});
        ensuite();
        valider();
      };
      const PORTES = [
        ...GESTES.map(({ nom, poser, geste }) => ({ nom, poser: () => { poser('pretre'); geste(); }, rejouer: geste, sortir: () => {} })),
        { nom: 'la zone agrandie après le jet (LDB 47 l.28-31)', poser: jete(POUSSEE, [cible(false, true, { pos: { x: 15, y: 12 } })], () => g().jetRegler('incantation', 'surincantationZone', 1)), rejouer: () => g().jetValider('incantation'), sortir: () => {} },
        { nom: 'la zone posée sur un point (LDB 47 l.15)', poser: jete('comete-de-cassandora', [cible(false, true, { pos: { x: 16, y: 12 } })], undefined, () => castCommitZone(banc.getState, banc.setState, { x: 16, y: 12 })),
          rejouer: () => castCommitZone(banc.getState, banc.setState, { x: 16, y: 12 }), sortir: () => castCommitZone(banc.getState, banc.setState, { x: 12, y: 20 }) },
        { nom: 'l’effet au choix qui la frappe (VDM 09 l.311)', poser: () => {
          banc = ouvrirLeBanc({ catalogue: aOptions([AIDER, SONNER]) });
          bataille(tenuPar('sigmar', 'pretre', mage('sort-a-options')), cible(false, true, { pos: { x: 15, y: 12 } }), loin());
          deDeCombat(20);
          g().incanterLeSort('h', 'sort-a-options');
          g().cliquerLeCombattant('nain', { confirm: true });
          g().jetRegler('incantation', 'effetAuChoix', 'sonner' as never);
        }, rejouer: () => g().jetRegler('incantation', 'effetAuChoix', 'sonner' as never), sortir: () => { g().jetLancer('incantation'); g().jetImposerLeResultat('incantation', 13); g().jetValider('incantation'); } },
        { nom: 'la cible que la Surincantation ajoute (LDB 47 l.28-31)', poser: () => {
          banc = ouvrirLeBanc({ catalogue: FACILE });
          bataille(tenuPar('sigmar', 'pretre', mage('flechette')), cible(false, true, { pos: { x: 15, y: 12 } }), autre({ pos: { x: 15, y: 13 } }), loin());
          deDeCombat(20);
          g().incanterLeSort('h', 'flechette');
          g().cliquerLeCombattant('autre', { confirm: true });
          g().jetLancer('incantation');
          g().jetImposerLeResultat('incantation', 13);
          g().jetRegler('incantation', 'surincantationCibles', 1);
          g().jetRegler('incantation', 'ciblesSupplementaires', ['nain']);
          expect(g().pendingCast!.extraTargetIds).toEqual(['nain']);
          g().jetValider('incantation');
        }, rejouer: () => {}, sortir: () => { mener({}); expect(vif('autre').wounds.current, 'la cible d’abord choisie reste visée').toBeLessThan(90); } },
        { nom: 'le tourbillon de la fenêtre d’attaque (DPG 21 l.203)', poser: () => {
          const h = tenuPar('sigmar', 'pretre', { talents: [talent('tourbillon-de-mort')] as never, fortune: 2 });
          const [n, a] = [cible(false, true), autre()];
          for (const c of [n, a]) engage(h, c);
          bataille(h, n, a, loin());
          deDeCombat(20);
          g().cliquerLeCombattant('autre', { confirm: true });
          g().jetRegler('attaque', 'tourbillon', true);
          g().jetLancer('attaque');
        }, rejouer: () => g().jetLancer('attaque'), sortir: () => g().jetAnnuler('attaque') },
      ];
      it.each(PORTES.map((o) => [o.nom, o] as const))('%s', (_nom, { poser, rejouer, sortir }) => {
        poser();
        const sauf = vif('nain')?.wounds.current;
        for (let i = 0; i < 2; i++) {
          expect(kinds()).toContain('infraction');
          avanceEtapeCascade(g, undefined, () => 'renoncer');
          banc.avancer(1);
          rejouer();
          if (!g().pendingCascade) break;
        }
        if (kinds()[0] === 'infraction') { avanceEtapeCascade(g, undefined, () => 'renoncer'); banc.avancer(1); }
        sortir();
        mener({ infraction: 'renoncer' });
        expect([vif().sinPoints ?? 0, vif('nain')?.wounds.current, !!g().pendingCast, !!g().pendingAttack, reste()]).toEqual([0, sauf, false, false, VIDE]);
      });

      it.each([['pretre', 0], ['garde', 1]] as const)('le Sort qu’il n’a pas choisi de lancer se résout sans la cible refusée, hors du geste du joueur ; %s', (tenu, tests) => {
        autourDe(POUSSEE)(tenu);
        deDeCombat(20);
        castZoneSpell(banc.getState, banc.setState, vif(), POUSSEE, null);
        expect(!!g().pendingCast).toBe(!tests);
        if (!tests) { g().jetLancer('incantation'); g().jetImposerLeResultat('incantation', 13); g().jetValider('incantation'); }
        const vues = mener({ infraction: 'renoncer' }, 95);
        expect([combien(vues, 'infraction'), combien(vues, 'protection'), vif('nain').wounds.current, vif().sinPoints ?? 0, !!g().pendingCast, reste()]).toEqual([1 - tests, tests, 90, 0, false, VIDE]);
      });

      it.each([[95, 0], [5, 1]])('la zone que la machine lance sous la garde : la Conscience au dé %i, un Test, et son tour s’achève', (de, tombe) => {
        banc = ouvrirLeBanc({ catalogue: FACILE });
        bataille(tenuPar('sigmar', 'garde', { ...mage(POUSSEE), kind: 'ennemi' }), cible(true, true, { pos: { x: 13, y: 12 } }));
        glacis();
        deDeCombat(de);
        armerLaSuite(banc.getState, banc.setState, vif(), { kind: 'zone', spellId: POUSSEE, centre: { x: 12, y: 12 } }, 0);
        for (let i = 0; i < 12 && g().battle!.turn === 0; i++) { banc.jusquA((s) => !!s.pendingDefense || !!s.pendingCascade || s.battle?.turn !== 0); terme(de); }
        expect([g().battle!.turn, !!g().pendingCast, vif('nain').conditions.length, jetsDeConscience() > 0]).toEqual([1, false, tombe, true]);
      });
    });

    it('la Conscience ratée de la machine, qui ne lui coûte pas l’Action, passe son tour au lieu de le rouvrir (CRB 066 l.77)', () => {
      banc = ouvrirLeBanc({ catalogue: catalogueFacile5e() });
      const h = { ...tenuPar('sigmar', 'garde', mage(POUSSEE)), kind: 'ennemi' } as Combatant;
      const effet = h.activeEffects![0] as { gardeDesCommandements: { flow: object } };
      effet.gardeDesCommandements.flow = { ...effet.gardeDesCommandements.flow, echec: { kind: 'sequence', etapes: [] } };
      bataille(h, cible(true, true, { pos: { x: 13, y: 12 } }));
      deDeCombat(95);
      armerLaSuite(banc.getState, banc.setState, vif(), { kind: 'zone', spellId: POUSSEE, centre: { x: 12, y: 12 } }, 0);
      expect([g().battle!.turn, g().battle!.acted, !!g().pendingCast, vif('nain').conditions]).toEqual([1, false, false, []]);
    });

    describe('l’incantation en Action gratuite passe la même porte', () => {
      const LIBRE = { id: 'libre-de-test', type: 'talents', label: 'Libre', source: { book: 'core-rulebook-5e', page: 1 }, max: 1, test: null, combat: { incantationLibre: { niMax: 5 } } };
      const etatDuGeste = () => [kinds()[0] ?? null, !!g().pendingCast, vif().sinPoints ?? 0, elanDe(vif())];
      function ouvrir(tenu: Tenu, de: number) {
        const cat = catalogueFacile5e();
        banc = ouvrirLeBanc({ catalogue: { ...cat, 'talents.json': [...cat['talents.json'], LIBRE] } as unknown as Catalogue });
        bataille(tenuPar('sigmar', tenu, { ...mage(POUSSEE), talents: [talent('libre-de-test')] as never, advantage: elanFixe(2) }), cible(false, true, { pos: { x: 13, y: 12 } }), loin());
        deDeCombat(de);
        g().incanterEnActionGratuite('h', POUSSEE);
      }
      function lancer() {
        g().jetLancer('incantation');
        g().jetImposerLeResultat('incantation', 13);
        g().jetValider('incantation');
        return combien(mener({}), 'infraction');
      }

      it('un prêtre renonce sans rien payer, puis persiste : un avertissement, 2 Points de Péché', () => {
        ouvrir('pretre', 20);
        expect(etatDuGeste()).toEqual(['infraction', false, 0, 2]);
        mener({ infraction: 'renoncer' });
        expect(etatDuGeste()).toEqual([null, false, 0, 2]);
        g().incanterEnActionGratuite('h', POUSSEE);
        avanceEtapeCascade(g, undefined, () => 'persister');
        banc.avancer(1);
        expect(etatDuGeste()).toEqual(['incantation', true, 0, 2]);
        expect([lancer(), ...etatDuGeste(), vif('nain').conditions.length]).toEqual([0, null, false, 2, 0, 1]);
      });

      it.each([[5, true], [95, false]])('sous la garde, la Conscience au dé %i décide du lancement', (de, part) => {
        ouvrir('garde', 20);
        expect(etatDuGeste()).toEqual(['protection', false, 0, 2]);
        avanceEtapeCascade(g, () => de);
        banc.avancer(1);
        expect(etatDuGeste()).toEqual([part ? 'incantation' : null, part, 0, 2]);
        if (part) expect([lancer(), ...etatDuGeste(), vif('nain').conditions.length]).toEqual([0, null, false, 0, 0, 1]);
      });
    });

    describe('la zone d’un sort jeté peut toujours s’abandonner à sa pose (LDB 47 l.15, l.28)', () => {
      const COMETE = 'comete-a-deux-queues';
      /** La Comète de `h` jetée dans une salle de 5 cases de côté, le Nain au milieu : chaque case le touche. */
      function enPose(croyant: boolean) {
        banc = ouvrirLeBanc({ catalogue: FACILE });
        const h = tenuPar('sigmar', 'pretre', { ...mage(COMETE), pos: { x: 1, y: 1 }, talents: [talent('invocation', 'sigmar')] as never });
        if (!croyant) h.talents = h.talents!.filter((x) => x.talentId !== 'beni');
        bataille(h, cible(false, true, { pos: { x: 2, y: 2 } }), autre({ pos: { x: 3, y: 3 } }));
        banc.setState({ scene: emptyScene('salle', 5, 5) });
        deDeCombat(20);
        g().incanterLeSort('h', COMETE);
        g().jetLancer('incantation');
        g().jetImposerLeResultat('incantation', 13);
        expect(g().jetAnnuler('incantation'), 'avant la pose, le jet lancé tient').toBeUndefined();
        expect(!!g().pendingCast).toBe(true);
        g().jetValider('incantation');
        expect(g().pendingCast!.zone).toMatchObject({ placing: true, center: null });
      }
      const sorti = () => [vif().sinPoints ?? 0, vif('nain').wounds.current, vif('autre').wounds.current, !!g().pendingCast, g().battle!.acted, reste()];
      const SANS_EFFET = [0, 90, 90, false, true, VIDE];

      it('chaque case enfreint : renoncer à chacune ramène à la pose, renoncer au sort en sort', () => {
        enPose(true);
        for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) {
          g().cliquerLaCaseDuCombat({ x, y });
          expect(kinds()[0], `${x},${y}`).toBe('infraction');
          avanceEtapeCascade(g, undefined, () => 'renoncer');
          banc.avancer(1);
          expect(g().pendingCast?.zone?.placing).toBe(true);
        }
        banc.jouerLaCase('renoncement-zone');
        mener({});
        expect(sorti()).toEqual(SANS_EFFET);
      });

      it.each([[false], [true]])('un laïc aussi, le jet figé par un Contre-sort : %s (LDB 46 l.156)', (fige) => {
        enPose(false);
        if (fige) banc.setState({ pendingCast: { ...g().pendingCast!, counterspellRouted: true } });
        banc.jouerLaCase('renoncement-zone');
        mener({});
        expect(sorti()).toEqual(SANS_EFFET);
      });

      it('le journal dit que le lanceur y renonce, non que la zone ne touche personne', () => {
        enPose(true);
        banc.jouerLaCase('renoncement-zone');
        mener({});
        expect(g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'sansObjet' ? [entree.raison] : []))).toEqual([{ motif: 'sortRenonce' }]);
      });

      it('revenu à la fenêtre, le jet lancé ne s’annule plus', () => {
        enPose(false);
        banc.jouerLaCase('retour-zone');
        g().jetAnnuler('incantation');
        expect([!!g().pendingCast, g().refus?.raison.motif, g().battle!.acted]).toEqual([true, 'castCancelLocked', false]);
      });

      describe('l’issue du Test du sort se joue une fois, par quelque chemin qu’il se close (MSRC 16 l.152)', () => {
        /** Les lanceurs dont l'issue du Test d'incantation s'est jouée (`issueDuTest`), dans l'ordre. */
        let closes: string[] = [];
        /** `h`, tenu par `tenu`, a jeté et réussi `sort` sur `vise` ; `ensuite` règle la fenêtre. */
        function jete(tenu: Tenu, sort: string, vise?: string, ensuite: () => void = () => {}): void {
          banc = ouvrirLeBanc({ catalogue: FACILE });
          closes = [];
          const { clotures } = tablesDuJeu();
          avecLesTables({ clotures: { ...clotures, issueDuTest: (get, set, c) => { if ('skill' in c.jet.teste && ['langue', 'priere'].includes(c.jet.teste.skill?.id ?? '')) closes.push(c.actorId); clotures.issueDuTest(get, set, c); } } });
          const h = tenuPar('sigmar', tenu, { ...mage(sort), talents: [talent('invocation', 'sigmar')] as never });
          bataille(h, cible(false, true, { pos: { x: 15, y: 12 } }), autre({ pos: { x: 15, y: 13 } }), loin());
          deDeCombat(20);
          g().incanterLeSort('h', sort);
          if (vise) g().cliquerLeCombattant(vise, { confirm: true });
          g().jetLancer('incantation');
          g().jetImposerLeResultat('incantation', 13);
          ensuite();
        }
        const agrandie = () => g().jetRegler('incantation', 'surincantationZone', 1);
        const ajoutee = () => { g().jetRegler('incantation', 'surincantationCibles', 1); g().jetRegler('incantation', 'ciblesSupplementaires', ['nain']); };
        const valide = () => g().jetValider('incantation');
        /** Une Conscience ratée ferme à `h` ce que `geste` trahit, le jet encore à valider. */
        const dejaRatee = () => {
          const faits = faitsDuSort(vif(), [vif('nain')], entreeDe('spells', g().pendingCast!.spellId, CAT)!, CAT, undefined);
          fermerLesGestes(vif(), faits.flatMap((f) => infractionsDuGeste(vif(), 'sigmar', f, g().gameTime, CAT).map((k) => cleDuConsentement(k.cle, f.victime))), g().gameTime, true);
        };
        it.each<[string, () => void]>([
          ['la fenêtre d’infraction après le jet, renoncée', () => { jete('pretre', 'poussee', undefined, agrandie); valide(); expect(kinds()[0]).toBe('infraction'); mener({ infraction: 'renoncer' }); }],
          ['la Conscience ratée, la zone en pose', () => { jete('garde', COMETE); valide(); g().cliquerLaCaseDuCombat({ x: 15, y: 12 }); expect(mener({ infraction: 'persister' }, 95).map((e) => e.kind)).toContain('protection'); }],
          ['l’annulation à la pose', () => { jete('pretre', COMETE); valide(); g().jetAnnuler('incantation'); }],
          ['les cibles de la Surincantation retirées', () => { jete('pretre', 'flechette', 'autre', ajoutee); valide(); mener({ infraction: 'renoncer' }); }],
          ['le geste déjà perdu, à la validation', () => { jete('garde', 'poussee', undefined, agrandie); dejaRatee(); valide(); }],
          ['le geste déjà perdu, les cibles ajoutées retirées', () => { jete('garde', 'flechette', 'autre', ajoutee); dejaRatee(); valide(); }],
          ['la zone posée', () => { jete('pretre', COMETE); valide(); g().cliquerLaCaseDuCombat({ x: 12, y: 20 }); }],
        ])('%s', (_nom, jouer) => {
          jouer();
          for (let i = 0; i < 5; i++) { mener({}); banc.avancer(1); }
          expect([g().pendingCast, closes, vif('nain').wounds.current]).toEqual([null, ['h'], 90]);
        });
      });
    });

    it('le tourbillon pris dans la fenêtre d’attaque juge tous les Engagés (DPG 21 l.203)', () => {
      const h = tenuPar('sigmar', 'pretre', { talents: [talent('tourbillon-de-mort')] as never, fortune: 2, characteristics: { ...CARS, 'capacite-de-combat': 90 } });
      const [n, a] = [cible(false, true), autre()];
      for (const c of [n, a]) engage(h, c);
      bataille(h, n, a, loin());
      deDeCombat(20);
      g().cliquerLeCombattant('autre', { confirm: true });
      expect(kinds()).toEqual(['jetDAttaque']);
      g().jetRegler('attaque', 'tourbillon', true);
      for (const choix of ['renoncer', 'persister']) {
        g().jetLancer('attaque');
        expect([kinds(), g().pendingAttack!.result, vif().fortune]).toEqual([['infraction', 'jetDAttaque'], null, 2]);
        avanceEtapeCascade(g, undefined, () => choix);
        banc.avancer(1);
        expect([!!g().pendingAttack!.result, vif().fortune]).toEqual(choix === 'renoncer' ? [false, 2] : [true, 1]);
      }
      g().jetValider('attaque');
      expect([finir(), vif('nain').wounds.current < 90, vif('autre').wounds.current < 90, vif().sinPoints, reste()]).toEqual([[], true, true, 2, VIDE]);
    });

    it.each([['renoncer', [1, 1]], ['persister', [1, 2]]] as const)('la frappe accordée en file : le corps choisi passe la porte, et la suivante part (SWC 05) ; %s', (choix, [portes, frappes]) => {
      const [h, n, a] = [tenuPar('sigmar', 'pretre', { characteristics: { ...CARS, 'capacite-de-combat': 90 } }), cible(false, true), autre()];
      for (const c of [n, a]) engage(h, c);
      bataille(h, n, a, loin());
      deDeCombat(20);
      poursuivreLesFrappes(banc.getState, banc.setState, { frappes: [enFile(['nain', 'autre']), enFile(['nain', 'autre'])], fin: [] });
      let vises = 0;
      const vues: CascadeStep[] = [];
      for (let i = 0; i < 40 && g().pendingCascade; i++) {
        const etape = g().pendingCascade!.participants[g().pendingCascade!.cursor];
        if (etape && vues[vues.length - 1]?.id !== etape.id) vues.push(etape);
        avanceEtapeCascade(g, poseSurDeNonTombe(20), (s) => (s.kind === 'infraction' ? choix : s.kind === 'corpsAFrapper' ? (vises++ || choix === 'persister' ? (choix === 'persister' ? 'nain' : 'autre') : 'nain') : undefined));
        banc.avancer(1);
      }
      expect([combien(vues, 'infraction'), vif().freeAttacksThisRound?.essai, vif('nain').wounds.current < 90, vif('autre').wounds.current < 90, vif().sinPoints ?? 0, reste()])
        .toEqual([portes, frappes, choix === 'persister', choix === 'renoncer', choix === 'persister' ? 2 : 0, VIDE]);
    });

    it.each<[Tenu]>([['pretre'], ['garde']])('la poussée qui le heurte contre une protégée n’est pas son geste : ni porte ni Péché (VDM 02 l.84) ; %s', (tenu) => {
      bataille(tenuPar('sigmar', tenu, { characteristics: { ...CARS, 'capacite-de-combat': 90 } }), cible(false, true), loin());
      deDeCombat(20);
      crochetDePoussee(banc.getState, banc.setState).onPoussee({ op: 'push', meters: 4, direction: 'E', impact: { attaque: true } } as never, 4, vif(), {} as never);
      expect([finir(), vif('nain').wounds.current < 90, vif().sinPoints ?? 0, reste()]).toEqual([[], true, 0, VIDE]);
    });

    /** `h` incante `sort`, réussi de loin ; `effet` en est le terme. */
    const incanter = (sort: string, effet?: string, valider: () => void = () => g().jetValider('incantation')) => {
      g().incanterLeSort('h', sort);
      expect(kinds()).not.toContain('infraction');
      if (effet) g().jetRegler('incantation', 'effetAuChoix', effet);
      g().jetLancer('incantation');
      g().jetImposerLeResultat('incantation', 13);
      expect(g().pendingCast?.result).toMatchObject({ cast: true });
      valider();
    };
    /** Le cœur 5e, chaque Sort au Niveau d'Incantation 2. */
    const catalogueFacile5e = (): Catalogue => {
      const cat = catalogueDuJeu5e();
      return { ...cat, 'spells.json': cat['spells.json'].map((s) => (s.cn == null ? s : { ...s, cn: 2 })) } as Catalogue;
    };
    /** Le livre, ses Sorts à NI 2. */
    const FACILE = { ...CAT, 'spells.json': CAT['spells.json'].map((s) => (s.cn == null ? s : { ...s, cn: 2 })) } as Catalogue;
    const mage = (sort: string): Partial<Combatant> => ({ pos: { x: 12, y: 12 }, spells: [sort], skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 170 }, { id: 'priere', characteristic: 'sociabilite', advances: 60 }] as never });
    const VENTS = 'que-soufflent-les-quatre-vents';
    const aTerre = () => ['nain', 'autre'].filter((id) => vif(id).conditions.some((c) => c.id === 'a-terre'));

    it.each<[Tenu, number, string[], number, number]>([['pretre', 5, ['nain', 'autre'], 2, 0], ['garde', 5, ['nain', 'autre'], 0, 1], ['garde', 95, ['autre'], 0, 1]])('le groupe que désigne un Sort à options se juge à sa désignation, non au lancer (VDM 07 l.465) ; %s, Conscience à %i', (tenu, de, frappes, peche, tests) => {
      banc = ouvrirLeBanc({ catalogue: FACILE });
      const autour = cible(false, true, { id: 'contre', pos: { x: 13, y: 12 } });
      bataille(tenuPar('sigmar', tenu, mage(VENTS)), cible(false, true, { pos: { x: 12, y: 9 } }), autre({ pos: { x: 9, y: 12 } }), autour);
      deDeCombat(20);
      incanter(VENTS, 'groupes');
      const vues: CascadeStep[] = [];
      for (let i = 0; i < 40 && g().pendingCascade; i++) {
        const etape = g().pendingCascade!.participants[g().pendingCascade!.cursor];
        if (vues[vues.length - 1]?.id !== etape.id) vues.push(etape);
        avanceEtapeCascade(g, (s) => (s.kind === 'protection' ? de : 95), (s) => (s.kind === 'cibleRepartie' ? ['nain', 'autre'].find((id) => !aTerre().includes(id) && !(id === 'nain' && de === 95 && vues.some((v) => v.kind === 'protection')) && s.options!.some((o) => o.key === id)) ?? 'passer' : undefined));
        banc.avancer(1);
      }
      const premiere = vues.find((e) => e.kind === 'cibleRepartie')!.options!;
      expect(['nain', 'autre'].map((id) => AVERTI.test(premiere.find((o) => o.key === id)?.detail ?? ''))).toEqual([tenu === 'pretre', false]);
      expect([aTerre(), combien(vues, 'infraction'), combien(vues, 'protection'), vif().sinPoints ?? 0, reste()]).toEqual([frappes, 0, tests, peche, VIDE]);
      if (tenu === 'pretre') expect(vif().infractionsConsenties ?? []).toEqual([]);
    });

    it('le groupe d’une protégée n’est pas à la machine (VDM 07 l.465)', () => {
      bataille(tenuPar('sigmar', 'pretre', { ...mage(VENTS), kind: 'ennemi' }), cible(true, true, { pos: { x: 12, y: 9 } }), autre({ kind: 'heros', pos: { x: 9, y: 12 } }));
      deDeCombat(20);
      applyCast(banc.getState, banc.setState, PASSE, vif(), [], { ...entreeDe('spells', VENTS, CAT)!, effects: choixDuLancement(entreeDe('spells', VENTS, CAT)!.effects)!.sous(choixDuLancement(entreeDe('spells', VENTS, CAT)!.effects)!.noeud.options.find((o) => o.id === 'groupes')!.flow) } as never, { cast: true, dispelled: false, roll: 13, target: 90, sl: 9, niRequired: 9 } as never, false);
      expect([aTerre(), vif().sinPoints ?? 0]).toEqual([['autre'], 0]);
    });

    it.each(['renoncer', 'persister'])('l’impact différé se juge à sa pose et y pèse une fois (LDB 48 l.147) ; %s', (choix) => {
      const COMETE = 'comete-de-cassandora';
      banc = ouvrirLeBanc({ catalogue: FACILE });
      bataille(tenuPar('sigmar', 'pretre', mage(COMETE)), cible(false, true, { pos: { x: 16, y: 12 } }), loin());
      deDeCombat(20);
      incanter(COMETE);
      castCommitZone(banc.getState, banc.setState, { x: 16, y: 12 });
      expect([kinds()[0], g().battle!.zones!.length]).toEqual(['infraction', 0]);
      avanceEtapeCascade(g, undefined, () => choix);
      banc.avancer(1);
      expect([g().battle!.zones!.length, vif().sinPoints ?? 0, !!g().pendingCast]).toEqual(choix === 'persister' ? [1, 2, false] : [0, 0, true]);
    });

    const op = (o: object) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [o] } });
    const [SONNER, RALENTIR, AIDER] = [{ id: 'sonner', label: 'Sonner', flow: op({ op: 'condition', id: { id: 'sonne' } }) }, { id: 'aveugler', label: 'Aveugler', flow: op({ op: 'condition', id: { id: 'aveugle' } }) }, { id: 'aider', label: 'Aider', flow: op({ op: 'gainAdvantage', amount: 1 }) }];
    /** Le livre du seul Sort `sort-a-options`, à l'effet au choix parmi `options`. */
    const aOptions = (options: readonly object[]) => catalogueAvec({ 'spells.json': [{ ...entreeDe('spells', 'chut', CAT)!, id: 'sort-a-options', label: 'Sort', cn: 2, range: { kind: 'distance', value: 30, unit: 'm' }, effects: { kind: 'choix', invite: 'Quel effet ?', options } }] } as never, { regles: SANS_DEROUTE });
    it.each([['toutes réprouvées : au lancer', [SONNER, RALENTIR], 'sonner', [1, 0], 2], ['une permise : au choix de l’autre', [AIDER, SONNER], 'sonner', [0, 1], 2], ['la permise retenue : jamais', [SONNER, AIDER], 'aider', [0, 0], 0]] as const)('le Sort à effet au choix, ses options %s (VDM 09 l.311)', (_nom, options, option, portes, peche) => {
      banc = ouvrirLeBanc({ catalogue: aOptions(options) });
      bataille(tenuPar('sigmar', 'pretre', mage('sort-a-options')), cible(false, true, { pos: { x: 15, y: 12 } }), loin());
      deDeCombat(20);
      const avant = etat();
      g().incanterLeSort('h', 'sort-a-options');
      g().cliquerLeCombattant('nain', { confirm: true });
      const auLancer = combien(g().pendingCascade?.participants ?? [], 'infraction');
      expect([etat(), !!g().pendingCast]).toEqual([avant, !auLancer]);
      if (auLancer) { avanceEtapeCascade(g, undefined, () => 'persister'); banc.avancer(1); }
      g().jetRegler('incantation', 'effetAuChoix', option as never);
      const auChoix = combien(g().pendingCascade?.participants ?? [], 'infraction');
      if (auChoix) { avanceEtapeCascade(g, undefined, () => 'persister'); banc.avancer(1); }
      expect([g().pendingCast!.effetAuChoix, vif().sinPoints ?? 0]).toEqual([option, 0]);
      g().jetLancer('incantation');
      g().jetImposerLeResultat('incantation', 13);
      g().jetValider('incantation');
      expect([[auLancer, auChoix], combien(mener({}), 'infraction'), vif('nain').conditions.map((c) => c.id), vif().sinPoints ?? 0, reste()])
        .toEqual([portes, 0, option === 'sonner' ? ['sonne'] : [], peche, VIDE]);
    });

    describe('l’impact différé, guidé à sa chute (LDB 48 l.147)', () => {
      const COMETE = 'comete-de-cassandora';
      const AU_NAIN = { x: 16, y: 14 };
      /** La Comète de `h` posée en (16,12), `presents` sur le champ, menée au choix de son point, ou au bout sous la machine ; `entre` gagne le point visé avant sa chute. */
      function auPoint(h: Combatant, presents: Combatant[], entre?: string): CascadeStep | undefined {
        banc = ouvrirLeBanc({ catalogue: FACILE });
        bataille(h, ...presents, combattant({ ...loin(), kind: h.kind === 'heros' ? 'ennemi' : 'heros' }));
        glacis();
        deDeCombat(20);
        if (h.kind === 'heros') {
          incanter(COMETE);
          castCommitZone(banc.getState, banc.setState, { x: 16, y: 12 });
          mener({ infraction: 'persister' });
        } else applyCast(banc.getState, banc.setState, PASSE, vif(), [], entreeDe('spells', COMETE, FACILE)!, { cast: true, roll: 13, target: 85, sl: 7, niRequired: 0, isCritical: false, isFumble: false } as never, true, undefined, { pose: { centre: { x: 16, y: 12 }, cases: [{ x: 16, y: 12 }] } } as never);
        if (entre) vif(entre).pos = { x: 16, y: 12 };
        for (const round of [1, 2]) {
          banc.setState({ battle: { ...g().battle!, round, turn: g().battle!.order.length - 1 } });
          advanceTurn(banc.getState, banc.setState);
          for (let i = 0; i < 20 && g().pendingCascade && kinds()[0] !== 'pointDImpact'; i++) avanceEtapeCascade(g, (e) => (e.kind === 'guidageDeLImpact' ? 35 : 95));
          if (round === 1) g().fenetreValider('debutDuRound');
        }
        return kinds()[0] === 'pointDImpact' ? g().pendingCascade!.participants[g().pendingCascade!.cursor] : undefined;
      }
      const touche = (id: string) => vif(id).wounds.current < 90;
      const nomme = (e: CascadeStep, id: string) => e.options!.find((o) => o.label.includes(nomDe(vif(id))))!;
      const averti = (o: { detail?: string }) => AVERTI.test(o.detail ?? '');
      const tomber = (point: string, de = 5) => mener({ pointDImpact: point }, de);
      const proche = (id = 'nain', p: Partial<Combatant> = {}) => cible(false, true, { id, pos: AU_NAIN, ...p });

      it('le point qui prend une protégée est annoncé, l’épargner reste offert et d’office', () => {
        const etape = auPoint(tenuPar('sigmar', 'pretre', mage(COMETE)), [proche()])!;
        const surLeNain = nomme(etape, 'nain');
        expect([etape.options!.length, etape.options!.filter(averti), etape.defaultChoice === surLeNain.key]).toEqual([2, [surLeNain], false]);
        tomber(etape.defaultChoice!);
        expect([touche('nain'), vif().sinPoints ?? 0, g().battle!.zones]).toEqual([false, 0, []]);
      });

      it('le prendre vaut consentement : une fois, sans autre fenêtre', () => {
        const etape = auPoint(tenuPar('sigmar', 'pretre', mage(COMETE)), [proche()])!;
        const vues = tomber(nomme(etape, 'nain').key);
        expect([combien(vues, 'infraction'), touche('nain'), vif().sinPoints, g().battle!.zones]).toEqual([0, true, 2, []]);
      });

      it('payé à la pose, le guidage n’annonce ni ne coûte plus rien', () => {
        const etape = auPoint(tenuPar('sigmar', 'pretre', mage(COMETE)), [proche(), proche('vise', { pos: { x: 16, y: 12 } })])!;
        expect([vif().sinPoints, etape.options!.filter(averti)]).toEqual([2, []]);
        tomber(nomme(etape, 'nain').key);
        expect([touche('nain'), vif().sinPoints]).toEqual([true, 2]);
      });

      it.each([[5, 'nain'], [95, 'entre']])('sous la garde, la Conscience ratée laisse l’impact au point visé, sans Péché (LDB 41 l.76) ; dé %i', (de, frappee) => {
        const etape = auPoint(tenuPar('sigmar', 'garde', mage(COMETE)), [proche(), proche('entre', { pos: { x: 25, y: 5 } })], 'entre')!;
        const vues = tomber(nomme(etape, 'nain').key, de);
        expect([combien(vues, 'protection'), ['nain', 'entre'].filter(touche), vif().sinPoints ?? 0, g().battle!.zones, g().pendingCascade]).toEqual([1, [frappee], 0, [], null]);
      });

      it.each([[true, ['autre']], [false, []]])('la machine le porte à un point permis, sinon ne le guide pas ; un autre à portée : %s', (reste, frappes) => {
        auPoint(tenuPar('sigmar', 'pretre', { ...mage(COMETE), kind: 'ennemi' }), [proche('nain', { kind: 'heros' }), ...(reste ? [autre({ kind: 'heros', pos: { x: 16, y: 10 } })] : [])]);
        mener({});
        expect([['nain', 'autre'].filter((id) => g().battle!.combatants.some((c) => c.id === id) && touche(id)), vif().sinPoints ?? 0, g().battle!.zones]).toEqual([frappes, 0, []]);
      });
    });

    describe('le vortex, à son départ (VDM 02 l.78)', () => {
      const CENDRE = 'cendre-et-poussiere';
      const aLEst = (ia = false) => cible(ia, true, { pos: { x: 15, y: 12 } });
      const vortex = () => g().battle!.zones!.filter((z) => z.vortex).length;
      function auCap(tenu: Tenu): CascadeStep {
        banc = ouvrirLeBanc({ catalogue: FACILE });
        bataille(tenuPar('sigmar', tenu, mage(CENDRE)), aLEst(), loin());
        deDeCombat(20);
        incanter(CENDRE);
        return g().pendingCascade!.participants[g().pendingCascade!.cursor];
      }

      it.each([['E', 2], ['O', 0]])('la direction dont le départ couvre une protégée est annoncée et pèse une fois ; vers %s', (cap, peche) => {
        const etape = auCap('pretre');
        const avertis = etape.options!.filter((o) => AVERTI.test(o.detail ?? '')).map((o) => o.key);
        expect([etape.kind, avertis.includes('E'), avertis.includes('O'), avertis.includes(etape.defaultChoice!)]).toEqual(['vortexCap', true, false, false]);
        avanceEtapeCascade(g, undefined, () => cap);
        expect([vif().sinPoints ?? 0, kinds()[0], vortex()]).toEqual([peche, 'vortexTrajectoire', 1]);
        expect([combien(mener({}), 'infraction'), vif().sinPoints ?? 0, reste()]).toEqual([0, peche, VIDE]);
      });

      it.each([[5, 1], [95, 0]])('sous la garde, la Conscience ratée le dissipe (LDB 41 l.76) ; dé %i', (de, restants) => {
        auCap('garde');
        const vues = mener({ vortexCap: 'E' }, de);
        expect([combien(vues, 'protection'), combien(vues, 'vortexTrajectoire'), vortex(), vif('nain').wounds.current < 90, reste()]).toEqual([1, restants, restants, !!restants, VIDE]);
      });

      it('la machine ne le lance pas sur une protégée', () => {
        banc = ouvrirLeBanc({ catalogue: FACILE });
        bataille(tenuPar('sigmar', 'pretre', { ...mage(CENDRE), kind: 'ennemi' }), aLEst(true));
        deDeCombat(20);
        applyCast(banc.getState, banc.setState, PASSE, vif(), [], entreeDe('spells', CENDRE, FACILE)!, { cast: true, roll: 13, target: 90, sl: 9, niRequired: 2 } as never, false);
        mener({});
        expect([vortex(), vif('nain').wounds.current, vif().sinPoints ?? 0]).toEqual([1, 90, 0]);
      });
    });
  });
});
