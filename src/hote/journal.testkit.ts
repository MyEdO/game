/** Le lecteur de test d'une entrée du journal telle que l'hôte la rédige (#4574). */
import type { EntreeDuJournal } from '../noyau/index';
import { redigerLEntree } from './journal';

/** Le texte que l'hôte rédige pour `e` ; la chaîne vide pour une entrée qu'il ne rédige pas. */
export const texteRedige = (e: EntreeDuJournal): string => redigerLEntree(e) ?? '';

/** La part de l'état d'une partie où le noyau écrit ses entrées. */
interface PuitsDuJournal { ecrireAuJournal: (msg: EntreeDuJournal | EntreeDuJournal[], porteur?: string) => number }

/** Les textes que la partie de `banc` écrit à son puits, tels que l'hôte les rédige : le journal du store est plafonné, la capture ne l'est pas. */
export function capterLeJournal(banc: { getState: () => PuitsDuJournal; setState: (p: PuitsDuJournal) => void }): string[] {
  const textes: string[] = [];
  const puits = banc.getState().ecrireAuJournal;
  banc.setState({ ecrireAuJournal: (msg, porteur) => { textes.push(...[msg].flat().map((e) => texteRedige(e))); return puits(msg, porteur); } });
  return textes;
}
