import { nommerChamps, nommerNoeud } from '../meta';
import { z } from 'zod';
import type { Slot } from '../../../../lib/palette';
import type { Sexe as SexeDApparence } from '../../../../lib/sexe';
import { ref } from '../ref';
import { enumNomme, idDIconeSchema } from './enums';
import { especeDApparenceSchema, tenueFermeeSchema, apparencesDObjetsSchema, emblemeSchema } from './objets';

/** Couleur `#rrggbb` en minuscules, la SEULE graphie de couleur du dépôt : toute couleur persistée, dont
 *  chaque surcharge de palette (#1903). */
export const couleurHexSchema = z.string().regex(/^#[0-9a-f]{6}$/, 'couleur hexadécimale « #rrggbb » attendue');

/** Le signe d'une voie de lanceur (un Domaine, un dieu) sur le portrait de qui la suit. */
export const signeDeVoieSchema = nommerChamps(z.strictObject({ icone: idDIconeSchema, teinte: couleurHexSchema }), {
  icone: { label: 'Icône' },
  teinte: { label: 'Teinte' },
});

/** Le libellé de chaque emplacement de palette (`SLOTS`, `src/lib/palette.ts`). */
const LIBELLES_DES_SLOTS = {
  peau: 'Peau', cheveux: 'Cheveux', yeux: 'Yeux', vet1: 'Étoffe principale', vet2: 'Étoffe secondaire', cuir: 'Cuir', metal: 'Métal',
  metal2: 'Métal secondaire', corps: 'Corps', accent: 'Accent', bois: 'Bois', corne: 'Corne', fourrure: 'Fourrure', plume: 'Plume', vegetal: 'Végétal',
  planche: 'Planche', joint: 'Joint', gravats: 'Gravats', barreau: 'Barreau', traverse: 'Traverse', vitre: 'Vitre',
} as const satisfies Readonly<Record<Slot, string>>;

/** Un emplacement de palette. */
export const slotSchema = nommerNoeud(enumNomme(LIBELLES_DES_SLOTS), { label: 'Emplacement de palette' });

/** Palette de couleurs persistée : clés dans `SLOTS`, valeurs `couleurHexSchema` (#1903) — palette des teintes d'objet
 *  de `materials.json`. */
export const surchargePaletteSchema = z.partialRecord(slotSchema, couleurHexSchema);

/** Le libellé de chaque sexe d'une apparence (`SEXES`, `src/lib/sexe.ts`). */
const LIBELLES_DES_SEXES = { M: 'Masculin', F: 'Féminin' } as const satisfies Readonly<Record<SexeDApparence, string>>;

/** Sexe d'une apparence — UNE déclaration pour `entityAppearanceSchema` et `defs/personnages/pregens.ts`.
 *  Chaque affichage lit le libellé par
 *  `libelleDeValeur(sexeSchema, v)`. */
export const sexeSchema = enumNomme(LIBELLES_DES_SEXES);
export type Sexe = z.infer<typeof sexeSchema>;

/** La corpulence d'un personnage, de maigre à gros (`src/lib/corpulence.ts`). */
export const corpulenceSchema = z.number().min(0).max(1);
/** La taille d'un personnage, rapportée à celle de son peuple. */
const statureSchema = z.number().min(0.8).max(1.2);

/** Palette d'un personnage ou d'un élément 3D : une couleur du nuancier (`materials.json`, domaine `couleur`) par
 *  emplacement de palette. */
export const couleursSchema = z.partialRecord(slotSchema, ref('material', undefined, 'couleur'));

/** `EntityAppearance` (`src/engine/authoringAppearance.ts`) — apparence d'entité, composée par
 *  `creatures`, la scène (`SceneEntity.appearance`) et le narratif. */
export const entityAppearanceSchema = nommerChamps(z.strictObject({
  sex: sexeSchema.optional(),
  build: corpulenceSchema.optional(),
  stature: statureSchema.optional(),
  species: especeDApparenceSchema.optional(),
  rendu: ref('raceAppearance').optional(),
  tenue: tenueFermeeSchema.optional(),
  habit: ref('gardeRobe', undefined, 'tenue').optional(),
  /** Armure de statbloc (PA par localisation, sans inventaire) portée et dessinée (#774) ; absente : portée quand la
   *  matière lue de son Trait Armure n'est pas la peau (`SourceDArmure.portee`, #6487). LDB 85 l.39 */
  armurePortee: z.boolean().optional(),
  apparencesObjets: apparencesDObjetsSchema.optional(),
  embleme: emblemeSchema.optional(),
  couleurs: couleursSchema.optional(),
}), { stature: { label: 'taille', hint: 'De 0,8, petit, à 1,2, grand, pour son peuple' }, habit: { label: 'habit', hint: 'Tenue de la garde-robe portée hors de toute carrière' }, embleme: { label: 'emblème' }, couleurs: { label: 'couleurs', hint: 'Couleur du nuancier par emplacement de palette ; absente, celle de la créature ou de la race de rendu, sinon la matière du modèle ; la teinte d’un objet passe devant' }, sex: { label: "sexe" }, build: { label: 'corpulence', hint: 'De 0, maigre, à 1, gros ; absente, moyenne' }, species: { label: "espèce" }, rendu: { label: 'race de rendu', hint: 'Corps et tête dessinés ; absente, ceux de l’espèce' }, tenue: { label: "tenue" }, armurePortee: { label: "armure portée", hint: "Armure de statbloc dessinée ; absente : dessinée si la matière lue du Trait Armure n’est pas la peau ; non : jamais" }, apparencesObjets: { label: "apparences d’objets", texte: { regime: "technique" } } });

/** Le porteur d'une tenue sur l'illustration de sa carrière : son peuple, son sexe, sa corpulence, sa taille et ses couleurs, que prennent la galerie et les
 *  figurants anonymes (`pionDeCarriere`, `src/hote/galerieDesPions.ts`). */
export const porteurSchema = nommerChamps(
  z.strictObject({ species: especeDApparenceSchema.optional(), sex: sexeSchema.optional(), build: corpulenceSchema.optional(), stature: statureSchema.optional(), couleurs: couleursSchema.optional() }),
  { species: { label: 'peuple' }, sex: { label: 'sexe' }, build: { label: 'corpulence', hint: 'De 0, maigre, à 1, gros ; absente, moyenne' }, stature: { label: 'taille', hint: 'De 0,8, petit, à 1,2, grand, pour son peuple ; absente, elle varie d’une personne à l’autre' }, couleurs: { label: 'couleurs', hint: 'Cheveux, peau et yeux du nuancier' } },
);
