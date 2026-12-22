import type { PerspectiveCamera } from 'three';
import { carreDeLaDistanceAuSegment, seCoupent } from '../../src/geometry/contour';
import {
  combleHabitable, coteDuPalier, dansLeContour, DEMI_PALIER_RAD, ligneDeFoulee, MARGE_SOUS_TOIT_M, obstaclesDeLaVolee, RAYON_DE_L_OEIL_M, RETOUR_DE_POSE_M,
  passageEntreConduits, SORTIE_DU_PALIER_M, type Conduit, type EscalierDuBati, type Scene,
} from '../../src/noyau/index';

type Point = { x: number; y: number };
type PassageAuRez = (de: Point, vers: Point, saufEmprise?: string) => boolean;
type Pas = Point & { sol: number };
type Parcours = (distance: number) => Pas;
type Cage = EscalierDuBati & {
  centre: Point;
  contour: Point[];
  conduits: Conduit[];
  principale?: Cage;
  nomTour?: string;
  paliersDuSommet?: Cage[];
  paliersDeRonde?: Cage[];
  piste?: Pas[];
  touche: ReturnType<typeof obstaclesDeLaVolee>;
};
type Volee = {
  cage: Cage;
  niveau: number;
  depart: Point;
  sens: number;
  arrivee: number;
  exterieur: boolean;
  trace?: Parcours;
  temps: number;
  entree: number;
  duree: number;
  automatique: number;
  regardInitial: number;
  regardFinal: number;
  inclinaisonInitiale: number;
  lacet: number;
  tangage: number;
};

const TOUR = 2 * Math.PI;
const ALLURE_M_S = 1.8;
const ARC = TOUR - 2 * DEMI_PALIER_RAD;
const marge = (RETOUR_DE_POSE_M + RAYON_DE_L_OEIL_M) ** 2;
const ecartAngulaire = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const adoucir = (t: number) => t * t * (3 - 2 * t);
const entre = (a: number, b: number, t: number) => a + (b - a) * t;
const combleAuNiveau = (c: Cage, i: number) => i === c.niveaux - 1 ? c.comble : undefined;
function nom(c: Cage, i: number): string {
  if (!i && c.principale) return nom(c.principale, c.principale.niveaux - 1);
  return c.nomTour ?? (combleAuNiveau(c, i) ? 'Combles' : i === 0 ? 'Rez-de-chaussée' : i === 1 ? '1er étage' : `${i}e étage`);
}
const polaire = (c: Cage, rayon: number, delta = 0) => ({
  x: c.centre.x + rayon * Math.cos(c.angle + delta),
  y: c.centre.y + rayon * Math.sin(c.angle + delta),
});

const sortieDuPalier = (c: Cage) => polaire(c, c.rayon + SORTIE_DU_PALIER_M);

function approcheDroite(c: Cage, de: Point, monte: boolean, course = false) {
  const nez = c.piste![monte ? 1 : 2];
  const dx = (monte ? 1 : -1) * Math.cos(c.angle), dy = (monte ? 1 : -1) * Math.sin(c.angle);
  const x = nez.x - de.x, y = nez.y - de.y;
  const recul = x * dx + y * dy;
  const aPortee = recul >= 0 && recul <= (course ? 1 : 0.7) && Math.abs(x * dy - y * dx) <= c.droite!.demiLargeur;
  return { dx, dy, recul, aPortee };
}

function regardEnSortie(c: Cage, arrivee: number) {
  const face = -c.angle - Math.PI / 2;
  const paliers = c.principale && arrivee === 0 ? [c.principale]
    : arrivee === c.niveaux - 1 && c.paliersDuSommet;
  if (!paliers) return face;
  const de = sortieDuPalier(c);
  let minimum = Infinity, regard = face;
  for (const autre of paliers) {
    if (autre === c) continue;
    const sortie = autre.droite ? autre.piste![autre === c.principale ? 3 : 0] : sortieDuPalier(autre);
    const distance = Math.hypot(sortie.x - de.x, sortie.y - de.y);
    if (distance >= minimum) continue;
    minimum = distance;
    if (autre.droite && autre.principale === c && approcheDroite(autre, de, true).aPortee) {
      regard = -autre.angle - Math.PI / 2;
      continue;
    }
    let vers = sortie;
    if (autre.droite) {
      if (autre === c.principale && distance < 0.05) vers = autre.piste![2];
      if (autre.principale === c && distance < 1) vers = autre.piste![1];
    } else if (distance < SORTIE_DU_PALIER_M) vers = autre.centre;
    regard = Math.atan2(de.x - vers.x, de.y - vers.y);
  }
  return regard;
}

const contourDeLaSalle = (c: Cage, niveau: number) => c.contoursParNiveau?.[niveau] ?? c.contour;

function dansLaPiece(c: Cage, niveau: number, de: Point, vers: Point) {
  const degage = (contour: Point[]) => contour.every((a, i) => {
    const b = contour[(i + 1) % contour.length];
    return !seCoupent(de, vers, a, b) && carreDeLaDistanceAuSegment(vers, a, b) >= marge
      && carreDeLaDistanceAuSegment(a, de, vers) >= marge;
  });
  if (c.ronde?.niveau !== niveau) {
    const contour = contourDeLaSalle(c, niveau);
    return dansLeContour(vers, contour) && degage(contour);
  }
  let dedans = false;
  for (const contour of c.ronde.contours) {
    if (!degage(contour)) return false;
    if (dansLeContour(vers, contour)) dedans = !dedans;
  }
  return dedans;
}

function parcourir(points: Pas[]) {
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    distances.push(distances[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.sol - a.sol));
  }
  const longueur = distances[distances.length - 1];
  function position(d: number) {
    if (d <= 0) return points[0];
    if (d >= longueur) return points[points.length - 1];
    const i = distances.findIndex((s) => s >= d);
    const a = points[i - 1], b = points[i], t = (d - distances[i - 1]) / (distances[i] - distances[i - 1]);
    return { x: entre(a.x, b.x, t), y: entre(a.y, b.y, t), sol: entre(a.sol, b.sol, t) };
  }
  return { longueur, position };
}

export function passageAuPiedDesVis(escaliers: readonly EscalierDuBati[], origine: { x: number; z: number }, mpc: number,
  oeilM: number, passage: PassageAuRez): PassageAuRez {
  const marches: [Point, Point][] = [];
  for (const { visExterieure: vis } of escaliers) {
    if (!vis) continue;
    const { trajet, demiLargeur } = vis;
    let precedente: [Point, Point] | undefined;
    for (let i = 1; i + 1 < trajet.length && trajet[i][1] <= trajet[0][1] + oeilM + MARGE_SOUS_TOIT_M; i++) {
      const [x, , z] = trajet[i], dx = trajet[i + 1][0] - x, dz = trajet[i + 1][2] - z;
      const k = demiLargeur / Math.hypot(dx, dz);
      const bord = (s: number) => ({ x: (x - origine.x - s * dz) / mpc, y: (z - origine.z + s * dx) / mpc });
      const marche: [Point, Point] = [bord(k), bord(-k)];
      if (precedente) marches.push([precedente[0], marche[0]], [precedente[1], marche[1]]);
      marches.push(marche);
      precedente = marche;
    }
  }
  if (!marches.length) return passage;
  const rayon = RAYON_DE_L_OEIL_M / mpc, rayon2 = rayon ** 2;
  const xs = marches.flat().map((p) => p.x), ys = marches.flat().map((p) => p.y);
  const gauche = Math.min(...xs) - rayon, droite = Math.max(...xs) + rayon;
  const haut = Math.min(...ys) - rayon, bas = Math.max(...ys) + rayon;
  return (de, vers, saufEmprise) => {
    if (!passage(de, vers, saufEmprise)) return false;
    if (Math.max(de.x, vers.x) < gauche || Math.min(de.x, vers.x) > droite
      || Math.max(de.y, vers.y) < haut || Math.min(de.y, vers.y) > bas) return true;
    return !marches.some(([a, b]) => {
      const avant = carreDeLaDistanceAuSegment(de, a, b), apres = carreDeLaDistanceAuSegment(vers, a, b);
      if (avant < rayon2 && apres > avant && (!avant || !seCoupent(de, vers, a, b))) return false;
      return apres < rayon2 || seCoupent(de, vers, a, b)
        || carreDeLaDistanceAuSegment(a, de, vers) < rayon2 || carreDeLaDistanceAuSegment(b, de, vers) < rayon2;
    });
  };
}

/** Une volée suit le secteur des marches entre les deux portions planes du palier. */
export function suivreLesEscaliers(racine: HTMLElement, camera: PerspectiveCamera, scene: Scene, mpc: number, oeilM: number,
  escaliers: readonly EscalierDuBati[], libreAuRez: PassageAuRez, conduits: readonly Conduit[] = []) {
  const origine = scene.origineDuReleve ?? { x: 0, z: 0 };
  const local = (p: Point) => ({ x: p.x - origine.x, y: p.y - origine.z });
  const contours = new Map(scene.emprises?.map((e) => [e.id, e.contour.map(({ x, y }) => ({ x: x * mpc, y: y * mpc }))]));
  function preparerCage(e: EscalierDuBati, principale?: Cage): Cage {
    const cage: Cage = {
      ...e, principale, touche: obstaclesDeLaVolee(e, oeilM), centre: { x: e.x - origine.x, y: e.z - origine.z },
      contour: principale?.contour ?? contours.get(e.emprise)!,
      contoursParNiveau: principale ? undefined : e.contoursParNiveau?.map((anneau) => anneau.map(local)),
      ronde: e.ronde && { ...e.ronde, contours: e.ronde.contours.map((boucle) => boucle.map(local)) },
      piste: (e.visExterieure ?? e.droite)?.trajet.map(([x, sol, z]) => ({ x: x - origine.x, y: z - origine.z, sol })),
      conduits: principale?.conduits ?? conduits.filter((c) => c.emprise === e.emprise),
    };
    if (e.prolongement) cage.paliersDuSommet = [cage, preparerCage(e.prolongement, cage)];
    const tours = e.comble?.tours;
    if (tours?.length) cage.paliersDuSommet = [cage, ...tours.map((t) => ({
      ...t, touche: obstaclesDeLaVolee(t, oeilM), centre: { x: t.x - origine.x, y: t.z - origine.z },
      conduits: cage.conduits, contour: t.contour.map(local),
      principale: cage, nomTour: tours.length > 1 ? `Tour ${t.indice + 1}` : 'Tour',
    }))];
    return cage;
  }
  const cages = escaliers.map((e) => preparerCage(e));
  const combles = new Map<string, ReturnType<typeof combleHabitable>>();
  function combleDe(id: string) {
    if (!combles.has(id)) combles.set(id, combleHabitable(scene.emprises!.find((e) => e.id === id)!, scene));
    return combles.get(id);
  }
  const paliersAuNiveau = (c: Cage, i: number) => i === c.niveaux - 1 && c.paliersDuSommet ? c.paliersDuSommet : [c];
  for (const principale of cages) {
    const ronde = principale.ronde;
    if (ronde) principale.paliersDeRonde = [principale, ...cages.filter((c) =>
      c !== principale && c.ronde?.niveau === ronde.niveau && ronde.voisines.includes(c.emprise))]
      .flatMap((c) => paliersAuNiveau(c, ronde.niveau));
  }
  const exterieures = cages.filter((c) => c.visExterieure);
  const ici = () => ({ x: camera.position.x, y: camera.position.z });
  const enCases = (p: Point) => ({ x: p.x / mpc, y: p.y / mpc });
  const auReleve = (p: Point) => ({ x: origine.x + p.x, y: origine.z + p.y });
  let etage = 0, maison: Cage | undefined, volee: Volee | undefined;
  const niveau = (c: Cage) => c.principale && c !== maison ? 0 : etage;
  function paliers() {
    if (!maison) return cages;
    if (maison.paliersDeRonde && maison.ronde?.niveau === etage) return maison.paliersDeRonde;
    return paliersAuNiveau(maison, etage);
  }
  function sansTremie(de: Point, vers: Point, sauf?: Cage) {
    if (!maison) return true;
    const a = auReleve(de), b = auReleve(vers);
    return !paliers().some((c) => c !== sauf && c.touche(a, b, niveau(c)));
  }
  function degage(de: Point, vers: Point, saufEmprise?: string) {
    if (!maison) return libreAuRez(enCases(de), enCases(vers), saufEmprise);
    for (const c of maison.ronde?.niveau === etage ? paliers() : [maison]) {
      if (c !== maison && c.principale) continue;
      if (c.conduits.length && !passageEntreConduits(c.conduits, coteDuPalier(c, etage), oeilM, auReleve(de), auReleve(vers))) return false;
    }
    const comble = combleAuNiveau(maison, etage) && combleDe(maison.emprise);
    if (comble?.trajetDegage) return comble.trajetDegage(auReleve(de), auReleve(vers), oeilM + MARGE_SOUS_TOIT_M);
    if (!dansLaPiece(maison, etage, de, vers)) return false;
    if (!comble) return true;
    const pas = Math.ceil(Math.hypot(vers.x - de.x, vers.y - de.y) / 0.1);
    for (let i = 1; i <= pas; i++) {
      const x = origine.x + entre(de.x, vers.x, i / pas), z = origine.z + entre(de.y, vers.y, i / pas);
      if (comble.hauteurLibre(x, z) < oeilM + MARGE_SOUS_TOIT_M) return false;
    }
    return true;
  }
  const palier = (sens: number, marche?: boolean) => {
    const de = ici();
    let proche: Cage | undefined, minimum = Infinity;
    for (const c of paliers()) {
      if (niveau(c) + sens < 0 || niveau(c) + sens >= c.niveaux) continue;
      if (c.droite) {
        const monte = niveau(c) === 0;
        const entree = c.piste![monte ? 0 : 3];
        const distance = (de.x - entree.x) ** 2 + (de.y - entree.y) ** 2;
        if (distance > 1.9 ** 2 || (distance >= minimum && !(marche !== undefined && c.principale))) continue;
        const { dx, dy, recul, aPortee } = approcheDroite(c, de, monte, marche);
        if (recul < 0 && !(c.principale && monte && marche === undefined)) continue;
        if (!maison && !dansLeContour(de, contourDeLaSalle(c, 0))) continue;
        if (marche !== undefined && (!aPortee
          || -Math.sin(camera.rotation.y) * dx - Math.cos(camera.rotation.y) * dy <= 0.82)) continue;
        if (distance > 1e-12 && (!degage(de, entree) || !sansTremie(de, entree))) continue;
        if (marche !== undefined && c.principale) return { cage: c, exterieur: false };
        proche = c;
        minimum = distance;
        continue;
      }
      const x = de.x - c.centre.x, y = de.y - c.centre.y;
      if (x * x + y * y > (c.rayon + 1.9) ** 2 || Math.abs(ecartAngulaire(Math.atan2(y, x) - c.angle)) > DEMI_PALIER_RAD) continue;
      if (marche !== undefined) {
        const distance = Math.hypot(x, y);
        const vise = Math.sin(camera.rotation.y) * x + Math.cos(camera.rotation.y) * y;
        if (distance > c.rayon + (marche ? 0.91 : 0.64) || vise <= 0.82 * distance) continue;
      }
      if (!maison && !dansLeContour(de, contourDeLaSalle(c, 0))) continue;
      const entree = polaire(c, ligneDeFoulee(c));
      const distance = (de.x - entree.x) ** 2 + (de.y - entree.y) ** 2;
      if (distance >= minimum || !degage(de, entree, c.emprise) || !sansTremie(de, entree, c)) continue;
      proche = c;
      minimum = distance;
    }
    let exterieur = false;
    if (marche === undefined) for (const c of exterieures) {
      if (sens > 0 ? maison : maison !== c || etage !== c.visExterieure!.niveau) continue;
      const piste = c.piste!, entree = piste[sens > 0 ? 0 : piste.length - 1];
      const distance = (de.x - entree.x) ** 2 + (de.y - entree.y) ** 2;
      if (distance > 1.9 ** 2 || distance >= minimum) continue;
      if (!maison && dansLeContour(de, contourDeLaSalle(c, 0))) continue;
      if (!degage(de, entree) || !sansTremie(de, entree)) continue;
      proche = c;
      minimum = distance;
      exterieur = true;
    }
    return proche && { cage: proche, exterieur };
  };
  const cadre = racine.ownerDocument.createElement('div');
  Object.assign(cadre.style, {
    position: 'absolute', zIndex: '1', bottom: 'calc(19% + 48px)', left: '50%', transform: 'translateX(-50%)',
    background: 'var(--chene-nuit)', color: 'var(--ivoire)', border: '1px solid var(--or-moyen)',
    padding: '6px 12px', textAlign: 'center', width: 'max-content', maxWidth: '90%',
  });
  const lieu = racine.ownerDocument.createElement('span');
  cadre.append(lieu);
  const commande = (texte: string, sens: number) => {
    const b = racine.ownerDocument.createElement('button');
    b.type = 'button';
    b.textContent = texte;
    Object.assign(b.style, { color: 'var(--or-eclat)', background: 'transparent', border: 'none', padding: '3px 8px', cursor: 'pointer', font: 'inherit' });
    b.onclick = () => emprunter(sens);
    cadre.append(b);
    return b;
  };
  const monter = commande('F · Monter', 1), descendre = commande('R · Descendre', -1);
  racine.append(cadre);
  function indiquer() {
    const haut = volee ?? palier(1);
    const bas = volee ?? (maison && palier(-1));
    const surArche = !volee && maison?.ronde?.niveau === etage
      && !paliers().some((c) => !c.principale && dansLeContour(ici(), contourDeLaSalle(c, etage)));
    const c = haut?.cage ?? bas?.cage ?? ((maison?.nomTour || surArche) && maison);
    cadre.hidden = !c;
    if (!c) return;
    monter.hidden = !haut;
    descendre.hidden = !bas;
    const depart = volee?.niveau ?? niveau(c);
    const destination = haut?.exterieur ? 'F · Monter par l’extérieur'
      : c.nomTour ? 'F · Monter dans la tour'
      : combleAuNiveau(c, volee?.sens === -1 ? depart : depart + 1) ? 'F · Monter aux combles' : 'F · Monter';
    if (monter.textContent !== destination) monter.textContent = destination;
    const retour = bas?.exterieur ? 'R · Descendre par l’extérieur' : 'R · Descendre';
    if (descendre.textContent !== retour) descendre.textContent = retour;
    const texte = volee ? `${nom(c, depart)} – ${nom(c, volee.arrivee)}` : surArche ? 'Chemin de ronde' : nom(c, depart);
    if (lieu.textContent !== texte) lieu.textContent = texte;
  }
  function engager(c: Cage, sens: number, automatique: number, exterieur = false) {
    const depart = ici(), milieu = polaire(c, ligneDeFoulee(c));
    const entree = Math.hypot(depart.x - milieu.x, depart.y - milieu.y) / ALLURE_M_S + 0.36;
    volee = { cage: c, exterieur, niveau: niveau(c), arrivee: niveau(c) + sens, depart, sens, temps: 0, entree, duree: entree + c.marches * 0.155 + 0.86,
      regardInitial: camera.rotation.y, regardFinal: regardEnSortie(c, niveau(c) + sens), inclinaisonInitiale: camera.rotation.x,
      automatique, lacet: camera.rotation.y, tangage: camera.rotation.x };
    if (exterieur || c.droite) {
      const piste = sens > 0 ? c.piste! : [...c.piste!].reverse();
      const { longueur, position } = parcourir([{ ...depart, sol: camera.position.y - oeilM }, ...piste]);
      if (exterieur) volee.arrivee = sens > 0 ? c.visExterieure!.niveau : 0;
      volee.duree = longueur / ALLURE_M_S;
      volee.trace = position;
    }
  }
  function emprunter(sens: number) {
    if (volee) volee.automatique = sens * volee.sens;
    else {
      const c = palier(sens);
      if (!c) return false;
      engager(c.cage, sens, 1, c.exterieur);
    }
    return true;
  }
  function avancer(dt: number, avant: number, course: boolean) {
    if (!volee && avant > 0) {
      const c = palier(0, course)?.cage;
      if (c) engager(c, niveau(c) === c.niveaux - 1 ? -1 : 1, 0);
    }
    if (!volee) return;
    const v = volee, c = v.cage;
    if (avant) v.automatique = 0;
    const pas = Math.sign(avant || v.automatique);
    if (!pas) return false;
    v.temps = Math.min(v.duree, Math.max(0, v.temps + dt * pas * (course ? 1.55 : 1)));
    if (v.trace) suivreLeTrace(v, v.trace);
    else suivreLaVis(v);
    if (v.temps === 0 || v.temps === v.duree) {
      if (v.temps) {
        etage = v.arrivee;
        if (c.principale && !etage) {
          maison = c.principale;
          etage = maison.niveaux - 1;
        } else maison = etage ? c : undefined;
      }
      volee = undefined;
    }
    return true;
  }
  function suivreLeTrace(v: Volee, position: Parcours) {
    const d = v.temps * ALLURE_M_S;
    const p = position(d), avant = position(d - 0.45), apres = position(d + 0.45);
    camera.position.set(p.x, p.sol + oeilM, p.y);
    const direction = v.cage.droite ? -v.cage.angle - v.sens * Math.PI / 2
      : Math.atan2(avant.x - apres.x, avant.y - apres.y);
    const prise = adoucir(Math.min(1, v.temps / 0.6));
    const sortie = adoucir(Math.max(0, 1 - (v.duree - v.temps) / 0.6));
    const regard = v.regardInitial + ecartAngulaire(direction - v.regardInitial) * prise;
    const tangage = entre(v.inclinaisonInitiale, entre(v.sens > 0 ? -0.44 : -0.81, -0.08, sortie), prise);
    orienter(v, v.lacet + ecartAngulaire(regard - v.lacet), tangage);
  }
  function suivreLaVis(v: Volee) {
    const { cage: c, sens } = v;
    const arrivee = v.duree - 0.86;
    const t = Math.max(0, Math.min(1, (v.temps - v.entree) / (arrivee - v.entree)));
    const prise = Math.min(1, v.temps / v.entree), sortie = Math.max(0, (v.temps - arrivee) / 0.86);
    const theta = sens * (DEMI_PALIER_RAD + ARC * t);
    const rayon = ligneDeFoulee(c);
    const versAxe = v.entree > 0.36 ? Math.max(0, 1 - v.temps / (v.entree - 0.36)) : 0;
    const depuisAxe = Math.max(0, (v.temps - arrivee - 0.36) / 0.5);
    const virage = Math.min(1, (v.entree - v.temps) / 0.36);
    const degagement = Math.min(1, (v.temps - arrivee) / 0.36);
    const angle = theta - sens * DEMI_PALIER_RAD * (Math.max(0, virage) - Math.max(0, degagement));
    const arc = polaire(c, rayon, angle);
    const bout = sortie ? sortieDuPalier(c) : v.depart;
    const part = depuisAxe || versAxe;
    const y = entre(coteDuPalier(c, v.niveau), coteDuPalier(c, v.niveau + sens), t);
    camera.position.set(entre(arc.x, bout.x, part), oeilM + y, entre(arc.y, bout.y, part));
    const tangent = -c.angle - theta - sens * (Math.PI / 2 + 0.45) - Math.PI / 2;
    const orientation = tangent + ecartAngulaire(v.regardFinal - tangent) * adoucir(sortie);
    const debut = v.regardInitial + ecartAngulaire(orientation - v.regardInitial) * adoucir(prise);
    const lacet = v.lacet + ecartAngulaire((prise < 1 ? debut : orientation) - v.lacet);
    const tangage = entre(v.inclinaisonInitiale, entre(sens > 0 ? -0.44 : -0.81, -0.08, adoucir(sortie)), adoucir(prise));
    orienter(v, lacet, tangage);
  }
  function orienter(v: Volee, lacet: number, tangage: number) {
    camera.rotation.y += lacet - v.lacet;
    camera.rotation.x = Math.min(Math.PI / 2, Math.max(-Math.PI / 2, camera.rotation.x + tangage - v.tangage));
    v.lacet = lacet;
    v.tangage = tangage;
  }
  indiquer();
  return {
    avancer, indiquer, emprunter,
    auRez: () => !volee && !etage,
    sol: () => maison && coteDuPalier(maison, etage) + oeilM,
    libre(vers: Point) {
      const de = ici();
      if (!degage(de, vers)) return false;
      return sansTremie(de, vers);
    },
    demonter: () => cadre.remove(),
  };
}
