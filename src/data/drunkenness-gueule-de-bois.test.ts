/**
 * Garde générique du Tableau d'Ivresse livré : sous chaque cœur (le document et chacune de ses variantes), tout État que
 * pose la gueule de bois dure au moins une minute d'horloge, à tout DR et à tout Bonus d'Endurance. LDB 09 l.485 ;
 * CRB 028 l.214
 */
import { describe, it, expect } from 'vitest';
import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { applyOps, type GameOp } from '../engine/ops';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { deFixe } from '../engine/dice.testkit';
import { issueDeMarge } from '../engine/issueDeTest';

/** Les ops `condition` d'un Flow, à toute profondeur. */
function posesDEtat(noeud: unknown): Extract<GameOp, { op: 'condition' }>[] {
  if (Array.isArray(noeud)) return noeud.flatMap(posesDEtat);
  if (noeud === null || typeof noeud !== 'object') return [];
  const o = noeud as Record<string, unknown>;
  return [...(o.op === 'condition' ? [o as Extract<GameOp, { op: 'condition' }>] : []), ...Object.values(o).flatMap(posesDEtat)];
}

const doc = BIBLIOTHEQUE['drunkenness.json'] as { gueuleDeBois: unknown; variants?: { gueuleDeBois?: unknown }[] };
const gueules = [doc.gueuleDeBois, ...(doc.variants ?? []).map((v) => v.gueuleDeBois)].filter((g) => g !== undefined);

describe('la gueule de bois du Tableau d’Ivresse ne pose jamais un État de durée nulle ou négative', () => {
  it.each(gueules.map((g, i) => [i, g] as const))('gueule de bois n° %i', (_i, gueule) => {
    const cat = catalogueDuProcessus();
    const ecarts: string[] = [];
    for (const op of posesDEtat(gueule)) {
      for (let sl = -6; sl <= 12; sl++) {
        for (const endurance of [10, 30, 50, 70, 90]) {
          const c = combattantDeTest({ id: 'b', characteristics: { endurance } });
          applyOps(c, [op], { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1), catalogue: cat, now: 1000, issue: issueDeMarge(sl) });
          const pose = c.conditions.find((x) => x.id === op.id.id);
          const fin = pose?.untilTime ?? pose?.pionsLies?.[0].jusquA;
          if (fin === undefined || fin <= 1000) ecarts.push(`${op.id.id} DR ${sl} E ${endurance} : ${fin === undefined ? 'sans échéance' : `${fin - 1000} min`}`);
        }
      }
    }
    expect(ecarts).toEqual([]);
  });
});
