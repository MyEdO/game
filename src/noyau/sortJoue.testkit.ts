/** Un Sort du catalogue joué par la porte du jeu au banc des options : le lancer, le Round, la marche, le geste offert. LDB 46 l.93 */
import type { CleDOption } from '../engine/optionsDuLancement';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { castCommitZone } from './combat/enchainement';
import { menerLeCouple } from './combat/crochets';
import { moveEnv } from './monde/combatGeometry';
import { reachable } from './monde/path';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import type { CascadeStep } from './pendings/cascade';
import { type Scene } from './monde/scene';
import { zonesEnJeu } from './monde/zones';
import { auCombat, CAT, incanter, sort } from './optionsDeSurincantation.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';

export type Combat = ReturnType<typeof auCombat>;
export const RATE = 96, REUSSIT = 2;
export interface Lancer { cible?: string; en?: { x: number; y: number }; choix?: string; de?: number; prises?: string[]; option?: number; sl?: number; elus?: string[] }
/** Ce que le siège désigne aux étapes `cibleRepartie`, dans l'ordre. */
const elire = (elus: string[] = []) => { const reste = [...elus]; return (e: CascadeStep) => (e.kind === 'cibleRepartie' ? reste.shift() : undefined); };
/** Incante `id` au jet de 13, ou au DR `sl`, sur `cible` ou au point `en`, `choix` et options retenus, et joue ses étapes, chaque dé à `de`, le siège désignant `elus`. */
export function lancer(combat: Combat, id: string, { cible, en, choix, de = 50, prises, option, sl, elus }: Lancer = {}): Combat & { dr: number } {
  const jeu = combat.banc.getState;
  if (jeu().battle!.acted) donnerUnTourNeuf(combat.banc, 'l');
  incanter(combat, id, cible, choix);
  if (sl) reglerLIncantation(combat.banc.setState, (pc) => ({ result: { ...pc.result!, sl: drFixe(sl) } }));
  if (option) jeu().jetRegler('cascade', 'surincantationOption', option, idDeLIncantation(jeu()));
  if (prises) jeu().jetRegler('cascade', 'optionsDeSurincantation', prises.map((o) => `spells:${id}:${o}` as CleDOption), idDeLIncantation(jeu()));
  const dr = incantationEnCours(jeu())!.result!.sl;
  lesDesA(de, de, () => {
    if (incantationEnCours(jeu())?.zone && en) castCommitZone(jeu, combat.banc.setState, en);
    jeu().jetValider('cascade');
    if (jeu().pendingCascade?.participants[jeu().pendingCascade!.cursor].kind === 'deDuSort') { avanceEtapeCascade(jeu); jeu().jetValider('cascade'); }
    draineCascade(jeu, 60, (etape) => (etape.kind === 'contactDuSort' ? REUSSIT : undefined), elire(elus));
  });
  return { ...combat, dr };
}
export const E = (id: string, x: number, plus: Partial<Combatant> = {}, kind: Combatant['kind'] = 'ennemi') => ({ id, x, kind, plus });
export const perdues = (c: Combat, id: string) => c.qui(id).wounds.max - c.qui(id).wounds.current;
export const zones = ({ banc }: Combat) => zonesEnJeu(banc.getState());
export const scene = ({ banc }: Combat, plus: Partial<Scene>) => banc.setState((s) => ({ scene: { ...s.scene!, ...plus } }));
export const invoque = ({ banc }: Combat) => banc.getState().battle!.combatants.find((c) => c.summon)!;
export const peur = (c: Combatant) => c.psychState?.filter((p) => p.type === 'peur').length ?? 0;
export const passerLeRound = ({ banc }: Combat, de = 50) => lesDesA(de, de, () => { franchirLeRound(banc, banc.getState().battle!.order); lancerLeRoundDu(banc); draineCascade(banc.getState, 40); });
/** Mène `id` en ligne droite jusqu'à la colonne `x`, chaque dé à `de`. */
export const mener = ({ banc, qui }: Combat, id: string, x: number, de = 50) => {
  const { x: dep, y } = qui(id).pos!, sens = Math.sign(x - dep), chemin = Array.from({ length: Math.abs(x - dep) + 1 }, (_x, i) => ({ x: dep + sens * i, y }));
  lesDesA(de, de, () => { menerLeCouple(banc.getState, banc.setState, qui(id), chemin, chemin.slice(1)); draineCascade(banc.getState, 20); });
  banc.setState((s) => ({ battle: { ...s.battle! } }));
};
/** La case (`x`, `y`) est-elle à portée de marche de `id` ? */
export const atteint = ({ banc, qui }: Combat, id: string, x: number, y = 4) => {
  const { scene: lieu, battle } = banc.getState();
  return reachable(lieu!, qui(id).pos!, 12, moveEnv(lieu, battle!, qui(id), CAT)).has(`${x},${y}`);
};
export const jouerLeGeste = ({ banc }: Combat, id: string, qui = 'l', de = 1, elus?: string[]) => lesDesA(de, de, () => {
  donnerUnTourNeuf(banc, qui);
  banc.getState().jouerLeGesteOffert(qui, `spells/${id}`);
  draineCascade(banc.getState, 20, undefined, elire(elus));
});
export const narrees = (id: string) => JSON.stringify([sort(id).effects, sort(id).surincantation, sort(id).variants]).match(/"op":"narrative"/g)?.length ?? 0;
/** La scène, son sol fait de `terrain` partout où `dedans`. */
export const sol = (c: Combat, terrain: string, dedans: (x: number, y: number) => boolean) => scene(c, { layers: c.banc.getState().scene!.layers.map((l) => ({ ...l, tiles: l.tiles.map((t, i) => { const { w } = c.banc.getState().scene!.dimensions; return dedans(i % w, Math.floor(i / w)) ? terrain : t; }) })) });
