import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { poserBanniere } from './bannieres';
import { archeDeLaTravee, DEMI_RONDE, PARAPET, type PlanDeRonde, type TraveeDeRonde } from './ronde';
import { axesDesTourelles, chaperon, fer, gueritesDeLaPorte, pierre, porteUneBreteche, poserLesTetes, TOURELLE } from './tetesDePorte';
import { atelierDeBati, flush, parer, retoucherLesSurfaces, type AtelierDeBati, type PointDeBati } from './atelier';
import { creuserUnParement, type Creux } from './creux';
import { couleur } from './lot';
import type { PorteDuBati } from './portesDuBati';

const acier = 0x756e63, chene = 0x795335;
/** Les travées que rythment les arcs aveugles et les contreforts d'un mur. */
const traveesDuMur = (l: number, r: number) => Math.max(1, Math.round((r - l) / 4.5));

/** Les faces d'un mur de tour à tour, sans celle des champs. */
const facesDeLaVille = ({ faceDesChamps: c }: TraveeDeRonde) => c ? [c.cote === 'droite' ? -1 : 1] : [-1, 1];

/** Les contreforts inclinés de la face des champs, d'une tour à l'autre ou de chaque côté d'une porte : leur milieu. */
const EPERON = { largeurM: 0.9, saillieM: 2.5, pasM: 15 };
function eperonsDe({ type, l, r, faceDesChamps, coupes, gauche, droite }: TraveeDeRonde) {
  if (!faceDesChamps) return [];
  const debut = Math.max(...coupes.map(gauche)), fin = Math.min(...coupes.map(droite)), libre = 3.5 * EPERON.saillieM;
  const pans = type === 'passage' ? [[debut, l - 7], [r + 7, fin]] : [[debut, fin]];
  return pans.flatMap(([g, d]) => {
    const n = d - g < libre ? 0 : Math.max(1, Math.round((d - g) / EPERON.pasM));
    return Array.from({ length: n }, (_, i) => g + (i + 0.5) * (d - g) / n);
  });
}

/** Les cordons de la face des champs, en part de la hauteur du mur, et leurs trous de boulin. */
const CORDONS = [{ part: 0.31, hautM: 0.5, avanceeM: 0.36 }, { part: 0.7, hautM: 0.2, avanceeM: 0.16 }], BOULIN = { largeurM: 0.24, hauteurM: 0.3, fondM: 0.45, pasM: 1.5 };
/** Les pans de la face des champs que ses cordons traversent. */
const pansDesChamps = ({ type, l, r, coupes, gauche, droite }: TraveeDeRonde) => {
  const g = Math.max(...coupes.map(gauche)), d = Math.min(...coupes.map(droite));
  return (type === 'passage' ? [[g, l - 1.9], [r + 1.9, d]] : [[g, d]]).filter(([u, v]) => v - u > 0.5);
};
const trousDeBoulin = (travee: TraveeDeRonde): Creux[] => pansDesChamps(travee).flatMap(([u, v]) => CORDONS.flatMap(({ part, hautM }) => {
  const n = Math.floor((v - u) / BOULIN.pasM);
  return Array.from({ length: n }, (_, i) => ({ x: u + (i + 0.5) * (v - u) / n, y: part * travee.sol + hautM / 2 + 0.42, w: BOULIN.largeurM, h: BOULIN.hauteurM }));
}));

/** La face d'un mur vers les champs, Guide p. 15 : lisse, sous ses cordons et leurs trous de boulin, sur ses contreforts inclinés, et ses bannières. */
function habillerLaFaceDesChamps(a: AtelierDeBati, travee: TraveeDeRonde) {
  const { sol, l, r, coupes, gauche, droite, type, centre, angle, faceDesChamps } = travee, s = faceDesChamps!.cote === 'droite' ? 1 : -1;
  const g = Math.max(...coupes.map(gauche)), d = Math.min(...coupes.map(droite)), eperons = eperonsDe(travee);
  for (const [u, v] of pansDesChamps(travee)) for (const { part, hautM: haut, avanceeM: avancee } of CORDONS) {
    const y = part * sol;
    a.box((u + v) / 2, y, s * (2 + avancee / 2), v - u, haut, avancee, 'stone', chaperon);
    a.box((u + v) / 2, y - haut / 2 - 0.09, s * (2 + avancee / 4), v - u, 0.18, avancee / 2, 'stone', 0x998e7d);
  }
  const { largeurM: e, saillieM } = EPERON, h = 0.62 * sol, pente = Math.hypot(h, saillieM);
  for (const x of eperons) {
    const pan = (c: number, pts: PointDeBati[], u: number, v: number) => a.face('stone', c, s > 0 ? pts : pts.reverse(), u / 3, v / 3);
    pan(chaperon, [[x - e / 2, 0, s * (2 + saillieM)], [x + e / 2, 0, s * (2 + saillieM)], [x + e / 2, h, s * 2], [x - e / 2, h, s * 2]], e, pente);
    pan(0x998e7d, [[x - e / 2, 0, s * 2], [x - e / 2, 0, s * (2 + saillieM)], [x - e / 2, h, s * 2]], saillieM, h);
    pan(0x998e7d, [[x + e / 2, 0, s * (2 + saillieM)], [x + e / 2, 0, s * 2], [x + e / 2, h, s * 2]], saillieM, h);
  }
  const milieu = type === 'passage' ? (l + r) / 2 : (g + d) / 2, [X, , Z] = a.pt(milieu, 0, s * 2);
  a.base(X, Z, angle + (s > 0 ? 0 : Math.PI));
  for (const b of faceDesChamps!.bannieres ?? []) poserBanniere(a, b);
  a.base(centre.x, centre.z, angle);
}

/** Les contreforts d'une courtine, qui montent plus haut que ses créneaux. */
function contreforts(a: AtelierDeBati, l: number, r: number, sol: number, faces: readonly number[]) {
  const n = traveesDuMur(l, r), h = sol + 1.95;
  for (const s of faces) for (let i = 0; i <= n; i++) {
    const x = l + i * (r - l) / n;
    a.box(x, h / 2, s * 2.32, 0.5, h, 0.36, 'stone', 0xafa492);
    a.box(x, h + 0.08, s * 2.32, 0.66, 0.16, 0.5, 'stone', chaperon);
  }
}

/** Les deux battants d'un passage, entrebâillés vers la ville derrière la herse, leur tête taillée sous le cintre : le pied, de la paumelle au bord libre. */
const BATTANT = { ouvertureRad: Math.PI / 6, jeuM: 0.16, herseM: 0.35, longueurM: 3.4, epaisseurM: 0.14 };
function battantsDuPassage(travee: TraveeDeRonde) {
  const { l, r, faceDesChamps } = travee, ville = faceDesChamps?.cote === 'droite' ? -1 : 1, { ouvertureRad, jeuM, herseM, longueurM } = BATTANT;
  const longueur = Math.min(longueurM, (r - l) / 2);
  return [[l, 1], [r, -1]].map(([x, c]) => ({ x: x + c * jeuM, z: ville * herseM, u: c * Math.sin(ouvertureRad), v: ville * Math.cos(ouvertureRad), longueur }));
}
function battants(a: AtelierDeBati, travee: TraveeDeRonde) {
  const { l, r } = travee, { naissance, fleche } = archeDeLaTravee(travee), demi = (r - l) / 2, pans = 8, bandes = Math.max(4, Math.round((naissance + fleche) / 1.5)), e = BATTANT.epaisseurM / 2;
  const sousLeCintre = (x: number) => naissance + fleche * Math.sqrt(Math.max(0, 1 - ((x - (l + r) / 2) / demi) ** 2)) - 0.1;
  for (const { x, z, u, v, longueur } of battantsDuPassage(travee)) {
    const point = (d: number, y: number, n = 0): PointDeBati => [x + u * d - n * v, y, z + v * d + n * u];
    const haut = (d: number) => sousLeCintre(x + u * d), pas = longueur / pans;
    for (let i = 0; i < pans; i++) {
      const p = i * pas, q = p + pas, fil = haut(q) / 3;
      a.face('oak', 0x6a462d, [point(p, 0, e), point(q, 0, e), point(q, haut(q), e), point(p, haut(p), e)], pas / 3, fil);
      a.face('oak', 0x6a462d, [point(q, 0, -e), point(p, 0, -e), point(p, haut(p), -e), point(q, haut(q), -e)], pas / 3, fil);
      a.face('oak', 0x55382a, [point(p, haut(p), e), point(q, haut(q), e), point(q, haut(q), -e), point(p, haut(p), -e)], pas / 3, 0.05);
    }
    a.face('oak', 0x55382a, [point(longueur, 0, e), point(longueur, 0, -e), point(longueur, haut(longueur), -e), point(longueur, haut(longueur), e)], 0.05, haut(longueur) / 3);
    for (let i = 0; i < bandes; i++) {
      const y = (i + 0.5) * haut(longueur) / bandes, debut = Array.from({ length: pans }, (_, k) => k * pas).find((d) => haut(d) > y + 0.1);
      if (debut === undefined) continue;
      a.rod(point(debut, y), point(longueur, y), 0.2, 0.2, fer, 'iron');
      for (const d of [0.3, 0.55, 0.8]) if (haut(d * longueur) > y + 0.8) for (const n of [-1, 1]) a.rod(point(d * longueur, y + 0.6, n * e), point(d * longueur, y + 0.6, n * (e + 0.06)), 0.16, 0.16, fer, 'iron');
    }
    for (const d of [0.14, 0.42, 0.68, 0.98]) a.rod(point(d * longueur, 0.05), point(d * longueur, haut(d * longueur) - 0.12), 0.18, 0.18, fer, 'iron');
  }
}

function arcatures(a: AtelierDeBati, l: number, r: number, sol: number, faces: readonly number[], pied = 0) {
  const nombre = traveesDuMur(l, r), hauteur = sol - pied;
  if ((!pied && r - l < 3.6) || hauteur < 5) return;
  const pas = (r - l) / nombre, rayon = pas / 2 - 0.42;
  const fleche = Math.min(rayon, hauteur * 0.23), naissance = sol - 2.45 - fleche;
  for (const s of faces) {
    for (let i = 0; i <= nombre; i++) {
      const x = l + i * pas;
      a.box(x, (naissance + pied) / 2, s * 2.075, 0.72, naissance - pied, 0.19, 'stone', 0xafa492);
      a.box(x, pied + 0.53, s * 2.09, 0.96, 1.06, 0.24, 'stone', 0x998e7d);
      a.box(x, naissance - 0.14, s * 2.1, 1.04, 0.28, 0.25, 'stone', chaperon);
      if (i === nombre) break;
      const point = (j: number, ajout: number, profondeur: number): PointDeBati => {
        const t = j * Math.PI / 11;
        return [x + pas / 2 - (rayon + ajout) * Math.cos(t), naissance + (fleche + ajout) * Math.sin(t), s * profondeur];
      };
      for (let j = 0; j < 11; j++) {
        const h = (k: number) => k === 5 || k === 6 ? 0.61 : 0.4;
        const u = point(j, 0, 2.16), v = point(j + 1, 0, 2.16);
        const haut = point(j + 1, h(j + 1), 2.16), bas = point(j, h(j), 2.16);
        const largeur = Math.hypot(u[0] - v[0], u[1] - v[1]) / 3;
        const parement = (c: number, p: PointDeBati[], d: number) => a.face('stone', c, s < 0 ? p.reverse() : p, largeur, d / 3);
        parement(j === 5 ? chaperon : j % 2 ? 0xbfb5a4 : 0xcac0af, [u, v, haut, bas], h(j));
        parement(0x918675, [point(j, 0, 2), point(j + 1, 0, 2), v, u], 0.16);
        parement(pierre, [bas, haut, point(j + 1, h(j + 1), 2), point(j, h(j), 2)], 0.16);
      }
    }
  }
}

/** La pierre des tours pour laquelle les teintes de l'ouvrage sont écrites. */
const PIERRE_DES_TEINTES = 0x9d968b;
/** L'atelier dont chaque pierre prend la nuance de `pierre`. */
function nuancer(a: AtelierDeBati, pierre: string): AtelierDeBati {
  const p = couleur(pierre);
  const nuance = (mat: string | undefined, c: number) => mat !== 'stone' ? c
    : [16, 8, 0].reduce((s, o) => s | Math.min(255, Math.round(((c >> o) & 255) * ((p >> o) & 255) / ((PIERRE_DES_TEINTES >> o) & 255))) << o, 0);
  return retoucherLesSurfaces(a, (mat, c) => [mat, nuance(mat, c)]);
}

/** Le bandeau suit les pans successifs des deux culées, même si une arête tombe en plein raccord. */
function maconnerie(atelier: AtelierDeBati, travee: TraveeDeRonde) {
  const a = nuancer(parer(atelier, travee.parement), travee.pierre), faces = facesDeLaVille(travee);
  const { face, box } = a;
  const { coupes, gauche: debut, droite: fin, l, r, sol } = travee;
  const ronde = sol - 0.08;
  const centre = (l + r) / 2, demi = (r - l) / 2;
  const boulins = travee.faceDesChamps ? trousDeBoulin(travee) : [], champs = travee.faceDesChamps?.cote === 'droite' ? 2 : -2;
  function bandeau(z0: number, z1: number, bas: number, haut: number, teinte: number, de = debut, aFin = fin) {
    const zs = [z0, ...coupes.filter((z) => z > z0 && z < z1), z1];
    for (const z of [z0, z1]) {
      const x = de(z), y = aFin(z), trous = z === champs ? boulins.filter((t) => t.x > x && t.x < y && t.y > bas && t.y < haut) : [];
      if (trous.length) {
        creuserUnParement(a, 'stone', teinte, { u: x, v: y, bas, haut, z, s: Math.sign(z) }, trous, BOULIN.fondM);
        continue;
      }
      const points: PointDeBati[] = [[x, bas, z], [y, bas, z], [y, haut, z], [x, haut, z]];
      face('stone', teinte, z === z0 ? points.reverse() : points, (y - x) / 3, (haut - bas) / 3);
    }
    for (let i = 1; i < zs.length; i++) {
      const u = zs[i - 1], v = zs[i];
      for (const h of [bas, haut]) {
        const points: PointDeBati[] = [[de(u), h, u], [aFin(u), h, u], [aFin(v), h, v], [de(v), h, v]];
        face('stone', teinte, h === haut ? points.reverse() : points, (aFin(u) - de(u)) / 3, (v - u) / 3);
      }
    }
  }
  if (travee.type === 'courtine') {
    bandeau(-2, 2, 0, ronde, pierre);
    const gauche = Math.max(l, Math.max(...coupes.map(debut)) + 0.56);
    const droite = Math.min(r, Math.min(...coupes.map(fin)) - 0.56);
    if (droite > gauche) {
      const milieu = 0.55 * sol;
      arcatures(a, gauche, droite, milieu, faces);
      bandeau(faces.includes(-1) ? -2.14 : -2, faces.includes(1) ? 2.14 : 2, milieu - 0.3, milieu, chaperon);
      contreforts(a, gauche, droite, sol, faces);
    }
  } else {
    const terrestre = travee.type === 'passage';
    const { naissance, fleche } = archeDeLaTravee(travee);
    const pied = terrestre ? 0 : naissance, imposte = naissance - 0.31;
    bandeau(-2, 2, pied, ronde, pierre, debut, () => l);
    bandeau(-2, 2, pied, ronde, pierre, () => r, fin);
    bandeau(-2.2, 2.2, imposte, naissance, chaperon, debut, () => l + 0.12);
    bandeau(-2.2, 2.2, imposte, naissance, chaperon, () => r - 0.12, fin);
    if (terrestre) for (const sens of [1, -1]) {
      const x = sens > 0 ? l : r;
      const jambage: PointDeBati[] = [[x, 0, 2], [x, 0, -2], [x, imposte, -2], [x, imposte, 2]];
      face('stone', 0x998e7d, sens > 0 ? jambage : jambage.reverse(), 4 / 3, imposte / 3);
      for (const s of [-1, 1]) {
        box(x - sens * 0.38, imposte / 2, s * 2.07, 0.72, imposte, 0.19, 'stone', 0xc2b7a4);
        box(x - sens * 0.41, 0.35, s * 2.09, 0.8, 0.7, 0.25, 'stone', 0x998e7d);
      }
    }
    for (const x of [l + 0.12, r - 0.12]) {
      const points: PointDeBati[] = [[x, imposte, 2.2], [x, imposte, -2.2], [x, naissance, -2.2], [x, naissance, 2.2]];
      face('stone', chaperon, x < centre ? points : points.reverse(), 1.47, 0.1);
    }
    const n = Math.max(terrestre ? 13 : 1, 2 * Math.ceil(demi / 1.15) + 1);
    const cintre = (i: number, ajout: number, z: number): PointDeBati => {
      const t = Math.PI * i / n;
      return [centre - (demi + ajout) * Math.cos(t), naissance + (fleche + ajout) * Math.sin(t), z];
    };
    for (let i = 0; i < n; i++) {
      const u = cintre(i, 0, -2), v = cintre(i + 1, 0, -2);
      const largeur = Math.hypot(u[0] - v[0], u[1] - v[1]) / 3;
      face('stone', 0x918a7c, [u, v, cintre(i + 1, 0, 2), cintre(i, 0, 2)], largeur, 4 / 3);
      for (const s of [-1, 1]) {
        const z = s * 2, d = s * (i % 2 ? 2.13 : 2.19);
        const flanc = (c: number, pts: PointDeBati[], h: number) => face('stone', c, s < 0 ? pts.reverse() : pts, largeur, h);
        flanc(pierre, [cintre(i, 0, z), cintre(i + 1, 0, z), [v[0], ronde, z], [u[0], ronde, z]], (ronde - u[1]) / 3);
        const cle = i === (n - 1) / 2, saillie = cle ? 1.02 : 0.72;
        const A = cintre(i, 0, d), B = cintre(i + 1, 0, d), C = cintre(i + 1, saillie, d), D = cintre(i, saillie, d);
        flanc(cle ? 0xeee0ca : i % 2 ? 0xc2b7a4 : chaperon, [A, B, C, D], 0.31);
        flanc(0x958975, [cintre(i, 0, z), cintre(i + 1, 0, z), B, A], 0.07);
        flanc(chaperon, [D, C, cintre(i + 1, saillie, z), cintre(i, saillie, z)], 0.07);
        for (const j of [i, i + 1]) {
          const joint = [cintre(j, 0, z), cintre(j, 0, d), cintre(j, saillie, d), cintre(j, saillie, z)];
          flanc(0x998e7d, j === i ? joint : joint.reverse(), 0.26);
        }
      }
    }
    face('stone', pierre, [[l, ronde, 2], [r, ronde, 2], [r, ronde, -2], [l, ronde, -2]], (r - l) / 3, 4 / 3);
    if (terrestre) {
      const sommet = naissance + fleche;
      for (const sens of [-1, 1]) for (const x of [l, r]) {
        box(x, naissance / 2, sens * 0.17, 0.16, naissance, 0.085, 'iron', fer);
      }
      const larmier = sommet + 1.78;
      battants(a, travee);
      for (const [g, d] of [[Math.max(...coupes.map(debut)) + 0.56, l - 3], [r + 3, Math.min(...coupes.map(fin)) - 0.56]]) if (d - g > 3.6) {
        arcatures(a, g, d, 0.55 * sol, faces);
        contreforts(a, g, d, sol, faces);
      }
      if (porteUneBreteche(travee)) poserLesTetes(a, travee);
      else if (larmier < sol - 1.25) {
        bandeau(-2.16, 2.16, larmier - 0.41, larmier - 0.13, 0xbeb39f);
        const n = Math.ceil((r - l) / 1.65);
        for (const s of [-1, 1]) {
          for (let i = 0; i <= n; i++) {
            const x = l + i * (r - l) / n;
            box(x, larmier - 0.49, s * 2.08, 0.36, 0.45, 0.24, 'stone', pierre);
            box(x, larmier - 0.31, s * 2.16, 0.44, 0.2, 0.38, 'stone', 0xc2b7a4);
          }
          box(centre, larmier - 0.12, s * 2.2, r - l + 1.14, 0.24, 0.46, 'stone', chaperon);
        }
        arcatures(a, l, r, sol, [-1, 1], larmier);
      }
    }
  }
  if (travee.faceDesChamps) habillerLaFaceDesChamps(a, travee);
  bandeau(-2.16, 2.16, sol - 0.77, sol - 0.54, 0xbeb39f);
  bandeau(-2.2, 2.2, sol - 0.3, sol, chaperon);
  const nombre = travee.courte && r - l < 3 ? (r - l >= 1.38 ? 1 : 0) : Math.max(2, Math.round((r - l) / 2.45));
  const guerites = gueritesDeLaPorte(travee);
  for (const s of [-1, 1]) {
    const z = s * PARAPET.axeM, ouvertures = guerites.filter((g) => g.s === s).map(({ x, largeurM }) => [x - largeurM / 2, x + largeurM / 2]).sort((p, q) => p[0] - q[0]);
    for (let i = 0; i <= ouvertures.length; i++) {
      const de = i ? () => ouvertures[i - 1][1] : debut, aFin = i < ouvertures.length ? () => ouvertures[i][0] : fin;
      bandeau(z - 0.235, z + 0.235, sol, sol + 0.67, pierre, de, aFin);
      bandeau(z - PARAPET.epaisseurM / 2, z + PARAPET.epaisseurM / 2, sol + 0.67, sol + PARAPET.hauteurM, chaperon, de, aFin);
      if (travee.type !== 'passage' && !travee.faceDesChamps) continue;
      const g = Math.max(de(z - 0.25), de(z + 0.25)), d = Math.min(aFin(z - 0.25), aFin(z + 0.25)), n = Math.max(1, Math.round((d - g) / 2)), pas = (d - g) / n;
      for (let k = 0; k < n; k++) box(g + (k + 0.5) * pas, sol + PARAPET.hauteurM + 0.16, z, 0.86 * pas, 0.32, 0.5, 'stone', pierre);
    }
    for (const x of ouvertures.flat()) box(x, sol + PARAPET.hauteurM / 2, z, 0.06, PARAPET.hauteurM, PARAPET.epaisseurM, 'stone', chaperon);
    if (travee.type === 'passage' || travee.faceDesChamps) continue;
    for (let i = 0; i < nombre; i++) {
      const x = l + (i + 0.5) * (r - l) / nombre;
      box(x, sol + 1.16, z, 1.25, 0.7, 0.5, 'stone', pierre);
      box(x, sol + 1.59, s * (DEMI_RONDE + 0.295), 1.38, 0.16, 0.59, 'stone', chaperon);
      box(x, sol - 0.69, s * 2.08, 0.43, 0.77, 0.24, 'stone', 0xc9beaa);
    }
  }
}

/** Guide du visiteur, l. 42. */
function chaine(a: AtelierDeBati, x0: number, x1: number, z: number) {
  const bas = -4.7, haut = 2.45;
  function troncon(x: number, y: number, dx: number, dy: number, nombre: number, rang: number) {
    const pas = Math.hypot(dx, dy) / nombre, u = dx / (nombre * pas), v = dy / (nombre * pas);
    for (let j = 0; j < nombre; j++) {
      const centre = (j + 0.5) * pas, deChant = (rang + j) % 2;
      const point = (k: number): PointDeBati => {
        const angle = k * Math.PI / 6, t = centre + (pas / 2 + 0.16) * Math.cos(angle), d = 0.345 * Math.sin(angle);
        return [x + u * t - (deChant ? 0 : v * d), y + v * t + (deChant ? 0 : u * d), z + (deChant ? d : 0)];
      };
      for (let k = 0; k < 12; k++) a.rod(point(k), point(k + 1), 0.16, 0.16, deChant ? fer : acier, 'iron');
      if (!dy && !deChant) {
        const X = x + centre;
        a.cyl(X, bas + 0.23, z, 0.17, 0.72, 'iron', acier, 0, 6);
        for (const s of [-1, 1]) a.face('iron', acier, [[X - 0.38, bas, z], [X + 0.38, bas, z], [X + 0.27, bas, z + s * 1.04]]);
      }
    }
  }
  const n = Math.round((x1 - x0) / 1.43);
  troncon(x0, haut, 0, bas - haut, 5, 0);
  troncon(x0, bas, x1 - x0, 0, n, 5);
  troncon(x1, bas, 0, haut - bas, 5, 5 + n);
}

/** La baie de ronde donne l'axe dégagé de la cage sur le parement du chenal. */
function commande(a: AtelierDeBati, travee: TraveeDeRonde, baies: PlanDeRonde['baies'], sens: number, tambour: number) {
  const { angle, centre } = travee, mur = sens > 0 ? travee.gauche : travee.droite;
  const c = Math.cos(angle), s = Math.sin(angle);
  let axe = 0, emprise = travee.emprise;
  for (const b of baies) {
    const dx = (b.debut.x + b.fin.x) / 2 - centre.x, dz = (b.debut.y + b.fin.y) / 2 - centre.z;
    const z = dz * c - dx * s;
    if (Math.abs(z) > DEMI_RONDE || Math.abs(dx * c + dz * s - mur(z)) > 0.001) continue;
    axe = z;
    emprise = b.emprise;
    break;
  }
  const pente = (mur(axe + 0.1) - mur(axe - 0.1)) / 0.2;
  const orientation = Math.atan2(sens, sens * pente);
  const [x, , z] = a.pt(mur(axe), 0, axe);
  const { box, rod, hoop } = a;
  const bronze = 0xbc9459, bois = 0x543a28, hauteur = 1.27, renvoi = 2.45;
  const prise = (axe < 0 ? -1 : 1) * 0.93;
  const palier: PointDeBati = [mur(prise), renvoi, prise];
  rod([tambour, renvoi, prise], palier, 0.13, 0.13, acier, 'iron');
  box(palier[0], renvoi, prise, 0.22, 0.32, 0.32, 'iron', fer);
  rod(palier, [mur(axe), renvoi, axe], 0.13, 0.13, acier, 'iron');
  box(tambour, renvoi, prise, 0.31, 0.31, 0.26, 'iron', fer);

  // Le +Z du bâti pointe ici vers la salle.
  const cap = angle + orientation;
  a.rattacher(emprise, null, 'habillage');
  a.base(x - Math.sin(cap) * RETOUR_DE_POSE_M, z + Math.cos(cap) * RETOUR_DE_POSE_M, cap);
  for (const f of [-1, 1]) {
    box(f * 0.41, 1.66, 0.037, 0.13, 2.18, 0.09, 'oak', chene);
    rod([f * 0.4, 0.63, 0.054], [0, 1.19, 0.054], 0.11, 0.066, bois, 'oak');
    rod([f * 0.175, hauteur, 0.123], [f * 0.175, renvoi, 0.123], 0.034, 0.035, 0x987044, 'ash');
    for (const y of [0.69, 1.83, 2.65]) {
      box(f * 0.41, y, 0.083, 0.17, 0.13, 0.035, 'iron', fer);
      box(f * 0.41, y, 0.105, 0.051, 0.051, 0.028, 'iron', bronze);
    }
  }
  for (const y of [hauteur, renvoi]) {
    box(0, y, 0.049, 1.08, 0.17, 0.11, 'oak', bois);
    box(0, y, 0.067, 0.27, 0.3, 0.09, 'iron', fer);
    rod([0, y, y === renvoi ? -RETOUR_DE_POSE_M : 0], [0, y, 0.24], 0.12, 0.12, acier, 'iron');
    for (const d of [0.098, 0.148]) hoop(0, y, d, 0.176, acier, 0.022);
    for (let i = 0; i < 3; i++) {
      const u = 0.17 * Math.cos(i * Math.PI / 3), v = 0.17 * Math.sin(i * Math.PI / 3);
      rod([-u, y - v, 0.13], [u, y + v, 0.13], 0.045, 0.045, fer, 'iron');
    }
    box(0, y, 0.232, 0.084, 0.084, 0.032, 'iron', bronze);
  }
  hoop(0, hauteur, 0.19, 0.57, chene, 0.058);
  hoop(0, hauteur, 0.205, 0.615, acier, 0.018);
  hoop(0, hauteur, 0.207, 0.106, bronze, 0.032);
  for (let i = 0; i < 10; i++) {
    const u = Math.cos(i * Math.PI / 5), v = Math.sin(i * Math.PI / 5);
    rod([0, hauteur, 0.19], [0.59 * u, hauteur + 0.59 * v, 0.19], 0.062, 0.062, chene, 'oak');
    box(0.57 * u, hauteur + 0.57 * v, 0.241, 0.038, 0.038, 0.018, 'iron', bronze);
  }
  rod([0.13, renvoi + 0.09, 0.183], [0.41, renvoi - 0.11, 0.183], 0.068, 0.065, acier, 'iron');
  rod([0.41, renvoi - 0.11, 0.183], [0.59, renvoi - 0.48, 0.183], 0.073, 0.071, fer, 'iron');
  box(0.41, renvoi - 0.11, 0.157, 0.093, 0.093, 0.15, 'iron', bronze);
  a.rattacher(travee.emprise, null, 'masse');
  a.base(centre.x, centre.z, angle);
}

function grilleDeHerse(a: AtelierDeBati, g: number, d: number, pointe: number, e: number, plafond: (x: number) => number) {
  const { box, cyl } = a;
  const n = Math.ceil((d - g) / (0.73 * e)), bas = pointe + 0.59 * e;
  const barres = Array.from({ length: n + 1 }, (_, i) => {
    const x = g + i * (d - g) / n;
    const haut = plafond(x) + 0.12;
    box(x, (bas + haut) / 2, 0, 0.18 * e, haut - bas, 0.19 * e, 'oak', 0x59422f);
    box(x, pointe + 0.81 * e, 0, 0.23 * e, 0.48 * e, 0.24 * e, 'iron', fer);
    cyl(x, pointe, 0, 0, 0.58 * e, 'iron', acier, 0.2 * e, 4);
    return { x, haut };
  });
  const sommet = plafond((g + d) / 2);
  for (let y = pointe + 1.06 * e; y < sommet; y += 1.35 * e) {
    const rang = barres.filter(({ haut }) => haut >= y + 0.17 * e);
    if (rang.length < 2) break;
    const l = rang[0].x, r = rang[rang.length - 1].x;
    box((l + r) / 2, y, 0, r - l, 0.23 * e, 0.32 * e, 'oak', chene);
    for (const { x } of rang) {
      box(x, y, 0, 0.24 * e, 0.33 * e, 0.39 * e, 'iron', fer);
      box(x, y, 0, 0.09 * e, 0.09 * e, 0.43 * e, 'iron', 0xa6977e);
    }
  }
}

export function hersesDesPassages(ronde: PlanDeRonde): PorteDuBati[] {
  return ronde.travees.filter((t) => t.type === 'passage').map((travee) => {
    const { l, r, angle, centre, sol, emprise } = travee;
    const largeur = r - l, demi = largeur / 2, milieu = (l + r) / 2;
    const nx = -Math.sin(angle), nz = Math.cos(angle);
    const x = centre.x + nz * milieu, z = centre.z - nx * milieu;
    const { naissance, fleche } = archeDeLaTravee(travee);
    const plafond = (u: number) => naissance + fleche * Math.sqrt(Math.max(0, 1 - (u / demi) ** 2));
    const hauteur = plafond(0) + 0.12, leveeM = 0.8 * hauteur, repliM = Math.max(0, hauteur + leveeM - sol + 0.05);
    const atelier = atelierDeBati();
    grilleDeHerse(atelier, -demi + 0.14, demi - 0.14, 0, Math.min(0.65, demi / 3), plafond);
    return {
      id: `emprise|${emprise}|passage`, emprise, cote: -1, x, z, nx, nz, largeur, hauteur, leveeM, repliM,
      ouverteAuDepart: true, vantail: flush(atelier.pieces, { x: 0, z: 0 }),
    };
  });
}

function herse(a: AtelierDeBati, appuis: TraveeDeRonde, baies: PlanDeRonde['baies']) {
  const { box, rod, hoop } = a;
  const g = Math.max(appuis.gauche(-0.4), appuis.gauche(0.4)) + 0.25;
  const d = Math.min(appuis.droite(-0.4), appuis.droite(0.4)) - 0.25;
  const { naissance, fleche } = archeDeLaTravee(appuis), echelle = naissance / 10.1;
  grilleDeHerse(a, g, d, 8.98 * echelle, 1, () => naissance + fleche);
  const milieu = (naissance - 0.06) / 2, crans = Math.round((milieu - 0.09) / 0.29);
  for (const s of [1, -1]) {
    const bord = s > 0 ? g : d;
    const x = bord + s * 0.91, mur = s > 0 ? appuis.gauche : appuis.droite;
    for (const f of [-1, 1]) {
      box(bord, milieu, f * 0.29, 0.46, naissance + 0.26, 0.14, 'iron', fer);
      for (let i = 0; i < crans; i++) box(bord + s * 0.19, milieu + 0.29 + i * 0.29, f * 0.29, 0.28, 0.13, 0.15, 'iron', acier);
      const z = f * 0.72;
      box(x, 1.15, z, 0.29, 3.08, 0.27, 'oak', chene);
      rod([bord, 0.31, z], [x, 2.43, z], 0.21, 0.22, chene, 'oak');
      const appui = mur(z), bout = x + s * 0.32;
      box((appui + bout) / 2, 0.14, z, Math.abs(bout - appui), 0.38, 0.32, 'oak', 0x55412f);
      rod([appui, -1.02, z], [x, 0.14, z], 0.23, 0.23, chene, 'oak');
      for (const h of [0.65, 3.8, 6.95, 9.55]) {
        const ancrage = mur(f * 0.29);
        box((ancrage + bord) / 2, h * echelle, f * 0.29, Math.abs(bord - ancrage), 0.22, 0.19, 'iron', acier);
      }
      hoop(x, 2.45, f * 0.93, 0.61, acier, 0.077);
      for (let i = 0; i < 4; i++) {
        const u = Math.cos(i * Math.PI / 4) * 0.6, v = Math.sin(i * Math.PI / 4) * 0.6;
        rod([x - u, 2.45 - v, f * 0.93], [x + u, 2.45 + v, f * 0.93], 0.08, 0.09, fer, 'iron');
      }
    }
    rod([x, 2.45, -1.08], [x, 2.45, 1.08], 0.22, 0.22, fer, 'iron');
    for (let i = 0; i < 10; i++) {
      const u = x + 0.31 * Math.cos(i * Math.PI / 5), v = 2.45 + 0.31 * Math.sin(i * Math.PI / 5);
      rod([u, v, -0.57], [u, v, 0.57], 0.21, 0.21, chene, 'oak');
    }
    for (const z of [-0.48, 0.48]) hoop(x, 2.45, z, 0.425, fer, 0.061);
    commande(a, appuis, baies, s, x);
  }
  chaine(a, g + 0.91, d - 0.91, 0);
}

/** L'ouvrage auquel se rattache la travée qui part d'une tour. */
export const traveeDe = (tour: string) => `travee-${tour}`;

export function poserArchesFluviales(atelier: AtelierDeBati, ronde: Pick<PlanDeRonde, 'travees' | 'baies'>) {
  const courtines: { x: number; y: number }[][] = [];
  for (const travee of ronde.travees) {
    atelier.rattacher(traveeDe(travee.emprise), null, 'masse');
    atelier.base(travee.centre.x, travee.centre.z, travee.angle);
    maconnerie(atelier, travee);
    if (travee.type === 'chenal') herse(atelier, travee, ronde.baies);
    if (travee.type === 'courtine' || travee.type === 'passage') {
      const zs = [-2, ...travee.coupes.filter((z) => Math.abs(z) < 2), 2];
      const pied = (bord: (z: number) => number) => (z: number) => {
        const [x, , y] = atelier.pt(bord(z), 0, z);
        return { x, y };
      };
      const retour = zs.slice().reverse();
      if (travee.type === 'passage') {
        courtines.push([...zs.map(pied(() => travee.l)), ...retour.map(pied(travee.gauche))],
          [...zs.map(pied(travee.droite)), ...retour.map(pied(() => travee.r))]);
        for (const { x, z, u, v, longueur } of battantsDuPassage(travee)) courtines.push([[0, -1], [longueur, -1], [longueur, 1], [0, 1]].map(([d, n]) => {
          const [X, , y] = atelier.pt(x + u * d - n * v * BATTANT.epaisseurM / 2, 0, z + v * d + n * u * BATTANT.epaisseurM / 2);
          return { x: X, y };
        }));
        const { rayonM: q, axeM } = TOURELLE;
        if (porteUneBreteche(travee)) for (const x of axesDesTourelles(travee)) for (const s of [-1, 1])
          courtines.push([[-q, -q], [q, -q], [q, q], [-q, q]].map(([u, v]) => { const [X, , y] = atelier.pt(x + u, 0, s * axeM + v); return { x: X, y }; }));
      } else courtines.push([...zs.map(pied(travee.droite)), ...retour.map(pied(travee.gauche))]);
      const s = travee.faceDesChamps?.cote === 'droite' ? 1 : -1, { largeurM, saillieM } = EPERON;
      for (const x of eperonsDe(travee)) courtines.push([[-0.5, 2], [0.5, 2], [0.5, 2 + saillieM], [-0.5, 2 + saillieM]].map(([u, v]) => { const [X, , y] = atelier.pt(x + u * largeurM, 0, s * v); return { x: X, y }; }));
    }
  }
  return courtines;
}
