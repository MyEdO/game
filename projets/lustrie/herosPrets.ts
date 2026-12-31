/** LES HÉROS PRÊTS DE SKEGGI (MyEdO/game#7827), chacun d'une Espèce et d'une Carrière qui ouvrent une origine différente
 *  (`narratif.origines`). Textes maison. */
import type { HerosPret } from '../../src/hote/herosPrets';

export const prets: readonly HerosPret[] = [
  { id: 'solveig', nom: 'Solveig Ketilsdottir', sexe: 'F', espece: 'humains-bjornling-norse', carriere: 'soldat-5e',
    desc: `Elle a monté la garde trois ans sur le mur de Skeggi, face à la jungle. Elle en a assez de regarder les arbres : elle veut voir ce qu’il y a derrière.

Elle sait se battre, et elle connaît la ville.` },
  { id: 'casimir', nom: 'Casimir Brandt', sexe: 'M', espece: 'humains-altdorf-docks', carriere: 'pilleur-de-tombes-5e',
    desc: `À Altdorf, il pillait les tombes des riches. Le guet a fini par apprendre son nom, et il a pris le premier bateau.

On lui a dit qu’en Lustrie, les tombeaux sont pleins d’or. Il grimpe bien, il se fatigue peu, et il a gardé son pied-de-biche.` },
  { id: 'dietlinde', nom: 'Dietlinde Rauch', sexe: 'F', espece: 'humains-nordland', carriere: 'medecin-5e',
    desc: `Pendant la traversée, la moitié de l’équipage est tombée malade. Elle en a sauvé autant qu’elle a pu.

Elle vient étudier les fièvres de la jungle, que personne ne sait soigner. Elle soigne les blessures du groupe.` },
  { id: 'ottmar', nom: 'Ottmar Lindt', sexe: 'M', espece: 'humains-reiklander', carriere: 'cartographe',
    desc: `Son maître vendait des cartes de Lustrie sans y avoir jamais mis les pieds. Ottmar a trouvé des erreurs, et il vient les corriger sur place.

Il se bat mal, mais il s’y connaît en cartes, et ici une bonne carte vaut cher.` },
  { id: 'enzo', nom: 'Enzo Barbieri', sexe: 'M', espece: 'humains-tileens', carriere: 'contrebandier-5e',
    desc: `Il transporte ce que les autres refusent de transporter. On le cherche dans presque tous les ports, mais pas encore à Skeggi.

Il est à l’aise sur un bateau, et il sait passer sans se faire voir.` },
  { id: 'grimma', nom: 'Grimma Hrafnsdottir', sexe: 'F', espece: 'nains-norse', carriere: 'tueur-5e',
    desc: `Elle a juré de mourir au combat, face à un adversaire assez grand. On lui a parlé de lézards hauts comme des maisons.

Elle frappe plus fort que tout le monde, et elle ne recule pas.` },
  { id: 'irmgard', nom: 'Irmgard Thoss', sexe: 'F', espece: 'humains-reiklander', carriere: 'pretre-5e',
    desc: `Elle a passé dix ans dans un temple du Reikland, à balayer et à prier. Le jour où l’on a demandé qui voulait partir en Lustrie, elle a levé la main la première.

Son dieu l’écoute, parfois. Elle sait parler aux gens, et surtout les écouter.` },
  { id: 'gorgek', nom: 'Gorgek Tranchemât', sexe: 'M', espece: 'ogres', carriere: 'mangeur-d-hommes',
    desc: `On l’a payé pour garder un navire jusqu’en Lustrie. Il l’a bien gardé, mais il a aussi mangé les provisions de l’équipage. À l’arrivée, on l’a laissé à terre.

Personne ne frappe plus fort que lui. Il mange pour deux, et il ne sait pas lire.` },
  { id: 'chilaq', nom: 'Chilaq', sexe: 'M', espece: 'skinks-joueurs', carriere: 'eclaireur-5e',
    desc: `Un Skink de la jungle. Chez les siens, son travail est de passer devant et de dire s’il y a du danger. Cette fois, on l’envoie voir les gens de Skeggi.

Il court vite, il grimpe partout et il parle aux Hommes-Lézards. Il est petit, et un bon coup suffit à l’abattre.` },
];
