/**
 * SURFACE D'UN JET EN COOP (#1262 V0) — un jet SE SURFACE dès qu'un siège humain QUELCONQUE possède
 * son porteur (`sieges.jetSurfaced`, seat-agnostique), jamais seulement le siège LOCAL.
 *
 * Le chemin mesuré : chez l'HÔTE (siège 0), le héros `H1` appartient au siège 1 (invité). Le jet de
 * `H1` a un joueur — c'est l'invité qui le roulera — donc il doit remonter en fenêtre (surface `M`)
 * et non se résoudre en silence chez l'hôte.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { spyApplier } from './cascade.testkit';
import { openRoll } from './rollSeam';
import { type RollRequest } from './jetMonte';
import { humanControlled } from './netOwnership';
import { jetSurfaced } from './sieges';
import type { Combatant } from '../engine/types';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';

const KIND = cleDeFixture('sonde-siege-invite');

const hero = (id: string, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({
    id, label: `Héros ${id}`, camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
    skills: [{ id: 'resistance', characteristic: 'endurance', advances: 20 }],
    conditions: [], talents: [], fortune: 1, resilience: 1,
    ...over,
  });

const req = (actorId: string): RollRequest => ({
  stake: { authored: 'Le Test.' },
  side: { actorId },
  actionLabel: fixtureText('Résistance'),
  test: { skill: { id: 'resistance' }, characteristic: 'endurance' },
  difficulty: 'intermediaire',
});

let banc: Banc;

/** HÔTE au siège 0 ; `H1` attribué au siège 1 (invité) — la configuration coop la plus simple. */
function hoteAvecHerosDInvite(): void {
  banc.setState({ party: [hero('H1')] });
  banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, ownership: { H1: 1 } } });
}

describe('#1262 — le jet du héros d’un AUTRE siège se surface (jamais roulé en silence)', () => {
  const applied: { kind: string }[] = [];

  beforeEach(() => {
    applied.length = 0;
    banc = ouvrirLeBanc();
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, [KIND]: spyApplier(applied, (step) => ({ kind: step.kind })) } });
  });

  it('précondition MESURÉE : le prédicat d’affordance LOCALE ferme le jet de l’invité, le prédicat de SURFACE l’ouvre', () => {
    hoteAvecHerosDInvite();
    const s = banc.getState();
    const h = s.party[0];
    expect(humanControlled(s, h), 'affordance locale : l’hôte ne pilote pas le héros de l’invité').toBe(false);
    expect(jetSurfaced(s, h), 'surface : ce héros a un joueur, son jet doit remonter').toBe(true);
  });

  it('openRoll pose une FENÊTRE pour le héros d’un siège invité (aucune conséquence appliquée d’office)', () => {
    hoteAvecHerosDInvite();
    openRoll(banc.getState, banc.setState, req('H1'), KIND);
    expect(banc.getState().pendingCascade, 'jet de l’invité résolu en silence chez l’hôte').toBeTruthy();
    expect(applied).toHaveLength(0);
  });

  it('un héros conduit par l’IA (aiControlled) n’a AUCUN pilote : son jet tombe sur place', () => {
    banc.setState({ party: [hero('H1', { aiControlled: true } as Partial<Combatant>)] });
    banc.setState({ net: { ...banc.getState().net, mode: 'hote', mySeat: 0, ownership: { H1: 1 } } });
    openRoll(banc.getState, banc.setState, req('H1'), KIND);
    expect(banc.getState().pendingCascade, 'aucun pilote : aucune fenêtre').toBeNull();
    expect(applied, 'résolu d’office, conséquence appliquée').toHaveLength(1);
  });
});
