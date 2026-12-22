/**
 * Le bâti d'une scène calculé hors du fil de l'image (`filDuBati.ts`), ses lots transférés sans copie. Sans `Worker`
 * (jsdom), sur-le-champ. MyEdO/game#7374
 */
import { atelierDuMonde, decorsDuBati, type Catalogue, type Scene } from '../../src/noyau/index';

export type Bati = ReturnType<typeof atelierDuMonde>;
export type DemandeDeBati = [scene: Scene, decors: ReturnType<typeof decorsDuBati>];
/** Ce que rend le fil : la part faite, puis le bâti. */
export type ReponseDeBati = { part: number } | { bati: Bati };

/** Le bâti de `scene` ; `avancer` reçoit la part faite, de 0 à 1. */
export function batiEnFond(scene: Scene, cat: Catalogue, avancer: (part: number) => void, signal?: AbortSignal): Promise<Bati> {
  const demande: DemandeDeBati = [scene, decorsDuBati(scene, cat)];
  if (typeof Worker === 'undefined') return Promise.resolve(atelierDuMonde(...demande, avancer));
  return new Promise<Bati>((rendre, refuser) => {
    const fil = new Worker(new URL('./filDuBati.ts', import.meta.url), { type: 'module' });
    const finir = () => {
      fil.terminate();
      signal?.removeEventListener('abort', abandonner);
    };
    const abandonner = () => {
      finir();
      refuser(signal!.reason);
    };
    signal?.addEventListener('abort', abandonner);
    fil.onmessage = ({ data }: MessageEvent<ReponseDeBati>) => {
      if ('part' in data) return avancer(data.part);
      finir();
      rendre(data.bati);
    };
    fil.onerror = (e) => {
      e.preventDefault();
      finir();
      refuser(new Error(e.message || 'Le bâti de la scène n’a pas pu se calculer.'));
    };
    fil.postMessage(demande);
  });
}
