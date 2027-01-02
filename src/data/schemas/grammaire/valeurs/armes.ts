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

/** `ItemCapabilities` (`schemas/trappings.types.ts`) — sac de drapeaux IRRÉDUCTIBLES, tous optionnels, et de valeurs. */
export const itemCapabilitiesSchema = nommerChamps(z.strictObject({
  preventForcedDrop: z.boolean().optional(),
  weatherProtection: z.boolean().optional(),
  placesDAbri: z.number().int().min(1).optional(),
  couchage: z.boolean().optional(),
  isRations: z.boolean().optional(),
  isGrimoire: z.boolean().optional(),
  lisibleSousLeVent: ref('domain').optional(),
  isSpellComponent: z.boolean().optional(),
  prolongeLeContact: z.boolean().optional(),
  lockpicks: z.boolean().optional(),
  scurvyGuard: z.boolean().optional(),
  drContreLeFroid: z.number().optional(),
  shipParts: z.boolean().optional(),
  disarmImmune: z.boolean().optional(),
  detruitAuLancer: z.boolean().optional(),
  /** AA 64 l.13-15 ; LRCC 21 l.121 */
  meche: z.number().int().min(1).optional(),
  dissoutLObstacle: z.boolean().optional(),
  armureDeMonture: z.boolean().optional(),
  ropeMode: z.boolean().optional(),
  waterContainer: z.boolean().optional(),
  improvisedWithoutCharge: z.boolean().optional(),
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

/** Une capacité de `itemCapabilitiesSchema`, nommée par le libellé de son champ (`skills.tool.capability`). */
export const capaciteDObjetSchema = enumNomme(tableTotale(itemCapabilitiesSchema.keyof().exclude(['drContreLeFroid', 'placesDAbri', 'accrocheAvec', 'dechargeSurMaladresse', 'lisibleSousLeVent', 'meche']).options, (cle) => metaDesChamps(itemCapabilitiesSchema, { exigees: true })[cle].label));
