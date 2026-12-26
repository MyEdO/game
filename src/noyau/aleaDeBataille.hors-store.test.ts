/**
 * Le facteur environnemental d'une bataille de masse dans ses combats (`mass-battle.json › hazards`) : les passifs qu'il
 * projette, la bande de terrain et son courant, la visibilité, la Maladresse et le déplacement. ADE II 08 l.311-322
 */
import { describe, it, expect } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { composer } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { effectiveMovement } from '../engine/encumbrance';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { bandeDeLAlea } from './aleaDeBataille';
import { ouvrirLeBanc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { emitCombatEvent } from './combatEvents';
import { ecrireLaMaladresse, sealApproachMoves } from './combatFlow';
import type { BattleState, Jeu } from './etat';
import { meteoDuLieu } from './meteoDuLieu';
import type { Scene } from './monde/scene';
import { rollStep } from './rollSeam';

type Facteur = NonNullable<LivreDeTest['mass-battle.json']>['hazards']['entries'][number];
type Effets = Pick<Facteur, 'occupants' | 'bande' | 'visibilite'>;

const EPEE = { label: 'epee', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'epee', hand: 'main', hands: 1, reach: 'Moyenne' } as unknown as Weapon;
const mk = (id: string, x: number, y: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant =>
  combattantDeTest({ id, label: id, kind: 'heros', pos: { x, y }, movement: 4, weapons: [EPEE], wounds: blessuresDeBase(30), characteristics: { 'capacite-de-combat': 40, agilite: 40, force: 30, endurance: 20 }, ...over });
const plaine = (ambiance?: 'interieur'): Scene => ({
  id: 's', name: 's', dimensions: { w: 12, h: 8 }, metresPerTile: 2, ambientLight: 'jour', ...(ambiance ? { ambiance } : {}),
  layers: [{ z: 0, tiles: Array<string>(96).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [],
} as unknown as Scene);

/** Un combat de `combattants` dans la plaine, au tour du premier, sous le facteur `effets` et l'état `alea` qu'il a. */
function ouvrir(effets: Effets, combattants: Combatant[], { alea = {}, scene = plaine() }: { alea?: Partial<NonNullable<NonNullable<Jeu['massBattle']>['hazard']>>; scene?: Scene } = {}) {
  const livre = BIBLIOTHEQUE['mass-battle.json'] as NonNullable<LivreDeTest['mass-battle.json']>;
  const facteur = { id: 'facteur-du-banc', min: 1, max: 10, label: 'Facteur du banc', desc: 'Il pèse.', source: { book: 'archives-de-l-empire-2', page: 90 }, ...effets };
  const hazards = { die: { n: 1, sides: 10 }, entries: [facteur] };
  const catalogue = composer({ ...BIBLIOTHEQUE, 'mass-battle.json': { ...livre, hazards } }, catalogueDuProcessus().composition);
  const banc = ouvrirLeBanc({ catalogue });
  const massBattle = { phase: 'round', round: 1, hazard: { id: facteur.id, ...alea } } as unknown as NonNullable<Jeu['massBattle']>;
  const battle = {
    combatants: combattants, order: combattants.map((c) => c.id), baseOrder: combattants.map((c) => c.id), turn: 0, round: 1, acted: false, action: null, movementUsed: 0, movedPreAction: false,
    reachable: new Map(), log: [], over: null, zones: bandeDeLAlea({ massBattle, catalogue }, scene, combattants),
  } as unknown as BattleState;
  banc.setState({ scene, mode: 'battle', party: combattants.filter((c) => c.kind === 'heros'), pendingCascade: null, massBattle, battle });
  const de = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  /** Ce que le facteur ajoute aux Tests de Corps à corps de `id`. */
  const malus = (id: string): number[] =>
    (rollStep({ actor: de(id), test: { skill: { id: 'corps-a-corps', spec: 'base' } }, difficulty: 'intermediaire' }, catalogue).mods ?? []).map((m) => m.value);
  return { banc, catalogue, de, malus };
}
const malusDeMelee = { op: 'testMod' as const, amount: -10, skills: [{ id: 'corps-a-corps' as const }] };
const perte = (amount: number) => ({ kind: 'effet' as const, effet: { type: 'ops' as const, on: 'target' as const, ops: [{ op: 'wounds' as const, amount, ignoreTB: true, ignoreAP: true }] } });

describe('les passifs du facteur (ADE II 08 l.313, l.318)', () => {
  const LENT: Effets = { occupants: [
    { si: { kind: 'compare', subject: { who: 'target', field: 'size' }, op: '<', value: 4 }, passive: [malusDeMelee, { op: 'moveScale', num: 1, den: 2 }] },
  ] };

  it('visent, dans les deux camps, ceux que leur Condition retient, une seule fois', () => {
    const { catalogue, de, malus } = ouvrir(LENT, [mk('h', 2, 3), mk('e', 9, 3, { kind: 'ennemi' }), mk('g', 9, 6, { kind: 'ennemi', size: 'grande' })]);
    expect(['h', 'e', 'g'].map(malus)).toEqual([[-10], [-10], []]);
    expect(['h', 'e', 'g'].map((id) => effectiveMovement(de(id), catalogue))).toEqual([2, 2, 4]);
  });

  it('ne pèsent plus que sur l’ennemi quand le facteur ne garde que lui, ni sur personne une fois la bataille finie', () => {
    const { banc, malus } = ouvrir(LENT, [mk('h', 2, 3), mk('e', 9, 3, { kind: 'ennemi' })], { alea: { ennemiSeul: true } });
    expect(['h', 'e'].map(malus)).toEqual([[], [-10]]);
    banc.setState((s) => ({ massBattle: { ...s.massBattle!, phase: 'over' } }));
    expect(['h', 'e'].map(malus)).toEqual([[], []]);
  });

  it('suivent les héros du groupe hors du combat', () => {
    const { banc, catalogue } = ouvrir(LENT, [mk('h', 2, 3)]);
    banc.setState({ battle: null, mode: 'exploration' });
    expect(effectiveMovement(banc.getState().party[0]!, catalogue)).toBe(2);
  });
});

describe('la bande de terrain (ADE II 08 l.319)', () => {
  const RIVIERE: Effets = {
    bande: { metres: 4, rendu: { id: 'souffle-de-froid' } },
    occupants: [{ passive: [malusDeMelee, { op: 'effetsDeclenches', effects: [{ trigger: 'onTurnEnd', on: 'soi', flow: {
      kind: 'test', test: { characteristic: 'force', difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'push', meters: 4, direction: 'courant' }] } },
    } }] }] }],
  };

  it('coupe le terrain d’un bord à l’autre entre les deux camps, et ne pèse que sur qui s’y tient', () => {
    const { banc, malus } = ouvrir(RIVIERE, [mk('h', 2, 3), mk('dedans', 6, 2), mk('e', 9, 3, { kind: 'ennemi' })]);
    const zone = banc.getState().battle!.zones![0]!;
    expect(zone.courant).toBe('S');
    const colonnes = [...new Set((zone.tiles as { x: number; y: number }[]).map((p) => p.x))];
    expect([colonnes.length, zone.tiles.length]).toEqual([2, 16]);
    expect(Math.min(...colonnes)).toBeGreaterThan(2);
    expect(Math.max(...colonnes)).toBeLessThan(9);
    expect(['h', 'dedans', 'e'].map(malus)).toEqual([[], [-10], []]);
  });

  it('va d’est en ouest quand les camps se font face du nord au sud, et manque dans un intérieur', () => {
    const face = [mk('h', 5, 0), mk('e', 5, 7, { kind: 'ennemi' })];
    expect(ouvrir(RIVIERE, face).banc.getState().battle!.zones![0]!.courant).toBe('E');
    expect(ouvrir(RIVIERE, face, { scene: plaine('interieur') }).banc.getState().battle!.zones).toEqual([]);
  });

  it('emporte dans le sens du courant qui rate son Test à la fin de son tour', () => {
    const { banc, de } = ouvrir(RIVIERE, [mk('h', 2, 3), mk('dedans', 6, 2), mk('e', 9, 3, { kind: 'ennemi' })]);
    const finir = (id: string) => emitCombatEvent('onTurnEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, self: de(id), sink: () => undefined, triggerCtx: {} });
    finir('h');
    expect(banc.getState().pendingCascade, 'au sec, rien à tester').toBeNull();
    finir('dedans');
    avanceEtapeCascade(banc.getState, () => 90);
    expect(de('dedans').pos).toMatchObject({ x: 6, y: 4 });
  });
});

describe('la visibilité, la Maladresse et le déplacement (ADE II 08 l.314, l.317-318, l.320)', () => {
  it('le facteur donne sa visibilité au champ de bataille, jamais à un intérieur', () => {
    const NUAGE: Effets = { visibilite: { id: 'brouillard' } };
    expect(meteoDuLieu(ouvrir(NUAGE, [mk('h', 2, 3)]).banc.getState()).visibilite).toBe('brouillard');
    expect(meteoDuLieu(ouvrir(NUAGE, [mk('h', 2, 3)], { scene: plaine('interieur') }).banc.getState()).visibilite).toBeUndefined();
  });

  it('la Maladresse subit en plus ce qu’il ajoute, le Tableau des Oups ! gardé', () => {
    const { banc, catalogue, de } = ouvrir({ occupants: [{ maladresse: [{ op: 'condition', id: { id: 'empetre' }, value: 1 }] }] }, [mk('h', 2, 3), mk('e', 9, 3, { kind: 'ennemi' })]);
    ecrireLaMaladresse(banc.getState, banc.setState, de('h'), EPEE, { tableau: 'oups' } as never);
    expect(hasCondition(de('h'), 'empetre', catalogue)).toBe(true);
    expect(banc.getState().pendingCascade?.participants.map((s) => s.kind)).toEqual(['jetDeMaladresse']);
  });

  it('se déplacer le joue une fois par déplacement, pour qui il vise', () => {
    const { banc, de } = ouvrir({ occupants: [{ si: { kind: 'personnageJoueur', who: 'target' }, passive: [{ op: 'effetsDeclenches', effects: [{ trigger: 'onDeplacement', on: 'soi', flow: perte(3) }] }] }] },
      [mk('h', 2, 3), mk('e', 9, 3, { kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST })]);
    for (const id of ['h', 'e']) {
      de(id).approachMoves = [{ from: { x: 0, y: 3 }, to: { x: 1, y: 3 } }, { from: { x: 1, y: 3 }, to: { x: 2, y: 3 } }];
      sealApproachMoves(banc.getState, banc.setState, de(id));
    }
    expect(['h', 'e'].map((id) => 30 - de(id).wounds.current)).toEqual([3, 0]);
    sealApproachMoves(banc.getState, banc.setState, de('h'));
    expect(30 - de('h').wounds.current, 'sans déplacement, rien').toBe(3);
  });
});
