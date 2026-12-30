/**
 * ENTRER À UN POINT D'INTÉRÊT DU LIEU (#3611) : le choix `ecranDuLieu.entrer` désigne un point du plan du lieu où se
 * tient le groupe (`IdDePointDInteret`), le noyau en lit la scène, la sienne ou celle de l'établissement qu'il vise
 * (`PlaceService.scene`, MyEdO/game#5474) ; l'écran du lieu fermé, un point hors de ses entrées,
 * un autre écran par-dessus ou une scène absente du registre, il refuse et le dit (`refusDuChoix`, `refusDEntrerAuPoint`).
 * L'écran du lieu le projette en geste (`lieuEnVue`).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { type Scene } from './monde/scene';
import type { WorldMap } from './worldMap';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { lieuEnVue } from './lieuEnVue';
import { DESIGNATIONS } from './designations';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

/** La sorte d'établissement de la suite. */
const SORTE = 'sorte-de-test';
const CATALOGUE = catalogueAvec({ 'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Sorte de test' }] });
const kind = { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) };

function scene(id: string): Scene {
  const s = emptyScene('scene-test', 6, 6);
  s.id = id;
  s.label = id;
  s.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  return s;
}

const worldMap: WorldMap = {
  id: 'poi-carte', label: 'Carte', routes: [],
  places: [{
    id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'poi-place' },
    services: [
      { id: etablissementDeTest('chais'), kind, label: 'Le chais', scene: { id: 'poi-chais' } },
      { id: etablissementDeTest('atelier'), kind, label: 'L’atelier' },
    ],
    poi: [
      { id: 'poi-cave', label: 'La cave', pos: { x: 10, y: 10 }, sceneId: { id: 'poi-cave' } },
      { id: 'poi-perdu', label: 'Le puits', pos: { x: 20, y: 20 }, sceneId: { id: 'nulle-part' } },
      { id: 'poi-auberge', pos: { x: 30, y: 30 }, service: { id: 'auberge' } },
      { id: 'poi-chais', pos: { x: 40, y: 40 }, service: { id: 'chais' } },
      { id: 'poi-atelier', pos: { x: 50, y: 50 }, service: { id: 'atelier' } },
    ],
  }],
};

let banc: Banc;
const g = () => banc.getState();
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const dernier = () => g().refus?.raison;

describe('le choix `ecranDuLieu.entrer`', () => {
  beforeEach(() => {
    resetSceneRegistry();
    banc = ouvrirLeBanc({ catalogue: CATALOGUE });
    g().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
    g().chargerLeProjet({ scenes: [scene('poi-place'), scene('poi-cave'), scene('poi-chais')], entryId: 'poi-place', worldMap, projet: null });
    g().ouvrirLeLieu();
  });

  it('désigne les points du lieu qui mènent à une scène : la leur, ou celle de l’établissement qu’ils visent', () => {
    expect(DESIGNATIONS.IdDePointDInteret.lire(g())).toEqual(['poi-cave', 'poi-perdu', 'poi-chais']);
  });

  it('l’écran du lieu projette chaque entrée en geste, fermée par sa raison', () => {
    expect(lieuEnVue(g())?.pointsDInteret.map((p) => [p.id, p.geste.geste, p.geste.refus])).toEqual([
      ['poi-cave', { verbe: 'fenetreChoisir', args: ['ecranDuLieu', 'entrer', 'poi-cave'] }, null],
      ['poi-perdu', { verbe: 'fenetreChoisir', args: ['ecranDuLieu', 'entrer', 'poi-perdu'] }, { motif: 'pointSansScene', lieu: 'Le puits' }],
      ['poi-chais', { verbe: 'fenetreChoisir', args: ['ecranDuLieu', 'entrer', 'poi-chais'] }, null],
    ]);
    expect(lieuEnVue(g())?.pointsDInteret.find((p) => p.id === 'poi-chais')?.nom).toBe('Le chais');
  });

  it('entre dans la scène de l’établissement que vise le point', () => {
    g().fenetreChoisir('ecranDuLieu', 'entrer', 'poi-chais');
    expect([g().scene?.id, g().lieuOuvert]).toEqual(['poi-chais', false]);
  });

  it('entre dans la scène du point et ferme l’écran du lieu', () => {
    g().fenetreChoisir('ecranDuLieu', 'entrer', 'poi-cave');
    expect([g().scene?.id, g().lieuOuvert]).toEqual(['poi-cave', false]);
  });

  it.each([
    ['un id hors des entrées du lieu', 'nulle-part', () => ({ motif: 'choixFerme' })],
    ['un point qui mène à un service, pas à une scène', 'poi-auberge', () => ({ motif: 'choixFerme' })],
    ['un point qui vise un établissement sans scène', 'poi-atelier', () => ({ motif: 'choixFerme' })],
    ['un point vers une scène absente du registre', 'poi-perdu', () => ({ motif: 'pointSansScene', lieu: 'Le puits' })],
  ] as const)('refuse et le dit : %s', (_cas, poi, raison) => {
    g().fenetreChoisir('ecranDuLieu', 'entrer', poi);
    expect([g().scene?.id, g().lieuOuvert, dernier()]).toEqual(['poi-place', true, raison()]);
  });

  it('refuse et le dit l’écran du lieu fermé', () => {
    g().fenetreFermer('ecranDuLieu');
    g().fenetreChoisir('ecranDuLieu', 'entrer', 'poi-cave');
    expect([g().scene?.id, dernier()]).toEqual(['poi-place', { motif: 'fenetreFermee' }]);
  });

  it('refuse et le dit sous un autre écran : la carte du monde ouverte par-dessus', () => {
    banc.setState({ worldMapOpen: true });
    g().fenetreChoisir('ecranDuLieu', 'entrer', 'poi-cave');
    expect([g().scene?.id, g().lieuOuvert, dernier()]).toEqual(['poi-place', true, { motif: 'ecranDuLieuFerme' }]);
  });
});

describe('l’arrivée dans la scène du lieu', () => {
  it('le groupe s’y pose et joue le déclencheur de sa case ; déjà dans la scène, fermer l’écran ne le rejoue pas', () => {
    resetSceneRegistry();
    banc = ouvrirLeBanc({ catalogue: CATALOGUE });
    g().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
    const place = scene('poi-place');
    place.triggers = [{ id: 'accueil', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'arrive', value: true } } }];
    g().chargerLeProjet({ scenes: [scene('en-route'), place], entryId: 'en-route', worldMap, projet: null });
    banc.setState((s) => ({ compagnies: s.compagnies.map((c) => ({ ...c, position: { lieu: lieuDeTest('bourg') } })), lieuOuvert: true }));
    g().fenetreFermer('ecranDuLieu');
    expect([g().scene?.id, g().flags.arrive]).toEqual(['poi-place', true]);
    banc.setState({ flags: {} });
    g().ouvrirLeLieu();
    g().fenetreFermer('ecranDuLieu');
    expect([g().lieuOuvert, g().flags.arrive]).toEqual([false, undefined]);
  });
});
