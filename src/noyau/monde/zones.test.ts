/**
 * Zones persistantes (Jalon 2.6 L11) : géométrie, TTL, traversée (Mur de feu, LDB 47),
 * occupation par Round (Grands feux d'U'Zhul, LDB 47), mitigation des Dégâts (BE + PA corps).
 */
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../../engine/types';
import type { RNG } from '../../engine/dice';
import {
  wallTiles,
  discTiles,
  decayZones,
  losBlockingTiles,
  sceneZonesToBattle,
  zoneCovers,
  casesBarrees,
  type BattleZone,
} from './zones';
import type { SceneEffectZone } from './scene';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { deFixe } from '../../engine/dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { faitsDe } from '../../engine/faits';
import { catalogueDuBanc } from '../banc.testkit';
import {
  surLOccupant,
  passerUnRoundDansLesZones,
  traverserLesZones,
} from './zones.testkit';

const rng: RNG = deFixe(5) as RNG;
const SORT_DE_ZONE = 'sort-de-zone-du-catalogue-de-test';
const TRAITS_DE_GHUR = collectionDuCatalogue('traits', catalogueDuBanc()).filter(({ id }) => id === 'manifestation-de-ghur');
const CAT = catalogueDeTest({
  'traits.json': TRAITS_DE_GHUR,
  'etats.json': collectionDuCatalogue('etats', catalogueDuBanc())
    .filter(({ id }) => id === 'brise' || id === 'en-flammes'),
  'spells.json': [{
    id: SORT_DE_ZONE, type: 'spells', label: 'Zone de test', famille: 'arcane', ecole: 'Arcanes',
    subType: null, domain: { id: 'bete' }, cn: null, range: null, target: null, duration: null,
    desc: 'Sort de test.', source: { book: 'livre-de-base', page: 1 },
  }],
});

function mk(over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'c', name: 'Cobaye', camp: 'ennemis', size: 'moyenne', advantage: elanFixe(0),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 },
    conditions: [], skills: [], talents: [], traits: [], groups: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    movement: 4, wounds: blessuresDeBase(12), pos: { x: 5, y: 5 },
    ...over,
  }) as unknown as Combatant;
}

describe('wallTiles — Mur de feu perpendiculaire à l’axe lanceur→centre', () => {
  it('axe horizontal → mur vertical centré, longueur exacte', () => {
    const t = wallTiles({ x: 0, y: 5 }, { x: 4, y: 5 }, 3);
    expect(t).toContainEqual({ x: 4, y: 4 });
    expect(t).toContainEqual({ x: 4, y: 5 });
    expect(t).toContainEqual({ x: 4, y: 6 });
    expect(t).toHaveLength(3);
  });
  it('axe diagonal → perpendiculaire diagonale', () => {
    const t = wallTiles({ x: 0, y: 0 }, { x: 3, y: 3 }, 3);
    expect(t).toContainEqual({ x: 3, y: 3 });
    expect(t).toHaveLength(3);
  });
});

describe('decayZones — durée en Rounds', () => {
  it('décrémente, dissipe à 0, et dit la dissipation par la zone nommée', () => {
    const SRC = { kind: 'sort', id: 'sort-de-la-fixture-6926' } as const;
    expect(decayZones([
      { label: 'Fumée', tiles: [{ x: 1, y: 1 }], duration: { scale: 'rounds', left: 2 } },
      { label: 'Mur (fixture)', source: SRC, tiles: [{ x: 2, y: 2 }], duration: { scale: 'rounds', left: 1 } },
    ], 0)).toEqual({
      zones: [{ label: 'Fumée', tiles: [{ x: 1, y: 1 }], duration: { scale: 'rounds', left: 1 } }],
      finies: [{ label: 'Mur (fixture)', source: SRC, tiles: [{ x: 2, y: 2 }], duration: { scale: 'rounds', left: 0 } }],
      sols: [],
      journal: [{ sorte: 'zone', zone: { entite: SRC, libelle: 'Mur (fixture)' }, issue: 'dissipee' }],
    });
  });
});

describe('priseDeLaTraversee — « Quiconque traverse le mur de feu » (LDB 47)', () => {
  const wall: BattleZone = {
    label: 'Mur de feu', tiles: [{ x: 4, y: 4 }, { x: 4, y: 5 }, { x: 4, y: 6 }], duration: { scale: 'rounds', left: 3 },
    onCross: surLOccupant({ op: 'wounds', amount: { bonusOf: 'force-mentale' }, ignoreTB: false, ignoreAP: false }, { op: 'condition', id: { id: 'en-flammes' } }),
    casterId: 'w',
  };
  const caster = mk({ id: 'w', label: 'Pyromancien', characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 } as Combatant['characteristics'] });
  it('chemin qui traverse : BFM Dégâts (mitigés BE) + En flammes, UNE fois par zone', () => {
    const m = mk({ id: 'm', label: 'Brigand' }); // E 30 → BE 3 ; FM lanceur 40 → 4 Dégâts → 1 PB
    const lines = traverserLesZones([wall], m, [{ x: 3, y: 5 }, { x: 4, y: 5 }, { x: 5, y: 5 }], () => caster, rng, CAT);
    expect(m.wounds.current).toBe(11);
    expect(m.conditions.some((c) => c.id === 'en-flammes')).toBe(true);
    const source = { libelle: 'Mur de feu' };
    expect(lines).toEqual([
      { sorte: 'fait', fait: { genre: 'blessures', cible: 'm', camp: 'ennemis', valeur: -1, mitigation: { pa: 'touches', be: 'deduit' } }, nom: 'Brigand', source },
      { sorte: 'fait', fait: { genre: 'etat', cible: 'm', camp: 'ennemis', id: 'en-flammes', valeur: 1 }, nom: 'Brigand', source },
    ]);
  });
  // LDB 48 l.286 ; #1595 c.6240485441 Q2.
  it('BE + PA ≥ BFM : la traversée ne coûte aucune Blessure, En flammes reste', () => {
    const m = mk({ id: 'm3', label: 'Blindé', armour: { tete: 1, brasG: 1, brasD: 1, corps: 1, jambeG: 1, jambeD: 1 } as Combatant['armour'] }); // BE 3 + PA 1 = BFM 4
    traverserLesZones([wall], m, [{ x: 3, y: 5 }, { x: 4, y: 5 }, { x: 5, y: 5 }], () => caster, rng, CAT);
    expect(m.wounds.current).toBe(12);
    expect(m.conditions.some((c) => c.id === 'en-flammes')).toBe(true);
  });
  it('chemin qui contourne : rien', () => {
    const m = mk({ id: 'm2' });
    const lines = traverserLesZones([wall], m, [{ x: 3, y: 8 }, { x: 4, y: 8 }, { x: 5, y: 8 }], () => caster, rng, CAT);
    expect(m.wounds.current).toBe(12);
    expect(lines).toHaveLength(0);
  });
});

describe('prisesDuRound — « Quiconque se trouve dans la ZdE au début d’un Round » (Grands feux)', () => {
  const fire: BattleZone = {
    label: "Grands feux d'U'Zhul", tiles: discTiles({ x: 5, y: 5 }, 2), duration: { scale: 'rounds', left: 4 },
    perRound: surLOccupant({ op: 'wounds', amount: { dice: { n: 1, sides: 10, plus: 6 } }, ignoreTB: false, ignoreAP: true }, { op: 'condition', id: { id: 'en-flammes' } }),
  };
  it('occupant : 1d10+6 Dégâts ignorant les PA (mitigés BE) + 1 En flammes', () => {
    const inZone = mk({ id: 'a', pos: { x: 6, y: 5 }, armour: { tete: 9, brasG: 9, brasD: 9, corps: 9, jambeG: 9, jambeD: 9 } as Combatant['armour'] });
    const outZone = mk({ id: 'b', pos: { x: 20, y: 20 } });
    const ticks = passerUnRoundDansLesZones([fire], [inZone, outZone], rng, CAT);
    // d10 scripté = 5 → 11 Dégâts − BE 3 = 8 (PA 9 ignorées)
    expect(inZone.wounds.current).toBe(4);
    expect(inZone.conditions.some((c) => c.id === 'en-flammes')).toBe(true);
    expect(outZone.wounds.current).toBe(12);
    expect(faitsDe(ticks.map((t) => t.entree))).toContainEqual(expect.objectContaining({ genre: 'blessures', cible: 'a', valeur: -8, mitigation: { pa: 'ignores', be: 'deduit' } }));
    expect(ticks.every((t) => t.combatant.id === 'a')).toBe(true); // chaque ligne porte son combattant
  });
});

describe('le tour qu’une zone fait perdre a pour cause l’entité qui l’a posée (#5876)', () => {
  it('à chaque Round comme à la traversée, l’occupant perd son tour au nom du sort de la zone', () => {
    const source = { kind: 'sort' as const, id: SORT_DE_ZONE };
    const zone: BattleZone = { label: 'Zone de test', tiles: [{ x: 5, y: 5 }], duration: { scale: 'rounds', left: 1 }, source, perRound: surLOccupant({ op: 'loseTurn' }), onCross: surLOccupant({ op: 'loseTurn' }) };
    const occupant = mk();
    passerUnRoundDansLesZones([zone], [occupant], rng, CAT);
    expect([occupant.loseNextAction, occupant.loseNextMovement]).toEqual([{ ...source, cause: 'perdue' }, source]);
    const passant = mk({ pos: { x: 4, y: 5 } });
    traverserLesZones([zone], passant, [{ x: 5, y: 5 }], () => undefined, rng, CAT);
    expect([passant.loseNextAction, passant.loseNextMovement]).toEqual([{ ...source, cause: 'perdue' }, source]);
  });
});

describe('immunité au Domaine du sort qui pose une zone', () => {
  it('le Domaine figé sur la zone décide de la traversée et du Round', () => {
    const ops: GameOp[] = [{ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }];
    const zone: BattleZone = {
      label: 'Zone de test', tiles: [{ x: 5, y: 5 }], duration: { scale: 'rounds', left: 1 }, source: { kind: 'sort', id: SORT_DE_ZONE },
      domain: { id: 'bete' }, onCross: surLOccupant(...ops), perRound: surLOccupant(...ops),
    };
    const zoneDuFeu: BattleZone = { ...zone, domain: { id: 'feu' } };
    const protege = mk({ traits: [{ id: 'manifestation-de-ghur' }] });
    traverserLesZones([zone], protege, zone.tiles, () => undefined, rng, CAT);
    passerUnRoundDansLesZones([zone], [protege], rng, CAT);
    expect(protege.wounds.current).toBe(12);

    const expose = mk({ traits: [{ id: 'manifestation-de-ghur' }] });
    traverserLesZones([zoneDuFeu], expose, zone.tiles, () => undefined, rng, CAT);
    passerUnRoundDansLesZones([zoneDuFeu], [expose], rng, CAT);
    expect(expose.wounds.current).toBe(6);
  });
});

describe('GameOp[] dans une zone — wounds mitigé + condition unlessCondition (traversée & perRound)', () => {
  // Zone authorée en vocabulaire UNIQUE : op:'wounds' mitigé (BE+PA déduits) + op:'condition' entretenu.
  const ward: BattleZone = {
    label: 'Brasier corrosif', tiles: discTiles({ x: 5, y: 5 }, 1), duration: { scale: 'rounds', left: 3 },
    onCross: surLOccupant({ op: 'wounds', amount: 8, ignoreTB: false, ignoreAP: false }, { op: 'condition', id: { id: 'brise' }, unlessCondition: { id: 'brise' } }),
    perRound: surLOccupant({ op: 'wounds', amount: 8, ignoreTB: false, ignoreAP: false }, { op: 'condition', id: { id: 'brise' }, unlessCondition: { id: 'brise' } }),
  };
  it('priseDeLaTraversee : 8 − BE 3 − PA 2 = 3 Blessures + Brisé entretenu sans empiler', () => {
    const m = mk({ id: 'm', pos: { x: 4, y: 5 }, armour: { tete: 0, brasG: 0, brasD: 0, corps: 2, jambeG: 0, jambeD: 0 } as Combatant['armour'] });
    traverserLesZones([ward], m, [{ x: 4, y: 5 }, { x: 5, y: 5 }, { x: 6, y: 5 }], () => undefined, rng, CAT);
    expect(m.wounds.current).toBe(9); // 12 − 3
    expect(m.conditions.filter((c) => c.id === 'brise').reduce((a, c) => a + (c.value ?? 1), 0)).toBe(1);
    traverserLesZones([ward], m, [{ x: 4, y: 5 }, { x: 5, y: 5 }], () => undefined, rng, CAT);
    expect(m.conditions.filter((c) => c.id === 'brise').reduce((a, c) => a + (c.value ?? 1), 0)).toBe(1); // unlessCondition : pas empilé
  });
  it('prisesDuRound : même mitigation + Brisé entretenu pour l’occupant', () => {
    const c = mk({ id: 'a', pos: { x: 5, y: 5 }, armour: { tete: 0, brasG: 0, brasD: 0, corps: 2, jambeG: 0, jambeD: 0 } as Combatant['armour'] });
    passerUnRoundDansLesZones([ward], [c], rng, CAT);
    expect(c.wounds.current).toBe(9);
    passerUnRoundDansLesZones([ward], [c], rng, CAT);
    expect(c.wounds.current).toBe(6); // 2e tick : encore 3 Blessures
    expect(c.conditions.filter((x) => x.id === 'brise').reduce((a, x) => a + (x.value ?? 1), 0)).toBe(1); // entretenu
  });
});

describe('sceneZonesToBattle — les zones DESCRIPTIVES (#782) ne polluent jamais le combat', () => {
  it('zone descriptive {id,label,area} sans champ mécanique : absente de battle.zones', () => {
    const room: SceneEffectZone = { id: 'salle', label: 'Salle du trône', area: { kind: 'rect', x: 0, y: 0, w: 3, h: 3 } };
    expect(sceneZonesToBattle([room])).toHaveLength(0);
  });
  it('zone avec onCross : toujours convertie (non-régression)', () => {
    const trap: SceneEffectZone = {
      id: 'piege', label: 'Pic', area: { kind: 'rect', x: 0, y: 0, w: 1, h: 1 },
      onCross: [{ op: 'wounds', amount: 3, ignoreTB: false, ignoreAP: false }],
    };
    expect(sceneZonesToBattle([trap])).toHaveLength(1);
  });
  it('zone avec blocksLoS seul : toujours convertie (non-régression)', () => {
    const smoke: SceneEffectZone = { id: 'fumee', label: 'Fumée', area: { kind: 'rect', x: 0, y: 0, w: 1, h: 1 }, blocksLoS: true };
    expect(sceneZonesToBattle([smoke])).toHaveLength(1);
  });
  it('zone avec barriere seule : toujours convertie (non-régression)', () => {
    const ward: SceneEffectZone = { id: 'ward', label: 'Barrière', area: { kind: 'rect', x: 0, y: 0, w: 1, h: 1 }, barriere: {} };
    expect(sceneZonesToBattle([ward])).toHaveLength(1);
  });
});

describe('z-blind — zones authorées d’étage (#799)', () => {
  const trapUpstairs: SceneEffectZone = {
    id: 'piege-etage', label: 'Trappe', area: { kind: 'rect', x: 4, y: 4, w: 1, h: 1 }, z: 1,
    onCross: [{ op: 'wounds', amount: 5, ignoreTB: false, ignoreAP: false }],
    perRound: [{ op: 'condition', id: { id: 'en-flammes' } }],
    barriere: {},
  };
  it('sceneZonesToBattle propage z.z sur chaque case', () => {
    const [bz] = sceneZonesToBattle([trapUpstairs]);
    expect(bz.tiles).toEqual([{ x: 4, y: 4, z: 1 }]);
  });
  it('priseDeLaTraversee : inerte pour un mover au rez (z0), actif pour le même (x,y) à l’étage (z1)', () => {
    const [bz] = sceneZonesToBattle([trapUpstairs]);
    const ground = mk({ id: 'g', pos: { x: 4, y: 4 } });
    traverserLesZones([bz], ground, [{ x: 3, y: 4 }, { x: 4, y: 4 }, { x: 5, y: 4 }], () => undefined, rng, CAT);
    expect(ground.wounds.current).toBe(12); // z0 non touché par une zone z1

    const upstairs = mk({ id: 'u', pos: { x: 4, y: 4, z: 1 } });
    traverserLesZones([bz], upstairs, [{ x: 3, y: 4, z: 1 }, { x: 4, y: 4, z: 1 }, { x: 5, y: 4, z: 1 }], () => undefined, rng, CAT);
    expect(upstairs.wounds.current).toBe(10); // 5 − BE 3 (E 30) = 2 Blessures, même (x,y) mais z1
  });
  it('prisesDuRound : même partition z0/z1', () => {
    const [bz] = sceneZonesToBattle([trapUpstairs]);
    const ground = mk({ id: 'g', pos: { x: 4, y: 4 } });
    const upstairs = mk({ id: 'u', pos: { x: 4, y: 4, z: 1 } });
    const ticks = passerUnRoundDansLesZones([bz], [ground, upstairs], rng, CAT);
    expect(ground.conditions.some((c) => c.id === 'en-flammes')).toBe(false);
    expect(upstairs.conditions.some((c) => c.id === 'en-flammes')).toBe(true);
    expect(ticks.every((t) => t.combatant.id === 'u')).toBe(true);
  });
  it('casesBarrees : la case authorée porte z1 (consommée z-aware par tileKey en aval, combatGeometry.ts)', () => {
    const [bz] = sceneZonesToBattle([trapUpstairs]);
    const tiles = casesBarrees([bz], mk({ id: 'm' }), [], null, CAT);
    expect(tiles).toEqual([{ x: 4, y: 4, z: 1 }]);
  });
  it.each([[2, true], [1, false]])('un corps d’empreinte %i touche le mur par un bord : %s, à la traversée comme au Round (LDB 47 l.28)', (footprint, touche) => {
    const mur: BattleZone = { label: 'Mur', tiles: [{ x: 5, y: 5 }], duration: { scale: 'rounds', left: 2 }, onCross: surLOccupant({ op: 'wounds', amount: 4 }) };
    const corps = mk({ id: 'corps', pos: { x: 4, y: 4 }, footprint });
    expect(zoneCovers(mur, corps)).toBe(touche);
    expect(traverserLesZones([mur], corps, [{ x: 4, y: 4 }], () => undefined, rng, CAT).length > 0).toBe(touche);
  });

  it('zoneCovers : rétro-compat z absent des deux côtés = z0 (aucune régression du legacy sans z)', () => {
    const wall: BattleZone = { label: 'Mur de feu', tiles: [{ x: 4, y: 4 }], duration: { scale: 'rounds', left: 3 } };
    expect(zoneCovers(wall, { pos: { x: 4, y: 4 } })).toBe(true);
    expect(zoneCovers(wall, { pos: { x: 4, y: 4, z: 1 } })).toBe(false);
  });
});

describe('losBlockingTiles — seules les zones opaques bloquent la vue', () => {
  it('fumée opaque vs feu transparent', () => {
    const tiles = losBlockingTiles([
      { label: 'Fumée', tiles: [{ x: 1, y: 1 }], duration: { scale: 'rounds', left: 2 }, blocksLoS: true },
      { label: 'Mur de feu', tiles: [{ x: 2, y: 2 }], duration: { scale: 'rounds', left: 2 } },
    ], null);
    expect(tiles).toEqual([{ x: 1, y: 1 }]);
  });
  it('percée, elle ne bloque plus ; en l’air, chaque case dit son altitude (DPG 34 l.183 ; LDB 85 l.437)', () => {
    const fumees = [{ label: 'Au sol', tiles: [{ x: 1, y: 1 }], duration: { scale: 'rounds' as const, left: 2 }, blocksLoS: true }, { label: 'En l’air', tiles: [{ x: 2, y: 2 }], duration: { scale: 'rounds' as const, left: 2 }, blocksLoS: true, vapeur: true, altitude: 90 }];
    expect([losBlockingTiles(fumees, null), losBlockingTiles(fumees, 'toutes')]).toEqual([[{ x: 1, y: 1 }, { x: 2, y: 2, altitude: 90 }], [{ x: 1, y: 1 }]]);
  });
});
