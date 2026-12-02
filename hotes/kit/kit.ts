/**
 * Les primitives du kit d'interface web commun (#5220), en chaînes HTML : cadres, plaques, médaillons, jauges,
 * portraits, onglets, cases d'objet, cartons, notes, textures de matière et pictogrammes (un dessin du catalogue
 * d'icônes, `IconDef.svg`, que l'appelant passe), et l'aperçu qu'une chose porte au survol (`apercuDe`, posé par
 * `./survols`). Elles composent le DOM que dessine `kit.css`, à côté ; elles sont nées
 * de `hotes/godot/cibles/propositions/sources/gestes.js`.
 */
const NS = 'http://www.w3.org/2000/svg';

/** Un pictogramme : un dessin du catalogue d'icônes (`IconDef.svg`, `src/data/schemas/icons`), intérieur d'un `viewBox`
 *  0 0 24 24 qui porte sa propre peinture, passé par l'appelant. */
export const picto = (trace: string, taille = 22): string =>
  `<svg width="${taille}" height="${taille}" viewBox="0 0 24 24" aria-hidden="true">${trace}</svg>`;

/** Le cadre de portrait du kit autour d'un buste (un `<svg>` complet). */
export const portrait = (buste: string, camp: 'heros' | 'ennemi', taille: 'petit' | 'moyen' | 'grand' | 'affiche' = 'moyen', classe = ''): string =>
  `<div class="portrait ${camp === 'heros' ? 'laiton' : 'fer'} ${camp} ${taille} ${classe}"><div>${buste}</div></div>`;

/** Les textures de bois et de parchemin, posées en variables CSS (`--tex-bois`, `--tex-parchemin`). */
export function poserLesTextures(): void {
  const url = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  document.documentElement.style.setProperty('--tex-bois', url(`<svg xmlns='${NS}' width='600' height='300'><filter id='f' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.006 0.22' numOctaves='4' seed='7' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.55  0 0 0 0 0.42  0 0 0 0 0.30  0.9 0.9 0.9 0 -0.75'/></filter><rect width='100%' height='100%' fill='#c9a57a'/><rect width='100%' height='100%' filter='url(#f)'/></svg>`));
  document.documentElement.style.setProperty('--tex-parchemin', url(`<svg xmlns='${NS}' width='500' height='400'><filter id='a' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.012' numOctaves='4' seed='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.45  0 0 0 0 0.32  0 0 0 0 0.16  0.9 0.9 0.9 0 -0.95'/></filter><filter id='b' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' seed='5' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35  0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0.22 0'/></filter><rect width='100%' height='100%' fill='#fff'/><rect width='100%' height='100%' filter='url(#a)'/><rect width='100%' height='100%' filter='url(#b)'/></svg>`));
}

const FERRURES = '<i class="ferrure hg"></i><i class="ferrure hd"></i><i class="ferrure bg"></i><i class="ferrure bd"></i>';

/** Le cadre de chêne ferré du kit, son fond (`bois` sombre ou `parchemin`), sa tête (des onglets, posés sur le cadre) et
 *  son ruban de titre. */
export const cadre = (contenu: string, { ruban = '', fond = '', classe = '', balise = 'section', tete = '' } = {}): string =>
  `<${balise} class="cadre bois ${classe}"><div class="fond ${fond}">${contenu}</div>${tete}${FERRURES}${ruban ? `<div class="ruban gothique">${ruban}</div>` : ''}</${balise}>`;

/** La plaque du kit en bouton : repos laiton, `armee` (l'appel principal), `fermee` (désactivée) ; `icone`, son
 *  pictogramme (`picto`). */
export const plaque = (libelle: string, attrs: string, { armee = false, fermee = false, icone = '', prix = '', taille = 'moyenne', titre = '' } = {}): string =>
  `<button type="button" class="plaque ${fermee ? 'fer fermee' : 'laiton'} ${taille}${armee ? ' armee' : ''}" ${attrs}${fermee ? ' disabled' : ''}${titre ? ` data-bulle="${titre}"` : ''}><div>${icone ? picto(icone, 19) : ''}<span>${libelle}</span>${prix ? `<span class="prix chiffres">${prix}</span>` : ''}</div></button>`;

/** Le médaillon du kit : un rond à pictogramme (`picto`). */
export const medaillon = (trace: string, taille: 'grand' | 'moyen' | 'petit' = 'moyen', ferme = false): string =>
  `<div class="medaillon ${ferme ? 'fer ferme' : 'laiton'} ${taille}"><div>${picto(trace, { grand: 27, moyen: 20, petit: 15 }[taille])}</div></div>`;

/** La jauge du kit (`cire` : la vie). */
export const jauge = (part: number, { teinte = 'cire', taille = 'fine' } = {}): string =>
  `<div class="jauge ${teinte} ${taille}"><i style="width:${Math.max(0, Math.min(1, part)) * 100}%"></i></div>`;

/** Le bouton rond du kit, sans libellé : son pictogramme (`picto`), son nom en bulle (les coins). */
export const rondMuet = (trace: string, libelle: string, attrs: string, taille: 'petit' | 'moyen' | 'grand' = 'grand'): string =>
  `<button type="button" class="bouton-rond laiton ${taille}" ${attrs} aria-label="${libelle}" data-bulle="${libelle}"><div>${picto(trace, { petit: 15, moyen: 20, grand: 24 }[taille])}</div></button>`;

/** Le texte `s` échappé pour le HTML. */
export const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** La note du kit : une précision, une aide (`courante`), ou un coût, un refus (`avertissement`). */
export const glose = (texte: string, variante: 'courante' | 'avertissement' = 'courante') => `<span class="glose ${variante}">${texte}</span>`;

/** Ce qu'un aperçu montre : le nom, ce qu'il est, le texte (du livre, ou des chiffres), et au pied un refus ; ou, à la
 *  place du texte, une `planche` que l'interface compose elle-même (HTML déjà échappé), sur bois sombre. */
export interface Apercu { nom: string; nature?: string; texte?: string; planche?: string; pied?: string }
export const apercuDe = (a: Apercu) => ` data-apercu="${esc(JSON.stringify(a))}"`;

/** Une case d'objet : son pictogramme (`picto`), son compte, son nom dessous, son aperçu ; `attrs` en fait un bouton, `refus`
 *  le ferme et se dit au survol. Sans icône, la case est vide. */
export function caseObjet(o: { icone?: string; nom: string; apercu: Apercu; compte?: number; attrs?: string; refus?: string | null; taille?: 'grande' | 'petite' }) {
  const vide = !o.icone;
  const corps = `${vide ? '' : picto(o.icone!, o.taille === 'grande' ? 30 : 22)}${o.compte && o.compte > 1 ? `<em class="chiffres">${o.compte}</em>` : ''}`;
  const apercu = apercuDe(o.apercu);
  const boite = o.attrs
    ? `<button type="button" class="boite-objet" ${o.attrs}${apercu}${o.refus ? ` disabled data-bulle="${esc(o.refus)}"` : ''}>${corps}</button>`
    : `<span class="boite-objet"${apercu}>${corps}</span>`;
  return `<div class="case-objet ${o.taille ?? 'petite'}${vide ? ' vide' : ''}">${boite}<span class="nom-objet">${esc(o.nom)}</span></div>`;
}

/** Les onglets du kit sur le bord haut d'un cadre : l'actif est le ruban, les autres des plaques. */
export const onglets = (noms: [string, string][], actif: string) => `<div class="onglets">${noms.map(([id, nomme]) => (id === actif ? `<div class="ruban gothique">${nomme}</div>` : plaque(nomme, `data-a="onglet" data-k="${id}"`, { taille: 'petite' }))).join('')}</div>`;

/** Les places du carton, relatives à son fond (`carton/*` de `rendu.js`). Sans sceau à droite, le texte prend la
 *  largeur du titre ; les gestes, au pied, se centrent sur toute la largeur du carton. */
const PLACES_DU_CARTON = { vignette: [20, 24, 140, 140], tete: [184, 22, 734, 34], texte: [184, 60, 734, 154], gestes: [20, 218, 902, 40] };

/** Le fond d'un carton (récit, confirmation) : sa `vignette` (HTML déjà rendu), son titre et son sur-titre ; `texte`
 *  défile entre le titre et les gestes, qui restent au pied. Le cadre qui le porte a la classe `carton`. */
export interface FondDeCarton { vignette: string; titre: string; surTitre: string; texte: string; gestes: string }
export function fondDeCarton(o: FondDeCarton): string {
  const ici = (nom: keyof typeof PLACES_DU_CARTON, contenu: string) => {
    const [x, y, l, h] = PLACES_DU_CARTON[nom];
    return `<div class="place-carton" data-place="${nom}" style="left:${x}px;top:${y}px;width:${l}px;height:${h}px">${contenu}</div>`;
  };
  return ici('vignette', o.vignette)
    + ici('tete', `<span class="nom-propre grand gothique">${esc(o.titre)}</span><span class="sous-titre">${esc(o.surTitre)}</span>`)
    + ici('texte', o.texte) + ici('gestes', `<div class="gestes">${o.gestes}</div>`);
}
