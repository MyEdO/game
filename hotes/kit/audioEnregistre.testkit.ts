/**
 * Un `Audio` enregistré (#5792), posé à la place de celui de la page (`vi.stubGlobal`) que le lecteur de sons du kit lit
 * à chaque son (`hotes/kit/sons.ts`) : chaque lecteur créé, sa source, son volume, sa boucle et s'il joue ; `refuse`
 * refuse chaque lecture, comme un navigateur qui bloque l'autoplay ; `restaurer` repose l'`Audio` d'avant.
 */
import { vi } from 'vitest';

/** Un lecteur créé par la page. */
export interface AudioLu {
  src: string;
  volume: number;
  loop: boolean;
  joue: boolean;
}

export function audioEnregistre({ refuse = false } = {}): { lus: AudioLu[]; restaurer: () => void } {
  const lus: AudioLu[] = [];
  const avant = globalThis.Audio;
  class AudioEnregistre extends EventTarget implements AudioLu {
    src = '';
    volume = 1;
    loop = false;
    joue = false;
    constructor() {
      super();
      lus.push(this);
    }
    canPlayType = () => 'probably';
    play() {
      if (refuse) return Promise.reject(new DOMException('lecture refusée', 'NotAllowedError'));
      this.joue = true;
      return Promise.resolve();
    }
    pause() {
      this.joue = false;
    }
  }
  vi.stubGlobal('Audio', AudioEnregistre);
  return { lus, restaurer: () => void vi.stubGlobal('Audio', avant) };
}
