/** L'ALLURE D'UN PASSANT : un corps va de la place qu'il quitte à celle que son heure lui donne, par les rues puis pas à pas, et s'écarte de qui lui barre le chemin. */
import type { Assise, MomentTenu, PlaceTenue, PointDeVille as Point, PointDuChemin } from '../../../src/noyau/index';
import { hash32 } from '../../../src/lib/hash';
import type { suivreLaTrace } from './arrets';
import { distance, type Passant } from './presence';

/** L'écart (m) au-delà duquel la cote d'un plancher n'est pas celle du sol où l'on marche : un étage, les planches d'un échafaudage. */
export const ECART_DU_PLANCHER_M = 0.6;
/** L'allure (m/s) d'un habitant qui marche. */
const VITESSE_M_S = 1.28;
/** L'écart (m) d'une file, d'un marcheur au suivant, et celui au-delà duquel il cherche son chemin pour la rejoindre. */
export const ECART_DE_LA_FILE_M = 1.2;
const RATTRAPAGE_M = 2;
const RECHERCHE_PAR_IMAGE_MS = 2;
/** Le temps (s) qu'un marcheur attend derrière qui le gêne avant de s'écarter, puis de chercher un autre chemin. */
const PATIENCE_S = 0.55, ABANDON_S = 2;
/** Le temps (s) entre deux essais d'un marcheur gêné pour s'écarter, et ceux qui cherchent dans une même image leur point suivant, au plus. */
const ESSAI_S = 0.25, VISEES_PAR_IMAGE = 4;
/** La rue se prend à sa droite : de combien (m), au moins et en plus. */
const A_DROITE_M = 0.3, A_DROITE_EN_PLUS_M = 0.5, A_DROITE_SUR_UN_PONT_M = 1.5;
/** Jusqu'à combien de points du chemin l'on coupe droit. */
const RACCOURCI = 4;
/** À moins de tant de mètres, on n'a pas de rue à prendre. */
const A_COTE_M = 20;

/** Un point où passe un corps, à la cote de son plancher dans une maison, `pontM` celle du tablier où un pont le porte ; sans elles, celui de la rue. */
export type Pas = Point & { solM?: number; pontM?: number };
/** Où se tient un corps, et ce qui l'y porte : la cote de son plancher, son siège, son lit, la maison où il est. */
export type Posture = Pas & { cap: number; assise?: Assise; couche?: number; local?: string };

export interface Marcheur {
  passant: Passant;
  /** Ce qu'il est en train de faire : son heure peut avoir passé outre. */
  moment: MomentTenu;
  position: Posture;
  orientation: number;
  /** La place où il va se tenir ; absente quand il ne fait que passer. */
  but?: Posture;
  /** Les points par où il lui reste à aller, et celui qu'il vise. */
  route: Pas[];
  vise?: Pas;
  /** Le seuil par où il sort de la maison où il est. */
  sortie?: Pas;
  recherche?: Generator<void, Pas[]>;
  attente: number;
  bloque: number;
  trace: ReturnType<typeof suivreLaTrace>;
}

interface Rue {
  /** Va-t-on droit de `de` à `vers`, d'un plancher à l'autre compris ? */
  passe: (de: Pas, vers: Pas) => boolean;
  /** Les points du chemin de `de` à `vers`, `de` exclu, cherché par à-coups ; aucun s'il n'en est pas. */
  chemin: (de: Pas, vers: Pas) => Generator<void, Pas[]>;
  sol: (x: number, z: number, depuis?: number) => number;
  /** L'œil voit-il qui se tient là ? */
  vu: (p: Pas & { local?: string }) => boolean;
  /** Le seuil d'une maison. */
  seuil: (local: string) => Point | undefined;
  parLesRues: (de: Point, vers: Point) => PointDuChemin[];
  /** Ce qui barre `p` à `m` : un autre arrêté là, ou le visiteur. */
  occupe: (m: Marcheur, p: Point) => boolean;
}

/** Ce que n'a pas qui est debout dans la rue. */
const dansLaRue = { solM: undefined, pontM: undefined, assise: undefined, couche: undefined, local: undefined };
const estEnChemin = ({ ou }: MomentTenu) => 'de' in ou;
const estAUnEtage = (rue: Pick<Rue, 'sol'>, { x, z, solM }: Posture) => solM !== undefined && Math.abs(rue.sol(x, z, 0) - solM) > ECART_DU_PLANCHER_M;

export function allureDesPassants(rue: Rue) {
  const { chemin, sol, vu, seuil, parLesRues, occupe } = rue, passe = (de: Pas, vers: Pas) => vers.pontM !== undefined || rue.passe(de, vers);

  const viser = (m: Marcheur, route: Pas[]) => Object.assign(m, { route, vise: undefined, recherche: undefined, bloque: 0, attente: 0 });

  /** Mène `m` où le veut le moment de son heure, à la place `but` s'il en tient une. */
  function partir(m: Marcheur, but: Posture | undefined) {
    const { position, passant: { moment, chemin: rues = [] } } = m;
    m.moment = moment!;
    m.but = but;
    const sortie = m.sortie = position.local !== undefined && position.local !== but?.local ? seuil(position.local) : undefined, dehors = sortie ? [sortie] : [], depart = sortie ?? position;
    if (estEnChemin(m.moment)) {
      const pres = rues.reduce((mieux, p, i) => (distance(p, depart) < distance(rues[mieux], depart) ? i : mieux), 0);
      return viser(m, [...dehors, ...rues.slice(Math.min(pres + 1, rues.length - 1))]);
    }
    if (!but) return viser(m, dehors);
    if (but.solM === position.solM && but.local === position.local && distance(but, position) < 0.01) return arriver(m);
    const entree = but.local !== undefined && but.local !== position.local ? seuil(but.local) : undefined, arrivee = entree ?? but;
    return viser(m, [...dehors, ...(distance(depart, arrivee) > A_COTE_M ? parLesRues(depart, arrivee).slice(1, -1) : []), ...(entree ? [entree] : []), but]);
  }

  /** Met `m` où il allait. */
  function arriver(m: Marcheur) {
    const { position, but } = m;
    if (but) Object.assign(position, dansLaRue, but);
    viser(m, []);
  }

  const rangDeSortie = ({ sortie, route }: Marcheur) => (sortie ? route.indexOf(sortie) : -1);

  /** Le point suivant d'un pont, à droite de son tablier. */
  function surLeTablier([p, suite]: readonly Pas[]): Pas {
    const l = suite ? distance(p, suite) || 1 : 1;
    return suite?.pontM === undefined ? p : { ...p, x: p.x - A_DROITE_SUR_UN_PONT_M * (suite.z - p.z) / l, z: p.z + A_DROITE_SUR_UN_PONT_M * (suite.x - p.x) / l };
  }

  /** Le point que `m` vise, le plus loin que son chemin se laisse couper, à droite de la rue ; un seuil ne se coupe pas. */
  function prochainPoint(m: Marcheur): Pas | undefined {
    const { position, route, but, passant: { liens: { id } } } = m, sortie = rangDeSortie(m);
    const auPlus = sortie >= 0 ? sortie : but?.local !== undefined && position.local !== but.local ? Math.max(0, route.length - 2) : route.length - 1;
    if (route[0].pontM !== undefined) return surLeTablier(route);
    const pont = route.findIndex((p) => p.pontM !== undefined);
    const droite = A_DROITE_M + A_DROITE_EN_PLUS_M * hash32(id, 'droite') / 2 ** 32;
    for (let k = Math.min(RACCOURCI, auPlus, pont < 0 ? auPlus : pont - 1); k >= 0; k--) {
      const p = route[k], l = distance(position, p) || 1, enRue = k < route.length - 2 && position.solM === undefined;
      const points = enRue ? [{ x: p.x - droite * (p.z - position.z) / l, z: p.z + droite * (p.x - position.x) / l }, p] : [p];
      const libre = points.find((a) => passe(position, a));
      if (libre) {
        route.splice(0, k);
        return libre;
      }
    }
    return undefined;
  }

  /** Le rang du point où passe d'un coup qui n'est pas vu : sa place dans la maison où il est, le seuil de celle qu'il quitte, sinon le point suivant. */
  function rangDuSaut(m: Marcheur): number {
    const { position, route, but } = m, sortie = rangDeSortie(m);
    return sortie >= 0 ? sortie : but?.local !== undefined && position.local === but.local ? route.length - 1 : 0;
  }
  /** `m` y passerait-il sans qu'on le voie paraître ni disparaître ? */
  function estDiscret(m: Marcheur): boolean {
    const { position, route, but } = m, rang = rangDuSaut(m), cible = route[rang];
    const auSeuil = (local: string | undefined, p: Point) => local !== undefined && distance(seuil(local) ?? p, p) < 1;
    return rang === route.length - 1 && but ? !vu(but) && (auSeuil(but.local, position) || !vu(position)) : !vu(position) && (auSeuil(position.local, cible) || !vu(cible));
  }

  /** Nul chemin à pied ne mène `m` au point suivant : il passe plus loin si cela ne se voit pas, sinon il attend. */
  function passerOutre(m: Marcheur) {
    const { position, route } = m;
    if (!estDiscret(m)) {
      if (route.length === 1 || position.local !== undefined) m.attente = 2;
      else route.shift();
      return;
    }
    const rang = rangDuSaut(m), { x, z, pontM } = route[rang];
    Object.assign(position, dansLaRue, { x, z, solM: pontM, pontM });
    route.splice(0, rang + 1);
    if (!route.length) arriver(m);
  }

  let visees = 0;
  /** Fait faire à `m` ce qu'il marche en `dt` secondes, et rend la longueur (m) de son pas. */
  function marcher(m: Marcheur, dt: number): number {
    const { position, route, but } = m;
    m.attente = Math.max(0, m.attente - dt);
    if (!route.length || m.attente || m.recherche) return 0;
    if (!m.vise && route[0].pontM !== undefined) m.vise = prochainPoint(m)!;
    if (!m.vise) {
      if (position.local === undefined && estAUnEtage(rue, position)) {
        if (vu(position)) m.attente = 2;
        else Object.assign(position, dansLaRue);
        return 0;
      }
      const entre = but?.local !== undefined && route.length === 1 && position.local !== but.local;
      if ((estAUnEtage(rue, position) || (route.length === 1 && but && (estAUnEtage(rue, but) || entre) && distance(position, but) > 0.01)) && estDiscret(m)) {
        passerOutre(m);
        return 0;
      }
      if (visees >= VISEES_PAR_IMAGE) return 0;
      visees++;
      if (entre) Object.assign(position, { local: but.local, solM: sol(position.x, position.z) });
      m.vise = prochainPoint(m);
      if (!m.vise) {
        m.recherche = chemin(position, route[0]);
        return 0;
      }
    }
    const { vise } = m, dx = vise.x - position.x, dz = vise.z - position.z, longueur = Math.hypot(dx, dz);
    if (longueur > 0.001) position.cap = Math.atan2(dx, dz);
    const montant = Math.min(longueur, dt * VITESSE_M_S * Math.max(0, Math.cos(position.cap - m.orientation)));
    const pas = { x: position.x + dx * montant / (longueur || 1), z: position.z + dz * montant / (longueur || 1) };
    const cote = position.solM ?? 0, { pontM } = vise;
    const suivant = { ...pas, pontM, solM: pontM !== undefined ? cote + (pontM - cote) * montant / (longueur || 1) : position.solM === undefined ? undefined : sol(pas.x, pas.z, position.solM) };
    if (!passe(position, suivant) || occupe(m, suivant)) {
      m.bloque += dt;
      if (m.bloque > ABANDON_S) {
        if (route.length > 1) route.shift();
        viser(m, route);
      } else if (m.bloque > PATIENCE_S && Math.floor(m.bloque / ESSAI_S) > Math.floor((m.bloque - dt) / ESSAI_S)) {
        const ecart = [1, -1].map((cote) => ({ x: position.x + Math.cos(position.cap) * cote, z: position.z - Math.sin(position.cap) * cote, solM: position.solM, pontM: pontM === undefined ? undefined : position.solM }))
          .find((p) => !occupe(m, p) && passe(position, p) && passe(p, vise));
        if (ecart) {
          route.unshift(ecart);
          m.vise = ecart;
          m.bloque = 0;
        }
      }
      return 0;
    }
    m.bloque = 0;
    if (montant > 0) Object.assign(position, suivant, { assise: undefined, couche: undefined });
    if (longueur - montant < 0.001) {
      route.shift();
      m.vise = undefined;
      if (pontM !== undefined && route[0]?.pontM === undefined) position.solM = position.pontM = undefined;
      if (position.local !== undefined && position.local !== but?.local && rangDeSortie(m) < 0) position.local = position.solM = undefined;
      if (!route.length) arriver(m);
    }
    return montant;
  }

  /** Met `m` dans les pas du `chef` de sa file, à son `rang` : à sa place dès qu'il y en a une, sinon en marche vers elle ; rend ce qu'il avance. */
  function suivre(m: Marcheur, chef: Marcheur, rang: number, dt: number): number {
    const but = chef.trace.derriere(chef.position, (rang + 1) * ECART_DE_LA_FILE_M), { position } = m;
    if (!but) return 0;
    const d = distance(position, but), surUnPont = but.pontM !== undefined;
    if (d > RATTRAPAGE_M || (d && !surUnPont && !passe(position, but))) {
      if (!m.route.length) viser(m, [but]);
      return marcher(m, dt);
    }
    viser(m, []);
    const montant = Math.min(d, dt * 1.6 * VITESSE_M_S), suivant = { x: position.x + (but.x - position.x) * montant / (d || 1), z: position.z + (but.z - position.z) * montant / (d || 1) };
    if (montant < 0.002 || occupe(m, suivant)) return 0;
    Object.assign(position, dansLaRue, suivant, { solM: but.pontM, pontM: but.pontM, cap: Math.atan2(but.x - position.x, but.z - position.z) });
    return montant;
  }

  let curseur = 0;
  /** Clôt l'image : avance d'un à-coup la recherche de chemin d'un des `marcheurs`. */
  function chercher(marcheurs: readonly Marcheur[]) {
    visees = 0;
    const m = marcheurs.map((_, i) => marcheurs[(curseur + i) % marcheurs.length]).find(({ recherche }) => recherche);
    if (!m) return;
    const fin = performance.now() + RECHERCHE_PAR_IMAGE_MS;
    let suite = m.recherche!.next();
    while (!suite.done && performance.now() < fin) suite = m.recherche!.next();
    if (!suite.done) return;
    curseur = marcheurs.indexOf(m) + 1;
    m.recherche = undefined;
    if (suite.value.length) m.route.unshift(...suite.value.slice(0, -1));
    else passerOutre(m);
  }
  return { partir, marcher, suivre, chercher };
}

/** La posture de qui tient `place`, tourné vers son lacet ; `cap`, à défaut. */
export function postureDe({ x, z, lacet, solM, assise, couche, local }: PlaceTenue, cap = 0): Posture {
  const angle = lacet === undefined ? undefined : lacet * Math.PI / 180;
  return { x, z, cap: angle === undefined ? cap : Math.atan2(Math.sin(angle), -Math.cos(angle)), solM, assise, couche, local };
}
