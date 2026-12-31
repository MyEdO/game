// @vitest-environment jsdom
/** La carte de la page de la colonie : la Lustrie par le dessin commun, le plan de la région à plan où se tient la
 *  compagnie ouvert par son symbole, rendu par sa sortie ; un lieu se choisit sans partir, au pointeur comme au clavier
 *  (`cliquerAuClavier`). Les lieux attendus se lisent à la carte du projet chargé. MyEdO/game#7024 */
import { afterEach, expect, it } from 'vitest';
import { quitterLAccueil } from '../../../hotes/pions/accueil.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { cadreDe, type WorldMap } from '../../../src/noyau/worldMap';
import { COLONIE } from '../cote';
import { demarrer } from '../page';
import { reprendre } from '../partie';

const presser = (selecteur: string) => document.querySelector<HTMLElement | SVGElement>(selecteur)!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
const toucher = (selecteur: string, key: string) => document.querySelector<HTMLElement | SVGElement>(selecteur)!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const lieux = () => [...document.querySelectorAll<SVGElement>('.tableau-colonie .carte-de-la-partie .lieux [data-lieu]')].map((l) => l.dataset.lieu).sort();
const sortie = () => document.querySelector<HTMLElement>('.tableau-colonie .carte-de-la-partie + .gestes [data-jeu]');
const choisi = () => document.querySelector('.carte-de-la-partie .lieux .choisi')?.getAttribute('data-lieu');

afterEach(() => { document.body.innerHTML = ''; });

/** La page de la colonie fondée, sa page Carte ouverte, et la carte de sa partie. */
function ouvrirLaCarte() {
  document.body.innerHTML = '<main id="jeu" data-theme="gestion"></main>';
  const stockage = stockageEnMemoire();
  demarrer(document.querySelector<HTMLElement>('#jeu')!, stockage, 7);
  quitterLAccueil(document);
  presser('[data-colonie="fonder"]');
  presser('.navigation-colonie [data-colonie="carte"]');
  const partie = reprendre(stockage)!;
  try {
    return { stockage, carte: partie.partie.etat().worldMap! };
  } finally { partie.partie.fermer(); }
}

/** Ce que la carte `carte` montre : au plan de la région où se tient la colonie, ses lieux et l'autre bout de chaque
 *  route qui en sort, celui d'une route de mer à sa propre sortie (`<lieu>/mer`) quand une piste sort aussi vers lui
 *  (MyEdO/game#7300) ; au monde, les lieux et les symboles des régions du cadre racine. */
function cadres(carte: WorldMap) {
  const ville = carte.regions!.find((r) => r.id === cadreDe(carte, { lieu: COLONIE }))!;
  const auPlan = new Set(carte.places.filter((p) => cadreDe(carte, { lieu: p.id }) === ville.id).map((p) => p.id));
  const sortantes = carte.routes.flatMap((r) => (auPlan.has(r.a.id) !== auPlan.has(r.b.id) ? [{ lieu: auPlan.has(r.a.id) ? r.b.id : r.a.id, sea: r.voie?.id === 'maritime' }] : []));
  const aPied = new Set(sortantes.filter((x) => !x.sea).map((x) => x.lieu));
  const bouts = sortantes.map((x) => (x.sea && aPied.has(x.lieu) ? `${x.lieu}/mer` : x.lieu));
  const monde = [
    ...carte.places.filter((p) => cadreDe(carte, { lieu: p.id }) === null).map((p) => p.id),
    ...(carte.regions ?? []).filter((r) => r.plan && cadreDe(carte, { ville: r.id }) === null).map((r) => r.id),
  ];
  return { ville, plan: [...new Set([...auPlan, ...bouts])].sort(), monde: monde.sort(), sites: [...auPlan].filter((id) => id !== COLONIE) };
}

it('la page Carte s’ouvre sur le plan de la région où se tient la compagnie, sa sortie rend le monde, le symbole de la région rouvre son plan', () => {
  const { stockage, carte } = ouvrirLaCarte();
  const { ville, plan, monde, sites } = cadres(carte);
  expect([lieux(), sortie()?.textContent], 'le plan de la région, et les lieux du monde qui le bordent').toEqual([plan, expect.stringContaining(ville.label)]);
  presser(`.carte-de-la-partie .lieux [data-lieu="${sites[0]}"]`);
  expect(choisi(), 'le lieu choisi, cerclé').toBe(sites[0]);
  const partie = reprendre(stockage)!;
  try {
    expect(partie.partie.etat().travelPlan, 'aucun départ au premier clic').toBeFalsy();
  } finally { partie.partie.fermer(); }
  presser('.carte-de-la-partie + .gestes [data-jeu]');
  expect([lieux(), sortie()], 'le monde, sans sortie').toEqual([monde, null]);
  presser(`.carte-de-la-partie .lieux [data-lieu="${ville.id}"][data-jeu]`);
  expect([lieux(), sortie()?.textContent], 'le plan rouvert').toEqual([plan, expect.stringContaining(ville.label)]);
});

it('au clavier, Entrée choisit un lieu du plan, Entrée sur le symbole de la région rouvre son plan, Espace y choisit un autre lieu', () => {
  const { carte } = ouvrirLaCarte();
  const { ville, plan, monde, sites } = cadres(carte);
  toucher(`.carte-de-la-partie .lieux [data-lieu="${sites[0]}"]`, 'Enter');
  expect(choisi(), 'Entrée choisit le lieu').toBe(sites[0]);
  presser('.carte-de-la-partie + .gestes [data-jeu]');
  expect(lieux(), 'le monde').toEqual(monde);
  toucher(`.carte-de-la-partie .lieux [data-lieu="${ville.id}"][data-jeu]`, 'Enter');
  expect(lieux(), 'Entrée sur le symbole rouvre le plan').toEqual(plan);
  toucher(`.carte-de-la-partie .lieux [data-lieu="${sites[1]}"]`, ' ');
  expect(choisi(), 'Espace choisit le lieu').toBe(sites[1]);
});

it('une route de mer se dessine par la mer en plus de deux sommets, une piste qu’aucune carte des livres ne montre n’a pas de trait ; un clic sur la sortie de mer d’un lieu que la piste rejoint aussi choisit ce lieu (MyEdO/game#7300, MyEdO/game#5629)', () => {
  const { carte } = ouvrirLaCarte();
  const { plan } = cadres(carte);
  const sommets = new Map([...document.querySelectorAll<SVGPolylineElement>('.carte-de-la-partie .sol-de-la-carte polyline.route')]
    .map((p) => [p.dataset.route!, p.getAttribute('points')!.split(' ').length]));
  const deMer = carte.routes.filter((r) => r.voie?.id === 'maritime' && sommets.has(r.id)).map((r) => r.id);
  expect(deMer.filter((id) => sommets.get(id)! > 2), 'des routes de mer tracées par la mer').not.toEqual([]);
  const pistes = carte.routes.filter((r) => r.voie?.id !== 'maritime');
  expect([pistes.length > 0, pistes.filter((r) => r.points || sommets.has(r.id)).map((r) => r.id)], 'aucun trait de piste').toEqual([true, []]);
  const parMer = plan.find((id) => id.endsWith('/mer'))!;
  const lieu = parMer.slice(0, -'/mer'.length);
  presser(`.carte-de-la-partie .lieux [data-lieu="${parMer}"]`);
  expect([...document.querySelectorAll('.carte-de-la-partie .lieux .choisi')].map((g) => g.getAttribute('data-lieu')).sort(), 'le lieu où mène la sortie, ses deux sorties cerclées').toEqual([lieu, parMer]);
});
