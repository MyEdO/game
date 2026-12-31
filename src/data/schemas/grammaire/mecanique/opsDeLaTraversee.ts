/** Les ops d'une traversée : ce qu'elles font au navire, à son équipage, à sa cale, au ciel et au port où il relâche. */
import { nommerChamps, variante } from '../meta';
import { z } from 'zod';
import { enumNomme } from '../valeurs/enums';
import { tirageSchema } from '../valeurs/des';
import { dureeEnJoursSchema } from '../valeurs/durees';
import { formulaSchema } from '../valeurs/formules';
import { axeDuCielSchema, cielEcritSchema } from '../valeurs/meteo';
import { listeSansCle } from '../liste-sans-cle';
import { ref, refs } from '../ref';
import { customStatblockSchema } from '../../defs-scenes/communs';
import { montantSchema, nomDOpCargaison, nomDOpEquipage, nomDOpPerilDeMer, nomDOpMarcheDuPort, nomDOpProvisions, controleDuVivreDeCale } from './valeursDOp';

/** Leurs payloads, l'une des parts de `DECLARATIONS_D_OPS`. */
export const OPS_DE_LA_TRAVERSEE = {
  // Ops de NAVIRE (`OPS_DU_NAVIRE`, `engine/famillesDOps.ts`) : résolues sur la cible `navire` d'un EffectOp.
  /** `shipCritical` — MDG 79 l.63 ; `equipageEpargne` : MDG 78 l.48-50 */
  shipCritical: nommerChamps(z.strictObject({ op: z.literal('shipCritical'), localisation: z.union([variante('Localisation nommée', ref('localisationDeCoque')), variante('Tirée au hasard', z.literal('aleatoire'))]), rangee: nommerChamps(z.strictObject({ par: z.string(), remplace: z.string().optional() }), { par: { label: 'rangée qui joue', texte: { regime: 'technique' } }, remplace: { label: 'rangée qu’elle remplace', texte: { regime: 'technique' } } }).optional(), count: formulaSchema, equipageEpargne: z.literal(true).optional() }).refine((v) => !v.rangee || v.localisation !== 'aleatoire', { message: 'une rangée désignée se lit à une localisation nommée.' }), { op: { label: "opération"  }, localisation: { label: "localisation" }, rangee: { label: 'rangée' }, count: { label: "nombre" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, equipageEpargne: { label: "équipage épargné" } }),
  /** `navireMod` — MDG 79 l.72, l.74, l.91, l.92 */
  navireMod: nommerChamps(z.strictObject({
    op: z.literal('navireMod'),
    m: z.number().int().optional(),
    manDR: z.number().int().optional(),
    evite: refs('seaHazard', { min: 1 }).optional(),
    intact: z.literal(true).optional(),
    jusqua: z.union([variante('Échéance de bord', enumNomme({ carenage: 'jusqu’au carénage', evenementDeBord: 'jusqu’au prochain événement de bord', duree: 'pendant la durée du Sort' })), nommerChamps(z.strictObject({ jours: formulaSchema }), { jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } })]),
  }).refine((v) => v.m !== undefined || v.manDR !== undefined || v.evite !== undefined || v.intact, { message: 'navireMod VIDE : nommer « m » (Mouvement), « manDR » (DR de Manœuvre), « evite » (périls évités) ou « intact » (rien n’y casse en route).' }).refine((v) => !(v.evite && v.jusqua === 'evenementDeBord'), { message: 'navireMod : « evite » jusqu’au prochain événement de bord ne voit aucun péril, levé avant la conséquence qui le heurte ; borner en « jours » ou au « carenage ».' }), { op: { label: "opération"  }, m: { label: "Mouvement" }, manDR: { label: "DR de Manœuvre" }, evite: { label: "périls évités" , texte: { regime: "technique"} }, intact: { label: 'rien n’y casse en route', hint: 'Ni la coque aux périls du voyage, ni les voiles au vent' }, jusqua: { label: "jusqu’à" } }),
  /** `meteoImposee` — au navire (`on: 'navire'`), ou au ciel du lieu ; `auChoix` : les axes que
   *  compose l'auteur, l'un après l'autre. MDG 79 l.73, l.76, l.78, l.86, l.90, l.167, l.175 ; TOS 28 l.164 ; HEPG 46 l.121 */
  meteoImposee: nommerChamps(z.strictObject({
    op: z.literal('meteoImposee'),
    jours: formulaSchema.optional(),
    heures: formulaSchema.optional(),
    minutes: formulaSchema.optional(),
    meteo: cielEcritSchema.optional(),
    auChoix: listeSansCle(z.array(axeDuCielSchema).min(1)).optional(),
    ventInverse: z.literal(true).optional(),
    aggravation: nommerChamps(z.strictObject({ de: tirageSchema, seuil: z.number().int(), meteo: cielEcritSchema }), { de: { label: "dé de chaque matin" }, seuil: { label: "seuil" }, meteo: { label: "météo aggravée" } }).optional(),
  }).refine((v) => v.meteo !== undefined || v.ventInverse !== undefined || v.auChoix !== undefined, { message: 'meteoImposee VIDE : nommer « meteo » (axes imposés), « auChoix » ou « ventInverse ».' }).refine((v) => [v.jours, v.heures, v.minutes].filter((n) => n !== undefined).length === 1, { path: ['heures'], message: 'meteoImposee : exactement l’une de « jours », « heures » ou « minutes ».' }), { op: { label: "opération"  }, minutes: { label: "minutes", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, heures: { label: "heures", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, auChoix: { label: "au choix de l’auteur" }, jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, meteo: { label: "météo imposée" }, ventInverse: { label: "vent inversé" }, aggravation: { label: "aggravation" } }),
  /** `cargaison` — MDG 68 l.28 ; MDG 79 l.83, l.89, l.169, MDG 78 l.33-36, MDG 79 l.65, l.69 */
  cargaison: z.union([
    nommerChamps(z.strictObject({ ...nomDOpCargaison, enc: formulaSchema }), { op: { label: "opération"  }, enc: { label: "Encombrement" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
    nommerChamps(z.strictObject({ ...nomDOpCargaison, perteAuDechargement: formulaSchema }), { op: { label: "opération"  }, perteAuDechargement: { label: "perte au déchargement" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
    nommerChamps(z.strictObject({ ...nomDOpCargaison, perduePct: z.number().int().min(1).max(100) }), { op: { label: "opération"  }, perduePct: { label: "part perdue (%)" } }),
    nommerChamps(z.strictObject({ ...nomDOpCargaison, perdueEnc: formulaSchema, auFeu: z.literal(true).optional() }), { auFeu: { label: "par le feu", hint: "Épargne les marchandises qui résistent au feu" }, op: { label: "opération"  }, perdueEnc: { label: "Encombrement perdu" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { enc?: unknown; perteAuDechargement?: unknown; perduePct?: unknown; perdueEnc?: unknown };
      return [v.enc, v.perteAuDechargement, v.perduePct, v.perdueEnc].filter((x) => x !== undefined).length !== 1
        ? 'Cargaison EXCLUSIVE : « enc » (cargaison trouvée), « perteAuDechargement » (Enc perdus au prochain déchargement), « perduePct » (part de la cale perdue) OU « perdueEnc » (Enc de la cale perdus) — exactement un des quatre.'
        : undefined;
    },
  }),
  /** `equipage` : variation de l'effectif (`delta`) OU part des PNJ perdus (`perdusPct`), exclusifs.
   *  MDG 79 l.81, l.85, l.176, MDG 78 l.33-35 */
  equipage: z.union([
    nommerChamps(z.strictObject({
      ...nomDOpEquipage,
      delta: formulaSchema,
      role: ref('crewRole').optional(),
      sansSolde: z.union([variante('Jusqu’au prochain port', z.literal('jusquAuPort')), ...dureeEnJoursSchema.options]).optional(),
    }), { op: { label: "opération"  }, delta: { label: "variation" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, role: { label: "rôle" , texte: { regime: "technique",usage: "référence mécanique résolue au catalogue"} }, sansSolde: { label: "sans solde" } }),
    nommerChamps(z.strictObject({ ...nomDOpEquipage, perdusPct: z.number().int().min(1).max(100) }), { op: { label: "opération"  }, perdusPct: { label: "part perdue (%)" } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { delta?: unknown; perdusPct?: unknown };
      return (v.delta === undefined) === (v.perdusPct === undefined)
        ? 'Équipage EXCLUSIF : « delta » (variation de l’effectif) OU « perdusPct » (part des PNJ perdus) — exactement un des deux.'
        : undefined;
    },
  }),
  /** `perilDeMer` : le navire heurte un péril (`collision`), entre dans un tourbillon (`tourbillon`), ou le M du Détroit ou du
   *  Tourbillon à portée tombe à 0 (`apaise`), exclusifs. MDG 79 l.57, l.60, l.71 ; MDG 50 l.9-13 */
  perilDeMer: z.union([
    nommerChamps(z.strictObject({ ...nomDOpPerilDeMer, collision: ref('seaHazard') }), { op: { label: "opération"  }, collision: { label: "péril heurté" , texte: { regime: "technique"} } }),
    nommerChamps(z.strictObject({ ...nomDOpPerilDeMer, tourbillon: ref('tourbillon') }), { op: { label: "opération"  }, tourbillon: { label: "tourbillon" , texte: { regime: "technique"} } }),
    nommerChamps(z.strictObject({ ...nomDOpPerilDeMer, apaise: z.literal(true) }), { op: { label: "opération"  }, apaise: { label: "apaise le courant" } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { collision?: unknown; tourbillon?: unknown; apaise?: unknown };
      return [v.collision, v.tourbillon, v.apaise].filter((x) => x !== undefined).length !== 1
        ? 'Péril EXCLUSIF : « collision » (péril heurté), « tourbillon » OU « apaise » — exactement un des trois.'
        : undefined;
    },
  }),
  /** `attaquesSubies` — MDG 79 l.65, l.69 */
  attaquesSubies: nommerChamps(z.strictObject({
    op: z.literal('attaquesSubies'),
    assaillant: nommerChamps(z.strictObject({ statblock: customStatblockSchema }), { statblock: { label: "profil personnalisé" } }),
    count: tirageSchema.optional(),
  }), { op: { label: "opération"  }, assaillant: { label: "assaillant" }, count: { label: "nombre d’attaques", hint: "Absent : une seule", texte: { regime: "technique"} } }),
  /** `commission` — MDG 79 l.179 */
  commission: nommerChamps(z.strictObject({
    op: z.literal('commission'),
    montant: montantSchema,
  }), { op: { label: "opération"  }, montant: { label: "montant à la livraison" } }),
  /** `constructeurDEscale` — MDG 79 l.173 */
  constructeurDEscale: nommerChamps(z.strictObject({
    op: z.literal('constructeurDEscale'),
    value: z.number().int().min(1),
    duration: formulaSchema,
  }), { op: { label: "opération"  }, value: { label: "Métier (Constructeur de navires)" }, duration: { label: "durée de chaque réparation ou Amélioration (jours)" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  /** `rationsDEscale` — MDG 79 l.180 */
  rationsDEscale: nommerChamps(z.strictObject({
    op: z.literal('rationsDEscale'),
    montant: montantSchema,
  }), { op: { label: "opération"  }, montant: { label: "prix d’une ration-jour de vivres frais" } }),
  /** `marcheDuPort` : bascule des colonnes (`colonnes`), lot offert (`offre`) OU Demande accrue ailleurs (`demande`,
   *  `jours`), exclusifs. MDG 79 l.171, l.174, l.177, l.181 */
  marcheDuPort: z.union([
    nommerChamps(z.strictObject({ ...nomDOpMarcheDuPort, colonnes: enumNomme({ penurie: 'Pénurie', saturation: 'Saturation de produits' }) }), { op: { label: "opération"  }, colonnes: { label: "colonnes de l’Index" } }),
    nommerChamps(z.strictObject({
      ...nomDOpMarcheDuPort,
      offre: nommerChamps(z.strictObject({ enc: formulaSchema, remisePct: z.number().int().min(1).max(99) }), { enc: { label: "Encombrement offert" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, remisePct: { label: "remise (%)" } }),
    }), { op: { label: "opération"  }, offre: { label: "offre" } }),
    nommerChamps(z.strictObject({ ...nomDOpMarcheDuPort, demande: z.number().int(), jours: formulaSchema }), { op: { label: "opération"  }, demande: { label: "Demande" }, jours: { label: "jours" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { colonnes?: unknown; offre?: unknown; demande?: unknown };
      return [v.colonnes, v.offre, v.demande].filter((x) => x !== undefined).length !== 1
        ? 'Marché EXCLUSIF : « colonnes » (bascule de l’Index), « offre » (lot offert à l’achat) OU « demande » (Demande accrue dans un autre port, avec « jours ») — exactement un des trois.'
        : undefined;
    },
  }),
  /** MDG 76 l.9/11-18 ; MDG 79 l.67/75/95 */
  provisions: z.union([
    nommerChamps(z.strictObject({ ...nomDOpProvisions, jours: formulaSchema, vivre: ref('trapping') }).check(controleDuVivreDeCale), { op: { label: "opération"  }, jours: { label: "jours de vivres" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, gateesPct: z.number().int().min(1).max(100) }), { op: { label: "opération"  }, gateesPct: { label: "part gâtée (%)" } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, rations: formulaSchema, vivre: ref('trapping') }).check(controleDuVivreDeCale), { op: { label: "opération"  }, rations: { label: "rations" , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} }, vivre: { label: "vivre de la cale", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } }),
    nommerChamps(z.strictObject({ ...nomDOpProvisions, /** `pleins` : tous les tonneaux vides du bord. MDG 11 l.39 */ eauTonneaux: z.union([formulaSchema, z.literal('pleins')]) }), { op: { label: "opération"  }, eauTonneaux: { label: "tonneaux d’eau", neuve: 1 , texte: { regime: "technique",usage: "formule mécanique résolue par la grammaire"} } }),
  ], {
    error: (iss) => {
      const v = (iss.input ?? {}) as { jours?: unknown; gateesPct?: unknown; rations?: unknown; eauTonneaux?: unknown; vivre?: unknown };
      if ([v.jours, v.gateesPct, v.rations, v.eauTonneaux].filter((x) => x !== undefined).length !== 1) {
        return 'Provisions EXCLUSIVES : « jours » (vivres gagnés), « gateesPct » (part gâtée), « rations » (rations d’un vivre) OU « eauTonneaux » (tonneaux d’eau) — exactement un des quatre.';
      }
      return (v.jours !== undefined || v.rations !== undefined) && v.vivre === undefined
        ? 'Provisions : « jours » et « rations » nomment leur « vivre » (un vivre de la cale, sea-navigation.json longsVoyages.vivresDeCale).'
        : undefined;
    },
  }),
};
