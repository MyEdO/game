/**
 * `merchantHouse` du POC d'Ubersreik (`city.js`), porté sur l'emprise relevée (conception V2a-1 § 3.1, § 3.3) : versants du
 * comble (`comble.ts`), bandes, bandeaux et pignons, ses annexes `aile` (`ailes-etroites.js`) et `gabarit` (`volumes-etroits.js`). Les points
 * sont calculés au repère du relevé (`Scene.origineDuReleve`) ; la toiture est injectée.
 */
import type { Emprise, Scene } from '../scene';
import earcut from 'earcut';
import { encombrementDePorte } from '../../../data/schemas/grammaire/encombrementDesAjouts';
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { hash32, seedStream } from '../../../lib/hash';
import { contourRecule } from '../../../geometry/contour';
import { appliquer, type OpDAngle } from './angles';
import { baiesDeTaudis, panneauxDeTaudis, type BaieDeTaudis } from './baiesDeTaudis';
import { atelierDeBati, type AtelierDeBati, parer, patine, type PointDeBati } from './atelier';
import { enTerrasse, type MaisonMarchande } from './comble';
import { couvrirDePlanches } from './couverture';
import { couvrirDeBardeaux } from './tuilesBranlantes';
import { ornerLeFaitage } from './garnitures';
import { girouette } from './girouette';
import { couronner, piedDeFleche, taluter } from './couronnes';
import { piedEnRuine } from './piedEnRuine';
import { rapiecer } from './toitRapiece';
import { appareilDe, couleur, F, lotDe, type NiveauDeFacade, type Plan, W } from './lot';
import { baieDePignon, profilVuDehors } from './menuiserie';
import { poseDesPignons } from './pignonsEnRuine';
import { croisements, type Toiture } from './toiture';

/** Une baie du mur, en mètres depuis le début de son bord. */
interface BaieDuMur { g: number; d: number; bas: number; haut: number }
/** Ce que l'ossature monte entre deux poteaux : une croix de Saint-André à chaque panneau, ou des lisses et des écharpes d'angle. */
type MotifDOssature = 'croix' | 'colombage';

/** L'ossature apparente du mur entre `pied` et `h` : un poteau de part et d'autre de chaque ouverture, un panneau du `motif`
 *  entre deux poteaux et un sous chaque fenêtre ; les `baies` d'un étage cèdent à ses fenêtres posées. */
function ossatureApparente({ box, rod }: AtelierDeBati, { floors, story, style }: MaisonMarchande, motif: MotifDOssature, longueur: number, pied: number, h: number, ajouts: NonNullable<Emprise['ajouts']>, baies: readonly BaieDuMur[] = []) {
  const colombage = motif === 'colombage', bois = colombage ? [0x4a3728, 0x5a4230, 0x3f3026, 0x6a4c33][style % 4] : 0x4a3728;
  const ep = colombage ? 0.17 : 0.2, demi = ep / 2, pas = colombage ? 1.25 : 1.7;
  const posees = ajouts.flatMap((o) => {
    const [large, bas, haut] = o.type === 'fenetre' ? [o.w / 2 + 0.2, o.y - o.h / 2 - 0.2, o.y + o.h / 2 + 0.15]
      : o.type === 'porteDeFacade' ? [encombrementDePorte(o).demi, 0, encombrementDePorte(o).haut]
      : o.type === 'portail' ? [o.largeurM / 2 + 0.21, 0, o.hauteurM + 0.21]
      : o.type === 'enseignePeinte' ? [o.w / 2 + 0.1, o.y, o.y + o.h] : [0, 0, 0];
    return large ? [{ g: longueur / 2 - o.x - large, d: longueur / 2 - o.x + large, bas, haut, fenetre: o.type === 'fenetre' }] : [];
  });
  const lisse = (g: number, d: number, y: number) => { if (d - g > 0.02) box((g + d) / 2, y, 0, d - g, ep, ep * 0.9, 'oak', bois); };
  const croix = (g: number, d: number, bas: number, haut: number) => {
    if (d - g < 0.6 || haut - bas < 0.3) return;
    rod([g, bas, 0], [d, haut, 0], ep * 0.72, ep * 0.8, bois, 'oak');
    rod([g, haut, 0], [d, bas, 0], ep * 0.72, ep * 0.8, bois, 'oak');
  };
  for (let f = 0; f < floors; f++) {
    const bas = Math.max(pied, f * story), haut = f === floors - 1 ? h : Math.min(h, (f + 1) * story);
    if (haut - bas < 0.6) continue;
    const deLEtage = posees.filter((o) => o.haut > bas + ep && o.bas < haut - ep);
    const ouvertures = [...deLEtage, ...(deLEtage.some((o) => o.fenetre) ? [] : baies.filter((o) => o.bas >= bas && o.bas < haut && !deLEtage.some((p) => p.g < o.d && p.d > o.g)))].sort((a, b) => a.g - b.g);
    const poteau = (u: number) => box(u, (bas + haut) / 2, 0, ep, haut - bas, ep, 'oak', bois);
    const libre = (g: number, d: number) => {
      const n = Math.max(1, Math.round((d - g) / pas)), l = (d - g) / n, milieu = bas + (haut - bas) * 0.5;
      for (let k = 0; k < n; k++) {
        const a = g + k * l + demi, b = g + (k + 1) * l - demi;
        if (k) poteau(g + k * l);
        if (!colombage) croix(a, b, bas + ep, haut - ep);
        else if (b - a > 0.5 && a < 0.2) rod([a - demi, bas + ep, 0], [b, haut - ep, 0], ep * 0.8, ep * 0.8, bois, 'oak');
        else if (b - a > 0.5 && longueur - b < 0.2) rod([a, haut - ep, 0], [b + demi, bas + ep, 0], ep * 0.8, ep * 0.8, bois, 'oak');
        else if (b > a) lisse(a, b, milieu);
      }
    };
    const seuils: Plan[] = [];
    let u = 0;
    poteau(0);
    for (const o of ouvertures) {
      const g = Math.max(u, o.g), d = Math.min(longueur, o.d);
      if (d <= g) continue;
      if (g - u > ep) libre(u, g);
      if (g > demi) poteau(g);
      if (d < longueur - demi) poteau(d);
      if (!colombage || style % 2) croix(g + demi, d - demi, bas + ep, Math.min(o.bas, haut));
      else if (o.bas > bas + 2 * ep) lisse(g + demi, d - demi, o.bas - demi);
      if (o.bas <= bas + ep) seuils.push([g, d]);
      u = d;
    }
    if (longueur - u > ep) libre(u, longueur);
    let debut = 0;
    for (const [g, d] of [...seuils, [longueur, longueur]]) {
      lisse(debut, g, bas + demi);
      debut = d;
    }
    lisse(0, longueur, haut - demi);
  }
}

/** warehouses.js — au repère du bord, depuis son premier sommet. */
export function panDeBois(atelier: AtelierDeBati, maison: MaisonMarchande, longueur: number, dedans: boolean, ajouts: Emprise['ajouts'] = [], tranche?: Pick<NiveauDeFacade, 'bas' | 'haut' | 'mur'>, baies: readonly BaieDeTaudis[] = []) {
  const { soubassementM, appareil } = maison, { ossatureBois, enduit } = tranche?.mur ?? maison;
  const bas = tranche?.bas ?? 0, h = tranche?.haut ?? maison.h;
  if (!ossatureBois) return;
  const { panel, box } = atelier;
  // Dans un taudis, l'enduit et ses manques descendent jusqu'au plancher.
  const nu = dedans && !!maison.delabrement;
  const socle = nu ? bas : Math.max(bas, Math.min(h, soubassementM ?? 0.57)), pied = nu ? bas : Math.max(bas, soubassementM ?? 0);
  if (socle > bas) panel(soubassementM === undefined ? 'brick' : appareil ?? 'fieldstone', couleur(maison.pierre), longueur / 2, bas, 0, longueur, socle - bas, longueur / 2, (socle - bas) / 2);
  if (socle > bas && soubassementM !== undefined && maison.delabrement && !dedans) piedEnRuine(atelier, longueur, bas, socle, couleur(maison.pierre), maison.delabrement);
  if (appareil && !dedans && pied > bas && pied < h) box(longueur / 2, pied - 0.13, 0.03, longueur + 0.1, 0.2, 0.2, 'ashlar', patine(couleur(maison.pierre), 1.06));
  if (pied >= h) return;
  if (socle < h) panel(ossatureBois === 'mortar' ? 'torchis' : ossatureBois, couleur(enduit), longueur / 2, socle, 0, longueur, h - socle, longueur / 2.48, (h - socle) / 2.48);
  if (maison.motifDOssature && !dedans) {
    ossatureApparente(atelier, maison, 'croix', longueur, socle, h, ajouts.filter((a) => !tranche || !('y' in a) || (a.y >= bas && a.y < h)));
    return;
  }
  const montant = dedans ? 0.11 : 0.22, profondeur = dedans ? 0.085 : 0.17;
  const ruine = maison.delabrement, de = seedStream(hash32('pans', Math.round(100 * longueur), Math.round(100 * bas), maison.enduit)), travees = ruine && !dedans ? panneauxDeTaudis(longueur) : Math.max(1, Math.round(longueur / 2.5));
  const reserves: Plan[] = [];
  for (const ajout of ajouts) {
    if (tranche && 'y' in ajout && (ajout.y < bas || ajout.y >= h)) continue;
    if (ajout.type === 'portail' && ajout.hauteurM + 0.21 <= pied) continue;
    if (ajout.type === 'porteDeFacade' && encombrementDePorte(ajout).haut <= pied) continue;
    if (soubassementM !== undefined && ajout.type === 'enseignePeinte' && ajout.y + ajout.h <= pied) continue;
    const demi = ajout.type === 'portail' ? ajout.largeurM / 2 + 0.21 : ajout.type === 'porteDeFacade' ? encombrementDePorte(ajout).demi
      : ajout.type === 'enseignePeinte' ? ajout.w / 2 + 0.095 : 0;
    if (demi) reserves.push([longueur / 2 - ajout.x - demi, longueur / 2 - ajout.x + demi]);
  }
  reserves.sort(([a], [b]) => a - b);
  for (let k = 0; k < travees; k++) {
    const u = longueur * k / travees;
    if (k && reserves.some(([g, d]) => u > g - montant / 2 && u < d + montant / 2)) continue;
    if (ruine) atelier.rod([u + (k ? 0.13 * (de() - 0.5) : 0), pied, 0], [u + (k ? 0.13 * (de() - 0.5) : 0), h, 0], montant * (0.75 + 0.3 * de()), montant * (0.9 + 0.3 * de()), patine(0x795335, 0.65 + 0.5 * de()), 'oak');
    else box(u, (pied + h) / 2, 0, montant, h - pied, montant, 'oak', 0x795335);
  }
  // Les écharpes d'une vieille maison, posées comme elles venaient.
  if (ruine && !dedans) for (let y = pied; y < h - 1.2; y = maison.story * (Math.floor(y / maison.story + 1e-6) + 1)) {
    const haut = Math.min(h, y + maison.story) - 0.1;
    for (let k = 0; k < travees; k++) {
      const [u, v] = [k, k + 1].map((i) => (longueur * i) / travees), sens = de() < 0.5;
      if (de() > 0.42 || reserves.some(([g, d]) => v > g && u < d) || baies.some((o) => o.bas < haut && o.haut > y && longueur / 2 - o.x > u && longueur / 2 - o.x < v)) continue;
      const pas = 0.35 * de() * (haut - y);
      atelier.rod([sens ? u : v, y + pas, 0.01], [sens ? v : u, haut, 0.01], 0.13 + 0.06 * de(), 0.17, patine(0x6a4a32, 0.65 + 0.5 * de()), 'oak');
    }
  }
  const lisse = (g: number, d: number, y: number, ep: number) => {
    if (d - g <= 0.02 || y <= pied + ep / 2) return;
    if (ruine) for (let u = g; u < d - 0.02;) {
      const U = d - u < 3.4 ? d : u + 1.6 + 1.4 * de(), pente = 0.05 * (de() - 0.5);
      atelier.rod([u, y - pente, 0], [U, y + pente, 0], ep * (0.72 + 0.4 * de()), profondeur * (0.8 + 0.5 * de()), patine(0x5a4534, 0.6 + 0.6 * de()), 'oak');
      u = U;
    }
    else box((g + d) / 2, y, 0, d - g, ep, profondeur, 'oak', 0x4a3728);
  };
  const marge = montant * 0.4;
  const lisses = soubassementM === undefined ? [0.72, h - 0.44] : [];
  if (soubassementM !== undefined) {
    if (!nu && h - pied >= 0.35) lisses.push(pied + 0.1);
    if (h - pied >= 0.71) lisses.push(h - 0.44);
  }
  for (const y of lisses) {
    if (y + 0.09 >= h) continue;
    let debut = marge;
    for (const [g, d] of reserves) {
      lisse(debut, Math.min(g, longueur - marge), y, 0.163);
      debut = Math.max(debut, d);
    }
    lisse(debut, longueur - marge, y, 0.163);
  }
  lisse(marge, longueur - marge, h - 0.08, 0.15);
}

/** Le soubassement de pierre d'une maison enduite (m). */
const SOCLE_M = 0.63;
/** Ce que l'ossature laisse de part et d'autre d'une baie, son appui compris (m). */
const RESERVE_DE_BAIE_M = 0.26;
/** Les baies d'une travée large de `span` : une vitrine au rez, trois croisées par étage. */
function baiesDeLaTravee({ floors, story, h }: MaisonMarchande, span: number): BaieDuMur[] {
  const vitrine = { milieu: 0.682, large: 0.296, bas: 0.433 * (story + 0.23), haut: 0.845 * (story + 0.23) };
  return [vitrine, ...Array.from({ length: floors - 1 }, (_, k) => {
    const pied = (k + 1) * story + 0.23, monte = (k + 2 === floors ? h : (k + 2) * story + 0.23) - pied, axe = k % 2 ? 0.615 : 0.709;
    return [0.249, 0.526, 0.804].map((milieu) => ({ milieu, large: 0.1164, bas: pied + (axe - 0.2265) * monte, haut: pied + (axe + 0.2265) * monte }));
  }).flat()].map(({ milieu, large, bas, haut }) => ({ g: (milieu - large / 2) * span, d: (milieu + large / 2) * span, bas, haut }));
}

export function merchantHouse(emprise: Emprise, scene: Pick<Scene, 'metresPerTile' | 'origineDuReleve'>, brut: AtelierDeBati, toiture: Pick<Toiture, 'crest' | 'flue' | 'finishRoof'>, entreeTracee: boolean): void {
  const { maison, repere, ring, niveaux, color, comble } = lotDe(emprise, scene), atelier = parer(brut, maison.parement);
  const i = emprise.graine;
  const { x, z, a } = repere;
  const { genre, floors, story, h, rise, aile, gabarit } = maison;
  const military = genre === 'roc' || genre === 'bastion', dwarf = genre === 'dawi', villa = genre === 'villas',
    hovel = genre === 'taudis', store = genre === 'quais';
  const appareil = appareilDe(genre);
  const small = floors === 1;
  const plaster = couleur(maison.enduit), rock = couleur(maison.pierre);
  // sur les murs et les pignons ; les lucarnes de `finishRoof` ne suivent que `sansFenetres`
  const fenetresGenerees = !maison.sansFenetres && !maison.fenetresManuelles;
  const aveugles = new Set(emprise.cotesAveugles);
  const portes = emprise.ajouts?.filter((p) => p.type === 'porteDeFacade' || p.type === 'portail') ?? [];
  const { face, box } = atelier;

  atelier.base(x, z, a);
  atelier.rattacher(emprise.id, null, 'masse');
  const lignes = comble.lignes();
  const faitages = maison.visExterieure ? [] : toiture.crest(x, z, a, lignes, color, maison.couverture, maison.delabrement && { degre: maison.delabrement, hauteur: comble.hauteur });
  if (maison.faitage) ornerLeFaitage(atelier, maison.faitage, faitages, i);
  if (maison.girouette) girouette(atelier, faitages, maison.girouette, a);

  // versants : triangles du contour par earcut, comme `ShapeUtils.triangulateShape` de three r180, coupés par le comble
  const indices: number[] = earcut(ring.flat());
  const tris = Array.from({ length: indices.length / 3 }, (_, k) => indices.slice(3 * k, 3 * k + 3));

  // Un angle arrondi ou une tour est une suite de pans étroits : le fil de la matière court de l'un à l'autre.
  const depart = (anneau: readonly Plan[], k: number) => {
    let l = 0;
    for (let i = 0; i < k; i++) l += Math.hypot(anneau[i + 1][0] - anneau[i][0], anneau[i + 1][1] - anneau[i][1]);
    return l;
  };
  if (maison.visExterieure) {
    for (let j = 0; j < ring.length; j++) {
      const [u, v] = ring[j], [U, V] = ring[(j + 1) % ring.length];
      const longueur = Math.hypot(U - u, V - v);
      atelier.rattacher(emprise.id, j, 'masse');
      for (const [bas, haut] of [[0, story], [story, h]]) {
        face('stone', rock, [[u, bas, v], [U, bas, V], [U, haut, V], [u, haut, v]], longueur / 3, (haut - bas) / 3, depart(ring, j) / 3 % 1);
      }
    }
    atelier.rattacher(emprise.id, null, 'masse', true);
    const k = maison.visExterieure.rapportSommet;
    for (const { pts, uv } of comble.versants(tris))
      face('stone', color, pts.map(([u, y, v]): PointDeBati => [u * k, y, v * k]), 1, 1, 0, 0, uv);
    return;
  }

  type Point = { p: Plan; y: number };
  // UV planaires du pignon : u le long du côté depuis son début `o`, v au-dessus de `h` ; `u`, `v` de `face`, ceux de
  // `city.js`, orientent le fil du bois
  const panneau = (o: Plan, { p: [u, v], y: y0 }: Point, { p: [U, V], y: y1 }: Point, mat: string, c: number) => {
    const s0 = Math.hypot(u - o[0], v - o[1]) / 3.6, s1 = Math.hypot(U - o[0], V - o[1]) / 3.6;
    face(mat, c,
      [[u, h, v], [U, h, V], [U, y1, V], [u, y0, v]], Math.hypot(U - u, V - v) / 3.6, rise / 3.7, 0, 0, [[s0, 0], [s1, 0], [s1, (y1 - h) / 3.7], [s0, (y0 - h) / 3.7]]);
  };
  const sided = (o: Plan, debut: Point, fin: Point, thick: number, c: number) => {
    const { p: [u, v], y: y0 } = debut, { p: [U, V], y: y1 } = fin;
    panneau(o, debut, fin, appareil ?? (hovel || store ? 'oak' : 'lime'), appareil ? rock : hovel || store ? 0x947357 : c);
    face('oak', W, [[u, y0 - thick, v], [U, y1 - thick, V], [U, y1 + 0.067, V], [u, y0 + 0.067, v]], Math.hypot(U - u, V - v) / 2, 0.12);
  };
  const boutsDeFaitage = lignes.filter((l) => l.sorte === 'faitage').flatMap((l) => [l.a, l.b]);
  const enRuine = maison.delabrement, planches = enRuine && poseDesPignons(atelier).bardage;
  function charpente(p: Plan, profil: Point[], dedans: boolean) {
    const faceZ = dedans ? 0.051 : -0.084;
    const ep = dedans ? 0.092 : 0.135;
    const { rod } = atelier, de = seedStream(hash32('charpente', i, Math.round(20 * (p[0] + p[1])))), vieux = (c: number) => (enRuine ? patine(c, 0.65 + 0.4 * de()) : c), tors = () => (enRuine ? 0.09 * (de() - 0.5) : 0);
    for (let j = 1; j < profil.length; j++) {
      const gauche = profil[j - 1], droite = profil[j];
      const [u, v] = gauche.p, [U, V] = droite.p;
      const longueur = Math.hypot(U - u, V - v);
      if (longueur < 1e-6 || Math.max(gauche.y, droite.y) <= h) continue;
      atelier.base(x, z, a);
      if (!enRuine) panneau(p, gauche, droite, 'oak', 0x947357);
      else if (dedans) panneau(p, gauche, droite, 'worn', 0x6b5a48);
      const [cx, , cz] = atelier.pt(u, 0, v);
      atelier.base(cx, cz, a + Math.atan2(V - v, U - u));
      const retombee = dedans ? 0.145 : 0.09;
      rod([0, gauche.y - retombee, faceZ], [longueur, droite.y - retombee, faceZ], ep, ep, vieux(0x4a3728), 'oak');
      const montee = droite.y > gauche.y;
      const haut = Math.max(gauche.y, droite.y) - h;
      if (haut < 0.55 || longueur < 0.45) continue;
      const baie = !dedans && enRuine && fenetresGenerees && montee && j < profil.length - 1 ? baieDePignon(profil, j, h) : undefined;
      if (montee) for (const [bas, tete] of baie ? [[h, baie.bas - 0.12], [baie.bas + baie.hauteur + 0.12, h + haut - retombee]] : [[h, h + haut - retombee]])
        if (tete - bas > 0.1) box(longueur, (bas + tete) / 2, faceZ, ep * 1.24, tete - bas, ep * 1.16, 'oak', vieux(0x543726));
      if (Math.abs(gauche.y - droite.y) > 0.35)
        rod([montee ? 0.18 : longueur - 0.18, h + 0.02, faceZ],
          [montee ? longueur : 0, h + haut * 0.68 + tors(), faceZ], ep * 0.94, ep * 0.92, enRuine ? vieux(0x5d4a3a) : 0xa27b4f, 'oak');
    }
    atelier.base(x, z, a);
  }

  function facade(k: number, tranche?: NiveauDeFacade) {
    const anneau = tranche?.anneau ?? ring;
    const [u, v] = anneau[k], [U, V] = anneau[(k + 1) % anneau.length];
    const len = Math.hypot(U - u, V - v);
    if (len < 0.05) return;
    const aveugle = aveugles.has(k);
    const seuils = portes.filter((p) => p.cote === k);
    const portail = seuils.some((p) => p.type === 'portail');
    const { ossatureBois } = tranche?.mur ?? maison;
    const devanture = ossatureBois && !seuils.length && [emprise.devantsLibres?.baie, emprise.devantsLibres?.etroite].some((rangs) => rangs?.includes(k));
    const misere = hovel && maison.delabrement && fenetresGenerees && !aveugle && !aile && !gabarit ? baiesDeTaudis(maison, len, k, i, emprise.ajouts ?? []).filter((o) =>
      (!tranche || (o.bas >= tranche.bas && o.bas < tranche.haut)) && (o.etage || !(devanture || (!portes.length && Math.abs(o.x) < o.demi + 1)))) : undefined;
    if (ossatureBois) {
      const [cx, , cz] = atelier.pt(u, 0, v);
      atelier.base(cx, cz, a + Math.atan2(V - v, U - u));
      panDeBois(atelier, maison, len, false, emprise.ajouts?.filter((p) => p.cote === k), tranche, misere);
      atelier.base(x, z, a);
    }
    const count = Math.max(1, Math.round(len / (hovel ? 5.3 : store ? 7.2 : 8.6))), span = len / count;
    const debut = depart(anneau, k);
    for (let j = 0; j < count; j++) {
      const point = (t: number, yy: number, off: number): PointDeBati => [
        u + ((U - u) * (j + t)) / count + ((V - v) * off) / len,
        yy,
        v + ((V - v) * (j + t)) / count - ((U - u) * off) / len,
      ];
      const strip = (mat: string, c: number, b: number, t: number, L: number, R: number, off: number, ...uv: [u?: number, v?: number, s?: number, t?: number]) => {
        if (ossatureBois && off === 0 && mat !== 'baie') return;
        if (uv[0] !== undefined) uv[2] ??= (debut / span + j + L) * uv[0] / (R - L) % 1;
        if (tranche) {
          const bas = Math.max(b, tranche.bas), haut = Math.min(t, tranche.haut);
          if (haut <= bas) return;
          const echelle = (uv[1] ?? 1) / (t - b);
          uv[3] = (uv[3] ?? 0) + (bas - b) * echelle;
          uv[1] = (haut - bas) * echelle;
          b = bas;
          t = haut;
        }
        face(mat, c, [point(L, b, off), point(R, b, off), point(R, t, off), point(L, t, off)], ...uv);
      };
      if (aile) {
        const seuil = dwarf ? h : villa ? 1.05 : store ? 0.57 : floors === 1 ? 0.74 : story + 0.16;
        strip(dwarf ? 'stone' : 'fieldstone', rock, 0, seuil, 0, 1, 0, span / 2.63, seuil / 2.63);
        if (seuil < h) strip(store ? 'worn' : 'mortar', store ? 0x91694c : plaster, seuil, h, 0, 1, 0, span / 2.85, (h - seuil) / 2.85);
        continue;
      }
      if (gabarit && !gabarit.host) continue;
      if (!aveugle && (maison.sansFenetres || portail) && !store && !hovel) {
        strip(appareil ?? 'mortar', appareil ? rock : plaster, 0, h, 0, 1, 0, span / 3, h / 3);
      } else if (gabarit && !aveugle && !maison.sansFenetres && !portail) {
        strip('fieldstone', rock, 0, 0.63, 0, 1, 0, span / 2, 0.32);
        strip('mortar', plaster, 0.63, h, 0, 1, 0, span / 3, (h - 0.63) / 3);
        if (span > 1.45 && fenetresGenerees) for (let f = 0; f < floors; f++) {
          const l = 0.5 - 0.39 / span, r = 1 - l, b = f * story + 1.41;
          strip('worn', W, b, b + 0.83, l, r, 0.022);
          strip('lattice', 0x8c7762, b + 0.084, b + 0.743, l + 0.078 / span, r - 0.078 / span, 0.039);
          strip('ash', W, b + 0.04, b + 0.795, 0.5 - 0.027 / span, 0.5 + 0.027 / span, 0.05);
        }
      } else if (aveugle) {
        strip(appareil ?? 'mortar', appareil ? rock : plaster, 0, h, 0, 1, 0, span / 3, h / 3);
      } else if (store || hovel) {
        const socle = store ? 0.57 : 0.74;
        strip('fieldstone', rock, 0, socle, 0, 1, 0, span / 2.63, socle / 2.63);
        strip(store ? 'worn' : 'mortar', store ? 0x91694c : plaster, socle, h, 0, 1, 0, span / 2.85, (h - socle) / 2.85);
        if (!fenetresGenerees || misere) continue;
        const milieu = len / 2 - (j + 0.5) * span;
        const demi = Math.min(0.47, span * 0.18);
        for (let f = 0; f < floors && span > 1.52; f++) {
          // Réserve du seuil de rue, des vantaux de chargement et des deux poteaux de streetFront.
          if (f === 0 && (devanture || seuils.some((p) => Math.abs(milieu - p.x) < p.largeurM / 2 + demi + 0.5)
            || (!portes.length && Math.abs(milieu) < demi + 1))) continue;
          if (store && !small && !seuils.length && len >= 4.2) {
            if (f <= 1 && Math.abs(milieu) < 1.55 + demi) continue;
            if (len >= 5 && Math.abs(Math.abs(milieu) - len * 0.38) < demi + 0.25) continue;
          }
          const bas = f * story + (hovel ? 1.14 : 1.03);
          strip('baie', W, bas, bas + (hovel ? 0.89 : 1.24), 0.5 - demi / span, 0.5 + demi / span, 0.041);
        }
      } else if (span <= 4.5 && !small && !appareil) {
        strip('fieldstone', rock, 0, story + 0.23, 0, 1, 0, span / 3, story / 3);
        strip('mortar', plaster, story + 0.23, h, 0, 1, 0, span / 3, (h - story) / 3);
        if (span > 1.52 && fenetresGenerees) for (let f = 1; f < floors; f++) {
          const half = Math.min(0.403, span * 0.166) / span;
          strip('ash', W, story * f + 1.04, story * f + 2.35, 0.5 - half, 0.5 + half, 0.029);
          strip('baie', W, story * f + 1.13, story * f + 2.04, 0.5 - half + 0.068 / span, 0.5 + half - 0.068 / span, 0.041);
        }
      } else if (span < 2.87 || small) {
        strip(appareil ?? 'lime', appareil ? rock : plaster, 0, h, 0, 1, 0, span / 3, h / 3);
        if (!entreeTracee && span >= 2.41 && j === 0) strip('door', 0xad957f, 0, 2.4, 0.5 - 0.76 / span, 0.5 + 0.76 / span, 0.038);
      } else if (appareil) {
        strip(appareil, rock, 0, h, 0, 1, 0, span / 3.5, h / 3.5);
        const bays = Math.max(1, Math.round(span / (military ? 3.67 : 2.87)));
        for (let f = 0; f < floors; f++) for (let m = 0; m < bays; m++) {
          const mid = (m + 0.5) / bays, door = !entreeTracee && f === 0 && m === Math.floor(bays / 2) && j === 0;
          const hw = (door ? (dwarf ? 1.09 : 0.85) : military ? 0.33 : villa ? 0.67 : 0.49) / span;
          if (door) strip('door', dwarf ? 0xbb9a6a : 0xdfbf9c, 0, dwarf ? 2.3 : 2.86, mid - hw, mid + hw, 0.038);
          else if (fenetresGenerees) strip('baie', W, f * story + 1 + 0.28 * (story - 1.34), f * story + 1 + 0.957 * (story - 1.34), mid - 0.668 * hw, mid + 0.668 * hw, 0.046);
        }
      } else {
        strip('fieldstone', rock, 0, SOCLE_M, 0, 1, 0, span / 2.63, SOCLE_M / 2.63);
        strip('mortar', plaster, SOCLE_M, story, 0, 1, 0, span / 3, (story - SOCLE_M) / 3);
        strip('lime', plaster, story, h, 0, 1, 0, span / 3, (h - story) / 3);
        if (fenetresGenerees) for (const { g, d, bas, haut } of baiesDeLaTravee(maison, span)) strip('baie', W, bas, haut, g / span, d / span, 0);
      }
    }
    for (const { x: axe, demi, bas, haut } of misere ?? []) {
      const au = (t: number, y: number): PointDeBati => [u + ((U - u) * t + (V - v) * 0.041) / len, y, v + ((V - v) * t - (U - u) * 0.041) / len];
      const [g, d] = [len / 2 - axe - demi, len / 2 - axe + demi];
      face('baie', W, [au(g, bas), au(d, bas), au(d, haut), au(g, haut)]);
    }
    if (!ossatureBois && !appareil && !store && !hovel && !small && !aile && !gabarit && !aveugle && !maison.sansFenetres && !portail) {
      const baies = !fenetresGenerees || span <= 4.5 ? [] : Array.from({ length: count }, (_, j) => baiesDeLaTravee(maison, span).map((o) => ({ ...o, g: o.g + j * span - RESERVE_DE_BAIE_M, d: o.d + j * span + RESERVE_DE_BAIE_M }))).flat();
      const [cx, , cz] = atelier.pt(u, 0, v), bas = Math.max(tranche?.bas ?? 0, story), haut = tranche?.haut ?? h;
      atelier.base(cx, cz, a + Math.atan2(V - v, U - u));
      ossatureApparente(atelier, maison, 'colombage', len, bas, haut, emprise.ajouts?.filter((p) => p.cote === k) ?? [], baies);
      atelier.base(x, z, a);
    }
    const dx = ((V - v) / len) * 0.065, dz = ((u - U) / len) * 0.065;
    if (!ossatureBois && !aile && !aveugle && !maison.parement) for (const H of floors === 1 ? [h - 0.1] : [story + (appareil || hovel || store ? 0 : 0.24), h - 0.1]) {
      if (tranche && (H < tranche.bas || H >= tranche.haut)) continue;
      face(villa ? 'ashlar' : appareil ? 'brick' : 'oak', appareil ? 0xd4c4a9 : 0x805d43,
        [[u + dx, H - 0.085, v + dz], [U + dx, H - 0.085, V + dz], [U + dx, H + 0.098, V + dz], [u + dx, H + 0.098, v + dz]], len / 3, 0.09);
    }
  }

  for (let k = 0; k < ring.length; k++) {
    const p = ring[k], q = ring[(k + 1) % ring.length], [u, v] = p, [U, V] = q;
    const len = Math.hypot(U - u, V - v);
    if (len < 0.05) continue;
    atelier.rattacher(emprise.id, k, 'masse');
    if (niveaux) for (const niveau of niveaux) facade(k, niveau);
    else facade(k);
    const aveugle = aveugles.has(k);
    const profil = comble.profil(p, q);
    if (maison.ossatureBois) charpente(p, profil, false);
    if (planches && Math.max(...profil.map((s) => s.y)) > h + 0.3) {
      const milieu = atelier.pt((u + U) / 2, 0, (v + V) / 2), baie = aveugle || !fenetresGenerees || len <= 3.7 ? undefined : profil.flatMap((s, j) => { const b = j && j < profil.length - 1 ? baieDePignon(profil, j, h) : undefined; return b ? [{ ...b, x: len / 2 - Math.hypot(s.p[0] - u, s.p[1] - v) }] : []; })[0];
      atelier.base(milieu[0], milieu[2], a + Math.atan2(v - V, u - U));
      planches(profilVuDehors(len, profil), h, maison.delabrement!, hash32(i, k), baie);
      atelier.base(x, z, a);
    }
    if (profil.length > 2) {
      if (!maison.ossatureBois && !planches) for (let j = 1; j < profil.length; j++) sided(p, profil[j - 1], profil[j], 0.18, F);
      // décor de pignon au bout de chaque faîtage, de la hauteur du toit à ce bout
      if (!aile && !aveugle && len > 3.7) for (let j = 1; j < profil.length - 1; j++) {
        const { p: [cu, cv], y: yc } = profil[j];
        if (!boutsDeFaitage.some((f) => Math.hypot(f[0] - cu, f[2] - cv) < 1e-6)) continue;
        const H = yc - h;
        if (!maison.ossatureBois && !military && !dwarf && !planches) box(cu, h + H * 0.49, cv, 0.134, H, 0.145, 'oak', 0x805638);
        if (!fenetresGenerees) continue;
        const baie = baieDePignon(profil, j, h);
        if (!baie) continue;
        const [cx, , cz] = atelier.pt(cu, 0, cv);
        atelier.base(cx, cz, a + Math.atan2(v - V, u - U));
        atelier.panel('baie', W, 0, baie.bas, 0.115, baie.largeur, baie.hauteur);
        atelier.base(x, z, a);
      }
    } else if (!maison.ossatureBois && !planches) sided(p, profil[0], profil[1], 0.17, 0xe9ceae);
  }
  // La crête de la doublure traverse les pans à l'aplomb du mur intérieur, décalée de celle du pignon.
  const dedans = contourRecule(ring.map(([u, v]) => ({ x: u, y: v })), RETOUR_DE_POSE_M);
  for (const boucle of dedans) for (const bord of boucle) {
    const p: Plan = [bord.debut.x, bord.debut.y], q: Plan = [bord.fin.x, bord.fin.y];
    const distance = ([u, v]: Plan) => Math.hypot(u - p[0], v - p[1]);
    const coupes = croisements(p, q, lignes).sort((a, b) => distance(a) - distance(b));
    const profil = [p, ...coupes, q].map((s) => ({ p: s, y: Math.max(h, comble.hauteur(...s) - 0.02) }));
    atelier.rattacher(emprise.id, 'cote' in bord ? bord.cote : null, 'masse');
    if (maison.ossatureBois) {
      charpente(p, profil, true);
      continue;
    }
    for (let j = 1; j < profil.length; j++) {
      const gauche = profil[j - 1], droite = profil[j];
      if (distance(droite.p) - distance(gauche.p) < 1e-6 || Math.max(gauche.y, droite.y) <= h) continue;
      panneau(p, gauche, droite, 'torchis', enRuine ? plaster : 0xe7d5b9);
    }
  }
  if (maison.cheminee) {
    const t = tris.reduce((best, ids) => {
      const [p, q, r] = ids.map((idx) => ring[idx]);
      const area = Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
      return area > best[0] ? [area, (p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3] : best;
    }, [0, 0, 0]);
    atelier.rattacher(emprise.id, null, 'masse');
    toiture.flue(emprise.id, x, z, a, t[1], t[2], h, rise, comble, i, genre, maison.rive, maison.delabrement);
  }
  const terrasse = enTerrasse(maison), percements = [...piedDeFleche(maison), ...(aile || terrasse ? [] : toiture.finishRoof({ emprise: emprise.id, x, z, a, h, ring, color, faitages, comble, type: genre, seed: i, sansFenetres: maison.sansFenetres, lucarnes: maison.lucarnes, delabrement: maison.delabrement }))];
  atelier.base(x, z, a);
  const ouvrir = (pans: ReturnType<typeof comble.versants>, trous: readonly OpDAngle[]) => {
    if (!trous.length) return pans;
    const local = atelierDeBati();
    for (const { pts, uv } of pans) local.face('roof', color, pts, 1, 1, 0, 0, uv);
    return local.pieces.flatMap((pan) => appliquer(pan, trous).fragments.flatMap((morceau) => morceau.faces));
  };
  let versants = ouvrir(comble.versants(tris), percements);
  if (maison.toitRapiece || maison.trousDuToit) {
    atelier.rattacher(emprise.id, null, 'habillage');
    versants = ouvrir(versants, rapiecer(atelier, versants, maison, i));
  }
  atelier.rattacher(emprise.id, null, 'masse', true);
  if (maison.delabrement && !terrasse) {
    for (const { pts, uv } of versants) face('roof', patine(color, 0.7), pts, 1, 1, 0, 0, uv);
    atelier.rattacher(emprise.id, null, 'habillage');
    couvrirDeBardeaux(atelier, versants, color, maison.delabrement, i);
  } else if (maison.couverture === 'planchesARecouvrement') {
    couvrirDePlanches(atelier, emprise.id, versants, color, i, h, rise, maison.ossatureBois ? ring : []);
  } else for (const { pts, uv } of versants) face(terrasse ? 'stone' : 'roof', terrasse ? patine(couleur(maison.pierre), 0.85) : color, pts, 1, 1, 0, 0, uv);
  if (maison.couronne || maison.talus) atelier.rattacher(emprise.id, null, 'habillage');
  if (maison.couronne) couronner(atelier, emprise.id, maison, repere, ring);
  if (maison.talus) taluter(atelier, maison, repere, ring);
}
