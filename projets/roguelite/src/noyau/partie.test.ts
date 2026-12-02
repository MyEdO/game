import { describe, expect, it } from 'vitest';
import { JEU_DU_ROGUELITE, poserLesReglesDuRoguelite } from './partie';
import { ouvrirLeBancDesRegles } from '../../recette/noyau.testkit';

describe('les règles optionnelles du roguelite', () => {
  it('une partie ouverte par ouvrirEnAuto joue sous les règles de la composition du roguelite posées au démarrage, dont l’incantation VDM', () => {
    poserLesReglesDuRoguelite();
    const partie = ouvrirLeBancDesRegles();
    expect(JEU_DU_ROGUELITE.composition.regles).toMatchObject({ 'magie-vdm-incantation': true });
    expect(partie.etat().catalogue.composition.regles).toEqual(JEU_DU_ROGUELITE.composition.regles);
    partie.fermer();
  });

  it('un écart posé vaut pour la partie qui s’ouvre ensuite', () => {
    poserLesReglesDuRoguelite({ 'magie-vdm-incantation': false });
    const partie = ouvrirLeBancDesRegles();
    expect(partie.etat().catalogue.composition.regles).toMatchObject({ 'magie-vdm-incantation': false, 'creation-5e': true });
    partie.fermer();
    poserLesReglesDuRoguelite();
  });
});
