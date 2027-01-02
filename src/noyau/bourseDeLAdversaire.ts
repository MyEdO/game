/** Ce que le vis-à-vis d'une partie de taverne a sur lui, qu'il perd ou gagne à la table : un PNJ de la scène, ou un habitué de la salle. EDO 79 l.36-40 ; LDB 08 l.114-118 */
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { bourseBrass, bourseInstanceOf, setBourseBrass } from '../engine/bourse';
import { dayIndex } from '../engine/clock';
import { argentDuPnj } from '../engine/pnjDeCarriere';
import type { Combatant } from '../engine/types';
import { garderLesFichesDesPnj } from './combatPlacement';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { sourceDeLaGraine } from './rollSeam';
import { lieuDuGroupe } from './worldMap';

/** La bourse du vis-à-vis à l'ouverture d'une partie : sa fiche, l'habitué par son profil (`habitue`), et ce qu'elle tient, en sous de cuivre. */
export interface BourseAdverse { fiche: Combatant; habitue?: string; sous: number }

/** Combien de fois la mise que propose un PNJ il a au moins sur lui. */
const MISES_TENUES = 20;

/** L'habitué de profil `profil`, là où se tient le groupe. */
const cleDeLHabitue = (s: Jeu, profil: string): string => `${lieuDuGroupe(s)?.id ?? s.scene?.id ?? ''}/${profil}`;

/** Ce qu'a sur lui le vis-à-vis de fiche `fiche` : l'argent de son Statut (`argentDuPnj`), `taverne-bourse-habitues` fois, tiré une fois pour un PNJ, chaque jour pour un
 *  habitué, et de quoi tenir la mise `mise` qu'il propose ; puis ce que ses parties en ont laissé. `undefined`, sans limite, à la part nulle. PUR. */
export function bourseDeLAdversaire(s: Jeu, fiche: Combatant, habitue: string | undefined, mise: number, cat: Catalogue): BourseAdverse | undefined {
  const fois = regle('taverne-bourse-habitues', cat) as number;
  if (!fois) return undefined;
  const jour = dayIndex(s.gameTime), cle = habitue === undefined ? fiche.id : cleDeLHabitue(s, habitue);
  const laissee = habitue === undefined ? undefined : s.boursesDesHabitues[cle];
  const qui = habitue === undefined ? {} : { habitue };
  if (laissee?.jour === jour) return { fiche, ...qui, sous: laissee.sous };
  if (bourseInstanceOf(fiche)) return { fiche, ...qui, sous: bourseBrass(fiche) };
  const sienne = { ...structuredClone(fiche), id: [cle, ...(habitue === undefined ? [] : [jour]), s.suiteDesBrouillons.graine].join('/') };
  argentDuPnj(sienne, sourceDeLaGraine, cat);
  return { fiche, ...qui, sous: Math.max(bourseBrass(sienne) * fois, mise * MISES_TENUES) };
}

/** Porte `brass` sous de cuivre, signés, à la bourse `b` du vis-à-vis : celle de l'habitué pour la journée, ou celle de la fiche que garde le PNJ. */
export function mouvoirLaBourseAdverse(get: Get, set: Set, { fiche, habitue, sous }: BourseAdverse, brass: number): void {
  const reste = Math.max(0, sous + brass);
  if (habitue === undefined) {
    const sienne = structuredClone(fiche);
    setBourseBrass(sienne, reste, () => `${fiche.id}-bourse`, get().catalogue);
    return garderLesFichesDesPnj(get, set, [sienne]);
  }
  const jour = dayIndex(get().gameTime);
  set((s) => ({
    boursesDesHabitues: { ...Object.fromEntries(Object.entries(s.boursesDesHabitues).filter(([, x]) => x.jour === jour)), [cleDeLHabitue(s, habitue)]: { jour, sous: reste } },
  }));
}
