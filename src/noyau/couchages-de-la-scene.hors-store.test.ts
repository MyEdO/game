/**
 * LES COUCHAGES DE LA SCÈNE (#5149) : `ouvrirLeRepos` sans argument, hors lieu de la carte, ouvre la nuit aux couchages
 * d'auberge que la scène déclare (`Scene.rest.couchages`), une liste vide comprise, et à ceux du catalogue sans eux.
 * LDB 66 l.5
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { type Scene } from './monde/scene';
import { toBrass } from '../engine/money';
import { totalDesBourses } from './bourseFlow';
import { nuitsDeTroupe } from './reposEnVue';
import { exposesAuRisque } from './cascade.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();

const LDB = { book: 'livre-de-base', page: 302 };
const CHARS = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 };
/** Un héros sans bourse. */
const heros = (id: string): Combatant => blessuresSurLeProfil({
  id, label: id, camp: 'groupe', characteristics: { ...CHARS }, conditions: [], skills: [], talents: [], weapons: [], advantage: elanFixe(0),
  wounds: blessuresDeBase(12), movement: 4, items: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
} as Combatant) as Combatant;

/** Le relais : une auberge piètre de scène, aux couchages `couchages` s'il en porte ; le groupe à bourse vide sur la scène. */
function auRelais(couchages?: NonNullable<Scene['rest']>['couchages']): void {
  const scene = emptyScene('relais', 10, 10);
  scene.rest = { auberge: true, qualiteDuRepos: 'pietre', ...(couchages ? { couchages } : {}) };
  banc.setState({ mode: 'exploration', battle: null, party: [heros('h1'), heros('h2')], pendingRest: null, pendingCascade: null, scene, partyPos: { x: 1, y: 1 } } as never);
}

describe('une auberge de scène au séjour déjà payé (LDB 66 l.5)', () => {
  it('ouvre chambre et repas à note nulle : la nuit se valide sur bourse vide et le repas piètre expose à la Courante galopante', () => {
    auRelais([{ id: 'chambre', price: { brass: 0 }, source: LDB }, { id: 'repas', price: { brass: 0 }, source: LDB }]);
    g().ouvrirLeRepos();
    expect(g().pendingRest!.perHero).toEqual({ h1: { lodging: 'chambre-1', food: 'repas' }, h2: { lodging: 'chambre-1', food: 'repas' } });
    g().fenetreValider('repos');
    expect(g().pendingRest).toBeNull();
    expect(exposesAuRisque(g, 'courante-galopante', 10)).toEqual(['h1', 'h2']);
    expect(toBrass(totalDesBourses(g().party))).toBe(0);
  });

  it('sans couchages déclarées, la même auberge facture le livre : la note n’est pas couverte et la nuit reste à régler', () => {
    auRelais();
    g().ouvrirLeRepos();
    expect(g().pendingRest!.perHero, 'la nuit proposée tient dans la bourse vide').toEqual({ h1: { lodging: 'dehors', food: 'rien' }, h2: { lodging: 'dehors', food: 'rien' } });
    g().fenetreChoisir('repos', 'couchage', 'chambre-1', 'h1');
    g().fenetreValider('repos');
    expect(g().pendingRest).not.toBeNull();
    expect(g().pendingCascade).toBeNull();
  });

  it('une liste d’couchages déclarée vide ne vend rien, et ne retombe pas sur le catalogue', () => {
    auRelais([]);
    g().ouvrirLeRepos();
    expect(g().pendingRest!.couchages).toEqual([]);
  });

  it('offre une nuit de troupe par toit : assez de chambres pour tous, la grande à plus de deux dormeurs, chaque note refusée à une bourse vide (MyEdO/game#7967)', () => {
    auRelais();
    g().ouvrirLeRepos();
    expect(nuitsDeTroupe(g()).map((n) => n.toit)).toEqual(['chambre', 'commune', 'dehors']);
    g().fenetreFermer('repos');
    banc.setState({ party: ['h1', 'h2', 'h3'].map(heros) });
    g().ouvrirLeRepos();
    const nuits = nuitsDeTroupe(g());
    expect(nuits.map((n) => [n.toit, n.chambres, n.mets, n.voleurs, n.refus !== null])).toEqual([
      ['chambre', 2, 'repas', false, true], ['grande', 1, 'repas', false, true], ['commune', 1, 'repas', true, true], ['dehors', 1, 'rien', false, false],
    ]);
    for (const { perHero } of nuits) {
      for (const [id, { lodging, food }] of Object.entries(perHero)) {
        g().fenetreChoisir('repos', 'couchage', lodging, id);
        g().fenetreChoisir('repos', 'pitance', food, id);
      }
      expect(g().pendingRest!.perHero).toEqual(perHero);
    }
  });
});
