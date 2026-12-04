/**
 * LA PAGE DE L'HÔTE 2D (#5236) : ce que toute page web d'un jeu Warhammer partage par défaut, et qu'un projet surcharge
 * ou n'emploie pas. Les dessins des éléments (`dessinsDeLaPage`) : l'icône du catalogue, le portrait d'un combattant au
 * buste de son pion, les symboles des plans et le cadre de leur décor ; le glossaire des abréviations du livre, en bulle
 * au survol (`gloserLeLivre`) ; et l'installation de la page (`installerLaPage`) : ses survols, puis, à chaque vue
 * rendue, son glossaire et sa scène posée à l'écran.
 */
import { apparenceDuCombattant } from '../../src/hote/projection';
import { MOTIFS_DES_PLANS, traceDeLIcone } from '../../src/hote/elements';
import { garanti } from '../../src/lib/garanti';
import { ajusterLaScene } from '../kit/ecran';
import type { DessinsDeLHote } from '../kit/elements';
import { portrait } from '../kit/kit';
import { gloserAvec, installerLesSurvols } from '../kit/survols';
import type { Membre } from './bande';
import { buste } from './figures';

/** Les dessins des éléments d'une page : l'icône du catalogue (`traceDeLIcone`), ni fond ni paysage, le portrait du
 *  combattant que `porteur` trouve par son id (`porteurParId` du noyau) au buste de son pion, les symboles des plans
 *  (`MOTIFS_DES_PLANS`) et le cadre de leur décor. */
export const dessinsDeLaPage = (porteur: (id: string) => Membre | undefined): DessinsDeLHote => ({
  icone: traceDeLIcone,
  fond: () => '',
  paysage: () => '',
  portrait: (id) => {
    const c = garanti(porteur(id), id, 'combattant d’un portrait');
    const camp = c.kind === 'heros' ? 'heros' : 'ennemi';
    return portrait(buste(apparenceDuCombattant(c), camp), camp);
  },
  motifs: MOTIFS_DES_PLANS,
  decor: { largeur: 100, hauteur: 64 },
});

/** Le sens des abréviations du livre que l'interface affiche, en bulle au survol. */
const GLOSSAIRE: Record<string, string> = {
  BF: 'Bonus de Force', BE: 'Bonus d’Endurance', PA: 'Points d’Armure', PB: 'Points de Blessures', DR: 'Degrés de Réussite',
  CC: 'Capacité de Combat', CT: 'Capacité de Tir', Ag: 'Agilité', Dex: 'Dextérité', Int: 'Intelligence', FM: 'Force Mentale',
  Soc: 'Sociabilité', PX: 'Points d’Expérience', CO: 'Couronnes d’or', 'Enc.': 'Encombrement',
};

/** Pose sa bulle sur chaque abréviation du livre dans les textes d'une racine. */
export const gloserLeLivre = gloserAvec(GLOSSAIRE);

/** Le texte d'un aperçu, tel quel. */
const telQuel = (texte: string): Node[] => [document.createTextNode(texte)];

/** Installe les survols de la page (`installerLesSurvols`), le texte d'un aperçu rendu par `texte` ; rend ce qui pose
 *  une vue rendue sous `racine` : sa scène posée à l'écran à la hauteur `hauteur` d'un gabarit (`ajusterLaScene`),
 *  puis ses abréviations du livre glosées (`gloserLeLivre`). */
export function installerLaPage(texte: (texte: string) => Node[] = telQuel): (racine: ParentNode, hauteur?: number) => void {
  installerLesSurvols(texte);
  return (racine, hauteur) => {
    if (hauteur !== undefined) ajusterLaScene(hauteur);
    gloserLeLivre(racine);
  };
}
