import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battle as batailleDeTest } from './pionsEtages.testkit';
import type { Combatant } from '../engine/types';
import type { LootGear } from './pendings/butin';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const hero = (id = 'h'): Combatant =>
  (blessuresSurLeProfil({
    id, name: id.toUpperCase(), camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 35, endurance: 35, initiative: 30, agilite: 35, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], weapons: [], armour: {}, skills: [], talents: [], movement: 4, items: [],
  })) as unknown as Combatant;

describe('sortie de la victoire — fermeture de l’écran de victoire', () => {
  it('ferme l’écran et revient à l’exploration', () => {
    banc.setState({ party: [hero()], battle: { ...batailleDeTest([]), over: { groupe: 'victoire' } }, pendingVictory: { xp: {}, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [], destinataires: {} } });
    banc.getState().fenetreFermer('victoire');
    const st = banc.getState();
    expect(st.pendingVictory).toBeNull();
    expect(st.battle).toBeNull();
    expect(st.mode).toBe('exploration');
  });
});

/**
 * Écran de victoire — ÉQUIPEMENT (giveTrapping) : chaque ligne reçoit son destinataire, reprenable ; la fermeture livre
 * chaque ligne à son destinataire, qualités et identification conservées, et le reste au 1er héros (rien de perdu).
 */
describe('le butin de victoire (`victoire.ligne`) — destinataire reprenable, livré à la fermeture', () => {
  const lignes = (): LootGear[] => [
    { uid: 'L1', label: 'Dague', magic: true, effect: { type: 'giveTrapping', custom: 'Dague', qualities: ['qualite-de-test'], identified: false } },
    { uid: 'L2', label: 'Arc', magic: false, effect: { type: 'giveTrapping', custom: 'Arc' } },
  ];
  const objets = () => banc.getState().party.map((h) => [h.id, (h.items ?? []).map((x) => [x.label, x.identified, (x.qualities ?? []).map((q) => q.id)])]);
  beforeEach(() => {
    banc.setState({
      party: [hero('h'), hero('k')],
      battle: { ...batailleDeTest([]), over: { groupe: 'victoire' } },
      pendingVictory: { xp: {}, gold: { gold: 0, silver: 0, brass: 0 }, gear: lignes(), defeated: [], destinataires: {} },
    });
  });

  it('choisir pose le destinataire de la ligne sans rien donner ; la ligne reste à la fenêtre', () => {
    banc.getState().fenetreChoisir('victoire', 'ligne', 'L1', 'k');
    expect(banc.getState().pendingVictory?.destinataires).toEqual({ L1: 'k' });
    expect(banc.getState().pendingVictory?.gear?.map((g) => g.uid)).toEqual(['L1', 'L2']);
    expect(objets()).toEqual([['h', []], ['k', []]]);
  });

  it('rechoisir change le destinataire', () => {
    banc.getState().fenetreChoisir('victoire', 'ligne', 'L1', 'h');
    banc.getState().fenetreChoisir('victoire', 'ligne', 'L1', 'k');
    expect(banc.getState().pendingVictory?.destinataires).toEqual({ L1: 'k' });
  });

  it('la fermeture livre chaque ligne à son destinataire, qualités et identification conservées, et le reste au 1er héros', () => {
    banc.getState().fenetreChoisir('victoire', 'ligne', 'L1', 'k');
    banc.getState().fenetreFermer('victoire');
    expect(banc.getState().pendingVictory).toBeNull();
    expect(objets()).toEqual([['h', [['Arc', undefined, []]]], ['k', [['Dague', false, ['qualite-de-test']]]]]);
  });
});
