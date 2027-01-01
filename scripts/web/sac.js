// Les fichiers d'une visite ensachée (`ensacher-une-visite.mjs`), rendus à qui les demande par `fetch` ou comme image. MyEdO/game#7949
import { deplierLzma } from './lzma.js';

/** Chaque sac, `[nom, octets]`. */
const SACS = /* SACS */ [];
/** Le nombre des premiers sacs, ceux que l'ouverture lit, pris d'avance. */
const OUVERTURE = /* OUVERTURE */ 0;
/** Par chemin de fichier, `[rang du sac, début, octets, taille]` : celle du fichier que LZMA a comprimé, ou 0 s'il est tel quel. */
const ENTREES = /* ENTREES */ {};
/** Par chemin d'image, l'adresse où l'Artifact la sert, si elle y est déposée. */
const IMAGES = /* IMAGES */ {};
/** Ce que lit une demande, en octets : une ouverture en fait quelques dizaines, au lieu d'une par fichier. */
const BLOC_O = 2e6;
/** Ce qui se garde des sacs lus, en octets, et combien de temps (ms) après la dernière lecture. */
const GARDE_O = 128e6, GARDE_MS = 30_000;
/** Les demandes d'avance menées de front. */
const DE_FRONT = 6;
/** Les fils qui déplient, au plus. */
const FILS = 4;
const TYPES = { json: 'application/json', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', svg: 'image/svg+xml', glb: 'model/gltf-binary' };

const racine = new URL('.', import.meta.url).href, natif = globalThis.fetch.bind(globalThis);
const gardes = new Map(), blobs = new Map();
/** Ce que rend une demande : un bloc, ou tout le sac quand le serveur refuse les lectures partielles, ce que dit la première. */
let pas = BLOC_O, sonde, oubli;

async function demander(rang, i) {
  const [nom, taille] = SACS[rang], partielle = pas < taille;
  const reponse = await natif(`${racine}sacs/${nom}`, partielle ? { headers: { Range: `bytes=${i * pas}-${Math.min((i + 1) * pas, taille) - 1}` } } : undefined);
  if (!reponse.ok) throw new Error(`Sac inaccessible (${reponse.status}) : ${nom}`);
  if (partielle && reponse.status !== 206) pas = Infinity;
  return new Uint8Array(await reponse.arrayBuffer());
}

/** Le bloc `i` du sac `rang`, gardé tant qu'il sert. */
function bloc(rang, i) {
  const cle = `${rang}/${i}`, octets = gardes.get(cle) ?? demander(rang, i);
  gardes.delete(cle);
  gardes.set(cle, octets);
  octets.catch(() => gardes.delete(cle));
  while (gardes.size * Math.min(pas, SACS[rang][1]) > GARDE_O) gardes.delete(gardes.keys().next().value);
  clearTimeout(oubli);
  oubli = setTimeout(() => gardes.clear(), GARDE_MS);
  return octets;
}

/** Le premier bloc demandé : il dit `pas`. */
const sonder = (rang) => sonde ??= demander(rang, 0).then((octets) => { gardes.set(`${rang}/0`, Promise.resolve(octets)); }).catch((raison) => { sonde = undefined; throw raison; });

async function octetsDe([rang, debut, taille]) {
  await sonder(rang);
  const cote = Math.min(pas, SACS[rang][1]), premier = Math.floor(debut / cote), dernier = Math.floor((debut + taille - 1) / cote), octets = new Uint8Array(taille);
  const lus = await Promise.all(Array.from({ length: dernier - premier + 1 }, (_, k) => bloc(rang, premier + k)));
  lus.forEach((lu, k) => {
    const place = (premier + k) * cote - debut;
    octets.set(lu.subarray(Math.max(0, -place), taille - place), Math.max(0, place));
  });
  return octets;
}

async function prendreDAvance() {
  await sonder(0);
  const aPrendre = SACS.slice(0, OUVERTURE).flatMap(([, taille], rang) => Array.from({ length: Math.ceil(taille / Math.min(pas, taille)) }, (_, i) => [rang, i]));
  await Promise.all(Array.from({ length: DE_FRONT }, async () => { for (let suivant; (suivant = aPrendre.shift());) await bloc(...suivant); }));
}
// Un bloc manqué se redemande quand la page le lit.
if (OUVERTURE) prendreDAvance().catch(() => {});

/** Les fils qui déplient, chacun ses demandes en attente. */
const fils = globalThis.Worker ? Array.from({ length: Math.min(FILS, Math.max(1, (navigator.hardwareConcurrency ?? 2) - 1)) }, () => {
  const fil = new Worker(`${racine}filDesSacs.js`, { type: 'module' }), attentes = [];
  fil.onmessage = ({ data }) => attentes.shift().rendre(data);
  fil.onerror = (e) => {
    e.preventDefault();
    for (const { refuser } of attentes.splice(0)) refuser(new Error(e.message || 'Un sac n’a pas pu se déplier.'));
  };
  return { fil, attentes };
}) : [];
function deplier(octets, taille) {
  if (!fils.length) return deplierLzma(octets, taille);
  const { fil, attentes } = fils.reduce((a, b) => (b.attentes.length < a.attentes.length ? b : a));
  return new Promise((rendre, refuser) => {
    attentes.push({ rendre, refuser });
    fil.postMessage({ octets, taille }, [octets.buffer]);
  });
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
  const type = TYPES[chemin.split('.').pop()] ?? 'application/octet-stream', deplie = entree[3] > 0;
  return new Response(deplie ? await deplier(octets, entree[3]) : octets, { headers: { 'Content-Type': type, ...(deplie && { 'X-Deplie': 'oui' }) } });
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
