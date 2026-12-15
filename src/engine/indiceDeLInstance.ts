/**
 * Le gabarit d'instance `$indice` et sa lecture, sans dépendance : les schémas de donnée et le moteur le partagent sans
 * passer par `flowCore`, que la chaîne des États importe. AA 08 l.87
 */

/** TEMPLATE d'instance du coût d'Avantage d'un `choix` : l'Indice de l'entité PORTEUSE (Taillade 1A/2A,
 *  `AA 08 l.87`), substitué par `withArg` (`noyau/triggeredEffects`) avant exécution. Resté tel quel, le
 *  nœud n'est PAS offert (`resolveFlowChoice`) — jamais un coût 0. */
export const INDICE_TEMPLATE = '$indice';
export type IndiceTemplate = typeof INDICE_TEMPLATE;

/** Une donnée (effets, variantes) lit-elle l'Indice de son instance (`INDICE_TEMPLATE`) quelque part ? */
export const litLIndiceDeLInstance = (donnee: unknown): boolean => JSON.stringify(donnee ?? null).includes(`"${INDICE_TEMPLATE}"`);
