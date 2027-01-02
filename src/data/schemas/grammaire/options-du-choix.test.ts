/** Les options d'un nœud `choix` : deux au moins, ids uniques, la dernière toujours ouverte ; `oui`/`non` refusés. #6196 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { parserSousCatalogue } from '../catalogue/references';
import { flowSchema } from './mecanique/declarationsRecursives';

const effet = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 1 }] } };
const refus = (corps: Record<string, unknown>) => parserSousCatalogue(flowSchema, { kind: 'choix', invite: 'Choisir', ...corps }, catalogueDuProcessus()).error?.issues.map((i) => i.path.join('.')) ?? [];
const un = { id: 'un', label: 'Un', flow: effet };
const deux = { id: 'deux', label: 'Deux' };
const FERMETURES = {
  when: { kind: 'compare', subject: { who: 'target', etat: 'extenue' }, op: '>=', value: 1 },
  cout: { en: 'avantage', points: 1 },
  price: { montant: { brass: 1 }, payeur: 'heros' },
};

describe('les options d’un `choix`', () => {
  it('N options nommées, `flow` facultatif', () => {
    expect(refus({ options: [un, deux, { id: 'trois', label: 'Trois', flow: effet }] })).toEqual([]);
  });

  it.each(Object.entries(FERMETURES))('`%s` s’admet partout sauf sur la dernière option', (cle, valeur) => {
    expect(refus({ options: [{ ...un, [cle]: valeur }, deux] })).toEqual([]);
    expect(refus({ options: [un, { ...deux, [cle]: valeur }] })).toEqual([`options.1.${cle}`]);
  });

  it('une option seule, ou deux du même id, se refusent', () => {
    expect(refus({ options: [un] })).toEqual(['options']);
    expect(refus({ options: [un, { ...deux, id: 'un' }] })).not.toEqual([]);
  });

  it('l’ancienne forme `oui`/`non` se refuse', () => {
    expect(refus({ oui: effet, non: effet })).not.toEqual([]);
  });
});
