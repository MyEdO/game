/**
 * Zones d'effet AUTHORÉES (pièges/hasards posés dans l'éditeur). Réutilisent le runtime des zones de
 * Sort : `sceneZonesToBattle` convertit `Scene.effectZones` → `BattleZone` PERMANENTES (pas de TTL),
 * appliquées par `priseDeLaTraversee` (traversée) / `prisesDuRound` (stationnement). `lancerLeCombat` les sème.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import type { Combatant } from '../engine/types';
import type { RNG } from '../engine/dice';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Scene } from './monde/scene';
import {
  zoneAreaTiles,
  sceneZonesToBattle,
  decayZones,
  casesBarrees,
  type BattleZone,
} from './monde/zones';
import { occupied } from './monde/combatGeometry';
import type { BattleState } from './etatDeBataille';
import { deFixe } from '../engine/dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { spellEffectOps } from '../engine/flowCore';
import { gestesDesEffets } from '../engine/gesteOffert';
import {
  passerUnRoundDansLesZones,
  traverserLesZones,
} from './monde/zones.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const rng: RNG = deFixe(5) as RNG;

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

describe('zoneAreaTiles — rect plein / disque de Chebyshev', () => {
  it('rectangle : toutes les cases de la boîte', () => {
    const t = zoneAreaTiles({ kind: 'rect', x: 2, y: 3, w: 2, h: 2 });
    expect(t).toHaveLength(4);
    expect(t).toContainEqual({ x: 2, y: 3 });
    expect(t).toContainEqual({ x: 3, y: 4 });
  });
  it('disque rayon 1 → 3×3 cases', () => {
    expect(zoneAreaTiles({ kind: 'disc', cx: 5, cy: 5, radius: 1 })).toHaveLength(9);
  });
});

describe('l’État d’où viennent les effets d’une zone (EDO 32 l.89)', () => {
  it('qui échoue à son Test de Round reçoit l’État, et le geste qu’elle offre en porte la fiche', () => {
    const [zone] = sceneZonesToBattle([{ id: 'fumee', label: 'La fumée', area: { kind: 'rect', x: 5, y: 5, w: 1, h: 1 }, etat: { id: 'extenue' },
      perRound: [{ op: 'gesteOffert', sansEcheance: true, flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'removeCondition', id: { id: 'extenue' }, value: 1 }] } } }] }]);
    const c = mk();
    passerUnRoundDansLesZones([zone], [c], rng);
    expect(gestesDesEffets(c, catalogueDuProcessus()).map((g) => g.id)).toEqual(['etats/extenue']);
  });
});

describe('sceneZonesToBattle — zones authorées → BattleZone PERMANENTES', () => {
  it('porte tiles + onCross/perRound + permanent', () => {
    const [z] = sceneZonesToBattle([
      {
        id: 'trap1', label: 'Pieux dissimulés', area: { kind: 'rect', x: 4, y: 4, w: 1, h: 1 },
        onCross: [{ op: 'wounds', amount: 7, ignoreTB: false, ignoreAP: true }],
      },
    ]);
    expect(z.duration).toEqual({ scale: 'permanent' });
    expect(z.tiles).toEqual([{ x: 4, y: 4 }]);
    expect(spellEffectOps(z.onCross)[0]).toMatchObject({ op: 'wounds', amount: 7 });
  });
  // EDO 32 l.89
  it('le Test de chaque Round (`roundTest`) décide de `perRound` : son échec seul le joue', () => {
    const [z] = sceneZonesToBattle([
      { id: 'fumee', label: 'Fumée', area: { kind: 'rect', x: 4, y: 4, w: 1, h: 1 }, roundTest: { skill: { id: 'resistance' }, difficulty: 'intermediaire' }, perRound: [{ op: 'condition', id: { id: 'extenue' } }] },
    ]);
    expect(z.perRound).toMatchObject({ kind: 'test', test: { skill: { id: 'resistance' } }, reussite: { etapes: [] }, echec: { effet: { ops: [{ op: 'condition' }] } } });
  });
  it('liste absente → []', () => {
    expect(sceneZonesToBattle(undefined)).toEqual([]);
  });
});

describe('decayZones — les pièges authorés (permanent) ne se dissipent JAMAIS', () => {
  it('la zone temporaire tombe, la permanente survit intacte', () => {
    const { zones } = decayZones([
      { label: 'Brasier', tiles: [{ x: 1, y: 1 }], duration: { scale: 'rounds', left: 1 } },
      { label: 'Fosse à pieux', tiles: [{ x: 2, y: 2 }], duration: { scale: 'permanent' }, onCross: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 5, ignoreTB: false, ignoreAP: false }] } } },
    ], 0);
    expect(zones).toHaveLength(1);
    expect(zones[0].label).toBe('Fosse à pieux');
    expect(zones[0].duration).toEqual({ scale: 'permanent' });
  });
});

describe('runtime : un piège authoré frappe via le runtime des zones de Sort', () => {
  const [trap] = sceneZonesToBattle([
    {
      id: 'acid', label: 'Flaque acide', area: { kind: 'disc', cx: 5, cy: 5, radius: 1 },
      perRound: [{ op: 'wounds', amount: 8, ignoreTB: false, ignoreAP: true }],
      onCross: [{ op: 'wounds', amount: 8, ignoreTB: false, ignoreAP: true }, { op: 'condition', id: { id: 'empoisonne' } }],
    },
  ]);
  it('stationner dedans (perRound) : 8 − BE 3 = 5 Blessures', () => {
    const victim = mk({ id: 'v', pos: { x: 5, y: 5 } });
    passerUnRoundDansLesZones([trap as BattleZone], [victim], rng);
    expect(victim.wounds.current).toBe(7);
  });
  it('traverser (onCross) : Dégâts + État Empoisonné', () => {
    const victim = mk({ id: 'v2', pos: { x: 3, y: 5 } });
    traverserLesZones([trap as BattleZone], victim, [{ x: 4, y: 5 }, { x: 5, y: 5 }, { x: 6, y: 5 }], () => undefined, rng);
    expect(victim.wounds.current).toBe(7);
    expect(victim.conditions.some((c) => c.id === 'empoisonne')).toBe(true);
  });
});

describe('barrières — infranchissables pour les créatures gatées (via occupied)', () => {
  const barrier = (groupes?: string[]): BattleZone => ({ label: 'Cercle de ward', tiles: [{ x: 5, y: 5 }], duration: { scale: 'permanent' }, barriere: {}, ...(groupes ? { qui: { kind: 'any', of: groupes.map((id) => ({ kind: 'has' as const, who: 'target' as const, what: 'group' as const, ref: { id: id as never } })) } } : {}) });
  const battleWith = (zones: BattleZone[]): BattleState => ({ combatants: [], zones } as unknown as BattleState);

  it('sceneZonesToBattle porte la barrière', () => {
    const [z] = sceneZonesToBattle([{ id: 'w', label: 'Ward', area: { kind: 'rect', x: 0, y: 0, w: 1, h: 1 }, barriere: { deuxSens: true }, who: { kind: 'has', who: 'target', what: 'group', ref: { id: 'demon' } } }]);
    expect([z.barriere, z.qui]).toEqual([{ deuxSens: true }, { kind: 'has', who: 'target', what: 'group', ref: { id: 'demon' } }]);
  });

  it('casesBarrees : sans filtre bloque tout le monde ; filtré ne bloque que les Groupes visés', () => {
    expect(casesBarrees([barrier()], mk({ pos: { x: 3, y: 5 }, groups: ['humain'] }), [], null)).toEqual([{ x: 5, y: 5 }]);
    expect(casesBarrees([barrier(['demon'])], mk({ pos: { x: 3, y: 5 }, groups: ['demon'] }), [], null)).toEqual([{ x: 5, y: 5 }]);
    expect(casesBarrees([barrier(['demon'])], mk({ pos: { x: 3, y: 5 }, groups: ['humain'] }), [], null)).toEqual([]);
  });

  it('occupied : un Démon est bloqué par la barrière sacrée, pas un vivant', () => {
    const b = battleWith([barrier(['demon'])]);
    expect(occupied(null, b, mk({ id: 'd', pos: { x: 3, y: 5 }, groups: ['demon'] }), catalogueDuProcessus()).has('5,5')).toBe(true);
    expect(occupied(null, b, mk({ id: 'h', pos: { x: 3, y: 5 }, groups: ['humain'] }), catalogueDuProcessus()).has('5,5')).toBe(false);
  });

  it('occupied : une barrière sans filtre bloque même un vivant', () => {
    expect(occupied(null, battleWith([barrier()]), mk({ id: 'h', pos: { x: 3, y: 5 }, groups: ['humain'] }), catalogueDuProcessus()).has('5,5')).toBe(true);
  });
});

describe('intégration : lancerLeCombat sème les pièges de la scène dans battle.zones', () => {
  it('une scène avec effectZones → zone permanente dans le combat', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const scene: Scene = {
      ...testScene(),
      effectZones: [
        { id: 'pit', label: 'Fosse à pieux', area: { kind: 'rect', x: 16, y: 11, w: 1, h: 1 }, onCross: [{ op: 'wounds', amount: 9, ignoreTB: false, ignoreAP: true }] },
      ],
    };
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(scene);
    banc.getState().lancerLeCombat('enc-mutants');
    const zones = banc.getState().battle!.zones ?? [];
    const pit = zones.find((z) => z.label === 'Fosse à pieux')!;
    expect(pit).toBeTruthy();
    expect(pit.duration).toEqual({ scale: 'permanent' });
    expect(pit.tiles).toEqual([{ x: 16, y: 11 }]);
  });
});
