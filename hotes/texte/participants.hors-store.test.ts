/**
 * Les participants d'un Test de groupe, à l'hôte texte : la vue dit les participants retenus et, par option, la liste
 * que son appel pose ou son refus. LDB 12 l.189 ; #6561
 */
import { describe, it, expect } from 'vitest';
import { resolution } from '../../src/engine/resolution.testkit';
import { ouvrirLeBanc, surUnBancHorsTest } from '../../src/noyau/banc.testkit';
import { catalogueAvec } from '../../src/data/catalogueAvec.testkit';
import { LIVRE_DE_LA_BETE, TRAITS_DE_DRESSAGE, beteDressee } from '../../src/noyau/betesDeFixture.testkit';
import { runFlow } from '../../src/noyau/effets/effets';
import { testFlow } from '../../src/noyau/monde/flow';
import { EMPTY_FLOW } from '../../src/engine/flowCore';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { t } from '../../src/i18n';
import { humanizeRefus } from '../../src/noyau/index';
import { projeter, rendreLaVue } from './vue';
import { idDuTest } from '../../src/noyau/testDeScene.testkit';

const heros = (id: string, dexterite: number) => combattantDeTest({ id, label: id, camp: 'groupe', characteristics: { dexterite } });

describe('participants d’un Test de groupe à l’hôte texte', () => {
  it('la vue nomme les participants retenus et la liste que pose chaque option, ou son refus', () => {
    const vue = surUnBancHorsTest((banc) => {
      banc.setState({ battle: null, pendingCascade: null, party: [heros('h1', 55), heros('h2', 35)] });
      runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
      banc.getState().jetRegler('cascade', 'participants', ['h2'], idDuTest(banc.getState()));
      return projeter(banc.getState(), 0, 0);
    });
    expect(vue.fenetre?.selection).toMatchObject({ choisies: ['h2'] });
    expect(rendreLaVue(vue).join(' ')).toContain(
      `${t('reglage.participants')} : [h2] · h1 → [h2, h1] · h2 → fermé : ${humanizeRefus({ motif: 'sansParticipant' })}`);
  });

  it('la ligne du Test nomme la bête de chasse qui aide (DSLF 126 l.61)', () => {
    const CHASSE = 'chasse-de-fixture';
    const banc = ouvrirLeBanc({ catalogue: catalogueAvec({
      ...LIVRE_DE_LA_BETE, 'traits.json': TRAITS_DE_DRESSAGE,
      'activities.json': [{ id: CHASSE, type: 'activities', label: 'Chasse de fixture', icon: 'action/tirer', contexts: ['voyage'], fourrage: 'chasse', resolution: resolution({ skill: { id: 'survie-en-exterieur' }, difficulty: 'intermediaire' }), source: { book: 'livre-de-base', page: 1 } }],
    } as never), etat: { party: [heros('h1', 30)] } });
    banc.actions.ajouterLaPossession(beteDressee('h1', 'Rex'));
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'survie-en-exterieur' }, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW), undefined,
      { heroId: 'h1', activiteDuTest: { id: CHASSE, milieux: [] } });
    expect(rendreLaVue(projeter(banc.getState(), 0, 0)).join(' ')).toMatch(/ \(Rex\) : \+10/);
  });
});
