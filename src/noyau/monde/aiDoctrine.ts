/**
 * DOCTRINES TACTIQUES de l'IA : leurs poids vivent en DONNÉE (`doctrines.json`, def `src/data/schemas/defs/combat/doctrines.ts`).
 * L'utilité d'un candidat est une SOMME pondérée de grandeurs dérivées du moteur (Blessures espérées, États, géométrie) ;
 * plus le score est HAUT, meilleur le candidat (argmax). L'unité commune est la Blessure espérée ; les primes de position et
 * de contrôle sont calibrées sur cette échelle. Une doctrine porte le jeu de poids COMPLET et, au besoin, un seuil de repli
 * (`retreatBelow`). Sa priorité et la Condition de son choix (`choix`) sont de la donnée aussi, que lit `pickDoctrine`. Elle ne
 * module QUE le scoring discrétionnaire : les gardes forcées (fuite Bestial, Frénésie, Brisé, Territorial, filtre
 * Animosité/Haine) restent EN AMONT, dans `ai.ts`. Les valeurs sont de la latitude d'IA, pas des règles.
 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Combatant } from '../../engine/types';
import { buildActorView } from '../../engine/actorView';
import { garanti } from '../../lib/garanti';
import type { DoctrineData } from '../../data';
import type { Id } from '../../data/schemas/grammaire/ref';
import { evalCondition, type ConditionCtx } from '../../engine/conditionsDuFlux';

/** La doctrine d'id `id` dans `cat` ; un id hors du catalogue LÈVE (l'élagage du chargement les a retirés, `elaguerLePersiste`). */
export function doctrineDe(id: Id<'doctrine'>, cat: Catalogue): DoctrineData {
  const d = entreeDe('doctrines', id, cat);
  if (!d) throw new Error(`Doctrine « ${id} » absente du catalogue des doctrines.`);
  return d;
}

/** La doctrine que suit `enemy` : celle qui est posée sur lui, sinon la première du catalogue dont le choix (`DoctrineData.choix`)
 *  est vrai, de la plus haute priorité à la plus basse. `heroes` : ses adversaires, perçus ou non. PUR, sans dé. */
export function pickDoctrine(enemy: Combatant, heroes: readonly Combatant[] = [], cat: Catalogue = catalogueDuProcessus()): Id<'doctrine'> {
  if (enemy.aiDoctrine) return enemy.aiDoctrine;
  const ctx: ConditionCtx = {
    flags: {}, gameTime: 0, caster: buildActorView(enemy, cat),
    get adversaires() { return heroes.flatMap((h) => buildActorView(h, cat) ?? []); },
  };
  const choix = collectionDuCatalogue('doctrines', cat).flatMap((d) => (d.choix ? [{ id: d.id, ...d.choix }] : [])).sort((a, b) => b.priorite - a.priorite);
  return garanti(choix.find((d) => evalCondition(d.when, ctx, cat)), enemy.id, 'doctrine choisie').id;
}
