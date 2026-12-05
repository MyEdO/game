/**
 * Fin de durée (#6043) : l'op `atExpiry` pose un effet actif de la durée du contexte, dont le Flow se joue à son
 * expiration NATURELLE — frontière de Round franchie par le vrai chemin (`franchirLeTour`) ou purge d'horloge
 * (`avancerLeTemps`) —, à la cadence de jet : étape de cascade pour un héros, inline pour un PNJ. LDB 71 l.20 ;
 * VDM 08 l.328
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { franchirLeTour } from './combatFlow';
import { createHero } from '../engine/character';
import { seedBattleRng } from './battleRng';
import { applyOps, type OpsCtx } from '../engine/ops';
import { stacks, COND } from '../engine/conditions';
import { desDuTest } from '../engine/dice.testkit';
import { testScene } from '../scenes/test-fixture';
import type { Flow } from '../engine/flowCore';
import type { Combatant } from '../engine/types';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  seedBattleRng(42);
});

const EXTENUE: Flow = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: COND.extenue } }] } };
const TEST_DE_FIN: Flow = {
  kind: 'test',
  test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', exceptGroups: ['peau-verte'], stake: { authored: 'Ce que la fin de durée met en jeu.' } },
  reussite: { kind: 'sequence', etapes: [] },
  echec: EXTENUE,
};
const PERTE_PUIS_TEST: Flow = {
  kind: 'sequence',
  etapes: [{ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true }] } }, TEST_DE_FIN],
};

/** Pose sur `c`, par l'op `atExpiry`, un effet de la durée de `duree` portant `flow`. */
function poserLaFin(c: Combatant, flow: Flow, duree: Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'>): void {
  applyOps(c, [{ op: 'atExpiry', flow }], { auteurId: null, label: 'Fin de durée', rng: desDuTest, idNeuf: idsDeTest, ...duree });
}

function ouvrirLeCombat(): { heros: Combatant; ennemi: Combatant } {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [h] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const [ennemi, ...autres] = b.combatants.filter((c) => c.kind === 'ennemi');
  autres.forEach((e) => (e.dead = true));
  return { heros: b.combatants.find((c) => c.kind === 'heros')!, ennemi };
}

/** Franchit UN Round par le chemin de fin de tour du jeu. */
function franchirUnRound(): void {
  const round = banc.getState().battle!.round;
  while (banc.getState().battle!.round === round) franchirLeTour(banc.getState, banc.setState);
  banc.setState({ pendingCascade: null, pendingRoundStart: null });
}

const etapesDe = (id: string) => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'testDeclenche' && s.actorId === id);

describe('fin de durée en Rounds — jouée au N-ième franchissement, pas avant', () => {
  it('PNJ : rien après 1 Round, l’effet de fin au 3e franchissement, inline', () => {
    const { ennemi } = ouvrirLeCombat();
    poserLaFin(ennemi, EXTENUE, { defaultDurationRounds: 3 });
    const avant = stacks(ennemi, COND.extenue);
    franchirUnRound();
    expect(stacks(ennemi, COND.extenue)).toBe(avant);
    franchirUnRound();
    expect(stacks(ennemi, COND.extenue)).toBe(avant);
    franchirUnRound();
    expect(stacks(ennemi, COND.extenue)).toBe(avant + 1);
  });

  it('héros : le Test de fin passe par la cascade de fin de Round, jamais inline', () => {
    const { heros } = ouvrirLeCombat();
    poserLaFin(heros, TEST_DE_FIN, { defaultDurationRounds: 1 });
    const round = banc.getState().battle!.round;
    while (banc.getState().battle!.round === round) franchirLeTour(banc.getState, banc.setState);
    expect(etapesDe(heros.id)).toHaveLength(1);
    expect(heros.activeEffects?.some((e) => e.flowAtExpiry)).toBe(false);
  });
});

describe('fin de durée d’horloge — jouée à la purge, perte puis Test', () => {
  function heros(over: Partial<Combatant> = {}): Combatant {
    const h = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }), ...over } as Combatant;
    banc.setState({ party: [h], gameTime: 8 * 60 });
    poserLaFin(h, PERTE_PUIS_TEST, { defaultUntilTime: 8 * 60 + 10 });
    return h;
  }
  const lu = (id: string) => banc.getState().party.find((c) => c.id === id)!;

  it('avant l’échéance rien ; à l’échéance, −3 PB et le Test de Résistance en cascade', () => {
    const h = heros();
    const pb = h.wounds.current;
    banc.getState().avancerLeTemps(5);
    expect(lu(h.id).wounds.current).toBe(pb);
    expect(etapesDe(h.id)).toHaveLength(0);
    banc.getState().avancerLeTemps(6);
    expect(lu(h.id).wounds.current).toBe(pb - 3);
    expect(etapesDe(h.id)).toHaveLength(1);
  });

  it('un peau-verte perd ses PB sans tester', () => {
    const h = heros({ groups: ['peau-verte'] });
    const pb = h.wounds.current;
    banc.getState().avancerLeTemps(11);
    expect(lu(h.id).wounds.current).toBe(pb - 3);
    expect(etapesDe(h.id)).toHaveLength(0);
  });
});
