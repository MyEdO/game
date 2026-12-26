/** Les commandes de la grande scène : la touche, le nom de son outil et ce qu'elle fait, que l'hôte pose et que le manuel dit. MyEdO/game#7827 */
export const COMMANDES = {
  agir: { touche: 'A', nom: 'Agir', usage: 'faire ce que l’affaire en cours demande' },
  carte: { touche: 'C', nom: 'Carte', usage: 'ouvrir la carte, et partir pour un autre lieu' },
  journal: { touche: 'J', nom: 'Journal', usage: 'relire ses affaires et leurs étapes' },
  compagnie: { touche: 'P', nom: 'Compagnie', usage: 'voir ceux qui vous suivent et ce qu’ils portent' },
  fiche: { touche: 'I', nom: 'Personnage', usage: 'ouvrir sa fiche, sa carrière et ses progrès' },
  nuit: { touche: 'N', nom: 'Passer la nuit', usage: 'dormir sur place et guérir un peu' },
  noms: { touche: 'V', nom: 'Noms', usage: 'montrer ou cacher tous les noms autour de vous' },
  menu: { touche: 'Échap', nom: 'Menu', usage: 'fermer ce qui est ouvert, puis ouvrir le menu' },
} as const satisfies Readonly<Record<string, { touche: string; nom: string; usage: string }>>;

/** Ce qui se fait à la souris, et les répliques au clavier. */
export const GESTES_DE_SCENE: readonly { geste: string; usage: string }[] = [
  { geste: 'Clic', usage: 'marcher, aborder quelqu’un, passer une porte ou une sortie' },
  { geste: 'Survol, ou premier toucher', usage: 'lire le nom de quelqu’un, d’une porte ou d’une sortie ; un second toucher y va' },
  { geste: 'Molette', usage: 'rapprocher ou éloigner la vue' },
  { geste: '1 à 9', usage: 'choisir une réplique' },
];
