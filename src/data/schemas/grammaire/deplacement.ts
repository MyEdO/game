/** Les nœuds d'un déplacement : la voie d'un véhicule, ses propulsions, le paysage d'une voie, ce qu'une propulsion apporte et force.
 *  MDG 12 l.311 ; MDG 13 l.9, l.95-107 ; MSRC 07 l.172-182 ; MSRC 12 l.255 */
import { z } from 'zod';
import { COUCHES_DE_PAYSAGE } from '../paysages';
import { structureDuDomaine } from './interne/domaine';
import { executeesDe } from './mecanique';
import { metaDesChamps, nommerChamps } from './meta';
import { raffinementDeCatalogue, recordDIds, ref } from './ref';
import { difficultySchema, enumNomme, plageSchema } from './valeurs';
import { entreeDe } from '../catalogue/catalogue';

/** Une voie d'un véhicule, et le Mouvement et la longueur qu'elle lui fixe. MSRC 07 l.172-182 ; MDG 13 l.9 */
export const voieDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  voie: ref('voieDeDeplacement'),
  m: z.number().positive().optional(),
  lengthM: z.number().int().positive().optional(),
}), { voie: { label: 'voie' }, m: { label: 'Mouvement' }, lengthM: { label: 'longueur en mètres' } }), { raison: 'les voies que parcourt un véhicule du catalogue', ticket: 7491 });

/** Une station à bord d'un véhicule, et combien s'y tiennent. */
export const stationDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  station: ref('station'),
  nombre: z.number().int().positive().optional(),
  /** EW 16 l.17-31 */
  unParRound: z.literal(true).optional(),
}), { station: { label: 'station' }, nombre: { label: 'nombre de places' }, unParRound: { label: 'un seul geste par Round' } }), { raison: 'les stations à bord d’un véhicule du catalogue', ticket: 7491 });

/** La propulsion qu'une Amélioration ajoute au bateau. MDG 12 l.311 ; MSRC 12 l.255 */
export const propulsionApporteeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  propulsion: ref('propulsion'),
  m: recordDIds('voieDeDeplacement', z.number().positive()).optional(),
}), { propulsion: { label: 'Propulsion' }, m: { label: 'Mouvement par voie' } }), { raison: 'la propulsion qu’une Amélioration de navire ajoute', ticket: 7491 });

/** La Spécialisation que le véhicule fixe à la Compétence de sa propulsion. MDG 13 l.18 ; LDB 09 l.571 */
const refuserLaSpecDeLaPropulsion = raffinementDeCatalogue<{ propulsion: { id: string }; spec?: string }>((lire) => {
  const cat = lire.catalogueLu('propulsion');
  const competences = lire.specialisations('skill');
  return ({ propulsion, spec }, ctx) => {
    const competence = entreeDe('propulsions', propulsion.id, cat())?.competence;
    if (spec === undefined || !competence) return;
    const refus = competences.refus(competence.id, spec);
    if (competence.spec !== undefined) ctx.addIssue({ code: 'custom', path: ['spec'], message: `la propulsion « ${propulsion.id} » fixe déjà la Spécialisation de sa Compétence` });
    else if (refus) ctx.addIssue({ code: 'custom', path: ['spec'], message: competences.message(competence.id, spec, refus, false) });
  };
});

/** Profil d'une propulsion : son entrée, Mouvement, équipage minimum et la Spécialisation que le bateau fixe à sa
 *  Compétence (MDG 12 l.41, l.114-133 ; MDG 13 l.18 ; LDB 09 l.571) — déclaré ICI une fois : `ship-construction` (tableau
 *  standard) et `vehicles` le lisent. */
export const profilDePropulsionSchema = nommerChamps(
  z.strictObject({ propulsion: ref('propulsion'), m: z.number(), crew: z.number(), spec: z.string().min(1).optional() }).check(refuserLaSpecDeLaPropulsion), {
  propulsion: { label: 'propulsion' },
  m: { label: 'Mouvement' },
  crew: { label: 'équipage' },
  spec: { label: 'Spécialisation de sa Compétence', texte: { regime: 'technique' } },
});

/** Profil d'une propulsion par des bêtes (`propulsions.json › station`) : son entrée, combien de bêtes tirent le véhicule
 *  et la Spécialisation de sa Compétence ; celui d'un navire porte en plus son Mouvement, son équipage minimum et ce que la mort
 *  d'une bête fait à la coque (`perte`). EDOC 07 l.233-243 ; SWC 05 l.161 ; TOS 24 l.9-31 */
export const profilDeTractionSchema = structureDuDomaine(nommerChamps(
  z.strictObject({
    propulsion: profilDePropulsionSchema.shape.propulsion, betes: plageSchema, spec: profilDePropulsionSchema.shape.spec,
    m: profilDePropulsionSchema.shape.m.optional(), crew: profilDePropulsionSchema.shape.crew.optional(), perte: executeesDe().optional(),
  })
    .check(refuserLaSpecDeLaPropulsion)
    .refine(({ m, crew }) => (m === undefined) === (crew === undefined), { path: ['crew'], message: 'le Mouvement et l’équipage d’un navire vont ensemble' })
    .refine(({ m, perte }) => m !== undefined || perte === undefined, { path: ['perte'], message: 'la perte des bêtes ne joue que sur un navire, qui porte son Mouvement' })
    .refine(({ betes: { min, max } }) => Number.isInteger(min) && Number.isInteger(max) && min >= 1 && max >= min, { path: ['betes'], message: 'un attelage compte des bêtes entières, une au moins, du minimum au maximum' }), {
  ...metaDesChamps(profilDePropulsionSchema, { exigees: true }),
  m: { label: 'Mouvement', hint: 'Celui d’un navire ; vide : le véhicule avance au pas de ses bêtes' },
  betes: { label: 'bêtes', hint: 'Sous le minimum, le véhicule n’avance pas' },
  perte: { label: 'À la mort d’une bête', hint: 'Effets joués sur la coque quand une bête qui la tire meurt, en plus de l’arrêt ; vide : aucun' },
}), { raison: 'l’attelage d’un véhicule : seul le véhicule déclare les bêtes qui le tirent', ticket: 7491 });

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
