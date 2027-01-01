import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
/** LDB 18 l.53 ; AA 45 l.19, AA 46 l.13 ; CRB 038 l.100-198. */
import { z } from 'zod';
import { META_PROSE, proseAdressable } from '../../grammaire/prose';
import { document } from '../../grammaire/document';
import { couvertureDeclareeDuDe, type TableTiree } from '../../grammaire/couverture-table';
import { suiteDesEntrees } from '../../grammaire/cle-d-espace';
import { cibleEtendueSchema, plageOuverteSchema, critTableSchema } from '../../grammaire/valeurs/plages';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { hitLocationSchema } from '../../grammaire/valeurs/armure';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { modeDeToucheSchema } from '../../grammaire/valeurs/combat';
import { formuleSansTirageSchema } from '../../grammaire/valeurs/formules';
import { tirageSchema } from '../../grammaire/valeurs/des';
import { flowSchema, passifsDe } from '../../grammaire/mecanique/declarationsRecursives';
import { noeudTest } from '../../grammaire/mecanique/tests';
import { idDe, refs } from '../../grammaire/ref';
import { SANS_CONVALESCENCE } from '../../grammaire/sousListes';
import { opsExecutees } from '../../grammaire/mecanique/opsExecutees';



export const file = 'criticals.json';
// Un FICHIER, DOCUMENTS-tables : famille `entite` + charge `options.rangee` (patron `miscast.ts`).
export const famille = 'entite';

/** Le nœud de jet des Blessures critiques : `difficulty` RESSERRÉE (aucune n'est
 *  une épreuve sans Difficulté). Partagé par la rangée et par l'escalade `onNextCritWhileCondition`. */
const noeudCritique = noeudTest(flowSchema, { difficulteRequise: true });


export const critEscalationSchema = nommerChamps(z.strictObject({

  perRound: nommerChamps(z.strictObject({
    versTraumaId: idDe('trauma', SANS_CONVALESCENCE), unites: z.number().optional(),
    aPartirDuRoundSuivant: z.literal(true).optional(), testAuCumul: noeudCritique.optional(),
  }), {
    versTraumaId: { label: 'séquelle résultante' }, unites: { label: 'unités' },
    aPartirDuRoundSuivant: { label: 'à partir du Round suivant' }, testAuCumul: { label: 'Test au franchissement du seuil' },
  }).optional(),
  apresDelai: nommerChamps(z.strictObject({ jours: z.union([formuleSansTirageSchema, tirageSchema]), versTraumaId: idDe('trauma', SANS_CONVALESCENCE) }), { jours: { label: 'jours' }, versTraumaId: { label: 'séquelle résultante' } }).optional(),

  medicalAidGate: nommerChamps(z
    .strictObject({
      label: z.string(),
      disable: passifsDe(),
      membreInutilisable: z.literal('jambe').optional(),
      ...cibleEtendueSchema.shape,
      sansAidePrealable: z.literal(true).optional(),
      recoveryPenalty: opsExecutees(),
    }), {
    label: { label: 'libellé' },
    disable: { label: 'désactivation' },
    membreInutilisable: { label: 'membre inutilisable' },
    ...metaDesChamps(cibleEtendueSchema, { exigees: true }),
    sansAidePrealable: { label: 'réduction possible sans aide préalable' },
    recoveryPenalty: { label: 'pénalité de récupération' },
  })
    .optional(),
  // LDB 18 l.114/118/143/145/148/175 ; AA 46 l.51/78/80/83/105.
  // CRB 038 l.163+166+169+190
  bleedOnReinjury: nommerChamps(z.strictObject({
    amount: z.number(), label: z.string(),
    sur: enumNomme({ blessures: 'Blessures', degats: 'Dégâts avant absorption' }).optional(),
  }), { amount: { label: 'quantité' }, label: { label: 'libellé' }, sur: { label: 'réouverture sur' } }).optional(),
  // LDB 18 l.71 ; AA 46 l.29.
  onRepeat: nommerChamps(z
    .strictObject({
      traumas: refs('trauma').optional(),
      ops: opsExecutees().optional(),
    }), { traumas: { label: 'séquelles' }, ops: { label: 'opérations' } })
    .optional(),
  // LDB 18 l.74.
  onNextCritWhileCondition: nommerChamps(z
    .strictObject({
      label: z.string(),
      localisation: hitLocationSchema.optional(),
      whileCondition: idDe('etat'),
      test: noeudCritique,
    }), {
    label: { label: 'libellé' },
    localisation: { label: 'localisation' },
    whileCondition: { label: 'pendant l’État' },
    test: { label: 'Test' },
  })
    .optional(),
  // LDB 18 l.302.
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

/** LDB 18, AA 42-46 et CRB 038 l.100-198. La rangée adresse sa prose ou porte le texte historique. */
export const rangee = nommerChamps(proseAdressable(z.strictObject({
  ...plageOuverteSchema.shape,
  id: z.string(),
  label: z.string(),
  // CRB 038 l.160
  membreAleatoire: z.literal('bras').optional(),
  // CRB 021 l.191
  modeDeTouche: modeDeToucheSchema.optional(),
  ops: opsExecutees().optional(),
  test: noeudCritique.optional(),
  lethal: z.boolean().optional(),
  amputation: nommerChamps(z.strictObject({
    flow: flowSchema,
    // LDB 18 l.171 ; AA 46 l.101.
    timing: z.literal('postEncounter').optional(),
  }), {
    flow: { label: 'déroulement' },
    timing: { label: 'moment' },
  }).optional(),
  traumas: refs('trauma').optional(),
  escalation: critEscalationSchema.optional(),
  // Note MAISON (#195) : trace éditable d'une valeur mécanique absente littéralement du texte RAW (règle stricte 7).
  maison: maisonSchema.optional(),
  source: sourceRefSchema,
}), { type: 'criticals', exigeProse: true }), {
  ...metaDesChamps(plageOuverteSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  membreAleatoire: { label: 'Membre tiré pour les effets immédiats' },
  modeDeTouche: { label: 'Mode de touche', hint: 'Mode dont la touche inflige cette rangée sans tirer le tableau' },
  ops: { label: 'opérations' },
  test: { label: 'Test' },
  lethal: { label: 'mortel' },
  amputation: { label: 'amputation' },
  traumas: { label: 'séquelles' },
  escalation: { label: 'aggravation' },
  maison: { label: 'arbitrage maison' },
  ...META_PROSE,
  source: { label: 'source' },
});

/** Catégorie Codex de chaque document-table → son id, dans l'ordre de la donnée (LDB, Aux Armes puis CRB). */
const CATEGORIES = {
  criticalsTete: 'criticals-ldb-tete', criticalsBras: 'criticals-ldb-bras', criticalsCorps: 'criticals-ldb-corps', criticalsJambe: 'criticals-ldb-jambe',
  aaCriticalsTete: 'criticals-aa-tete', aaCriticalsBras: 'criticals-aa-bras', aaCriticalsCorps: 'criticals-aa-corps', aaCriticalsJambe: 'criticals-aa-jambe',
  crbCriticalsTete: 'criticals-crb-tete', crbCriticalsBras: 'criticals-crb-bras', crbCriticalsCorps: 'criticals-crb-corps', crbCriticalsJambe: 'criticals-crb-jambe',
} as const;

const jeux = enumNomme({ ldb: 'Livre de base 4e', aa: 'Aux Armes', crb: 'Livre de base 5e' });
type Table = Omit<TableTiree, 'entries'> & { jeu: z.output<typeof jeux>; entries: readonly z.output<typeof rangee>[] };

// LDB 18 l.80+126+153+183 ; AA 46 l.38+63+88+113 ; CRB 038 l.123+148+173+198.
const verifierLePlafond = couvertureDeclareeDuDe<Table>(file, (table) => table.jeu === 'ldb' ? 'fermee' : 'ouverte', 'borne-haute');

const doc = document(
  'criticals',
  famille,
  {
    /** LDB 18 ; AA 42-46 ; CRB 038. */
    jeu: jeux,
    /** LDB 76 l.21. */
    localisation: critTableSchema,
  },
  {
    jeu: { label: 'Système de règles', hint: 'ldb = Traumatisme (LDB 18) ; aa = approche alternative (AA 42-46) ; crb = Livre de base 5e (CRB 038)' },
    localisation: { label: 'Localisation', hint: 'Famille de Localisation couverte par ce tableau' },
  },
  {
    edit: {
      niche: {
        categories: Object.fromEntries(Object.entries(CATEGORIES).map(([categorie, id]) => [categorie, suiteDesEntrees(id)])),
      },
    },
  },
  // LDB 18 l.53 ; AA 45 l.11 ; CRB 038 l.45.
  {
    rangee,
    deDeTirage: true,
    // CRB 038 l.104-123+129-148+154-173+179-198. « or less » et « or more » ouvrent les deux bouts.
    affinerEntree: (entree) => verifierLePlafond(entree).superRefine((v, ctx) => {
      const table = v as Table;
      if (table.jeu === 'crb') {
        const ecarts = ecartsDeCouverture(table.entries, 'ouverte', 'ouverte', (r) => `la rangée « ${r.id} »`);
        for (const message of ecarts) ctx.addIssue({ code: 'custom', path: ['entries'], message });
      }
      table.entries.forEach((r, i) => {
        if (table.jeu !== 'crb') {
          if (r.min === null) ctx.addIssue({ code: 'custom', path: ['entries', i, 'min'], message: 'borne basse requise au Livre de base 4e et dans Aux Armes.' });
          return;
        }
        const fragments = r.descRef?.parts;
        if (fragments?.length !== 1 || fragments[0].kind !== 'cellule') {
          ctx.addIssue({ code: 'custom', path: ['entries', i, 'descRef'], message: 'le texte de la Blessure critique doit adresser une cellule de la table.' });
        }
      });
    }),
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
