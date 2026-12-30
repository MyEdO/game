/** L'usage d'un objet et ce qu'il déclenche chez son porteur (`onObjetUtilise`). ADE II 04 l.154, l.162, l.169, l.180,
 *  l.182, l.212 ; CRB 070 l.161-184 ; MyEdO/game#738 */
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
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant, ItemInstance } from '../engine/types';
import { SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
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
const attaquer = (res = RATE) => { applyAttackResult(banc.getState, banc.setState, acteur('h'), acteur('e'), acteur('h').weapons[0], res, { suite: { passe: PASSE } }); };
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
/** L'objet `id`, au mot de commande, que personne n'a identifié. ADE II 04 l.161 */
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
