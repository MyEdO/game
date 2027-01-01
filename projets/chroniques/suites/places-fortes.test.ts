/** Les places fortes de Chroniques (MyEdO/game#7594) : chaque lieu clos porte son enceinte (`MapPlace.assaut`), de pierre, de
 *  pieux, de château ou naine, et un assaut de chacune y a son issue, joué par l'IA dans ses deux camps. */
import { nombreDHommes } from '../../../src/engine/effectifs';
import { describe, expect, it } from 'vitest';
import { paquetDuJeu } from '../../../src/noyau';
import { cleDuNoeud } from '../../../src/data/schemas/grammaire/lieu';
import { lieuDeTest } from '../../../src/engine/lieuDeTest.testkit';
import { tableTotale } from '../../../src/lib/tableTotale';
import { jouerUnAssaut } from '../../../src/hote/assaut.testkit';
import { abriDuRempart } from '../../../src/noyau/monde/rempart.testkit';
import { chroniques } from '../contenu';
import { partie } from '../partie';

const ENCEINTES: Record<string, string[]> = {
  'plateau-enceinte-de-ville': ['altdorf', 'bogenhafen', 'dunkelberg', 'grunburg', 'helmgart', 'montfort', 'ubersreik'],
  'plateau-enceinte-de-palissade': ['holthusen'],
  'plateau-enceinte-de-chateau': ['chateau-drachenfels', 'chateau-grauenberg', 'chateau-reikguard', 'chateau-wittgenstein', 'fort-du-sang', 'graumarkschlosse', 'helspire', 'manoir-steirlich', 'sanglac-castle', 'tour-noire'],
  'plateau-enceinte-naine': ['karak-azgaraz', 'karak-ziflin'],
};

/** Une compagnie de la faction `assaillante` devant le lieu `lieu`, que tiennent deux patrouilleurs routiers, à la graine `graine`,
 *  jusqu'à ce qu'attend `prouve`. */
const assaut = (id: string, assaillante: string, graine: number, bati = false, prouve?: Parameters<typeof jouerUnAssaut>[2]) => jouerUnAssaut(partie, {
  lieu: lieuDeTest(id),
  graine,
  camps: ({ data }) => {
    if (bati) data.worldMap = { ...data.worldMap!, places: data.worldMap!.places.map((p) => (p.id === id ? { ...p, services: [...p.services ?? [], { id: 'palissade', kind: { id: 'fortification' }, niveau: 1 }] as never } : p)) };
    const patrouille = data.compagnies!.find((c) => c.faction === 'service-imperial-des-patrouilleurs-routiers')!;
    data.tenants = { ...data.tenants, [cleDuNoeud({ lieu: lieuDeTest(id) })]: { faction: { id: 'service-imperial-des-patrouilleurs-routiers' } } };
    return [data.compagnies!.filter((c) => c.faction === assaillante).slice(0, 1), [{ ...patrouille, reserve: patrouille.reserve.slice(0, 2) }]];
  },
}, prouve);

describe('les places fortes de Chroniques (MyEdO/game#7594)', () => {
  it('chaque lieu clos porte son enceinte, et nul autre', () => {
    const closes = paquetDuJeu(chroniques).worldMap!.places.flatMap((p) => (p.assaut ? [[p.assaut.id, p.id]] : []));
    expect(tableTotale(Object.keys(ENCEINTES), (s) => closes.flatMap(([scene, id]) => (scene === s ? [id] : [])).sort())).toEqual(ENCEINTES);
    expect(closes).toHaveLength(20);
  });

  it('un lieu se défend par ses hommes (MyEdO/game#7672) : chaque lieu qui en compte a un tenant, et aucune compagnie de départ n’est la garnison du sien', () => {
    const { places } = paquetDuJeu(chroniques).worldMap!;
    const gardes = places.filter((p) => p.effectif);
    expect(gardes.map((p) => p.id)).toEqual(expect.arrayContaining(['altdorf', 'helmgart', 'tour-noire', 'chateau-reikguard', 'chateau-grauenberg', 'karak-azgaraz', 'karak-ziflin']));
    expect(gardes.filter((p) => !p.tenant).map((p) => p.id)).toEqual([]);
    expect(gardes.filter((p) => p.guet && nombreDHommes(p.effectif, 'guet') !== p.guet.complet).map((p) => p.id), 'chaque Guet part à son complet').toEqual([]);
    expect(places.filter((p) => p.guet).map((p) => p.id)).toEqual(expect.arrayContaining(['altdorf', 'bogenhafen', 'ubersreik', 'kemperbad']));
    expect(places.flatMap((p) => p.compagnies ?? []).filter((c) => c.faction?.id === 'armee-reguliere-du-reikland')).toEqual([]);
  });

  it.each(Object.entries(ENCEINTES).map(([scene, [lieu]]) => ({ scene, lieu })))('$scene : cinq brigands viennent à bout de deux patrouilleurs devant $lieu, la porte sans Blessures ou eux seuls debout', ({ scene, lieu }) => {
    expect(assaut(lieu, 'bandits', 2, false, ({ porteAZero }) => porteAZero !== undefined)).toMatchObject({ scene, effectifs: [5, 2], issue: expect.stringMatching(/^(prouvee|victoire)$/) });
  }, 240_000);

  it('derrière la palissade, un chemin de ronde où l’on monte met à couvert et en hauteur qui la défend. AA 76 l.78 ; Lustria 86 l.48 ; MyEdO/game#6075', () => {
    const palissade = paquetDuJeu(chroniques).scenes.find((s) => s.id === 'plateau-enceinte-de-palissade')!;
    expect(abriDuRempart(palissade, { rempart: { x: 11, y: 20, z: 1 }, dehors: { x: 11, y: 26 }, dedans: palissade.entryPoints!.dedans }))
      .toEqual({ hauteurM: 2, auRempart: { blocked: false, cover: 'totale' }, dehors: { blocked: false, cover: 'none' }, seMonte: true });
  });

  it('un bourg ouvert qui a bâti sa Fortification se défend derrière sa palissade, la porte à forcer. Lustria 86 l.48 ; MyEdO/game#6075', () => {
    expect(assaut('eilhart', 'bandits', 7919, true)).toMatchObject({ scene: 'plateau-enceinte-de-palissade', effectifs: [5, 2], issue: expect.stringMatching(/^(porteForcee|victoire)$/) });
  }, 240_000);
});
