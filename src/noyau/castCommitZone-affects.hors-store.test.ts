/**
 * `castCommitZone` (`src/noyau/combat/lancement.ts`) — `affects` (`SpellTarget` kind:'area',
 * `src/engine/spellRange.ts`) : la Zone d'Effet déclare EN DONNÉE, par une `Condition` du
 * vocabulaire existant (`src/data/schemas/grammaire/mecanique/`), quels candidats elle retient.
 *  - champ absent = LDB 47 l.28 ;
 *  - champ présent = réserve du texte du Sort (VDM 69 l.180).
 * Cumul avec `excludesCaster` : les deux filtres s'appliquent.
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { castCommitZone } from './combat/lancement';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import type { Combatant } from '../engine/types';
import type { SpellTarget } from '../engine/spellRange';
import type { CastResult } from '../engine/magic';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { incantationPosee } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';

/** ZdE d'un rayon de 2 m (une case autour du centre à 2 m par case) qui donne +30 en Force pour 3 Rounds. */
const AREA: Extract<SpellTarget, { kind: 'area' }> = { kind: 'area', span: 'radius', metres: 2 };
const zoneDeForce = (nom: string, target: SpellTarget) => sortDeTest(nom, {
  range: { kind: 'distance', value: 40, unite: 'm' }, target, duration: { kind: 'rounds', value: 3 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'force', mod: 30 }] } },
});
const ALLIES = zoneDeForce('force-aux-allies', { ...AREA, affects: { kind: 'relation', who: 'target', is: 'allie' } });
const TOUS = zoneDeForce('force-a-tous', AREA);
const GROUPE_SAUF_LANCEUR = zoneDeForce('force-au-groupe', { ...AREA, excludesCaster: true, affects: { kind: 'relation', who: 'target', is: 'groupe' } });
const PORTEURS = zoneDeForce('force-aux-amphibies', { ...AREA, affects: { kind: 'has', who: 'target', what: 'trait', ref: { id: 'amphibie' } } });
const SOI_ET_ALLIES = zoneDeForce('force-a-soi-et-aux-allies', { ...AREA, affects: { kind: 'any', of: [{ kind: 'relation', who: 'target', is: 'soi' }, { kind: 'relation', who: 'target', is: 'allie' }] } });
poserLesSorts(ALLIES, TOUS, GROUPE_SAUF_LANCEUR, PORTEURS, SOI_ET_ALLIES);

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

const mk = (id: string, camp: 'groupe' | 'ennemis', x: number, y: number, traits: { id: string }[] = []): Combatant =>
  (blessuresSurLeProfil({ id, label: id, name: id, camp, pos: { x, y, z: 0 }, wounds: blessuresDeBase(40), advantage: elanFixe(0),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, conditions: [], traits, talents: [], skills: [], weapons: [] })) as unknown as Combatant;
// Ennemi hors ZdE, présent pour que le combat reste actif (une Victoire immédiate purgerait les
// `activeEffects` de fin de combat, faussant la mesure).
const distantFoe = (): Combatant => mk('FOE', 'ennemis', 40, 40);

function setupBattle(c: Combatant, others: Combatant[], spellId: string) {
  const battle = {
    combatants: [c, ...others], order: [c.id, ...others.map((o) => o.id)], baseOrder: [c.id, ...others.map((o) => o.id)],
    turn: 0, round: 1, action: 'incantation', selectedSpellId: spellId, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
  } as never;
  banc.setState({ battle, scene: undefined, party: [] });
  banc.setState({
    ...incantationPosee({
      casterId: c.id, targetId: c.id, spellId, missile: false,
      result: okCast() as never,
      zone: { center: null, placing: true },
    } as never),
  });
}

const combatant = (id: string) => banc.getState().battle!.combatants.find((cc) => cc.id === id)!;
const boosted = (id: string) => combatant(id).activeEffects?.some((e) => e.characteristic === 'force') === true;

function cast(): void {
  castCommitZone(banc.getState, banc.setState, { x: 5, y: 5 });
}

describe("castCommitZone — `affects` : qui la Zone d'Effet retient", () => {
  beforeEach(() => {
    banc.getState().ensemencerLeTirage(17);
  });

  it("affects relation 'allie' : l'allié dans la zone reçoit l'effet, l'ennemi dans la zone ne reçoit rien", () => {
    const c = caster(5, 5, ALLIES.id);
    setupBattle(c, [mk('ALLIE', 'groupe', 6, 5), mk('ENNEMI', 'ennemis', 4, 5), distantFoe()], ALLIES.id);
    cast();
    expect(boosted('ALLIE')).toBe(true);
    expect(boosted('ENNEMI')).toBe(false);
  });

  it('sans affects : allié ET ennemi de la zone reçoivent l\'effet (LDB 47 l.28)', () => {
    const c = caster(5, 5, TOUS.id);
    setupBattle(c, [mk('ALLIE', 'groupe', 6, 5), mk('ENNEMI', 'ennemis', 4, 5), distantFoe()], TOUS.id);
    cast();
    expect(boosted('ALLIE')).toBe(true);
    expect(boosted('ENNEMI')).toBe(true);
  });

  it("affects camp 'party' + excludesCaster : l'allié reçoit, le lanceur non (les deux filtres se cumulent)", () => {
    // `party` retient TOUT héros — le lanceur compris ; seul `excludesCaster` l'écarte.
    const c = caster(5, 5, GROUPE_SAUF_LANCEUR.id);
    setupBattle(c, [mk('ALLIE', 'groupe', 6, 5), mk('ENNEMI', 'ennemis', 4, 5), distantFoe()], GROUPE_SAUF_LANCEUR.id);
    cast();
    expect(boosted('ALLIE')).toBe(true);
    expect(boosted('caster')).toBe(false);
    expect(boosted('ENNEMI')).toBe(false);
  });

  it("affects has trait : seul le porteur du trait reçoit l'effet (forme non-camp — généralité du vocabulaire Condition)", () => {
    const c = caster(5, 5, PORTEURS.id);
    setupBattle(c, [mk('PORTEUR', 'groupe', 6, 5, [{ id: 'amphibie' }]), mk('SANS-TRAIT', 'groupe', 4, 5), distantFoe()], PORTEURS.id);
    cast();
    expect(boosted('PORTEUR')).toBe(true);
    expect(boosted('SANS-TRAIT')).toBe(false);
    expect(boosted('caster')).toBe(false);
  });

  // `any(soi, allie)` retient le LANCEUR. VDM 69 l.113
  it('affects any(soi, allie) : lanceur ET allié boostés, ennemi non', () => {
    const c = caster(5, 5, SOI_ET_ALLIES.id);
    setupBattle(c, [mk('ALLIE', 'groupe', 6, 5), mk('ENNEMI', 'ennemis', 4, 5), distantFoe()], SOI_ET_ALLIES.id);
    cast();
    expect(boosted('caster')).toBe(true);
    expect(boosted('ALLIE')).toBe(true);
    expect(boosted('ENNEMI')).toBe(false);
  });
});
