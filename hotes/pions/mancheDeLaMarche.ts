/** La marche au doigt (MyEdO/game#7261) : un manche au bas de la vue, que seul montre un écran tactile ; le pouce posé dessus mène le visiteur, l'autre main tourne son regard. */
import type { ImmersionMontee } from '../immersion/immersion';

export function mancheDeLaMarche(racine: HTMLElement, { pousser }: ImmersionMontee, signal: AbortSignal): void {
  const manche = document.createElement('div'), pouce = document.createElement('i');
  manche.className = 'manche-de-la-marche';
  manche.setAttribute('aria-hidden', 'true');
  manche.append(pouce);
  racine.append(manche);
  const mener = (droite: number, avant: number) => {
    pousser(droite, avant);
    pouce.style.transform = `translate(${50 * droite}%, ${-50 * avant}%)`;
  };
  const suivre = (e: PointerEvent) => {
    if (e.type === 'pointermove' && !manche.hasPointerCapture(e.pointerId)) return;
    if (e.type === 'pointerdown') manche.setPointerCapture(e.pointerId);
    const { left, top, width, height } = manche.getBoundingClientRect(), x = 2 * (e.clientX - left) / width - 1, y = 1 - 2 * (e.clientY - top) / height;
    const loin = Math.max(1, Math.hypot(x, y));
    mener(x / loin, y / loin);
  };
  manche.addEventListener('pointerdown', suivre);
  manche.addEventListener('pointermove', suivre);
  manche.addEventListener('lostpointercapture', () => mener(0, 0));
  signal.addEventListener('abort', () => manche.remove(), { once: true });
}
