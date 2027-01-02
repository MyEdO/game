/** Se laver et se changer au repos : ce que la toilette retire, où elle se fait, et la même nuit qui ôte l'État libéré. LDB 46 l.68 ;
 *  VDM 10 l.238 ; CRB 042 l.47 ; PDTC 27 l.69 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { applyOps } from '../engine/ops';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { sleepParty } from './restFlow';
import { raisonVerrouDe } from '../engine/poseDesEtats';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const extenue = (verrou: object = {}) => ({ op: 'condition', id: { id: 'extenue' }, value: 1, ...verrou });
const SOUILLE = extenue({ unlockBy: 'toilette', pionDistinct: true, deverrouillerSeulement: true });
const CRASSE = { op: 'effetDurable', effet: 'souille', sansEcheance: true };

const jouer = (...ops: object[]) => applyOps(h(), ops as unknown as GameOp[], { auteurId: null, idNeuf: idsDeTest, catalogue: banc.getState().catalogue });
const h = () => banc.getState().party[0];
/** Ce que `h` porte : ses États et leurs pions, puis ses effets durables. */
const porte = (): [Record<string, number>, (string | undefined)[]] => [Object.fromEntries(h().conditions.map((c) => [c.id, c.value])), (h().activeEffects ?? []).map((e) => e.effectId)];
const toilettes = () => banc.getState().journal.filter((e) => e.sorte === 'geste' && e.geste.verbe === 'faireSaToilette').length;

/** Le héros, indemne, sous les `ops`, dans une scène aux milieux `milieux`. */
function sous(ops: object[], milieux: string[] = []): void {
  const heros = combattantDeTest({ id: 'h', label: 'Hilda', camp: 'groupe', wounds: blessuresDeBase(12),
    items: ['r1', 'r2'].map((uid) => ({ ...itemFromTrappingById('ration', idsDeTest, undefined, undefined, banc.getState().catalogue)!, uid })) });
  banc.setState({ party: [heros], battle: null, scene: { ...emptyScene('scene-test', 10, 10), milieux } as never });
  jouer(...ops);
}
/** La nuit réglée au couchage `couchage`, sa ration mangée. */
function dormir(couchage: 'maison' | 'dehors'): void {
  banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: couchage === 'maison' ? { maison: true } : { camp: true } });
  banc.getState().fenetreChoisir('repos', 'couchage', couchage, 'h');
  banc.getState().fenetreChoisir('repos', 'pitance', 'ration', 'h');
  banc.getState().fenetreValider('repos');
  expect(banc.getState().pendingRest).toBeNull();
  draineCascade(banc.getState);
}

describe('La toilette au repos', () => {
  it('sous un toit, il se lave avant sa nuit, qui ôte l’État libéré', () => {
    sous([SOUILLE, CRASSE]);
    expect(porte()).toEqual([{ extenue: 1 }, ['souille']]);
    dormir('maison');
    expect([porte(), toilettes()]).toEqual([[{}, []], 1]);
  });
  it('au camp, loin de l’eau, l’État tient et rien ne le lave', () => {
    sous([SOUILLE, CRASSE]);
    dormir('dehors');
    expect([porte(), toilettes()]).toEqual([[{ extenue: 1 }, ['souille']], 0]);
  });
  it('au camp, au bord de l’eau, il se lave', () => {
    sous([SOUILLE, CRASSE], ['riviere']);
    dormir('dehors');
    expect([porte(), toilettes()]).toEqual([[{}, []], 1]);
  });
  it('le repos d’office de l’intermède le lave aussi', () => {
    sous([SOUILLE]);
    sleepParty(banc.getState, banc.setState, 1, { fedDaily: 'offert' });
    draineCascade(banc.getState);
    expect([porte()[0], toilettes()]).toEqual([{}, 1]);
  });
  it('l’État Souillé des règles 5e part de même', () => {
    for (const [couchage, tient] of [['maison', undefined], ['dehors', 1]] as const) {
      banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
      sous([{ op: 'condition', id: { id: 'besmirched' }, value: 1 }]);
      expect(porte()[0]).toEqual({ besmirched: 1 });
      dormir(couchage);
      expect(porte()[0].besmirched, couchage).toBe(tient);
    }
  });
  it('le seul pion souillé est verrouillé, et l’écran le dit', () => {
    sous([extenue()]);
    dormir('dehors');
    expect(porte()[0]).toEqual({});
    sous([SOUILLE]);
    expect(raisonVerrouDe(h(), 'extenue', banc.getState().catalogue)).toEqual({ motif: 'verrouParActe', acte: 'toilette' });
    jouer({ op: 'toilette' });
    expect([porte()[0], raisonVerrouDe(h(), 'extenue', banc.getState().catalogue)]).toEqual([{ extenue: 1 }, undefined]);
  });
  it('propre, il ne se lave pas', () => {
    sous([]);
    dormir('maison');
    expect(toilettes()).toBe(0);
  });
});
