/** Les ops du coup, de l’arme et de la Blessure. */
import { ARG_TEMPLATE, INDICE_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { nommerChamps, variante } from '../meta';
import { z } from 'zod';
import { blessureNommeeSchema } from '../valeurs/combat';
import {
  effetDurableSchema,
  contexteDeTestSchema,
  enumNomme,
  genreDArmeSchema,
  porteeDAssautSchema,
  graviteDeFractureSchema,
} from '../valeurs/enums';
import { trappingCategorieSchema, statutSchema } from '../valeurs/recolte';
import { ouReserve, graviteDuTirageSchema, perSLSchema } from '../valeurs/plages';
import { diceSpecSchema } from '../valeurs/des';
import { difficultySchema } from '../valeurs/difficulte';
import { sizeCategorySchema } from '../valeurs/profil';
import { motCleDAttaqueSchema } from '../valeurs/durees';
import { formulaSchema, formuleSansTirageSchema } from '../valeurs/formules';
import { hitLocationSchema, metalOuGemmeSchema } from '../valeurs/armure';
import { listeSansCle } from '../liste-sans-cle';
import { marquerProduit } from '../interne/produits';
import { qualityRefSchema } from '../reference';
import { ref, refOuSpec, refs } from '../ref';
import { META_D_ECHEANCE, champsDuModExecute, modDAttributExecuteSchema, premierEviteSchema } from '../modsDuPorteur';
import { CIBLE_D_APPARTENANCE, DECLARABLE_PAR_UN_PORTEUR } from '../sousListes';
import {
  enversDuPassifDArmeSchema,
  famillesDEnginSchema,
  FAMILLES_DENGIN,
  senseSchema,
  sensPairs,
  declarerPayload,
  reserve,
  CHAMPS_D_OBJET_AU_CHOIX,
  META_D_OBJET_AU_CHOIX,
  champsRevelesSchema,
  coutDuGesteOffertSchema,
  paNonMetalliquesSchema,
} from './valeursDOp';
import { attenuationSubieSchema, testDeReperageSchema } from './tests';

/** Les ops du coup, de l’arme et de la Blessure. */
export const OPS_DU_COUP = {
  /** `saufGroupes` : elle arrête tout tir, hors de ceux des armes de ces Groupes ; sans eux, les seuls projectiles organiques. DSLF 079 l.61 */
  arrowWard: nommerChamps(z.strictObject({ op: z.literal('arrowWard'), saufGroupes: refs('weaponGroup', { min: 1 }).optional() }), { op: { label: "opération" }, saufGroupes: { label: 'tout tir, sauf ceux des Groupes', hint: 'Vide : les seuls projectiles organiques', texte: { regime: 'technique' } } }),
  /** `trait` : la garde ne vaut que contre un attaquant qui le porte. LDB 41 l.142 ; ADE II 21 l.238 */
  attackWardFM: nommerChamps(z.strictObject({ op: z.literal('attackWardFM'), difficulty: difficultySchema, trait: ref('trait').optional(), skill: ref('skill').optional() }), { skill: { label: 'Compétence testée', hint: 'Absente : la Force Mentale' }, op: { label: "opération" }, difficulty: { label: 'difficulté', neuve: 'intermediaire' }, trait: { label: 'Trait de l’attaquant' } }),
  /** Jamais plus de `n` Activités entre deux aventures, les Activités dues en sus. HEPG 20 l.24 */
  plafondDActivites: nommerChamps(z.strictObject({ op: z.literal('plafondDActivites'), n: z.number().int().min(0) }), { op: { label: 'opération' }, n: { label: 'Activités au plus', hint: 'Les Activités dues ne comptent pas', neuve: 1 } }),
  /** La part de son prix en PX qu'un achat d'Apprentissage perd : les Talents nommés, les Sorts. HEPG 19 l.23-25 */
  remiseEnPx: nommerChamps(z.strictObject({ op: z.literal('remiseEnPx'), pct: z.number().int().min(1).max(100), spells: z.literal(true).optional(), talents: refs('talent', { min: 1 }).optional() })
    .refine((o) => o.spells || o.talents, 'Nommer les Sorts, des Talents, ou les deux.'), { op: { label: 'opération' }, pct: { label: 'remise (%)', neuve: 50 }, spells: { label: 'sur les Sorts', neuve: true }, talents: { label: 'sur les Talents', texte: { regime: 'technique' } } }),
  /** L'Avantage que le porteur compte sans l'avoir gagné : face à une créature Instable (`engagedAdvantageGap`), ou, sous
   *  `attaque`, à ses Tests de cette portée (`avantageCompteAuTest`), `auProchainTour` jusqu'à la fin de son prochain Tour.
   *  ADE II 21 l.239 ; TT 11 l.358, l.418, l.438 */
  avantageCompte: nommerChamps(z.strictObject({ op: z.literal('avantageCompte'), amount: z.number(), envers: enversDuPassifDArmeSchema.optional(), attaque: porteeDAssautSchema.optional(), auProchainTour: z.literal(true).optional() })
    .refine((o) => !(o.envers && o.attaque), { path: ['envers'], message: '« envers » vise la créature Instable, « attaque » les Tests du porteur : l’un ou l’autre.' }),
  { envers: { label: "créature visée", hint: "Vide : toute créature" }, attaque: { label: 'Tests d’attaque du porteur', hint: 'Vide : face à une créature Instable' }, auProchainTour: { label: 'jusqu’à la fin de son prochain Tour', hint: 'Absent : la durée de la source' }, op: { label: "opération" }, amount: { label: 'Avantage compté en plus', neuve: 1 } }),
  /** Une Action de plus à qui la porte, au Round `round` du combat, sinon au prochain Tour de qui la reçoit (`actionDePlusOfferte`).
   *  ADE II 21 l.236 ; LDB 50 l.81. `quoi: 'mouvement'` : les `metres` que porte au moins son Mouvement (`mountMovement`). VDM 57 l.264
   *  `immediate` : une Action sans Mouvement, jouée avant que le tour avance (`BattleState.actionsImmediates`), VDM 27 l.98 ;
   *  `avantDeMourir` : à la mort du porteur, avant qu'elle se constate. VDM 57 l.264 */
  actionSupplementaire: nommerChamps(z.strictObject({ op: z.literal('actionSupplementaire'), quoi: z.literal('mouvement').optional(), metres: z.number().positive().optional(), round: z.number().int().positive().optional(), immediate: z.literal(true).optional(), avantDeMourir: z.literal(true).optional() })
    .refine((o) => (o.quoi === 'mouvement') === (o.metres !== undefined), { error: 'Un Mouvement accordé porte ses « metres », et lui seul.', path: ['metres'] })
    .refine((o) => !o.immediate || (!o.quoi && o.round === undefined), { error: 'Une Action immédiate n’attend ni Round ni Mouvement.', path: ['immediate'] })
    .refine((o) => !o.avantDeMourir || o.immediate, { error: 'L’Action d’un mourant est immédiate.', path: ['avantDeMourir'] }), { immediate: { label: 'aussitôt', hint: 'Avant que le tour avance, sans Mouvement' }, avantDeMourir: { label: 'avant de mourir' },  op: { label: "opération" }, quoi: { label: 'ce qui est accordé', hint: 'Absent : une Action' }, metres: { label: 'mètres du Mouvement' }, round: { label: 'Round du combat', hint: 'Absent : le prochain Tour du porteur', neuve: 1 } }),
  /** Les paliers d'Encombrement du porteur (`palierAtteint`) : `mod` de plus, ou jamais Surchargé (`aucun`). LDB 48 ; VDM 33 */
  paliersDeCharge: nommerChamps(z.strictObject({ op: z.literal('paliersDeCharge'), mod: z.number().int().positive().optional(), aucun: z.literal(true).optional() })
    .refine((o) => (o.mod === undefined) !== (o.aucun === undefined), { message: 'paliersDeCharge : exactement l’un de `mod` ou `aucun`.' }), { op: { label: "opération" }, mod: { label: 'paliers de plus', neuve: 1 }, aucun: { label: 'jamais Surchargé' } }),
  breakBlade: nommerChamps(z.strictObject({ op: z.literal('breakBlade') }), { op: { label: "opération" } }),
  /** LDB 41 l.170 ; CRB 066 l.175 */
  critTwice: nommerChamps(z.strictObject({ op: z.literal('critTwice'), auProchain: z.literal(true).optional() }), { op: { label: "opération" }, auProchain: { label: 'la prochaine Blessure critique seulement', hint: 'Absent : toutes, tant que dure l’effet' } }),
  /** L'objet de l'événement est détruit : l'arme adverse du Test, `magique` pour la seule arme magique, l'objet que le porteur
   *  utilise, ou le grimoire où il lisait le Sort du contrecoup (`OpsCtx.grimoire`). DPG 34 l.85, l.431 ; VDM 76 l.44 */
  detruireLObjet: nommerChamps(z.strictObject({
    op: z.literal('detruireLObjet'),
    vise: enumNomme({ armeVisee: 'l’arme employée au Test', objetUtilise: 'l’objet utilisé', grimoire: 'le grimoire où le Sort est lu' }),
    magique: z.literal(true).optional(),
  }), { op: { label: "opération" }, vise: { label: "objet détruit" }, magique: { label: "seulement s’il est magique" } }),
  /** Une Action mise à planter le bouclier qui offre le geste, face à l'adversaire visé : `actions` en tout, puis les Qualités qu'il y prend. AA 52 l.13-15 */
  planterLeBouclier: nommerChamps(z.strictObject({ op: z.literal('planterLeBouclier'), actions: z.number().int().positive(), qualities: listeSansCle(z.array(qualityRefSchema).min(1)) }), { op: { label: "opération" }, actions: { label: "Actions", neuve: 1 }, qualities: { label: "Qualités une fois planté", neuve: [{ id: '' }] } }),
  /** CRB 021 l.195 : `saisie`, l’auteur saisit au vol l’arme perdue, dans sa main libre sinon son inventaire. */
  disarm: nommerChamps(z.strictObject({ op: z.literal('disarm'), saisie: z.literal(true).optional(), localisation: hitLocationSchema.optional() }), { op: { label: "opération" }, saisie: { label: "saisie au vol par l’auteur" }, localisation: { label: 'membre visé', hint: 'Absent : celui du coup' } }),
  handGate: nommerChamps(z.strictObject({ op: z.literal('handGate'), tantQue: ref('etat'), dernierSaignement: z.literal(true).optional() }), { op: { label: "opération" }, tantQue: { label: "tant que porte", hint: "L’État dont le retrait lève le Test" }, dernierSaignement: { label: 'lié au dernier pion Hémorragique' } }),
  ignoreAnimosity: nommerChamps(z.strictObject({ op: z.literal('ignoreAnimosity'), psychTypes: refs('psychology', { min: 1 }).optional() }), { op: { label: "opération" }, psychTypes: { label: 'psychologies ignorées', hint: 'Absent : Animosité et Préjugé', texte: { regime: "technique" } } }),
  interruptFocus: nommerChamps(z.strictObject({ op: z.literal('interruptFocus'), sansContrecoup: z.literal(true).optional() }), { op: { label: "opération" }, sansContrecoup: { label: 'sans Incantation Imparfaite' } }),
  tenirEnSelle: nommerChamps(z.strictObject({ op: z.literal('tenirEnSelle') }), { op: { label: "opération" } }),
  ralentirLaCharge: nommerChamps(z.strictObject({ op: z.literal('ralentirLaCharge') }), { op: { label: "opération" } }),
  quitterLaRencontre: nommerChamps(z.strictObject({ op: z.literal('quitterLaRencontre') }), { op: { label: "opération" } }),
  /** EDOC 047 l.19 */
  prendreLaSelle: nommerChamps(z.strictObject({ op: z.literal('prendreLaSelle') }), { op: { label: "opération" } }),
  /** EDOC 043 l.45-47 */
  prendreLePiedDansLEtrier: nommerChamps(z.strictObject({ op: z.literal('prendreLePiedDansLEtrier'), auPas: z.literal(true).optional() }), { op: { label: "opération" }, auPas: { label: 'monture au pas' } }),
  /** Jouée par `applyMiscast` (`crochetDImparfaite`) sur la table de la partie (`miscastTableId`). ADE II 21 l.162 ; LDB 40 l.54 ; EDOC 103 l.78 ; TOS 27 l.19 */
  incantationImparfaite: nommerChamps(z.strictObject({ op: z.literal('incantationImparfaite'), gravite: graviteDuTirageSchema }), { op: { label: "opération" }, gravite: { label: 'gravité' } }),
  /** Le Tableau des Oups !, tiré pour l'arme en main sur le jet manqué de l'auteur (`crochetDeLOups`). HEPG 30 l.17 */
  oups: nommerChamps(z.strictObject({ op: z.literal('oups') }), { op: { label: "opération" } }),
  martyr: nommerChamps(z.strictObject({ op: z.literal('martyr'), ajoutAuBE: formulaSchema }), { op: { label: "opération" }, ajoutAuBE: { label: "ajout au Bonus d'Endurance du prêtre", texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' }, neuve: { bonusOf: 'endurance' } } }),
  /** `sol` : le terrain que laisse à sa place l'ouvrage qui tombe. Lustria 53 l.157 */
  reduceToZero: nommerChamps(z.strictObject({ op: z.literal('reduceToZero'), sol: ref('terrain').optional() }), { op: { label: "opération" }, sol: { label: 'sol que l’ouvrage laisse' } }),
  /** La première des `familles` que la coque porte, tirée parmi ses postes. MDG 70 l.111 */
  removeShipPoste: nommerChamps(z.strictObject({ op: z.literal('removeShipPoste'), familles: famillesDEnginSchema }), { op: { label: "opération" }, familles: { ...FAMILLES_DENGIN, neuve: ['canon'] } }),
  suppressPsych: nommerChamps(z.strictObject({ op: z.literal('suppressPsych') }), { op: { label: "opération" } }),

  /** Le cavalier visé quitte sa selle, à la case libre la plus proche (`dismount`). VDM 69 l.31 */
  desarconner: nommerChamps(z.strictObject({ op: z.literal('desarconner') }), { op: { label: "opération" } }),
  /** Ni le Surnombre ni l'attaque de flanc ou de dos ne modifient les attaques que reçoit le porteur. DPG 26 l.34 */
  assiseFerme: nommerChamps(z.strictObject({ op: z.literal('assiseFerme') }), { op: { label: "opération" } }),
  deathWard: nommerChamps(z.strictObject({ op: z.literal('deathWard') }), { op: { label: "opération" } }),
  /** La Disponibilité d'un article au Troc du porteur, décalée d'un cran, dans l'échelle : −1, plus courante, celle du premier
   *  article qu'il acquiert ; 1, plus rare, celle du premier bien qu'il cède (`cransDuTroc`). ADE3 34 l.47 */
  disponibiliteAuTroc: nommerChamps(z.strictObject({ op: z.literal('disponibiliteAuTroc'), crans: z.union([z.literal(-1), z.literal(1)]) }), { op: { label: "opération" }, crans: { label: 'crans de Disponibilité', hint: '−1 : un article à acquérir, plus courant ; 1 : un bien à céder, plus rare' } }),
  /** La plus forte perte de Blessures que chaque adversaire Engagé et plus fort inflige au porteur en une attaque s'ajoute au
   *  prochain coup du porteur qui le blesse (`engine/reportDesBlessures.ts`). DSLF 024 l.11 */
  reportDesBlessures: nommerChamps(z.strictObject({ op: z.literal('reportDesBlessures') }), { op: { label: "opération" } }),
  /** La prochaine Blessure critique que subit le porteur est la rangée du « 00 » de son tableau. VDM 45 l.133 */
  critiqueFatal: nommerChamps(z.strictObject({ op: z.literal('critiqueFatal') }), { op: { label: "opération" } }),
  /** La cible est tenue à `metres` du sol, chaque pose du même lancer s'ajoutant jusqu'à `max`, et tombe quand l'effet s'achève.
   *  `tantQueEtat` : la cible est relâchée quand elle n'a plus cet État ; `attireA` : au début du Round suivant, elle est tenue à tant de
   *  mètres au-dessus du lanceur, et le suit. VDM 27 l.65 */
  soulever: nommerChamps(z.strictObject({ op: z.literal('soulever'), metres: z.number().positive(), max: z.number().positive().optional(), tantQueEtat: ref('etat').optional(), attireA: z.number().positive().optional() }), { op: { label: "opération" }, metres: { label: "mètres", neuve: 2 }, max: { label: "hauteur maximale (m)" }, tantQueEtat: { label: "tant qu’elle a l’État" }, attireA: { label: "tenue au-dessus du lanceur (m)", hint: "Au début du Round suivant ; elle se déplace avec lui" } }),
  /** CRB 036 l.183 ; CRB 074 l.83 ; EDOC 104 l.183 */
  sansDefense: nommerChamps(z.strictObject({ op: z.literal('sansDefense') }), { op: { label: "opération" } }),


  attackKeyword: nommerChamps(z.strictObject({
    op: z.literal('attackKeyword'),
    keyword: motCleDAttaqueSchema,
  }), { op: { label: "opération" }, keyword: { label: "mot-clé" } }),
  crewTestMod: nommerChamps(z.strictObject({
    op: z.literal('crewTestMod'),
    mod: z.number(),
  }), { op: { label: "opération" }, mod: { label: "modificateur", neuve: 10 } }),
  /** Une pièce perd 1 PA, ou tous ses PA (`entiere`, CCF 06 l.21) : du cuir porté, à la Localisation dite ou que choisit l'auteur, ou l'objet nommé, l'exemplaire
   *  porteur de l'effet même rangé. `epargne` : l'effet durable de l'exemplaire qui se lève à la place. `localisation: 'toutes'` : un Point d'Armure à chaque
   *  Localisation, dans la matière dite ; `moitie` : la moitié, arrondie au supérieur, y reste aux pièces de `bypass`. LDB 47 l.236 ; TOS 20 l.9 ; VDM 69 l.269 ; MDG 34 l.13 */
  damageArmour: nommerChamps(z.strictObject({
    op: z.literal('damageArmour'),
    matiere: z.literal('cuir').optional(),
    /** Les PA portés que l'op détruit, chacun tiré au dé parmi ceux qui restent. HEPG 42 l.35 */
    auHasard: formulaSchema.optional(),
    /** Les pièces de cette sorte à la Localisation touchée, détruites, ou réduites partout (`moitie`). TOS 28 l.57 ; MDG 34 l.13 */
    bypass: enumNomme({ metal: 'le métal', nonMagic: 'le non-magique' }).optional(),
    localisation: z.union([hitLocationSchema, enumNomme({ toutes: 'toutes' })]).optional(),
    atHitLocation: z.literal(true).optional(), moitie: z.literal(true).optional(),
    objet: ref('trapping').optional(),
    epargne: effetDurableSchema.optional(),
    entiere: z.literal(true).optional(),
  }).superRefine((o, ctx) => {
    const vises = [o.matiere, o.localisation, o.atHitLocation, o.objet, o.auHasard, o.bypass].filter((v) => v !== undefined).length;
    if (vises !== (o.localisation && (o.matiere || o.moitie) ? 2 : 1) || (o.localisation === 'toutes' && vises === 1) || (o.moitie && (!o.bypass || o.localisation !== 'toutes'))) ctx.addIssue({ code: 'custom', path: ['matiere'], message: 'damageArmour vise une matière (`matiere`), une Localisation (`localisation`), celle de la touche (`atHitLocation`), l’objet porté (`objet`), des Points d’Armure au hasard (`auHasard`) ou les pièces d’une sorte à la Localisation touchée (`bypass`) : exactement l’un d’eux, ou une matière à une Localisation ou à toutes, ou la moitié des pièces d’une sorte (`moitie`) à toutes.' });
    if (o.epargne !== undefined && o.objet === undefined) ctx.addIssue({ code: 'custom', path: ['epargne'], message: 'Seul un objet désigné (`objet`) porte l’effet durable qui l’épargne.' });
    if (o.entiere && o.objet === undefined) ctx.addIssue({ code: 'custom', path: ['entiere'], message: 'Seul un objet désigné (`objet`) perd tous ses Points d’Armure.' });
  }), { op: { label: "opération" }, matiere: { label: "matière", neuve: 'cuir' }, bypass: { label: "armure touchée, détruite" }, auHasard: { label: "PA détruits au hasard", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, localisation: { label: "localisation" }, atHitLocation: { label: "à la localisation touchée" }, moitie: { label: "la moitié des Points d’Armure" }, objet: { label: "objet porté" }, epargne: { label: "épargné par", hint: "L’effet durable de l’objet qui se lève à la place du Point d’Armure" }, entiere: { label: "tous ses Points d’Armure" } }),
  endTransform: nommerChamps(z.strictObject({
    op: z.literal('endTransform'),
    tag: z.string(),
  }), { op: { label: "opération" }, tag: { label: "marqueur de transformation", texte: { regime: "technique" }, neuve: 'forme' } }),
  ignoreStatePenalties: nommerChamps(z.strictObject({
    op: z.literal('ignoreStatePenalties'),
    count: z.number().optional(),
    /** ADE II 21 l.224 */
    etats: refs('etat', { min: 1 }).optional(),
    enCombat: z.literal(true).optional(),
    /** RM 48 l.167 */
    saufMagiques: z.literal(true).optional(),
    /** Tout malus aux Tests d'Intelligence, de Force Mentale et de Sociabilité, de toute source (`malusTu`). LDB 48 l.327 */
    pensees: z.literal(true).optional(),
    /** Tous les effets des États et des Maladies, et non les seules pénalités des États. TT 11 l.310 */
    toutEffet: z.literal(true).optional(),
    /** Les Tests où ces États sont ignorés, d'une Compétence ou d'un contexte ; absents : partout. HEPG 46 l.72 ; VDM 55 l.23 */
    skills: listeSansCle(z.array(refOuSpec('skill')).min(1)).optional(),
    contexte: contexteDeTestSchema.optional(),
    /** Les jauges dont les paliers sont ignorés. HEPG 47 l.75 */
    jauges: refs('jauge', { min: 1 }).optional(),
  }).refine((o) => !o.saufMagiques || o.etats !== undefined, { path: ['saufMagiques'], message: 'Seuls des États nommés (`etats`) se comptent sans leurs pions magiques.' })
    .refine((o) => !o.pensees || (o.etats === undefined && o.count === undefined), { path: ['pensees'], message: 'Les malus de l’esprit se taisent tous : ni `etats` ni `count`.' })
    .refine((o) => !o.toutEffet || (o.count === undefined && !o.etats && !o.enCombat), { path: ['toutEffet'], message: 'Ignorer tout effet vaut pour tous les États, à tout moment.' })
    .refine((o) => (!o.skills && !o.contexte) || !!o.etats, { path: ['etats'], message: 'un Test visé nomme les États qu’il ignore' })
    .refine((o) => !o.jauges || Object.keys(o).length === 2, { path: ['jauges'], message: 'les jauges ignorées se disent seules' }), { op: { label: "opération" }, toutEffet: { label: 'tout effet des États et des Maladies', hint: 'Absent : les seules pénalités des États' }, count: { label: "nombre d’États" }, etats: { label: 'États ignorés', texte: { regime: 'technique' } }, enCombat: { label: 'pendant un combat seulement' }, saufMagiques: { label: 'sauf ceux de la magie' }, pensees: { label: 'tout malus de l’esprit' }, skills: { label: 'aux Tests de', texte: { regime: 'technique' } }, contexte: { label: 'aux Tests' }, jauges: { label: 'jauges ignorées', texte: { regime: 'technique' } } }),
  senseLoss: nommerChamps(z.strictObject({
    op: z.literal('senseLoss'),
    sense: senseSchema,
    /** Le sens entier, et non l'un de ses deux organes. CRB 038 l.264-268 ; TOS 21 l.23 */
    entier: z.literal(true).optional(),
  }).refine((o) => o.entier || o.sense in sensPairs, { path: ['entier'], message: 'Un sens sans organe pair se perd en entier.' }), { op: { label: "opération" }, sense: { label: "sens" }, entier: { label: 'en entier' } }),
  statusMod: nommerChamps(z.strictObject({
    op: z.literal('statusMod'),
    amount: formuleSansTirageSchema,
    parDR: perSLSchema.optional(),
    /** Le Statut ne change que devant l'un de ces groupes. DPG 19 l.101 */
    groupes: refs('groupe', { min: 1, sousListe: DECLARABLE_PAR_UN_PORTEUR }).optional(),
    plancher: statutSchema.optional(),
    durationDays: formulaSchema.optional(),
    /** Le héros visé et le sens, relever ou rabaisser, se choisissent à la composition de l'Activité, qui les écrit
     *  (`flowDeLActivite`). DSLF 040 l.37 */
    aComposer: z.literal(true).optional(),
    ...champsDuModExecute,
  }).refine((o) => o.durationDays == null || o.pourLaProchaineAventure !== 'jusquALaFin', { path: ['durationDays'], message: 'Une seule durée pour le modificateur de Standing.' }), {
    op: { label: 'opération' }, amount: { label: 'Standing (±)', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' }, neuve: 1 }, parDR: { label: 'par DR' },
    groupes: { label: 'devant', hint: 'Absent : devant tous. Devant un groupe seulement, les Revenus et les gages n’en tiennent pas compte', texte: { regime: 'technique' } },
    plancher: { label: 'Statut au moins égal à' },
    durationDays: { label: 'durée en jours', texte: { regime: 'technique', usage: 'formule mécanique résolue par la grammaire' } },
    pourLaProchaineAventure: { label: 'pour la prochaine aventure' }, aComposer: { label: 'héros et sens au choix' },
  }),

  attrMod: modDAttributExecuteSchema,
  /** Passif d'une arme, ou, sous `subi`, de qui est frappé : les touches que lui porte un membre de ces Groupes, au jet
   *  d'attaque que `mod` et `equals` retiennent (`critiqueSubi`). LDB 62 l.246 ; TT 11 l.200 */
  critOnRoll: nommerChamps(z.strictObject({
    op: z.literal('critOnRoll'),
    mod: z.number(),
    equals: z.number(),
    subi: refs('groupe', { min: 1 }).optional(),
  }), { subi: { label: "aux coups que lui portent", hint: "Absent : aux coups de l’arme", texte: { regime: "technique" } }, op: { label: "opération" }, mod: { label: "diviseur du jet", neuve: 10 }, equals: { label: "reste attendu" } }),
  cureCriticalWound: nommerChamps(z.strictObject({
    op: z.literal('cureCriticalWound'),
    count: z.number().optional(),
    countParDR: perSLSchema.optional(),
    /** Membres perdus et États compris, hors celles du feu. LDB 85 l.292-298 ; CRB 115 l.202 */
    regeneration: z.literal(true).optional(),
    /** Ses seules séquelles de cette fiche. PDTC 27 l.234 */
    sequelle: ref('trauma').optional(),
    /** Opère d'abord les plaies qui attendent la Chirurgie. LDB 18 l.237 ; MyEdO/game#5215 */
    chirurgie: z.literal(true).optional(),
    /** Pose une prothèse, à laquelle il est rompu, au premier membre perdu qui en est privé. LDB 73 l.7-23 ; MyEdO/game#5215 */
    prothese: z.literal(true).optional(),
  }), { op: { label: "opération" }, chirurgie: { label: "chirurgie", hint: 'Opère d’abord les plaies qui attendent la Chirurgie' }, prothese: { label: "prothèse", hint: 'Pose une prothèse au premier membre perdu qui en est privé' }, sequelle: { label: "la seule séquelle" }, count: { label: "nombre de Blessures critiques", neuve: 1 }, countParDR: { label: "nombre par DR" }, regeneration: { label: "régénération", hint: 'Rend les membres perdus et ôte les États de la Blessure critique, sauf si le feu l’a causée' } }),
  /** Ce qu'un Sort change à un ouvrage d'Artisanat en cours du porteur (`ouvrageAAmeliorer`), un ouvrage `sur` non magique ou
   *  magique, un Sort par ouvrage ; `rouvre` : un autre Sort s'y ajoute, à celui qui en a reçu un. HEPG 45 l.87-215 */
  ouvrageEnCours: marquerProduit(nommerChamps(z.strictObject({
    op: z.literal('ouvrageEnCours'),
    sur: enumNomme({ ordinaire: 'un ouvrage non magique', magique: 'un ouvrage magique' }).optional(),
    categories: listeSansCle(z.array(trappingCategorieSchema).min(1)).optional(),
    qualities: refs('quality', { min: 1 }).optional(),
    drDivise: z.number().int().min(2).optional(),
    enc: z.number().int().optional(),
    sansAleas: z.literal(true).optional(),
    rouvre: z.literal(true).optional(),
  }).refine((o) => !o.rouvre || Object.keys(o).length === 2, { path: ['rouvre'], message: '« rouvre » laisse un autre Sort agir sur l’ouvrage : seul dans son op.' })
    .refine((o) => !!o.rouvre === (o.sur === undefined), { path: ['sur'], message: 'nommez l’ouvrage que vise l’op (« sur »), ou « rouvre ».' }), {
    op: { label: "opération" }, sur: { label: "visant" }, categories: { label: "catégories d’objet" }, qualities: { label: "qualités gagnées", texte: { regime: "technique" } }, drDivise: { label: "DR exigés divisés par" }, enc: { label: "Encombrement (±)" }, sansAleas: { label: "ni Défaut, ni Particularité, ni Malédiction" }, rouvre: { label: "un autre Sort s’y ajoute", neuve: true },
  }), 'declarationsDOpsRecursives', 'ouvrageEnCours'),
  /** RM 48 l.35 */
  abregerLaFracture: nommerChamps(z.strictObject({
    op: z.literal('abregerLaFracture'),
    dice: diceSpecSchema,
    diceParDR: perSLSchema.optional(),
  }), { op: { label: "opération" }, dice: { label: "dés de jours", neuve: { n: 1, sides: 10 } }, diceParDR: { label: "dés par DR" } }),
  /** Une fracture à la Localisation touchée, sans Blessure critique. RM 48 l.273 */
  fracturer: nommerChamps(z.strictObject({
    op: z.literal('fracturer'),
    gravite: graviteDeFractureSchema,
  }), { op: { label: "opération" }, gravite: { label: "gravité" } }),
  /** Les Sorts permanents et les Prières que la cible porte. `domaines` : les seuls Sorts lancés
   *  dans l'un de ces Domaines, et ceux du Chaos sous `chaos`. `essai` : l'auteur tente la dissipation de chacun, hors Action.
   *  `sort` : celui que la cible a lancé, qu'elle congédie avec ses invoqués ; `service` : la cible, seule créature que son Sort perd. VDM 12 l.299, l.364 ;
   *  RM 48 l.49-51 ; HEPG 42 l.93, l.95, l.151 ; VDM 10 l.196 */
  dissiper: nommerChamps(z.strictObject({
    op: z.literal('dissiper'),
    spells: enumNomme({ tous: 'tous', hostiles: 'ceux qui lui nuisent' }).optional(),
    prieres: z.literal(true).optional(),
    domains: refs('domain', { min: 1 }).optional(),
    chaos: z.literal(true).optional(),
    essai: z.literal(true).optional(),
    spell: ref('spell').optional(),
    service: z.literal(true).optional(),
  }).refine((o) => o.spells || !(o.domains || o.chaos || o.essai), { path: ['spells'], message: '« domains », « chaos » et « essai » précisent les « spells » dissipés.' })
    .refine((o) => o.spells || o.prieres || o.spell || o.service, { message: 'une dissipation nomme ce qu’elle ôte : « spells », « prieres », « spell » ou « service ».' }),
  { op: { label: "opération" }, spells: { label: 'Sorts', neuve: 'tous' }, prieres: { label: 'Bénédictions et Miracles' }, domains: { label: 'Domaines des Sorts', texte: { regime: "technique" } }, chaos: { label: 'Sorts du Chaos' }, essai: { label: 'par une tentative gratuite de l’auteur' }, service: { label: 'la cible invoquée s’en va' }, spell: { label: 'Sort que la cible a lancé', hint: 'Il prend fin avec ce qu’il a posé et les créatures qu’il a invoquées', texte: { regime: 'technique' } } }),
  /** `severite` : ce que le jet du Tableau des Critiques ajoute, ou le prix en CO de l'objet que la composition de l'Activité
   *  a choisi (`giveTrapping.aComposer`), figé par `flowDeLActivite`. `entree` : la Blessure que la règle nomme, sans jet.
   *  CRB 037 l.45 ; AA 85 l.58 ; ZI 47 l.55 ; AA 83 l.87 */
  blessureCritique: nommerChamps(z.strictObject({
    op: z.literal('blessureCritique'),
    lieu: enumNomme({ jambe: 'à la jambe', membre: 'à un bras ou une jambe', corps: 'au corps', tete: 'à la tête', aleatoire: 'à une Localisation aléatoire' }),
    /** La Blessure ne brise aucun os. PDTC 27 l.113 */
    sansFracture: z.literal(true).optional(),
    severite: z.union([z.number().int(), enumNomme({ prixDeLObjet: 'le prix de l’objet composé, en couronnes d’or' })]).optional(),
    entree: blessureNommeeSchema.optional(),
    /** Le porteur la croit subie le temps du Sort : ni Blessures, ni ces États, ni séquelle. RM 48 l.403-405 */
    illusoire: nommerChamps(z.strictObject({ sauf: listeSansCle(z.array(ref('etat')).min(1)), mortelle: ref('etat') }), { sauf: { label: "États que l’illusion ne donne pas", texte: { regime: "technique" } }, mortelle: { label: "État d’une Blessure mortelle", texte: { regime: "technique" } } }).optional(),
  }).refine((o) => !o.entree || (o.lieu === 'jambe' && o.severite === undefined), { path: ['entree'], message: 'Une Blessure nommée touche la jambe, sans jet.' }), { op: { label: "opération" }, lieu: { label: "Localisation" }, sansFracture: { label: "sans os brisé" }, severite: { label: "modificateur du Tableau des Critiques" }, entree: { label: "Blessure nommée", hint: "Absente : tirée au Tableau des Critiques" }, illusoire: { label: "illusoire" } }),
  cureDisease: nommerChamps(z.strictObject({
    op: z.literal('cureDisease'),
    count: z.number().optional(),
    countParDR: perSLSchema.optional(),
    disease: ref('maladie').optional(),
    saufMagiques: z.literal(true).optional(),
  }), { op: { label: "opération" }, count: { label: "nombre de maladies", neuve: 1 }, countParDR: { label: "nombre par DR" }, disease: { label: "maladie", texte: { regime: "technique"} }, saufMagiques: { label: "contractées naturellement" } }),
  /** Ceux qui frappent, leur riposte et ce que la frappe a de particulier sont réservés aux effets d'une manœuvre ou d'un Sort, dont
   *  la file (`poursuivreLesFrappes`, `noyau/combat/gratuites.ts`) les joue. #7491 */
  grantFreeAttack: declarerPayload({
    op: z.literal('grantFreeAttack'),
    weapon: z.union([
      variante('Arme portée', enumNomme({ held: 'arme tenue', mainHand: 'arme de la main principale', autreMain: 'arme de l’autre main', traitArme: 'arme du Trait Arme' })),
      variante('Arme du catalogue', nommerChamps(z.strictObject({ objet: ref('trapping') }), { objet: { label: 'arme' } })),
      variante('Choc du véhicule', enumNomme({ choc: 'le véhicule de l’auteur, au DR net de son Test' })),
    ]),
    when: enumNomme({ available: 'proposée', immediate: 'immédiate' }),
    coutEnAvantage: z.number().optional(),
    /** DPG 21 l.99 */
    coutEnChance: z.number().int().min(1).optional(),
    /** Au prix du Mouvement du tour, encore entier. LDB 10 l.78 */
    coutEnMouvement: z.literal(true).optional(),
    /** Une seule par Round, quel que soit le niveau de ce qui l'accorde. LDB 10 l.78 */
    uneFoisParRound: z.literal(true).optional(),
    perChargerOncePerRound: z.boolean().optional(),
    /** La cible est le plus proche membre du Groupe, ami compris, que le frappeur rejoint. TOS 21 l.25 */
    versLePlusProche: ref('groupe').optional(),
    frappeurs: reserve(enumNomme({ aBord: 'ceux qui servent le véhicule de l’auteur', attelage: 'les bêtes qui tirent le véhicule de l’auteur' }).optional()),
    sansAction: reserve(z.literal(true).optional()),
    contre: reserve(enumNomme({ sonBord: 'le véhicule de l’auteur ou l’un de ceux qui le servent' }).optional()),
    bonusDegats: reserve(formuleSansTirageSchema.optional()),
    enCharge: reserve(z.literal(true).optional()),
    surLeJetDeLAuteur: reserve(z.literal(true).optional()),
    /** Une attaque contre chacun de ceux que `m` mètres séparent du frappeur, amis compris. TOS 28 l.73 */
    aLaRonde: reserve(z.number().min(0).optional()),
    /** Sur la Caractéristique seule, sans Compétence, Trait ni Talent. TOS 28 l.73 */
    nue: reserve(z.literal(true).optional()),
    qualities: reserve(refs('quality', { min: 1 }).optional()),
    label: z.string().optional(),
  }, {
    op: { label: "opération" },
    weapon: { label: "arme" },
    when: { label: "moment", neuve: 'immediate' },
    coutEnAvantage: { label: "coût en Avantage" },
    coutEnChance: { label: "coût en Points de Chance" },
    coutEnMouvement: { label: "au prix du Mouvement" },
    uneFoisParRound: { label: "une fois par Round" },
    perChargerOncePerRound: { label: "une fois par chargeur et par Round" },
    versLePlusProche: { label: "vers le plus proche" },
    frappeurs: { label: "frappeurs" },
    sansAction: { label: "prend l’Action, à qui n’a pas agi ce Round" },
    contre: { label: "contre" },
    bonusDegats: { label: "Dégâts en plus", texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } },
    enCharge: { label: "comme en Charge" },
    surLeJetDeLAuteur: { label: "sur le jet de l’auteur" },
    aLaRonde: { label: "contre chacun à la ronde (m)" },
    nue: { label: "à la Caractéristique nue", hint: "Sans Compétence, Trait ni Talent" },
    qualities: { label: "Qualités en plus", texte: { regime: "technique" } },
    label: { label: "libellé", texte: { regime: "designation" } },
  }),
  mitigateIncoming: attenuationSubieSchema,
  /** Un Sort hostile qui vise le porteur échoue sur 1d100 inférieur ou égal à `chance`. ADE II 21 l.477 */
  echecDuSortHostile: nommerChamps(z.strictObject({
    op: z.literal('echecDuSortHostile'),
    chance: z.int().min(1).max(99),
  }), { op: { label: "opération" }, chance: { label: "chance sur 100" } }),
  /** L'objet se brise à la place de la pièce d'armure portée qui allait être endommagée. ADE II 21 l.478 */
  briseALaPlaceDeLArmure: nommerChamps(z.strictObject({ op: z.literal('briseALaPlaceDeLArmure') }), { op: { label: "opération" } }),
  /** L'objet veille : un Test de sa Compétence `skill`, à `valeur`, contre qui se faufile, et l'alerte qu'il donne empêche
   *  la Surprise de son camp ; il ne voit que les créatures vivantes de Taille `tailleMin` ou plus. Sans Test, projetée par une
   *  aura ou une zone, elle signale quiconque y entre, et dit combien ils sont (`nombre`), ou le seul `metalOuGemme` qu'elle cherche
   *  (`signalerLesMatieres`). ADE II 21 l.498 ; DPG 34 l.271, l.289, l.295 ; HEPG 37 l.45 */
  sentinelle: nommerChamps(z.strictObject({
    op: z.literal('sentinelle'),
    skill: ref('skill').optional(),
    value: z.number().int().min(1).optional(),
    tailleMin: sizeCategorySchema,
    bruyante: z.literal(true).optional(),
    denombre: z.literal(true).optional(),
    metalOuGemme: ouReserve(metalOuGemmeSchema, ARG_TEMPLATE).optional(),
  }).refine((o) => (o.skill === undefined) === (o.value === undefined), { message: '`skill` et `valeur` font ensemble le Test de veille', path: ['value'] })
    .refine((o) => !(o.bruyante || o.denombre || o.metalOuGemme) || !o.skill, { message: '`bruyante`, `nombre`, `metalOuGemme` : la veille sans Test, elle seule', path: ['skill'] }), { op: { label: "opération" }, bruyante: { label: 'à grand bruit' }, denombre: { label: 'dit combien ils sont' }, metalOuGemme: { label: 'métal ou gemme cherché', hint: 'Signale la matière, non qui la porte', texte: { regime: 'technique' } }, skill: { label: "Compétence de veille", hint: 'Absente : aucun Test', neuve: { id: '' } }, value: { label: "valeur", neuve: 50 }, tailleMin: { label: "Taille vue, au moins", neuve: 'petite' } }),
  /** L'occupant de l'objet tente de prendre la main : un Test de sa Compétence `skill`, à `valeur` ; réussi, il l'a pendant `heures`,
   *  pour `sorts` Sorts au plus (`ItemInstance.emprise`, `noyau/combat/occupant.ts`). ADE II 21 l.177 */
  empriseDeLOccupant: nommerChamps(z.strictObject({
    op: z.literal('empriseDeLOccupant'),
    skill: ref('skill'),
    value: z.number().int().min(1),
    difficulty: difficultySchema,
    heures: z.number().int().min(1),
    spells: z.number().int().min(1),
    bruit: z.string(),
  }), { op: { label: "opération" }, skill: { label: "Compétence de l’occupant" }, value: { label: "valeur" }, difficulty: { label: "difficulté" }, heures: { label: "durée en heures" }, spells: { label: "Sorts qu’il peut essayer" }, bruit: { label: "bruit entendu", texte: { regime: "designation" } } }),
  /** L'occupant qui a la main essaie, à la `valeur` de sa Force Mentale, le premier Sort de `parmi` qui a une cible. ADE II 21 l.177 */
  sortDeLOccupant: nommerChamps(z.strictObject({
    op: z.literal('sortDeLOccupant'),
    value: z.number().int().min(1),
    parmi: listeSansCle(z.array(nommerChamps(z.strictObject({
      spell: ref('spell'),
      target: enumNomme({ adversaire: 'un adversaire du porteur', adversaireBlesse: 'un adversaire blessé du porteur' }),
    }), { spell: { label: "Sort" }, target: { label: "cible" } })).min(1)),
  }), { op: { label: "opération" }, value: { label: "Force Mentale de l’occupant", neuve: 50 }, parmi: { label: "Sorts, par préférence", neuve: [{ spell: { id: '' }, target: 'adversaire' }] } }),
  /** Le porteur est immunisé à ces Traits Psychologiques : ceux du groupe que nomme la spécialisation de son Talent, d’où
   *  qu’ils viennent sans spécialisation ; ceux qu’inspire le `groupe` nommé. ADE II 21 l.482 ; CRB 021 l.258 ; ZI 49 l.53 */
  immunitePsy: nommerChamps(z.strictObject({
    op: z.literal('immunitePsy'),
    psychTypes: refs('psychology', { min: 1 }),
    groupe: ref('groupe').optional(),
  }), { op: { label: "opération" }, psychTypes: { label: "Traits Psychologiques", texte: { regime: "technique" }, neuve: [''] }, groupe: { label: "Groupe qui les inspire" } }),
  /** ZI 49 l.71 ; `creatures` absent, à tous (VDM 69 l.37) ; `saufTalent` : qui possède ce Talent l'ignore. VDM 69 l.37 */
  peurInspiree: nommerChamps(z.strictObject({
    op: z.literal('peurInspiree'),
    indice: z.number().int().positive(),
    creatures: refs('creature', { min: 1 }).optional(),
    /** LDB 43 l.129 */
    groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    saufTalent: refOuSpec('talent').optional(),
    /** CRB 067 l.69 */
    malgreLImmunite: z.literal(true).optional(),
  }), { op: { label: "opération" }, malgreLImmunite: { label: 'même qui y est immunisé' }, indice: { label: "Indice" }, creatures: { label: "Créatures effrayées", hint: 'Une d’elles, ou une créature de leur genre ; sans créature ni Groupe : toutes', texte: { regime: 'technique' }, neuve: [''] }, groupes: { label: "Groupes effrayés", texte: { regime: 'technique' } }, saufTalent: { label: "sauf le Talent" } }),
  /** L'Initiative de combat du porteur change de `amount` quand un adversaire du `groupe` est du combat (`initiativeEnCombat`).
   *  SHP 06 l.23 */
  initiativeContre: nommerChamps(z.strictObject({ op: z.literal('initiativeContre'), groupe: ref('groupe'), amount: z.number() }), { op: { label: "opération" }, groupe: { label: "groupe de l’adversaire", texte: { regime: "technique" } }, amount: { label: "quantité", neuve: 10 } }),
  /** ZI 49 l.81 */
  tailleEnForceOpposee: nommerChamps(z.strictObject({
    op: z.literal('tailleEnForceOpposee'),
    crans: z.number().int().refine((n) => n !== 0, 'au moins un cran'),
  }), { op: { label: "opération" }, crans: { label: "catégories de Taille", neuve: 1 } }),
  premierEvite: premierEviteSchema,
  /** Lu par `effetDuVentSur` (`noyau/conseilDeBord.ts`). MDG 53 l.82 ; MDG 11 l.76 ; LDB 42 l.60 */
  vent: nommerChamps(z.strictObject({
    op: z.literal('vent'),
    force: ref('forceDeVent').optional(),
    cran: z.number().int().refine((n) => n !== 0, 'au moins un cran').optional(),
    favorable: z.literal(true).optional(),
  }).refine((v) => v.force !== undefined || v.cran !== undefined || v.favorable !== undefined, { message: 'vent VIDE : nommer « force », « cran » ou « favorable ».' }), { op: { label: "opération" }, force: { label: "force imposée" }, cran: { label: "crans de force", neuve: 1 }, favorable: { label: "jamais contraire" } }),
  /** Lu par `apercoit` (`engine/perception.ts`) ; d'un objet de la cible (`objet`, que retient `cibleObjet`), par qui prend ses biens (`objetsAPrix`).
   *  LDB 48 l.623-635 ; VDM 75 l.447 ; LDB 42 l.201 */
  inapercu: nommerChamps(z.strictObject({
    op: z.literal('inapercu'),
    forme: enumNomme({ invisible: 'Invisible', /** CRB 027 l.31 */ tapi: 'Caché', leurre: 'Pris pour autre chose', ordinaire: 'Ordinaire aux sens magiques', sansTache: 'Sans cicatrice, difformité ni mutation visibles', secret: 'Sans rien livrer de ses pensées' }),
    groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    /** Ceux qu'il ne trompe pas : ces Groupes, ces Traits. CRB 072 l.37 */
    saufGroupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    saufTraits: refs('trait', { min: 1 }).optional(),
    reperage: testDeReperageSchema.optional(),
    /** Embusqué, seuls les porteurs de ce Talent peuvent le repérer. ADE3 71 l.83 */
    embusqueSaufTalent: ref('talent').optional(),
    durationHours: formulaSchema.optional(),
    ...CHAMPS_D_OBJET_AU_CHOIX,
  }).refine((o) => !(o.cibleObjet || o.objet) || (o.forme === 'invisible' && !o.reperage && !o.groupes && !o.saufGroupes && !o.saufTraits && !o.embusqueSaufTalent), { path: ['cibleObjet'], message: 'Un objet inaperçu est « invisible », sans Test qui le repère.' }), {
    op: { label: "opération" }, forme: { label: "forme" }, groupes: { label: "aux yeux de ces Groupes", texte: { regime: 'technique' } }, saufGroupes: { label: "sauf aux yeux de ces Groupes", texte: { regime: 'technique' } }, saufTraits: { label: "sauf aux yeux des porteurs de ces Traits", texte: { regime: 'technique' } }, reperage: { label: "Test qui le repère" }, embusqueSaufTalent: { label: "embusqué, sauf aux yeux des porteurs de ce Talent" }, durationHours: { label: 'durée en heures', texte: { regime: "technique", usage: "formule mécanique résolue par la grammaire" } }, ...META_D_OBJET_AU_CHOIX, cibleObjet: { label: 'un objet de la cible', hint: 'Vide : la cible elle-même' },
  }),
  /** Lu par `apercoit` et `vapeursPercees` (`engine/perception.ts`). VDM 27 l.185 ; VDM 51 l.21-34 ; MDG 29 l.130 ; DPG 34 l.183 */
  percer: nommerChamps(z.strictObject({
    op: z.literal('percer'),
    quoi: listeSansCle(z.array(enumNomme({ invisible: 'les corps invisibles', illusion: 'les illusions', fumee: 'le brouillard, la brume et la fumée', vapeurMagique: 'toute vapeur, magique comprise', tenebres: 'l’obscurité magique' })).min(1)),
    groupes: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }).optional(),
    /** Les porteurs de ces Traits, avec ceux de `groupes`. CRB 072 l.37 */
    traits: refs('trait', { min: 1 }).optional(),
    test: testDeReperageSchema.optional(),
  }), { op: { label: "opération" }, quoi: { label: "voit à travers", neuve: ['invisible'] }, groupes: { label: "seulement ces Groupes", texte: { regime: 'technique' } }, traits: { label: "seulement les porteurs de ces Traits", texte: { regime: 'technique' } }, test: { label: "au prix d’un Test" } }),
  /** Le geste d'inspecter un être en vue par les sens magiques, lu par `gestesDuSensDeLaMagie` (`engine/gesteOffert.ts`) : `test` réussi, le premier
   *  de `champs` se dit, les suivants dès `seuil` DR ; un seul essai par être et par heure. LDB 46 l.5-15 ; LDB 10 l.913-919 ; ISS 14 l.43 */
  sensDeLaMagie: nommerChamps(z.strictObject({
    op: z.literal('sensDeLaMagie'),
    champs: listeSansCle(z.array(champsRevelesSchema).min(1)),
    ventsDeMagie: refs('domain', { min: 1 }).optional(),
    test: testDeReperageSchema,
    seuil: z.number().int().positive().optional(),
    cout: coutDuGesteOffertSchema.optional(),
  }).refine((o) => (o.seuil !== undefined) === (o.champs.length > 1), { path: ['seuil'], message: 'sensDeLaMagie : `seuil` est le DR qui dit les champs après le premier.' }), {
    op: { label: "opération" }, champs: { label: "ce qui s’en dit", neuve: ['magie'] }, ventsDeMagie: { label: "ces Vents seulement", texte: { regime: 'technique' } }, test: { label: "Test", neuve: { characteristic: 'initiative', difficulty: 'intermediaire' } },
    seuil: { label: "DR qui dit la suite" }, cout: { label: "part du tour", hint: "Vide : l’Action" },
  }),
  /** Lu par `yeuxDe` et, pour la zone du Sort, par `zonesVues` (`noyau/visionState.ts`). VDM 69 l.285-295 ; LDB 42 l.148-155, l.215-226 ; HEPG 45 l.149-155 */
  regardDepuis: nommerChamps(z.strictObject({
    op: z.literal('regardDepuis'),
    corps: enumNomme({ lanceur: 'le lanceur', invocation: 'ce que le sort a invoqué', cibles: 'ceux que le sort atteint', zone: 'la zone du sort', alentour: 'ce qui l’entoure' }),
    metres: z.number().positive().optional(),
    exclusif: z.literal(true).optional(),
    viser: z.literal(true).optional(),
    durationRounds: formulaSchema.optional(),
  }).refine((o) => !o.viser || o.corps === 'zone', { path: ['viser'], message: '« viser » ouvre aux Sorts la zone du sort : écrire « corps: zone ».' })
    .refine((o) => (o.metres !== undefined) === (o.corps === 'alentour'), { path: ['metres'], message: '« metres » est la distance du regard porté alentour.' }), { op: { label: "opération" }, corps: { label: "par les yeux de" }, exclusif: { label: "et plus par les siens" }, metres: { label: 'à cette distance (m)' }, viser: { label: 'ses Sorts y visent', hint: 'Sans Ligne de Vue, dans la zone du sort' }, durationRounds: META_D_ECHEANCE.durationRounds }),
  /** Lu par `tempsSuspendu` (`engine/suspension.ts`). LDB 42 l.94 ; ADE3 47 l.57 */
  tempsSuspendu: nommerChamps(z.strictObject({ op: z.literal('tempsSuspendu') }), { op: { label: "opération" } }),
  /** VDM 51 l.21-34 */
  revele: nommerChamps(z.strictObject({ op: z.literal('revele') }), { op: { label: "opération" } }),
  teamCommander: nommerChamps(z.strictObject({
    op: z.literal('teamCommander'),
    commanderId: z.string(),
  }), { op: { label: "opération" }, commanderId: { label: "identifiant du commandant", texte: { regime: "technique" } } }),
  /** L'arme oppose le Corps à corps à tout tir en Ligne de Vue, armes sans opposition comprises (`pareToutTir`,
   *  `engine/qualities/dispatch.ts`). HEPG 30 l.51 */
  parerLesTirs: nommerChamps(z.strictObject({ op: z.literal('parerLesTirs') }), { op: { label: "opération" } }),
  /** Les Blessures que l'arme inflige se comptent `facteur` fois, puis `plus` s'y ajoute si le coup blesse. ADE II 21 l.243 ;
   *  LSS 09 l.45 */
  multiplieLesBlessures: nommerChamps(z.strictObject({
    op: z.literal('multiplieLesBlessures'),
    facteur: z.number().int().min(2),
    plus: z.number().int().positive().optional(),
    envers: enversDuPassifDArmeSchema.optional(),
  }), { op: { label: "opération" }, facteur: { label: "facteur" }, plus: { label: "Blessures en plus", hint: "Si le coup blesse" }, envers: { label: "cible visée", hint: "Vide : toute cible" } }),
  /** Les Qualités que gagne l'arme employée : celle qui porte l'op, ou toute arme `genre` de qui reçoit le passif. EER 010 l.539 ;
   *  DPG 21 l.91 */
  confereDesQualites: nommerChamps(z.strictObject({
    op: z.literal('confereDesQualites'),
    qualities: listeSansCle(z.array(qualityRefSchema).min(1)),
    genre: genreDArmeSchema.optional(),
    envers: enversDuPassifDArmeSchema.optional(),
    /** DPG 21 l.91 */
    armureSiDeja: paNonMetalliquesSchema.optional(),
  }), { op: { label: "opération" }, armureSiDeja: { label: "armure ignorée en plus par l’arme qui les a déjà" }, qualities: { label: "Qualités conférées", neuve: [{ id: '' }] }, genre: { label: "type d’arme", hint: "Vide : toute arme" }, envers: { label: "cible visée", hint: "Vide : toute cible" } }),
  weaponDamageMod: nommerChamps(z.strictObject({
    op: z.literal('weaponDamageMod'),
    mode: enumNomme({ maxUnits: 'maximum avec le dé des unités' }).optional(),
    plusUnits: z.boolean().optional(),
    /** DPG 34 l.125 */
    plusPA: genreDArmeSchema.optional(),
    negateAtouts: z.boolean().optional(),
    chargeGated: z.boolean().optional(),
    /** CRB 086 l.304 ; LDB 62 l.325 */
    armureDoublee: z.boolean().optional(),
    /** CRB 086 l.304 ; LDB 62 l.325 */
    sansMinimumDeBlessure: z.boolean().optional(),
    /** CRB 086 l.212 */
    sansDR: z.boolean().optional(),
    /** ADE II 21 l.282 */
    flat: z.number().optional(),
    /** DPG 34 l.53, l.59 */
    envers: enversDuPassifDArmeSchema.optional(),
    /** ADE3 56 l.21 */
    enversTraits: refs('trait', { min: 1 }).optional(),
  }), {
    op: { label: "opération" },
    mode: { label: "mode", neuve: 'maxUnits' },
    plusUnits: { label: "ajouter le dé des unités" },
    plusPA: { label: 'ajouter les PA du porteur', hint: 'Ceux de sa Localisation la mieux protégée, à ses attaques de ce type' },
    negateAtouts: { label: "annuler les Atouts de Dégâts" },
    chargeGated: { label: "exiger une Charge" },
    armureDoublee: { label: "PA doublés contre l’arme" },
    sansMinimumDeBlessure: { label: "sans minimum de 1 Blessure" },
    sansDR: { label: "DR hors des Dégâts" },
    flat: { label: "Dégâts fixes" },
    envers: { label: "cible visée", hint: "Vide : toute cible" },
    enversTraits: { label: "porteurs de l’un de ces Traits", texte: { regime: "technique", usage: "références aux Traits que la cible doit porter" } },
  }),
  weaponRollMod: nommerChamps(z.strictObject({
    op: z.literal('weaponRollMod'),
    phase: enumNomme({
      attaque: 'attaque',
      attaqueReussie: 'attaque réussie',
      paradeDuDefenseur: 'parade du défenseur',
      paradeAdverse: 'parade adverse',
      defenseAdverse: 'défense adverse',
      testRate: 'Test raté',
      initiative: 'Initiative de combat',
      /** ADE II 21 l.222 */
      caracteristiqueDInitiative: 'Caractéristique d’Initiative en combat',
      /** ADE II 21 l.168 */
      toutTest: 'tout Test fait avec l’objet',
      /** ADE II 21 l.246 ; DPG 34 l.103 ; LSS 05 l.59 */
      critique: 'Blessure critique infligée',
      /** AA 64 l.15 */
      rechargement: 'Test de recharge',
    }),
    /** DPG 34 l.103 ; LSS 10 l.55 */
    inversion: z.literal(true).optional(),
    /** DPG 34 l.109 */
    reussiteANul: z.literal(true).optional(),
    drMod: z.number().optional(),
    /** VDM 78 l.23, l.60, l.89 */
    flatMod: ouReserve(z.number(), INDICE_TEMPLATE).optional(),
    /** ADE II 21 l.168 */
    presence: nommerChamps(z.strictObject({
      seul: z.boolean(),
      hors: refs('groupe', { min: 1, sousListe: CIBLE_D_APPARTENANCE }),
    }), {
      seul: { label: 'seul', hint: 'Décoché, en présence d’autres personnes' },
      hors: { label: 'sans compter', texte: { regime: 'technique' } },
    }).optional(),
    /** DPG 34 l.53, l.401 */
    envers: enversDuPassifDArmeSchema.optional(),
  }).refine((o) => !o.presence || o.phase === 'toutTest', { message: '`presence` borne la seule phase `toutTest`', path: ['presence'] })
    .refine((o) => o.phase !== 'toutTest' || o.flatMod === undefined, { message: 'la phase `toutTest` se compte en DR', path: ['flatMod'] })
    .refine((o) => o.phase !== 'rechargement' || (o.flatMod !== undefined && o.drMod === undefined), { message: 'la phase `rechargement` se compte sur la cible du Test', path: ['flatMod'] })
    .refine((o) => o.envers === undefined || ((o.phase === 'attaque' || o.phase === 'critique') && o.drMod === undefined), { message: '`envers` borne le jet des seules phases `attaque` et `critique`', path: ['envers'] })
    .refine((o) => !o.inversion || (['attaque', 'paradeDuDefenseur', 'critique'].includes(o.phase) && o.drMod === undefined && o.flatMod === undefined), { message: '`inversion` vaut seule, sur le jet d’attaque, de parade ou de Blessure critique', path: ['inversion'] })
    .refine((o) => !o.reussiteANul || (o.phase === 'testRate' && o.drMod === undefined && o.flatMod === undefined), { message: '`reussiteANul` vaut seul, à la phase `testRate`', path: ['reussiteANul'] })
    .refine((o) => o.phase !== 'critique' || o.inversion, { message: 'la phase `critique` ne connaît que l’`inversion`', path: ['phase'] }),
  { op: { label: "opération" }, phase: { label: "phase" }, inversion: { label: "chiffres du jet inversés" }, reussiteANul: { label: 'réussite à 0 DR', hint: 'Le Test de Corps à corps raté avec l’arme compte comme réussi' }, drMod: { label: "modificateur de DR", neuve: -1 }, flatMod: { label: "modificateur au jet" }, presence: { label: "personnes présentes", hint: "Lues quand le porteur fait le Test" }, envers: { label: "cible visée", hint: "Vide : toute cible" } }),
};
