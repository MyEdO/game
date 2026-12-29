/**
 * Le contexte du jet d'une fenêtre (`contexteDuJet`) : un passif borné à un contexte pèse sur le dé de ce contexte, et
 * l'inversion du modulateur (`modulerLeJet`) lit le même. ACE 12 l.60 ; ADE II 09 l.33 ; CRB 024 l.50-54
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { runFlow } from './effets/effets';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { EMPTY_FLOW, testFlow } from '../engine/flowCore';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { Coeur } from '../engine/modeleDeProgression';
import type { ContexteDeTest } from '../engine/types';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { garanti } from '../lib/garanti';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
/** Un contexte des Tests de Sociabilité. ACE 12 l.60 */
const SOCIAL = 'amateurDArt';
const AMATEUR = 'amateur-du-banc';
/** Le Test ouvert sous `contexte`, joué par sa fenêtre à `de`, par un porteur du talent borné au contexte social ou
 *  de l'inversion bornée au même (`grantReverseToken`). */
function jouer(coeur: Coeur, porte: 'talent' | 'inversion', contexte: ContexteDeTest, de: number, impose?: true) {
  const catalogue = catalogueAvec({ 'talents.json': [{
    id: AMATEUR, type: 'talents', label: AMATEUR, source: sourceDuCoeur(coeur), max: 1, test: null,
    passive: [{ op: 'testMod', amount: 2, unite: 'dr', contexte: SOCIAL }],
  } as unknown as Talent] } as never, { regles: {}, coeur });
  const banc = ouvrirLeBanc({ catalogue, ...(impose ? { desFixes: true } : {}) });
  const h = combattantDeTest({ id: 'H', kind: 'heros', talents: porte === 'talent' ? [{ talentId: AMATEUR, times: 1 }] : [] });
  if (porte === 'inversion') applyOps(h, [{ op: 'grantReverseToken', sens: 'avantage', contexte: SOCIAL, illimite: true }], { auteurId: null, idNeuf: idsDeTest, label: 'Source', catalogue });
  h.characteristics.sociabilite = 40;
  banc.setState({ party: [h], battle: null, mode: 'exploration', journal: [], pendingCascade: null });
  runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'sociabilite', difficulty: 'intermediaire', noSupport: true, contexte }, EMPTY_FLOW as never, EMPTY_FLOW as never));
  const etape = () => garanti(banc.getState().pendingCascade?.participants[0], 'test', 'Test ouvert');
  imposerLesD100(impose ? 60 : de);
  banc.getState().jetLancer('cascade', etape().id);
  if (impose) banc.getState().jetImposerLeResultat('cascade', de, etape().id);
  const { roll, sl } = garanti(etape().result ?? undefined, 'test', 'jet du Test ouvert');
  return { roll, sl };
}

describe.each<Coeur>(['4e', '5e'])('le contexte d’un jet de fenêtre, cœur %s', (coeur) => {
  it('un passif borné au contexte social pèse sur le jet social, lancé ou posé, pas sur un autre', () => {
    for (const impose of [undefined, true] as const) {
      const [social, course] = [jouer(coeur, 'talent', SOCIAL, 25, impose), jouer(coeur, 'talent', 'course', 25, impose)];
      expect([social.roll, course.roll]).toEqual([25, 25]);
      expect(social.sl - course.sl, impose ? 'dé posé' : 'dé lancé').toBe(2);
    }
  });

  it('l’inversion bornée au contexte social renverse le jet social, pas un autre', () => {
    expect(jouer(coeur, 'inversion', SOCIAL, 71).roll).toBe(17);
    expect(jouer(coeur, 'inversion', 'course', 71).roll).toBe(71);
  });
});
