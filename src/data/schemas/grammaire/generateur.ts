/**
 * Le GÉNÉRATEUR COMPOSÉ (`generateurs.json`) : ses étapes, chacune tirée sur une table, la lecture d'une étape antérieure
 * et sa sortie ; et le TIRAGE DURABLE qu'une entité de scène, un établissement ou un objectif en garde. MyEdO/game#7489
 *
 * Structures du domaine (`structureDuDomaine`) : l'étape, ses tirages et ses sorties, que seul le générateur compose ;
 * le tirage durable, que portent l'entité de scène, l'établissement de la carte et l'objectif (`Objective.tirage`).
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { reposDAubergeSchema } from './hebergement';
import { structureDuDomaine } from './interne/domaine';
import { marquerProduit } from './interne/produits';
import { listeSansCle } from './liste-sans-cle';
import { nommerChamps, type MetaChamp } from './meta';
import { offresDEtablissementSchema } from './offre';
import { ref, refs, refTypee, type PorteeLocale } from './ref';
import { desDesEtapesSchema } from './valeurs/difficulte';
import { enumNomme } from './valeurs/enums';
import { sexeSchema } from './valeurs/apparence';

const DU_GENERATEUR = { raison: 'une forme du générateur composé, que lui seul compose', ticket: 7489 } as const;

/** Les étapes du générateur, que désignent ses lectures et sa sortie. */
export const ETAPES_DU_GENERATEUR = { collection: 'etapes', catalogue: 'étapes du générateur' } as const satisfies PorteeLocale;

const ETAPE_LUE = { label: 'Étape lue', texte: { regime: 'technique' } } as const satisfies MetaChamp;

/** La lecture d'une étape : la valeur que donne sa rangée tirée, rangée par rangée. */
const lectureDEtape = <V extends z.ZodType>(valeur: V) =>
  structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({
    etape: ref(ETAPES_DU_GENERATEUR),
    parRangee: z.record(z.string().min(1), valeur),
  }), { etape: ETAPE_LUE, parRangee: { label: 'Par rangée', hint: 'La valeur que donne chaque rangée de l’étape lue' } }), 'lectureDEtape', 'lecture', { valeur }), DU_GENERATEUR);

/** Une table tirable d'une étape : de `tables.json`, ou un Tableau des Races aléatoires. LDB 04 l.93-101 */
const tableTirableSchema = refTypee(enumNomme({ table: 'Table', especesAleatoires: 'Tableau des Races aléatoires' }));

const tirageDEtapeSchema = z.discriminatedUnion('sur', [
  structureDuDomaine(nommerChamps(z.strictObject({ sur: z.literal('table'), table: tableTirableSchema }), {
    sur: { label: 'Tirage' }, table: { label: 'Table', texte: { regime: 'technique' } },
  }, { label: 'Une table' }), DU_GENERATEUR),
  structureDuDomaine(nommerChamps(z.strictObject({ sur: z.literal('selon'), etape: ref(ETAPES_DU_GENERATEUR), tables: z.record(z.string().min(1), tableTirableSchema) }), {
    sur: { label: 'Tirage' }, etape: ETAPE_LUE, tables: { label: 'Tables', hint: 'La table tirée pour chaque rangée de l’étape lue', texte: { regime: 'technique' } },
  }, { label: 'Une table selon une étape' }), DU_GENERATEUR),
  structureDuDomaine(nommerChamps(z.strictObject({ sur: z.literal('carrieres'), etape: ref(ETAPES_DU_GENERATEUR) }), {
    sur: { label: 'Tirage' }, etape: { ...ETAPE_LUE, hint: 'L’étape qui tire l’espèce, dont la colonne de carrières se tire' },
  }, { label: 'Les Carrières de l’espèce' }), DU_GENERATEUR),
]);

/** Les étapes d'un générateur, tirées dans l'ordre ; une étape à `si` est facultative. */
export const etapesDuGenerateurSchema = listeCle(structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  tirage: tirageDEtapeSchema,
  mod: lectureDEtape(z.number().int()).optional(),
  si: structureDuDomaine(nommerChamps(z.strictObject({
    etape: ref(ETAPES_DU_GENERATEUR),
    rangees: z.array(z.string().min(1)).min(1),
  }), { etape: ETAPE_LUE, rangees: { label: 'Rangées', texte: { regime: 'technique' } } }), DU_GENERATEUR).optional(),
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  label: { label: 'libellé', texte: { regime: 'designation' } },
  tirage: { label: 'Tirage' },
  mod: { label: 'Modificateur du dé', hint: 'Ce qu’une étape antérieure ajoute au dé, ramené aux bornes de la table' },
  si: { label: 'Tirée si', hint: 'L’étape ne se tire que si l’étape lue a donné l’une de ces rangées' },
}), DU_GENERATEUR), 'id', { min: { taille: 1, message: 'un générateur tire au moins une étape.' } });

/** Ce qu'une rangée tirée apporte à l'établissement : les offres du répertoire qu'elle échange ou ôte (`null`), puis
 *  celles qu'elle ajoute ; son repos ; sa part du prix des offres. */
const apportDeRangeeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  offres: z.array(z.string().min(1)).optional(),
  remplace: z.record(z.string().min(1), z.string().min(1).nullable()).optional(),
  rest: reposDAubergeSchema.optional(),
  prixPct: z.number().int().optional(),
}), {
  offres: { label: 'Offres', texte: { regime: 'technique' } },
  remplace: { label: 'Remplace', hint: 'L’offre posée par un apport antérieur, et celle qui prend sa place', texte: { regime: 'technique' } },
  rest: { label: 'Repos' },
  prixPct: { label: 'Prix des offres (%)', hint: 'La variation signée du prix des offres, jamais des couchages' },
}), DU_GENERATEUR);

/** Ce que rend un générateur : un PNJ de carrière (EDO 11 l.17-21), une affaire, ce qu'un héros garde sur sa fiche sous la
 *  règle optionnelle `regle`, seul ou `avec` un compagnon, ou un établissement de la carte (`placeServiceSchema`) de la sorte
 *  `sorte`, composé dans l'ordre de ses `apports`. */
export const sortieDuGenerateurSchema = z.discriminatedUnion('genre', [
  structureDuDomaine(nommerChamps(z.strictObject({
    genre: z.literal('pnj'),
    espece: ref(ETAPES_DU_GENERATEUR),
    carriere: ref(ETAPES_DU_GENERATEUR),
    niveau: lectureDEtape(z.number().int().min(1).max(4)),
    sexe: lectureDEtape(sexeSchema),
    vues: refs(ETAPES_DU_GENERATEUR).optional(),
  }), {
    genre: { label: 'Sorte' },
    espece: { label: 'Étape de l’espèce', texte: { regime: 'technique' } },
    carriere: { label: 'Étape de la carrière', texte: { regime: 'technique' } },
    niveau: { label: 'Niveau' },
    sexe: { label: 'Sexe' },
    vues: { label: 'Étapes vues', hint: 'Les étapes dont la fiche du PNJ montre la rangée à tous ; le meneur lit aussi les autres', texte: { regime: 'technique' } },
  }, { label: 'PNJ' }), DU_GENERATEUR),
  structureDuDomaine(nommerChamps(z.strictObject({ genre: z.literal('affaire') }), { genre: { label: 'Sorte' } }, { label: 'Affaire' }), DU_GENERATEUR),
  structureDuDomaine(nommerChamps(z.strictObject({
    genre: z.literal('heros'),
    avec: z.literal(true).optional(),
    regle: ref('regleOptionnelle'),
  }), {
    genre: { label: 'Sorte' },
    avec: { label: 'Avec un compagnon', hint: 'Le tirage lie le héros à un autre membre du groupe' },
    regle: { label: 'Règle optionnelle', hint: 'Celle qui offre ce tirage sur la fiche', texte: { regime: 'technique' } },
  }, { label: 'Héros' }), DU_GENERATEUR),
  structureDuDomaine(nommerChamps(z.strictObject({
    genre: z.literal('etablissement'),
    sorte: ref('serviceDeLieu'),
    nom: ref(ETAPES_DU_GENERATEUR),
    vues: refs(ETAPES_DU_GENERATEUR).optional(),
    offres: offresDEtablissementSchema,
    apports: listeSansCle(z.array(lectureDEtape(apportDeRangeeSchema))),
  }), {
    genre: { label: 'Sorte' },
    sorte: { label: 'Sorte d’établissement', texte: { regime: 'technique' } },
    nom: { label: 'Étape du nom', texte: { regime: 'technique' } },
    vues: { label: 'Étapes vues', hint: 'Les étapes dont l’écran du lieu montre la rangée', texte: { regime: 'technique' } },
    offres: { label: 'Répertoire d’offres' },
    apports: { label: 'Apports', hint: 'Appliqués dans l’ordre, chacun sur le résultat des précédents' },
  }, { label: 'Établissement' }), DU_GENERATEUR),
]);

/** Les champs d'un tirage durable, et leurs libellés. */
const champsDuTirage = { generateur: ref('generateur'), des: desDesEtapesSchema };
const META_DU_TIRAGE = { generateur: { label: 'générateur', texte: { regime: 'technique' } }, des: { label: 'dés des étapes' } } as const;

/** Le tirage durable d'un générateur : le dé NATUREL de chacune de ses étapes, dont ses rangées se relisent. */
export const tirageDuGenerateurSchema = structureDuDomaine(nommerChamps(z.strictObject(champsDuTirage), META_DU_TIRAGE), { raison: 'le tirage qu’un PNJ de scène ou un établissement de la carte garde de son générateur', ticket: 7489 });
export type TirageDuGenerateur = z.output<typeof tirageDuGenerateurSchema>;
/** Le tirage qu'un personnage garde sur sa fiche, et le compagnon `avec` qui le partage. GMB 36 l.154-156 */
export type TirageDePersonnage = TirageDuGenerateur & { avec?: string };

/** Le tirage d'un établissement (`tirageDuGenerateurSchema`), et les étapes dont la personne tirée est partie, engagée
 *  (`avecLeDepart`). */
export const tirageDEtablissementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...champsDuTirage,
  parties: z.array(z.string().min(1)).min(1).optional(),
}), { ...META_DU_TIRAGE, parties: { label: 'étapes parties', hint: 'Les étapes dont la personne est partie avec le groupe : elles n’apportent plus rien', texte: { regime: 'technique' } } }), { raison: 'le tirage d’un établissement, dont une personne engagée est partie', ticket: 7489 });
