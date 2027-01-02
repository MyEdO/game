/** QUI EST LÀ : où se tient chaque habitant d'une ville à l'heure qu'il est, et ceux qui sont assez près de l'œil pour qu'on les voie. */
import {
  aLaPart,
  dayIndex,
  deroulerLaJourneeChangee,
  MINUTE_DE_BASCULE,
  tenuA,
  type EcartsDHabitants,
  type HabitantDeVille,
  type JourneeChangee,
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
/** Le temps (ms) que prennent au plus dans une image la recherche des chemins et le calcul d'une journée. */
const RECHERCHE_MS = 3;
/** L'avance (min) avec laquelle se calcule la journée du lendemain. */
const AVANCE_DU_LENDEMAIN_MIN = 60;
/** Les chemins que l'on retient. */
const CHEMINS_RETENUS = 400;

/** Suit depuis la `minute` les habitants de `ville` tels que la partie les change, sauf ceux qu'`absent` dit partis de leur poste. */
export function suivreLesPresences({ ville, rues, point, placeDe }: VilleOuverte, { absent, ecarts, minute: debut }: { absent: (habitant: HabitantDeVille) => boolean; ecarts: () => EcartsDHabitants; minute: number }) {
  const passants = new Map<string, Passant>(), chemins = new Map<string, PointDuChemin[]>();
  let enCours: { cle: string; toutDroit: PointDuChemin[]; recherche: ReturnType<typeof rues.chercher> } | undefined;
  let jour: number, lus: EcartsDHabitants, gens: readonly HabitantDeVille[], journees: JourneeChangee['journees'];
  let calcul: { jour: number; lus: EcartsDHabitants; suite: Generator<void, JourneeChangee>; faite?: JourneeChangee } | undefined;
  let tour: { reste: Iterator<Passant>; proches: Passant[] } | undefined;
  relire(debut);

  /** Avance le calcul en cours d'une journée jusqu'à l'heure `avant`. */
  function calculer(avant: number) {
    while (calcul && !calcul.faite && performance.now() < avant) {
      const { value, done } = calcul.suite.next();
      if (done) calcul.faite = value;
    }
  }
  /** La journée `vise` sous les écarts `ceux`, si son calcul est fait ; il commence sinon. */
  function journeeFaite(vise: number, ceux: EcartsDHabitants): JourneeChangee | undefined {
    if (calcul?.jour !== vise || calcul.lus !== ceux) calcul = { jour: vise, lus: ceux, suite: deroulerLaJourneeChangee(ville, ceux, vise) };
    return calcul.faite;
  }
  /** Relit la journée où tombe la `minute` quand elle n'est plus celle que l'on suit, ou, une fois calculée, quand la partie a changé quelqu'un ; prépare celle du lendemain. */
  function relire(minute: number) {
    const ceJour = dayIndex(minute - MINUTE_DE_BASCULE), ceux = ecarts();
    if (ceJour === jour && ceux === lus) {
      const demain = dayIndex(minute + AVANCE_DU_LENDEMAIN_MIN - MINUTE_DE_BASCULE);
      if (demain !== jour) journeeFaite(demain, ceux);
      return;
    }
    if (!journeeFaite(ceJour, ceux) && ceJour === jour) return;
    calculer(Infinity);
    const jouee = calcul!.faite!;
    [jour, lus] = [ceJour, ceux];
    const ids = new Set(jouee.ville.gens.map(({ id }) => id));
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

  /** Met `p` à la `minute` ; est-il à `portee` mètres d'`oeil`, ou à `PORTEE_DEDANS_M` dans une maison ? */
  function mettreALHeure(p: Passant, minute: number, oeil: PointDeVille, portee: number, partis: EcartsDHabitants, avant: number): boolean {
    if (!p.moment || minute < p.moment.debut || minute >= p.moment.fin) {
      p.moment = tenuA(journees.get(p.liens.id) ?? [], minute);
      p.place = p.moment && placeDe(p.moment.ou);
      p.chemin = undefined;
      p.ici = p.place;
    }
    p.absent = absent(p.liens) || (partis[p.liens.id]?.fin?.depuis ?? Infinity) <= minute;
    if (!p.moment || p.absent) return false;
    const { ou, debut, fin } = p.moment;
    if ('de' in ou) {
      const a = point(ou.de), b = point(ou.vers);
      p.ici = a;
      if (!a || !b || distance(a, oeil) + distance(oeil, b) > 1.5 * distance(a, b) + 2 * portee) return false;
      p.chemin ??= cheminDe(a, b, avant);
      if (!p.chemin) return false;
      p.ici = aLaPart(p.chemin, (minute - debut) / (fin - debut)).point;
    } else if ('derriere' in ou) p.ici = passants.get(ou.derriere)?.ici;
    return !!p.ici && distance(p.ici, oeil) <= (p.place?.local ? PORTEE_DEDANS_M : portee);
  }
  /** Met à la `minute` (depuis l'époque) la `part` suivante des habitants ; le tour fait, rend ceux qui sont à `portee` mètres d'`oeil`, ou à `PORTEE_DEDANS_M` dans une maison. Un tour se fait d'une traite à la part 1. */
  function aLHeure(minute: number, oeil: PointDeVille, portee: number, part: number): Passant[] | undefined {
    const partis = ecarts();
    relire(minute);
    const avant = performance.now() + RECHERCHE_MS;
    chercher(avant);
    if (!tour || part >= 1) tour = { reste: passants.values(), proches: [] };
    const { reste, proches } = tour;
    let fini = false;
    for (let n = Math.ceil(passants.size * part); n >= 0 && !fini; n--) {
      const { value: p, done } = reste.next();
      if (done) fini = true;
      else if (mettreALHeure(p, minute, oeil, portee, partis, avant)) proches.push(p);
    }
    calculer(avant);
    if (!fini) return undefined;
    tour = undefined;
    return proches.filter((p) => p.moment && !p.absent);
  }
  return { aLHeure, cheminDe, passants, gens: () => gens, journees: () => journees };
}
