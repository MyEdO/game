/**
 * Schéma de `garde-robe.json` — LA garde-robe des éléments 3D (#2972 v4, #3114, #3113) : les clés des
 * éléments portés sur le corps (têtes, coiffures, tenues, pièces), collection à discriminant `kind`, la NATURE d'une ligne (doctrine
 * `user-direction-fusion-json-par-type`), patron `defs/scene/materials.ts`.
 *
 * - `tete` : la tête d'une race de rendu, dont l'`id` est celui de cette race (`raceAppearance.json`, #3113) ;
 *   aucune autre ligne ne porte un id de race ; son dessin `svg`, au repère de la tête, et le `sommet`, ordonnée du haut
 *   de son dessin, entre le haut du repère et le centre du visage (#6432) ; `svgFeminin`, son dessin sur une femme ; `visages` et `visagesFeminins`, d'autres dessins de l'un et de l'autre ; `visagesDeFace`, son
 *   dessin vu de face, pour une tête dessinée de profil ; un dessin vu de face marque son visage tracé par tracé, `data-visage` à
 *   `oeil`, `pupille`, `sourcil` ou `bouche`, que joue le studio d'animation (`hotes/kit/animation/`, #7981).
 * - `corps` (#6433) : le corps d'une espèce sans base humanoïde, que nomme `planDeBestiaire.corps` ; son dessin `svg`,
 *   au repère `-50 -130 100 150` de la figurine qu'il ne déborde pas, le `pointDeTete` où se tient sa tête dans ce
 *   repère, et le `sommet`, ordonnée du haut de son dessin, entre le haut du repère et le point de tête.
 * - `coiffure` : une coiffure, non sexuée (#3113) ; son dessin `svg` éventuel, au repère de la coiffure, avec son
 *   `sommet`, comme celui d'une tête, et `rase`, qu'elle rase les cheveux de la tête (#6432).
 * - `tenue` : une tenue portée sur le corps, que revêt l'ensemble qui l'habille (#3116), et les `carrieres` dont elle est
 *   la tenue de base ou de leur culte (#3456, #5408), avec ses couleurs, sa coiffure et ses `variantesPieces` : par pièce
 *   portée, celle de son ensemble comme celle d'une armure, la variante qu'en porte la carrière (#6434, `varierSesPieces`) ;
 *   une seule tenue au plus est `parDefaut`, celle du pion d'un humanoïde sans tenue (#6455) ; son `masque` nomme les pièces
 *   que ne porte pas qui a cette tenue, quoi qui les apporte, sa tenue ou un objet (#6455).
 * - `emplacement` : un point d'accroche d'accessoire, avec son rôle éventuel dans le couvre-chef, et la partie du corps où
 *   s'y dessine une arme rangée (`armeRangee`, #6063).
 * - `piece` : une pièce d'habit (`categorie`) ; une pièce d'`accessoire` nomme son `emplacement` de montage,
 *   un vêtement peut nommer l'emplacement qu'il habille ; une pièce d'`armure` peut nommer les `localisations` qu'elle couvre
 *   (LDB 13 l.140-145), qu'une armure portée qui les couvre revêt (#3456). Son pion (#6455) : ses `dessins`, un par partie
 *   du corps qu'elle couvre, chacun au repère de sa partie (`REPERE_DE_LA_PARTIE`), sa coupe debout, et ses `allures` : par
 *   allure autre que debout, sa coupe au corps de cette allure, ses dessins du dos, du torse, des jambes et des épaules, ses `points` et
 *   leur `tailleDeLEmbleme` (#6485) ; le `sommet` de son dessin de la tête, son
 *   `rang` de dessous à dessus dans chaque partie, qu'elle couvre le torse, la couleur de ses manches (un emplacement de
 *   palette ou une couleur du nuancier) et de ses mains,
 *   qu'elle est `facultative` (chaque porteur montre une au plus des pièces facultatives de sa tenue),
 *   les `points` qu'elle offre, la `tailleDeLEmbleme` dessiné à son point emblème, et le point où elle se `pose`.
 * - `variante` (#3446) : une autre apparence de la `piece` qu'elle nomme, sans en recopier la catégorie ni
 *   l'emplacement ; un élément 3D de variante porte la clé `{ piece: <id de variante> }` ; ses `dessins` et leur `sommet`
 *   remplacent ceux de sa pièce, qu'elle montre sans eux, avec ses `allures`, qu'elle ne porte qu'avec ses `dessins`, et ses
 *   `manches`, ses `points` et leur `tailleDeLEmbleme` ceux de sa pièce (#6455, #6485).
 * - `corps-de-race` (#6464) : la peau d'une race de rendu, que nomme `raceAppearance.corps` ; ses `dessins` du dos, du torse
 *   et des jambes, chacun au repère de sa partie (`REPERE_DE_LA_PARTIE`), dessiné au squelette de l'allure de la race, ses
 *   `flancs`, l'arrière et l'avant de son tronc au torse et aux jambes (#6485), la couleur de ses bras et de ses mains, et
 *   `griffes`, que ses mains en portent ; `piedsNus`, qu'aucune pièce qui `chausse` ne s'y dessine.
 * - `ensemble` : ce qu'`habille` (référence typée `{ id, type }` : un objet ou une tenue de cette garde-robe) revêt, la liste ordonnée de ses `pieces` ; un même `habille` ne figure qu'une fois.
 * - `embleme` (#3111) : un dessin posé au montage sur les surfaces `blason` d'un élément
 *   et sur l'étoffe d'une bannière murale (`bannieres.ts`), dans un carré de `tailleDeLEmbleme` ; `svg` est
 *   un document SVG complet, couleurs comprises, à `viewBox` carré ; `surLEcu` : son carré sur l'écu d'une faction (`Blason`).
 *
 * - `arme` (#6442) : le dessin d'une arme sur le pion, que nomme `apparences.dessin` ; son `svg` debout, le poing à l'origine,
 *   ce qu'elle mesure de ce poing à son bout (`longueur`) et sous lui (`mancheSousLaMain`), son `port`, où deux mains la
 *   serrent (`poigneeADeuxMains`), et ses autres dessins : tenue d'une ou de deux mains, rangée, à la facture d'une race.
 * - `bouclier` (#6442) : le dessin d'un bouclier au bras, que nomme `apparences.dessin` ; son `svg`, le centre à l'origine, et
 *   l'`umbo` qu'il montre sans emblème du porteur, dessiné sinon au point `embleme`.
 *
 * Tout `svg`, et chaque dessin de `dessins`, est un document nu : ni `<metadata>`, ni attribut `id`, ni espace de noms
 * préfixé, au repère de sa nature ou de sa partie (`refusDeSvg`, `grammaire/svg.ts`).
 *
 * Les références internes (`emplacement` `{ id }`, `pieces`) résolvent au parse contre les sous-listes
 * discriminées de l'espace `garde-robe.json` (`ref`/`refs` à `sousListe`) ; l'`id` de chaque ligne, contre
 * `raceAppearance.json`.
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { nommerChamps, nommerNoeud } from '../../grammaire/meta';
import { recordDIds, ref, refs, refTypee } from '../../grammaire/ref';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { refMorte } from '../../grammaire/lectures-d-ids';
import { couleursSchema, porteurSchema, slotSchema } from '../../grammaire/valeurs/apparence';
import { enumNomme } from '../../grammaire/valeurs/enums';
import { hitLocationSchema } from '../../grammaire/valeurs/armure';
import { pointDuPlanSchema } from '../../grammaire/valeurs/plan';
import {
  coupeDesManchesSchema,
  coupeSchema,
  flancsSchema,
  gesteEnMainSchema,
  LIBELLES_DU_TRONC,
  nomDePointSchema,
  pointsSchema,
  cacheDuCorpsSchema,
  humeurSchema,
  poigneeADeuxMainsSchema,
  portDArmeSchema,
  priseEnMainSchema,
  surLEcuSchema,
} from '../../grammaire/figurine';
import { autreAllureSchema, factureSchema } from './raceAppearance';
import type { IdsParEspace } from '../../_ids.generated';
import { estObjet } from '../../../../lib/objet.mjs';
import { REPERES, refusDeSvg, type Repere } from '../../grammaire/svg';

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
  'corps-de-race': 'Corps de race',
  arme: 'Arme',
  bouclier: 'Bouclier',
} as const;

/** Catégories d'une pièce. */
const LIBELLES_DE_CATEGORIE = {
  vetement: 'Vêtement',
  armure: 'Armure',
  accessoire: 'Accessoire',
} as const;

/** La nature d'une ligne, et la catégorie d'une pièce, avec leurs libellés. */
export const natureDeGardeRobeSchema = enumNomme(LIBELLES_DE_KIND);
export const categorieDePieceSchema = enumNomme(LIBELLES_DE_CATEGORIE);

/**
 * Clés de CHARGE par `kind` (`espace.chargeParDiscriminant`) — la déclaration dont `refusDeCharge`
 * (`grammaire/collection-cle.ts`) tire ses DEUX verdicts au parse (requis manquant, clé étrangère), et
 * `document()` le type de chaque `kind`.
 */
const chargeParDiscriminant = {
  tete: ['svg', 'visages', 'svgFeminin', 'visagesFeminins', 'visagesDeFace', 'sommet'],
  coiffure: ['svg', 'rase', 'auVisage', 'sommet'],
  tenue: ['carrieres', 'dieux', 'couleurs', 'coiffure', 'barbe', 'humeur', 'variantesPieces', 'masque', 'arme', 'embleme', 'porteur', 'rendu', 'parDefaut'],
  emplacement: ['couvreChef', 'armeRangee'],
  piece: ['categorie', 'emplacement', 'localisations', 'rang', 'dessins', 'allures', 'sommet', 'couvreLeTorse', 'chausse', 'carquois', 'facultative', 'manches', 'coupeDesManches', 'mains', 'points', 'tailleDeLEmbleme', 'pose', 'geste', 'prise'],
  variante: ['piece', 'dessins', 'allures', 'sommet', 'cacheDuCorps', 'manches', 'coupeDesManches', 'points', 'tailleDeLEmbleme'],
  ensemble: ['habille', 'pieces'],
  embleme: ['svg', 'surLEcu'],
  corps: ['svg', 'pointDeTete', 'sommet', 'montee'],
  'corps-de-race': ['dessins', 'flancs', 'manches', 'mains', 'griffes', 'piedsNus'],
  arme: ['svg', 'port', 'longueur', 'mancheSousLaMain', 'poigneeADeuxMains', 'dUneMain', 'svgAUneMain', 'svgADeuxMains', 'svgAuFourreau', 'factures'],
  bouclier: ['svg', 'umbo', 'points', 'tailleDeLEmbleme', 'empoigne'],
} as const satisfies Record<Kind, readonly string[]>;

/** Clés EXIGÉES d'un `kind` qui n'exige pas toute sa charge (`espace.requisesParDiscriminant`) ; le reste de sa charge
 *  y est optionnel. */
const requisesParDiscriminant = {
  coiffure: [],
  tenue: [],
  emplacement: [],
  embleme: ['svg'],
  tete: ['svg', 'sommet'],
  corps: ['svg', 'pointDeTete', 'sommet'],
  piece: ['categorie', 'rang'],
  variante: ['piece'],
  'corps-de-race': ['dessins', 'flancs'],
  arme: ['svg', 'port', 'longueur'],
  bouclier: ['svg', 'umbo', 'points', 'tailleDeLEmbleme'],
} as const satisfies { readonly [K in keyof typeof chargeParDiscriminant]?: readonly (typeof chargeParDiscriminant)[K][number][] };

/** Une nature de ligne. */
type Kind = keyof typeof LIBELLES_DE_KIND;

/** Une ligne d'une autre nature qu'une pièce. */
type HorsPiece = { kind: Exclude<Kind, 'piece'> };

/** Une ligne d'une autre nature qu'une coiffure. */
type HorsCoiffure = { kind: Exclude<Kind, 'coiffure'> };

/** L'id d'une ligne lue, pour un message. */
const idLu = (ligne: unknown): string => String(estObjet(ligne) ? ligne.id : ligne);

/** Une nature de ligne qui porte un dessin `svg`, chacune à son repère (`refusDeSvg`). */
type NatureDessinee = 'embleme' | 'corps' | 'tete' | 'coiffure' | 'arme' | 'bouclier';

/** Le repère du dessin de chaque nature dessinée. */
const REPERE_DE_LA_NATURE: Readonly<Record<NatureDessinee, Repere>> = { embleme: 'embleme', corps: 'figurine', tete: 'tete', coiffure: 'coiffure', arme: 'arme', bouclier: 'bouclier' };

/** Les parties du corps que couvre le dessin d'une pièce, et le repère de chacune : la tête à celui de la coiffure, les
 *  autres à celui de la figurine, sur le corps debout étalon (#6455). */
export const REPERE_DE_LA_PARTIE = { dos: 'figurine', torse: 'figurine', jambes: 'figurine', epaules: 'figurine', tete: 'coiffure', main: 'figurine', monture: 'figurine' } as const satisfies Record<string, Repere>;

/** Une partie du corps que couvre le dessin d'une pièce. */
export type PartieDuCorps = keyof typeof REPERE_DE_LA_PARTIE;

/** Le nom d'une nature qui porte un sommet au repère de la tête, dans un message de refus. */
const NOM_DU_SOMMET = { tete: 'la tête', coiffure: 'la coiffure', piece: 'la pièce', variante: 'la variante' } as const;

/** Une partie du corps que couvre le dessin d'une pièce. */
const partieDuCorpsSchema = enumNomme({ ...LIBELLES_DU_TRONC, tete: 'Tête', main: 'Main libre', monture: 'Monture' } satisfies Record<PartieDuCorps, string>);

/** Le nom d'une nature dessinée dans un message de refus. */
const NOM_DE_LA_NATURE: Readonly<Record<NatureDessinee, string>> = { embleme: 'l’emblème', corps: 'le corps', tete: 'la tête', coiffure: 'la coiffure', arme: 'l’arme', bouclier: 'le bouclier' };
const DESSINEES: ReadonlySet<string> = new Set(Object.keys(NOM_DE_LA_NATURE));

/** Par pièce portée, l'apparence qu'elle prend : une de ses variantes de la garde-robe (#3446) ; absente, la pièce
 *  elle-même. Champ d'une tenue et d'un preset de personnage (`defs/personnages/presets-de-personnage.ts`). */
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

/** Les dessins d'une arme à la facture d'une race : le commun, et ceux d'une ou de deux mains quand ils en diffèrent. */
const dessinDeFactureSchema = nommerChamps(z.strictObject({ svg: z.string(), svgAUneMain: z.string().optional(), svgADeuxMains: z.string().optional() }), {
  svg: { label: 'Dessin', hint: 'Le dessin de l’arme à cette facture, dans le cadre d’une arme' },
  svgAUneMain: { label: 'Dessin à une main', hint: 'Son dessin tenue d’une seule main ; absent, le même' },
  svgADeuxMains: { label: 'Dessin à deux mains', hint: 'Son dessin tenue des deux mains ; absent, le même' },
});

/** Ce qu'un ensemble habille : un objet, ou une tenue de la sous-liste `tenue` de cette garde-robe (#3116, #3456). */
const habilleSchema = refTypee(enumNomme({ trapping: 'Objet', tenue: 'Tenue' }), { tenue: { type: 'gardeRobe', sousListe: 'tenue' } });

/** Clé d'unicité d'un `habille` : le couple `{ type, id }` (garde de doublon, index `ensembleDe` de `schemas/catalogue/garde-robe.ts`). */
export function cleDHabille(h: HabilleDEnsemble): string {
  return JSON.stringify([h.type, h.id]);
}

/** Les couches d'une monture sous son cavalier, dans leur ordre. */
const COUCHES_DE_LA_MONTURE = ['fond', 'tronc', 'devant'] as const;
const couchesSchema = nommerChamps(z.strictObject({ fond: z.string(), tronc: z.string(), devant: z.string(), mors: z.tuple([pointDuPlanSchema, pointDuPlanSchema]), garrot: pointDuPlanSchema }), {
  fond: { label: 'Couche derrière le cavalier', texte: { regime: 'technique' } },
  tronc: { label: 'Couche du tronc', texte: { regime: 'technique' } },
  devant: { label: 'Couche devant le cavalier', texte: { regime: 'technique' } },
  mors: { label: 'Bouts du mors' },
  garrot: { label: 'Garrot' },
});
const monteeSchema = nommerChamps(z.strictObject({ selle: z.number().positive(), ecart: z.number().positive(), face: couchesSchema, tournee: couchesSchema }), {
  selle: { label: 'Hauteur de la selle' },
  ecart: { label: 'Écart des jambes' },
  face: { label: 'Vue de face' },
  tournee: { label: 'Vue tournée' },
});

const doc = document(
  'garde-robe',
  famille,
  {
    kind: natureDeGardeRobeSchema,
    categorie: categorieDePieceSchema.optional(),
    emplacement: ref('gardeRobe', undefined, 'emplacement').optional(),
    couvreChef: enumNomme({ principal: 'Principal', ornement: 'Ornement' }).optional(),
    armeRangee: enumNomme({ dos: 'Au dos', gauche: 'À la ceinture, à gauche', droite: 'À la ceinture, à droite' }).optional(),
    piece: ref('gardeRobe', undefined, 'piece').optional(),
    localisations: z.array(hitLocationSchema).min(1).optional(),
    carrieres: refs('career', { min: 1 }).optional(),
    dieux: refs('god', { min: 1 }).optional(),
    couleurs: couleursSchema.optional(),
    coiffure: ref('gardeRobe', undefined, 'coiffure').optional(),
    barbe: ref('gardeRobe', undefined, 'coiffure').optional(),
    humeur: humeurSchema.optional(),
    habille: habilleSchema.optional(),
    pieces: refs('gardeRobe', { min: 1, sousListe: 'piece' }).optional(),
    variantesPieces: variantesPiecesSchema.optional(),
    masque: refs('gardeRobe', { min: 1, sousListe: 'piece' }).optional(),
    arme: ref('apparence').optional(),
    embleme: ref('gardeRobe', undefined, 'embleme').optional(),
    porteur: porteurSchema.optional(),
    rendu: ref('raceAppearance').optional(),
    svg: z.string().optional(),
    visages: z.array(z.string()).min(1).optional(),
    svgFeminin: z.string().optional(),
    visagesFeminins: z.array(z.string()).min(1).optional(),
    visagesDeFace: z.array(z.string()).min(1).optional(),
    surLEcu: surLEcuSchema.optional(),
    rase: z.boolean().optional(),
    auVisage: z.literal(true).optional(),
    pointDeTete: pointDuPlanSchema.optional(),
    sommet: z.number().optional(),
    montee: monteeSchema.optional(),
    rang: z.number().optional(),
    dessins: z.partialRecord(partieDuCorpsSchema, z.string()).optional(),
    allures: z.partialRecord(autreAllureSchema, coupeSchema).optional(),
    flancs: flancsSchema.optional(),
    couvreLeTorse: z.literal(true).optional(),
    chausse: z.literal(true).optional(),
    carquois: z.literal(true).optional(),
    cacheDuCorps: cacheDuCorpsSchema.optional(),
    facultative: z.literal(true).optional(),
    manches: z.union([slotSchema, nommerNoeud(ref('material', undefined, 'couleur'), { label: 'Couleur du nuancier' })]).optional(),
    coupeDesManches: coupeDesManchesSchema.optional(),
    mains: slotSchema.optional(),
    points: pointsSchema.optional(),
    tailleDeLEmbleme: z.number().positive().optional(),
    pose: nomDePointSchema.optional(),
    geste: gesteEnMainSchema.optional(),
    prise: priseEnMainSchema.optional(),
    griffes: z.literal(true).optional(),
    piedsNus: z.literal(true).optional(),
    parDefaut: z.literal(true).optional(),
    port: portDArmeSchema.optional(),
    longueur: z.number().nonnegative().optional(),
    mancheSousLaMain: z.number().positive().optional(),
    poigneeADeuxMains: poigneeADeuxMainsSchema.optional(),
    dUneMain: z.literal(true).optional(),
    svgAUneMain: z.string().optional(),
    svgADeuxMains: z.string().optional(),
    svgAuFourreau: z.string().optional(),
    factures: z.partialRecord(factureSchema, dessinDeFactureSchema).optional(),
    umbo: z.string().optional(),
    empoigne: z.literal(true).optional(),
  },
  {
    kind: { label: 'Nature', hint: 'Tête, coiffure, tenue, emplacement d’accessoire, pièce d’habit, variante de pièce, ensemble, emblème, corps, corps de race, arme ou bouclier — les clés admises en dépendent' },
    categorie: { label: 'Catégorie', hint: 'Vêtement, armure ou accessoire' },
    emplacement: { label: 'Emplacement', hint: 'Point d’accroche d’un accessoire ou emplacement habillé par un vêtement' },
    couvreChef: { label: 'Rôle dans le couvre-chef', hint: 'Le point principal occupe la tête. Le point d’ornement cède avec le couvre-chef de la tenue.' },
    armeRangee: { label: 'Arme rangée', hint: 'Où se dessine sur un pion l’arme rangée à cet emplacement ; absent, elle ne se voit pas' },
    piece: { label: 'Pièce', hint: 'La pièce dont la variante est une autre apparence' },
    localisations: { label: 'Localisations', hint: 'Localisations que couvre une pièce d’armure, revêtue par l’armure portée qui les couvre' },
    carrieres: { label: 'Carrières', hint: 'Carrières dont c’est la tenue' },
    dieux: { label: 'Dieux', hint: 'Cultes qui portent cette tenue de carrière' },
    couleurs: { label: 'Couleurs', hint: 'Couleurs de la tenue par emplacement de palette' },
    coiffure: { label: 'Coiffure', hint: 'Coiffure portée avec la tenue' },
    barbe: { label: 'Barbe portée', hint: 'Barbe ou moustache portée avec la tenue, en plus de la coiffure' },
    humeur: { label: 'Humeur du visage', hint: 'L’air que prend le visage de qui porte la tenue : ses yeux, ses sourcils et sa bouche ; absente, les traits de sa tête' },
    habille: { label: 'Habille', hint: 'L’objet ou la tenue que l’ensemble revêt' },
    pieces: { label: 'Pièces', hint: 'Pièces de l’ensemble, dans l’ordre' },
    variantesPieces: { label: 'Variantes des pièces', hint: 'Apparence d’une pièce portée, de l’ensemble de la tenue ou d’une armure ; absente, la pièce elle-même' },
    arme: { label: 'Arme du métier', hint: 'La forme que prend l’arme simple du porteur, ou son arme de statbloc, quand rien d’autre ne la choisit' },
    embleme: { label: 'Emblème de la tenue', hint: 'L’emblème de l’ordre, sur le bouclier et sur les pièces qui en offrent la place, quand le porteur n’en tient un ni de sa créature, ni de sa faction, ni de son culte' },
    porteur: { label: 'Porteur de l’illustration', hint: 'Qui porte la tenue à la galerie et parmi les passants : le peuple, le sexe et les couleurs de l’illustration du livre' },
    rendu: { label: 'Race de rendu', hint: 'Le corps et la tête sous lesquels se dessine qui porte la tenue ; absente, ceux de son peuple' },
    masque: { label: 'Pièces masquées', hint: 'Pièces que ne porte pas qui a cette tenue, qu’elles viennent de la tenue ou d’un objet porté' },
    svg: {
      label: 'Dessin',
      hint: 'Le dessin vectoriel, nu : sans métadonnées, sans nom posé sur ses formes ni marque d’un logiciel de dessin, sur fond transparent. Un emblème est carré. Un corps tient dans le cadre de la figurine, 100 de large sur 150 de haut, les pieds sur la ligne du sol, tourné vers la droite ; ses couleurs suivent la palette de la créature. Une tête tient dans un cadre de 40 sur 40, le centre du visage 30 sous le haut du cadre, au milieu de sa largeur ; elle porte les traits de sa race, ses cheveux à la couleur de cheveux du porteur, sans couleur par défaut. Une coiffure prolonge ce cadre de 20 vers le bas, pour la barbe.',
    },
    svgFeminin: { label: 'Dessin féminin', hint: 'Le dessin de la tête d’une femme de cette race, au même cadre et au même sommet ; absent, le dessin commun' },
    visages: { label: 'Autres visages', hint: 'D’autres dessins de la même tête, au même cadre et au même sommet, dont chaque porteur prend toujours le même ; absent, le dessin commun à tous' },
    visagesFeminins: { label: 'Autres visages féminins', hint: 'D’autres dessins du dessin féminin, dont chaque femme prend toujours le même' },
    visagesDeFace: { label: 'Visages de face', hint: 'Les dessins d’une tête à museau vue de face, quand son dessin commun la montre de profil, dont chaque porteur prend toujours le même ; absents, le dessin commun' },
    surLEcu: { label: 'Sur l’écu', hint: 'Le carré de l’emblème sur un écu de 100 de large sur 116 de haut ; absent, sa place commune' },
    rase: { label: 'Rasée', hint: 'La coiffure rase les cheveux de la tête : ils ne prennent pas la couleur de cheveux du porteur' },
    auVisage: { label: 'Au visage', hint: 'La coiffure est une barbe ou une moustache : elle pousse au visage et laisse les cheveux de la tête' },
    pointDeTete: { label: 'Point de tête', hint: 'Où se tient la tête du corps dans le cadre de son dessin : à droite du centre en positif, au-dessus de la ligne du sol en négatif' },
    montee: {
      label: 'Sous un cavalier',
      hint: 'La bête vue de face, puis tournée vers la droite, en trois couches : son arrière-train (fond), son corps, sa selle et ses antérieurs (tronc), son encolure et sa tête (devant), entre lesquelles s’assoit le cavalier ; où s’attachent ses rênes de chaque côté de sa bouche (mors) et où elles reposent quand aucune main ne les tient (garrot) ; la hauteur de sa selle et ce que les genoux s’écartent, à l’échelle de son dessin',
    },
    sommet: {
      label: 'Sommet',
      hint: 'Le haut du dessin. Celui d’un corps, au-dessus de la ligne du sol en négatif : entre le haut du cadre, à −130, et le point de tête. Celui d’une tête, d’une coiffure dessinée ou du dessin de tête d’une pièce, au-dessus du centre du visage en négatif : entre le haut du cadre, à −30, et le centre du visage. La barre de vie se pose au-dessus.',
    },
    rang: { label: 'Rang', hint: 'L’ordre de la pièce sur le pion, de dessous à dessus dans chaque partie du corps' },
    dessins: {
      label: 'Dessins',
      hint: 'Le dessin vectoriel de la pièce ou du corps de race sur le pion, nu, un par partie du corps qu’il couvre. Le dos, le torse, les jambes et les épaules tiennent dans le cadre de la figurine, 100 de large sur 150 de haut, les pieds sur la ligne du sol, tourné vers la droite, sur le corps debout pour une pièce, sa coupe debout, sur le corps de l’allure de sa race pour un corps de race, qui ne dessine pas la tête ; la tête dans le cadre d’une coiffure. Ses couleurs suivent la palette du porteur.',
    },
    allures: { label: 'Coupes par allure', hint: 'Par allure autre que debout, la coupe de la pièce sur le corps de cette allure, que porte qui a cette allure ; sans elle, la coupe debout ajustée à son corps. Une variante n’en porte qu’avec ses dessins' },
    flancs: { label: 'Flancs', hint: 'L’arrière puis l’avant du tronc du corps de race, au torse et aux jambes, dans le cadre de la figurine, l’arrière à gauche en négatif' },
    couvreLeTorse: { label: 'Couvre le torse', hint: 'La pièce couvre le torse : qui la porte ne va pas torse nu' },
    chausse: { label: 'Chausse les pieds', hint: 'La pièce couvre les pieds : un peuple qui va pieds nus ne la porte pas' },
    carquois: { label: 'Carquois', hint: 'La pièce est un carquois au dos : la figurine d’un tireur n’en dessine pas un second' },
    cacheDuCorps: { label: 'Cache du corps', hint: 'Ce que le dessin de la variante remplace jusqu’au sol : rien du corps n’en dépasse' },
    facultative: { label: 'Facultative', hint: 'Des pièces facultatives d’une même tenue, chaque porteur en montre une au plus, toujours la même' },
    manches: { label: 'Manches', hint: 'L’emplacement de palette, ou la couleur du nuancier, dont se peignent les bras de qui porte la pièce ou la variante, ou les bras nus du corps de race' },
    coupeDesManches: { label: 'Coupe des manches', hint: 'La coupe des manches de la pièce ou de la variante ; absente, des manches ajustées' },
    mains: { label: 'Mains', hint: 'L’emplacement de palette dont se peignent les mains de qui porte la pièce ou le corps de race' },
    points: { label: 'Points', hint: 'Les points que la pièce ou la variante offre dans le cadre de sa partie : le cimier où se pose un plumet, l’emblème du porteur' },
    tailleDeLEmbleme: { label: 'Taille de l’emblème', hint: 'Le côté de l’emblème du porteur dessiné au point emblème de la pièce ou de la variante' },
    pose: { label: 'Se pose', hint: 'Le point qu’offre une autre pièce où celle-ci se dessine ; sans pièce qui l’offre, elle ne se dessine pas' },
    geste: { label: 'Geste', hint: 'Comment la main libre présente la pièce qui s’y dessine' },
    prise: { label: 'Prise', hint: 'Comment la main libre se ferme sur la pièce qui s’y dessine' },
    griffes: { label: 'Griffes', hint: 'Les mains du corps de race sont griffues' },
    piedsNus: { label: 'Pieds nus', hint: 'Ce peuple va pieds nus : aucune pièce qui chausse ne se dessine sur son corps' },
    parDefaut: { label: 'Par défaut', hint: 'La tenue du pion d’un humanoïde qui n’en porte aucune ; une seule tenue l’est' },
    port: { label: 'Port', hint: 'Comment la figurine tient l’arme : ses gardes, son geste au repos et la façon dont elle la range' },
    longueur: { label: 'Longueur', hint: 'Ce que l’arme mesure du poing qui la tient à son bout, dans le cadre de son dessin' },
    mancheSousLaMain: { label: 'Manche sous la main', hint: 'Ce que le manche dépasse sous le poing ; absent, rien' },
    poigneeADeuxMains: { label: 'Poignée à deux mains', hint: 'Où deux mains la serrent sous sa garde ; absente, le long de sa hampe' },
    dUneMain: { label: 'Tenue d’une main', hint: 'L’arme se tient dressée d’une seule main, même quand elle en demande deux' },
    svgAUneMain: { label: 'Dessin à une main', hint: 'Le dessin de l’arme tenue d’une seule main ; absent, le dessin commun' },
    svgADeuxMains: { label: 'Dessin à deux mains', hint: 'Le dessin de l’arme tenue des deux mains ; absent, le dessin commun' },
    svgAuFourreau: { label: 'Dessin rangé', hint: 'Le dessin de l’arme rangée, au fourreau ou lovée ; absent, le dessin commun' },
    factures: { label: 'Factures', hint: 'Les dessins de l’arme à la facture des races qui forgent les leurs ; absente, l’ouvrage ordinaire' },
    umbo: { label: 'Umbo', hint: 'Le dessin que montre le centre du bouclier quand son porteur n’a pas d’emblème' },
    empoigne: { label: 'Empoigné', hint: 'La main tient le bouclier et ne tient rien d’autre ; absent, il est sanglé à l’avant-bras' },
  },
  {
    codex: { keys: ['gardeRobe'] },
    edit: { dataset: 'gardeRobe' },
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
          .refine((e): e is HorsCoiffure | { svg: string; sommet: number } | { svg?: undefined; sommet?: undefined } => e.kind !== 'coiffure' || (e.svg === undefined) === (e.sommet === undefined), {
            path: ['sommet'],
            error: (iss) => `garde-robe : la coiffure « ${idLu(iss.input)} » porte son sommet avec son dessin, et l’un sans l’autre jamais.`,
          })
          .refine((e) => (e.kind !== 'piece' && e.kind !== 'variante') || ((e.dessins as { tete?: string } | undefined)?.tete === undefined) === (e.sommet === undefined), {
            path: ['sommet'],
            error: (iss) => `garde-robe : « ${idLu(iss.input)} » porte son sommet avec son dessin de tête, et l’un sans l’autre jamais.`,
          })
          .refine((e) => (e.kind !== 'piece' && e.kind !== 'variante') || [e, ...Object.values(e.allures ?? {})].every((c) => (c?.points?.embleme === undefined) === (c?.tailleDeLEmbleme === undefined)), {
            path: ['tailleDeLEmbleme'],
            error: (iss) => `garde-robe : « ${idLu(iss.input)} » porte la taille de l’emblème avec son point emblème, et l’un sans l’autre jamais.`,
          })
          .refine((e) => e.kind !== 'piece' || new Set([(e.dessins as { main?: string } | undefined)?.main, e.geste, e.prise].map((v) => v === undefined)).size === 1, {
            path: ['geste'],
            error: (iss) => `garde-robe : « ${idLu(iss.input)} » porte son geste et sa prise avec son dessin en main, et l’un sans les autres jamais.`,
          })
          .refine((e) => e.kind !== 'variante' || e.allures === undefined || e.dessins !== undefined, {
            path: ['allures'],
            error: (iss) => `garde-robe : la variante « ${idLu(iss.input)} » sans dessins montre ceux de sa pièce, et ne porte aucune coupe d’allure.`,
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
            const dessinees = [
              ...(['svg', 'visages', 'svgFeminin', 'visagesFeminins', 'visagesDeFace', 'svgAUneMain', 'svgADeuxMains', 'svgAuFourreau', 'umbo'] as const).flatMap((champ) => [e[champ]].flat().map((svg) => [[champ], svg] as const)),
              ...Object.entries(estObjet(e.factures) ? e.factures : {}).flatMap(([facture, d]) => Object.entries(estObjet(d) ? d : {}).map(([champ, svg]) => [['factures', facture, champ], svg] as const)),
            ];
            for (const [chemin, svg] of dessinees) {
              if (!DESSINEES.has(e.kind) || typeof svg !== 'string') continue;
              const nature = e.kind as NatureDessinee;
              const refus = refusDeSvg(svg, REPERE_DE_LA_NATURE[nature]);
              if (refus) ctx.addIssue({ code: 'custom', path: [...chemin], message: `garde-robe : ${NOM_DE_LA_NATURE[nature]} « ${e.id} » ${refus}.` });
            }
            for (const [[champ, ...suite], svg] of dessinees) if (e.kind === 'tete' && e.sommet !== 0 && typeof svg === 'string' && (champ === 'visagesDeFace' || !e.visagesDeFace) && !/data-visage="(oeil|pupille)"/.test(svg))
              ctx.addIssue({ code: 'custom', path: [champ, ...suite], message: `garde-robe : la tête « ${e.id} » ne marque pas ses yeux (\`data-visage="oeil"\` ou \`"pupille"\`), que joue le studio d’animation.` });
            if (e.kind === 'corps-de-race' && estObjet(e.dessins) && e.dessins.tete !== undefined)
              ctx.addIssue({ code: 'custom', path: ['dessins', 'tete'], message: `garde-robe : le corps de race « ${e.id} » ne dessine pas la tête, que dessine la tête de sa race.` });
            if (e.kind === 'corps-de-race' && estObjet(e.dessins) && e.dessins.epaules !== undefined)
              ctx.addIssue({ code: 'custom', path: ['dessins', 'epaules'], message: `garde-robe : le corps de race « ${e.id} » ne dessine pas les épaules, que couvrent les pièces portées.` });
            if (e.kind === 'corps-de-race' && estObjet(e.dessins) && e.dessins.monture !== undefined)
              ctx.addIssue({ code: 'custom', path: ['dessins', 'monture'], message: `garde-robe : le corps de race « ${e.id} » ne dessine pas de monture, que dessine une pièce portée.` });
            const { montee } = e as { montee?: z.infer<typeof monteeSchema> };
            for (const vue of montee ? (['face', 'tournee'] as const) : []) {
              for (const couche of COUCHES_DE_LA_MONTURE) {
                const refus = refusDeSvg(montee![vue][couche], REPERE_DE_LA_NATURE.corps);
                if (refus) ctx.addIssue({ code: 'custom', path: ['montee', vue, couche], message: `garde-robe : la monture « ${e.id} » ${refus}.` });
              }
            }
            const coupes: [readonly string[], unknown][] = [[['dessins'], e.dessins], ...Object.entries(estObjet(e.allures) ? e.allures : {}).map(([allure, c]): [readonly string[], unknown] => [['allures', allure, 'dessins'], estObjet(c) ? c.dessins : undefined])];
            for (const [chemin, dessins] of coupes) {
              for (const [partie, svg] of Object.entries(estObjet(dessins) ? dessins : {}) as [PartieDuCorps, unknown][]) {
                const refus = typeof svg === 'string' && refusDeSvg(svg, REPERE_DE_LA_PARTIE[partie]);
                if (refus) ctx.addIssue({ code: 'custom', path: [...chemin, partie], message: `garde-robe : le dessin « ${chemin.slice(1, 2).map((a) => `${a} `).join('')}${partie} » de « ${e.id} » ${refus}.` });
              }
            }
            const cadreDuSommet = e.kind === 'tete' ? REPERES.tete : REPERES.coiffure;
            if (e.kind !== 'corps' && typeof e.sommet === 'number' && (e.sommet < cadreDuSommet.y || e.sommet > 0))
              ctx.addIssue({ code: 'custom', path: ['sommet'], message: `garde-robe : ${NOM_DU_SOMMET[e.kind as keyof typeof NOM_DU_SOMMET]} « ${e.id} » porte le sommet ${e.sommet}, entre ${cadreDuSommet.y} et le centre du visage (0) attendu.` });
            if (e.kind === 'corps' && typeof e.sommet === 'number' && estObjet(e.pointDeTete) && typeof e.pointDeTete.y === 'number') {
              const [haut, tete] = [REPERES.figurine.y, e.pointDeTete.y];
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
        parDefaut?: true;
      }[];
      const parDefaut = lignes.filter((e) => e.kind === 'tenue' && e.parDefaut);
      if (parDefaut.length > 1)
        ctx.addIssue({ code: 'custom', path: [lignes.indexOf(parDefaut[1]!), 'parDefaut'], message: `garde-robe : une seule tenue est par défaut, pas ${parDefaut.map((e) => `« ${e.id} »`).join(', ')}.` });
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

/** Id d'un corps de race : la sous-liste `kind=corps-de-race` de l'espace `garde-robe.json` (`npm run gen`). */
export type CorpsDeRaceId = IdsParEspace['garde-robe.json?kind=corps-de-race'];

/** Id d'un emplacement : la sous-liste `kind=emplacement` de l'espace `garde-robe.json` (`npm run gen`). */
export type EmplacementId = IdsParEspace['garde-robe.json?kind=emplacement'];

/** Ce qu'un ensemble habille : un objet ou une tenue. */
export type HabilleDEnsemble = z.output<typeof habilleSchema>;
