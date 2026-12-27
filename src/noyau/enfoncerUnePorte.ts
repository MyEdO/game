/** Enfoncer une porte à plusieurs (EDO 11 l.89-95) : le Test que chaque héros jette, ses dégâts et le
 *  bilan d'un Round. Lus par le résolveur (`FLOWS.enfoncerLaPorte`), par la clôture du Round (`jetValider('enfoncerLaPorte')`),
 *  par le choix de l'arme (réglage `enfoncerLaPorte.arme`) et par la fenêtre (`ForceDoorModal`). Ses dégâts :
 *  `degatsDEnfoncement` (`engine/woundsCalc.ts`). PUR. */
import type { Combatant, Weapon } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { testValue, type TestDesigne } from '../engine/skills';
import { attackTestOf } from '../engine/combat';
import { itemCapability } from '../engine/capabilities';
import { weaponFromItem } from '../engine/items/lots';
import type { ForceDoorParticipant, PendingForceDoor } from './pendings/testEtendu';

/** EDO 11 l.93. */
const TEST_A_MAINS_NUES = { skill: { id: 'corps-a-corps', spec: 'bagarre' } } as const;

/** Armes que le héros peut choisir pour enfoncer : EDO 11 l.93 ; décision de l'orchestrateur (2026-11-03,
 *  #3059) : toute arme de corps à corps tenue, au choix du joueur ; et tout objet qu'il porte et qui dissout l'obstacle
 *  (VDM 03 l.752). */
export function armesDEnfoncement(actor: Combatant, cat: Catalogue): Weapon[] {
  return [
    ...actor.weapons.filter((w) => w.type === 'melee' && !w.unarmed && !w.natural && !!w.uid),
    ...(actor.items ?? []).filter((i) => !i.destroyed && itemCapability(i, 'dissoutLObstacle')).map((i) => weaponFromItem(i, undefined, undefined, undefined, cat)),
  ];
}

/** L'arme choisie par le participant (`armeUid`), `undefined` à mains nues. */
export function armeDEnfoncement(actor: Combatant, part: Pick<ForceDoorParticipant, 'armeUid'>, cat: Catalogue): Weapon | undefined {
  return part.armeUid ? armesDEnfoncement(actor, cat).find((w) => w.uid === part.armeUid) : undefined;
}

export function testDEnfoncement(actor: Combatant, arme: Weapon | undefined, cat: Catalogue): TestDesigne {
  return arme ? attackTestOf(actor, arme, arme.type, { cat }) : TEST_A_MAINS_NUES;
}

/** Valeur du Test d'enfoncement — EDO 11 l.93. */
export function valeurDEnfoncement(actor: Combatant, arme: Weapon | undefined, cat: Catalogue): number {
  const t = testDEnfoncement(actor, arme, cat);
  return testValue(actor, t, undefined, cat);
}

/** Bilan d'un Round d'enfoncement — EDO 11 l.89-95. `complet` : tous les héros ont frappé. */
export interface BilanDuRound { degats: number; reste: number; cede: boolean; complet: boolean }

export function bilanDuRound(p: PendingForceDoor): BilanDuRound {
  const degats = p.participants.reduce((s, x) => s + (x.result?.damage ?? 0), 0);
  const reste = p.doorB - degats;
  return { degats, reste, cede: reste <= 0, complet: p.participants.every((x) => x.result) };
}
