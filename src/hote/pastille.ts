/** UNE PASTILLE (MyEdO/game#5215) : ce qui se dit d'une image, d'un mot et de sa mesure plutôt que d'une phrase. */
import type { Blason } from './elements';

/** `icone` : l'id d'une icône ou l'écu d'une faction ; `mal` : elle dessert, `pale` : ce n'est plus sûr, ou il n'y a rien. */
export interface Pastille { icone?: string | Blason; nom: string; valeur?: string; mal?: boolean; pale?: boolean }
export interface GroupeDePastilles { titre: string; liste: Pastille[] }
