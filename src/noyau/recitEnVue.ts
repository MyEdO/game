/**
 * LE RÉCIT DE VOYAGE EN VUE (#3328, #4574) — ce qu'un hôte montre du récit d'un trajet (`travelRecap`), en données :
 * son issue (arrivée, interruption, arrêt, embuscade en attente), ses lieux et sa route, son mode, sa distance et ce
 * qui en reste, la durée du voyage arrivé et chaque journée du segment (`journeeEnVue`). Lecteur PUR, lu par la
 * projection des hôtes (`hote/projection.ts`).
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { distanceDeRoute, type Distance } from '../engine/travel';
import { fenetreDuJeu } from './combatAuto';
import { modeEnVue, type ModeEnVue } from './carteEnVue';
import { journeeEnVue, type JourneeEnVue } from './voyageEnVue';
import { nomDuLieu, routeEnMer } from './worldMap';
import { garanti } from '../lib/garanti';

/** Le récit en vue : son issue ; `depart`, `arrivee` et `route` par leur id, `de` et `vers` les noms des deux lieux ;
 *  `distance` du trajet et `reste`, la distance exacte qui reste (`null` à l'arrivée), en milles en mer, en km ailleurs ;
 *  `dureeMin`, la durée du voyage arrivé en minutes de jeu (`null` hors d'une arrivée) ; `journees`, chaque journée du
 *  segment. */
export interface RecitEnVue {
  issue: 'arrivee' | 'interruption' | 'arret' | 'embuscade';
  depart: IdDeLieu; arrivee: IdDeLieu; route: string; de: string; vers: string;
  mode: ModeEnVue;
  distance: Distance; reste: Distance | null; dureeMin: number | null;
  journees: JourneeEnVue[];
}

/** Le récit du trajet que le groupe vient de faire, quand il tient la main (`fenetreDuJeu`) ; `null` sinon. PUR. */
export function recitEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, cat = catalogueDu(s)): RecitEnVue | null {
  const r = s.travelRecap;
  if (!r || fenetreDuJeu(s)?.cle !== 'recitDeVoyage') return null;
  const nom = (id: IdDeLieu) => nomDuLieu(s.worldMap, id);
  const arrive = r.status === 'arrived';
  const enMer = routeEnMer(garanti(s.worldMap?.routes.find((x) => x.id === r.route), r.route, 'route du récit'), cat);
  return {
    issue: r.then ? 'embuscade' : arrive ? 'arrivee' : r.status === 'interrupted' ? 'interruption' : 'arret',
    depart: r.depart, arrivee: r.arrivee, route: r.route, de: nom(r.depart), vers: nom(r.arrivee),
    mode: modeEnVue(r.mode, cat),
    distance: distanceDeRoute(r.km, enMer),
    reste: arrive ? null : distanceDeRoute(Math.max(0, r.km - r.kmDone), enMer),
    dureeMin: r.dureeMin ?? null,
    journees: r.days.map((d) => journeeEnVue(d, cat)),
  };
}
