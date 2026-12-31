/** Le pointeur sur le plan : prendre, tirer, relâcher. */
import { type Atelier, dedans, formeDuTrace, local, selection, taille, texteDErreur, traceChoisi, versPlan } from './atelier';
import { type Point, estDuTerrain, seTraceParSonAxe } from './contrat';
import { distance, milieu, suivreLeGlisser, xy } from './geometrie';
import { poserPoint, prendreReference, remplacerLeTrace } from './trace';
import { choisir, menu } from './menu';
import { cadrer, montrerImage } from './vue';
import { dessiner } from './dessin';
import { emprisesDe } from './ville';
import type { Emprise } from '../documentEmprises';
import { remplacer, verifierHabillages } from './ecriture';

const viseePar = (ev: PointerEvent) => (ev.target as Element).closest<SVGGElement>('[data-batiment]')?.dataset.batiment;
/** Le sommet de `trace` sous le point `p`, ou celui qu'y fait naître le milieu d'un côté : son rang et le contour qui le porte. */
function sommetSous(atelier: Atelier, trace: readonly Point[], p: Point, ouvert = false) {
  const contour = [...trace];
  const rang = contour.findIndex((s) => distance(s, p) * taille(atelier) < 9);
  if (rang >= 0) return { rang, contour };
  const cote = contour.findIndex((s, k) => {
    if (ouvert && k === contour.length - 1) return false;
    const suivant = contour[(k + 1) % contour.length];
    return distance(s, suivant) * taille(atelier) > 38 && distance(milieu(s, suivant), p) * taille(atelier) < 9;
  });
  if (cote < 0) return undefined;
  contour.splice(cote + 1, 0, milieu(contour[cote], contour[(cote + 1) % contour.length]));
  return { rang: cote + 1, contour };
}
export function commencer(atelier: Atelier, ev: PointerEvent) {
  if (atelier.prise || (ev.button !== 0 && ev.button !== 1)) return;
  ev.preventDefault();
  atelier.plan.focus({ preventScroll: true });
  const debut = local(atelier, ev), id = ev.pointerId;
  atelier.curseur = debut;
  const brut = versPlan(atelier, debut);
  const duTerrain = estDuTerrain(atelier.mode) && !atelier.points.length ? sommetSous(atelier, traceChoisi(atelier, atelier.mode)?.points ?? [], brut, seTraceParSonAxe(atelier.mode)) : undefined;
  if (ev.button === 1 || atelier.touches.has(' ')) atelier.prise = { type: 'plan', id, debut, centre: atelier.centre };
  else if (ev.altKey) return prendreReference(atelier, brut);
  else if (atelier.mode === 'caler') atelier.prise = { type: 'image', id, debut, coins: atelier.coins };
  else if (duTerrain) {
    atelier.rang = duTerrain.rang;
    atelier.prise = { type: 'terrain', id, debut, ...duTerrain };
  } else if (atelier.mode !== 'choisir') return poserPoint(atelier, viseePar(ev));
  else if (dedans(atelier)) {
    const poignees = atelier.interieur.poignees(), i = poignees.findIndex((p) => distance(p, brut) * taille(atelier) < 9);
    atelier.prise = i < 0 ? { type: 'plan', id, debut, centre: atelier.centre, clic: { batiment: viseePar(ev) } } : { type: 'dedans', id, debut, rang: i, de: poignees[i] };
  } else {
    const saisi = sommetSous(atelier, selection(atelier)?.contour ?? [], brut);
    if (saisi) {
      atelier.rang = saisi.rang;
      atelier.prise = { type: 'sommet', id, debut, ...saisi };
    } else atelier.prise = { type: 'plan', id, debut, centre: atelier.centre, clic: { batiment: viseePar(ev) } };
  }
  atelier.svg.setPointerCapture(id);
  atelier.plan.classList.add('ae-glisse');
  menu(atelier);
}
export function deplacer(atelier: Atelier, ev: PointerEvent) {
  if (atelier.prise && atelier.prise.id !== ev.pointerId) return;
  atelier.curseur = local(atelier, ev);
  if (atelier.prise) {
    const dx = (atelier.curseur.x - atelier.prise.debut.x) / taille(atelier), dy = (atelier.curseur.y - atelier.prise.debut.y) / taille(atelier);
    if (atelier.prise.type === 'plan') {
      if (atelier.prise.clic) {
        if (distance(atelier.curseur, atelier.prise.debut) <= 4) return;
        delete atelier.prise.clic;
      }
      atelier.centre = { x: atelier.prise.centre.x - dx, y: atelier.prise.centre.y - dy };
      return cadrer(atelier);
    }
    if (atelier.prise.type === 'image') {
      atelier.coins = atelier.prise.coins.map((p) => ({ x: p.x + dx, y: p.y + dy }));
      return montrerImage(atelier);
    }
  }
  dessiner(atelier);
}
export function finir(atelier: Atelier, ev: PointerEvent) {
  if (!atelier.prise || ev.pointerId !== atelier.prise.id) return;
  const action = atelier.prise;
  if (ev.type === 'pointerup') deplacer(atelier, ev);
  const dernierPoint = atelier.actif;
  atelier.prise = undefined;
  atelier.plan.classList.remove('ae-glisse');
  if (ev.type === 'pointerup' && action.type === 'plan' && action.clic) {
    if (dedans(atelier) && action.clic.batiment === atelier.etat.selection) atelier.interieur.ouvrirAu(versPlan(atelier, action.debut));
    else return choisir(atelier, action.clic.batiment);
  }
  menu(atelier);
  if (ev.type === 'pointerup' && action.type === 'dedans' && dernierPoint && distance(action.debut, local(atelier, ev)) > 2) return atelier.interieur.tirer(action.rang, xy(dernierPoint));
  if (ev.type !== 'pointerup' || (action.type !== 'sommet' && action.type !== 'terrain')) return;
  const bouge = distance(action.debut, local(atelier, ev)) > 2;
  if (estDuTerrain(atelier.mode)) {
    if (!bouge && action.contour.length === traceChoisi(atelier, atelier.mode)!.points.length) return;
    if (bouge && dernierPoint) action.contour[action.rang] = xy(dernierPoint);
    remplacerLeTrace(atelier, atelier.mode, formeDuTrace(atelier, atelier.mode, action.contour));
    atelier.rang = action.rang;
    return menu(atelier);
  }
  const e = selection(atelier)!;
  if (!bouge && action.contour.length === e.contour.length) return;
  const tire = action.contour[action.rang], vers = bouge && dernierPoint ? xy(dernierPoint) : tire;
  action.contour[action.rang] = vers;
  const suivis = action.contour.length === e.contour.length && vers !== tire ? suivreLeGlisser(emprisesDe(atelier.etat), tire, vers) : new Map<Emprise, Point[]>();
  const voisins = [...suivis].filter(([v]) => v !== e).map(([v, contour]) => {
    try { return verifierHabillages(atelier, atelier.options.trace.modifierContour(v, contour, atelier.repere)); } catch (erreur) { throw new Error(`${v.label || v.id} : ${texteDErreur(erreur)}`, { cause: erreur }); }
  });
  remplacer(atelier, atelier.options.trace.modifierContour(e, suivis.get(e) ?? action.contour, atelier.repere), ...voisins);
  atelier.rang = action.rang;
  menu(atelier);
}
