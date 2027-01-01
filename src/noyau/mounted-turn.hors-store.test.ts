/**
 * Combat monté (LDB 14 l.180) — « Une monture SANS le Trait Nerveux est un autre combattant à part
 * entière, et peut effectuer sa propre Action ; une monture POSSÉDANT le Trait Nerveux ne peut pas mener
 * sa propre Action d'attaque. » Donc une monture Nerveux CHEVAUCHÉE n'a pas de tour d'initiative propre
 * (elle disparaît de `battle.order` tant qu'elle est montée) ; à la descente elle le retrouve. Un destrier
 * (sans Nerveux) garderait son tour — non couvert ici (comportement inchangé).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { spawnEnemy } from './monde/spawn';
import { testScene } from '../scenes/scene.testkit';
import { nomDe } from '../engine/nom';
import { sourceDeLaGraine } from './rollSeam';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function setup() {
  const hero = tousLesHerosDeScenario(idsDeTest)[0];
  hero.pos = { x: 5, y: 5 };
  hero.initiative = 50;
  const horse = spawnEnemy({ ref: 'cheval' }, 'horse', { x: 6, y: 5 }, sourceDeLaGraine);
  horse.traits = [{ id: 'nerveux' }, { id: 'taille', arg: 'Grande' }, { id: 'dresse-monture' }] as never; // LDB 14 l.180 ; AA 67 l.9
  horse.size = 'grande';
  horse.mountable = true;
  horse.camp = 'groupe'; // monture ALLIÉE (on n'enfourche que sa propre équipe)
  horse.initiative = 30;
  const other = spawnEnemy({ ref: 'humain' }, 'other', { x: 1, y: 1 }, sourceDeLaGraine);
  other.initiative = 40;
  const battle = {
    combatants: [hero, horse, other], order: [hero.id, 'other', 'horse'], baseOrder: [hero.id, 'other', 'horse'],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as never;
  banc.setState({ battle, scene: testScene(), party: [] });
  return { hero, horse, other };
}

beforeEach(() => {
  banc.setState({ battle: null, party: [], journal: [] });
  banc.getState().ensemencerLeTirage(1);
});

describe('monture Nerveux chevauchée = pas de tour propre', () => {
  it('enfourcher un Cheval (Nerveux) le retire de l’ordre d’initiative', () => {
    const { hero } = setup();
    banc.getState().monterEnSelle();
    const b = banc.getState().battle!;
    expect(hero.mountId).toBe('horse'); // appairage effectué
    expect(b.order).not.toContain('horse'); // la monture Nerveux quitte l'ordre
    expect(b.order[b.turn]).toBe(hero.id); // le cavalier reste l'actif (pointeur préservé)
  });

  // LDB 14 l.177
  it('enfourcher puis descendre disent le lien posé puis défait, par son seul fait', () => {
    const { hero, horse } = setup();
    const lien = (valeur: 1 | -1) => ({ sorte: 'fait', fait: { genre: 'monture', cible: hero.id, camp: 'groupe', monture: { id: 'horse', nom: nomDe(horse) }, valeur }, nom: nomDe(hero) });
    banc.getState().monterEnSelle();
    expect(banc.getState().battle!.log.map((e) => e.entree)).toEqual([lien(1)]);
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 0 } });
    banc.getState().mettrePiedATerre();
    expect(banc.getState().battle!.log.map((e) => e.entree)).toEqual([lien(1), lien(-1)]);
  });

  it('descendre réintègre la monture dans l’ordre', () => {
    const { hero } = setup();
    banc.getState().monterEnSelle();
    // Le mouvement vient d'être dépensé par l'enfourchement → le remettre à 0 pour autoriser la descente.
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 0 } });
    banc.getState().mettrePiedATerre();
    const b = banc.getState().battle!;
    expect(hero.mountId).toBeFalsy();
    expect(b.order).toContain('horse');
    expect(b.order[b.turn]).toBe(hero.id);
  });
});
