/**
 * Hash 32 bits déterministe (FNV-1a) + flux pseudo-aléatoire semé — PURS, stables inter-plateformes
 * (arithmétique entière 32 bits via `Math.imul`, zéro état de module, zéro entropie).
 *
 * INVARIANT (Lot 0 rendu) : le seed d'un détail de surface est dérivé de l'identité MONDE de l'élément — ex.
 * `hash32('tint', x, y, z)` de `tintVarFactor` —, ou est la GRAINE que l'élément porte, posée à sa création par
 * `hash32` de son id et seule à semer son détail (`Zone.graine` du décor de carte, MyEdO/game#5630) : recharger/rejouer
 * redonne exactement le même rendu, et changer ce qu'il montre sans changer sa graine ne déplace rien.
 */

/** Poursuit la dernière part de `depart` avec `texte`, sans ajouter de séparateur. */
export function continuerHash32(depart: number, texte: string): number {
  let h = depart;
  for (let i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** FNV-1a 32 bits sur la concaténation des parts. Un séparateur est haché avant chaque part pour que
 *  `('ab','c')` et `('a','bc')` divergent. Retour : entier non signé ∈ [0, 2³²−1]. */
export function hash32(...parts: (string | number)[]): number {
  let h = 0x811c9dc5; // offset basis FNV-1a
  for (const p of parts) {
    h = Math.imul(h ^ 0x1f, 0x01000193);
    h = continuerHash32(h, String(p));
  }
  return h >>> 0;
}

/** FNV-1a 32 bits, poursuivi depuis l'empreinte `depart` (`hash32` d'un autre contenu, la base FNV sans lui), sur la
 *  longueur de `valeurs` puis sur chacune, prise au millième (l'entier `Math.round(v · 1000)`), ses quatre octets du
 *  plus faible au plus fort : des valeurs déjà arrondies au millième ne se confondent pas, et un tableau numérique se
 *  hache sans passer par son texte. Retour : entier non signé ∈ [0, 2³²−1]. */
export function hash32AuMillieme(valeurs: ArrayLike<number>, depart = 0x811c9dc5): number {
  let h = depart;
  for (let i = -1; i < valeurs.length; i++) {
    const n = i < 0 ? valeurs.length : Math.round(valeurs[i] * 1000);
    h = Math.imul(h ^ (n & 0xff), 0x01000193);
    h = Math.imul(h ^ ((n >>> 8) & 0xff), 0x01000193);
    h = Math.imul(h ^ ((n >>> 16) & 0xff), 0x01000193);
    h = Math.imul(h ^ ((n >>> 24) & 0xff), 0x01000193);
  }
  return h >>> 0;
}

/** Flux déterministe de flottants ∈ [0,1) dérivé d'un seed 32 bits — même noyau mulberry32 que
 *  `makeRNG` (engine/dice), exposé en FLOTTANTS : l'interface `RNG.int` (entier inclusif) ne convient
 *  pas aux UV/jitters continus de l'expansion. */
export function seedStream(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** L'entrée de `liste`, non vide, tirée à son `poids` (positif) par UN nombre du flux `tirage` (`seedStream`). */
export function tirerAuPoids<T extends { poids: number }>(liste: readonly T[], tirage: () => number): T {
  let reste = tirage() * liste.reduce((n, { poids }) => n + poids, 0);
  return liste.find(({ poids }) => (reste -= poids) < 0) ?? liste[liste.length - 1];
}
