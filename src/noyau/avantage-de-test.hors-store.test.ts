/**
 * L'AVANTAGE ET LE DÉSAVANTAGE DE TEST à la porte des jets, sans store (#5277 L2c) : une source posée par
 * `grantReverseToken` à `sens` module le d100 du Test que le porteur jette, sans geste du joueur ; entre deux aventures,
 * elle ne vaut que si elle le dit, et sur l'Activité qu'elle vise. CRB 024 l.50-54 ; CRB 046 l.41, l.97 ; CRB 047 l.49
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { applyEffects } from './effets/effets';
import { activityById } from '../engine/activities';
import { type ActivityDef } from '../engine/equipageDEtape';
import { avecActivite } from '../engine/activiteMer.testkit';
import type { Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Id } from '../data/schemas/grammaire/ref';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, poseSansEffet } from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { pratiquer } from './interlude.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { finDEffet } from '../engine/conditions';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const SCENE = { ...emptyScene('altdorf-centre', 2, 2), label: 'Altdorf', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] };

/** Une Activité de Ragot du CRB, à son id de fixture. */
const NOUVELLES: ActivityDef = { ...structuredClone(activityById('dernieres-nouvelles-5e')!), id: 'fx-nouvelles' };
const AUTRE: ActivityDef = { ...structuredClone(activityById('dernieres-nouvelles-5e')!), id: 'fx-autre' };

/** Un héros 5e. */
const heros = (): Combatant => ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat-5e', label: 'H', seed: 5277 }), progression: '5e' as const });

/** Le d100 retenu du Test de `activite` d'un héros 5e sur le dé naturel `de` (le nœud `test` du Flow de l'Activité, qu'il
 *  porte), l'intermède ouvert, son tirage dénoué, puis les sources `ops` posées sur lui par la feuille d'ops de scène (celle
 *  des rangées d'événement, `jouerLaRangee`). */
function jetDActivite(ops: GameOp[], activite: string, de: number): { roll: number; target: number; banc: Banc } {
  const h = heros();
  return avecActivite(NOUVELLES, () => avecActivite(AUTRE, () => {
    const banc = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [h], scene: SCENE, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }), bank: [] } });
    banc.actions.ouvrirLInterlude(1);
    draineEtapes(banc.getState, 20, poseSansEffet);
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: h.id, ops, label: 'Source' }]);
    pratiquer(banc.getState, h.id, activite);
    imposerLesD100(de);
    banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
    const p = testOuvert(banc.getState())!;
    expect(p.porteur, 'témoin : le héros porte le Flow de l’Activité qu’il pratique').toMatchObject({ heroId: h.id, activite });
    return { roll: p.roll!, target: p.target, banc };
  }));
}

/** Les Activités de fixture, désignées comme une op de donnée les désigne. */
const FX_NOUVELLES = { id: NOUVELLES.id as Id<'activity'> };
const FX_AUTRE = { id: AUTRE.id as Id<'activity'> };

const AVANTAGE_D_INTERMEDE = { op: 'grantReverseToken', sens: 'avantage', entreDeuxAventures: true, illimite: true } as const;

afterEach(() => { vi.restoreAllMocks(); });

describe('la porte des jets applique l’Avantage de Test (CRB 024 l.50-54)', () => {
  it('Avantage sur l’Activité visée : 71 devient 17 quand l’inversion réussit', () => {
    const { roll, target } = jetDActivite([{ ...AVANTAGE_D_INTERMEDE, activite: FX_NOUVELLES }], 'fx-nouvelles', 71);
    expect(target, 'témoin : 17 réussit, 71 échoue').toBeGreaterThanOrEqual(17);
    expect(target).toBeLessThan(71);
    expect(roll).toBe(17);
  });

  it('une source sur une autre Activité ne joue pas', () => {
    expect(jetDActivite([{ ...AVANTAGE_D_INTERMEDE, activite: FX_AUTRE }], 'fx-nouvelles', 71).roll).toBe(71);
  });

  it('une source de la prochaine aventure ne joue pas entre deux aventures', () => {
    expect(jetDActivite([{ op: 'grantReverseToken', skill: { id: 'ragot' }, sens: 'avantage', illimite: true }], 'fx-nouvelles', 71).roll).toBe(71);
  });

  it('Désavantage sur la Compétence du Test : 19 devient 91, et l’Avantage d’une autre source l’annule', () => {
    const desavantage = { op: 'grantReverseToken', skill: { id: 'ragot' }, sens: 'desavantage', entreDeuxAventures: true, illimite: true } as const;
    expect(jetDActivite([desavantage], 'fx-nouvelles', 19).roll).toBe(91);
    expect(jetDActivite([desavantage, { ...AVANTAGE_D_INTERMEDE, activite: FX_NOUVELLES }], 'fx-nouvelles', 19).roll).toBe(19);
  });

  it('une source à usage unique qui a servi est retirée au porteur', () => {
    const { banc } = jetDActivite([{ op: 'grantReverseToken', activite: FX_NOUVELLES, sens: 'avantage', entreDeuxAventures: true }], 'fx-nouvelles', 71);
    expect((banc.getState().party[0].activeEffects ?? []).filter((e) => e.reverseToken)).toEqual([]);
  });

  it('la source à usage unique qui a servi dit sa fin au journal (CRB 024 l.50-54 ; #6994)', () => {
    const { banc } = jetDActivite([{ op: 'grantReverseToken', activite: FX_NOUVELLES, sens: 'avantage', entreDeuxAventures: true }], 'fx-nouvelles', 71);
    const fins = banc.getState().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'effet' && e.fait.valeur === -1);
    expect(fins).toEqual([finDEffet(banc.getState().party[0], { label: 'Source' })]);
  });
});
