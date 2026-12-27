/**
 * #2961 — teardown par défaut du verbe `annuler` d'un flux de jet (`rollFlowFactory`, `annuler`) : il ferme
 * le pending du flux, et la cascade seulement quand ce pending porte l'une de ses étapes-jets
 * (`PORTEURS_D_ETAPE`). Une cascade étrangère au flux reste ouverte.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Jeu } from './etat';
import { cascadeDuTest } from './testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const cascade = { purpose: 'combat', cursor: 0, participants: [] } as unknown as Jeu['pendingCascade'];

describe('cancel par défaut : la cascade se ferme avec le flux qu’elle héberge, jamais avec un autre', () => {
  it('flux NON hébergé (porte enfoncée) : son pending se ferme, la cascade ouverte à côté reste', () => {
    banc.setState({ pendingForceDoor: { label: 'Porte', doorBE: 3, doorB: 6, participants: [{ id: 'h1', result: null }] }, pendingCascade: cascade });
    banc.getState().jetAnnuler('enfoncerLaPorte');
    expect(banc.getState().pendingForceDoor).toBeNull();
    expect(banc.getState().pendingCascade).toBe(cascade);
  });

  it('Test de scène annulable : sa cascade se ferme', () => {
    banc.setState({ pendingCascade: cascadeDuTest({ actorId: 'h1', target: 40, annulable: {} }) });
    banc.getState().jetAnnuler('cascade');
    expect(banc.getState().pendingCascade).toBeNull();
  });
});
