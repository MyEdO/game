import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { fearSourceFor, agressifEnvers, sourceCombattant } from '../engine/psychology';
import { collectRoundStartPsych, collectRoundEndPsych } from '../noyau/combat/psychologie';
import { testScene } from './scene.testkit';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { sommeDesModificateursDR } from '../engine/types';
import { psychDRAdjust } from '../engine/psych/drDuCoup';

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 35, force: 40, endurance: 40, initiative: 30, agilite: 35, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 } as const;

const mk = (id: string, camp: Combatant['camp'], over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, label: id, camp, advantage: elanFixe(0), conditions: [], talents: [], activeEffects: [], skills: [],
    traits: [], psychTraits: [], psychState: [], groups: [], weapons: [], engagedWith: [],
    characteristics: { ...CHARS }, wounds: blessuresDeBase(10), size: 'moyenne',
    movement: 4, ...over,
  })) as unknown as Combatant;

/** `get` minimal des collectes de Round : elles ne lisent que la bataille, la scène et le catalogue. */
const getOf = (combatants: Combatant[], round = 1) =>
  (() => ({ battle: { combatants, round, log: [] }, scene: testScene(), catalogue: catalogueDuProcessus() })) as never;

const at = (c: Combatant, x: number, y: number): Combatant => { c.pos = { x, y }; return c; };

describe('Peur — les DEUX portes du RAW (Trait LDB 85 l.264-266 / Taille LDB 85 l.381-383)', () => {
  it('TRAIT : un squelette ALLIÉ (Peur 2) est une source pour son invocateur — aucun camp', () => {
    const necro = mk('necro', 'groupe');
    const skel = mk('skel', 'groupe', { causesPeur: 2 }); // invoqué, donc du camp du lanceur
    expect(fearSourceFor(necro, sourceCombattant(skel))).toEqual({ kind: 'peur', indice: 2 });
    expect(fearSourceFor(skel, sourceCombattant(necro))).toBeNull(); // et jamais contre soi-même / une créature sans Indice
  });

  it('TAILLE : un allié NON agressif (cheval calme) n’effraie pas ; un adversaire de même Taille oui', () => {
    const hero = mk('h', 'groupe', { size: 'moyenne' });
    const cheval = mk('cheval', 'groupe', { size: 'grande' });
    expect(agressifEnvers(cheval, hero)).toBe(false);
    expect(fearSourceFor(hero, sourceCombattant(cheval))).toBeNull();
    const ogre = mk('ogre', 'ennemis', { size: 'grande' }); // camp adverse = agressif par défaut
    expect(agressifEnvers(ogre, hero)).toBe(true);
    expect(fearSourceFor(hero, sourceCombattant(ogre))).toEqual({ kind: 'peur', indice: 1 });
  });

  it('TAILLE : deux alliés qui ÉCHANGENT des coups (lien Engagé SYMÉTRIQUE, LDB 13 l.169-171) sont agressifs l’un envers l’autre', () => {
    const hero = mk('h', 'groupe', { size: 'moyenne', engagedWith: ['domine'] });
    const domine = mk('domine', 'groupe', { size: 'grande', engagedWith: ['h'] });
    expect(agressifEnvers(domine, hero)).toBe(true);
    expect(fearSourceFor(hero, sourceCombattant(domine))).toEqual({ kind: 'peur', indice: 1 });
    // Symétrie : le héros aussi est agressif envers sa victime — sa Taille à elle reste plus grande,
    // donc c'est bien LUI qui teste. Rien ne remonte dans l'autre sens (il n'est pas plus grand).
    expect(agressifEnvers(hero, domine)).toBe(true);
    expect(fearSourceFor(domine, sourceCombattant(hero))).toBeNull();
  });

  it('TAILLE : le héros qui AGRESSE un allié Grand teste la Peur de sa victime (l’Engagement vaut des deux côtés)', () => {
    const victime = at(mk('victime', 'groupe', { size: 'grande', engagedWith: ['h'] }), 11, 10);
    const agresseur = at(mk('h', 'groupe', { size: 'moyenne', engagedWith: ['victime'] }), 10, 10);
    expect(collectRoundEndPsych(getOf([agresseur, victime]), agresseur, 1))
      .toEqual([{ kind: 'peur', sourceId: 'victime', sourceName: 'victime', indice: 1, prevDR: 0, sansPeur: false, groupes: [] }]);
  });

  it('TAILLE : un allié FRÉNÉTIQUE ne vise que les ennemis — rien pour les siens', () => {
    const halfelin = mk('h', 'groupe', { size: 'petite' });
    const ogre = mk('ogre', 'groupe', { size: 'grande', psychState: [{ type: 'frenesie' }] as never });
    expect(agressifEnvers(ogre, halfelin)).toBe(false);
    expect(fearSourceFor(halfelin, sourceCombattant(ogre))).toBeNull();
  });

  it('−1 DR (LDB 21 l.27) contre la source portée, fût-elle un allié, tant que la Peur n’est pas surmontée', () => {
    const skel = mk('skel', 'groupe', { causesPeur: 2 });
    const necro = mk('necro', 'groupe', { psychState: [{ type: 'peur', sourceId: 'skel', indice: 2, calmeDR: 0 }] as never });
    expect(sommeDesModificateursDR(psychDRAdjust(necro, skel))).toBe(-1);
    const vaincue = mk('necro2', 'groupe', { psychState: [{ type: 'peur', sourceId: 'skel', indice: 2, calmeDR: 2, surmontee: true }] as never });
    expect(sommeDesModificateursDR(psychDRAdjust(vaincue, skel))).toBe(0);
  });

  it('FIN DE ROUND : le Test étendu de Calme est dû face au squelette ALLIÉ ; le squelette ne teste pas contre soi', () => {
    const necro = at(mk('necro', 'groupe'), 10, 10);
    const skel = at(mk('skel', 'groupe', { causesPeur: 2 }), 11, 10);
    const get = getOf([necro, skel]);
    expect(collectRoundEndPsych(get, necro, 1)).toEqual([{ kind: 'peur', sourceId: 'skel', sourceName: 'skel', indice: 2, prevDR: 0, sansPeur: false, groupes: [] }]);
    expect(collectRoundEndPsych(get, skel, 1)).toEqual([]);
  });

  it('DÉBUT DE ROUND : une Terreur ALLIÉE (statbloc) est due ; un allié de grande Taille non agressif, non', () => {
    const hero = at(mk('h', 'groupe', { size: 'moyenne' }), 10, 10);
    const spectre = at(mk('spectre', 'groupe', { causesTerreur: 3 }), 11, 10);
    expect(collectRoundStartPsych(getOf([hero, spectre]), hero, 1))
      .toEqual([{ kind: 'terreur', sourceId: 'spectre', sourceName: 'spectre', indice: 3, prevDR: 0, sansPeur: false, groupes: [] }]);
    const geant = at(mk('geant', 'groupe', { size: 'enorme' }), 11, 10); // allié calme : aucune agression
    expect(collectRoundStartPsych(getOf([hero, geant]), hero, 1)).toEqual([]);
    expect(collectRoundEndPsych(getOf([hero, geant]), hero, 1)).toEqual([]);
  });

  it('CAMP ADVERSE : comportement inchangé (Peur de Taille de fin de Round face à un ennemi Grand)', () => {
    const hero = at(mk('h', 'groupe', { size: 'moyenne' }), 10, 10);
    const ogre = at(mk('ogre', 'ennemis', { size: 'grande' }), 11, 10);
    expect(collectRoundEndPsych(getOf([hero, ogre]), hero, 1))
      .toEqual([{ kind: 'peur', sourceId: 'ogre', sourceName: 'ogre', indice: 1, prevDR: 0, sansPeur: false, groupes: [] }]);
  });
});
