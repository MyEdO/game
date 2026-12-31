/** Le tracé point à point : poser, reculer, fermer, annuler. */
import { type Atelier, auRectangle, coiffeChoisie, ecran, formeDuTrace, message, modeFacade, selection, taille, toit, traceChoisi, tracesDe } from './atelier';
import { type Figure, GENRES, type GenreDeTerrain, LISTES_DU_TERRAIN, type Point, type TraceDe, estDuTerrain, seTraceParSonAxe } from './contrat';
import { centreDeVis, construction, dernierAngle, idDuTrace, idNeufDe, nouvelleEmprise, pointsAuMoins } from './construction';
import { distance, milieu, xy } from './geometrie';
import { facadeAuPoint, murProche } from './facades';
import { appliquer, poser, remplacer } from './ecriture';
import { emprisesDe, estVide, tourelles } from './ville';
import { COIFFES } from './gabarit';
import type { SecteurTrace, SegmentTrace } from '../documentEmprises';
import { menu } from './menu';
import { estDInterieur, estUnAxe } from '../atelierInterieur';
import { carreDeLaDistanceAuSegment } from '../../../src/geometry/contour';

export function enregistrerVis(atelier: Atelier, depart?: Point) {
  const e = selection(atelier)!;
  if (e.batisseur?.type !== 'maisonMarchande') return;
  const vis = e.batisseur.visExterieure;
  for (const champ of atelier.panneauVis.querySelectorAll('input')) if (!champ.reportValidity()) return;
  const largeurM = atelier.entree('vis-largeur').valueAsNumber, rapportSommet = atelier.entree('vis-rapport').valueAsNumber;
  if (!largeurM || !rapportSommet) throw new Error('La largeur et le rapport du sommet à la base doivent être positifs.');
  const centre = centreDeVis(atelier, e);
  if (depart && distance(centre, depart) * taille(atelier) < 1) throw new Error('Éloignez le départ du centre de la tour.');
  const departDeg = depart ? (Math.atan2(depart.y - centre.y, depart.x - centre.x) * 180 / Math.PI + 360) % 360 : vis!.departDeg;
  const cote = depart ? murProche(atelier, e, atelier.points[0]) : vis!.cote;
  const niveau = atelier.entree('vis-niveau').valueAsNumber, toursComplets = atelier.entree('vis-tours').valueAsNumber;
  remplacer(atelier, { ...e, batisseur: { ...e.batisseur, visExterieure: { cote, niveau, largeurM, rapportSommet, toursComplets, departDeg } } });
}
export function enregistrerTour(atelier: Atelier, centreTour: Point, rayonM: number) {
  const e = selection(atelier)!;
  const i = Number(atelier.tours.value);
  for (const champ of [atelier.entree('fut'), atelier.entree('fleche'), atelier.entree('lacet-de-la-figure')]) if (!champ.reportValidity()) return;
  remplacer(atelier, atelier.options.trace.modifierTourelle(e, atelier.repere, i < 0 ? tourelles(e).length : i, {
    ...xy(centreTour), radiusM: rayonM, coiffe: coiffeChoisie(atelier), futM: atelier.entree('fut').valueAsNumber, flecheM: atelier.entree('fleche').valueAsNumber,
    ...(!atelier.heritageCoiffe.checked && { couleurDeCoiffe: atelier.teinteCoiffe.value }),
    ...(COIFFES[coiffeChoisie(atelier)].figure && atelier.figureDuSommet.value
      && { couronnement: atelier.figureDuSommet.value as Figure, lacetDeLaFigure: atelier.entree('lacet-de-la-figure').valueAsNumber }),
    ...(coiffeChoisie(atelier) === 'poivriere' && atelier.entree('recourbee').checked && { recourbee: true }),
    ...(coiffeChoisie(atelier) === 'coupole' && atelier.entree('ouverte').checked && { ouverte: true }),
    ...(atelier.entree('tortueuse').checked && { tortueuse: true }),
  }));
}
/** Réécrit ce que `genre` a tracé au secteur `id` par `suite`, et choisit `choisi` ; un secteur neuf naît à la fin, un secteur vidé sort. */
function ecrireLesTraces(atelier: Atelier, genre: GenreDeTerrain, id: string, suite: (liste: readonly TraceDe<GenreDeTerrain>[]) => TraceDe<GenreDeTerrain>[], choisi = '') {
  const connus = atelier.etat.secteurs.some((s) => s.id === id) ? atelier.etat.secteurs : [...atelier.etat.secteurs, { id, emprises: [], decors: [] }], liste = LISTES_DU_TERRAIN[genre];
  const secteurs = connus.flatMap((s): SecteurTrace[] => {
    if (s.id !== id) return [s];
    const traces = suite(s[liste] ?? []), reste = { ...s, [liste]: traces } as SecteurTrace;
    if (!traces.length) delete reste[liste];
    return estVide(reste) ? [] : [reste];
  });
  const neuf = { ...atelier.etat, secteurs };
  const [courbesDeNiveau, terrasses, montees, sols, pontons] = GENRES.map((g) => tracesDe(atelier, neuf, g).map(({ trace }) => trace));
  atelier.options.trace.verifierLesTraces({ courbesDeNiveau, terrasses, montees, sols, pontons }, atelier.options.catalogue);
  poser(atelier, neuf, 'fait', genre);
  atelier.volets[genre].liste.value = choisi;
  menu(atelier);
}
/** Remplace le tracé choisi de `genre` par lui-même et `suite`, ou le retire. */
export function remplacerLeTrace(atelier: Atelier, genre: GenreDeTerrain, suite?: object) {
  const c = traceChoisi(atelier, genre)!.trace, secteur = atelier.etat.secteurs.find((s) => s[LISTES_DU_TERRAIN[genre]]?.some((x) => x === c))!;
  ecrireLesTraces(atelier, genre, secteur.id, (liste) => liste.flatMap((x) => (x !== c ? [x] : suite ? [{ ...c, ...suite }] : [])), suite && c.id);
}
export function terminer(atelier: Atelier) {
  if (atelier.points.length < pointsAuMoins(atelier)) return;
  if (estDInterieur(atelier.mode)) {
    atelier.interieur.terminer(atelier.mode, atelier.points);
    menu(atelier);
  } else if (estDuTerrain(atelier.mode)) {
    const regle = atelier.volets[atelier.mode].lire();
    if (!regle) return;
    const neuf = { id: idNeufDe(atelier, atelier.mode, tracesDe(atelier, atelier.etat, atelier.mode).map(({ trace }) => trace), 1), ...regle, ...formeDuTrace(atelier, atelier.mode, atelier.points) } as TraceDe<typeof atelier.mode>;
    ecrireLesTraces(atelier, atelier.mode, atelier.etat.secteurOuvert!, (liste) => [...liste, neuf], neuf.id);
    atelier.idNeuf.value = '';
  } else if (atelier.mode === 'murs' || atelier.mode === 'rectangle') {
    const e = nouvelleEmprise(atelier, atelier.points);
    atelier.reference = undefined;
    appliquer(atelier, [...emprisesDe(atelier.etat), e], e.id, atelier.mode === 'rectangle' ? atelier.mode : 'choisir');
    atelier.idNeuf.value = '';
  } else if (atelier.mode === 'pans') {
    atelier.diagonaleArmee = false;
    atelier.reprises.length = 0;
    atelier.pans.push(atelier.points);
    atelier.points = [];
    menu(atelier);
  }
}
export function reculer(atelier: Atelier) {
  if (!atelier.points.length && !atelier.pans.length) return;
  atelier.reprises.push({ points: atelier.points.slice(), pans: atelier.pans.slice() });
  if (!atelier.points.length && atelier.pans.length) atelier.points = atelier.pans.pop()!.slice();
  else atelier.points.pop();
  menu(atelier);
}
export function annuler(atelier: Atelier) {
  if (atelier.points.length || atelier.pans.length) return reculer(atelier);
  if (atelier.avant.length) poser(atelier, atelier.avant[atelier.avant.length - 1], 'undo');
}
export function retablir(atelier: Atelier) {
  const reprise = atelier.reprises.pop();
  if (reprise) {
    atelier.points = reprise.points;
    atelier.pans = reprise.pans;
    return menu(atelier);
  }
  if (atelier.apres.length && !atelier.points.length && !atelier.pans.length) poser(atelier, atelier.apres[atelier.apres.length - 1], 'redo');
}
export function retirerSommet(atelier: Atelier) {
  const e = selection(atelier), tenu = estDuTerrain(atelier.mode) ? traceChoisi(atelier, atelier.mode)?.points : atelier.mode === 'choisir' ? e?.contour : undefined, moins = pointsAuMoins(atelier);
  if (!tenu || atelier.rang < 0) return;
  if (tenu.length <= moins) throw new Error(`Il faut conserver au moins ${moins} sommets.`);
  const contour = tenu.filter((_, i) => i !== atelier.rang);
  if (estDuTerrain(atelier.mode)) remplacerLeTrace(atelier, atelier.mode, formeDuTrace(atelier, atelier.mode, contour));
  else remplacer(atelier, atelier.options.trace.modifierContour(e!, contour, atelier.repere));
}
export function prendreReference(atelier: Atelier, p: Point) {
  let d = 12 / taille(atelier), proche: SegmentTrace | undefined;
  function mesurer(s: SegmentTrace) {
    const ecart = Math.sqrt(carreDeLaDistanceAuSegment(p, ...s));
    if (ecart < d) { proche = s; d = ecart; }
  }
  for (const e of emprisesDe(atelier.etat)) {
    e.contour.forEach((a, i) => mesurer([a, e.contour[(i + 1) % e.contour.length]]));
    if (atelier.entree('toits').checked) toit(atelier, e).forEach(mesurer);
  }
  for (const pan of atelier.pans) pan.forEach((a, i) => mesurer([a, pan[(i + 1) % pan.length]]));
  for (let i = 1; i < atelier.points.length; i++) mesurer([atelier.points[i - 1], atelier.points[i]]);
  if (!proche) throw new Error('Cliquez plus près du segment à prendre comme référence.');
  atelier.reference = proche;
  menu(atelier);
  message(atelier, 'Référence choisie. Maintenez P pour une parallèle, R pour 90° ou D pour 45°.');
}
export function poserPoint(atelier: Atelier, visee?: string) {
  const { point: p, compatible } = construction(atelier);
  if (!p) return;
  if (atelier.mode === 'vis') {
    if (atelier.points.length) return enregistrerVis(atelier, p);
    const e = selection(atelier)!, cote = murProche(atelier, e, p);
    if (cote < 0) throw new Error('Cliquez près du mur où doit déboucher le palier.');
    if (e.cotesAveugles?.includes(cote)) throw new Error('Ce mur est aveugle. Choisissez un autre pan pour le palier.');
    atelier.reprises.length = 0;
    atelier.points.push({ ...milieu(e.contour[cote], e.contour[(cote + 1) % e.contour.length]), t: 0 });
    atelier.diagonaleArmee = false;
    return menu(atelier);
  }
  if (modeFacade(atelier)) {
    const { suite, erreur } = facadeAuPoint(atelier, selection(atelier)!, p);
    if (!suite) throw new Error(erreur);
    return remplacer(atelier, suite);
  }
  if (atelier.mode === 'ouverture' || atelier.mode === 'meuble' || atelier.mode === 'reunir' || atelier.mode === 'mur') {
    atelier.interieur.cliquer(atelier.mode, p, visee);
    return menu(atelier);
  }
  if ((estUnAxe(atelier.mode) || seTraceParSonAxe(atelier.mode)) && atelier.points.length > 1 && distance(ecran(atelier, atelier.points[atelier.points.length - 1]), atelier.curseur!) < 12) return terminer(atelier);
  if (atelier.mode === 'tourelle' && atelier.points.length) return enregistrerTour(atelier, atelier.points[0], distance(atelier.points[0], p) * atelier.repere.metresPerTile);
  const plusCourt = Math.min(...atelier.points.slice(1).map((q, i) => distance(atelier.points[i], q))) * taille(atelier);
  if (atelier.mode !== 'volee' && !seTraceParSonAxe(atelier.mode) && atelier.points.length >= 3 && compatible(atelier.points[0])
      && (distance(p, atelier.points[0]) < 1e-8 || distance(ecran(atelier, atelier.points[0]), atelier.curseur!) < Math.min(12, plusCourt / 2))) return terminer(atelier);
  if (atelier.points.length && distance(atelier.points[atelier.points.length - 1], p) * taille(atelier) < 1) throw new Error('Ce point se confond avec le précédent. Cliquez plus loin.');
  if (auRectangle(atelier) && atelier.points.length === 2) {
    atelier.points.push({ ...xy(p), t: 0 }, { ...atelier.options.trace.completerParallelogramme(atelier.points[0], atelier.points[1], p), t: 0 });
    try { return terminer(atelier); } catch (e) { atelier.points.splice(2); throw e; }
  }
  if (atelier.mode === 'montee' && atelier.points.length === 3) {
    atelier.points.push({ ...xy(p), t: 0 });
    try { return terminer(atelier); } catch (e) { atelier.points.pop(); throw e; }
  }
  if ((atelier.mode === 'pignon' || atelier.mode === 'croupes') && atelier.points.length) {
    remplacer(atelier, atelier.options.trace.tracerToit(selection(atelier)!, xy(atelier.points[0]), xy(p), atelier.repere, atelier.mode));
    return;
  }
  if (atelier.mode === 'couper') {
    if (!atelier.aimante) throw new Error('Cliquez sur un mur de la maison choisie.');
    if (atelier.points.length) {
      const e = selection(atelier)!, [gardee, neuve] = atelier.options.trace.couperEmprise(e, idDuTrace(atelier, e), xy(atelier.points[0]), xy(p), atelier.repere);
      appliquer(atelier, [...emprisesDe(atelier.etat).map((autre) => (autre === e ? gardee : autre)), neuve], e.id, atelier.mode);
      atelier.idNeuf.value = '';
      return;
    }
  }
  const haut = atelier.mode === 'pans' && atelier.chercher<HTMLInputElement>('[name="ae-hauteur"]:checked').value === '1';
  atelier.reprises.length = 0;
  atelier.points.push({ ...xy(p), t: haut ? 1 : 0 });
  atelier.diagonaleArmee = false;
  menu(atelier);
}
export function completerLesMurs(atelier: Atelier) {
  if (atelier.mode !== 'murs' || atelier.points.length < 3) return;
  const dernier = dernierAngle(atelier);
  if (!dernier) throw new Error('Aucun angle possible. Ajoutez un point ou fermez directement avec Entrée.');
  atelier.points.push({ ...dernier, t: 0 });
  try { terminer(atelier); } catch (e) { atelier.points.pop(); throw e; }
}
