/** Les zones en vue qui font du mal à l'acteur : ce que lui coûte de les traverser et d'y finir son Round. LDB 48 l.147-149, l.284, l.745 */
import { poseEn } from '../poseDuCorps';
import { bonusDe } from '../../../engine/characteristics';
import { opIsDamage } from '../../../engine/polariteDesOps';
import { spellOpsVisees } from '../../../engine/flowCore';
import type { Pt } from '../path';
import { harmOfOps } from '../aiSpellValue';
import { spellTargetHarm } from '../valeurDUneManoeuvre';
import { occupants } from '../combatGeometry';
import { priseDeLaTraversee, prisesDuRound, type BattleZone, type PriseDeZone } from '../zones';
import type { Tour } from './etapes';

/** Le mal d'un trajet : ce qu'il pèse à la traversée et au Round de l'arrivée, et les seules Blessures qu'il ôte. */
export interface Mal { traversee: number; round: number; blessures: number }

/** Celles qui se voient (`rendu`, `source`). */
export const zonesEnVue = (ia: Tour): BattleZone[] => (ia.input.zones ?? []).filter((z) => !z.piege && (z.onCross || z.perRound || z.impact || z.engin) && (z.rendu || z.source));

/** Le mal que `zones` font à l'acteur qui suit `chemin`, sa case d'abord, et s'arrête en `to` (`priseDeLaTraversee`, `prisesDuRound`, l'impact qui y tombe, l'engin qui y éclate à la fin du Round). */
export function malDuTrajet(ia: Tour, zones: readonly BattleZone[], chemin: readonly Pt[], to: Pt): Mal {
  const mal = (prises: readonly (PriseDeZone | null)[]): Omit<Mal, 'round'> => prises.reduce((somme, prise) => {
    if (!prise || prise.sansEffet) return somme;
    const ops = spellOpsVisees(prise.flow, 'target');
    const de = (retenues: typeof ops): number => harmOfOps(prise.caster ?? ia.enemy, ia.enemy, retenues, ia.cat, ia.input.lieu);
    return { traversee: somme.traversee + de(ops), blessures: somme.blessures + de(ops.filter((op) => opIsDamage(op))) };
  }, { traversee: 0, blessures: 0 });
  const [depart, ...pas] = chemin;
  const poseur = (id: string) => ia.combattants.find((c) => c.id === id);
  const passage = mal(pas.length ? zones.map((z) => priseDeLaTraversee(z, ia.enemy, pas, poseur, ia.scene, ia.cat, ia.corps, depart)) : []);
  const moi = poseEn(ia.scene, ia.enemy, to, ia.cat, ia.enemy.altitude);
  const arrivee = [...ia.combattants.filter((c) => c.id !== ia.enemy.id && zones.some((z) => z.casterId === c.id)), moi];
  const sejour = mal(zones.flatMap((z) => prisesDuRound(z, arrivee, ia.scene, ia.cat).filter(({ cible, flow }) => cible.id === ia.enemy.id && flow === z.perRound)));
  const chute = zones.reduce((n, z) => (z.impact && occupants(ia.scene, [moi], { centre: { ...z.impact.centre, altitude: z.altitude }, cases: z.tiles }, ia.cat).length
    ? n + spellTargetHarm(poseur(z.impact.lancer.casterId) ?? moi, moi, z.impact.lancer.spell, ia.cat, undefined, ia.input.lieu) : n), 0);
  const eclat = zones.reduce((n, z) => (z.engin && z.duration.scale === 'rounds' && z.duration.left <= 1 && occupants(ia.scene, [moi], { centre: { ...z.engin.centre, altitude: z.altitude }, cases: z.tiles }, ia.cat).length
    ? n + Math.max(0, z.engin.souffle.degats - bonusDe(moi, 'endurance', undefined, ia.cat)) : n), 0);
  return { traversee: passage.traversee, round: sejour.traversee + chute + eclat, blessures: passage.blessures + sejour.blessures + eclat };
}
/** Le mal de la zone `z` à qui la traverse. */
export const malDuPassage = (ia: Tour, z: BattleZone): number => (z.tiles.length ? malDuTrajet(ia, [z], [ia.enemy.pos!, z.tiles[0]], ia.enemy.pos!).traversee : 0);
/** Ce mal met-il l'acteur hors de combat ? */
export const mortelPour = (ia: Tour, { blessures }: Mal): boolean => blessures > 0 && blessures >= ia.enemy.wounds.current;
