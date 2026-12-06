/**
 * Le joueur UNIQUE d'une rangée tirée d'une table d'effets (`tables.json`) : ses ops du MONDE une fois
 * (`jouerLesOpsDuMonde`), ses ops de feuille sur chaque héros visé ou, quand l'étape lie une bête, sur elle, puis sa
 * `consequence` portée par chaque héros. Composé par l'intermède (`noyau/interludeFlow.ts`) et par les suites de la bête
 * négligée (`noyau/restFlow.ts`). LDB 22 l.5 ; CRB 046 l.5 ; CRB 047 l.5 ; AA 09 l.15
 */
import type { Applique } from '../engine/faits';
import type { GameOp } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { battleRng } from './battleRng';
import { touchActors } from './combatOrParty';
import { MAIN_RENDUE, applyEffects, applyLeafOps, entreesDesOpsDuMonde, jouerFlowEntier, nePeutPasDifferer, runFlow } from './combatEffects';
import type { Get, Set } from './flowTypes';
import { porteurParId } from './monde/combatants';
import { jouerLesOpsDuMonde } from './opsDuMonde';
import { consequenceDeLaRangee } from './verdictsDInterlude';

/** Une rangée de table d'effets : son id stable, son libellé, ses ops et sa conséquence. */
type Rangee = Parameters<typeof consequenceDeLaRangee>[0] & { label?: string; ops: readonly GameOp[] };

/** Joue la rangée `ev` pour les héros `heros` : ses ops du MONDE une fois sous la rangée source et la bête liée `bete`
 *  (`ContexteDuMonde.bete`), le reste sur la bête liée (`applyLeafOps`) ou, sans elle, par la feuille de scène `ops` sur
 *  chaque héros, puis sa conséquence (`consequence`, Test et choix compris) portée par chacun (`runFlow`). Rend les lignes
 *  de journal des ops du monde et de la bête. */
export function jouerLaRangee(get: Get, set: Set, ev: Rangee, heros: readonly Combatant[], bete?: string): Applique {
  if (!heros.length) return [];
  const source = ev.id ? { source: ev.id } : {};
  const { reste, lignes } = jouerLesOpsDuMonde(get, set, ev.ops, {
    label: ev.label, rng: battleRng(), referent: () => heros[0], heros: () => heros.map((h) => h.id), ...source, ...(bete ? { bete } : {}),
  });
  const sortie: Applique = [...entreesDesOpsDuMonde(lignes)];
  if (bete !== undefined && reste.length) {
    const porteur = garanti(porteurParId(get(), bete), bete, 'bête liée de la rangée');
    const issue = applyLeafOps(get, set, porteur, { type: 'ops', ops: [...reste], ...(ev.label ? { label: ev.label } : {}) }, { idNeuf: get().forgerUnId, rng: battleRng(), auteurId: null });
    if (issue === MAIN_RENDUE) nePeutPasDifferer(issue, 'jouerLaRangee');
    else sortie.push(...issue);
    set(touchActors(get()));
  }
  for (const h of heros) {
    if (bete === undefined && reste.length) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: h.id, ops: [...reste], ...(ev.label ? { label: ev.label } : {}) }], undefined, undefined, { heroId: h.id, ...source }));
    const consequence = consequenceDeLaRangee(ev, get().catalogue);
    if (consequence) jouerFlowEntier(runFlow(get, set, consequence, ev.label, undefined, { heroId: h.id, ...source }));
  }
  return sortie;
}
