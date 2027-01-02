/**
 * LE LECTEUR D'UNE SCÈNE (`scene.ts`), aux pièces d'un écran en scène (`piecesDeScene.ts`) : son image, qui se presse pour la
 * suspendre, l'appel à la voir ou la revoir, et ses commandes, qui s'effacent tant qu'elle joue : lecture et curseur du temps.
 * MyEdO/game#7981
 */
import { suivreLaPrise } from '../marques';
import { appelDeScene, curseurDeScene, outilDeScene } from '../piecesDeScene';
import { jouerLaScene, type Scene, type SceneJouee } from './scene';

const temps = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
/** Combien de temps les commandes restent en vue après un geste, tant que la scène joue. */
const EN_VUE = 2600;

/** Monte `scene` et ses commandes dans `racine`, à son début, en attente du joueur. */
export function monterLaScene(racine: HTMLElement, scene: Scene): SceneJouee {
  let minuterie = 0;
  racine.classList.add('projection', 'en-scene', 'gs-devant');
  racine.innerHTML = `<div data-ecran></div><div class="gs-chrome"><div data-appel></div><div class="commandes"><span data-lecture></span>${
    curseurDeScene({ nom: 'Instant de la scène', valeur: 0, min: 0, max: scene.dureeMs, pas: 20, texte: temps(0), attrs: 'data-temps', ferme: false })}</div></div>`;
  const la = (nom: string) => racine.querySelector<HTMLElement>(`[data-${nom}]`)!, ecran = la('ecran'), curseur = la('temps').querySelector('input')!, heure = la('temps').querySelector('output')!;
  /** Dit l'instant `ms` sur les commandes. */
  const situer = (ms: number) => {
    curseur.value = String(Math.round(ms));
    suivreLaPrise(curseur);
    heure.textContent = temps(ms);
  };
  /** Montre les commandes ; la scène qui joue les efface quand plus rien ne bouge. */
  const montrer = () => {
    racine.classList.remove('seule');
    clearTimeout(minuterie);
    if (!jouee.enPause) minuterie = window.setTimeout(() => racine.classList.add('seule'), EN_VUE);
  };
  const dire = () => {
    const { ms, enPause } = jouee, auBout = ms >= scene.dureeMs;
    la('appel').innerHTML = enPause && (auBout || ms === 0) ? appelDeScene({ nom: auBout ? 'Revoir' : 'Voir la scène', attrs: 'data-a="lecture"' }) : '';
    la('lecture').innerHTML = outilDeScene({ nom: enPause ? 'Lecture' : 'Pause', touche: 'Espace', attrs: 'data-a="lecture"' });
    montrer();
  };
  const jouee = jouerLaScene(ecran, scene, { attend: true, auBout: () => dire(), chaqueImage: situer });
  const basculer = () => { if (jouee.enPause) jouee.jouer(); else jouee.pause(); dire(); };
  racine.addEventListener('click', (ev) => { const cible = ev.target as Element; if (ecran.contains(cible) || cible.closest('[data-a="lecture"]')) basculer(); });
  racine.addEventListener('pointermove', montrer);
  racine.ownerDocument.addEventListener('keydown', (ev) => {
    if (ev.key !== ' ' || !racine.isConnected || (ev.target as Element).closest('button')) return;
    ev.preventDefault();
    basculer();
  });
  curseur.addEventListener('input', () => { jouee.aller(Number(curseur.value)); dire(); });
  dire();
  return jouee;
}
