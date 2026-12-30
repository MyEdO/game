/** La météo d'une route, sur terre comme en mer : la table qu'on y tire et le décalage de son dé (MyEdO/game#6655). */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { AxeDuCiel } from '../data/schemas/grammaire/valeurs/meteo';
import { procedureDeLaVoie } from '../engine/coque';
import { trouveDans } from '../engine/milieux';
import { currentSeason } from '../engine/saisons';
import { saisonDuProfil, type SaisonDeMeteo } from '../engine/travelStages';
import type { EtatDeJeu } from './etat';
import {
  lignee,
  milieuxDe,
  profilDeVoyageDeLaRoute,
  profilParDefaut,
  regionDe,
  type WorldMap,
} from './worldMap';

/** Le décalage du jet de météo d'étape sur la route `route` : celui de sa région la plus interne qui en déclare un, 0
 *  sans, ou quand le profil de voyage de la route (`profilDeVoyageDeLaRoute`) n'admet pas le décalage de latitude.
 *  EDOC 08 l.62-66 */
function decalageMeteoDeLaRoute(carte: WorldMap | null | undefined, route: string, cat: Catalogue): number {
  if (!profilDeVoyageDeLaRoute(carte, route, cat).decalageDeLatitude) return 0;
  return lignee(carte, regionDe(carte, { route })).find((r) => r.decalageMeteo !== undefined)?.decalageMeteo ?? 0;
}

/** La route maritime `route` traverse-t-elle une mer plus chaude : l'une de ses régions la déclare. MDG 13 l.166 */
function merChaudeSurLaRoute(carte: WorldMap | null | undefined, route: string): boolean {
  return lignee(carte, regionDe(carte, { route })).some((r) => r.merChaude);
}

/** La table de météo de la route `route` à l'horloge du jeu : celle de son profil de voyage, au milieu où l'on voyage
 *  selon la procédure de sa voie ou, pour un milieu sans voie, à ceux de sa région (`saisonDuProfil`, `milieuxDe`) ; le profil
 *  `parDefaut` porte celle d'une procédure que le sien ne nomme pas. EDOC 08 l.50 ; Lustria 83 l.21 ; LSS 35 l.13 ; MDG 13 l.164 */
export function saisonDeLaRoute({ worldMap, gameTime }: Pick<EtatDeJeu, 'worldMap' | 'gameTime'>, route: string, cat: Catalogue): SaisonDeMeteo {
  const milieux = milieuxDe(worldMap, regionDe(worldMap, { route }));
  const procedure = procedureDeLaVoie(worldMap?.routes.find((r) => r.id === route)?.voie?.id, cat);
  const procedureDuMilieu = (milieu: string | undefined) => {
    const voie = entreeDe('milieux', milieu, cat)?.voie?.id;
    return voie === undefined ? undefined : procedureDeLaVoie(voie, cat);
  };
  const sien = profilDeVoyageDeLaRoute(worldMap, route, cat);
  const deLaVoie = [sien, profilParDefaut(cat)].find((p) => p.saisons.some((id) => procedureDuMilieu(entreeDe('weather', id, cat)?.lieu?.id) === procedure));
  return saisonDuProfil(gameTime, deLaVoie ?? sien, (m) => (procedureDuMilieu(m) === undefined ? !deLaVoie && trouveDans(milieux, [m], cat) : procedureDuMilieu(m) === procedure), cat);
}

/** Le décalage du dé de l'axe `axe` de la table `table` sur la route `route` : les siens (`decalages`), sinon celui de la région
 *  (`decalageMeteoDeLaRoute`). EDOC 08 l.62-66 ; MDG 13 l.164-166 */
export function decalageDuCielDeLaRoute({ worldMap, gameTime }: Pick<EtatDeJeu, 'worldMap' | 'gameTime'>, route: string, { decalages }: SaisonDeMeteo, axe: AxeDuCiel, cat: Catalogue): number {
  if (!decalages) return decalageMeteoDeLaRoute(worldMap, route, cat);
  return decalages.saison[currentSeason(gameTime, cat)] + (merChaudeSurLaRoute(worldMap, route) ? decalages.merChaude[axe] ?? 0 : 0);
}
