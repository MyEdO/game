/**
 * Schéma de `classes.json` — dérivé du contenu RÉEL et de `ClassData`
 * (`src/data/index.ts`). `trappings` : `dotationSansMentionSchema` (`grammaire/reference.ts`). #4053
 * L'`id` est le slug du libellé — cible de `CareerData.class`.
 * « Classes » est le titre du folio 46 (LDB 07 l.11). Le texte du même folio décrit le
 * classement des carrières et leur dotation par classe (LDB 07 l.13).
 */
import { document } from '../../grammaire/document';
import { dotationSansMentionSchema, listeDeDotations } from '../../grammaire/reference';
import { presentationDuChoixSchema } from '../../grammaire/presentation';
import { refs } from '../../grammaire/ref';
import { DECLARABLE_PAR_UN_PORTEUR } from '../../grammaire/sousListes';

export const file = 'classes.json';
export const famille = 'entite';

const doc = document(
  'classes',
  famille,
  {
    /** Ids de `groups.json` accordés à tout titulaire d'une carrière de cette Classe (`groupesDe`).
     *  Absent = la Classe n'ouvre aucun Groupe d'appartenance. */
    grantGroups: refs('groupe', { sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    /** Possessions de départ. */
    trappings: listeDeDotations(dotationSansMentionSchema),
    /** Ce que montre l'écran où un joueur en choisit une carrière (`presentationDuChoix`, `src/hote/presentation.ts`). MyEdO/game#6587 */
    presentation: presentationDuChoixSchema.optional(),
  },
  {
    grantGroups: { label: 'Groupes accordés', hint: 'Groupes d’appartenance accordés à tout titulaire d’une carrière de cette Classe' },
    trappings: { label: 'Possessions de départ', inverseCodex: { type: 'trapping', portee: 'directe' }, hint: 'Équipement de départ commun aux carrières de cette Classe' },
    presentation: { label: 'Présentation au choix', hint: 'Ce que montre l’écran où le joueur en choisit une carrière : sa gravure, son propos, ses figures' },
  },
  {
    codex: { keys: ['classes'] },
    edit: { dataset: 'classes' },
  },
  { exiges: ['desc', 'source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
