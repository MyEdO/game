/** Enfoncer une porte à plusieurs (EDO 80 l.11-17) : le Test que chaque héros jette et le bilan d'un Round. PUR. */
import type { Combatant, Weapon } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { testValue, type TestDesigne } from '../engine/skills';
import type { JetDeTest } from '../engine/tests';
import { attackTestOf } from '../engine/modeDeCombat';
import { itemCapability } from '../engine/capabilities';
import { weaponFromItem } from '../engine/items/lots';
import { estJete } from '../engine/tests';
import { degatsDEnfoncement } from '../engine/woundsCalc';
import type { BatchParticipant } from './pendings/cascade';
import type { PorteAEnfoncer } from './pendings/testEtendu';

/** EDO 80 l.15. */
const TEST_A_MAINS_NUES = { skill: { id: 'corps-a-corps', spec: 'bagarre' } } as const;

/** Armes que le héros peut choisir pour enfoncer : EDO 80 l.15 ; décision de l'orchestrateur (2026-11-03,
 *  #3059) : toute arme de corps à corps tenue, au choix du joueur ; et tout objet qu'il porte et qui dissout l'obstacle
 *  (VDM 21 l.129). */
export function armesDEnfoncement(actor: Combatant, cat: Catalogue): Weapon[] {
  return [
    ...actor.weapons.filter((w) => w.type === 'melee' && !w.unarmed && !w.natural && !!w.uid),
    ...(actor.items ?? []).filter((i) => !i.destroyed && itemCapability(i, 'dissoutLObstacle')).map((i) => weaponFromItem(i, undefined, undefined, undefined, cat)),
  ];
}

/** L'arme que `actor` retient contre la porte, `undefined` à mains nues. */
export const armeDEnfoncement = (actor: Combatant, { armes }: Pick<PorteAEnfoncer, 'armes'>, cat: Catalogue): Weapon | undefined =>
  armesDEnfoncement(actor, cat).find((w) => w.uid === armes[actor.id]);

/** Le Test dont `actor` frappe la porte, et sa valeur. EDO 80 l.15 */
export function testDEnfoncement(actor: Combatant, porte: Pick<PorteAEnfoncer, 'armes'>, cat: Catalogue): { test: TestDesigne & Pick<JetDeTest, 'contexte' | 'arme'>; valeur: number } {
  const arme = armeDEnfoncement(actor, porte, cat);
  const test = arme ? attackTestOf(actor, arme, arme.type, { cat }) : TEST_A_MAINS_NUES;
  return { test: { ...test, contexte: 'briserUnObjet', ...(arme ? { arme } : {}) }, valeur: testValue(actor, test, undefined, cat) };
}

/** Ce qu'un Round ôte à la porte, et ce qu'il lui laisse : elle cède à 0. EDO 80 l.11-17 */
export function bilanDuRound(porte: PorteAEnfoncer, rangees: readonly BatchParticipant[], porteur: (id: string) => Combatant, cat: Catalogue): { degats: number; reste: number } {
  const degats = rangees.reduce((somme, { id, result }) => {
    if (!estJete(result)) return somme;
    const actor = porteur(id);
    return somme + degatsDEnfoncement(actor, armeDEnfoncement(actor, porte, cat), result.sl, porte.doorBE, porte.doorB);
  }, 0);
  return { degats, reste: Math.max(0, porte.doorB - degats) };
}
