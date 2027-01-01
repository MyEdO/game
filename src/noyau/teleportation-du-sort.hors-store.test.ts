import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import type { BattleState } from './etatDeBataille';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

type Sort = NonNullable<LivreDeTest['spells.json']>[number];

const SOURCE = { book: 'livre-de-base', page: 1 } as const;

/** Un Sort de fixture qui téléporte de 4 m (2 cases à 2 m) sa cible, ou son lanceur. */
const sortQuiTeleporte = (id: string, on: 'target' | 'caster', target: Sort['target']): Sort => ({
  id, type: 'spells', label: id, famille: 'arcane', ecole: 'Magie des Arcanes', subType: null, cn: 4,
  range: on === 'target' ? { kind: 'distance', value: 20, unite: 'm' } : { kind: 'self' },
  target, duration: { kind: 'instant' },
  desc: 'Sort de test.', source: SOURCE,
  effects: { kind: 'effet', effet: { type: 'ops', on, ops: [{ op: 'teleport', metres: 4 }] } },
});

const TELEPORTE_LA_CIBLE = sortQuiTeleporte('teleporte-la-cible-de-test', 'target', { kind: 'count', n: 1 });
const TELEPORTE_LE_LANCEUR = sortQuiTeleporte('teleporte-le-lanceur-de-test', 'caster', { kind: 'self' });
/** Zone de rayon 4 m autour du lanceur, qui l'exclut. */
const TELEPORTE_LA_ZONE = { ...sortQuiTeleporte('teleporte-la-zone-de-test', 'target', { kind: 'area', span: 'radius', metres: 4, excludesCaster: true }), range: { kind: 'self' } } satisfies Sort;

function ouvrirLeCombat() {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 2, y: 4 },
    characteristics: { intelligence: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }],
    spells: [TELEPORTE_LA_CIBLE.id, TELEPORTE_LE_LANCEUR.id, TELEPORTE_LA_ZONE.id],
  });
  const cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 6, y: 4 } });
  const voisine = combattantDeTest({ id: 'voisine', label: 'Voisine', camp: 'ennemis', pos: { x: 7, y: 4 } });
  const order = [lanceur.id, cible.id, voisine.id];
  const battle: BattleState = {
    combatants: [lanceur, cible, voisine], order, baseOrder: order, turn: 0, round: 1,
    action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false,
    acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('teleportation'), metresPerTile: 2 }, battle, party: [lanceur], net: { ...banc.getState().net, gmSeat: 0 } });
  const pos = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!.pos;
  return { banc, lanceur, cible, voisine, pos };
}

/** Lance `sortId`, sur le combattant `cibleId` cliqué s'il en vise un (13 sous 85). */
function lancer(banc: Banc, sortId: string, cibleId?: string): void {
  const { getState: jeu } = banc;
  jeu().incanterLeSort(jeu().battle!.order[0], sortId);
  if (cibleId) cliquerSurLeCombattant(jeu, cibleId, { confirm: true });
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
  expect(incantationEnCours(jeu())?.result).toMatchObject({ cast: true });
  jeu().jetValider('cascade');
  expect(incantationEnCours(jeu())).toBeNull();
}

describe('Téléportation d’un Sort (op teleport, crochet du walker de combat)', () => {
  poserLeDataset('spells', (livre) => [...livre, TELEPORTE_LA_CIBLE, TELEPORTE_LE_LANCEUR, TELEPORTE_LA_ZONE]);

  it('téléporte la cible du Sort sur la case choisie, à sa distance (VDM 51 l.9)', () => {
    const { banc, lanceur, cible, pos } = ouvrirLeCombat();
    lancer(banc, TELEPORTE_LA_CIBLE.id, cible.id);
    const b = banc.getState().battle!;
    expect(b).toMatchObject({ action: 'teleportation', teleportes: [{ id: cible.id }] });
    expect(b.reachable.has('8,4')).toBe(true);
    expect(b.reachable.has('9,4')).toBe(false);
    banc.getState().cliquerLaCase({ x: 8, y: 4 });
    expect(pos(cible.id)).toEqual({ x: 8, y: 4 });
    expect(pos(lanceur.id)).toEqual({ x: 2, y: 4 });
    expect(banc.getState().battle).toMatchObject({ action: null, teleportes: undefined });
  });

  it('téléporte le lanceur quand le Sort le vise (LDB 47 l.513)', () => {
    const { banc, lanceur, pos } = ouvrirLeCombat();
    lancer(banc, TELEPORTE_LE_LANCEUR.id, lanceur.id);
    expect(banc.getState().battle).toMatchObject({ action: 'teleportation', teleportes: [{ id: lanceur.id }] });
    banc.getState().cliquerLaCase({ x: 2, y: 2 });
    expect(pos(lanceur.id)).toEqual({ x: 2, y: 2 });
  });

  it('téléporte chaque cible de la zone, l’une après l’autre', () => {
    const { banc, cible, voisine, pos } = ouvrirLeCombat();
    cible.pos = { x: 4, y: 4 };
    voisine.pos = { x: 3, y: 5 };
    lancer(banc, TELEPORTE_LA_ZONE.id);
    expect(banc.getState().battle!.teleportes?.map((t) => t.id)).toEqual(expect.arrayContaining([cible.id, voisine.id]));
    const [premier, second] = banc.getState().battle!.teleportes!.map((t) => t.id);
    const depart = pos(second)!;
    banc.getState().cliquerLaCase({ x: pos(premier)!.x, y: 2 });
    expect(pos(premier)!.y).toBe(2);
    expect(banc.getState().battle).toMatchObject({ action: 'teleportation', teleportes: [{ id: second }] });
    banc.getState().cliquerLaCase({ x: depart.x, y: 6 });
    expect(pos(second)).toEqual({ x: depart.x, y: 6 });
    expect(banc.getState().battle).toMatchObject({ action: null, teleportes: undefined });
  });
});
