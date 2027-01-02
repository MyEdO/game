/** LA JOURNÉE D'UN HABITANT : ses moments d'un jour de la ville, pris à sa journée type. PUR. MyEdO/game#8168 */
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { entreeDe } from '../../../data/schemas/catalogue/catalogue';
import type { Id } from '../../../data/schemas/grammaire/ref';
import { MINUTE_DE_BASCULE, type MomentDeJournee, type RoleDeMoment } from '../../../data/schemas/grammaire/journee-type';
import { MINUTES_PER_DAY, toDate } from '../../../engine/clock';
import { garanti } from '../../../lib/garanti';
import { hash32 } from '../../../lib/hash';
import type { HabitantDeVille } from './gens';

/** Ce qu'un habitant fait de `debut` à `fin` exclue, en minutes depuis l'époque : son `role`, et au `rang`-ième moment d'emploi de sa journée ;
 *  ou l'`evenement` de la ville auquel il prend part. */
export type MomentDHabitant = { debut: number; fin: number; rang: number } & ({ role: RoleDeMoment; evenement?: undefined } | { evenement: string; role?: undefined });

/** Le jour de la semaine que vit la ville un jour intercalaire. */
const JOUR_DE_FETE: Id<'jourDeLaSemaine'> = 'festag';
/** L'écart (min) d'un habitant à sa journée type, au plus. */
export const ECART_MAX = 20;
/** La veille, le jour et le lendemain : un moment passe la bascule. */
const TROIS_JOURS = 3 * MINUTES_PER_DAY;
const modulo = (m: number, n: number) => ((m % n) + n) % n;

/** La journée type que vit un habitant : celle de son équipe. */
export const journeeTypeDe = ({ journees, equipe }: HabitantDeVille): string => garanti(journees[equipe], equipe, 'journée type de l’équipe');
/** Un habitant est-il d'une relève : d'autres équipes que la sienne tiennent son poste avant et après lui ? */
export const estDeReleve = ({ journees }: HabitantDeVille): boolean => journees.length > 1;

/** Les moments de la journée type `id` du catalogue. */
export const momentsDuType = (id: string, cat: Catalogue): readonly MomentDeJournee[] => garanti(entreeDe('journeesTypes', id, cat), id, 'journée type').moments;

/** Chaque moment au rang de son emploi parmi ceux des mêmes jours. */
function rangerLesEmplois(moments: readonly MomentDeJournee[]) {
  const emplois = new Map<string, number>();
  return moments.map(({ debut, minutes, role, jours }) => {
    const cle = jours?.join() ?? '', vus = emplois.get(cle) ?? 0;
    if (role === 'emploi') emplois.set(cle, vus + 1);
    return { debut, fin: (debut + minutes) % MINUTES_PER_DAY, role, jours, rang: role === 'emploi' ? vus : Math.max(0, vus - 1) };
  });
}

/** Les créneaux de `couches` dans l'ordre d'un cycle de `duree` minutes, chaque couche y prenant la place des précédentes. Lève ceux d'une même couche
 *  qui se disputent une minute. */
function superposer<T extends { debut: number; fin: number }>(id: string, couches: readonly (readonly T[])[], duree: number): T[] {
  const minutes = Array.from<T | undefined>({ length: duree }), couche = new Uint8Array(duree);
  couches.forEach((creneaux, rang) => {
    for (const creneau of creneaux) {
      const longueur = (creneau.fin - creneau.debut + duree) % duree || duree;
      for (let i = 0; i < longueur; i++) {
        const m = (creneau.debut + i) % duree;
        if (couche[m] === rang + 1) throw new Error('Créneaux superposés pour ' + id);
        minutes[m] = creneau;
        couche[m] = rang + 1;
      }
    }
  });
  const suite: T[] = [];
  minutes.forEach((creneau, m) => {
    if (creneau && creneau === minutes[m - 1]) suite[suite.length - 1].fin = m + 1;
    else if (creneau) suite.push({ ...creneau, debut: m, fin: m + 1 });
  });
  if (suite.length > 1 && minutes[0] && minutes[0] === minutes[duree - 1]) suite[suite.length - 1].fin = suite.shift()!.fin;
  return suite;
}

/** Les moments qui touchent le jour `jour` de la ville, de 5 h à 5 h, entiers et sans trou, avec celui qui les précède et celui qui les suit : une
 *  lecture par habitant, aux `evenements` auxquels il prend part (minutes du jour). */
export function lireLeJour(jour: number, cat: Catalogue): (habitant: HabitantDeVille, evenements?: readonly { id: string; debut: number; fin: number }[]) => readonly MomentDHabitant[] {
  const origine = (jour - 1) * MINUTES_PER_DAY + MINUTE_DE_BASCULE, veilleAuLendemain = [0, 1, 2];
  const jours = veilleAuLendemain.map((d) => toDate((jour - 1 + d) * MINUTES_PER_DAY, cat).semaine?.id ?? JOUR_DE_FETE);
  const pose = (d: number, { debut, fin }: { debut: number; fin: number }) => ({
    debut: d * MINUTES_PER_DAY + modulo(debut - MINUTE_DE_BASCULE, MINUTES_PER_DAY),
    fin: d * MINUTES_PER_DAY + modulo(debut - MINUTE_DE_BASCULE, MINUTES_PER_DAY) + (modulo(fin - debut, MINUTES_PER_DAY) || MINUTES_PER_DAY),
  });
  const gabarits = new Map<string, MomentDHabitant[]>();
  const gabaritDe = (type: string) => {
    let gabarit = gabarits.get(type);
    if (!gabarit) {
      const ranges = rangerLesEmplois(momentsDuType(type, cat));
      const couche = (propre: boolean) => veilleAuLendemain.flatMap((d) => ranges
        .filter((m) => propre ? m.jours?.some((j) => j === jours[d]) : !m.jours)
        .map((m): MomentDHabitant => ({ ...pose(d, m), role: m.role, rang: m.rang })));
      gabarits.set(type, gabarit = superposer(type, [couche(false), couche(true)], TROIS_JOURS));
    }
    return gabarit;
  };
  /** Ceux de `moments`, décalés de `ecart`, qui touchent le jour, et leurs voisins. */
  const duJour = (moments: readonly MomentDHabitant[], ecart: number) => {
    const poses = moments.map((m) => ({ ...m, debut: m.debut + ecart, fin: m.fin + ecart + (m.fin <= m.debut ? TROIS_JOURS : 0) }));
    const premier = poses.findIndex((m) => m.fin > MINUTES_PER_DAY), suivant = poses.findIndex((m) => m.debut >= 2 * MINUTES_PER_DAY);
    return poses.slice(Math.max(0, premier - 1), suivant < 0 ? undefined : suivant + 1).map((m) => ({ ...m, debut: origine + m.debut, fin: origine + m.fin }));
  };
  const journees = new Map<string, readonly MomentDHabitant[]>();
  return (habitant, evenements = []) => {
    const ecart = estDeReleve(habitant) ? 0 : hash32('ecart', habitant.id) % (2 * ECART_MAX + 1) - ECART_MAX, type = journeeTypeDe(habitant);
    if (evenements.length) {
      const ordinaires = gabaritDe(type).map((m) => ({ ...m, debut: modulo(m.debut + ecart, TROIS_JOURS), fin: modulo(m.fin + ecart, TROIS_JOURS) }));
      return duJour(superposer(habitant.id, [ordinaires, veilleAuLendemain.flatMap((d) => evenements.map((e): MomentDHabitant => ({ ...pose(d, e), evenement: e.id, rang: 0 })))], TROIS_JOURS), 0);
    }
    const cle = type + '|' + ecart;
    let journee = journees.get(cle);
    if (!journee) journees.set(cle, journee = duJour(gabaritDe(type), ecart));
    return journee;
  };
}

/** Les moments d'un habitant le jour `jour` de la ville (rang de `dayIndex`), dans l'ordre et sans trou, de 5 h à 5 h ; le premier et le dernier, entiers,
 *  peuvent déborder sur la veille et le lendemain. @internal */
export function momentsDuJour(habitant: HabitantDeVille, jour: number, cat: Catalogue): MomentDHabitant[] {
  const bascule = jour * MINUTES_PER_DAY + MINUTE_DE_BASCULE;
  return lireLeJour(jour, cat)(habitant).filter((m) => m.fin > bascule && m.debut < bascule + MINUTES_PER_DAY);
}
