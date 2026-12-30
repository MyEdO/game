/**
 * Les Sorts dont la clause « pour chaque +N DR » donne une quantité, un palier ou un choix, joués par les verbes du jeu : la
 * fenêtre offre l'échelle ou l'option, le moteur choisit sans se tromper de cible.
 * LDB 47 l.17, l.192, l.471 ; LDB 42 l.13 ; VDM 09 l.415, l.472
 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { castCommitZone } from './combat/lancement';
import { auCombat, compte, incanter, jeter, plan, pose, prendre, sort, valider, verifierLOffre } from './optionsDeSurincantation.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

interface Reglages { dr?: number; prises?: string[]; effet?: string; sur?: string }
/** Lance `id` avec `dr` DR sur l'échelle du Sort et les `prises` d'option ; rend le banc. */
function lancer(id: string, { dr = 0, prises = [], effet, sur }: Reglages = {}) {
  const { banc, qui } = auCombat({ id: 'c', x: 3 });
  incanter({ banc, qui }, id, sur ?? (sort(id).range?.kind === 'self' ? 'l' : 'c'), effet);
  const regler = banc.getState().jetRegler;
  if (prises.length) prendre(banc, id, ...prises);
  if (dr) regler('cascade', 'surincantationOption', dr, idDeLIncantation(banc.getState()));
  expect(incantationEnCours(banc.getState())?.overcast?.option ?? 0, `${id} : DR retenus`).toBe(dr);
  if (incantationEnCours(banc.getState())?.zone) castCommitZone(banc.getState, banc.setState, { x: 3, y: 4 });
  else valider(banc);
  return { banc, qui };
}

describe('L’échelle fait la quantité', () => {
  it('Feu spirituel : 1 point de Corruption, un de plus tous les 2 DR', () => {
    const { effects } = sort('feu-spirituel') as unknown as { effects: { etapes: [{ echec: { effet: { ops: GameOp[] } } }] } };
    const gagnee = (drDOption: number) => {
      const cible = combattantDeTest({ id: 'c', camp: 'groupe' });
      applyOps(cible, effects.etapes[0].echec.effet.ops, { idNeuf: idsDeTest, caster: combattantDeTest({ id: 'l' }), auteurId: 'l', drDOption });
      return cible.corruption;
    };
    expect([gagnee(0), gagnee(2), gagnee(6)]).toEqual([1, 2, 4]);
  });
});

describe('Une alternative se prend option par option', () => {
  it('Pont : (Bonus de Force Mentale) mètres de longueur ou de largeur de plus par prise', () => {
    verifierLOffre('pont', [['longueur', 2], ['largeur', 2]]);
    const cotes = (...prises: string[]) => { const { tiles } = lancer('pont', { prises }).banc.getState().battle!.zones![0]; return [new Set(tiles.map((t) => t.x)).size, new Set(tiles.map((t) => t.y)).size]; };
    // Bonus de Force Mentale 3 : 3 m de côté, puis 6, en cases de 2 m.
    expect([cotes(), cotes('longueur'), cotes('largeur')]).toEqual([[2, 2], [3, 2], [2, 3]]);
  });

  it('Shyish à découvert : les mois et les questions se paient sur le même surplus', () => {
    expect(incantationEnCours(lancer('shyish-a-decouvert', { prises: ['question', 'question'], dr: 3 }).banc.getState())).toBeNull();
    const { banc, qui } = auCombat({ id: 'c', x: 3 });
    jeter({ banc, qui }, 'shyish-a-decouvert');
    prendre(banc, 'shyish-a-decouvert', 'question', 'question');
    banc.getState().jetRegler('cascade', 'surincantationOption', 4, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())?.overcast?.option ?? 0).toBe(0);
  });
});

describe('Le choix du lanceur', () => {
  it('Lumière : presque une torche sans Test ; celle d’une lanterne sur un Test de Focalisation', () => {
    const { qui, banc } = lancer('lumiere', { effet: 'torche' });
    expect([qui('l').activeEffects?.map((e) => e.light), banc.getState().pendingCascade]).toEqual([[{ radiusM: 15, tone: 'magique' }], null]);
    const lanterne = lancer('lumiere', { effet: 'lanterne' });
    const etape = lanterne.banc.getState().pendingCascade!;
    expect(etape.participants[etape.cursor].actorId).toBe('l');
    expect(lanterne.qui('l').activeEffects?.some((e) => e.light) ?? false, 'rien avant le Test').toBe(false);
  });
});

describe('Le moteur', () => {
  it('Feu spirituel : l’échelle monte pour un héros', () => {
    expect(plan('feu-spirituel', 'h1', [pose('h1', 'groupe', 1), pose('allie', 'ennemis', 1)]).overcast?.option).toBe(4);
  });
  it('Shyish à découvert, Pont : aucune option dont il ne tire rien', () => {
    expect([compte(plan('shyish-a-decouvert', 'ia', [pose('h1', 'groupe', 1)])), compte(plan('pont', 'h1', [pose('h1', 'groupe', 1)]))]).toEqual([{}, {}]);
  });
});
