/**
 * LE PLEIN ÉCRAN EN SCÈNE (MyEdO/game#7801) : un fond peint sur tout l'écran, l'en-tête qui dit où l'on est, et au pied ce qui s'y fait. Chaînes HTML
 * que dessinent `routeDeScene.css` et `devantLaScene.css`.
 */
import { esc } from './kit';
import { calque } from './paysage';

/** Les couches `couches` peintes sur tout l'écran. */
export const fondPeint = (couches: string): string => `<div class="gs-gravure" aria-hidden="true">${calque(couches)}</div>`;
/** Ce que l'hôte a refusé, dit au joueur. */
export const refusDeScene = (refus: string | null): string => (refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : '');
/** Deux panneaux que le fond sépare. */
export const aDeux = (...panneaux: readonly string[]): string => `<div class="gs-devant gs-chrome gs-a-deux">${panneaux.join('')}</div>`;

/** L'écran `classe` : son `fond` et son `pied` (HTML) ; à l'en-tête son `titre`, `sous` lui, puis au `milieu`, à `droite`, et la `suite` dessous (HTML). */
export const pleinEcranDeScene = ({ classe = '', fond, titre, sous = '', milieu = '', droite = '', suite = '', pied }: {
  classe?: string; fond: string; titre: string; sous?: string; milieu?: string; droite?: string; suite?: string; pied: string;
}): string => `<div class="gs-route${classe ? ` ${classe}` : ''} en-scene">${fond}<div class="gs-chrome gs-en-route"><header><div class="gs-vers">${titre ? `<h1>${esc(titre)}</h1>` : ''}${sous}</div>${milieu}${
  droite ? `<div class="gs-du-trajet">${droite}</div>` : ''}${suite}</header></div>${pied}</div>`;
