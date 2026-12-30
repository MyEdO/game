/** LDB 14 l.21-34 ; CRB 036 l.76-113 */
import { z } from 'zod';
import type { PorteurDeDe } from '../../../../engine/tables';
import { document } from '../../grammaire/document';
import { incidentDeTirSchema } from '../../grammaire/incidentDeTir';
import { nommerChamps } from '../../grammaire/meta';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { plageSchema } from '../../grammaire/valeurs/plages';
import { sourceRefSchema } from '../../grammaire/valeurs/source';
import { gameOpSchema } from '../../grammaire/mecanique/opsRecursives';

export const file = 'oups.json';
export const famille = 'config';

/** Effets mécaniques que le moteur sait jouer (`OupsKind` + `misfire`, `src/engine/oups.ts`), NOMMÉS :
 *  les options de l'enum SONT les clés de cette table (#1694). */
const KINDS = {
  selfWound: 'Auto-blessure',
  weaponDamageActLast: 'Arme abîmée + agit en dernier',
  actionPenalty: 'Malus d’Action',
  loseMovement: 'Perte de Mouvement',
  loseAction: 'Perte d’Action',
  trauma: 'Traumatisme',
  hitAlly: 'Touche un allié',
  misfire: 'Incident de Tir',
} as const;

const chargeParDiscriminant = {
  selfWound: ['min', 'max'],
  weaponDamageActLast: ['min', 'max'],
  actionPenalty: ['min', 'max', 'ops'],
  loseMovement: ['min', 'max'],
  loseAction: ['min', 'max'],
  trauma: ['min', 'max', 'ops'],
  hitAlly: ['min', 'max'],
  misfire: [],
} as const satisfies Record<keyof typeof KINDS, readonly string[]>;

/** LDB 14 l.29 ; CRB 036 l.91 */
const requisesParDiscriminant = { ...chargeParDiscriminant, trauma: ['min', 'max'] } as const;

export const rangee = nommerChamps(z.strictObject({
  id: z.string(),
  ...plageSchema.partial().shape,
  kind: enumNomme(KINDS),
  label: z.string(),
  /** LDB 14 l.26 ; CRB 036 l.88, l.91 */
  ops: z.array(gameOpSchema).min(1).optional(),
  source: sourceRefSchema,
}), {
  id: { label: 'identifiant' },
  min: { label: 'Borne basse du dé' },
  max: { label: 'Borne haute du dé' },
  kind: {
    label: 'Effet mécanique',
    hint: 'misfire = Incident de Tir, HORS table (LDB 14 folio 160)',
  },
  label: { label: 'libellé' },
  ops: { label: 'Effets', hint: 'Malus d’Action : ce que subit l’Action du prochain Round ; Traumatisme : la jambe tirée, absents, une Déchirure musculaire (Mineur)' },
  source: { label: 'source' },
});

const doc = document(
  'oups',
  famille,
  { incidentDeTir: incidentDeTirSchema },
  { incidentDeTir: { label: 'Incident de Tir', hint: 'Maladresse d’une arme à poudre, d’ingénierie ou explosive' } },
  {
    // La vue `issuesDIncidentDeTir` : les rangées de la table de l'Incident de Tir du cœur (`tableDIncidentDeTir`), une fiche chacune.
    codex: { vues: ['issuesDIncidentDeTir'] },
    edit: { niche: { categories: { oups: 'entries' } } },
  },
  // LDB 14 l.23-30
  { rangee, deDeTirage: true, espace: { discriminant: 'kind', chargeParDiscriminant, requisesParDiscriminant }, variantes: ['source', 'incidentDeTir', 'die', 'entries'] },
);

export const schema = doc.schema satisfies z.ZodType<PorteurDeDe>;
export const meta = doc.meta;

export const VARIANT_RESOLVED_FIELDS = doc.variantes;

export const exposition = doc.exposition;
export const cles = doc.cles;
