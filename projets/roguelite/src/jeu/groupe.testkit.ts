/**
 * Les recrues de témoin : une recrue humaine du roster tirée par le noyau (`nouvelleRecrue`), et le groupe de trois
 * (Soldat, Chasseur, Ratier) que les tests de combat, d'épreuve et de hameau mènent.
 */
import { estUtile, identiteDuProfil, profil, PROFILS, type Coeur, type Heros, type PartieDuRoguelite } from './index';
import { ouvrirLaPartieDuRoguelite } from '../noyau';
import { nouvelleRecrue } from '../noyau/heros.testkit';
import { SCENES_DE_SEJOUR } from './sejours';

/** Une recrue Reiklander de la carrière `carriere`, tirée à la graine `graine` dans une partie neuve de cette graine
 *  sous le cœur `coeur` (absent : celui du jeu), nommée `nom`. */
export const recrueDu = (graine: number, carriere: string, nom = carriere, coeur?: Coeur) => {
  const { partie } = ouvrirLaPartieDuRoguelite({ graine, scenesDeSejour: SCENES_DE_SEJOUR, coeur });
  try {
    const { identite } = identiteDuProfil(PROFILS.find((p) => p.id === carriere)!, partie.etat().catalogue);
    return { ...nouvelleRecrue(partie, graine, carriere, 'humains-reiklander', identite, estUtile), label: nom };
  } finally {
    partie.fermer();
  }
};

/** Le groupe de trois recrues, Soldat, Chasseur et Ratier, tirées aux graines `graine`, `graine + 1` et `graine + 2` sous le
 *  cœur `coeur` (absent : celui du jeu). */
export const groupeDeTrois = (graine = 31, coeur?: Coeur) =>
  [recrueDu(graine, 'soldat', 'Hans', coeur), recrueDu(graine + 1, 'chasseur', 'Greta', coeur), recrueDu(graine + 2, 'ratier', 'Ulli', coeur)];

/** Le héros de `e` recruté au profil `id`, sa carrière lue sous le cœur de la partie (`profil`). */
export const duProfil = (e: PartieDuRoguelite, id: string) => (h: Heros): boolean => profil(h.c.career, e.etat.catalogue)?.id === id;
