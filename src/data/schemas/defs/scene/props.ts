import { metaDesChamps, nommerChamps } from '../../grammaire/meta';
/**
 * Schéma de `props.json` — accessoires de scène : couche sémantique (solidité/opacité/couvert/lumière),
 * recette VOLUMIQUE locale, REQUISE (#3198, d'où les cases du décor se dérivent) et places. Les sous-schémas sont des exports
 * NOMMÉS de ce module (arbitrage vague mobilier), miroir de l'interface `PropData`
 * (`src/data/schemas/props.types.ts`) ; l'ENTRÉE elle-même est rendue par `document()`.
 */
import { z } from 'zod';
import { cell2Schema } from '../../grammaire/valeurs/plan';
import { deckCoverSchema } from '../../grammaire/valeurs/combat';
import { dir8Schema, enumNomme, exposureLevelSchema } from '../../grammaire/valeurs/enums';
import { affinerAvecCatalogues, idDe, ref } from '../../grammaire/ref';
import { lumiereDuModeleSchema } from '../../grammaire/entiteDeScene';
import { listeSansCle } from '../../grammaire/liste-sans-cle';
import { metalOuGemmeSchema } from '../../grammaire/valeurs/armure';
import { document } from '../../grammaire/document';
import { entreeDe } from '../../catalogue/catalogue';
import { REPERES, refusDeSvg, type Repere } from '../../grammaire/svg';

/** Les repères où se dessine un décor : celui d'une case, celui d'un décor à emprise de plusieurs cases. */
const REPERES_D_UN_DECOR: readonly Repere[] = ['decor', 'decor-grand'];
import { CAP_IDENTITE_PROP, PROP_CYLINDER_AXES, PROP_CYLINDER_SIDES } from '../../props.types';

export const file = 'props.json';
export const famille = 'entite';

/** `PropPoint3` / `PropSize3` (`src/data/schemas/props.types.ts`) — repère LOCAL d'une recette de décor, en
 *  MÈTRES sur les trois axes (#1507) : `xM`/`yM` depuis l'ancre du décor, `hM` depuis le sol de la case.
 *  `z.strictObject` : une recette qui porterait encore `x`/`y`/`h` (cases) n'entre pas — c'est le
 *  verrou d'unité, il n'a PAS d'alias. */
export const propPoint3Schema = nommerChamps(z.strictObject({ xM: z.number().finite(), yM: z.number().finite(), hM: z.number().finite() }), { xM: { label: 'Abscisse (m)' }, yM: { label: 'Ordonnée (m)' }, hM: { label: 'Hauteur en mètres' } });
export const propSize3Schema = nommerChamps(z.strictObject(propPoint3Schema.shape), metaDesChamps(propPoint3Schema, { exigees: true }));

/** FOYER d'un décor qui éclaire (`PropPrimitive.emet`, `src/data/schemas/props.types.ts`). `true` SEUL est
 *  admis, comme au type : un `emet: false` dirait l'absence en une seconde graphie. Le CARDINAL (une
 *  primitive émettrice au plus) et sa cohérence avec `light` sont vérifiés par `validatePropCatalog` —
 *  ils portent sur la RECETTE ENTIÈRE, pas sur la primitive que ce schéma valide. */
const emetSchema = z.literal(true).optional();

/** `PropPrimitive` (`src/data/schemas/props.types.ts`) — volume élémentaire d'une recette : caisse droite,
 *  cylindre à N faces, prisme en pente. `material` réfère un id de `materials.json` DU DOMAINE `prop` :
 *  la sous-liste discriminée (`idDe('material', 'prop')`) refuse AU PARSE une couverture de toit ou une
 *  matière de relief posée sur un volume de décor. */
export const propPrimitiveSchema = z.discriminatedUnion('kind', [
  nommerChamps(z.strictObject({ kind: z.literal('box'), center: propPoint3Schema, size: propSize3Schema, material: idDe('material', 'prop'), emet: emetSchema }), {
    kind: { label: 'Type' },
    center: { label: 'Centre' },
    size: { label: 'Taille' },
    material: { label: 'Matériau' },
    emet: { label: 'Émission' },
  }),
  nommerChamps(z.strictObject({
    kind: z.literal('cylinder'), center: propPoint3Schema,
    // AXE REQUIS (#1343 lot C) : les clés de `REPERE_D_AXE` (`PROP_CYLINDER_AXES`) ; `longueurM` se mesure le long de lui.
    axis: z.literal(PROP_CYLINDER_AXES), radiusM: z.number().finite(), longueurM: z.number().finite(),
    // CÔTÉS ADMIS : la même source que le type et le validateur de catalogue (`PROP_CYLINDER_SIDES`,
    // `src/data/schemas/props.types.ts`) — une union recopiée ici dériverait de l'union TS au premier ajout.
    sides: z.literal(PROP_CYLINDER_SIDES), material: idDe('material', 'prop'), emet: emetSchema,
  }), {
    kind: { label: 'Type' },
    center: { label: 'Centre' },
    axis: { label: 'Axe' },
    radiusM: { label: 'Rayon en mètres' },
    longueurM: { label: 'Longueur (m)' },
    sides: { label: 'Faces' },
    material: { label: 'Matériau' },
    emet: { label: 'Émission' },
  }),
  nommerChamps(z.strictObject({ kind: z.literal('prism'), center: propPoint3Schema, size: propSize3Schema, slope: z.enum(['x+', 'x-', 'y+', 'y-']), material: idDe('material', 'prop'), emet: emetSchema }), {
    kind: { label: 'Type' },
    center: { label: 'Centre' },
    size: { label: 'Taille' },
    slope: { label: 'Pente' },
    material: { label: 'Matériau' },
    emet: { label: 'Émission' },
  }),
]);

/** `PropVolumeRecipe` (`src/data/schemas/props.types.ts`) — la recette volumique d'un décor. `capIdentite`
 *  déclare le REPÈRE dans lequel la géométrie est écrite : le cap auquel elle sort telle qu'authorée,
 *  égal au défaut du monde (`CAP_IDENTITE_PROP`, même source que le type et `rotatePropLocal` — une
 *  chaîne recopiée ici dériverait au premier changement de repère). REQUIS : une recette écrite sous un
 *  autre repère ne peut pas entrer en silence (#1680 ligne 16). */
export const propVolumeRecipeSchema = nommerChamps(z.strictObject({ capIdentite: z.literal(CAP_IDENTITE_PROP), primitives: z.array(propPrimitiveSchema).min(1) }), { capIdentite: { label: 'Identité visuelle' }, primitives: { label: 'Primitives' } });

/** `PropPlace` (`src/data/schemas/props.types.ts`) — place qu'offre un décor : son USAGE, qui dit la posture du
 *  corps (`dormir` couché, `asseoir` assis, `travailler` debout), ancre MÉTRIQUE du corps (`propPoint3Schema`), son
 *  cap (Dir8), et case d'ABORD relative à la case de l'ancre (`cell2Schema` : un offset de CASE, pas une
 *  longueur). L'ancre est le point du sol où l'on se tient debout, le milieu de l'assise, ou le milieu du corps
 *  couché sur sa literie ; le cap d'un corps couché va de sa tête à ses pieds. */
export const propPlaceSchema = nommerChamps(z.strictObject({
  // `place-<rang>` — un id de place ne porte JAMAIS de côté (#1680 ligne 16) : le côté vit dans
  // `anchor`/`facing`/`approach`, qui tournent avec le cap de l'instance quand l'id, lui, ne tourne pas.
  // Verrou par CONSTRUCTION : un `place-nord` ne peut plus entrer.
  id: z.string().regex(/^place-\d+$/, 'id de place : `place-<rang>` attendu (un id de place ne porte pas de côté)'),
  usage: enumNomme({ dormir: 'Dormir', asseoir: 'S’asseoir', travailler: 'Travailler debout' }),
  anchor: propPoint3Schema,
  facing: dir8Schema,
  approach: cell2Schema,
}), {
  id: { label: 'Identifiant' },
  usage: { label: 'Usage', hint: 'Ce qu’on y fait, et la posture du corps : couché, assis ou debout' },
  anchor: { label: 'Ancre' },
  facing: { label: 'Orientation' },
  approach: { label: 'Approche' },
});

/** `PropData` (`src/data/schemas/props.types.ts`) — type de décor app-owned : vérité UNIQUE de l'empreinte,
 *  de la physique, de la recette volumique et des places. Entrée de `props.json`, et contrat
 *  partagé par la règle (walkability, LdV, lumière) et le rendu. Le `label` de
 *  l'enveloppe est la seule source du libellé du décor. */
const doc = document(
  'props',
  famille,
  {
    searchable: z.boolean().optional(),
    conduit: z.boolean().optional(),
    pend: z.literal(true).optional(),
    solid: z.boolean().optional(),
    opaque: z.boolean().optional(),
    cover: deckCoverSchema.optional(),
    // `tone` (#1245, L4) = APPARENCE seule (`lightTones.json` : couleur/intensité/vacillement),
    // résolue au bord du rendu ; le RAYON reste la seule chose que le moteur lise d'une source.
    light: lumiereDuModeleSchema.optional(),
    /** VDM 39 l.106 */
    vegetal: z.literal(true).optional(),
    /** TOS 23 l.9-21 */
    mat: z.literal(true).optional(),
    corruptionExposure: exposureLevelSchema.optional(),
    profondeurM: z.number().positive().optional(),
    /** DPG 26 l.41-47 */
    objet: ref('trapping').optional(),
    vehicule: ref('vehicle').optional(),
    /** DPG 34 l.289 */
    metauxEtGemmes: listeSansCle(z.array(metalOuGemmeSchema).min(1)).optional(),
    volume: propVolumeRecipeSchema,
    places: z.array(propPlaceSchema).optional(),
    svg: z.string().optional(),
  },
  {
    searchable: { label: 'Fouillable', hint: 'L’éditeur pré-arme l’action « fouiller » à la pose du décor' },
    conduit: { label: 'Conduit de cheminée', hint: 'Le foyer monte une souche au toit qui couvre sa case, à l’aplomb du mur auquel il s’adosse' },
    pend: { label: 'Pend au plafond', hint: 'Dans une maison, le haut du décor tient au plafond de sa pièce, quelle qu’en soit la hauteur' },
    solid: { label: 'Bloque le passage', hint: 'Empêche de marcher sur la case (combat et exploration)' },
    opaque: { label: 'Bloque la vue', hint: 'Coupe la ligne de vue (LdV)' },
    cover: { label: 'Couvert', hint: 'Degré de couvert offert (imparfaite/moyenne/totale)' },
    light: { label: 'Source lumineuse', hint: 'Rayon éclairé (en mètres) et ton optionnel de la source' },
    vegetal: { label: 'Plante ou arbre', hint: 'Un sort le fait pousser' },
    mat: { label: 'Mât', hint: 'Dressé au plan d’un navire, il compte parmi ses mâts' },
    corruptionExposure: { label: 'Influence corruptrice', hint: 'Degré d’Exposition à la Corruption de qui commence son tour sur ce décor ou à son contact' },
    profondeurM: { label: 'Profondeur sous le sol', hint: 'Jusqu’où le décor plonge sous le sol de sa case, en mètres : pieu battu, épave ou tour dans l’eau' },
    metauxEtGemmes: { label: 'Métaux et gemmes', hint: 'Ceux qu’il contient, que cherche une rune naine' },
    objet: { label: 'Objet montré', hint: 'L’objet que ce décor est, posé dans la scène : son aura et ses runes s’y jouent' },
    vehicule: { label: 'Véhicule remisé', hint: 'Le véhicule que ce décor est, sans son attelage ni son équipage : il en prend le modèle' },
    volume: { label: 'Recette volumique', hint: 'Primitives (caisse/cylindre/prisme) composant le rendu volumique du décor — cotes en mètres' },
    places: { label: 'Places', hint: 'Où l’on dort, s’assoit ou travaille : usage, ancre, orientation et case d’abord de chaque place offerte par le décor' },
    svg: {
      label: 'Dessin',
      hint: 'Le dessin vectoriel du décor vu de trois quarts, nu : sans métadonnées, sans nom posé sur ses formes ni marque d’un logiciel de dessin, sur fond transparent, sans ombre portée. Il tient dans un cadre de 180 de large sur 220 de haut (viewBox « -90 -200 180 220 »), ou de 360 sur 320 pour un décor de plusieurs cases (« -180 -260 360 320 ») ; son origine est celle de sa recette volumique, une case s’y étend de 46 à gauche et à droite, de 23 en haut et en bas, et il se dessine au cap S de sa recette (l’hôte le retourne aux caps E et O). Un décor sans dessin se montre par son volume.',
    },
  },
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison:
          'catalogue des placeables de décor (art, pas règle) — aucune catégorie du Codex ne l’expose, aucun écran ne l’écrit : il s’édite au fichier `src/data/props.json`',
      },
    },
    edit: { none: 'catalogue d’art, édité au fichier `src/data/props.json` — aucun écran ne l’écrit (la palette de l’éditeur de carte le LIT)', dataset: 'props' },
  },
  {
    // `volume` : cap cardinal seul (`defs-scenes/scene.ts`, `porteLeMarqueur`).
    espace: { marqueurs: ['volume'] },
    /** LDB 74 l.43/56/58 ; LDB 14 l.72/81/86 ; LDB 19 l.40 */
    affinerEntree: (entree) =>
      affinerAvecCatalogues(entree.superRefine((v, ctx) => {
        const e = v as { id: string; light?: unknown; cover?: unknown; opaque?: unknown; corruptionExposure?: unknown; source?: unknown; maison?: unknown; svg?: string };
        const refus = e.svg === undefined || REPERES_D_UN_DECOR.some((r) => refusDeSvg(e.svg!, r) === null) ? null : `${refusDeSvg(e.svg, 'decor')}, ou « ${Object.values(REPERES['decor-grand']).join(' ')} » pour un grand décor`;
        if (refus) ctx.addIssue({ code: 'custom', path: ['svg'], message: `${e.id} : le dessin ${refus}` });
        const regles = (['light', 'cover', 'opaque', 'corruptionExposure'] as const).filter((k) => e[k] !== undefined);
        if (regles.length && e.source === undefined && (typeof e.maison !== 'string' || !e.maison))
          ctx.addIssue({
            code: 'custom',
            path: ['maison'],
            message: `${e.id} : ${regles.join('/')} sans provenance — un champ de RÈGLE porte \`source\` (le folio) ou \`maison\` (l’étalon dont il est extrapolé)`,
          });
      }), (lire) => {
        const cat = lire.catalogueLu('trapping');
        return (v, ctx) => {
          const { id, objet } = v as { id: string; objet?: { id: string } };
          const fiche = entreeDe('trappings', objet?.id, cat());
          if (objet && !(fiche?.lecture && 'famille' in fiche.lecture) && !fiche?.passive?.some((o) => o.op === 'aura'))
            ctx.addIssue({ code: 'custom', path: ['objet'], message: `${id} : l’objet posé « ${objet.id} » ne joue rien, ni aura ni rune à frapper` });
        };
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
