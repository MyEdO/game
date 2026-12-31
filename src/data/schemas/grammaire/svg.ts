/**
 * LE DESSIN `svg` D'UNE DONNÉE (#3111, #6433, #6432) : un document SVG nu, dans le repère que sa nature impose. Le refus
 * (`refusDeSvg`) que tout schéma qui porte un dessin compose, paramétré par le repère.
 */

/** Le cadre d'un repère : le `viewBox` exact de coin (`x`, `y`), `largeur` × `hauteur`. */
interface CadreDeRepere {
  readonly x: number;
  readonly y: number;
  readonly largeur: number;
  readonly hauteur: number;
}

/** Les repères à `viewBox` exact : celui de la figurine (sol en y = 0), celui de la tête (`tete`, origine au centre du
 *  visage), celui de la coiffure, le repère de la tête prolongé vers le bas pour la barbe, celui d'un décor (`decor`,
 *  origine au centre de sa case, dont le losange s’étend de 46 de part et d’autre et de 23 en haut et en bas) et celui
 *  d'un décor à emprise de plusieurs cases (`decor-grand`, même origine) ; celui d'une pièce d'arête (`arete`, origine
 *  au milieu de l'arête, qui court de (-23, -11,5) à (23, 11,5), son pan haut de 57,5) ; et celui d'un motif de terrain
 *  (`motif`, la tuile carrée que l'hôte pose sur le losange d'une case ou sur le pan d'un étage d'un flanc de bloc) ; celui
 *  d'une arme (`arme`, debout, le poing qui la tient à l'origine) et celui d'un bouclier (`bouclier`, son centre à l'origine).
 *  Chaque nature dessinée et chaque partie du corps d'une pièce se dessine à l'un d'eux (`defs/apparence/garde-robe.ts`). */
export const REPERES = {
  figurine: { x: -50, y: -130, largeur: 100, hauteur: 150 },
  decor: { x: -90, y: -200, largeur: 180, hauteur: 220 },
  'decor-grand': { x: -180, y: -260, largeur: 360, hauteur: 320 },
  arete: { x: -40, y: -120, largeur: 80, hauteur: 140 },
  motif: { x: 0, y: 0, largeur: 64, hauteur: 64 },
  tete: { x: -20, y: -30, largeur: 40, hauteur: 40 },
  coiffure: { x: -20, y: -30, largeur: 40, hauteur: 60 },
  arme: { x: -40, y: -90, largeur: 80, hauteur: 135 },
  bouclier: { x: -20, y: -24, largeur: 40, hauteur: 48 },
} as const satisfies Record<string, CadreDeRepere>;

/** Le repère d'un dessin : un `viewBox` exact (`REPERES`), ou `embleme`, un carré à taille intrinsèque carrée. */
export type Repere = keyof typeof REPERES | 'embleme';

/** La hauteur d'un pan d'arête au repère des cases de 92 de large (`arete`) : un côté de case
 *  (`sceneMetresPerTile`, 2 m à l'échelle des ponts, `aLEchelleDesPonts`) dressé. */
const PIXELS_PAR_METRE_DES_PONTS = 57.5 / 2;

/** Le cadre exact du dessin de la coque d'un navire dont le plan des ponts a `w` × `h` cases et le pont le plus bas
 *  au-dessus de la cale `hauteurM` mètres au-dessus de la flottaison (`coqueDesPonts`) : à l'échelle des cases de 92 ×
 *  46 (`decor`), l'origine au centre du plan, à la flottaison ; le losange du plan vu de trois quarts, quel que soit
 *  son quart de tour, haussé jusqu'à ce pont. PUR. */
export function cadreDeLaCoque({ w, h, hauteurM }: { w: number; h: number; hauteurM: number }): CadreDeRepere {
  const [demiLargeur, demiHauteur] = [(w + h) * 23, (w + h) * 11.5];
  const haut = +(hauteurM * PIXELS_PAR_METRE_DES_PONTS).toFixed(3);
  return { x: -demiLargeur, y: -demiHauteur - haut, largeur: 2 * demiLargeur, hauteur: 2 * demiHauteur + haut };
}

/** Le cadre exact du dessin d'un corps entier (véhicule, engin de siège) dont l'empreinte a `empreinte` cases de côté : celui d'un décor
 *  (`decor`) à l'échelle de son empreinte, l'origine au centre de l'empreinte, au sol ou à la flottaison. PUR. */
export function cadreDeLEmpreinte(empreinte: number): CadreDeRepere {
  const { x, y, largeur, hauteur } = REPERES.decor;
  return { x: x * empreinte, y: y * empreinte, largeur: largeur * empreinte, hauteur: hauteur * empreinte };
}

/** Ce qui peut précéder la racine d'un document SVG : prologue XML, commentaire, doctype (sous-ensemble interne compris). */
const PROLOGUE_SVG = /^(?:\s+|<\?xml\b[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE\b[^>[]*(?:\[[\s\S]*?\])?\s*>)*/;

/** La valeur de l'attribut `nom` de la balise ouvrante `ouverture`, entre guillemets ou apostrophes, `null` s'il manque. */
const attribut = (ouverture: string, nom: string): string | null => {
  const trouve = new RegExp(`\\s${nom}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(ouverture);
  return trouve ? (trouve[1] ?? trouve[2]) : null;
};

/** Une longueur SVG lue en nombre et unité, `px` valant l'absence d'unité ; `null` si elle n'en est pas une. */
const longueur = (valeur: string): string | null => {
  const lue = /^\s*([+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*(px|pt|pc|mm|cm|in|em|ex|%)?\s*$/i.exec(valeur);
  return lue && Number(lue[1]) > 0 ? `${Number(lue[1])}${(lue[2] ?? 'px').toLowerCase()}` : null;
};

/** Le refus d'un `svg` qui n'est pas un document `<svg …>…</svg>` nu (sans `<metadata>`, sans attribut `id` ni
 *  `class`, sans espace de noms préfixé), dont une coordonnée n'est pas un nombre, ou qui sort de son `repere`, `null` sinon. Un repère de `REPERES` ou un cadre calculé
 *  (`CadreDeRepere`, `cadreDeLaCoque`) est un `viewBox` exact ; celui d'un
 *  emblème, un `viewBox` carré à taille intrinsèque carrée : `width` et `height`, chacun remplacé à défaut par le côté du
 *  `viewBox`, la taille à laquelle il se rastérise. */
export function refusDeSvg(svg: string, repere: Repere | CadreDeRepere): string | null {
  const corps = svg.replace(PROLOGUE_SVG, '').trimEnd();
  const ouverture = /^<svg\b(?:[^>"']|"[^"]*"|'[^']*')*>/.exec(corps);
  if (!ouverture || !corps.endsWith('</svg>')) return 'n’est pas un document « <svg …>…</svg> »';
  const ouvertes: string[] = [];
  for (const [, fermante, nom, seule] of corps.matchAll(/<(\/?)([a-zA-Z][\w:-]*)(?:[^>"']|"[^"]*"|'[^']*')*?(\/?)>/g)) {
    if (!fermante) { if (!seule) ouvertes.push(nom); } else if (ouvertes.pop() !== nom) return `ferme un <${nom}> qui n’est pas le dernier ouvert`;
  }
  if (/<metadata\b/.test(corps)) return 'porte un bloc <metadata>, document nu attendu';
  if (/\sid\s*=/.test(corps)) return 'porte un attribut id, document nu attendu';
  if (/\sclass\s*=/.test(corps)) return 'porte un attribut class, document nu attendu';
  const prefixe = /\sxmlns:([\w.-]+)\s*=/.exec(corps);
  if (prefixe) return `déclare l’espace de noms « ${prefixe[1]} », document nu attendu`;
  const sansNombre = /="[^"]*(NaN|Infinity|undefined)[^"]*"/.exec(corps);
  if (sansNombre) return `porte « ${sansNombre[1]} » pour coordonnée, nombre attendu`;
  const valeur = attribut(ouverture[0], 'viewBox');
  if (repere !== 'embleme') {
    const { x, y, largeur, hauteur } = typeof repere === 'string' ? REPERES[repere] : repere;
    const attendu = [x, y, largeur, hauteur].join(' ');
    if (valeur === null) return `n’a pas de viewBox, « ${attendu} » attendu`;
    return valeur.trim().split(/[\s,]+/).map(Number).join(' ') === attendu ? null : `porte le viewBox « ${valeur} », « ${attendu} » attendu`;
  }
  if (valeur === null) return 'n’a pas de viewBox, carré attendu';
  const nombres = valeur.trim().split(/[\s,]+/).map(Number);
  if (nombres.length !== 4 || !nombres.every(Number.isFinite)) return `porte le viewBox « ${valeur} », quatre nombres attendus`;
  const [, , largeur, hauteur] = nombres;
  if (!(largeur > 0) || largeur !== hauteur) return `porte le viewBox « ${valeur} », carré attendu`;
  const cote = String(largeur);
  const [w, h] = [attribut(ouverture[0], 'width') ?? cote, attribut(ouverture[0], 'height') ?? cote];
  const [lw, lh] = [longueur(w), longueur(h)];
  if (lw === null || lw !== lh) return `a pour taille intrinsèque « ${w} × ${h} » (width et height, côté du viewBox à défaut), carrée attendue`;
  return null;
}
