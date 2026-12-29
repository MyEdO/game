/** Les nœuds d'une localisation tirée au d100 : la zone d'un corps, l'emplacement d'une coque, la hauteur d'une chute à bord.
 *  LDB 13 l.137-145 ; LDB 76 l.15-29 ; MDG 13 l.571-584, l.678-688 ; MSRC 07 l.48-70 ; EER 014 l.49-58 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { jetSchema, sujetDuJetSchema } from './mecanique/valeursDOp';
import { metaDesChamps, nommerChamps, nommerNoeud } from './meta';
import { recordDIds, ref } from './ref';
import { tractionSchema } from './route';
import { difficultySchema } from './valeurs/difficulte';
import { enumNomme } from './valeurs/enums';
import { formulaSchema } from './valeurs/formules';
import { hitLocationSchema } from './valeurs/armure';
import { plageOuverteSchema, plageSchema } from './valeurs/plages';
import { shipSizeSchema } from './valeurs/plan';
import { tirageSchema } from './valeurs/des';

/** Une rangée de la table de Localisation d'une forme de corps. LDB 13 l.137-145 ; LDB 76 l.15-29 */
export const rangeeDeCorpsSchema = structureDuDomaine(nommerChamps(z.strictObject({ ...plageSchema.shape, localisation: hitLocationSchema }), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  localisation: { label: 'localisation' },
}), { raison: 'la zone d’un corps que désigne une rangée de la table de Localisation', ticket: 7491 });

const ADMISSION_DU_TIRAGE = { raison: 'le tirage de localisation d’une table de coque', ticket: 7491 };

/** MDG 13 l.573-582 ; MSRC 07 l.48-58 */
const tirageParPropulsionSchema = structureDuDomaine(nommerChamps(z.strictObject({
  selon: z.literal('propulsion'),
  entries: z.array(structureDuDomaine(nommerChamps(z.strictObject({
    ...plageSchema.shape,
    avirons: ref('localisationDeCoque'),
    voile: ref('localisationDeCoque'),
    mixte: ref('localisationDeCoque'),
  }), {
    ...metaDesChamps(plageSchema, { exigees: true }),
    avirons: { label: 'aux avirons' },
    voile: { label: 'à la voile' },
    mixte: { label: 'aux deux' },
  }), ADMISSION_DU_TIRAGE)).min(1),
}), { selon: { label: 'selon' }, entries: { label: 'rangées' } }), ADMISSION_DU_TIRAGE);

/** Le côté d'une coque d'où vient l'attaque. EER 014 l.49-58 */
export const coteDeCoqueSchema = enumNomme({ avant: 'Avant', cote: 'Côté', arriere: 'Arrière' });

/** EER 014 l.53-58 */
const tirageParCoteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  selon: z.literal('cote'),
  entries: z.array(structureDuDomaine(nommerChamps(z.strictObject({
    ...plageSchema.shape,
    avant: ref('localisationDeCoque'),
    cote: ref('localisationDeCoque'),
    arriere: ref('localisationDeCoque'),
  }), {
    ...metaDesChamps(plageSchema, { exigees: true }),
    avant: { label: 'de l’avant' },
    cote: { label: 'de côté' },
    arriere: { label: 'de l’arrière' },
  }), ADMISSION_DU_TIRAGE)).min(1),
}), { selon: { label: 'selon' }, entries: { label: 'rangées' } }), ADMISSION_DU_TIRAGE);

const tirageCommunSchema = structureDuDomaine(nommerChamps(z.strictObject({
  selon: z.literal('aucun'),
  entries: z.array(structureDuDomaine(nommerChamps(z.strictObject({ ...plageSchema.shape, localisation: ref('localisationDeCoque') }), {
    ...metaDesChamps(plageSchema, { exigees: true }),
    localisation: { label: 'localisation' },
  }), ADMISSION_DU_TIRAGE)).min(1),
}), { selon: { label: 'selon' }, entries: { label: 'rangées' } }), ADMISSION_DU_TIRAGE);

/** Où porte un coup sur une coque, selon sa propulsion, selon le côté de l'attaque ou en une seule colonne.
 *  MDG 13 l.573-582 ; MSRC 07 l.48-58 ; EER 014 l.49-58 */
export const tirageDeCoqueSchema = z.discriminatedUnion('selon', [
  nommerNoeud(tirageParPropulsionSchema, { label: 'Selon la propulsion' }),
  nommerNoeud(tirageParCoteSchema, { label: 'Selon le côté de l’attaque' }),
  nommerNoeud(tirageCommunSchema, { label: 'Une seule colonne' }),
]);

const ADMISSION_DU_FEU = { raison: 'le feu d’une table de coque', ticket: 7421 };

/** Ce qu'il faut à une partie de la coque pour prendre feu sous un coup. EER 014 l.68, l.105 */
export const departDuFeuSchema = enumNomme({ cargaison: 'La cale porte ce qui y brûle', critique: 'La partie a déjà un Critique' });

/** Ce qu'un objet de bord éteint : le Test qui l'emploie, ce qu'il ôte à l'intensité et ses usages. EER 014 l.79 */
export const extinctionSchema = nommerChamps(z.strictObject({ ...jetSchema.shape, remove: tirageSchema, usages: z.number().int().positive() }), {
  ...metaDesChamps(jetSchema, { exigees: true }),
  remove: { label: 'intensité retirée' },
  usages: { label: 'usages' },
});

/** Un Test contre un foyer. EER 014 l.105 ; LDB 16 l.84 */
const testContreLeFeuSchema = structureDuDomaine(nommerChamps(z.strictObject(jetSchema.shape), metaDesChamps(jetSchema, { exigees: true })), ADMISSION_DU_FEU);

/** Le feu à bord : les emplacements qui ne brûlent pas, et les particularités de ceux qui brûlent. MDG 13 l.590-601 ;
 *  EER 014 l.68-79, l.95, l.99, l.103, l.105 */
export const feuDeCoqueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  ignifuges: z.array(ref('localisationDeCoque')).min(1),
  intensiteDuCoup: z.literal(true).optional(),
  aMainsNues: testContreLeFeuSchema.optional(),
  foyers: z.array(structureDuDomaine(nommerChamps(z.strictObject({
    localisation: ref('localisationDeCoque'),
    prendSi: departDuFeuSchema.optional(),
    acces: testContreLeFeuSchema.optional(),
    auDe: z.number().int().optional(),
    gagne: structureDuDomaine(nommerChamps(z.strictObject({ localisation: ref('localisationDeCoque'), pions: z.number().int().positive().optional() }), {
      localisation: { label: 'partie gagnée' },
      pions: { label: 'États ajoutés', hint: 'S’ajoutent à un feu déjà pris. Vide : le dé de la table, sur une partie qui ne brûle pas encore' },
    }), ADMISSION_DU_FEU).optional(),
    gate: structureDuDomaine(nommerChamps(z.strictObject({ parPion: z.union([z.number().int().positive(), tirageSchema]) }), {
      parPion: { label: 'Encombrement perdu par État et par Round' },
    }), ADMISSION_DU_FEU).optional(),
  }), {
    localisation: { label: 'localisation' },
    prendSi: { label: 'prend feu si', hint: 'Sous un coup qui enflamme. Vide : toujours' },
    acces: { label: 'pour l’atteindre', hint: 'Le Test à réussir avant d’éteindre ce foyer. Vide : aucun' },
    auDe: { label: 'modificateur au dé', hint: 'S’ajoute au dé de l’intensité du feu' },
    gagne: { label: 'où le feu se répand', hint: 'Vide : un tirage de localisation' },
    gate: { label: 'cargaison perdue', hint: 'Les marchandises qui ne résistent pas au feu' },
  }), ADMISSION_DU_FEU)).optional(),
}), {
  ignifuges: { label: 'ne brûlent pas' },
  intensiteDuCoup: { label: 'intensité du coup', hint: 'Le feu prend avec autant d’États que le coup inflige de Blessures. Vide : ceux que pose l’arme' },
  aMainsNues: { label: 'éteindre sans matériel', hint: 'Réussi : un État retiré, et un de plus par DR. Vide : il faut du matériel de bord' },
  foyers: { label: 'foyers' },
}), ADMISSION_DU_FEU);

const ADMISSION_DU_SOUFFLE = { raison: 'le souffle d’une Explosion sur une table de coque', ticket: 7421 };

/** L'Explosion qui touche la coque : où elle prend l'équipage, la station exposée, et le Test qui l'évite selon son Indice.
 *  EER 014 l.85-93 */
export const souffleDeCoqueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  localisation: ref('localisationDeCoque'),
  station: ref('station'),
  test: sujetDuJetSchema,
  bandes: z.array(structureDuDomaine(nommerChamps(z.strictObject({ ...plageOuverteSchema.shape, difficulty: difficultySchema }), {
    ...metaDesChamps(plageOuverteSchema, { exigees: true }),
    difficulty: { label: 'Difficulté' },
  }), ADMISSION_DU_SOUFFLE)).min(1),
}), {
  localisation: { label: 'localisation', hint: 'Un coup porté ailleurs ne prend personne dans son souffle' },
  station: { label: 'station exposée' },
  test: { label: 'pour l’éviter' },
  bandes: { label: 'Difficulté selon l’Indice' },
}), ADMISSION_DU_SOUFFLE);

const ADMISSION_DES_REPARATIONS = { raison: 'les réparations d’une table de coque', ticket: 7421 };
const MINUTES_DE_REPARATION = { label: 'minutes', hint: 'Le temps d’un essai, réussi ou non' };
const BLESSURES_RENDUES = { label: 'Blessures rendues', hint: 'Plus les DR' };

/** Ce qu'on répare sur une coque : en route, un Critique avec le matériel de bord, et de fortune un Critique ou des Blessures
 *  jusqu'à la fin de l'aventure ; au chantier d'une ville, le tout pour de bon. EER 014 l.115 ; DPG 28 l.25 ; EDOC 07 l.351-355 */
export const reparationsDeCoqueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  critique: structureDuDomaine(nommerChamps(z.strictObject({ ...jetSchema.shape, minutes: z.number().int().positive(), materiel: ref('trapping') }), {
    ...metaDesChamps(jetSchema, { exigees: true }), minutes: MINUTES_DE_REPARATION, materiel: { label: 'matériel usé', hint: 'Une pièce du matériel de bord par réussite' },
  }), ADMISSION_DES_REPARATIONS).optional(),
  fortune: structureDuDomaine(nommerChamps(z.strictObject({ ...jetSchema.shape, minutes: z.number().int().positive(), blessures: tirageSchema }), {
    ...metaDesChamps(jetSchema, { exigees: true }), minutes: MINUTES_DE_REPARATION, blessures: BLESSURES_RENDUES,
  }), ADMISSION_DES_REPARATIONS).optional(),
  chantier: structureDuDomaine(nommerChamps(z.strictObject({
    ...sujetDuJetSchema.shape, minutes: z.number().int().positive(), blessures: tirageSchema, artisan: z.number().int().min(1).max(99), tarif: z.number().int().positive(),
    /** EW 19 l.135 */
    partout: z.literal(true).optional(),
  }), {
    ...metaDesChamps(sujetDuJetSchema, { exigees: true }), minutes: MINUTES_DE_REPARATION, blessures: BLESSURES_RENDUES,
    artisan: { label: 'compétence de l’artisan' }, tarif: { label: 'Couronnes d’or par Blessure', hint: 'Ce que prend l’artisan ; une avarie, autant par heure de travail' },
    partout: { label: 'partout, avec ses outils', hint: 'Absent : à l’atelier d’une ville seulement' },
  }), ADMISSION_DES_REPARATIONS),
  /** EW 19 l.139 */
  remorquage: tractionSchema.optional(),
}), {
  critique: { label: 'un Critique', hint: 'Vide : seule la réparation de fortune en vient à bout' },
  fortune: { label: 'de fortune', hint: 'Vide : ses Blessures ne se rafistolent pas' },
  chantier: { label: 'au chantier d’une ville' },
  remorquage: { label: 'remorquage', hint: 'Ce qui tire la coque qui a son État à 0 Blessure ; vide : elle reste où elle est' },
}), ADMISSION_DES_REPARATIONS);

/** Une table de hauteur de chute, référencée par son id depuis l'op `fall` (`{ hauteur: { table } }`). MDG 13 l.678-688 */
const tableDeChuteSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  bandes: z.array(structureDuDomaine(nommerChamps(z.strictObject({
    sizes: z.array(shipSizeSchema).min(1),
    hauteurs: recordDIds('station', formulaSchema),
  }), { sizes: { label: 'Tailles' }, hauteurs: { label: 'Hauteurs' } }), { raison: 'les hauteurs de chute d’une Taille de bateau', ticket: 7491 })).min(1),
}), { id: { label: 'Identifiant' }, label: { label: 'Libellé' }, bandes: { label: 'Bandes' } }), { raison: 'une table de hauteur de chute d’une table de coque', ticket: 7491 });

export const tablesDeChuteSchema = listeCle(tableDeChuteSchema, 'id', { espace: {} });
