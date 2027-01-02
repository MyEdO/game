import { nommerChamps, nommerNoeud } from '../../grammaire/meta';
/** LDB 18 ; LDB 18 l.61/72 */
import { z } from 'zod';
import { effetCrbSchema, extractionSchema } from '../../grammaire/traumatisme';
import { document } from '../../grammaire/document';
import { passifsDe } from '../../grammaire/mecanique/declarationsRecursives';
import { idDe, ref } from '../../grammaire/ref';
import { SANS_CONVALESCENCE } from '../../grammaire/sousListes';
import { enumNomme, graviteDeFractureSchema } from '../../grammaire/valeurs/enums';
import { difficultySchema } from '../../grammaire/valeurs/difficulte';
import { estObjet } from '../../../../lib/objet.mjs';

/** LDB 18 l.245/249/271/275/279 */
const cumulSchema = nommerChamps(z.strictObject({
  portee: z.enum(['localisation', 'porteur']),
  max: z.number().int().positive().optional(),
  parPalier: nommerChamps(z.strictObject({ taille: z.number(), ops: passifsDe() }), { taille: { label: 'Taille' }, ops: { label: 'Opérations' } }).optional(),
  escalade: nommerChamps(z
    .strictObject({ atLeast: z.number(), versTraumaId: idDe('trauma', SANS_CONVALESCENCE), mode: z.enum(['remplace', 'ajoute']) }), {
    atLeast: { label: 'Minimum' },
    versTraumaId: { label: 'Traumatisme associé' },
    mode: { label: 'Mode' },
  })
    .optional(),
}), {
  portee: { label: 'Portée' },
  max: { label: 'Maximum', hint: 'Le nombre d’organes qui se perdent' },
  parPalier: { label: 'Par palier' },
  escalade: { label: 'Escalade' },
});

/** Prothèse annulatrice d'une séquelle (`LDB 73`, `Trauma.prosthesis`) : `id` de l'objet porté. */
export const protheseSchema = ref('trapping', { cancels: nommerNoeud(enumNomme({ all: 'toute la séquelle', movement: 'le Mouvement', deuxMains: 'l’usage des deux mains' }), { nom: 'Annulations' }), partieDeJambe: nommerNoeud(enumNomme({ pied: 'le pied seul' }).optional(), { nom: 'Partie remplacée' }) });

/** Une fiche à convalescence (`kind`) ne porte aucun `cumul` : l'agrégat d'un cumul l'instancie sans convalescence
 *  (`aggregateCumul` → `traumaById`). LDB 18 l.200, l.245 */
type CumulOuConvalescence = { kind?: undefined } | { kind: string; cumul?: undefined };

export const file = 'traumas.json';
export const famille = 'entite';

const doc = document(
  'traumas',
  famille,
  {
    ops: passifsDe().optional(),
    effetCrb: effetCrbSchema.optional(),
    kind: z.enum(['dechirure', 'fracture']).optional(),
    gravite: graviteDeFractureSchema.optional(),
    /** LDB 18 l.200-210 ; CRB 038 l.222-230 */
    difficulteDeGuerison: difficultySchema.optional(),
    prosthesis: z.array(protheseSchema).optional(),
    cumul: cumulSchema.optional(),
    needsSurgery: z.boolean().optional(),
    soinDeCritique: z.literal(true).optional(),
    extraction: extractionSchema.optional(),
    cosmetic: z.boolean().optional(),
    amputation: z.boolean().optional(),
    passiveKind: z
      .enum(['douleur', 'mobilite', 'structurel', 'sensoriel', 'maladie', 'faim', 'magique', 'etat', 'ivresse', 'intrinseque'])
      .optional(),
  },
  {
    ops: { label: 'Effets passifs' },
    effetCrb: { label: 'Effets en régime de blessures de 5e édition', hint: 'Remplace les passifs de la fiche et de ses paliers' },
    kind: { label: 'Type de séquelle', hint: 'Déchirure ou fracture' },
    gravite: { label: 'Sévérité', hint: 'Mineure ou majeure' },
    difficulteDeGuerison: { label: 'Difficulté de guérison', hint: 'Des Tests d’une fracture : sa réduction, et la fin de sa convalescence' },
    prosthesis: { label: 'Prothèses compatibles', hint: 'Prothèses pouvant annuler tout ou partie de la séquelle' },
    cumul: { label: 'Règle de cumul', hint: 'Comptage/agrégation d’une séquelle qui s’accumule' },
    needsSurgery: { label: 'Nécessite une opération' },
    soinDeCritique: { label: 'Guérie par le soin magique d’une Blessure critique' },
    extraction: { label: 'Extraction', hint: 'Corps étranger qu’une opération retire, sans Blessure critique' },
    cosmetic: { label: 'Cicatrice cosmétique', hint: 'Séquelle post-guérison sans effet mécanique' },
    amputation: { label: 'Est une amputation' },
    passiveKind: {
      label: 'Catégorie de passif',
      hint: 'Nature du passif porté par la séquelle (douleur, mobilité, structurel…)',
    },
  },
  {
    codex: { keys: ['traumas'] },
    edit: { dataset: 'traumas' },
  },
  {
    exiges: ['desc'],
    espace: { marqueurs: ['kind', 'cosmetic'] },
    affinerEntree: (entree) =>
      entree.refine((e): e is CumulOuConvalescence => e.kind === undefined || e.cumul === undefined, {
        path: ['cumul'],
        error: (iss: { input?: unknown }) =>
          `traumas : « ${String(estObjet(iss.input) ? iss.input.id : iss.input)} » a une convalescence (\`kind\`) : « cumul » refusé.`,
      }).refine((e: { kind?: unknown; difficulteDeGuerison?: unknown }) => (e.kind === 'fracture') === (e.difficulteDeGuerison !== undefined), {
        path: ['difficulteDeGuerison'],
        message: 'Une fracture porte la Difficulté de ses Tests, aucune autre séquelle.',
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
