/** Ce que chaque héros paie d'une marchandise, ou reçoit d'un lot vendu, aux zones du commerce. MyEdO/game#3004 */
import { afterEach, expect, it } from 'vitest';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { effacerLesSurcharges, setRule } from '../engine/policy';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { lesDesA } from '../noyau/battleRng.testkit';
import { acheterAuMarche, aLaHalleDeTest, CONVOI_DE_TEST, marchander } from '../noyau/cargaison.testkit';
import { marcheEnVue } from '../noyau/marcheEnVue';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { zonesDuCommerce } from './commerce';
import { zonesDeLEcran } from './ecran/ensemble';
import type { Entite } from './elements';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import { emptyScene } from '../noyau/monde/sceneNeuve';

function ouvrir(nombre = 1) {
  setRule('test-bandes-auto', 'off');
  const banc = ouvrirLeBanc();
  const heros = tousLesHerosDeScenario(idsDeTest).slice(0, nombre), [h] = heros;
  h.skills = [...h.skills.filter((s) => s.id !== 'marchandage'), { id: 'marchandage', advances: 45 } as (typeof h.skills)[number]];
  aLaHalleDeTest(banc.getState, banc.setState, heros);
  banc.setState({ scene: emptyScene('scene-P', 2, 2) });
  const zones = () => {
    const etat = banc.getState(), p = projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetre = fenetreADessiner(etat);
    return zonesDuCommerce(etat, p, fenetre, zonesDeLEcran(etat, p, fenetre, null, null, []), {});
  };
  return { ...banc, heros, zones };
}

afterEach(() => effacerLesSurcharges());

/** Les parts de la page du service `service` du commerce : chaque curseur, ce qu'il règle et ses bornes ; chaque puce, rien. */
const partsReglables = (zones: ReturnType<ReturnType<typeof ouvrir>['zones']>, service = 0) => {
  const { elements, page } = zones!['commerce.services']![service] as Entite;
  const composee = elements.flatMap((e) => (e.type === 'entite' && e.page ? [e.page] : []));
  return [...(page?.elements ?? []), ...composee.flatMap((e) => e.elements)].flatMap((e) => (!e.id.startsWith('part/') || e.id === 'part/total' ? []
    : [[e.id.slice('part/'.length), e.type === 'curseur' ? [e.verbe, ...e.arguments, e.valeur, e.min, e.max, e.pas] : null]]));
};

it('la part de chaque héros que tient le siège se règle dans sa bourse ; celle d’un autre siège se lit', () => {
  const { getState, setState, zones, heros: [a, b] } = ouvrir(2);
  setState((s) => ({ party: s.party.map((x) => withBourseMoney(x, fromBrass(x.id === a.id ? 1000 * 240 : 50), idsDeTest)) }));
  getState().fenetreChoisir('marcheDeTerre', 'offre', zones()!['commerce.services']![0].elements[0].id.slice('offre/'.length));
  getState().fenetreChoisir('marcheDeTerre', 'encombrement', 10);
  const total = marcheEnVue(getState())!.achat!.total, sous = toBrass(total);
  expect(partsReglables(zones())).toEqual([
    [a.id, ['reglerLaPart', 'cargaison', a.id, sous - 50, 0, sous, 240]],
    [b.id, ['reglerLaPart', 'cargaison', b.id, 50, 0, 50, 240]],
  ]);
  getState().reglerLaPart('cargaison', b.id, 0);
  expect(marcheEnVue(getState())!.achat!.parts.map((p) => toBrass(p.part)), 'l’autre bourse paie le reste').toEqual([sous, 0]);

  setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, seatNames: { 0: 'Hôte', 1: 'Invitée' }, ownership: { [a.id]: 0, [b.id]: 1 } } }));
  expect(partsReglables(zones()).map(([id, regle]) => [id, regle !== null])).toEqual([[a.id, true], [b.id, false]]);
  setState((s) => ({ net: { ...s.net, mode: 'invite', mySeat: 1 } }));
  expect(partsReglables(zones()).map(([id, regle]) => [id, regle !== null])).toEqual([[a.id, false], [b.id, true]]);
});

it('hors des bourses ou sous le Marchandage, la part ne se règle pas ; seul, un héros n’a rien à répartir', () => {
  const offrir = ({ getState, zones }: ReturnType<typeof ouvrir>) => getState().fenetreChoisir('marcheDeTerre', 'offre', zones()!['commerce.services']![0].elements[0].id.slice('offre/'.length));
  const regles = (o: ReturnType<typeof ouvrir>) => partsReglables(o.zones()).map(([, regle]) => regle);
  const seul = ouvrir();
  offrir(seul);
  expect(regles(seul)).toEqual([null]);
  const pauvres = ouvrir(2);
  pauvres.setState((s) => ({ party: s.party.map((x) => withBourseMoney(x, fromBrass(0), idsDeTest)) }));
  offrir(pauvres);
  expect(regles(pauvres)).toEqual([null, null]);
  const marchande = ouvrir(2);
  lesDesA(10, 100, () => acheterAuMarche(marchande.getState, 'marcheDeTerre', CONVOI_DE_TEST, 'vin-eau-de-vie', 10));
  marchander(marchande.getState);
  expect(regles(marchande)).toEqual([null, null]);
});

it('un lot à vendre montre ce que chacun reçoit, réglé au-delà de sa bourse, sans le total qui s’afficherait sur « Brader »', () => {
  const { getState, zones, heros: [a, b] } = ouvrir(2);
  const lots = () => zones()!['commerce.services']![0].elements.flatMap((e) => (e.type === 'entite' ? e.elements : [])).filter((e): e is Entite => e.type === 'entite' && e.id === 'lot/lot-2');
  const page = () => lots()[0].page!.elements;
  const parts = () => page().filter((e) => e.id.startsWith('part/')).map((e) => (e.type === 'curseur' ? [e.id, ...e.arguments, e.valeur, e.min, e.max] : [e.id]));
  expect(parts()).toEqual([[`part/${a.id}`, 'vente', a.id, 50, 0, 100], [`part/${b.id}`, 'vente', b.id, 50, 0, 100]]);
  expect(page().some((e) => e.type === 'ligne' && e.id === 'parts')).toBe(true);
  getState().reglerLaPart('vente', b.id, 100);
  expect(parts().map((p) => p[3])).toEqual([0, 100]);
});
