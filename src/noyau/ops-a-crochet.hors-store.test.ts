/**
 * #5676 — une op à crochet que la grammaire admet est jouée par le site qui la porte :
 *  - la zone d'un Test déclenché résolu INLINE (fin de Round, porteur que personne ne tient) passe par le walker de
 *    combat dès qu'un store est là (`resolveInlineFlowTest` → `applyTriggeredTestBranch`) ;
 *  - la zone d'un sort lancé par l'Effet d'auteur `castSpell` `mode: 'forcerLaReussite'` est posée comme au lancer
 *    (`lancerLeSortGaranti` → `poserLaZoneDuSort`).
 */
import { describe, it, expect, vi } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { applyTriggeredEffects } from './triggeredEffects';
import { runFlow, jouerFlowEntier } from './combatEffects';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import * as donnees from '../data';
import { makeRNG } from '../engine/dice';
import type { Flow, TriggeredEffect } from '../engine/flowCore';
import type { Combatant } from '../engine/types';

const ZONE = { op: 'zone', shape: 'disc', radiusMeters: 2, blocksLoS: true, durationRounds: 3 } as const;
const feuilleDeZone = { kind: 'effet', effet: { type: 'ops', ops: [ZONE] } } as const;

/** Les zones de la bataille du banc, par durée et par la case qu'elles couvrent. */
const zonesEn = (zones: readonly { rounds: number; tiles: readonly { x: number; y: number }[] }[] | undefined, x: number, y: number) =>
  (zones ?? []).map((z) => ({ rounds: z.rounds, couvre: z.tiles.some((t) => t.x === x && t.y === y) }));

const bataille = (combatants: Combatant[]) => ({ party: combatants, battle: { combatants, zones: [], round: 1 } as never });

describe('zone de la branche d’un Test déclenché résolu inline (#5676)', () => {
  it('fin de Round, porteur que personne ne tient : la zone se pose au porteur, pour sa durée', () => {
    const porteur = combattantDeTest({ id: 'porteur', kind: 'ennemi', pos: { x: 4, y: 4 } });
    const banc = ouvrirLeBanc({ etat: bataille([porteur]) });
    const effet: TriggeredEffect = {
      trigger: 'onRoundEnd', on: 'soi',
      flow: { kind: 'test', test: { characteristic: 'force-mentale' }, reussite: feuilleDeZone, echec: feuilleDeZone } as never,
    };
    applyTriggeredEffects(banc.getState, porteur, [effet], 'onRoundEnd', { rng: makeRNG(1), set: banc.setState, deferInteractiveTest: true });
    expect(zonesEn(banc.getState().battle?.zones, 4, 4)).toEqual([{ rounds: 3, couvre: true }]);
  });
});

describe('zone d’un sort lancé par `castSpell` forcerLaReussite (#5676)', () => {
  const sort = {
    id: 'sort-de-zone-5676', label: 'Zone de test', family: 'arcane', ecole: 'Arcanes', subType: null,
    cn: 2, range: null, target: null, duration: null,
    effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', perRound: [{ op: 'heal', amount: 1 }] }] } },
  };

  it('la zone du sort se pose à son ancrage', () => {
    const ns = donnees as unknown as Record<string, unknown>;
    const vrai = ns.findSpellById as (id: string) => unknown;
    vi.spyOn(ns, 'findSpellById', 'get').mockReturnValue((id: string) => (id === sort.id ? sort : vrai(id)));
    const lanceur = combattantDeTest({ id: 'lanceur', kind: 'heros', pos: { x: 2, y: 2 } });
    const cible = combattantDeTest({ id: 'cible', kind: 'ennemi', pos: { x: 6, y: 2 } });
    const banc = ouvrirLeBanc({ etat: bataille([lanceur, cible]) });
    const garanti = { kind: 'effet', effet: { type: 'castSpell', casterId: lanceur.id, sort: { id: sort.id }, targetId: cible.id, mode: 'forcerLaReussite' } } as unknown as Flow;
    try {
      jouerFlowEntier(runFlow(banc.getState, banc.setState, garanti));
    } finally { vi.restoreAllMocks(); }
    expect((banc.getState().battle?.zones ?? []).map((z) => z.perRound)).toEqual([[{ op: 'heal', amount: 1 }]]);
  });
});
