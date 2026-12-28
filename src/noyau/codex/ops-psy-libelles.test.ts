import { describe, it, expect } from 'vitest';
import { humanizeOp } from './humanize';
import { opRow } from './opRows';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { opPsy } from '../../engine/psych/opsPsy';
import { ciblePsy } from '../../engine/psych/ciblage';

const psy = { id: 'psy-du-test', label: 'Méfiance' };
const groupe = { id: 'groupe-du-test', label: 'Sentinelles' };
const CAT = catalogueDeTest({
  'psychology.json': [{
    ...psy, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, targets: ['groupe'], source: { book: 'livre-du-test', page: 1 },
  }],
  'groups.json': [{ ...groupe, type: 'groups' }],
});

const textes = (o: GameOp): string[] => {
  const row = opRow(o, undefined, CAT);
  return [humanizeOp(o, CAT), row.t === 'ref' ? `${row.show} ${row.badge ?? ''}` : ''];
};

describe('ops psychologiques : libellés, jamais ids', () => {
  it('précondition : une psychologie et un Groupe dont le libellé ne contient pas l’id', () => {
    expect(psy.label).not.toContain(psy.id);
    expect(groupe.label).not.toContain(groupe.id);
  });

  it.each<[string, () => GameOp]>([
    ['beginPsych', () => opPsy.pose(psy.id, { cible: ciblePsy.groupe(groupe.id) })],
    ['grantPsychTrait', () => opPsy.octroi(psy.id, ciblePsy.groupe(groupe.id))],
  ])('%s : la psychologie et sa Cible', (_op, build) => {
    for (const texte of textes(build())) {
      expect(texte).toContain(groupe.label);
      expect(texte).not.toContain(groupe.id);
      expect(texte).toContain(psy.label);
      expect(texte).not.toContain(psy.id);
    }
  });

  it('testMod : la psychologie que le modificateur vise', () => {
    const texte = humanizeOp({ op: 'testMod', amount: 10, psychTypes: [idDeFixture('psychology', psy.id)] }, CAT);
    expect(texte).toContain(psy.label);
    expect(texte).not.toContain(psy.id);
  });
});
