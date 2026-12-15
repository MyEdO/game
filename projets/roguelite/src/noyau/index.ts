/**
 * La façade du noyau pour l'hôte roguelite : la seule entrée que l'interface et la boucle de jeu importent, et que le
 * build compile à part (`dist/noyau.js`). Chaque domaine vit dans son module ; aucun autre module de l'hôte n'importe
 * un module de ce dossier directement.
 */
export type {
  Catalogue,
  Coeur,
  Combatant,
  CharKey,
  ConditionCondCtx,
  FlowDeScene,
  HealMode,
  IconId,
  Id,
  InitialisationDuRecrute,
  ItemInstance,
  Lisiere,
  RNG,
  SaveGame,
  SujetDuJet,
} from '../../../../src/noyau';
export {
  aubeApresNuits,
  carriereSousLEdition,
  dayIndex,
  EMPTY_FLOW,
  gesteDeLaisserPasserLeTemps,
  MINUTES_PER_DAY,
  memeSpecialisation,
  gesteDeDetermination,
  makeRNG,
  idDObjet,
  isConditionLocked,
  isOutOfAction,
  refusDeDetermination,
  refusDeMettreEnReserve,
  reserveDuGroupe,
  refusEmplacementDeMain,
  cleDuNoeud,
  coeurDeLaPartie,
  entreeDe,
  OFFRE_QUI_DEVELOPPE,
  placeById,
  placeServices,
  type RefDeLieu,
  previsualiserLeTest,
  priestCult,
  probabiliteDeReussite,
  testSkillLabel,
  voiesDuTestDeScene,
  formatMoney,
  fromBrass,
  prixDAchat,
  humanizeRefus,
  refusDit,
  refusDuMontant,
  refLabel,
  toBrass,
  totalDesBourses,
  unitesDeLObjet,
  unitesDuTrapping,
  PA_PER_CO,
  type Money,
  type Prix,
} from '../../../../src/noyau';
export { deElide, t } from '../../../../src/i18n';
export * from './heros';
export * from './hameau';
export * from './soins';
export * from './equipement';
export * from './carriere';
export * from './epreuve';
export {
  combattreEnAuto,
  entrerEnCombat,
  jouerLeCombatDansLaPartie,
  poserLesPreferencesDuJoueur,
  reprendreLePilotage,
  ramassageDesLots,
  type Resultat,
  TAILLE_DU_GROUPE,
  JEU_DU_ROGUELITE,
  ouvrirLaPartieDuRoguelite,
  sauvegarderLaPartieDuRoguelite,
} from './partie';
export { drapeauDuBoss, libelleDEspece, nouveauContenu, PartieDuRoguelite, type HerosEnVue, type Sejour } from './etatDuProjet';
export * from './livre';
export type { Coup, IssueDuCombat, Pas } from '../../../../src/hote/combat';
export type { RencontreClose } from '../../../../src/hote/rencontre';
export { redigerLEntree, texteDeLEtat } from '../../../../src/hote/journal';
export { NOM_DE_VERBE } from '../../../../src/hote/verbes.generated';

export { AUTO_SLOT, cleDEmplacement, ecrireLaSauvegarde, lireLaSauvegarde, retirerLaSauvegarde } from '../../../../src/hote/sauvegardes';

export { JEU as jeuDeLustrie, ouvrir as fonder, garder as garderLaColonie, reprendre as reprendreLaColonie } from './lustrie';
export { POSTES, METIERS, RELAIS } from './colons';
export { carteDeLustrie } from './cote';
export { rencontreDuSite } from './maitre';
export { cycle, apres as apresLeGeste } from './cycle';
