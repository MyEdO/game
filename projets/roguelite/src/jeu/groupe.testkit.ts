/**
 * Les recrues de témoin : une recrue humaine du roster tirée par le noyau (`nouvelleRecrue`), et le groupe de trois
 * (Soldat, Chasseur, Ratier) que les tests de combat, d'épreuve et de hameau mènent.
 */
import { estUtile, PROFILS } from './index';
import { carteDuHameau, nouvelleRecrue, ouvrirLaPartieDuRoguelite } from '../noyau';
import { CHAMBRE_DU_RELAIS } from './valeurs';
import { SCENES_DE_SEJOUR } from './sejours';

/** Une recrue Reiklander de la carrière `carriere`, tirée à la graine `graine` dans une partie neuve de cette graine,
 *  nommée `nom`. */
export const recrueDu = (graine: number, carriere: string, nom = carriere) => {
  const { partie } = ouvrirLaPartieDuRoguelite({ graine, scenesDeSejour: SCENES_DE_SEJOUR, carte: carteDuHameau(CHAMBRE_DU_RELAIS[0]) });
  try {
    return { ...nouvelleRecrue(partie, graine, carriere, 'humains-reiklander', PROFILS.find((p) => p.id === carriere)!.identite, estUtile), label: nom };
  } finally {
    partie.fermer();
  }
};

/** Le groupe de trois recrues, Soldat, Chasseur et Ratier, tirées aux graines `graine`, `graine + 1` et `graine + 2`. */
export const groupeDeTrois = (graine = 31) => [recrueDu(graine, 'soldat', 'Hans'), recrueDu(graine + 1, 'chasseur', 'Greta'), recrueDu(graine + 2, 'ratier', 'Ulli')];
