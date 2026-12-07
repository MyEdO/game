/** Le dessin d'une icône, contenu INTERNE d'un viewBox 0 0 24 24 qui consomme `currentColor` ou les jetons `var(--…)` de la
 *  palette, jamais de couleur en dur (`src/data/schemas/icons/icons.test.ts`) : un tracé au trait nu (`trace`), sans
 *  peinture, que la primitive qui l'affiche peint à son trait (`picto` de `hotes/kit/kit.ts`, `dessin.gd` de l'hôte
 *  Godot) ; ou une pièce peinte (`svg`), qui déclare toute sa peinture. Charte : voir defs/action.ts. */
export type DessinDIcone = { trace: string; svg?: never } | { svg: string; trace?: never };

/** Icône UI SVG maison (LOT 4 — remplace les emojis d'affordance) : son id, son libellé et son dessin. */
export type IconDef = {
  /** `famille/nom` en kebab-case (ex. `action/attaquer`, `interface/attendre`). */
  id: IconId;
  /** Libellé FR (tooltip par défaut, galerie QC). */
  label: string;
} & DessinDIcone;

/** Un fichier defs/ = une famille (plusieurs icônes du même domaine). */
export type IconFamily = IconDef[];

import type { IconIdGenerated } from '../icones.generated';

/** Id d'icône : union GÉNÉRÉE depuis les defs (`npm run gen`) — un id inventé ne compile pas. */
export type IconId = IconIdGenerated;
