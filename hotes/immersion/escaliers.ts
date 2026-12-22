import type { PerspectiveCamera } from 'three';
import { carreDeLaDistanceAuSegment, seCoupent } from '../../src/geometry/contour';
import {
  combleHabitable, coteDuPalier, dansLeContour, DEMI_PALIER_RAD, ENJAMBEE_M, ligneDeFoulee, MARGE_SOUS_TOIT_M, RAYON_DE_L_OEIL_M, RETOUR_DE_POSE_M,
  passageEntreConduits, SORTIE_DU_PALIER_M, toucheLaVis, type Conduit, type EscalierDeTour, type EscalierDuBati, type HorsDuTrajet, type Scene,
} from '../../src/noyau/index';

type Point = { x: number; y: number };
type PassageAuRez = (de: Point, vers: Point, hors?: HorsDuTrajet) => boolean;
type Pas = Point & { sol: number };
type Parcours = (distance: number) => Pas;
type Cage = EscalierDuBati & {
  centre: Point;
  contour: Point[];
  conduits: Conduit[];
  /** Le nom de la tourelle de toit où monte cette vis, posée dans un comble. */
  nomTour?: string;
  paliersDeRonde?: Cage[];
  piste?: Pas[];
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
  if (c.nomTour) return i ? c.nomTour : 'Combles';
  return combleAuNiveau(c, i) ? 'Combles' : i === 0 ? 'Rez-de-chaussée' : i === 1 ? '1er étage' : `${i}e étage`;
}
const polaire = (c: Cage, rayon: number, delta = 0) => ({
  x: c.centre.x + rayon * Math.cos(c.angle + delta),
  y: c.centre.y + rayon * Math.sin(c.angle + delta),
});

const sortieDuPalier = (c: Cage) => polaire(c, c.rayon + SORTIE_DU_PALIER_M);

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
  return (de, vers, hors) => {
    if (!passage(de, vers, hors)) return false;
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
  const tourellesDe = new Map<string, number>();
  for (const { emprise, baseM } of escaliers) if (baseM !== undefined) tourellesDe.set(emprise, (tourellesDe.get(emprise) ?? 0) + 1);
  const cages = escaliers.map((e): Cage => {
    const tourelle = 'indice' in e ? e as EscalierDeTour : undefined;
    return {
      ...e, centre: { x: e.x - origine.x, y: e.z - origine.z },
      contour: tourelle?.contour.map(local) ?? contours.get(e.emprise)!,
      nomTour: tourelle && (tourellesDe.get(e.emprise)! > 1 ? `Tour ${tourelle.indice + 1}` : 'Tour'),
      contoursParNiveau: e.contoursParNiveau?.map((anneau) => anneau.map(local)),
      ronde: e.ronde && { ...e.ronde, contours: e.ronde.contours.map((boucle) => boucle.map(local)) },
      piste: e.visExterieure?.trajet.map(([x, sol, z]) => ({ x: x - origine.x, y: z - origine.z, sol })),
      conduits: conduits.filter((c) => c.emprise === e.emprise),
    };
  });
  const combles = new Map<string, ReturnType<typeof combleHabitable>>();
  function combleDe(id: string) {
    if (!combles.has(id)) combles.set(id, combleHabitable(scene.emprises!.find((e) => e.id === id)!, scene));
    return combles.get(id);
  }
  for (const principale of cages) {
    const ronde = principale.ronde;
    if (ronde) principale.paliersDeRonde = [principale, ...cages.filter((c) =>
      c !== principale && c.ronde?.niveau === ronde.niveau && ronde.voisines.includes(c.emprise))];
  }
  const exterieures = cages.filter((c) => c.visExterieure);
  const ici = () => ({ x: camera.position.x, y: camera.position.z });
  const enCases = (p: Point) => ({ x: p.x / mpc, y: p.y / mpc });
  const auReleve = (p: Point) => ({ x: origine.x + p.x, y: origine.z + p.y });
  let etage = 0, maison: Cage | undefined, volee: Volee | undefined;
  function paliers() {
    if (!maison) return cages.filter((c) => Math.abs(coteDuPalier(c, 0) - (camera.position.y - oeilM)) < ENJAMBEE_M);
    return maison.paliersDeRonde && maison.ronde?.niveau === etage ? maison.paliersDeRonde : [maison];
  }
  function sansTremie(de: Point, vers: Point, sauf?: Cage) {
    if (!maison) return true;
    const a = auReleve(de), b = auReleve(vers);
    return !paliers().some((c) => c !== sauf && toucheLaVis(c, a, b));
  }
  function degage(de: Point, vers: Point, vis?: Cage) {
    if (!maison && vis?.nomTour) return passageEntreConduits(vis.conduits, coteDuPalier(vis, 0), oeilM, auReleve(de), auReleve(vers))
      && !!combleDe(vis.emprise)?.trajetDegage?.(auReleve(de), auReleve(vers), oeilM + MARGE_SOUS_TOIT_M);
    if (!maison) return libreAuRez(enCases(de), enCases(vers), vis && { cage: vis.emprise });
    for (const c of maison.ronde?.niveau === etage ? paliers() : [maison]) {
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
      if (etage + sens < 0 || etage + sens >= c.niveaux) continue;
      const x = de.x - c.centre.x, y = de.y - c.centre.y;
      if (x * x + y * y > (c.rayon + 1.9) ** 2 || Math.abs(ecartAngulaire(Math.atan2(y, x) - c.angle)) > DEMI_PALIER_RAD) continue;
      if (marche !== undefined) {
        const distance = Math.hypot(x, y);
        const vise = Math.sin(camera.rotation.y) * x + Math.cos(camera.rotation.y) * y;
        if (distance > c.rayon + (marche ? 0.91 : 0.64) || vise <= 0.82 * distance) continue;
      }
      if (!maison && !c.nomTour && !dansLeContour(de, contourDeLaSalle(c, 0))) continue;
      const entree = polaire(c, ligneDeFoulee(c));
      const distance = (de.x - entree.x) ** 2 + (de.y - entree.y) ** 2;
      if (distance >= minimum || !degage(de, entree, c) || !sansTremie(de, entree, c)) continue;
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
      && !paliers().some((c) => dansLeContour(ici(), contourDeLaSalle(c, etage)));
    const c = haut?.cage ?? bas?.cage ?? ((maison?.nomTour || surArche) && maison);
    cadre.hidden = !c;
    if (!c) return;
    monter.hidden = !haut;
    descendre.hidden = !bas;
    const depart = volee?.niveau ?? etage;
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
    volee = { cage: c, exterieur, niveau: etage, arrivee: etage + sens, depart, sens, temps: 0, entree, duree: entree + c.marches * 0.155 + 0.86,
      regardInitial: camera.rotation.y, regardFinal: -c.angle - Math.PI / 2, inclinaisonInitiale: camera.rotation.x,
      automatique, lacet: camera.rotation.y, tangage: camera.rotation.x };
    if (exterieur) {
      const piste = sens > 0 ? c.piste! : [...c.piste!].reverse();
      const { longueur, position } = parcourir([{ ...depart, sol: camera.position.y - oeilM }, ...piste]);
      volee.arrivee = sens > 0 ? c.visExterieure!.niveau : 0;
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
      if (c) engager(c, etage === c.niveaux - 1 ? -1 : 1, 0);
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
        maison = etage ? c : undefined;
      }
      volee = undefined;
    }
    return true;
  }
  function suivreLeTrace(v: Volee, position: Parcours) {
    const d = v.temps * ALLURE_M_S;
    const p = position(d), avant = position(d - 0.45), apres = position(d + 0.45);
    camera.position.set(p.x, p.sol + oeilM, p.y);
    const direction = Math.atan2(avant.x - apres.x, avant.y - apres.y);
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
