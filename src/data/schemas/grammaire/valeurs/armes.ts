import { nommerChamps, nommerNoeud, metaDesChamps } from '../meta';
import { tableTotale } from '../../../../lib/tableTotale';
import { z } from 'zod';
import { REACH_LABELS, REACH_VARIABLE } from '../../../../engine/types';
import { ref } from '../ref';
import { enumNomme } from './enums';

/** `ReachValue` (`src/engine/types.ts`) : les SEPT longueurs de l'axe d'Allonge (LDB 62 l.154-162) ou
 *  « Variable » (Arme improvisée, l.31). Vocabulaire FERMÉ, validé au CHARGEMENT (fail-fast) : hors de
 *  cette liste, `reachIdOf` ne rendrait aucun rang et toute règle d'Allonge se tairait en silence. */
export const reachSchema = z.enum([REACH_VARIABLE, ...Object.values(REACH_LABELS)]);

/** `WeaponDamageSpec` (`src/engine/types.ts`) — Dégâts d'arme : littéral, « – », ou Bonus de Force + valeur fixe.
 *  Lu par les armes du catalogue (`trappings`) et les manœuvres qui portent leurs Dégâts (`maneuvers`). ZI */
export const weaponDamageSpecSchema = z.union([
  nommerChamps(z.strictObject({ literal: z.string() }), { literal: { label: 'Valeur littérale' } }),
  nommerChamps(z.strictObject({ plusBF: z.boolean(), flat: z.number(), bare: z.literal(true).optional(), bfInclus: z.literal(true).optional() }), {
    plusBF: { label: 'Ajouter le Bonus de Force' },
    flat: { label: 'Valeur fixe' },
    bare: { label: 'Mains nues' },
    bfInclus: { label: 'Indice BF inclus' },
  }),
  nommerChamps(z.strictObject({ aucun: z.literal(true) }), { aucun: { label: 'Sans Dégâts' } }),
]);

/** `WeaponRangeSpec` : mètres fixes, ou Bonus de Force × bf (armes de jet). */
export const weaponRangeSpecSchema = z.union([nommerNoeud(z.number(), { label: 'mètres' }), nommerChamps(z.strictObject({ bf: z.number() }), { bf: { label: 'Bonus de Force' } })]);

/** La Portée et les Dégâts d'une arme quand sa munition n'a pas l'Atout `sans`. */
export const munitionOrdinaireSchema = nommerChamps(z.strictObject({ sans: ref('quality'), range: weaponRangeSpecSchema, damage: weaponDamageSpecSchema }), {
  sans: { label: 'sans l’Atout' }, range: { label: 'Portée' }, damage: { label: 'Dégâts' },
});

/** `AmmoRangeMod` : fraction de la Portée de l'arme, ou ± mètres. */
export const ammoRangeModSchema = z.union([nommerChamps(z.strictObject({ facteur: z.number() }), { facteur: { label: 'Multiplicateur' } }), nommerChamps(z.strictObject({ add: z.number() }), { add: { label: 'Ajout' } })]);

/** Capacités IRRÉDUCTIBLES d'un objet, lues par `engine/capabilities` (`itemCapability` par objet, `hasCapability` agrégé). */
export const itemCapabilitiesSchema = nommerChamps(z.strictObject({
  /** Gantelet verrouillé (AA folio 94) : le porteur NE LÂCHE PAS l'arme tenue dans la main gantée la 1re
   *  fois que les circonstances l'y forceraient (désarmement / Piège-lame) — lu par `applyBladeTrap`
   *  (GATÉ sur le port). */
  preventForcedDrop: z.boolean().optional(),
  /** Protège des intempéries (Cape/Manteau, LDB 65 l.44) — annule le malus de Test d'Exposition au
   *  froid (GATÉ sur le port). */
  weatherProtection: z.boolean().optional(),
  placesDAbri: z.number().int().min(1).optional(),
  /** Couchage individuel contre le froid au repos, dans le paquetage. LDB 74 l.60 ; CRB 100 l.46 */
  couchage: z.boolean().optional(),
  /** Ration de voyage (LDB 66 l.20) — consommée par l'entretien de Faim (NON gaté). */
  isRations: z.boolean().optional(),
  /** Grimoire / livre de Sorts (LDB 47 l.21) — un Sort non mémorisé du Domaine peut y être lu (NON gaté). */
  isGrimoire: z.boolean().optional(),
  lisibleSousLeVent: ref('domain').optional(),
  /** Composant d'incantation (LDB 46 l.110-116), lié à un Sort par `ItemInstance.sortLie` (NON gaté). */
  isSpellComponent: z.boolean().optional(),
  /** Arme TENUE dont l'Allonge porte le contact d'un Sort (`voiesDuContact`, `noyau/contactDuSort.ts`). VDM 10 l.99-103 ;
   *  CRB 070 l.37 ; CRB 099 l.20 */
  prolongeLeContact: z.boolean().optional(),
  /** Outils de crochetage (LDB 67 l.66 : « nécessaire pour utiliser la Compétence Crochetage sans
   *  pénalité ») — consommé par `SkillData.tool` (crochetage → −10 sans outil, LDB 09 l.168). NON gaté
   *  sur le port : les posséder suffit (on les sort pour s'en servir, comme `isRations`). */
  lockpicks: z.boolean().optional(),
  /** Soupe de chou fermenté : la posséder suffit. MDG 75 l.29 */
  scurvyGuard: z.boolean().optional(),
  /** Le DR que l'objet PORTÉ donne au Test d'Exposition au froid. MDG 76 l.45 */
  drContreLeFroid: z.number().optional(),
  /** Pièces détachées de navire (MDG 76 l.47-49) : « consommées quand vous entreprenez l'Activité
   *  Entretien du navire » — NON gaté (stock de cale). */
  shipParts: z.boolean().optional(),
  /** Arme SOLIDEMENT FIXÉE au porteur (Poing de fer ogre, ADE II 12 l.92-96 : « il ne pourra pas en
   *  être désarmé ») — immunité PERMANENTE et INCONDITIONNELLE au retrait (op `disarm`, `engine/ops/objets.ts`),
   *  distincte du Gantelet verrouillé (`preventForcedDrop`, AA folio 94 : protection À USAGE UNIQUE par
   *  période avec pénalité de -20). Lue par-objet (`itemCapability`), pas gatée sur le port : l'arme est
   *  fixée à la main qui la tient. */
  disarmImmune: z.boolean().optional(),
  /** Objet lancé détruit, qui ne tombe pas au sol (`appliquerLaTouche`, `noyau/combat/toucheDuCoup.ts`). #4330 */
  detruitAuLancer: z.boolean().optional(),
  /** AA 64 l.13-15 ; LRCC 21 l.121 */
  meche: z.number().int().min(1).optional(),
  /** Employé contre une porte ou un mur, il en vient à bout (`enfoncerUnePorte.ts`). VDM 21 l.129 */
  dissoutLObstacle: z.boolean().optional(),
  /** Armure de monture, portée par la bête et jamais équipée par une dotation (`harnacher`, `noyau/mount.ts`). AA 70 l.46 ; ADE I 40 l.62 ; #4135 */
  armureDeMonture: z.boolean().optional(),
  /** Arme à corde séparable (Lance-harpon, ADE II 12 l.75 : « Si la corde est séparée de la flèche, la
   *  portée passe à 60 et l'arme ne possède plus l'Atout Immobilisante ») — active le mode de tir
   *  `WeaponContext.harpoonRopeCut` (`effectiveWeapon`, `noyau/combat/arme.ts` `weaponContextOf`), choisi
   *  par le joueur avant le jet (`AttaqueDue.harpoonRopeCut`). Lue par-objet (`itemCapability`). */
  ropeMode: z.boolean().optional(),
  /** Contenant d'eau (Outre à eau, LDB 64 l.18 / Seau, LDB 67 l.59) : consommé par l'action de combat « Asperger
   *  d'eau » (MDG 82 l.19, #497) qui pose `Combatant.wateredThisRound` sur une Créature marine
   *  adjacente hors de l'eau — NON gaté sur le port (on le sort du sac, comme `isRations`). */
  waterContainer: z.boolean().optional(),
  /** LDB 62 l.58 ; AA 53 l.23 */
  improvisedWithoutCharge: z.boolean().optional(),
  /** Ce que l'objet a perdu ne se répare pas (`engine/repair.ts`). TOS 20 l.9 */
  irreparable: z.boolean().optional(),
  accrocheAvec: ref('trapping').optional(),
  /** AA 62 l.11, l.40 */
  dechargeSurMaladresse: enumNomme({ porteur: 'dans le corps du porteur', derriere: 'sur qui se tient derrière lui' }).optional(),
}), {
  preventForcedDrop: { label: 'Empêche la perte forcée' },
  weatherProtection: { label: 'Protection contre les intempéries' },
  placesDAbri: { label: 'Places d’abri', hint: 'Dormeurs que l’objet abrite au camp' },
  couchage: { label: 'Couchage contre le froid' },
  isRations: { label: 'Rations' },
  isGrimoire: { label: 'Grimoire' },
  lisibleSousLeVent: { label: 'Lisible sous un Vent', hint: 'Le grimoire ne se lit que là où le Vent de ce Domaine domine' },
  isSpellComponent: { label: 'Composant d’incantation' },
  prolongeLeContact: { label: 'Prolonge le contact d’un Sort' },
  lockpicks: { label: 'Crochets' },
  scurvyGuard: { label: 'Protection contre le scorbut' },
  drContreLeFroid: { label: 'DR contre le froid', hint: 'Au Test d’Exposition au froid, quand l’objet est porté' },
  shipParts: { label: 'Pièces de navire' },
  disarmImmune: { label: 'Immunité au désarmement' },
  detruitAuLancer: { label: 'Détruit au lancer' },
  meche: { label: 'Mèche', hint: 'Les Rounds dont on la règle au plus : au chargement d’une munition, au lancer d’une arme de jet' },
  dissoutLObstacle: { label: 'Dissout l’obstacle', hint: 'Étalé hors d’un combat sur une porte ou un mur, l’objet le fait céder et y passe' },
  armureDeMonture: { label: 'Armure de monture' },
  ropeMode: { label: 'Usage de la corde' },
  waterContainer: { label: 'Récipient d’eau' },
  improvisedWithoutCharge: { label: 'Improvisée sans Charge' },
  irreparable: { label: 'Dégâts irréparables' },
  accrocheAvec: { label: 'Accroche avec', hint: 'L’objet qui, porté avec celui-ci, ouvre l’escalade d’une paroi fermée à qui n’a pas le Talent Grimpeur' },
  dechargeSurMaladresse: { label: 'Se décharge sur une Maladresse', hint: 'Maniée en mêlée, chargée' },
});

export type ItemCapabilities = z.infer<typeof itemCapabilitiesSchema>;

/** Une capacité de `itemCapabilitiesSchema`, nommée par le libellé de son champ (`skills.tool.capability`). */
export const capaciteDObjetSchema = enumNomme(tableTotale(itemCapabilitiesSchema.keyof().exclude(['drContreLeFroid', 'placesDAbri', 'accrocheAvec', 'dechargeSurMaladresse', 'lisibleSousLeVent', 'meche']).options, (cle) => metaDesChamps(itemCapabilitiesSchema, { exigees: true })[cle].label));
