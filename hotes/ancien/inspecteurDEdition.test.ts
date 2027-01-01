// @vitest-environment jsdom
/** Le panneau droit lit les zones réelles du projet. MyEdO/game#6789 */
import { expect, it } from 'vitest';
import { zonesDeLEditeur } from '../../src/hote/editeur/vues';
import { type ZonesDeLEditeur } from '../../src/hote/editeur/zones';
import { editer, emptyNarratif, emptyScene, ouvrirLEdition, planDuCadre, type GesteDEdition } from '../../src/noyau/index';
import { emptyWorldMap, type WorldMap } from '../../src/noyau/worldMap';
import { lieuDeTest, regionDeTest } from '../../src/engine/lieuDeTest.testkit';
import type { ProjetDEdition } from '../../src/noyau/sceneEditLecture';
import { jeuDuClic } from '../kit/elements';
import { inspecteurDEdition } from './inspecteurDEdition';

function ouvrir(personnage = false) {
  const scene = emptyScene('atelier', 8, 8);
  if (personnage) scene.entities.push({ id: 'garde', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 1 } });
  scene.walls = [{ x: 2, y: 3, side: 'E', door: true, closed: true }];
  return ouvrirLEdition({ scenes: [scene], narratif: emptyNarratif() } as ProjetDEdition, { duDepot: false });
}

/** Chaque commande garde son geste et son refus, même dans une section repliée. */
function panneau(zones: ZonesDeLEditeur): HTMLElement {
  const el = document.createElement('div');
  el.innerHTML = inspecteurDEdition(zones, {
    icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
    motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
  });
  const champs = zones['editeur.inspecteur'];
  const elements = [...zones['editeur.options'], ...champs, ...zones['editeur.logique'], ...zones['editeur.validation']];
  const boutons = elements.flatMap((e) => {
    if (e.type === 'bouton') return [e];
    return e.type === 'choix' || e.type === 'liste' ? e.valeurs : [];
  });
  const parId = (a: unknown[], b: unknown[]) => String(a[0]).localeCompare(String(b[0]));
  expect([...el.querySelectorAll<HTMLButtonElement>('button[data-element="bouton"]')].map((b) => [b.dataset.id, jeuDuClic(b), b.disabled]).sort(parId))
    .toEqual(boutons.map((b) => [b.id, b.refus === null ? b.jeu : null, b.refus !== null]).sort(parId));
  expect([...el.querySelectorAll('form')].map((e) => e.dataset.id).sort()).toEqual(champs.filter((e) => e.type === 'formulaire').map((e) => e.id).sort());
  return el;
}

it('le pinceau et tous les terrains du catalogue sont disponibles avant les propriétés de la scène', () => {
  const s = ouvrir();
  const terrain = zonesDeLEditeur(s)['editeur.outils'][0].valeurs.find(({ jeu }) =>
    'edition' in jeu && jeu.edition.geste === 'outil' && jeu.edition.outil.mode === 'terrain')!.jeu;
  if (!('edition' in terrain) || terrain.edition.geste !== 'outil') throw new Error('Outil Terrain absent');
  const z = zonesDeLEditeur({ ...s, outil: terrain.edition.outil, pinceau: 3 });
  const el = panneau(z);
  expect(el.querySelector('.titre')?.textContent).toBe('Terrain');
  expect(el.querySelector('.pinceau [aria-pressed=true]')?.textContent).toBe('3×3');
  const catalogue = z['editeur.options'].find((e) => e.type === 'liste');
  expect([...el.querySelectorAll('.terrains button')].map((b) => b.textContent))
    .toEqual(catalogue?.type === 'liste' ? catalogue.valeurs.map((v) => v.libelle) : []);
  expect(el.querySelector('details[data-section="proprietes"] form')).not.toBeNull();
});

it('la porte choisie montre ses propriétés, la logique et la validation', () => {
  const z = zonesDeLEditeur({ ...ouvrir(), sel: { type: 'wall', x: 2, y: 3, z: 0, side: 'E' } });
  const el = panneau(z);
  expect(el.querySelector('.titre')?.textContent).toBe('Porte');
  expect(el.querySelector('.sous-titre')?.textContent).toContain('Arête 2, 3 E');
  expect(el.querySelector('[data-id="arete/fermee"]')?.textContent).toBe('Non');
  expect(el.querySelector('[data-id="arete/secrete"]')?.textContent).toBe('Oui');
  expect(el.querySelectorAll('.libelle-valeur.grise')).toHaveLength(2);
  expect(el.textContent).toContain('Logique de la scène');
  expect(el.textContent).toContain('Validation');
});

it('le personnage garde son inventaire au premier niveau et la suppression hors du défilement', () => {
  const z = zonesDeLEditeur({ ...ouvrir(true), sel: { type: 'entity', id: 'garde' } });
  const el = panneau(z);
  expect(el.querySelector('.titre')?.textContent).toBe('Personnage');
  expect(el.querySelector('[data-id="inventaire/ajouter"]')?.closest('details')).toBeNull();
  expect(el.querySelector('[data-place="pied"] [data-id="entite/supprimer"]')?.textContent).toContain('Supprimer');
});

it('au plan d’une ville, un clic sur la sortie de mer du lieu du dehors le sélectionne, et il compte les routes de ses deux sorties, sa piste et sa route de mer (#7300)', () => {
  const altdorf = regionDeTest('altdorf');
  const worldMap: WorldMap = {
    ...emptyWorldMap('monde'),
    regions: [{ id: altdorf, label: 'Altdorf', plan: { pos: { x: 50, y: 50 } } }],
    places: [
      { id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 10, y: 10 }, scene: { id: 'atelier' } },
      { id: lieuDeTest('docks'), label: 'Docks', pos: { x: 80, y: 80 }, scene: { id: 'atelier' }, region: { id: altdorf } },
    ],
    routes: [
      { id: 'chemin', a: { id: lieuDeTest('bourg') }, b: { id: lieuDeTest('docks') }, km: 20, modes: ['pied'] },
      { id: 'mer', a: { id: lieuDeTest('docks') }, b: { id: lieuDeTest('bourg') }, km: 30, modes: ['navire'], voie: { id: 'maritime' } },
    ],
  };
  const ouverte = ouvrirLEdition({ scenes: [emptyScene('atelier', 8, 8)], narratif: emptyNarratif(), worldMap } as ProjetDEdition, { duDepot: false });
  const enVille = [{ geste: 'document', document: 'carte' }, { geste: 'cadreMontre', cadre: altdorf }, { geste: 'outil', outil: { mode: 'selection' } }]
    .reduce((x, g) => editer(x, g as GesteDEdition), ouverte);
  const { pos } = planDuCadre(worldMap, altdorf, worldMap, () => undefined, enVille.catalogue).noeuds.find((n) => n.id === 'bourg/mer')!;
  const point = { case: { x: Math.floor(pos.x), y: Math.floor(pos.y) }, f: pos };
  const s = [{ geste: 'appui', point }, { geste: 'relache', point }].reduce((x, g) => editer(x, g as GesteDEdition), enVille);
  const el = document.createElement('div');
  el.innerHTML = inspecteurDEdition(zonesDeLEditeur(s), {
    icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
    motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
  });
  expect([s.sel, s.cadreMontre, [...el.querySelectorAll('[data-primitive="rubrique"]')].map((r) => r.textContent).filter((t) => t?.startsWith('Routes'))])
    .toEqual([{ type: 'place', id: 'bourg' }, altdorf, ['Routes (2)']]);
});
