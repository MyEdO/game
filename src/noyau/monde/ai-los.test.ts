import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { chooseEnemyAction } from './ai';
import type { CastableSpell } from './ai/contrat';
import { Scene } from './scene';
import { CHAR_KEYS, type Combatant } from '../../engine/types';
import { doctrines, type SpellData } from '../../data';
import { FICHE_DE_TEST, blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { ETATS_DU_COMBAT, REGLES_DU_COMBAT } from '../../engine/armesDeTest.testkit';
import { RANGEES_DE_REGLE } from '../../engine/ruleRefs';
import { LIVRE_D_AMBIANCE } from './ambianceCatalogue.testkit';
import { emptyScene } from './sceneNeuve';
import { tableTotale } from '../../lib/tableTotale';

const MOYENNES = tableTotale(CHAR_KEYS, () => 30);

/** Projectile magique RÉSOLU minimal (`CastableSpell`) — `range` en cases (null = pas de gate). */
function castable(over: Partial<CastableSpell> & { id?: string } = {}): CastableSpell {
  const data: SpellData = { id: idDeFixture('spell', over.id ?? 'carreau'), type: 'spells', label: 'Carreau', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: null, duration: null, desc: '', missile: true, damage: 8, source: { book: 'LDB', page: 0 } };
  return { id: over.id ?? 'carreau', data, range: over.range ?? null, shape: 'single', landProb: () => 1, focusState: 'none' };
}

const enemy = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({ id: 'E', name: 'Tireur', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, characteristics: {} as any, wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], weapons: [{ name: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] }], armour: {} as any, skills: [], talents: [], movement: 4, pos: { x: 0, y: 0 }, ...over })) as unknown as Combatant;

const hero = (x: number): Combatant =>
  (blessuresSurLeProfil({ id: 'H', name: 'Héros', camp: 'groupe', characteristics: {} as any, wounds: blessuresDeBase(10), conditions: [], pos: { x, y: 0 } })) as unknown as Combatant;

function scene(w: number, tiles?: Record<string, string>): Scene {
  const grid = new Array(w).fill('herbe');
  if (tiles) for (const [k, v] of Object.entries(tiles)) grid[Number(k.split(',')[0])] = v;
  return { id: 's', name: 's', dimensions: { w, h: 1 }, ambiance: 'jour', layers: [{ z: 0, tiles: grid }], entities: [], dialogues: [], triggers: [], encounters: [] } as unknown as Scene;
}

describe('IA — respecte la Ligne de Vue au tir (LDB 13 l.114)', () => {
  it('cible visible → tire', () => {
    const action = chooseEnemyAction({ enemy: enemy(), heroes: [hero(5)], scene: scene(7), env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [] });
    expect(action.kind).toBe('tir');
  });
  it('cible derrière un mur (LdV bloquée) → ne tire PAS', () => {
    const action = chooseEnemyAction({ enemy: enemy(), heroes: [hero(6)], scene: scene(8, { '3,0': 'mur' }), env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [] });
    expect(action.kind).not.toBe('tir');
  });
  it('que personne ne voit, sa marche finie, il joue à son gré le geste qui le sert, sinon il s’arrête (CRB 027 l.31)', () => {
    const geste = (op: object) => ({ gesteId: 'regles/se-cacher', geste: { flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } } } }) as never;
    const joue = (offerts: never[]) => chooseEnemyAction({ enemy: enemy({ characteristics: MOYENNES }), heroes: [{ ...hero(6), characteristics: MOYENNES }], scene: scene(8), env: { blocked: new Set() }, movement: 0, perceived: () => new Set(), manoeuvresSurSoiOffertes: [], spells: [], gestesOfferts: offerts });
    expect(joue([geste({ op: 'effetDurable', effet: 'tapi', finDeRencontre: true, passive: [{ op: 'inapercu', forme: 'tapi' }] })])).toEqual({ kind: 'gesteOffert', gesteId: 'regles/se-cacher' });
    expect([joue([]), joue([geste({ op: 'narrative', texte: 'Rien.' })])]).toEqual([{ kind: 'fin' }, { kind: 'fin' }]);
  });
});

describe('IA — respecte la PORTÉE (tir : bande Extrême ×3 ; sort : portée du sort)', () => {
  it('héros au-delà de Portée ×3 → ne tire pas (s’approche) ; à exactement ×3 → tire', () => {
    // Arc 10 m → Extrême ≤ 30 m = 15 cases.
    const e = () => enemy({ weapons: [{ name: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 10, qualities: [] }] as never });
    const far = chooseEnemyAction({ enemy: e(), heroes: [hero(20)], scene: scene(25), env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [] });
    expect(far.kind).toBe('deplacement');
    const edge = chooseEnemyAction({ enemy: e(), heroes: [hero(15)], scene: scene(25), env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [] });
    expect(edge.kind).toBe('tir');
  });
  it('sort hors de portée → ne lance pas (s’approche) ; à portée → cast', () => {
    const e = () => enemy({ weapons: [] });
    const far = chooseEnemyAction({ enemy: e(), heroes: [hero(5)], scene: scene(10), env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [castable({ range: 3 })] });
    expect(far.kind).toBe('deplacement');
    const ok = chooseEnemyAction({ enemy: e(), heroes: [hero(3)], scene: scene(10), env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [castable({ range: 3 })] });
    expect(ok.kind).toBe('incantation');
  });
  it('portée non chiffrable (sort spécial / arme sans Portée) → pas de gate', () => {
    const ok = chooseEnemyAction({ enemy: enemy({ weapons: [] }), heroes: [hero(8)], scene: scene(10), env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [castable({ range: null })] });
    expect(ok.kind).toBe('incantation');
  });
});

describe('IA — une arme sans fourchette de portée ne vise que jusqu’à sa Portée (LDB 62 l.101)', () => {
  const SOURCE = { book: 'livre-de-base', page: 297 } as const;
  const groupe = (id: string, champs: object = {}) => ({ id, type: 'weaponGroups', label: id, kind: 'weapon', combat: 'distance', source: SOURCE, ...champs }) as const;
  const catalogue = catalogueDeTest({
    ...LIVRE_D_AMBIANCE,
    'doctrines.json': doctrines,
    'reglesOptionnelles.json': REGLES_DU_COMBAT,
    'etats.json': ETATS_DU_COMBAT,
    'regles.json': [{ id: 'portee-d-une-arme', type: 'regles', label: 'Bandes du témoin', source: SOURCE, desc: '',
      rangees: RANGEES_DE_REGLE['portee-d-une-arme'].map((id, i) => ({ id, label: id, value: 0, famille: 'circonstance', plafond: [0.1, 0.5, 1, 2, 3][i] })) }],
    'weaponGroups.json': [groupe('arc'), groupe('entraves', { variants: [{ when: { coeur: '4e' }, source: SOURCE, reglesIgnorees: ['portee-d-une-arme'] }] })],
  });
  /** Le Tireur armé d'une arme de Portée 10 m (5 cases) du Groupe `groupe`, face à un héros à `x` cases, sous 4e. */
  const action = (groupeDeLArme: string, x: number) => chooseEnemyAction({
    enemy: enemy({ weapons: [{ name: groupeDeLArme, type: 'distance', subType: groupeDeLArme, damage: { plusBF: false, flat: 0 }, range: 10, qualities: [] }] as never }),
    heroes: [hero(x)], scene: scene(12), env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [], catalogue,
  }).kind;

  it('Lasso (Groupe Entraves) : tire à 1× sa Portée, s’approche à 2×', () => {
    expect(action('entraves', 5)).toBe('tir');
    expect(action('entraves', 10)).toBe('deplacement');
  });

  it('Arc : tire à 2× sa Portée', () => {
    expect(action('arc', 10)).toBe('tir');
  });
});

describe('IA de mêlée — son approche se couvre des tireurs, sans jamais s’éloigner de sa cible (#6932)', () => {
  const ARC = { name: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] };
  const EPEE = { name: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
  /** Un plateau de 12 × 5 cases, un mur en (x, 1) : la case (x + 1, 1) est hors de vue du héros posé en (0, 2). */
  const plateau = (x: number): Scene => {
    const s = emptyScene('scene-test', 12, 5);
    s.layers[0].tiles[12 + x] = 'mur';
    return s;
  };
  /** La case que gagne le bretteur posé en (8, 2), le mur en (x, 1), le héros portant `arme`. */
  const arrivee = (x: number, arme: object) => {
    const action = chooseEnemyAction({
      enemy: enemy({ weapons: [EPEE] as never, pos: { x: 8, y: 2 } }), heroes: [enemy({ id: 'H', camp: 'groupe', pos: { x: 0, y: 2 }, weapons: [arme] as never })],
      scene: plateau(x), env: { blocked: new Set() }, movement: 4, manoeuvresSurSoiOffertes: [], spells: [],
    });
    return action.kind === 'deplacement' ? { x: action.to.x, y: action.to.y } : action.kind;
  };

  it('l’abri derrière lui, plus loin du tireur, ne le retient pas : il avance de tout son Mouvement', () => {
    expect(arrivee(9, ARC)).toMatchObject({ x: 4 });
  });
  it('l’abri sur son chemin le couvre d’un tireur : de deux abris à la même distance du héros, il gagne le plus proche', () => {
    expect(arrivee(4, ARC)).toEqual({ x: 6, y: 0 });
  });
  it('le même abri ne vaut rien face à un héros sans arme de tir : il avance de tout son Mouvement', () => {
    expect(arrivee(4, EPEE)).toMatchObject({ x: 4 });
  });
});
