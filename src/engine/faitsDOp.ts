import { ARG_TEMPLATE } from './indiceDeLInstance';
import { CHAR_LABELS, type Combatant, type HitLocation, type ItemInstance, type Weapon } from './types';
import { isUnarmed } from './items';
import { estMagique, isUnbreakable } from './qualities/dispatch';
import { sauvegardeImperdable, solideSaveThreshold } from './weaponDamage';
import { appelleUnAutreDe, totalDuDe, type DiceSpec, type LancerUnDe } from './dice';
import { MINUTES_PER_DAY } from './clock';
import type { DesAuDR, Formula, GameOp, OpsCtx } from './ops';
import { hullShipSize, postesDeLaFamille } from './coque';
import { findFallTable } from '../data/schemas/catalogue/shipCriticals';
import {
  nombreLie,
  slBonus,
  type DrsDuCtx,
  referentDuLancer,
  resolveFormula,
  desTires,
} from './formule';
import { paUnParUn } from './armourBypass';
import { acquisAPerdre, acquisDesigne, desDesAcquis } from './acquisPerdus';
import { dechirureFractureFicheId, traumaAvecConvalescence, type SequelleNeuve } from './trauma';
import { bonus, effectiveChar } from './characteristics';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { deDivise, findTableEntry } from './tables';
import { effectTableDie, findEffectTableById, issueDeTable } from '../data/schemas/catalogue/effectTables';
import { cibleTiree, deDeCible } from '../data/schemas/catalogue/obsessions';
import { mutationById, mutationTablePlayerLabel, tirerLaMutation } from '../data/schemas/catalogue/mutations';
import { deDeTirageDe } from '../data/schemas/rangees';
import { combatStakeRef, type CatalogStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { tablesDeCiblesSchema, type TableDeCibles } from '../data/schemas/grammaire/valeurs';
import { avecLaQualite, qualityInstance } from '../data/schemas/catalogue/objets';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from './catalogueDu';
import { deDuTableauDIvresse, tireLeTableau } from './drunkenness';
import { degatsDeChute } from './movement';
import { mainDuBras } from './localisations';
import { brasPresents } from './localisationDuCoup';
import { garanti } from '../lib/garanti';
import {
  armeDeLaMain,
  chargeLArme,
  itemFromGive,
  objetsAPerdre,
} from './items';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import type { GenreDeDeuxJets } from './combatFeatures/types';
import { tableDeMutationTiree, tablesDeCiblesDe } from './corruption';
import { deitySkills, priestCult } from './magic';
import { tirerLeSort } from './lecture';
import { sortsAOublier } from './sortsDuPnj';
import { ecrireLeGrimoire, type ChampDuGrimoire } from './grimoire';
import { itemCapability } from './capabilities';
import { tablesDuTirage } from './traitOctroye';
import { deDuFacteur, etatDeLaJauge, facteurDeLaJauge, jaugeDuCatalogue, tientLaJauge } from './jauges';
import { qualiteRefusee, qualiteSuperflue } from './qualities/dispatch';
import { groupesDe, groupMatch } from './groups';
import { DIR8_ORDER } from '../geometry/dir8';
import { MAINS } from './types';
import { exposureFailureRank } from './exposure';
import { deDExposition } from './passifsDePrivation';

/** Les ops de NAVIRE : résolues sur la seule cible `navire` d'une feuille de scène (`noyau/navireOps.ts`), inertes
 *  partout ailleurs ; seule une famille mécanique au régime `opsDuNavire` les admet (`data/schemas/grammaire/mecanique/`).
 *  #5663 */
const OPS_DU_NAVIRE = ['shipCritical', 'navireMod', 'cargaison', 'provisions', 'equipage', 'perilDeMer', 'navireHostile', 'infestation', 'combatEnMer', 'commission', 'constructeurDEscale', 'rationsDEscale'] as const satisfies readonly GameOp['op'][];
export type NomDOpDuNavire = (typeof OPS_DU_NAVIRE)[number];
export type OpDuNavire = Extract<GameOp, { op: NomDOpDuNavire }>;
export const estNomDOpDuNavire = (op: string): boolean => (OPS_DU_NAVIRE as readonly string[]).includes(op);
/** L'op de MÉTÉO : sur la cible `navire` d'une feuille de scène, le temps qu'il fait au navire (`noyau/navireOps.ts`) ; ailleurs,
 *  le ciel du lieu (`OpsCtx.onMeteo`). MDG 15 l.153 ; TOS 28 l.164 */
export const estNomDeMeteo = (op: string): op is 'meteoImposee' => op === 'meteoImposee';
/** Les ops qu'`appliquerAuNavire` (`noyau/navireOps.ts`) résout sur le navire : celles de NAVIRE, la météo, et l'op `jauge` d'une
 *  jauge que tient un navire, celle d'un personnage étant jouée par `applyOps`. */
const estNomDOpABord = (op: string): boolean => op === 'jauge' || estNomDeMeteo(op) || estNomDOpDuNavire(op);
export type OpABord = OpDuNavire | Extract<GameOp, { op: 'jauge' | 'meteoImposee' }>;
export const estOpABord = (o: GameOp): o is OpABord => estNomDOpABord(o.op);

/** Une op dont se lisent les listes imbriquées (`opsJoueesEnPlace`) : celle du moteur comme celle de l'auteur. */
export type OpParcourue = { readonly op: string; readonly jauge?: { readonly id: string }; readonly table?: { readonly id: string }; readonly entries?: readonly { readonly ops: readonly OpParcourue[] }[]; readonly thresholds?: readonly { readonly ops: readonly OpParcourue[] }[]; readonly ops?: readonly OpParcourue[] };

/** Les ops qu'une feuille de scène à `on: 'navire'` joue EN PLACE, chacune à son chemin depuis `ops` : les siennes, les
 *  rangées en ligne d'un `rollTable` et les ops d'un `delayed`, récursivement. Lue par `appliquerAuNavire`
 *  (`noyau/navireOps.ts`), qui déplie et programme, et par la feuille de scène de la grammaire
 *  (`data/schemas/grammaire/mecanique/`), qui refuse une op de navire hors de `on: 'navire'`. #5663 */
export function opsJoueesEnPlace(ops: readonly OpParcourue[], chemin: readonly (string | number)[] = []): { o: OpParcourue; chemin: (string | number)[] }[] {
  return ops.flatMap((o, i) => {
    const ici = [...chemin, i];
    const imbriquees = o.op === 'rollTable' ? (o.entries ?? []).flatMap((r, j) => opsJoueesEnPlace(r.ops, [...ici, 'entries', j, 'ops']))
      : o.op === 'delayed' ? opsJoueesEnPlace(o.ops ?? [], [...ici, 'ops'])
        : [];
    return [{ o, chemin: ici }, ...imbriquees];
  });
}

/** Une table à rangées en ligne qui joue en place une op résolue À BORD (`estNomDOpABord`, `opsJoueesEnPlace`) : `appliquerAuNavire`
 *  (`noyau/navireOps.ts`) la tire à la portée du navire, où ses ops se résolvent et où le `delayed` de ses rangées se
 *  programme ; `applyOps` laisserait les unes et l'autre inertes. MDG 15 l.165, l.257 ; #5663 #5676 */
export const estTableDuNavire = <O extends OpParcourue>(o: O): o is O & { op: 'rollTable' } =>
  o.op === 'rollTable' && o.entries !== undefined && opsJoueesEnPlace([o]).some(({ o: jouee }) => estNomDOpABord(jouee.op));

/** Le chemin de chaque `delayed` d'une rangée en ligne qu'aucun exécuteur ne programme : seul `appliquerAuNavire` en
 *  programme un, dans une table du navire (`estTableDuNavire`) que déplie une feuille `on: 'navire'` (`auNavire`). #5676 */
export function differeesDeRangeeInertes(ops: readonly OpParcourue[], auNavire: boolean, chemin: readonly (string | number)[] = []): (string | number)[][] {
  return ops.flatMap((o, i) => {
    if (o.op === 'delayed') return differeesDeRangeeInertes(o.ops ?? [], auNavire, [...chemin, i, 'ops']);
    if (o.op !== 'rollTable') return [];
    const depliee = auNavire && estTableDuNavire(o);
    return (o.entries ?? []).flatMap((r, j) => {
      const rangee = [...chemin, i, 'entries', j, 'ops'];
      return [
        ...r.ops.flatMap((x, k) => (x.op === 'delayed' && !depliee ? [[...rangee, k]] : [])),
        ...differeesDeRangeeInertes(r.ops, depliee, rangee),
      ];
    });
  });
}

/** Les ops d'INTERMÈDE jouées sur chaque héros visé, ou posées une fois par rangée source (`jouerLOpDIntermede`,
 *  `noyau/opsDIntermede.ts`). */
const OPS_D_INTERMEDE_DES_HEROS = ['perteDeBourse', 'revenusDIntermede', 'revenusInterdits', 'depotsDIntermede', 'activitesDIntermede', 'planquePillee', 'failliteBancaire', 'coutDActivite', 'activiteOfferte', 'modificateurDActivite', 'depotsRestreints', 'argentParEchelon', 'reparerUnObjet', 'faveurAcquise', 'faveurAcquittee', 'inversionDuJet', 'devoirsDuPouvoirLeves', 'financerUneExpedition', 'retarderLOuvrage', 'recommencerLOuvrage', 'avancerLOuvrage', 'commanderUnOuvrage', 'rembourser', 'modificateurDuMarche', 'revenusObliges', 'financementInterdit', 'niveauProvisoire', 'interetOffert'] as const satisfies readonly GameOp['op'][];
/** Les ops d'INTERMÈDE : jouées sur l'état de l'intermède en cours (`noyau/opsDuMonde.ts`), inertes dans `applyOps` ;
 *  `activitesDuGroupe` dépense le budget du groupe à chaque jeu. LDB 22 */
const OPS_D_INTERMEDE = [...OPS_D_INTERMEDE_DES_HEROS, 'activitesDuGroupe'] as const satisfies readonly GameOp['op'][];
export type OpDIntermede = Extract<GameOp, { op: (typeof OPS_D_INTERMEDE)[number] }>;
export const estOpDIntermede = (o: GameOp): o is OpDIntermede => (OPS_D_INTERMEDE as readonly string[]).includes(o.op);
/** Les ops d'intermède de PÉRIODE DE L'ENTREPRISE : posées sur l'Entreprise du héros visé (`Entreprise.periode`), comme
 *  toute op de Revenus à `investisseurs` (`noyau/opsDIntermede.ts`). ADE3 09 l.115, l.135 */
const OPS_DE_PERIODE_DE_L_ENTREPRISE = ['niveauProvisoire', 'interetOffert'] as const satisfies readonly (typeof OPS_D_INTERMEDE_DES_HEROS)[number][];
export const estOpDePeriodeDeLEntreprise = (o: GameOp): boolean => (OPS_DE_PERIODE_DE_L_ENTREPRISE as readonly string[]).includes(o.op);

/** Les ops de la BÊTE : jouées sur la bête liée de la liste qui les porte (`ContexteDuMonde.bete`) ou, sans elle, sur
 *  les bêtes de chaque héros visé (`noyau/incidentsDeBetes.ts`), inertes dans `applyOps`. LDB 22 l.24, l.103 ;
 *  EDOC 07 l.167 */
const OPS_DE_LA_BETE = ['incidentDeBete', 'sequelleDeMonte'] as const satisfies readonly GameOp['op'][];
export type OpDeLaBete = Extract<GameOp, { op: (typeof OPS_DE_LA_BETE)[number] }>;
export const estOpDeLaBete = (o: GameOp): o is OpDeLaBete => (OPS_DE_LA_BETE as readonly string[]).includes(o.op);

/** Op de la BOURSE DU GROUPE (`money` à `groupe`) : résolue une fois par la feuille de scène qui la porte
 *  (Effet `ops`, `noyau/combatEffects.ts`), inerte dans `applyOps`. */
export const estOpDeLaBourseDuGroupe = (o: GameOp): o is Extract<GameOp, { op: 'money' }> => o.op === 'money' && o.groupe !== undefined;

/** L'op des PX : jouée une fois sur les héros que vise la feuille de scène qui la porte, leurs Hommes de main compris
 *  (`noyau/opsDuMonde.ts`), inerte dans `applyOps`. LDB 75 l.11 ; CRB 101 l.17 */
export const estOpDePx = (o: GameOp): o is Extract<GameOp, { op: 'px' }> => o.op === 'px';

/** Op du PAIEMENT EN OBJETS du groupe : résolue une fois par la feuille de scène qui la porte (Effet `ops`,
 *  `noyau/combatEffects.ts`), inerte dans `applyOps`. */
export const estOpDuPaiementEnObjets = (o: GameOp): o is Extract<GameOp, { op: 'payerEnObjets' }> => o.op === 'payerEnObjets';

/** Op du FRET DU LIEU où se tient le groupe : résolue une fois par la feuille de scène qui la porte (`apporterDuFret`,
 *  `noyau/etatsDesLieux.ts`), inerte dans `applyOps`. Lustria 86 l.40 */
export const estOpDuFretDuLieu = (o: GameOp): o is Extract<GameOp, { op: 'apporterDuFret' }> => o.op === 'apporterDuFret';

/** Op du RAVITAILLEMENT DU LIEU où se tient le groupe : résolue une fois par la feuille de scène qui la porte
 *  (`echangerDuRavitaillement`, `noyau/etatsDesLieux.ts`), inerte dans `applyOps`. Lustria 86 l.37, l.40 */
export const estOpDuRavitaillementDuLieu = (o: GameOp): o is Extract<GameOp, { op: 'echangerDuRavitaillement' }> => o.op === 'echangerDuRavitaillement';

/** Op des LOTS ILLICITES du groupe : résolue une fois par la feuille de scène qui la porte (`statuerSurLesLotsIllicites`,
 *  `noyau/carriers.ts`), inerte dans `applyOps`. MyEdO/game#7473 */
export const estOpDesLotsIllicites = (o: GameOp): o is Extract<GameOp, { op: 'lotsIllicites' }> => o.op === 'lotsIllicites';

/** Les ops des LIEUX : jouées au lieu où se tient le groupe sur sa carte et ses états tenus par lieu (structures et leur ravitaillement, ruine,
 *  blocus, Guet renforcé, jungle, coques à quai), une fois par la feuille de scène qui les porte (`noyau/opsDuMonde.ts`), inertes dans
 *  `applyOps`. Lustria 86 l.48 ; Lustria 87 l.11-91, l.127 ; DSLF 084 l.18 */
const OPS_DES_LIEUX = ['detruireDesStructures', 'ravitaillementEnPlus', 'sinistreDesCoques', 'annoncerLaRuine', 'bloquerLePort', 'renforcerLeGuet', 'jungleQuiAvance', 'defricher'] as const satisfies readonly GameOp['op'][];
export type OpDesLieux = Extract<GameOp, { op: (typeof OPS_DES_LIEUX)[number] }>;
export const estOpDesLieux = (o: GameOp): o is OpDesLieux => (OPS_DES_LIEUX as readonly string[]).includes(o.op);

/** L'op du TIRAGE COMMUN : une rangée de table tirée une fois à la porte, ses ops jouées sur chaque héros visé ; inerte
 *  dans `applyOps`. Lustria 87 l.51 */
export const estOpDeTirageCommun = (o: GameOp): o is Extract<GameOp, { op: 'tirageCommun' }> => o.op === 'tirageCommun';

/** Op du MARCHÉ D'UN PORT : résolue une fois par la feuille de scène qui la porte (Effet `ops`,
 *  `noyau/combatEffects.ts`), inerte dans `applyOps`. */
export const estOpDuMarche = (o: GameOp): o is Extract<GameOp, { op: 'marcheDuPort' }> => o.op === 'marcheDuPort';
/** L'op du DIEU TIRÉ : un dé du MONDE (`demandesDeDesDuMonde`), puis ses ops sur les dévots ; inerte dans `applyOps`.
 *  CRB 046 l.9 */
export const estOpDeTirageDeDivinite = (o: GameOp): o is Extract<GameOp, { op: 'tirageDeDivinite' }> => o.op === 'tirageDeDivinite';
/** Les ops de la TENUE : jouées sur la carte, les attitudes et la faction de la compagnie du groupe de l'état
 *  (`noyau/tenueFlow.ts`), inertes dans `applyOps`. MSRC 13 l.185 ; #5473 ; #5474 */
const OPS_DE_LA_TENUE = ['changerDeTenant', 'presenceDeFaction', 'poserAttitude', 'changerDeFaction'] as const satisfies readonly GameOp['op'][];
export type OpDeLaTenue = Extract<GameOp, { op: (typeof OPS_DE_LA_TENUE)[number] }>;
export const estOpDeLaTenue = (o: GameOp): o is OpDeLaTenue => (OPS_DE_LA_TENUE as readonly string[]).includes(o.op);
/** L'op du DÉPLACEMENT : jouée sur la position de la compagnie du groupe (`noyau/lieuFlow.ts`), inerte dans `applyOps`.
 *  #5474 */
export type OpDeDeplacement = Extract<GameOp, { op: 'deplacerCompagnie' }> & { vers: object | null };
export const estOpDeDeplacement = (o: GameOp): o is OpDeDeplacement => o.op === 'deplacerCompagnie' && o.vers !== ARG_TEMPLATE;
/** Les ops de l'ENTREPRISE : jouées sur l'Entreprise de chaque héros visé (`entrepriseDuHeros`, `noyau/opsDuMonde.ts`),
 *  inertes dans `applyOps`. ADE3 07 l.27-29 ; ADE3 09 */
const OPS_DE_L_ENTREPRISE = [
  'interetMajore', 'entrepriseSaisie', 'faveurAuCreancier', 'interetMultiplie', 'niveauPerdu', 'detteReduite', 'entrepriseRachetee', 'bienDeLEntreprise', 'graceDuCulte', 'competenceAuChoix', 'creancierChange',
  'evenementDeLaSorte', 'statutDeSource', 'sourceInventee', 'modDeGain', 'suiteDEvenement', 'suiteLevee', 'faveurRabaissee', 'marquer', 'demarquer',
  'adherer', 'quotaAcquitte', 'mettreAuTravail', 'rivalite',
] as const satisfies readonly GameOp['op'][];
export type OpDeLEntreprise = Extract<GameOp, { op: (typeof OPS_DE_L_ENTREPRISE)[number] }>;
export const estOpDeLEntreprise = (o: GameOp): o is OpDeLEntreprise => (OPS_DE_L_ENTREPRISE as readonly string[]).includes(o.op);
/** Les ops de la JUSTICE : jouées sur le casier et la détention de chaque héros visé (`noyau/justiceFlow.ts`), inertes dans
 *  `applyOps`. DSLF 085 ; DSLF 090 ; DSLF 095 */
const OPS_DE_LA_JUSTICE = ['delit', 'delitSolde', 'horsLaLoi', 'emprisonner', 'liberer', 'mandat'] as const satisfies readonly GameOp['op'][];
export type OpDeLaJustice = Extract<GameOp, { op: (typeof OPS_DE_LA_JUSTICE)[number] }>;
export const estOpDeLaJustice = (o: GameOp): o is OpDeLaJustice => (OPS_DE_LA_JUSTICE as readonly string[]).includes(o.op);
/** L'op de la PISTE : la chasse de la compagnie de chaque héros visé avance d'un pas (`noyau/chasse.ts`) ; inerte dans `applyOps`. */
export const estOpDePiste = (o: GameOp): o is Extract<GameOp, { op: 'pister' }> => o.op === 'pister';
/** L'op de l'ALLIÉ disparu : jouée sur les alliés de chaque héros visé (`noyau/partyFlow.ts`) ; inerte dans `applyOps`. Lustria 83 l.116 */
export const estOpDeLAlliePerdu = (o: GameOp): o is Extract<GameOp, { op: 'alliePerdu' }> => o.op === 'alliePerdu';
/** L'op de la LEVÉE : des compagnies d'une faction, levées par le tour de campagne (`noyau/tourDeCampagne.ts`) ; inerte dans `applyOps`. */
export const estOpDeLevee = (o: GameOp): o is Extract<GameOp, { op: 'leverDesCompagnies' }> => o.op === 'leverDesCompagnies';
/** Les ops des CONTACTS : jouées sur les Contacts de chaque héros visé (`noyau/contacts.ts`), inertes dans `applyOps`.
 *  DSLF 050 ; DSLF 052 ; DSLF 053 */
const OPS_DES_CONTACTS = ['etablirUnContact', 'contactEvolue'] as const satisfies readonly GameOp['op'][];
export type OpDesContacts = Extract<GameOp, { op: (typeof OPS_DES_CONTACTS)[number] }>;
export const estOpDesContacts = (o: GameOp): o is OpDesContacts => (OPS_DES_CONTACTS as readonly string[]).includes(o.op);
/** L'op de l'EXPERT : la personne que chaque héros visé connaît (`noyau/opsDuMonde.ts`) ; inerte dans `applyOps`.
 *  LDB 23 l.126 ; CRB 048 l.88 */
export const estOpDeLExpert = (o: GameOp): o is Extract<GameOp, { op: 'expertTrouve' }> => o.op === 'expertTrouve';
/** Les ops de l'ENSEIGNEMENT et de l'OBSERVATION : ce qu'un héros apprend d'une cible (`noyau/cibleDesignee.ts`), le rang de
 *  Talent qu'il prête (`noyau/pretDeTalent.ts`) ; inertes dans `applyOps`. LDB 23 l.218 ; AA 12 l.41 */
export const estOpDeRenseignement = (o: GameOp): o is Extract<GameOp, { op: 'renseignerSurLaCible' }> => o.op === 'renseignerSurLaCible';
export const estOpDePretDeTalent = (o: GameOp): o is Extract<GameOp, { op: 'preterUnTalent' }> => o.op === 'preterUnTalent';
/** Les ops des AMBITIONS : jouées sur les places et les Ambitions en cours de chaque héros visé (`noyau/combatEffects.ts`),
 *  inertes dans `applyOps`. LSS 41 l.73, l.105, l.133 ; LSS 42 l.118 */
const OPS_DES_AMBITIONS = ['accorderUneAmbition', 'accomplirUneAmbition', 'abandonnerLAmbition'] as const satisfies readonly GameOp['op'][];
export type OpDesAmbitions = Extract<GameOp, { op: (typeof OPS_DES_AMBITIONS)[number] }>;
export const estOpDesAmbitions = (o: GameOp): o is OpDesAmbitions => (OPS_DES_AMBITIONS as readonly string[]).includes(o.op);
/** L'op de la RANGÉE LUE : une rangée de table lue par une valeur, jouée pour chaque héros visé ; inerte dans `applyOps`. */
export const estOpDeRangeeDeTable = (o: GameOp): o is Extract<GameOp, { op: 'rangeeDeTable' }> => o.op === 'rangeeDeTable';
/** Les ops du TRAJET terrestre en cours jouées sur chaque héros visé : le Test d'Exposition. EDOC 08 l.233 */
const OPS_DU_TRAJET_DES_HEROS = ['testDExposition', 'noyade'] as const satisfies readonly GameOp['op'][];
/** Les ops du MONDE jouées sur les héros que vise la liste qui les porte (`ContexteDuMonde.heros`, `noyau/opsDuMonde.ts`) :
 *  de l'intermède, de la bête, des PX, de l'entrée en Carrière et du Niveau reconnu, du trajet, de l'Entreprise, de la justice, de la piste, de l'allié disparu, des Contacts, de l'expert, des Ambitions et de la rangée lue. Une liste jouée une fois par héros (conséquence d'une rangée de table
 *  régionale, `delayed` d'une feuille de groupe, ops des dévots d'un `tirageDeDivinite`) n'admet qu'elles : régime
 *  `opsDesHerosVises`. #5676 */
const OPS_DES_HEROS_VISES = [...OPS_D_INTERMEDE_DES_HEROS, ...OPS_DE_LA_BETE, 'px', 'entrerEnCarriere', 'ouvrirLePassage', ...OPS_DU_TRAJET_DES_HEROS, ...OPS_DE_L_ENTREPRISE, ...OPS_DE_LA_JUSTICE, 'pister', 'alliePerdu', ...OPS_DES_CONTACTS, 'expertTrouve', 'renseignerSurLaCible', 'preterUnTalent', ...OPS_DES_AMBITIONS, 'rangeeDeTable'] as const satisfies readonly GameOp['op'][];
export type NomDOpDesHerosVises = (typeof OPS_DES_HEROS_VISES)[number];
export const estNomDOpDesHerosVises = (op: string): boolean => (OPS_DES_HEROS_VISES as readonly string[]).includes(op);
export const seJoueSurLesHerosVises = (o: GameOp): boolean => estNomDOpDesHerosVises(o.op);
/** Les ops du TRAJET en cours jouées une fois pour le groupe : la Météo du prochain jet, le nombre d'Étapes, les vivres gâtés,
 *  l'Activité de voyage supplémentaire, l'embuscade de la route, la poursuite, l'Intégrité du lieu, le péril du bateau, le jour de retard et la monture en fuite, retrouvée ou
 *  perdue. EDOC 08 l.27, l.195, l.227, l.230, l.233 ; LDB 51 l.215 ; Lustria 83 l.119 ; LSS 35 l.65, l.77 ; SYL 09 l.137-139 */
const OPS_DU_TRAJET_DU_GROUPE = ['meteoDuProchainJet', 'etapes', 'vivresGates', 'activiteDeVoyageSupplementaire', 'embuscadeDeRoute', 'poursuiteDeRoute', 'perilDuLieu', 'perilDuBateau', 'jourDeRetard', 'montureEnFuite', 'montureRetrouvee', 'monturePerdue'] as const satisfies readonly GameOp['op'][];
/** Les ops du TRAJET en cours, jouées sans référent par `jouerLesOpsDuMonde` (`noyau/opsDuMonde.ts`), qui
 *  déclare le refus et le geste de chacune. */
const OPS_DU_TRAJET = [...OPS_DU_TRAJET_DU_GROUPE, ...OPS_DU_TRAJET_DES_HEROS] as const satisfies readonly GameOp['op'][];
/** Le nom d'une op du trajet (`OPS_DU_TRAJET`). */
export type NomDOpDuTrajet = (typeof OPS_DU_TRAJET)[number];
/** Une op du trajet, à son payload (`GESTES_DU_TRAJET`, `noyau/opsDuMonde.ts`). */
export type OpDuTrajet = Extract<GameOp, { op: NomDOpDuTrajet }>;
/** L'op `o` est-elle une op du trajet en cours ? Seul prédicat de la famille. */
export const estOpDuTrajet = (o: GameOp): o is OpDuTrajet => (OPS_DU_TRAJET as readonly string[]).includes(o.op);
/** Les ops du MONDE jouées une fois pour le groupe (`money` à `groupe` mis à part, champ réservé du payload) : la tenue,
 *  le déplacement, la levée, le marché, le paiement en objets, l’apport de fret, l’échange de ravitaillement et les ops des lieux au
 *  lieu du groupe, le sort de ses lots illicites, le dieu tiré, le tirage commun, la dépense
 *  d’Activités du groupe et celles du trajet ;
 *  rejouées par héros, elles le seraient N fois : régime `opsDuGroupe`. #5676 */
const OPS_DU_GROUPE = [...OPS_DE_LA_TENUE, 'payerEnObjets', 'apporterDuFret', 'echangerDuRavitaillement', 'lotsIllicites', ...OPS_DES_LIEUX, 'marcheDuPort', 'tirageDeDivinite', 'parChance', 'tirageCommun', 'deplacerCompagnie', 'leverDesCompagnies', 'activitesDuGroupe', ...OPS_DU_TRAJET_DU_GROUPE] as const satisfies readonly GameOp['op'][];
export type NomDOpDuGroupe = (typeof OPS_DU_GROUPE)[number];
export const estNomDOpDuGroupe = (op: string): boolean => (OPS_DU_GROUPE as readonly string[]).includes(op);
/** Les ops du MONDE nommées : jouées par `jouerLesOpsDuMonde` (`noyau/opsDuMonde.ts`), inertes dans `applyOps`. #5650 */
const OPS_DU_MONDE = [...OPS_DES_HEROS_VISES, ...OPS_DU_GROUPE] as const satisfies readonly GameOp['op'][];
export const estNomDOpDuMonde = (op: string): boolean => (OPS_DU_MONDE as readonly string[]).includes(op);
/** Op du MONDE : de la bourse du groupe, du paiement en objets du groupe, du marché d'un port, de l'intermède, de la bête, des PX, du
 *  dieu tiré, de la tenue, du déplacement ou du trajet. */
export const estOpDuMonde = (o: GameOp): boolean => estNomDOpDuMonde(o.op) || estOpDeLaBourseDuGroupe(o);
/** L'op des ATTAQUES SUBIES : résolue une fois, sur la cible unique de la feuille de scène `ops` qui la porte ; `applyOps`
 *  la laisse inerte ; seule une famille mécanique au régime `attaquesSubies` l'admet. #5663 */
export const estNomDAttaquesSubies = (op: string): boolean => op === 'attaquesSubies';

/** Les ops qui altèrent l'objet que vise un sort (`SpellData.cibleObjet`), jouées par `applyOps` ; seule une famille au régime
 *  `alterations` les admet. */
export const estNomDAlteration = (op: string): op is 'prixFeint' | 'horsDuMonde' => op === 'prixFeint' || op === 'horsDuMonde';
export const estOpDAttaquesSubies = (o: GameOp): o is Extract<GameOp, { op: 'attaquesSubies' }> => estNomDAttaquesSubies(o.op);

/** Les ops À CROCHET, inertes dans `applyOps` et jouées par un seul site chacune ; seule une famille mécanique au régime de
 *  leur classe les admet (`data/schemas/grammaire/mecanique/`). #5676
 *  - `delayed` : programmée par `applyLeafOps` (`noyau/combatEffects.ts`) au premier niveau d'une feuille ;
 *  - `zone` : posée par le crochet `onZone` (`crochetDeZone`) à sa durée, ou par le sort qui la porte (`placeSpellZone`) ;
 *  - `grantFreeAttack` : jouée par `resolveFreeAttacks` (effet déclenché) ou par le plafond des attaques d'Arme gratuites
 *    (passif) ;
 *  - `breakBlade`, `tenirEnSelle`, `ralentirLaCharge`, `quitterLaRencontre`, `prendreLaSelle`,
 *    `prendreLePiedDansLEtrier` : marqueurs des Flows que le combat construit (`runCombatFlow`), jamais d'auteur. */
export const estNomDOpDifferee = (op: string): boolean => op === 'delayed';
export const estNomDeZone = (op: string): boolean => op === 'zone';
export const estNomDAttaqueGratuite = (op: string): boolean => op === 'grantFreeAttack';
const MARQUEURS_DE_COMBAT = ['breakBlade', 'tenirEnSelle', 'ralentirLaCharge', 'quitterLaRencontre', 'prendreLaSelle', 'prendreLePiedDansLEtrier'] as const satisfies readonly GameOp['op'][];
export type NomDeMarqueurDeCombat = (typeof MARQUEURS_DE_COMBAT)[number];
export const estNomDeMarqueurDeCombat = (op: string): boolean => (MARQUEURS_DE_COMBAT as readonly string[]).includes(op);
/** Les ops jouées par un crochet du WALKER DE COMBAT (`applyLeafOps`, `ctxRepris`, `noyau/combatEffects.ts`) :
 *  - `summon` : `onInvocation` (`crochetsDInvocation`) ;
 *  - `scheduleRespawn` : programmée par `onReconstitution` (`crochetsDInvocation`) ;
 *  - `interruptFocus` : `applyFocusInterruption`, sur la feuille que joue `runCombatFlow` ; VDM 02 l.326 ;
 *  - `incantationImparfaite` : `onImparfaite` (`crochetDImparfaite`) ;
 *  - `lierLaBete`, `desapprendreLeTrait` : `onBetePossedee` (`crochetDuLien`), sur la bête possédée qu'elles visent ;
 *  - `aLAutreEnSelle`, `desarconner` : `onCavalier` (`crochetDuCavalier`), sur la monture ou le cavalier qu'elles visent ;
 *  - `bruit` : `onBruit` (`crochetDuBruit`), de la cible ;
 *  - `feuDuDecor` : `onFeuDuDecor` (`crochetDuFeu`), sur les feux des cases du sort ;
 *  - `agrandirLeDecor` : `onDecorAgrandi` (`crochetDuDecorAgrandi`), sur le décor visé ;
 *  - `porteDuDecor` : `onPorteDuDecor` (`crochetDeLaPorte`), sur la porte ou le contenant visé ;
 *  - `reveler` : `onRevelation` (`crochetDeRevelation`), au siège du lanceur ;
 *  - `poserLEtatDuLieu` : `onEtatDuLieu` (`crochetDeLEtatDuLieu`), au lieu du groupe ;
 *  - `donnerUnOrdre` : `onOrdre` (`crochetsDInvocation`), sur l'invocateur ou la cible qu'il désigne ;
 *  - `concevoir` : `onConception` (`crochetDeLaConception`), sur chaque parent ;
 *  - `deplacerLaZone` : `onZoneDeplacee` (`crochetDeZoneDeplacee`), sur les zones du Sort qui l'offre ;
 *  - `retirerDuJeu` : `onRetraitDuJeu` (`crochetDuRetraitDuJeu`), sur celui qu'elle retire de la rencontre ;
 *  - `naitreLeFamilier` : le même qu'à la bête, sur le créateur du familier. ADE II 04 l.162 ;
 *  - `avancerLaCoque`, `conduire` : jouées par `runCombatFlow` (`noyau/conduiteDeCoque.ts`). #5698 #7465 #7491 */
const OPS_DU_WALKER_DE_COMBAT = ['summon', 'donnerUnOrdre', 'scheduleRespawn', 'interruptFocus', 'incantationImparfaite', 'lierLaBete', 'naitreLeFamilier', 'desapprendreLeTrait', 'aLAutreEnSelle', 'desarconner', 'reveler', 'poserLEtatDuLieu', 'concevoir', 'bruit', 'feuDuDecor', 'agrandirLeDecor', 'porteDuDecor', 'deplacerLaZone', 'retirerDuJeu', 'avancerLaCoque', 'conduire', 'subirUnProbleme'] as const satisfies readonly GameOp['op'][];
export type NomDOpDuWalkerDeCombat = (typeof OPS_DU_WALKER_DE_COMBAT)[number];
export const estNomDOpDuWalkerDeCombat = (op: string): boolean => (OPS_DU_WALKER_DE_COMBAT as readonly string[]).includes(op);
/** `oups` : tirée par `onOups` (`crochetDeLOups`), sur le jet manqué de l'auteur. HEPG 30 l.17 */
export const estNomDOups = (op: string): boolean => op === 'oups';
/** `push` : jouée par `onPoussee` (`crochetDePoussee`) sur la grille du combat ou de la scène. #5698 */
export const estNomDePoussee = (op: string): boolean => op === 'push';
/** `teleport` : mise en file par `onTeleportation` (`crochetDeTeleportation`), sa case d'arrivée choisie au mode
 *  `teleportation` du tour en cours, que le début d'un tour referme (`etatDeTourNeuf`). #5698 */
export const estNomDeTeleportation = (op: string): boolean => op === 'teleport';
/** `chain` : le rebond d'un Projectile magique, déclaré par `applyCast` (`noyau/combat/enchainement.ts`) sur sa touche. #5698 */
export const estNomDeRebond = (op: string): boolean => op === 'chain';
/** Op À CROCHET (cf. ci-dessus) : un Flow qui en porte une ne passe jamais par `runPureFlowLines`. */
export const estNomDOpACrochet = (op: string): boolean =>
  estNomDOpDifferee(op) || estNomDeZone(op) || estNomDAttaqueGratuite(op) || estNomDeMarqueurDeCombat(op)
  || estNomDOpDuWalkerDeCombat(op) || estNomDOups(op) || estNomDePoussee(op) || estNomDeTeleportation(op) || estNomDeRebond(op);

/**
 * CLÉ d'un dé d'op (#1508) — rang de l'op dans SON tableau + champ qui le porte (`#3.hauteur`).
 * SOURCE UNIQUE de la clé, et personne ne l'écrit à la main : la DÉCLARATION de l'op (`DES_DUNE_OP`)
 * nomme ses champs, `demandesDeDes` en dérive les clés qu'elle annonce et le helper `de(…)` d'`applyOps`
 * en dérive les clés qu'il relit. Le rang suffit à l'unicité (deux ops d'un tableau ne partagent pas de
 * rang) et le champ nomme le dé, pour que l'étape ouverte dise ce qu'elle décide.
 */
export function cleDeDe(rang: number, champ: string): string {
  return `#${rang}.${champ}`;
}

/** Les dés tombés `des` des ops qu'un dé de clé `cle` a appelées (rangée tirée), à leurs clés dans ces ops. */
export function sousVueDesDes(des: OpsCtx['des'], cle: string): OpsCtx['des'] {
  return des && new Map([...des].flatMap(([k, v]) => (k.startsWith(`${cle}#`) ? [[k.slice(cle.length), v] as const] : [])));
}

interface TableDeLOp { tableId: string; mod: number; diviseur?: number; enjeu: CatalogStake }

/**
 * DÉ QU'UNE OP DEMANDE À LA PORTE (#1508) — ce que le moteur FABRIQUE pour que la couche `noyau`
 * OUVRE : quels dés (`spec`), sous quelle clé les reverser (`cle`, cf. `cleDeDe`), ce qu'ils décident
 * (`libelle`), dans quelle unité se lit leur total (`unite` — « m », affichage pur), et si l'auteur de l'effet le pose
 * plutôt que la cible ne le subit (`posee`).
 *
 * C'est la même forme qu'une déclaration d'étape à dé nu (`noyau/rollSeam.DieStepSpec`) privée de ce
 * que seul l'applier sait (le porteur, la séquence d'accueil) : le moteur ne connaît ni sièges ni
 * fenêtres, il dit le dé.
 */
export interface DemandeDe {
  cle: string;
  spec: DiceSpec;
  libelle: PlayerText;
  unite?: string;
  table?: TableDeLOp;
  posee?: true;
  auMJ?: true;
  /** Le genre de dé que sa cible peut lancer deux fois (`lanceDeuxFois`). MSRC 17 l.307 */
  deuxJets?: GenreDeDeuxJets;
  /** Le tirage tombé que sa cible garde ou relance (`DECISION_DE_RELANCE`) : une décision, aucun dé. DSLF 022 l.5 */
  decision?: string;
}

/**
 * LES DÉS que chaque op du canal déclare, PAR NOM (#1508) — la table qui donne au `champ` son type.
 * Les deux bouts du canal lisent la MÊME union : le nom demandé par le `case` se vérifie contre les
 * champs que l'op DÉCLARE, et un nom absent de la table ne compile pas.
 *
 * L'op N+1 coûte toujours UNE déclaration : une ligne ici (ses champs) et son entrée dans
 * `DES_DUNE_OP` — les deux au même endroit, impossibles à désaccorder (le registre est typé par cette
 * table, une entrée qui déclarerait un autre champ ne compile pas).
 */
interface ChampsDOp {
  fall: 'hauteur' | 'degats';
  rollTable: string;
  rollThreshold: 'jet';
  intoxicate: 'ivresse';
  reduceDiseaseDays: 'jours';
  abregerLaFracture: 'jours';
  cureCriticalWound: `regain.${number}`;
  fracturer: 'convalescence';
  wounds: 'localisation' | 'jambe';
  removeShipPoste: 'poste';
  disarm: 'main';
  detruireLObjet: 'sauvegarde';
  push: 'direction';
  echecDExposition: 'degats';
  objetPerdu: 'objet';
  perdreUnAcquis: string;
  damageArmour: `pa${number}`;
  scheduleRespawn: 'blessures';
  poserDesQualites: `cible${number}` | 'enMunitions.nombre';
  grantTrait: `cible${number}`;
  giveTrapping: 'cible' | 'famille' | 'niveau' | 'sort' | ChampDuGrimoire;
  rollMutation: string;
  effetDurable: `cible${number}`;
  deitySkillMod: 'competence';
  oublierLeSort: 'sort';
  jauge: 'jauge';
}

/** La Localisation du Projectile de `o` se tire-t-elle : l'op le dit, ou ni elle, ni la touche, ni le Test d'Incantation ne la donnent.
 *  LDB 46 l.101 ; LDB 13 l.137-145 */
export const tireSaLocalisation = (o: Extract<GameOp, { op: 'wounds' }>, ctx: Pick<OpsCtx, 'location' | 'jet'>): boolean =>
  !!o.localisationAuHasard || (o.localisation === undefined && ctx.location === undefined && ctx.jet === undefined);

/** L'op détruit-elle l'arme `arme`, ni naturelle, ni mains nues, ni Incassable ? DPG 34 l.85 ; LDB 62 l.262 */
export const armeADetruire = (o: Extract<GameOp, { op: 'detruireLObjet' }>, arme: Weapon, cat: Catalogue): boolean =>
  !arme.natural && !isUnarmed(arme) && !isUnbreakable(arme, cat) && (!o.magique || estMagique(arme, cat));

/** Les jambes entre lesquelles tire une op `wounds` à `apFrom: 'jambe'`. DSLF 030 l.38 */
export const JAMBES = ['jambeG', 'jambeD'] as const satisfies readonly HitLocation[];

/** Les temps d'une op `delayed`, le délai puis la durée de ce qu'elle pose, chacun en minutes par unité. */
export const TEMPS_DU_DIFFERE = [
  { champ: 'afterMinutes', minutes: 1 }, { champ: 'afterHours', minutes: 60 }, { champ: 'afterDays', minutes: MINUTES_PER_DAY },
  { champ: 'forMinutes', minutes: 1 }, { champ: 'forHours', minutes: 60 }, { champ: 'forDays', minutes: MINUTES_PER_DAY },
] as const;

/** Le temps `champ` d'une op `delayed` est-il son délai (sinon la durée de ce qu'elle pose) ? */
export const estUnDelai = (champ: (typeof TEMPS_DU_DIFFERE)[number]['champ']): boolean => champ.startsWith('after');

/** UN dé DÉCLARÉ par une op, avant que son rang ne lui donne sa clé — la forme AUTEUR de `DemandeDe`. */
export interface DeDeclare<C extends string = string> {
  champ: C;
  spec: DiceSpec;
  libelle: PlayerText;
  unite?: string;
  table?: TableDeLOp;
  posee?: true;
  deuxJets?: GenreDeDeuxJets;
  /** Le tirage tombé que sa cible garde ou relance (`DECISION_DE_RELANCE`) : une décision, aucun dé. DSLF 022 l.5 */
  decision?: string;
}

/**
 * HAUTEUR déclarée d'une chute d'op `fall` — LECTURE UNIQUE de (table × Taille de coque × station du
 * tombant), MDG 13 l.684-688. Partagée par la DÉCLARATION (qui annonce le dé) et par le `case 'fall'`
 * (qui le consomme) : une seconde lecture ferait diverger ce qui est annoncé de ce qui est lu.
 *
 * Rend la `Formula` de hauteur ET la référence de la table. Table inconnue, coque absente, Taille non
 * couverte, station sans colonne : anomalie NOMMÉE (une chute sans hauteur n'est pas une chute).
 */
export function hauteurDeChute(o: Extract<GameOp, { op: 'fall' }>, target: Combatant, ctx: OpsCtx): { hauteur: Formula; table?: { id: string } } {
  if ('metres' in o.hauteur) return { hauteur: o.hauteur.metres };
  const cat = catalogueDu(ctx);
  const table = findFallTable(o.hauteur.table.id, cat);
  if (!table) throw new Error(`op « fall » : table de hauteur inconnue « ${o.hauteur.table.id} » (tablesDeChute, tables-de-coque.json).`);
  const taille = ctx.hull ? hullShipSize(ctx.hull, cat) : undefined;
  if (!taille) throw new Error(`op « fall » (« ${table.label} ») : aucune Taille de coque au contexte (ctx.hull) — la hauteur se lit par la Taille du bateau (MDG 12 l.124-131).`);
  const bande = table.bandes.find((b) => b.tailles.includes(taille));
  if (!bande) throw new Error(`op « fall » (« ${table.label} ») : aucune bande ne couvre la Taille « ${taille} ».`);
  const colonne = Object.entries(bande.hauteurs).find(([station]) => station === target.station)?.[1];
  const hauteur = colonne === undefined ? undefined : structuredClone(colonne); // #2097
  if (hauteur === undefined) throw new Error(`op « fall » (« ${table.label} ») : ${target.label} n'a pas de colonne de hauteur pour la station « ${target.station ?? '—'} ».`);
  return { hauteur, table: { id: table.id } };
}

type OpDeTirage = Extract<GameOp, { op: 'rollTable' }>;
export type ContexteDuTirage = Pick<OpsCtx, 'issue' | 'overcastDurationSteps' | 'chosenTableRolls' | 'catalogue'>;

/** Nombre de tirages de l’op, tirage de base et suppléments selon les étapes retenues. */
function nombreDeTirages(o: OpDeTirage, ctx: ContexteDuTirage): number {
  const alloues = Math.max(0, ctx.overcastDurationSteps ?? 0);
  const choisis = Math.min(ctx.chosenTableRolls ?? alloues, alloues);
  return 1 + (o.extraRollsPerStep ? choisis * o.extraRollsPerStep : 0);
}

/** Modificateur fixe du tirage, augmenté du DR, ou de l’ampleur d’un DR négatif, si l’op le demande. */
const modificateurDeTirage = (o: OpDeTirage, ctx: ContexteDuTirage): number =>
  nombreLie(o.mod ?? 0) + (o.drAjoute === 'signe' ? ctx.issue?.sl ?? 0 : o.drAjoute === 'negatif' ? Math.max(0, -(ctx.issue?.sl ?? 0)) : 0);

/** Le diviseur du dé de l’op, s’il en est un (`deDivise`). ADE II 04 l.293 */
const diviseurDeTirage = (o: OpDeTirage): number | undefined => ('diviseur' in o ? o.diviseur : undefined);

/** Le tirage tombé sur la rangée `rangee` se rejoue-t-il (`relance`) ? ADE II 04 l.112 */
const seRelance = (relance: { rangees: readonly string[] }, rangee: string | undefined): boolean => rangee !== undefined && relance.rangees.includes(rangee);

/** La valeur du dé de décision d'une relance au choix (`rollTable.relance.auChoix`), qui ne roule jamais : un joueur la
 *  choisit, l'automate garde. DSLF 022 l.5 */
export const DECISION_DE_RELANCE = { garder: 1, relancer: 2 } as const;
const DE_DE_DECISION: DiceSpec = { n: 1, sides: 1 };

export type RangeeDeTirage = { id?: string; label?: string; min: number; max: number; ops: GameOp[] };

/** Les rangées d'une op `rollTable` : en ligne (`entries`) ou de la table de `tables.json` (`table`). */
const rangeesDeLaTable = (o: OpDeTirage, cat: Catalogue): RangeeDeTirage[] => (o.table ? findEffectTableById(o.table.id, cat).entries : o.entries);

/** L'op `o` d'une rangée au signe contraire : l'effet qu'elle pose remplace le sien, ses modificateurs de Test inversés. VDM 03 l.485 */
const auSigneContraire = (o: GameOp): GameOp[] => (o.op === 'effetDurable' && o.passive
  ? [{ op: 'leverLEffetDurable', effet: o.effet }, { ...o, passive: o.passive.map((p) => (p.op === 'testMod' && typeof p.amount === 'number' ? { ...p, amount: -p.amount } : p)) }]
  : [o]);

/** La rangée que l'op `rollTable` joue sans dé (`rangee`). VDM 03 l.485, l.491 */
export function rangeeChoisie(o: OpDeTirage, cat: Catalogue): RangeeDeTirage | undefined {
  if (!o.table || o.rangee === undefined) return undefined;
  const rangee = rangeesDeLaTable(o, cat).find((r) => r.id === o.rangee);
  return rangee && o.inverse ? { ...rangee, ops: rangee.ops.flatMap(auSigneContraire) } : rangee;
}

/** Le dé d'une op `rollTable`. */
export const deDuTirage = (o: OpDeTirage, cat: Catalogue): DiceSpec => (o.table ? effectTableDie(o.table.id, cat) : deDeTirageDe(o));

/** La rangée `ops` pose-t-elle à l'un des `objets` une Qualité qu'il ne peut pas recevoir (`qualiteRefusee`) ? ADE II 04 l.351, l.371 */
const rangeeRefusee = (ops: readonly GameOp[], objets: readonly ItemInstance[], cat: Catalogue): boolean =>
  ops.some((o) => o.op === 'poserDesQualites' && o.qualites?.some((q) => objets.some((objet) => qualiteRefusee(objet, q.id, cat) !== null)));

/** Un dé d'une op `rollTable`, à son modificateur ; `rangee` et la face qui la donne (`rolled`) quand l'op la joue. */
type DeDuTirage = { champ: string; mod: number; decision?: RangeeDeTirage } & ({ rolled: number; rangee: RangeeDeTirage } | { rolled?: undefined; rangee?: undefined });

/** Les dés d'une op `rollTable` dans l'ordre où ils tombent, `lire` rendant la face de chacun (`undefined` : pas encore
 *  tombé, et la suite de son tirage attend). Le dé se relance tant que l'un des `objets` en jeu refuse la rangée, si une autre
 *  leur convient, puis selon la `relance` de l'op ; `decision` : le tirage que son porteur garde ou relance. VDM 03 l.698 ; EDOC 13 l.276 ;
 *  ADE II 04 l.112, l.351 ; DSLF 022 l.5 */
export function* desDuTirage(o: OpDeTirage, ctx: ContexteDuTirage, lire: (champ: string) => number | undefined, objets: readonly ItemInstance[] = []): Generator<DeDuTirage> {
  const cat = catalogueDu(ctx);
  const rangees = rangeesDeLaTable(o, cat);
  if (o.table && o.rangee !== undefined) {
    const rangee = garanti(rangeeChoisie(o, cat), o.rangee, 'rangée choisie');
    yield { champ: 'choisie', mod: 0, rolled: rangee.min, rangee };
    return;
  }
  const diviseur = diviseurDeTirage(o);
  const refusee = (r: RangeeDeTirage): boolean => rangeeRefusee(r.ops, objets, cat);
  const relancable = rangees.some((r) => !refusee(r));
  function* jusquALaRetenue(nom: string, mod: number): Generator<DeDuTirage, Extract<DeDuTirage, { rolled: number }> | undefined> {
    for (let n = 0; ; n++) {
      const champ = n ? `${nom}r${n}` : nom;
      const rolled = lire(champ);
      if (rolled !== undefined) {
        const rangee = findTableEntry(rangees, deDivise(rolled, diviseur) + mod);
        if (!relancable || !refusee(rangee)) return { champ, mod, rolled, rangee };
      }
      yield { champ, mod };
      if (rolled === undefined) return undefined;
    }
  }
  const mod = modificateurDeTirage(o, ctx);
  const relance = 'relance' in o ? o.relance : undefined;
  for (let i = 0; i < nombreDeTirages(o, ctx); i++) {
    let retenue = yield* jusquALaRetenue(`tirage${i}`, mod);
    if (retenue && relance && 'auChoix' in relance) {
      const decision = lire(`decision${i}`);
      yield { champ: `decision${i}`, mod, decision: retenue.rangee };
      if (decision !== DECISION_DE_RELANCE.garder) yield { champ: retenue.champ, mod };
      if (decision === undefined) return;
      if (decision === DECISION_DE_RELANCE.relancer) retenue = yield* jusquALaRetenue(`relance${i}`, mod);
    } else if (retenue && relance && 'rangees' in relance && seRelance(relance, retenue.rangee.id)) {
      yield { champ: retenue.champ, mod };
      retenue = yield* jusquALaRetenue(`relance${i}`, mod + relance.mod);
    }
    if (retenue) yield retenue;
  }
}

/** Les ops `ops`, chaque op `rollTable` remplacée par celles des rangées que donnent les dés tombés `des`, récursivement ; ou
 *  `manque`, le premier dé à ouvrir. #1508 */
export function tablesDepliees(ops: readonly GameOp[], ctx: ContexteDuTirage, des: ReadonlyMap<string, number>, prefixe = ''): { ops: GameOp[]; manque?: undefined } | { manque: DemandeDe } {
  const cat = catalogueDu(ctx);
  const sortie: GameOp[] = [];
  for (const [rang, o] of ops.entries()) {
    if (o.op !== 'rollTable') { sortie.push(o); continue; }
    const cleDe = (champ: string): string => prefixe + cleDeDe(rang, champ);
    for (const { champ, mod, rangee, decision } of desDuTirage(o, ctx, (c) => des.get(cleDe(c)))) {
      if (!rangee) {
        if (des.has(cleDe(champ))) continue;
        return { manque: { cle: cleDe(champ), ...demandeDuTirage(o, mod, decision, cat) } };
      }
      const dessous = tablesDepliees(rangee.ops, ctx, des, cleDe(champ));
      if (dessous.manque) return dessous;
      sortie.push(...dessous.ops);
    }
  }
  return { ops: sortie };
}

/** La formule `f` est-elle un lancer de dés ? */
const enDes = (f: Formula | undefined): f is { dice: DiceSpec } => typeof f === 'object' && 'dice' in f;

/** L'habillage du dé qui tire sur la table d'effets `id`, à son modificateur `mod` : la table et l'enjeu qu'elle déclare. */
function habillageDeLaTable(id: string, mod: number, cat: Catalogue): Pick<DeDeclare, 'libelle' | 'table'> {
  const table = findEffectTableById(id, cat);
  const enjeu = issueDeTable(table)?.enjeu;
  return { libelle: dataLabel(table.label), ...(enjeu ? { table: { tableId: table.id, mod, enjeu } } : {}) };
}

function habillageDuTirage(o: OpDeTirage, mod: number, cat: Catalogue): Pick<DeDeclare, 'libelle' | 'table'> {
  if (!o.table) return { libelle: t('op.tirage.de') };
  const { table, ...nu } = habillageDeLaTable(o.table.id, mod, cat);
  const diviseur = diviseurDeTirage(o);
  return table ? { ...nu, table: { ...table, ...(diviseur === undefined ? {} : { diviseur }) } } : nu;
}

/** Ce que demande un dé de l'op `o`, à son modificateur `mod` : le dé de sa table, ou de garder le tirage `decision`. */
const demandeDuTirage = (o: OpDeTirage, mod: number, decision: RangeeDeTirage | undefined, cat: Catalogue): Omit<DeDeclare, 'champ'> => (decision
  ? { spec: DE_DE_DECISION, libelle: habillageDuTirage(o, mod, cat).libelle, decision: decision.label ?? decision.id ?? '' }
  : { spec: deDuTirage(o, cat), ...habillageDuTirage(o, mod, cat) });

/** Le dé `champ` d'un tirage sur la table de Cibles `table`. */
const deDeLaCible = <C extends string>(champ: C, table: TableDeCibles, cat: Catalogue): DeDeclare<C> =>
  ({ champ, spec: deDeCible(table, cat), libelle: dataLabel(libelleDeValeur(tablesDeCiblesSchema, table)) });

/** Les dés des Cibles que tire l'op `o`, une par table de `tablesDuTirage`. EDOC 12 l.217, l.234 ; ADE II 04 l.118-133 */
const desDesCibles = (tables: readonly TableDeCibles[], cat: Catalogue): DeDeclare<`cible${number}`>[] =>
  tables.map((table, i) => deDeLaCible(`cible${i}`, table, cat));

/** Les Cibles tombées des tables `tables`, `lire` rendant la face de chacune (`desDesCibles`). */
export const ciblesTombees = (tables: readonly TableDeCibles[], lire: (champ: `cible${number}`) => number, cat: Catalogue): string[] =>
  tables.map((table, i) => cibleTiree(table, lire(`cible${i}`), cat));

/** Ce que les ops `ops` donnent et posent aux `objets` en jeu, aux dés tombés de `ctx`, objet à objet : mute `objets`.
 *  ADE II 04 l.23-36, l.351 */
function jouerSurLesObjets(ops: readonly GameOp[], ctx: OpsCtx, objets: ItemInstance[]): void {
  const cat = catalogueDu(ctx);
  let don = false;
  for (const [rang, o] of ops.entries()) {
    if (o.op === 'giveTrapping') {
      if (!don) objets.length = 0;
      objets.push(itemFromGive({ ...o, trappingId: o.objet?.id, spec: o.objet?.spec, price: undefined }, () => `don-${rang}-${objets.length}`, undefined, ctx.resolveTrapping, undefined, cat));
    } else if (o.op === 'poserDesQualites' && o.qualites && !munitionDesQualites(o, objets[0], ctx.resolveTrapping, cat)) {
      for (const objet of objets) objet.qualities = o.qualites.map(qualityInstance).filter((q) => qualiteSuperflue(objet, q, cat) === null).reduce((base, q) => avecLaQualite(base, q, cat), objet.qualities);
    } else if (o.op === 'rollTable') {
      for (const { champ, rolled, rangee } of desDuTirage(o, ctx, (c) => ctx.des?.get(cleDeDe(rang, c)), objets)) {
        if (rangee) jouerSurLesObjets(rangee.ops, { ...ctx, rolled, des: sousVueDesDes(ctx.des, cleDeDe(rang, champ)) }, objets);
      }
    }
    don = o.op === 'giveTrapping';
  }
}

/** Les `objets` en jeu (`OpsCtx.objet`) une fois les ops `avant` jouées sur `target`, qui les porte, et `ctx` qui les vise. */
function enJeuApres(avant: readonly GameOp[], target: Combatant, ctx: OpsCtx): { objets: ItemInstance[]; target: Combatant; ctx: OpsCtx } {
  const vises = [ctx.objet ?? []].flat();
  const objets = structuredClone((target.items ?? []).filter((it) => vises.includes(it.uid)));
  jouerSurLesObjets(avant, ctx, objets);
  const uids = objets.map((it) => it.uid);
  return { objets, target: { ...target, items: [...(target.items ?? []).filter((it) => !uids.includes(it.uid)), ...objets] }, ctx: { ...ctx, objet: uids } };
}

/** La munition, parmi celles que nomme l'op `o`, qui charge l'objet `arme` et porte ses Qualités à sa place. ADE II 04 l.250 */
export function munitionDesQualites(
  o: Pick<Extract<GameOp, { op: 'poserDesQualites' }>, 'enMunitions'>, arme: ItemInstance | undefined, resolveTrapping: OpsCtx['resolveTrapping'], cat: Catalogue,
): string | undefined {
  const objetDe: TrappingResolver = resolveTrapping ?? ((id) => entreeDe('trappings', id, cat));
  return arme && o.enMunitions?.objets.find((id) => chargeLArme(objetDe, { trappingId: id, subType: objetDe(id)?.subType?.id }, arme, cat));
}

/** La fracture que pose l'op, son dé de convalescence encore dû. RM 48 l.273 */
export function fractureDeLOp(o: Extract<GameOp, { op: 'fracturer' }>, target: Combatant, ctx: OpsCtx): SequelleNeuve {
  const [lieu, cat] = [ctx.location ?? 'corps', catalogueDu(ctx)];
  return traumaAvecConvalescence(dechirureFractureFicheId('fracture', o.gravite, lieu), bonus(effectiveChar(target, 'endurance', cat)), lieu, cat);
}

/** Les dés qu'une op déclare en propre, hors ceux de ses formules (`desDesFormules`) : `demandesDeDes` les annonce à la porte,
 *  `de(…)` d'`applyOps` les relit une fois tombés. #1508 */
const DES_DUNE_OP: { [K in keyof ChampsDOp]: (o: Extract<GameOp, { op: K }>, target: Combatant, ctx: OpsCtx, avant: readonly GameOp[], rang: number) => DeDeclare<ChampsDOp[K]>[] } = {
  fall: (o, target, ctx): DeDeclare<ChampsDOp['fall']>[] => {
    const { hauteur, table } = hauteurDeChute(o, target, ctx);
    const { de } = degatsDeChute(catalogueDu(ctx));
    return [
      // MDG 13 l.684
      ...(enDes(hauteur)
        ? [{ champ: 'hauteur' as const, spec: hauteur.dice, libelle: table === undefined ? t('op.chute.deHauteur.sansTable') : t('op.chute.deHauteur', { table: findFallTable(table.id, catalogueDu(ctx))?.label ?? table.id }), unite: 'm' }]
        : []),
      ...(de ? [{ champ: 'degats' as const, spec: de, libelle: t('op.chute.deDegats') }] : []),
    ];
  },
  // MSRC 04 l.241
  reduceDiseaseDays: (o): DeDeclare<ChampsDOp['reduceDiseaseDays']>[] => (o.dice
    ? [{ champ: 'jours' as const, spec: o.dice, libelle: t('op.maladieRaccourcie.de'), unite: 'jours' }]
    : []),
  // RM 48 l.35
  abregerLaFracture: (o, _target, ctx): DeDeclare<ChampsDOp['abregerLaFracture']>[] =>
    [{ champ: 'jours', spec: { ...o.dice, n: o.dice.n + slBonus(ctx, o.dicePerSL) }, libelle: t('op.fractureAbregee.de'), unite: 'jours' }],
  // LRCC 23 l.303
  cureCriticalWound: (o, target): DeDeclare<ChampsDOp['cureCriticalWound']>[] => (o.sequelle || o.regeneration ? [] : target.caracteristiquesPerdues ?? []).flatMap(({ characteristic, regain }, rang) => (regain.soinDeCritique
    ? [{ champ: `regain.${rang}` as const, spec: regain.soinDeCritique, libelle: t('op.regainDeCaracteristique.de', { car: CHAR_LABELS[characteristic] }) }] : [])),
  // LDB 18 l.202
  fracturer: (o, target, ctx): DeDeclare<ChampsDOp['fracturer']>[] => {
    const { joursDus } = fractureDeLOp(o, target, ctx);
    return joursDus ? [{ champ: 'convalescence', spec: joursDus.de, libelle: t('op.fracture.deConvalescence'), unite: 'jours' }] : [];
  },
  rollThreshold: (o): DeDeclare<ChampsDOp['rollThreshold']>[] => [{ champ: 'jet', spec: { n: 1, sides: o.sides }, libelle: t('op.rollThreshold.de', { faces: o.sides }) }],
  // MDG 13 l.765
  removeShipPoste: (o, target, ctx): DeDeclare<ChampsDOp['removeShipPoste']>[] => {
    const { length } = postesDeLaFamille(target, o.familles, catalogueDu(ctx));
    return length > 1 ? [{ champ: 'poste' as const, spec: { n: 1, sides: length }, libelle: t('op.posteDeNavire.de') }] : [];
  },
  // AA 07 l.144 ; #7583
  disarm: (o, target, ctx): DeDeclare<ChampsDOp['disarm']>[] => {
    if (ctx.armeVisee || mainDuBras(o.loc ?? ctx.location) || armeDeLaMain(target, 'main') === armeDeLaMain(target, 'secondaire')) return [];
    return [{ champ: 'main', spec: { n: 1, sides: MAINS.length }, libelle: t('op.desarmement.deMain') }];
  },
  // HEPG 42 l.35
  damageArmour: (o, target, ctx) => {
    if (o.auHasard === undefined) return [];
    const cat = catalogueDu(ctx);
    const portes = paUnParUn(target, cat).length;
    const n = Math.min(portes, resolveFormula(o.auHasard, referentDuLancer(ctx.caster ?? target, target, cat), undefined, undefined, undefined, undefined, undefined, ctx, cat));
    return Array.from({ length: n }, (_, i) => ({ champ: `pa${i}` as const, spec: { n: 1, sides: portes - i }, libelle: t('op.paDetruit.de') })).filter(({ spec }) => spec.sides > 1);
  },
  // LDB 60 l.30
  detruireLObjet: (o, _target, ctx): DeDeclare<ChampsDOp['detruireLObjet']>[] => {
    const seuil = o.vise === 'armeVisee' && ctx.armeVisee && armeADetruire(o, ctx.armeVisee, catalogueDu(ctx)) ? solideSaveThreshold(ctx.armeVisee, catalogueDu(ctx)) : null;
    return seuil !== null && !sauvegardeImperdable(seuil) ? [{ champ: 'sauvegarde' as const, spec: { n: 1, sides: 10 }, libelle: t('op.objetDetruit.de', { n: seuil }) }] : [];
  },
  // VDM 11 l.273
  push: (o) => (o.direction === 'auHasard' ? [{ champ: 'direction', spec: { n: 1, sides: DIR8_ORDER.length }, libelle: t('op.poussee.deCap') }] : []),
  // LDB 18 l.330, l.334
  echecDExposition: (o, target): DeDeclare<ChampsDOp['echecDExposition']>[] => {
    const de = o.retire ? undefined : deDExposition(exposureFailureRank(target, o.volet));
    return de ? [{ champ: 'degats' as const, spec: de, libelle: t(o.volet === 'froid' ? 'exp.labelFroid' : 'exp.labelChaleur') }] : [];
  },
  // SWC 06 l.85
  scheduleRespawn: (o, _target, ctx): DeDeclare<ChampsDOp['scheduleRespawn']>[] => {
    if (!o.blessures) return [];
    const { de: { n, sides }, desParDR = 0 } = o.blessures;
    return [{
      champ: 'blessures', spec: { n: n + slBonus(ctx, { every: 1, amount: desParDR }), sides },
      libelle: t('op.reconstitution.deBlessures'), unite: 'Blessures', posee: true,
    }];
  },
  // CRB 047 l.69 ; Lustria 53 l.73
  objetPerdu: (o, target, ctx) => {
    const { length } = o.tirage === 'auHasard' ? objetsAPerdre(target, o, catalogueDu(ctx)) : [];
    return length > 1 ? [{ champ: 'objet', spec: { n: 1, sides: length }, libelle: t('op.objetPerdu.de') }] : [];
  },
  // TOS 28 l.115 ; EDOC 13 l.295
  perdreUnAcquis: (o, target, ctx) => {
    if (acquisDesigne(o)) return [];
    const cat = catalogueDu(ctx);
    if (o.aDefaut && !acquisAPerdre(target, o, cat).length) return demandesDeDes([o.aDefaut], target, { ...ctx, des: undefined }).map(({ cle, ...d }) => ({ champ: `defaut${cle}`, ...d }));
    return desDesAcquis(target, o, ctx, cat).flatMap((spec, i) => (spec.sides > 1 ? [{ champ: `acquis${i}`, spec, libelle: t('op.acquisPerdu.de') }] : []));
  },
  // ADE II 04 l.250
  poserDesQualites: (o, target, ctx, avant) => {
    const cat = catalogueDu(ctx);
    const nombre = o.enMunitions?.nombre;
    const munitions = enDes(nombre) && !ctx.sansMunitions && munitionDesQualites(o, enJeuApres(avant, target, ctx).objets[0], ctx.resolveTrapping, cat);
    return [
      ...('cible' in o ? desDesCibles(tablesDuTirage(o), cat) : []),
      ...(munitions ? [{ champ: 'enMunitions.nombre' as const, spec: nombre.dice, libelle: t('op.don.deNombre') }] : []),
    ];
  },
  grantTrait: (o, _target, ctx) => desDesCibles(tablesDuTirage(o), catalogueDu(ctx)),
  // ADE II 04 l.402-416 ; VDM 12 l.645-653
  giveTrapping: (o, _target, ctx, _avant, rang) => {
    const cat = catalogueDu(ctx);
    if (o.cible) return [deDeLaCible('cible', o.cible.id, cat)];
    const des: DeDeclare<ChampsDOp['giveTrapping']>[] = [];
    const { sortTire } = o;
    if (!sortTire) {
      const fiche = o.objet && (ctx.resolveTrapping?.(o.objet.id) ?? entreeDe('trappings', o.objet.id, cat));
      if (fiche) ecrireLeGrimoire({ capabilities: fiche.capabilities }, (champ, spec) => {
        des.push({ champ, spec, libelle: t('op.grimoire.de') });
        return ctx.des?.get(cleDeDe(rang, champ));
      }, cat);
      return des;
    }
    tirerLeSort(sortTire, (champ, spec) => {
      des.push({ champ, spec, ...(champ === 'sort' ? { libelle: t('op.sortTire.de') } : habillageDeLaTable(sortTire.table.id, 0, cat)) });
      return ctx.des?.get(cleDeDe(rang, champ));
    }, cat);
    return des;
  },
  // EDOC 13 l.276 ; EDOC 12 l.217, l.234 ; LDB 19 l.76-81
  rollMutation: (o, target, ctx, _avant, rang) => {
    const cat = catalogueDu(ctx);
    const des: DeDeclare[] = [];
    const nommee = tableDeMutationTiree(target, o.table?.id, (table, spec) => {
      des.push({ champ: table, spec, libelle: t('step.dissolution'), table: { tableId: table, mod: 0, enjeu: combatStakeRef('mutation-nature', undefined, cat) } });
      return ctx.des?.get(cleDeDe(rang, table));
    }, cat);
    const m = nommee === undefined ? undefined : tirerLaMutation(nommee, (table, spec) => {
      des.push({ champ: table, spec, libelle: mutationTablePlayerLabel(table, cat), table: { tableId: table, mod: 0, enjeu: combatStakeRef('mutation-tableau', undefined, cat) } });
      return ctx.des?.get(cleDeDe(rang, table));
    }, cat);
    return [...des, ...(m ? desDesCibles(tablesDeCiblesDe(m), cat) : [])].map((d) => ({ ...d, deuxJets: 'mutation' }));
  },
  effetDurable: (o, _target, ctx) => {
    const cat = catalogueDu(ctx);
    return o.mutation ? desDesCibles(tablesDeCiblesDe(garanti(mutationById(o.mutation.id, cat), o.mutation.id, 'mutation')), cat) : [];
  },
  deitySkillMod: (o, target, ctx) => {
    const cat = catalogueDu(ctx);
    const { length } = o.pick === 'all' ? [] : deitySkills(ctx.divinite ?? priestCult(target, cat), cat);
    return length > 1 ? [{ champ: 'competence', spec: { n: 1, sides: length }, libelle: t('op.competenceDuDieu.de') }] : [];
  },
  // EDOC 13 l.507 ; TT 11 l.80
  oublierLeSort: (o, target, ctx) => {
    const { length } = o.auHasard ? sortsAOublier(target, catalogueDu(ctx)) : [];
    return length > 1 ? [{ champ: 'sort', spec: { n: 1, sides: length }, libelle: t('op.sortOublie.de') }] : [];
  },
  // MDG 14 l.143 ; MDG 15 l.85
  jauge: (o, target, ctx, avant) => {
    const cat = catalogueDu(ctx);
    const jauge = jaugeDuCatalogue(o.jauge.id, cat);
    if (!tientLaJauge(target, jauge, cat)) return [];
    const de = (spec: DiceSpec | undefined): DeDeclare<'jauge'>[] => (spec ? [{ champ: 'jauge', spec, libelle: dataLabel(jauge.label) }] : []);
    if ('score' in o && o.score !== undefined) return [];
    if (!('facteur' in o) || o.facteur === undefined) return de(typeof o.delta === 'object' && 'sign' in o.delta && o.delta.dice.n ? o.delta.dice : undefined);
    const { id } = o.facteur;
    const dejaDit = jauge.uneFois && avant.some((v) => v.op === 'jauge' && v.jauge.id === jauge.id && 'facteur' in v && v.facteur?.id === id);
    return dejaDit ? [] : de(deDuFacteur(etatDeLaJauge(target.jauges, jauge), jauge, facteurDeLaJauge(jauge, id)));
  },
  // LDB 13 l.137-145 ; DSLF 030 l.38
  wounds: (o, _target, ctx): DeDeclare<ChampsDOp['wounds']>[] => (o.localisationAuHasard || (o.projectile && tireSaLocalisation(o, ctx)) ? [{ champ: 'localisation' as const, spec: { n: 1, sides: 100 }, libelle: t('op.blessures.deLocalisation') }]
    : o.apFrom === 'jambe' ? [{ champ: 'jambe' as const, spec: { n: 1, sides: JAMBES.length }, libelle: t('op.blessures.deJambe') }] : []),
  // LDB 09 l.475 ; CRB 028 l.212
  intoxicate: (o, target, ctx, avant): DeDeclare<ChampsDOp['intoxicate']>[] => {
    const cat = catalogueDu(ctx);
    const verres = avant.filter((v) => v.op === 'intoxicate');
    return tireLeTableau(target, o, ctx.issue?.sl, cat, verres) ? [{ champ: 'ivresse' as const, spec: deDuTableauDIvresse(o, cat), libelle: t('op.ivresse.de') }] : [];
  },
  rollTable: (o, target, ctx, avant, rang) => {
    const cat = catalogueDu(ctx);
    const { objets, ...vu } = enJeuApres(avant, target, ctx);
    return [...desDuTirage(o, ctx, (champ) => ctx.des?.get(cleDeDe(rang, champ)), objets)].flatMap(({ champ, mod, rolled, rangee, decision }): DeDeclare[] => {
      const de = o.table && o.rangee !== undefined ? [] : [{ champ, ...demandeDuTirage(o, mod, decision, cat) }];
      if (!rangee) return de;
      const dessous = { ...vu.ctx, rolled, des: sousVueDesDes(ctx.des, cleDeDe(rang, champ)), ...(o.table && o.sansMunitions ? { sansMunitions: true as const } : {}) };
      return [...de, ...demandesDeDes(rangee.ops, vu.target, dessous).map(({ cle, ...d }) => ({ champ: `${champ}${cle}`, ...d }))];
    });
  },
};

/** L'unité que compte le dé d'un champ de temps d'op. */
const UNITES_DE_TEMPS: Readonly<Record<string, string>> = {
  durationRounds: 'Rounds', rounds: 'Rounds', durationMinutes: 'minutes', minutes: 'minutes', durationHours: 'heures', hours: 'heures',
  durationDays: 'jours', days: 'jours', jours: 'jours', durationWeeks: 'semaines', weeks: 'semaines',
};

type HabillageDeDe = Pick<DeDeclare, 'libelle' | 'unite' | 'posee'>;

/** Ce que décide le dé au chemin `chemin` de l'op `op` : son libellé, son unité quand le dé la compte seul (un produit ou une somme en change),
 *  et si l'auteur de l'effet le jette (`posee`). */
function habillageDuDe(op: GameOp['op'], chemin: string): HabillageDeDe {
  const [champ, ...sous] = chemin.split('.');
  const { unite, ...reste } = habillageDuChamp(op, champ);
  return sous.includes('times') || sous.includes('sum') || unite === undefined ? reste : { ...reste, unite };
}

function habillageDuChamp(op: GameOp['op'], champ: string): HabillageDeDe {
  switch (`${op}.${champ}`) {
    case 'wounds.amount': return { libelle: t('op.blessures.de'), unite: 'Dégâts', posee: true };
    case 'heal.amount': return { libelle: t('op.soin.de'), unite: 'Blessures' }; // MSRC 04 l.213
    case 'condition.value': return { libelle: t('op.etat.dePions'), unite: 'pions' };
    case 'charDamage.amount': return { libelle: t('op.caracteristique.dePerte') };
    case 'amputer.unites': return { libelle: t('op.amputation.de') };
    case 'push.meters': return { libelle: t('op.poussee.de'), unite: 'm' };
    case 'giveTrapping.count': return { libelle: t('op.don.deNombre') };
    case 'money.montant': return { libelle: t('op.argent.de') };
    case 'emprisonner.terme': return { libelle: t('op.peine.de') };
    case 'navireMod.jusqua': return { libelle: t('op.differe.deDuree'), unite: 'jours' };
    case 'cargaison.enc': return { libelle: t('op.cargaison.deTrouvee'), unite: 'Enc' }; // MDG 15 l.163, l.169
    case 'cargaison.perdueEnc': case 'cargaison.perteAuDechargement': return { libelle: t('op.cargaison.dePerdue'), unite: 'Enc' }; // MDG 15 l.250
    case 'provisions.rations': return { libelle: t('op.provisions.deVivres'), unite: 'rations' };
    case 'provisions.jours': return { libelle: t('op.provisions.deVivres'), unite: 'jours' };
    case 'provisions.eauTonneaux': return { libelle: t('op.provisions.deEau'), unite: 'tonneaux' };
    case 'equipage.delta': return { libelle: t('op.equipage.de'), unite: 'marins' }; // MDG 15 l.245
    case 'summon.count': return { libelle: t('op.invocation.deNombre'), posee: true };
    case 'zone.durationRounds': return { libelle: t('op.zone.deDuree'), unite: 'Rounds', posee: true }; // #4202
    case 'augmentWeapon.durationRounds': return { libelle: t('op.armeAugmentee.deDuree'), unite: 'Rounds', posee: true }; // ZI 13 l.477
    case 'scheduleRespawn.delayDays': return { libelle: t('op.reconstitution.deDelai'), unite: 'jours', posee: true }; // Middenheim 04 p.115
    case 'scheduleRespawn.delayRounds': return { libelle: t('op.reconstitution.deDelai'), unite: 'Rounds', posee: true }; // SWC 06 l.85
    case 'scheduleRespawn.count': return { libelle: t('op.reconstitution.deNombre'), posee: true };
  }
  // MSRC 04 l.211 ; LDB 71 l.24
  const temps = op === 'delayed' ? TEMPS_DU_DIFFERE.find((x) => x.champ === champ) : undefined;
  if (temps) {
    return { libelle: t(estUnDelai(temps.champ) ? 'op.differe.deDelai' : 'op.differe.deDuree'), unite: temps.minutes === 1 ? 'minutes' : temps.minutes === 60 ? 'heures' : 'jours' };
  }
  const unite = UNITES_DE_TEMPS[champ];
  return unite ? { libelle: t('op.differe.deDuree'), unite } : { libelle: t('op.quantite.de') };
}

type ChampsDe<O> = O extends unknown ? Extract<keyof O, string> : never;

/** Les champs dont `appliquerAuNavire` (`noyau/navireOps.ts`) résout la formule en jouant une op À BORD ; ceux qu'elle garde
 *  pour plus tard, et ceux des Flows qu'elle porte, demandent leurs dés quand ils se jouent. MDG 15 l.83-125, l.132-262 */
const FORMULES_A_BORD: { readonly [K in OpABord['op']]: readonly ChampsDe<Extract<OpABord, { op: K }>>[] } = {
  jauge: ['delta'], shipCritical: ['count'], navireMod: ['jusqua'], meteoImposee: ['jours', 'heures', 'minutes'],
  cargaison: ['perteAuDechargement', 'perdueEnc', 'enc'], provisions: ['rations', 'eauTonneaux', 'jours'], equipage: ['delta'],
  perilDeMer: [], navireHostile: [], infestation: [], combatEnMer: [], commission: ['montant'], constructeurDEscale: [], rationsDEscale: ['montant'],
};

/** Visite chaque dé des formules de l'op `o`, à son chemin depuis elle, hors ceux des ops qu'elle porte (rangées, zone,
 *  effets différés) : une op portée demande les siens quand elle se joue ; un passif d'`effetDurable`, à la pose de l'effet. `poser` met une valeur à la place du dé. #7587 */
function visiterLesDes(o: GameOp, voir: (champ: string, spec: DiceSpec | DesAuDR, poser: (valeur: number) => void) => void): void {
  const parcourir = (parent: object, chemin: readonly string[]): void => {
    for (const [cle, v] of Object.entries(parent)) {
      if (typeof v !== 'object' || v === null || ('op' in v && !(o.op === 'effetDurable' && chemin[0] === 'passive'))) continue;
      const ici = [...chemin, cle];
      if ('dice' in v && Object.keys(v).length === 1) voir(ici.join('.'), v.dice, (valeur) => { (parent as Record<string, unknown>)[cle] = valeur; });
      else parcourir(v, ici);
    }
  };
  if (!estOpABord(o)) { parcourir(o, []); return; }
  for (const champ of FORMULES_A_BORD[o.op]) {
    const formule = (o as Record<string, unknown>)[champ];
    if (typeof formule !== 'object' || formule === null) continue;
    const porte = { [champ]: formule };
    parcourir(porte, []);
    if (porte[champ] !== formule) (o as Record<string, unknown>)[champ] = porte[champ];
  }
}

/** Le champ du dé qui suit, à la relance de celui de `champ` (`DiceSpec.relanceAuMax`). */
const champDuDeSuivant = (champ: string): string => `${champ}+`;

/** Les dés des formules que l'op `o` résout sous les DR `drs`, ceux d'une somme grossis au DR (`dicePerSL`). Une chute et les munitions d'une Qualité disent elles-mêmes les leurs
 *  (`DES_DUNE_OP`) ; les attaques subies se jouent hors d'elle. Un dé de l'op de `rang` qui se relance en demande un autre à
 *  chaque chute sur sa plus haute face (`des`). CRB 067 l.436 */
function desDesFormules(o: GameOp, drs: DrsDuCtx & Pick<OpsCtx, 'des'> = {}, rang = 0): DeDeclare[] {
  if (o.op === 'fall' || estOpDAttaquesSubies(o)) return [];
  const des: DeDeclare[] = [];
  const enPlus = o.op === 'money' ? slBonus(drs, o.dicePerSL) : 0; // VDM 05 l.506
  visiterLesDes(o, (champ, ecrit) => {
    const spec = desTires(ecrit, drs);
    if (!spec || (o.op === 'poserDesQualites' && champ === 'enMunitions.nombre')) return;
    const habillage = habillageDuDe(o.op, champ);
    for (let suivant: string | undefined = champ; suivant !== undefined;) {
      des.push({ champ: suivant, spec: enPlus ? { ...spec, n: spec.n + enPlus } : spec, ...habillage });
      suivant = appelleUnAutreDe(spec, drs.des?.get(cleDeDe(rang, suivant)) ?? 0) ? champDuDeSuivant(suivant) : undefined;
    }
  });
  return des;
}

/** Les ops `ops`, chaque dé de formule tombé à la porte (`des`, `cleDeDe`) remplacé par sa valeur : mute `ops`. */
export function poserLesDes(ops: readonly GameOp[], des: ReadonlyMap<string, number>): void {
  ops.forEach((o, rang) => visiterLesDes(o, (champ, _spec, poser) => {
    let total: number | undefined;
    for (let suivant = champ, valeur = des.get(cleDeDe(rang, suivant)); valeur !== undefined; suivant = champDuDeSuivant(suivant), valeur = des.get(cleDeDe(rang, suivant))) total = (total ?? 0) + valeur;
    if (total !== undefined) poser(total);
  }));
}

/** Ce que rend `corps`, PUR, sur les dés `des` tombés pour l'op de rang 0 : son `rendu`, ou la demande du premier dé qui lui
 *  manque, quand l'état du monde dit seul lesquels il faut. */
export function surLesDesTombes<T>(
  des: ReadonlyMap<string, number> | undefined, corps: (tirer: (champ: string, libelle: PlayerText) => LancerUnDe) => T,
): { manque: DemandeDe } | { manque?: undefined; rendu: T } {
  const manquants: DemandeDe[] = [];
  const rendu = corps((champ, libelle) => (spec) => {
    const cle = cleDeDe(0, champ);
    const tombe = des?.get(cle);
    if (tombe === undefined) manquants.push({ cle, spec, libelle });
    return tombe ?? totalDuDe(spec, spec.n);
  });
  return manquants.length ? { manque: manquants[0] } : { rendu };
}

/** LES DÉS qu'une op du MONDE (sans cible `Combatant`, `noyau/opsDuMonde.ts`) déclare, PAR NOM : le pendant de
 *  `ChampsDOp` pour les ops que l'état du monde joue une fois. */
interface ChampsDOpDuMonde {
  tirageDeDivinite: 'divinite';
  parChance: 'chance';
}

/** DÉCLARATION des dés d'une op du MONDE (#1508) : même canal que `DES_DUNE_OP` (même clé `cleDeDe`, même `DemandeDe`,
 *  même porte), sans porteur — `demandesDeDesDuMonde` l'énumère pour ouvrir l'étape de dé de monde, l'op relit le dé
 *  posé. */
const DES_DUNE_OP_DU_MONDE: { [K in keyof ChampsDOpDuMonde]: (o: Extract<GameOp, { op: K }>) => DeDeclare<ChampsDOpDuMonde[K]>[] } = {
  // CRB 046 l.9
  tirageDeDivinite: (o) => [{ champ: 'divinite', spec: { n: 1, sides: o.dieux.length }, libelle: t('op.tirageDeDivinite.de') }],
  // Lustria 87 l.83
  parChance: (o) => [{ champ: 'chance', spec: { n: 1, sides: 100 }, libelle: t('op.parChance.de', { chance: o.chance }) }],
};

/** DÉS QUE CES OPS DU MONDE DEMANDENT À LA PORTE (#1508) : l'énumération de `DES_DUNE_OP_DU_MONDE`, puis les dés de leurs
 *  formules (`desDesFormules`), au format de `demandesDeDes`. PURE. */
export function demandesDeDesDuMonde(ops: readonly GameOp[]): DemandeDe[] {
  const decl = DES_DUNE_OP_DU_MONDE as Partial<Record<GameOp['op'], (op: GameOp) => DeDeclare[]>>;
  return ops.flatMap((o, rang) => [...(decl[o.op]?.(o) ?? []), ...desDesFormules(o, {})]
    .map((d) => ({ cle: cleDeDe(rang, d.champ), spec: d.spec, libelle: d.libelle, ...(d.unite ? { unite: d.unite } : {}) })));
}

/** L'op `o` vise-t-elle `cible` par ses Groupes (`onlyGroups`) ? */
export const viseLeGroupe = (o: { onlyGroups?: readonly string[] }, cible: Combatant, cat: Catalogue): boolean =>
  !o.onlyGroups || o.onlyGroups.some((g) => groupMatch(g, groupesDe(cible, cat), cat));

/** La clé du dé qui tire le bras visé par une liste d'ops (`OpsCtx.membreAleatoire`). CRB 038 l.160 */
const CLE_DU_MEMBRE = 'membre';

/** Le bras de `target` que visent des ops au membre tiré : le seul qu'il porte, ou celui de son dé tombé (`des`). CRB 038 l.160 */
export function brasVise(target: Combatant, des: OpsCtx['des'], cat: Catalogue): HitLocation {
  const bras = brasPresents(target, cat);
  return garanti(bras[bras.length > 1 ? garanti(des?.get(CLE_DU_MEMBRE), target.id, 'dé du bras visé') - 1 : 0], target.id, 'bras visé');
}

/** Les dés que les ops `ops` demandent à la porte sur `target`, ni tirés ni appliqués : ceux que chacune déclare
 *  (`DES_DUNE_OP`, jugée après celles qui la précèdent) et ceux de ses formules (`desDesFormules`). Une op qui ne vise pas
 *  `target` (`viseLeGroupe`) et une op du monde (`demandesDeDesDuMonde`) n'en demandent aucun ; une op portée demande les siens quand elle se joue. LÈVE sur une donnée
 *  malformée (table de chute inconnue, coque absente), avant qu'aucune op ne s'applique. #1508 ; #7587 */
export function demandesDeDes(ops: readonly GameOp[], target: Combatant, ctx: OpsCtx): DemandeDe[] {
  if (ctx.membreAleatoire) {
    const { membreAleatoire: _, ...situe } = ctx;
    const [bras, ...autres] = brasPresents(target, catalogueDu(ctx));
    const de = { cle: CLE_DU_MEMBRE, spec: { n: 1, sides: autres.length + 1 }, libelle: t('op.membreVise.de') };
    return [...(autres.length ? [de] : []), ...demandesDeDes(ops, target, { ...situe, location: bras })];
  }
  return ops.flatMap((o, rang) => (estOpDuMonde(o) || ('onlyGroups' in o && !viseLeGroupe(o, target, catalogueDu(ctx))) ? []
    : [...desDeclaresDe(o, target, ctx, ops.slice(0, rang), rang), ...desDesFormules(o, ctx, rang)]
      .map(({ champ, ...d }) => ({ cle: cleDeDe(rang, champ), ...d }))));
}

/** Une formule de l'op `o` porte-t-elle un dé, au DR ou non ? */
function porteUnDe(o: GameOp): boolean {
  let vu = false;
  if (o.op !== 'fall' && !estOpDAttaquesSubies(o)) visiterLesDes(o, () => { vu = true; });
  return vu;
}

/** L'op `op` demande-t-elle un dé à la porte (`demandesDeDes`) ? Jugée sans cible ni contexte : un appelant choisit son
 *  chemin avant d'avoir de quoi l'annoncer ; sous `cat`, le grimoire que donne `giveTrapping` compte. #1508 ; VDM 12 l.645-653 */
export function opDemandeUnDe(op: GameOp, cat?: Catalogue): boolean {
  switch (op.op) {
    case 'wounds': return !!op.projectile || op.localisationAuHasard !== undefined || op.apFrom === 'jambe' || porteUnDe(op);
    case 'reduceDiseaseDays': return op.dice !== undefined;
    case 'cureCriticalWound': return !op.sequelle && !op.regeneration;
    case 'objetPerdu': return op.tirage === 'auHasard';
    case 'perdreUnAcquis': return op.auHasard === true || (!acquisDesigne(op) && op.aDefaut !== undefined && opDemandeUnDe(op.aDefaut));
    case 'damageArmour': return op.auHasard !== undefined;
    case 'oublierLeSort': return op.auHasard === true;
    case 'push': return op.direction === 'auHasard' || porteUnDe(op);
    case 'deitySkillMod': return op.pick !== 'all';
    case 'effetDurable': return op.mutation !== undefined || porteUnDe(op);
    case 'poserDesQualites': case 'grantTrait': return ('cible' in op && op.cible !== undefined) || ('enMunitions' in op && enDes(op.enMunitions?.nombre)) || porteUnDe(op);
    case 'giveTrapping': return op.cible !== undefined || op.sortTire !== undefined
      || (!!cat && !!op.objet && itemCapability({ capabilities: entreeDe('trappings', op.objet.id, cat)?.capabilities }, 'isGrimoire')) || porteUnDe(op);
    default: return op.op in DES_DUNE_OP || op.op in DES_DUNE_OP_DU_MONDE || porteUnDe(op);
  }
}

/** Les dés déclarés, typés par les champs de l’op consommée, jugée sur `target` après les ops `avant` de la même liste
 *  (aucune quand `target` les a déjà reçues). */
export function desDeclaresDe<O extends GameOp>(o: O, target: Combatant, ctx: OpsCtx, avant?: readonly GameOp[], rang?: number): DeDeclare<ChampsDOp[Extract<O['op'], keyof ChampsDOp>]>[];
export function desDeclaresDe(o: GameOp, target: Combatant, ctx: OpsCtx, avant: readonly GameOp[] = [], rang = 0): DeDeclare[] {
  const decl = (DES_DUNE_OP as Partial<Record<GameOp['op'], (op: GameOp, t: Combatant, c: OpsCtx, a: readonly GameOp[], rang: number) => DeDeclare[]>>)[o.op];
  return decl ? decl(o, target, ctx, avant, rang) : [];
}

/** L'op joue-t-elle l'objet que vise le sort (`SpellData.cibleObjet`) ? */
export const joueLObjetVise = (n: { op?: unknown; tirage?: unknown; quoi?: unknown; objet?: unknown; cibleObjet?: unknown; reprendre?: unknown; de?: unknown }): boolean =>
  n.op === 'reparerUnObjet' || n.op === 'prixFeint' || (n.op === 'horsDuMonde' && !n.reprendre) || ((n.op === 'poserLEtatDeLObjet' || n.op === 'transformerLObjet' || (n.op === 'prendreEnMain' && n.de !== 'sol') || (n.op === 'objetPerdu' && n.tirage === 'vise')) && n.cibleObjet === undefined && n.objet === undefined) || (n.op === 'reveler' && n.quoi === 'objet' && n.objet === undefined);
