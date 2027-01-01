import { describe, it, expect } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { attacherLaMutation } from '../engine/items/usure';
import { desEnSuite } from '../engine/dice.testkit';
import { ciblePsy } from '../engine/psych/ciblage';
import { LIVRE_DE_LA_PSYCHOLOGIE } from '../engine/psychologieDeTest.testkit';
import { catalogueDeTest, MAINS_NUES_DE_TEST } from './schemas/catalogue/catalogueDeTest.testkit';
import { mutationById } from './schemas/catalogue/mutations';
import { cibleTiree, obsessionsDie } from './schemas/catalogue/obsessions';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { gameOpSchema } from './schemas/grammaire/mecanique/declarationsRecursives';
import { ciblesAuxDes } from '../engine/mutationsDeTest.testkit';

const tirage = { pick: 1, table: { id: 'obsessions' } } as const;
const source = { book: 'livre-de-base', page: 1 } as const;
const cat = catalogueDeTest({
  'trappings.json': [MAINS_NUES_DE_TEST],
  'obsessions.json': {
    id: 'obsessions', type: 'obsessions', label: 'Cibles de test', die: { n: 2, sides: 6 },
    entries: [{ id: 'nain', min: 2, max: 2 }, { id: 'humain', min: 3, max: 12 }],
  },
  'mutations.json': [
    { id: 'haine-du-test', type: 'mutations', label: 'Haine tirée', desc: '', kind: 'mentale',
      passive: [{ op: 'grantTrait', trait: { id: 'haine' }, target: tirage }] },
    { id: 'phobie-du-test', type: 'mutations', label: 'Phobie tirée', desc: '', kind: 'mentale',
      passive: [{ op: 'grantTrait', trait: { id: 'effraye' }, target: tirage }] },
  ],
  'traits.json': [
    { id: 'haine', type: 'traits', label: 'Haine', specsSource: 'ciblesPsy', source, capabilities: { psychType: 'haine' } },
    { id: 'effraye', type: 'traits', label: 'Effrayé', specsSource: 'ciblesPsy', source, capabilities: { psychType: 'phobie', psychIndice: 0 } },
    { id: 'morsure', type: 'traits', label: 'Morsure', source },
  ],
  'psychology.json': LIVRE_DE_LA_PSYCHOLOGIE['psychology.json'],
  'groups.json': [
    { id: 'nain', type: 'groups', label: 'Nain' },
    { id: 'humain', type: 'groups', label: 'Humain' },
  ],
});

describe('Tableau des Obsessions (EDOC 084 l.119)', () => {
  it('le tirage du dé du catalogue désigne ses groupes aux bornes', () => {
    const de = obsessionsDie(cat);
    expect([de.n, de.sides]).toEqual([2, 6]);
    expect(cibleTiree('obsessions', 2, cat)).toBe('nain');
    expect(cibleTiree('obsessions', 12, cat)).toBe('humain');
  });
});

describe('Cible d’une mutation tirée sur les Obsessions', () => {
  it('la Haine reçoit la cible du catalogue (EDOC 084 l.166)', () => {
    const c = combattantDeTest();
    attacherLaMutation(c, mutationById('haine-du-test', cat)!, ciblesAuxDes(mutationById('haine-du-test', cat)!, desEnSuite([1, 1]), cat), [], cat);
    expect(c.traits).toContainEqual(expect.objectContaining({ id: 'haine', arg: 'nain' }));
    expect(c.psychTraits).toContainEqual(expect.objectContaining({ type: 'haine', cible: ciblePsy.groupe('nain') }));
  });

  it('la Phobie reçoit la cible du catalogue (EDOC 084 l.183)', () => {
    const c = combattantDeTest();
    attacherLaMutation(c, mutationById('phobie-du-test', cat)!, ciblesAuxDes(mutationById('phobie-du-test', cat)!, desEnSuite([6, 6]), cat), [], cat);
    expect(c.traits).toContainEqual(expect.objectContaining({ id: 'effraye', arg: 'humain' }));
    expect(c.psychTraits).toContainEqual(expect.objectContaining({ type: 'phobie', cible: ciblePsy.groupe('humain'), indice: 0 }));
  });
});

describe('Cible tirée d’un `grantTrait` (EDOC 084 l.166, l.183)', () => {
  const chemins = (o: unknown) => {
    const r = parserSousCatalogue(gameOpSchema, o, cat);
    return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
  };

  it('une Cible posée ET tirée est refusée', () => {
    expect(chemins({ op: 'grantTrait', trait: { id: 'haine', arg: 'humain' }, target: tirage })).toEqual(['target']);
  });

  it('un Trait dont le catalogue de spécialisations n’est pas les Groupes refuse la Cible tirée', () => {
    expect(chemins({ op: 'grantTrait', trait: { id: 'morsure' }, target: tirage })).toEqual(['target']);
  });

  it('un Trait dont le catalogue de spécialisations est les Groupes l’admet', () => {
    expect(chemins({ op: 'grantTrait', trait: { id: 'haine' }, target: tirage })).toEqual([]);
  });
});
