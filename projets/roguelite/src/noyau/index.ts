/**
 * La façade du noyau pour l'hôte roguelite : la seule entrée que l'interface et la boucle de jeu importent, et que le
 * build compile à part (`dist/noyau.js`). Chaque domaine vit dans son module ; aucun autre module de l'hôte n'importe
 * un module de ce dossier directement.
 */
export type { Applique, Combatant, CharKey, DoctrineId, ItemInstance, RNG, Sexe } from '../../../../src/noyau';
export {
  couleurDeMatiere,
  memeSpecialisation,
  parseTable,
  gesteDeDetermination,
  makeRNG,
  isConditionLocked,
  isOutOfAction,
  refusDeDetermination,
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
export { canAfford } from '../../../../src/engine/money';
export { purgerEtats } from '../../../../src/engine/conditions';
export { deElide } from '../../../../src/i18n';
export * from './heros';
export * from './hameau';
export * from './soins';
export * from './equipement';
export * from './carriere';
export * from './epreuve';
export { combattreEnAuto, poserLesReglesDuRoguelite, TAILLE_DU_GROUPE } from './partie';
export type { Coup, IssueDuCombat, Pas } from '../../../../src/hote/combat';
export { redigerLEntree } from '../../../../src/hote/journal';
