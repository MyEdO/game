/** Le tracé en cours : ce que ses points construisent, son dernier angle, son guide. */
import { type Atelier, auRectangle, selection, taille, toit, versPlan } from './atelier';
import type { Emprise, GuideTrace, ModeleDeTrace, SegmentTrace } from '../documentEmprises';
import { type GenreDeTerrain, type Point, seTraceParSonAxe } from './contrat';
import { murProche } from './facades';
import { croisement, distance, projete, xy } from './geometrie';
import { estDInterieur, estUnAxe } from '../atelierInterieur';
import { AUCUN_SECTEUR, emprisesDe } from './ville';

const nomsGuides = { libre: 'Libre', axe: 'Axe H/V', parallele: 'Parallèle', perpendiculaire: '90°', diagonale: '45°' };
function guide(atelier: Atelier): GuideTrace {
  return auRectangle(atelier) && atelier.points.length === 2 ? 'perpendiculaire' : atelier.touches.has('p') ? 'parallele' : atelier.touches.has('r') ? 'perpendiculaire'
    : atelier.touches.has('d') ? 'diagonale' : atelier.touches.has('shift') ? 'axe' : atelier.diagonaleArmee ? 'diagonale' : 'libre';
}
export function construction(atelier: Atelier) {
  const e = selection(atelier);
  let ancre = atelier.points[atelier.points.length - 1] as Point | undefined;
  if (atelier.mode === 'vis' && ancre) ancre = centreDeVis(atelier, e!);
  let precedent: SegmentTrace | undefined = atelier.points.length > 1 ? [atelier.points[atelier.points.length - 2], atelier.points[atelier.points.length - 1]] : undefined;
  const tirage = atelier.prise?.type === 'sommet' || atelier.prise?.type === 'terrain' ? atelier.prise : undefined;
  if (tirage) {
    const { contour, rang: i } = tirage;
    ancre = contour[(i + contour.length - 1) % contour.length];
    precedent = [contour[(i + contour.length - 2) % contour.length], ancre];
  }
  if (atelier.mode === 'couper' && ancre) {
    const { contour } = e!, i = murProche(atelier, e!, ancre);
    precedent = [contour[i], contour[(i + 1) % contour.length]];
  }
  const direction = (auRectangle(atelier) && precedent) || atelier.reference || precedent || (e && [e.contour[0], e.contour[1]] as SegmentTrace);
  const g = guide(atelier);
  const besoin = g === 'parallele' || g === 'perpendiculaire' || g === 'diagonale';
  let point = atelier.curseur && versPlan(atelier, atelier.curseur);
  const origine = ancre && g !== 'libre' && (!besoin || direction) ? ancre : undefined;
  if (origine && point) point = atelier.options.trace.guiderPoint(origine, point, g, direction);
  const projection = point;
  const compatible = (p: Point) => {
    if (!origine || !projection) return true;
    if (g === 'axe') return projection.y === origine.y ? p.y === origine.y : p.x === origine.x;
    if (g === 'diagonale') {
      const longueur = distance(origine, projection);
      if (longueur < 1e-8) return distance(origine, p) < 1e-8;
      const aire = (projection.x - origine.x) * (p.y - origine.y) - (projection.y - origine.y) * (p.x - origine.x);
      return Math.abs(aire) < 1e-8 * longueur;
    }
    return distance(p, atelier.options.trace.guiderPoint(origine, p, g, direction)) < 1e-8;
  };
  atelier.aimante = false;
  const aimantsDuDedans = estDInterieur(atelier.mode) || atelier.prise?.type === 'dedans' ? atelier.interieur.aimants(estDInterieur(atelier.mode) ? atelier.mode : undefined) : undefined;
  if (point && (aimantsDuDedans || atelier.mode === 'couper' || atelier.touches.has('a'))) {
    let d = 13 / taille(atelier);
    const position = point;
    const nul = (p: Point) => !!origine && distance(p, origine) < 1e-8;
    const prendre = (p: Point) => {
      const ecart = distance(p, position);
      if (ecart < d && compatible(p) && !nul(p)) { d = ecart; point = xy(p); atelier.aimante = true; }
    };
    const tire = tirage ? tirage.contour[tirage.rang] : atelier.prise?.type === 'dedans' ? atelier.prise.de : undefined;
    const suit = (p: Point) => !!tire && distance(p, tire) < 1e-8;
    const contours = aimantsDuDedans ?? (atelier.mode === 'couper' ? [e!.contour] : emprisesDe(atelier.etat).map((bat) => bat.contour));
    for (const contour of contours) contour.forEach((p) => { if (!suit(p)) prendre(p); });
    if (!aimantsDuDedans && atelier.mode !== 'couper') for (const bat of emprisesDe(atelier.etat)) for (const s of toit(atelier, bat)) s.forEach(prendre);
    atelier.points.forEach(prendre);
    atelier.pans.forEach((pan) => pan.forEach(prendre));
    if (!atelier.aimante && (atelier.mode === 'murs' || aimantsDuDedans || atelier.mode === 'rectangle' || atelier.mode === 'couper' || tire)) {
      const droite = origine && projection && distance(origine, projection) > 1e-9 ? [origine, projection] as SegmentTrace : undefined;
      for (const contour of contours) {
        if (atelier.prise?.type === 'sommet' && contour === e?.contour) continue;
        contour.forEach((a, i) => {
          const b = contour[(i + 1) % contour.length];
          if (suit(a) || suit(b)) return;
          const q = droite ? croisement(droite, a, b) : projete(position, a, b);
          if (q && distance(q, position) < d && !nul(q)) { d = distance(q, position); point = q; atelier.aimante = true; }
        });
      }
    }
  }
  const sourceDuGuide = atelier.reference ? 'référence choisie' : atelier.mode === 'couper' && precedent ? 'premier mur cliqué' : precedent ? 'dernier segment' : direction ? 'premier mur du bâtiment choisi' : 'tracez un segment ou Alt + clic';
  atelier.chercher('[data-guide]').textContent = nomsGuides[g] + (besoin ? ' · ' + sourceDuGuide : '') + (aimantsDuDedans?.length || atelier.touches.has('a') ? ' · Aimant' : '');
  atelier.bouton('diagonale').setAttribute('aria-pressed', String(atelier.diagonaleArmee));
  atelier.actif = point;
  return { ancre, point, compatible };
}
export function centreDeVis(atelier: Atelier, e: Emprise): Point {
  const r = e.repere!;
  return { x: (r.x - atelier.repere.origineDuReleve.x) / atelier.repere.metresPerTile, y: (r.z - atelier.repere.origineDuReleve.z) / atelier.repere.metresPerTile };
}
/** L'id que demande « Id du prochain tracé », ou le premier libre des `genre` du secteur ouvert, dont `voisins` sont ceux de la ville. */
export function idNeufDe(atelier: Atelier, genre: 'cloture' | 'batiment' | GenreDeTerrain, voisins: readonly { id: string }[], rangDeDepart: number) {
  const secteur = atelier.etat.secteurOuvert;
  if (!secteur) throw new Error(AUCUN_SECTEUR);
  const voulu = atelier.idNeuf.value.trim();
  if (voulu) return voulu;
  const pris = new Set(voisins.map((v) => v.id));
  let n = rangDeDepart;
  while (pris.has(`${secteur}-${genre}-${n}`)) n++;
  return `${secteur}-${genre}-${n}`;
}
export const idDuTrace = (atelier: Atelier, base: ModeleDeTrace) => idNeufDe(atelier, base.batisseur?.type === 'cloture' ? 'cloture' : 'batiment', emprisesDe(atelier.etat),
  (atelier.etat.secteurs.find((s) => s.id === atelier.etat.secteurOuvert)?.emprises.length ?? 0) + 1);
/** L'emprise neuve de contour `contour`, au modèle choisi. */
export function nouvelleEmprise(atelier: Atelier, contour: Point[]) {
  const base = emprisesDe(atelier.etat).find((e) => e.id === atelier.modele.value) ?? atelier.options.modeleInitial;
  return atelier.options.trace.creerEmprise(idDuTrace(atelier, base), contour, atelier.repere, base);
}
export const pointsAuMoins = (atelier: Atelier) => (estUnAxe(atelier.mode) || seTraceParSonAxe(atelier.mode) ? 2 : atelier.mode === 'montee' ? 4 : 3);
export function dernierAngle(atelier: Atelier): Point | undefined {
  if (atelier.mode !== 'murs' || atelier.points.length < 3) return;
  const [premier, second] = atelier.points;
  if (atelier.points.length === 3) {
    try { return atelier.options.trace.completerParallelogramme(premier, second, atelier.points[2]); } catch { return; }
  }
  const dernier = atelier.points[atelier.points.length - 1], precedent = atelier.points[atelier.points.length - 2];
  const debut: SegmentTrace = [premier, second], fin: SegmentTrace = [precedent, dernier];
  for (const sens of ['parallele', 'perpendiculaire'] as const) {
    const angle = atelier.options.trace.guiderPoint(dernier, premier, sens, atelier.reference ?? debut);
    if (distance(angle, atelier.options.trace.guiderPoint(premier, angle, 'parallele', debut)) < 1e-8
        || distance(angle, atelier.options.trace.guiderPoint(dernier, angle, 'parallele', fin)) < 1e-8) continue;
    try { nouvelleEmprise(atelier, [...atelier.points, angle]); } catch { continue; }
    return angle;
  }
}
