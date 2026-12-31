/** Ce que l'on crie dans la rue au visiteur qui passe : une voix à la fois, au-dessus de qui la pousse. MyEdO/game#7262 */
import { Vector3, type PerspectiveCamera } from 'three';

/** Entre quelles distances (m) un appel s'entend : plus près, il se parle. */
const DE_M = 3.5, A_M = 18;
/** Combien de temps (s) un appel se lit, et le silence qui le suit. */
const CRI_S = 4, SILENCE_S = 6;

/** Qui crie `appel`, le haut de sa tête à `tete`, à `distance` mètres du visiteur. */
interface Crieur { id: string; appel: string; tete: Vector3; distance: number }

/** Les appels de la rue que regarde `camera`, écrits dans `racine`. */
export function entendreLesAppels(racine: HTMLElement, camera: PerspectiveCamera) {
  const bulle = document.createElement('p');
  bulle.className = 'appel-de-la-rue';
  bulle.hidden = true;
  racine.append(bulle);
  const dits = new Map<string, number>(), ecran = new Vector3();
  let minuteur = 0, enCours: string | null = null, instant = 0;
  const taire = () => { enCours = null; bulle.hidden = true; minuteur = SILENCE_S; };
  return {
    /** Fait passer `dt` secondes : le plus proche des `crieurs` que l'on n'a pas entendu depuis le plus longtemps prend la voix. */
    avancer(dt: number, crieurs: readonly Crieur[]) {
      instant += dt;
      minuteur -= dt;
      const aPortee = crieurs.filter(({ distance, tete }) => distance > DE_M && distance < A_M && Math.abs(ecran.copy(tete).project(camera).z) <= 1 && Math.abs(ecran.x) < 0.9 && Math.abs(ecran.y) < 0.9);
      if (enCours === null && minuteur <= 0 && aPortee.length) {
        const voix = [...aPortee].sort((a, b) => (dits.get(a.id) ?? 0) - (dits.get(b.id) ?? 0) || a.distance - b.distance)[0];
        enCours = voix.id;
        dits.set(voix.id, instant);
        bulle.textContent = voix.appel;
        minuteur = CRI_S;
      }
      if (enCours === null) return;
      const voix = aPortee.find((c) => c.id === enCours);
      if (!voix || minuteur <= 0) return taire();
      ecran.copy(voix.tete).project(camera);
      Object.assign(bulle.style, { left: `${(ecran.x + 1) * 50}%`, top: `${(1 - ecran.y) * 50}%` });
      bulle.hidden = false;
    },
    taire,
    demonter: () => bulle.remove(),
  };
}
