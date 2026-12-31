import type { PorteeDeCotisation } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { Jeu } from '../etat';
import type { Combatant } from '../../engine/types';
import { estOpDeLaBourseDuGroupe, estOpDuMonde, estOpDuPaiementEnObjets } from '../../engine/famillesDOps';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { shipboardSouls, tousLesGensDuBord, type MembreEmbarque } from '../registresDuBord';
import { MINUTES_PER_DAY } from '../../engine/clock';
import { membresDeLaCotisation } from '../bourseFlow';
import { jouerLesOpsDuMonde } from '../opsDuMonde';
import type { EffectOp } from '../../engine/flowCore';
import { referentDeScene } from '../navireOps';
import { membreParId, porteurDuFlow } from '../compagnies';
import type { EffectEnv } from './environnement';
import { garanti } from '../../lib/garanti';

/** La cotisation que l'op du monde `o` sollicite. MyEdO/game#5251 */
export const porteeDeLOpDuMonde = (o: GameOp): PorteeDeCotisation | undefined =>
  (estOpDeLaBourseDuGroupe(o) && o.groupe === 'compagnie') || (estOpDuPaiementEnObjets(o) && o.portee === 'compagnie') ? 'compagnie' : undefined;

/** MDG 79 l.164-166 ; LDB 22 l.64 ; CRB 046 l.5, l.89 */
export function resoudreLesOpsDuMonde(env: EffectEnv, e: EffectOp): EffectOp | null {
  if (!e.ops.some(estOpDuMonde)) return e;
  const cotisation = porteurDuFlow(env.get(), env.porteurId);
  const { reste, lignes } = jouerLesOpsDuMonde(env.get, env.set, e.ops, {
    label: e.label ?? env.label,
    referent: (o) => (cotisation && membresDeLaCotisation(env.get(), cotisation).find((h) => !h.dead)) ?? referentDeScene(env.get(), porteeDeLOpDuMonde(o))
      ?? (env.porteurId === undefined ? undefined : membreParId(env.get(), env.porteurId)),
    heros: () => env.targets(e.on === 'heros' ? 'heros' : 'groupe', e.heroId).map((c) => c.id),
    ...(cotisation !== undefined ? { cotisation } : {}),
    ...(env.source !== undefined ? { source: env.source } : {}),
    ...(env.objet !== undefined ? { objet: env.objet } : {}),
    ...(env.cuvee !== undefined ? { cuvee: env.cuvee } : {}),
    ...(env.ouvrage !== undefined ? { ouvrage: env.ouvrage } : {}),
    ...(env.activite !== undefined ? { activite: env.activite } : {}),
    ...(env.issue !== undefined ? { issue: env.issue } : {}),
    ...(env.porteurId !== undefined ? { porteur: env.porteurId } : {}),
  });
  env.get().ecrireAuJournal(lignes, env.porteurId);
  return reste.length ? { ...e, ops: reste } : null;
}
/** La feuille `e`, sa durée `pendantJours` de `jours` bakée en échéance d'horloge sous la source du Flow ; sa durée se dit par
 *  la `duree` des faits de ses poses. MDG 79 l.84, l.94 */
export function avecSaDuree(env: EffectEnv, e: EffectOp, jours: number): EffectOp {
  const { pendantJours: _tiree, ...reste } = e;
  const label = e.label ?? env.label;
  return { ...reste, untilTime: env.get().gameTime + Math.max(0, Math.round(jours)) * MINUTES_PER_DAY, ...(label ? { label } : {}) };
}

/** Combien d'âmes à bord tient le tirage d'un membre du bord, une face chacune : les héros vivants `heros`, l'effectif PNJ, puis la
 *  troupe du groupe. MDG 79 l.65, l.69 ; MDG 72 l.11 */
export function amesDuBord(s: Jeu, heros: readonly Combatant[]): number {
  const { crew, troupe } = shipboardSouls(s);
  return heros.length + crew + troupe;
}

/** Le membre du bord que désigne la `face` d'un dé à `amesDuBord` faces : un héros, ou l'un des gens du bord
 *  (`tousLesGensDuBord`). MDG 79 l.65, l.69 ; MDG 72 l.11 */
export function membreTire(s: Jeu, face: number, heros: readonly Combatant[]): { heros: Combatant } | { membre: MembreEmbarque } {
  return face <= heros.length ? { heros: heros[face - 1] }
    : { membre: garanti(tousLesGensDuBord(s)[face - 1 - heros.length], face, 'membre du bord tiré') };
}
