/**
 * Un Sort pousse ou téléporte un décor : ce qu'il porte et ceux qui s'y trouvent le suivent, il ne se pose que là où il tient,
 * et la scène le garde. LDB 47 l.390 ; VDM 51 l.165
 */
import { describe, expect, it } from 'vitest';
import { SANS_DEROUTE, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { castTargetBlock } from './combat/incantation';
import { etatDeTourNeuf } from './combat/tour';
import { poserLeTeleporte } from './combat/crochets';
import { doorKey, tileAt, type Scene, type SceneEntity, type WallSeg } from './monde/scene';
import { decorVise } from './monde/decorVise';
import { mutationDeLaScene, sceneDeLaMutation } from './monde/sceneInstance';
import { tileKey } from './monde/path';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDeLaStructure, structureCombatant } from '../engine/structures';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { empreinteDuProp } from '../data/schemas/props.types';
import type { CastResult } from '../engine/magic';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuProcessus();
const surLeDecor = (id: string, op: object) => sortDeTest(id, {
  range: { kind: 'meters', value: 60 }, target: { kind: 'decor', quoi: ['objet'] }, duration: { kind: 'instant' },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } },
} as unknown as Partial<SpellData>);
const POUSSER = surLeDecor('pousser-un-decor', { op: 'push', metres: 3, direction: 'E' });
const TELEPORTER = surLeDecor('teleporter-un-decor', { op: 'teleport', metres: 6 });
const LEGER = { ...surLeDecor('pousser-un-decor-leger', { op: 'push', metres: 3, direction: 'E' }), target: { kind: 'decor', quoi: ['objet'], tailleMax: { dr: true } } } as unknown as SpellData;
poserLesSorts(POUSSER, TELEPORTER, LEGER);

const prop = (id: string, x: number, y: number, plus: Partial<SceneEntity> = {}): SceneEntity => ({ id, kind: 'prop', decor: { id: 'caisse' }, pos: { x, y }, ...plus }) as SceneEntity;
function ouvrir(entities: SceneEntity[]): Banc {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE), desFixes: true });
  const vide = emptyScene('scene-test', 20, 11);
  const scene: Scene = { ...vide, metresPerTile: 1, entities, layers: [{ ...vide.layers[0], tiles: vide.layers[0].tiles.map((t, i) => (i % 20 === 12 ? 'eau' : t)) }] };
  const pion = (id: string, x: number, camp: 'groupe' | 'ennemis'): Combatant => combattantDeTest({ id, label: id, camp, pos: { x, y: 5 }, wounds: blessuresDeBase(20) });
  const combatants = [pion('mage', 2, 'groupe'), pion('assis', 6, 'ennemis'), pion('loin', 16, 'ennemis')], order = combatants.map((c) => c.id);
  banc.setState({ mode: 'battle', scene, party: [combatants[0]], battle: { ...etatDeTourNeuf(), combatants, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } });
  return banc;
}
const ou = (b: Banc, id: string) => { const e = b.getState().scene!.entities.find((x) => x.id === id)!; return [e.pos.x, e.pos.y]; };
const lu = (b: Banc, id: string) => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
function lancer(b: Banc, cible: string, sort: { id: string }, dr = 0): void {
  const spell = b.getState().catalogue['spells.json']!.find((s) => s.id === sort.id) as SpellData;
  applyCast(b.getState, b.setState, PASSE, lu(b, 'mage'), [decorVise(b.getState().scene, cible, cat)!], spell, { cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 } as CastResult, false, undefined, {});
  draineCascade(b.getState, 20);
}

describe('un décor visé par un Sort', () => {
  it('n’est admis que s’il est un décor de la scène', () => {
    const b = ouvrir([prop('caisse', 6, 3)]), sort = b.getState().catalogue['spells.json']!.find((s) => s.id === POUSSER.id) as SpellData;
    const refus = (c: Combatant) => castTargetBlock(b.getState, lu(b, 'mage'), sort, c)?.refus.motif ?? null;
    expect([refus(decorVise(b.getState().scene, 'caisse', cat)!), refus(lu(b, 'assis'))]).toEqual([null, 'sansObjetVise']);
  });
  it('poussé, il glisse de la distance dite et s’arrête devant ce qui ne le porte pas', () => {
    const b = ouvrir([prop('libre', 5, 3), prop('eau', 10, 8), prop('serre', 5, 1), prop('mur', 7, 1)]);
    for (const id of ['libre', 'eau', 'serre']) lancer(b, id, POUSSER);
    expect([ou(b, 'libre'), ou(b, 'eau'), ou(b, 'serre'), ou(b, 'mur')]).toEqual([[8, 3], [11, 8], [6, 1], [7, 1]]);
  });
  it('un décor de deux cases s’arrête quand sa case de tête ne tient plus', () => {
    const large = catalogueDuBanc(SANS_DEROUTE)['props.json']!.find((p) => { const { w, h } = empreinteDuProp(p, {}, 1); return w === 2 && h === 1; })!;
    const b = ouvrir([prop('large', 8, 8, { decor: { id: large.id } })]);
    lancer(b, 'large', POUSSER);
    expect(ou(b, 'large')).toEqual([10, 8]);
  });
  it('hors combat, il glisse de même ; le groupe et les personnes de la scène l’arrêtent', () => {
    const b = ouvrir([prop('libre', 5, 3), prop('retenu', 5, 8), { id: 'garde', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 7, y: 8 } } as unknown as SceneEntity]);
    b.setState({ battle: null, mode: 'exploration', partyPos: { x: 2, y: 5 } });
    for (const id of ['libre', 'retenu']) lancer(b, id, POUSSER);
    expect([ou(b, 'libre'), ou(b, 'retenu')]).toEqual([[8, 3], [6, 8]]);
  });
  it('au-delà de la taille que le DR permet, rien ne bouge', () => {
    const b = ouvrir([prop('caisse', 5, 3)]);
    lancer(b, 'caisse', LEGER);
    const avant = ou(b, 'caisse');
    lancer(b, 'caisse', LEGER, 3);
    expect([avant, ou(b, 'caisse')]).toEqual([[5, 3], [8, 3]]);
  });
  it('téléporté, il emmène ce qu’il porte et ses occupants, et la scène le garde', () => {
    const b = ouvrir([prop('caisse', 6, 5), prop('dessus', 6, 5, { sur: 'caisse' })]), auteur = structuredClone(b.getState().scene!);
    lancer(b, 'caisse', TELEPORTER);
    const offertes = b.getState().battle!.reachable;
    expect([b.getState().battle!.action, offertes.has(tileKey(9, 5, 0)), offertes.has(tileKey(12, 5, 0)), offertes.has(tileKey(2, 5, 0))]).toEqual(['teleportation', true, false, false]);
    poserLeTeleporte(b.getState, b.setState, { x: 8, y: 7, z: 0 });
    expect([ou(b, 'caisse'), ou(b, 'dessus'), lu(b, 'assis').pos, lu(b, 'loin').pos, b.getState().battle!.teleportes]).toEqual([[8, 7], [8, 7], { x: 8, y: 7 }, { x: 16, y: 5 }, undefined]);
    expect(mutationDeLaScene(b.getState().scene!, auteur, cat)?.entitesChangees?.map((e) => e.id).sort()).toEqual(['caisse', 'dessus']);
  });
});

/** Répond à l'étape `arriveeDuDecor` : l'écart d'Est en Ouest, puis celui du Nord au Sud ; rend ce que chacune offrait. */
function surgir(b: Banc, ...ecarts: [number, number]): string[][] {
  const offerts: string[][] = [];
  draineCascade(b.getState, 20, undefined, (e) => { if (e.kind !== 'arriveeDuDecor') return undefined; offerts.push(e.options!.map((o) => o.key)); return String(ecarts[offerts.length - 1]); });
  return offerts;
}
const horsCombat = (b: Banc, partyPos: { x: number; y: number }): Banc => { b.setState({ battle: null, mode: 'exploration', partyPos }); return b; };
const lancerHorsCombat = (b: Banc, sort: { id: string }, cible: string) => applyCast(b.getState, b.setState, PASSE, lu(b, 'mage'), [decorVise(b.getState().scene, cible, cat)!],
  b.getState().catalogue['spells.json']!.find((s) => s.id === sort.id) as SpellData, { cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0 } as CastResult, false, undefined, {});

describe('un décor téléporté hors combat (VDM 51 l.165)', () => {
  it('surgit où le siège du lanceur le dit, jamais sur le groupe, une personne ou l’eau ; la scène le garde', () => {
    const b = horsCombat(ouvrir([prop('caisse', 6, 5), prop('dessus', 6, 5, { sur: 'caisse' }), { id: 'garde', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 8, y: 8 } } as unknown as SceneEntity]), { x: 8, y: 6 });
    const auteur = structuredClone(b.getState().scene!);
    lancerHorsCombat(b, TELEPORTER, 'caisse');
    const [colonnes, rangs] = surgir(b, 2, 2);
    expect([colonnes.includes('6'), rangs.includes('1'), rangs.includes('3'), rangs.includes('2')]).toEqual([false, false, false, true]);
    expect([ou(b, 'caisse'), ou(b, 'dessus')]).toEqual([[8, 7], [8, 7]]);
    expect(mutationDeLaScene(b.getState().scene!, auteur, cat)?.entitesChangees?.map((e) => e.id).sort()).toEqual(['caisse', 'dessus']);
  });
  it('emmène le groupe et la personne qui s’y tiennent, et laisse les autres (VDM 51 l.165)', () => {
    const garde = (id: string, x: number) => ({ id, kind: 'personnage', creature: { id: 'humain' }, pos: { x, y: 5 } }) as unknown as SceneEntity;
    const b = horsCombat(ouvrir([prop('caisse', 6, 5), garde('dessus', 6), garde('loin', 9)]), { x: 6, y: 5 });
    lancerHorsCombat(b, TELEPORTER, 'caisse');
    surgir(b, 1, 3);
    expect([ou(b, 'caisse'), b.getState().partyPos, ou(b, 'dessus'), ou(b, 'loin')]).toEqual([[7, 8], { x: 7, y: 8 }, [7, 8], [9, 5]]);
  });
});

describe('un bâtiment téléporté', () => {
  const TRANSLATER = { ...surLeDecor('teleporter-un-batiment', { op: 'teleport', metres: 6 }), target: { kind: 'decor', quoi: ['batiment', 'objet'] } } as unknown as SpellData;
  poserLesSorts(TRANSLATER);
  /** Une maison de 3 × 3 cases dallées en (4, 4), sa porte à l'Est de (3, 5), un coffre dedans. */
  const maison = (): Banc => {
    const b = ouvrir([prop('coffre', 5, 6)]), nue = b.getState().scene!;
    const dalles = nue.layers[0].tiles.map((t, i) => { const x = i % 20, y = Math.floor(i / 20); return x >= 4 && x <= 6 && y >= 4 && y <= 6 ? 'dalle' : t; });
    const walls = [{ x: 3, y: 5, side: 'E', door: true, structure: 'porte' }, { x: 4, y: 4, side: 'N' }, { x: 17, y: 8, side: 'E' }] as unknown as WallSeg[];
    const emprise = (id: string, x: number) => ({ id, style: 'maison', graine: 1, repere: { x, z: 5, angle: 0 }, contour: [{ x: x - 1, y: 4 }, { x: x + 1, y: 4 }, { x: x + 1, y: 6 }, { x: x - 1, y: 6 }] });
    const repos = (x: number) => ({ rect: { x, y: 5, w: 1, h: 1 }, places: {} });
    const scene = { ...nue, emprises: [emprise('sienne', 5), emprise('autre', 16)], restZones: [repos(5), repos(16)], layers: [{ ...nue.layers[0], tiles: dalles }], walls, flags: { ...nue.flags, [doorKey(3, 5, 'E')]: true }, architecture: [{ id: 'maison', storeys: [{ id: 'z0', z: 0, parts: [{ id: 'p', foot: { x: 4, y: 4, w: 3, h: 3 } }], roomZoneIds: [] }], facades: [], masses: [] }] } as unknown as Scene;
    const w = walls[0], porte = { ...structureCombatant(entreeDe('structures', 'porte', cat)!, idDeLaStructure(w), cat), pos: { x: w.x, y: w.y }, structureEdge: { x: w.x, y: w.y, side: w.side, z: 0 } } as Combatant;
    const battle = b.getState().battle!;
    b.setState({ scene, battle: { ...battle, combatants: [...battle.combatants, porte] } });
    return b;
  };
  it('mène ses tuiles, ses murs, sa porte ouverte, son coffre et ses occupants ; ni l’eau ni un occupant ne l’accueillent', () => {
    const b = maison(), auteur = structuredClone(b.getState().scene!), porte = 'structure-3-5-E-0';
    const spell = b.getState().catalogue['spells.json']!.find((s) => s.id === TRANSLATER.id) as SpellData;
    applyCast(b.getState, b.setState, PASSE, lu(b, 'mage'), [lu(b, porte)], spell, { cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0 } as CastResult, false, undefined, {});
    draineCascade(b.getState, 20);
    const offertes = b.getState().battle!.reachable;
    expect([offertes.has(tileKey(7, 5, 0)), offertes.has(tileKey(9, 5, 0)), offertes.has(tileKey(1, 5, 0)), b.getState().battle!.teleportes?.length]).toEqual([true, false, false, 1]);
    poserLeTeleporte(b.getState, b.setState, { x: 7, y: 5, z: 0 });
    const s = b.getState().scene!;
    expect([tileAt(s, 10, 5, 0, cat), tileAt(s, 8, 4, 0, cat), tileAt(s, 4, 4, 0, cat)]).toEqual(['dalle', 'dalle', auteur.layers[0].tiles[0]]);
    expect(s.walls?.map((w) => [w.x, w.y, w.side])).toEqual([[7, 5, 'E'], [8, 4, 'N'], [17, 8, 'E']]);
    expect([s.flags[doorKey(7, 5, 'E')], s.flags[doorKey(3, 5, 'E')], s.architecture?.[0].storeys?.[0].parts[0].foot, ou(b, 'coffre'), lu(b, 'assis').pos, !!lu(b, 'structure-7-5-E-0')]).toEqual([true, undefined, { x: 8, y: 4, w: 3, h: 3 }, [9, 6], { x: 10, y: 5 }, true]);
    const [sienne, autre] = s.emprises!;
    expect([sienne.contour[0], sienne.repere, autre, s.restZones!.map((z) => z.rect.x)]).toEqual([{ x: 8, y: 4 }, { x: 9, z: 5, angle: 0 }, auteur.emprises![1], [9, 16]]);
    const rendue = sceneDeLaMutation(auteur, mutationDeLaScene(s, auteur, cat), undefined, cat);
    expect([rendue.emprises, rendue.restZones]).toEqual([s.emprises, s.restZones]);
    expect([rendue.walls, rendue.layers, rendue.architecture, rendue.flags, rendue.entities, rendue.batimentsDeplaces]).toEqual([s.walls, s.layers, s.architecture, s.flags, s.entities, s.batimentsDeplaces]);
  });
  it('hors combat, il emmène le groupe qui s’y tient, et la carte le garde', () => {
    const b = horsCombat(maison(), { x: 5, y: 5 }), auteur = structuredClone(b.getState().scene!);
    lancerHorsCombat(b, TRANSLATER, 'structure-3-5-E-0');
    surgir(b, 4, 0);
    const s = b.getState().scene!;
    expect([s.architecture?.[0].storeys?.[0].parts[0].foot, ou(b, 'coffre'), b.getState().partyPos]).toEqual([{ x: 8, y: 4, w: 3, h: 3 }, [9, 6], { x: 9, y: 5 }]);
    expect(sceneDeLaMutation(auteur, mutationDeLaScene(s, auteur, cat), undefined, cat).architecture).toEqual(s.architecture);
  });
});
