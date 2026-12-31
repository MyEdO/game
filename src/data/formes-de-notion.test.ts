/**
 * FORME UNIQUE D'UNE NOTION (#1463) : chaque valeur commune à deux structures d'une même notion est la même feuille de la
 * grammaire (`scripts/guards/lib/formesDeNotion.mts`).
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { idDe, ref } from './schemas/grammaire/ref';
import type { SchemaDef } from './schemas/types';
import { ecartsDeForme } from '../../scripts/guards/lib/formesDeNotion.mts';

/** Un document `type` de champs `champs`. */
const documentDe = (type: string, champs: z.ZodRawShape): SchemaDef =>
  ({ file: `${type}.json`, root: 'src/data', famille: 'config', schema: z.strictObject({ type: z.literal(type), ...champs }) });
/** Les écarts entre deux documents, `‹nature› ‹clés›`. */
const ecarts = (a: z.ZodRawShape, b: z.ZodRawShape = {}) =>
  ecartsDeForme([documentDe('a', a), documentDe('b', b)]).map((e) => `${e.nature} ${e.cles.join()}`.trim());
const objet = z.strictObject;

describe('forme unique d’une notion', () => {
  it('aucun document authoré ne porte deux formes d’une notion, ni un nœud qui ne valide rien', () => {
    expect(ecartsDeForme(), 'partager la feuille de `src/data/schemas/grammaire/` au lieu de la réécrire').toEqual([]);
  });

  it('jumelles : mêmes clés, même forme, une feuille réécrite', () => {
    const [min, max] = [z.number(), z.number()];
    expect(ecarts({ x: objet({ min, max }) }, { y: objet({ min: z.number(), max }) })).toEqual(['jumelles min']);
    expect(ecarts({ x: objet({ min, max }) }, { y: objet({ min: min.optional(), max: z.array(max) }) }), 'une enveloppe garde la feuille').toEqual([]);
    expect(ecarts({ x: objet({ min, max }) }, { y: objet({ min: min.int().min(1), max }) }), 'une borne resserre la feuille').toEqual([]);
    expect(ecarts({ x: objet({ min, max }) }, { y: objet({ kind: z.literal('plage'), min: z.number(), max }) }), 'un littéral d’un seul côté').toEqual(['jumelles min']);
    expect(ecarts({ x: objet({ min }) }, { y: objet({ min: z.number() }) }), 'une seule clé sous deux noms ne dit pas une notion').toEqual([]);
    expect(ecarts({ x: objet({ min }) }, { x: objet({ min: z.number() }) }), 'une seule clé sous un même nom').toEqual(['jumelles min']);
  });

  it('homonymes : même nom de champ, une majorité de feuilles communes réécrites', () => {
    const [cout, delai] = [z.number(), z.string()];
    expect(ecarts({ prix: objet({ cout, delai, a: z.number() }) }, { prix: objet({ cout: z.string(), delai: z.number(), b: z.string() }) })).toEqual(['homonymes cout,delai']);
    expect(ecarts({ prix: objet({ cout, delai, a: z.number() }) }, { prix: objet({ cout, delai: z.number(), b: z.string() }) }), 'la moitié des feuilles partagées').toEqual([]);
    expect(ecarts({ prix: objet({ cout, delai, a: z.number() }) }, { tarif: objet({ cout: z.string(), delai: z.number(), b: z.string() }) }), 'deux noms').toEqual([]);
    const partage = objet({ cout, delai, a: z.number() });
    expect(ecarts({ ici: partage, ailleurs: objet({ prix: z.array(partage) }) }, { prix: objet({ cout: z.string(), delai: z.number(), b: z.string() }) }), 'le second nom d’un nœud partagé').toEqual(['homonymes cout,delai']);
  });

  it('une feuille d’id se reconnaît à sa déclaration, une union à son unique branche non littérale', () => {
    const n = z.number();
    expect(ecarts({ x: objet({ qui: idDe('skill'), n }) }, { y: objet({ qui: idDe('skill'), n }) })).toEqual([]);
    expect(ecarts({ x: objet({ qui: ref('skill'), n }) }, { y: objet({ qui: ref('skill'), n }) })).toEqual([]);
    const duree = z.number();
    expect(ecarts({ x: objet({ duree, n }) }, { x: objet({ duree: z.union([duree, z.literal('illimitée')]), n }) })).toEqual([]);
  });

  it('ne se comparent pas : deux alternatives d’une position, deux variantes d’un littéral, deux valeurs qui portent un objet', () => {
    const forme = () => ({ n: z.number(), m: z.number() });
    expect(ecarts({ x: z.union([objet({ ...forme(), a: z.string() }), objet({ ...forme(), b: z.string() })]) })).toEqual([]);
    expect(ecarts({ x: objet({ kind: z.literal('a'), ...forme() }) }, { x: objet({ kind: z.literal('b'), ...forme() }) })).toEqual([]);
    const n = z.number();
    const interieur = () => z.array(objet({ k: z.string() }));
    expect(ecarts({ x: objet({ n, d: interieur() }) }, { y: objet({ n, d: interieur() }) }), 'l’objet intérieur se mesure à son propre nœud').toEqual(['jumelles k']);
  });

  it('un nœud non validant est un écart, à toute profondeur', () => {
    expect(ecarts({ x: objet({ libre: z.unknown() }), y: z.record(z.string(), z.any()) })).toEqual(['nonValidant', 'nonValidant']);
  });
});
