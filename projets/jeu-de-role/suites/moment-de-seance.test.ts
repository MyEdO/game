/** Un projet livré qui porte une Ambition ou un objectif à `auSolde` a dans sa donnée un moment où passe la séance :
 *  l'Effet `sessionEnd`, une fin de campagne ou l'Effet `interlude`. CRB 017 l.13, l.23 ; MyEdO/game#7315 */
import { describe, expect, it } from 'vitest';
import { listerProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { lireProjetLivre } from '../../../scripts/source/projetLivre.mjs';

/** Les objets JSON de `noeud`, à toute profondeur. */
function* objetsDe(noeud: unknown): Generator<Record<string, unknown>> {
  if (typeof noeud !== 'object' || noeud === null) return;
  if (!Array.isArray(noeud)) yield noeud as Record<string, unknown>;
  for (const enfant of Object.values(noeud)) yield* objetsDe(enfant);
}

const attendUneSeance = (o: Record<string, unknown>): boolean => 'auSolde' in o || (Array.isArray(o.ambitions) && o.ambitions.length > 0);
const passeUneSeance = (o: Record<string, unknown>): boolean => o.type === 'sessionEnd' || o.type === 'interlude' || (Array.isArray(o.clotures) && o.clotures.length > 0);

describe('le moment de séance des projets livrés', () => {
  it('chaque projet à Ambition ou à `auSolde` en a une source', () => {
    const sansMoment = listerProjetsLivres().filter((rel) => {
      const objets = [...objetsDe(lireProjetLivre(rel))];
      return objets.some(attendUneSeance) && !objets.some(passeUneSeance);
    });
    expect(sansMoment).toEqual([]);
  });
});
