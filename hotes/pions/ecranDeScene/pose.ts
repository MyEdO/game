/** Pose autour de la scène ce que le kit en dessine. */
import { poserLEcran } from '../../kit/pose';
import { poserLesInsecables } from '../../kit/survols';
import type { SceneMontee } from './scene';

/** Dit au bouton des noms s'ils se lisent tous. */
export const marquerLesNoms = (s: SceneMontee) => s.pose.querySelector('[data-noms]')?.setAttribute('aria-pressed', String(s.racine.classList.contains('noms')));

/** Pose `ecran` au moment du jour `moment`, devant la scène jouée ou de départ, devant elle assombrie, ou devant la cité. */
export const poserDevant = (s: SceneMontee, ecran: Parameters<typeof poserLEcran>[1], { moment, au }: { moment: string; au: 'depart' | 'jeu' | 'fond' | 'cite' }) => {
  s.racine.hidden = false;
  s.racine.dataset.moment = moment;
  s.racine.classList.toggle('au-depart', au === 'depart');
  s.racine.classList.toggle('en-fond', au === 'fond' || au === 'cite');
  s.racine.classList.toggle('parle', s.parle);
  s.racine.classList.toggle('en-cite', au === 'cite');
  if (au !== 'cite') s.fondDeLaCite.cacher();
  poserLEcran(s.pose, ecran, { apres: poserLesInsecables });
  marquerLesNoms(s);
};
