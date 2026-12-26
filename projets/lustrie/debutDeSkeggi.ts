/** LE DÉBUT DE LA CAMPAGNE DE SKEGGI (MyEdO/game#7827) : ce que la page dit du jeu, et ses héros prêts, chacun d'une
 *  Espèce et d'une Carrière qui ouvrent un début différent (`narratif.origines`). Textes maison. */
import type { DebutDePartie } from '../../src/hote/debutDePartie';

export const debut: DebutDePartie = {
  titre: 'Lustrie',
  desc: `De l’autre côté de l’océan, il y a une côte que les cartes dessinent mal exprès. On y a trouvé de l’or. On y a surtout perdu ceux qui le cherchaient.

Skeggi est la seule ville où l’on puisse échouer : une plage, une palissade, un roi, et plus de façons d’y mourir que d’y dormir. La jungle commence derrière la dernière maison.

Vous n’êtes personne ici. C’est tout ce que la ville vous offre, et c’est déjà davantage que ce qu’elle laisse aux autres.`,
  prets: [
    { id: 'solveig', nom: 'Solveig Ketilsdottir', sexe: 'F', espece: 'humains-bjornling-norse', carriere: 'soldat-5e',
      desc: `Trois ans sur le mur de Skeggi, à regarder la lisière. Elle sait quelles nuits sont trop calmes. Elle sait aussi que les noms qu’on chante au feu ne sont jamais ceux des gens du mur.

Une épaule solide, une lance entretenue, et l’envie de voir ce qu’il y a derrière les arbres.` },
    { id: 'casimir', nom: 'Casimir Brandt', sexe: 'M', espece: 'humains-altdorf-docks', carriere: 'pilleur-de-tombes-5e',
      desc: `À Altdorf, il ouvrait les caveaux des riches. Le métier s’est gâté le jour où un mort l’a reconnu.

On lui a dit qu’en Lustrie les tombeaux avaient la taille d’une ville, et que leurs propriétaires étaient froids depuis plus longtemps. La seconde moitié de la phrase est fausse.` },
    { id: 'dietlinde', nom: 'Dietlinde Rauch', sexe: 'F', espece: 'humains-nordland', carriere: 'medecin-5e',
      desc: `Elle a enterré la moitié de l’équipage qui l’amenait, et sauvé l’autre. Les seconds lui en veulent un peu : ils ont vu la scie.

La jungle a des fièvres que personne n’a nommées. Elle a apporté un carnet pour ça.` },
    { id: 'ottmar', nom: 'Ottmar Lindt', sexe: 'M', espece: 'humains-reiklander', carriere: 'cartographe',
      desc: `Son maître vendait des cartes de Lustrie sans jamais avoir quitté Marienburg. Ottmar en a corrigé une. On lui a proposé d’aller vérifier sur place.

Il dessine vite, il court mal, et il est le seul de cette plage à savoir où il se trouve.` },
    { id: 'enzo', nom: 'Enzo Barbieri', sexe: 'M', espece: 'humains-tileens', carriere: 'contrebandier-5e',
      desc: `Rhum, poudre, passagers discrets. Enzo n’a jamais demandé ce qu’il y avait dans les caisses, sauf une fois.

Les ports où il peut encore accoster se comptent sur une main. Skeggi est le pouce.` },
    { id: 'grimma', nom: 'Grimma Hrafnsdottir', sexe: 'F', espece: 'nains-norse', carriere: 'tueur-5e',
      desc: `Elle a une honte, une crête et une hache. Elle cherche de quoi effacer la première, et on lui a parlé de lézards hauts comme des tours.

Elle ne craint pas de mourir en Lustrie. Elle craint d’y mourir de la dysenterie.` },
  ],
};
