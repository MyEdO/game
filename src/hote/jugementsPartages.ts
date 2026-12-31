/** Les compositions qu'un autre processus a jugées sans refus sur la bibliothèque commitée (`composerLeJeu`) : les workers
 *  d'un lancement de la suite s'y partagent leurs jugements (`src/hote/partageSurDisque.testkit.ts`) ; hors d'elle, aucun
 *  partage. MyEdO/game#5041 */
export interface JugementsPartages {
  /** La composition `cle` a-t-elle été jugée sans refus ? */
  deja(cle: string): boolean;
  /** Retient la composition `cle`, jugée sans refus. */
  retenir(cle: string): void;
}

let partages: JugementsPartages | null = null;

/** Le partage en vigueur, `null` sans partage. */
export const jugementsPartages = (): JugementsPartages | null => partages;

/** Pose le partage `p` ; `null` n'en laisse aucun. @internal */
export function partagerLesJugements(p: JugementsPartages | null): void {
  partages = p;
}
