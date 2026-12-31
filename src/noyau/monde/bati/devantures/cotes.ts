/** Le corps par côté de `dressLanes` au niveau proche : rive, travées, garnitures et pans de bois. */
import type { Emprise } from '../../scene';
import { encombrementDHabillage, estHabillageDeMur } from '../../../../data/schemas/grammaire/encombrementDesAjouts';
import { baiesDeTaudis } from '../baiesDeTaudis';
import { delabrer } from '../delabrement';
import { poserLesAppuis } from '../encorbellement';
import { patine } from '../atelier';
import { appareilDe, couleur, lotDe, N, type Plan, W } from '../lot';
import { profilVuDehors, type Onglet } from '../menuiserie';
import { maconnerieNaine } from '../pierreNaine';
import { auCote, poserLesAjouts } from './ajouts';
import type { PosteDesDevantures, SceneDuReleve } from './poste';
import { streetFront } from './rue';
import { awning } from './toiles';

function ongletsDeRive(anneau: Plan[], aveugles: Set<number>): Onglet[] {
  const n = anneau.length;
  const angles = anneau.map(([x, z], i) => {
    const precedent = (i + n - 1) % n;
    if (aveugles.has(precedent) || aveugles.has(i)) return 0;
    const [a, b] = anneau[precedent], [c, d] = anneau[(i + 1) % n];
    const ux = x - a, uz = z - b, vx = c - x, vz = d - z;
    return Math.tan(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz) / 2);
  });
  // Aux rentrants, les deux coupes d'un côté doivent rester dans le même ordre au bord du débord.
  const profondeurs = anneau.map(([x, z], i) => {
    const j = (i + 1) % n, [X, Z] = anneau[j];
    const rentrant = Math.max(0, -angles[i], -angles[j]);
    return rentrant ? Math.min(0.32, 0.42 * Math.hypot(X - x, Z - z) / rentrant) : 0.32;
  });
  return angles.map((angle, i) => {
    const precedent = (i + n - 1) % n;
    const profondeur = Math.min(profondeurs[precedent], profondeurs[i], 0.56 / Math.max(1, Math.abs(angle)));
    return { profondeur, avance: profondeur * angle, bout: aveugles.has(precedent) || aveugles.has(i) };
  });
}

/** Les travées d'un mur long de `l`, et l'abscisse de sa porte d'office. */
const traveesDe = (l: number, serrees: boolean) => {
  const count = Math.max(1, Math.round(l / 8.6)), span = l / count, bays = Math.max(1, Math.round(span / (serrees ? 2.87 : 3.67)));
  return { count, span, bays, doorX: l / 2 - (span * (Math.floor(bays / 2) + 0.5)) / bays };
};
/** La porte d'office d'une maison naine, puis des autres : sa largeur et sa hauteur (m). */
const PORTE_NAINE = [2.08, 2.285] as const, PORTE_D_OFFICE = [1.68, 2.795] as const;

/** Ce que le cadre d'une croisée prend autour de sa baie (m). */
const CADRE_DE_BAIE_M = 0.08;
/** Les baies que le mur du côté `cote` de `emprise`, la dernière bâtie de l'atelier, vient de recevoir, au repère de ce côté. */
function baiesDuCote(atelier: PosteDesDevantures['atelier'], emprise: string, cote: number) {
  const { pieces } = atelier, [x, , z] = atelier.pt(0, 0, 0), [X, , Z] = atelier.pt(1, 0, 0), baies: { x: number; demi: number; bas: number; haut: number }[] = [];
  for (let i = pieces.length - 1; i >= 0 && pieces[i].emprise === emprise; i--) if (pieces[i].cote === cote) for (const { mat, pts } of pieces[i].faces) {
    if (mat !== 'baie') continue;
    const us = pts.map((q) => (q[0] - x) * (X - x) + (q[2] - z) * (Z - z)), ys = pts.map((q) => q[1]), g = Math.min(...us), d = Math.max(...us);
    baies.push({ x: (g + d) / 2, demi: (d - g) / 2, bas: Math.min(...ys), haut: Math.max(...ys) });
  }
  return baies;
}

export function dressLanes(poste: PosteDesDevantures, emprise: Emprise, scene: SceneDuReleve, entreeTracee: boolean) {
  const { atelier, menuiserie } = poste;
  const { box, panel } = atelier;
  const { maison, repere, ring, niveaux, color, comble } = lotDe(emprise, scene);
  const annexe = maison.aile || maison.gabarit;
  if (annexe && !niveaux && !emprise.ajouts?.some((p) => p.type === 'portail' || p.type === 'enseigneSuspendue')) return;
  const { x: X, z: Z } = repere;
  const { genre: type, floors, h, style: st } = maison;
  const seed = emprise.graine, enduit = couleur(maison.enduit);
  const aveugles = new Set(emprise.cotesAveugles), sansAuvent = new Set(emprise.sansAuvent);
  const etroite = new Set(emprise.devantsLibres?.etroite), baie = new Set(emprise.devantsLibres?.baie);
  const enRue = type === 'artisan' || type === 'marchand' || type === 'place';
  const militaire = type === 'roc' || type === 'bastion';
  const onglets = maison.toit && maison.fenetresManuelles && !militaire && !annexe ? ongletsDeRive(ring, aveugles) : undefined;
  for (let j = 0; j < ring.length; j++) {
    const [u, v] = ring[j], [U, V] = ring[(j + 1) % ring.length];
    const len = Math.hypot(U - u, V - v);
    const ajouts = (emprise.ajouts ?? []).filter((ajout) => ajout.cote === j);
    poste.grilles = ajouts.flatMap((a) => (a.type === 'applique' && a.modele === 'barreaux' ? [a] : []));
    const court = len < 1.53 && !ajouts.length;
    if (aveugles.has(j) || (court && !onglets)) continue;
    atelier.rattacher(emprise.id, j, 'habillage');
    const placer = (anneau: Plan[]) => auCote(atelier, repere, anneau, j);
    const ancrer = niveaux ? (y: number, niveau?: number) =>
      placer((niveau === undefined ? niveaux.find((n) => y >= n.bas && y < n.haut) : niveaux[niveau])?.anneau ?? ring) : undefined;
    placer(ring);
    const nain = type === 'dawi' && !annexe && len >= 1.53 && !maison.delabrement ? maconnerieNaine(atelier) : undefined;
    nain?.frise(len, h, couleur(maison.pierre));
    const pris = nain ? ajouts.filter(estHabillageDeMur).map((p) => ({ x: p.x, ...encombrementDHabillage(p, maison) })) : [];
    const compose = ajouts.some((ajout) => ajout.type === 'porteDeFacade' || ajout.type === 'portail' || ajout.type === 'partiesDuChantier');
    if (nain) {
      const l = niveaux ? placer(niveaux[0].anneau) : len, office = !compose && !entreeTracee && l > 3.1 && floors > 1;
      nain.pied(l, office ? [...pris, { x: traveesDe(l, true).doorX, demi: PORTE_NAINE[0] / 2 + 0.18, bas: 0, haut: PORTE_NAINE[1] }] : pris, couleur(maison.pierre), seed + j);
      placer(ring);
    }
    if (nain && len > 3.4 && !niveaux && !maison.gabarit) {
      const haut = Math.min(h - 1, maison.story * 0.92);
      for (const s of [-1, 1] as const) if (!pris.some((p) => p.bas < haut + 0.4 && s * p.x + p.demi > len / 2 - 1)) nain.contrefort(len, s, haut, couleur(maison.pierre), seed + j);
    }
    const couvert = nain?.couvreMur(profilVuDehors(len, comble.profil([u, v], [U, V])), couleur(maison.pierre)) ?? false;
    if (onglets && couvert) {
      if (court) continue;
    } else if (onglets) {
      menuiserie.verge(len, comble.profil([u, v], [U, V]), h, color, enduit, seed, {
        debut: onglets[j], fin: onglets[(j + 1) % ring.length], planches: maison.couverture === 'planchesARecouvrement',
      });
      if (court) continue;
    }
    if (annexe && !niveaux) {
      poserLesAjouts(poste, ajouts.filter((p) => p.type === 'portail' || p.type === 'enseigneSuspendue'), h, maison);
      continue;
    }
    poserLesAjouts(poste, ajouts, h, maison, ancrer);
    if (annexe) continue;
    if (maison.delabrement) for (let f = 0; f < floors; f++) {
      const mur = niveaux?.[f].mur?.ossatureBois ?? maison.ossatureBois, planches = mur === 'worn', pied = maison.soubassementM ?? (maison.ossatureBois ? 0.57 : 0.74);
      if ((!planches && mur !== 'mortar') || (!f && baie.has(j))) continue;
      const longueur = niveaux ? placer(niveaux[f].anneau) : len, travees = Math.max(1, Math.round(longueur / 5.3)), pas = longueur / travees, bas = f * maison.story;
      delabrer(atelier, maison, {
        degre: maison.delabrement, longueur, bas: Math.max(pied, bas) + 0.1, haut: f === floors - 1 ? h : bas + maison.story, enduit: !planches, teinte: couleur((niveaux?.[f].mur ?? maison).enduit), ajouts, graine: seed, cote: j,
        baies: !f && etroite.has(j) ? [{ x: 0, demi: 1.4, bas: 0, haut: maison.story }] : maison.sansFenetres || maison.fenetresManuelles ? []
          : type === 'taudis' ? baiesDeTaudis(maison, longueur, j, seed, ajouts).map((o) => ({ ...o, demi: o.demi + 0.35, bas: o.bas - 0.3, haut: o.haut + 0.35 }))
          : Array.from({ length: travees }, (_, k) => ({ x: longueur / 2 - (k + 0.5) * pas, demi: 0.85, bas: bas + 0.85, haut: bas + 2.4 })),
      });
    }
    if (niveaux) placer(ring);
    /** Le retrait du niveau `n` de ce côté, en son milieu. */
    const retrait = (n: number) => maison.retraitsDeNiveau?.reduce((somme, r) => r.niveau === n && r.cote === j ? somme + r.retraitM + (r.biaisM ?? 0) / 2 : somme, 0) ?? 0;
    if (maison.appuis) {
      const prises = [...baiesDuCote(atelier, emprise.id, j).map((b) => ({ ...b, demi: b.demi + CADRE_DE_BAIE_M, haut: b.haut + CADRE_DE_BAIE_M })),
        ...ajouts.filter(estHabillageDeMur).map((p) => { const { decalage = 0, ...e } = encombrementDHabillage(p, maison); return { ...e, x: p.x + decalage }; })];
      const pris = (x: number, demi: number, bas: number, haut: number) => prises.some((p) => Math.abs(p.x - x) < p.demi + demi && p.bas < haut && p.haut > bas);
      for (let f = 1; f < floors; f++) {
        poserLesAppuis(atelier, maison.appuis, niveaux ? placer(niveaux[f - 1].anneau) : len, f * maison.story, retrait(f - 1) - retrait(f), pris, seed + 7 * j + f, maison.delabrement, appareilDe(type) ? patine(couleur(maison.pierre), 1.06) : undefined);
      }
    }
    if (niveaux) placer(ring);
    const toile = !ajouts.some((ajout) => ajout.type === 'auvent');
    const travees = () => {
      const count = Math.max(1, Math.round(len / 8.35)), span = len / count;
      for (let k = 0; k < count; k++)
        menuiserie.bay(-len / 2 + span * (k + 0.5), span, story, floors, h, type, (Math.abs(Math.floor(X * 71 + Z * 547 + j * 113)) + k * 11) % 337, sansAuvent.has(j), toile, maison);
    };
    const story = niveaux ? maison.story : (h - 0.32) / floors;
    if (maison.ossatureBois) {
      if (!onglets && len > 2.74) menuiserie.verge(len, comble.profil([u, v], [U, V]), h, color, enduit, seed, maison.delabrement ? 0.62 : 0.46, maison.sansFenetres, true);
      if (compose || maison.sansFenetres) continue;
      if (baie.has(j)) travees();
      else if (etroite.has(j)) menuiserie.narrow(len, story, floors, h, seed + j, maison, !baie.size && j === Math.min(...etroite));
      continue;
    }
    // G1 : un côté composé ne garde que sa rive ; G1' : un côté à `auvent` n'a pas d'autre auvent (§ 3.5)
    const O = 0x8a674e;
    if (len <= 4.5 && floors > 1 && enRue) {
      if (etroite.has(j) && !compose && !maison.sansFenetres) menuiserie.narrow(len, story, floors, h, seed + j, maison);
      continue;
    }
    if (len < 2.74) continue;
    if (!onglets && !couvert && !maison.couronne && len > (militaire ? 2.74 : 3.1)) menuiserie.verge(len, comble.profil([u, v], [U, V]), h, color, enduit, seed,
      militaire ? 0.46 : 0.823, maison.sansFenetres || maison.fenetresManuelles, militaire, maison.fenetres);
    if (compose || maison.parement) continue;
    if (len > 4.5 && floors > 1 && enRue && baie.has(j) && !maison.sansFenetres) {
      travees();
      continue;
    }
    const longueur = (f: number) => niveaux ? placer(niveaux[f].anneau) : len;
    if (floors > 1 && !maison.sansFenetres) {
      streetFront(atelier, type, longueur(type === 'artisan' || type === 'dawi' ? 0 : 1), story, h, Math.abs(Math.floor(X + Z + j)),
        type === 'dawi' && retrait(1) > retrait(0));
    }
    const montants = (poser: (longueur: number, y: number, hauteur: number) => void) => {
      if (!niveaux) return poser(len, h / 2, h);
      for (const { anneau, bas, haut } of niveaux) poser(placer(anneau), (bas + haut) / 2, haut - bas);
    };
    if (militaire || type === 'villas' || type === 'dawi') {
      const villa = type === 'villas', dwarf = type === 'dawi', tint = villa ? 0xebd4b0 : dwarf ? 0x888684 : couleur(maison.pierre);
      const appareil = villa ? 'ashlar' : 'stone', moulure = 'ashlar';
      if (!nain) box(0, 0.27, 0, longueur(0) + 0.13, 0.53, 0.42, appareil, tint);
      if (!nain) box(0, h - 0.19, 0.0225, longueur(floors - 1) + 0.32, 0.37, 0.525, moulure, tint);
      montants((l, y, hauteur) => box(l / 2, y, 0.016, 0.41, hauteur, 0.47, appareil, tint));
      for (let f = 1; f < floors; f++) box(0, story * f, 0.087, longueur(f) + 0.21, 0.184, 0.31, moulure, tint);
      const pied = longueur(0);
      if (!entreeTracee && pied > 3.1 && floors > 1) {
        const { doorX } = traveesDe(pied, villa || dwarf);
        const debut = atelier.pieces.length;
        const [largeur, hauteur] = dwarf ? PORTE_NAINE : PORTE_D_OFFICE;
        for (const s of [-1, 1]) box(doorX + s * (largeur / 2 + 0.09), hauteur / 2, 0.107, 0.18, hauteur, 0.29, moulure, tint);
        box(doorX, hauteur + 0.115, 0.132, dwarf ? 2.63 : 2.31, 0.23, 0.46, appareil, tint);
        if (dwarf) {
          box(doorX, 2.905, 0.315, 0.82, 0.83, 0.31, 'stone', 0x726150);
          panel('docks', 0xf3c278, doorX, 2.53, 0.49, 0.73, 0.75, 0.49, 0.49, 0.505, 0.505);
        }
        atelier.marquerSeuil(doorX, 0, largeur, hauteur, debut, { maconnerie: true });
      }
      continue;
    }
    const slum = type === 'taudis', warehouse = type === 'quais';
    montants((l, y, hauteur) => box(l * 0.5, y, 0.02, 0.168, hauteur, 0.19, 'oak', W));
    for (let f = 1; f < floors; f++) {
      const len = longueur(f);
      const y = f * story + (slum || warehouse ? 0 : 0.23);
      box(0, y, 0.048, len + 0.14, 0.19, 0.3, 'oak', W);
      if (slum && len > 4 && f % 2 === 1) {
        const width = Math.min(len - 0.15, 5.63);
        box(0, y, 0.46, width, 0.17, 0.99, 'oak', O);
        box(0, y + 0.87, 0.91, width, 0.11, 0.14, 'oak', W);
        for (let k = -3; k <= 3; k++) box((width * k) / 6, y + 0.43, 0.9, 0.09, 0.91, 0.103, 'oak', O);
      }
    }
    const pied = longueur(0);
    if (pied < 4.2 || floors === 1) continue;
    if (warehouse) {
      if (niveaux) placer(ring);
      box(0, h - 0.53, 0.76, 0.26, 0.31, 2.07, 'oak', W);
      box(0, h - 1.42, 1.65, 0.042, 1.72, 0.042, 'iron', N);
      if (niveaux) placer(niveaux[0].anneau);
      box(0, 1.63, 0.092, 2.79, 3.26, 0.24, 'oak', O);
      for (const b of [-1, 1]) box(0.66 * b, 1.6, 0.245, 1.24, 3.15, 0.11, 'oak', W);
      for (const b of [0.53, 2.84]) box(0, b, 0.332, 2.76, 0.154, 0.134, 'iron', N);
      continue;
    }
    if (slum) continue;
    if (toile && type === 'marchand' && pied > 6 && j % 2 === 0) awning(poste, -pied * 0.167, 2.94, 0.13, Math.min(4.5, pied * 0.49), st % 2 ? 0x4e6864 : 0x96402d, maison.auvents);
  }
}
