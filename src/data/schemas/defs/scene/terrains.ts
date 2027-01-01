/**
 * Schéma de `terrains.json` — LE dataset des sols de la grille (#1690), consommé comme
 * `TerrainDef[]` (`EntreeDe`, `src/data/index.ts`). UNE forme, aucun discriminant : tous
 * les terrains portent les mêmes clés requises et se distinguent par leurs VALEURS.
 *
 * RÈGLE et RENDU dans la MÊME entrée : `walkable`/`priority`/`opaque`/`built` sont lus par la
 * walkability, le raccord d'arêtes et la Ligne de Vue ; `swatch`/`stops`/`detail`/`overlayProps`/
 * `solidHeightM` par les deux backends de rendu. Les scinder ferait deux catalogues à tenir
 * synchrones pour UN concept.
 *
 * PROVENANCE — chaque terrain porte le folio qui le décrit (`source`), ou sa raison `maison` : exactement l'une des deux
 * (`provenanceExclusive`).
 *
 * L'id du `<linearGradient>` SVG n'est PAS une donnée : il se dérive de l'id du terrain
 * (`terrainGradientId`, `src/gameIso/catalog/terrain.ts`) : deux terrains portant des `stops`
 * différents ne peuvent pas partager une rampe.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { GLYPHES_RESERVES, glyphesReservesEnClair } from '../../grammaire/carte-ascii';
import { couleurHexSchema } from '../../grammaire/valeurs/apparence';
import { detailRecipeSchema } from '../../grammaire/valeurs/variantes';
import { deckCoverSchema } from '../../grammaire/valeurs/combat';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { tuileDeMotifSchema } from '../../grammaire/valeurs/plages';
import { ref, refs } from '../../grammaire/ref';
import { kitDEscalierSchema } from './structureAppearance';
import type { RangeeDe } from '../../../../engine/ruleRefs';

/** La face d'une case qu'une tuile de motif habille : le losange du dessus, chaque étage des flancs d'une case levée, ou
 *  l'étage du sommet de ces flancs, qui porte ce qui déborde du dessus (gazon, mousse, corniche de neige). */
const faceDuMotif = enumNomme({ dessus: 'Tuile du dessus', flanc: 'Tuile du flanc', 'flanc-haut': 'Tuile du sommet du flanc' });

export const file = 'terrains.json';

/** Les RÔLES que le moteur adresse (#1789) : chacun porté par EXACTEMENT UNE entrée. */
export const ROLES_DES_TERRAINS = ['absence', 'bordDuMonde', 'coqueDeNavire'] as const;
export type RoleDeTerrain = (typeof ROLES_DES_TERRAINS)[number];
export const famille = 'entite';

/** Offset d'un arrêt de rampe : un POURCENTAGE entier `0%` à `100%`, tel que `<stop offset>` l'écrit. */
const offset = z
  .string()
  .regex(/^(?:100|[0-9]{1,2})%$/, 'offset d’arrêt : un pourcentage entier de 0% à 100% (ex. « 45% »)');

const doc = document(
  'terrains',
  famille,
  {
    walkable: z.boolean(),
    terrainDifficile: enumNomme({ profond: 'Terrain profond', boue: 'Boue' } satisfies Record<Exclude<RangeeDe<'neige-eau-terrain-difficile'>, 'esquive-en-terrain-profond'>, string>).optional(),
    passage: ref('regle').optional(),
    /** Les milieux de la case, en plus de ceux de la scène. CRB 115 l.292 */
    milieux: refs('milieu', { min: 1 }).optional(),
    priority: z.number().int().min(0),
    opaque: z.literal(true).optional(),
    /** LDB 14 l.72 */
    cover: deckCoverSchema.optional(),
    solide: z.literal(true).optional(),
    eau: z.literal(true).optional(),
    built: z.literal(true).optional(),
    absence: z.literal(true).optional(),
    bordDuMonde: z.literal(true).optional(),
    coqueDeNavire: z.literal(true).optional(),
    // Message NOMMANT la valeur refusée : le défaut zod (issue `too_big`) dit la BORNE, jamais le
    // glyphe qu'on lisait ni à quoi il sert.
    ascii: z
      .string()
      .length(1, {
        error: (iss) =>
          `glyphe d’authoring « ${String(iss.input)} » : UN SEUL caractère — c'est le char qui pose ce terrain dans une carte ASCII`,
      })
      .optional(),
    swatch: couleurHexSchema,
    // Record `offset → couleur` : un offset ne se répète pas sur une rampe. Au moins deux arrêts —
    // un dégradé d'un seul arrêt est un aplat, que `swatch` dit déjà.
    stops: z.record(offset, couleurHexSchema).refine((r) => Object.keys(r).length >= 2, {
      message: 'une rampe porte au moins DEUX arrêts (un seul est un aplat — c’est `swatch`)',
    }),
    detail: detailRecipeSchema.optional(),
    /** MyEdO/game#7949 */
    nature: enumNomme({ pre: 'Pré', chemin: 'Chemin', nappe: 'Nappe d’eau', terre: 'Terre battue', boue: 'Boue' }).optional(),
    overlayProps: refs('prop', { min: 1 }).optional(),
    solidHeightM: z.number().positive().optional(),
    matiere: ref('material', undefined, 'relief').optional(),
    appareil: ref('apparenceAppareillee').optional(),
    kitDEscalier: kitDEscalierSchema.optional(),
    motif: z.partialRecord(faceDuMotif, tuileDeMotifSchema).optional(),
  },
  {
    walkable: { label: 'Franchissable', hint: 'Le terrain se traverse à pied' },
    terrainDifficile: {
      label: 'Difficulté de combat',
      hint: 'La rangée de la règle « neige, eau, terrain difficile » que lit l’attaque (et l’Esquive) d’un combattant posé sur ce terrain — sol franchissable seulement',
    },
    passage: {
      label: 'Passage étroit',
      hint: 'La règle à passage (hauteur, espace clos) que subit qui se tient sur ce terrain — sol franchissable seulement',
    },
    milieux: { label: 'Milieux', hint: 'Les milieux où se tient qui est sur cette case, en plus de ceux de la scène' },
    priority: {
      label: 'Précédence de raccord',
      hint: 'Un terrain de priorité plus haute déborde sur ses voisins de priorité plus basse',
    },
    opaque: { label: 'Bloque la vue', hint: 'Coupe la Ligne de Vue (couvert total, brouillard de vision)' },
    cover: { label: 'Couvert', hint: 'Degré de couvert qu’une case traversée par le tir donne à sa cible' },
    solide: { label: 'Plein de matière', hint: 'Roche, mur ou futaie : seul le traverse, sans s’y arrêter, qui passe les obstacles solides' },
    eau: { label: 'Eau où l’on nage', hint: 'Une rivière, une mer, une mare : qui s’y trouve sans pont sous lui y nage' },
    built: {
      label: 'Surface bâtie',
      hint: 'Ouvrage construit qui PORTE l’étage posé dessus — absent : sol nu, un étage posé dessus est signalé par `map:check`',
    },
    absence: {
      label: 'Rôle : absence de tuile',
      hint: 'La non-tuile — ce qu’une couche porte là où rien n’est bâti ; UN SEUL terrain porte ce rôle',
    },
    bordDuMonde: {
      label: 'Rôle : bord du monde',
      hint: 'Ce que la grille rend au-delà de ses bornes ; UN SEUL terrain porte ce rôle',
    },
    coqueDeNavire: {
      label: 'Rôle : coque d’un navire posé',
      hint: 'Ce que la pose d’un navire met sous ses ponts, dans les cases de la scène qu’elle ne pose pas ; UN SEUL terrain porte ce rôle',
    },
    ascii: {
      label: 'Glyphe d’authoring',
      hint: 'Le caractère qui pose ce terrain dans une carte ASCII — un seul, jamais un mot de la grammaire du plan (mur, porte, fenêtre, diagonale, jonction, fond)',
    },
    swatch: { label: 'Teinte d’aperçu', hint: 'Couleur `#rrggbb` de la palette de l’éditeur et des faces du monde volumique' },
    stops: {
      label: 'Arrêts du dégradé',
      hint: 'Rampe peinte par le rendu affine : offset en pourcentage → couleur `#rrggbb`',
    },
    detail: { label: 'Recette de détail' },
    nature: { label: 'Nature en trois dimensions', hint: 'Ce que son sol fait pousser et peindre dans une ville en 3D' },
    overlayProps: {
      label: 'Décors posés sur les tuiles',
      hint: 'Décors volumiques dont chaque case du terrain reçoit un seul, avec son orientation, choisis par la position de la case (ex. les essences du sous-bois) — présentation seule',
    },
    solidHeightM: {
      label: 'Hauteur du bloc plein',
      hint: 'Le terrain se rend comme un bloc plein de cette hauteur en mètres ; celle d’un mur vaut la constante de hauteur de mur du rendu (`src/gameIso/iso.ts`)',
    },
    matiere: {
      label: 'Matière des flancs du bloc',
      hint: 'Matière de relief (`materials.json`) peinte sur les faces verticales du bloc plein — à renseigner si et seulement si le terrain porte une hauteur de bloc plein',
    },
    appareil: {
      label: 'Appareil des flancs',
      hint: 'L’apparence de structure (`structureAppearance.json`) dont l’hôte 2D dessine l’appareil sur les flancs d’une case levée de ce terrain : ses assises (`detail.courses`) à sa teinte de face. Une case crénelée prend celui de sa crénelure. Celui de la coque d’un navire est aussi l’apparence des cloisons nues de ses ponts.',
    },
    kitDEscalier: {
      label: 'Famille du kit d’escalier',
      hint: 'Les pièces 3D (limon, rampe) que l’immersion pose sur les côtés d’une volée de ce terrain — à renseigner si et seulement si le terrain est bâti sans bloc plein',
    },
    motif: {
      label: 'Motif du plateau 2D',
      hint: 'Les tuiles vectorielles nues, carrées (cadre « 0 0 64 64 », raccord sans couture d’un bord à l’autre), que l’hôte 2D pose sur le dessus de ses cases et sur les flancs de ses cases levées (l’étage du sommet de ces flancs prend sa tuile propre s’il en a une, qui porte ce qui déborde du dessus), teintes par les variables CSS --clair et --sombre (ses deux tons) et --teinte (celle de la case). Un terrain sans motif se montre par sa teinte et ses marques.',
    },
  },
  {
    codex: { keys: ['terrains'] },
    edit: { dataset: 'terrains' },
  },
  {
    provenanceExclusive: true,
    // Chaque RÔLE que le moteur ADRESSE (#1789) est porté par EXACTEMENT UNE entrée : `absence` (la
    // non-tuile des couches sans bâti), `bordDuMonde` (ce que la grille rend au-delà de ses bornes) et
    // `coqueDeNavire` (ce que la pose d'un navire met sous ses ponts, #4106).
    // C'est une propriété de la COLLECTION : un refine d'ENTRÉE ne sait pas compter ses voisines.
    affinerDataset: (dataset) =>
      dataset.superRefine((v, ctx) => {
        const entrees = (Array.isArray(v) ? v : []) as readonly Record<string, unknown>[];
        for (const role of ROLES_DES_TERRAINS) {
          const porteurs = entrees.filter((e) => e[role] === true).map((e) => (typeof e.id === 'string' ? e.id : '?'));
          if (porteurs.length === 1) continue;
          ctx.addIssue({
            code: 'custom',
            path: [],
            message:
              `rôle « ${role} » : EXACTEMENT UNE entrée de \`terrains.json\` doit le porter — ` +
              `${porteurs.length} mesurée(s)${porteurs.length ? ` : ${porteurs.join(', ')}` : ''}`,
          });
        }
        // Le GLYPHE d'authoring (`ascii`) est une clé de LECTURE : `asciiMap` en dérive la légende de
        // base d'un plan. Deux entrées au même glyphe rendraient la carte dépendante de l'ordre
        // d'écriture ; un glyphe de la GRAMMAIRE (mur, porte, fenêtre, diagonale, jonction, fond)
        // serait lu comme une arête ou le fond, jamais comme ce terrain.
        const parGlyphe = new Map<string, string[]>();
        for (const [i, e] of entrees.entries()) {
          if (typeof e.ascii !== 'string') continue;
          const id = typeof e.id === 'string' ? e.id : '?';
          parGlyphe.set(e.ascii, [...(parGlyphe.get(e.ascii) ?? []), id]);
          if (GLYPHES_RESERVES.has(e.ascii))
            ctx.addIssue({
              code: 'custom',
              path: [i, 'ascii'],
              message:
                `glyphe « ${e.ascii} » (terrain « ${id} ») : RÉSERVÉ par la grammaire de la carte ASCII ` +
                `(${glyphesReservesEnClair()}) — la lecture du plan y verrait une arête ou le fond`,
            });
        }
        for (const [glyphe, ids] of parGlyphe) {
          if (ids.length < 2) continue;
          ctx.addIssue({
            code: 'custom',
            path: [],
            message: `glyphe « ${glyphe} » : déclaré par ${ids.length} terrains (${ids.join(', ')}) — un glyphe d'authoring en désigne UN SEUL`,
          });
        }
      }),
    // Les `<stop>` d'un `<linearGradient>` se lisent DANS L'ORDRE D'ÉMISSION : SVG clampe un offset
    // qui recule sur son prédécesseur, et l'arrêt devient inerte sans un mot. L'ordre est donc une
    // contrainte de la DONNÉE, pas une convention d'écriture — les émetteurs trient en plus
    // (`terrainStopsOrdonnes`, `src/noyau/monde/terrain/index.ts`).
    affinerEntree: (entree) =>
      entree.superRefine((v, ctx) => {
        const e = v as { id?: unknown; stops?: unknown; solidHeightM?: unknown; matiere?: unknown; built?: unknown; kitDEscalier?: unknown; walkable?: unknown; terrainDifficile?: unknown; passage?: unknown };
        // La MATIÈRE des flancs (#1691) n'existe que là où il y a des flancs : `solidHeightM` ⇔
        // `matiere`. Sans cette équivalence, un bloc muet reviendrait à laisser le builder choisir.
        const nom = typeof e.id === 'string' ? e.id : '?';
        if (e.solidHeightM !== undefined && e.matiere === undefined)
          ctx.addIssue({
            code: 'custom',
            path: ['matiere'],
            message: `terrain « ${nom} » : un terrain à BLOC PLEIN (\`solidHeightM\`) EXIGE la matière de ses flancs (\`matiere\`) — le rendu ne la choisit plus`,
          });
        // Seul un sol praticable reçoit une `terrainDifficile` ou un `passage`. LDB 14 l.82 ; #6163 ; LSS 38 l.13-27
        for (const champ of ['terrainDifficile', 'passage'] as const)
          if (e[champ] !== undefined && e.walkable === false)
            ctx.addIssue({
              code: 'custom',
              path: [champ],
              message: `terrain « ${nom} » : \`${champ}\` se lit sous les pieds d'un combattant — ce terrain n'est pas franchissable`,
            });
        if (e.solidHeightM === undefined && e.matiere !== undefined)
          ctx.addIssue({
            code: 'custom',
            path: ['matiere'],
            message: `terrain « ${nom} » : \`matiere\` peint les flancs d'un BLOC PLEIN — sans \`solidHeightM\`, ce terrain n'en a aucun`,
          });
        // Les MARCHES ne se dessinent que sur un sol bâti qu'on rejoint à pied (`dessusDe`, `rejointAPied`,
        // `src/noyau/monde/volume/pente.ts`) : la famille du kit d'escalier ⇔ `built` sans `solidHeightM`.
        const porteDesMarches = e.built === true && e.solidHeightM === undefined;
        if (porteDesMarches !== (e.kitDEscalier !== undefined))
          ctx.addIssue({
            code: 'custom',
            path: ['kitDEscalier'],
            message: porteDesMarches
              ? `terrain « ${nom} » : un terrain BÂTI sans bloc plein porte des marches — il EXIGE la famille de son kit d'escalier (\`kitDEscalier\`)`
              : `terrain « ${nom} » : \`kitDEscalier\` habille les marches d'un terrain BÂTI sans bloc plein — ce terrain n'en porte aucune`,
          });
        const offsets = Object.keys((e.stops ?? {}) as object);
        const paliers = offsets.map((o) => Number.parseInt(o, 10));
        if (paliers.every((n, i) => i === 0 || n > paliers[i - 1])) return;
        ctx.addIssue({
          code: 'custom',
          path: ['stops'],
          message:
            `terrain « ${typeof e.id === 'string' ? e.id : '?'} » : les arrêts de la rampe sont écrits ` +
            `${offsets.join(' → ')} — un offset doit être STRICTEMENT plus grand que le précédent`,
        });
      }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
