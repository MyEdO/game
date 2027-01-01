import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { chooseEnemyAction } from './ai';
import { EnemyTurnInput, type CastableSpell } from './ai/contrat';
import { manhattan } from './path';
import { distanceDeContact } from './footprint';
import type { Combatant, Weapon } from '../../engine/types';
import type { SpellData } from '../../data';
import { blessuresDeBase, blessuresSurLeProfil } from '../../engine/combattantDeTest.testkit';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { emptyScene } from './sceneNeuve';

const MELEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
const RANGED: Weapon = { label: 'Arc', uid: 'arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [] };

/** Sort RÉSOLU minimal (`CastableSpell`) — porte un `data: SpellData` réduit aux champs lus par
 *  l'évaluateur (effects/missile/damage/opposed). Défaut = Projectile magique mono-cible jouable. */
function spellData(over: Partial<SpellData> = {}): SpellData {
  return { id: idDeFixture('spell', 'sp'), type: 'spells', label: 'Sort', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: null, duration: null, desc: '', source: { book: 'LDB', page: 0 }, ...over };
}
function castable(over: Partial<CastableSpell> & { id?: string } = {}): CastableSpell {
  const data = over.data ?? spellData({ id: idDeFixture('spell', over.id ?? 'sp'), missile: true, damage: 8 });
  return { id: over.id ?? data.id, data, range: over.range ?? null, shape: over.shape ?? 'single', landProb: over.landProb ?? (() => 1), focusState: over.focusState ?? 'none' };
}

function mk(
  id: string,
  camp: 'groupe' | 'ennemis',
  pos: { x: number; y: number },
  opts: Partial<Combatant> = {},
): Combatant {
  return blessuresSurLeProfil({
    id,
    label: id,
    camp,
    pos,
    wounds: blessuresDeBase(10),
    weapons: [MELEE],
    characteristics: {} as never,
    advantage: elanFixe(0),
    conditions: [],
    armour: {} as never,
    skills: [],
    talents: [],
    movement: 4,
    ...opts,
  }) as Combatant;
}

const scene = emptyScene('scene-test', 12, 12);

function input(enemy: Combatant, heroes: Combatant[], extra: Partial<EnemyTurnInput> = {}): EnemyTurnInput {
  return {
    enemy,
    heroes,
    scene,
    env: { blocked: new Set(heroes.map((h) => `${h.pos!.x},${h.pos!.y}`)) },
    movement: enemy.movement,
    manoeuvresSurSoiOffertes: [],
    spells: [],
    ...extra,
  };
}

describe("IA d'ennemi (chooseEnemyAction, pure)", () => {
  it('sans héros vivant → passe la main', () => {
    expect(chooseEnemyAction(input(mk('e', 'ennemis', { x: 5, y: 5 }), [])).kind).toBe('fin');
  });

  it('Engagé : arme à distance EN PREMIER mais arme de mêlée + adversaire au contact → frappe en mêlée, ne tire pas (LDB Armes l.297-298)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { weapons: [RANGED, MELEE] }); // arbalète d'abord, puis épée
    const adj = mk('adj', 'groupe', { x: 5, y: 6 }, { wounds: blessuresDeBase(10, 8) }); // au contact
    const far = mk('far', 'groupe', { x: 1, y: 1 }, { wounds: blessuresDeBase(10, 2) }); // plus faible MAIS distant
    const action = chooseEnemyAction(input(e, [adj, far]));
    expect(action.kind).toBe('melee');
    expect((action as { targetId: string }).targetId).toBe('adj'); // l'adversaire au contact, pas le faible distant
  });

  it('arme à distance, AUCUN adversaire au contact → tir sur le plus faible (comportement préservé)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { weapons: [RANGED] });
    const far = mk('far', 'groupe', { x: 1, y: 1 }, { wounds: blessuresDeBase(10, 2) });
    expect(chooseEnemyAction(input(e, [far])).kind).toBe('tir');
  });

  it('cible adjacente en mêlée → attaque', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 });
    const h = mk('h', 'groupe', { x: 5, y: 6 });
    expect(chooseEnemyAction(input(e, [h]))).toEqual({ kind: 'melee', targetId: 'h' });
  });

  it('Allonge « Très longue » : frappe une cible à 2 cases sans se déplacer (RAW-3, LDB 62 l.161)', () => {
    const PIKE: Weapon = { label: 'Pique', type: 'melee', damage: { plusBF: true, flat: 2 }, reach: 'Très longue', qualities: [] };
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { weapons: [PIKE] });
    const h = mk('h', 'groupe', { x: 5, y: 7 }); // 2 cases
    expect(chooseEnemyAction(input(e, [h]))).toEqual({ kind: 'melee', targetId: 'h' });
  });

  it('arme de contact : une cible à 2 cases impose de se rapprocher (move, pas d’Allonge)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { weapons: [MELEE] });
    const h = mk('h', 'groupe', { x: 5, y: 7 });
    expect(chooseEnemyAction(input(e, [h])).kind).toBe('deplacement');
  });

  it('cible éloignée en mêlée → se rapproche (move) vers elle', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { movement: 3 });
    const h = mk('h', 'groupe', { x: 5, y: 10 });
    const a = chooseEnemyAction(input(e, [h]));
    expect(a.kind).toBe('deplacement');
    if (a.kind === 'deplacement') {
      expect(a.thenTargetId).toBe('h');
      // a effectivement réduit la distance à la cible
      expect(manhattan(a.to, h.pos!)).toBeLessThan(manhattan(e.pos!, h.pos!));
    }
  });

  it('arme à distance → tient la position et tire (pas de charge en mêlée)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { weapons: [RANGED] });
    const h = mk('h', 'groupe', { x: 1, y: 1 });
    expect(chooseEnemyAction(input(e, [h]))).toEqual({ kind: 'tir', targetId: 'h', weaponUid: 'arc' });
  });

  it('sort offensif jouable (missile en portée) → incante sur la cible', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { weapons: [] });
    const h = mk('h', 'groupe', { x: 1, y: 1 });
    expect(chooseEnemyAction(input(e, [h], { spells: [castable({ id: 'flechette', range: 20 })] }))).toEqual({
      kind: 'incantation',
      targetId: 'h',
      spell: 'flechette',
    });
  });

  it('vise le héros le plus FAIBLE quand plusieurs sont frappables (sécurise l’élimination)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { movement: 4 });
    const strong = mk('strong', 'groupe', { x: 6, y: 5 }, { wounds: blessuresDeBase(10) }); // adjacent
    const weak = mk('weak', 'groupe', { x: 5, y: 2 }, { wounds: blessuresDeBase(10, 2) }); // à 3 cases mais atteignable
    const a = chooseEnemyAction(input(e, [strong, weak]));
    expect(a.kind).toBe('deplacement'); // délaisse le costaud adjacent pour fondre sur le blessé
    if (a.kind === 'deplacement') {
      expect(a.thenTargetId).toBe('weak');
      expect(distanceDeContact(scene, { ...e, pos: a.to }, weak)).toBe(1); // se met au contact du blessé
    }
  });

  it('ne court PAS après un blessé hors d’atteinte : frappe la cible accessible', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { movement: 1 });
    const strong = mk('strong', 'groupe', { x: 5, y: 6 }, { wounds: blessuresDeBase(10) }); // adjacent
    const weak = mk('weak', 'groupe', { x: 5, y: 9 }, { wounds: blessuresDeBase(10, 1) }); // hors d’atteinte ce tour
    expect(chooseEnemyAction(input(e, [strong, weak]))).toEqual({ kind: 'melee', targetId: 'strong' });
  });

  it.each([['à terre', 'a-terre', 'a-bout'], ['Brisée, qui ne peut que fuir', 'brise', 'debout']] as const)('une cible presque abattue au contact, %s, l’autre debout (LDB 16 l.35, l.52 ; CRB 042 l.67, l.109)', (_cas, etat, visee) => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { movement: 4 });
    const aBout = mk('a-bout', 'groupe', { x: 5, y: 6 }, { wounds: blessuresDeBase(10, 1), conditions: [{ id: etat, value: 1 }] });
    const debout = mk('debout', 'groupe', { x: 6, y: 5 }, { wounds: blessuresDeBase(10, 9) });
    expect(chooseEnemyAction(input(e, [aBout, debout]))).toEqual({ kind: 'melee', targetId: visee });
  });

  it('au contact du seul Brisé, il s’en va à celui qui tient debout ; seul adversaire, il le frappe', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { movement: 4 });
    const brise = mk('brise', 'groupe', { x: 5, y: 6 }, { conditions: [{ id: 'brise', value: 1 }] });
    expect(chooseEnemyAction(input(e, [brise, mk('debout', 'groupe', { x: 11, y: 5 })]))).toMatchObject({ kind: 'deplacement', thenTargetId: 'debout' });
    expect(chooseEnemyAction(input(e, [brise]))).toEqual({ kind: 'melee', targetId: 'brise' });
  });

  it('une cible à 0 Blessure, consciente, se bat encore : elle passe avant une cible moins entamée (LDB 18 l.15 ; CRB 038 l.45)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { weapons: [RANGED] });
    const dying = mk('dying', 'groupe', { x: 5, y: 7 }, { wounds: blessuresDeBase(10, 0) }); // 0 PB encore là
    const standing = mk('standing', 'groupe', { x: 5, y: 8 }, { wounds: blessuresDeBase(10, 4) });
    expect(chooseEnemyAction(input(e, [dying, standing]))).toEqual({ kind: 'tir', targetId: 'dying', weaponUid: 'arc' });
  });

  it('anti-acharnement : si la SEULE cible est neutralisée, on l’achève (dernier recours)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 });
    const downed = mk('downed', 'groupe', { x: 5, y: 6 }, { wounds: blessuresDeBase(10, 1), conditions: [{ id: 'inconscient', value: 1 }] });
    expect(chooseEnemyAction(input(e, [downed]))).toEqual({ kind: 'melee', targetId: 'downed' });
  });

  it('encerclé et cible non adjacente → passe la main (pas de mouvement possible)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { movement: 4 });
    const h = mk('h', 'groupe', { x: 1, y: 1 });
    const blocked = new Set(['4,5', '6,5', '5,4', '5,6', '4,4', '6,4', '4,6', '6,6']); // 8 voisins bloqués (encerclement complet, grille 8-connexe)
    expect(chooseEnemyAction(input(e, [h], { env: { blocked } })).kind).toBe('fin');
  });
});

describe('IA — vision réciproque (perceived)', () => {
  it('ne cible PAS un héros hors de sa perception, même proche et faible (mêlée)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 });
    const seen = mk('seen', 'groupe', { x: 7, y: 5 });
    const unseen = mk('unseen', 'groupe', { x: 6, y: 5 }, { wounds: blessuresDeBase(10, 1) }); // adjacent + faible
    const action = chooseEnemyAction(input(e, [seen, unseen], { perceived: () => new Set(['7,5,0']) }));
    const tid = (action as { targetId?: string; thenTargetId?: string }).targetId ?? (action as { thenTargetId?: string }).thenTargetId;
    expect(tid).toBe('seen'); // l'invisible (pourtant adjacent/faible) est ignoré
  });
  it('l’adversaire Engagé reste une cible, perçu ou non (LDB 14 l.79 ; CRB 024 l.31)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { engagedWith: ['h'] });
    const h = mk('h', 'groupe', { x: 6, y: 5 }, { engagedWith: ['e'] });
    expect(chooseEnemyAction(input(e, [h], { perceived: () => new Set() }))).toMatchObject({ kind: 'melee', targetId: 'h' });
  });
  it('au contact d’un adversaire non perçu, sans autre cible → le frappe à l’aveugle, l’Action prise → passe la main (LDB 14 l.79 ; CRB 024 l.31)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 });
    const h = mk('h', 'groupe', { x: 6, y: 5 });
    expect(chooseEnemyAction(input(e, [h], { perceived: () => new Set() }))).toMatchObject({ kind: 'melee', targetId: 'h' });
    expect(chooseEnemyAction(input(e, [h], { perceived: () => new Set(), sansAction: true })).kind).toBe('fin');
  });
  it('aucun héros perçu mais des adversaires EXISTENT → avance vers le plus proche non perçu (anti-immobilisme), sans tirer/lancer dessus', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { movement: 3 });
    const h = mk('h', 'groupe', { x: 5, y: 10 });
    const a = chooseEnemyAction(input(e, [h], { perceived: () => new Set() }));
    expect(a.kind).toBe('deplacement'); // se rapproche au lieu de planter
    if (a.kind === 'deplacement') {
      expect(a.thenTargetId).toBe('h');
      expect(manhattan(a.to, h.pos!)).toBeLessThan(manhattan(e.pos!, h.pos!)); // a réduit la distance
    }
  });
  it('plus AUCUN adversaire (combat fini) → passe la main', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 });
    expect(chooseEnemyAction(input(e, [])).kind).toBe('fin');
  });
  it('aucun héros perçu ET encerclé (aucun mouvement) → passe la main', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { movement: 4 });
    const h = mk('h', 'groupe', { x: 1, y: 1 });
    const blocked = new Set(['4,5', '6,5', '5,4', '5,6', '4,4', '6,4', '4,6', '6,6']); // 8 voisins bloqués (encerclement complet, grille 8-connexe)
    expect(chooseEnemyAction(input(e, [h], { perceived: () => new Set(), env: { blocked } })).kind).toBe('fin');
  });
  it('perçoit une cible au tir → la vise', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { weapons: [RANGED] });
    const seen = mk('seen', 'groupe', { x: 5, y: 9 });
    expect(chooseEnemyAction(input(e, [seen], { perceived: () => new Set(['5,9,0']) })).kind).toBe('tir');
  });
});

describe("IA — départ où l'empreinte ne tient pas (`walkReachableFrom`)", () => {
  // Créature aquatique de mêlée DANS l'eau (0,1), héros sur l'herbe à 7 cases : la marche de l'IA (sans nage) en sort.
  const s = emptyScene('scene-test', 9, 3);
  s.layers[0].tiles[1 * 9 + 0] = 'eau';
  const e = mk('e', 'ennemis', { x: 0, y: 1 }, { movement: 4, traits: [{ id: 'aquatique' }] });
  const h = mk('h', 'groupe', { x: 7, y: 1 });
  for (const [cas, perceived] of [['cible perçue', undefined], ['aucune cible perçue (anti-immobilisme)', new Set<string>()]] as const) {
    it(`${cas} : sort vers sa cible`, () => {
      const a = chooseEnemyAction(input(e, [h], { scene: s, ...(perceived ? { perceived: () => perceived } : {}) }));
      expect(a.kind).toBe('deplacement');
      if (a.kind === 'deplacement') {
        expect(a.thenTargetId).toBe('h');
        expect(manhattan(a.to, h.pos!)).toBeLessThan(manhattan(e.pos!, h.pos!));
      }
    });
  }
});

describe('IA — contact plein : celui qui n’a pas de place attend derrière les siens (MyEdO/game#7721)', () => {
  it('il avance au plus près, puis se tient à sa place', () => {
    const h = mk('h', 'groupe', { x: 5, y: 0 });
    const siens = [4, 5, 6].map((x) => mk(`a${x}`, 'ennemis', { x, y: 1 }));
    const blocked = new Set(['4,0', '5,0', '6,0', ...siens.map((c) => `${c.pos!.x},${c.pos!.y}`)]);
    let pos = { x: 5, y: 9 };
    const places: number[][] = [];
    for (let tour = 0; tour < 12; tour++) {
      const e = mk('e', 'ennemis', pos);
      const a = chooseEnemyAction(input(e, [h], { squad: siens, combatants: [e, h, ...siens], env: { blocked } }));
      if (a.kind === 'deplacement') pos = { x: a.to.x, y: a.to.y };
      places.push([pos.x, pos.y]);
    }
    expect(Math.max(Math.abs(pos.x - 5), pos.y), 'au second rang').toBe(2);
    expect(new Set(places.slice(2).map(String)).size, places.join(' ')).toBe(1);
  });
});

describe('IA — chaque arme de tir tenue a sa charge (#4835)', () => {
  // LDB 62 l.333 ; LDB 14 l.78
  const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 45, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as Combatant['characteristics'];
  const pistolet = (uid: string, hand: 'main' | 'secondaire', loaded: boolean): Weapon =>
    ({ label: 'Pistolet', uid, hand, hands: 1, type: 'distance', damage: { plusBF: false, flat: 8 }, range: 20, reload: 1, loaded, qualities: [] });
  const tireur = (principal: boolean, secondaire: boolean) => mk('e', 'ennemis', { x: 5, y: 5 }, {
    characteristics: CHARS, weapons: [pistolet('p1', 'main', principal), pistolet('p2', 'secondaire', secondaire)],
  });
  const cible = () => mk('h', 'groupe', { x: 5, y: 8 }, { characteristics: CHARS });

  it('principal vide, secondaire chargé → tire avec le secondaire', () => {
    expect(chooseEnemyAction(input(tireur(false, true), [cible()]))).toEqual({ kind: 'tir', targetId: 'h', weaponUid: 'p2' });
  });
  it('les deux chargés → tire avec le principal, sans pénalité de main secondaire', () => {
    expect(chooseEnemyAction(input(tireur(true, true), [cible()]))).toEqual({ kind: 'tir', targetId: 'h', weaponUid: 'p1' });
  });
  it('les deux vides → recharge', () => {
    expect(chooseEnemyAction(input(tireur(false, false), [cible()]))).toEqual({ kind: 'rechargement' });
  });
});

describe('IA — Maniement de deux armes (LDB 10 l.763-769)', () => {
  const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 45, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as Combatant['characteristics'];
  const pistolet = (uid: string, hand: 'main' | 'secondaire'): Weapon =>
    ({ label: 'Pistolet', uid, hand, hands: 1, type: 'distance', damage: { plusBF: false, flat: 8 }, range: 20, reload: 1, loaded: true, qualities: [] });
  const dague: Weapon = { label: 'Dague', uid: 'd', hand: 'secondaire', hands: 1, type: 'melee', damage: { plusBF: true, flat: 2 }, qualities: [] };
  const p1 = pistolet('p1', 'main');
  const p2 = pistolet('p2', 'secondaire');
  const tireur = (secondaire: Weapon) => mk('e', 'ennemis', { x: 5, y: 5 }, { characteristics: CHARS, weapons: [p1, secondaire] });
  const cibles = () => [mk('h1', 'groupe', { x: 5, y: 8 }, { characteristics: CHARS }), mk('h2', 'groupe', { x: 6, y: 8 }, { characteristics: CHARS })];

  it('paire de deux pistolets chargés, deux cibles en portée → tir des deux armes au principal', () => {
    expect(chooseEnemyAction(input(tireur(p2), cibles(), { paireDesDeuxArmes: { principale: p1, secondaire: p2 } })))
      .toMatchObject({ kind: 'tir', weaponUid: 'p1', deuxArmes: true });
  });
  it('sans paire en entrée (pas de Talent) → tir simple', () => {
    expect(chooseEnemyAction(input(tireur(p2), cibles()))).toEqual({ kind: 'tir', targetId: expect.any(String), weaponUid: 'p1' });
  });
  it('arme secondaire sans cible atteignable depuis la case → aucun tir des deux armes', () => {
    expect(chooseEnemyAction(input(tireur(dague), cibles(), { paireDesDeuxArmes: { principale: p1, secondaire: dague } })))
      .toEqual({ kind: 'tir', targetId: expect.any(String), weaponUid: 'p1' });
  });
});
