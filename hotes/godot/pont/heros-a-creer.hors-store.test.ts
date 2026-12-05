/**
 * L'EFFET DE SCÈNE « NOUVEAU HÉROS » PAR LE PONT (#3556) : « Effets scriptés » joué comme Godot le joue. Le groupe
 * mené à l'avis d'enrôlement par un clic de case, son geste d'exploration joué : l'Effet `openCharacterCreator` émet
 * `EVT.HEROS_A_CREER`, et le pont ouvre la création comme « Nouveau héros ». Le groupe du scénario plein, l'ouverture se
 * refuse (`refusDOuvrirLaCreation`, #6048) : aucune création montrée, le refus dit au journal, la partie intacte.
 */
import { describe, it, expect } from 'vitest';
import { drainer, table, enFocus } from './pont.testkit';
import { CLIC_DU_CHAMP } from '../../../src/noyau/index';
import { t } from '../../../src/i18n';

const { appel } = table();

describe('l’Effet de scène « nouveau héros » par le pont', () => {
  it('signer l’avis d’enrôlement, le groupe plein, ne montre aucune création et dit le refus d’ouvrir', () => {
    let { suite } = drainer(appel, appel('demarrer', { scenario: 'effets-scriptes', graine: 7 }));
    while (suite.vue.projection.fenetre) ({ suite } = drainer(appel, appel('jouer', enFocus(suite.vue)!.jeu)));
    ({ suite } = drainer(appel, appel('jouer', { type: CLIC_DU_CHAMP, args: [{ x: 2, y: 6 }] })));
    const signer = suite.vue.zones['exploration.gestes'].find((b) => b.libelle.startsWith('Avis d’enrôlement'));
    expect(signer, 'à portée, l’avis offre son geste d’exploration').toBeDefined();
    expect(suite.vue.zones['creation.titre'], 'aucune création avant le geste').toEqual([]);
    const groupe = suite.vue.zones['groupe.heros'].map((c) => c.nom);

    const refus = t('pf.partyFull', { max: groupe.length });
    expect(suite.vue.zones['groupe.gestes'].find((b) => b.id === 'creation')?.refus, 'témoin : le groupe est plein, « Nouveau héros » refusé').toBe(refus);

    ({ suite } = drainer(appel, appel('jouer', signer!.jeu)));
    expect([suite.vue.zones['creation.titre'], suite.vue.zones['creation.corps']], 'aucune création montrée').toEqual([[], []]);
    expect(suite.zones['journal.lignes'].map((l) => l.texte), 'le refus d’ouvrir dit').toContain(refus);
    expect(suite.vue.zones['groupe.heros'].map((c) => c.nom), 'la partie n’a pas changé de groupe').toEqual(groupe);
  });
});
