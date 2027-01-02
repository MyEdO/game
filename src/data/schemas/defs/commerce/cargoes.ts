/**
 * Schéma de `cargoes.json` — LE catalogue des cargaisons (#1684), consommé comme `CargoEntry[]`
 * (`src/engine/cargo.ts`, porte `datasetDe`) : les cargaisons maritimes (MDG 81 l.112-126) et terrestres/fluviales
 * (MSRC 40 l.76-86), chaque entrée PORTANT sa voie. Leur disponibilité saisonnière vit dans les documents
 * de `cargaisons-aleatoires.json`, un par colonne imprimée. Les règles de négoce de chaque livre restent dans
 * leur document (`sea-cargo.json`, `land-cargo.json`) : deux livres, deux barèmes.
 *
 * UNE SEULE FORME D'ENTRÉE, deux disjonctions bornées au parse :
 *  - par `voie` (`espace.chargeParDiscriminant`, `refusDeCharge`) : `wine` (MSRC 40 l.89-100) et `remplacants`
 *    (AA 22 l.88) n'appartiennent qu'à la voie terrestre ;
 *  - par `echangeable` (`affinerEntree`) : une MARCHANDISE porte son prix, un MARQUEUR de colonne
 *    Production/Produits (`echangeable: false`, MDG 81 l.15, MSRC 40 l.21-25, l.114) n'en porte aucun
 *    et seul il porte `hint` et `tradeHub`. Porter un prix (`espace.marqueurs`) désigne donc les
 *    marchandises, seules admises aux rangées de `cargaisons-aleatoires.json`.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { refs } from '../../grammaire/ref';
import { prixSaisonnierSchema } from '../../grammaire/valeurs/monnaie';
import { tirageSchema } from '../../grammaire/valeurs/des';
import { estObjet } from '../../../../lib/objet.mjs';

export const file = 'cargoes.json';
export const famille = 'entite';

/** Les VOIES du commerce — les valeurs du champ discriminant, une par livre de règles de négoce. */
const LIBELLES_DE_VOIE = {
  mer: 'Maritime',
  terre: 'Terrestre et fluviale',
} as const;

/** La VOIE d'une cargaison, vocabulaire nommé du champ discriminant. */
export const voieSchema = enumNomme(LIBELLES_DE_VOIE);

/** Une MARCHANDISE : toute cargaison qui n'est pas un marqueur (`echangeable: false`). */
type Marchandise = { echangeable?: true };
/** Un MARQUEUR de colonne Production/Produits. */
type Marqueur = { echangeable: false };

/** La cargaison lue est-elle un marqueur ? */
const estMarqueur = (e: Record<string, unknown>): boolean => e.echangeable === false;

/** Le verdict sur `cle` d'une cargaison de la nature `nature`, au nom de l'entrée lue. */
const verdict = (cle: string, nature: 'marqueur' | 'marchandise', dit: 'refusée' | 'exigée') => ({
  path: [cle],
  error: (iss: { input?: unknown }) => `cargoes : « ${String(estObjet(iss.input) ? iss.input.id : iss.input)} » (${nature}) : « ${cle} » ${dit}.`,
});

const doc = document(
  'cargoes',
  famille,
  {
    voie: voieSchema,
    /** Discriminant marchandise/marqueur (`isEchangeable`, `src/engine/cargo.ts`). */
    echangeable: z.boolean().optional(),
    price: z.union([prixSaisonnierSchema, tirageSchema]).optional(),
    /** Lustria 86 l.36 */
    importOr: z.number().positive().optional(),
    aliment: z.literal(true).optional(),
    /** MSRC 40 l.89-100 */
    wine: z.boolean().optional(),
    /** MDG 80 l.43, MDG 81 l.110, l.126 */
    shipParts: z.literal(true).optional(),
    /** MDG 70 l.21 ; MSRC 29 l.61 */
    etanche: z.literal(true).optional(),
    /** MDG 68 l.28 */
    resisteAuFeu: z.literal(true).optional(),
    /** AA 22 l.88 */
    remplacants: refs('cargo', { min: 1, sousListe: 'terre' }).optional(),
    /** Qualificatif d'affichage ÉDITABLE d'un marqueur, entre parenthèses après son `label`. MSRC 40 l.25 ; MSRC 40 l.114 */
    hint: z.string().optional(),
    /** MDG 81 l.15 ; MSRC 40 l.21-25 */
    tradeHub: z.literal(true).optional(),
  },
  {
    voie: { label: 'Voie', hint: 'Le livre dont la table porte la cargaison : maritime (MDG 81) ou terrestre et fluviale (MSRC 40)' },
    echangeable: { label: 'Échangeable', hint: 'Faux sur un marqueur de colonne Production/Produits (Commerce, Minimum vital, Subsistance)' },
    price: { label: 'Prix' },
    importOr: { label: 'Prix à l’importation (CO)', hint: 'Par point d’Encombrement, pour bâtir au loin' },
    aliment: { label: 'Aliment' },
    wine: { label: 'Vin', hint: 'Prix tiré à la table de qualité secrète du Vin/Eau-de-vie' },
    shipParts: { label: 'Pièces détachées de navire', hint: 'Le lot de cale paie la réparation du navire par le groupe' },
    etanche: { label: 'Étanche', hint: 'Le lot de cale garde sa valeur quand le bateau prend l’eau' },
    resisteAuFeu: { label: 'Résiste au feu', hint: 'Un incendie dans la cale ne gâte pas ce lot' },
    remplacants: { label: 'Remplacée par', hint: 'Les marchandises que le marchand qui a celle-ci peut vendre à sa place, à leur propre prix, sur la même quantité' },
    hint: { label: 'Aide' },
    tradeHub: { label: 'Centre de commerce' },
  },
  {
    codex: { keys: ['cargoes'] },
    edit: { dataset: 'cargoes' },
  },
  {
    exiges: ['source'],
    espace: { discriminant: 'voie', chargeParDiscriminant: { mer: [], terre: ['wine', 'remplacants'] }, requisesParDiscriminant: { terre: [] }, marqueurs: ['price', 'aliment'] },
    affinerEntree: (entree) =>
      entree
        .refine((e): e is Marchandise | (Marqueur & { price?: undefined }) => !estMarqueur(e) || e.price === undefined, verdict('price', 'marqueur', 'refusée'))
        .refine((e): e is Marchandise | (Marqueur & { aliment?: undefined }) => !estMarqueur(e) || e.aliment === undefined, verdict('aliment', 'marqueur', 'refusée'))
        .refine((e): e is Marchandise | (Marqueur & { wine?: undefined }) => !estMarqueur(e) || e.wine === undefined, verdict('wine', 'marqueur', 'refusée'))
        .refine((e): e is Marchandise | (Marqueur & { etanche?: undefined }) => !estMarqueur(e) || e.etanche === undefined, verdict('etanche', 'marqueur', 'refusée'))
        .refine((e): e is Marchandise | (Marqueur & { resisteAuFeu?: undefined }) => !estMarqueur(e) || e.resisteAuFeu === undefined, verdict('resisteAuFeu', 'marqueur', 'refusée'))
        .refine((e): e is Marchandise | (Marqueur & { remplacants?: undefined }) => !estMarqueur(e) || e.remplacants === undefined, verdict('remplacants', 'marqueur', 'refusée'))
        .refine((e): e is Marqueur | (Marchandise & { hint?: undefined }) => estMarqueur(e) || e.hint === undefined, verdict('hint', 'marchandise', 'refusée'))
        .refine((e): e is Marqueur | (Marchandise & { tradeHub?: undefined }) => estMarqueur(e) || e.tradeHub === undefined, verdict('tradeHub', 'marchandise', 'refusée'))
        .refine((e): e is Marqueur | (Marchandise & { price: object }) => estMarqueur(e) || e.price !== undefined, verdict('price', 'marchandise', 'exigée')),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
