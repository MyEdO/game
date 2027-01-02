import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { serveAtPoste } from './monde/shipPostes';
import { hydratePoste } from '../engine/items/postes';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Combatant } from '../engine/types';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { etapeCourante } from './cargaison.testkit';
import { avanceEtapeCascade, retenirLesParticipants } from './cascade.testkit';
import { participantsDuJet } from './jetDeGroupe';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { garanti } from '../lib/garanti';
import { nomDe } from '../engine/nom';
import { PASSE } from './laissezPasser.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * LA RECHARGE D'UNE PIÈCE, TEST DE GROUPE (C4 de #6586) : le servant qui recharge et l'équipage de la pièce qui a encore
 * son Action en sont les candidats ; un seul membre de l'équipage peut l'aider (MDG 58 l.27) ; le plus fort des
 * participants jette (LDB 12 l.189) ; chaque participant dépense son Action, l'actif aussi quand il est écarté
 * (LDB 13 l.23, l.106 ; arbitrage du 2026-12-09 au ticket #6561).
 */
const servant = (id: string, x: number, ct: number): Combatant => combattantDeTest({
  id, label: id, camp: 'groupe', pos: { x, y: 6 },
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': ct, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], talents: [], weapons: [],
  skills: [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 10 }],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4,
});

/** Une baliste au sol (Recharge 3), déchargée, servie par `chef` puis l'équipage, dans l'ordre `order`, `chef` au tour,
 *  face à un adversaire qui garde le combat ouvert. */
function setup(cts: { chef: number; s1: number; s2: number } = { chef: 70, s1: 40, s2: 40 }, order = ['chef', 's1', 's2', 'emplacement']) {
  const poste = { ...hydratePoste({ engin: { id: 'baliste' }, munitions: { 'carreau-de-baliste': 4 }, loaded: false, reloadProgress: 0 }, idsDeTest('it')), crewIds: [] };
  const chef = servant('chef', 5, cts.chef);
  const s1 = servant('s1', 6, cts.s1);
  const s2 = servant('s2', 4, cts.s2);
  const emplacement = combattantDeTest({ id: 'emplacement', label: 'Affût', camp: 'ennemis', pos: { x: 5, y: 7 }, conditions: [], weapons: [],
    inert: true, wounds: blessuresDeBase(0), advantage: elanFixe(0), postes: [poste] });
  const adversaire = servant('adversaire', 15, 30);
  adversaire.camp = 'ennemis';
  const all = [emplacement, chef, s1, s2];
  for (const c of [chef, s1, s2]) serveAtPoste(PASSE, c, poste, all);
  banc.setState({
    battle: { combatants: [...all, adversaire], order: [...order, 'adversaire'], turn: order.indexOf('chef'), round: 1, acted: false, log: [], crewActed: {} } as never,
    party: [chef, s1, s2], facing: {}, scene: null as never,
  });
  return poste;
}

const vivant = (id: string): Combatant => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const ouvrir = (poste: ReturnType<typeof setup>) => banc.getState().rechargerLArme(poste.item.uid);
const retenir = (...ids: string[]) => retenirLesParticipants(banc.getState, ids);
const candidats = () => (etapeCourante(banc.getState).candidats ?? []).map((c) => c.id);
const jeter = (de: number) => avanceEtapeCascade(banc.getState, () => de);

describe('C4 — la recharge d’une pièce, un Test de groupe borné à un aidant (MDG 58 l.27 ; LDB 12 l.187-200)', () => {
  it('le servant et l’équipage en sont les candidats ; un troisième participant est refusé par le plafond', () => {
    const poste = setup();
    ouvrir(poste);
    expect(candidats()).toEqual(['chef', 's1', 's2']);
    retenir('chef', 's1', 's2');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'tropDAidants', jeteur: nomDe(vivant('chef')), n: 1 });
    retenir('chef', 's1');
    expect(participantsDuJet(etapeCourante(banc.getState))).toEqual(['chef', 's1']);
  });

  it('aucun aidant n’est retenu d’office : le jet proposé est le servant seul, et l’équipage garde son Action', () => {
    const poste = setup();
    ouvrir(poste);
    expect(participantsDuJet(etapeCourante(banc.getState))).toEqual(['chef']);
    jeter(5);
    expect(vivant('s1').loseNextAction).toBeUndefined();
    expect(vivant('s2').loseNextAction).toBeUndefined();
  });

  it('« Annuler » avant le dé referme l’étape : aucune Action dépensée', () => {
    const poste = setup({ chef: 40, s1: 70, s2: 40 });
    ouvrir(poste);
    retenir('chef', 's1');
    banc.getState().jetAnnuler('cascade');
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().battle!.acted).toBe(false);
    expect(vivant('s1').loseNextAction).toBeUndefined();
  });

  it('le plus fort des participants jette, et chacun dépense son Action : l’actif son tour, l’aidant celle de son tour à venir', () => {
    const poste = setup({ chef: 40, s1: 70, s2: 40 });
    for (const id of ['chef', 's1', 's2']) vivant(id).aiming = true;
    ouvrir(poste);
    retenir('chef', 's1');
    expect(etapeCourante(banc.getState).actorId).toBe('s1');
    jeter(5);
    expect(banc.getState().battle!.acted).toBe(true);
    expect(vivant('s1').loseNextAction).toEqual({ kind: 'action', id: 'rechargement-piece', cause: 'prise' });
    expect(vivant('s2').loseNextAction).toBeUndefined();
    expect(['chef', 's1', 's2'].map((id) => vivant(id).aiming), 'la visée tombe avec l’Action payée (LDB 14 l.61)').toEqual([false, false, true]);
  });

  it('l’actif écarté des participants dépense quand même son Action (LDB 13 l.23)', () => {
    const poste = setup({ chef: 40, s1: 70, s2: 40 });
    ouvrir(poste);
    retenir('s1');
    jeter(5);
    expect(banc.getState().battle!.acted).toBe(true);
    expect(vivant('chef').loseNextAction).toBeUndefined();
    expect(vivant('s1').loseNextAction?.cause).toBe('prise');
  });

  it('sous `recharge-aidant-depense-son-action` désactivée, l’aidant garde son Action', () => {
    reglerLaPartie('recharge-aidant-depense-son-action', false);
    try {
      const poste = setup();
      ouvrir(poste);
      retenir('chef', 's1');
      jeter(5);
      expect(banc.getState().battle!.acted).toBe(true);
      expect(vivant('s1').loseNextAction).toBeUndefined();
    } finally {
      retablirLaPartie('recharge-aidant-depense-son-action');
    }
  });

  it('un membre qui a déjà eu son tour ce Round n’a plus d’Action à donner : ni candidat, ni aidant', () => {
    const poste = setup(undefined, ['s1', 'chef', 's2', 'emplacement']);
    ouvrir(poste);
    expect(candidats()).toEqual(['chef', 's2']);
    retenir('chef', 's1');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'pasAidant', qui: nomDe(vivant('s1')), jeteur: nomDe(vivant('chef')) });
  });

  it('un membre dont l’Action est déjà due n’en a plus à donner', () => {
    const poste = setup();
    vivant('s1').loseNextAction = { kind: 'talent', id: 'tir-rapide', cause: 'prise' };
    ouvrir(poste);
    expect(candidats()).toEqual(['chef', 's2']);
  });

  it('l’Action donnée à une recharge ne se dépense pas deux fois dans le Round', () => {
    const poste = setup();
    ouvrir(poste);
    retenir('chef', 's1');
    jeter(95);
    expect(vivant('s1').loseNextAction?.cause).toBe('prise');
    banc.setState({ battle: { ...banc.getState().battle!, acted: false } });
    ouvrir(poste);
    expect(candidats()).toEqual(['chef', 's2']);
    retenir('chef', 's1');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'pasAidant', qui: nomDe(vivant('s1')), jeteur: nomDe(vivant('chef')) });
  });
});
