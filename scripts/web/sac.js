// Les fichiers d'une visite ensachée (`ensacher-une-visite.mjs`), rendus à qui les demande par `fetch` ou comme image. MyEdO/game#7949
import { deplierLzma } from './lzma.js';

/** Chaque sac, `[nom, octets]`. */
const SACS = /* SACS */ [];
/** Par chemin de fichier, `[rang du sac, début, octets, taille]` : celle du fichier que LZMA a comprimé, ou 0 s'il est tel quel. */
const ENTREES = /* ENTREES */ {};
/** Par chemin d'image, l'adresse où l'Artifact la sert, si elle y est déposée. */
const IMAGES = /* IMAGES */ {};
/** Les sacs entiers gardés en mémoire, quand le serveur refuse les lectures partielles. */
const SACS_GARDES = 4;
const TYPES = { json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', glb: 'model/gltf-binary' };

const racine = new URL('.', import.meta.url).href, natif = globalThis.fetch.bind(globalThis);
const entiers = new Map(), blobs = new Map();
let partielles = true;

async function lire(adresse, init) {
  const reponse = await natif(adresse, init);
  if (!reponse.ok) throw new Error(`Sac inaccessible (${reponse.status}) : ${adresse}`);
  return reponse;
}

function sacEntier(rang, reponse) {
  const garde = entiers.get(rang);
  if (garde) {
    entiers.delete(rang);
    entiers.set(rang, garde);
    return garde;
  }
  const octets = Promise.resolve(reponse ?? lire(`${racine}sacs/${SACS[rang][0]}`)).then((r) => r.arrayBuffer());
  octets.catch(() => entiers.delete(rang));
  entiers.set(rang, octets);
  if (entiers.size > SACS_GARDES) entiers.delete(entiers.keys().next().value);
  return octets;
}

async function octetsDe([rang, debut, taille]) {
  if (partielles && !entiers.has(rang) && taille < SACS[rang][1]) {
    const reponse = await lire(`${racine}sacs/${SACS[rang][0]}`, { headers: { Range: `bytes=${debut}-${debut + taille - 1}` } });
    if (reponse.status === 206) return reponse.arrayBuffer();
    partielles = false;
    return (await sacEntier(rang, reponse)).slice(debut, debut + taille);
  }
  return (await sacEntier(rang)).slice(debut, debut + taille);
}

const cheminDe = (adresse) => {
  const { origin, pathname } = new URL(adresse, globalThis.document?.baseURI ?? globalThis.location.href);
  const entiere = origin + pathname;
  return entiere.startsWith(racine) ? decodeURIComponent(entiere.slice(racine.length)) : '';
};

let recus = 0;
async function rendre(chemin) {
  const entree = ENTREES[chemin], octets = await octetsDe(entree);
  recus += octets.byteLength;
  globalThis.document?.dispatchEvent(new CustomEvent('sac', { detail: recus }));
  const type = TYPES[chemin.split('.').pop()] ?? 'application/octet-stream';
  return new Response(entree[3] ? deplierLzma(new Uint8Array(octets), entree[3]) : octets, { headers: { 'Content-Type': type, 'X-Deplie': 'oui' } });
}

globalThis.fetch = async (demande, init) => {
  const adresse = typeof demande === 'string' ? demande : demande.url ?? demande.href;
  // la politique de la page interdit de relire par `fetch` un objet qu'elle vient de créer
  if (blobs.has(adresse)) return new Response(blobs.get(adresse));
  const chemin = cheminDe(adresse);
  if (chemin in IMAGES) return natif(IMAGES[chemin], init);
  if (!(chemin in ENTREES)) return natif(demande, init);
  init?.signal?.throwIfAborted();
  return rendre(chemin);
};

if (globalThis.XMLHttpRequest) {
  // Un complément lu sur-le-champ (`complement/completer.ts`) : la page attend, sa part de sac aussi.
  const { open, send } = XMLHttpRequest.prototype, entrees = new WeakMap();
  XMLHttpRequest.prototype.open = function (methode, adresse, asynchrone = true, ...reste) {
    const entree = asynchrone ? undefined : ENTREES[cheminDe(adresse)];
    if (entree) entrees.set(this, entree);
    else entrees.delete(this);
    return open.call(this, methode, entree ? `${racine}sacs/${SACS[entree[0]][0]}` : adresse, asynchrone, ...reste);
  };
  XMLHttpRequest.prototype.send = function (corps) {
    const entree = entrees.get(this);
    if (!entree) return send.call(this, corps);
    const [, debut, taille, longueur] = entree;
    this.setRequestHeader('Range', `bytes=${debut}-${debut + taille - 1}`);
    this.overrideMimeType('text/plain; charset=x-user-defined');
    send.call(this, corps);
    if (this.status !== 206 && this.status !== 200) return undefined;
    const texte = this.status === 206 ? this.responseText : this.responseText.slice(debut, debut + taille);
    const octets = Uint8Array.from(texte, (c) => c.charCodeAt(0) & 255);
    Object.defineProperties(this, { status: { value: 200 }, responseText: { value: new TextDecoder().decode(longueur ? deplierLzma(octets, longueur) : octets) } });
    return undefined;
  };
}

const creer = URL.createObjectURL.bind(URL), revoquer = URL.revokeObjectURL.bind(URL);
URL.createObjectURL = (objet) => {
  const adresse = creer(objet);
  if (objet instanceof Blob) blobs.set(adresse, objet);
  return adresse;
};
URL.revokeObjectURL = (adresse) => {
  blobs.delete(adresse);
  revoquer(adresse);
};

if (globalThis.HTMLImageElement) {
  const { get, set } = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true, enumerable: true, get,
    set(adresse) {
      const chemin = cheminDe(adresse);
      if (!(chemin in ENTREES)) {
        set.call(this, IMAGES[chemin] ?? adresse);
        return;
      }
      rendre(chemin).then((r) => r.blob()).then((blob) => {
        const objet = creer(blob);
        this.addEventListener('load', () => revoquer(objet), { once: true });
        set.call(this, objet);
      }, () => this.dispatchEvent(new Event('error')));
    },
  });
}
