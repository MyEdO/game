/** La nuit au bivouac, sous un toit ou à bord. Les décisions viennent toutes de la fenêtre de repos.
 * MyEdO/game#5236, #6497. */
import type { ZonesDeLEcran, ZonesDeLaSuite } from '../../src/hote/ecran';
import type { Bouton, Choix, Entite, Element } from '../../src/hote/elements';
import { CADRES, cadreA, cartoucheAuTitre, ecran, place } from './ecran';
import { bouton, carteDeLEntite, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { esc, retour } from './kit';
import { hasard, melange } from './peinture';
import { rubrique } from './textes';

const choix = (e: Element): e is Choix => e.type === 'liste' || e.type === 'choix';

/** Une ligne par couchage offert. Chaque portrait porte la commande et le refus propres à ce dormeur. */
function couchages(heros: Entite[], d: DessinsDeLHote): string {
  const lits = new Map<string, string[]>();
  for (const h of heros) {
    const portrait = h.elements.find((e) => e.type === 'portrait');
    const image = portrait ? d.portrait(portrait.combattant) : '';
    for (const c of h.elements.filter(choix).filter((e) => e.id === 'couchage')) {
      for (const v of c.valeurs) {
        const nom = esc(h.nom + ' · ' + v.libelle);
        const cible = `<button type="button" class="dormeur" ${gesteDuBouton(v)} aria-label="${nom}"
          aria-pressed="${v.presse}" title="${v.refus ? esc(v.refus) : nom}"${v.refus !== null ? ' disabled' : ''}>
          ${image || esc(h.nom.slice(0, 1))}</button>`;
        const ligne = lits.get(v.libelle) ?? [];
        ligne.push(cible);
        lits.set(v.libelle, ligne);
      }
    }
  }
  if (!lits.size) return '';
  const lignes = [...lits].map(([nom, portraits]) => `<div class="couchage"><span class="rubrique">${esc(nom)}</span><div>${portraits.join('')}</div></div>`);
  return rubrique({ texte: 'Qui dort où' }) + `<div data-zone="groupe.heros">${lignes.join('')}</div>`;
}

/** Le bouton de fiche et les choix de repas sont voisins. Aucun bouton de pitance n’est dans celui de la fiche. */
function dormeur(h: Entite, d: DessinsDeLHote): string {
  const fiche = h.elements.filter((e) => !choix(e) && (e.type !== 'bouton' || e.id.startsWith('fiche/'))
    && (e.type !== 'puce' || !e.jeu));
  const reste = h.elements.filter((e) => !fiche.includes(e) && !(choix(e) && e.id === 'couchage'));
  return `<div class="carte-du-soir" data-zone="groupe.heros">${carteDeLEntite({ ...h, elements: fiche }, d)}
    ${dessinerLesElements(reste, d)}</div>`;
}

type Halte = Pick<ZonesDeLEcran, 'fenetre.titre' | 'fenetre.etape' | 'fenetre.corps' | 'fenetre.reglages' | 'fenetre.gestes' | 'groupe.heros' | 'groupe.gestes'> & Partial<ZonesDeLaSuite>;

export function halteDeNuit(z: Halte, d: DessinsDeLHote, disposition: string | undefined, avis: string): string {
  if (disposition !== 'repos') return '';
  const corps = z['fenetre.corps'];
  const paysage = corps.find((e) => e.type === 'paysage' && e.id === 'scene/paysage');
  const couches = paysage?.type === 'paysage' ? paysage.paysage : [];
  const camp = couches.includes('halte-feu');
  const auberge = couches.includes('halte-toit');
  const fond = camp || auberge ? decorDeNuit(camp) : d.paysage(couches);
  const elements = (es: Element[]) => dessinerLesElements(es, d);
  const nom = z['fenetre.titre'].map((l) => l.texte).join(' · ');
  const moment = corps.flatMap((e) => e.type === 'ligne' && e.id === 'scene/moment' ? [e.texte] : []).join('');
  const date = corps.flatMap((e) => e.type === 'ligne' && (e.id === 'scene/date' || e.id === 'scene/jour') ? [e.texte] : []).join(' · ');
  const titre = cartoucheAuTitre({ icone: d.icone(camp ? 'repos/campement' : 'repos/lit'), nom: esc(nom), sous: esc(date) });
  const aDroite = (e: Element) => e.id === 'repos/temps' || e.id === 'repos/note';
  const autres = corps.filter((e) => !aDroite(e) && !['scene/paysage', 'scene/ciel', 'scene/moment', 'scene/date', 'scene/jour'].includes(e.id));
  const detail = elements(autres) + elements(z['groupe.gestes'] ?? []) + elements(z['journal.lignes'] ?? []);
  const recit = detail
    ? cadreA(CADRES['colonne-gauche'], detail, { ruban: esc(moment), fond: 'bois', classe: 'etape-de-nuit' })
    : `<div class="recit-du-soir ombre" ${place(CADRES.recit)}>${esc(moment)}</div>`;
  const gestes = z['fenetre.gestes'];
  const fermer = gestes.find((e): e is Bouton => e.type === 'bouton' && e.id.startsWith('fenetreFermer'));
  const sortie = fermer ? retour(esc(fermer.libelle), d.icone('interface/revenir'),
    `${place(CADRES.retour)} ${gesteDuBouton(fermer)}${fermer.refus !== null ? ' disabled title="' + esc(fermer.refus) + '"' : ''}`) : '';
  const suite = gestes.filter((g) => g !== fermer).map((g) => {
    if (g.type !== 'bouton') return elements([g]);
    const principal = g.focus || (g.id.startsWith('fenetreValider') && g.refus === null);
    return bouton({ ...g, focus: principal }, d, principal ? 'appel' : 'moyenne');
  }).join('');
  const nuit = cadreA(CADRES['colonne-droite'], `<div class="choix-de-nuit">
    ${avis}${elements(z['fenetre.etape'])}<div data-zone="fenetre.reglages">${elements(z['fenetre.reglages'])}</div>
    ${couchages(z['groupe.heros'], d)}${elements(corps.filter(aDroite))}</div>
    <div data-zone="fenetre.gestes">${suite}</div>`, { ruban: 'La nuit', fond: 'bois', classe: 'passer-la-nuit' });
  const cadres = `<div class="decor-de-nuit" aria-hidden="true">${fond}</div>${titre}${recit}${nuit}<div data-zone="fenetre.gestes">${sortie}</div>`;
  const cartes = z['groupe.heros'].map((h) => dormeur(h, d));
  return `<div class="halte-de-nuit">${ecran({ nom, classe: 'lieu', cadres, socle: { cartes } })}</div>`;
}

/** Dessins de lieux-et-nuit, #4411. Un seul tracé en mémoire par halte, sans écriture sur la page. */
type Attributs = Record<string, string | number>;
interface Forme { tag: string; attrs: Attributs; enfants: Forme[]; extra?: string }
function el(parent: Forme, tag: string, attrs: Attributs = {}): Forme {
  const enfant = { tag, attrs, enfants: [] };
  parent.enfants.push(enfant);
  return enfant;
}

function tracer({ tag, attrs, enfants, extra = '' }: Forme): string {
  const attributs = Object.entries(attrs).map(([k, v]) => ` ${k}="${v}"`).join('');
  return enfants.length || extra
    ? `<${tag}${attributs}>${enfants.map(tracer).join('')}${extra}</${tag}>`
    : `<${tag}${attributs}/>`;
}

const sapin = (g: Forme, x: number, y: number, h: number, fill: string) => {
  const w = h * .34; let d = `M${x},${y - h}`; const n = 5;
  for (let k = 1; k <= n; k++) { const yy = y - h + h * .94 * k / n, ww = w * k / n; d += `L${x + ww * .55},${yy - h * .035}L${x + ww},${yy}L${x + ww * .35},${yy - h * .02}`; }
  for (let k = n; k >= 1; k--) { const yy = y - h + h * .94 * k / n, ww = w * k / n; d += `L${x - ww * .35},${yy - h * .02}L${x - ww},${yy}L${x - ww * .55},${yy - h * .035}`; }
  el(g, 'path', { d: d + `L${x - w * .06},${y - h * .06}L${x - w * .06},${y}L${x + w * .06},${y}L${x + w * .06},${y - h * .06}Z`, fill });
};
/* un personnage en silhouette. pose : debout, assis, accroupi, couche. coiffe : chapeau, capuche, chignon, bonnet, casque */
function perso(g: Forme, x: number, y: number, h: number, { pose = 'debout', fill = '#0b0806', coiffe = '', vers = 1, extra = '' } = {}) {
  const f = el(g, 'g', { transform: `translate(${x},${y}) scale(${vers * h / 100},${h / 100})`, fill });
  if (pose === 'couche') {
    el(f, 'path', { d: 'M-52,0C-50,-16 -30,-20 -6,-19C22,-18 46,-15 54,-6C56,-2 54,0 50,0Z' });
    el(f, 'circle', { cx: -58, cy: -10, r: 9 });
    return f;
  }
  const hy = pose === 'debout' ? -88 : pose === 'assis' ? -64 : -52;
  if (pose === 'debout') el(f, 'path', { d: 'M-15,0C-18,-28 -19,-54 -13,-72C-9,-78 9,-78 13,-72C19,-54 18,-28 15,0Z' });
  if (pose === 'assis') el(f, 'path', { d: 'M-14,0L-15,-30C-16,-42 -13,-52 -9,-56C-5,-59 6,-59 10,-55C14,-50 15,-40 14,-30L30,-28C35,-27 36,-22 35,-16L34,0L24,0L24,-14L6,-12L4,0Z' });
  if (pose === 'accroupi') el(f, 'path', { d: 'M-16,0C-20,-18 -18,-36 -11,-44C-6,-48 7,-47 11,-42C16,-35 18,-26 26,-20C30,-16 30,-8 26,0Z' });
  el(f, 'circle', { cx: 0, cy: hy, r: 10.5 });
  if (coiffe === 'chapeau') el(f, 'path', { d: `M-19,${hy - 5}L19,${hy - 5}L18,${hy - 2}L-18,${hy - 2}ZM-9,${hy - 5}C-9,${hy - 20} 9,${hy - 20} 9,${hy - 5}Z` });
  if (coiffe === 'capuche') el(f, 'path', { d: `M-12,${hy + 10}C-16,${hy - 6} -8,${hy - 17} 0,${hy - 17}C8,${hy - 17} 16,${hy - 6} 12,${hy + 10}Z` });
  if (coiffe === 'chignon') el(f, 'circle', { cx: -2, cy: hy - 14, r: 5.5 });
  if (coiffe === 'bonnet') el(f, 'path', { d: `M-11,${hy - 2}C-11,${hy - 18} 11,${hy - 18} 11,${hy - 2}Z` });
  if (coiffe === 'casque') el(f, 'path', { d: `M-12,${hy - 1}C-12,${hy - 17} 12,${hy - 17} 12,${hy - 1}ZM-1.500,${hy - 22}h3v8h-3z` });
  f.extra = extra;
  return f;
}
function flammes(g: Forme, x: number, y: number, s = 1) {
  const f = el(g, 'g', { transform: `translate(${x},${y}) scale(${s})` });
  el(f, 'path', { d: 'M-22,0C-30,-22 -12,-34 -14,-58C0,-46 -2,-34 6,-50C12,-70 6,-78 4,-88C22,-70 30,-46 24,-28C30,-34 30,-42 30,-46C40,-26 34,-8 24,0Z', fill: '#f08a2c' });
  el(f, 'path', { d: 'M-12,0C-18,-16 -6,-26 -6,-42C4,-32 2,-24 8,-34C16,-22 20,-10 12,0Z', fill: '#ffd778' });
  el(f, 'path', { d: 'M-5,0C-8,-8 -2,-14 -1,-22C5,-14 8,-8 5,0Z', fill: '#fff3c8' });
  return f;
}

const nuits = new Map<boolean, string>();
function decorDeNuit(camp: boolean): string {
  const cache = nuits.get(camp);
  if (cache) return cache;
  const W = 1280, H = 720;
  const S: Forme = { tag: 'svg', attrs: { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 1280 720', preserveAspectRatio: 'xMidYMid slice' }, enfants: [] };
  const defs = el(S, 'defs');
  type Etapes = [number, string, number?][];
  function grad(id: string, stops: Etapes, attrs: Attributs = { x1: 0, y1: 0, x2: 0, y2: 1 }, type = 'linearGradient') {
    const g = el(defs, type, { id, ...attrs });
    for (const [offset, couleur, alpha] of stops) el(g, 'stop', { offset, 'stop-color': couleur, 'stop-opacity': alpha ?? 1 });
  }
  const radial = (id: string, stops: Etapes, attrs = { cx: .5, cy: .5, r: .5 }) => grad(id, stops, attrs, 'radialGradient');
  for (const d of [1, 2, 4, 6, 8, 18]) {
    const flou = el(defs, 'filter', { id: 'f' + d, x: '-40%', y: '-40%', width: '180%', height: '180%' });
    el(flou, 'feGaussianBlur', { stdDeviation: d === 1 ? .8 : d });
  }
  radial('vignette', [[.5, '#000', 0], [.82, '#000', .4], [1, '#000', .8]], { cx: .5, cy: .44, r: .74 });
  grad('bas', [[0, '#000', 0], [1, '#000', .85]]);
  grad('haut', [[0, '#000', .6], [1, '#000', 0]]);
  const toile = () => el(S, 'svg', { width: W, height: H, viewBox: '0 0 1707 780', preserveAspectRatio: 'xMidYMid slice' });
  const fermer = () => {
    el(S, 'rect', { width: W, height: H, fill: 'url(#vignette)' });
    el(S, 'rect', { y: H - 260, width: W, height: 260, fill: 'url(#bas)' });
  };
  radial('lueur', [[0, '#ffdf9a', .9], [.16, '#ffb65a', .55], [.45, '#e07a2c', .2], [1, '#e07a2c', 0]]);
  radial('coeur', [[0, '#fff3c8', .95], [.3, '#ffc76e', .6], [1, '#ff9a3a', 0]]);
  /* silhouettes éclairées d'un côté : le feu est à gauche (rimG) ou à droite (rimD) */
  const rims = (clair: string, sombre: string) => { grad('rimG', [[0, clair], [.42, sombre], [1, sombre]], { x1: 0, y1: 0, x2: 1, y2: 0 }); grad('rimD', [[0, sombre], [.58, sombre], [1, clair]], { x1: 0, y1: 0, x2: 1, y2: 0 }); };
  if (camp) {
    /* Le décor du bivouac : la clairière de la halte du soir, sous la nuit de gel (`../rendu.js`, gabarit `lieu-et-voyage`). */
    rims('#e09a48', '#0b0806');
    grad('ciel', [[0, '#070a18'], [.38, '#121a3c'], [.74, '#2c3566'], [1, '#575a8c']]);
    grad('sol', [[0, '#24253a'], [.35, '#17161f'], [1, '#07060a']]);
    grad('toile', [[0, '#3a2a1e'], [.55, '#8a5c34'], [1, '#c98a48']], { x1: 0, y1: 0, x2: 1, y2: 0 });
    radial('halo', [[0, '#dfe6ff', .5], [.4, '#8f9ad8', .14], [1, '#8f9ad8', 0]]);
    el(S, 'rect', { width: W, height: 410, fill: 'url(#ciel)' });
    { // la voûte : étoiles, voie lactée, lune
      const r = hasard(11);
      el(S, 'ellipse', { cx: 606, cy: 120, rx: 760, ry: 70, fill: '#8f9ad8', opacity: .1, filter: 'url(#f18)', transform: 'rotate(-12 606 120)' });
      for (let n = 0; n < 420; n++) { const x = r() * W, y = r() * 370, s = r(); el(S, 'circle', { cx: x, cy: y, r: .35 + s * s * 1.5, fill: s > .93 ? '#fff1cf' : '#e4e9ff', opacity: (.25 + r() * .75) * (1 - y / 490) }); }
      el(S, 'circle', { cx: 454, cy: 74, r: 90, fill: 'url(#halo)' });
      el(S, 'path', { d: 'M454,44A30,30 0 1 0 484,74A23,23 0 0 1 454,44Z', fill: '#f3ecd4' });
      for (const [x, y, w] of [[266, 270, 300], [766, 220, 380], [1166, 300, 280], [546, 310, 420]]) el(S, 'ellipse', { cx: x, cy: y, rx: w, ry: 9, fill: '#4a4f86', opacity: .3, filter: 'url(#f8)' });
    }
    { // les lointains
      const r = hasard(4); const crete = (y0: number, amp: number, pas: number, seed: number) => { const q = hasard(seed); let d = `M0,${H}L0,${y0}`; for (let x = 0; x <= W + pas; x += pas) d += `L${x},${y0 - q() * amp}L${x + pas * .5},${y0 - q() * amp * .35}`; return d + `L${W},${H}Z`; };
      el(S, 'path', { d: crete(362, 86, 96, 3), fill: '#3a4070' });
      el(S, 'path', { d: crete(378, 40, 150, 8), fill: '#272c54' });
      el(S, 'rect', { y: 350, width: W, height: 90, fill: '#7a82c0', opacity: .28, filter: 'url(#f18)' });
      const g = el(S, 'g');
      for (let n = 0; n < 190; n++) { const x = r() * W; let h = 44 + r() * 86; if (x > -29 && x < 146) h = 26 + r() * 22; sapin(g, x, 402 + r() * 10, h, melange('#0d1022', '#1a2040', r())); }
    }
    el(S, 'rect', { y: 398, width: W, height: H - 398, fill: 'url(#sol)' });
    el(S, 'rect', { y: 388, width: W, height: 60, fill: '#8a90c8', opacity: .2, filter: 'url(#f8)' });
    el(S, 'path', { d: 'M-64,422C-14,388 36,380 76,382C126,384 166,400 206,422Z', fill: '#0d0e18' }); // la butte
    el(S, 'path', { d: 'M1493,440C1346,450 1166,490 936,610L1126,610C1266,530 1386,490 1493,475Z', fill: '#1d1b24', opacity: .9 }); // le chemin
    // le feu éclaire la clairière
    el(S, 'ellipse', { cx: 646, cy: 555, rx: 680, ry: 210, fill: 'url(#lueur)', style: 'mix-blend-mode:screen' });
    el(S, 'ellipse', { cx: 646, cy: 560, rx: 330, ry: 90, fill: 'url(#lueur)', style: 'mix-blend-mode:screen', opacity: .8 });
    el(S, 'ellipse', { cx: 646, cy: 440, rx: 420, ry: 260, fill: 'url(#lueur)', style: 'mix-blend-mode:screen', opacity: .32 });
    { // herbes du sol
      const r = hasard(21); const g = el(S, 'g', { stroke: '#050508', 'stroke-width': 1.2, fill: 'none', opacity: .8 });
      for (let n = 0; n < 240; n++) { const x = r() * W, y = 420 + r() * 170; el(g, 'path', { d: `M${x},${y}q2,-${5 + r() * 6} 4,0q2,-${4 + r() * 5} 4,0` }); }
    }
    const G = el(S, 'g');
    // la roche du guet
    el(G, 'path', { d: 'M816,482L838,440L868,422L922,418L952,440L968,482Z', fill: '#16161f' });
    el(G, 'path', { d: 'M816,482L838,440L868,422L876,440L854,482Z', fill: '#4a3222', opacity: .8 });
    perso(G, 896, 420, 66, { coiffe: 'casque', fill: '#ffe2a6', extra: '<path d="M17,-2L21,-98" stroke="#ffe2a6" stroke-width="3" fill="none"/>' }).attrs.opacity = .34;
    // la tente
    el(G, 'ellipse', { cx: 226, cy: 510, rx: 86, ry: 9, fill: '#000', opacity: .5, filter: 'url(#f2)' });
    el(G, 'path', { d: 'M158,510L222,416L248,510Z', fill: '#17120f' });
    el(G, 'path', { d: 'M222,416L298,510L248,510Z', fill: 'url(#toile)' });
    el(G, 'path', { d: 'M254,510L264,472L278,510Z', fill: '#120c08' });
    el(G, 'path', { d: 'M222,416L222,408M298,510L326,518M158,510L136,518', stroke: '#0a0705', 'stroke-width': 1.6 });
    // la diligence dételée, au bord du chemin
    {
      const g = el(G, 'g', { fill: '#08070a' });
      el(g, 'ellipse', { cx: 1026, cy: 536, rx: 90, ry: 8, opacity: .55, filter: 'url(#f2)' });
      el(g, 'path', { d: 'M964,462h118c5,0 8,3 8,8v40h-134v-40c0,-5 3,-8 8,-8zM958,456h130v7h-130zM982,444h34v12h-34zM1026,440h44v16h-44zM1090,490l44,22v5l-44,-14z' });
      el(g, 'rect', { x: 976, y: 472, width: 22, height: 20, fill: '#d99a48', opacity: .55 });
      for (const cx of [986, 1062]) { el(g, 'circle', { cx, cy: 516, r: 21, fill: 'none', stroke: '#08070a', 'stroke-width': 4 }); for (let a = 0; a < 6; a++) el(g, 'path', { d: `M${cx},516L${cx + 20 * Math.cos(a * Math.PI / 3)},${516 + 20 * Math.sin(a * Math.PI / 3)}`, stroke: '#08070a', 'stroke-width': 2 }); }
      const cheval = (x: number, y: number, s: number) => { const c = el(G, 'g', { transform: `translate(${x},${y}) scale(${s})`, fill: '#0a090c' }); el(c, 'path', { d: 'M-40,-52C-20,-60 14,-60 30,-54C36,-66 44,-80 52,-86L60,-84L58,-76C66,-70 70,-62 68,-56L60,-56C54,-56 50,-52 46,-44C44,-34 38,-28 30,-26L32,0L26,0L22,-24L-22,-24L-26,0L-32,0L-32,-26C-40,-30 -44,-40 -40,-52ZM-40,-50C-50,-44 -52,-30 -50,-16L-46,-16C-46,-28 -44,-38 -38,-44Z' }); };
      cheval(1206, 530, .82);
    }
    // le feu
    {
      const x = 646, y = 548;
      el(G, 'ellipse', { cx: x, cy: y + 4, rx: 50, ry: 13, fill: '#1a1210' });
      for (let a = 0; a < 9; a++) { const t = a / 9 * Math.PI * 2; el(G, 'ellipse', { cx: x + 46 * Math.cos(t), cy: y + 4 + 12 * Math.sin(t), rx: 8, ry: 5.5, fill: Math.sin(t) > 0 ? '#2a2422' : '#5a4636' }); }
      el(G, 'circle', { cx: x, cy: y - 34, r: 120, fill: 'url(#coeur)', style: 'mix-blend-mode:screen', opacity: .8 });
      el(G, 'path', { d: `M${x - 34},${y + 2}L${x + 26},${y - 12}M${x + 34},${y + 2}L${x - 26},${y - 12}M${x - 6},${y + 6}L${x + 4},${y - 16}`, stroke: '#1c110b', 'stroke-width': 8, 'stroke-linecap': 'round' });
      flammes(G, x, y - 4, .82);
      const r = hasard(2); for (let n = 0; n < 26; n++) el(G, 'circle', { cx: x - 30 + r() * 60, cy: y - 80 - r() * 150, r: .8 + r() * 1.2, fill: '#ffc76e', opacity: .3 + r() * .6 });
    }
    // la couche vide, le mannequin d'exercice
    el(G, 'path', { d: 'M334,566c-2,-12 6,-18 18,-18l66,2c10,0 14,6 14,14l-2,6z', fill: '#4a3120' });
    el(G, 'path', { d: 'M418,550c10,0 14,6 14,14l-2,6l-14,0z', fill: '#a06a38' });
    el(G, 'ellipse', { cx: 342, cy: 556, rx: 11, ry: 8, fill: '#6a5038' });
    el(G, 'path', { d: 'M771,560L771,486M748,504L794,504M771,486a9,9 0 1 0 .1,0', stroke: '#1a100a', 'stroke-width': 7, 'stroke-linecap': 'round', fill: '#1a100a' });
    el(G, 'path', { d: 'M767,560L767,490M748,501L770,501', stroke: '#c98a48', 'stroke-width': 1.6, opacity: .8 });
    // les héros dans la clairière
    perso(G, 58, 384, 62, { coiffe: 'capuche', fill: '#080a14' });
    el(G, 'ellipse', { cx: 556, cy: 562, rx: 40, ry: 7, fill: '#000', opacity: .5, filter: 'url(#f2)' });
    perso(G, 546, 560, 86, { pose: 'assis', fill: 'url(#rimD)', extra: '<path d="M14,-36l24,-7 4,12 -24,7z" fill="#e9d6a6"/><path d="M-16,0h22v-9h-22z" fill="#0b0806"/>' });
    // premier plan : lisière sombre
    {
      const g = el(S, 'g', { fill: '#030305' });
      sapin(g, -224, 770, 640, '#030305'); sapin(g, 1502, 790, 560, '#030305');
      const r = hasard(9); for (let n = 0; n < 90; n++) { const x = r() * 250 + (n % 2 ? -214 : 1243), y = 610 + r() * 140; el(g, 'path', { d: `M${x},${y}q3,-${14 + r() * 20} 6,0` }); }
    }
    fermer();
    el(S, 'rect', { width: 306, height: 230, fill: 'url(#haut)', opacity: .5 });
  } else {
    {
      const S = toile(), W = 1707, H = 780;
      rims('#f0a850', '#0c0705');
      grad('mur', [[0, '#1d120a'], [.5, '#3a2413'], [1, '#4a2e17']]);
      grad('plancher', [[0, '#4a2e18'], [.4, '#2c1a0e'], [1, '#0c0705']]);
      grad('hotte', [[0, '#120b07'], [1, '#2a1a10']]);
      grad('comptoir', [[0, '#3a2414'], [1, '#150c07']]);
      radial('chandelle', [[0, '#ffe7a8', .9], [.25, '#ffb85c', .4], [1, '#ffb85c', 0]]);
      const SOL = 470;
      el(S, 'rect', { width: W, height: SOL, fill: 'url(#mur)' });
      el(S, 'rect', { y: SOL, width: W, height: H - SOL, fill: 'url(#plancher)' });
      { // colombages du fond, poutres du plafond, lames du plancher
        const g = el(S, 'g', { fill: '#170d07' });
        for (let x = 470; x < W; x += 172) el(g, 'rect', { x, y: 40, width: 15, height: SOL - 40 });
        el(g, 'rect', { x: 0, y: 0, width: W, height: 46 });
        el(g, 'rect', { x: 0, y: 46, width: W, height: 6, fill: '#3a2414' });
        for (let k = 0; k < 9; k++) { const x = 380 + k * 150; el(g, 'path', { d: `M${x},0L${x + 34},0L${860 + (x - 860) * .72 + 22},46L${860 + (x - 860) * .72},46Z`, fill: '#0d0704' }); }
        const p = el(S, 'g', { stroke: '#0c0604', 'stroke-width': 1.4, opacity: .7 });
        for (let k = -14; k <= 14; k++) el(p, 'path', { d: `M${860 + k * 70},${SOL}L${860 + k * 230},${H}` });
        el(S, 'rect', { y: SOL - 3, width: W, height: 6, fill: '#0f0805' });
      }
      el(S, 'ellipse', { cx: 880, cy: 520, rx: 700, ry: 300, fill: 'url(#lueur)', style: 'mix-blend-mode:screen', opacity: .75 });
      // le tapis de la grande qualité, sous les tables
      const G = el(S, 'g');
      // la galerie des chambres, à l'étage
      {
        const g = el(G, 'g');
        el(g, 'rect', { x: 1040, y: 52, width: 667, height: 196, fill: '#24160c' });
        for (const [x, ouverte] of [[1108, 0], [1262, 1], [1416, 0], [1570, 0]]) {
          el(g, 'path', { d: `M${x},248V150a36,36 0 0 1 72,0V248Z`, fill: ouverte ? '#e8a850' : '#120a06', stroke: '#0c0604', 'stroke-width': 3 });
          if (!ouverte) el(g, 'circle', { cx: x + 60, cy: 196, r: 2.5, fill: '#c9a44c' });
        }
        el(g, 'circle', { cx: 1298, cy: 190, r: 120, fill: 'url(#chandelle)', style: 'mix-blend-mode:screen', opacity: .55 });
        perso(g, 1298, 248, 78, { fill: '#120a06' });
        // la lanterne du palier
        el(g, 'path', { d: 'M1220,52v52', stroke: '#0c0604', 'stroke-width': 2 });
        el(g, 'path', { d: 'M1211,104h18l3,22h-24z', fill: '#ffd98a' });
        el(g, 'circle', { cx: 1220, cy: 116, r: 70, fill: 'url(#chandelle)', style: 'mix-blend-mode:screen', opacity: .7 });
        // le plancher de la galerie et sa balustrade
        el(g, 'rect', { x: 1040, y: 204, width: 667, height: 5, fill: '#0f0805' });
        for (let x = 1050; x < 1707; x += 17) el(g, 'rect', { x, y: 208, width: 4, height: 40, fill: '#0f0805' });
        el(g, 'rect', { x: 1026, y: 246, width: 681, height: 18, fill: '#150c07' });
        el(g, 'rect', { x: 1026, y: 264, width: 681, height: 3, fill: '#4a2e17' });
        for (const x of [1040, 1392]) el(g, 'rect', { x, y: 264, width: 16, height: SOL - 264, fill: '#150c07' });
        // l'escalier, à droite
        let d = 'M1707,264'; for (let k = 0; k < 9; k++) d += `L${1700 - k * 15},${264 + k * 23}L${1700 - (k + 1) * 15},${264 + k * 23}`; el(g, 'path', { d: d + `L1565,${SOL}L1707,${SOL}Z`, fill: '#1a0f08' });
        el(g, 'path', { d: `M1690,222L1556,${SOL - 40}`, stroke: '#0f0805', 'stroke-width': 5 });
      }
      // l'âtre et sa hotte
      {
        const x = 880;
        el(G, 'path', { d: `M${x - 62},46L${x + 62},46L${x + 150},300L${x - 150},300Z`, fill: 'url(#hotte)' });
        el(G, 'rect', { x: x - 158, y: 300, width: 316, height: 14, fill: '#0f0805' });
        el(G, 'rect', { x: x - 150, y: 314, width: 13, height: SOL - 314, fill: '#0f0805' });
        el(G, 'rect', { x: x + 137, y: 314, width: 13, height: SOL - 314, fill: '#0f0805' });
        el(G, 'rect', { x: x - 137, y: 314, width: 274, height: SOL - 314, fill: '#0a0503' });
        el(G, 'circle', { cx: x, cy: 420, r: 150, fill: 'url(#coeur)', style: 'mix-blend-mode:screen' });
        el(G, 'path', { d: `M${x - 137},346H${x + 137}`, stroke: '#0f0805', 'stroke-width': 3 });
        el(G, 'path', { d: `M${x + 44},346v40`, stroke: '#0f0805', 'stroke-width': 2 });
        flammes(G, x - 6, SOL - 12, 1.05);
        el(G, 'path', { d: `M${x + 22},386h44l-5,34h-34z`, fill: '#0c0705' });
        el(G, 'path', { d: `M${x - 176},${SOL - 14}h352l14,34h-380z`, fill: '#2a1b12' });
        el(G, 'path', { d: `M${x - 176},${SOL - 14}h352v5h-352z`, fill: '#6a4426' });
      }
      // le comptoir, ses fûts, l'aubergiste
      {
        const g = el(G, 'g');
        for (const cx of [540, 640]) { el(g, 'circle', { cx, cy: 356, r: 40, fill: '#20130a', stroke: '#0c0604', 'stroke-width': 5 }); el(g, 'circle', { cx, cy: 356, r: 27, fill: 'none', stroke: '#0c0604', 'stroke-width': 2 }); el(g, 'circle', { cx, cy: 368, r: 4.5, fill: '#9c2a1a' }); }
        perso(g, 600, 470, 150, { coiffe: 'chignon', fill: '#0c0705' });
        el(g, 'rect', { x: 484, y: 398, width: 300, height: 12, fill: '#5a3a20' });
        el(g, 'path', { d: `M484,410h300l14,${H - 410}h-314z`, fill: 'url(#comptoir)' });
        for (const x of [560, 636, 712]) el(g, 'path', { d: `M${x},414v230`, stroke: '#0c0604', 'stroke-width': 2, opacity: .6 });
        for (const x of [520, 742]) { el(g, 'path', { d: `M${x},380h15v18h-15zM${x + 15},384h5v9h-5`, fill: '#d9b98a', stroke: '#d9b98a', 'stroke-width': 1.5 }); }
        el(g, 'path', { d: 'M668,366v32M668,366', stroke: '#f3ecd4', 'stroke-width': 4 }); el(g, 'circle', { cx: 668, cy: 356, r: 44, fill: 'url(#chandelle)', style: 'mix-blend-mode:screen' }); el(g, 'path', { d: 'M668,366c-4,-6 0,-9 0,-14c4,5 4,8 0,14z', fill: '#ffe7a8' });
        perso(g, 716, 560, 132, { coiffe: 'bonnet', fill: '#0c0705' });
      }
      // une table ronde, ses convives, sa chandelle
      const table = (x: number, y: number, rx: number, convives: { dx: number; derriere?: boolean; h?: number; coiffe: string; fill: string; vers: number }[]) => {
        el(G, 'ellipse', { cx: x, cy: y + 62, rx: rx * 1.1, ry: 14, fill: '#000', opacity: .5, filter: 'url(#f4)' });
        convives.filter((c) => c.derriere).forEach((c) => perso(G, x + c.dx, y + 26, c.h ?? 92, { pose: 'assis', ...c }));
        el(G, 'path', { d: `M${x - 6},${y}h12v58h20v5h-52v-5h20z`, fill: '#0c0705' });
        el(G, 'ellipse', { cx: x, cy: y + 5, rx, ry: rx * .2, fill: '#0c0705' });
        el(G, 'ellipse', { cx: x, cy: y, rx, ry: rx * .2, fill: '#5a3a20' });
        el(G, 'ellipse', { cx: x, cy: y, rx: rx * .8, ry: rx * .14, fill: '#8a5a30', opacity: .6 });
        el(G, 'circle', { cx: x, cy: y - 22, r: 46, fill: 'url(#chandelle)', style: 'mix-blend-mode:screen' });
        el(G, 'path', { d: `M${x},${y - 2}v-16`, stroke: '#f3ecd4', 'stroke-width': 3.5 }); el(G, 'path', { d: `M${x},${y - 18}c-4,-6 0,-9 0,-13c4,4 4,7 0,13z`, fill: '#ffe7a8' });
        convives.filter((c) => !c.derriere).forEach((c) => perso(G, x + c.dx, y + 70, c.h ?? 100, { pose: 'assis', ...c }));
      };
      // le box du barbier, sous la galerie
      {
        el(G, 'rect', { x: 1408, y: 300, width: 150, height: SOL - 300, fill: '#150c07', opacity: .55 });
        perso(G, 1492, 470, 104, { pose: 'assis', coiffe: 'chapeau', fill: '#0c0705', vers: 1 });
        perso(G, 1612, 470, 100, { pose: 'assis', coiffe: 'chignon', fill: '#0c0705', vers: -1 });
        el(G, 'circle', { cx: 1552, cy: 404, r: 50, fill: 'url(#chandelle)', style: 'mix-blend-mode:screen' });
        el(G, 'rect', { x: 1522, y: 424, width: 62, height: 6, fill: '#5a3a20' }); el(G, 'rect', { x: 1548, y: 430, width: 8, height: 40, fill: '#0c0705' });
        el(G, 'path', { d: 'M1552,424v-14', stroke: '#f3ecd4', 'stroke-width': 3 }); el(G, 'path', { d: 'M1552,410c-4,-6 0,-9 0,-13c4,4 4,7 0,13z', fill: '#ffe7a8' });
        el(G, 'path', { d: 'M1528,424v-10h20v10zM1533,414c0,-7 10,-7 10,0', fill: '#2a1810', stroke: '#2a1810', 'stroke-width': 2 });
      }
      table(1010, 540, 84, [{ dx: -58, derriere: true, coiffe: 'capuche', fill: '#0c0705', vers: 1 }, { dx: 46, derriere: true, coiffe: 'chapeau', fill: '#0c0705', vers: -1 }, { dx: 96, fill: '#0c0705', vers: -1, coiffe: 'bonnet' }]);
      table(1290, 566, 78, [{ dx: -36, derriere: true, coiffe: 'bonnet', fill: '#0c0705', vers: 1 }, { dx: 52, derriere: true, coiffe: 'chapeau', fill: '#0c0705', vers: -1 }]);
      { // les dés et les pièces, le tabouret libre
        const g = el(G, 'g', { fill: '#f1e6cc' });
        el(g, 'rect', { x: 1262, y: 560, width: 7, height: 7, transform: 'rotate(18 1265 563)' }); el(g, 'rect', { x: 1276, y: 566, width: 7, height: 7, transform: 'rotate(-12 1279 569)' });
        for (const [x, y] of [[1318, 562], [1326, 566], [1244, 568]]) el(g, 'ellipse', { cx: x, cy: y, rx: 5, ry: 2, fill: '#e2c06a' });
        el(G, 'path', { d: 'M1262,632h56v7h-8l4,40h-6l-5,-34h-26l-5,34h-6l4,-40h-8z', fill: '#0c0705' });
        el(G, 'ellipse', { cx: 1290, cy: 632, rx: 30, ry: 7, fill: '#ffe2a6', opacity: .5, filter: 'url(#f4)' });
      }

    }
    fermer();
    el(S, 'rect', { width: 420, height: H, fill: '#000', opacity: .28 });
  }
  const prefixe = camp ? 'bivouac-' : 'auberge-';
  const svg = tracer(S).replace(/ id="/g, ' id="' + prefixe).replace(/url\(#/g, 'url(#' + prefixe);
  nuits.set(camp, svg);
  return svg;
}
