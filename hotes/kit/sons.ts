/**
 * LE LECTEUR DE SONS DU KIT (#5792) : la seule voie par laquelle une page web joue un son que le noyau lui donne (`SonDEffet`,
 * `src/data/schemas/sons/registre.ts`) : l'une de ses
 * variantes à son tour (`varianteDuSon`), une fois ou en boucle, au gain que la page lui donne (son
 * volume propre, celui de son canal et la coupure du joueur), relu sur ce qui joue quand le joueur le règle (#6000). Chaque fichier se lit dans le dossier des sons du site
 * (`DOSSIER_DES_SONS`) ; la musique de fond d'une page (`lecteurDeMusique`) en boucle la sienne. Sans audio (aucun `Audio`, un format que le navigateur ne lit pas) ou lecture refusée par le navigateur, il
 * se tait, sans erreur.
 */
import type { Pas } from '../../src/hote/combat';

/** Un son tel que le noyau le donne à un hôte : ses variantes (`fichiers`), son volume propre et son canal. */
export type Son = Extract<Pas['effets'][number], { quoi: 'son' }>['son'];

/** Le dossier des sons du site, à côté de celui de chaque page (`scripts/web/construire-le-site.mjs`). */
export const DOSSIER_DES_SONS = '../sons/';

/** Le type de chaque fichier d'un son, par son extension : un son d'effet (`npm run godot:son`), une musique. */
const TYPES: Readonly<Record<string, string>> = { ogg: 'audio/ogg; codecs=vorbis', mp3: 'audio/mpeg' };

const tours = new Map<string, number>();
/** Ce qui vient à son tour dans la liste `liste` de clé `cle` : chacun l'un après l'autre, d'un appel au suivant. */
function aSonTour<T>(cle: string, liste: readonly T[]): T {
  const tour = tours.get(cle) ?? 0;
  tours.set(cle, tour + 1);
  return liste[tour % liste.length];
}

/** La variante de `son` qui vient à son tour (`aSonTour`). */
export const varianteDuSon = (son: Son): string => aSonTour(son.fichiers.join('\n'), son.fichiers);

/** Ce que joue une page : un son une fois, un son en boucle jusqu'à ce qu'on l'arrête, la coupure de tout ce qui joue,
 *  et le gain relu sur chaque son qui joue (`reaccorder`). */
export interface LecteurDeSons {
  jouer(son: Son): void;
  /** rend l'arrêt de la boucle. */
  boucler(son: Son): () => void;
  couper(): void;
  reaccorder(): void;
}

/** Un son qui joue. */
interface Voix { couper(): void; regler(volume: number): void }

const contextes = new WeakMap<typeof AudioContext, AudioContext>();
/** Le contexte audio de la page, un seul par constructeur, que chaque geste du joueur réveille : un navigateur de téléphone n'ouvre le son que là, et
 *  refuse ensuite un élément `Audio` joué hors d'un geste. `null` dans un hôte qui n'en a pas. */
function contexteAudio(): AudioContext | null {
  const Contexte = globalThis.AudioContext;
  if (typeof Contexte !== 'function') return null;
  const ouvert = contextes.get(Contexte);
  if (ouvert) return ouvert;
  const neuf = new Contexte();
  contextes.set(Contexte, neuf);
  /** Safari : le son d'un jeu joue comme celui d'une vidéo, même quand la sonnerie est coupée. */
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'playback';
  for (const geste of ['click', 'touchend', 'keydown']) document.addEventListener(geste, () => { if (neuf.state !== 'running') void neuf.resume(); }, { capture: true });
  return neuf;
}

const tampons = new Map<string, Promise<AudioBuffer | null>>();
/** Le son de `fichier`, lu et décodé une fois ; `null` s'il ne se lit pas. */
function tampon(ctx: AudioContext, fichier: string): Promise<AudioBuffer | null> {
  const lu = tampons.get(fichier) ?? fetch(DOSSIER_DES_SONS + fichier).then((r) => r.arrayBuffer()).then((octets) => ctx.decodeAudioData(octets)).catch(() => null);
  tampons.set(fichier, lu);
  return lu;
}

/** Le retard au-delà duquel un son joué une fois se tait, son geste passé, en millisecondes. */
const TROP_TARD = 400;
/** Un effet, joué depuis la mémoire. */
function voixEnMemoire(ctx: AudioContext, fichier: string, volume: number, boucle: boolean, finie: () => void): Voix {
  const gain = ctx.createGain(), source = ctx.createBufferSource(), demande = performance.now();
  let etat: 'attend' | 'joue' | 'coupe' = 'attend';
  gain.gain.value = volume;
  gain.connect(ctx.destination);
  source.loop = boucle;
  source.connect(gain);
  source.onended = finie;
  void tampon(ctx, fichier).then((lu) => {
    if (etat === 'coupe') return;
    if (!lu || (!boucle && performance.now() - demande > TROP_TARD)) { finie(); return; }
    source.buffer = lu;
    source.start();
    etat = 'joue';
  });
  return { couper() { if (etat === 'joue') source.stop(); etat = 'coupe'; }, regler(v) { gain.gain.value = v; } };
}
/** Une musique, trop longue pour la mémoire, jouée au fil de sa lecture. Le constructeur `Audio` se lit à chaque son joué. */
function voixAuFil(fichier: string, volume: number, boucle: boolean, finie: () => void): Voix | null {
  const Lecteur = globalThis.Audio;
  if (typeof Lecteur !== 'function') return null;
  const el = new Lecteur();
  if (!el.canPlayType(TYPES[fichier.split('.').pop()!])) return null;
  el.src = DOSSIER_DES_SONS + fichier;
  el.volume = volume;
  el.loop = boucle;
  el.addEventListener('ended', finie);
  el.addEventListener('error', finie);
  el.play().catch(finie);
  return { couper: () => el.pause(), regler(v) { el.volume = v; } };
}

/** Le lecteur dont chaque son joue au gain `gain(son)`, relu sur ce qui joue à chaque `reaccorder` : à un gain nul, un
 *  son joué une fois se tait sans voix, une boucle joue muette jusqu'à ce que son gain revienne. */
export function lecteurDeSons(gain: (son: Son) => number): LecteurDeSons {
  const enCours = new Map<Voix, Son>(), ctx = contexteAudio();
  const lire = (son: Son, boucle: boolean): Voix | null => {
    const volume = gain(son);
    if (volume <= 0 && !boucle) return null;
    const fichier = varianteDuSon(son), finie = () => { if (voix) enCours.delete(voix); };
    const voix: Voix | null = ctx && son.canal !== 'musique' ? voixEnMemoire(ctx, fichier, volume, boucle, finie) : voixAuFil(fichier, volume, boucle, finie);
    if (voix) enCours.set(voix, son);
    return voix;
  };
  return {
    jouer: (son) => void lire(son, false),
    boucler(son) {
      const voix = lire(son, true);
      return () => {
        if (!voix) return;
        voix.couper();
        enCours.delete(voix);
      };
    },
    couper() {
      for (const voix of enCours.keys()) voix.couper();
      enCours.clear();
    },
    reaccorder() {
      for (const [voix, son] of enCours) voix.regler(gain(son));
    },
  };
}

/** La musique de fond d'une page, au gain `gain(son)` : `jouer(m)` boucle celle des pistes de `m` qui vient à son tour, tant que
 *  sa sélection (`cle`) ne change pas ; `null`, le silence. */
export function lecteurDeMusique(gain: (son: Son) => number) {
  const { boucler, reaccorder } = lecteurDeSons(gain);
  let tenue: { cle: string; arreter(): void } | null = null;
  return {
    jouer(m: { cle: string; pistes: readonly Son[] } | null): void {
      if (m?.cle === tenue?.cle) return;
      tenue?.arreter();
      tenue = m && { cle: m.cle, arreter: boucler(aSonTour(m.cle, m.pistes)) };
    },
    reaccorder,
  };
}
