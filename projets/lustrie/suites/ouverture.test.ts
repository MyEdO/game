/** L'ouverture de la partie de campagne de Skeggi et Pahuax sous les entrées d'un en-tête (`ouvrirLaCampagne`) : les
 *  règles de l'en-tête posées par-dessus celles du jeu, et l'ouverture de la page (`partieDeCampagne(...).ouvrir`) par le
 *  même chemin. MyEdO/game#7230 */
import { describe, expect, it } from 'vitest';
import { snapshotSave } from '../../../src/noyau';
import { entreesDuJeu, nouvellesEntrees } from '../../../src/hote/partie';
import { ouvrirLaCampagne } from '../../../src/hote/partieDeCampagne';
import { contenu, partie } from '../skeggi';

const [campagne] = contenu.campagnes;
const sansPersistance = (): void => {};

describe('l’ouverture de la partie de campagne sous les entrées d’un en-tête (MyEdO/game#7230)', () => {
  it('un en-tête aux règles vides garde les règles du jeu ; une règle de l’en-tête prime ; écran de campagne, aucun jeton, groupe vide', () => {
    const vide = ouvrirLaCampagne(campagne, contenu, nouvellesEntrees({ regles: {} }), sansPersistance, 0);
    const surchargee = ouvrirLaCampagne(campagne, contenu, nouvellesEntrees({ regles: { 'voyage-etapes': false } }), sansPersistance, 0);
    try {
      const s = vide.partie.etat();
      expect(s.catalogue.composition.regles, 'les règles du jeu').toMatchObject(contenu.composition.regles);
      expect(surchargee.partie.etat().catalogue.composition.regles, 'la règle de l’en-tête prime').toMatchObject({ ...contenu.composition.regles, 'voyage-etapes': false });
      expect([s.screen, vide.jetons.suivant(), s.party], 'écran, jetons, groupe').toEqual(['campaign', 0, []]);
    } finally {
      vide.partie.fermer();
      surchargee.partie.fermer();
    }
  }, 120_000);

  it('l’ouverture de la page et celle de l’en-tête, sous les mêmes entrées, donnent le même état', () => {
    const page = partie.ouvrir(3);
    const entete = ouvrirLaCampagne(campagne, contenu, entreesDuJeu(3, {}), sansPersistance, 0);
    try {
      const date = new Date(0).toISOString();
      expect(snapshotSave(entete.partie.etat(), date)).toEqual(snapshotSave(page.partie.etat(), date));
    } finally {
      page.partie.fermer();
      entete.partie.fermer();
    }
  }, 120_000);
});
