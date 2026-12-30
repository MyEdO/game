import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Combatant } from '../engine/types';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { cascadeDeTest } from './cascade.testkit';
import { rangeeOpposee } from './oppositionAuSort.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * ROUTAGE du dé choisi dans la bande où deux cibles s'opposent à une incantation.
 *
 * Deux propriétés qu'une fixture MONO (`fixed-die-inventaire.hors-store.test.ts`) ne peut pas voir, faute de second
 * slot à croiser :
 *  1. le dé saisi va au participant `pid` VISÉ, et le témoin ne bouge pas (aucun croisement de pid) ;
 *  2. le plancher de DR d'un Test OPPOSÉ (LDB 17 l.68 : « S'il s'agit d'un Test opposé, vous l'emportez
 *     avec au moins DR +1 ») se mesure contre l'incantation FIGÉE — `castT.sl + 1`.
 */
const mk = (id: string, camp: Combatant['camp'] = 'groupe'): Combatant => (blessuresSurLeProfil({
  id, name: id, label: id, camp,
  characteristics: { force: 40, dexterite: 40, agilite: 40, endurance: 40, 'force-mentale': 40, 'capacite-de-combat': 45, 'capacite-de-tir': 45, initiative: 40, intelligence: 40, sociabilite: 40 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], traumas: [],
  resilience: 3, fortune: 2, weapons: [], items: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  skills: [], talents: [], movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
}) as unknown as Combatant);

const T = 45;
/** Le DR de l'incantation ENNEMIE figée, l'« attaquant » du Test opposé. */
const DR_DU_LANCEUR = 3;
const CHOISI = 11; // ≤ cible (45) : le dé de l'exemple Salundra (LDB 17 l.70)

const heroResilience = (id: string) => banc.getState().party.find((h) => h.id === id)!.resilience;

beforeEach(() => {
  const A = mk('A'), B = mk('B'), E = mk('E', 'ennemis');
  banc.setState({
    party: [A, B],
    battle: { combatants: [A, B, E], log: [], order: ['A', 'B', 'E'], turn: 0, round: 1 } as never,
    net: { mode: 'local', mySeat: 0, roomCode: null, seatNames: {}, presence: {}, ownership: {} } as never,
  } as never);
});

describe('dé choisi dans une bande opposée à une incantation — routage par rangée + plancher DR +1', () => {
  it('le dé va à la rangée visée, le témoin est intact, le DR bat l’incantation figée', () => {
    const rangee = (id: string) => ({ id, interactive: true, difficulty: 'intermediaire' as const, teste: { characteristic: 'force-mentale' as const }, base: T, target: T, result: { roll: 88, target: T, sl: drFixe(-4), success: verdictFixe(false) } });
    banc.setState({ pendingCascade: cascadeDeTest([{
      id: 'opposition', kind: 'oppositionAuSort', aggregate: 'none', participants: [rangee('A'), rangee('B')],
      meta: { opposed: { aT: { roll: 20, target: 50, base: 50, sl: drFixe(DR_DU_LANCEUR), success: verdictFixe(true), isDouble: false }, attackerId: 'E', attackerName: fixtureText('E') } },
    }], { purpose: 'combat' }) });
    banc.getState().jetForcerLaReussite('cascadeEnBande', 'A');
    const apres = heroResilience('A');
    expect(apres, 'la Résilience de A n’a pas été dépensée').toBe(2);
    banc.getState().jetImposerLeResultat('cascadeEnBande', CHOISI, 'A');

    const [a, b] = ['A', 'B'].map((id) => rangeeOpposee(banc.getState(), id).result);
    expect(b, 'le témoin B a reçu le dé de A').toMatchObject({ roll: 88, success: false });
    expect(a, 'la cible qui force sa réussite résiste, DR +1 au moins sur l’incantation figée (LDB 17 l.68)').toMatchObject({ roll: CHOISI, success: true, sl: DR_DU_LANCEUR + 1 });
    expect(heroResilience('A'), 'le choix du dé a re-dépensé une ressource').toBe(apres);
  });
});
