/**
 * RACHAT d'un effet : le Flow que son porteur joue à son gré pour se remettre de ce que sa source lui a posé
 * (`ActiveEffect.rachat`, op `rachat`), offert par source. MSRC 04 l.211
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import type { RaisonDuRefus } from './journal';
import { castBlockedBy, TEST_DE_PRIERE } from './magic';
import { nomDe } from './nom';
import type { CodexTarget } from './ruleRefs';
import { memeSource } from './suspension';
import { viseLeTest } from './talentsPossedes';
import { effectRef, type ActiveEffect, type Combatant } from './types';

/** Un rachat porté : sa source (`ref`), l'id qui la désigne (`<catégorie>/<id>`), l'effet qui le porte jusqu'à son échéance
 *  d'horloge, sans minute connue pour un effet permanent ou compté en Rounds, et la minute de jeu où un Test résolu le laisse rejouer (`rouvre`). */
export interface RachatPorte { id: string; ref: CodexTarget; effet: ActiveEffect & Required<Pick<ActiveEffect, 'rachat'>>; until: number; rouvre?: number }

/** Les rachats que porte `c`, un par source : celui de l'effet qui dure le plus longtemps. */
export function rachatsPortes(c: Pick<Combatant, 'activeEffects'>): RachatPorte[] {
  const parSource = new Map<string, RachatPorte>();
  for (const e of c.activeEffects ?? []) {
    const ref = effectRef(e);
    if (!e.rachat || !ref || (e.duration.scale !== 'clock' && e.duration.scale !== 'rounds' && e.duration.scale !== 'permanent')) continue;
    const id = `${ref.category}/${ref.id}`;
    const until = e.duration.scale === 'clock' ? e.duration.until : Infinity;
    const deja = parSource.get(id);
    const rouvre = Math.max(deja?.rouvre ?? -Infinity, e.rachat.rouvre ?? -Infinity);
    const retenu = deja && deja.until >= until ? deja : { id, ref, effet: { ...e, rachat: e.rachat }, until };
    parSource.set(id, { ...retenu, ...(rouvre > -Infinity ? { rouvre } : {}) });
  }
  return [...parSource.values()];
}

/** Consigne sur `c` que le Test du rachat de `ref` est résolu : aucun autre avant la minute `rouvre`. MSRC 04 l.211 */
export function fermerLeRachat(c: Pick<Combatant, 'activeEffects'>, ref: CodexTarget, rouvre: number): void {
  for (const e of c.activeEffects ?? []) if (e.rachat && memeSource(effectRef(e), ref)) e.rachat = { ...e.rachat, rouvre };
}

/** Pourquoi `c` ne peut pas jouer à la minute `now` le rachat de la source `id`, `undefined` s'il le peut. MSRC 04 l.211 ;
 *  LDB 40 l.60-65 */
export function refusDeRachat(c: Combatant, id: string | undefined, now: number, cat: Catalogue): RaisonDuRefus | undefined {
  const porte = rachatsPortes(c).find((r) => r.id === id);
  if (!porte) return { motif: 'effetSansRachat' };
  if (porte.rouvre !== undefined && porte.rouvre > now) return { motif: 'rachatFerme', rouvre: porte.rouvre };
  const { flow } = porte.effet.rachat;
  const interdit = flow.kind === 'test' && viseLeTest(TEST_DE_PRIERE, flow.test, cat) ? castBlockedBy(c, TEST_DE_PRIERE.skill.id, cat) : null;
  return interdit === null ? undefined : { motif: 'priereBloquee', qui: nomDe(c), par: dataLabel(interdit) };
}
