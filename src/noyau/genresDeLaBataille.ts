/** Les genres d'étape de la bataille : le dé des Scènes du Round, l'Activité de préparation, la Scène de Test, la Scène
 *  « Tenez votre position » (le Test des PJ, puis celui de l'armée ennemie), le Test spectaculaire de Puissance de chaque
 *  armée, la fin du Round sous un facteur environnemental et le Test de la troupe alliée, le choix de l'armée vaincue, le
 *  Rassemblement et le tirage du facteur. ADE II 28 l.9-54, ADE II 29 l.3-19, l.52-54, l.200-213 */
export const BATTLE_SITUATION_KIND = 'bataille-ouverture';
export const BATTLE_PREP_KIND = 'bataille-preparation';
export const BATTLE_SCENE_KIND = 'bataille-scene';
export const BATTLE_HOLD_KIND = 'bataille-tenue';
export const BATTLE_ENEMY_HOLD_KIND = 'bataille-tenue-ennemi';
export const BATTLE_CLASH_KIND = 'bataille-puissance';
export const BATTLE_ROUND_END_KIND = 'bataille-fin-de-round';
export const BATTLE_TROOP_KIND = 'bataille-troupe';
export const BATTLE_ROUT_KIND = 'bataille-cloture';
export const BATTLE_RALLY_KIND = 'bataille-rassemblement';
export const BATTLE_HAZARD_KIND = 'bataille-alea';
