/** Les nœuds d'un déplacement : la voie d'un véhicule, le paysage d'une voie, ce qu'une propulsion apporte et force.
 *  MDG 12 l.311 ; MDG 13 l.9, l.95-107 ; MSRC 07 l.172-182 ; MSRC 12 l.255 */
import { z } from 'zod';
import { COUCHES_DE_PAYSAGE } from '../paysages';
import { structureDuDomaine } from './interne/domaine';
import { nommerChamps } from './meta';
import { recordDIds, ref, type PorteeLocale } from './ref';
import { consequenceDeManiementSchema } from './reference';
import { difficultySchema, enumNomme } from './valeurs';

/** Une voie d'un véhicule, et le Mouvement et la longueur qu'elle lui fixe. MSRC 07 l.172-182 ; MDG 13 l.9 */
export const voieDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  voie: ref('voieDeDeplacement'),
  m: z.number().positive().optional(),
  lengthM: z.number().int().positive().optional(),
}), { voie: { label: 'voie' }, m: { label: 'Mouvement' }, lengthM: { label: 'longueur en mètres' } }), { raison: 'les voies que parcourt un véhicule du catalogue', ticket: 7491 });

/** Les bords d'un véhicule, que ses stations nomment. */
export const BORDS_DU_VEHICULE = { collection: 'bords', catalogue: 'bords du véhicule' } as const satisfies PorteeLocale;

/** Un bord d'un véhicule : ses places, s'il enferme ceux qui s'y tiennent, la station par où il s'ouvre, et l'État du véhicule
 *  qui l'ouvre. EW 16 l.11-15 ; EW 19 l.11-15, l.131 */
export const bordDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  places: z.number().int().positive(),
  ferme: z.literal(true).optional(),
  trappe: ref('station').optional(),
  ouvertPar: ref('etat').optional(),
}).refine((b) => b.ferme || !b.ouvertPar, { path: ['ouvertPar'], message: 'seul un bord fermé dit l’État qui l’ouvre.' }), { id: { label: 'identifiant', texte: { regime: 'technique' } }, places: { label: 'places' }, ferme: { label: 'fermé' }, trappe: { label: 'trappe', hint: 'La station par où il s’ouvre : personne pour la garder, et qui est monté dessus frappe dedans' }, ouvertPar: { label: 'État qui l’ouvre' } }), { raison: 'les places à bord d’un véhicule du catalogue', ticket: 7491 });

/** Ce que chaque point de sa réserve fait parcourir à un véhicule. EW 18 l.31-35 */
export const marcheDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  avant: z.number().positive(),
  arriere: z.number().positive(),
  virage: z.union([z.literal(45), z.literal(90), z.literal(180)]),
}), { avant: { label: 'mètres en avant par point' }, arriere: { label: 'mètres en arrière par point' }, virage: { label: 'virage après chaque pas (degrés au plus)' } }), { raison: 'la marche d’un véhicule que meut sa réserve', ticket: 7491 });

/** La défense d'un véhicule en mêlée : la Compétence de qui tient la station qui le conduit, et le DR qu'il oppose sans
 *  conducteur ou contre qui est monté à son bord. EW 19 l.116 */
export const defenseDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  competence: ref('skill'),
  station: ref('station'),
  drSansConducteur: z.number().int().max(-1),
}), {
  competence: { label: 'Compétence' },
  station: { label: 'station du conducteur' },
  drSansConducteur: { label: 'DR sans conducteur', hint: 'Compté d’office quand personne ne conduit, ou contre un assaillant monté à bord' },
}), { raison: 'la défense d’un véhicule du catalogue', ticket: 7491 });

/** Une station à bord d'un véhicule, et combien s'y tiennent. */
export const stationDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  station: ref('station'),
  nombre: z.number().int().positive().optional(),
  /** EW 16 l.17-31 */
  unParRound: z.literal(true).optional(),
  /** EW 16 l.11-15 */
  bord: ref(BORDS_DU_VEHICULE).optional(),
}), { station: { label: 'station' }, nombre: { label: 'nombre de places' }, unParRound: { label: 'un seul geste par Round' }, bord: { label: 'bord' } }), { raison: 'les stations à bord d’un véhicule du catalogue', ticket: 7491 });

/** La propulsion qu'une Amélioration ajoute au bateau. MDG 12 l.311 ; MSRC 12 l.255 */
export const propulsionApporteeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  propulsion: ref('propulsion'),
  m: recordDIds('voieDeDeplacement', z.number().positive()).optional(),
}), { propulsion: { label: 'Propulsion' }, m: { label: 'Mouvement par voie' } }), { raison: 'la propulsion qu’une Amélioration de navire ajoute', ticket: 7491 });

/** Ce qu'une Amélioration change à l'arme de choc du véhicule (`armeDeChoc`), au vocabulaire de `ConsequenceDeManiement` ;
 *  `drDuConducteur` : ce que gagne le jet gardé du conducteur (`attackerBonusSL`). SWC 05 l.81-83 */
export const chocAmelioreSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...consequenceDeManiementSchema.pick({ qualites: true, removeQualities: true }).shape,
  drDuConducteur: z.number().int().optional(),
}), {
  qualites: { label: 'Atouts et Défauts', hint: 'Remplacent ceux de même id du choc' },
  removeQualities: { label: 'Atouts et Défauts ôtés' },
  drDuConducteur: { label: 'DR du conducteur', hint: 'Ajoutés au jet gardé du conducteur qui piétine' },
}), { raison: 'ce qu’une Amélioration change au choc d’un véhicule', ticket: 7491 });

/** Un palier du rythme forcé. MDG 13 l.95-107 */
export const rythmeForceSchema = structureDuDomaine(nommerChamps(z.strictObject({ bonusM: z.number().int().positive(), difficulty: difficultySchema }), {
  bonusM: { label: 'Bonus de Mouvement' },
  difficulty: { label: 'Difficulté' },
}), { raison: 'les paliers du rythme forcé d’une propulsion', ticket: 7491 });

/** Les plans du paysage de la famille `famille` (`COUCHES_DE_PAYSAGE`), l'id et le libellé sans la lumière qui les finit. */
const plansDuPaysage = (famille: RegExp) => enumNomme(Object.fromEntries(Object.values(COUCHES_DE_PAYSAGE).filter(({ id }) => famille.test(id)).map(({ id, label }) => [
  id.replace(/^equipage-|-(aube|jour|soir|nuit|ombre)$/g, ''),
  label.replace(/ (au jour|à contre-jour|d’aube|de jour|du soir|de nuit)$/, ''),
])));
const planDuPaysage = plansDuPaysage(/^(relief|brume|avant)-/);

/** Le paysage d'une voie. */
export const decorDeVoieSchema = structureDuDomaine(nommerChamps(z.strictObject({
  relief: z.array(planDuPaysage),
  avant: z.array(planDuPaysage),
  equipage: plansDuPaysage(/^equipage-/).optional(),
}), {
  relief: { label: 'Relief, du plus lointain au plus proche' },
  avant: { label: 'Premier plan' },
  equipage: { label: 'Bateau du paysage' },
}), { raison: 'le paysage d’une voie du catalogue', ticket: 7491 });
