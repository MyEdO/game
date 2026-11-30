/**
 * La façade du noyau pour l'hôte roguelite : la seule entrée que l'interface et la boucle de jeu importent, et que le
 * build compile à part (`dist/noyau.js`). Chaque domaine vit dans son module ; aucun autre module de l'hôte n'importe
 * un module de ce dossier directement.
 */
export type { Applique, Combatant, CharKey, DoctrineId, FlowDeScene, InitialisationDuRecrute, ItemInstance, RNG, SaveGame, Sexe } from '../../../../src/noyau';
export {
  couleurDeMatiere,
  dayIndex,
  gesteDeLaisserPasserLeTemps,
  MINUTES_PER_DAY,
  memeSpecialisation,
  parseTable,
  gesteDeDetermination,
  makeRNG,
  idDObjet,
  isConditionLocked,
  isOutOfAction,
  refusDeDetermination,
  refusDeMettreEnReserve,
  reserveDuGroupe,
  refusEmplacementDeMain,
  refusDeRenouvelerLeReposDuLieu,
  etatInitialDuJeu,
  previsualiserLeTest,
  probabiliteDeReussite,
  formatMoney,
  fromBrass,
  prixDAchat,
  toBrass,
  totalDesBourses,
  unitesDeLObjet,
  unitesDuTrapping,
  PA_PER_CO,
  type Money,
} from '../../../../src/noyau';
export { aubeApresNuits, dawnMinute } from '../../../../src/engine/clock';
export { canAfford } from '../../../../src/engine/money';
export { purgerEtats } from '../../../../src/engine/conditions';
export { deElide } from '../../../../src/i18n';
export * from './heros';
export * from './hameau';
export * from './soins';
export * from './equipement';
export * from './carriere';
export * from './epreuve';
export {
  combattreEnAuto,
  combattreDansLaPartie,
  poserLesReglesDuRoguelite,
  TAILLE_DU_GROUPE,
  JEU_DU_ROGUELITE,
  ouvrirLaPartieDuRoguelite,
  sauvegarderLaPartieDuRoguelite,
} from './partie';
export { drapeauDuBoss, nouveauContenu, PartieDuRoguelite, TROPHEE, type HerosEnVue } from './etatDuProjet';
export type { Coup, IssueDuCombat, Pas } from '../../../../src/hote/combat';
export { redigerLEntree } from '../../../../src/hote/journal';
export { NOM_DE_VERBE } from '../../../../src/hote/verbes.generated';

export { AUTO_SLOT, cleDEmplacement, ecrireLaSauvegarde, lireLaSauvegarde, retirerLaSauvegarde } from '../../../../src/hote/sauvegardes';
