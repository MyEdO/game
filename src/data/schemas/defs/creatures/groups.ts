/**
 * Schéma de `groups.json` — registre des Groupes d'APPARTENANCE (LDB 21, Traits psy ciblés).
 * référencé par les cibles de Traits psy et les filtres `onlyGroups`/`exceptGroups`/zones. Une entrée porte `id`+`label` ; un Groupe JOKER (`tout`, `vivant`), son
 * `matchesAll` ; un Groupe RELATIF, son `relatif` ; un Groupe COMPOSITE, son `inclut` ; un Groupe-cible, les
 * Groupes qu'il retranche (`exceptGroups`) ; une Race, son marqueur `race` (ADE II 32 l.5).
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { refs } from '../../grammaire/ref';
import { CIBLE_D_APPARTENANCE } from '../../grammaire/sousListes';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { effetDurableSchema, enumNomme } from '../../grammaire/valeurs/enums';
import { maisonSchema } from '../../grammaire/valeurs/source';
import { MOTIF_D_ID_DE_GROUPE } from '../../../../engine/psych/ciblage';

export const file = 'groups.json';

/** Les Groupes relatifs, chacun lu par `vise` : Engagés avec le porteur (LDB 85 l.282), hors de son camp et de
 *  ses liens (Préjugé (Étrangers)), de son camp (CRB 074 l.91), d'une autre Race que la sienne (LDB 19 l.152 ; EDOC 084 l.168). #3045 */
export const relatifSchema = enumNomme({
  engagesAvecPorteur: 'Engagés avec le porteur',
  etrangersAuPorteur: 'Étrangers au porteur',
  alliesDuPorteur: 'Alliés du porteur',
  autresRacesQueLePorteur: 'D’une autre Race que le porteur',
});
export type Relatif = z.infer<typeof relatifSchema>;
export const famille = 'entite';

const doc = document(
  'groups',
  famille,
  {
    /** Groupe-CIBLE JOKER : il vise n'importe quel combattant (`groupMatch`), hormis les porteurs
     *  d'un `exceptGroups`. Absent = appartenance STRICTE par id. */
    matchesAll: z.literal(true).optional(),
    /** Ids de `groups.json` RETRANCHÉS du Groupe visé, joker ou composite — un combattant qui en porte un
     *  n'est pas visé (`groupMatch`). */
    exceptGroups: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
    /** Groupe-CIBLE RELATIF : ses membres se lisent par rapport au PORTEUR du Trait psy qui le vise
     *  (`vise`, `engine/psychology.ts`) ; personne ne le déclare. #3045 */
    relatif: relatifSchema.optional(),
    /** Ce Groupe est une Race (ADE II 32 l.5), lue par les Groupes relatifs de Race. #3045 */
    race: z.literal(true).optional(),
    /** Groupe-CIBLE COMPOSITE : il vise tout membre de l'un des Groupes qu'il inclut (`groupMatch`) ;
     *  personne ne le déclare. Q13 A, #3045 */
    inclut: refs('groupe', { sousListe: CIBLE_D_APPARTENANCE }).optional(),
    /** Ce Groupe est une tribu ou un clan d'un peuple, et non le peuple entier : la victoire sur lui rapporte plus
     *  (`talentDAmbitionSchema`, `victoire`). DPG 21 l.49 */
    tribu: z.literal(true).optional(),
    /** Ce Groupe est la Cible d'un Vice, source `vices` des Spécialisations. ADE II 08 l.156-168 */
    vice: z.literal(true).optional(),
    /** Magie mineure PROPRE du Groupe : ses seuls membres l'apprennent (`sortAccessible`, `engine/grimoire.ts`).
     *  LRCC 23 l.15, l.37 ; MyEdO/game#5888 */
    pettySpells: refs('spell', { min: 1 }).optional(),
    /** La raison pour laquelle ses membres ne se récoltent pas (`rareteDeLaCreature`). MyEdO/game#738 */
    sansRecolte: maisonSchema.optional(),
    /** Les effets durables dont le porteur passe pour un membre du Groupe (`groupesPercus`). VDM 75 l.96, l.170 */
    passePour: listeSansCle(z.array(effetDurableSchema).min(1)).optional(),
  },
  {
    matchesAll: { label: 'Groupe joker', hint: 'Vise tout combattant, hormis les porteurs d’un Groupe exclu' },
    exceptGroups: { label: 'Groupes exclus', hint: 'Groupes qui retranchent leur porteur du Groupe visé' },
    relatif: { label: 'Groupe relatif', hint: 'Ses membres se lisent par rapport au porteur du Trait psy qui le vise' },
    race: { label: 'Race', hint: 'Ce Groupe est une Race' },
    inclut: { label: 'Groupes inclus', hint: 'Le Groupe vise tout membre de l’un de ces Groupes' },
    tribu: { label: 'Tribu ou clan', hint: 'Une partie d’un peuple, et non le peuple entier' },
    vice: { label: 'Vice', hint: 'Ce Groupe est ce à quoi un Vice s’adonne' },
    pettySpells: { label: 'Magie mineure propre', hint: 'Sorts de Magie mineure que seuls les membres du Groupe apprennent', inverseCodex: { detail: 'Magie mineure propre' } },
    sansRecolte: { label: 'Ne se récolte pas', hint: 'La raison pour laquelle les restes de ses membres ne se vendent pas', texte: { regime: 'technique' } },
    passePour: { label: 'On les prend pour des membres', hint: 'Les effets durables dont le porteur passe à tort pour un membre de ce Groupe' },
  },
  {
    codex: { keys: ['groups'] },
    edit: { dataset: 'groups' },
  },
  // `vice` : univers de la source `vices` ; `matchesAll`, `relatif`, `inclut` : marqueurs des sous-listes `DECLARABLE_PAR_UN_PORTEUR`, `CIBLE_D_APPARTENANCE`
  // (`grammaire/sousListes.ts`).
  {
    espace: { marqueurs: ['matchesAll', 'relatif', 'inclut', 'vice'] },
    idDocument: z.string().regex(MOTIF_D_ID_DE_GROUPE, `id de Groupe : minuscules, chiffres et tirets (${MOTIF_D_ID_DE_GROUPE.source}).`),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
