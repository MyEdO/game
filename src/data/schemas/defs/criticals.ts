import { nommerChamps, metaDesChamps } from '../grammaire/meta';
/** LDB 18 ; AA 07 ; LDB 18 l.53 ; AA 07 l.40 ; AA 07 l.79. */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { couvertureDeclareeDuDe, type TableTiree } from '../grammaire/couverture-table';
import { suiteDesEntrees } from '../grammaire/cle-d-espace';
import {
  cibleEtendueSchema,
  enumNomme,
  hitLocationSchema,
  maisonSchema,
  plageOuverteSchema,
  sourceRefSchema,
  formulaSchema,
} from '../grammaire/valeurs';
import { executeesDe, flowSchema, noeudTest, passifsDe } from '../grammaire/mecanique';
import { idDe, refs } from '../grammaire/ref';
import { SANS_CONVALESCENCE } from '../grammaire/sousListes';


export const critTableSchema = enumNomme({ tete: 'Tête', bras: 'Bras', corps: 'Corps', jambe: 'Jambe' });

export const file = 'criticals.json';
// Un FICHIER, 8 DOCUMENTS-tables : famille `entite` + charge `options.rangee` (patron `miscast.ts`).
export const famille = 'entite';

/** Le nœud de jet des Blessures critiques : `difficulty` RESSERRÉE (39/39 la portent, aucune n'est
 *  une épreuve sans Difficulté). Partagé par la rangée et par l'escalade `onNextCritWhileCondition`. */
const noeudCritique = noeudTest(flowSchema, { difficulteRequise: true });


export const critEscalationSchema = nommerChamps(z.strictObject({

  perRound: nommerChamps(z.strictObject({ versTraumaId: idDe('trauma', SANS_CONVALESCENCE), unites: z.number().optional() }), { versTraumaId: { label: 'séquelle résultante' }, unites: { label: 'unités' } }).optional(),
  apresDelai: nommerChamps(z.strictObject({ jours: formulaSchema, versTraumaId: idDe('trauma', SANS_CONVALESCENCE) }), { jours: { label: 'jours' }, versTraumaId: { label: 'séquelle résultante' } }).optional(),

  medicalAidGate: nommerChamps(z
    .strictObject({
      label: z.string(),
      disable: passifsDe(),
      ...cibleEtendueSchema.shape,
      recoveryPenalty: executeesDe(),
    }), {
    label: { label: 'libellé' },
    disable: { label: 'désactivation' },
    ...metaDesChamps(cibleEtendueSchema, { exigees: true }),
    recoveryPenalty: { label: 'pénalité de récupération' },
  })
    .optional(),
  // LDB 18 l.101/118/143/145/148/175 ; AA 07 l.119/147/149/152/175.
  bleedOnReinjury: nommerChamps(z.strictObject({ amount: z.number(), label: z.string() }), { amount: { label: 'quantité' }, label: { label: 'libellé' } }).optional(),
  // LDB 18 l.71 ; AA 07 l.96.
  onRepeat: nommerChamps(z
    .strictObject({
      traumas: refs('trauma').optional(),
      ops: executeesDe().optional(),
    }), { traumas: { label: 'séquelles' }, ops: { label: 'opérations' } })
    .optional(),
  // LDB 18 l.74.
  onNextCritWhileCondition: nommerChamps(z
    .strictObject({
      label: z.string(),
      location: hitLocationSchema.optional(),
      whileCondition: idDe('etat'),
      test: noeudCritique,
    }), {
    label: { label: 'libellé' },
    location: { label: 'localisation' },
    whileCondition: { label: 'pendant l’État' },
    test: { label: 'Test' },
  })
    .optional(),
  // LDB 18 l.304.
  onHealGrant: nommerChamps(z.strictObject({ scar: idDe('trauma', SANS_CONVALESCENCE), whenClear: refs('etat') }), { scar: { label: 'cicatrice' }, whenClear: { label: 'États à retirer' } }).optional(),
}), {
  perRound: { label: 'par Round' },
  apresDelai: { label: 'après un délai' },
  medicalAidGate: { label: 'aide médicale requise' },
  bleedOnReinjury: { label: 'hémorragie sur nouvelle blessure' },
  onRepeat: { label: 'nouvelle occurrence' },
  onNextCritWhileCondition: { label: 'prochain critique pendant l’État' },
  onHealGrant: { label: 'octroi après guérison' },
});

const rangeeAPlat = z.strictObject({
  ...plageOuverteSchema.shape,
  id: z.string(),
  label: z.string(),
  ops: executeesDe().optional(),
  test: noeudCritique.optional(),
  lethal: z.boolean().optional(),
  amputation: nommerChamps(z.strictObject({
    flow: flowSchema,
    // LDB 18 l.171 ; AA 07 l.171.
    timing: z.literal('postEncounter').optional(),
  }), {
    flow: { label: 'déroulement' },
    timing: { label: 'moment' },
  }).optional(),
  traumas: refs('trauma').optional(),
  escalation: critEscalationSchema.optional(),
  // Note MAISON (#195) : trace éditable d'une valeur mécanique absente littéralement du texte RAW (règle stricte 7).
  maison: maisonSchema.optional(),
  desc: z.string(),
  source: sourceRefSchema,
});
type RangeeAPlat = z.output<typeof rangeeAPlat>;

/** Une Blessure critique, à sa bande du dé : seule sa borne HAUTE s'ouvre (AA 07 l.105, l.131, l.157, l.183). */
export const rangee = nommerChamps(rangeeAPlat.refine((r): r is RangeeAPlat & { min: number } => r.min !== null, {
  path: ['min'],
  error: 'borne basse requise : seule la borne haute d’une table de Critiques s’ouvre.',
}), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  ops: { label: 'opérations' },
  test: { label: 'Test' },
  lethal: { label: 'mortel' },
  amputation: { label: 'amputation' },
  traumas: { label: 'séquelles' },
  escalation: { label: 'aggravation' },
  maison: { label: 'arbitrage maison' },
  desc: { label: 'texte' },
  source: { label: 'source' },
});

/** Catégorie Codex de chaque document-table → son id, dans l'ordre de la donnée (LDB puis Aux Armes). */
const CATEGORIES = {
  criticalsTete: 'criticals-ldb-tete', criticalsBras: 'criticals-ldb-bras', criticalsCorps: 'criticals-ldb-corps', criticalsJambe: 'criticals-ldb-jambe',
  aaCriticalsTete: 'criticals-aa-tete', aaCriticalsBras: 'criticals-aa-bras', aaCriticalsCorps: 'criticals-aa-corps', aaCriticalsJambe: 'criticals-aa-jambe',
} as const;

const doc = document(
  'criticals',
  famille,
  {
    /** LDB 18 ; AA 07. */
    jeu: z.enum(['ldb', 'aa']),
    /** LDB 76 l.21. */
    localisation: critTableSchema,
  },
  {
    jeu: { label: 'Système de règles', hint: 'ldb = Traumatisme (LDB 18) ; aa = approche alternative (AA 07)' },
    localisation: { label: 'Localisation', hint: 'Famille de Localisation couverte par ce tableau' },
  },
  {
    edit: {
      niche: {
        categories: Object.fromEntries(Object.entries(CATEGORIES).map(([categorie, id]) => [categorie, suiteDesEntrees(id)])),
      },
    },
  },
  // LDB 18 l.53 ; AA 07 l.32.
  {
    rangee,
    deDeTirage: true,
    // LDB 18 l.83, l.126, l.153, l.183 ; AA 07 l.105, l.131, l.157, l.183.
    affinerEntree: couvertureDeclareeDuDe<TableTiree & { jeu: 'aa' | 'ldb' }>(
      file, (table) => table.jeu === 'aa' ? 'ouverte' : 'fermee', 'borne-haute',
    ),
    // (`jeu`, `localisation`) est l'identité de recherche d'un document (`critiqueDoc`, `src/data/criticals.ts`) :
    // un couple, un document.
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        const vus = new Map<string, string>();
        (v as readonly { id: string; jeu: string; localisation: string }[]).forEach((d, i) => {
          const cle = `${d.jeu}/${d.localisation}`;
          const premier = vus.get(cle);
          if (premier === undefined) vus.set(cle, d.id);
          else ctx.addIssue({ code: 'custom', path: [i, 'localisation'], message: `criticals.json : « ${premier} » et « ${d.id} » portent le même couple (jeu, localisation) « ${cle} ».` });
        });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
