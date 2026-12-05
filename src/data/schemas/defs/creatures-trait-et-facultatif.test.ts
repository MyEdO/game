/** #5962 — un Trait (id, argument, valeur) se range au profil OU en Facultatif, jamais aux deux. LDB 76 l.44-45 */
import { describe, expect, it } from 'vitest';
import { schema } from './creatures';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { idDeFixture } from '../../idDeFixture.testkit';

const PROFIL = {
  id: idDeFixture('creature', 'profil-de-la-fixture-5962'), type: 'creatures', label: 'Profil de la fixture', source: { book: 'livre-de-base', page: 1 },
  title: null, folder: null, char: { B: 10 }, skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' },
};
const fautes = (traits: unknown[], optionals: unknown[]): string[] => {
  const r = parserSousCatalogue(schema, [{ ...PROFIL, traits, optionals }], catalogueDuProcessus());
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
};

describe('creatures.json — un Trait au profil ou en Facultatif', () => {
  it('REFUSE, en le nommant, un même Trait dans `traits` et `optionals`', () => {
    expect(fautes([{ id: 'vision-nocturne' }, { id: 'maladie', arg: 'fievre-du-rongeur' }], [{ id: 'furtif' }, { id: 'maladie', arg: 'fievre-du-rongeur' }]))
      .toEqual([expect.stringMatching(/^0\.optionals\.1 .*\["maladie","fievre-du-rongeur",null\].*`traits`.*`optionals`/)]);
  });

  it('accepte le même id à un autre argument ou à une autre valeur', () => {
    expect(fautes([{ id: 'armure', value: 1 }, { id: 'taille', arg: 'petite' }], [{ id: 'armure', value: 2 }, { id: 'taille', arg: 'moyenne' }])).toEqual([]);
  });
});
