/** Les familles d'ops, par ce qui les joue : le navire, le monde, l'intermède, le combat. */

import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { ARG_TEMPLATE } from './indiceDeLInstance';


/** Les ops de NAVIRE : résolues sur la seule cible `navire` d'une feuille de scène (`noyau/navireOps.ts`), inertes
 *  partout ailleurs ; seule une famille mécanique au régime `opsDuNavire` les admet (`data/schemas/grammaire/mecanique/`).
 *  #5663 */
export const OPS_DU_NAVIRE = ['shipCritical', 'navireMod', 'cargaison', 'provisions', 'equipage', 'perilDeMer', 'navireHostile', 'infestation', 'combatEnMer', 'commission', 'constructeurDEscale', 'rationsDEscale'] as const satisfies readonly GameOp['op'][];
/** Le nom d'une op de `OPS_DU_NAVIRE`. */
export type NomDOpDuNavire = (typeof OPS_DU_NAVIRE)[number];
/** Une op de `OPS_DU_NAVIRE`. */
export type OpDuNavire = Extract<GameOp, { op: NomDOpDuNavire }>;
/** `op` nomme-t-il une op de `OPS_DU_NAVIRE` ? */
export const estNomDOpDuNavire = (op: string): boolean => (OPS_DU_NAVIRE as readonly string[]).includes(op);
/** L'op de MÉTÉO : sur la cible `navire` d'une feuille de scène, le temps qu'il fait au navire (`noyau/navireOps.ts`) ; ailleurs,
 *  le ciel du lieu (`OpsCtx.onMeteo`). MDG 79 l.73 ; TOS 28 l.164 */
export const estNomDeMeteo = (op: string): op is 'meteoImposee' => op === 'meteoImposee';
/** Les ops qu'`appliquerAuNavire` (`noyau/navireOps.ts`) résout sur le navire : celles de NAVIRE, la météo, et l'op `jauge` d'une
 *  jauge que tient un navire, celle d'un personnage étant jouée par `applyOps`. */
const estNomDOpABord = (op: string): boolean => op === 'jauge' || estNomDeMeteo(op) || estNomDOpDuNavire(op);
/** Une op qui se joue à bord : celles du navire, la jauge et la météo imposée. */
export type OpABord = OpDuNavire | Extract<GameOp, { op: 'jauge' | 'meteoImposee' }>;
/** `o` se joue-t-elle à bord (`OpABord`) ? */
export const estOpABord = (o: GameOp): o is OpABord => estNomDOpABord(o.op);

/** Une op dont se lisent les listes imbriquées (`opsJoueesEnPlace`) : celle du moteur comme celle de l'auteur. */
export type OpParcourue = { readonly op: string; readonly jauge?: { readonly id: string }; readonly table?: { readonly id: string }; readonly entries?: readonly { readonly ops: readonly OpParcourue[] }[]; readonly seuils?: readonly { readonly ops: readonly OpParcourue[] }[]; readonly ops?: readonly OpParcourue[] };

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
 *  programme ; `applyOps` laisserait les unes et l'autre inertes. MDG 79 l.85, l.176 ; #5663 #5676 */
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
const OPS_D_INTERMEDE_DES_HEROS = ['perteDeBourse', 'revenusDIntermede', 'revenusInterdits', 'depotsDIntermede', 'activitesDIntermede', 'planquePillee', 'failliteBancaire', 'coutDActivite', 'activiteOfferte', 'modificateurDActivite', 'depotsRestreints', 'argentParEchelon', 'reparerUnObjet', 'faveurAcquise', 'faveurAcquittee', 'inversionDuJet', 'devoirsDuPouvoirLeves', 'financerUneExpedition', 'retarderLOuvrage', 'recommencerLOuvrage', 'avancerLOuvrage', 'commanderUnOuvrage', 'modificateurDuMarche', 'revenusObliges', 'financementInterdit', 'niveauProvisoire', 'interetOffert'] as const satisfies readonly GameOp['op'][];
/** Les ops d'INTERMÈDE : jouées sur l'état de l'intermède en cours (`noyau/opsDuMonde.ts`), inertes dans `applyOps` ;
 *  `activitesDuGroupe` dépense le budget du groupe à chaque jeu. LDB 22 */
const OPS_D_INTERMEDE = [...OPS_D_INTERMEDE_DES_HEROS, 'activitesDuGroupe'] as const satisfies readonly GameOp['op'][];
/** Une op de `OPS_D_INTERMEDE`. */
export type OpDIntermede = Extract<GameOp, { op: (typeof OPS_D_INTERMEDE)[number] }>;
/** `o` est-elle une op de `OPS_D_INTERMEDE` ? */
export const estOpDIntermede = (o: GameOp): o is OpDIntermede => (OPS_D_INTERMEDE as readonly string[]).includes(o.op);
/** Les ops d'intermède jouées une fois, au dénouement des Événements (`denouementDuTirage`, `noyau/interlude/evenement.ts`). LDB 22 l.36, l.52, l.87 */
const OPS_DU_DENOUEMENT = ['perteDeBourse', 'activitesDIntermede', 'failliteBancaire'] as const satisfies readonly (typeof OPS_D_INTERMEDE_DES_HEROS)[number][];
/** `op` se joue-t-elle au dénouement des Événements (`OPS_DU_DENOUEMENT`) ? */
export const joueeAuDenouement = (op: GameOp['op']): boolean => (OPS_DU_DENOUEMENT as readonly string[]).includes(op);
/** Les ops d'intermède de PÉRIODE DE L'ENTREPRISE : posées sur l'Entreprise du héros visé (`Entreprise.periode`), comme
 *  toute op de Revenus à `investisseurs` (`noyau/opsDIntermede.ts`). ADE3 09 l.115, l.135 */
const OPS_DE_PERIODE_DE_L_ENTREPRISE = ['niveauProvisoire', 'interetOffert'] as const satisfies readonly (typeof OPS_D_INTERMEDE_DES_HEROS)[number][];
/** `o` est-elle une op de `OPS_DE_PERIODE_DE_L_ENTREPRISE` ? */
export const estOpDePeriodeDeLEntreprise = (o: GameOp): boolean => (OPS_DE_PERIODE_DE_L_ENTREPRISE as readonly string[]).includes(o.op);

/** Les ops de la BÊTE : jouées sur la bête liée de la liste qui les porte (`ContexteDuMonde.bete`) ou, sans elle, sur
 *  les bêtes de chaque héros visé (`noyau/incidentsDeBetes.ts`), inertes dans `applyOps`. LDB 22 l.24, l.103 ;
 *  EDOC 043 l.32 */
const OPS_DE_LA_BETE = ['incidentDeBete', 'sequelleDeMonte'] as const satisfies readonly GameOp['op'][];
/** Une op de `OPS_DE_LA_BETE`. */
export type OpDeLaBete = Extract<GameOp, { op: (typeof OPS_DE_LA_BETE)[number] }>;
/** `o` est-elle une op de `OPS_DE_LA_BETE` ? */
export const estOpDeLaBete = (o: GameOp): o is OpDeLaBete => (OPS_DE_LA_BETE as readonly string[]).includes(o.op);

/** Op de la BOURSE DU GROUPE (`money` à `groupe`) : résolue une fois par la feuille de scène qui la porte
 *  (Effet `ops`, `noyau/effets/`), inerte dans `applyOps`. */
export const estOpDeLaBourseDuGroupe = (o: GameOp): o is Extract<GameOp, { op: 'money' }> => o.op === 'money' && o.groupe !== undefined;

/** L'op des PX : jouée une fois sur les héros que vise la feuille de scène qui la porte, leurs Hommes de main compris
 *  (`noyau/opsDuMonde.ts`), inerte dans `applyOps`. LDB 75 l.11 ; CRB 101 l.17 */
export const estOpDePx = (o: GameOp): o is Extract<GameOp, { op: 'px' }> => o.op === 'px';

/** Op du PAIEMENT EN OBJETS du groupe : résolue une fois par la feuille de scène qui la porte (Effet `ops`,
 *  `noyau/effets/`), inerte dans `applyOps`. */
export const estOpDuPaiementEnObjets = (o: GameOp): o is Extract<GameOp, { op: 'payerEnObjets' }> => o.op === 'payerEnObjets';

/** Op du FRET D'UN LIEU, celui du groupe par défaut : résolue une fois par la feuille de scène qui la porte (`apporterDuFret`,
 *  `noyau/etatsDesLieux.ts`), inerte dans `applyOps`. Lustria 86 l.40 */
export const estOpDuFretDuLieu = (o: GameOp): o is Extract<GameOp, { op: 'apporterDuFret' }> => o.op === 'apporterDuFret';

/** Op d'un HABITANT d'une ville : résolue une fois par la feuille de scène qui la porte (`jouerLOpDHabitant`, `noyau/habitantsDeVille.ts`), inerte dans
 *  `applyOps`. MyEdO/game#8169 */
export const estOpDHabitant = (o: GameOp): o is Extract<GameOp, { op: 'changerUnHabitant' }> => o.op === 'changerUnHabitant';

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
/** Une op de `OPS_DES_LIEUX`. */
export type OpDesLieux = Extract<GameOp, { op: (typeof OPS_DES_LIEUX)[number] }>;
/** `o` est-elle une op de `OPS_DES_LIEUX` ? */
export const estOpDesLieux = (o: GameOp): o is OpDesLieux => (OPS_DES_LIEUX as readonly string[]).includes(o.op);

/** L'op du TIRAGE COMMUN : une rangée de table tirée une fois à la porte, ses ops jouées sur chaque héros visé ; inerte
 *  dans `applyOps`. Lustria 87 l.51 */
export const estOpDeTirageCommun = (o: GameOp): o is Extract<GameOp, { op: 'tirageCommun' }> => o.op === 'tirageCommun';

/** Op du MARCHÉ D'UN PORT : résolue une fois par la feuille de scène qui la porte (Effet `ops`,
 *  `noyau/effets/`), inerte dans `applyOps`. */
export const estOpDuMarche = (o: GameOp): o is Extract<GameOp, { op: 'marcheDuPort' }> => o.op === 'marcheDuPort';
/** L'op du DIEU TIRÉ : un dé du MONDE (`demandesDeDesDuMonde`), puis ses ops sur les dévots ; inerte dans `applyOps`.
 *  CRB 046 l.9 */
export const estOpDeTirageDeDivinite = (o: GameOp): o is Extract<GameOp, { op: 'tirageDeDivinite' }> => o.op === 'tirageDeDivinite';
/** Les ops de la TENUE : jouées sur la carte, les attitudes et la faction de la compagnie du groupe de l'état
 *  (`noyau/tenueFlow.ts`), inertes dans `applyOps`. MSRC 40 l.178 ; #5473 ; #5474 */
const OPS_DE_LA_TENUE = ['changerDeTenant', 'presenceDeFaction', 'peuplerLeLieu', 'poserAttitude', 'changerDeFaction'] as const satisfies readonly GameOp['op'][];
/** Une op de `OPS_DE_LA_TENUE`. */
export type OpDeLaTenue = Extract<GameOp, { op: (typeof OPS_DE_LA_TENUE)[number] }>;
/** `o` est-elle une op de `OPS_DE_LA_TENUE` ? */
export const estOpDeLaTenue = (o: GameOp): o is OpDeLaTenue => (OPS_DE_LA_TENUE as readonly string[]).includes(o.op);
/** L'op du DÉPLACEMENT : jouée sur la position de la compagnie du groupe (`noyau/lieuFlow.ts`), inerte dans `applyOps`.
 *  #5474 */
export type OpDeDeplacement = Extract<GameOp, { op: 'deplacerCompagnie' }> & { vers: object | null };
/** `o` déplace-t-elle la compagnie vers une destination déjà nommée ? */
export const estOpDeDeplacement = (o: GameOp): o is OpDeDeplacement => o.op === 'deplacerCompagnie' && o.vers !== ARG_TEMPLATE;
/** Les ops de l'ENTREPRISE : jouées sur l'Entreprise de chaque héros visé (`entrepriseDuHeros`, `noyau/opsDuMonde.ts`), ou sur son prêt,
 *  inertes dans `applyOps`. ADE3 07 l.27-29 ; ADE3 09 */
const OPS_DE_L_ENTREPRISE = [
  'rembourser', 'interetMajore', 'refuserLePret', 'entrepriseSaisie', 'faveurAuCreancier', 'interetMultiplie', 'niveauPerdu', 'detteReduite', 'entrepriseRachetee', 'bienDeLEntreprise', 'graceDuCulte', 'competenceAuChoix', 'creancierChange',
  'evenementDeLaSorte', 'statutDeSource', 'sourceInventee', 'modDeGain', 'suiteDEvenement', 'suiteLevee', 'faveurRabaissee', 'marquer', 'demarquer',
  'adherer', 'quotaAcquitte', 'mettreAuTravail', 'rivalite',
] as const satisfies readonly GameOp['op'][];
/** Une op de `OPS_DE_L_ENTREPRISE`. */
export type OpDeLEntreprise = Extract<GameOp, { op: (typeof OPS_DE_L_ENTREPRISE)[number] }>;
/** `o` est-elle une op de `OPS_DE_L_ENTREPRISE` ? */
export const estOpDeLEntreprise = (o: GameOp): o is OpDeLEntreprise => (OPS_DE_L_ENTREPRISE as readonly string[]).includes(o.op);
/** Les ops de la JUSTICE : jouées sur le casier et la détention de chaque héros visé (`noyau/justiceFlow.ts`), inertes dans
 *  `applyOps`. DSLF 085 ; DSLF 090 ; DSLF 095 */
const OPS_DE_LA_JUSTICE = ['delit', 'delitSolde', 'horsLaLoi', 'emprisonner', 'liberer', 'mandat'] as const satisfies readonly GameOp['op'][];
/** Une op de `OPS_DE_LA_JUSTICE`. */
export type OpDeLaJustice = Extract<GameOp, { op: (typeof OPS_DE_LA_JUSTICE)[number] }>;
/** `o` est-elle une op de `OPS_DE_LA_JUSTICE` ? */
export const estOpDeLaJustice = (o: GameOp): o is OpDeLaJustice => (OPS_DE_LA_JUSTICE as readonly string[]).includes(o.op);
/** L'op de la PISTE : la chasse de la compagnie de chaque héros visé avance d'un pas (`noyau/chasse.ts`) ; inerte dans `applyOps`. */
export const estOpDePiste = (o: GameOp): o is Extract<GameOp, { op: 'pister' }> => o.op === 'pister';
/** L'op de l'ALLIÉ disparu : jouée sur les alliés de chaque héros visé (`noyau/partyFlow.ts`) ; inerte dans `applyOps`. Lustria 83 l.116 */
export const estOpDeLAlliePerdu = (o: GameOp): o is Extract<GameOp, { op: 'alliePerdu' }> => o.op === 'alliePerdu';
/** L'op de la LEVÉE : des compagnies d'une faction, levées par le tour de campagne (`noyau/tourDeCampagne/levees.ts`) ; inerte dans `applyOps`. */
export const estOpDeLevee = (o: GameOp): o is Extract<GameOp, { op: 'leverDesCompagnies' }> => o.op === 'leverDesCompagnies';
/** L'op de la JAUGE DE CAMPAGNE : celle que tient une compagnie (`noyau/jaugesDeCampagne.ts`) ; inerte dans `applyOps`. */
export const estOpDeJaugeDeCampagne = (o: GameOp): o is Extract<GameOp, { op: 'jaugeDeCampagne' }> => o.op === 'jaugeDeCampagne';
/** Les ops des CONTACTS : jouées sur les Contacts de chaque héros visé (`noyau/contacts.ts`), inertes dans `applyOps`.
 *  DSLF 050 ; DSLF 052 ; DSLF 053 */
const OPS_DES_CONTACTS = ['etablirUnContact', 'contactEvolue'] as const satisfies readonly GameOp['op'][];
/** Une op de `OPS_DES_CONTACTS`. */
export type OpDesContacts = Extract<GameOp, { op: (typeof OPS_DES_CONTACTS)[number] }>;
/** `o` est-elle une op de `OPS_DES_CONTACTS` ? */
export const estOpDesContacts = (o: GameOp): o is OpDesContacts => (OPS_DES_CONTACTS as readonly string[]).includes(o.op);
/** L'op de l'EXPERT : la personne que chaque héros visé connaît (`noyau/opsDuMonde.ts`) ; inerte dans `applyOps`.
 *  LDB 23 l.124 ; CRB 048 l.88 */
export const estOpDeLExpert = (o: GameOp): o is Extract<GameOp, { op: 'expertTrouve' }> => o.op === 'expertTrouve';
/** Les ops de l'ENSEIGNEMENT et de l'OBSERVATION : ce qu'un héros apprend d'une cible (`noyau/cibleDesignee.ts`), le rang de
 *  Talent qu'il prête (`noyau/pretDeTalent.ts`) ; inertes dans `applyOps`. LDB 23 l.216 ; AA 85 l.40 */
export const estOpDeRenseignement = (o: GameOp): o is Extract<GameOp, { op: 'renseignerSurLaCible' }> => o.op === 'renseignerSurLaCible';
/** `o` prête-t-elle un Talent ? */
export const estOpDePretDeTalent = (o: GameOp): o is Extract<GameOp, { op: 'preterUnTalent' }> => o.op === 'preterUnTalent';
/** Les ops des AMBITIONS : jouées sur les places et les Ambitions en cours de chaque héros visé (`noyau/effets/`),
 *  inertes dans `applyOps`. LSS 41 l.73, l.105, l.133 ; LSS 42 l.118 */
const OPS_DES_AMBITIONS = ['accorderUneAmbition', 'accomplirUneAmbition', 'abandonnerLAmbition'] as const satisfies readonly GameOp['op'][];
/** Une op de `OPS_DES_AMBITIONS`. */
export type OpDesAmbitions = Extract<GameOp, { op: (typeof OPS_DES_AMBITIONS)[number] }>;
/** `o` est-elle une op de `OPS_DES_AMBITIONS` ? */
export const estOpDesAmbitions = (o: GameOp): o is OpDesAmbitions => (OPS_DES_AMBITIONS as readonly string[]).includes(o.op);
/** L'op de la RUMEUR : le héros visé en rapporte une à sa compagnie ; inerte dans `applyOps`. EDOC 054 l.14 */
export const estOpDeRumeur = (o: GameOp): o is Extract<GameOp, { op: 'rumeur' }> => o.op === 'rumeur';
/** L'op de la RANGÉE LUE : une rangée de table lue par une valeur, jouée pour chaque héros visé ; inerte dans `applyOps`. */
export const estOpDeRangeeDeTable = (o: GameOp): o is Extract<GameOp, { op: 'rangeeDeTable' }> => o.op === 'rangeeDeTable';
/** Les ops du TRAJET terrestre en cours jouées sur chaque héros visé : le Test d'Exposition. EDOC 054 l.54 */
const OPS_DU_TRAJET_DES_HEROS = ['testDExposition', 'noyade'] as const satisfies readonly GameOp['op'][];
/** Les ops du MONDE jouées sur les héros que vise la liste qui les porte (`ContexteDuMonde.heros`, `noyau/opsDuMonde.ts`) :
 *  de l'intermède, de la bête, des PX, de l'entrée en Carrière et du Niveau reconnu, du trajet, de l'Entreprise, de la justice, de la piste, de l'allié disparu, des Contacts, de l'expert, des Ambitions, de la rangée lue et de la rumeur. Une liste jouée une fois par héros (conséquence d'une rangée de table
 *  régionale, `delayed` d'une feuille de groupe, ops des dévots d'un `tirageDeDivinite`) n'admet qu'elles : régime
 *  `opsDesHerosVises`. #5676 */
const OPS_DES_HEROS_VISES = [...OPS_D_INTERMEDE_DES_HEROS, ...OPS_DE_LA_BETE, 'px', 'entrerEnCarriere', 'ouvrirLePassage', ...OPS_DU_TRAJET_DES_HEROS, ...OPS_DE_L_ENTREPRISE, ...OPS_DE_LA_JUSTICE, 'pister', 'alliePerdu', ...OPS_DES_CONTACTS, 'expertTrouve', 'renseignerSurLaCible', 'preterUnTalent', ...OPS_DES_AMBITIONS, 'rangeeDeTable', 'rumeur'] as const satisfies readonly GameOp['op'][];
/** Le nom d'une op de `OPS_DES_HEROS_VISES`. */
export type NomDOpDesHerosVises = (typeof OPS_DES_HEROS_VISES)[number];
/** `op` nomme-t-il une op de `OPS_DES_HEROS_VISES` ? */
export const estNomDOpDesHerosVises = (op: string): boolean => (OPS_DES_HEROS_VISES as readonly string[]).includes(op);
/** `o` se joue-t-elle sur chaque héros visé ? */
export const seJoueSurLesHerosVises = (o: GameOp): boolean => estNomDOpDesHerosVises(o.op);
/** Les ops du TRAJET en cours jouées une fois pour le groupe : la Météo du prochain jet, l'événement dû, le nombre d'Étapes, les vivres gâtés,
 *  l'Activité de voyage supplémentaire, l'embuscade de la route, la poursuite, l'Intégrité du lieu, le péril du bateau, le jour de retard, la bête malade, la suite de la victoire, le Test étendu, la porte à enfoncer, la bête à céder et la monture en fuite, retrouvée ou
 *  perdue. EDOC 050 l.9, EDOC 054 l.16, l.48, l.51, l.54 ; LDB 51 l.215 ; Lustria 83 l.119 ; LSS 35 l.65, l.77 ; SYL 09 l.135-137 ; DSLF 114 l.7-75 ; DSLF 118 l.48 */
const OPS_DU_TRAJET_DU_GROUPE = ['meteoDuProchainJet', 'evenementDu', 'etapes', 'vivresGates', 'activiteDeVoyageSupplementaire', 'embuscadeDeRoute', 'poursuiteDeRoute', 'perilDuLieu', 'perilDuBateau', 'jourDeRetard', 'montureEnFuite', 'maladieDeBete', 'aLaVictoireEnRoute', 'testEtenduDeChacun', 'testEtenduEnRoute', 'enfoncerEnRoute', 'cederUneBete', 'montureRetrouvee', 'monturePerdue'] as const satisfies readonly GameOp['op'][];
/** Les ops du TRAJET en cours, jouées sans référent par `jouerLesOpsDuMonde` (`noyau/opsDuMonde.ts`), qui
 *  déclare le refus et le geste de chacune. */
const OPS_DU_TRAJET = [...OPS_DU_TRAJET_DU_GROUPE, ...OPS_DU_TRAJET_DES_HEROS] as const satisfies readonly GameOp['op'][];
/** Le nom d'une op du trajet (`OPS_DU_TRAJET`). */
export type NomDOpDuTrajet = (typeof OPS_DU_TRAJET)[number];
/** Une op du trajet, à son payload (`GESTES_DU_TRAJET`, `noyau/opsDuTrajet.ts`). */
export type OpDuTrajet = Extract<GameOp, { op: NomDOpDuTrajet }>;
/** L'op `o` est-elle une op du trajet en cours ? Seul prédicat de la famille. */
export const estOpDuTrajet = (o: GameOp): o is OpDuTrajet => (OPS_DU_TRAJET as readonly string[]).includes(o.op);
/** Les ops du MONDE jouées une fois pour le groupe (`money` à `groupe` mis à part, champ réservé du payload) : la tenue,
 *  le déplacement, la levée, le marché, le paiement en objets, l’apport de fret, le changement d’un habitant, l’échange de ravitaillement et les ops des lieux au
 *  lieu du groupe, le sort de ses lots illicites, la jauge de campagne, le dieu tiré, le tirage commun, la dépense
 *  d’Activités du groupe et celles du trajet ;
 *  rejouées par héros, elles le seraient N fois : régime `opsDuGroupe`. #5676 */
const OPS_DU_GROUPE = [...OPS_DE_LA_TENUE, 'payerEnObjets', 'apporterDuFret', 'changerUnHabitant', 'echangerDuRavitaillement', 'lotsIllicites', ...OPS_DES_LIEUX, 'marcheDuPort', 'tirageDeDivinite', 'parChance', 'tirageCommun', 'deplacerCompagnie', 'leverDesCompagnies', 'jaugeDeCampagne', 'activitesDuGroupe', ...OPS_DU_TRAJET_DU_GROUPE] as const satisfies readonly GameOp['op'][];
/** Le nom d'une op de `OPS_DU_GROUPE`. */
export type NomDOpDuGroupe = (typeof OPS_DU_GROUPE)[number];
/** `op` nomme-t-il une op de `OPS_DU_GROUPE` ? */
export const estNomDOpDuGroupe = (op: string): boolean => (OPS_DU_GROUPE as readonly string[]).includes(op);
/** Les ops du MONDE nommées : jouées par `jouerLesOpsDuMonde` (`noyau/opsDuMonde.ts`), inertes dans `applyOps`. #5650 */
export const OPS_DU_MONDE = [...OPS_DES_HEROS_VISES, ...OPS_DU_GROUPE] as const satisfies readonly GameOp['op'][];
/** `op` nomme-t-il une op de `OPS_DU_MONDE` ? */
export const estNomDOpDuMonde = (op: string): boolean => (OPS_DU_MONDE as readonly string[]).includes(op);
/** Op du MONDE : de la bourse du groupe, du paiement en objets du groupe, du marché d'un port, de l'intermède, de la bête, des PX, du
 *  dieu tiré, de la tenue, du déplacement ou du trajet. */
export const estOpDuMonde = (o: GameOp): boolean => estNomDOpDuMonde(o.op) || estOpDeLaBourseDuGroupe(o);
/** Les ops qui forgent un objet ou une arme d'uid neuf (`OpsCtx.idNeuf`), ou en détachent un de son lot. #5101 */
const OPS_QUI_FORGENT = ['augmentWeapon', 'confisquer', 'dette', 'disarm', 'ecouler', 'giveTrapping', 'grantTrait', 'grantWeapon', 'money', 'objetPerdu', 'piecesMaintenues', 'poserDesQualites', 'poserLEtatDeLObjet', 'prendreEnMain', 'transformerLObjet'] as const satisfies readonly GameOp['op'][];
/** `o` est-elle une op de `OPS_QUI_FORGENT` ? */
export const estOpQuiForge = (o: { readonly op?: unknown }): boolean => (OPS_QUI_FORGENT as readonly unknown[]).includes(o.op);
/** L'op des ATTAQUES SUBIES : résolue une fois, sur la cible unique de la feuille de scène `ops` qui la porte ; `applyOps`
 *  la laisse inerte ; seule une famille mécanique au régime `attaquesSubies` l'admet. #5663 */
export const estNomDAttaquesSubies = (op: string): boolean => op === 'attaquesSubies';

/** Les ops qui altèrent l'objet que vise un sort (`SpellData.cibleObjet`), jouées par `applyOps` ; seule une famille au régime
 *  `alterations` les admet. */
export const estNomDAlteration = (op: string): op is 'prixFeint' | 'horsDuMonde' => op === 'prixFeint' || op === 'horsDuMonde';
/** `o` règle-t-elle les attaques que son porteur subit ? */
export const estOpDAttaquesSubies = (o: GameOp): o is Extract<GameOp, { op: 'attaquesSubies' }> => estNomDAttaquesSubies(o.op);

/** Les ops À CROCHET, inertes dans `applyOps` et jouées par un seul site chacune ; seule une famille mécanique au régime de
 *  leur classe les admet (`data/schemas/grammaire/mecanique/`). #5676
 *  - `delayed` : programmée par `applyLeafOps` (`noyau/effets/ops.ts`) au premier niveau d'une feuille ;
 *  - `zone` : posée par le crochet `onZone` (`crochetDeZone`) à sa durée, ou par le sort qui la porte (`placeSpellZone`) ;
 *  - `grantFreeAttack` : jouée par `resolveFreeAttacks` (effet déclenché) ou par le plafond des attaques d'Arme gratuites
 *    (passif) ;
 *  - `breakBlade`, `tenirEnSelle`, `ralentirLaCharge`, `quitterLaRencontre`, `prendreLaSelle`,
 *    `prendreLePiedDansLEtrier` : marqueurs des Flows que le combat construit (`runCombatFlow`), jamais d'auteur. */
export const estNomDOpDifferee = (op: string): boolean => op === 'delayed';
/** `op` nomme-t-il l'op `zone` ? */
export const estNomDeZone = (op: string): boolean => op === 'zone';
/** `op` nomme-t-il l'op `grantFreeAttack` ? */
export const estNomDAttaqueGratuite = (op: string): boolean => op === 'grantFreeAttack';
/** Les ops marqueurs des Flows que le combat construit (`runCombatFlow`). */
export const MARQUEURS_DE_COMBAT = ['breakBlade', 'tenirEnSelle', 'ralentirLaCharge', 'quitterLaRencontre', 'prendreLaSelle', 'prendreLePiedDansLEtrier'] as const satisfies readonly GameOp['op'][];
/** Le nom d'une op de `MARQUEURS_DE_COMBAT`. */
export type NomDeMarqueurDeCombat = (typeof MARQUEURS_DE_COMBAT)[number];
/** `op` nomme-t-il une op de `MARQUEURS_DE_COMBAT` ? */
export const estNomDeMarqueurDeCombat = (op: string): boolean => (MARQUEURS_DE_COMBAT as readonly string[]).includes(op);
/** Les ops jouées par un crochet du WALKER DE COMBAT (`applyLeafOps`, `ctxRepris`, `noyau/effets/ops.ts`) :
 *  - `summon` : `onInvocation` (`crochetsDInvocation`) ;
 *  - `scheduleRespawn` : programmée par `onReconstitution` (`crochetsDInvocation`) ;
 *  - `interruptFocus` : `applyFocusInterruption`, sur la feuille que joue `runCombatFlow` ; VDM 11 l.63 ;
 *  - `incantationImparfaite` : `onImparfaite` (`crochetDImparfaite`) ;
 *  - `lierLaBete`, `desapprendreLeTrait` : `onBetePossedee` (`crochetDuLien`), sur la bête possédée qu'elles visent ;
 *  - `aLAutreEnSelle`, `desarconner` : `onCavalier` (`crochetDuCavalier`), sur la monture ou le cavalier qu'elles visent ;
 *  - `bruit` : `onBruit` (`crochetDuBruit`), de la cible ;
 *  - `feuDuDecor` : `onFeuDuDecor` (`crochetDuFeu`), sur les feux des cases du sort ;
 *  - `agrandirLeDecor` : `onDecorAgrandi` (`crochetDuDecorAgrandi`), sur le décor visé ;
 *  - `porteDuDecor` : `onPorteDuDecor` (`crochetDeLaPorte`), sur la porte ou le contenant visé ;
 *  - `piegeAlentour` : `onPiegeAlentour` (`crochetDesPieges`), des pièges que la cible cherche ou désarme ;
 *  - `reveler` : `onRevelation` (`crochetDeRevelation`), au siège du lanceur ;
 *  - `poserLEtatDuLieu` : `onEtatDuLieu` (`crochetDeLEtatDuLieu`), au lieu de la compagnie de la cible ;
 *  - `donnerUnOrdre` : `onOrdre` (`crochetsDInvocation`), sur l'invocateur ou la cible qu'il désigne ;
 *  - `concevoir` : `onConception` (`crochetDeLaConception`), sur chaque parent ;
 *  - `deplacerLaZone` : `onZoneDeplacee` (`crochetDeZoneDeplacee`), sur les zones du Sort qui l'offre ;
 *  - `detournerLeSort` : `onSortDetourne` (`crochetDuSortDetourne`), sur l'incantation de la cible ;
 *  - `retirerDuJeu` : `onRetraitDuJeu` (`crochetDuRetraitDuJeu`), sur celui qu'elle retire de la rencontre ;
 *  - `naitreLeFamilier` : le même qu'à la bête, sur le créateur du familier. ADE II 21 l.162 ;
 *  - `avancerLaCoque`, `conduire` : jouées par `runCombatFlow` (`noyau/conduiteDeCoque.ts`). #5698 #7465 #7491 */
const OPS_DU_WALKER_DE_COMBAT = ['summon', 'donnerUnOrdre', 'scheduleRespawn', 'interruptFocus', 'incantationImparfaite', 'lierLaBete', 'naitreLeFamilier', 'desapprendreLeTrait', 'aLAutreEnSelle', 'desarconner', 'reveler', 'poserLEtatDuLieu', 'concevoir', 'bruit', 'feuDuDecor', 'agrandirLeDecor', 'porteDuDecor', 'piegeAlentour', 'deplacerLaZone', 'retirerDuJeu', 'detournerLeSort', 'avancerLaCoque', 'conduire', 'subirUnProbleme'] as const satisfies readonly GameOp['op'][];
/** Le nom d'une op de `OPS_DU_WALKER_DE_COMBAT`. */
export type NomDOpDuWalkerDeCombat = (typeof OPS_DU_WALKER_DE_COMBAT)[number];
/** `op` nomme-t-il une op de `OPS_DU_WALKER_DE_COMBAT` ? */
export const estNomDOpDuWalkerDeCombat = (op: string): boolean => (OPS_DU_WALKER_DE_COMBAT as readonly string[]).includes(op);
/** `oups` : tirée par `onOups` (`crochetDeLOups`), sur le jet manqué de l'auteur. HEPG 30 l.17 */
export const estNomDOups = (op: string): boolean => op === 'oups';
/** `push` : jouée par `onPoussee` (`crochetDePoussee`) sur la grille du combat ou de la scène. #5698 */
export const estNomDePoussee = (op: string): boolean => op === 'push';
/** `teleport` : mise en file par `onTeleportation` (`crochetDeTeleportation`), sa case d'arrivée choisie au mode
 *  `teleportation` du tour en cours, que le début d'un tour referme (`etatDeTourNeuf`). #5698 */
export const estNomDeTeleportation = (op: string): boolean => op === 'teleport';
/** `chain` : le rebond d'un Projectile magique, déclaré par `applyCast` (`noyau/combat/resolutionDuSort.ts`) sur sa touche. #5698 */
export const estNomDeRebond = (op: string): boolean => op === 'chain';
/** Op À CROCHET (cf. ci-dessus) : un Flow qui en porte une ne passe jamais par `runPureFlowLines`. */
export const estNomDOpACrochet = (op: string): boolean =>
  estNomDOpDifferee(op) || estNomDeZone(op) || estNomDAttaqueGratuite(op) || estNomDeMarqueurDeCombat(op)
  || estNomDOpDuWalkerDeCombat(op) || estNomDOups(op) || estNomDePoussee(op) || estNomDeTeleportation(op) || estNomDeRebond(op);
