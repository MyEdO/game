/**
 * Schéma de `planDeBestiaire.json` (#2993) — LE plan de bestiaire du design de #2972 (révision 5, « une base par
 * corps, pas par plan ») : par espèce de rendu, la base humanoïde à une race de rendu (`race`), un corps d'un
 * générateur (`corps`, sa `famille`), ou ni l'un ni l'autre et le motif de son omission (`omis`) ; et l'échelle d'art de qui
 * porte un corps (`echelle`) ; et, champ de RÈGLE, la table de Localisation de l'espèce (`localisations`, #5414), à sa
 * provenance. Il fait le domaine des espèces d'apparence (`especeDApparenceSchema`, `grammaire/valeurs.ts`). Une race
 * employée comme base humanoïde a sa tête dans la garde-robe.
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { affinerAvecCatalogues, ref } from '../grammaire/ref';
import { enumNomme } from '../grammaire/valeurs';
import type { FormeDePersonnage } from '../../../engine/types';

export const file = 'planDeBestiaire.json';
export const famille = 'entite';

/** Les familles de générateur de corps, une par ticket de générateur (#2973 à #2985). */
export const familleDeCorpsSchema = enumNomme({
  quadrupede: 'Quadrupède',
  'quadrupede-aile': 'Quadrupède ailé',
  oiseau: 'Oiseau',
  'sans-jambes': 'Sans jambes',
  theropode: 'Théropode',
  'arthropode-a-pinces': 'Arthropode à pinces',
  'sans-membres': 'Sans membres',
  amorphe: 'Amorphe',
  arachnide: 'Arachnide',
  poisson: 'Poisson',
  unique: 'Unique',
  cephalopode: 'Céphalopode',
  squig: 'Squig',
});

/** La table de Localisation d'une espèce. LDB 76 l.15-29 */
export const localisationsSchema = enumNomme({
  humanoide: 'Humanoïde',
  quadrupede: 'Quadrupède',
  oiseau: 'Oiseau',
  serpent: 'Serpent',
  araignee: 'Araignée',
} as const satisfies Readonly<Record<FormeDePersonnage, string>>);

const doc = document(
  'planDeBestiaire',
  famille,
  {
    race: ref('raceAppearance').optional(),
    corps: z.string().min(1).optional(),
    famille: familleDeCorpsSchema.optional(),
    omis: z.string().min(1).optional(),
    echelle: z.number().positive().optional(),
    localisations: localisationsSchema,
  },
  {
    race: { label: 'Race de rendu', hint: 'L’espèce porte la base humanoïde, à cette race de rendu' },
    corps: { label: 'Corps', hint: 'Le corps qu’un générateur construit pour l’espèce', texte: { regime: 'technique' } },
    famille: { label: 'Générateur', hint: 'La famille de générateur qui construit ce corps' },
    omis: { label: 'Omise', hint: 'L’espèce n’a aucun corps : le motif', texte: { regime: 'technique' } },
    echelle: { label: 'Échelle d’art', hint: 'Facteur d’échelle du corps de l’espèce, à Taille égale' },
    localisations: { label: 'Localisations', hint: 'La table de Localisation de l’espèce (LDB 76 l.15-29), à sa provenance : `source` ou `maison`' },
  },
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison: 'plan d’art des corps 3D, et la table de Localisation de chaque espèce — aucune catégorie du Codex ne l’expose, il s’édite au fichier `src/data/planDeBestiaire.json`',
      },
    },
    edit: { none: 'plan d’art, édité au fichier `src/data/planDeBestiaire.json` — aucun écran ne l’écrit', dataset: 'planDeBestiaire' },
  },
  {
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree.superRefine((v, ctx) => {
        const { id, race, corps, famille: generateur, omis, echelle, source, maison } = v as { id: string; race?: unknown; corps?: unknown; famille?: unknown; omis?: unknown; echelle?: unknown; source?: unknown; maison?: unknown };
        if (source === undefined && maison === undefined) ctx.addIssue({ code: 'custom', path: ['maison'], message: `plan de bestiaire : ${id} déclare sa table de Localisation sans provenance — \`source\` (le folio) ou \`maison\` (la raison de son classement).` });
        if ((corps === undefined) !== (generateur === undefined)) ctx.addIssue({ code: 'custom', path: ['famille'], message: 'plan de bestiaire : un `corps` nomme sa `famille` de générateur, et seul un corps en a une.' });
        if ([race, corps, omis].filter((x) => x !== undefined).length !== 1) ctx.addIssue({ code: 'custom', message: 'plan de bestiaire : une espèce porte exactement un de `race`, `corps` ou `omis`.' });
        const porte = omis === undefined;
        if (porte !== (echelle !== undefined)) ctx.addIssue({ code: 'custom', path: ['echelle'], message: 'plan de bestiaire : une espèce qui porte un corps a son `echelle`, une espèce omise n’en a aucune.' });
      }), (lire) => {
        const { refus } = lire.catalogue('gardeRobe');
        return (v, ctx) => {
          const { race } = v as { race?: { id: string } };
          if (race && refus(race.id, 'tete'))
            ctx.addIssue({ code: 'custom', path: ['race'], message: `plan de bestiaire : aucune tête dans la garde-robe pour la race de rendu « ${race.id} ».` });
        };
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
