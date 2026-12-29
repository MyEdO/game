import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { schema as mutationsSchema } from '../../data/schemas/defs/sante/mutations';
import { listeCle, ouvrirPortees } from '../../data/schemas/grammaire/collection-cle';
import { ouverts, pasDeDonnee } from '../../data/schemas/grammaire/descente';
import { nommerChamps } from '../../data/schemas/grammaire/meta';
import { recordDIds, ref, refTypee } from '../../data/schemas/grammaire/ref';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { enumNomme } from '../../data/schemas/grammaire/valeurs/enums';
import { projeterInversesCodex } from './projectionInverse';

const OBJET = 'objet-de-fixture';
const HOMONYME = 'homonyme-de-fixture';
const MORSURE = 'morsure-de-fixture';
const VENIN = 'venin-de-fixture';

/** Le catalogue de la suite : les possessions, la compétence et le talent qu'elle déclare. */
const CAT = catalogueDeTest({
  'trappings.json': [{ id: OBJET }, { id: HOMONYME }],
  'skills.json': [{ id: HOMONYME }],
  'talents.json': [{ id: HOMONYME }],
} as never);

describe('projection des inverses du Codex depuis le schéma, sous le catalogue passé', () => {

  it('expose un nouveau chemin à la déclaration du champ, avec son détail', () => {
    const objet = ref('trapping');
    const schemaDesPossessions = (nouvellePossession: z.ZodType) => nommerChamps(z.strictObject({
      possessions: z.strictObject({ existante: objet, nouvellePossession }),
      possessionHorsPortee: objet,
    }), {
      possessions: { label: 'Possessions', inverseCodex: { detail: 'Départ' } },
      possessionHorsPortee: { label: 'Possession hors portée' },
    });
    const sansDeclaration = schemaDesPossessions(z.unknown());
    const avecDeclaration = schemaDesPossessions(objet);
    const entree = {
      possessions: { existante: { id: OBJET }, nouvellePossession: { id: HOMONYME } },
      possessionHorsPortee: { id: HOMONYME },
    };

    expect(projeterInversesCodex(sansDeclaration, [entree], CAT)).toEqual([[
      { type: 'trapping', id: OBJET, detail: 'Départ' },
    ]]);
    expect(projeterInversesCodex(avecDeclaration, [entree], CAT)).toEqual([[
      { type: 'trapping', id: OBJET, detail: 'Départ' },
      { type: 'trapping', id: HOMONYME, detail: 'Départ' },
    ]]);
  });

  it('résout chaque espace d’homonyme et ne publie que les références globales', () => {
    const portee = { collection: 'closes', catalogue: 'entrées locales' } as const;
    const references = ouvrirPortees(z.strictObject({
      closes: listeCle(z.strictObject({ id: z.string() }), 'id'),
      locale: ref(portee),
      globale: ref('trapping'),
      typees: z.array(refTypee(enumNomme({ skill: 'Compétence', talent: 'Talent' }))),
      parCle: recordDIds('trapping', z.number()),
    }), [portee]);
    const schema = nommerChamps(z.strictObject({ references }), {
      references: { label: 'Références', inverseCodex: true },
    });

    expect(projeterInversesCodex(schema, [{
      references: {
        closes: [{ id: HOMONYME }],
        locale: { id: HOMONYME },
        globale: { id: HOMONYME },
        typees: [{ type: 'skill', id: HOMONYME }, { type: 'talent', id: HOMONYME }],
        parCle: { [HOMONYME]: 1 },
      },
    }], CAT)).toEqual([[
      { type: 'trapping', id: HOMONYME },
      { type: 'skill', id: HOMONYME },
      { type: 'talent', id: HOMONYME },
      { type: 'trapping', id: HOMONYME },
    ]]);
  });

  it('mesure une fois les valeurs répétées et restitue tous les renvois à leur rang', () => {
    const valeursMesurees: unknown[] = [];
    const possession = z.preprocess((valeur) => {
      valeursMesurees.push(valeur);
      return valeur;
    }, ref('trapping'));
    const schema = nommerChamps(z.strictObject({
      possessions: z.array(possession),
      bornees: z.array(ref('trapping')).length(2),
    }), {
      possessions: { label: 'Possessions', inverseCodex: { portee: 'directe' } },
      bornees: { label: 'Possessions bornées', inverseCodex: { detail: 'Dotation' } },
    });
    const objet = { id: OBJET };
    const homonyme = { id: HOMONYME };
    const cible = (id: string) => ({ type: 'trapping', id });
    const dotee = (id: string) => ({ ...cible(id), detail: 'Dotation' });
    const bornees = [objet, homonyme];
    projeterInversesCodex(schema, [{ possessions: [objet, homonyme], bornees }], CAT);
    const mesureUnique = valeursMesurees.splice(0);

    expect(projeterInversesCodex(schema, [
      { possessions: [objet, homonyme, { ...objet }], bornees },
      { possessions: [{ ...homonyme }, { ...objet }], bornees: [homonyme, objet] },
    ], CAT)).toEqual([
      [cible(OBJET), cible(HOMONYME), cible(OBJET), dotee(OBJET), dotee(HOMONYME)],
      [cible(HOMONYME), cible(OBJET), dotee(HOMONYME), dotee(OBJET)],
    ]);
    expect(valeursMesurees).toEqual(mesureUnique);
  });

  it('laisse distinctes les formes que JSON confond et respecte la branche du parse', () => {
    const texte = z.object({ id: z.string(), note: z.string().optional() })
      .refine((valeur) => Object.prototype.hasOwnProperty.call(valeur, 'note'));
    const references = z.array(z.union([texte, ref('trapping')]));
    const schema = nommerChamps(z.strictObject({ references }), {
      references: { label: 'Références', inverseCodex: true },
    });

    expect(projeterInversesCodex(schema, [
      { references: [{ id: OBJET, note: undefined }, { id: OBJET }, { id: OBJET, note: undefined }] },
    ], CAT)).toEqual([[{ type: 'trapping', id: OBJET }]]);
  });

  it('publie le Trait octroyé par une Mutation dont la Morsure confère du Venin', () => {
    const source = { book: idDeFixture('book', 'livre-de-la-fixture-du-codex'), page: 1 };
    const mutation = {
      id: 'mutation-de-fixture',
      type: 'mutations',
      label: 'Mutation de fixture',
      desc: 'Une Mutation de fixture.',
      kind: 'physique',
      maison: 'Fixture du test du Codex',
      passive: [{ op: 'grantTrait', trait: { id: MORSURE, confere: [{ id: VENIN }] } }],
      source,
    };
    const cat = catalogueAvec({ 'books.json': [{ id: source.book, type: 'books', label: 'Livre de fixture', abbr: 'FIXT', langue: 'fr', folder: null }], 'traits.json': [
      { id: MORSURE, type: 'traits', label: 'Morsure de fixture', attaque: true, source },
      { id: VENIN, type: 'traits', label: 'Venin de fixture', source },
    ] });
    const [schema] = pasDeDonnee(ouverts([mutationsSchema]), 0) as z.ZodType[];
    expect(parserSousCatalogue(schema, mutation, cat).success).toBe(true);
    expect(projeterInversesCodex(schema, [mutation], cat)).toEqual([[
      { type: 'trait', id: MORSURE },
    ]]);
    expect(() => projeterInversesCodex(schema, [mutation], catalogueDuProcessus()), 'sans la Morsure, la mesure lève').toThrow(/parse de mesure/);
  });
});
