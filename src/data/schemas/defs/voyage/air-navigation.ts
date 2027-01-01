/** EER 014 l.7-45 ; DPG 29 l.21 ; DPG 28 l.19 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import {
  baremeDeSurchargeSchema, brecheHorsBatailleSchema, carburantAuCombatSchema, ecrasementSchema, effetDuVentEnVolSchema, hauteAltitudeSchema, heuresParPiloteSchema, pointeDeVitesseSchema, remorquageSchema, reussiteDuPiloteSchema, tempeteEnVolSchema, testDuPiloteSchema, usageRepeteSchema, volRateSchema,
} from '../../grammaire/deplacement';
import { affinerAvecCatalogues } from '../../grammaire/raffinement';
import { riverWindDirId } from './river-navigation';

export const file = 'air-navigation.json';
export const famille = 'config';

/** Le tableau des vents, par id de force du fleuve (`river-navigation.json › windForces`) : toutes, et elles seules. */
const effetsParForce = affinerAvecCatalogues(z.record(z.string(), z.record(riverWindDirId, effetDuVentEnVolSchema)), (lire) => {
  const cat = lire.catalogueLu('river-navigation.json');
  return (effets, ctx) => {
    const forces = (cat()['river-navigation.json']?.windForces.entries ?? []).map((f) => f.id);
    for (const id of Object.keys(effets))
      if (!forces.includes(id)) ctx.addIssue({ code: 'custom', path: [id], message: `« ${id} » n'est pas une force de vent du fleuve (${forces.join(', ')}).` });
    for (const id of forces)
      if (!(id in effets)) ctx.addIssue({ code: 'custom', path: [id], message: `la force de vent « ${id} » n'a pas d'effet en vol.` });
  };
});

const doc = document(
  'air-navigation',
  famille,
  {
    effects: effetsParForce,
    pilotage: reussiteDuPiloteSchema,
    louvoyage: testDuPiloteSchema,
    decollageEtAtterrissage: testDuPiloteSchema,
    tenirLAir: testDuPiloteSchema,
    guet: testDuPiloteSchema,
    altitudeDeCroisiere: z.number().positive(),
    hauteAltitude: hauteAltitudeSchema,
    tempete: tempeteEnVolSchema,
    brecheHorsBataille: brecheHorsBatailleSchema,
    carburantAuCombat: carburantAuCombatSchema,
    canonAVapeur: usageRepeteSchema,
    pointeDeVitesse: pointeDeVitesseSchema,
    ecrasement: ecrasementSchema,
    surcharge: baremeDeSurchargeSchema,
    rate: volRateSchema,
    heuresParPilote: heuresParPiloteSchema,
    remorquage: remorquageSchema,
  },
  {
    effects: { label: 'Effets du vent', hint: 'Par force de vent du fleuve et vent relatif : % de vitesse, louvoyage, tempête' },
    pilotage: { label: 'Réussite du pilote', hint: 'Les DR sous lesquels un Test réussi au dé compte pour un échec' },
    louvoyage: { label: 'Louvoyage', hint: 'Le Test qui gagne le bonus d’un vent de côté' },
    decollageEtAtterrissage: { label: 'Décollage et atterrissage', hint: 'Le Test de chaque décollage et de chaque atterrissage' },
    tenirLAir: { label: 'Tenir l’air', hint: 'Le Test de qui reste en vol dans la tempête' },
    guet: { label: 'Guet du vent', hint: 'Le Test de Perception qui annonce la bascule du vent' },
    altitudeDeCroisiere: { label: 'Altitude de croisière (pieds)' },
    hauteAltitude: { label: 'Haute altitude', hint: 'Ce que brûle, à toute propulsion, l’appareil dont le moteur chauffe le ballon' },
    tempete: { label: 'Tempête', hint: 'Ce que coûte un Test raté pour tenir l’air' },
    brecheHorsBataille: { label: 'Brèche hors bataille', hint: 'Ce que la cale perd, une seule fois, par une brèche ouverte hors bataille' },
    carburantAuCombat: { label: 'Carburant au combat', hint: 'Ce que brûle un Round où l’appareil esquive ou tient un vent de tempête' },
    canonAVapeur: { label: 'Canon à vapeur', hint: 'L’usage répété qui entame la réserve de charbon' },
    pointeDeVitesse: { label: 'Pointe de vitesse', hint: 'Les DR d’échec dès lesquels la pointe coûte de l’altitude' },
    ecrasement: { label: 'Écrasement', hint: 'Une perte d’altitude qui écrase l’appareil, et ce que subissent ceux qu’il porte ou couvre' },
    surcharge: { label: 'Surcharge', hint: 'Paliers de surcharge des aéronefs' },
    rate: { label: 'Décollage ou atterrissage raté', hint: 'Heures perdues et Dégâts de coque' },
    heuresParPilote: { label: 'Heures de vol par pilote', hint: 'Heures de vol par jour qu’un pilote tient' },
    remorquage: { label: 'Remorquage', hint: 'La marche du groupe qui tire au sol un appareil sans pilote ni propulsion' },
  },
  { codex: { keys: ['airNavigation'] }, edit: { object: 'unique' } },
  { exiges: ['source'] },
);

export const schema = doc.schema;
export const meta = doc.meta;
export const exposition = doc.exposition;
