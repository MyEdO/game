import { expect, it } from 'vitest';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { effectiveChar } from '../../engine/characteristics';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { skillBaseValue } from '../../engine/skills';
import type { ActiveEffect, SkillInstance } from '../../engine/types';
import { LIVRE_DU_PERSONNAGE } from '../monde/sceneCatalogue.testkit';
import { combatantSections } from './registry';

const sorts = [
  { id: 'force-du-chene-de-test', label: 'Force du chêne', bonus: 10 },
  { id: 'force-du-roc-de-test', label: 'Force du roc', bonus: 5 },
];
const competence: SkillInstance = { id: 'levage-de-test', characteristic: 'force', advances: 3 };
const PALIERS = { 'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'] };
const source = { book: 'livre-de-base', page: 1 } as const;

function catalogue(famille: 'mineure' | 'beni') {
  return catalogueDeTest({
    ...PALIERS,
    'spells.json': sorts.map(({ id, label }) => ({
      id, label, type: 'spells', famille, ecole: famille === 'mineure' ? 'Magie mineure' : 'Béni',
      subType: null, cn: null, range: null, target: null, duration: null, desc: 'Sort de test.', source,
    })),
    'skills.json': [{
      id: competence.id, label: 'Levage', characteristic: competence.characteristic,
      type: 'skills', acces: 'base', source,
    }],
  });
}

// LDB 46 l.122, LDB 40 l.19, LDB 14 l.93
it('le statbloc affiche la Force et la compétence sous chaque catalogue successif', () => {
  const activeEffects = sorts.map(({ id, label, bonus }): ActiveEffect => ({
    source: { kind: 'sort', id }, label, bonus, characteristic: 'force', duration: { scale: 'permanent' },
  }));
  const c = combattantDeTest({ characteristics: { force: 30 }, skills: [competence], activeEffects });
  const sortsMineurs = catalogue('mineure');
  const prieres = catalogue('beni');

  for (const [cat, force] of [[sortsMineurs, 40], [prieres, 45], [sortsMineurs, 40]] as const) {
    const rows = combatantSections(c, undefined, cat).flatMap((section) => section.rows);
    const valeur = skillBaseValue(c, { skill: competence }, cat);
    expect(effectiveChar(c, 'force', cat)).toBe(force);
    expect(valeur).toBe(force + competence.advances);
    expect(rows.find((r) => r.t === 'kv' && r.kref?.id === 'force')).toMatchObject({ v: String(force) });
    expect(rows.find((r) => r.t === 'ref' && r.category === 'skills' && r.id === competence.id))
      .toMatchObject({ show: `Levage ${valeur}` });
  }
});

// LDB 85 l.39
it('le statbloc affiche les PA du Trait Armure sous le catalogue reçu', () => {
  const trait = {
    id: 'trait-armure-de-test', type: 'traits', label: 'Armure de test',
    desc: 'Trait de test.', source, indice: { label: 'Indice' },
  } as const;
  const a = catalogueDeTest({ ...PALIERS, 'traits.json': [{ ...trait, parLocalisation: true }] });
  const b = catalogueDeTest({ ...PALIERS, 'traits.json': [trait] });
  const c = combattantDeTest({ traits: [{ id: trait.id, value: 3, matiere: 'peau' }] });
  const ligne = [{ t: 'text', text: 'Tête 3 · Corps 3 · Bras gauche 3 · Bras droit 3 · Jambe gauche 3 · Jambe droite 3' }];
  for (const [cat, attendu] of [[a, ligne], [b, undefined], [a, ligne]] as const) {
    const armure = combatantSections(c, undefined, cat).find((section) => section.title === 'Armure');
    expect(armure?.rows).toEqual(attendu);
  }
});
