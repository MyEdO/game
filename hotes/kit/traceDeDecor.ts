/**
 * Le tracé des décors du kit (#5236) : un arbre de formes en mémoire, ses dégradés et ses flous, rendu en une chaîne SVG
 * sans écriture sur la page. Chaque décor nomme ses `id` d'un préfixe à lui.
 */
type Attributs = Record<string, string | number>;
export type Etapes = [number, string, number?][];
export interface Forme { tag: string; attrs: Attributs; enfants: (Forme | string)[] }

/** Pose une forme `tag` sous `parent`. */
export function el(parent: Forme, tag: string, attrs: Attributs = {}): Forme {
  const enfant = { tag, attrs, enfants: [] };
  parent.enfants.push(enfant);
  return enfant;
}

function tracer({ tag, attrs, enfants }: Forme): string {
  const attributs = Object.entries(attrs).map(([k, v]) => ` ${k}="${v}"`).join('');
  return enfants.length
    ? `<${tag}${attributs}>${enfants.map((e) => (typeof e === 'string' ? e : tracer(e))).join('')}</${tag}>`
    : `<${tag}${attributs}/>`;
}
/** Le dessin de `forme`, ses `id` et leurs renvois portés par `prefixe`. */
export const tracerSous = (prefixe: string, forme: Forme): string =>
  tracer(forme).replace(/ id="/g, ` id="${prefixe}`).replace(/url\(#(?!f-acier\))/g, `url(#${prefixe}`);

/** Les dégradés, droits et ronds, et les flous que porte `defs`. */
export function lumiere(defs: Forme) {
  function grad(id: string, stops: Etapes, attrs: Attributs = { x1: 0, y1: 0, x2: 0, y2: 1 }, type = 'linearGradient') {
    const g = el(defs, type, { id, ...attrs });
    for (const [offset, couleur, alpha] of stops) el(g, 'stop', { offset, 'stop-color': couleur, 'stop-opacity': alpha ?? 1 });
  }
  const radial = (id: string, stops: Etapes, attrs = { cx: .5, cy: .5, r: .5 }) => grad(id, stops, attrs, 'radialGradient');
  const flous = (forces: readonly number[]) => {
    for (const d of forces) el(el(defs, 'filter', { id: 'f' + d, x: '-40%', y: '-40%', width: '180%', height: '180%' }), 'feGaussianBlur', { stdDeviation: d === 1 ? .8 : d });
  };
  return { grad, radial, flous };
}

/** Un feu : trois flammes l'une dans l'autre, le pied en `x`, `y`. */
export function flammes(g: Forme, x: number, y: number, s = 1) {
  const f = el(g, 'g', { transform: `translate(${x},${y}) scale(${s})` });
  el(f, 'path', { d: 'M-22,0C-30,-22 -12,-34 -14,-58C0,-46 -2,-34 6,-50C12,-70 6,-78 4,-88C22,-70 30,-46 24,-28C30,-34 30,-42 30,-46C40,-26 34,-8 24,0Z', fill: '#f08a2c' });
  el(f, 'path', { d: 'M-12,0C-18,-16 -6,-26 -6,-42C4,-32 2,-24 8,-34C16,-22 20,-10 12,0Z', fill: '#ffd778' });
  el(f, 'path', { d: 'M-5,0C-8,-8 -2,-14 -1,-22C5,-14 8,-8 5,0Z', fill: '#fff3c8' });
  return f;
}

/** Le décor que `peindre` trace sur une toile de 1707 × 780, rognée à la vue et centrée ; ses coins et son bas se ferment
 *  sous l'interface. */
export function decorPeint(prefixe: string, peindre: (toile: Forme, lumieres: ReturnType<typeof lumiere>) => void): string {
  const W = 1280, H = 720;
  const cadre: Forme = { tag: 'svg', attrs: { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, enfants: [] };
  const lumieres = lumiere(el(cadre, 'defs'));
  lumieres.radial('vignette', [[.5, '#000', 0], [.82, '#000', .4], [1, '#000', .8]], { cx: .5, cy: .44, r: .74 });
  lumieres.grad('bas', [[0, '#000', 0], [1, '#000', .85]]);
  peindre(el(cadre, 'svg', { width: W, height: H, viewBox: '0 0 1707 780', preserveAspectRatio: 'xMidYMid slice' }), lumieres);
  el(cadre, 'rect', { width: W, height: H, fill: 'url(#vignette)' });
  el(cadre, 'rect', { y: H - 260, width: W, height: 260, fill: 'url(#bas)' });
  return tracerSous(prefixe, cadre);
}
