/** Le lecteur de test d'une entrée du journal telle que l'hôte la rédige (#4574). */
import type { EntreeDuJournal } from '../engine/journal';
import { redigerLEntree } from './journal';

/** Le texte que l'hôte rédige pour `e` ; la chaîne vide pour une entrée qu'il ne rédige pas. */
export const texteRedige = (e: EntreeDuJournal): string => redigerLEntree(e) ?? '';
