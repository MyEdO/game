/**
 * LES DESSINS DE TROIS QUARTS (`troisQuarts.json`) : le corps d'une tenue, la tête d'un visage sous sa coiffe. Une figurine du
 * jeu qui les porte se joue de profil ; les autres n'en ont pas encore. MyEdO/game#7981
 */
import type { TroisQuarts } from './acteurs';
import dessins from './troisQuarts.json';

type IdDuCorps = keyof typeof dessins.corps;
const assemble = ({ epaules, jambe, pieces }: Pick<TroisQuarts, 'epaules' | 'jambe' | 'pieces'>, { piece }: { piece: string }): TroisQuarts => ({ epaules, jambe, pieces: [...pieces, piece] });
/** Le dessin `id`, tel qu'il a été fait. */
export const dessinDeTroisQuarts = (id: IdDuCorps): TroisQuarts => assemble(dessins.corps[id], dessins.tetes[id]);

const TETES = Object.values(dessins.tetes), COIFFES = new Set(TETES.flatMap(({ coiffe }) => coiffe || []));
/** Le dessin d'un homme de `race` vêtu des pièces `tenue`, au visage de rang `visage` : le corps de sa tenue, la tête de son
 *  visage sous la même coiffe ; `null` s'il en manque un. */
export function troisQuartsDe(race: string, tenue: readonly string[], visage: number | null): TroisQuarts | null {
  const cle = [...tenue].sort().join(' '), coiffe = tenue.find((id) => COIFFES.has(id)) ?? '';
  const corps = Object.values(dessins.corps).find((c) => c.race === race && c.tenue.join(' ') === cle);
  const tete = TETES.find((t) => t.race === race && t.visage === visage && t.coiffe === coiffe);
  return corps && tete ? assemble(corps, tete) : null;
}
