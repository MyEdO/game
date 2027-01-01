/**
 * LES COUCHAGES DE L'ÉTABLISSEMENT (#4277 B2b) : la qualité et les couchages d'auberge d'un établissement d'hébergement ont UN
 * porteur, `PlaceService.rest`, résolu une fois à l'ouverture du repos et porté par `PendingRest` : couchages, pitances,
 * prix (`prixDuCouchage`) et risque (`risquesDesCouchages`) le lisent là. ACE 23 l.56 ; LDB 66 l.5, l.12-16, l.28
 */
import { idDeMaladie, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { risquesDeContagion } from './cascade.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import type { MapPlace, CouchageDAuberge, WorldMap } from './worldMap';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { appariementEnChambres, partsDuRepos, prixDuCouchage } from './chambresDuRepos';
import { couchagesDeLaNuit, foodOptions } from './restFlow';
import { toBrass } from '../engine/money';
import { ensureBourse, setBourseBrass } from '../engine/bourse';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const ACE = { book: 'altdorf-couronne-de-l-empire', page: 50, note: 'ACE 23 l.56' };
/** L'asile de nuit de Miriam : chambre commune 5 sc (vérole urticante 5 %), repas 3 sc (courante galopante 5 %). ACE 23 l.56 */
const ASILE: CouchageDAuberge[] = [
  { id: 'commune', price: { brass: 5 }, risque: { disease: { id: idDeMaladie('verole-de-test') }, pct: 5 }, source: ACE },
  { id: 'repas', price: { brass: 3 }, risque: { disease: { id: idDeMaladie('courante-de-test') }, pct: 5 }, source: ACE },
];

let banc: Banc;
const g = () => banc.getState();

/** Le groupe au lieu dont l'unique établissement est `service`, le repos de cet établissement ouvert. */
function reposA(service: NonNullable<MapPlace['services']>[number]): void {
  resetSceneRegistry();
  banc = ouvrirLeBanc();
  const place = emptyScene('place', 6, 6);
  place.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  const carte: WorldMap = { id: 'carte', label: 'Carte', routes: [], places: [{ id: lieuDeTest('bourg'), label: 'Altdorf', pos: { x: 0, y: 0 }, scene: { id: 'place' }, services: [service] }] };
  g().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest).map((h) => { const b = ensureBourse(h, idsDeTest); setBourseBrass(b, 1000, idsDeTest); return b; }));
  g().chargerLeProjet({ scenes: [place], entryId: 'place', worldMap: carte, projet: null });
  g().ouvrirLeLieu();
  g().ouvrirLeRepos(service.id);
}
const nuit = () => g().pendingRest!;
const vivants = () => g().party.filter((h) => !h.dead);

describe('l’asile de nuit (ACE 23 l.56)', () => {
  it('offre ses seuls couchages et pitances, la salle commune par défaut, aucune chambre', () => {
    reposA({ id: etablissementDeTest('asile'), kind: { id: 'auberge' }, rest: { couchages: ASILE } });
    const [h] = vivants();
    expect(couchagesDeLaNuit(nuit(), g().party, h.id).map((c) => c.id)).toEqual(['commune', 'dehors']);
    expect(foodOptions(g(), nuit(), [h], g().catalogue).filter((f) => f !== 'ration')).toEqual(['repas', 'rien']);
    expect(vivants().map((x) => nuit().perHero[x.id].lodging)).toEqual(vivants().map(() => 'commune'));
  });

  it('chaque couchage se paie à son prix, sans facteur de qualité', () => {
    reposA({ id: etablissementDeTest('asile'), kind: { id: 'auberge' }, rest: { qualiteDuRepos: 'grande', couchages: ASILE } });
    const [h] = vivants();
    g().fenetreChoisir('repos', 'pitance', 'repas', h.id);
    expect(toBrass(partsDuRepos(nuit(), g().party)[h.id])).toBe(5 + 3);
  });

  it('dormir joue le risque de chaque couchage pour qui le prend, et pour lui seul', () => {
    const certain = ASILE.map((o) => ({ ...o, risque: { ...o.risque!, pct: 100 } }));
    reposA({ id: etablissementDeTest('asile'), kind: { id: 'auberge' }, rest: { couchages: certain } });
    const [preneur, ...autres] = vivants();
    g().fenetreChoisir('repos', 'pitance', 'repas', preneur.id);
    for (const a of autres) {
      g().fenetreChoisir('repos', 'couchage', 'dehors', a.id);
      g().fenetreChoisir('repos', 'pitance', 'rien', a.id);
    }
    g().fenetreValider('repos');
    expect(risquesDeContagion(g)).toEqual([[preneur.id, 'courante-de-test'], [preneur.id, 'verole-de-test']]);
  });

  /** L'asile au risque certain : un preneur qui ne règle que `reglage`, les autres dehors et sans pitance ; les
   *  contagions de la nuit, par héros. */
  function contagionsDuPreneur(reglage: { couchage: 'commune' | 'dehors'; pitance: 'repas' | 'rien' }) {
    const certain = ASILE.map((o) => ({ ...o, risque: { ...o.risque!, pct: 100 } }));
    reposA({ id: etablissementDeTest('asile'), kind: { id: 'auberge' }, rest: { couchages: certain } });
    const [preneur, ...autres] = vivants();
    g().fenetreChoisir('repos', 'couchage', reglage.couchage, preneur.id);
    g().fenetreChoisir('repos', 'pitance', reglage.pitance, preneur.id);
    for (const a of autres) {
      g().fenetreChoisir('repos', 'couchage', 'dehors', a.id);
      g().fenetreChoisir('repos', 'pitance', 'rien', a.id);
    }
    g().fenetreValider('repos');
    return risquesDeContagion(g);
  }

  it('la salle commune sans repas n’expose qu’à la vérole urticante', () => {
    const contagions = contagionsDuPreneur({ couchage: 'commune', pitance: 'rien' });
    expect(contagions).toEqual([[vivants()[0].id, 'verole-de-test']]);
  });

  it('le repas sans salle commune n’expose qu’à la courante galopante', () => {
    const contagions = contagionsDuPreneur({ couchage: 'dehors', pitance: 'repas' });
    expect(contagions).toEqual([[vivants()[0].id, 'courante-de-test']]);
  });
});

describe('le couchage par défaut d’un établissement (#4277)', () => {
  it.each([[['commune', 'grande']], [['grande', 'commune']]] as const)('ne dépend pas de l’ordre des couchages %j : la grande chambre de troupe', (ids) => {
    reposA({ id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, rest: { couchages: ids.map((id) => ({ id, source: ACE })) } });
    const enGrandeChambre = appariementEnChambres(vivants(), 'grande');
    expect(vivants().map((h) => nuit().perHero[h.id].lodging)).toEqual(vivants().map((h) => enGrandeChambre[h.id]));
  });
});

describe('une auberge de grande qualité (LDB 66 l.5)', () => {
  it('chambre et repas au double du livre', () => {
    reposA({ id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, rest: { qualiteDuRepos: 'grande' } });
    const [a, b] = vivants();
    for (const h of [a, b]) g().fenetreChoisir('repos', 'pitance', 'repas', h.id);
    expect(nuit().perHero[a.id].lodging).toBe(nuit().perHero[b.id].lodging);
    const chambre = toBrass(prixDuCouchage({ id: 'chambre' }, 'normale'));
    const repas = toBrass(prixDuCouchage({ id: 'repas' }, 'normale'));
    const parts = partsDuRepos(nuit(), g().party);
    expect(toBrass(parts[a.id]) + toBrass(parts[b.id])).toBe(2 * chambre + 2 * 2 * repas);
  });
});

describe('un établissement d’hébergement sans `rest` (#4277 B1)', () => {
  it('ouvre le repos avec les couchages du livre, en chambres', () => {
    reposA({ id: etablissementDeTest('auberge'), kind: { id: 'auberge' } });
    expect(nuit().couchages.map((o) => o.id)).toEqual(['commune', 'chambre', 'grande', 'repas']);
    expect(nuit().perHero[vivants()[0].id].lodging).toBe('chambre-1');
  });
});
