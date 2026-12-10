import type { cheminsCreditesJoues, FieldEditability, Racine } from './editabiliteDesChamps.mjs';

/** La tâche d'audit d'éditabilité de la `racine`, dans son fil : `crediter` rend les lignes créditées des chemins reçus,
 *  `fermer` libère la session du fil et attend sa fin. */
export function tacheDAuditDEditabilite(root: string, racine: Racine): {
  crediter(credites: ReturnType<typeof cheminsCreditesJoues>): Promise<FieldEditability[]>;
  fermer(): Promise<void>;
};
