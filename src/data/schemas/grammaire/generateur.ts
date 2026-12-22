/**
 * Le GÉNÉRATEUR COMPOSÉ (`generateurs.json`) : ses étapes, chacune tirée sur une table, la lecture d'une étape antérieure
 * et sa sortie ; et le TIRAGE DURABLE qu'une entité de scène ou un objectif en garde. MyEdO/game#7489
 *
 * Structures du domaine (`structureDuDomaine`) : l'étape, ses tirages et ses sorties, que seul le générateur compose ;
 * le tirage durable, que portent l'entité de scène et l'objectif (`Objective.tirage`).
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { marquerProduit } from './interne/produits';
import { nommerChamps, nommerNoeud, type MetaChamp } from './meta';
import { ref, refTypee, type PorteeLocale } from './ref';
import { enumNomme, sexeSchema } from './valeurs';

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

/** Les étapes d'un générateur, tirées dans l'ordre. */
export const etapesDuGenerateurSchema = listeCle(structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  tirage: tirageDEtapeSchema,
  mod: lectureDEtape(z.number().int()).optional(),
}), {
  id: { label: 'identifiant', texte: { regime: 'technique' } },
  label: { label: 'libellé', texte: { regime: 'designation' } },
  tirage: { label: 'Tirage' },
  mod: { label: 'Modificateur du dé', hint: 'Ce qu’une étape antérieure ajoute au dé, ramené aux bornes de la table' },
}), DU_GENERATEUR), 'id', { min: { taille: 1, message: 'un générateur tire au moins une étape.' } });

/** Ce que rend un générateur : un PNJ de carrière (EDO 11 l.17-21), ou une affaire. */
export const sortieDuGenerateurSchema = z.discriminatedUnion('genre', [
  structureDuDomaine(nommerChamps(z.strictObject({
    genre: z.literal('pnj'),
    espece: ref(ETAPES_DU_GENERATEUR),
    carriere: ref(ETAPES_DU_GENERATEUR),
    niveau: lectureDEtape(z.number().int().min(1).max(4)),
    sexe: lectureDEtape(sexeSchema),
  }), {
    genre: { label: 'Sorte' },
    espece: { label: 'Étape de l’espèce', texte: { regime: 'technique' } },
    carriere: { label: 'Étape de la carrière', texte: { regime: 'technique' } },
    niveau: { label: 'Niveau' },
    sexe: { label: 'Sexe' },
  }, { label: 'PNJ' }), DU_GENERATEUR),
  structureDuDomaine(nommerChamps(z.strictObject({ genre: z.literal('affaire') }), { genre: { label: 'Sorte' } }, { label: 'Affaire' }), DU_GENERATEUR),
]);

/** Le tirage durable d'un générateur : le dé NATUREL de chacune de ses étapes, dont ses rangées se relisent. */
export const tirageDuGenerateurSchema = structureDuDomaine(nommerChamps(z.strictObject({
  generateur: ref('generateur'),
  des: z.record(z.string().min(1), nommerNoeud(z.number().int().min(1), { nom: 'dé' })),
}), { generateur: { label: 'générateur', texte: { regime: 'technique' } }, des: { label: 'dés des étapes' } }), { raison: 'le tirage qu’un PNJ de scène garde de son générateur', ticket: 7489 });
export type TirageDuGenerateur = z.output<typeof tirageDuGenerateurSchema>;
