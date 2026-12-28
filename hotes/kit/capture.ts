/**
 * L'IMAGE DE LA PAGE TELLE QU'ELLE S'AFFICHE (MyEdO/game#7765) : la page recopiée dans un SVG, ses feuilles, ses images et ses
 * polices embarquées, puis dessinée sur une toile. Rejette là où le navigateur refuse de relire cette toile.
 */

/** Le côté le plus long de l'image rendue, en pixels. */
const COTE_AU_PLUS = 1600;
const QUALITE = 0.8;
/** Le pas, en millisecondes, entre deux dessins de l'image, et le temps au bout duquel le dernier est gardé. */
const PAS_DU_DESSIN = 100;
const ATTENTE_AU_PLUS = 4000;

const enUrl = (contenu: Blob): Promise<string> => new Promise((resolve, reject) => {
  const lecteur = new FileReader();
  lecteur.addEventListener('load', () => resolve(lecteur.result as string), { once: true });
  lecteur.addEventListener('error', () => reject(lecteur.error ?? new Error('fichier illisible')), { once: true });
  lecteur.readAsDataURL(contenu);
});

/** Le contenu de l'adresse `url` en URL de données, chacune lue une fois ; `null` quand elle ne se lit pas. */
const embarquer = (): ((url: string) => Promise<string | null>) => {
  const lues = new Map<string, Promise<string | null>>();
  return (url) => {
    if (url.startsWith('data:')) return Promise.resolve(url);
    const lue = lues.get(url) ?? fetch(url).then((r) => (r.ok ? r.blob().then(enUrl) : null), () => null);
    lues.set(url, lue);
    return lue;
  };
};

/** Les règles d'une feuille et de celles qu'elle importe, chaque `url()` rendue absolue depuis sa feuille. */
function reglesDe(feuille: CSSStyleSheet, base: string): string {
  const adresse = feuille.href ?? base;
  return [...feuille.cssRules].map((regle) => (regle instanceof CSSImportRule
    ? regle.styleSheet ? reglesDe(regle.styleSheet, adresse) : ''
    : regle.cssText.replace(/url\("([^"]+)"\)/g, (_tout, url: string) => `url("${url.startsWith('#') ? url : new URL(url, adresse).href}")`))).join('\n');
}

/** Le texte `css`, chaque `url()` qui se lit embarquée par `lire`. */
async function embarquerLesUrls(css: string, lire: (url: string) => Promise<string | null>): Promise<string> {
  const urls = [...new Set([...css.matchAll(/url\("((?!data:|#)[^"]+)"\)/g)].map(([, url]) => url))];
  const lues = new Map(await Promise.all(urls.map(async (url) => [url, await lire(url)] as const)));
  return css.replace(/url\("((?!data:|#)[^"]+)"\)/g, (tout, url: string) => { const lu = lues.get(url); return lu ? `url("${lu}")` : tout; });
}

/** Ce que n'est pas une propriété dans une image clé d'animation. */
const HORS_PROPRIETES: ReadonlySet<string> = new Set(['offset', 'computedOffset', 'easing', 'composite']);

/** Les propriétés que ses animations tiennent sur chaque élément de `page`, à leur valeur du moment. */
function valeursAnimees(page: Document): Map<Element, Record<string, string>> {
  const valeurs = new Map<Element, Record<string, string>>();
  for (const { effect } of page.getAnimations()) {
    if (!(effect instanceof KeyframeEffect) || !effect.target || effect.pseudoElement) continue;
    const style = getComputedStyle(effect.target) as unknown as Record<string, string>;
    const tenues = valeurs.get(effect.target) ?? {};
    for (const cle of effect.getKeyframes()) for (const nom of Object.keys(cle)) if (!HORS_PROPRIETES.has(nom)) tenues[nom] = style[nom];
    valeurs.set(effect.target, tenues);
  }
  return valeurs;
}
const SANS_ANIMATION = '*, ::before, ::after { animation: none !important; transition: none !important; }';

/** La copie de `corps` telle qu'il s'affiche : chaque saisie à sa valeur, chaque toile et chaque image en URL de
 *  données, chaque élément défilé à sa place, chaque animation à son instant, sans script. */
async function copieAffichee(corps: HTMLElement, lire: (url: string) => Promise<string | null>): Promise<HTMLElement> {
  const copie = corps.cloneNode(true) as HTMLElement;
  const originaux = [...corps.querySelectorAll<HTMLElement>('*')];
  const copies = [...copie.querySelectorAll<HTMLElement>('*')];
  const animees = valeursAnimees(corps.ownerDocument);
  await Promise.all(originaux.map(async (original, i) => {
    let element = copies[i];
    const { scrollLeft: gauche, scrollTop: haut } = original;
    if (original instanceof HTMLCanvasElement) {
      const image = document.createElement('img');
      for (const { name, value } of [...original.attributes]) image.setAttribute(name, value);
      image.src = original.toDataURL();
      element.replaceWith(image);
      element = image;
    } else if (original instanceof HTMLImageElement) {
      const lue = await lire(original.currentSrc || original.src);
      if (lue) element.setAttribute('src', lue);
      element.removeAttribute('srcset');
      element.removeAttribute('loading');
    } else if (original instanceof HTMLTextAreaElement) {
      element.textContent = original.value;
    } else if (original instanceof HTMLInputElement) {
      element.setAttribute('value', original.value);
      element.toggleAttribute('checked', original.checked);
    } else if (original instanceof HTMLOptionElement) {
      element.toggleAttribute('selected', original.selected);
    }
    if (original.style.backgroundImage) element.setAttribute('style', await embarquerLesUrls(original.style.cssText, lire));
    Object.assign(element.style, animees.get(original));
    if (gauche || haut) for (const enfant of [...element.children]) (enfant as HTMLElement).style.translate = `${-gauche}px ${-haut}px`;
  }));
  for (const muet of [...copie.querySelectorAll('script, template, noscript, iframe')]) muet.remove();
  return copie;
}

/** L'image `url` en PNG, seule forme que les navigateurs admettent au presse-papiers. */
export async function enPng(url: string): Promise<Blob> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const toile = Object.assign(document.createElement('canvas'), { width: image.naturalWidth, height: image.naturalHeight });
  toile.getContext('2d')?.drawImage(image, 0, 0);
  return new Promise((resolve, reject) => { toile.toBlob((b) => (b ? resolve(b) : reject(new Error('image illisible'))), 'image/png'); });
}

/** L'image de la page `page` à l'appel, à la taille de sa fenêtre, en URL de données : la page peut changer pendant qu'elle
 *  se dessine. */
export async function imageDeLaPage(page: Document = document): Promise<string> {
  const lire = embarquer();
  const { clientWidth: largeur, clientHeight: hauteur, scrollLeft, scrollTop } = page.documentElement;
  const feuilles = [...page.styleSheets].map((f) => { try { return reglesDe(f, page.baseURI); } catch { return ''; } }).join('\n');
  const [css, copie] = await Promise.all([embarquerLesUrls(feuilles, lire), copieAffichee(page.body, lire)]);
  const html = document.implementation.createHTMLDocument('');
  for (const { name, value } of [...page.documentElement.attributes]) html.documentElement.setAttribute(name, value);
  const style = html.createElement('style');
  style.textContent = `${css}\n${SANS_ANIMATION}`;
  html.head.append(style);
  if (scrollLeft || scrollTop) copie.style.translate = `${-scrollLeft}px ${-scrollTop}px`;
  html.body.replaceWith(copie);
  const temoin = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }), pixel = temoin.getContext('2d', { willReadFrequently: true });
  if (!pixel) throw new Error('aucune toile à dessiner');
  pixel.fillRect(0, 0, 1, 1);
  const sonde = `<foreignObject y="${hauteur}" width="1" height="1"><img xmlns="http://www.w3.org/1999/xhtml" src="${temoin.toDataURL()}" style="display:block"/></foreignObject>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${largeur}" height="${hauteur + 1}"><foreignObject width="${largeur}" height="${hauteur}">${new XMLSerializer().serializeToString(html.documentElement)}</foreignObject>${sonde}</svg>`;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const echelle = Math.min(window.devicePixelRatio, COTE_AU_PLUS / Math.max(largeur, hauteur));
  const toile = document.createElement('canvas');
  toile.width = Math.round(largeur * echelle);
  toile.height = Math.round(hauteur * echelle);
  const trait = toile.getContext('2d');
  if (!trait) throw new Error('aucune toile à dessiner');
  /** Les images de l'image sont peintes : Safari les laisse vides aux premiers dessins. */
  const imagesPeintes = (): boolean => {
    pixel.clearRect(0, 0, 1, 1);
    pixel.drawImage(image, 0, hauteur, 1, 1, 0, 0, 1, 1);
    return pixel.getImageData(0, 0, 1, 1).data[3] === 255;
  };
  const dessiner = (): string => {
    trait.drawImage(image, 0, 0, largeur, hauteur, 0, 0, toile.width, toile.height);
    return toile.toDataURL('image/jpeg', QUALITE);
  };
  const fin = performance.now() + ATTENTE_AU_PLUS;
  for (let precedent = '', peintes = false; ; peintes ||= imagesPeintes()) {
    const dessin = dessiner();
    if ((peintes && dessin === precedent) || performance.now() > fin) return dessin;
    precedent = dessin;
    await new Promise((suite) => { setTimeout(suite, PAS_DU_DESSIN); });
  }
}
