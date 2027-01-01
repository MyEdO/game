import { nommerChamps, metaDesChamps } from '../meta';
import type { MetaDesChamps } from '../meta';
import { tableTotale } from '../../../../lib/tableTotale';
import { z } from 'zod';
import { idDe } from '../ref';
import { marquerProduit } from '../interne/produits';
import { coeurSchema, enumNomme } from './enums';

/**
 * Valeur d'une règle optionnelle du registre `OPTIONAL_RULES` (`src/engine/policy.ts`) SANS sa règle, dont
 * `RuleValue` dérive ; la valeur d'UNE règle, que rend `rule(id)`, est `ValeurDeRegle[id]` (`_ids.generated.ts`).
 */
export const ruleValueSchema = z.union([z.boolean(), z.number(), z.string()]);

/** Garde d'une variante RÉGLÉE : le cœur de règles de la partie (`coeurSchema`), la règle optionnelle visée
 *  (`OPTIONAL_RULES`, `src/engine/policy.ts`) et sa valeur attendue (`equals`, défaut `true`), et la règle qui, activée,
 *  l'emporte sur celle-là (`sauf`) ; chaque champ présent est
 *  une condition, et la garde en porte au moins une. #563 #1816 */
export const variantWhenSchema = nommerChamps(z.strictObject({
  coeur: coeurSchema.optional(),
  blessures: enumNomme({ coeur: 'Livre de base du cœur', aa: 'Aux Armes' }).optional(),
  rule: idDe('regleOptionnelle').optional(),
  equals: ruleValueSchema.optional(),
  sauf: idDe('regleOptionnelle').optional(),
}).superRefine((w, ctx) => {
  if (w.coeur === undefined && w.rule === undefined && w.blessures === undefined) ctx.addIssue({ code: 'custom', message: 'condition vide : nommer un cœur (`coeur`), un régime (`blessures`) ou une règle (`rule`)' });
  if (w.sauf !== undefined && w.rule === undefined) ctx.addIssue({ code: 'custom', path: ['sauf'], message: '`sauf` sans `rule` : la règle qui l’emporte nomme celle qu’elle écarte' });
  if (w.equals !== undefined && w.rule === undefined) ctx.addIssue({ code: 'custom', path: ['equals'], message: '`equals` sans `rule` : la valeur attendue nomme sa règle' });
}), { coeur: { label: 'cœur' }, blessures: { label: 'règles de blessures en vigueur' }, rule: { label: "règle" }, equals: { label: "égalité" }, sauf: { label: 'sauf sous la règle' } });

/**
 * Fabrique de VARIANTE d'un dataset (#563/#564, #1816). Une variante est un PATCH PARTIEL de l'entrée, TYPÉ PAR SON
 * DATASET et RESTREINT à la liste blanche `resolved` des champs qu'il admet ; `document()` la compose depuis l'option
 * `variantes` d'un def (`grammaire/document.ts`). Chaque lecteur lit l'entrée EFFECTIVE du catalogue composé
 * (`entreeDe`, `composer`), jamais la fiche de base : un champ admis lu sur la fiche de base ferait diverger
 * l'affichage et le moteur.
 *
 * Sémantique de fusion : REPLACE par champ DÉCLARÉ, au premier niveau (`entreeEffective`, `src/engine/variantes.ts`) :
 * un champ absent de la variante est hérité de l'entrée de base, un champ présent remplace celui de base EN ENTIER (le
 * livre republie l'entrée entière). `desc`/`source` d'une variante portent la règle stricte 5 (verbatim + folio) comme
 * l'ancre ; `folioIntegrity.mjs` les découvre à toute profondeur (#563).
 *
 * `null` retire de l'entrée effective un champ FACULTATIF ; un champ que l'entrée exige le refuse, nullable ou non : sa
 * valeur de base ne disparaît pas sous une édition (#7362), sauf un nullable que `nullables` nomme (`titre`, SWC 06).
 *
 * `exigees` : les champs qu'une variante COMPLÈTE déclare tous, `null` disant le champ absent de l'entrée effective ;
 * une variante qui en omet un ne se charge pas (#6165). `nullables` : les champs qu'elle PEUT déclarer `null` sans les
 * devoir (`maison` d'une variante complète : l'entrée exige sa redéclaration quand la base le porte, #7047).
 */
export function variantOf<T extends z.ZodRawShape, K extends Extract<keyof T, string>>(
  entrySchema: z.ZodObject<T>,
  resolved: readonly K[],
  exigees: readonly K[] = [],
  nullables: readonly K[] = [],
) {
  const obliges = nullables.filter((cle) => ![z.ZodOptional, z.ZodNullable].some((facultatif) => (entrySchema.shape[cle] as unknown) instanceof facultatif));
  if (obliges.length) throw new Error(`variantOf : ${obliges.join(', ')} ne se retire pas, l'entrée l'exige.`);
  const retirables = new Set<string>([...exigees, ...nullables]);
  const mask = tableTotale(resolved, () => true);
  const noms = metaDesChamps(entrySchema, { exigees: true });
  const final = marquerProduit(
    (entrySchema.pick(mask as Parameters<typeof entrySchema.pick>[0]) as unknown as z.ZodObject<Pick<T, K>>).partial()
      .extend(tableTotale(resolved, (cle) => {
        const champ = entrySchema.shape[cle] as unknown as z.ZodType;
        if (!(champ instanceof z.ZodOptional)) return (champ instanceof z.ZodNullable && !nullables.includes(cle) ? champ.unwrap() as z.ZodType : champ).optional();
        const valeur = champ.unwrap() as z.ZodType;
        return (retirables.has(cle) ? valeur.nullable() : valeur).optional();
      }))
      .extend({ when: variantWhenSchema })
      .superRefine((v, ctx) => {
        const manquantes = exigees.filter((cle) => !(cle in v));
        if (manquantes.length) ctx.addIssue({ code: 'custom', message: `variante incomplète : déclare ${manquantes.join(', ')} (\`null\` : absent)` });
      }),
    'variantOf',
    'variante',
    tableTotale(resolved, (cle) => entrySchema.shape[cle]),
  );
  return nommerChamps(final, {
    ...tableTotale(resolved, cle => noms[cle]),
    when: { label: 'condition' },
  } as MetaDesChamps<typeof final.shape>);
}

/**
 * Recette de détail de surface (`DetailRecipe`, `src/data/schemas/materials.types.ts`) — portée par le champ
 * optionnel `detail` de 2 datasets d'apparence (`terrains.json` et `structureAppearance.json`). Reflet
 * STRICT de l'interface TS (mêmes sous-objets/champs requis).
 */
export const detailRecipeSchema = nommerChamps(z.strictObject({
  courses: nommerChamps(z
    .strictObject({
      hauteurM: z.number(),
      joint: z.string(),
      jointW: z.number(),
      stagger: z.number().optional(),
      blockWM: z.tuple([z.number(), z.number()]).optional(),
      edgeWobble: z.number().optional(),
      paletteVar: z.number().optional(),
    }), { hauteurM: { label: "hauteur en mètres" }, joint: { label: "joint" }, jointW: { label: "largeur du joint" }, stagger: { label: "décalage des rangs" }, blockWM: { label: "largeur de bloc en mètres" }, edgeWobble: { label: "irrégularité des arêtes" }, paletteVar: { label: "variation de palette" } })
    .optional(),
  timber: nommerChamps(z
    .strictObject({
      postEveryM: z.number(),
      braces: z.enum(['X', 'V']).optional(),
      largeurM: z.number(),
      couleur: z.string(),
    }), { postEveryM: { label: "espacement des poteaux" }, braces: { label: "consoles" }, largeurM: { label: "largeur en mètres" }, couleur: { label: "couleur" } })
    .optional(),
  tintVar: z.number().optional(),
}), { courses: { label: "rangs" }, timber: { label: "charpente" }, tintVar: { label: "variation de teinte" } });
