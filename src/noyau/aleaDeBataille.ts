/**
 * Le FACTEUR ENVIRONNEMENTAL d'une bataille de masse (`mass-battle.json › hazards`) : celui qui pèse, et ce que lisent de sa
 * seule donnée les combattants, la rivière qu'il coupe dans le terrain d'un combat, la visibilité et la Maladresse.
 * ADE II 29 l.200-213
 */
import type { PassiveMod } from '../engine/ops/passifs';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant, EffectSource } from '../engine/types';
import type { HazardRow } from '../engine/massBattle';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Occupant } from '../data/schemas/grammaire/passage';
import { garanti } from '../lib/garanti';
import { isOutOfAction } from '../engine/poseDesEtats';
import { adverseAuGroupe, campOf } from '../engine/relations';
import { DIR8_DELTA, type Dir8 } from '../geometry/dir8';
import type { EtatObserve, Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDAleaDeBataille } from './designations';
import { occupantsVises } from './monde/passages';
import { isIndoor, type Scene } from './monde/scene';
import { bandeDeTerrain, zoneCovers, type BattleZone } from './monde/zones';

/** Le facteur qui pèse sur une bataille : la Puissance qu'il a donnée à l'ennemi et celle de son départ sans elle
 *  (`releves`), le Round de bataille à la fin duquel il finit (`finApres`), et s'il pèse sur le seul ennemi.
 *  ADE II 29 l.210-212 */
export interface AleaQuiPese { id: IdDAleaDeBataille; releves?: { puissance: number; depart: number }; finApres?: number; ennemiSeul?: true }

type EtatDeLAlea = Partial<Pick<Jeu, 'massBattle'>> & Partial<CatalogueDeLaPartie>;

/** La rangée du facteur `alea`. */
export const rangeeDeLAlea = (alea: AleaQuiPese, cat: Catalogue): HazardRow => garanti(entreeDe('massBattleHazards', alea.id, cat), alea.id, 'aléa de bataille');

/** Le facteur qui pèse sur la bataille de `s` et sa rangée ; `undefined` sans lui. */
export function aleaQuiPese(s: EtatDeLAlea): { alea: AleaQuiPese; rangee: HazardRow } | undefined {
  const alea = s.massBattle?.phase === 'round' ? s.massBattle.hazard : undefined;
  return alea && { alea, rangee: rangeeDeLAlea(alea, catalogueDu(s)) };
}

const sourceDeLAlea = (id: string): EffectSource => ({ kind: 'aleaDeBataille', id });

/** Ce que le facteur réserve à `c` : les lignes qui le visent, sur sa bande s'il en a une. ADE II 29 l.202-213 */
function lignesDeLAlea(s: EtatDeLAlea & Pick<Jeu, 'battle' | 'scene'>, c: Combatant): { rangee: HazardRow; lignes: readonly Occupant[] } | undefined {
  const pese = aleaQuiPese(s);
  if (!pese?.rangee.occupants || (pese.alea.ennemiSeul && !adverseAuGroupe(campOf(c)))) return undefined;
  const cat = catalogueDu(s);
  if (pese.rangee.bande) {
    const bande = s.battle?.zones?.find((z) => z.source?.kind === 'aleaDeBataille');
    if (!bande || !zoneCovers(bande, c, s.scene, cat)) return undefined;
  }
  return { rangee: pese.rangee, lignes: occupantsVises(pese.rangee.occupants, c, cat) };
}

/** Les passifs que le facteur projette, par id, sur les combattants et sur les héros du groupe hors du combat. ADE II 29 l.202-213 */
export function passifsDeLAlea(s: EtatObserve & Partial<CatalogueDeLaPartie>): Map<string, PassiveMod[]> {
  const parPorteur = new Map<string, PassiveMod[]>();
  if (!aleaQuiPese(s)) return parPorteur;
  for (const c of [...s.party, ...(s.battle?.combatants ?? [])]) {
    const du = isOutOfAction(c, catalogueDu(s)) ? undefined : lignesDeLAlea(s, c);
    const mods = du?.lignes.flatMap(({ passive }) => structuredClone(passive ?? [])) // #2097
      .map((op): PassiveMod => ({ op, kind: 'intrinseque', src: { category: 'massBattleHazards', id: du.rangee.id }, label: du.rangee.label }));
    if (mods?.length) parPorteur.set(c.id, mods);
    else parPorteur.delete(c.id);
  }
  return parPorteur;
}

/** Ce que `c` subit de plus sur une Maladresse, et le facteur qui le cause. ADE II 29 l.209 */
export function maladresseDeLAlea(s: EtatDeLAlea & Pick<Jeu, 'battle' | 'scene'>, c: Combatant): { source: EffectSource; ops: GameOp[] } | undefined {
  const du = lignesDeLAlea(s, c);
  const ops = du?.lignes.flatMap(({ maladresse }) => maladresse ?? []) ?? [];
  return du && ops.length ? { source: sourceDeLAlea(du.rangee.id), ops } : undefined;
}

/** La bande que le facteur coupe entre les deux camps de `combatants`, en travers de `scene`, et le sens de son courant ; rien
 *  dans un intérieur. ADE II 29 l.210 */
export function bandeDeLAlea(s: EtatDeLAlea, scene: Scene, combatants: readonly Combatant[]): BattleZone[] {
  const rangee = aleaQuiPese(s)?.rangee;
  if (!rangee?.bande || isIndoor(scene)) return [];
  const milieu = (hostiles: boolean): { x: number; y: number } | undefined => {
    const places = combatants.flatMap((c) => (c.pos && adverseAuGroupe(campOf(c)) === hostiles ? [c.pos] : []));
    const moyenne = (axe: 'x' | 'y') => places.reduce((somme, p) => somme + p[axe], 0) / places.length;
    return places.length ? { x: moyenne('x'), y: moyenne('y') } : undefined;
  };
  const a = milieu(false), b = milieu(true);
  if (!a || !b) return [];
  const courant: Dir8 = Math.abs(a.x - b.x) >= Math.abs(a.y - b.y) ? 'S' : 'E';
  return [{
    id: rangee.id, label: rangee.label, duration: { scale: 'permanent' }, source: sourceDeLAlea(rangee.id), rendu: { ...rangee.bande.rendu }, courant,
    tiles: bandeDeTerrain(scene, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, DIR8_DELTA[courant], rangee.bande.metres),
  }];
}
