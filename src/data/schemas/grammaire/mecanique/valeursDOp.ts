import { ARG_TEMPLATE, INDICE_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { CHAMP_DU_DR } from '../../../../engine/formule';
import { nommerChamps, nommerNoeud, metaDesChamps, variante, type MetaDesChamps } from '../meta';
import { z } from 'zod';
import { estObjet } from '../../../../lib/objet.mjs';
import { effetDurableSchema, familleDEnginSchema, tablesDeCiblesSchema, chaosAlignSchema, issueDuTestSchema, enumNomme } from '../valeurs/enums';
import type { TableDeCibles } from '../valeurs/enums';
import { armourBypassCategorieSchema, matiereDObjetSchema, matiereViseeSchema } from '../valeurs/armure';
import { objetDonneSchema } from '../valeurs/objets';
import { sexeSchema } from '../valeurs/apparence';
import { charKeySchema } from '../valeurs/profil';
import { momentDeLUsageSchema } from '../valeurs/carriere';
import { difficultySchema } from '../valeurs/difficulte';
import { effetSigneSchema } from '../valeurs/des';
import { sinPointsSchema, formulaSchema, formuleNommee, formuleLieeSchema, formuleAuDRSchema, formuleSansTirageSchema } from '../valeurs/formules';
import { ouReserve, drLuSchema, perSLSchema } from '../valeurs/plages';
import { tenantDeFactionSchema } from '../faction';
import { facteurDeLaJaugeSchema, controleDuFacteurDeJauge } from '../jauge';
import { listeSansCle } from '../liste-sans-cle';
import { marquerProduit } from '../interne/produits';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../catalogue/catalogue';
import { sourcesDuCatalogue } from '../../../../engine/croissances';
import { aUneHorloge, messageRecurrenceHorloge } from '../../../../engine/ops/contexte';
import { opDemandeUnDe } from '../../../../engine/faitsDOp';
import { estOpQuiForge } from '../../../../engine/famillesDOps';
import { NARRATIVE_MARKERS } from '../../../../engine/marqueursNarratifs';
import { opsRetenues } from '../../../../engine/flowCore';
import type { lireLesCiblesPsy } from '../reference';
import { affinerAvecCatalogues, idDe, messageDeFormes, raffinementDeCatalogue, ref, refs, refOuSpec, tirageSurTable } from '../ref';
import type { RegimeDePorteur, TypeEntite } from '../ref';
import { CHAMPS_D_ECHEANCE, ECHEANCE_UNIQUE, META_D_ECHEANCE, metaDuModDeMouvement, uneSeuleEcheance } from '../modsDuPorteur';
import { CIBLE_D_APPARTENANCE } from '../sousListes';
import { PERSONNAGES_DE_LA_SCENE } from '../../defs-scenes/communs';
import type { GameOp } from './typesDesOps';

/** Régime d'une liste d'ops, posé par sa fabrique (`passifsDe`, `executeesDe`) et lu par IDENTITÉ : une
 *  liste construite à la main n'en a aucun. */
export type RegimeDeListe = 'passive' | 'executee';

/** Le Groupe qu'un effet durable désigne, nommé, ou l'argument du porteur (`ARG_TEMPLATE`). ADE II 08 l.168 */
export const groupeDeLEffetSchema = ref(ouReserve(idDe('groupe', undefined, { nue: true }), ARG_TEMPLATE));
export const META_DU_GROUPE_DE_L_EFFET = { label: 'Groupe que l’effet désigne', texte: { regime: 'technique' } } as const;
export const REGIMES_DES_LISTES = new WeakMap<object, RegimeDeListe>();

/** Le régime d'une liste d'ops, `undefined` hors de `passifsDe` et `executeesDe`. */
export function regimeDeListe(noeud: unknown): RegimeDeListe | undefined {
  return typeof noeud === 'object' && noeud !== null ? REGIMES_DES_LISTES.get(noeud) : undefined;
}

/** `ArmourBypass` — PA ignorés : un nombre de points, ou une catégorie d'armure ; `paNonMetalliquesSchema`, un nombre de
 *  PA non métalliques (DPG 21 l.91). Source du type moteur (`src/engine/types.ts`). */
export const armourBypassSchema = z.union([z.number(), armourBypassCategorieSchema]);
export const paNonMetalliquesSchema = variante('Points non métalliques', nommerChamps(z.strictObject({ nonMetal: z.number().int().min(1) }), { nonMetal: { label: 'points de PA non métalliques' } }));
export type ArmourBypass = z.infer<typeof armourBypassSchema> | z.infer<typeof paNonMetalliquesSchema>;

/** `StageOutcome` (`src/engine/activities.ts`) : l'issue d'étape d'une Activité de voyage. EDOC 053 l.15-54 ;
 *  Lustria 83 l.72 ; DSLF 118 l.11, l.23 ; DSLF 119 l.33, l.39 */
export const stageOutcomeSchema = enumNomme({
  suppressExposure: 'le groupe dispensé d’Exposition', gatherInfo: 'une rumeur recueillie', noSurprise: 'le groupe aux aguets', mapMade: 'une carte établie',
  reverseToken: 'une Compétence pratiquée', countsAsRest: 'une Étape de repos', campCare: 'un camp monté', abri: 'un abri trouvé',
  rencontreInversee: 'la Rencontre au dé inversé', routeTrouvee: 'la route trouvée', pasDouble: 'le pas doublé par tous',
  campMonte: 'le camp de la nuit', campReposant: 'un camp reposant', repasCuit: 'le repas du soir', reposAuCamp: 'un jour de repos au camp',
});

/** Localisation dont l'op `wounds` déduit les PA. LDB 16 l.84 ; LRCC 23 l.245 */
export const apFromSchema = enumNomme(
  { corps: 'le Corps', least: 'la Localisation la moins protégée', membreAttaquant: 'le membre qui a porté l’attaque', jambe: 'une jambe au hasard' },
  { membreAttaquant: 'LRCC 23 l.245 : tête (morsure, cornes), bras de la main de l’arme ou des mains nues ; maison : jambe droite (piétinement), bras directeur sans main, Corps pour les autres attaques (#6026).' },
);

/** Les familles d'engin d'une désignation de poste, dans l'ordre du repli. MDG 70 l.109, l.111 */
export const famillesDEnginSchema = z.array(familleDEnginSchema).min(1);
export const FAMILLES_DENGIN = { label: "familles d'engin, dans l'ordre du repli" };

/** Réserve qu'une dépense débite ou qu'un producteur fait varier (`varierLaReserve`, op `gainResource`) : la Chance et le Destin tels quels, la
 *  Détermination, la Résilience et sa perte par le modèle de l'édition ; la Détermination regagnée ne passe pas son maximum. LDB 17 ; CRB 025 l.30 ; CRB 116 l.35 */
export const reserveVarieeSchema = enumNomme({ fortune: 'Chance', fate: 'Destin', determination: 'Détermination', resilience: 'Résilience', perteDeResilience: 'Résilience' });

const reserveDuChoixSchema = enumNomme({ avantage: 'Avantage', fortune: 'Chance', determination: 'Détermination', fate: 'Destin', focalisation: 'DR de Focalisation' });
const METAS_DU_COUT = { en: { label: 'en' }, points: { label: 'points' } };
/** Coût d'un nœud `choix`, que son décideur paie de l'Avantage de son camp, de sa Chance, de sa Détermination, de son Destin ou de sa réserve de Focalisation. LDB 14 l.217 ; LDB 17 ; EDOC 103 l.78, EDOC 104 l.39 ; ADE3 79 l.7 */
export const coutChiffreSchema = nommerChamps(z.strictObject({ en: reserveDuChoixSchema, points: z.number() }), METAS_DU_COUT);
export type CoutChiffre = z.output<typeof coutChiffreSchema>;
/** Le même en donnée d'auteur, ses points pouvant être l'Indice de l'instance porteuse (`avecLArgument`, `engine/flowCore.ts`). */
export const coutDuChoixSchema = nommerChamps(z.strictObject({ en: reserveDuChoixSchema, points: ouReserve(coutChiffreSchema.shape.points, INDICE_TEMPLATE) }), METAS_DU_COUT);
export type CoutDuChoix = z.output<typeof coutDuChoixSchema>;
/** Prix d'une manœuvre ou du tir d'une pièce, pris à la réserve du véhicule. EW 16 l.17-31 ; EW 19 l.7 */
export const coutEnReserveSchema = nommerChamps(z.strictObject({ en: ref('jauge', undefined, 'vehicule'), points: coutChiffreSchema.shape.points }).refine(({ points }) => Number.isInteger(points) && points > 0, { path: ['points'], error: 'un prix pris à une réserve compte des points entiers, un au moins.' }), { ...METAS_DU_COUT, points: { ...METAS_DU_COUT.points, neuve: 1 } });
/** Un coût que le décideur d'un choix, cible comprise, prend sur sa seule réserve. EDOC 103 l.78, EDOC 104 l.39 */
export const deSaReserve = (cout: Pick<CoutDuChoix, 'en'> | undefined): boolean => cout?.en === 'determination' || cout?.en === 'fate';

/** Moment où le Destin se dépense (`FateSaveSource`) : sous un coup mortel, à l'hémorragie mortelle, à la mort lente, ou
 *  avant les Dégâts d'une attaque qui touche. LDB 17 l.29-32 ; CRB 025 l.25-27 */
export const momentDuDestinSchema = enumNomme({
  hit: 'coup mortel', immediate: 'hémorragie mortelle', slow: 'mort lente', avantLesDegats: 'avant les Dégâts',
});

/** Sens d'arrondi de la fraction de l'op `lifeSteal`. */
export const arrondiSchema = enumNomme({ floor: 'inférieur', ceil: 'supérieur' });

/** État que nomme une op `condition`/`removeCondition` : une entrée d'`etats.json` ou un marqueur narratif
 *  (`NARRATIVE_MARKERS`, `engine/marqueursNarratifs.ts`). #1463 LD.1, #2995 */
export const refDEtatSchema = ref(ouReserve(idDe('etat'), enumNomme(Object.fromEntries(NARRATIVE_MARKERS.map((m) => [m.id, m.label])))));

/** Fenêtre de Détermination d'un État porté en passif (`ResolveWindow`, `engine/ops/formules.ts`). */
export const fenetreDeDeterminationSchema = z.union([
  variante('Sans fenêtre', z.literal('none')),
  nommerChamps(z.strictObject({ echelle: z.literal('rounds'), left: formuleSansTirageSchema }), { echelle: { label: 'échelle' }, left: { label: 'Rounds', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }),
  nommerChamps(z.strictObject({ echelle: z.literal('clock'), minutes: formuleSansTirageSchema }), { echelle: { label: 'échelle' }, minutes: { label: 'minutes', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } }),
]);

/** Champs de l'op `condition` qu'un État PORTÉ (#1695) ne peut PAS tenir — LISTE CLOSE, alignée sur ce
 *  que la branche `carried` d'`applyOps` transporte réellement (`id`/`value`/`resolveWindow`, et la
 *  durée de l'op, en Rounds ou d'horloge, que l'effet porteur prend) : la fin de rencontre, la récurrence
 *  (l'effet porteur la tient), les VERROUS
 *  (la source EST le verrou), et les champs de LUTTE, figés par `poserLEtat` à la pose — que la
 *  réconciliation appelle NU. */
export const CHAMPS_EXCLUS_DE_CARRIED = [
  'finDeRencontre', 'perRound', 'lockedUntil', 'unlockBy',
  'escapeStrength', 'escapeThreshold', 'entangleOnFail', 'struggleDamage', 'difficulty', 'argDifficulty', 'grapple',
] as const;

/** Refus du payload `condition` : `perRound` + durée d'HORLOGE, mot pour mot comme `applyOps` le lève
 *  (`messageRecurrenceHorloge`, `engine/ops/contexte.ts`) ; `carried` + tout `CHAMPS_EXCLUS_DE_CARRIED` (#1695,
 *  LDB 48 l.493) ; `pionDistinct` sans verrou. */
export function refusDeLaPoseDEtat(v: Readonly<Record<string, unknown>> & { id: { id: string } }, ctx: z.RefinementCtx): void {
  const id = v.id.id;
  if (v.jusquALAube === true) {
    for (const champ of ['durationRounds', 'durationMinutes', 'durationHours', 'finDeRencontre'] as const) {
      if (v[champ] != null) ctx.addIssue({ code: 'custom', path: [champ], message: `État « ${id} » : « jusquALAube » est une durée, EXCLUSIVE de « ${champ} ».` });
    }
  }
  if (v.perRound === true && (v.durationMinutes != null || v.durationHours != null || v.jusquALAube === true)) {
    ctx.addIssue({ code: 'custom', path: ['perRound'], message: messageRecurrenceHorloge(id) });
  }
  if (v.pionDistinct === true && v.lockedUntil == null && v.unlockBy == null) {
    ctx.addIssue({ code: 'custom', path: ['pionDistinct'], message: `État « ${id} » : « pionDistinct » dit le verrou du seul pion posé : il demande « lockedUntil » ou « unlockBy ».` });
  }
  if (v.finDeRencontre === true) {
    for (const champ of ['durationRounds', 'durationMinutes', 'durationHours', 'perRound'] as const) {
      if (v[champ] == null) continue;
      ctx.addIssue({ code: 'custom', path: [champ], message: `État « ${id} » : « finDeRencontre » est une durée, EXCLUSIVE de « ${champ} ».` });
    }
  }
  if (v.jusquALaFinDuProchainTour === true) {
    if (v.carried !== true) ctx.addIssue({ code: 'custom', path: ['jusquALaFinDuProchainTour'], message: `État « ${id} » : « jusquALaFinDuProchainTour » est l’échéance d’un État « carried ».` });
    if (!uneSeuleEcheance(v as Parameters<typeof uneSeuleEcheance>[0])) ctx.addIssue({ code: 'custom', ...ECHEANCE_UNIQUE });
  }
  if (v.carried === true) {
    for (const champ of CHAMPS_EXCLUS_DE_CARRIED) {
      if (v[champ] == null) continue;
      ctx.addIssue({
        code: 'custom',
        path: [champ],
        message: `État « ${id} » : « carried » (porté par l'effet actif de la source, #1695) est EXCLUSIF de « ${champ} » `
          + "— un État porté ne tient ni fin de rencontre, ni récurrence, ni verrou, ni champ de lutte en propre : sa durée est celle de l'effet porteur "
          + '(`durationFromOp`), sa source EST son verrou (un `unlockBy` y serait inerte, `releaseConditionLocks`), et le canal '
          + 'passif ne transporte que `id`/`value`/`resolveWindow` — le reste serait PERDU à la pose. Retirer l’un des deux champs.',
      });
    }
  }
}

const nommeUnDRDuLancer = (n: Record<string, unknown>): boolean => [n.dr, n.de].some((dr) => typeof dr === 'string' && dr in CHAMP_DU_DR);

/** Les nœuds de `ops` (échelle, terme de formule, palier) dont aucun Test imbriqué ne donne le DR : ceux qui nomment un DR du
 *  lancer, et, hors d'un Test (`sousTest` : `ops` est la branche de l'un), ceux qui lisent le Test courant. */
export const lecturesDuDR = (ops: unknown, sousTest = false): Record<string, unknown>[] => [
  ...opsRetenues(ops, nommeUnDRDuLancer),
  ...(sousTest ? [] : opsRetenues(ops, (n) => !nommeUnDRDuLancer(n) && (typeof n.every === 'number' || n.dr === true || n.kind === 'slThreshold'), (n) => n.kind === 'test')),
];

const litLIncantation = (n: Record<string, unknown>): boolean => n.de === 'incantation' || n.dr === 'incantation';

/** Refuse, sous `champ`, toute lecture d'un DR que rien ne relaie ; ceux du lancer le sont à `duLancer`. LDB 48 l.284 ; VDM 51 l.136 */
export const refuserLesLecturesDuDR = (ctx: z.RefinementCtx, champ: string, ops: unknown, sousTest = false, duLancer = false): void => {
  for (const n of lecturesDuDR(ops, sousTest)) if (!duLancer || !nommeUnDRDuLancer(n))
    ctx.addIssue({ code: 'custom', path: [champ], message: `« ${champ} » : aucun Test ne donne ce DR ici, écrire une valeur fixe à la place de ${JSON.stringify(n)}.` });
};

/** Refuse, dans les ops de `champ` rejouées chaque Round, toute lecture d'un autre DR que celui de l'Incantation, que le
 *  re-jeu ne relaie à aucun Flow d'expiration (`atExpiry`), ou de l'option quand `relaieLOption`. VDM 63 l.267 ; LDB 46 l.104 */
export const refusDuDRPerduAuRound = <C extends string>(champ: C, relaieLOption = false) => (v: { readonly [K in C]?: unknown }, ctx: z.RefinementCtx): void => {
  const directes = new Set(opsRetenues(v[champ], () => true, (n) => n.op === 'atExpiry'));
  for (const n of lecturesDuDR(v[champ])) {
    if (directes.has(n) && (litLIncantation(n) || (relaieLOption && n.de === 'option'))) continue;
    const correction = !directes.has(n) ? 'une valeur fixe' : n.dr === true ? '« dr: incantation »' : '« de: incantation »';
    ctx.addIssue({ code: 'custom', path: [champ], message: `un effet rejoué chaque Round ne garde que le DR du Test d’Incantation : écrire ${correction} à la place de ${JSON.stringify(n)}.` });
  }
};

/** Refuse sous `champ` une op d'`ops` à dé (`opDemandeUnDe`) : elles se jouent sans ouvrir de dé à la porte. #7587 */
export function refuserLesDes(ops: readonly unknown[] | undefined, ctx: z.RefinementCtx, champ: string): void {
  (ops as readonly GameOp[] | undefined)?.forEach((o, i) => {
    if (opDemandeUnDe(o)) ctx.addIssue({ code: 'custom', path: [champ, i], message: `op « ${o.op} » à dé : elle se joue ici sans ouvrir de dé à la porte.` });
  });
}

/** Refuse sous `champ`, liste que la sortie d'un État joue hors de toute op, ce qu'elle ne peut tenir : un dé (`refuserLesDes`), un
 *  objet à forger (`estOpQuiForge`), une durée d'horloge que la pose d'un pion ne porte pas (`daterLesDurees`). #5101 */
export function refuserHorsDUneSortie(ops: readonly unknown[] | undefined, ctx: z.RefinementCtx, champ: string): void {
  refuserLesDes(ops, ctx, champ);
  (ops as readonly GameOp[] | undefined)?.forEach((o, i) => {
    for (const { op } of opsRetenues(o, estOpQuiForge)) ctx.addIssue({ code: 'custom', path: [champ, i], message: `op « ${String(op)} » : la sortie d’un État ne crée aucun objet.` });
    if (aUneHorloge(o as Parameters<typeof aUneHorloge>[0]) && (o.op !== 'condition' || o.carried || o.jusquALAube)) ctx.addIssue({ code: 'custom', path: [champ, i], message: `op « ${o.op} » : à la sortie d’un État, seule la pose d’un État dure un temps d’horloge, en minutes ou en heures, sans être portée par un effet.` });
  });
}

/** Qui se teste avant un acte hostile, op `testDAgir`. TOS 28 l.13, l.190 */
export const contreQuiSeTesterSchema = enumNomme({ auteur: 'le porteur contre l’auteur', lunLAutre: 'l’un contre l’autre' });

/** Ce que l'op `loseTurn` retire ; absent = les deux. */
export const loseTurnWhatSchema = enumNomme({ action: 'son Action', movement: 'son Mouvement' });

/** Ce que devient l'Action que l'op `loseTurn` retire : prise pour un autre geste, ou perdue (absent). VDM 10 l.139 */
export const loseTurnCauseSchema = enumNomme({ prise: 'Action prise', perdue: 'Action perdue' });

/** Unité d'un modificateur donné en DR ; absente, il est en pourcentage. CRB 065 l.48 */
export const uniteDeDRSchema = enumNomme({ dr: 'en DR' });

/** Les jets que relance l'op `relanceTenue`. TT 11 l.96, l.100, l.104, l.294 */
export const jetRelanceSchema = enumNomme({ attaque: 'une attaque', defense: 'une défense', incantation: 'une Incantation', imparfaite: 'une Imparfaite' });
/** Compétences du dieu que frappe l'op `deitySkillMod`. LDB 40 l.61, l.67 */
export const deitySkillPickSchema = enumNomme({ all: 'toutes', random: 'une au hasard' });

/** Refus d'une op `deitySkillMod` sans durée, ou à deux durées. */
export const MESSAGE_DUREE_DE_DIVINITE = 'durée EXCLUSIVE : « durationHours » (heures) OU « durationDays » (jours) — exactement une des deux.';

/** Le sens où l'on franchit le bord d'une `zone`. LDB 49 l.31 ; HEPG 45 l.217 */
export const franchissementDeZoneSchema = enumNomme({ entree: 'en y entrant', sortie: 'en en sortant', bord: 'en en passant le bord' });

/** La nature d'un objet : ce que dit sa fiche, sa cueillette, `cru`, cueilli ou chassé que nul état n'assainit ni n'altère, ou `alimentOuVetement`. DSLF 119 l.9 ; LRCC 23 l.399 */
export const natureDObjetSchema = enumNomme({ aliment: 'aliment', liquide: 'liquide', sauvage: 'aliment cueilli ou chassé', cru: 'aliment cueilli ou chassé, encore cru', alimentOuVetement: 'aliment ou vêtement' });

/** Les objets d'une cible qu'un sort peut viser ; `deValeur` : ceux qui ont un prix. LDB 48 l.421 ; VDM 33 l.84, l.177 ; VDM 51 l.246 ; CRB 071 l.444 ; VDM 69 l.269 ; LDB 47 l.228 ;
 *  DSLF 018 l.49 ; VDM 12 l.340 */
export const cibleObjetSchema = nommerChamps(z.strictObject({
  dans: enumNomme({ tenus: 'tenu ou porté', possessions: 'parmi ses possessions' }),
  nature: natureDObjetSchema.optional(),
  matiere: matiereViseeSchema.optional(),
  magique: z.boolean().optional(),
  enEtat: ref('etatDObjet').optional(), sousEffet: effetDurableSchema.optional(),
  deValeur: z.literal(true).optional(),
  encMax: formuleAuDRSchema.optional(),
  unePartie: z.literal(true).optional(),
  count: enumNomme({ tous: 'tous' }).optional(),
  sol: z.literal(true).optional(), decor: z.literal(true).optional(),
  groupe: ref('weaponGroup').optional(),
  facultatif: z.literal(true).optional(),
}), {
  dans: { label: 'Où' }, nature: { label: 'Nature' },
  deValeur: { label: 'De valeur', hint: 'Seulement ce qui a un prix' },
  count: { label: 'Nombre', hint: 'Vide : un seul, au choix du lanceur' },
  matiere: { label: 'Matière' },
  magique: { label: 'Magique', hint: 'Oui : les objets magiques seuls ; non : jamais un objet magique ; vide : les deux' },
  enEtat: { label: 'Dans l’état' }, sousEffet: { label: 'Sous l’effet durable' },
  encMax: { label: 'Encombrement maximal' },
  unePartie: { label: 'Une seule partie du corps', hint: 'Une armure visée ne couvre qu’une partie du corps' },
  sol: { label: 'Au sol aussi', hint: 'Le lanceur qui se prend pour cible vise aussi un objet posé au sol, à portée' },
  decor: { label: 'Un décor aussi', hint: 'Le lanceur qui se prend pour cible vise aussi un décor de la scène, à portée' },
  groupe: { label: 'Groupe', texte: { regime: 'technique' } },
  facultatif: { label: 'Facultatif', hint: 'Une option du sort joue sans objet : une cible qui n’en a aucun reste visable' },
});

/** Le cap d'une `push` quand l'op ne le fixe pas. LDB 47 l.477 ; VDM 69 l.35-36 ; TOS 19 l.60 */
export const directionDePousseeSchema = enumNomme({ auChoix: 'au choix du lanceur', auHasard: 'au hasard', versLePlusProche: 'vers le personnage le plus proche', lanceur: 'vers l’auteur', auChoixAChaqueFois: 'au choix, à chaque fois', courant: 'dans le sens du courant' });

/** Forme d'une `zone`. */
export const zoneShapeSchema = enumNomme({ disc: 'disque', wall: 'mur' });

/** Une échelle dont chaque palier ajoute une quantité lue une fois le Test joué. LDB 50 l.94 */
export const perSLEnFormuleSchema = nommerChamps(z.strictObject({ ...perSLSchema.shape, amount: formuleAuDRSchema }), { ...metaDesChamps(perSLSchema, { exigees: true }), amount: { label: 'quantité', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } });

/** La part du tour que prend un geste offert, hors l'Action, son défaut. LDB 13 l.106 ; LDB 15 l.35 */
export const coutDuGesteOffertSchema = enumNomme({ mouvement: 'Mouvement', gratuit: 'Gratuit' });

/** Le terme d'un retrait du jeu qui n'est ni en Rounds ni en heures. VDM 45 l.25 ; VDM 57 l.148 */
export const termeDuRetraitSchema = enumNomme({ finDuTour: 'La fin de son tour', prochaineIncantation: 'L’incantation suivante du même Sort' });

/** La quantité qu'un Test accorde : une part à la réussite, une part par DR (`PerSL`). LDB 15 l.82 ; CRB 032 l.43 ; LDB 09 l.265 ;
 *  CRB 039 l.201 ; LDB 09 l.560-562 ; CRB 030 l.25, l.27 */
export const quantiteDuTestSchema = nommerChamps(z.strictObject({ aLaReussite: z.number().int().nonnegative(), parDR: perSLSchema }), {
  aLaReussite: { label: 'À la réussite', hint: 'La part que la réussite du Test accorde' },
  parDR: { label: 'Par DR', hint: 'La part que chaque DR accorde' },
});

/** La nuit au camp : la Difficulté de son Test selon la rudesse du temps, `clement` absent la laissant à la table, et, au
 *  camp d'un seul lieu pour tous, les campeurs sans matériel que le Test compense. LDB 09 l.552 ; CRB 030 l.31 */
export const campSchema = nommerChamps(z.strictObject({
  difficulties: nommerChamps(z.strictObject({ clement: difficultySchema.optional(), difficile: difficultySchema, extreme: difficultySchema }), {
    clement: { label: 'Temps clément', hint: 'Absent : la règle optionnelle « Camp : Difficulté du Test de Survie en extérieur »' },
    difficile: { label: 'Temps difficile' },
    extreme: { label: 'Temps extrême' },
  }),
  materielCompense: quantiteDuTestSchema.optional(),
}), {
  difficulties: { label: 'Difficulté', hint: 'La Difficulté du Test de Survie en extérieur selon la rudesse du temps' },
  materielCompense: { label: 'Matériel compensé', hint: 'Un seul Test trouve l’abri de tous, et compense à tant de campeurs la tente ou le sac de couchage qui leur manque ; vide : chaque campeur fait son Test, qui abrite et nourrit une personne par DR' },
});

/** Le terrain d'un `testMod` que nomme l'argument de l'instance du Trait. CRB 115 l.292 */
export const terrainDeLArgument = nommerChamps(z.strictObject({ choix: z.literal(true) }), {
  choix: { label: 'terrain de l’argument' },
});

/** Le retrait de l'État par un Test de soin, de soi ou d'autrui. LDB 09 l.261 ; LDB 16 l.76, l.107 ; LDB 62 l.248 ; LDB 74 l.41 ;
 *  AA 42 l.9 ; CRB 042 l.57, l.105 ; TOS 19 l.60 */
export const retireParSoinsSchema = nommerChamps(z.strictObject({
  label: z.string(),
  difficulty: difficultySchema,
  parDR: perSLSchema.optional(),
  intBonus: z.literal(true).optional(),
  bandage: z.literal(true).optional(),
  soinAuxAnimaux: z.literal(true).optional(),
  blessures: z.number().int().positive().optional(),
}), {
  label: { label: 'nom de l’acte', texte: { regime: 'designation' } },
  difficulty: { label: 'difficulté', hint: 'Celle que la source de l’État lui a posée prime' },
  parDR: { label: 'pions en plus, par DR', hint: 'Absent : un pion de plus par DR' },
  intBonus: { label: 'Bonus d’Intelligence + DR', hint: 'Le Test retire le Bonus d’Intelligence du soigneur + DR pions, sans le premier' },
  bandage: { label: 'Bandages', hint: 'Les Bandages engagés retirent un pion de plus ; la Dextérité sous Bandages en retire un' },
  soinAuxAnimaux: { label: 'Soin aux animaux', hint: 'Au cœur 4e, Soin aux animaux retire un pion' },
  blessures: { label: 'Blessures par pion retiré', hint: 'Que le retrait inflige au patient' },
});
/** Les modificateurs des Tests fondés sur la Sociabilité d'un porteur de Psychologie envers un membre perçu de sa Cible.
 *  CRB 041 l.17 ; CRB 115 l.15 */
export const socialEnversLaCibleSchema = nommerChamps(z.strictObject({
  desavantage: z.literal(true).optional(),
  drSiActive: z.number().optional(),
}), {
  desavantage: { label: 'Désavantage du Trait possédé' },
  drSiActive: { label: 'DR de l’affliction active' },
});
/** La Psychologie que cause une créature agressive à qui est plus petit qu'elle d'au moins `ecartMin` crans de Taille, et
 *  son Indice : l'écart, ou un nombre. LDB 85 l.381-383 ; CRB 115 l.234 */
export const psychParTailleSchema = nommerChamps(z.strictObject({
  psychType: ref('psychology'),
  ecartMin: z.number().int().min(1),
  indice: z.union([z.literal('ecart'), z.number().int().min(0)]),
}), {
  psychType: { label: 'Psychologie causée' },
  ecartMin: { label: 'écart de Taille minimal' },
  indice: { label: 'Indice', hint: '« ecart » : l’écart de Taille' },
});
/** La Caractéristique `par` sur laquelle le porteur fait tout Test fondé sur la Caractéristique `de`, Compétences
 *  comprises (`effectiveSkillCharKey`). CRB 115 l.70 */
export const substitutionDeCaracteristiqueSchema = nommerChamps(z.strictObject({
  de: charKeySchema,
  par: charKeySchema,
}), {
  de: { label: 'Caractéristique remplacée' }, par: { label: 'Caractéristique testée' },
});
/** Les Caractéristiques dont le porteur réussit d'office tout Test, Compétences comprises (`reussiteDOfficeDe`), au DR `dr`
 *  (absent : +0). LDB 85 l.142 ; CRB 115 l.70 */
export const reussiteDOfficeSchema = nommerChamps(z.strictObject({
  characteristics: listeSansCle(z.array(charKeySchema).min(1)),
  dr: z.number().int().min(0).optional(),
}), {
  characteristics: { label: 'Caractéristiques réussies d’office' },
  dr: { label: 'DR de la réussite', hint: 'Absent : +0 DR' },
});
/** La quantité `formule` gagnée à chaque tranche de `every` DR (`quantiteParDR`, `engine/formule.ts`) : les mètres d'une
 *  distance, d'un mur, d'un rayon ou d'une chute, le nombre d'un récit, les cibles d'une répartition, les niveaux d'un Talent. LDB 47 l.17, l.477, l.513 ; VDM 39 l.186, l.275 */
export const formuleParDRSchema = nommerChamps(z.strictObject({ every: perSLSchema.shape.every, formule: formuleSansTirageSchema, de: drLuSchema.optional() }), {
  every: { label: 'intervalle' }, formule: { label: 'quantité', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, de: { label: 'DR lu' },
});
export type FormuleParDR = z.output<typeof formuleParDRSchema>;
/** Une dimension en mètres, ce que chaque tranche de DR y ajoute et son plus : la forme de `fall.hauteurM`, sans dé. VDM 27 l.78, l.108 */
export const dimensionAuDRSchema = nommerChamps(z.strictObject({ metres: formuleAuDRSchema, parDR: formuleParDRSchema.optional(), max: formuleSansTirageSchema.optional() }), {
  metres: { label: 'mètres', hint: 'Négatifs : vers le bas', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, parDR: { label: 'mètres par DR' }, max: { label: 'au plus', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
});
export type DimensionAuDR = z.output<typeof dimensionAuDRSchema>;

export const metaDAura = { rangeChar: { label: 'Caractéristique de portée' }, rangeM: { label: 'Portée fixe (m)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, affects: { label: 'Cibles affectées' }, cibleVivante: { label: 'Cibles vivantes', hint: 'N’affecte que des créatures vivantes : ni Mort-vivant, ni objet inanimé' }, groupes: { label: 'Groupes affectés', hint: 'Absents : tous', texte: { regime: 'technique' } }, porteurCompris: { label: 'Porteur compris' }, sourceUnique: { label: 'Une seule source' }, horsDesEtats: { label: 'Suspendue par tout État du porteur' }, passive: { label: 'Passifs', texte: { regime: 'technique', usage: 'opérations mécaniques résolues par la grammaire' } } } as const;
export const ciblesDAura = { ennemis: 'les ennemis', allies: 'les alliés', tous: 'tous les autres', maitre: 'le maître lié', engages: 'les adversaires Engagés avec lui', cavalier: 'son cavalier' };
/** Les champs de toute AURA de combat : `TraitData.aura`, `TalentData.aura` (`champsDAura`) et l'op `aura`. `maitre` : le
 *  propriétaire lié de la bête porteuse ; `engages` : LDB 48 l.528 ; `cavalier` : LDB 48 l.603 ; `porteurCompris` : le porteur la reçoit aussi. `sourceUnique` : qui la reçoit de plusieurs
 *  porteurs ne la reçoit que d'un ; `horsDesEtats` la suspend tant que son porteur subit un État. À zéro mètre, elle ne touche que sa
 *  case. LDB 85 l.262 ; LRCC 23 l.411 ; ADE3 71 l.15 ; VDM 83 l.110 ; DPG 34 l.265 ;
 *  CRB 115 l.96 ; DPG 21 l.117 ; DPG 26 l.23 ; TNP 23 l.25-31 */
export const corpsDAura = {
  rangeChar: charKeySchema.optional(),
  rangeM: formuleSansTirageSchema.optional(),
  affects: enumNomme(ciblesDAura).optional(),
  porteurCompris: z.literal(true).optional(),
  cibleVivante: z.literal(true).optional(),
  groupes: refs('groupe', { min: 1 }).optional(),
  sourceUnique: z.literal(true).optional(),
  horsDesEtats: z.literal(true).optional(),
};
/** LDB 85 l.262 ; ADE3 71 l.15 ; DPG 34 l.265, l.407 */
export const exigerUnePorteeDAura = z.superRefine((a: Record<string, unknown>, ctx) => {
  if (typeof a.rangeM === 'number' && a.rangeM < 0) ctx.addIssue({ code: 'custom', path: ['rangeM'], message: '>=0' });
  if ([a.rangeChar !== undefined, a.rangeM !== undefined, a.rayonRunique !== undefined, a.affects === 'servants'].filter(Boolean).length !== 1)
    ctx.addIssue({ code: 'custom', path: ['rangeM'], message: 'aura : exactement l’une de ses portées, `rangeChar` (mètres du Bonus), `rangeM` (mètres fixes), `rayonRunique` (fois le rayon du genre runique) ou les `servants` de la pièce.' });
});
export const champsDAura = <P extends z.ZodType>(passive: P) => marquerProduit(nommerChamps(z.strictObject({ ...corpsDAura, passive }).check(exigerUnePorteeDAura), metaDAura), 'champsDAura', 'aura');

/** Polarité d'une source d'un Test (`SensDuJeton`) : un jeton `grantReverseToken` ou une rangée de règle. CRB 024 l.50-54 */
export const sensDuJetonSchema = enumNomme({ avantage: 'Avantage', desavantage: 'Désavantage' });

/** SENS engagé par un Test (`FlowTest.sense` — Perception : vue ou ouïe), ou que touche une séquelle (op `senseLoss`). */
export const sensPairs = { vue: 'la vue', ouie: "l'ouïe" };
export const senseSchema = enumNomme({ ...sensPairs, odorat: "l'odorat", gout: 'le goût', toucher: 'le toucher' });

export const tableDeCiblesSchema = nommerChamps(ref(tablesDeCiblesSchema), { id: { label: 'table' } });
/** Les Groupes que chaque table de Cibles de `cat` peut tirer : ses rangées. */
const GROUPES_TIRABLES: Readonly<Record<TableDeCibles, (cat: Catalogue) => readonly string[]>> = {
  obsessions: (cat) => collectionDuCatalogue('obsessions', cat).map((e) => e.id),
  'creature-aleatoire': (cat) => entreeDe('effectTables', 'creature-aleatoire', cat)?.entries.flatMap((e) => e.id ?? []) ?? [],
};
/** Le premier Groupe que la table de Cibles `table` peut rendre et que `specAuCatalogue` refuse à l'entrée `id`. */
export const groupeTirableRefuse = (table: TableDeCibles, id: string, specAuCatalogue: (id: string, spec: string) => boolean, cat: Catalogue): string | undefined =>
  GROUPES_TIRABLES[table](cat).find((g) => !specAuCatalogue(id, g));
/** Tirage d'une Cible (`grantTrait.cible`, `poserDesQualites.cible`) : `pick` tirages sur une table de Cibles. */
export const tirageDeCibleSchema = tirageSurTable(tableDeCiblesSchema);
export type TirageDeCible = z.infer<typeof tirageDeCibleSchema>;

/**
 * La déclaration d’une référence à spécialisation porte son catalogue. Le régime est fixé par
 * la clé `<op>.<champ>` dans la famille qui construit le payload.
 */
export class ChampAChoixDeclare<T extends TypeEntite = TypeEntite> {
  protected declare readonly marqueNominale: true;
  constructor(readonly cible: T) {}

  ouvrir(regime: RegimeDePorteur) {
    return refOuSpec<T, Record<never, never>>(this.cible, undefined, regime);
  }

  fermer() {
    return refOuSpec(this.cible);
  }
}

export function aChoix<T extends TypeEntite>(cible: T): ChampAChoixDeclare<T> {
  return new ChampAChoixDeclare(cible);
}

/**
 * CHAMP RÉSERVÉ d'un payload d'op : admis par la seule famille dont le porteur le demande (régime `admis`),
 * OMIS partout ailleurs — le `z.strictObject` du payload le refuse alors. Sœur de `ChampAChoixDeclare`,
 * même clé `<op>.<champ>` calculée depuis la POSITION de la déclaration.
 */
export class ChampReserveDeclare<N extends z.ZodOptional = z.ZodOptional> {
  protected declare readonly marqueReserve: true;
  constructor(readonly noeud: N) {}
}

/** Déclare un champ réservé au porteur, de forme `noeud`, à sa place dans un payload d'op. */
export function reserve<N extends z.ZodOptional>(noeud: N): ChampReserveDeclare<N> {
  return new ChampReserveDeclare(noeud);
}

/** Payload déclaré par ses champs (au moins un champ à choix ou réservé) : la famille le ferme en `z.strictObject`. */
export type FormeDePayload = Readonly<Record<string, z.ZodType | ChampAChoixDeclare | ChampReserveDeclare>>;

/** Contrainte ENTRE champs d'un payload déclaré, posée sur l'objet que la famille ferme. */
type AffinageDePayload = z.core.$ZodCheck<Record<string, unknown>>;

export class PayloadDeclare<C extends FormeDePayload = FormeDePayload> {
  constructor(readonly champs: C, readonly meta: MetaDesChamps<FormeDePayload>, readonly affinage?: AffinageDePayload) {}
}
export function declarerPayload<C extends FormeDePayload>(champs: C, meta: MetaDesChamps<C>, affinage?: AffinageDePayload): PayloadDeclare<C> {
  return new PayloadDeclare(champs, meta, affinage);
}


/** Prose du retrait du jeu (`banish`) : LDB 85 l.98, l.199. */
export const banishNarrationSchema = enumNomme({ chaos: 'banni aux Royaumes du Chaos', unravel: 'se délite' }, { chaos: 'LDB 85 l.98', unravel: 'LDB 85 l.199' });

/** Une Cible n'est portée que par un type CIBLÉ, et celle d'une op est un Groupe que ce type admet
 *  (`psychology.json`, `cibles`). LDB 21 l.17-19, l.75 ; #3045 */
export function refuserLaCibleHorsCiblage(
  type: string, cible: unknown, ctx: z.RefinementCtx, { estCibleType, varianteAdmise }: ReturnType<typeof lireLesCiblesPsy>,
): void {
  if (cible === undefined) return;
  if (!estCibleType(type)) {
    ctx.addIssue({ code: 'custom', path: ['target'], message: `« ${type} » ne vise aucune Cible : « target » est refusée.` });
  } else if (!varianteAdmise(type, 'groupe')) {
    ctx.addIssue({ code: 'custom', path: ['target'], message: `« ${type} » ne vise pas un Groupe : voir ses « targets » (psychology.json).` });
  }
}

/** Le refus d'un `trait` sans Indice à changer (`indiceMod`). LDB 85 l.98 */
export const controleDuTraitAIndice = raffinementDeCatalogue<Record<string, unknown>>((lire) => {
  const cat = lire.catalogueLu('trait');
  return (o, ctx) => {
    const { id } = o.trait as { id: string };
    const trait = entreeDe('traits', id, cat());
    if (trait && !trait.indice) ctx.addIssue({ code: 'custom', path: ['trait'], message: `Trait « ${id} » : il ne déclare pas d’Indice à changer.` });
  };
});

/** MDG 76 l.11-18 */
export const controleDuVivreDeCale = raffinementDeCatalogue<{ vivre?: { id: string } }>((lire) => {
  const cat = lire.catalogueLu('sea-navigation.json');
  return ({ vivre }, ctx) => {
    if (!vivre) return;
    const vivres = cat()['sea-navigation.json']?.longsVoyages.vivresDeCale ?? [];
    if (!vivres.some(({ id }) => id === vivre.id)) {
      ctx.addIssue({
        code: 'custom',
        path: ['vivre'],
        message: `« ${vivre.id} » n'est pas un vivre de la cale (sea-navigation.json, longsVoyages.vivresDeCale : ${vivres.map(({ id }) => id).join(', ')}).`,
      });
    }
  };
});

/** MDG 76 l.11-18 */
export function refuserLeVivreDuNavire(o: { vivre?: { id: string }; provisions?: number }, ctx: z.RefinementCtx): void {
  if (o.vivre && o.provisions == null) ctx.addIssue({ code: 'custom', path: ['provisions'], message: `« provisions » manque : le vivre « ${o.vivre.id} » reçoit un nombre de rations (jours-homme).` });
  if (!o.vivre && o.provisions != null) ctx.addIssue({ code: 'custom', path: ['vivre'], message: `« vivre » manque : les ${o.provisions} rations visent un vivre de la cale.` });
}

/** Une rangée d'une méthode d'intrigue que désigne une intrigue ; jugée contre sa méthode (`controleDeLaMethode`), ou contre
 *  toutes (`controleDesMethodesDIntrigue`). HEPG 51 */
export const rangeeDeMethodeSchema = nommerChamps(z.strictObject({ id: z.string().min(1) }), { id: { label: 'Rangée de la méthode', texte: { regime: 'technique' } } });

/** Refuse un acte, une adhésion ou une complexité qu'aucune méthode d'intrigue du catalogue ne porte. HEPG 51 */
export const controleDesMethodesDIntrigue = raffinementDeCatalogue<{ readonly acte?: { readonly id: string }; readonly adhesion?: { readonly id: string }; readonly complexite?: { readonly id: string } }>((lire) => {
  const cat = lire.catalogueLu('methodeDIntrigue');
  return (v, ctx) => {
    const methodes = collectionDuCatalogue('methodesDIntrigue', cat());
    for (const [champ, collection] of [['acte', 'actes'], ['adhesion', 'adhesions'], ['complexite', 'complexites']] as const) {
      const id = v[champ]?.id;
      if (id !== undefined && !methodes.some((m) => m[collection].some((x) => x.id === id))) ctx.addIssue({ code: 'custom', path: [champ], message: `« ${id} » n’est d’aucune méthode d’intrigue (${collection})` });
    }
  };
});

/** Le SUJET d'un jet : ce qu'il teste, Compétence ou Caractéristique (LDB 12 l.7, l.131). */
export const sujetDuJetSchema = nommerChamps(z.strictObject({
  skill: refOuSpec('skill').optional(),
  characteristic: charKeySchema.optional(),
}), { skill: { label: 'Compétence' }, characteristic: { label: 'caractéristique' } });
export type SujetDuJet = z.infer<typeof sujetDuJetSchema>;

/** Un Soutien à chacun des Tests `tests` ; une Compétence sans Spécialisation vaut pour toutes (`refCouvre`) ; `bonus` : ce
 *  qu'il vaut, au lieu de celui de tout aidant (`assistBonus`). ADE3 71 l.11 ; VDM 83 l.134 ; ADE3 11 l.21-23 */
export const soutienSchema = nommerChamps(z.strictObject({
  tests: listeSansCle(z.array(nommerChamps(sujetDuJetSchema.pick({ skill: true }).required(), { skill: { label: 'Compétence' } })).min(1)),
  bonus: z.number().int().positive().optional(),
}), { tests: { label: 'Tests soutenus' }, bonus: { label: 'Soutien' } });

/** Une marque lue sur un établissement : posée, et son compte au moins `min` quand il est nommé. DSLF 060 */
export const marqueLueSchema = nommerChamps(z.strictObject({ id: z.string().min(1), min: z.number().int().min(1).optional() }), { id: { label: 'marque', texte: { regime: 'technique' } }, min: { label: 'compte au moins' } });

/** Refuse la rangée `rangee` d'aucune table d'effets (`tables.json`). */
export function refuserLaRangeeInconnue(rangee: string, cat: Catalogue, ctx: z.RefinementCtx): void {
  if (collectionDuCatalogue('effectTables', cat).some((table) => table.entries.some((r) => r.id === rangee))) return;
  ctx.addIssue({ code: 'custom', path: ['rangee'], message: `« ${rangee} » n’est la rangée d’aucune table.` });
}

/** Refuse la marque `marque` qu'aucune des `sortes` ne déclare (`lieux-services.json`, `marques`). */
export function refuserLaMarqueInconnue(sortes: readonly string[], marque: string, cat: Catalogue, ctx: z.RefinementCtx, path: (string | number)[]): void {
  if (sortes.some((id) => entreeDe('lieuxServices', id, cat)?.marques?.some((m) => m.id === marque))) return;
  ctx.addIssue({ code: 'custom', path, message: `« ${marque} » n’est une marque d’aucune des sortes ${sortes.join(', ')}.` });
}

/** Ce qui se joue entre une Entreprise et son concurrent (op `rivalite`). ADE3 09 l.31 (maison) */
export const gesteDeRivaliteSchema = enumNomme({ ouvrir: 'un concurrent s’installe ou grandit', debaucher: 'ses gens débauchés', menacer: 'ses gens intimidés', frapper: 'ses gens battus', subir: 'un employé perdu à cause de lui' });

/** Le concurrent d'une Entreprise, dans sa ville : ouvert, ou ayant des gens qu'elle, bâtie, peut engager (`rivalDe`,
 *  `aDesGens`). ADE3 09 l.31 */
export const etatDuRivalSchema = enumNomme({ ouvert: 'ouvert', peuple: 'qui a des gens à prendre' });

/** Refuse une `sorte` sans ce qu'elle déclare (`dElle`), ou l'inverse : l'op qui n'a ni l'une ni l'autre vise l'Entreprise du
 *  héros. */
export function refuserSansSaSorte(sorte: unknown, dElle: unknown, ctx: z.RefinementCtx, champ: string): void {
  if ((sorte === undefined) !== (dElle === undefined)) ctx.addIssue({ code: 'custom', path: [champ], message: `\`${champ}\` et \`sorte\` vont ensemble : sans eux, l’op vise l’Entreprise du héros.` });
}

/** Refuse la sorte `sorte` dont un héros ne peut être membre : elle ne fixe aucun quota (`lieux-services.json`,
 *  `quotaParNiveau`). DSLF 061 l.11 */
export function refuserSansQuota(sorte: string, cat: Catalogue, ctx: z.RefinementCtx): void {
  if (!entreeDe('lieuxServices', sorte, cat)?.quotaParNiveau) ctx.addIssue({ code: 'custom', path: ['sorte', 'id'], message: `la sorte « ${sorte} » ne fixe aucun quota.` });
}
/** Une Source de revenu d'une sorte d'Entreprise, nommée par son id (`apporte.sources`, `lieux-services.json`).
 *  ADE3 15 l.27 ; ADE3 19 l.29 */
export const sourceNommeeSchema = nommerChamps(affinerAvecCatalogues(z.strictObject({ id: z.string().min(1) }), (lire) => {
  const catalogue = lire.catalogueLu('serviceDeLieu');
  return (o, ctx) => {
    if (!sourcesDuCatalogue(catalogue()).some((src) => src.id === o.id)) ctx.addIssue({ code: 'custom', path: ['id'], message: `« ${o.id} » n’est la Source d’aucune sorte d’Entreprise.` });
  };
}), { id: { label: 'Source', texte: { regime: 'technique' } } });
/** La portée ENTREPRISE d'une op de Revenus de la période : les Revenus pris par une Source de l'Entreprise du héros visé
 *  (`parLEntreprise`), de tous ses investisseurs (`investisseurs`, l'op posée sur l'Entreprise, `Entreprise.periode`), par
 *  la Source la plus prise ou par la Source nommée (`sourceVisee`), jusqu'à la fin de la prochaine aventure
 *  (`pourLaProchaineAventure`). ADE3 09 l.15, l.31, l.35, l.67 ; ADE3 19 l.29 */
export const champsDuModExecuteDeRevenus = {
  pourLaProchaineAventure: enumNomme({ jusquALaFin: 'jusqu’à la fin de la prochaine aventure' }).optional(),
};
export const champsDeLaPorteeDeLEntreprise = {
  parLEntreprise: z.literal(true).optional(),
  investisseurs: z.literal(true).optional(),
  sourceVisee: z.union([variante('Source la plus prise', enumNomme({ laPlusPrise: 'la Source la plus prise' })), sourceNommeeSchema]).optional(),
  ...champsDuModExecuteDeRevenus,
};
export const metaDeLaPorteeDeLEntreprise = {
  parLEntreprise: { label: 'par une Source de son Entreprise' }, investisseurs: { label: 'tous ses investisseurs' },
  sourceVisee: { label: 'Source visée' }, pourLaProchaineAventure: { label: 'pour la prochaine aventure' },
} as const;
/** Une portée d'Entreprise se compose : ses investisseurs, la Source visée et la durée lui appartiennent, et le groupe
 *  ne s'y mêle pas. */
export const porteeDeLEntrepriseJugee = (v: { parLEntreprise?: true; investisseurs?: true; sourceVisee?: unknown; pourLaProchaineAventure?: string; groupe?: true }, ctx: z.RefinementCtx): void => {
  if ((v.investisseurs || v.sourceVisee) && !v.parLEntreprise) ctx.addIssue({ code: 'custom', message: '`investisseurs` et `sourceVisee` exigent `parLEntreprise`.' });
  if (v.pourLaProchaineAventure && !v.investisseurs) ctx.addIssue({ code: 'custom', message: '`pourLaProchaineAventure` d’une op de Revenus exige `investisseurs` : seule l’Entreprise porte la période au-delà de la clôture.' });
  if (v.groupe && v.parLEntreprise) ctx.addIssue({ code: 'custom', message: '`groupe` exclut la portée d’une Entreprise.' });
};
/** Une op jouée au début de la prochaine aventure, reportée à la clôture de l'intermède (`reporterALaProchaineAventure`). */
export const champDuDebutDAventure = { pourLaProchaineAventure: enumNomme({ pendant: 'au début de la prochaine aventure' }).optional() };
export const metaDuDebutDAventure = { pourLaProchaineAventure: { label: 'pour la prochaine aventure' } };
/** Ce que le porteur retranche d'une touche subie : tout (LDB 85 l.134), des Dégâts, des Blessures une fois comptées, ou une
 *  part des Blessures qu'inflige un membre d'un Groupe. ADE II 21 l.466, l.479, l.481 */
export const champsDeLAttenuation = { op: z.literal('mitigateIncoming') };
export const metaDeLAttenuation = { op: { label: 'opération' }, mode: { label: 'mode' } } as const;
/** Ce contre quoi une atténuation joue : l'un de ces Types, aucun de ceux-là, le magique ou le reste, d'où vient le coup, et l'État qui blesse.
 *  LDB 85 l.134 ; VDM 37 l.26 ; VDM 61 l.24 ; DPG 34 l.149, l.201 ; VDM 31 l.26 ; VDM 27 l.242 ; VDM 39 l.74, l.243 */
export const porteeDeLAttenuationSchema = nommerChamps(z.strictObject({
  types: refs('damageType', { min: 1 }).optional(),
  saufTypes: refs('damageType', { min: 1 }).optional(),
  magique: z.boolean().optional(),
  provenance: enumNomme({ coup: 'porté par une arme', distanceOuSort: 'à distance ou par un Sort', autre: 'ni attaque d’arme ni Sort' }).optional(),
  matiere: matiereDObjetSchema.optional(),
  etat: ref('etat').optional(),
}).refine((v) => Object.values(v).some((x) => x !== undefined), 'une portée nomme au moins un critère'), {
  types: { label: 'Types de Dégâts', hint: 'Absents : tout Type', texte: { regime: 'technique' } }, saufTypes: { label: 'sauf ces Types', texte: { regime: 'technique' } },
  magique: { label: 'Dégâts magiques', hint: 'Absent : magiques ou non' }, provenance: { label: 'provenance', hint: 'Absente : toute provenance' }, matiere: { label: 'matière de l’arme', hint: 'Absente : toute matière' }, etat: { label: 'État qui blesse', hint: 'Absent : État ou non' },
});
/** Le JET : ce qu'il teste et sa Difficulté (LDB 12 l.7, l.137) — forme partagée, sans refine. */
export const jetSchema = nommerChamps(z.strictObject({
  ...sujetDuJetSchema.shape,
  difficulty: difficultySchema.optional(),
}), { ...metaDesChamps(sujetDuJetSchema, { exigees: true }), difficulty: { label: 'difficulté' } });
export const champContre = { contre: porteeDeLAttenuationSchema.optional() };
export const metaDuContre = { contre: { label: 'contre ce qui blesse', hint: 'Absent : tout' } } as const;
/** Le canal passif garde le diagnostic d’un marquage de Blessures au total au niveau du champ. */
export function cleRefuseeDuModPassif(valeur: unknown): CleRefusee | undefined {
  if (!estObjet(valeur) || valeur.attr !== 'wounds') return undefined;
  return {
    cle: 'auTotal',
    message: '« auTotal » n’agit que sur une liste d’opérations EXÉCUTÉE (consommable, manœuvre, sort) : '
      + 'une liste passive ne marque pas ses modificateurs de Caractéristique. Retirer « auTotal ».',
  };
}
const metaDeLaSuspensionDeTalents = { op: { label: "opération" }, talents: { label: "Talents suspendus", texte: { regime: "technique", usage: "référence mécanique résolue au catalogue" } } } as const;
export const nomDOpTourImpose = { op: z.literal('tourImpose') };
const nomDOpSuppressTalents = { op: z.literal('suppressTalents') };
/** Passif (symptôme) : la suspension dure tant que la source émet, sans durée. CRB 039 l.187 */
export const suspensionDeTalentsPassiveSchema = nommerChamps(z.strictObject({ ...nomDOpSuppressTalents, talents: listeSansCle(z.array(ref('talent')).min(1)) }), metaDeLaSuspensionDeTalents);
/** L'échéance en Pénitences achevées de ce qu'une op pose (`Duration`, échelle `penitences`). LDB 40 l.78, l.82-83 */
export const champDEcheanceEnPenitences = { penitences: z.number().int().min(1).optional() };
export const metaDEcheanceEnPenitences = { penitences: { label: 'durée en Pénitences achevées' } } as const;
const metaDesJoursDeSuspension = { durationDays: { label: 'durée en jours', hint: 'Absente : la durée de l’effet', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } } } as const;
/** Exécuté : la suspension des Talents nommés, de tous (LDB 51 l.49), ou de celui qui a servi à lancer le Sort (`OpsCtx.sortDuContrecoup`), pour des
 *  jours, jusqu'à N Pénitences, sans échéance, ou la durée du contexte. LDB 40 l.77, l.83, l.85 ; CRB 070 l.193 */
export const suspensionDeTalentsExecuteeSchema = z.union([
  nommerChamps(
    z.strictObject({
      ...nomDOpSuppressTalents, durationDays: formulaSchema.optional(), ...champDEcheanceEnPenitences, sansEcheance: z.literal(true).optional(),
      talents: z.union([nommerNoeud(z.literal('tous'), { label: 'tous ses Talents' }), nommerNoeud(listeSansCle(z.array(ref('talent')).min(1)), { label: 'ces Talents' })]),
    }).refine((o) => [o.durationDays, o.penitences, o.sansEcheance].filter((d) => d !== undefined).length <= 1, { path: ['durationDays'], message: 'Une suspension de Talents a une seule échéance, ou `sansEcheance`.' }),
    { ...metaDeLaSuspensionDeTalents, ...metaDesJoursDeSuspension, ...metaDEcheanceEnPenitences, sansEcheance: { label: 'sans échéance' } },
  ),
  nommerChamps(
    z.strictObject({ ...nomDOpSuppressTalents, talentDuSort: z.literal(true), durationDays: formulaSchema.optional() }),
    { op: { label: 'opération' }, talentDuSort: { label: 'Talent du Sort lancé' }, ...metaDesJoursDeSuspension },
  ),
]);
/** Exécuté (sort) : formule et échelle par DR, résolues en nombre à la pose (`applyOps`). LRCC 23 l.467 `sansCumul` : il prend
 *  la place de celui que la même source a posé. VDM 69 l.138 */
export const modDeMouvementExecuteSchema = nommerChamps(
  z.strictObject({ op: z.literal('moveMod'), mod: formuleSansTirageSchema, parDR: perSLSchema.optional(), max: z.number().int().positive().optional(), sansCumul: z.literal(true).optional() }),
  { ...metaDuModDeMouvement, mod: { label: 'Mouvement (±)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } }, parDR: { label: 'par DR' }, max: { label: 'Mouvement au plus' }, sansCumul: { label: 'remplace celui de la même source' } },
);

/** Les maux que tait l'op `taireLesMaux`, par la catégorie dont leurs effets se réclament. ADE3 86 l.15 */
export const mauxTusSchema = enumNomme({ symptoms: 'les maladies', traumas: 'les séquelles des Blessures critiques', mutations: 'les Mutations' });

/** Ce que l'op `reveler` dit d'une personne, d'un mort et d'un objet. AA 40 l.23 ; ADE II 13 l.73 ; VDM 27 l.278 ; VDM 33 l.120 ; VDM 57 l.228 ; LDB 47 l.53 ; RM 48 l.51 ; LDB 43 l.289, l.299 ; HEPG 47 l.125 */
export const champsRevelesSchema = enumNomme({
  corruption: 'la Corruption', motivation: 'la Motivation', destinee: 'la Destinée', intention: 'l’intention', cause: 'la cause de la mort', date: 'la date de la mort', espece: 'l’espèce',
  ambitions: 'les Ambitions', sante: 'la santé', attributPhysique: 'l’Attribut physique le plus élevé', profil: 'le profil', competences: 'les Compétences', talents: 'les Talents', traits: 'des Traits', sorts: 'les Sorts en cours', malefices: 'les maléfices', presages: 'les symboles d’Augure en attente',
  magie: 'les Vents qui l’imprègnent', mutations: 'les mutations', metal: 'le métal porté', auteur: 'l’auteur de l’effet', danger: 'le poison ou le piège', fabrication: 'la façon dont il a été fait',
  sorcier: 's’il lance des Sorts', specialisation: 'sa meilleure Focalisation', mensonge: 's’il ment', reticence: 'qu’il résiste à la question',
});
/** La nature des lieux que dit l'op `reveler`. LDB 48 l.698 ; VDM 39 l.263 ; DSLF 018 l.33 */
export const natureDesLieuxSchema = enumNomme({ naturels: 'reliefs, forêts et eaux', telluriques: 'lignes de force et cercles de pierres', receleurs: 'receleur le plus proche' });
/** De quoi se dit un champ de `champsRevelesSchema` : un mort, un objet, sinon une personne. */
export const SUJET_DU_CHAMP: Partial<Record<z.infer<typeof champsRevelesSchema>, 'mort' | 'objet'>> = { cause: 'mort', date: 'mort', espece: 'mort', danger: 'objet', fabrication: 'objet' };
/** Les objets d'une op sur les biens de sa cible : ceux que `cibleObjet` retient, un seul au choix de la cible sans `nombre`, sinon l'instance
 *  désignée. LDB 47 l.97 ; VDM 63 l.214 */
export const CHAMPS_D_OBJET_AU_CHOIX = { cibleObjet: cibleObjetSchema.optional(), objet: z.string().min(1).optional() };
export const META_D_OBJET_AU_CHOIX = {
  cibleObjet: { label: 'objets de la cible', hint: 'Vide : celui que vise le sort' },
  objet: { label: 'instance désignée', texte: { regime: 'technique' } },
} as const;
/** La durée d'horloge propre à une op qui altère un objet ; absente, celle du contexte. */
export const CHAMPS_DE_DUREE_D_OBJET = { durationMinutes: formulaSchema.optional(), durationHours: formulaSchema.optional(), durationDays: formulaSchema.optional() };
export const META_DE_DUREE_D_OBJET = {
  durationMinutes: { label: 'durée en minutes', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  durationHours: { label: 'durée en heures', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  durationDays: { label: 'durée en jours', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
} as const;

/** Ce que devient une lumière que ses obturateurs dirigent : sa portée et l'arc qu'elle éclaire. LDB 74 l.56 ; CRB 100 l.60 */
export const faisceauDeLampeSchema = nommerChamps(z.strictObject({ radiusM: z.number().positive(), arcDeg: z.number().positive().max(360) }), {
  radiusM: { label: 'Portée (m)' }, arcDeg: { label: 'Arc (degrés)' },
});

/** Le nombre de jets que sert un modificateur : sans valeur, chacun de sa portée. VDM 45 l.208 */
const AU_PROCHAIN = { prochain: 'au seul prochain jet de sa portée' } as const;
export const usageDeModificateurSchema = enumNomme(AU_PROCHAIN);
/** Les usages d'un `testMod` : au prochain Test, ou à celui que son porteur choisit avant de le jeter. PDTC 27 l.363 ; DSLF 018 l.51 ; DSLF 019 l.21 */
export const usageDeTestModSchema = enumNomme({ ...AU_PROCHAIN, auChoix: 'à un jet de sa portée, au choix du porteur' });
export const META_DE_PORTEE_DU_TEST = {
  skills: { label: 'Compétences visées', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } }, characteristic: { label: 'caractéristique' },
  contexte: { label: 'contexte du Test', hint: 'Absent : tout Test' }, when: { label: 'quand', hint: 'Absent : à tout Test de sa portée' },
} as const;

/** Les bornes d'un `testMod` : les Groupes s'y nomment ou s'y lisent à l'événement, `psych` n'y borne que le contexte `psych`,
 *  un terrain que le DR. LDB 09 l.126 ; CRB 115 l.292 ; DSLF 060 l.49 ; GMB 23 l.23 ; HEPG 16 l.42 */
export const verifierLeModDeTest = z.superRefine<Record<string, unknown>>((o, ctx) => {
  const refuser = (champ: string, message: string) => ctx.addIssue({ code: 'custom', path: [champ], message });
  if (o.groupes && o.groupesAdverses) refuser('groupesAdverses', '`groupes` nomme les Groupes visés, `groupesAdverses` les lit à l’événement : l’un ou l’autre');
  if (o.usage === 'auChoix' && o.unite !== undefined && o.unite !== 'dr') refuser('usage', '`auChoix` se joue en pourcentage ou en DR');
  for (const champ of ['sense', 'groupes', 'groupesAdverses', 'diseases'])
    if (o.usage && o[champ]) refuser(champ, `le jet qui éteint un \`usage\` ne porte pas \`${champ}\``);
  if (o.surReussite && (o.unite !== 'dr' || o.usage)) refuser('surReussite', '`surReussite` ajoute des DR à tout Test réussi de sa portée : `unite: "dr"`, sans `usage`');
  if (o.jusqua && o.unite !== 'cran') refuser('jusqua', '`jusqua` borne un `testMod` en crans');
  if (o.duBras && o.unite !== 'dr') refuser('duBras', '`duBras` borne un `testMod` en DR');
  if (o.terrain && o.unite !== 'dr') refuser('terrain', '`terrain` borne un `testMod` en DR');
  if (!uneSeuleEcheance(o as Parameters<typeof uneSeuleEcheance>[0])) ctx.addIssue({ code: 'custom', ...ECHEANCE_UNIQUE });
  if (o.durationDays !== undefined && (o.durationRounds !== undefined || o.durationMinutes !== undefined || o.jusquALaFinDuProchainTour)) refuser('durationDays', ECHEANCE_UNIQUE.message);
  if (o.psychTypes && o.contexte !== 'psych') refuser('psychTypes', '`psychTypes` borne un `testMod` de contexte `psych`');
  if (o.domains && o.contexte !== 'incantation' && o.contexte !== 'dissipation') refuser('domains', '`domains` borne un `testMod` de contexte `incantation` ou `dissipation`');
  if (o.siVise && (o.contexte !== 'dissipation' || o.unite !== 'dr')) refuser('siVise', '`siVise` borne un `testMod` en DR de contexte `dissipation`');
  if (o.saufContexte && o.contexte) refuser('saufContexte', '`contexte` et `saufContexte` s’excluent');
  if (o.saufContexte && o.unite !== undefined && o.unite !== 'dr') refuser('unite', '`saufContexte` borne un `testMod` en pourcentage ou en DR');
});

export const ciblePsyDeGroupe = ref(idDe('groupe', undefined, { nue: true }));
const ciblePsyIndividuelle = nommerChamps(z.strictObject({ personnage: z.string() }), {
  personnage: { label: 'personnage', texte: { regime: 'technique', usage: 'identifiant du personnage ciblé' } },
});
/** Ce qu'un passif d'arme exige de la cible du coup, sans la nommer. DPG 34 l.59, l.401 */
export const cibleSelonLePorteurSchema = enumNomme({ plusGrand: 'une cible plus grande que le porteur', enVol: 'une cible qui vole' });
/** Ce qu'un passif d'arme exige de la cible du coup : une Cible (un Groupe, ou celle que nomme l'argument), ou ce qu'elle est
 *  devant le porteur. SEULE lecture : `viseParLePassif` (`engine/enversDuPassif.ts`). ADE II 21 l.243 ; DPG 34 l.53, l.59, l.401 */
export const enversDuPassifDArmeSchema = z.union([
  variante('Selon le porteur', cibleSelonLePorteurSchema),
  ref(ouReserve(idDe('groupe', CIBLE_D_APPARTENANCE), ARG_TEMPLATE)),
]);
export type EnversDuPassifDArme = z.output<typeof enversDuPassifDArmeSchema>;
/** La Cible d'un Trait psy, un Groupe ou un personnage (`RefDeCible`). */
export const ciblePsyExecutee = z.union([ciblePsyDeGroupe, ciblePsyIndividuelle]);

export const champsDePosePsy = {
  op: z.literal('beginPsych'),
  psychType: ref(idDe('psychology', undefined, { nue: true })),
  indice: formulaSchema.optional(),
  active: z.boolean().optional(),
};

export const metaDePosePsy = {
  op: { label: 'opération' },
  psychType: { label: 'état psychologique', texte: { regime: 'technique', usage: 'référence mécanique résolue au catalogue' } },
  indice: { label: 'Indice', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
  active: { label: 'subi' },
} as const;

export const sourceDeLaPosePsy = enumNomme({ caster: 'le lanceur' });

export const posePsyExecutee = nommerChamps(z.strictObject({
  ...champsDePosePsy,
  target: ciblePsyExecutee.optional(),
  source: sourceDeLaPosePsy.optional(),
  sourceId: z.string().optional(),
  cause: ref('action').optional(),
  ...CHAMPS_D_ECHEANCE,
  calmeDR: formulaSchema.optional(),
  surmontee: z.boolean().optional(),
  lastTestRound: z.number().optional(),
  fromTest: z.boolean().optional(),
}), {
  ...metaDePosePsy,
  target: { label: 'cible' },
  source: { label: 'causé par' },
  sourceId: { label: 'source de l’état', texte: { regime: 'technique', usage: 'identifiant de la source à l’exécution' } },
  cause: { label: 'action qui l’a causé' },
  ...META_D_ECHEANCE,
  calmeDR: { label: 'DR de calme' },
  surmontee: { label: 'surmontée' },
  lastTestRound: { label: 'Round du dernier Test' },
  fromTest: { label: 'issu d’un Test' },
});

export type LiensChampsDOps<O, V, P, F, D, FS = F, DA = D> = {
  op: () => z.ZodType<O>;
  /** Les ops d'un conteneur imbriqué joué une fois par héros visé (`delayed.ops`, programmées en feuille de scène par
   *  cible ; ops des dévots d'un `tirageDeDivinite`) : ouvert aux ops du monde jouées sur les héros visés
   *  (`REGIMES_DES_HEROS_VISES`), quelle que soit la famille qui le porte. #5650 #5676 */
  opDesHerosVises: () => z.ZodType<V>;
  /** Les ops d'un jet à seuils, à la durée de leur source (`rollThreshold`). AU2 24 l.90 */
  opALaDureeDeLaSource: () => z.ZodType<O>;
  /** La liste d'une op différée, dont la durée est celle de ce que ses ops portent. */
  opDifferee: () => z.ZodType<V>;
  passifs: () => z.ZodType<P>;
  /** Les passifs qu'une op `aura` projette : un Trait psychologique y vise son porteur (`traitsPsyProjetes`). TOS 28 l.133 */
  passifsDAura: () => z.ZodType<P>;
  flow: () => z.ZodType<F>;
  /** Le Flow d'un conteneur imbriqué joué par `runFlow` : celui de la famille de scène (`REGIMES_DE_SCENE`). #5650 #5663 */
  flowJoueEnScene: () => z.ZodType<FS>;
  /** Le Flow d'une op que joue le walker de combat (`applyLeafOps`), ouvert aux ops de ses crochets. EDOC 103 l.60 ; VDM 69 l.31 */
  flowDuWalker: () => z.ZodType<F>;
  /** Le Flow de la traversée d'une zone, dont la durée est celle de ce que ses ops posent (`dureeEtSortDeLaZone`, `noyau/monde/zones.ts`). VDM 63 l.198-204 */
  flowDeTraversee: () => z.ZodType<F>;
  declenche: () => z.ZodType<D>;
  /** L'effet déclenché que porte un effet actif : la Condition `cibleEnVue` y lit la cible que retient son Sort, et ses ops y
   *  sont ouvertes à celles du monde. DSLF 022 l.48 ; PDTC 27 l.63 */
  declencheDUnEffetActif: () => z.ZodType<DA>;
};

export type CleRefusee = { cle: string; message: string };
export const diagnosticsDeCharge = z.registry<{
  branche?: (valeur: unknown) => number | undefined;
  cleRefusee?: (valeur: unknown) => CleRefusee | undefined;
}>();

export function brancheDeRollTable(valeur: unknown): 0 | 1 | undefined {
  if (!estObjet(valeur)) return undefined;
  const inline = valeur.entries !== undefined;
  if (inline === (valeur.table !== undefined)) return undefined;
  return inline ? 0 : 1;
}

/** La cotisation explicite de tout l'effectif, groupe et réserve. MyEdO/game#5251 */
export const porteeDeCotisationSchema = enumNomme({ compagnie: 'Compagnie' });
export const provenanceDObjetSchema = enumNomme({ target: 'de la cible' });
export type PorteeDeCotisation = z.output<typeof porteeDeCotisationSchema>;
export const metaDeLaCotisation = { portee: { label: 'Cotisation de la compagnie' } };

const metaDuMontant = { brass: { label: 'sous de cuivre', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } } } as const;
/** Un montant en sous de cuivre, l'unité de compte de `engine/money.ts`. */
export const montantSchema = nommerChamps(z.strictObject({ brass: formulaSchema }), metaDuMontant);
/** Un montant lu avant tout jet : sa formule n'admet aucun terme de jet (`formuleSansTirageSchema`). */
export const montantSansTirageSchema = nommerChamps(z.strictObject({ brass: formuleSansTirageSchema }), metaDuMontant);

/** Qui paie un prix : les bourses du groupe, celle d'un seul héros (le décideur d'un `choix`, sinon le meneur), ou celles
 *  de toute la compagnie (`resoudreLePrix`). MyEdO/game#5468 */
export const payeurSchema = enumNomme({ groupe: 'Groupe', heros: 'Héros', compagnie: 'Compagnie' });

/** Un nombre d'unités d'un objet, que chaque champ borne à son sens. */
export const nombreDUnitesSchema = z.number().int();
/** `count` unités du trapping `objet`. */
export const objetEnNombreSchema = nommerChamps(z.strictObject({ objet: objetDonneSchema, count: nombreDUnitesSchema.min(1) }), { objet: { label: 'objet' }, count: { label: 'nombre' } });
/** L'Encombrement que perd ou brûle un Round. */
export const encParRoundSchema = z.number().int().min(1);
/** `enc` points d'Encombrement de la marchandise `cargo`. */
export const lotDeCargaisonSchema = nommerChamps(z.strictObject({ cargo: ref('cargo'), enc: z.number().int().min(1) }), { cargo: { label: 'marchandise' }, enc: { label: 'Encombrement' } });

/** Des objets d'un prix : `count` unités du trapping `objet`, ou `enc` points d'Encombrement de la marchandise `cargo`
 *  pris au fret du lieu où se tient le groupe (`EtatDeJeu.fretDesLieux`). `docs/plans/2026-12-01-lieu-unique.md` § 7.4 ;
 *  Lustria 86 l.40 */
export const objetsDuPrixSchema = listeSansCle(z.array(z.union([
  objetEnNombreSchema,
  lotDeCargaisonSchema,
])).min(1));

const metaDesChampsDuPrix = { montant: { label: 'montant' }, objets: { label: 'objets' }, payeur: { label: 'payeur' } } as const;
/** Le prix d'un service payé hors de la portée d'un Flow qui lie : son montant, sans tirage, les objets qu'il prend s'il en
 *  prend, et qui le paie. MyEdO/game#5468 */
export const prixSchema = nommerChamps(z.strictObject({ montant: montantSansTirageSchema, objets: objetsDuPrixSchema.optional(), payeur: payeurSchema }), metaDesChampsDuPrix);
export type PrixSansTirage = z.output<typeof prixSchema>;
/** Le PNJ qui exécute une tâche payée : son profil du Bestiaire, sa carrière, le Niveau qu'il y a atteint. */
export const executantSchema = nommerNoeud(nommerChamps(z.strictObject({ profil: ref('creature'), carriere: ref('career'), niveau: z.number().int().min(1).max(4) }), { profil: { label: 'profil' }, carriere: { label: 'carrière' }, niveau: { label: 'niveau' } }), { label: 'personne' });
/** L'expert qu'un héros connaît (`Combatant.expertConnu`) : la personne (`executantSchema`), son nom, son sexe, et l'id du
 *  héros qu'elle est une fois engagée (`engage`) ; `trompeur`, le beau parleur. LDB 23 l.116, l.124 ; CRB 048 l.88 ; MyEdO/game#7489 */
export const expertConnuSchema = nommerChamps(z.strictObject({ ...executantSchema.shape, nom: z.string().min(1), sex: sexeSchema, engage: z.string().min(1).optional(), trompeur: z.literal(true).optional() }), {
  ...metaDesChamps(executantSchema, { exigees: true }), nom: { label: 'nom', texte: { regime: 'designation' } }, sex: { label: 'sexe' }, engage: { label: 'héros engagé', texte: { regime: 'technique' } }, trompeur: { label: 'beau parleur' },
});
export type ExpertConnu = z.output<typeof expertConnuSchema>;
/** Le montant d'un prix lu sur l'Entreprise du héros qui le paie, ou sur l'établissement de la sorte `sorte` qu'il tient
 *  (`bienDuHeros`) : `pct` pour cent de son coût de référence (`cout`), de l'intérêt de son niveau (`interet`), ou du
 *  dernier coût payé pour l'établissement (`dernierCout`). ADE3 09 l.39 ; ADE3 10 l.31 ; ADE3 17 l.33 ; DSLF 060 l.11, l.15 */
export const montantDeLEntrepriseSchema = nommerChamps(z.strictObject({
  deLEntreprise: nommerChamps(z.strictObject({
    base: enumNomme({ cout: 'coût de référence', interet: 'intérêt du niveau de l’Entreprise', dernierCout: 'dernier coût payé' }),
    pct: z.number().int().min(1).max(1000),
    sorte: ref('serviceDeLieu').optional(),
  }).refine((m) => m.base === 'cout' || (m.base === 'dernierCout') === (m.sorte !== undefined), { path: ['base'], message: 'L’intérêt se lit sur l’Entreprise, le dernier coût sur un établissement de `sorte`.' }),
  { base: { label: 'base' }, pct: { label: 'part de la base (%)' }, sorte: { label: 'sorte de l’établissement du payeur' } }),
}), { deLEntreprise: { label: 'lu sur l’Entreprise du payeur' } });
/** Le prix d'un nœud `choix` : son montant peut définir la valeur liée tirée au départ du Flow (`formuleLieeSchema`), ou se
 *  lire sur l'Entreprise du héros qui le paie (`deLEntreprise`, payeur `heros`) ; un montant refusé l'est par le message
 *  de la forme que sa clé désigne. `potDeVin` : son payeur le négocie
 *  (`potDeVinNegocie`), et la `rangee` d'intégrité du corrompu le multiplie à la gravité de son délit (`foisLeRevenu`, `defs/regles/tables.ts`). MDG 79 l.164-166 ; MyEdO/game#5489 ;
 *  ADE3 09 l.39 ; LDB 11 l.63 ; DSLF 096 l.13-18 */
export const prixDuChoixSchema = nommerChamps(z.strictObject({
  montant: z.union([nommerChamps(z.strictObject({ brass: formuleLieeSchema }), metaDuMontant), montantDeLEntrepriseSchema], {
    error: (iss) => (iss as { errors?: readonly (readonly { message: string }[])[] }).errors?.[estObjet(iss.input) && 'deLEntreprise' in iss.input ? 1 : 0]?.[0]?.message,
  }).optional(),
  objets: objetsDuPrixSchema.optional(),
  payeur: payeurSchema,
  potDeVin: z.union([
    nommerNoeud(z.literal(true), { label: 'au prix dit' }),
    nommerNoeud(nommerChamps(z.strictObject({ rangee: z.string().min(1) }), { rangee: { label: 'intégrité du corrompu', texte: { regime: 'technique' } } }), { label: 'selon l’intégrité du corrompu' }),
  ]).optional(),
}).refine((p) => p.montant !== undefined || p.objets !== undefined, { path: ['montant'], message: 'Un prix a un montant, des objets, ou les deux.' })
  .refine((p) => !p.montant || !('deLEntreprise' in p.montant) || p.payeur === 'heros', { path: ['payeur'], message: 'Un montant lu sur l’Entreprise exige le payeur `heros`.' })
  .refine((p) => p.potDeVin === undefined || p.montant !== undefined, { path: ['potDeVin'], message: 'Un pot-de-vin se négocie sur un montant.' }), { ...metaDesChampsDuPrix, potDeVin: { label: 'pot-de-vin, que le Suborneur négocie' } });
/** Le prix d'un nœud `choix`. */
export type PrixDuChoix = z.output<typeof prixDuChoixSchema>;
/** Le montant d'un prix de nœud `choix`. */
export type MontantDuChoix = NonNullable<PrixDuChoix['montant']>;
/** La part lue sur l'Entreprise du payeur, ou sur son établissement de la sorte nommée. */
export type PartDeLEntreprise = z.output<typeof montantDeLEntrepriseSchema>['deLEntreprise'];
/** Un prix, lié ou non (`FormuleLiee` ⊇ `FormuleSansTirage`), à montant en sous de cuivre. */
export type Prix = Omit<PrixDuChoix, 'montant'> & { montant: Extract<MontantDuChoix, { brass: unknown }> };

const nomDOpJauge = { op: z.literal('jauge') };
export const nomDOpCargaison = { op: z.literal('cargaison') };
export const nomDOpEquipage = { op: z.literal('equipage') };
export const nomDOpPerilDeMer = { op: z.literal('perilDeMer') };
export const nomDOpMarcheDuPort = { op: z.literal('marcheDuPort') };
export const nomDOpProvisions = { op: z.literal('provisions') };
export const nomDOpDeitySkillMod = { op: z.literal('deitySkillMod') };
/** Un décalage de crans d'une qualité de Contact (op `contactEvolue`). DSLF 053 */
export const cransDeQualite = z.number().int().refine((n) => n !== 0, 'un décalage nul ne change rien');
export const nomDOpLeverLEffetDurable = { op: z.literal('leverLEffetDurable') };
export const nomDOpSkillDRBonus = { op: z.literal('skillDRBonus') };
/** Ce qu'une op `issueDeSeance` décide : les issues offertes, leur moment, le DR d'une réussite. */
export const champsDIssueDeSeance = { op: z.literal('issueDeSeance'), issues: z.array(issueDuTestSchema).min(1), moment: momentDeLUsageSchema, dr: formuleSansTirageSchema.optional() };
export const metaDIssueDeSeance = { op: { label: 'opération' }, issues: { label: 'issues au choix' }, moment: { label: 'moment' }, dr: { label: 'DR de la réussite', hint: 'Absent : +0 DR, ou ce qui manque à un Test étendu' } };
export const nomDOpRollTable = { op: z.literal('rollTable') };
export const nomDOpGrantWeapon = { op: z.literal('grantWeapon') };

/** Le nom d'un état de campagne déclaré (`narratif.etats`), et une valeur qu'il prend. */
export const etatDeCampagneSchema = z.string().min(1, 'Nommez l’état de campagne.');
export const valeurDEtatSchema = z.string();

/** Le héros que désigne un état de campagne de forme `heros` (`{ etat }`) : sélecteur de héros (`partySelectorSchema`) et
 *  tenant désigné (`tenantDesigneSchema`). */
export const herosDeLEtatSchema = nommerChamps(z.strictObject({ etat: z.string().min(1, 'Sélecteur « etat » : nommez l’état de campagne qui désigne le héros.') }), { etat: { label: "héros désigné par l’état" , texte: { regime: "technique"} } });

/** Le tenant qu'une op du monde ou une Condition de campagne désigne : une faction du catalogue, le héros d'un état de
 *  campagne de forme `heros`, la compagnie du groupe, sa faction, ou un PNJ de la scène. MSRC 40 l.180 ; #5473 */
export const tenantDesigneSchema = z.union([
  nommerNoeud(tenantDeFactionSchema, { label: 'Une faction' }),
  nommerNoeud(nommerChamps(z.strictObject({ heros: herosDeLEtatSchema }), { heros: { label: 'héros' } }), { label: 'Le héros d’un état de campagne' }),
  nommerNoeud(nommerChamps(z.strictObject({ compagnie: z.literal('groupe') }), { compagnie: { label: 'compagnie' } }), { label: 'La compagnie du groupe' }),
  nommerNoeud(nommerChamps(z.strictObject({ factionDuGroupe: z.literal(true) }), { factionDuGroupe: { label: 'faction du groupe' } }), { label: 'La faction de la compagnie du groupe' }),
  nommerNoeud(nommerChamps(z.strictObject({ pnj: ref(PERSONNAGES_DE_LA_SCENE) }), { pnj: { label: 'PNJ' } }), { label: 'Un PNJ de la scène' }),
]);
export type TenantDesigne = z.output<typeof tenantDesigneSchema>;

/** La compagnie de la partie que désigne une op du monde, refusée si la partie ne l'a pas (`refusDeLaCompagnieDeLOp`), ou
 *  que la prise d'une offre écrit (`avecLEtablissement`) : son id, forgé en partie (`forgerUnId('compagnie')`), hors de
 *  tout catalogue. #5753 */
export const compagnieDeLaPartieSchema = ref(z.string());

/** Une formule, ou l'Indice de l'instance porteuse (`INDICE_TEMPLATE`), substitué par `avecLArgument` (`engine/flowCore`). */
export const formuleOuIndice = ouReserve(formuleNommee, nommerNoeud(enumNomme({ [INDICE_TEMPLATE]: 'valeur de l’indice' }), { label: 'valeur de l’indice' }));
/** La Force d'une entrave : une formule, l'Indice de l'instance porteuse, ou `indiceOu`, son Indice s'il est écrit et sinon la formule. LDB 62 l.256 ; AA 57 l.40-42 */
export const forceDEntraveSchema = z.union([formuleOuIndice, nommerNoeud(nommerChamps(z.strictObject({ indiceOu: formuleNommee }), { indiceOu: { label: 'à défaut d’indice' } }), { label: 'indice de l’arme, ou à défaut' })]);

/** Un nombre, ou les Points de Péché du lanceur, liés à son lancer (`lierLePeche`, `engine/miscast.ts`). MDG 50 l.55 ; MDG 53 l.19 */
export const nombreOuPecheSchema = z.union([nommerNoeud(z.number().int(), { label: 'nombre' }), sinPointsSchema]);

/** La variation de l'op `jauge` : signée, ou `versZero`, contre le signe du score ; `moins` s'en retranche.
 *  MDG 50 l.55 ; MDG 53 l.26 */
const variationDeJaugeSchema = nommerChamps(z.strictObject({
  sign: z.union([...effetSigneSchema.shape.sign.options, enumNomme({ versZero: 'contre le signe du score' })]),
  dice: effetSigneSchema.shape.dice,
  moins: nombreOuPecheSchema.optional(),
}), { sign: { label: 'signe' }, dice: { label: 'dés' }, moins: { label: 'retranché' } });

/** L'op `jauge`, d'une jauge que tient `porteur`, de toute jauge sans lui. MDG 74 l.13-48 ; MDG 79 l.19-46 ; HEPG 09 l.143-150 */
export const opJaugeDe = <P extends 'personnage' | undefined = undefined>(porteur?: P) => z.union([
  marquerProduit(nommerChamps(z.strictObject({ ...nomDOpJauge, jauge: ref('jauge', undefined, porteur), delta: z.union([variante('Dés signés', variationDeJaugeSchema), formuleNommee]) }), { op: { label: "opération"  }, jauge: { label: "jauge" }, delta: { label: "variation" } }), 'opJaugeDe', 'variation'),
  marquerProduit(nommerChamps(z.strictObject({ ...nomDOpJauge, jauge: ref('jauge', undefined, porteur), score: z.number().int(), tenue: z.literal(true).optional() }), { op: { label: "opération"  }, jauge: { label: "jauge" }, score: { label: "score atteint" }, tenue: { label: "tenu le temps de la feuille" } }), 'opJaugeDe', 'score'),
  marquerProduit(nommerChamps(z.strictObject({ ...nomDOpJauge, jauge: ref('jauge', undefined, porteur), facteur: facteurDeLaJaugeSchema }).check(controleDuFacteurDeJauge), { op: { label: "opération"  }, jauge: { label: "jauge" }, facteur: { label: "facteur" , texte: { regime: "technique"} } }), 'opJaugeDe', 'facteur'),
], {
  error: (iss) => {
    const v = (iss.input ?? {}) as { delta?: unknown; facteur?: unknown; score?: unknown };
    return [v.delta, v.facteur, v.score].filter((x) => x !== undefined).length !== 1
      ? 'Jauge EXCLUSIVE : « delta » (variation tirée), « facteur » (facteur de la jauge) OU « score » (score atteint) — exactement un des trois.'
      : messageDeFormes(iss);
  },
});

/** Ce que l'op `corruptionExposure` abrite : chaque gain de Corruption lié à `align` (tout gain sans elle) appelle ce Test, dont
 *  la réussite l'annule ; `aggravee`, son échec y ajoute ses DR d'échec. HEPG 48 l.33 */
export const paradeDeCorruptionSchema = nommerChamps(z.strictObject({
  align: chaosAlignSchema.optional(),
  skill: ref('skill'),
  difficulty: difficultySchema,
  aggravee: z.literal(true).optional(),
}), { align: { label: 'Puissance du Chaos', hint: 'Vide : tout gain de Corruption' }, skill: { label: 'Compétence', texte: { regime: 'technique' } }, difficulty: { label: 'difficulté' }, aggravee: { label: 'l’échec ajoute ses DR' } });
export type ParadeDeCorruption = z.output<typeof paradeDeCorruptionSchema>;
