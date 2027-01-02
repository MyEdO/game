/** Une scène de chaque projet du dépôt s'édite et se joue sous le jeu de son projet. MyEdO/game#8123 */
import { expect, it } from 'vitest';
import { editionDuDepot } from '../../src/hote/editeur/auDepot';
import { partieDeLEssai } from '../../src/hote/editeur/essai';
import { listerProjetsLivres } from '../guards/lib/projetsLivres.mjs';
import { lireProjetLivre } from '../source/projetLivre.mjs';
import { JEUX_DES_PROJETS } from './jeuxDesProjets';

it.each(listerProjetsLivres())('%s : sa première scène se joue, le groupe posé dans la scène éditée', async (rel) => {
  const jeu = await JEUX_DES_PROJETS[rel.split('/')[0]](), ouverte = editionDuDepot(lireProjetLivre(rel), jeu, {}, undefined);
  if (!ouverte.ok) throw new Error(ouverte.refus);
  const essai = partieDeLEssai(ouverte.session, jeu, 1);
  if (!essai.ok) throw new Error(essai.refus);
  const { scene, party } = essai.campagne.recharger(essai.reprise).partie.etat();
  expect([scene?.label, party.length]).toEqual([essai.reprise.sceneLabel, 4]);
});
