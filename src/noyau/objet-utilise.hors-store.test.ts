/** L'usage d'un objet et ce qu'il déclenche chez son porteur (`onObjetUtilise`). ADE II 21 l.154, l.162, l.169, l.178,
 *  ADE II 21 l.180, l.210 ; CRB 070 l.161-184 ; MyEdO/game#738 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { COND, hasCondition } from '../engine/conditions';
import type { AttackResult } from '../engine/combat';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { revelerLObjet } from '../engine/items/connaissance';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { objetInconnu } from '../engine/items/objetInconnu.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponWithAmmo } from '../engine/items/munitions';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant, ItemInstance } from '../engine/types';
import { SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { etapeDuGenre } from './cargaison.testkit';
import { draineCascade } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { RECHARGE_KIND, ouvrirLaRecharge } from './combat/etapes';
import { applyMiscast } from './combat/contrecoupDuSort';
import type { BattleState } from './etat';
import { PASSE } from './laissezPasser.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

const OUTIL = 'talisman-de-test';
const outil = {
  id: OUTIL, type: 'trappings', accord: 'masculin', availability: null, price: null, label: 'Talisman de test', categorie: 'trapping', subType: null, enc: 0,
  qualities: [], source: { book: 'livre-de-base', page: 1 }, recharge: { heures: 24, usages: 3 },
  consumable: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 1 }] } },
} as never;

const BAGUETTE = 'baguette-de-test';
const baguette = {
  id: BAGUETTE, type: 'trappings', accord: 'feminin', availability: null, price: null, label: 'Baguette de test', categorie: 'melee', subType: { id: 'base' }, enc: 0,
  damage: { plusBF: true, flat: 1 }, qualities: [], source: { book: 'livre-de-base', page: 1 }, enMainPrincipale: true, recharge: { heures: 24 },
  passive: [{ op: 'imparfaiteMineureIgnoree' }, { op: 'blessuresContreDR', plafond: 3 }],
} as never;
const SORT = 'sort-sur-soi-de-test';
const sort = { ...SORT_COMMUN, id: SORT, label: 'Sort sur soi', cn: 4, range: { kind: 'self' }, target: { kind: 'self' }, effects: { kind: 'sequence', etapes: [] } } as never;

let banc: Banc;
const ouvrir = (coeur: Coeur = '4e') => {
  banc = ouvrirLeBanc({ catalogue: catalogueAvec({ 'trappings.json': [outil, baguette], 'spells.json': [sort] }, { regles: {}, coeur }) });
  banc.getState().ensemencerLeTirage(21);
};
beforeEach(() => ouvrir());

const porte = (id: string, uid: string, particularite: string, champs: Partial<ItemInstance> = {}): ItemInstance =>
  ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, banc.getState().catalogue)!, uid, equipped: true, qualities: [{ id: particularite }], ...champs }) as ItemInstance;
const FOCALISATION = { id: 'focalisation', spec: 'aqshy', characteristic: 'force-mentale', advances: 5 } as const;

function heros(items: ItemInstance[], over: Parameters<typeof combattantDeTest>[0] = {}): Combatant {
  const c = combattantDeTest({
    id: 'h', label: 'Porteur', camp: 'groupe', pos: { x: 1, y: 1 }, items, wounds: blessuresDeBase(40, 30),
    loadouts: [{ main: items.find((i) => i.kind === 'melee')?.uid }] as unknown as Combatant['loadouts'], ...over,
  });
  recomputeLoadout(c, banc.getState().catalogue);
  return c;
}
const enScene = (c: Combatant) => banc.setState({ party: [c], battle: null });
const enCombat = (c: Combatant) => {
  const e = combattantDeTest({ id: 'e', label: 'Adversaire', camp: 'ennemis', pos: { x: 2, y: 1 }, wounds: blessuresDeBase(40) });
  const ids = [c.id, e.id];
  banc.setState({
    party: [c], mode: 'battle', scene: testScene(),
    battle: { combatants: [c, e], order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
};
const acteur = (id: string): Combatant => (banc.getState().battle?.combatants ?? banc.getState().party).find((c) => c.id === id)!;
const TOUCHE: AttackResult = { hit: true, attackerRoll: 30, netSL: 1, location: 'corps', damage: 1, woundsLost: 1, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST };
const RATE = { ...TOUCHE, hit: false, damage: undefined, woundsLost: 0, issue: MANQUE_DE_TEST } as AttackResult;
const griffe = { label: 'Griffe', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], natural: true } as unknown as Combatant['weapons'][number];
const attaquer = (res = RATE, arme = acteur('h').weapons[0]) => { applyAttackResult(banc.getState, banc.setState, acteur('h'), acteur('e'), arme, res, { suite: { passe: PASSE } }); };
/** L'attaque de l'arme augmentée de la munition `f`, comme `firedWeapon` la rend. */
const tirerLaMunition = (res: AttackResult) => attaquer(res, weaponWithAmmo(acteur('h').weapons[0], acteur('h').items!.find((i) => i.uid === 'f')!, banc.getState().catalogue));
const encaisser = (res = TOUCHE) => { applyAttackResult(banc.getState, banc.setState, acteur('e'), acteur('h'), griffe, res, { suite: { passe: PASSE } }); };
const user = () => banc.getState().utiliserLObjet('o');
const tables = () => (banc.getState().pendingCascade?.participants ?? []).flatMap((e) => (e.kind === 'tableDIncantationImparfaite' ? [e.table!.tableId] : []));
const tests = () => (banc.getState().pendingCascade?.participants ?? []).flatMap((e) => (e.target != null ? [e.kind] : []));
const fermer = () => banc.setState({ pendingCascade: null, suspendedCascades: [] });
const etape = () => { const p = banc.getState().pendingCascade!; return p.participants[p.cursor]; };
/** Joue le Test ouvert au dé `de`. */
const jouerA = (de: number) => {
  const { id } = etape();
  banc.getState().jetLancer('cascade', id);
  banc.getState().jetImposerLeResultat('cascade', de, id);
  banc.getState().jetValider('cascade');
};

const A_PEINE = 'magie-a-peine-liee';
/** L'objet `id`, au mot de commande, que personne n'a identifié. ADE II 21 l.161 */
const endormi = (id: string): ItemInstance => objetInconnu(porte(id, 'o', A_PEINE, { qualities: [{ id: A_PEINE }, { id: 'mot-de-commande' }] }), banc.getState().catalogue);

describe('un objet dont on dépense l’usage', () => {
  it.each(['vents-etroitement-lies', 'magie-faiblement-liee', A_PEINE])('« %s » sans la Compétence : une Imparfaite Mineure à chaque usage payé, sans Test', (id) => {
    enScene(heros([porte(OUTIL, 'o', id)]));
    for (const _ of [1, 2]) {
      user();
      expect([tables(), tests()]).toEqual([['miscast-mineure'], []]);
      fermer();
    }
  });
  it('la table est celle du cœur de la partie (CRB 070 l.161-184)', () => {
    ouvrir('5e');
    enScene(heros([porte(OUTIL, 'o', A_PEINE)]));
    user();
    expect(tables()).toEqual(['miscast-mineure-crb']);
  });
  it.each([[5, []], [96, ['miscast-mineure']]] as const)('avec la Compétence, le Test au dé %i décide', (de, attendu) => {
    enScene(heros([porte(OUTIL, 'o', A_PEINE)], { skills: [FOCALISATION] }));
    user();
    expect(tables()).toEqual([]);
    expect(tests()).toEqual(['testDeclenche']);
    jouerA(de);
    expect(tables()).toEqual(attendu);
  });
  it.each([['vents-etroitement-lies', 95], ['magie-faiblement-liee', 55], [A_PEINE, 35]] as const)('« %s » : sa Difficulté porte la cible à %i', (id, cible) => {
    enScene(heros([porte(OUTIL, 'o', id)], { skills: [FOCALISATION] }));
    user();
    expect(etape().target).toBe(cible);
  });
  it('« vitalite-puisee » : Résistance ratée, Exténué ; réussie, rien', () => {
    for (const [de, extenue] of [[96, true], [5, false]] as const) {
      enScene(heros([porte(OUTIL, 'o', 'vitalite-puisee')]));
      user();
      jouerA(de);
      expect(hasCondition(acteur('h'), COND.extenue)).toBe(extenue);
      fermer();
    }
  });
  it('rien quand la magie de l’objet dort', () => {
    enScene(heros([endormi(OUTIL)]));
    user();
    expect([acteur('h').wounds.current, tables()], 'l’usage se paie et rien d’autre').toEqual([31, []]);
  });
  it('rien d’un autre objet porté', () => {
    enScene(heros([porte(OUTIL, 'o', 'solide'), porte(OUTIL, 'autre', A_PEINE)]));
    user();
    expect(tables()).toEqual([]);
  });
});

describe('un pouvoir à recharge qui se dépense hors du sac', () => {
  const lanceur = () => heros([porte(BAGUETTE, 'o', 'vitalite-puisee')], {
    talents: [{ talentId: 'magie-des-arcanes', times: 1 }], spells: [SORT], skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }],
  });
  const enAttente = () => (banc.getState().pendingCascade?.participants ?? []).filter((e) => !e.committed).map((e) => e.kind);

  it('l’Imparfaite ignorée : l’objet reste, et son usage ouvre le Test', () => {
    enScene(lanceur());
    applyMiscast(banc.getState, banc.setState, acteur('h'), 'mineure');
    banc.getState().jetRegler('cascade', 'choix', 'ignorer', etape().id);
    banc.getState().jetValider('cascade');
    expect([enAttente(), acteur('h').items!.map((i) => i.uid)]).toEqual([['testDeclenche'], ['o']]);
  });
  it('les Blessures contre des DR : le Test attend derrière l’incantation, qui va à son terme', () => {
    enScene(lanceur());
    banc.getState().incanterLeSort('h', SORT, 'h');
    jeterLIncantation(banc.getState());
    banc.getState().jetImposerLeResultat('cascade', 81, idDeLIncantation(banc.getState()));
    banc.getState().jetRegler('cascade', 'blessuresContreDR', 3, idDeLIncantation(banc.getState()));
    expect(enAttente()).toEqual(['incantation', 'testDeclenche']);
    expect(incantationEnCours(banc.getState())!.result!.cast).toBe(true);
    banc.getState().jetValider('cascade');
    jouerA(96);
    expect([incantationEnCours(banc.getState()), hasCondition(acteur('h'), COND.extenue)]).toEqual([null, true]);
  });
});

describe('une arme et une protection, une fois par combat', () => {
  /** Le geste `geste` joué deux fois : les tables que chacun ouvre. */
  const deuxFois = (geste: () => void) => [1, 2].map(() => { geste(); return fermerEtLire(); });
  const fermerEtLire = () => { const t = tables(); fermer(); return t; };
  const arme = () => porte('epee', 'o', A_PEINE);

  it('l’arme : à sa première attaque, touchée ou non, et de nouveau au combat suivant', () => {
    enCombat(heros([arme()]));
    expect(deuxFois(attaquer)).toEqual([['miscast-mineure'], []]);
    enCombat(heros([arme()]));
    expect(deuxFois(() => attaquer(TOUCHE))).toEqual([['miscast-mineure'], []]);
  });
  it('chaque exemplaire compte pour lui', () => {
    enCombat(heros([arme(), porte('plastron', 'p', A_PEINE)]));
    attaquer();
    fermer();
    expect(deuxFois(encaisser)).toEqual([['miscast-mineure'], []]);
  });
  it('la munition : à chaque tir, touché ou non, une par exemplaire tiré', () => {
    const arc = porte('arc', 'arc', 'solide');
    const c = heros([arc, porte('fleche', 'f', A_PEINE, { qty: 3 })], { loadouts: [{ main: 'arc' }] as unknown as Combatant['loadouts'] });
    enCombat(c);
    expect([attaquer(), fermerEtLire(), attaquer(TOUCHE), fermerEtLire()].filter(Array.isArray)).toEqual([['miscast-mineure'], ['miscast-mineure']]);
    expect(acteur('h').items!.find((i) => i.uid === 'f')?.qty).toBe(1);
  });
  it('l’armure : au premier coup encaissé à la Localisation qu’elle couvre', () => {
    enCombat(heros([porte('plastron', 'o', A_PEINE)]));
    encaisser(RATE);
    expect(tables(), 'coup manqué').toEqual([]);
    encaisser({ ...TOUCHE, location: 'tete' });
    expect(tables(), 'coup à la tête').toEqual([]);
    expect(deuxFois(encaisser)).toEqual([['miscast-mineure'], []]);
  });
  it.each(['4e', '5e'] as const)('le bouclier tenu, au cœur %s : au premier coup encaissé', (coeur) => {
    ouvrir(coeur);
    const bouclier = porte('bouclier', 'o', A_PEINE);
    bouclier.qualities = [...itemFromTrappingById('bouclier', idsDeTest)!.qualities!, { id: A_PEINE }] as ItemInstance['qualities'];
    enCombat(heros([bouclier], { loadouts: [{ secondaire: 'o' }] as unknown as Combatant['loadouts'] }));
    expect(deuxFois(encaisser)).toEqual([[coeur === '4e' ? 'miscast-mineure' : 'miscast-mineure-crb'], []]);
  });
  it('rien tant que la magie dort, et son éveil lui laisse son usage du combat', () => {
    enCombat(heros([endormi('epee')]));
    expect(deuxFois(attaquer)).toEqual([[], []]);
    const c = acteur('h');
    banc.setState({ battle: { ...banc.getState().battle!, combatants: [{ ...c, items: c.items!.map((it) => { const su = structuredClone(it); revelerLObjet(su); return su; }) }, acteur('e')] } });
    expect(deuxFois(attaquer)).toEqual([['miscast-mineure'], []]);
  });
});

/** ZI 48 l.31 */
describe('la dague funeste', () => {
  const dague = () => enCombat(heros([porte('dague-funeste', 'o', 'solide', { qualities: [] })]));
  const lame = () => acteur('h').items!.find((i) => i.uid === 'o')!;
  /** Chaque Test de la cible raté ou réussi au d100 `d100`, le dé de l'arme à `d10`. */
  const frapper = (res: AttackResult, d10: number, d100: number) => {
    lesDesA(d10, d100, () => { attaquer(res); draineCascade(banc.getState); });
    return hasCondition(acteur('e'), COND.empoisonne);
  };
  it.each([
    ['1 Blessure, Test raté', TOUCHE, 96, true],
    ['1 Blessure, Test réussi', TOUCHE, 1, false],
    ['aucune Blessure', { ...TOUCHE, damage: 0, woundsLost: 0 }, 96, false],
  ])('%s : Empoisonné %#', (_cas, res, d100, attendu) => {
    dague();
    expect([frapper(res, 10, d100), lame().epuisee]).toEqual([attendu, undefined]);
  });
  it('le dé à 1 épuise le poison, sans un mot au journal ; l’attaque suivante la brise, sans empoisonner', () => {
    dague();
    const journal = () => banc.getState().battle!.log.length;
    frapper(RATE, 2, 96);
    const deBase = journal();
    frapper(RATE, 1, 96);
    const alEpuisement = journal();
    expect([lame().epuisee, lame().destroyed, alEpuisement - deBase]).toEqual([true, undefined, deBase]);
    expect([frapper(TOUCHE, 10, 96), lame().destroyed, acteur('h').weapons.some((w) => w.uid === 'o')]).toEqual([false, true, false]);
  });
  it('la touche qui épuise le poison empoisonne encore', () => {
    dague();
    expect([frapper(TOUCHE, 1, 96), lame().epuisee]).toEqual([true, true]);
  });
});

describe('les munitions à poudre noire d’Aux Armes', () => {
  /** L'arme `arme` chargée de `munition`, tenue par un tireur, un allié à la case `voisin`. */
  const tireur = (arme: string, munition: string, voisin = { x: 1, y: 2 }) => {
    const c = heros([porte(arme, 'arme', 'solide', { qualities: [] }), porte(munition, 'f', 'solide', { qty: 3, qualities: [] })], { loadouts: [{ main: 'arme' }] as unknown as Combatant['loadouts'] });
    enCombat(c);
    const battle = banc.getState().battle!;
    const allie = combattantDeTest({ id: 'a', label: 'Allié', camp: 'neutre', pos: voisin, wounds: blessuresDeBase(40) });
    banc.setState({ battle: { ...battle, combatants: [...battle.combatants, allie], order: [...battle.order, 'a'] } });
  };
  const tirer = (res: AttackResult, d100: number) => lesDesA(5, d100, () => { tirerLaMunition(res); draineCascade(banc.getState); });
  const ont = (etat: Parameters<typeof hasCondition>[1]) => ['h', 'a', 'e'].filter((id) => hasCondition(acteur(id), etat));
  /** AA 64 l.5 */
  it.each([
    ['tir manqué, Tests ratés, l’adversaire à 2 mètres compris', RATE, 96, { x: 1, y: 2 }, ['h', 'a', 'e']],
    ['tir au but, Tests réussis', TOUCHE, 1, { x: 1, y: 2 }, []],
    ['tir manqué, l’allié au-delà des 2 mètres', RATE, 96, { x: 1, y: 8 }, ['h', 'e']],
  ])('la balle de gros calibre assourdit : %s', (_cas, res, d100, voisin, sourds) => {
    tireur('haquebute', 'balle-de-gros-calibre-et-poudre', voisin);
    tirer(res, d100);
    expect(ont(COND.assourdi)).toEqual(sourds);
  });
  /** AA 64 l.21 */
  it('le grappin empêtre qui il touche, et lui seul', () => {
    tireur('mortier-a-main', 'grappin-munition');
    tirer(RATE, 96);
    expect(ont(COND.empetre)).toEqual([]);
    tirer(TOUCHE, 96);
    expect(ont(COND.empetre)).toEqual(['e']);
  });
  /** AA 64 l.15 */
  it.each([['cartouche-en-papier', [10]], ['balle-et-poudre', []]])('la recharge chargée de %s', (munition, bonus) => {
    tireur('arquebuse', munition);
    ouvrirLaRecharge(banc.getState, banc.setState, acteur('h'), acteur('h').weapons[0]);
    const recharge = etapeDuGenre(banc.getState, RECHARGE_KIND);
    expect(recharge?.target).toBeDefined();
    expect((recharge?.mods ?? []).filter((m) => m.ref?.category === 'trappings').map((m) => [m.ref?.id, m.value])).toEqual(bonus.map((n) => [munition, n]));
  });
});

/** ZI 48 l.83 */
it.each([['1 Blessure', TOUCHE, true], ['aucune Blessure', { ...TOUCHE, damage: 0, woundsLost: 0 }, false]])('les pointes barbelées : %s', (_cas, res, saigne) => {
  enCombat(heros([porte('arc', 'arc', 'solide', { qualities: [] }), porte('pointes-barbelees', 'f', 'solide', { qty: 3, qualities: [] })], { loadouts: [{ main: 'arc' }] as unknown as Combatant['loadouts'] }));
  tirerLaMunition(res);
  expect(hasCondition(acteur('e'), COND.hemorragique)).toBe(saigne);
});

/** LRCC 21 l.61-65 */
describe('la Lame de Corruption', () => {
  const tenue = (over: Parameters<typeof heros>[1] = {}) => enCombat(heros([porte('lame-de-corruption', 'o', 'solide', { qualities: [] })], over));
  const frapper = (d100: number, res = RATE) => lesDesA(4, d100, () => { attaquer(res); draineCascade(banc.getState); });
  it.each([['Test raté', 96, 4, true], ['Test réussi', 1, 1, false]])('qui elle blesse, %s', (_cas, d100, perdues, empoisonne) => {
    tenue({ groups: ['skaven'] });
    frapper(d100, TOUCHE);
    expect([acteur('e').wounds.max - acteur('e').wounds.current, hasCondition(acteur('e'), COND.empoisonne)]).toEqual([perdues, empoisonne]);
  });
  it('un non-skaven y perd de l’Endurance à sa première attaque du combat, pas aux suivantes ; un skaven, jamais', () => {
    const perte = (over: Parameters<typeof heros>[1]) => {
      tenue(over);
      const avant = acteur('h').characteristics.endurance;
      frapper(96);
      frapper(96);
      return avant - acteur('h').characteristics.endurance;
    };
    expect([perte({}), perte({ groups: ['skaven'] })]).toEqual([4, 0]);
  });
  it('à 0 d’Endurance, il en meurt', () => {
    tenue({ characteristics: { ...combattantDeTest({ id: 'x' }).characteristics, endurance: 3 } });
    frapper(96);
    expect(acteur('h').dead).toBe(true);
  });
});
