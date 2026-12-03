import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { cliquerSurLeCombattant } from './combatOrParty';
import { withPreRollFixedDie } from './combatFlow';
import type { BattleState } from './etat';
import { emptyScene } from './monde/scene';

type Sort = NonNullable<LivreDeTest['spells.json']>[number];

const SOURCE = { book: 'livre-de-base', page: 1 } as const;

/** Un Sort de fixture qui téléporte de 4 m (2 cases à 2 m) sa cible, ou son lanceur. */
const sortQuiTeleporte = (id: string, on: 'target' | 'caster'): Sort => ({
  id, type: 'spells', label: id, family: 'arcane', ecole: 'Magie des Arcanes', subType: null, cn: 4,
  range: on === 'target' ? { kind: 'distance', value: 20, unit: 'm' } : { kind: 'self' },
  target: on === 'target' ? { kind: 'count', n: 1 } : { kind: 'self' }, duration: { kind: 'instant' },
  desc: 'Sort de test.', source: SOURCE,
  effects: { kind: 'effet', effet: { type: 'ops', on, ops: [{ op: 'teleport', meters: 4 }] } },
});

const TELEPORTE_LA_CIBLE = sortQuiTeleporte('teleporte-la-cible-de-test', 'target');
const TELEPORTE_LE_LANCEUR = sortQuiTeleporte('teleporte-le-lanceur-de-test', 'caster');

function ouvrirLeCombat() {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', kind: 'heros', pos: { x: 2, y: 4 },
    characteristics: { intelligence: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }],
    spells: [TELEPORTE_LA_CIBLE.id, TELEPORTE_LE_LANCEUR.id],
  });
  const cible = combattantDeTest({ id: 'cible', label: 'Cible', kind: 'ennemi', pos: { x: 6, y: 4 } });
  const order = [lanceur.id, cible.id];
  const battle: BattleState = {
    combatants: [lanceur, cible], order, baseOrder: order, turn: 0, round: 1,
    action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false,
    acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('teleportation'), metresPerTile: 2 }, battle, party: [lanceur], net: { ...banc.getState().net, gmSeat: 0 } });
  const pos = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!.pos;
  return { banc, lanceur, cible, pos };
}

/** Lance `sortId` sur le combattant `cibleId` cliqué (13 sous 85). */
function lancer(banc: Banc, sortId: string, cibleId: string): void {
  const { getState: jeu, setState } = banc;
  jeu().incanterLeSort(jeu().battle!.order[0], sortId);
  cliquerSurLeCombattant(jeu, cibleId, { confirm: true });
  withPreRollFixedDie(jeu, setState, () => jeu().jetLancer('incantation'), () => jeu().jetImposerLeResultat('incantation', 13));
  expect(jeu().pendingCast?.result).toMatchObject({ cast: true });
  jeu().jetValider('incantation');
  expect(jeu().pendingCast).toBeNull();
}

describe('Téléportation d’un Sort (op teleport, crochet du walker de combat)', () => {
  poserLeDataset('spells', (livre) => [...livre, TELEPORTE_LA_CIBLE, TELEPORTE_LE_LANCEUR]);

  it('téléporte la cible du Sort sur la case choisie, à sa distance (VDM 08 l.247)', () => {
    const { banc, lanceur, cible, pos } = ouvrirLeCombat();
    lancer(banc, TELEPORTE_LA_CIBLE.id, cible.id);
    const b = banc.getState().battle!;
    expect(b).toMatchObject({ action: 'teleportation', teleporte: cible.id });
    expect(b.reachable.has('8,4')).toBe(true);
    expect(b.reachable.has('9,4')).toBe(false);
    banc.getState().cliquerLaCase({ x: 8, y: 4 });
    expect(pos(cible.id)).toEqual({ x: 8, y: 4 });
    expect(pos(lanceur.id)).toEqual({ x: 2, y: 4 });
    expect(banc.getState().battle).toMatchObject({ action: null, teleporte: undefined });
  });

  it('téléporte le lanceur quand le Sort le vise (LDB 47 l.517-519)', () => {
    const { banc, lanceur, pos } = ouvrirLeCombat();
    lancer(banc, TELEPORTE_LE_LANCEUR.id, lanceur.id);
    expect(banc.getState().battle).toMatchObject({ action: 'teleportation', teleporte: lanceur.id });
    banc.getState().cliquerLaCase({ x: 2, y: 2 });
    expect(pos(lanceur.id)).toEqual({ x: 2, y: 2 });
  });
});
