/** LDB 05 ; LDB 06 l.278-383, l.389-452 ; NADJ 51 l.63-72, l.80-112 ; ADE II 08 l.177-281 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { nommerChamps } from '../../grammaire/meta';
import {
  adaptationDeCarriereSchema,
  echangesDeRaceSchema,
  jetDeRaceSchema,
  suffixesPatronymiquesSchema,
  tableauDeCouleurSchema,
  tableauDesYeuxSchema,
  type AdaptationDeCarriere,
  type TableauDeCouleurDeRace,
} from '../../grammaire/documentDeRace';
import { presentationDuChoixSchema } from '../../grammaire/presentation';
import { ref } from '../../grammaire/ref';
import { raffinementDeCatalogue } from '../../grammaire/raffinement';
import { ecartsDuDeDeLaTable } from '../../grammaire/valeurs/plages';
import { file as fichierDesYeux } from './eyes';
import { file as fichierDesCheveux } from './hairs';
import { memeJsonCanonique } from '../../../../lib/jsonCanonique.mjs';

export const file = 'races.json';
export const famille = 'entite';

const composantesDePrenoms = z.array(z.string().regex(/^\S+$/, 'La composante doit former un seul mot.')).min(1);

/** Le document de chaque tableau de couleur, qui porte son dé. LDB 06 l.428, l.442 */
export const FICHIER_DU_TABLEAU = { yeux: fichierDesYeux, cheveux: fichierDesCheveux } as const;
const TABLEAUX_DE_COULEUR = Object.keys(FICHIER_DU_TABLEAU) as (keyof typeof FICHIER_DU_TABLEAU)[];

/** Chaque tableau de couleur d'une race couvre le dé de son tableau. */
const verifierLesTableauxDeCouleur = raffinementDeCatalogue((lire) => {
  const cat = lire.catalogueLu(fichierDesYeux, fichierDesCheveux);
  return (v, ctx) => {
    for (const [i, race] of (v as ({ id: string } & Record<(typeof TABLEAUX_DE_COULEUR)[number], TableauDeCouleurDeRace>)[]).entries()) {
      for (const champ of TABLEAUX_DE_COULEUR) {
        const fichier = FICHIER_DU_TABLEAU[champ];
        const tableau = cat()[fichier];
        if (!tableau) continue;
        const ecarts = ecartsDuDeDeLaTable(tableau.tirage, race[champ].entries, (r) => `la rangée « ${r.id} »`);
        if (ecarts.length) {
          ctx.addIssue({ code: 'custom', path: [i, champ, 'entries'], message: `${file} › ${race.id} › ${champ} : les rangées ne couvrent pas le dé de ${fichier} d'un seul tenant — ${ecarts.join(' ; ')}.` });
        }
      }
    }
  };
});

/** Chaque emplacement qu'une adaptation remplace est porté par chaque Niveau qu'elle vise. */
const verifierLesAdaptations = raffinementDeCatalogue((lire) => {
  const cat = lire.catalogueLu('careerLevels.json');
  return (v, ctx) => {
    const niveaux = new Map((cat()['careerLevels.json'] ?? []).map((n) => [n.id, n]));
    for (const [i, race] of (v as { id: string; adaptations?: AdaptationDeCarriere[] }[]).entries())
      for (const [j, { lignes }] of (race.adaptations ?? []).entries())
        for (const [k, ligne] of lignes.entries())
          for (const id of ligne.niveaux ?? niveaux.keys())
            for (const champ of ['skills', 'talents', 'trappings'] as const)
              for (const { de } of ligne[champ] ?? [])
                if (niveaux.has(id) && !niveaux.get(id)![champ].some((ref) => memeJsonCanonique(ref, de)))
                  ctx.addIssue({ code: 'custom', path: [i, 'adaptations', j, 'lignes', k, champ], message: `${file} › ${race.id} : « ${id} » n'a pas ${JSON.stringify(de)} à remplacer.` });
  };
});

/** LDB 06 l.280-391 ; NADJ 51 l.57, l.80, l.112 ; ADE II 08 l.177, l.214, l.226 */
const aidesSchema = nommerChamps(z.strictObject({
  nom: z.string().min(1).optional(),
  age: z.string().min(1).optional(),
  taille: z.string().min(1).optional(),
}), { nom: { label: 'nom' }, age: { label: 'âge' }, taille: { label: 'taille' } });

const champs = {
  individu: z.string().min(1),
  groupe: z.string().min(1),
  /** Ce que montre l'écran où un joueur la choisit (`presentationDuChoix`, `src/hote/presentation.ts`). MyEdO/game#6587 */
  presentation: presentationDuChoixSchema.optional(),
  maleFirstNames: z.array(z.string()),
  femaleFirstNames: z.array(z.string()),
  lastNames: z.array(z.string()),
  firstNamePrefixes: composantesDePrenoms.optional(),
  /** LDB 06 l.344-359 ; TOS 41 l.9-13 */
  firstNameMiddles: composantesDePrenoms.optional(),
  firstNameSuffixes: composantesDePrenoms.optional(),
  /** TOS 41 l.17-28 */
  lastNamePrefixes: composantesDePrenoms.optional(),
  lastNameEndings: composantesDePrenoms.optional(),
  lastNameSuffixes: suffixesPatronymiquesSchema.optional(),
  /** LDB 06 l.325-329 ; GMI 01 l.3-26 */
  clanNames: z.array(z.string().min(1)).min(1).optional(),
  /** ADE II 08 l.226 */
  nomDEmprunt: ref('race').optional(),
  age: jetDeRaceSchema,
  taille: jetDeRaceSchema,
  yeux: tableauDesYeuxSchema,
  cheveux: tableauDeCouleurSchema,
  echanges: echangesDeRaceSchema.optional(),
  adaptations: z.array(adaptationDeCarriereSchema).min(1).optional(),
  aides: aidesSchema.optional(),
};

const doc = document(
  'races',
  famille,
  champs,
  {
    individu: { label: 'Libellé de l’individu', hint: 'Nom singulier d’un individu de cette race', texte: { regime: 'designation' } },
    groupe: { label: 'Libellé du groupe', hint: 'Nom pluriel de la race, sous lequel ses espèces se regroupent', texte: { regime: 'designation' } },
    presentation: { label: 'Présentation au choix', hint: 'Ce que montre l’écran où le joueur la choisit : sa gravure, son propos, ses figures' },
    maleFirstNames: { label: 'Prénoms masculins', hint: 'Prénoms masculins tirés à la création pour cette race' },
    femaleFirstNames: { label: 'Prénoms féminins', hint: 'Prénoms féminins tirés à la création pour cette race' },
    lastNames: {
      label: 'Noms de famille',
      hint: 'Noms de famille tirés à la création (hors patronymes nains et noms ogres traditionnels)',
    },
    firstNamePrefixes: { label: 'Racines de prénoms' },
    firstNameMiddles: { label: 'Composantes médianes de prénoms', hint: 'Composante facultative entre la racine et la terminaison : un prénom sur deux la porte' },
    firstNameSuffixes: { label: 'Terminaisons de prénoms' },
    lastNamePrefixes: { label: 'Racines de noms', hint: 'Première moitié du nom qui suit un prénom composé' },
    lastNameEndings: { label: 'Terminaisons de noms', hint: 'Seconde moitié du nom qui suit un prénom composé' },
    lastNameSuffixes: {
      label: 'Suffixes patronymiques',
      hint: "Suffixes sexués accolés au prénom d'un parent quand la race n'a pas de nom de famille (LDB 06 l.311-317)",
    },
    clanNames: { label: 'Noms de clan', hint: 'Tirés à la création, à la suite du nom' },
    nomDEmprunt: { label: 'Nom d’emprunt', hint: 'Race dont la banque de noms s’offre aussi à cette race' },
    age: { label: 'Jet d’Âge', hint: 'Dés de l’Âge de départ de cette race' },
    taille: { label: 'Jet de Taille', hint: 'Dés de la Taille de départ de cette race, en cm' },
    yeux: { label: 'Couleur des yeux', hint: 'Tableau de couleur des yeux de cette race' },
    echanges: { label: 'Échanges de dotations', hint: 'Dotations et Compétences d’armes de carrière que cette race peut échanger' },
    adaptations: { label: 'Adaptations de Carrières', hint: 'Niveaux de Carrière que des origines de cette race adaptent' },
    aides: { label: 'Textes d’aide', hint: 'Aides affichées à la création pour cette race : Nom, Âge, Taille' },
    cheveux: { label: 'Couleur des cheveux', hint: 'Tableau de couleur des cheveux de cette race' },
  },
  {
    codex: { keys: ['races'] },
    edit: { dataset: 'races' },
  },
  // Un document de race porte la provenance de ses listes de noms : la référence au livre ou la raison maison.
  {
    provenanceExclusive: true,
    affinerEntree: (entree) => entree.superRefine((valeur, ctx) => {
      const pool = valeur as z.output<z.ZodObject<typeof champs>>;
      const { firstNamePrefixes, firstNameMiddles, firstNameSuffixes, lastNamePrefixes, lastNameEndings } = pool;
      if (!lastNamePrefixes !== !lastNameEndings) {
        ctx.addIssue({ code: 'custom', path: [lastNamePrefixes ? 'lastNameEndings' : 'lastNamePrefixes'], message: 'Les racines et les terminaisons de noms vont de pair.' });
      }
      if ((firstNameMiddles || lastNamePrefixes) && !firstNamePrefixes) {
        ctx.addIssue({ code: 'custom', path: ['firstNamePrefixes'], message: 'Une composante médiane ou un nom composé suit un prénom à racine et terminaison.' });
      }
      if (firstNamePrefixes && firstNameSuffixes) {
        if (pool.maleFirstNames.length || pool.femaleFirstNames.length || pool.lastNameSuffixes || (lastNamePrefixes && pool.lastNames.length)) {
          ctx.addIssue({ code: 'custom', message: 'Les composantes de prénoms remplacent les listes de prénoms et les suffixes patronymiques, et les racines de noms la liste des noms.' });
        }
        return;
      }
      if (firstNamePrefixes || firstNameSuffixes) {
        ctx.addIssue({
          code: 'custom',
          path: [firstNamePrefixes ? 'firstNameSuffixes' : 'firstNamePrefixes'],
          message: 'Les racines et les terminaisons de prénoms vont de pair.',
        });
        return;
      }
      if (!pool.maleFirstNames.length || !pool.femaleFirstNames.length
        || (!pool.lastNames.length && !(pool.lastNameSuffixes?.M.length && pool.lastNameSuffixes.F.length))) {
        ctx.addIssue({ code: 'custom', message: 'La banque doit pouvoir former un nom pour chaque sexe.' });
      }
    }),
    affinerDataset: (dataset) => dataset.check(verifierLesTableauxDeCouleur, verifierLesAdaptations),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
