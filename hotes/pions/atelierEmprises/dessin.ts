/** Le dessin du plan : le bâti, le tracé en cours et ses poignées. */
import { estUnAxe } from '../atelierInterieur';
import {
  type Atelier,
  auNiveau,
  auRectangle,
  coiffeChoisie,
  contourActif,
  dedans,
  ecran,
  message,
  metres,
  modeFacade,
  niveauActif,
  selection,
  signaler,
  taille,
  toit,
  traceChoisi,
  tracesDe,
} from './atelier';
import { centreDeVis, construction, dernierAngle } from './construction';
import { type Point, estDuTerrain, estEnseigne, seTraceParSonAxe } from './contrat';
import { chemin, demiOuverture, distance, milieu, niveauDe, planTourelle } from './geometrie';
import { esc } from '../../kit/kit';
import { tourelles } from './ville';
import { facadeAuPoint, murProche, segmentAcces } from './facades';
import { consignes } from './gabarit';

export function dessiner(atelier: Atelier) {
  const { ancre, point } = construction(atelier);
  const e = selection(atelier);
  const formes: string[] = [];
  function ligne(a: Point, b: Point, classe: string, mesurer = false) {
    const u = ecran(atelier, a), v = ecran(atelier, b), m = milieu(u, v);
    formes.push(`<line x1="${u.x}" y1="${u.y}" x2="${v.x}" y2="${v.y}" class="${classe}"/>`);
    if (mesurer && (distance(u, v) > 54 || classe === 'ae-guide')) formes.push(`<text x="${m.x}" y="${m.y - 9}">${metres(atelier, a, b)}</text>`);
  }
  function poignee(p: Point, classe: string, r = 5) {
    const { x, y } = ecran(atelier, p);
    formes.push(`<circle class="${classe}" cx="${x}" cy="${y}" r="${r}"/>`);
  }
  /** Les côtés de `contour`, ou de l'axe `ouvert`, ses sommets et, hors d'un glisser, les milieux qui le divisent. */
  function poignees(contour: readonly Point[], tire: boolean, ouvert = false) {
    contour.forEach((p, i) => {
      if (ouvert && i === contour.length - 1) return poignee(p, atelier.rang === i ? 'ae-focus' : 'ae-point');
      const suivant = contour[(i + 1) % contour.length];
      ligne(p, suivant, 'ae-trait', true);
      if (!tire && distance(p, suivant) * taille(atelier) > 38) poignee(milieu(p, suivant), 'ae-inserer', 3.5);
      poignee(p, atelier.rang === i ? 'ae-focus' : 'ae-point');
    });
  }
  if (dedans(atelier)) {
    formes.push(...atelier.interieur.dessiner((p) => ecran(atelier, p)));
    if (atelier.mode === 'choisir') atelier.interieur.poignees().forEach((p) => poignee(p, 'ae-point'));
    const vise = atelier.mode === 'ouverture' && point && atelier.interieur.murVise(point);
    if (vise) {
      ligne(vise.a, vise.b, 'ae-pose');
      poignee(vise.point, 'ae-focus', 7);
    }
    if (atelier.mode === 'meuble' && point) formes.push(`<polygon points="${chemin(atelier.interieur.meubleVise(point).map((p) => ecran(atelier, p)))}" class="ae-meuble ae-ouverte"/>`);
  } else if (estDuTerrain(atelier.mode)) {
    const choisi = traceChoisi(atelier, atelier.mode)?.trace, forme = seTraceParSonAxe(atelier.mode) ? 'polyline' : 'polygon';
    for (const { trace: c, points, libelle } of tracesDe(atelier, atelier.etat, atelier.mode)) {
      const contour = c === choisi && atelier.prise?.type === 'terrain' ? atelier.prise.contour.map((p, i, { length }) => (point && i === atelier.rang % length ? point : p)) : points;
      formes.push(`<${forme} points="${chemin(contour.map((p) => ecran(atelier, p)))}" class="${c === choisi ? 'ae-choisi' : 'ae-courbe'}"/>`);
      const { x, y } = ecran(atelier, contour[0]);
      formes.push(`<text x="${x}" y="${y - 9}">${esc(libelle)}</text>`);
      if (c === choisi) poignees(contour, atelier.prise?.type === 'terrain', forme === 'polyline');
    }
  } else if (e && atelier.mode !== 'murs' && atelier.mode !== 'caler') {
    const contour = atelier.prise?.type === 'sommet' ? [...atelier.prise.contour] : contourActif(atelier, e);
    if (atelier.prise?.type === 'sommet' && point) contour[atelier.prise.rang] = point;
    formes.push(`<polygon points="${chemin(contour.map((p) => ecran(atelier, p)))}" class="ae-choisi"/>`);
    if (atelier.entree('toits').checked && atelier.prise?.type !== 'sommet' && !atelier.pans.length) for (const [a, b] of toit(atelier, e)) ligne(a, b, 'ae-toit');
    if (atelier.mode === 'tourelle' && atelier.entree('toits').checked) tourelles(e).forEach((t, i) => {
      const centreTour = ecran(atelier, t), rayon = t.radiusM * taille(atelier) / atelier.repere.metresPerTile;
      if (i === Number(atelier.tours.value)) formes.push(`<path class="ae-tour-active" d="${planTourelle(centreTour, rayon, coiffeChoisie(atelier))}"/>`);
      formes.push(`<text x="${centreTour.x}" y="${centreTour.y + 4}">${i + 1}</text>`);
    });
    if ((atelier.mode === 'vis' || atelier.mode === 'choisir') && atelier.prise?.type !== 'sommet' && e.batisseur?.type === 'maisonMarchande') {
      const vis = e.batisseur.visExterieure;
      if (vis && !atelier.points.length) {
        if (!atelier.tracesVis.has(e)) {
          try { atelier.tracesVis.set(e, atelier.options.trace.trajetDeVis(e, atelier.repere)); }
          catch (erreur) { atelier.tracesVis.set(e, []); signaler(atelier, erreur); }
        }
        const trace = atelier.tracesVis.get(e)!;
        if (trace.length) {
          formes.push(`<polyline class="ae-trace-vis" points="${chemin(trace.map((p) => ecran(atelier, p)))}"/>`);
          poignee(trace[0], 'ae-focus', 6);
          if (atelier.mode === 'vis') {
            const debut = ecran(atelier, trace[0]), fin = ecran(atelier, trace[trace.length - 2]);
            formes.push(`<text x="${debut.x}" y="${debut.y - 12}">Départ</text><text x="${fin.x}" y="${fin.y - 12}">Étage ${vis.niveau}</text>`);
          }
        }
      }
      if (atelier.mode === 'vis') {
        const cote = atelier.points.length ? murProche(atelier, e, atelier.points[0]) : point ? murProche(atelier, e, point) : -1;
        const pan = cote >= 0 ? cote : vis?.cote;
        if (pan !== undefined) ligne(contour[pan], contour[(pan + 1) % contour.length], e.cotesAveugles?.includes(pan) ? 'ae-refus' : 'ae-pose');
        poignee(centreDeVis(atelier, e), 'ae-inserer', 4);
      }
    }
    if (modeFacade(atelier) && e.batisseur?.type === 'maisonMarchande') {
      const survol = point && facadeAuPoint(atelier, e, point, contour);
      const trace = survol?.apercu ?? contour;
      if (survol?.apercu) trace.forEach((p, i) => ligne(p, trace[(i + 1) % trace.length], 'ae-trait', true));
      for (const a of e.ajouts ?? []) {
        if (auNiveau(atelier, a, e.batisseur))
          ligne(...segmentAcces(atelier, trace, a.cote, a.x, demiOuverture(a)), a.type === 'fenetre' ? 'ae-fenetre' : 'ae-seuil');
        else if (estEnseigne(a) && a.cote !== undefined && niveauDe(a, e.batisseur) === niveauActif(atelier)) {
          const { demi, decalage = 0 } = atelier.options.trace.encombrementDHabillage(a, e.batisseur);
          ligne(...segmentAcces(atelier, trace, a.cote, a.x + decalage, demi), 'ae-pose');
        }
      }
      if (survol) {
        const { segment, erreur, info } = survol;
        if (segment) ligne(...segment, erreur || atelier.mode === 'retrait' ? 'ae-refus' : 'ae-pose', !survol.apercu);
        message(atelier, segment ? (info ?? '') + (erreur ?? (info ? 'Cliquez pour appliquer le réglage choisi.' : consignes[atelier.mode])) : consignes[atelier.mode], !!segment && !!erreur);
      }
    }
    if (atelier.mode === 'choisir') poignees(contour, atelier.prise?.type === 'sommet');
  }
  if (atelier.reference) ligne(atelier.reference[0], atelier.reference[1], 'ae-reference');
  for (const pan of atelier.pans) formes.push(`<polygon points="${chemin(pan.map((p) => ecran(atelier, p)))}" class="ae-pan"/>`);
  atelier.points.forEach((p, i) => {
    if (i) ligne(atelier.points[i - 1], p, 'ae-trait', true);
    poignee(p, p.t ? 'ae-haut' : 'ae-point', i || estUnAxe(atelier.mode) ? 4 : 7);
    if (atelier.mode === 'pans') {
      const { x, y } = ecran(atelier, p);
      formes.push(`<text x="${x}" y="${y + 18}">${p.t ? 'Faîte' : 'Égout'}</text>`);
    }
  });
  const angle = dernierAngle(atelier);
  if (angle) {
    ligne(atelier.points[atelier.points.length - 1], angle, 'ae-fermeture');
    ligne(angle, atelier.points[0], 'ae-fermeture');
    poignee(angle, 'ae-inserer');
  }
  if (point && (atelier.prise?.type === 'sommet' || atelier.prise?.type === 'dedans' || atelier.prise?.type === 'terrain' || (atelier.mode !== 'choisir' && atelier.mode !== 'caler'))) {
    if (ancre && atelier.mode === 'tourelle') {
      const u = ecran(atelier, ancre), rayon = distance(ancre, point) * taille(atelier);
      formes.push(`<path class="ae-tour-active" d="${planTourelle(u, rayon, coiffeChoisie(atelier))}"/>`);
      formes.push(`<text x="${u.x}" y="${u.y - 1.2 * rayon - 10}">Rayon ${metres(atelier, ancre, point)}</text>`);
      ligne(ancre, point, 'ae-guide');
    } else if (ancre) ligne(ancre, point, 'ae-guide', atelier.mode !== 'vis');
    if (auRectangle(atelier) && atelier.points.length === 2) {
      let coin: Point | undefined;
      try { coin = atelier.options.trace.completerParallelogramme(atelier.points[0], atelier.points[1], point); } catch { /* rectangle plat : pas d'aperçu */ }
      if (coin) {
        ligne(point, coin, 'ae-fermeture', true);
        ligne(coin, atelier.points[0], 'ae-fermeture');
      }
    } else if (atelier.points.length > 1 && !estUnAxe(atelier.mode)) ligne(atelier.points[0], point, 'ae-fermeture');
    poignee(point, atelier.aimante ? 'ae-focus' : 'ae-cible', atelier.aimante ? 7 : 4);
  }
  atelier.dessin.innerHTML = formes.join('');
}
