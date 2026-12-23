/**
 * Les participants d'un Test de groupe, à l'hôte texte : la vue dit les participants retenus et, par option, la liste
 * que son appel pose ou son refus. LDB 12 l.189 ; #6561
 */
import { describe, it, expect } from 'vitest';
import { surUnBancHorsTest } from '../../src/noyau/banc.testkit';
import { runFlow } from '../../src/noyau/combatEffects';
import { testFlow } from '../../src/noyau/monde/flow';
import { EMPTY_FLOW } from '../../src/engine/flowCore';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { t } from '../../src/i18n';
import { humanizeRefus } from '../../src/noyau/index';
import { projeter, rendreLaVue } from './vue';

const heros = (id: string, dexterite: number) => combattantDeTest({ id, label: id, kind: 'heros', characteristics: { dexterite } });

describe('participants d’un Test de groupe à l’hôte texte', () => {
  it('la vue nomme les participants retenus et la liste que pose chaque option, ou son refus', () => {
    const vue = surUnBancHorsTest((banc) => {
      banc.setState({ battle: null, pendingTest: null, party: [heros('h1', 55), heros('h2', 35)] });
      runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
      banc.getState().jetRegler('test', 'participants', ['h2']);
      return projeter(banc.getState(), 0, 0);
    });
    expect(vue.fenetre?.selection).toMatchObject({ choisies: ['h2'] });
    expect(rendreLaVue(vue).join(' ')).toContain(
      `${t('reglage.participants')} : [h2] · h1 → [h2, h1] · h2 → fermé : ${humanizeRefus({ motif: 'sansParticipant' })}`);
  });
});
