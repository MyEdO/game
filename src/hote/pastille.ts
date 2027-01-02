/** UNE PASTILLE (MyEdO/game#5215) : ce qui se dit d'une image, d'un mot et de sa mesure plutôt que d'une phrase. */
import type { Apercu, Blason } from './elements';

/** `icone` : l'id d'une icône ou l'écu d'une faction ; `apercu` : ce que fait la chose, au survol ; `valeur` : sa mesure, visible ; `dit` : ce qui l'explique, au survol ; `visage` : le combattant de l'écran (`combattantDeLEcran`) qui la tient ; `precieux` : elle vaut plus que les autres, `mal` : elle dessert, `pale` : ce n'est plus sûr, ou il n'y a rien. */
export interface Pastille { icone?: string | Blason; apercu?: Apercu; visage?: string; nom: string; valeur?: string; dit?: string; precieux?: boolean; mal?: boolean; pale?: boolean }

/** Ce qu'une chose dit d'elle une fois choisie, toujours à son dessin. */
export interface MesureDUneChose extends Pick<Pastille, 'apercu' | 'nom' | 'valeur' | 'dit' | 'mal'> { icone: string }
