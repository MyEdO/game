/** La vue du plan et son image de fond. */
import { type Atelier, message, selection, taille, toit, versPlan } from './atelier';
import { poserLaPlanche } from '../surfaceDEdition';
import { emprisesDe, pilierDe, tourelles } from './ville';
import { chemin, distance, milieu, planTourelle } from './geometrie';
import { contourDuNiveau } from '../../../src/geometry/contour';
import { esc } from '../../kit/kit';
import { dessiner } from './dessin';
import type { Point } from './contrat';
import { stockageWeb } from '../../../src/hote/stockageWeb';

export function activerImage(atelier: Atelier) {
  atelier.bouton('entier').disabled = atelier.bouton('reduire').disabled = atelier.bouton('agrandir').disabled = atelier.entree('alpha').disabled = !atelier.coins.length;
  atelier.chercher<HTMLButtonElement>('[data-outil="caler"]').disabled = !atelier.coins.length;
}
export function montrerImage(atelier: Atelier) {
  const alpha = Number(atelier.entree('alpha').value);
  atelier.chercher('[data-opacite]').textContent = alpha + ' %';
  if (atelier.coins.length) poserLaPlanche(atelier.svg, atelier.source, { sur: 'scene', coins: atelier.coins, image: atelier.source, plan: 0, dessus: false, opacite: alpha / 100 }, (p) => [p.x, p.y]);
}
export function chargerImage(atelier: Atelier, url: string, initiale: boolean) {
  const ticket = ++atelier.chargement;
  const image = new Image();
  image.onload = () => {
    if (ticket !== atelier.chargement || !atelier.cadre.isConnected) {
      if (!initiale) URL.revokeObjectURL(url);
      return;
    }
    const w = image.naturalWidth, h = image.naturalHeight;
    const k = Math.min(atelier.largeur / w, atelier.plan.clientHeight / taille(atelier) / h);
    const [a, b, c, d, x, y] = initiale && atelier.fond.matrice ? atelier.fond.matrice : [k, 0, 0, k, atelier.centre.x - w * k / 2, atelier.centre.y - h * k / 2];
    atelier.coins = [[0, 0], [w, 0], [w, h], [0, h]].map(([u, v]) => ({ x: a * u + c * v + x, y: b * u + d * v + y }));
    if (atelier.source && atelier.source !== atelier.fond.url) URL.revokeObjectURL(atelier.source);
    atelier.source = url;
    activerImage(atelier);
    montrerImage(atelier);
  };
  image.onerror = () => {
    if (!initiale) URL.revokeObjectURL(url);
    if (ticket === atelier.chargement) message(atelier, 'Impossible de lire cette image.', true);
  };
  image.src = url;
}
export function redimensionnerImage(atelier: Atelier, k: number) {
  atelier.coins = atelier.coins.map((p) => ({ x: atelier.centre.x + (p.x - atelier.centre.x) * k, y: atelier.centre.y + (p.y - atelier.centre.y) * k }));
  montrerImage(atelier);
}
export function tracerFond(atelier: Atelier) {
  const murs = atelier.entree('murs').checked, toits = atelier.entree('toits').checked;
  const parId = new Map(emprisesDe(atelier.etat).map((e) => [e.id, e]));
  const sols: string[] = [], etages: string[] = [];
  const references = emprisesDe(atelier.etat).map((e) => {
    const retraits = murs && e.batisseur?.type === 'maisonMarchande' ? e.batisseur.retraitsDeNiveau : undefined;
    if (retraits?.length) {
      const traces = new Set([chemin(e.contour)]);
      const niveaux = new Set(retraits.map((r) => r.niveau));
      for (const niveau of [...niveaux].sort((a, b) => a - b)) {
        const trace = chemin(contourDuNiveau(e.contour, retraits, niveau, atelier.repere.metresPerTile));
        if (traces.has(trace)) continue;
        traces.add(trace);
        const couche = niveau === 0 ? sols : etages;
        couche.push(`<g data-batiment="${esc(e.id)}"><path class="${niveau === 0 ? 'ae-rdc' : 'ae-etage'}" d="M${trace}Z"/></g>`);
      }
    }
    const cheminToit = toits ? toit(atelier, e).map(([a, b]) => `M${a.x} ${a.y}L${b.x} ${b.y}`).join('') : '';
    const coiffes = toits ? tourelles(e).map((t) => planTourelle(t, t.radiusM / atelier.repere.metresPerTile, t.coiffe)).join('') : '';
    const style = e.batisseur?.type === 'cloture' ? ' style="fill:#38584fc0;stroke:#b7e1ce"' : '';
    const lien = pilierDe(e)?.portailVers;
    const autre = murs && lien && parId.get(lien.pilier);
    let portail = '';
    if (autre) {
      const { de, vers } = atelier.options.trace.axeDuPortail(e, autre);
      const m = milieu(de, vers), dx = vers.x - de.x, dy = vers.y - de.y;
      const k = Math.min(0.18, 0.4 / distance(de, vers));
      const sens = `M${m.x - dx * k} ${m.y - dy * k}L${m.x - dy * k} ${m.y + dx * k}L${m.x + dx * k} ${m.y + dy * k}`;
      portail = `<path style="stroke:#b7e1ce;stroke-width:2px" d="M${de.x} ${de.y}L${vers.x} ${vers.y}${sens}"/>`;
    }
    return `<g data-batiment="${esc(e.id)}">${murs ? `<polygon points="${chemin(e.contour)}"${style}/>` : ''}${portail}${cheminToit || coiffes ? `<path d="${cheminToit}${coiffes}"/>` : ''}</g>`;
  }).join('');
  const fond = etages.join('') + sols.join('') + references;
  if (fond !== atelier.fondTrace) atelier.calques.innerHTML = atelier.fondTrace = fond;
}
export function cadrer(atelier: Atelier) {
  const debut = versPlan(atelier, { x: 0, y: 0 });
  atelier.svg.setAttribute('viewBox', [debut.x, debut.y, atelier.largeur, Math.max(1, atelier.plan.clientHeight) / taille(atelier)].join(' '));
  const unite = 10 ** Math.floor(Math.log10(95 * atelier.repere.metresPerTile / taille(atelier)));
  const pas = [5, 2, 1].find((f) => f * unite * taille(atelier) / atelier.repere.metresPerTile <= 95) ?? 1;
  const regle = atelier.chercher('.ae-regle');
  regle.textContent = (pas * unite).toLocaleString('fr-FR') + ' m';
  regle.style.width = pas * unite * taille(atelier) / atelier.repere.metresPerTile + 'px';
  dessiner(atelier);
}
export function zoom(atelier: Atelier, k: number, position: Point = { x: atelier.plan.clientWidth / 2, y: atelier.plan.clientHeight / 2 }) {
  const p = versPlan(atelier, position);
  atelier.largeur = Math.max(atelier.fond.largeur / 400, Math.min(atelier.fond.largeur * 100, atelier.largeur * k));
  const q = versPlan(atelier, position);
  atelier.centre = { x: atelier.centre.x + p.x - q.x, y: atelier.centre.y + p.y - q.y };
  cadrer(atelier);
}
export function sauverVue(atelier: Atelier) {
  try { stockageWeb('sessionStorage')?.setItem(atelier.cleVue, JSON.stringify({ ...atelier.centre, largeur: atelier.largeur })); } catch { /* Stockage local indisponible. */ }
}
export function centrer(atelier: Atelier) {
  const e = selection(atelier);
  if (!e) return;
  ajuster(atelier, e.contour, 1.8);
}
export function ajuster(atelier: Atelier, contour: Point[], marge: number) {
  if (!contour.length) return;
  const x = contour.map((p) => p.x), y = contour.map((p) => p.y);
  const a = { x: Math.min(...x), y: Math.min(...y) }, b = { x: Math.max(...x), y: Math.max(...y) };
  atelier.centre = milieu(a, b);
  atelier.largeur = marge * Math.max(b.x - a.x, (b.y - a.y) * atelier.plan.clientWidth / Math.max(1, atelier.plan.clientHeight));
  cadrer(atelier);
}
