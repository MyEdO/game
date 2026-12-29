import { nommerChamps } from '../../grammaire/meta';
/**
 * Schéma de `structureAppearance.json` — apparence PARTAGÉE d'une structure d'arête (mur/porte),
 * consommée comme `StructureAppearanceDef[]` (`EntreeDe`, `src/data/index.ts`). Chaque champ
 * est une COULEUR ou une mesure que le rendu lit par PARTIE de mur (`wallPartColor`).
 */
import { tableTotale } from '../../../../lib/tableTotale';
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { detailRecipeSchema } from '../../grammaire/valeurs/variantes';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { WALL_PARTS, type WallPart } from '../../structureAppearance.types';
import { PIECES_D_ARETE, POSITIONS_DANS_L_OUVERTURE } from '../../piecesDArete';
import { refusDeSvg } from '../../grammaire/svg';

/** Le libellé de chaque pièce d'arête (`PIECES_D_ARETE`) et de chaque place dans une ouverture de plusieurs arêtes. */
export const NOM_DE_LA_PIECE = { mur: 'Mur', 'porte-fermee': 'Porte fermée', 'porte-ouverte': 'Porte ouverte', fenetre: 'Fenêtre', 'fenetre-close': 'Fenêtre aux volets clos', breche: 'Brèche', echelle: 'Échelle' } as const satisfies Record<(typeof PIECES_D_ARETE)[number], string>;
const NOM_DE_LA_PLACE = { gauche: 'à gauche', milieu: 'au milieu', droite: 'à droite' } as const satisfies Record<Exclude<(typeof POSITIONS_DANS_L_OUVERTURE)[number], 'seule'>, string>;

/** Les clés d'un dessin de pièce d'arête : la pièce (`PIECES_D_ARETE`), pour toute place dans son ouverture, ou
 *  `<pièce>--<place>` pour sa seule place `gauche`, `milieu` ou `droite` d'une ouverture de plusieurs arêtes
 *  (`POSITIONS_DANS_L_OUVERTURE`), comme les nœuds des kits 3D. */
const cleDeDessinDArete = enumNomme(Object.fromEntries(PIECES_D_ARETE.flatMap((piece) => [
  [piece, NOM_DE_LA_PIECE[piece]],
  ...Object.entries(NOM_DE_LA_PLACE).map(([place, nom]) => [`${piece}--${place}`, `${NOM_DE_LA_PIECE[piece]} ${nom}`]),
])) as Record<(typeof PIECES_D_ARETE)[number] | `${(typeof PIECES_D_ARETE)[number]}--${keyof typeof NOM_DE_LA_PLACE}`, string>);

/** Le dessin d'une pièce d'arête : un document SVG nu au repère `arete` (`refusDeSvg`). */
const dessinDArete = z.string().superRefine((svg, ctx) => {
  const refus = refusDeSvg(svg, 'arete');
  if (refus) ctx.addIssue({ code: 'custom', message: `le dessin ${refus}` });
});

export const file = 'structureAppearance.json';
export const famille = 'entite';

/** Parties SURCHARGEABLES par `relief.jut`/`relief.thick` : les 15 parties des familles `saillie` et
 *  `traversant`. Les 9 parties de la famille `matiere` (`face, poteau, couronnement, jambage, parapet, bande,
 *  arase, merlon, joint`) en sont ABSENTES : leur volume EST celui du mur (`wallPartDepthM` rend `wallM` sans
 *  lire la surcharge, `relief.wallM` le règle pour toutes à la fois) ou celui de sa couronne (`parapet`). Les y admettre
 *  au schéma promettait une surcharge qui n'agit sur rien. */
const PARTIES_DE_MATIERE = ['face', 'poteau', 'couronnement', 'jambage', 'parapet', 'bande', 'arase', 'merlon', 'joint'] as const satisfies readonly WallPart[];
export const RELIEF_PART_KEYS = WALL_PARTS.filter(
  (k) => !(PARTIES_DE_MATIERE as readonly string[]).includes(k),
) as Exclude<WallPart, (typeof PARTIES_DE_MATIERE)[number]>[];

/** Profondeur (m) par partie, toutes optionnelles, AUCUNE clé étrangère (`strictObject`). */
const reliefParPartie = nommerChamps(z.strictObject(
  tableTotale(RELIEF_PART_KEYS, () => z.number().optional()),
), {
  ...tableTotale(RELIEF_PART_KEYS, (partie) => ({ label: { panneau: 'Panneau', moulure: 'Moulure', plinthe: 'Plinthe', chambranle: 'Chambranle', vantail: 'Vantail', 'vantail-planche': 'Planche de vantail', poignee: 'Poignée', vitre: 'Vitre', meneau: 'Meneau', linteau: 'Linteau', 'herse-barreau': 'Barreau de herse', 'herse-traverse': 'Traverse de herse', seuil: 'Seuil', gravats: 'Gravats', 'gravats-tas': 'Tas de gravats' }[partie] })),
});

/** La famille du kit 3D d'une apparence : le modèle `arete--<famille>` dont l'hôte pose les pièces (#4471), sinon une
 *  boîte. */
export const kitSchema = enumNomme({
  colombage: 'Pan de bois', moellons: 'Moellons', 'pierres-seches': 'Pierres sèches',
  porterie: 'Porterie', cloture: 'Clôture', herse: 'Herse', terrassement: 'Terrassement', enduit: 'Mur enduit',
});

/** La famille du kit 3D d'escalier d'un terrain bâti : le modèle `escalier--<famille>` dont l'hôte habille les côtés de
 *  ses cases de marches (#4471, `terrains.json`). */
export const kitDEscalierSchema = enumNomme({ bois: 'Bois', pierre: 'Pierre' });

/** La famille du kit 3D de toit d'une couverture : le modèle `toit--<famille>` dont l'hôte pose la faîtière sur les
 *  faîtes de ses nappes (#4471, `kit` de `materials.json`). */
export const kitDeToitSchema = enumNomme({ ardoise: 'Ardoise', tuile: 'Tuile', chaume: 'Chaume' });

const doc = document(
  'structureAppearance',
  famille,
  {
    kit: kitSchema,
    wallHeightM: z.number().positive().optional(),
    detail: detailRecipeSchema.optional(),
    face: z.string(),
    post: z.string(),
    band: z.string().optional(),
    cap: z.string().optional(),
    rubble: z.string().optional(),
    rubbleHi: z.string().optional(),
    wood: nommerChamps(z
      .strictObject({
        inset: z.string(),
        frame: z.string(),
        cap: z.string(),
        skirt: z.string(),
        rubble: z.string(),
        rubbleHi: z.string(),
      }), {
      inset: { label: 'Panneau' },
      frame: { label: 'Cadre' },
      cap: { label: 'Couronnement' },
      skirt: { label: 'Plinthe' },
      rubble: { label: 'Gravats' },
      rubbleHi: { label: 'Gravats clairs' },
    })
      .optional(),
    parapet: nommerChamps(z
      .strictObject({
        heightLevelFrac: z.number(),
        epaisseurM: z.number().positive(),
        merlonM: z.number().positive(),
        creneauM: z.number().positive(),
        merlonHeightPx: z.number(),
        cordonM: z.number().positive(),
        cordonSaillieM: z.number().positive(),
        arasePx: z.number(),
      }), {
      heightLevelFrac: { label: 'Hauteur (fraction de niveau)' },
      epaisseurM: { label: 'Épaisseur du parapet (m)' },
      merlonM: { label: 'Longueur d’un merlon (m)' },
      creneauM: { label: 'Largeur d’un créneau (m)' },
      merlonHeightPx: { label: 'Hauteur des merlons (px)' },
      cordonM: { label: 'Hauteur du cordon au pied du parapet (m)' },
      cordonSaillieM: { label: 'Saillie du cordon (m)' },
      arasePx: { label: 'Arase (px)' },
    })
      .optional(),
    door: nommerChamps(z
      .strictObject({
        openingFrac: z.number(),
        jamb: z.string().optional(),
        leaf: z.string().optional(),
        plank: z.string().optional(),
        handle: z.string().optional(),
        herse: nommerChamps(z
          .strictObject({
            bars: z.number(),
            topFrac: z.number(),
            traverseFracs: z.array(z.number()),
            traverseColor: z.string(),
          }), {
          bars: { label: 'Barreaux' },
          topFrac: { label: 'Sommet (fraction)' },
          traverseFracs: { label: 'Traverses (fractions)' },
          traverseColor: { label: 'Couleur des traverses' },
        })
          .optional(),
      }), {
      openingFrac: { label: 'Ouverture (fraction)' },
      jamb: { label: 'Jambage' },
      leaf: { label: 'Vantail' },
      plank: { label: 'Planche' },
      handle: { label: 'Poignée' },
      herse: { label: 'Herse' },
    })
      .optional(),
    window: nommerChamps(z
      .strictObject({
        glass: z.string().optional(),
        /** Le bois des vantaux (volets de la croisée, porte) d'une apparence sans `door.leaf` ni `wood.inset`
         *  (`wallPartColor`, partie `vantail`). */
        frame: z.string().optional(),
        mullion: z.string().optional(),
      }), {
      glass: { label: 'Vitre' },
      frame: { label: 'Bois des vantaux' },
      mullion: { label: 'Meneau' },
    })
      .optional(),
    // RELIEF MINCE (m) par partie de mur : `jut` = saillie par côté, `thick` = épaisseur totale d'une
    // partie traversante (`wallPartDepthM`), `wallM` = épaisseur de la MATIÈRE PLEINE de cette
    // apparence (le défaut est `WALL_MATTER_M`, `noyau/monde/volume/montants`). Les clés de `jut`/`thick` sont
    // CONTRAINTES aux parties RÉELLEMENT surchargeables (`RELIEF_PART_KEYS`) — une clé fautive, comme
    // une clé inerte, échoue au CHARGEMENT au lieu d'être ignorée en silence.
    relief: nommerChamps(z
      .strictObject({
        jut: reliefParPartie.optional(),
        thick: reliefParPartie.optional(),
        wallM: z.number().positive().optional(),
      }), { jut: { label: 'Saillie' }, thick: { label: 'Épaisseur' }, wallM: { label: 'Épaisseur du mur (m)' } })
      .optional(),
    dessins: z.partialRecord(cleDeDessinDArete, dessinDArete).optional(),
  },
  {
    kit: { label: 'Famille du kit 3D', hint: 'Les pièces 3D que l’immersion pose sur une arête de cette apparence' },
    wallHeightM: { label: 'Hauteur de mur', hint: 'En mètres' },
    detail: { label: 'Recette de détail' },
    face: { label: 'Couleur de face', hint: 'Teinte de base du pan de mur' },
    post: { label: 'Couleur de poteau', hint: 'Teinte des montants' },
    band: { label: 'Couleur de bande', hint: 'Pierre : ferrure de courtine, barreaux de herse' },
    cap: { label: 'Couleur de couronnement' },
    rubble: { label: 'Couleur de gravats' },
    rubbleHi: { label: 'Couleur de gravats (clair)', hint: 'Reflet des gravats' },
    wood: {
      label: 'Habillage bois',
      hint: 'Teintes de panneau, cadre/chambranle, couronnement, plinthe et gravats en bois',
    },
    parapet: { label: 'Parapet', hint: 'Hauteur, épaisseur, merlons, créneaux et cordon du parapet' },
    door: { label: 'Porte', hint: 'Ouverture, linteau, jambages, vantail, poignée et herse' },
    window: { label: 'Fenêtre', hint: 'Vitre, bois des vantaux et meneau' },
    relief: {
      label: 'Relief de paroi',
      hint: 'Saillie et épaisseur en mètres par partie de mur, plus l’épaisseur de matière pleine (wallM)',
    },
    dessins: {
      label: 'Dessins des pièces',
      hint: 'Le dessin vectoriel nu de chaque pièce d’une arête de cette apparence (mur, porte fermée ou ouverte, fenêtre, volets clos, brèche, échelle ; « pièce--gauche », « --milieu » ou « --droite » pour sa seule place dans une ouverture de plusieurs arêtes), que l’hôte 2D pose sur l’arête : cadre « -40 -120 80 140 », l’arête courant de (-23, -11,5) à (23, 11,5), son pan haut de 57,5, vue de son côté éclairé ; l’hôte le retourne et l’ombre sur l’autre axe de la grille, et le teint de la palette de l’apparence (variables CSS --corps, --bois, --joint, --gravats, --accent, --vet1, --metal, --planche, --vitre, --barreau, --traverse). Une pièce sans dessin se montre par son pan.',
    },
  },
  {
    codex: {
      exempt: {
        kind: 'vocabulaire-app-interne',
        raison: "apparences de structure utilisées par la géométrie du noyau et le rendu de l’immersion.",
      },
    },
    edit: { none: 'apparences de structure éditées au fichier' },
  },
  { espace: { marqueurs: ['parapet', 'detail'] } },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
