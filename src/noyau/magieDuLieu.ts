/**
 * LA MAGIE DU LIEU : l'état magique là où se tient le groupe, que lisent l'Incantation, la Focalisation et la
 * Dissipation. C'est celui que déclare la scène où il se tient ; la région s'y replie axe par axe, la scène l'emportant
 * (MyEdO/game#5492). VDM 14 l.7-24 ; EER 084 l.7
 */
import type { Jeu } from './etat';
import type { MagicEnvironment } from '../engine/magicEnvironment';
import type { Scene } from './monde/scene';

/**
 * La scène où se tient le groupe de `etat`, `null` en intermède (LDB 23 l.5) et hors de toute scène. La scène quittée
 * reste en état pendant le trajet et jusqu'à l'écran du lieu d'arrivée (`enSceneDepuis` nul) : le groupe n'y est pas. La
 * scène d'une péripétie s'ouvre en plein voyage (`TravelPlan.interrupted`), une fois son récit acquitté (`travelRecap`).
 */
export function sceneDuGroupe(etat: Pick<Jeu, 'scene' | 'interlude' | 'enSceneDepuis' | 'travelPlan' | 'travelRecap'>): Scene | null {
  const enScene = etat.enSceneDepuis !== null || (etat.travelPlan?.interrupted === true && !etat.travelRecap);
  return enScene && !etat.interlude ? etat.scene : null;
}

/** L'état magique du lieu de `etat`, vide hors de toute scène (`sceneDuGroupe`). */
export const magieDuLieu = (etat: Parameters<typeof sceneDuGroupe>[0]): MagicEnvironment => sceneDuGroupe(etat)?.magie ?? {};
