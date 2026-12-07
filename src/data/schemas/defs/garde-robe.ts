/**
 * Schéma de `garde-robe.json` — LA garde-robe des éléments 3D (#2972 v4, #3114, #3113) : les clés des
 * éléments portés sur le corps (têtes, coiffures, tenues, pièces), collection à discriminant `kind`, la NATURE d'une ligne (doctrine
 * `user-direction-fusion-json-par-type`), patron `defs/materials.ts`.
 *
 * - `tete` : la tête d'une race de rendu, dont l'`id` est celui de cette race (`raceAppearance.json`, #3113) ;
 *   aucune autre ligne ne porte un id de race.
 * - `corps` (#6433) : le corps d'une espèce sans base humanoïde, que nomme `planDeBestiaire.corps` ; son dessin `svg`,
 *   au repère `-50 -130 100 150` de la figurine qu'il ne déborde pas, le `pointDeTete` où se tient sa tête dans ce
 *   repère, et le `sommet`, ordonnée du haut de son dessin, entre le haut du repère et le point de tête.
 * - `coiffure` : une coiffure, non sexuée (#3113).
 * - `tenue` : une tenue portée sur le corps, que revêt l'ensemble qui l'habille (#3116), et les `carrieres` dont elle est
 *   la tenue de base ou de leur culte (#3456, #5408), avec ses couleurs, sa coiffure et ses `variantesPieces` : par pièce
 *   portée, celle de son ensemble comme celle d'une armure, la variante qu'en porte la carrière (#6434, `varierSesPieces`).
 * - `emplacement` : un point d'accroche d'accessoire, avec son rôle éventuel dans le couvre-chef.
 * - `piece` : une pièce d'habit (`categorie`) ; une pièce d'`accessoire` nomme son `emplacement` de montage,
 *   un vêtement peut nommer l'emplacement qu'il habille ; une pièce d'`armure` peut nommer les `localisations` qu'elle couvre
 *   (LDB 13 l.140-145), qu'une armure portée qui les couvre revêt (#3456).
 * - `variante` (#3446) : une autre apparence de la `piece` qu'elle nomme, sans en recopier la catégorie ni
 *   l'emplacement ; un élément 3D de variante porte la clé `{ piece: <id de variante> }`.
 * - `ensemble` : ce qu'`habille` (référence typée `{ id, type }` : un objet ou une tenue de cette garde-robe) revêt, la liste ordonnée de ses `pieces` ; un même `habille` ne figure qu'une fois.
 * - `embleme` (#3111) : un dessin posé au montage sur les surfaces `blason` d'un élément (`hotes/godot/pont/CONTRAT.md`,
 *   « Atelier 3D ») ; `svg` est un document SVG complet, couleurs comprises, à `viewBox` carré.
 *
 * Tout `svg` est un document nu : ni `<metadata>`, ni attribut `id`, ni espace de noms préfixé (`refusDeSvg`).
 *
 * Les références internes (`emplacement` `{ id }`, `pieces`) résolvent au parse contre les sous-listes
 * discriminées de l'espace `garde-robe.json` (`ref`/`refs` à `sousListe`) ; l'`id` de chaque ligne, contre
 * `raceAppearance.json`.
 */
import { z } from 'zod';
import { document } from '../grammaire/document';
import { affinerAvecCatalogues, recordDIds, ref, refMorte, refs, refTypee } from '../grammaire/ref';
import { couleursSchema, enumNomme, hitLocationSchema, pointDuPlanSchema } from '../grammaire/valeurs';
import type { IdsParEspace } from '../_ids.generated';
import { estObjet } from '../../../lib/objet.mjs';

export const file = 'garde-robe.json';
export const famille = 'entite';

/** Valeurs du discriminant `kind`. */
const LIBELLES_DE_KIND = {
  tete: 'Tête',
  coiffure: 'Coiffure',
  tenue: 'Tenue',
  emplacement: 'Emplacement',
  piece: 'Pièce',
  variante: 'Variante',
  ensemble: 'Ensemble',
  embleme: 'Emblème',
  corps: 'Corps',
} as const;

/** Catégories d'une pièce. */
const LIBELLES_DE_CATEGORIE = {
  vetement: 'Vêtement',
  armure: 'Armure',
  accessoire: 'Accessoire',
} as const;

/** Catégorie d'une pièce de garde-robe. */
export type CategorieDePiece = keyof typeof LIBELLES_DE_CATEGORIE;

/**
 * Clés de CHARGE par `kind` (`espace.chargeParDiscriminant`) — la déclaration dont `refusDeCharge`
 * (`grammaire/collection-cle.ts`) tire ses DEUX verdicts au parse (requis manquant, clé étrangère), et
 * `document()` le type de chaque `kind`.
 */
const chargeParDiscriminant = {
  tete: [],
  coiffure: [],
  tenue: ['carrieres', 'dieux', 'couleurs', 'coiffure', 'variantesPieces'],
  emplacement: ['couvreChef'],
  piece: ['categorie', 'emplacement', 'localisations'],
  variante: ['piece'],
  ensemble: ['habille', 'pieces'],
  embleme: ['svg'],
  corps: ['svg', 'pointDeTete', 'sommet'],
} as const satisfies Record<Kind, readonly string[]>;

/** Clés EXIGÉES d'un `kind` qui n'exige pas toute sa charge (`espace.requisesParDiscriminant`) ; le reste de sa charge
 *  y est optionnel. */
const requisesParDiscriminant = {
  tenue: [],
  emplacement: [],
  piece: ['categorie'],
} as const satisfies { readonly [K in keyof typeof chargeParDiscriminant]?: readonly (typeof chargeParDiscriminant)[K][number][] };

/** Une nature de ligne. */
type Kind = keyof typeof LIBELLES_DE_KIND;

/** Une ligne d'une autre nature qu'une pièce. */
type HorsPiece = { kind: Exclude<Kind, 'piece'> };

/** L'id d'une ligne lue, pour un message. */
const idLu = (ligne: unknown): string => String(estObjet(ligne) ? ligne.id : ligne);

/** Ce qui peut précéder la racine d'un document SVG : prologue XML, commentaire, doctype (sous-ensemble interne compris). */
const PROLOGUE_SVG = /^(?:\s+|<\?xml\b[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE\b[^>[]*(?:\[[\s\S]*?\])?\s*>)*/;

/** La valeur de l'attribut `nom` de la balise ouvrante `ouverture`, entre guillemets ou apostrophes, `null` s'il manque. */
const attribut = (ouverture: string, nom: string): string | null => {
  const trouve = new RegExp(`\\s${nom}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(ouverture);
  return trouve ? (trouve[1] ?? trouve[2]) : null;
};

/** Une longueur SVG lue en nombre et unité, `px` valant l'absence d'unité ; `null` si elle n'en est pas une. */
const longueur = (valeur: string): string | null => {
  const lue = /^\s*([+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(px|pt|pc|mm|cm|in|em|ex|%)?\s*$/i.exec(valeur);
  return lue && Number(lue[1]) > 0 ? `${Number(lue[1])}${(lue[2] ?? 'px').toLowerCase()}` : null;
};

/** Une nature de ligne qui porte un dessin `svg`. */
type NatureDessinee = 'embleme' | 'corps';

/** Le repère d'un corps : le `viewBox` exact de la figurine, de coin (`x`, `y`), `largeur` × `hauteur`, sol en y = 0. */
const REPERE_DU_CORPS = { x: -50, y: -130, largeur: 100, hauteur: 150 } as const;

/** Le refus d'un `svg` de la nature `kind` qui n'est pas un document `<svg …>…</svg>` nu (sans `<metadata>`, sans
 *  attribut `id`, sans espace de noms préfixé) ou qui sort de son repère, `null` sinon. Le repère d'un corps est son
 *  `viewBox` exact (`REPERE_DU_CORPS`) ; celui d'un emblème, un `viewBox` carré à taille intrinsèque carrée :
 *  `width` et `height`, chacun remplacé à défaut par le côté du `viewBox`, la taille que l'hôte Godot rastérise
 *  (`hotes/godot/pont/CONTRAT.md`, « Atelier 3D »). */
function refusDeSvg(svg: string, kind: NatureDessinee): string | null {
  const corps = svg.replace(PROLOGUE_SVG, '').trimEnd();
  const ouverture = /^<svg\b(?:[^>"']|"[^"]*"|'[^']*')*>/.exec(corps);
  if (!ouverture || !corps.endsWith('</svg>')) return 'n’est pas un document « <svg …>…</svg> »';
  if (/<metadata\b/.test(corps)) return 'porte un bloc <metadata>, document nu attendu';
  if (/\sid\s*=/.test(corps)) return 'porte un attribut id, document nu attendu';
  const prefixe = /\sxmlns:([\w.-]+)\s*=/.exec(corps);
  if (prefixe) return `déclare l’espace de noms « ${prefixe[1]} », document nu attendu`;
  const valeur = attribut(ouverture[0], 'viewBox');
  if (kind === 'corps') {
    const attendu = Object.values(REPERE_DU_CORPS).join(' ');
    if (valeur === null) return `n’a pas de viewBox, « ${attendu} » attendu`;
    return valeur.trim().split(/[\s,]+/).map(Number).join(' ') === attendu ? null : `porte le viewBox « ${valeur} », « ${attendu} » attendu`;
  }
  if (valeur === null) return 'n’a pas de viewBox, carré attendu';
  const nombres = valeur.trim().split(/[\s,]+/).map(Number);
  if (nombres.length !== 4 || !nombres.every(Number.isFinite)) return `porte le viewBox « ${valeur} », quatre nombres attendus`;
  const [, , largeur, hauteur] = nombres;
  if (!(largeur > 0) || largeur !== hauteur) return `porte le viewBox « ${valeur} », carré attendu`;
  const cote = String(largeur);
  const [w, h] = [attribut(ouverture[0], 'width') ?? cote, attribut(ouverture[0], 'height') ?? cote];
  const [lw, lh] = [longueur(w), longueur(h)];
  if (lw === null || lw !== lh) return `a pour taille intrinsèque « ${w} × ${h} » (width et height, côté du viewBox à défaut), carrée attendue`;
  return null;
}

/** Le nom d'une nature dessinée dans un message de refus. */
const NOM_DE_LA_NATURE: Readonly<Record<NatureDessinee, string>> = { embleme: 'l’emblème', corps: 'le corps' };

/** Par pièce portée, l'apparence qu'elle prend : une de ses variantes de la garde-robe (#3446) ; absente, la pièce
 *  elle-même. Champ d'une tenue et d'un preset de personnage (`defs/presets-de-personnage.ts`). */
export const variantesPiecesSchema = recordDIds('gardeRobe', ref('gardeRobe', undefined, 'variante'), 'piece');

/** La valeur de chaque clé de `variantes` est une variante de cette pièce (`pieceDeLaVariante`) ; l'issue va sous `chemin`,
 *  à la clé fautive. */
export function varierSesPieces(
  variantes: Readonly<Partial<Record<string, { id: string }>>> | undefined,
  pieceDeLaVariante: (variante: string) => string | undefined,
  ctx: z.RefinementCtx,
  chemin: readonly (string | number)[] = [],
): void {
  for (const [piece, variante] of Object.entries(variantes ?? {})) {
    const de = variante && pieceDeLaVariante(variante.id);
    if (de !== undefined && de !== piece)
      ctx.addIssue({ code: 'custom', path: [...chemin, 'variantesPieces', piece], message: `« ${variante!.id} » est une variante de « ${de} », pas de « ${piece} ».` });
  }
}

/** Ce qu'un ensemble habille : un objet, ou une tenue de la sous-liste `tenue` de cette garde-robe (#3116, #3456). */
const habilleSchema = refTypee(enumNomme({ trapping: 'Objet', tenue: 'Tenue' }), { tenue: { type: 'gardeRobe', sousListe: 'tenue' } });

/** Clé d'unicité d'un `habille` : le couple `{ type, id }` (garde de doublon, index `ensembleDe` de `schemas/catalogue/garde-robe.ts`). */
export function cleDHabille(h: HabilleDEnsemble): string {
  return JSON.stringify([h.type, h.id]);
}

const doc = document(
  'garde-robe',
  famille,
  {
    kind: enumNomme(LIBELLES_DE_KIND),
    categorie: enumNomme(LIBELLES_DE_CATEGORIE).optional(),
    emplacement: ref('gardeRobe', undefined, 'emplacement').optional(),
    couvreChef: enumNomme({ principal: 'Principal', ornement: 'Ornement' }).optional(),
    piece: ref('gardeRobe', undefined, 'piece').optional(),
    localisations: z.array(hitLocationSchema).min(1).optional(),
    carrieres: refs('career', { min: 1 }).optional(),
    dieux: refs('god', { min: 1 }).optional(),
    couleurs: couleursSchema.optional(),
    coiffure: ref('gardeRobe', undefined, 'coiffure').optional(),
    habille: habilleSchema.optional(),
    pieces: refs('gardeRobe', { min: 1, sousListe: 'piece' }).optional(),
    variantesPieces: variantesPiecesSchema.optional(),
    svg: z.string().optional(),
    pointDeTete: pointDuPlanSchema.optional(),
    sommet: z.number().optional(),
  },
  {
    kind: { label: 'Nature', hint: 'Tête, coiffure, tenue, emplacement d’accessoire, pièce d’habit, variante de pièce, ensemble, emblème ou corps — les clés admises en dépendent' },
    categorie: { label: 'Catégorie', hint: 'Vêtement, armure ou accessoire' },
    emplacement: { label: 'Emplacement', hint: 'Point d’accroche d’un accessoire ou emplacement habillé par un vêtement' },
    couvreChef: { label: 'Rôle dans le couvre-chef', hint: 'Le point principal occupe la tête. Le point d’ornement cède avec le couvre-chef de la tenue.' },
    piece: { label: 'Pièce', hint: 'La pièce dont la variante est une autre apparence' },
    localisations: { label: 'Localisations', hint: 'Localisations que couvre une pièce d’armure, revêtue par l’armure portée qui les couvre' },
    carrieres: { label: 'Carrières', hint: 'Carrières dont c’est la tenue' },
    dieux: { label: 'Dieux', hint: 'Cultes qui portent cette tenue de carrière' },
    couleurs: { label: 'Couleurs', hint: 'Couleurs de la tenue par emplacement de palette' },
    coiffure: { label: 'Coiffure', hint: 'Coiffure portée avec la tenue' },
    habille: { label: 'Habille', hint: 'L’objet ou la tenue que l’ensemble revêt' },
    pieces: { label: 'Pièces', hint: 'Pièces de l’ensemble, dans l’ordre' },
    variantesPieces: { label: 'Variantes des pièces', hint: 'Apparence d’une pièce portée, de l’ensemble de la tenue ou d’une armure ; absente, la pièce elle-même' },
    svg: {
      label: 'Dessin',
      hint: 'Le dessin vectoriel, nu : sans métadonnées, sans nom posé sur ses formes ni marque d’un logiciel de dessin, sur fond transparent. Un emblème est carré. Un corps tient dans le cadre de la figurine, 100 de large sur 150 de haut, les pieds sur la ligne du sol, tourné vers la droite ; ses couleurs suivent la palette de la créature.',
    },
    pointDeTete: { label: 'Point de tête', hint: 'Où se tient la tête du corps dans le cadre de son dessin : à droite du centre en positif, au-dessus de la ligne du sol en négatif' },
    sommet: { label: 'Sommet', hint: 'Le haut du dessin du corps, au-dessus de la ligne du sol en négatif : entre le haut du cadre, à −130, et le point de tête. La barre de vie se pose au-dessus.' },
  },
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison:
          'garde-robe des éléments 3D, clés des têtes, coiffures, tenues, pièces portées et emblèmes (art, pas règle) — aucune catégorie du Codex ne l’expose, aucun écran ne l’écrit : elle s’édite au fichier `src/data/garde-robe.json`',
      },
    },
    edit: { none: 'vocabulaire d’art (têtes, coiffures, tenues, pièces portées, emblèmes), édité au fichier `src/data/garde-robe.json` — aucun écran ne l’écrit', dataset: 'gardeRobe' },
  },
  {
    espace: { discriminant: 'kind', chargeParDiscriminant, requisesParDiscriminant },
    affinerEntree: (entree) =>
      affinerAvecCatalogues(
        entree
          .refine((e): e is HorsPiece | { localisations?: undefined } | { categorie: 'armure' } => e.kind !== 'piece' || !Array.isArray(e.localisations) || !e.localisations.length || e.categorie === 'armure', {
            path: ['localisations'],
            error: (iss) => `garde-robe : la pièce « ${idLu(iss.input)} » n’est pas une armure — elle ne couvre aucune localisation.`,
          })
          .refine(
            (e): e is HorsPiece | { categorie: 'accessoire'; emplacement: object } | { categorie: 'vetement' } | { categorie: 'armure'; emplacement?: undefined } =>
              e.kind !== 'piece' || e.categorie === 'vetement' || (e.categorie === 'accessoire') === (e.emplacement !== undefined),
            {
              path: ['emplacement'],
              error: (iss) =>
                estObjet(iss.input) && iss.input.categorie === 'accessoire'
                  ? `garde-robe : la pièce d’accessoire « ${idLu(iss.input)} » EXIGE son emplacement.`
                  : `garde-robe : la pièce d’armure « ${idLu(iss.input)} » ne porte aucun emplacement.`,
            },
          ),
        (lire) => {
          const { ids: idsDeRaceDeRendu } = lire.catalogue('raceAppearance');
          return (v, ctx) => {
            const e = v as Record<string, unknown> & { id: string; kind: Kind };
            if (e.kind === 'piece') {
              const localisations = (e.localisations ?? []) as readonly string[];
              const repetees = localisations.filter((l, i) => localisations.indexOf(l) !== i);
              if (repetees.length) ctx.addIssue({ code: 'custom', path: ['localisations'], message: `garde-robe : la pièce « ${e.id} » répète ${repetees.join(', ')}.` });
            }
            if ((e.kind === 'tete') !== idsDeRaceDeRendu().has(e.id))
              ctx.addIssue({
                code: 'custom',
                path: ['id'],
                message:
                  e.kind === 'tete'
                    ? `garde-robe : la tête « ${e.id} » porte l’id de sa race de rendu — ${refMorte('raceAppearance', e.id)}`
                    : `garde-robe : « ${e.id} » (kind « ${e.kind} ») porte l’id d’une race de rendu (raceAppearance.json), que seule une tête porte.`,
              });
            if ((e.kind === 'embleme' || e.kind === 'corps') && typeof e.svg === 'string') {
              const refus = refusDeSvg(e.svg, e.kind);
              if (refus) ctx.addIssue({ code: 'custom', path: ['svg'], message: `garde-robe : ${NOM_DE_LA_NATURE[e.kind]} « ${e.id} » ${refus}.` });
            }
            if (e.kind === 'corps' && typeof e.sommet === 'number' && estObjet(e.pointDeTete) && typeof e.pointDeTete.y === 'number') {
              const [haut, tete] = [REPERE_DU_CORPS.y, e.pointDeTete.y];
              if (e.sommet < haut || e.sommet > tete)
                ctx.addIssue({ code: 'custom', path: ['sommet'], message: `garde-robe : le corps « ${e.id} » porte le sommet ${e.sommet}, entre ${haut} et son point de tête (${tete}) attendu.` });
            }
            if (e.kind === 'tenue' && e.dieux !== undefined && e.carrieres === undefined)
              ctx.addIssue({ code: 'custom', path: ['dieux'], message: `garde-robe : la tenue « ${e.id} » porte un culte sans carrière.` });
            if (e.kind === 'ensemble') {
              const pieces = (e.pieces ?? []) as readonly string[];
              const doublons = pieces.filter((p, i) => pieces.indexOf(p) !== i);
              if (doublons.length)
                ctx.addIssue({ code: 'custom', path: ['pieces'], message: `garde-robe : l’ensemble « ${e.id} » répète ${doublons.join(', ')}.` });
            }
          };
        },
      ),
    affinerDataset: (dataset) => dataset.superRefine((v, ctx) => {
      const lignes = v as readonly {
        id: string;
        kind: Kind;
        carrieres?: readonly string[];
        dieux?: readonly string[];
        habille?: HabilleDEnsemble;
        piece?: { id: string };
        variantesPieces?: Readonly<Partial<Record<string, { id: string }>>>;
      }[];
      const pieceDeLaVariante = new Map<string, string>();
      const ensembles = new Map<string, string>();
      const tenues = new Map<string, string>();
      for (const [i, e] of lignes.entries()) {
        if (e.kind === 'ensemble' && e.habille !== undefined) {
          const cle = cleDHabille(e.habille);
          const premier = ensembles.get(cle);
          if (premier === undefined) ensembles.set(cle, e.id);
          else ctx.addIssue({ code: 'custom', path: [i, 'habille'], message: `garde-robe : les ensembles « ${premier} » et « ${e.id} » habillent tous deux { id: « ${e.habille.id} », type: « ${e.habille.type} » }.` });
        }
        if (e.kind === 'variante' && e.piece !== undefined) pieceDeLaVariante.set(e.id, e.piece.id);
        if (e.kind !== 'tenue') continue;
        for (const [j, carriere] of (e.carrieres ?? []).entries()) {
          for (const dieu of e.dieux ?? [null]) {
            const cle = JSON.stringify([carriere, dieu]);
            const premiere = tenues.get(cle);
            if (premiere === undefined) tenues.set(cle, e.id);
            else {
              const culte = dieu === null ? '' : ` au culte « ${dieu} »`;
              ctx.addIssue({ code: 'custom', path: [i, 'carrieres', j], message: `garde-robe : la carrière « ${carriere} »${culte} a deux tenues, « ${premiere} » et « ${e.id} ».` });
            }
          }
        }
      }
      for (const [i, e] of lignes.entries()) {
        if (e.kind === 'tenue' && !ensembles.has(cleDHabille({ type: 'tenue', id: e.id as TenueId })))
          ctx.addIssue({ code: 'custom', path: [i, 'id'], message: `garde-robe : aucun ensemble n’habille la tenue « ${e.id} ».` });
        if (e.kind === 'tenue') varierSesPieces(e.variantesPieces, (id) => pieceDeLaVariante.get(id), ctx, [i]);
      }
    }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;

/** Id d'une tenue : la sous-liste `kind=tenue` de l'espace `garde-robe.json` (`npm run gen`). */
export type TenueId = IdsParEspace['garde-robe.json?kind=tenue'];

/** Id d'une pièce : la sous-liste `kind=piece` de l'espace `garde-robe.json` (`npm run gen`). */
export type PieceId = IdsParEspace['garde-robe.json?kind=piece'];

/** Id d'un corps : la sous-liste `kind=corps` de l'espace `garde-robe.json` (`npm run gen`). */
export type CorpsId = IdsParEspace['garde-robe.json?kind=corps'];

/** Id d'un emplacement : la sous-liste `kind=emplacement` de l'espace `garde-robe.json` (`npm run gen`). */
export type EmplacementId = IdsParEspace['garde-robe.json?kind=emplacement'];

/** Ce qu'un ensemble habille : un objet ou une tenue. */
export type HabilleDEnsemble = z.output<typeof habilleSchema>;
