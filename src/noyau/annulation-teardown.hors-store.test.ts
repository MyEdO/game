/**
 * #2961 — teardown par défaut du verbe `annuler` d'un flux de jet (`fluxDeJet/verbes.ts`, `annuler`) : il ferme
 * le pending du flux, et la cascade seulement quand ce pending porte l'une de ses étapes-jets
 * (`PORTEURS_D_ETAPE`). Une cascade étrangère au flux reste ouverte.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { cascadeDuTest } from './testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('annuler ferme la cascade', () => {
  it('Test de scène annulable : sa cascade se ferme', () => {
    banc.setState({ pendingCascade: cascadeDuTest({ actorId: 'h1', target: 40, annulable: {} }) });
    banc.getState().jetAnnuler('cascade');
    expect(banc.getState().pendingCascade).toBeNull();
  });
});
