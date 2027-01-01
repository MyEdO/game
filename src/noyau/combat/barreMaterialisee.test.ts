/**
 * LA BARRE MATÉRIALISÉE À L'OUVERTURE DU TOUR (#3935, variante B) : `fireTurnStartTriggers`, le point unique que jouent
 * `advanceTurn` et l'ouverture du Round, écrit dans le combattant qui devient actif chaque entrée qu'il possède au premier
 * emplacement rapide libre, puis ses gestes habituels. Fiche `user-arbitrage-barre-materialisee-et-sans-pages`.
 */
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { fireTurnStartTriggers } from './turnHooks';
import { poserDansBarre, RANGS_RAPIDES } from '../dispositionConsole';
import type { Combatant, ItemInstance } from '../../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { poserLInventaire } from '../../engine/items/pose';

const lanceur = (spells: string[]): Combatant =>
  (blessuresSurLeProfil({
    id: 'h1', name: 'h1', camp: 'groupe', advantage: elanFixe(0), conditions: [], talents: [], activeEffects: [], groups: [],
    wounds: blessuresDeBase(10),
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 35, agilite: 40, dexterite: 45, intelligence: 40, 'force-mentale': 45, sociabilite: 30 },
    skills: [], weapons: [], items: [], spells, armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  })) as unknown as Combatant;

/** Sa Position défensive d'office, aux poings. */
const DEFENSE = 'defense-corps-a-corps|bagarre';

const objet = (uid: string, trappingId: string | undefined): ItemInstance => ({ uid, trappingId, label: uid }) as ItemInstance;

/** Ouvre le tour de `c` par la couture du jeu. */
const ouvrirSonTour = (c: Combatant): void => {
  const battle = { combatants: [c], log: [] };
  fireTurnStartTriggers((() => ({ battle, pendingLogQueue: [] })) as never, (() => {}) as never, c);
};

const rangs = (c: Combatant) => RANGS_RAPIDES.map((r) => { const e = c.barre?.rangs[r]; return e === undefined ? 'libre' : e && e.cle; });

describe('la barre matérialisée à l’ouverture du tour', () => {
  it('le cas canonique : quatre sorts, deux gestes habituels, une potion prise ensuite, rien ne glisse', () => {
    const c = lanceur(['flechette', 'alerte', 'bruits', 'choc']);
    ouvrirSonTour(c);
    expect(c.barre?.rangs, 'les quatre sorts aux rangs 0 à 3, dans l’ordre de ses sorts').toEqual({
      0: { actionId: 'incantation', cle: 'sort-flechette' },
      1: { actionId: 'incantation', cle: 'sort-alerte' },
      2: { actionId: 'incantation', cle: 'sort-bruits' },
      3: { actionId: 'incantation', cle: 'sort-choc' },
      4: { actionId: 'charge', cle: 'charge' },
      5: { actionId: 'defensive', cle: DEFENSE },
    });
    const rangees = rangs(c);

    poserLInventaire(c, [objet('it-1', 'potion-de-guerison'), objet('it-2', 'potion-de-guerison'), objet('it-3', undefined)]);
    ouvrirSonTour(c);
    expect(rangs(c), 'la barre pleine, la potion ne chasse rien').toEqual(rangees);
  });

  it('une potion portée d’avance passe devant les gestes habituels, une case par modèle ; bue, elle garde son rang', () => {
    const c = lanceur(['flechette']);
    poserLInventaire(c, [objet('it-1', 'potion-de-guerison'), objet('it-2', 'potion-de-guerison'), objet('it-3', undefined)]);
    ouvrirSonTour(c);
    const attendus = ['sort-flechette', 'q-objet-potion-de-guerison', 'charge', DEFENSE, 'course', 'desengagement'];
    expect(rangs(c)).toEqual(attendus);
    poserLInventaire(c, []);
    c.spells = [...c.spells!, 'conservation'];
    ouvrirSonTour(c);
    expect(rangs(c), 'la potion bue et le sort appris ne déplacent rien').toEqual(attendus);
  });

  it('au-delà de six emplacements, rien ne s’écrit', () => {
    const c = lanceur(['flechette', 'alerte', 'bruits', 'choc', 'conservation', 'amitie-animale', 'arme-aethyrique']);
    ouvrirSonTour(c);
    expect(rangs(c), 'six sorts aux six emplacements, le septième nulle part').toEqual([
      'sort-flechette', 'sort-alerte', 'sort-bruits', 'sort-choc', 'sort-conservation', 'sort-amitie-animale',
    ]);
  });

  it('une case vidée par le joueur n’est pas re-remplie', () => {
    const c = lanceur(['flechette', 'alerte']);
    ouvrirSonTour(c);
    Object.assign(c, poserDansBarre(c, 0, null));
    c.spells = [...c.spells!, 'bruits'];
    ouvrirSonTour(c);
    expect(rangs(c), 'le rang vidé reste vide, ses voisines à leur rang').toEqual([null, 'sort-alerte', 'charge', DEFENSE, 'course', 'desengagement']);
  });

  it('ranger une entrée déjà rangée échange les deux cases', () => {
    const c = poserDansBarre(poserDansBarre(lanceur([]), 0, { actionId: 'incantation', cle: 'sort-flechette' }), 1, { actionId: 'incantation', cle: 'sort-alerte' });
    const [flechette, alerte] = [c.barre!.rangs[0]!, c.barre!.rangs[1]!];
    expect(poserDansBarre(c, 1, flechette).barre!.rangs, 'les deux cases pleines changent de place').toEqual({ 0: alerte, 1: flechette });
    expect(poserDansBarre(c, 5, flechette).barre!.rangs, 'vers une case libre, l’ancienne se vide').toEqual({ 0: null, 1: alerte, 5: flechette });
    expect(poserDansBarre(c, 0, flechette).barre!.rangs, 'à sa propre place, rien ne change').toEqual({ 0: flechette, 1: alerte });
  });

  it('un sort que le joueur a échangé garde sa nouvelle place', () => {
    const c = lanceur(['flechette']);
    ouvrirSonTour(c);
    Object.assign(c, poserDansBarre(c, 0, { actionId: 'defensive', cle: DEFENSE }));
    ouvrirSonTour(c);
    expect(rangs(c)).toEqual([DEFENSE, 'charge', 'sort-flechette', 'course', 'desengagement', 'libre']);
  });
});
