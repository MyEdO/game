/**
 * Schéma de `apparences.json` — registre des racines d'identité et des variantes d'apparence (#2948, #4649), collection à
 * discriminant (patron des documents de `miscast.json`, `rangeesDe`, `src/data/schemas/rangees.ts` ; doctrine
 * `user-direction-fusion-json-par-type`).
 *
 * Une entrée SANS `shape` est une RACINE : elle identifie la forme et fournit son apparence par défaut.
 * Elle peut définir le `maniement`, le `rendu` du coup (#5821) et fixer la forme à la naissance. Le profil et les Atouts de l'objet
 * sont définis dans `trappings.json`. Son `dessin` est la ligne de `garde-robe.json` que montre la figurine (#6442) ; une variante
 * sans `dessin` montre celui de sa racine. Une entrée AVEC `shape` est une VARIANTE de cette racine avec ses
 * étiquettes de naissance. Ses `qualities` sont des Qualités d'ASPECT (`aspect`, `qualities.json`).
 *
 * Le marqueur `shape` (paramètre `espace.marqueurs`) ouvre la sous-liste des variantes : les RACINES
 * sont l'espace privé de ce marqueur, `RACINE_D_APPARENCE` (`grammaire/sousListes.ts`), que visent
 * `shape` ici, `shape`/`formChoices` de `trappings.json`.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import {
  ref,
  refs,
  refTypee,
} from '../../grammaire/ref';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { RACINE_D_APPARENCE } from '../../grammaire/sousListes';
import { enumNomme, maniementSchema } from '../../grammaire/valeurs/enums';

export const file = 'apparences.json';
export const famille = 'entite';

/** Clés d'une VARIANTE : une racine n'en porte aucune. */
const CLES_DE_VARIANTE = ['species', 'classes', 'qualities'] as const;

/** Clés d'une RACINE : une variante suit celles de sa forme. */
const CLES_DE_RACINE = ['maniement', 'rendu', 'formeFixeeALaNaissance'] as const;

const doc = document(
  'apparences',
  famille,
  {
    shape: ref('apparence', undefined, RACINE_D_APPARENCE).optional(),
    species: refs('species').optional(),
    classes: refs('classe').optional(),
    qualities: refs('quality').optional(),
    maniement: maniementSchema.optional(),
    rendu: ref('rendu').optional(),
    formeFixeeALaNaissance: z.literal(true).optional(),
    dessin: refTypee(enumNomme({ arme: 'Arme', bouclier: 'Bouclier' }), { arme: { type: 'gardeRobe', sousListe: 'arme' }, bouclier: { type: 'gardeRobe', sousListe: 'bouclier' } }).optional(),
  },
  {
    shape: { label: 'Forme', hint: 'Racine dont cette entrée est une variante — absente, l’entrée EST une forme et son apparence par défaut' },
    species: { label: 'Espèces', hint: 'Espèces dont un objet de cette forme naît avec cette apparence' },
    classes: { label: 'Classes de carrière', hint: 'Classes de carrière dont un objet de cette forme naît avec cette apparence' },
    qualities: { label: 'Qualités', hint: 'Qualité d’aspect qui fait naître l’objet avec cette apparence' },
    maniement: { label: 'Maniement', hint: 'Animation d’une arme de cette forme' },
    rendu: { label: 'Rendu du coup', hint: 'Rendu visuel et sonore d’une arme de cette forme (`rendus.json`) — absent, celui de son Groupe' },
    formeFixeeALaNaissance: {
      label: 'Forme fixée à la naissance',
      hint: 'Après la création de l’objet, son apparence peut changer au sein de la même forme racine',
    },
    dessin: { label: 'Dessin', hint: 'Le dessin de l’arme ou du bouclier sur la figurine (`garde-robe.json`) ; absent d’une variante, celui de sa forme' },
  },
  {
    codex: {
      exempt: {
        raison:
          'registre des racines d’identité et des variantes d’apparence des objets, édité dans `src/data/apparences.json`',
      },
    },
    edit: { none: 'registre des formes et apparences d’objet, édité dans `src/data/apparences.json`', dataset: 'apparences' },
  },
  {
    espace: { marqueurs: ['shape'] },
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree, (lire) => {
        const estDAspect = lire.catalogue('quality').porteLeMarqueur('aspect');
        return (v, ctx) => {
          const e = v as { id: string; shape?: unknown; qualities?: readonly string[] } & Record<string, unknown>;
          if (e.shape === undefined)
            for (const cle of CLES_DE_VARIANTE)
              if (e[cle] !== undefined)
                ctx.addIssue({
                  code: 'custom',
                  path: [cle],
                  message: `apparences : « ${e.id} » est une racine (sans \`shape\`) — l’étiquette « ${cle} » n’appartient qu’à une variante.`,
                });
          if (e.shape !== undefined)
            for (const cle of CLES_DE_RACINE)
              if (e[cle] !== undefined)
                ctx.addIssue({
                  code: 'custom',
                  path: [cle],
                  message: `apparences : « ${e.id} » est une variante — « ${cle} » n’appartient qu’à sa racine.`,
                });
          for (const q of e.qualities ?? [])
            if (!estDAspect(q))
              ctx.addIssue({
                code: 'custom',
                path: ['qualities'],
                message: `apparences : « ${q} » (${e.id}) n’est pas une Qualité d’aspect (\`aspect\`, \`qualities.json\`).`,
              });
        };
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;

