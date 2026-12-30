import type { AIcone } from '../../src/hote/icones';

/** Les commandes de la grande scène : la touche, l'icône et le nom de son outil, et ce qu'elle fait, que l'hôte pose et que le manuel dit. MyEdO/game#7827 */
export const COMMANDES = {
  agir: { touche: 'A', icone: 'interface/jouer', nom: 'Agir', usage: 'faire ce que l’affaire en cours demande' },
  carte: { touche: 'C', icone: 'voyage/boussole', nom: 'Carte', usage: 'ouvrir la carte, et choisir où aller' },
  journal: { touche: 'J', icone: 'navigation/journal', nom: 'Journal', usage: 'relire ses affaires et leurs étapes' },
  compagnie: { touche: 'P', icone: 'outil-de-carte/personnage', nom: 'Compagnie', usage: 'voir ceux qui vous suivent et ce qu’ils portent' },
  fiche: { touche: 'I', nom: 'Personnage', usage: 'ouvrir sa fiche, sa carrière et ses progrès' },
  suivant: { touche: 'Q', nom: 'Autre', usage: 'à la fiche, passer au membre suivant' },
  donner: { touche: 'D', nom: 'Donner un objet', usage: 'à la page de la compagnie, donner un objet de celui que l’on a choisi' },
  repartir: { touche: 'S', nom: 'Répartir la charge', usage: 'à la page de la compagnie, passer aux moins chargés ce qui déborde des sacs' },
  chef: { touche: 'M', nom: 'Nommer chef', usage: 'à la page de la compagnie, confier la bande à celui que l’on a choisi' },
  lieutenant: { touche: 'L', nom: 'Nommer lieutenant', usage: 'à la page de la compagnie, donner ou retirer ce rang à celui que l’on a choisi' },
  renvoyer: { touche: 'R', nom: 'Renvoyer', usage: 'à la page de la compagnie, se séparer de celui que l’on a choisi' },
  nuit: { touche: 'N', icone: 'temps/nuit', nom: 'Passer la nuit', usage: 'dormir sur place et guérir un peu' },
  parcourir: { touche: 'W', icone: 'voyage/a-pied', nom: 'Parcourir à pied', usage: 'dans une ville bâtie, s’y promener et entrer chez ses marchands' },
  piste: { touche: 'L', icone: 'navigation/carnet', nom: 'Changer de piste', usage: 'choisir une autre des affaires en cours' },
  noms: { touche: 'V', icone: 'interface/oeil', nom: 'Noms', usage: 'montrer ou cacher tous les noms autour de vous' },
  lieu: { touche: 'E', icone: 'scenario/village', nom: 'Ce que le lieu offre', usage: 'dans une campagne à la semaine, ce que le lieu offre sans personne pour le tenir : entrer, fouiller, recruter ; F, G, H, K et B pour les suivants' },
  quartiers: { touche: 'L', icone: 'repos/chez-soi', nom: 'Vos quartiers', usage: 'dans une campagne à la semaine, passer dans un quartier que vous tenez, sans y perdre la semaine' },
  interlude: { touche: 'R', icone: 'repos/campement', nom: 'Rester au camp cette semaine', usage: 'dans une campagne à la semaine, passer la semaine au camp, chacun à ses affaires' },
  reserve: { touche: 'X', icone: 'objet/sac', nom: 'Réserve', usage: 'dans une campagne à la semaine, voir ce que votre bande a mis de côté, et s’en servir' },
  journee: { touche: 'N', icone: 'temps/heure', nom: 'Passer la journée', usage: 'dans une campagne au jour, laisser passer un jour sur place' },
  tenir: { touche: 'U', icone: 'scenario/siege', nom: 'Tenir le lieu', usage: 'commander les hommes, les travaux et les chefs du lieu où vous êtes' },
  gouverner: { touche: 'Y', icone: 'interface/balance', nom: 'Gouverner', usage: 'siéger au conseil de la ville où vous êtes' },
  garder: { touche: 'O', icone: 'interface/verrou', nom: 'Prisonniers', usage: 'décider du sort de ceux que vous gardez, et reprendre les vôtres' },
  table: { touche: 'T', icone: 'navigation/en-ligne', nom: 'Retour à la table', usage: 'en ligne, voir où en est chaque joueur' },
  menu: { touche: 'Échap', icone: 'interface/reglages', nom: 'Menu', usage: 'fermer ce qui est ouvert, puis ouvrir le menu' },
} as const satisfies Readonly<Record<string, AIcone & { touche: string; nom: string; usage: string }>>;

/** Les touches de ce que le lieu offre au pied de la scène, dans l'ordre. MyEdO/game#7875 */
export const TOUCHES_DU_LIEU = `${COMMANDES.lieu.touche}FGHKB`;

export type IdDeCommande = keyof typeof COMMANDES;

/** Les mots et les touches qu'un projet donne aux commandes de sa scène, au lieu des communs ; `revenir` : le geste qui quitte la carte ; `barre` :
 *  celles qu'il montre par leur icône au pied de la scène, dans l'ordre, les autres restant sous « Menu ». MyEdO/game#7875, #7801 */
export interface MotsDesCommandes { barre?: readonly IdDeCommande[]; carte?: { nom: string; revenir: string }; compagnie?: { nom: string; touche: string } }

/** Ce qui se fait à la souris, et les répliques au clavier. */
export const GESTES_DE_SCENE: readonly { geste: string; usage: string }[] = [
  { geste: 'Clic', usage: 'marcher, aborder quelqu’un, passer une porte ou une sortie' },
  { geste: 'Survol, ou premier toucher', usage: 'lire le nom de quelqu’un, d’une porte ou d’une sortie ; un second toucher y va' },
  { geste: 'Molette', usage: 'rapprocher ou éloigner la vue' },
  { geste: '1 à 9', usage: 'choisir une réplique' },
];
