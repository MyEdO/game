/** Les commandes de la grande scène : la touche, le nom de son outil et ce qu'elle fait, que l'hôte pose et que le manuel dit. MyEdO/game#7827 */
export const COMMANDES = {
  agir: { touche: 'A', nom: 'Agir', usage: 'faire ce que l’affaire en cours demande' },
  carte: { touche: 'C', nom: 'Carte', usage: 'ouvrir la carte, et partir pour un autre lieu' },
  journal: { touche: 'J', nom: 'Journal', usage: 'relire ses affaires et leurs étapes' },
  compagnie: { touche: 'P', nom: 'Compagnie', usage: 'voir ceux qui vous suivent et ce qu’ils portent' },
  fiche: { touche: 'I', nom: 'Personnage', usage: 'ouvrir sa fiche, sa carrière et ses progrès' },
  suivant: { touche: 'Q', nom: 'Autre', usage: 'à la fiche, passer au membre suivant' },
  donner: { touche: 'D', nom: 'Donner un objet', usage: 'à la page de la compagnie, donner un objet de celui que l’on a choisi' },
  repartir: { touche: 'S', nom: 'Répartir la charge', usage: 'à la page de la compagnie, passer aux moins chargés ce qui déborde des sacs' },
  renvoyer: { touche: 'R', nom: 'Renvoyer', usage: 'à la page de la compagnie, se séparer de celui que l’on a choisi' },
  nuit: { touche: 'N', nom: 'Passer la nuit', usage: 'dormir sur place et guérir un peu' },
  noms: { touche: 'V', nom: 'Noms', usage: 'montrer ou cacher tous les noms autour de vous' },
  ordres: { touche: 'O', nom: 'Donner les ordres de la semaine', usage: 'dans une campagne à la semaine, choisir sur la carte où aller, puis finir la semaine' },
  lieu: { touche: 'E', nom: 'Ce que le lieu offre', usage: 'dans une campagne à la semaine, ce que le lieu offre sans personne pour le tenir : entrer, fouiller, recruter ; F, G, H et K pour les suivants' },
  interlude: { touche: 'R', nom: 'Passer la semaine ici', usage: 'dans une campagne à la semaine, choisir ce que chacun en fait, puis la passer sur place' },
  table: { touche: 'T', nom: 'Retour à la table', usage: 'en ligne, voir où en est chaque joueur' },
  menu: { touche: 'Échap', nom: 'Menu', usage: 'fermer ce qui est ouvert, puis ouvrir le menu' },
} as const satisfies Readonly<Record<string, { touche: string; nom: string; usage: string }>>;

/** Les touches de ce que le lieu offre au pied de la scène, dans l'ordre. MyEdO/game#7875 */
export const TOUCHES_DU_LIEU = `${COMMANDES.lieu.touche}FGHK`;

/** Les mots et les touches qu'un projet donne aux commandes de sa scène, au lieu des communs ; `revenir` : le geste qui quitte la carte. MyEdO/game#7875 */
export interface MotsDesCommandes { carte?: { nom: string; revenir: string }; compagnie?: { nom: string; touche: string } }

/** Ce qui se fait à la souris, et les répliques au clavier. */
export const GESTES_DE_SCENE: readonly { geste: string; usage: string }[] = [
  { geste: 'Clic', usage: 'marcher, aborder quelqu’un, passer une porte ou une sortie' },
  { geste: 'Survol, ou premier toucher', usage: 'lire le nom de quelqu’un, d’une porte ou d’une sortie ; un second toucher y va' },
  { geste: 'Molette', usage: 'rapprocher ou éloigner la vue' },
  { geste: '1 à 9', usage: 'choisir une réplique' },
];
