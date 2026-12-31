import earcut from 'earcut';
import { aireOrientee } from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { hash32, seedStream } from '../../../lib/hash';
import type { Emprise, Scene } from '../scene';
import { patine, type AtelierDeBati, type PointDeBati, type UvDeBati } from './atelier';
import { devantures } from './devantures';
import { couleur } from './lot';
import { couronnerPilier } from './pilierNoble';
import { vantailDeGrille, vantailDuPortail } from './portail';
import type { PorteDuBati } from './portesDuBati';

type Point = Emprise['contour'][number];
/** Les merlons d'un mur crénelé, sur chacun de ses deux nus. */
const MERLON = { pasM: 1.7, hauteurM: 0.85, epaisseurM: 0.32 };
const cle = (p: Point, q: Point) => `${p.x},${p.y}/${q.x},${q.y}`;
const longueur = (p: Point, q: Point) => Math.hypot(q.x - p.x, q.y - p.y);
const entre = (p: Point, q: Point, t: number) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });

function palissade(a: AtelierDeBati, points: Point[], h: number, pierre: number, bois: number, pilier: boolean,
  graine: number, voisines: number[]) {
  const socle = Math.min(0.2, h * 0.18), k = Math.min(1, h / 1.4);
  const sombre = patine(bois, 0.69);
  function bloc(base: Point[], bas: number, haut: number, mat: string, ton: number, toit = base, contacts?: number[]) {
    base.forEach((p, i) => {
      const j = (i + 1) % 4, q = base[j], u = toit[i], v = toit[j];
      const y = Math.max(bas, contacts?.[i] ?? 0);
      if (y >= haut) return;
      a.face(mat, ton, [[q.x, y, q.y], [p.x, y, p.y], [u.x, haut, u.y], [v.x, haut, v.y]],
        longueur(p, q) / 2.4, (haut - y) / 2.4);
    });
  }
  function fermer(base: Point[], y: number, mat: string, ton: number, dessous = false) {
    const ordre = dessous ? base : [...base].reverse();
    a.face(mat, ton, ordre.map((p) => [p.x, y, p.y]), longueur(ordre[0], ordre[1]) / 2.4, longueur(ordre[1], ordre[2]) / 2.4);
  }
  bloc(points, 0, socle, 'fieldstone', pierre, points, voisines);
  fermer(points, socle, 'stone', patine(pierre, 1.12));
  function poteau(base: Point[], sommet: number) {
    const centre = entre(entre(base[0], base[1], .5), entre(base[2], base[3], .5), .5);
    const profil = (f: number) => base.map((p) => entre(centre, p, f));
    const fut = profil(.94), tete = profil(.78);
    bloc(fut, socle, sommet - .031*k, 'oak', sombre);
    bloc(fut, sommet - .031*k, sommet, 'oak', bois, tete);
    fermer(tete, sommet, 'oak', patine(bois, 1.15));
    const fer = profil(.99);
    for (const y of [socle + .11*k, sommet - .18*k]) {
      bloc(fer, y, y + .064*k, 'iron', 0x484238);
      fermer(fer, y + .064*k, 'iron', 0x625e54);
      fermer(fer, y, 'iron', 0x39352f, true);
    }
  }
  if (pilier) {
    poteau(points, h);
    return;
  }

  const debut = longueur(points[0], points[1]) < longueur(points[1], points[2]) ? 0 : 1;
  const [p, q, r, s] = points.map((_, i) => points[(i + debut) % 4]);
  const l = longueur(entre(p, q, .5), entre(s, r, .5));
  const section = (x: number, z: number) => entre(entre(p, s, x / l), entre(q, r, x / l), z);
  const pan = (x: number, fin: number, bord: number, fond: number) =>
    [section(x, bord), section(x, fond), section(fin, fond), section(fin, bord)];
  const travees = Math.max(1, Math.round(l / 2.35)), pas = l / travees;
  const poteaux = Math.min(.195, pas * .27);
  const nombre = Math.max(1, Math.round(pas / .195));
  for (let j = 0; j < travees; j++) {
    const x = j * pas;
    if (j) poteau(pan(x - poteaux / 2, x + poteaux / 2, 0, 1), h);
    const de = x + (j ? poteaux * .46 : 0), vers = x + pas - (j + 1 < travees ? poteaux * .46 : 0);
    const largeur = (vers - de) / nombre;
    for (let i = 0; i < nombre; i++) {
      const indice = graine + j * nombre + i;
      const ton = patine(bois, .99 + .13 * Math.sin(indice * 2.16) + .08 * Math.cos(indice * .77));
      const haut = h - k * (.045 + .031 * Math.cos(indice * 3.46));
      const coupe = haut - k * (.115 + .033 * Math.sin(indice * 7.24));
      const bord = de + (i + .012) * largeur, fin = de + (i + .988) * largeur;
      const lame = pan(bord, fin, .245, .755);
      const pointe = bord + largeur * (.48 + .16 * Math.sin(indice * 4.7));
      const tete = pan(pointe - .055 * largeur, pointe + .055 * largeur, .39, .61);
      bloc(lame, socle, coupe, 'oak', ton);
      bloc(lame, coupe, haut, 'oak', patine(ton, 1.16), tete);
      fermer(tete, haut, 'oak', ton);
    }
    for (const z of [.06, .74]) {
      const lisse = pan(de + largeur * .01, vers - largeur * .01, z, z + .2);
      for (const y of [socle + .21*k, h - .47*k]) {
        bloc(lisse, y, y + .12*k, 'oak', sombre);
        fermer(lisse, y, 'oak', sombre, true);
        fermer(lisse, y + .12*k, 'oak', bois);
      }
    }
  }
}

/** Une claie d'osier tressé entre des pieux de toutes les hauteurs, le long de l'axe de `points`. */
function claie(a: AtelierDeBati, points: Point[], h: number, bois: number, graine: number) {
  const de = seedStream(hash32('claie', graine)), debut = longueur(points[0], points[1]) < longueur(points[1], points[2]) ? 0 : 1;
  const [p, q, r, s] = points.map((_, i) => points[(i + debut) % 4]), depart = entre(p, q, 0.5), bout = entre(s, r, 0.5), l = longueur(depart, bout);
  const n = Math.max(1, Math.round(l / 0.52)), jeu = 0.045;
  const pieux = Array.from({ length: n + 1 }, (_, i) => {
    const m = entre(depart, bout, i / n), penche = 0.06 * (de() - 0.5), haut = h + 0.05 + 0.22 * de(), gros = 0.055 + 0.03 * de();
    a.rod([m.x, -0.3, m.y], [m.x + penche, haut, m.y + penche], gros, gros, patine(bois, 0.7 + 0.35 * de()), 'oak');
    return m;
  });
  const nz = { x: -(bout.y - depart.y) / l, y: (bout.x - depart.x) / l };
  for (let y = 0.05, rang = 0; y < h; rang++) {
    const brin = 0.045 + 0.03 * de(), perdu = y > 0.6 * h && de() < 0.25 ? Math.floor(de() * n) : -1;
    for (let i = 0; i < n; i++) {
      if (i === perdu) continue;
      const cote = (k: number) => ((k + rang) % 2 ? jeu : -jeu), ondule = 0.02 * (de() - 0.5), [u, v] = [pieux[i], pieux[i + 1]];
      a.rod([u.x + nz.x * cote(i), y + ondule, u.y + nz.y * cote(i)], [v.x + nz.x * cote(i + 1), y - ondule, v.y + nz.y * cote(i + 1)], brin, 0.03, patine(bois, 0.75 + 0.5 * de()), 'worn');
    }
    y += brin + 0.006;
  }
}

export function axeDuPortail(ouest: Emprise, est: Emprise) {
  const milieux = ({ contour }: Emprise) => contour.map((p, i) => {
    const q = contour[(i + 1) % contour.length];
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  });
  const a = milieux(ouest), b = milieux(est);
  let cote = 0, coteOppose = 0, minimum = Infinity;
  for (const [i, p] of a.entries()) for (const [j, q] of b.entries()) {
    const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
    if (d < minimum) { minimum = d; cote = i; coteOppose = j; }
  }
  return { de: a[cote], vers: b[coteOppose], cote, coteOppose };
}

export function liaisonsDePortails(emprises: readonly Emprise[]) {
  const parId = new Map(emprises.map((e) => [e.id, e]));
  return emprises.flatMap((e) => {
    const b = e.batisseur;
    if (b?.type !== 'cloture' || !b.portailVers) return [];
    const autre = parId.get(b.portailVers.pilier);
    if (!autre) return [];
    const cible = autre.batisseur;
    if (e === autre || b.nature !== 'pilierDeCloture' || cible?.type !== 'cloture' || cible.nature !== 'pilierDeCloture')
      throw new Error(`Le portail de ${e.id} doit rejoindre un autre pilier.`);
    if (cible.portailVers?.pilier === e.id) throw new Error(`Portail en double entre ${e.id} et ${autre.id}.`);
    return [{ e, autre, portail: b.portailVers }];
  });
}

function poserParvis(atelier: AtelierDeBati, largeur: number, rue: number, cour: number) {
  const demi = largeur / 2 + 0.05, rive = Math.min(0.13, demi / 3), bord = demi - rive;
  const avant = -Math.min(0.17, rue), arriere = Math.min(0.17, cour);
  // Par longueurs d'un mètre au plus, que le relief plie.
  const enLongueurs = (a: number, b: number, poser: (a: number, b: number) => void) => {
    const n = Math.max(1, Math.ceil(b - a));
    for (let i = 0; i < n; i++) poser(a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n);
  };
  for (const sens of [-1, 1]) enLongueurs(-rue, cour, (a, b) => atelier.box(sens * (demi - rive / 2), 0.041, (a + b) / 2, rive, 0.082, b - a, 'stone', 0xafa492));
  atelier.box(0, 0.043, (avant + arriere) / 2, 2 * bord, 0.086, arriere - avant, 'stone', 0xc3b49f);
  for (const [a, b] of [[-rue, avant], [arriere, cour]]) {
    if (b <= a) continue;
    const h = 0.078;
    enLongueurs(a, b, (a, b) => enLongueurs(-bord, bord, (u, v) => atelier.face('street', 0xffffff, [[u, h, a], [u, h, b], [v, h, b], [v, h, a]])));
    const z = a < 0 ? a : b, x = a < 0 ? -bord : bord;
    atelier.face('stone', 0xafa492, [[x, 0, z], [x, h, z], [-x, h, z], [-x, 0, z]], h / 2.4, 2 * bord / 2.4);
  }
}

function couvrirPortail(a: AtelierDeBati, largeur: number, hauteur: number, piliers: number, bois: number, portee: number) {
  const demi = largeur / 2, k = Math.min(1, largeur / 2.4, hauteur / 1.8);
  const haut = Math.max(piliers, hauteur + .32*k + .1), bas = haut - .24*k;
  const bout = demi + portee + .14*k, rive = .66*k, faitage = haut + .51*k, egout = haut + .06*k;
  const chene = patine(bois, .77);
  a.box(0, (haut + bas) / 2, 0, bout * 2 - .14*k, haut - bas, .32*k, 'oak', chene);
  for (const sens of [-1, 1]) {
    const appui = Math.max(hauteur + .13*k, bas - .44*k);
    if (appui < bas - .08*k)
      a.rod([sens * (demi + .08*k), appui, 0], [sens * (demi - .6*k), bas + .07*k, 0], .13*k, .16*k, bois, 'oak');
    const x = sens * (bout - .12*k);
    a.box(x, haut - .028*k, 0, .13*k, .17*k, 2 * rive, 'oak', bois);
    a.face('oak', chene, [[x, egout, -sens * rive], [x, faitage, 0], [x, egout, sens * rive]], rive, .22*k);
    for (const pente of [-1, 1]) {
      a.rod([x, faitage - .067*k, 0], [x, egout - .067*k, pente * rive], .1*k, .12*k, bois, 'oak');
    }
    const z = sens * rive, b = sens * bout;
    a.face('roof', 0x536171, [[-b, egout, z], [b, egout, z], [b, faitage, 0], [-b, faitage, 0]], bout, .4*k);
    a.face('oak', chene, [[-b, faitage - .052*k, 0], [b, faitage - .052*k, 0],
      [b, egout - .052*k, z], [-b, egout - .052*k, z]], bout, .4*k);
    a.box(0, egout - .047*k, z, 2 * bout + .018*k, .094*k, .07*k, 'oak', bois);
    for (const cote of [-1, 1]) {
      const bord = cote * bout;
      const tranche: PointDeBati[] = [[bord, egout - .052*k, z], [bord, faitage - .052*k, 0],
        [bord, faitage, 0], [bord, egout, z]];
      a.face('roof', 0x394453, sens === cote ? tranche : tranche.reverse(), .4*k, .03*k);
    }
  }
  a.box(0, faitage, 0, 2 * bout + .06*k, .095*k, .15*k, 'roof', 0x3e4955);
  return { centre: (haut + bas) / 2, k };
}

export function portailsDesClotures(scene: Scene, atelier: AtelierDeBati): PorteDuBati[] {
  const origine = scene.origineDuReleve ?? { x: 0, z: 0 }, m = sceneMetresPerTile(scene);
  return liaisonsDePortails(scene.emprises ?? []).map(({ e, autre, portail }): PorteDuBati => {
    const { de, vers, cote } = axeDuPortail(e, autre);
    const dx = (vers.x - de.x) * m, dz = (vers.y - de.y) * m, largeur = Math.hypot(dx, dz);
    if (!largeur) throw new Error(`Les gonds du portail de ${e.id} sont confondus.`);
    const x = origine.x + (de.x + vers.x) * m / 2, z = origine.z + (de.y + vers.y) * m / 2;
    const hauteur = portail.hauteurM, teinte = couleur(portail.teinte);
    const a = e.batisseur, b = autre.batisseur;
    const angle = Math.atan2(dz, dx);
    if (portail.parvis) {
      atelier.rattacher(e.id, cote, 'masse');
      atelier.base(x, z, angle);
      poserParvis(atelier, largeur, portail.parvis.rueM, portail.parvis.courM);
    }
    if (a?.type === 'cloture' && b?.type === 'cloture' && ((a.bois && b.bois) || portail.enseigne)) {
      atelier.rattacher(e.id, cote, 'masse');
      atelier.base(x, z, angle);
      const portee = (pilier: Emprise, gond: Point) => Math.max(...pilier.contour.map((p) =>
        Math.abs((p.x - gond.x) * dx + (p.y - gond.y) * dz) * m / largeur));
      const bois = couleur(a.bois ?? b.bois ?? portail.teinte);
      const { centre, k } = couvrirPortail(atelier, largeur, hauteur, Math.min(a.h, b.h), bois, Math.max(portee(e, de), portee(autre, vers)));
      if (portail.enseigne) {
        atelier.base(x, z, angle + Math.PI);
        devantures(atelier, () => undefined).menuiserie.fascia(0, centre, .21*k, Math.min(largeur * .76, 3.8), .31*k, portail.enseigne, bois);
      }
    }
    return {
      id: `emprise|${e.id}|${cote}|0|0`, emprise: e.id, cote, x, z, nx: dz / largeur, nz: -dx / largeur, largeur, hauteur,
      seuil: { centre: [x, 0, z], largeur, hauteur, deuxVantaux: true, teinte },
      ...(portail.ouverteAuDepart ? { ouverteAuDepart: true } : {}),
      vantail: portail.grille ? vantailDeGrille(largeur / 2, hauteur, teinte, portail.grille) : vantailDuPortail(largeur / 2, hauteur, teinte),
    };
  });
}

export function poserClotures(atelier: AtelierDeBati, scene: Scene, emprises: Emprise[]) {
  const origine = scene.origineDuReleve ?? { x: 0, z: 0 }, m = sceneMetresPerTile(scene);
  const hauteurs = new Map<string, number>();
  const murs = emprises.flatMap((e) => {
    const b = e.batisseur;
    if (b?.type !== 'cloture') return [];
    const contour = aireOrientee(e.contour) > 0 ? e.contour : e.contour.slice().reverse();
    const haut = b.bois ? Math.min(.2, b.h * .18) : b.h;
    contour.forEach((p, i) => hauteurs.set(cle(p, contour[(i + 1) % contour.length]), haut));
    return [{ id: e.id, contour, b, graine: e.graine }];
  });
  for (const { id, contour, b, graine } of murs) {
    const o = contour[0], n = contour.length, pierre = couleur(b.pierre);
    const points = contour.map((p) => ({ x: (p.x - o.x) * m, y: (p.y - o.y) * m }));
    atelier.base(origine.x + o.x * m, origine.z + o.y * m);
    atelier.rattacher(id, null, 'masse');
    const pilier = b.nature === 'pilierDeCloture';
    if (b.bois && b.osier && !pilier) { claie(atelier, points, b.h, couleur(b.bois), graine); continue; }
    if (b.bois) {
      palissade(atelier, points, b.h, pierre, couleur(b.bois), pilier, graine,
        contour.map((p, i) => hauteurs.get(cle(contour[(i + 1) % n], p)) ?? 0));
      continue;
    }
    const appareil = b.appareil ?? (b.couronnement || b.blason ? 'ashlar' : 'fieldstone'), lit = b.appareil === 'pierreNaine' ? 'pierreNaine' : 'stone';
    const socle = Math.min(b.h * 0.2, pilier ? 0.39 : 0.28);
    const chaperon = b.h - Math.min(b.h * 0.2, pilier ? 0.32 : 0.17);
    const centre = { x: points.reduce((s, p) => s + p.x, 0) / n, y: points.reduce((s, p) => s + p.y, 0) / n };
    const biseau = pilier && points.every((p, i) => aireOrientee([p, points[(i + 1) % n], centre]) > 0)
      ? Math.min(0.13, b.h * 0.08) : 0;
    const dessus = points.map((p) => ({ x: p.x + (centre.x - p.x) * biseau, y: p.y + (centre.y - p.y) * biseau }));
    points.forEach((p, i) => {
      const j = (i + 1) % n, q = points[j];
      const voisine = hauteurs.get(cle(contour[j], contour[i])) ?? 0;
      const l = Math.hypot(q.x - p.x, q.y - p.y);
      function rang(bas: number, haut: number, mat: string, teinte: number, u = p, v = q) {
        const y = Math.max(bas, voisine);
        if (y >= haut) return;
        atelier.face(mat, teinte, [[q.x, y, q.y], [p.x, y, p.y], [u.x, haut, u.y], [v.x, haut, v.y]],
          l / 2.4, (haut - y) / 2.4, 0, y / 2.4);
      }
      rang(0, socle, lit, 0x918675);
      rang(socle, chaperon, appareil, pierre);
      rang(chaperon, b.h - biseau, lit, 0xc3b49f);
      if (biseau) rang(b.h - biseau, b.h, lit, 0xd1c4ae, dessus[i], dessus[j]);
    });
    if (b.creneaux) points.forEach((p, i) => {
      const q = points[(i + 1) % n], l = Math.hypot(q.x - p.x, q.y - p.y), voisine = hauteurs.get(cle(contour[(i + 1) % n], contour[i])) ?? 0;
      if (l < MERLON.pasM || voisine >= b.h) return;
      atelier.base(origine.x + o.x * m + p.x, origine.z + o.y * m + p.y, Math.atan2(q.y - p.y, q.x - p.x));
      for (let k = 0, merlons = Math.round(l / MERLON.pasM); k < merlons; k++)
        atelier.box((k + 0.5) * l / merlons, b.h + MERLON.hauteurM / 2, MERLON.epaisseurM / 2, 0.56 * l / merlons, MERLON.hauteurM, MERLON.epaisseurM, appareil, pierre);
    });
    atelier.base(origine.x + o.x * m, origine.z + o.y * m);
    const indices = earcut(dessus.flatMap((p) => [p.x, p.y]));
    for (let i = 0; i < indices.length; i += 3) {
      const triangle = indices.slice(i, i + 3).reverse().map((j) => dessus[j]);
      atelier.face(lit, 0xc3b49f, triangle.map((p): PointDeBati => [p.x, b.h, p.y]), 1, 1, 0, 0,
        triangle.map((p): UvDeBati => [p.x / 2.4, p.y / 2.4]));
    }
    if (pilier && (b.couronnement || b.blason)) couronnerPilier(atelier, points, b);
  }
}
