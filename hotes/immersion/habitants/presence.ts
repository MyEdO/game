/** QUI EST LÀ : où se tient chaque habitant d'une ville à l'heure qu'il est, et ceux qui sont assez près de l'œil pour qu'on les voie. */
import {
  aLaPart,
  dayIndex,
  journeeChangee,
  MINUTE_DE_BASCULE,
  tenuA,
  type EcartsDHabitants,
  type HabitantDeVille,
  type MomentTenu,
  type PlaceTenue,
  type PointDeVille,
  type PointDuChemin,
  type VilleOuverte,
} from '../../../src/noyau/index';

export const distance = (a: PointDeVille, b: PointDeVille) => Math.hypot(a.x - b.x, a.z - b.z);

/** Un habitant à l'heure qu'il est : son moment, la place qu'il y tient, ou le chemin qu'il y fait. */
export interface Passant {
  liens: HabitantDeVille;
  moment?: MomentTenu;
  place?: PlaceTenue;
  chemin?: PointDuChemin[];
  /** Où le veut son heure, sur son chemin ou à sa place. */
  ici?: PointDuChemin;
  /** Son poste n'a plus d'homme pour lui, ou il n'est plus de la ville. */
  absent?: boolean;
}

/** Jusqu'où (m) se voit qui est dans une maison. */
export const PORTEE_DEDANS_M = 18;
/** Le temps (ms) que prend au plus, d'un relevé à l'autre, la recherche des chemins. */
const RECHERCHE_MS = 3;
/** Les chemins que l'on retient. */
const CHEMINS_RETENUS = 400;

/** Suit depuis la `minute` les habitants de `ville` tels que la partie les change, sauf ceux qu'`absent` dit partis de leur poste. */
export function suivreLesPresences({ ville, rues, point, placeDe }: VilleOuverte, { absent, ecarts, minute: debut }: { absent: (habitant: HabitantDeVille) => boolean; ecarts: () => EcartsDHabitants; minute: number }) {
  const passants = new Map<string, Passant>(), chemins = new Map<string, PointDuChemin[]>();
  let enCours: { cle: string; toutDroit: PointDuChemin[]; recherche: ReturnType<typeof rues.chercher> } | undefined;
  let jour: number, lus: EcartsDHabitants, gens: readonly HabitantDeVille[], journees: ReturnType<typeof journeeChangee>['journees'];
  relire(debut);

  /** Relit la journée où tombe la `minute` quand elle n'est plus celle que l'on suit, ou que la partie a changé quelqu'un. */
  function relire(minute: number) {
    const ceJour = dayIndex(minute - MINUTE_DE_BASCULE), ceux = ecarts();
    if (ceJour === jour && ceux === lus) return;
    [jour, lus] = [ceJour, ceux];
    const jouee = journeeChangee(ville, lus, jour), ids = new Set(jouee.ville.gens.map(({ id }) => id));
    ({ ville: { gens }, journees } = jouee);
    for (const [id, p] of passants) {
      if (ids.has(id)) continue;
      p.absent = true;
      passants.delete(id);
    }
    for (const liens of gens) {
      const p = passants.get(liens.id);
      if (!p) { passants.set(liens.id, { liens }); continue; }
      p.liens = liens;
      if (p.moment && JSON.stringify(p.moment) !== JSON.stringify(tenuA(journees.get(liens.id) ?? [], minute))) p.moment = undefined;
    }
  }

  /** Avance la recherche en cours jusqu'à l'heure `avant`, et retient le chemin trouvé, tout droit s'il n'en est pas. */
  function chercher(avant: number) {
    while (enCours && performance.now() < avant) {
      const { value, done } = enCours.recherche.next();
      if (!done) continue;
      if (chemins.size >= CHEMINS_RETENUS) chemins.clear();
      chemins.set(enCours.cle, value ?? enCours.toutDroit);
      enCours = undefined;
    }
  }
  /** Le chemin de `de` à `vers` par les rues ; `undefined` : il reste à chercher, le temps est passé. */
  function cheminDe(de: PointDeVille, vers: PointDeVille, avant = Infinity): PointDuChemin[] | undefined {
    const cle = [de.x, de.z, vers.x, vers.z].join();
    if (!chemins.has(cle)) {
      if (avant === Infinity || !enCours) enCours = { cle, toutDroit: [de, vers], recherche: rues.chercher(de, vers) };
      chercher(avant);
    }
    return chemins.get(cle);
  }

  /** Met chacun à la `minute` (depuis l'époque), et rend ceux qui sont à `portee` mètres d'`oeil`, ou à `PORTEE_DEDANS_M` dans une maison. */
  function aLHeure(minute: number, oeil: PointDeVille, portee: number): Passant[] {
    const avant = performance.now() + RECHERCHE_MS, proches: Passant[] = [];
    relire(minute);
    chercher(avant);
    for (const p of passants.values()) {
      if (!p.moment || minute < p.moment.debut || minute >= p.moment.fin) {
        p.moment = tenuA(journees.get(p.liens.id) ?? [], minute);
        p.place = p.moment && placeDe(p.moment.ou);
        p.chemin = undefined;
        p.ici = p.place;
      }
      p.absent = absent(p.liens);
      if (!p.moment || p.absent) continue;
      const { ou, debut, fin } = p.moment;
      if ('de' in ou) {
        const a = point(ou.de), b = point(ou.vers);
        p.ici = a;
        if (!a || !b || distance(a, oeil) + distance(oeil, b) > 1.5 * distance(a, b) + 2 * portee) continue;
        p.chemin ??= cheminDe(a, b, avant);
        if (!p.chemin) continue;
        p.ici = aLaPart(p.chemin, (minute - debut) / (fin - debut)).point;
      } else if ('derriere' in ou) p.ici = passants.get(ou.derriere)?.ici;
      if (p.ici && distance(p.ici, oeil) <= (p.place?.local ? PORTEE_DEDANS_M : portee)) proches.push(p);
    }
    return proches;
  }
  return { aLHeure, cheminDe, passants, gens: () => gens, journees: () => journees };
}
