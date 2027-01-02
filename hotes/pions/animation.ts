/**
 * La page d'essai du studio d'animation (`animation/index.html`, construite par `animation/construire.mjs`) : chaque
 * figurine de la galerie (`sectionsDeLaGalerie`) jouée par le kit (`monterLesEssais`). MyEdO/game#7981
 */
import { domainesDeLaGalerie, sectionsDeLaGalerie } from '../../src/hote/galerieDesPions';
import { monterLesEssais } from '../kit/animation/essais';
import { poserLesTextures } from '../kit/kit';
import { acteurDe } from './acteurs';
import { empriseDeLaFigurine } from './figures';

/** Les figurines de la galerie, en acteurs. */
export const troupesDEssai = () => sectionsDeLaGalerie().map((s) => ({ titre: s.titre, groupes: s.groupes.map((g) => ({
  titre: g.titre, acteurs: g.pions.flatMap(({ id, libelle, apparence }) => (apparence ? [{ id, libelle, corps: () => acteurDe(apparence), ...empriseDeLaFigurine(apparence) }] : [])),
})) }));

export const magieDEssai = () => ({ lanceur: 'sorcier', cible: 'humain-soldat', domaines: domainesDeLaGalerie() });

if (import.meta.main) {
  poserLesTextures();
  monterLesEssais(document.getElementById('animation')!, troupesDEssai(), magieDEssai());
}
