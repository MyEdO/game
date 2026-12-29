/** Les nœuds d'un déplacement : la voie d'un véhicule, ses propulsions, le paysage d'une voie, ce qu'une propulsion apporte et force.
 *  MDG 12 l.313 ; MDG 13 l.9, l.95-107 ; MSRC 07 l.172-182 ; MSRC 12 l.255 */
import { z } from 'zod';
import { COUCHES_DE_PAYSAGE } from '../paysages';
import { structureDuDomaine } from './interne/domaine';
import { executeesDe, mecaniqueDe, passifsDe } from './mecanique/opsRecursives';
import { REGIMES_DES_EFFETS_DECLENCHES } from './mecanique/regimes';
import { coutEnReserveSchema } from './mecanique/valeursDOp';
import { metaDesChamps, nommerChamps, nommerNoeud } from './meta';
import {
  raffinementDeCatalogue,
  recordDIds,
  ref,
  refOuSpec,
  type PorteeLocale,
  idDe,
  refs,
} from './ref';
import { consequenceDeManiementSchema } from './reference';
import { reachSchema } from './valeurs/armes';
import { difficultySchema } from './valeurs/difficulte';
import { enumNomme } from './valeurs/enums';
import { maisonSchema, sourceRefSchema } from './valeurs/source';
import { plageSchema } from './valeurs/plages';
import { tirageSchema } from './valeurs/des';
import { coffreDePieceSchema, posteSideSchema } from './valeurs/plan';
import { entreeDe } from '../catalogue/catalogue';

/** Une voie d'un véhicule, et le Mouvement et la longueur qu'elle lui fixe. MSRC 07 l.172-182 ; MDG 13 l.9 */
export const voieDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  voie: ref('voieDeDeplacement'),
  m: z.number().positive().optional(),
  longueurM: z.number().int().positive().optional(),
}), { voie: { label: 'voie' }, m: { label: 'Mouvement' }, longueurM: { label: 'longueur en mètres' } }), { raison: 'les voies que parcourt un véhicule du catalogue', ticket: 7491 });

/** Les bords d'un véhicule, que ses stations nomment. */
export const BORDS_DU_VEHICULE = { collection: 'bords', catalogue: 'bords du véhicule' } as const satisfies PorteeLocale;

/** Un bord d'un véhicule : ses places, s'il enferme ceux qui s'y tiennent, la station par où il s'ouvre, et l'État du véhicule
 *  qui l'ouvre. EW 16 l.11-15 ; EW 19 l.11-15, l.131 */
export const bordDuVehiculeSchema = nommerChamps(z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  places: z.number().int().positive(),
  closed: z.literal(true).optional(),
  trappe: ref('station').optional(),
  ouvertPar: ref('etat').optional(),
  /** EW 16 l.17 */
  chargement: z.number().positive().optional(),
}).refine((b) => b.closed || !b.ouvertPar, { path: ['ouvertPar'], message: 'seul un bord fermé dit l’État qui l’ouvre.' }), { id: { label: 'identifiant', texte: { regime: 'technique' } }, places: { label: 'places' }, closed: { label: 'fermé' }, trappe: { label: 'trappe', hint: 'La station par où il s’ouvre : personne pour la garder, et qui est monté dessus frappe dedans' }, ouvertPar: { label: 'État qui l’ouvre' }, chargement: { label: 'chargement', hint: 'Les Points d’Encombrement qu’il contient, en plus de ses places' } });

/** Ce que chaque point de sa réserve fait parcourir à un véhicule. EW 18 l.31-35 */
export const marcheDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  avant: z.number().positive(),
  arriere: z.number().positive(),
  virage: z.union([z.literal(45), z.literal(90), z.literal(180)]),
  /** EW 18 l.35 */
  renverse: refs('structure', { min: 1 }).optional(),
  /** EW 18 l.35 */
  abat: refs('prop', { min: 1 }).optional(),
  /** EW 16 l.41 */
  foule: refs('terrain', { min: 1 }).optional(),
}), { avant: { label: 'mètres en avant par point' }, arriere: { label: 'mètres en arrière par point' }, virage: { label: 'virage après chaque pas (degrés au plus)' }, renverse: { label: 'renverse', hint: 'Les Structures qu’il abat en passant, sans ralentir' }, abat: { label: 'abat', hint: 'Les décors qu’il abat en passant, sans ralentir' }, foule: { label: 'foule', hint: 'Les terrains difficiles qui ne le ralentissent pas' } }), { raison: 'la marche d’un véhicule que meut sa réserve', ticket: 7491 });

/** La défense d'un véhicule en mêlée : la Compétence de qui tient la station qui le conduit. Sans conducteur : le DR de sa table
 *  de coque (`drDuDefenseurImmobile`). EW 19 l.116 */
export const defenseDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  skill: ref('skill'),
  station: ref('station'),
}), {
  skill: { label: 'Compétence' },
  station: { label: 'station du conducteur' },
}), { raison: 'la défense d’un véhicule du catalogue', ticket: 7491 });

/** Une station à bord d'un véhicule, et combien s'y tiennent. */
export const stationDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  station: ref('station'),
  count: z.number().int().positive().optional(),
  /** EW 16 l.17-31 */
  unParRound: z.literal(true).optional(),
  /** EW 16 l.11-15 */
  bord: ref(BORDS_DU_VEHICULE).optional(),
}), { station: { label: 'station' }, count: { label: 'nombre de places' }, unParRound: { label: 'un seul geste par Round' }, bord: { label: 'bord' } }), { raison: 'les stations à bord d’un véhicule du catalogue', ticket: 7491 });

/** Ce qu'un véhicule garde à bord, à l'état neuf. EER 014 l.79, l.115 */
export const materielDuVehiculeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  objet: ref('trapping'),
  count: z.number().int().positive(),
}), { objet: { label: 'objet' }, count: { label: 'nombre' } }), { raison: 'le matériel de bord d’un véhicule du catalogue', ticket: 7421 });

/** Une pièce d'artillerie montée : l'engin, son bord, son coffre, ce que coûte son tir et où on la sert. MDG 12-13 ; EW 19 l.5-9 */
export const pieceMonteeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  engin: ref(idDe('engin', undefined, { nue: true })),
  /** Absent : pivot libre (`inFireArc`). */
  side: posteSideSchema.optional(),
  munitions: coffreDePieceSchema.optional(),
  /** EW 19 l.7 */
  cout: coutEnReserveSchema.optional(),
  /** EW 19 l.5 */
  unParRound: z.literal(true).optional(),
  /** La station du véhicule où ses servants se tiennent. EW 16 l.17-31 */
  station: ref('station').optional(),
}), { engin: { label: 'pièce' }, side: { label: 'côté' }, munitions: { label: 'munitions', texte: { regime: 'technique' } }, cout: { label: 'prix du tir' }, unParRound: { label: 'un seul tir par Round' }, station: { label: 'station' } }), { raison: 'les pièces qu’une Amélioration monte ; une pièce de conception ou de scène y ajoute ses champs', ticket: 7491 });

export type PieceMontee = z.output<typeof pieceMonteeSchema>;

/** Les pièces de conception d'un véhicule à un bord, ou sans bord : la pièce montée et leur nombre. HEPG 11 l.52-76 ; HEPG 13 l.13-17 ;
 *  TOS 23 l.9-17 ; DPG 29 l.40, l.52-56 */
export const posteDeSerieSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...pieceMonteeSchema.shape,
  count: z.number().int().min(1),
}), { ...metaDesChamps(pieceMonteeSchema, { exigees: true }), count: { label: 'nombre' } }), { raison: 'les pièces de conception, qu’un seul document porte : le véhicule est seul à avoir des bords à armer', ticket: 7494 });

/** La propulsion qu'une Amélioration ajoute au bateau. MDG 12 l.313 ; MSRC 12 l.255 */
export const propulsionApporteeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  propulsion: ref('propulsion'),
  m: recordDIds('voieDeDeplacement', z.number().positive()).optional(),
}), { propulsion: { label: 'Propulsion' }, m: { label: 'Mouvement par voie' } }), { raison: 'la propulsion qu’une Amélioration de navire ajoute', ticket: 7491 });

/** Ce que brûle une propulsion : `cargo.enc` de cette marchandise de la cale par `heures`, ou, sans cargaison, un
 *  réservoir qui tient `heures`, ou `vapeurDUnePiece.heures` quand cette pièce, qui tire sa vapeur, sert à répétition.
 *  EER 014 l.43 ; DPG 29 l.52, l.66 */
const carburantSchema = nommerChamps(z.strictObject({
  heures: z.number().positive(),
  cargo: nommerChamps(z.strictObject({ cargo: ref('cargo'), enc: z.number().positive() }), {
    cargo: { label: 'marchandise' },
    enc: { label: 'Encombrement brûlé' },
  }).optional(),
  vapeurDUnePiece: nommerChamps(z.strictObject({ engin: ref(idDe('engin', undefined, { nue: true })), heures: z.number().positive() }), {
    engin: { label: 'pièce' },
    heures: { label: 'heures de marche à l’usage répété' },
  }).optional(),
}), { heures: { label: 'heures de marche' }, cargo: { label: 'prise dans la cale' }, vapeurDUnePiece: { label: 'pièce qui tire sa vapeur' } });

/** La Spécialisation que le véhicule fixe à la Compétence de sa propulsion. MDG 13 l.18 ; LDB 09 l.571 */
const refuserLaSpecDeLaPropulsion = raffinementDeCatalogue<{ propulsion: { id: string }; spec?: string }>((lire) => {
  const cat = lire.catalogueLu('propulsion');
  const competences = lire.specialisations('skill');
  return ({ propulsion, spec }, ctx) => {
    const competence = entreeDe('propulsions', propulsion.id, cat())?.skill;
    if (spec === undefined || !competence) return;
    const refus = competences.refus(competence.id, spec);
    if (competence.spec !== undefined) ctx.addIssue({ code: 'custom', path: ['spec'], message: `la propulsion « ${propulsion.id} » fixe déjà la Spécialisation de sa Compétence` });
    else if (refus) ctx.addIssue({ code: 'custom', path: ['spec'], message: competences.message(competence.id, spec, refus, false) });
  };
});

/** Profil d'une propulsion : son entrée, Mouvement, équipage minimum et la Spécialisation que le bateau fixe à sa
 *  Compétence (MDG 12 l.43, l.116-135 ; MDG 13 l.18 ; LDB 09 l.571), le facteur de sa pointe de vitesse (DPG 29 l.58), le carburant qu'elle brûle — déclaré ICI une fois : `ship-construction` (tableau
 *  standard) et `vehicles` le lisent. */
export const profilDePropulsionSchema = nommerChamps(
  z.strictObject({ propulsion: ref('propulsion'), m: z.number(), crew: z.number(), spec: z.string().min(1).optional(), pointe: z.number().int().min(2).optional(), carburant: carburantSchema.optional() }).check(refuserLaSpecDeLaPropulsion), {
  propulsion: { label: 'propulsion' },
  m: { label: 'Mouvement' },
  crew: { label: 'équipage' },
  spec: { label: 'Spécialisation de sa Compétence', texte: { regime: 'technique' } },
  pointe: { label: 'pointe de vitesse, en fois son Mouvement' },
  carburant: { label: 'carburant' },
});

const { carburant: _carburant, pointe: _pointe, ...metaDeLaPropulsion } = metaDesChamps(profilDePropulsionSchema, { exigees: true });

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
  ...metaDeLaPropulsion,
  m: { label: 'Mouvement', hint: 'Celui d’un navire ; vide : le véhicule avance au pas de ses bêtes' },
  betes: { label: 'bêtes', hint: 'Sous le minimum, le véhicule n’avance pas' },
  perte: { label: 'À la mort d’une bête', hint: 'Effets joués sur la coque quand une bête qui la tire meurt, en plus de l’arrêt ; vide : aucun' },
}), { raison: 'l’attelage d’un véhicule : seul le véhicule déclare les bêtes qui le tirent', ticket: 7491 });

/** Le barème de surcharge des navires d'une procédure de voie, lu par `cargoOverload` : ses paliers en % de la Contenance,
 *  franchis au-delà de leur seuil, ou dès lui sous `seuilInclus`. MDG 12 l.70-79 ; EER 014 l.37 */
export const baremeDeSurchargeSchema = nommerChamps(z.strictObject({
  pctPlafond: z.number(),
  seuilInclus: z.boolean(),
  paliers: z.array(
    nommerChamps(z.strictObject({ id: z.string(), pctDepuis: z.number(), label: z.string(), mMod: z.number(), drDeManoeuvre: z.number() }), {
      id: { label: 'Identifiant' },
      pctDepuis: { label: 'À partir de (%)' },
      label: { label: 'Libellé' },
      mMod: { label: 'Modificateur de Mouvement' },
      drDeManoeuvre: { label: 'DR de manœuvre' },
    }),
  ),
  source: sourceRefSchema,
  maison: maisonSchema.optional(),
}), {
  pctPlafond: { label: 'Limite absolue (%)' },
  seuilInclus: { label: 'Seuil inclus' },
  paliers: { label: 'Paliers' },
  source: { label: 'Source' },
  maison: { label: 'Arbitrage maison' },
});

/** La Compétence sans laquelle le pilote d'un véhicule subit `dr`. EER 014 l.7 */
export const savoirDuPiloteSchema = structureDuDomaine(nommerChamps(z.strictObject({ skill: refOuSpec('skill'), dr: z.number().int().negative() }), {
  skill: { label: 'Compétence' }, dr: { label: 'DR sans elle' },
}), { raison: 'le savoir qu’un véhicule demande à son pilote', ticket: 7421 });

/** Une cellule du tableau des vents en vol. EER 014 l.17-23 */
export const effetDuVentEnVolSchema = structureDuDomaine(nommerChamps(z.strictObject({
  pourcentage: z.number().optional(),
  louvoyage: z.literal(true).optional(),
  tempete: enumNomme({ ecart: 'La fuite l’écarte de sa route', retour: 'La fuite le ramène vers son départ' }).optional(),
}), {
  pourcentage: { label: 'Pourcentage' },
  louvoyage: { label: 'Louvoyage' },
  tempete: { label: 'Tempête' },
}), { raison: 'une cellule du tableau des vents en vol', ticket: 7421 });

/** Un Test du vol et sa Difficulté. EER 014 l.13, l.28-29 ; DPG 29 l.21 */
export const testDuPiloteSchema = structureDuDomaine(nommerChamps(z.strictObject({ difficulty: difficultySchema, source: sourceRefSchema, maison: maisonSchema.optional() }), {
  difficulty: { label: 'Difficulté' }, source: { label: 'Source' }, maison: { label: 'Arbitrage maison' },
}), { raison: 'un Test de la navigation aérienne', ticket: 7421 });

/** Les DR qu'un Test du pilote réussi doit tenir. */
export const reussiteDuPiloteSchema = structureDuDomaine(nommerChamps(z.strictObject({ drAuMoins: z.number().int(), maison: maisonSchema }), {
  drAuMoins: { label: 'DR au moins' }, maison: { label: 'Arbitrage maison' },
}), { raison: 'la réussite d’un Test de pilotage pénalisé', ticket: 7421 });

/** Ce que coûte de tenir l'air : l'altitude perdue au Test raté, le carburant brûlé dans tous les cas. EER 014 l.29, l.43 */
export const tempeteEnVolSchema = structureDuDomaine(nommerChamps(z.strictObject({
  altitudePerdue: tirageSchema, facteurDeCarburant: z.number().min(1), source: sourceRefSchema, maison: maisonSchema,
}), {
  altitudePerdue: { label: 'Altitude perdue (pieds)' },
  facteurDeCarburant: { label: 'Consommation multipliée par' },
  source: { label: 'Source' },
  maison: { label: 'Arbitrage maison' },
}), { raison: 'la tempête en vol', ticket: 7421 });

/** Les DR d'échec dès lesquels une pointe de vitesse coûte de l'altitude. DPG 29 l.58 */
export const pointeDeVitesseSchema = structureDuDomaine(nommerChamps(z.strictObject({ drDEchec: z.number().int().positive(), source: sourceRefSchema, maison: maisonSchema }), {
  drDEchec: { label: 'DR d’échec' }, source: { label: 'Source' }, maison: { label: 'Arbitrage maison' },
}), { raison: 'la pointe de vitesse ratée', ticket: 7421 });

/** L'appareil qui s'écrase : jusqu'à quelle altitude, le Test de ses passagers, leur chute, ceux qu'il couvre. EER 014 l.109-111 */
export const ecrasementSchema = structureDuDomaine(nommerChamps(z.strictObject({
  altitudeAuPlus: z.number().positive(), difficulty: difficultySchema, chute: z.number().positive(), branches: tirageSchema, sousLEpave: tirageSchema,
  source: sourceRefSchema, maison: maisonSchema,
}), {
  altitudeAuPlus: { label: 'Altitude au plus (pieds)' },
  difficulty: { label: 'Difficulté du Test de Dextérité' },
  chute: { label: 'Chute (mètres)' },
  branches: { label: 'Hauteur dans les branches (mètres)' },
  sousLEpave: { label: 'Blessures sous l’épave' },
  source: { label: 'Source' },
  maison: { label: 'Arbitrage maison' },
}), { raison: 'l’écrasement d’un aéronef', ticket: 7421 });

/** Le carburant que coûte l'altitude, toute tranche entamée comptée. EER 014 l.45 */
export const hauteAltitudeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  audelaDe: z.number().positive(), tranche: z.number().positive(), encParHeure: z.number().positive(), source: sourceRefSchema,
}), {
  audelaDe: { label: 'Au-dessus de (pieds)' }, tranche: { label: 'Tranche (pieds)' }, encParHeure: { label: 'Encombrement brûlé par heure et par tranche' }, source: { label: 'Source' },
}), { raison: 'le carburant de l’altitude d’un aéronef', ticket: 7421 });

/** Ce qu'un Round de combat brûle dans la cale. EER 014 l.43 */
export const carburantAuCombatSchema = structureDuDomaine(nommerChamps(z.strictObject({ encParRound: z.number().positive(), source: sourceRefSchema, maison: maisonSchema }), {
  encParRound: { label: 'Encombrement brûlé par Round' }, source: { label: 'Source' }, maison: { label: 'Arbitrage maison' },
}), { raison: 'le carburant que brûle un combat en vol', ticket: 7421 });

/** Le nombre de tirs dès lequel une pièce à vapeur sert à répétition. DPG 29 l.52 */
export const usageRepeteSchema = structureDuDomaine(nommerChamps(z.strictObject({ tirs: z.number().int().min(2), source: sourceRefSchema, maison: maisonSchema }), {
  tirs: { label: 'Tirs depuis le décollage' }, source: { label: 'Source' }, maison: { label: 'Arbitrage maison' },
}), { raison: 'l’usage répété d’une pièce à vapeur', ticket: 7421 });

/** Les Rounds de fuite que coûte une brèche ouverte hors bataille. EER 014 l.66 */
export const brecheHorsBatailleSchema = structureDuDomaine(nommerChamps(z.strictObject({ rounds: z.number().int().positive(), source: sourceRefSchema, maison: maisonSchema }), {
  rounds: { label: 'Rounds de fuite' }, source: { label: 'Source' }, maison: { label: 'Arbitrage maison' },
}), { raison: 'la cale percée hors bataille', ticket: 7421 });

/** Ce que coûte un décollage ou un atterrissage raté. DPG 29 l.21 */
export const volRateSchema = structureDuDomaine(nommerChamps(z.strictObject({
  heuresParDR: z.number().positive(), heuresAuMoins: z.number().positive(), degatsDeCoque: tirageSchema, source: sourceRefSchema, maison: maisonSchema,
}), {
  heuresParDR: { label: 'Heures perdues par DR d’échec' },
  heuresAuMoins: { label: 'Heures perdues au moins' },
  degatsDeCoque: { label: 'Dégâts de coque à l’Échec stupéfiant' },
  source: { label: 'Source' },
  maison: { label: 'Arbitrage maison' },
}), { raison: 'le décollage ou l’atterrissage raté', ticket: 7421 });

/** Les heures de vol par jour qu'un pilote tient. */
export const heuresParPiloteSchema = structureDuDomaine(nommerChamps(z.strictObject({ heures: z.number().positive(), maison: maisonSchema }), {
  heures: { label: 'Heures' }, maison: { label: 'Arbitrage maison' },
}), { raison: 'le quart d’un pilote', ticket: 7421 });

/** La marche d'un aéronef que son groupe tire au sol. */
export const remorquageSchema = structureDuDomaine(nommerChamps(z.strictObject({
  kmh: z.number().positive(), heuresParJour: z.number().positive(), maison: maisonSchema,
}), {
  kmh: { label: 'Vitesse (km/h)' }, heuresParJour: { label: 'Heures par jour' }, maison: { label: 'Arbitrage maison' },
}), { raison: 'le halage d’un aéronef', ticket: 7421 });

/** Ce que demande à une attaque de Corps à corps le bord couvert d'où elle part, contre un adversaire à pied. EW 20 l.54 */
export const frappeDuBordSchema = structureDuDomaine(nommerChamps(z.strictObject({ reach: reachSchema, rule: ref('regle') }), {
  reach: { label: 'Allonge minimale' }, rule: { label: 'Règle de l’attaque' },
}), { raison: 'ce que le bord couvert d’un véhicule demande à qui frappe au dehors', ticket: 7491 });

/** Ce qu'une Amélioration donne à qui tient une station. EW 20 l.76 */
export const servantsDAmeliorationSchema = structureDuDomaine(nommerChamps(z.strictObject({ station: ref('station'), passive: passifsDe() }), {
  station: { label: 'Station' }, passive: { label: 'Effets' },
}), { raison: 'ce qu’une Amélioration donne à qui tient une station', ticket: 7491 });

/** Ce qu'une Amélioration change à l'arme de choc du véhicule (`armeDeChoc`), au vocabulaire de `ConsequenceDeManiement` ;
 *  `drDuConducteur` : ce que gagne le jet gardé du conducteur (`drBonusDeLAttaquant`). SWC 05 l.81-83 ; EW 20 l.11 */
export const chocAmelioreSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ...consequenceDeManiementSchema.pick({ qualities: true, removeQualities: true, damageBonus: true }).shape,
  drDuConducteur: z.number().int().optional(),
}), {
  qualities: { label: 'Atouts et Défauts', hint: 'Remplacent ceux de même id du choc' },
  removeQualities: { label: 'Atouts et Défauts ôtés' },
  damageBonus: { label: 'Dégâts', hint: 'Ajoutés à ceux du choc' },
  drDuConducteur: { label: 'DR du conducteur', hint: 'Ajoutés au jet gardé du conducteur qui piétine' },
}), { raison: 'ce qu’une Amélioration change au choc d’un véhicule', ticket: 7491 });

/** Un palier du rythme forcé. MDG 13 l.95-107 */
export const rythmeForceSchema = structureDuDomaine(nommerChamps(z.strictObject({ bonusM: z.number().int().positive(), difficulty: difficultySchema }), {
  bonusM: { label: 'Bonus de Mouvement' },
  difficulty: { label: 'Difficulté' },
}), { raison: 'les paliers du rythme forcé d’une propulsion', ticket: 7491 });

/** Le moteur d'une propulsion : la localisation dont les Critiques sont ses pannes, et la Compétence de son mécanicien. MDG 12 l.313-354 ;
 *  MSRC 12 l.255-265 ; DPG 28 l.27 */
export const moteurDePropulsionSchema = structureDuDomaine(
  ref('localisationDeCoque', { skill: nommerNoeud(refOuSpec('skill'), { nom: 'Compétence du mécanicien' }) }),
  { raison: 'le moteur d’une propulsion', ticket: 7491 },
);

/** Qui sert la machine d'une propulsion sur la route : la Compétence dont il a des Augmentations, la station où il se tient, la
 *  Difficulté de son Test au bout de chaque période de travail, et ce que gagne une machine poussée que son conducteur sert
 *  seul. EW 16 l.35-39 */
export const machinisteDePropulsionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  skill: refOuSpec('skill'),
  station: ref('station'),
  difficulty: difficultySchema,
  seul: z.array(rythmeForceSchema).min(1).optional(),
}), {
  skill: { label: 'Compétence' },
  station: { label: 'Station' },
  difficulty: { label: 'Difficulté de son Test' },
  seul: { label: 'Rythme forcé, seul à bord', hint: 'Quand un même personnage conduit et sert la machine ; vide : impossible' },
}), { raison: 'le machiniste d’une propulsion de route', ticket: 7491 });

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

/** Ce que subit un véhicule plus bas que sa profondeur sûre, et les Tests qui la sentent venir. DPG 30 l.119 */
export const pressionDeVoieSchema = structureDuDomaine(nommerChamps(z.strictObject({
  anticipation: structureDuDomaine(nommerChamps(z.strictObject({ machine: refOuSpec('skill'), difficulty: difficultySchema }), {
    machine: { label: 'Métier de la machine' }, difficulty: { label: 'Difficulté des deux Tests' },
  }), { raison: 'les Tests qui sentent venir la limite d’une coque', ticket: 7491 }),
  effects: z.array(mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).triggeredEffect).min(1),
}), {
  anticipation: { label: 'Sentir la limite', hint: 'Les Tests de la barre et de la machine, quand le véhicule passe sous sa profondeur sûre' },
  effects: { label: 'Effets', hint: 'Ce que subit le véhicule tant qu’il est sous sa profondeur sûre' },
}), { raison: 'la pression d’une voie sous la surface', ticket: 7491 });
