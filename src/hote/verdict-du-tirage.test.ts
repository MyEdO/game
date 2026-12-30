import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { verdictDuTirage } from './journal';

const JET = { d100: 7, effectif: 7, ligne: 'de 7 à 15' };

describe('verdictDuTirage : ce que dit un tirage sur table (NADJ 16 l.17)', () => {
  it.each([
    [{ wins: true }, t('seqPot.issueRafle')],
    [{ out: true }, t('seqPot.issueSort')],
    [{ takes: 100 }, t('seqPot.issueReprend')],
    [{ choose: true, owes: 100 }, t('seqPot.issueRemise')],
    [{ target: 12 }, t('seqPot.issueCible', { cible: 12 })],
  ])('le tour de pot dit son issue %o, jamais la seule plage', (issueDuPot, dit) => {
    expect(verdictDuTirage({ ...JET, issueDuPot })).toBe(dit);
  });

  it('sans issue, ou sans conséquence nommable, il dit la plage', () => {
    expect([verdictDuTirage(JET), verdictDuTirage({ ...JET, issueDuPot: {} })]).toEqual([JET.ligne, JET.ligne]);
  });
});
