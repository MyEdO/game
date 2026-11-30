import { arena } from '../../../../src/noyau';
import { describe, expect, it } from 'vitest';
import { ouvrirEnAuto, poserLesReglesDuRoguelite, REGLES_DU_ROGUELITE } from './partie';

const ouvrir = () => ouvrirEnAuto(1, () => ({ party: [], scene: arena({ id: 'regles', label: 'Règles', w: 4, h: 4 }), projet: null })).partie;

describe('les règles optionnelles du roguelite', () => {
  it('une partie ouverte par ouvrirEnAuto joue sous REGLES_DU_ROGUELITE posées au démarrage, dont l’incantation VDM', () => {
    poserLesReglesDuRoguelite();
    const partie = ouvrir();
    expect(REGLES_DU_ROGUELITE).toMatchObject({ 'magie-vdm-incantation': true });
    expect(partie.etat().catalogue.regles).toEqual(REGLES_DU_ROGUELITE);
    partie.fermer();
  });

  it('un écart posé vaut pour la partie qui s’ouvre ensuite', () => {
    poserLesReglesDuRoguelite({ 'magie-vdm-incantation': false });
    const partie = ouvrir();
    expect(partie.etat().catalogue.regles).toMatchObject({ 'magie-vdm-incantation': false, 'creation-5e': true });
    partie.fermer();
    poserLesReglesDuRoguelite();
  });
});
