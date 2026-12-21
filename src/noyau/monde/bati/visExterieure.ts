import type { Emprise } from '../scene';
import { CONTREMARCHE_M } from '../volume/pente';
import { normaleDehors, planAuNiveau, type Emprise3 } from './angles';
import type { AtelierDeBati, PointDeBati } from './atelier';
import { couleur, type Plan } from './lot';
import type { MaisonMarchande } from './maison';

type Axe = { x: number; z: number };
export type VisExterieure = { niveau: number; demiLargeur: number; trajet: PointDeBati[] };

type Dalle = Extract<NonNullable<Emprise['ajouts']>[number], { type: 'boite' }>;

export function repereDeBalcon(reference: Emprise3, dalle: Dalle, cote: number, niveau: number) {
  const p = planAuNiveau(reference, niveau);
  const [x, y] = p.anneau[cote], [u, v] = p.anneau[(cote + 1) % p.anneau.length];
  const longueur = Math.hypot(u - x, v - y), tx = (u - x) / longueur, ty = (v - y) / longueur;
  const [nx, , ny] = normaleDehors(p, cote);
  const axe = longueur / 2 - dalle.x, demi = dalle.w / 2, saillie = dalle.z * p.sens + dalle.d / 2;
  const point = (t: number, d = 0) => ({ x: x + (axe + t) * tx + d * nx, y: y + (axe + t) * ty + d * ny });
  return { point, tx, ty, longueur, demi, saillie };
}

export function poserEscalierDeBalcon(a: AtelierDeBati, plan: Emprise3, e: Emprise, story: number, hauteurRampe: number): VisExterieure | undefined {
  for (const dalle of e.ajouts ?? []) {
    if (dalle.type !== 'boite' || !dalle.acces?.escalier || dalle.cote === undefined) continue;
    const { niveau, escalier } = dalle.acces;
    const { point, tx, ty, longueur, demi, saillie } = repereDeBalcon(plan, dalle, dalle.cote, niveau);
    const sens = escalier === 'versDebut' ? 1 : -1;
    const hauteur = dalle.y + dalle.h / 2, n = Math.ceil(hauteur / CONTREMARCHE_M), pas = hauteur / n;
    const giron = 0.3, course = n * giron, pied = sens * (demi + course);
    if (Math.max(Math.abs(dalle.x) + demi, Math.abs(dalle.x + pied)) > longueur / 2)
      throw new Error(`La volée extérieure ou son palier dépasse le mur de ${e.id}.`);
    const centre = point(0), axe = saillie / 2, pierre = couleur(dalle.couleur), fer = 0x443d37;
    a.rattacher(e.id, dalle.cote, 'habillage');
    a.base(centre.x, centre.y, Math.atan2(-ty, -tx));
    const local = (x: number, y: number, d: number): PointDeBati => [x, y, d * plan.sens];
    const foulee = (x: number, y: number, d = axe) => a.pt(...local(x, y, d));
    const trajet = [foulee(pied + sens * 0.7, 0)];
    const garde = (x: number, y: number, d: number, X: number, Y: number, D: number) => {
      for (const h of [hauteurRampe, hauteurRampe / 2])
        a.rod(local(x, y + h, d), local(X, Y + h, D), 0.055, 0.055, fer, 'iron');
    };
    const montant = (x: number, y: number, d: number) =>
      a.rod(local(x, y - 0.06, d), local(x, y + hauteurRampe, d), 0.065, 0.065, fer, 'iron');
    const largeur = 1.6, bord = largeur / 2 - 0.05;
    for (let i = 0; i < n; i++) {
      const x = pied - sens * i * giron, milieu = x - sens * giron / 2, y = (i + 1) * pas;
      const ep = Math.min(y, pas + 0.08);
      a.box(milieu, y - ep / 2, axe * plan.sens, giron, ep, largeur, 'stone', pierre);
      const bas = y - ep;
      a.face('stone', pierre, [[milieu - giron / 2, bas, axe * plan.sens - largeur / 2],
        [milieu + giron / 2, bas, axe * plan.sens - largeur / 2], [milieu + giron / 2, bas, axe * plan.sens + largeur / 2],
        [milieu - giron / 2, bas, axe * plan.sens + largeur / 2]], giron / 2, largeur / 2);
      trajet.push(foulee(milieu, y));
      if (i % 3 === 0) for (const d of [axe - bord, axe + bord]) montant(x, i * pas, d);
    }
    const arrivee = sens * demi, fond = -sens * (demi - 0.05);
    for (const d of [axe - bord, axe + bord]) {
      a.rod(local(pied, 0, d), local(arrivee, hauteur - pas, d), 0.19, 0.16, pierre, 'stone');
      garde(pied, 0, d, arrivee, hauteur, d);
      montant(arrivee, hauteur, d);
    }
    const dehors = saillie - 0.05;
    garde(arrivee, hauteur, axe + bord, fond, hauteur, dehors);
    garde(fond, hauteur, dehors, fond, hauteur, 0);
    montant(fond, hauteur, dehors);
    trajet.push(foulee(0, hauteur), foulee(0, story, 0), foulee(0, story, -1.4));
    return { niveau, demiLargeur: largeur / 2, trajet };
  }
}

export function profilDeTour(plan: Emprise3, centre: Axe, b: MaisonMarchande) {
  const vis = b.visExterieure!;
  const rapport = (y: number) => 1 - (1 - vis.rapportSommet) * Math.max(0, Math.min(1, (y - b.story) / (b.h - b.story)));
  function point(x: number, y: number, z: number): PointDeBati {
    const k = rapport(y);
    return [centre.x + (x - centre.x) * k, y, centre.z + (z - centre.z) * k];
  }
  const anneau = (y: number) => plan.anneau.map(([x, z]): Plan => {
    const [u, , v] = point(x, y, z);
    return [u, v];
  });
  return { plan, centre, vis, story: b.story, rapport, point, anneau };
}

type Tour = ReturnType<typeof profilDeTour>;
const CHENE = 0x91603b, POUTRE = 0x62402b;
const TAU = 2 * Math.PI;

/** Les rayons et les points de marche partagent les mêmes coupes du fût. */
export function poserVis(a: AtelierDeBati, tour: Tour, hauteurRampe: number): VisExterieure {
  const { plan, centre, vis, story, rapport } = tour;
  const { niveau, cote, largeurM, toursComplets, departDeg } = vis;
  const demiLargeur = largeurM / 2, hauteur = niveau * story;
  const n = Math.ceil(hauteur / CONTREMARCHE_M), pas = hauteur / n;
  const murs = plan.anneau.map(([x, z], j) => {
    const [nx, , nz] = normaleDehors(plan, j);
    const d = (x - centre.x) * nx + (z - centre.z) * nz;
    if (d <= 0 || plan.anneau.some(([u, v]) => (u - x) * nx + (v - z) * nz > 1e-6))
      throw new Error('La vis extérieure exige un contour convexe autour de son axe.');
    return { nx, nz, d };
  });
  const [x0, z0] = plan.anneau[cote], [x1, z1] = plan.anneau[(cote + 1) % plan.anneau.length];
  const { nx, nz } = murs[cote];
  const seuil = tour.point((x0 + x1) / 2, hauteur, (z0 + z1) / 2);
  const x = seuil[0] - centre.x, z = seuil[2] - centre.z;
  const debut = departDeg * Math.PI / 180;
  const axe = Math.atan2(z, x);
  const demiPalier = Math.atan2(Math.max(0.82, demiLargeur), Math.hypot(x, z));
  const course = (axe - debut + TAU) % TAU + toursComplets * TAU - demiPalier;
  if (course <= 0 || course / n >= Math.PI / 2 || hauteur * TAU / (course + 2 * demiPalier) < 2.55)
    throw new Error('La vis extérieure ne laisse pas assez de place pour les marches et le palier.');
  const angle = (i: number) => debut + course * i / n;
  function rayon(t: number, y: number) {
    const u = Math.cos(t), v = Math.sin(t);
    let r = Infinity;
    for (const m of murs) {
      const cos = m.nx * u + m.nz * v;
      if (cos > 0) r = Math.min(r, m.d / cos);
    }
    return r * rapport(y);
  }
  const bord = (t: number, y: number, ecart: number): PointDeBati => {
    const r = rayon(t, y) + ecart;
    return [r * Math.cos(t), y, r * Math.sin(t)];
  };
  const absolu = ([u, y, v]: PointDeBati): PointDeBati => [centre.x + u, y, centre.z + v];
  const lever = ([u, y, v]: PointDeBati, h: number): PointDeBati => [u, y + h, v];
  const approche = absolu(bord(debut, 0, demiLargeur));
  approche[0] += 0.7 * Math.sin(debut);
  approche[2] -= 0.7 * Math.cos(debut);
  const trajet = [approche];
  a.rattacher(plan.id, null, 'habillage');
  a.base(centre.x, centre.z);
  function marche(t: number, fin: number, y: number, i: number, palier = false) {
    const ep = palier ? pas : Math.min(y, pas + 0.035);
    const u = bord(t, y, -0.07), v = bord(fin, y, -0.07);
    const w = bord(fin, y, largeurM), q = bord(t, y, largeurM);
    const dessus = [u, v, w, q], dessous = dessus.map((p) => lever(p, -ep));
    const giron = Math.hypot(w[0] - q[0], w[2] - q[2]);
    a.face('oak', i % 2 ? 0xab7849 : 0x9e6d43, dessus, giron, largeurM / 2);
    a.face('oak', POUTRE, [...dessous].reverse(), giron, largeurM / 2);
    dessus.forEach((p, k) => {
      const j = (k + 1) % 4;
      a.face('oak', CHENE, [p, dessous[k], dessous[j], dessus[j]], k % 2 ? largeurM / 2 : giron, ep);
    });
    const h = palier ? 0 : pas;
    const main = (p: PointDeBati, bas: number) => lever(p, hauteurRampe - bas);
    const pied = bord(t, y, largeurM - 0.08), bout = bord(fin, y, largeurM - 0.08);
    a.rod(lever(pied, -ep), main(pied, h), 0.075, 0.075, POUTRE, 'oak');
    a.rod(main(pied, h), main(bout, 0), 0.095, 0.11, CHENE, 'oak');
    a.rod(lever(main(pied, h), -0.45), lever(main(bout, 0), -0.45), 0.05, 0.065, POUTRE, 'oak');
    if (i % 3 === 0 || palier) {
      const ancre = bord(t, Math.max(0, y - 1.15), -0.06);
      a.rod(lever(u, -ep), lever(pied, -ep), 0.14, 0.16, POUTRE, 'oak');
      if (y > 0.4) a.rod(ancre, lever(pied, -ep), 0.13, 0.13, CHENE, 'oak');
    }
    return bout;
  }
  for (let i = 0; i < n; i++) {
    const y = (i + 1) * pas;
    marche(angle(i), angle(i + 1), y, i);
    trajet.push(absolu(bord(angle(i + 0.5), y, demiLargeur)));
  }
  const milieu = angle(n) + demiPalier;
  marche(angle(n), milieu, hauteur, n, true);
  const fin = marche(milieu, milieu + demiPalier, hauteur, n + 1, true);
  const mur = bord(milieu + demiPalier, hauteur, 0);
  a.rod(fin, lever(fin, hauteurRampe), 0.09, 0.09, POUTRE, 'oak');
  a.rod(lever(fin, hauteurRampe), lever(mur, hauteurRampe), 0.095, 0.11, CHENE, 'oak');
  trajet.push(absolu(bord(milieu, hauteur, demiLargeur)), seuil, [seuil[0] - 1.4 * nx, hauteur, seuil[2] - 1.4 * nz]);
  return { niveau, demiLargeur, trajet };
}
