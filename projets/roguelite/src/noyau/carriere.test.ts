/** Les Talents que la fiche et la salle d'armes disent agir en combat (`talentDeCombat`). */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../../../../src/hote/catalogue';
import { JEU_DU_ROGUELITE, talentDeCombat } from './index';

describe('talentDeCombat : un Talent que sa capacité ne sert qu’hors du combat n’agit pas en combat', () => {
  const cinquieme = composerLeJeu({ ...JEU_DU_ROGUELITE.composition, coeur: '5e' });
  it.each([
    ['tricheur', false], ['nanti', false], ['loup-de-mer', false], ['concocter', false], ['infatigable', true], ['maitrise-du-combat', true],
  ])('%s : %s', (id, agit) => { expect(talentDeCombat(id, cinquieme)).toBe(agit); });
});
