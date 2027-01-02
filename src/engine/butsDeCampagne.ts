/** Les buts qu'une compagnie de l'IA poursuit en campagne, dans leur ordre de départage ; `replier`, celui qu'elle prend
 *  sous son seuil de repli. MyEdO/game#5956, MyEdO/game#5959, MyEdO/game#7014, MyEdO/game#7016, MyEdO/game#7018, MyEdO/game#7420, MyEdO/game#6335 */
export const BUTS_DE_CAMPAGNE = ['conquerir', 'defendre', 'chasser', 'explorer', 'commercer', 'servir', 'sevir', 'detrousser', 'patrouiller', 'replier'] as const;
/** Un but de campagne (`BUTS_DE_CAMPAGNE`). */
export type ButDeCampagne = (typeof BUTS_DE_CAMPAGNE)[number];
