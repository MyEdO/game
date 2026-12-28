/** L'essai de la scène éditée, sur le contenu du commun (`contenuDuCommun`) : la partie que l'éditeur en ouvre. Module à
 *  part : seul celui qui le charge porte le paquet de test. MyEdO/game#5004 */
import { essaiDeLaScene, type SessionDEdition } from '../../noyau/index';
import { campagneDeTest, contenu } from '../../scenes/fixtures/contenuDuCommun';
import { entreesDuJeu, ouvrirLeLancement } from '../partie';
import { partieDeCampagne } from '../partieDeCampagne';

/** Le jeu de l'essai, qui dit qui il est à ses sauvegardes. */
export const JEU_DE_L_ESSAI = { ...contenu, id: 'essai' };

const campagne = partieDeCampagne(campagneDeTest, JEU_DE_L_ESSAI);

/** La partie de la scène éditée de `s` aux dés de la graine `graine`, telle qu'une page la reprend : le jeu de campagne
 *  qui la joue et sa sauvegarde, prise à l'entrée de la scène ; ou le refus de la porte. */
export function partieDeLEssai(s: SessionDEdition, graine: number): { ok: true; campagne: typeof campagne; reprise: ReturnType<typeof campagne.sauver> } | { ok: false; refus: string } {
  const essai = essaiDeLaScene(s);
  if (!essai.ok) return essai;
  const o = ouvrirLeLancement(entreesDuJeu(graine, {}), JEU_DE_L_ESSAI, essai.valeur, () => {});
  const reprise = campagne.sauver(o, new Date().toISOString());
  o.partie.fermer();
  return { ok: true, campagne, reprise };
}
