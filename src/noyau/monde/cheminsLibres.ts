/**
 * LES CHEMINS SANS CASES (MyEdO/game#7456, conception D6) : le graphe de visibilité d'un espace continu. Ses nœuds sont
 * les coins des pleins écartés du rayon du corps, les deux côtés des baies et les points des volées, nés par cellule ; une
 * arête, un trajet libre qu'on ne juge qu'au moment de l'emprunter, et qu'on retient. Coût : les mètres au sol. PUR.
 */
import { aireOrientee, carreDeLaDistanceAuSegment } from '../../geometry/contour';
import { indexDeBoites, type BoiteDuPlan } from '../../geometry/indexDeBoites';
import { EYE_H } from './relief';

interface Point { x: number; y: number }
/** Un corps au sol : son point (m) et la cote de son pied (m), `marche` s'il est sur une volée. */
export interface Pied extends Point { h: number; marche?: true }
/** Où un nœud peut naître. Sans cote, au sol du rez. */
export interface Ebauche extends Point {
  h?: number;
  /** Les directions des deux côtés du coin contourné. */
  cotes?: readonly [Point, Point];
  /** Sur une volée : ne se rejoint que par ses liens. */
  marche?: true;
  liens?: Lien[];
}
/** `passageM` : un passage d'un seul tenant, qu'on ne juge ni ne coupe. */
export interface Lien { vers: Ebauche; passageM?: number }
/** Un autre corps, que le trajet contourne. */
export interface CorpsPose extends Pied { rayonM: number }
/** Ce qu'un espace dit d'un corps : où il tient, et ce qu'il franchit. */
export interface Terrain {
  rayonM: number;
  /** Le pied posé en `p` à la cote `h` près, ou au sol du rez ; `null` s'il n'y tient pas. */
  tenir(p: Point, h?: number): Pied | null;
  /** Le corps va-t-il droit de `a` à `b`, au même étage ? */
  droit(a: Pied, b: Pied): boolean;
  /** Va-t-il de `a` à `b` pas à pas, marches comprises ? */
  monter(a: Pied, b: Pied): boolean;
  /** Un même tablier en pente porte-t-il là-bas et ici ? */
  enPente(a: Pied, b: Pied): boolean;
}

/** Le côté (m) d'une cellule du graphe. */
const CELLULE_M = 16;
/** La plus longue arête (m), sauf au départ : deux cellules, qu'un relais au milieu de chacune prolonge à découvert. */
const ARETE_M = 2 * CELLULE_M;
/** Le jour (m) d'un nœud au plein qu'il contourne. */
const JOUR_M = 0.01;
/** Le plus long trajet (m) d'un bout de chemin à un nœud de volée. */
const PORTEE_DES_MARCHES_M = 8;
/** L'écart (sinus) sous lequel une arête longe le côté d'un coin. */
const TANGENCE = 0.02;
/** L'écart de cote (m) d'une arête droite, hors d'un tablier en pente. */
const DENIVELE_M = 0.45;
/** Les nœuds autour d'un corps, et leur recul en part des deux rayons : la corde entre deux voisins reste hors du disque. */
const AUTOUR_D_UN_CORPS = 8, RECUL_AUTOUR_D_UN_CORPS = 0.8 / 0.72;
/** Les nœuds joints à un but au-delà desquels il n'est pas enclos. */
const ENCLOS = 64;
/** Les bouts de chemin et tours de corps qu'un graphe retient à la fois. */
const PASSAGERS_RETENUS = 1024;

const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
const cellule = (v: number) => Math.floor(v / CELLULE_M);
const cleDeCellule = (i: number, j: number) => `${i},${j}`;

/** Les ébauches aux coins saillants de `contour`, à `rayonM` de lui ; un coin aigu en donne deux, que son arc passe entre
 *  elles. `dedans` : les coins de l'intérieur, tous. */
export function ebauchesDesCoins(contour: readonly Point[], rayonM: number, h?: number, dedans = false): Ebauche[] {
  const sens = Math.sign(aireOrientee(contour)) * (dedans ? -1 : 1), r = rayonM + JOUR_M, n = contour.length;
  return contour.flatMap((b, i): Ebauche[] => {
    const a = contour[(i + n - 1) % n], c = contour[(i + 1) % n], l = distance(a, b), m = distance(b, c);
    if (!l || !m) return [];
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, v = { x: (c.x - b.x) / m, y: (c.y - b.y) / m };
    const dehors = ({ x, y }: Point) => ({ x: sens * y, y: -sens * x });
    const p = dehors(u), q = dehors(v), k = 1 + p.x * q.x + p.y * q.y;
    /** Le point écarté de `r` des deux droites de normales `s` et `t`. */
    const onglet = (s: Point, t: Point) => {
      const f = r / (1 + s.x * t.x + s.y * t.y);
      return { x: b.x + (s.x + t.x) * f, y: b.y + (s.y + t.y) * f };
    };
    if (dedans) return k > 0.2 ? [{ ...onglet(p, q), h }] : [];
    const tourne = p.x * v.x + p.y * v.y;
    if (tourne > -1e-6 && k > 1e-6) return [];
    const retour = { x: -u.x, y: -u.y };
    if (k >= 0.5) return [{ ...onglet(p, q), h, cotes: [retour, v] }];
    const e = Math.hypot(u.x - v.x, u.y - v.y), milieu = { x: (u.x - v.x) / e, y: (u.y - v.y) / e };
    const biseau = { x: -sens * milieu.y, y: sens * milieu.x };
    return [{ ...onglet(p, milieu), h, cotes: [retour, biseau] }, { ...onglet(milieu, q), h, cotes: [{ x: -biseau.x, y: -biseau.y }, v] }];
  });
}

/** Le corps qui va de `a` à `b` passe-t-il à `porteeM` mètres au moins du corps `c`, au-dessus ou au-dessous de lui ? */
export const auLargeDe = (c: Pied, porteeM: number, a: Pied, b: Pied): boolean =>
  c.h >= Math.max(a.h, b.h) + EYE_H || c.h + EYE_H <= Math.min(a.h, b.h) || carreDeLaDistanceAuSegment(c, a, b) >= porteeM ** 2 - 1e-9;

interface Noeud extends Pied {
  cotes?: Ebauche['cotes'];
  liens?: Lien[];
  /** Un milieu de cellule, que le chemin saute dès qu'il le peut. */
  relais?: true;
  /** Un bout de chemin ou un tour de corps. */
  passager?: true;
  /** Les arêtes jugées. */
  vus: Map<Noeud, boolean>;
  /** Les nœuds du graphe qui s'en rejoignent d'un trait (`candidate`), relevés à la première demande. */
  voisins?: readonly Voisin[];
}
/** `aContourner` : la même droite borde aussi le coin de ce voisin, qu'un chemin peut donc contourner. */
interface Voisin { n: Noeud; d: number; aContourner: boolean }
interface Etape { n: Noeud; cout: number; de?: Etape }

/** Une file rendue par clé croissante. */
function fileDePriorite<T>() {
  const tas: { cle: number; valeur: T }[] = [];
  const echanger = (i: number, j: number) => { [tas[i], tas[j]] = [tas[j], tas[i]]; };
  return {
    premiere: () => tas[0]?.cle ?? Infinity,
    poser(cle: number, valeur: T) {
      let i = tas.push({ cle, valeur }) - 1;
      for (let p = (i - 1) >> 1; i > 0 && tas[p].cle > tas[i].cle; i = p, p = (i - 1) >> 1) echanger(p, i);
    },
    tirer(): T | undefined {
      if (!tas.length) return;
      echanger(0, tas.length - 1);
      const { valeur } = tas.pop()!;
      for (let i = 0; ;) {
        const g = 2 * i + 1, d = g + 1, f = d < tas.length && tas[d].cle < tas[g].cle ? d : g;
        if (f >= tas.length || tas[f].cle >= tas[i].cle) return valeur;
        echanger(f, i);
        i = f;
      }
    },
  };
}

/** Une droite de direction `u` (unitaire) laisse-t-elle le coin d'un seul côté : seule celle-là borde un plus court chemin. */
function tangente(cotes: Ebauche['cotes'], u: Point): boolean {
  if (!cotes) return true;
  const [s, t] = cotes.map((c) => u.x * c.y - u.y * c.x);
  return (s >= -TANGENCE && t >= -TANGENCE) || (s <= TANGENCE && t <= TANGENCE);
}

/** De quoi semer des ébauches, et la boîte (m) où elles tombent toutes. */
export type SourceDEbauches = readonly [BoiteDuPlan, () => Iterable<Ebauche>];
/** Les ébauches d'une cellule du graphe, chaque point une fois. */
export type EbauchesParCellule = (i: number, j: number) => readonly Ebauche[];

/** Les ébauches des `sources`, chacune semée quand on en lit la première cellule. */
export function semerLesEbauches(sources: Iterable<SourceDEbauches>): EbauchesParCellule {
  const parCellule = new Map<string, Map<string, Ebauche>>(), semees = new Set<SourceDEbauches[1]>();
  const uneSource = indexDeBoites(sources, CELLULE_M);
  function ranger(e: Ebauche) {
    const c = cleDeCellule(cellule(e.x), cellule(e.y));
    const siennes = parCellule.get(c) ?? parCellule.set(c, new Map()).get(c)!;
    const cle = `${Math.round(e.x * 50)},${Math.round(e.y * 50)},${e.h ?? ''},${e.marche ?? ''}`, jumelle = siennes.get(cle);
    siennes.set(cle, jumelle && !e.liens ? { ...jumelle, cotes: undefined } : e);
  }
  return (i, j) => {
    uneSource({ x: i * CELLULE_M, y: j * CELLULE_M }, { x: (i + 1) * CELLULE_M, y: (j + 1) * CELLULE_M }, (semer) => {
      if (!semees.has(semer)) {
        semees.add(semer);
        for (const e of semer()) ranger(e);
      }
      return false;
    });
    return [...parCellule.get(cleDeCellule(i, j))?.values() ?? []];
  };
}

/** Un chemin, bouts compris, et sa longueur (m) au sol. */
export interface Chemin { pieds: Pied[]; cout: number }
/** Un point qu'un budget atteint, à `cout` mètres, et celui d'où l'on y arrive. */
export interface Atteint { pied: Pied; cout: number; de?: Pied }
export interface OptionsDesChemins { corps?: readonly CorpsPose[]; budget?: number }

export function grapheDesChemins(terrain: Terrain, ebauches: EbauchesParCellule) {
  const nes = new Map<Ebauche, Noeud | null>(), cellules = new Map<string, readonly Noeud[]>(), passagers = new Map<string, Noeud>();
  const naitre = (e: Ebauche): Noeud | null => {
    if (nes.has(e)) return nes.get(e)!;
    const pied = terrain.tenir(e, e.h), n = pied && { ...pied, cotes: e.cotes, marche: e.marche, liens: e.liens, vus: new Map() };
    nes.set(e, n);
    return n;
  };
  /** Les nœuds d'une cellule, une pause après chaque naissance. */
  function* noeudsDe(i: number, j: number): Generator<void, readonly Noeud[]> {
    const cle = cleDeCellule(i, j);
    if (cellules.has(cle)) return cellules.get(cle)!;
    const nees: Noeud[] = [];
    for (const e of ebauches(i, j)) {
      const n = naitre(e);
      if (n) nees.push(n);
      yield;
    }
    // Une autre recherche a pu achever la cellule entre-temps.
    if (cellules.has(cle)) return cellules.get(cle)!;
    const milieu = terrain.tenir({ x: (i + 0.5) * CELLULE_M, y: (j + 0.5) * CELLULE_M });
    if (milieu) nees.push({ ...milieu, relais: true, vus: new Map() });
    cellules.set(cle, nees);
    return nees;
  }

  /** La direction de `a` à `b`, à `d` mètres, borde-t-elle un plus court chemin qui part de `a`, sans juger ce qui les sépare ? */
  function candidate(a: Noeud, b: Noeud, d: number): boolean {
    if (a.marche || b.marche) return !!(a.passager || b.passager) && d <= PORTEE_DES_MARCHES_M && Math.abs(a.h - b.h) <= d + DENIVELE_M;
    if (Math.abs(a.h - b.h) > DENIVELE_M && !terrain.enPente(a, b)) return false;
    if (d < 1e-6) return !!(a.passager || b.passager);
    return tangente(a.cotes, { x: (b.x - a.x) / d, y: (b.y - a.y) / d });
  }
  function* voisinsDe(a: Noeud): Generator<void, readonly Voisin[]> {
    if (a.voisins) return a.voisins;
    const voisins: Voisin[] = [];
    for (let i = cellule(a.x - ARETE_M); i <= cellule(a.x + ARETE_M); i++) for (let j = cellule(a.y - ARETE_M); j <= cellule(a.y + ARETE_M); j++) {
      for (const n of yield* noeudsDe(i, j)) {
        const d = distance(a, n);
        if (n === a || d > ARETE_M || !candidate(a, n, d)) continue;
        voisins.push({ n, d, aContourner: a.marche || n.marche || d < 1e-6 ? true : tangente(n.cotes, { x: (n.x - a.x) / d, y: (n.y - a.y) / d }) });
      }
    }
    return a.voisins = voisins;
  }

  /** Le nœud de passage de `p`, le même d'une recherche à l'autre : ses arêtes jugées le restent. */
  function passager({ x, y, h, marche }: Pied): Noeud {
    const cle = `${x},${y},${h},${marche ?? ''}`, deja = passagers.get(cle);
    if (deja) return deja;
    if (passagers.size >= PASSAGERS_RETENUS) passagers.clear();
    const n: Noeud = { x, y, h, marche, passager: true, vus: new Map() };
    passagers.set(cle, n);
    return n;
  }

  /** Les plus courts chemins du plus proche des `departs`. */
  function cheminsDepuis(departs: readonly Pied[], { corps = [], budget = Infinity }: OptionsDesChemins = {}) {
    const racines = [...new Set(departs.map(passager))].map((n): Etape => ({ n, cout: 0 }));
    const portees = corps.map((c) => ({ ...c, portee: c.rayonM + terrain.rayonM }));
    /** L'arête passe-t-elle à l'écart des autres corps ? Au départ, on ne s'en rapproche pas. */
    const horsDesCorps = (a: Pied, b: Pied) => {
      const auDepart = racines.some((r) => r.n === a);
      return portees.every((c) => auLargeDe(c, auDepart ? Math.min(c.portee, distance(a, c)) : c.portee, a, b));
    };
    const tours = portees.flatMap((c) => Array.from({ length: AUTOUR_D_UN_CORPS }, (_, k) => {
      const angle = 2 * Math.PI * k / AUTOUR_D_UN_CORPS, r = c.portee * RECUL_AUTOUR_D_UN_CORPS;
      return terrain.tenir({ x: c.x + r * Math.cos(angle), y: c.y + r * Math.sin(angle) }, c.h);
    })).flatMap((p) => p && horsDesCorps(p, p) ? [passager(p)] : []);

    function franchit(a: Noeud, b: Noeud, lien = false): boolean {
      const juge = a.vus.get(b) ?? b.vus.get(a);
      const libre = juge || ((lien || juge === undefined) && (lien || a.marche || b.marche ? terrain.monter(a, b) : terrain.droit(a, b)));
      // Un nœud du graphe ne tient pas un passager : oublié (`PASSAGERS_RETENUS`), celui-ci s'en va avec ses arêtes.
      if (a.passager || !b.passager) a.vus.set(b, libre);
      if (b.passager || !a.passager) b.vus.set(a, libre);
      return libre && horsDesCorps(a, b);
    }
    /** Le chemin saute le relais d'où il vient quand il le peut. */
    function etape(n: Noeud, de: Etape, passageM?: number): Etape {
      if (passageM !== undefined) return { n, de, cout: de.cout + passageM };
      let avant = de;
      while (avant.n.relais && avant.de && Math.abs(avant.de.n.h - n.h) <= DENIVELE_M && franchit(avant.de.n, n)) avant = avant.de;
      return { n, de: avant, cout: avant.cout + distance(avant.n, n) };
    }

    /** Étend les plus courts chemins des `racines`, d'abord du côté des `caps`, jusqu'à l'un des `buts`, ou jusqu'au `budget` ;
     *  rend la main par à-coups. */
    function* etendre(racines: readonly Etape[], faites: Map<Noeud, Etape>, buts: readonly Noeud[] = [], caps = buts): Generator<void, Etape | undefined> {
      const file = fileDePriorite<{ n: Noeud; de: Etape; lien?: Lien }>(), reste = (p: Point) => caps.length ? Math.min(...caps.map((c) => distance(p, c))) : 0;
      const poser = (n: Noeud, de: Etape, lien?: Lien) => {
        const estime = de.cout + (lien?.passageM ?? distance(de.n, n)) + reste(n);
        if (estime <= budget) file.poser(estime, { n, de, lien });
      };
      function* ouvrir(ici: Etape): Generator<void> {
        faites.set(ici.n, ici);
        const portee = Math.min(ARETE_M, budget - ici.cout);
        for (const { n, d, aContourner } of yield* voisinsDe(ici.n)) if (d <= portee && (aContourner || !caps.length)) proposer(n);
        for (const n of tours) { const d = distance(ici.n, n); if (d <= portee && candidate(ici.n, n, d)) proposer(n); }
        for (const lien of ici.n.liens ?? []) {
          const n = naitre(lien.vers);
          if (n && !faites.has(n)) poser(n, ici, lien);
        }
        for (const but of buts) if ((racines.includes(ici) || distance(ici.n, but) <= ARETE_M) && candidate(ici.n, but, distance(ici.n, but))) poser(but, ici);
        function proposer(n: Noeud) { if (!faites.has(n) && ici.n.vus.get(n) !== false) poser(n, ici); }
      }
      for (const racine of racines) yield* ouvrir(racine);
      for (let essai = file.tirer(); essai; essai = file.tirer()) {
        if (faites.has(essai.n)) continue;
        yield;
        const { n, de, lien } = essai, passageM = lien?.passageM;
        if (passageM === undefined ? !franchit(de.n, n, !!lien) : !horsDesCorps(n, n)) continue;
        const ici = etape(n, de, passageM);
        if (buts.includes(ici.n)) return ici;
        yield* ouvrir(ici);
      }
    }
    const surPlace = (a: Pied, b: Pied) => distance(a, b) < 1e-6 && Math.abs(a.h - b.h) < 0.05;
    const remonter = (e: Etape): Chemin => {
      const pieds: Pied[] = [];
      for (let ici: Etape | undefined = e; ici; ici = ici.de) if (!pieds.length || !surPlace(pieds[pieds.length - 1], ici.n)) pieds.push(ici.n);
      return { pieds: pieds.reverse(), cout: e.cout };
    };
    let atteintes: Map<Noeud, Etape> | undefined;
    /** Tout ce qui s'atteint dans le budget. */
    function portee(): ReadonlyMap<Noeud, Etape> {
      if (atteintes) return atteintes;
      atteintes = new Map();
      for (const recherche = etendre(racines, atteintes); !recherche.next().done;);
      return atteintes;
    }
    /** Le chemin du but `n` à un départ, `null` d'un but enclos, `undefined` d'un but qui ne l'est pas : sans quoi toute la
     *  ville se parcourrait avant de le refuser. */
    function* depuisLeBut(n: Noeud): Generator<void, Chemin | null | undefined> {
      const autour = new Map<Noeud, Etape>(), retour = etendre([{ n, cout: 0 }], autour, racines.map((r) => r.n));
      while (autour.size < ENCLOS) {
        const { done, value } = retour.next();
        if (done) return value ? remonter(value) : null;
        yield;
      }
    }
    function* vers(but: Pied): Generator<void, Chemin | null> {
      const n = passager(but);
      if (!horsDesCorps(n, n)) return null;
      const dejaLa = departs.find((p) => surPlace(p, n));
      if (dejaLa) return { pieds: [dejaLa, but], cout: 0 };
      if (atteintes) {
        const essais = [...atteintes.values()].map((de) => ({ de, d: distance(de.n, n) }))
          .filter(({ de, d }) => de.cout + d <= budget && (racines.includes(de) || d <= ARETE_M) && (surPlace(de.n, n) || candidate(de.n, n, d)))
          .sort((a, b) => a.de.cout + a.d - b.de.cout - b.d);
        const essai = essais.find(({ de }) => surPlace(de.n, n) || franchit(de.n, n));
        return essai ? remonter(etape(n, essai.de)) : null;
      }
      const retour = yield* depuisLeBut(n);
      if (retour !== undefined) return retour && { ...retour, pieds: retour.pieds.reverse() };
      const fin = yield* etendre(racines, new Map(), [n]);
      return fin ? remonter(fin) : null;
    }
    const autourDesDeparts = new Map<Noeud, Etape>();
    /** La recherche que `coutVers` poursuit, et le premier but, hors de tout enclos, du côté duquel elle s'étend. */
    let onde: { cap: Noeud; suite: ReturnType<typeof etendre> } | undefined;
    /** Les mètres jusqu'à `but`, d'une recherche que chaque but poursuit juste assez loin ; `null` s'il ne s'atteint pas. */
    function coutVers(but: Pied): number | null {
      const n = passager(but);
      if (!horsDesCorps(n, n)) return null;
      if (racines.some((racine) => surPlace(racine.n, n))) return 0;
      if (!onde) {
        const premier = depuisLeBut(n);
        let fin = premier.next();
        while (!fin.done) fin = premier.next();
        if (fin.value === null) return null;
        onde = { cap: n, suite: etendre(racines, autourDesDeparts, [], [n]) };
      }
      const { cap, suite } = onde, ecart = distance(cap, n);
      const poursuivre = (jusqua: number) => { while (autourDesDeparts.size < jusqua && !suite.next().done); };
      poursuivre(racines.length);
      let cout = Infinity, vues = 0;
      const essayer = (etapes: readonly Etape[]) => {
        const essais = etapes.map((de) => ({ de, d: distance(de.n, n) })).filter(({ de, d }) => racines.includes(de) || d <= ARETE_M)
          .sort((a, b) => a.de.cout + a.d - b.de.cout - b.d);
        for (const { de, d } of essais) {
          if (de.cout + d >= cout) return;
          if (surPlace(de.n, n) || (candidate(de.n, n, d) && franchit(de.n, n))) cout = de.cout + d;
        }
      };
      while (vues < autourDesDeparts.size) {
        const neuves = [...autourDesDeparts.values()].slice(vues), derniere = neuves[neuves.length - 1];
        essayer(neuves);
        vues += neuves.length;
        // La recherche rend ses nœuds par détour croissant vers le cap : au-delà, aucun ne raccourcit.
        if (derniere.cout + distance(derniere.n, cap) - ecart >= cout) break;
        poursuivre(vues + 1);
      }
      return cout < Infinity && cout <= budget ? cout : null;
    }
    return { vers, coutVers, portee: () => [...portee().values()].map(({ n, cout, de }): Atteint => ({ pied: n, cout, de: de?.n })) };
  }
  return { cheminsDepuis };
}
