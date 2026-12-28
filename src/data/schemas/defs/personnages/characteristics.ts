import { nommerChamps } from '../../grammaire/meta';
/**
 * Schéma de `characteristics.json` — l'EXEMPLAIRE de la convention des defs de schéma (Lot 1 du
 * contrat de donnée). Dérivé du contenu RÉEL du JSON (10 caracs à jet + Blessure/Destin/Chance/
 * Résilience/Détermination/Extra Points/Mouvement/Corruption/Péché) et de son seul consommateur typé,
 * `src/noyau/codex/categories/personnage.ts` (`{ label, abr?, nature?, desc?, source? }`, `c.nature === 'roll'`).
 */
import { z } from 'zod';
import { document, exigerLesProvenances } from '../../grammaire/document';
import { provenanceDeValeurSchema } from '../../grammaire/route';
import { sourceRefSchema } from '../../grammaire/valeurs/source';
import { charKeySchema } from '../../grammaire/valeurs/profil';
import { fenetreDeDeterminationSchema, momentDuDestinSchema, reserveVarieeSchema } from '../../grammaire/mecanique/valeursDOp';
import { META_PROSE, proseAdressable } from '../../grammaire/prose';

export const file = 'characteristics.json';
export const famille = 'entite';

/** id STABLE — `CharKey` du moteur pour les 10 caracs à jet (« CC »…), slug dédié pour les 9 autres
 *  entrées (Blessure/Destin/Chance/Résilience/Détermination/Extra Points/Mouvement/Corruption/Péché)
 *  qui ne sont pas des `CharKey`. Catalogue FERMÉ (19 entrées) — union énumérée, pas `z.string()`.
 *  Passé à `options.idDocument` : sans lui, l'adoption de la fabrique remplacerait ce verrou par
 *  `z.string().min(1)` EN SILENCE. */
const characteristicIdSchema = z.union([
  charKeySchema,
  z.enum(['blessure', 'destin', 'chance', 'resilience', 'determination', 'extra-points', 'mouvement', 'corruption', 'peche']),
]);

const champs = {
  /** `abr` reste un champ d'AFFICHAGE (abréviation FR rendue sur la fiche perso), jamais une clé de logique. */
  abr: z.string(),
  /** NATURE de la ligne de registre, mesurée sur les 19 entrées : 'roll' (10 caracs à jet), 'wounds' (B),
   *  'extra' (Destin/Résilience), 'mv' (Mouvement), 'points' (Extra Points), 'compteur' (Chance,
   *  Détermination, Corruption, Péché). */
  nature: z.enum(['roll', 'wounds', 'extra', 'mv', 'points', 'compteur']),
  /** DÉPENSES offertes par une ressource, une par geste du moteur (son `id`) : amendement A de #1117, la règle vit sur
   *  l'ENTITÉ qui la porte, `regles.json` ne garde que les règles de CADRE. Sa prose est un verbatim (règle 5) ou
   *  l'adresse de son passage (`descRef`) ; la liste de l'édition de la partie est celle de la variante de son cœur,
   *  une dépense absente n'y est pas offerte. `reserve` : la réserve que la dépense débite ; `apresLeJet` : la dépense
   *  s'ouvre encore une fois le dé jeté ; `surEchecSeulement` : après un échec seulement ; `resolveWindow` : la fenêtre
   *  du retrait d'un État porté, qui prime sur celle de l'op porteuse ; `verrouCompris` : le retrait ôte un pion d'un État
   *  verrouillé ; `moments` : les moments où une dépense de Destin s'offre. Rendue en SECTION de la fiche par `categories/personnage.ts`.
   *  LDB 17 l.19-68 ; CRB 025 l.7-32 */
  options: z
    .array(
      nommerChamps(proseAdressable(z.strictObject({
        id: z.string(),
        label: z.string(),
        source: sourceRefSchema,
        reserve: reserveVarieeSchema.optional(),
        apresLeJet: z.boolean().optional(),
        surEchecSeulement: z.boolean().optional(),
        resolveWindow: fenetreDeDeterminationSchema.optional(),
        verrouCompris: z.literal(true).optional(),
        moments: z.array(momentDuDestinSchema).optional(),
      }), { type: 'characteristics', exigeProse: true }), {
        id: { label: 'identifiant' },
        label: { label: 'libellé' },
        ...META_PROSE,
        source: { label: 'source' },
        reserve: { label: 'réserve débitée' },
        apresLeJet: { label: 'après le jet' },
        surEchecSeulement: { label: 'après un échec seulement' },
        resolveWindow: { label: 'fenêtre du retrait' },
        verrouCompris: { label: 'verrou compris' },
        moments: { label: 'moments offerts' },
      }),
    )
    .optional(),
  /** Caractéristique que compte la valeur d'un combattant (`valeurDuCombattant`). MyEdO/game#6609 */
  compteALaValeur: z.literal(true).optional(),
  provenanceDeLaValeur: provenanceDeValeurSchema.optional(),
};

const doc = document(
  'characteristics',
  famille,
  champs,
  {
    abr: { label: 'Abréviation', hint: 'Abréviation affichée sur la fiche personnage' },
    nature: {
      label: 'Genre',
      hint: 'jet, Blessures, ressource à sauvetage, Mouvement, points, jauge (Chance/Détermination), compteur (Corruption/Péché)',
    },
    options: { label: 'Dépenses de la ressource', hint: 'Usages qu’offre la ressource (ex. Résilience : « Je ne faillirai pas ! »)' },
    compteALaValeur: { label: 'Comptée dans la valeur', hint: 'La Caractéristique, au-dessus du profil de référence, pèse sur la valeur d’un combattant' },
    provenanceDeLaValeur: { label: 'Provenance du compte dans la valeur' },
  },
  {
    codex: { keys: ['characteristics'] },
    edit: { dataset: 'characteristics' },
  },
  {
    idDocument: characteristicIdSchema,
    exiges: ['desc', 'source'],
    variantes: ['options'],
    affinerEntree: (entree) => entree.superRefine(exigerLesProvenances([['compteALaValeur', 'provenanceDeLaValeur', 'du compte dans la valeur']])),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
/** #6166 */
export const VARIANT_RESOLVED_FIELDS = doc.variantes;

export const exposition = doc.exposition;
export const cles = doc.cles;
