import type { Get, Set } from '../flowTypes';
import type { Jeu } from '../etat';
import { amarrerLeBateau, lacherLeRafistolage } from '../bateauDuVoyage';
import type { IdDeCompagnie } from '../designations';
import { maxBy } from '../../engine/pick';
import { dayIndex } from '../../engine/clock';
import { compagnieParId, avecLaRouteFinie } from '../compagnies';
import { estTenueParUnSiege } from '../sieges';
import { estHabite, otherEnd, placeById, routeEnMer } from '../worldMap';
import { declareArrivalDiseases, emettreLaFinDuVoyage, etapesDuJour, vitesseAPied, travelArrivalCare } from '../travelFlow';
import { heuresDuJour, minuteDeMarche, trajetDEtape } from '../voyageursDuTrajet';
import { openSequence } from '../rollSeam';
import { garanti } from '../../lib/garanti';
import { cloturer, comptePorteursDeSuite, sequenceEnAttente } from '../effets/suites';
import { MAIN_RENDUE } from '../effets/marche';
import { tendreLEmbuscade } from '../embuscade';
import { t } from '../../i18n';
import { enTreve } from '../camps';
import { jugerLaPiste, ouvrirLaPiste, pisterEnSecret } from '../pistage';
import { avecLeTour } from './journal';
import { OCCUPER_LE_TOUR } from './reglage';
import type { PisteDuTrajet } from './etat';
import { routesDepuis, faconDeLIA } from './conduite';
import { faconsDeLaCompagnie } from './marche';
import { marcheOrdonnee, marcheDuTour } from './ordres';
import { prendreLaRoute, entrerAuLieu } from './executionDesOrdres';
import type { embuscadesDuTour } from './croisements';
import { sansLaCompagnie } from './deroule';
import { finDuTour } from './croisements';

/** La compagnie dont l'ordre de pister se juge maintenant : celle dont la proie n'attend pas elle-même le sien, sinon, d'un cercle de
 *  pisteuses, la première ; `undefined` : toutes sont jugées. PUR. */
export function prochainePisteuse({ compagnies, tourDeCampagne }: Jeu): { compagnie: IdDeCompagnie; proie: IdDeCompagnie } | undefined {
  const { ordres } = tourDeCampagne!;
  const pisteuses = compagnies.flatMap(({ id }) => {
    const ordre = ordres[id];
    return ordre?.verbe === 'pister' ? [{ compagnie: id, proie: ordre.proie }] : [];
  });
  return pisteuses.find(({ proie }) => ordres[proie]?.verbe !== 'pister') ?? pisteuses[0];
}

/** La compagnie `compagnie` a joué son ordre de pister (`OCCUPER_LE_TOUR`) et jette son Test : à l'étape de son siège (`ouvrirLaPiste`), sinon à l'insu
 *  de tous, et, sa piste tenue, part (`suivreLaPiste`). DSLF 118 l.65 ; MyEdO/game#7875 */
export function prendreLaPiste(get: Get, set: Set, { compagnie, proie }: { compagnie: IdDeCompagnie; proie: IdDeCompagnie }): void {
  avecLeTour(set, (tour) => ({ ...tour, ordres: { ...tour.ordres, [compagnie]: OCCUPER_LE_TOUR } }));
  if (!compagnieParId(get(), proie)) return;
  if (estTenueParUnSiege(get(), compagnie) && ouvrirLaPiste(get, set, compagnie, proie)) return;
  if (jugerLaPiste(get, compagnie, proie, pisterEnSecret(get(), compagnie))) suivreLaPiste(get, set, compagnie, proie);
}

/** La piste qui mène la compagnie `id` derrière la proie `proie` : son chemin jusqu'où la proie se tenait (`routesDepuis`), puis ses routes ;
 *  aucune route : la proie vient à elle, n'a pas bougé d'où elle est, nul chemin ne la joint, ou elle ne sort pas d'un camp en trêve (`enTreve`). PUR. MyEdO/game#7875 */
function pisteVers(s: Jeu, id: IdDeCompagnie, proie: IdDeCompagnie): PisteDuTrajet {
  const { debut, trajets } = s.tourDeCampagne!;
  const ici = compagnieParId(s, id)?.position?.lieu;
  const sienne = trajets[proie];
  const la = sienne?.depuis.lieu ?? compagnieParId(s, proie)?.position?.lieu;
  const apres = sienne?.arrivee ?? debut;
  const suite = sienne?.piste?.routes ?? [];
  const bout = suite.reduce((l, id) => l && otherEnd(garanti(s.worldMap!.routes.find((r) => r.id === id), id, 'route de la proie'), l), sienne?.vers.lieu ?? la);
  if (ici === undefined || la === undefined || bout === undefined || (sienne && bout === ici) || enTreve(s, bout)) return { routes: [], apres };
  const approche = ici === la ? [] : routesDepuis(s, id, ici).cheminVers(la).map(({ route }) => route.id);
  return { routes: ici !== la && !approche.length ? [] : [...approche, ...(sienne ? [sienne.route, ...suite] : [])], apres };
}

/** La compagnie `id` prend la première route de la piste `piste` à l'heure qu'il est, comme un autre départ (`prendreLaRoute`), au mode de l'IA
 *  (`faconDeLIA`), les suivantes gardées à son trajet ; la dernière arrive après la proie. Finie, ou sa route fermée, elle reste où elle est. MyEdO/game#7875 */
function poursuivreLaPiste(get: Get, set: Set, id: IdDeCompagnie, { routes: [route, ...routes], apres }: PisteDuTrajet, origine: number): void {
  const s = get();
  const ici = compagnieParId(s, id)?.position?.lieu;
  const voie = s.worldMap?.routes.find((r) => r.id === route);
  if (!voie || ici === undefined || !faconsDeLaCompagnie(s, id, voie, ici).length) return;
  const ordre = { verbe: 'deplacer' as const, route: voie.id, vers: { lieu: otherEnd(voie, ici) }, ...faconDeLIA(s, id, voie, ici, undefined, vitesseAPied(s, { compagnie: id })) };
  const ordonnee = garanti(marcheOrdonnee(s, id, ordre), id, 'marche de la piste');
  const { depart: _debut, arrivee: _prevue, ...marche } = marcheDuTour(s, id, ordonnee);
  const depart = s.gameTime;
  const arrivee = depart + minuteDeMarche(marche.heures, marche.H);
  prendreLaRoute(get, set, id, ordonnee.devis, { ...marche, depart, aConfronterDepuis: depart, ...(routes.length ? { arrivee, piste: { routes, apres } } : { arrivee: Math.max(arrivee, apres + 1) }) }, origine);
}

/** La compagnie `id` suit la proie `proie` (`pisteVers`), à l'origine de sa piste tenue (`jugerLaPiste`). MyEdO/game#7875 */
export function suivreLaPiste(get: Get, set: Set, id: IdDeCompagnie, proie: IdDeCompagnie): void {
  const s = get();
  poursuivreLaPiste(get, set, id, pisteVers(s, id, proie), garanti(maxBy(s.faitsDuTour.filter(({ fait }) => fait.genre === 'piste' && fait.compagnie.id === id), ({ rang }) => rang), id, 'piste de la pisteuse').item.rang);
}

/** La proie `proie` tombe à sa minute dans l'embuscade de la bande `bande` : son trajet reste à confronter depuis elle
 *  (`aConfronterDepuis`), la bande a joué son tour (`OCCUPER_LE_TOUR`), et l'embuscade s'ouvre (`tendreLEmbuscade`).
 *  DSLF 099 l.9 ; MyEdO/game#7467 */
export function tomberDansLEmbuscade(get: Get, set: Set, { bande, proie, minute }: ReturnType<typeof embuscadesDuTour>[number]): void {
  const trajet = garanti(get().tourDeCampagne!.trajets[proie], proie, 'trajet de la proie');
  avecLeTour(set, (tour) => ({ ...tour, ordres: { ...tour.ordres, [bande]: OCCUPER_LE_TOUR }, trajets: { ...tour.trajets, [proie]: { ...trajet, aConfronterDepuis: minute } } }));
  tendreLEmbuscade(get, set, { bande, proie, route: trajet.route, mode: trajet.mode });
}

/** Les arrivées échues à la minute du temps du tour. Un trajet sous la règle `voyage-etapes` (`EtatDEtape`), aucune séquence
 *  n'attendant, finit d'abord sa dernière Étape (`etapesDuJour` à toute sa route), tenue ou non (`tenuParUnHumain`), à qui
 *  il confie sa fin (`finirLeTrajet`) ; une séquence attendant déjà, son arrivée attend le pas suivant. Sans elle, sa fin
 *  (`finirLeTrajet`). EDOC 08 l.90 ; Lustria 83 l.9 ; MyEdO/game#6083 ; MyEdO/game#7127 ; MyEdO/game#7138 */
export function arriverALaMinute(get: Get, set: Set): void {
  for (const { id } of get().compagnies) {
    const trajet = get().tourDeCampagne!.trajets[id];
    if (!trajet || trajet.arrivee > get().gameTime) continue;
    const etapes = trajet.etapes === undefined ? undefined : trajetDEtape(get(), { compagnie: id });
    if (!etapes) { finirLeTrajet(get, set, id); continue; }
    if (sequenceEnAttente(get())) return;
    const avant = comptePorteursDeSuite(get());
    openSequence(get, set, { title: t('tf.titreDuJour'), purpose: 'test', steps: etapesDuJour(get, { compagnie: id }, etapes.km) });
    cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'finirLeTrajet', compagnie: id }]);
  }
}

/** La fin du trajet de la compagnie `id`, sa dernière Étape finie : sous la règle `voyage-etapes` (`EtatDEtape`), la Phase
 *  d'arrivée de ses voyageurs (`travelArrivalCare`,
 *  `declareArrivalDiseases`) ; puis la compagnie à son lieu, logée (`logerLaCompagnieASonLieu`) dès cette minute, son
 *  trajet retiré et sa route gardée (`avecLaRouteFinie`, `entrerAuLieu`), son bateau à quai, ce qu'on y a réparé en route perdu à un lieu
 *  habité (`lacherLeRafistolage`, Lustria 83 l.96), d'où elle poursuit sa piste (`poursuivreLaPiste`). EDOC 09 l.19, l.21 ; LDB 10 l.864 ; MyEdO/game#6083, MyEdO/game#7127 */
export function finirLeTrajet(get: Get, set: Set, id: IdDeCompagnie): void {
  const trajet = garanti(get().tourDeCampagne!.trajets[id], id, 'trajet qui arrive');
  if (trajet.diseasesAtStart) {
    const voyageurs = { compagnie: id };
    const care = [...travelArrivalCare(get, set, voyageurs), ...declareArrivalDiseases(get, set, voyageurs, trajet.diseasesAtStart)];
    if (care.length) get().ecrireAuJournal(care);
  }
  emettreLaFinDuVoyage(get, set, { compagnie: id });
  avecLeTour(set, (tour) => ({ ...tour, trajets: sansLaCompagnie(tour.trajets, id) }));
  set((etat: Jeu) => avecLaRouteFinie(etat, id, trajet.route, trajet.arrivee, heuresDuJour(trajet, dayIndex(trajet.arrivee - 1))));
  if (trajet.bateau) {
    const { worldMap, catalogue } = get();
    const route = garanti(worldMap!.routes.find((r) => r.id === trajet.route), trajet.route, 'route du trajet fini');
    amarrerLeBateau(set, trajet.bateau, { kind: 'au-lieu', ref: trajet.vers }, routeEnMer(route, catalogue) ? route.km : undefined);
    if (estHabite(worldMap, garanti(placeById(worldMap!, trajet.vers.lieu), trajet.vers.lieu, 'lieu d’arrivée'), catalogue)) lacherLeRafistolage(get, set, trajet.bateau);
  }
  entrerAuLieu(get, set, id, trajet.vers, trajet.faitDuDepart);
  if (trajet.piste) poursuivreLaPiste(get, set, id, trajet.piste, trajet.faitDuDepart);
  if (get().tourDeCampagne!.trajets[id]) return;
  const s = get();
  if (id !== s.compagnieDuGroupe || !s.reglageDuTour?.rendLaMain || s.gameTime >= finDuTour(s)) return;
  avecLeTour(set, (tour) => ({ ...tour, mainRendue: true, ordres: sansLaCompagnie(tour.ordres, id) }));
}
