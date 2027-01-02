/** QUI ALLUME LES LANTERNES D'UNE VILLE : une maison la sienne quand quelqu'un y est, l'allumeur les autres à son passage. PUR. MyEdO/game#8168 */
import { MINUTE_DE_BASCULE } from '../../../data/schemas/grammaire/journee-type';
import { MINUTES_PER_DAY } from '../../../engine/clock';
import type { HabitantDeVille, LocalDeVille, MomentTenu, PointDeVille, RefDeTenue } from './gens';
import { tenuA } from './presences';

/** Le métier, au peuplement, de qui allume au soir et souffle au matin les lanternes que nulle maison ne tient. */
const ALLUMEUR = 'allumeur-de-lanternes';
/** La minute du jour qui part la ronde du matin de celle du soir. */
const MIDI = 12 * 60;
/** Le midi de la journée de ville où tombe la `minute`. */
const midiDe = (minute: number) => Math.floor((minute - MINUTE_DE_BASCULE) / MINUTES_PER_DAY) * MINUTES_PER_DAY + MIDI;

/** Une lanterne du dehors, au relevé (m), et la `maison` qui la porte ; aucune, celle d'un lampadaire. */
export interface LanterneDeVille extends PointDeVille { maison?: string }

/** Un arrêt de la ronde : où il est, et la minute où un allumeur y passe d'abord, au matin et au soir. */
interface Arret { ou: PointDeVille; matin: number; soir: number }

const cleDe = (ref: RefDeTenue): string => JSON.stringify(ref);

/** Lesquelles des `lanternes` brûlent à une minute de la journée que tiennent les `gens`, au rang de chacune. */
export function lanternesTenues(lanternes: readonly LanterneDeVille[], { locaux, point, gens, journees }: {
  locaux: ReadonlyMap<string, Pick<LocalDeVille, 'maison'>>; point: (ref: RefDeTenue) => PointDeVille | undefined; gens: readonly HabitantDeVille[]; journees: ReadonlyMap<string, readonly MomentTenu[]>;
}): (minute: number) => boolean[] {
  const maisons = new Set([...locaux.values()].map(({ maison }) => maison)), arrets = new Map<string, Arret>();
  for (const { id, vie, emploi } of gens) {
    if (vie !== ALLUMEUR || !emploi || !('tournee' in emploi)) continue;
    for (const ref of emploi.tournee) {
      const ou = point(ref);
      if (ou && !arrets.has(cleDe(ref))) arrets.set(cleDe(ref), { ou, matin: -Infinity, soir: Infinity });
    }
    for (const { debut, ou } of journees.get(id) ?? []) {
      const arret = 'devant' in ou ? arrets.get(cleDe(ou.devant)) : 'place' in ou ? arrets.get(cleDe({ place: ou.place })) : undefined;
      if (!arret) continue;
      if (debut >= midiDe(debut)) arret.soir = Math.min(arret.soir, debut);
      else if (arret.matin === -Infinity || debut < arret.matin) arret.matin = debut;
    }
  }
  const loin = ({ x, z }: PointDeVille) => ({ ou }: Arret) => Math.hypot(ou.x - x, ou.z - z);
  const duPlusPres = (l: PointDeVille): Arret | undefined => [...arrets.values()].sort((a, b) => loin(l)(a) - loin(l)(b))[0];
  const tenues = lanternes.map((l) => (l.maison !== undefined && maisons.has(l.maison) ? l.maison : duPlusPres(l)));
  return (minute) => {
    const auMatin = minute < midiDe(minute), habitees = new Set<string>();
    for (const moments of journees.values()) {
      const ou = tenuA(moments, minute)?.ou, maison = ou && 'local' in ou && locaux.get(ou.local)?.maison;
      if (maison) habitees.add(maison);
    }
    return tenues.map((tenue) => (typeof tenue === 'string' ? habitees.has(tenue) : !!tenue && (auMatin ? minute < tenue.matin : minute >= tenue.soir)));
  };
}
