/**
 * `castCommitZone` (`src/noyau/combat/lancement.ts`) — le lanceur au sein de sa propre Zone d'Effet
 * (`SpellTarget` kind:'area', `src/engine/spellRange.ts`) :
 *  - PAR DÉFAUT il est touché comme tout autre combattant (LDB 47 l.28, « Les Sorts marqués ZdE
 *    affectent tous les individus à l'intérieur de ce diamètre ») ;
 *  - `excludesCaster: true` l'exclut de la ZdE (Vents de Magie 11 l.418 « Ce Sort ne vous affecte pas »,
 *    Vents de Magie 07 l.420 « hormis vous »).
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { castCommitZone } from './combat/lancement';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import type { Combatant } from '../engine/types';
import type { CastResult } from '../engine/magic';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { incantationPosee } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';

/** ZdE d'un rayon de 2 m : une case autour du centre à 2 m par case. */
const PORTEE = { kind: 'distance', value: 40, unite: 'm' } as const;
const DEGATS = sortDeTest('zone-de-degats', {
  range: PORTEE, target: { kind: 'area', span: 'radius', metres: 2 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }] } },
});
const FORCE_SAUF_LANCEUR = sortDeTest('force-sauf-au-lanceur', {
  range: PORTEE, target: { kind: 'area', span: 'radius', metres: 2, excludesCaster: true, affects: { kind: 'relation', who: 'target', is: 'allie' } },
  duration: { kind: 'rounds', value: 3 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'force', mod: 30 }] } },
});
poserLesSorts(DEGATS, FORCE_SAUF_LANCEUR);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const okCast = (): CastResult => ({ cast: true, roll: 11, target: 80, sl: drFixe(4), isCritical: false, isFumble: false });

function caster(x: number, y: number, spellId: string, id = 'caster'): Combatant {
  const h = herosDeScenario(idsDeTest, 'sorcier');
  h.id = id; h.label = id; h.pos = { x, y, z: 0 };
  poserLesBlessures(h, blessuresDeBase(99, 99, h));
  const sk = h.skills.find((s) => s.id === 'langue');
  if (sk) sk.advances = Math.max(sk.advances, 40);
  else h.skills.push({ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 } as never);
  h.spells = [spellId, ...(h.spells ?? [])];
  return h;
}

const mk = (id: string, camp: 'groupe' | 'ennemis', x: number, y: number, wounds = 40): Combatant =>
  (blessuresSurLeProfil({ id, label: id, name: id, camp, pos: { x, y, z: 0 }, wounds: blessuresDeBase(wounds), advantage: elanFixe(0),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, conditions: [], traits: [], talents: [], skills: [], weapons: [] })) as unknown as Combatant;
const ally = (id: string, x: number, y: number, wounds = 40): Combatant => mk(id, 'groupe', x, y, wounds);
// Ennemi hors ZdE, présent pour que le combat reste actif (une Victoire immédiate purgerait les
// `activeEffects` de fin de combat, faussant la mesure).
const distantFoe = (): Combatant => mk('FOE', 'ennemis', 40, 40, 40);

function setupBattle(c: Combatant, others: Combatant[], spellId: string, missile: boolean) {
  const battle = {
    combatants: [c, ...others], order: [c.id, ...others.map((o) => o.id)], baseOrder: [c.id, ...others.map((o) => o.id)],
    turn: 0, round: 1, action: 'incantation', selectedSpellId: spellId, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
  } as never;
  banc.setState({ battle, scene: undefined, party: [] });
  banc.setState({
    ...incantationPosee({
      casterId: c.id, targetId: c.id, spellId, missile,
      result: okCast() as never,
      zone: { center: null, placing: true },
    } as never),
  });
}

const combatant = (id: string) => banc.getState().battle!.combatants.find((cc) => cc.id === id)!;

describe("castCommitZone — le lanceur dans sa propre Zone d'Effet", () => {
  beforeEach(() => {
    banc.getState().ensemencerLeTirage(17);
  });

  it("sans excludesCaster : une ZdE de dégâts touche le lanceur ET un allié à son côté (LDB 47 l.28)", () => {
    const c = caster(5, 5, DEGATS.id);
    const a = ally('ALLIE', 6, 5);
    setupBattle(c, [a, distantFoe()], DEGATS.id, false);
    castCommitZone(banc.getState, banc.setState, { x: 5, y: 5 });
    expect(combatant('caster').wounds.current).toBeLessThan(99);
    expect(combatant('ALLIE').wounds.current).toBeLessThan(40);
  });

  it('avec excludesCaster : le lanceur au CENTRE de sa propre ZdE est épargné, un allié à son côté ne l\'est pas', () => {
    const c = caster(5, 5, FORCE_SAUF_LANCEUR.id);
    const a = ally('ALLIE', 6, 5);
    setupBattle(c, [a, distantFoe()], FORCE_SAUF_LANCEUR.id, false);
    castCommitZone(banc.getState, banc.setState, { x: 5, y: 5 });
    expect(combatant('caster').activeEffects?.some((e) => e.characteristic === 'force')).not.toBe(true);
    expect(combatant('ALLIE').activeEffects?.some((e) => e.characteristic === 'force')).toBe(true);
  });
});
