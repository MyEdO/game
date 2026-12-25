/**
 * LA MAGIE DU LIEU : l'état magique là où se tient le groupe, que lisent l'Incantation, la Focalisation et la
 * Dissipation. C'est celui que déclare la scène où il se tient ; la région s'y replie axe par axe, la scène l'emportant
 * (MyEdO/game#5492). VDM 14 l.7-24 ; EER 084 l.7
 */
import type { Jeu } from './etat';
import type { MagicEnvironment } from '../engine/magicEnvironment';
import type { Combatant } from '../engine/types';
import { effetsAgissants } from '../engine/suspension';

/**
 * L'état magique du lieu de `etat`, vide en intermède (LDB 23 l.5) et hors de toute scène. La scène quittée reste en état
 * pendant le trajet et jusqu'à l'écran du lieu d'arrivée (`enSceneDepuis` nul) : elle n'y vaut pas. La scène d'une
 * péripétie s'ouvre en plein voyage (`TravelPlan.interrupted`), une fois son récit acquitté (`travelRecap`). S'y ajoutent
 * les phénomènes que l'op `phenomene` a posés ou neutralisés pour `lanceur`, ou pour tout le lieu sur l'un des présents.
 */
export function magieDuLieu(
  etat: Pick<Jeu, 'scene' | 'interlude' | 'enSceneDepuis' | 'travelPlan' | 'travelRecap' | 'battle' | 'party'>, lanceur: Combatant,
): MagicEnvironment {
  const enScene = etat.enSceneDepuis !== null || (etat.travelPlan?.interrupted === true && !etat.travelRecap);
  const lieu: MagicEnvironment = (enScene && !etat.interlude && etat.scene?.magie) || {};
  const presents = etat.battle?.combatants ?? etat.party;
  const effets = [
    ...effetsAgissants(lanceur).filter((e) => !e.phenomene?.auLieu),
    ...presents.flatMap((c) => effetsAgissants(c).filter((e) => e.phenomene?.auLieu)),
  ].flatMap((e) => e.phenomene ?? []);
  if (!effets.length) return lieu;
  return {
    ...lieu,
    poses: effets.flatMap(({ pose }) => pose ?? []),
    neutralises: effets.flatMap(({ neutralise }) => neutralise ?? []),
  };
}
