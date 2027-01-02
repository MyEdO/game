/** #5962 ; #6006 — un Trait (id, argument, valeur, fourchette) se range au profil OU en Facultatif, jamais aux deux. LDB 76 l.44-45 */
import { describe, expect, it } from 'vitest';
import { schema } from './creatures';
import { schema as schemaDesTraits } from './traits';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { idDeFixture } from '../../../idDeFixture.testkit';
import { MALADIES_DE_TEST } from '../../../../engine/maladie.testkit';
import { poserLeDataset } from '../../../datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const PROFIL = {
  id: idDeFixture('creature', 'profil-de-la-fixture-5962'), type: 'creatures', label: 'Profil de la fixture', source: { book: 'livre-de-base', page: 1 },
  titre: null, folder: null, char: { B: 10 }, skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' }, sansRecolte: 'Créature de banc.',
};
const fautes = (traits: unknown[], optionals: unknown[], over: object = {}): string[] => {
  const r = parserSousCatalogue(schema, [{ ...PROFIL, traits, optionals, ...over }], catalogueDuProcessus());
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
};

describe('creatures.json — un Trait au profil ou en Facultatif', () => {
  it('REFUSE, en le nommant, un même Trait dans `traits` et `optionals`', () => {
    expect(fautes([{ id: 'vision-nocturne' }, { id: 'maladie', arg: 'fievre-de-test' }], [{ id: 'furtif' }, { id: 'maladie', arg: 'fievre-de-test' }]))
      .toEqual([expect.stringMatching(/^0\.optionals\.1 .*\["maladie","fievre-de-test",null,null\].*`traits`.*`optionals`/)]);
  });

  it('accepte le même id à un autre argument, à une autre valeur ou à une autre fourchette', () => {
    expect(fautes([{ id: 'armure', value: 1 }, { id: 'taille', arg: 'petite' }, { id: 'peur', plage: { min: 1, max: 2 } }],
      [{ id: 'armure', value: 2 }, { id: 'taille', arg: 'moyenne' }, { id: 'peur', plage: { min: 2, max: 3 } }])).toEqual([]);
  });
});

describe('creatures.json — une Compétence désignée s’écrit une fois (#6798)', () => {
  it('refuse la même Compétence à deux valeurs, à la forme de base comme à celle d’une variante', () => {
    const calme = [{ id: 'calme', value: 50 }, { id: 'calme', value: 40 }];
    expect(fautes([], [], { skills: calme })).toEqual([expect.stringMatching(/^0\.skills\.1 .*« calme »/)]);
    expect(fautes([], [], { variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, skills: calme }] }))
      .toEqual([expect.stringMatching(/^0\.variants\.0\.skills\.1 .*« calme »/)]);
  });
  it('accepte deux spécialisations, et deux emplacements au choix', () => {
    expect(fautes([], [], { skills: [{ id: 'savoir', spec: 'plantes', value: 50 }, { id: 'savoir', spec: 'science', value: 45 },
      { id: 'savoir', choix: true, value: 55 }, { id: 'savoir', choix: true, value: 50 }] })).toEqual([]);
  });
});

describe('creatures.json — la Résistance à la Magie exclut les lanceurs sous le cœur 5e (CRB 115 l.174 ; CRB 021 l.394)', () => {
  const CRB = { source: { book: 'core-rulebook-5e', page: 1 } };
  const lanceur = { skills: [{ id: 'focalisation', value: 40 }] };
  const refus = [expect.stringMatching(/^0\.(traits|talents) .*« resistance-a-la-magie » exclut « focalisation »/)];
  it('refuse la créature du CRB qui la porte et focalise, par le Trait comme par le Talent', () => {
    expect(fautes([{ id: 'resistance-a-la-magie' }], [], { ...CRB, ...lanceur })).toEqual(refus);
    expect(fautes([], [], { ...CRB, ...lanceur, talents: [{ id: 'resistance-a-la-magie' }] })).toEqual(refus);
  });
  it('laisse la même au livre 4e, et le porteur du CRB qui ne lance rien', () => {
    expect(fautes([{ id: 'resistance-a-la-magie', value: 1 }], [], lanceur)).toEqual([]);
    expect(fautes([{ id: 'resistance-a-la-magie' }], [], CRB)).toEqual([]);
  });
});

describe('creatures.json — les raffinements jugent chaque forme jouée, celle de la variante comprise (#7378)', () => {
  const variante = (champs: object) => ({ variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 1 }, ...champs }] });
  it('refuse le Trait que la variante range au profil quand la base le laisse en Facultatif', () => {
    expect(fautes([], [{ id: 'furtif' }], variante({ traits: [{ id: 'furtif' }] })))
      .toEqual([expect.stringMatching(/^0\.variants\.0\.optionals\.0 .*\["furtif",null,null,null\]/)]);
  });
  it('accepte le Trait que la variante fait passer du profil aux Facultatifs', () => {
    expect(fautes([{ id: 'furtif' }], [], variante({ traits: [], optionals: [{ id: 'furtif' }] }))).toEqual([]);
  });
  it('juge les incompatibilités de la variante au cœur de sa garde, pas à celui du livre de l’entrée', () => {
    const lanceur = { skills: [{ id: 'focalisation', value: 40 }] };
    const sansSource = { variants: [{ when: { coeur: '5e' }, purchase: { price: { gold: 1, silver: 0, brass: 0 }, availability: 'rare' } }] };
    expect(fautes([{ id: 'resistance-a-la-magie', value: 1 }], [], { ...lanceur, ...sansSource }))
      .toEqual([expect.stringMatching(/^0\.variants\.0\.traits .*« resistance-a-la-magie » exclut « focalisation »/)]);
    expect(fautes([{ id: 'resistance-a-la-magie', value: 1 }], [], { ...lanceur, ...variante({ skills: [] }) })).toEqual([]);
  });
  it('refuse la pièce décrite par le Trait Armure quand la variante ôte l’armure (LDB 85 l.39)', () => {
    const cotte = { trappings: [{ id: 'chemise-de-mailles', decritLeTraitArmure: true }] };
    const armure = [{ id: 'armure', value: 2, matiere: 'metal' }];
    expect(fautes(armure, [], { ...cotte, ...variante({ traits: [] }) })).toEqual([expect.stringMatching(/^0\.variants\.0\.trappings .*Trait Armure/)]);
    expect(fautes(armure, [], { ...cotte, ...variante({}) })).toEqual([]);
  });
});

describe('traits.json — un Trait porté ne prête ni Trait ni Indice (#8116)', () => {
  const passif = (op: object) => {
    const trait = { id: idDeFixture('trait', 'trait-preteur-8116'), type: 'traits', label: 'Trait de fixture', desc: 'Trait de fixture.', source: { book: 'livre-de-base', page: 1 }, passive: [op] };
    const r = parserSousCatalogue(schemaDesTraits, [trait], catalogueDuProcessus());
    return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
  };
  it.each([
    ['prêter un Trait', { op: 'grantTrait', trait: { id: 'furtif' } }, ['0.passive.0']],
    ['hausser un Indice', { op: 'indiceMod', trait: { id: 'armure' }, amount: 1 }, ['0.passive.0']],
    ['hausser une Caractéristique', { op: 'charMod', characteristic: 'agilite', mod: 5 }, []],
  ])('%s', (_, op, refus) => expect(passif(op)).toEqual(refus));
});
