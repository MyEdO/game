/** Les places fortes de Chroniques (MyEdO/game#7594) : chaque lieu clos porte son enceinte (`MapPlace.assaut`), de pierre, de
 *  pieux, de château ou naine, et un assaut de chacune y a son issue, joué par l'IA dans ses deux camps. */
import { describe, expect, it } from 'vitest';
import { paquetDuJeu } from '../../../src/noyau';
import { cleDuNoeud } from '../../../src/data/schemas/grammaire/lieu';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { tableTotale } from '../../../src/lib/tableTotale';
import { jouerUnAssaut } from '../../../src/hote/assaut.testkit';
import { chroniques } from '../contenu';
import { partie } from '../partie';

const ENCEINTES: Record<string, string[]> = {
  'plateau-enceinte-de-ville': ['altdorf', 'bogenhafen', 'dunkelberg', 'grunburg', 'helmgart', 'montfort', 'ubersreik'],
  'plateau-enceinte-de-palissade': ['holthusen'],
  'plateau-enceinte-de-chateau': ['chateau-drachenfels', 'chateau-grauenberg', 'chateau-reikguard', 'chateau-wittgenstein', 'fort-du-sang', 'graumarkschlosse', 'helspire', 'manoir-steirlich', 'sanglac-castle', 'tour-noire'],
  'plateau-enceinte-naine': ['karak-azgaraz', 'karak-ziflin'],
};

/** Deux compagnies de la faction `assaillante` devant le lieu `lieu`, que tient la garnison de l'armée, à la graine `graine`. */
const assaut = (id: string, assaillante: string, graine: number) => jouerUnAssaut(partie, {
  lieu: lieuDeTest(id),
  graine,
  camps: ({ data }) => {
    const garnison = data.compagnies!.find((c) => c.faction === 'armee-reguliere-du-reikland')!;
    data.tenants = { ...data.tenants, [cleDuNoeud({ lieu: lieuDeTest(id) })]: { faction: { id: 'armee-reguliere-du-reikland' } } };
    return [data.compagnies!.filter((c) => c.faction === assaillante).slice(0, 2), [garnison]];
  },
});

describe('les places fortes de Chroniques (MyEdO/game#7594)', () => {
  it('chaque lieu clos porte son enceinte, et nul autre', () => {
    const closes = paquetDuJeu(chroniques).worldMap!.places.flatMap((p) => (p.assaut ? [[p.assaut.id, p.id]] : []));
    expect(tableTotale(Object.keys(ENCEINTES), (s) => closes.flatMap(([scene, id]) => (scene === s ? [id] : [])).sort())).toEqual(ENCEINTES);
    expect(closes).toHaveLength(20);
  });

  it.each(Object.entries(ENCEINTES).map(([scene, [lieu]]) => ({ scene, lieu })))('$scene : dix brigands en forcent la porte devant $lieu', ({ scene, lieu }) => {
    expect(assaut(lieu, 'bandits', 7919)).toMatchObject({ scene, effectifs: [10, 5], issue: 'porteForcee' });
  }, 240_000);
});
