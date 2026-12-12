/**
 * LE LECTEUR DE SONS DU KIT (#5792) : la seule voie par laquelle une page web joue un son que le noyau lui donne (`SonDEffet`,
 * `src/data/schemas/sons/registre.ts`), comme Godot le joue (`hotes/godot/projet/scripts/effets.gd`) : l'une de ses
 * variantes à son tour (`varianteDuSon`, `Effets.au_tour`), une fois ou en boucle, au gain que la page lui donne (son
 * volume propre, celui de son canal et la coupure du joueur), relu sur ce qui joue quand le joueur le règle (#6000). Chaque fichier se lit dans le dossier des sons du site
 * (`DOSSIER_DES_SONS`). Sans audio (aucun `Audio`, aucun Ogg Vorbis lisible) ou lecture refusée par le navigateur, il
 * se tait, sans erreur.
 */
import type { Pas } from '../../src/hote/combat';

/** Un son tel que le noyau le donne à un hôte : ses variantes (`fichiers`), son volume propre et son canal. */
export type Son = Extract<Pas['effets'][number], { quoi: 'son' }>['son'];

/** Le dossier des sons du site, à côté de celui de chaque page (`scripts/web/construire-le-site.mjs`). */
export const DOSSIER_DES_SONS = '../sons/';

/** Le type des fichiers d'un son d'effet (`npm run godot:son`). */
const OGG_VORBIS = 'audio/ogg; codecs=vorbis';

const tours = new Map<string, string[]>();

/** La variante de `son` qui vient à son tour : chacune l'une après l'autre, d'un appel au suivant sur les mêmes
 *  fichiers (`Effets.au_tour`). */
export function varianteDuSon(son: Son): string {
  const cle = son.fichiers.join('\n');
  const tour = tours.get(cle) ?? [...son.fichiers];
  tours.set(cle, tour);
  tour.push(tour.shift()!);
  return tour[tour.length - 1];
}

/** Ce que joue une page : un son une fois, un son en boucle jusqu'à ce qu'on l'arrête, la coupure de tout ce qui joue,
 *  et le gain relu sur chaque son qui joue (`reaccorder`). */
export interface LecteurDeSons {
  jouer(son: Son): void;
  /** rend l'arrêt de la boucle. */
  boucler(son: Son): () => void;
  couper(): void;
  reaccorder(): void;
}

/** Le lecteur dont chaque son joue au gain `gain(son)`, relu sur ce qui joue à chaque `reaccorder` : à un gain nul, un
 *  son joué une fois se tait sans lecteur, une boucle joue muette jusqu'à ce que son gain revienne. Le constructeur
 *  `Audio` se lit à chaque son joué. */
export function lecteurDeSons(gain: (son: Son) => number): LecteurDeSons {
  const enCours = new Map<HTMLAudioElement, Son>();
  const lire = (son: Son, boucle: boolean): HTMLAudioElement | null => {
    const volume = gain(son);
    const Lecteur = globalThis.Audio;
    if ((volume <= 0 && !boucle) || typeof Lecteur !== 'function') return null;
    const el = new Lecteur();
    if (!el.canPlayType(OGG_VORBIS)) return null;
    el.src = (typeof document !== 'undefined' && document.querySelector('[data-sous-page]') ? '../' : '') + DOSSIER_DES_SONS + varianteDuSon(son);
    el.volume = volume;
    el.loop = boucle;
    const oublier = () => enCours.delete(el);
    el.addEventListener('ended', oublier);
    el.addEventListener('error', oublier);
    enCours.set(el, son);
    el.play().catch(oublier);
    return el;
  };
  return {
    jouer: (son) => void lire(son, false),
    boucler(son) {
      const el = lire(son, true);
      return () => {
        if (!el) return;
        el.pause();
        enCours.delete(el);
      };
    },
    couper() {
      for (const el of enCours.keys()) el.pause();
      enCours.clear();
    },
    reaccorder() {
      for (const [el, son] of enCours) el.volume = gain(son);
    },
  };
}
