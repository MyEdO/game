import type { EffetDurableId } from '../../data/schemas/grammaire/valeurs/enums';
import { herosDeLInterlude } from '../compagnies';
import { touchActors } from '../combatOrParty';
import { entreeDeFait, faitDArgent } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { resoudreLeDressage } from '../dressageDInterlude';
import { depenserDesActivites, differerALaCloture } from '../opsDIntermede';
import { fromBrass } from '../../engine/money';
import { payWithAllocation, soloPayer } from '../bourseFlow';
import { joursParSemaine } from '../../engine/clock';
import { coutDeReputation } from '../verdictsDInterlude/periode';
import type { CiblesChoisies } from '../verdictsDInterlude/cibles';
import type { ActivityDef } from '../../engine/activities';
import { campOf } from '../../engine/relations';
import { gelerOpsCtx } from '../../engine/ops/contexte';
import type { Combatant, EffectSource } from '../../engine/types';
import type { Get, Set } from '../flowTypes';
import { nomDe } from '../../engine/nom';
import type { EntreeDuJournal, SourceDuFait } from '../../engine/journal';
import type { ResolverResult } from './revenus';
import { ouverteSansCible } from './catalogue';

/** Ce que gagne qui sème la dissension avec succès : la foule contre sa cible, et l'oreille d'une foule contre une autre.
 *  LDB 23 l.244, l.248 ; CRB 048 l.133, l.137 */
export const FOULE_ACQUISE = ['foule-acquise', 'oreille-d-une-foule'] as const satisfies readonly EffetDurableId[];

/** Réputation : `costBrass` dépensé dans tous les cas ; le `statusMod` de `delta` vaut « pour la prochaine aventure », il se
 *  pose à la clôture (`closeOps`, appliqués par `cloreLInterlude`). LDB 23 l.228-234 ; CRB 048 l.188 */
export function depenserPourLaReputation(get: Get, set: Set, h: Combatant, costBrass: number, delta: number, source: SourceDuFait | undefined): ResolverResult {
  const lines: EntreeDuJournal[] = [entreeDeFait(h, faitDArgent(h, -costBrass), source)];
  payWithAllocation(get, set, { debits: soloPayer(h.id, fromBrass(costBrass)), motif: 'interlude' });
  if (delta === 0) return { lines };
  const op = { op: 'statusMod', amount: delta, pourLaProchaineAventure: 'pendant' } as const;
  lines.push({ sorte: 'differe', echeance: 'cloture', fait: { genre: 'effet', cible: h.id, camp: campOf(h), op, valeur: 1 }, nom: nomDe(h) });
  return { lines, closeOps: [op] };
}

/** Réputation SANS Test d'une entrée qui n'en déclare pas (`activityRolls`) : le coût dépensé, +1 de Standing posé à la
 *  clôture ; le choix `pratiquer` l'a jugée (`refusDeLaComposition`). CRB 048 l.188 */
export function reputationSansTest(get: Get, set: Set, heroId: string, def: ActivityDef): void {
  const h = garanti(herosDeLInterlude(get()).find((x) => x.id === heroId), heroId, 'héros de l’interlude');
  const source: EffectSource = { kind: 'activite', id: def.id };
  const r = depenserPourLaReputation(get, set, h, coutDeReputation(get(), h, def.id), 1, { entite: source });
  differerALaCloture(get, set, heroId, { ops: r.closeOps ?? [], ctx: gelerOpsCtx({ idNeuf: get().forgerUnId, auteurId: null, label: def.label, source }) });
  depenserDesActivites(get, set, heroId, def);
  set(touchActors(get()));
  for (const l of r.lines) get().ecrireAuJournal(l);
}

/** Dressage que le Talent du héros `h` réussit d'office (`voiesParGroupe`) : l'Activité dépensée, aucun dé de Test, l'effet
 *  d'une réussite ; le choix `pratiquer` l'a jugé (`refusDeLaComposition`). ADE3 70 l.5 */
export function dressageSansTest(get: Get, set: Set, h: Combatant, def: ActivityDef, { animalUid, disciplineId }: CiblesChoisies): void {
  if (animalUid === undefined || disciplineId === undefined) return ouverteSansCible(def);
  const lines = resoudreLeDressage(get, set, h, { animalUid, disciplineId }, 'interlude', joursParSemaine(get().catalogue));
  depenserDesActivites(get, set, h.id, def);
  for (const l of lines) get().ecrireAuJournal(l);
}
