/** Ce que le lieu ajoute aux Tests de Langue (Magick) et de Focalisation qu'un Flow fait jeter, hors de tout Sort. EDO 21 l.25 */
import { describe, expect, it } from 'vitest';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { runFlow } from './effets/effets';
import { resolveInlineFlowTest } from './testSansFenetre';
import { emptyScene } from './monde/sceneNeuve';

const ALTDORF = [{ id: 'influence-d-altdorf' }];
const MAGICK = { id: 'langue', spec: 'magick' };
const KHAZALID = { id: 'langue', spec: 'khazalid' };
const marque = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
const poser = (id: string): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id }, value: 1 }] } });
const test = (skill: { id: string; spec: string }, drRequis?: number): Flow =>
  ({ kind: 'test', test: { skill, difficulty: 'intermediaire', ...(drRequis === undefined ? {} : { drRequis }) }, reussite: marque('reussi'), echec: marque('rate') }) as Flow;

/** Un héros de Langue 50, dans une scène aux phénomènes `phenomena`. */
function auBanc(phenomena: { id: string }[]) {
  const langues = [MAGICK, KHAZALID].map((l) => ({ ...l, characteristic: 'intelligence', advances: 20 }));
  const h = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', characteristics: { intelligence: 30 }, skills: langues } as never);
  const banc = ouvrirLeBanc({ desFixes: true, etat: { battle: null, party: [h], enSceneDepuis: 0, scene: { ...emptyScene('s'), magie: { phenomena } } as never } });
  const courante = () => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };
  return { banc, courante };
}

/** Le Test de `skill` au dé `de`, dans sa fenêtre : le DR que lit sa validation, et s'il ouvre une Incantation Imparfaite. */
function jouer(de: number, phenomena: { id: string }[], skill = MAGICK) {
  const { banc, courante } = auBanc(phenomena);
  runFlow(banc.getState, banc.setState, test(skill), 'Grimoire', { heroId: 'h' });
  const id = courante()!.id;
  avanceEtapeCascade(banc.getState, () => de);
  const duD10 = courante()?.kind === 'desDeLigne';
  if (duD10) {
    banc.getState().jetImposerLeResultat('cascadeTirage', 7, courante()!.id);
    banc.getState().jetValider('cascade');
  }
  const etape = banc.getState().pendingCascade?.participants.find((e) => e.id === id);
  const sl = etape?.result && 'sl' in etape.result ? etape.result.sl : undefined;
  if (duD10) banc.getState().jetValider('cascade');
  return { duD10, sl, imparfaite: (banc.getState().pendingCascade?.participants ?? []).some((e) => e.table?.tableId.includes('majeure')) };
}

describe('un Test de Langue (Magick) du récit à Altdorf (EDO 21 l.25)', () => {
  it('au 9 du dé, 1d10 DR et une Incantation Imparfaite Majeure', () => {
    expect(jouer(19, ALTDORF)).toEqual({ duD10: true, sl: 4 + 7, imparfaite: true });
    expect(jouer(19, [])).toMatchObject({ duD10: false, imparfaite: false });
    expect(jouer(18, ALTDORF)).toMatchObject({ duD10: false, imparfaite: false });
  });

  it('une autre Langue n’y gagne rien', () => {
    expect(jouer(19, ALTDORF, KHAZALID)).toMatchObject({ duD10: false, imparfaite: false });
  });

  it('sans fenêtre, le même DR : un de plus fait tenir le DR exigé, le d10 aussi', () => {
    const tient = (de: number, requis: number, phenomena: { id: string }[], skill = MAGICK) => {
      const { banc } = auBanc(phenomena);
      const e = combattantDeTest({ id: 'e', label: 'E', camp: 'ennemis', characteristics: { intelligence: 30 }, skills: [MAGICK, KHAZALID].map((l) => ({ ...l, characteristic: 'intelligence', advances: 20 })) } as never);
      imposerLesD100(de, 65);
      const flow = { ...test(skill, requis), reussite: poser('sonne'), echec: poser('a-terre') } as never;
      resolveInlineFlowTest(e, e, flow, { catalogue: banc.getState().catalogue } as never, banc.getState);
      return e.conditions.some((c) => c.id === 'sonne');
    };
    expect([tient(18, 5, []), tient(18, 5, ALTDORF), tient(18, 5, ALTDORF, KHAZALID)]).toEqual([false, true, false]);
    expect([tient(19, 11, ALTDORF), tient(19, 12, ALTDORF), tient(19, 11, ALTDORF, KHAZALID)]).toEqual([true, false, false]);
  });
});
