import type { PorteeDeCotisation } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { Jeu, PosteDuBord } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant } from '../../engine/types';
import { estOpDeLaBourseDuGroupe, estOpDuMonde, estOpDuPaiementEnObjets } from '../../engine/famillesDOps';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { posteDuMembre, shipboardSouls } from '../shipCrew';
import type { PorteurABord } from '../shipCrew';
import { MINUTES_PER_DAY } from '../../engine/clock';
import { membresDeLaCotisation } from '../bourseFlow';
import { jouerLesOpsDuMonde } from '../opsDuMonde';
import type { EffectOp } from '../../engine/flowCore';
import { referentDeScene } from '../navireOps';
import { membreParId, porteurDuFlow } from '../compagnies';
import type { EffectEnv } from './environnement';
import { equipageABord } from './equipage';

/** La cotisation que l'op du monde `o` sollicite. MyEdO/game#5251 */
export const porteeDeLOpDuMonde = (o: GameOp): PorteeDeCotisation | undefined =>
  (estOpDeLaBourseDuGroupe(o) && o.groupe === 'compagnie') || (estOpDuPaiementEnObjets(o) && o.portee === 'compagnie') ? 'compagnie' : undefined;

/** MDG 15 l.244-246 ; LDB 22 l.64 ; CRB 046 l.5, l.89 */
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
 *  la `duree` des faits de ses poses. MDG 15 l.163, l.173 */
export function avecSaDuree(env: EffectEnv, e: EffectOp, jours: number): EffectOp {
  const { pendantJours: _tiree, ...reste } = e;
  const label = e.label ?? env.label;
  return { ...reste, untilTime: env.get().gameTime + Math.max(0, Math.round(jours)) * MINUTES_PER_DAY, ...(label ? { label } : {}) };
}

/** Combien d'âmes à bord tient le tirage d'un membre du bord, une face chacune : les héros vivants `heros`, l'effectif PNJ, puis la
 *  troupe du groupe. MDG 15 l.144, l.148 ; MDG 14 l.15 */
export function amesDuBord(s: Jeu, heros: readonly Combatant[]): number {
  const { crew, troupe } = shipboardSouls(s);
  return heros.length + crew + troupe;
}

/** Le membre du bord que désigne la `face` d'un dé à `amesDuBord` faces : un héros, ou un membre sans fiche à son
 *  poste (`posteDuMembre`), que porte l'équipage collectif (`porteursABord`). MDG 15 l.144, l.148 ; MDG 14 l.15 */
export function membreTire(get: Get, set: SetFn, face: number, heros: readonly Combatant[]): { heros: Combatant } | { equipage: PorteurABord; poste: PosteDuBord } {
  return face <= heros.length ? { heros: heros[face - 1] }
    : { equipage: equipageABord(get, set), poste: posteDuMembre(get(), face - 1 - heros.length) };
}
