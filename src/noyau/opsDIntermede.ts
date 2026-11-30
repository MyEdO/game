/**
 * L'état de l'intermède en cours que ses ops écrivent : les MODIFICATEURS de la période (ops d'intermède,
 * `estOpDIntermede`), et le budget d'Activités, dépensé par un point unique. LDB 22 ; LDB 23 l.5 ; ADE II 8 l.65
 */
import type { Get, Set } from './flowTypes';
import type { OpDIntermede } from '../engine/ops';
import type { InterludeHeroState } from './interludeFlow';
import { nomOuAbsence } from '../engine/nom';
import { t } from '../i18n';

/** Les ops d'intermède qui MODULENT la période (toutes, sauf la planque pillée, jouée sur-le-champ). */
type OpModulante = Exclude<OpDIntermede, { op: 'planquePillee' }>;

/** Un modificateur de la période : l'op d'intermède qui l'a posé, sans sa portée (`groupe` dit où il s'écrit), et la
 *  rangée du Tableau des Événements qui l'a tirée (`source`, id stable). */
export type ModificateurDIntermede = (OpModulante extends infer O ? O extends unknown ? Omit<O, 'groupe'> : never : never) & { source?: string };

/** Joue l'op d'intermède `o` pour les héros `heroIds` : un modificateur posé sur chacun, ou sur le groupe (`groupe`,
 *  la vérification de faillite), une fois par rangée source ; la planque pillée vide sur-le-champ les planques des
 *  héros. Rend les lignes du journal. Hors intermède, l'op n'a pas d'objet : elle crie. LDB 22 l.5, l.107, l.111 */
export function jouerLOpDIntermede(get: Get, set: Set, o: OpDIntermede, heroIds: readonly string[], source?: string): string[] {
  const itl = get().interlude;
  if (!itl) throw new Error(t('if.opHorsIntermede'));
  if (o.op === 'planquePillee') {
    const bank = get().bank ?? [];
    const pilles = heroIds.filter((id) => bank.some((b) => b.heroId === id && b.kind === 'planque'));
    if (!pilles.length) return [];
    set({ bank: bank.filter((b) => !(b.kind === 'planque' && pilles.includes(b.heroId))) });
    return pilles.map((id) => t('if.stashRaided', { name: nomOuAbsence(get().party.find((h) => h.id === id), 'heros', id) }));
  }
  const { groupe, ...op } = { groupe: undefined, ...o };
  const m = structuredClone({ ...op, ...(source ? { source } : {}) }) as ModificateurDIntermede; // #2097
  if (groupe || o.op === 'failliteBancaire') {
    const deGroupe = itl.modificateurs ?? [];
    if (!source || !deGroupe.some((x) => x.op === m.op && x.source === source)) set({ interlude: { ...itl, modificateurs: [...deGroupe, m] } });
    return [];
  }
  const perHero = { ...itl.perHero };
  for (const id of heroIds) if (perHero[id]) perHero[id] = { ...perHero[id], modificateurs: [...(perHero[id].modificateurs ?? []), m] };
  set({ interlude: { ...itl, perHero } });
  return [];
}

/** Dépense `n` Activités du héros `heroId`, `patch` fusionné dans la même écriture : POINT UNIQUE d'écriture du budget
 *  de downtime. Un budget insuffisant est refusé en amont par le verdict du geste (`refusDActivite`) ; arrivé ici, il
 *  crie. LDB 23 l.5 ; ADE II 8 l.65 */
export function depenserDesActivites(get: Get, set: Set, heroId: string, n = 1, patch: Partial<InterludeHeroState> = {}): void {
  const itl = get().interlude;
  const st = itl?.perHero[heroId];
  if (!itl || !st || st.left < n) throw new Error(`budget d'Activités insuffisant pour ${heroId} : ${st?.left ?? 0} < ${n}`);
  set({ interlude: { ...itl, perHero: { ...itl.perHero, [heroId]: { ...st, ...patch, left: st.left - n } } } });
}
