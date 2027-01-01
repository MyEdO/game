/** La variable du dossier où les workers d'un lancement se partagent ce que l'un a déjà fait : les compositions de jeu et
 *  les paquets de campagne jugés, les départs de campagne (`src/hote/partageSurDisque.testkit.ts`), effacé par le lanceur à sa fin (#5041). */
export const VARIABLE_PARTAGE = 'WFRP_TESTS_PARTAGE'

/** Ce dossier, hors de l'arbre, lu par un worker ; absent hors du lanceur de la suite. */
export function dossierDuPartage() {
  return process.env[VARIABLE_PARTAGE]
}

export const CONTRATS_DE_DERIVATION = [{ fonction: dossierDuPartage, namespace: '/tmp' }]
