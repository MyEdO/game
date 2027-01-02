/** CRB 038 l.192+218+276+284+298. Le membre inutilisable compte une seule fois.
 * Les pertes permanentes précèdent les indisponibilités temporaires dans le décompte. */
import type { Combatant, HitLocation, Trauma } from './types';
import type { PassiveMod } from './ops/passifs';
import { prosthesisCancels } from './bras';
import { passifsRecus, sequellesAgissantes } from './suspension';

function piedPerdu(t: Trauma): boolean {
  return t.atteinte === 'pied';
}

function membresInferieurs(c: Combatant, aspect: 'movement' | 'all'): Trauma[] {
  const atteintes = sequellesAgissantes(c).filter((t) => t.crb && (t.location === 'jambeG' || t.location === 'jambeD')
    && (piedPerdu(t) || t.kind === 'fracture' || t.membreInutilisable === 'jambe') && !prosthesisCancels(c, t, aspect));
  const distinctes = new Map<HitLocation, Trauma>();
  for (const t of atteintes) if (!distinctes.has(t.location) || piedPerdu(t)) distinctes.set(t.location, t);
  return [...distinctes.values()].sort((a, b) => Number(piedPerdu(b)) - Number(piedPerdu(a)));
}

/** Un passif projeté ferme-t-il l’Esquive de `c` (op `esquiveInterdite`) ? LSS 38 l.17 */
export const esquiveInterdite = (c: Combatant): boolean => passifsRecus(c).some((m) => m.op.op === 'esquiveInterdite');

/** L’Esquive de `c` échoue : une jambe inutilisable sans compensation, ou un passif projeté qui la ferme
 * (`esquiveInterdite`). */
export function sansEsquive(c: Combatant): boolean {
  return esquiveInterdite(c) || sequellesAgissantes(c).some((t) => (t.location === 'jambeG' || t.location === 'jambeD')
    && (t.partieDeJambe === 'jambe' || (t.crb && (t.kind === 'fracture' || t.membreInutilisable === 'jambe'))) && !prosthesisCancels(c, t, 'all'));
}

/** Première atteinte des appuis qui affecte le Test, en priorité la perte d’un pied. */
export function piedDuTest(c: Combatant): Trauma | undefined {
  return membresInferieurs(c, 'all')[0];
}

/** Nombre de côtés atteints après prise en compte des prothèses pour l’usage demandé. */
export function piedsIndisponibles(c: Combatant, aspect: 'movement' | 'all'): number {
  return membresInferieurs(c, aspect).length;
}

/** Malus de mobilité des jambes inutilisables, déduction faite des orteils déjà décomptés. */
export function pertesDesPieds(c: Combatant): PassiveMod[] {
  return membresInferieurs(c, 'all').flatMap((t, i) => {
    if (piedPerdu(t)) return [];
    const orteils = sequellesAgissantes(c).reduce((n, o) => o.crb && o.atteinte === 'orteils' && o.location === t.location ? n + (o.count ?? 1) : n, 0);
    const mod = Math.min(0, orteils - (i === 0 ? 10 : 5));
    const pertes: PassiveMod[] = [];
    if (mod) {
      for (const characteristic of ['agilite', 'capacite-de-combat'] as const) {
        pertes.push({ op: { op: 'charMod', characteristic, mod }, kind: 'mobilite', label: t.label });
      }
    }
    return pertes;
  });
}
