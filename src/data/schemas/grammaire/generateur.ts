/**
 * Le GÉNÉRATEUR COMPOSÉ (`generateurs.json`) : ses étapes, chacune tirée sur une table, la lecture d'une étape antérieure
 * et sa sortie ; et le TIRAGE DURABLE qu'une entité de scène, un établissement ou un objectif en garde. MyEdO/game#7489
 * Le tirage durable, que portent l'entité de scène, l'établissement de la carte et l'objectif (`Objective.tirage`).
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { reposDAubergeSchema } from './hebergement';
import { marquerProduit } from './interne/produits';
import { listeSansCle } from './liste-sans-cle';
import { nommerChamps, type MetaChamp } from './meta';
import { offresDEtablissementSchema } from './offre';
import { ref, refs, refTypee, type PorteeLocale } from './ref';
import { desDesEtapesSchema } from './valeurs/difficulte';
import { enumNomme } from './valeurs/enums';
import { sexeSchema } from './valeurs/apparence';
import { fondsDeSortsSchema } from './valeurs/fondsDeSorts';

/** Les étapes du générateur, que désignent ses lectures et sa sortie. */
export const ETAPES_DU_GENERATEUR = { collection: 'etapes', catalogue: 'étapes du générateur' } as const satisfies PorteeLocale;

const ETAPE_LUE = { label: 'Étape lue', texte: { regime: 'technique' } } as const satisfies MetaChamp;

/** La lecture d'une étape : la valeur que donne sa rangée tirée, rangée par rangée. */
const lectureDEtape = <V extends z.ZodType>(valeur: V) =>
  marquerProduit(nommerChamps(z.strictObject({
    etape: ref(ETAPES_DU_GENERATEUR),
    parRangee: z.record(z.string().min(1), valeur),
  }), { etape: ETAPE_LUE, parRangee: { label: 'Par rangée', hint: 'La valeur que donne chaque rangée de l’étape lue' } }), 'lectureDEtape', 'lecture', { valeur });

/** Une table tirable d'une étape : de `tables.json`, ou un Tableau des Races aléatoires. LDB 04 l.93-101 */
const tableTirableSchema = refTypee(enumNomme({ table: 'Table', especesAleatoires: 'Tableau des Races aléatoires' }));

const tirageDEtapeSchema = z.discriminatedUnion('sur', [
  nommerChamps(z.strictObject({ sur: z.literal('table'), table: tableTirableSchema }), {
    sur: { label: 'Tirage' }, table: { label: 'Table', texte: { regime: 'technique' } },
  }, { label: 'Une table' }),
  nommerChamps(z.strictObject({ sur: z.literal('selon'), etape: ref(ETAPES_DU_GENERATEUR), tables: z.record(z.string().min(1), tableTirableSchema) }), {
    sur: { label: 'Tirage' }, etape: ETAPE_LUE, tables: { label: 'Tables', hint: 'La table tirée pour chaque rangée de l’étape lue', texte: { regime: 'technique' } },
  }, { label: 'Une table selon une étape' }),
  nommerChamps(z.strictObject({ sur: z.literal('carrieres'), etape: ref(ETAPES_DU_GENERATEUR) }), {
    sur: { label: 'Tirage' }, etape: { ...ETAPE_LUE, hint: 'L’étape qui tire l’espèce, dont la colonne de carrières se tire' },
  }, { label: 'Les Carrières de l’espèce' }),
]);

/** Les étapes d'un générateur, tirées dans l'ordre ; une étape à `si` est facultative. */
export const etapesDuGenerateurSchema = listeCle(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  tirage: tirageDEtapeSchema,
  mod: lectureDEtape(z.number().int()).optional(),
  si: nommerChamps(z.strictObject({
    etape: ref(ETAPES_DU_GENERATEUR),
    rangees: z.array(z.string().min(1)).min(1),
  }), { etape: ETAPE_LUE, rangees: { label: 'Rangées', texte: { regime: 'technique' } } }).optional(),
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  label: { label: 'libellé', texte: { regime: 'designation' } },
  tirage: { label: 'Tirage' },
  mod: { label: 'Modificateur du dé', hint: 'Ce qu’une étape antérieure ajoute au dé, ramené aux bornes de la table' },
  si: { label: 'Tirée si', hint: 'L’étape ne se tire que si l’étape lue a donné l’une de ces rangées' },
}), 'id', { min: { taille: 1, message: 'un générateur tire au moins une étape.' } });

/** Ce qu'une rangée tirée apporte à l'établissement : les offres du répertoire qu'elle échange ou ôte (`null`), puis
 *  celles qu'elle ajoute ; son repos ; sa part du prix des offres. */
const apportDeRangeeSchema = nommerChamps(z.strictObject({
  offres: z.array(z.string().min(1)).optional(),
  remplace: z.record(z.string().min(1), z.string().min(1).nullable()).optional(),
  rest: reposDAubergeSchema.optional(),
  prixPct: z.number().int().optional(),
}), {
  offres: { label: 'Offres', texte: { regime: 'technique' } },
  remplace: { label: 'Remplace', hint: 'L’offre posée par un apport antérieur, et celle qui prend sa place', texte: { regime: 'technique' } },
  rest: { label: 'Repos' },
  prixPct: { label: 'Prix des offres (%)', hint: 'La variation signée du prix des offres, jamais des couchages' },
});

/** Ce qu'une rangée tirée donne au grimoire. VDM 76 l.83-95 */
const apportAuGrimoireSchema = nommerChamps(z.strictObject({
  qualities: z.array(ref('quality')).min(1).optional(),
  ajoute: fondsDeSortsSchema.optional(),
  relances: z.number().int().positive().optional(),
}), {
  qualities: { label: 'Qualités' },
  ajoute: { label: 'Sorts ajoutés', hint: 'Ceux qui se tirent aussi, à côté de ceux du Domaine' },
  relances: { label: 'Relances', hint: 'Les jets de plus sur la table de l’étape ; une relance n’en rouvre aucune' },
});

/** Ce que rend un générateur : un PNJ de carrière (EDO 79 l.13-17), une affaire, ce qu'un héros garde sur sa fiche sous la
 *  règle optionnelle `rule`, seul ou `avec` un compagnon, de tout héros ou du seul engagé à gages (`aGages`, AA 74 l.95-234), ou un établissement de la carte (`placeServiceSchema`) de la sorte
 *  `sorte`, composé dans l'ordre de ses `apports` ; ou le contenu d'un grimoire, lu à la naissance de l'objet (VDM 76 l.81-95). */
export const sortieDuGenerateurSchema = z.discriminatedUnion('genre', [
  nommerChamps(z.strictObject({
    genre: z.literal('pnj'),
    race: ref(ETAPES_DU_GENERATEUR),
    carriere: ref(ETAPES_DU_GENERATEUR),
    niveau: lectureDEtape(z.number().int().min(1).max(4)),
    sex: lectureDEtape(sexeSchema),
    vues: refs(ETAPES_DU_GENERATEUR).optional(),
  }), {
    genre: { label: 'Sorte' },
    race: { label: 'Étape de l’espèce', texte: { regime: 'technique' } },
    carriere: { label: 'Étape de la carrière', texte: { regime: 'technique' } },
    niveau: { label: 'Niveau' },
    sex: { label: 'Sexe' },
    vues: { label: 'Étapes vues', hint: 'Les étapes dont la fiche du PNJ montre la rangée à tous ; le meneur lit aussi les autres', texte: { regime: 'technique' } },
  }, { label: 'PNJ' }),
  nommerChamps(z.strictObject({ genre: z.literal('affaire') }), { genre: { label: 'Sorte' } }, { label: 'Affaire' }),
  nommerChamps(z.strictObject({
    genre: z.literal('heros'),
    avec: z.literal(true).optional(),
    aGages: z.literal(true).optional(),
    vues: refs(ETAPES_DU_GENERATEUR).optional(),
    rule: ref('regleOptionnelle'),
  }), {
    genre: { label: 'Sorte' },
    avec: { label: 'Avec un compagnon', hint: 'Le tirage lie le héros à un autre membre du groupe' },
    aGages: { label: 'D’un engagé', hint: 'Il se tire sur qui s’engage à gages, jamais depuis la fiche, et ce que ses rangées font se joue à l’engagement' },
    vues: { label: 'Étapes vues', hint: 'Les seules étapes dont la fiche montre la rangée à tous ; absent, toutes', texte: { regime: 'technique' } },
    rule: { label: 'Règle optionnelle', hint: 'Celle qui offre ce tirage sur la fiche', texte: { regime: 'technique' } },
  }, { label: 'Héros' }),
  nommerChamps(z.strictObject({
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
  }, { label: 'Établissement' }),
  nommerChamps(z.strictObject({
    genre: z.literal('grimoire'),
    count: lectureDEtape(z.number().int().positive()),
    niMax: lectureDEtape(z.number().int().nonnegative()),
    fonds: lectureDEtape(fondsDeSortsSchema),
    apports: listeSansCle(z.array(lectureDEtape(apportAuGrimoireSchema))),
  }), {
    genre: { label: 'Sorte' },
    count: { label: 'Nombre de Sorts' },
    niMax: { label: 'NI maximal' },
    fonds: { label: 'Sorts du grimoire' },
    apports: { label: 'Apports', hint: 'Les Particularités de l’objet, et ce qu’elles changent à son contenu' },
  }, { label: 'Grimoire' }),
]);

/** Les champs d'un tirage durable, et leurs libellés. */
const champsDuTirage = { generateur: ref('generateur'), des: desDesEtapesSchema };
const META_DU_TIRAGE = { generateur: { label: 'générateur', texte: { regime: 'technique' } }, des: { label: 'dés des étapes' } } as const;

/** Le tirage durable d'un générateur : le dé NATUREL de chacune de ses étapes, dont ses rangées se relisent. */
export const tirageDuGenerateurSchema = nommerChamps(z.strictObject(champsDuTirage), META_DU_TIRAGE);
export type TirageDuGenerateur = z.output<typeof tirageDuGenerateurSchema>;
/** Le tirage qu'un personnage garde sur sa fiche, et le compagnon `avec` qui le partage ; `vecu` : ce que ses rangées font à
 *  un engagé est joué. GMB 36 l.154-156 ; AA 74 l.95-234 */
export type TirageDePersonnage = TirageDuGenerateur & { avec?: string; vecu?: true };

/** Le tirage d'un établissement (`tirageDuGenerateurSchema`), et les étapes dont la personne tirée est partie, engagée
 *  (`avecLeDepart`). */
export const tirageDEtablissementSchema = nommerChamps(z.strictObject({
  ...champsDuTirage,
  parties: z.array(z.string().min(1)).min(1).optional(),
}), { ...META_DU_TIRAGE, parties: { label: 'étapes parties', hint: 'Les étapes dont la personne est partie avec le groupe : elles n’apportent plus rien', texte: { regime: 'technique' } } });
