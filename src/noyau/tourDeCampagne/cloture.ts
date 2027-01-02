import type { Get, Set } from '../flowTypes';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie } from '../designations';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { changerLaCompagnie, compagnieParId, designeLaCompagnie, effectifDeLaCompagnie, estDUnJoueur } from '../compagnies';
import { passerLesPossessions, repartirLeButin } from '../affairesDesMorts';
import { jouerPourLIA } from '../piloteDeCascade';
import { butinDesVaincus, verserLesBourses } from '../effets/butin';
import { solderCeQuiSEnVa } from '../effets/effets';
import { sEquipeSeul } from '../lieutenants';
import { partagerLesSacs } from '../partageDesSacs';
import { prendreLesObjets } from '../bourseFlow';
import { menerLesCoffres, pillerLeCoffre } from '../affairesDuCoffre';
import { changerLeCoffre, direLeCoffre } from '../coffre';
import { unitesDuTrapping } from '../../engine/items/inventaire';
import { laisserPartirLeHeros } from '../compositionDuGroupe';
import { estTenueParUnSiege } from '../sieges';
import { recompenserLaCompagnie } from '../piloteDesCompagnies';
import { checkPartyWiped } from '../partyWipe';
import { designeLeLieu } from '../worldMap';
import { otherEnd } from '../routesDuPlan';
import { logerLaCompagnieASonLieu, quitterLeLogement } from '../lieuDeLaReserve';
import { garanti } from '../../lib/garanti';
import { cloturer } from '../effets/suites';
import { delitsRecents } from '../justiceDuTour';
import { remettreLesParts } from '../equipes';
import { graineDuTirage } from '../battleRng';
import { compterLesMorts, mortsEnFiches, redeployerLesGuets } from '../garde';
import { entrainerLesPostes, pourvoirLesPostes, remplacerLesMorts } from '../chefsDePoste';
import { menerLesApproches } from '../approches';
import { retenirLesGarnisons } from '../renseignement';
import { campDe, lieuxChezSoi, repliDe } from '../camps';
import { noterEntreLesCamps } from '../ententes';
import { bandesVuesNotees } from '../vueDesBandes';
import { refusDEclairer } from '../eclaireurs';
import { suivreLesPlansDOffice } from '../progressionDOffice';
import { garderLesPrisonniers } from '../prisonniers';
import { avancerLesChantiers } from '../chantierDuLieu';
import { avancerLesTravaux } from '../travauxDuLieu';
import { aUnMembreVivant } from './presence';
import { journaliser, avecLeTour, deplacer } from './journal';
import { quitterLeTrajet } from '../finDuTrajet';
import { refusDOrdonner } from './ordres';
import { TENIR } from './reglage';
import { vaincreAuLieu } from './rencontre';
import { routesOuvertes } from './marche';
import { daterLesCompagniesLibres, dissoudreLesCompagnies, traceDesPartis } from './compagnies';
import { materielDeLaRoute } from './executionDesOrdres';
import { suivreLesPolitiques } from '../politiques';
import { formerLesBandes, leverLesEquipes, leveesEchues, leverLesPretendants, leverLesReponses } from './levees';

/** Sous `ReglageDuTour.depuisLeCamp`, les affaires du tour réglées, chaque compagnie qui garde un membre vivant rentre à son camp (`campDe`), ou l'établit où son
 *  ordre `camper` l'a menée sans défaite : elle quitte son trajet et son logement, et se loge au camp. Vaincue à son camp, elle l'y reste ; son repaire perdu, elle se replie (`repliDe`), dit au journal. MyEdO/game#7875 */
export function rentrerAuxCamps(get: Get, set: Set): void {
  if (!get().reglageDuTour?.depuisLeCamp) return;
  const { ordres } = get().tourDeCampagne!;
  for (const { id } of get().compagnies) {
    const c = compagnieParId(get(), id)!;
    const ancien = campDe(get(), c);
    if (ancien === undefined || c.garde || !aUnMembreVivant(get(), id)) continue;
    const ordre = ordres[id];
    const voulu = ordre?.verbe === 'camper' && c.position?.lieu === ordre.lieu && !c.vaincue ? ordre.lieu : ancien;
    const repli = repliDe(get(), c, voulu), camp = repli ?? voulu;
    if (repli !== undefined) pillerLeCoffre(get, set, id, { repaire: voulu });
    if (repli !== undefined) journaliser(get, { genre: 'repli', numero: get().tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), repaire: designeLeLieu(get().worldMap, voulu), camp: designeLeLieu(get().worldMap, repli) });
    changerLaCompagnie(set, id, (x) => ({ ...x, camp }));
    if (c.position?.lieu === camp) continue;
    quitterLeTrajet(get, set, { compagnie: id });
    gagner(get, set, id, camp);
  }
}

/** Les objets que la compagnie `id` garde au coffre (`ReglageDuTour.coffre`), portés par les siens, y passent, dit au journal (fait `coffre`). MyEdO/game#5215 */
function verserAuCoffre(get: Get, set: Set, id: IdDeCompagnie): void {
  for (const objet of get().reglageDuTour?.coffre?.objets ?? []) {
    const siens = effectifDeLaCompagnie(get(), id), n = unitesDuTrapping(siens, objet, get().catalogue);
    if (!n) continue;
    prendreLesObjets(get, set, siens, { objet, nombre: n }, undefined);
    changerLeCoffre(set, id, objet, n);
    direLeCoffre(get, id, objet, n);
  }
}

/** La compagnie `id` quitte son logement et se loge au lieu `lieu`, sans route ni jour. */
export function gagner(get: Get, set: Set, id: IdDeCompagnie, lieu: IdDeLieu): void {
  quitterLeLogement(get, set, id);
  deplacer(get, set, id, { lieu });
  logerLaCompagnieASonLieu(get, set, id);
}

/** Le refus de passer chez soi, de la compagnie `compagnie` au lieu `lieu` : celui d'un ordre (`refusDOrdonner`), ou un lieu qui n'est ni son camp ni à elle
 *  (`lieuxChezSoi`) ; `null` : elle y passe. PUR. MyEdO/game#7875 */
export function refusDePasserChezSoi(s: Jeu & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie, lieu: IdDeLieu): RaisonDuRefus | null {
  const c = compagnieParId(s, compagnie);
  return refusDOrdonner(s, compagnie, TENIR) ?? (c && lieuxChezSoi(s, c).some((p) => p.id === lieu) ? null : { motif: 'ordreNonOffert' });
}

/** Ce qui empêche la compagnie `compagnie` d'envoyer un éclaireur au lieu `lieu` avant son ordre du tour (`refusDEclairer`) ; `null` : il part. PUR. MyEdO/game#7875 */
export const refusDEnvoyerUnEclaireur = (s: Jeu & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie, lieu: IdDeLieu): RaisonDuRefus | null =>
  refusDOrdonner(s, compagnie, TENIR) ?? refusDEclairer(s, compagnie, lieu);

/** Le camp `perdant` cède la place au camp `gagnant` (`vaincreAuLieu`), et ses factions en gardent rancune (`noterEntreLesCamps`). CRB 028 l.158 */
export function cederLaPlace(get: Get, set: Set, gagnant: readonly IdDeCompagnie[], perdant: readonly IdDeCompagnie[]): void {
  vaincreAuLieu(get, set, gagnant, perdant);
  noterEntreLesCamps(get, set, perdant, gagnant, 'aCede');
}

/** La compagnie de l'IA `id`, dont un recherché échappe à qui le chasse, gagne le premier lieu voisin par ses routes ouvertes
 *  (`routesOuvertes`), sans délai, et s'y loge (`logerLaCompagnieASonLieu`) ; une compagnie d'un joueur reste où elle est, seule la
 *  poursuite a échoué. Valeur maison du tour. DSLF 104 l.17 ; MyEdO/game#7467 */
export function fuirAuLieuVoisin(get: Get, set: Set, id: IdDeCompagnie): void {
  const c = garanti(compagnieParId(get(), id), id, 'compagnie du fuyard');
  const ici = c.position?.lieu;
  const [route] = c.pilotage && ici ? routesOuvertes(get(), id)(ici) : [];
  if (!route || !ici) return;
  quitterLeLogement(get, set, id);
  deplacer(get, set, id, { lieu: otherEnd(route, ici) });
  logerLaCompagnieASonLieu(get, set, id);
}

/** Chaque compagnie de l'IA arrivée à un lieu y laisse ses morts : ce qui sert (`partagerLesSacs`), leur Bourse (`verserLesBourses`),
 *  leurs montures, véhicules et engins (`passerLesPossessions`), et ce que ses vivants peuvent porter (`repartirLeButin`) pris sur eux, ceux qui viennent d'un lieu comptés à y
 *  remplacer (`compterLesMorts`), leurs affaires soldées (`solderCeQuiSEnVa`), puis ils quittent l'état (`laisserPartirLeHeros`) ; sauf un mort recherché (`Casier.mandats`), dont la prime court.
 *  Valeur maison du tour. MyEdO/game#6363, MyEdO/game#7825, MyEdO/game#6407 */
function laisserLesMorts(get: Get, set: Set): void {
  for (const { id, pilotage, position } of get().compagnies) {
    if (!pilotage || !position || estTenueParUnSiege(get(), id) || !aUnMembreVivant(get(), id)) continue;
    const morts = () => effectifDeLaCompagnie(get(), id).filter((h) => h.dead);
    if (!morts().length) continue;
    partagerLesSacs(get, id, () => materielDeLaRoute(get(), id));
    verserLesBourses(get, set, morts(), id);
    passerLesPossessions(get, set, id);
    const lignes = butinDesVaincus(morts(), get().forgerUnId, get().catalogue);
    const receveurs = effectifDeLaCompagnie(get(), id).filter((h) => !h.dead && !sEquipeSeul(get(), h));
    const destinataires = Object.entries(repartirLeButin(get(), lignes, receveurs));
    if (destinataires.length) jouerPourLIA(get, receveurs[0].id, (actions) => {
      for (const [ligne, vers] of destinataires) actions.transmettreLObjet(garanti(lignes.find((g) => g.uid === ligne)?.transfert, ligne, 'possession du mort').lot[0].uid, vers);
    });
    const partis = morts().filter((h) => !h.casier?.mandats?.length);
    if (!partis.length) continue;
    const c = garanti(compagnieParId(get(), id), id, 'compagnie des morts');
    compterLesMorts(get, set, c, mortsEnFiches(c.reserve.filter(({ heros }) => partis.some((h) => h.id === heros.id))));
    solderCeQuiSEnVa(get, set, new Set(partis.map((h) => h.id)));
    set(traceDesPartis(get(), partis));
    for (const { id: mort } of partis) laisserPartirLeHeros(get, set, mort);
  }
}

/** Les PX que le tour vaut à chaque bande de joueur (`ReglageDuTour.survie`). CRB 076 l.129 ; MyEdO/game#5215 */
function payerLaSurvie(get: Get, set: Set): void {
  const { survie } = get().reglageDuTour!;
  if (survie) for (const c of get().compagnies.filter(estDUnJoueur)) recompenserLaCompagnie(get, set, c.id, survie);
}

/** Étape 6, la clôture du tour : le constat du groupe (`checkPartyWiped`, avant que ses
 *  morts ne se dissolvent), la survie payée (`payerLaSurvie`), les compagnies libres datées (`daterLesCompagniesLibres`), les parts des équipes remises à leur chef (`remettreLesParts`), celles que la mort a vidées,
 *  les réponses rentrées et celles que le jeu oublie dissoutes (`dissoudreLesCompagnies`), les morts des autres laissés (`laisserLesMorts`), les déserteurs mis en bande (`formerLesBandes`), les prisonniers gardés, nourris, rachetés ou relâchés (`garderLesPrisonniers`), les équipes des repaires levées (`leverLesEquipes`), le Guet porté où l'on sévit (`redeployerLesGuets`), les recrues entraînées, puis les chefs et les hommes morts remplacés (`entrainerLesPostes`, `pourvoirLesPostes`, `remplacerLesMorts`), les travaux avancés (`avancerLesTravaux`), puis l'humeur des
 *  habitants comptée (`compterLHumeur`) et suivie, les places approchées (`menerLesApproches`), ce que chacun retient des garnisons (`retenirLesGarnisons`), les travaux ordonnés (`suivreLHumeur`, `ordonnerLesTravaux`), les levées échues
 *  (`leveesEchues`, `leverDesCompagnies`) et le tour suivant (`passerAuTourSuivant`), chacun à la suite du précédent. */
export function cloreLeTour(get: Get, set: Set): void {
  checkPartyWiped(get, set);
  for (const { id } of get().compagnies) verserAuCoffre(get, set, id);
  menerLesCoffres(get, set);
  payerLaSurvie(get, set);
  daterLesCompagniesLibres(get, set);
  remettreLesParts(get, set);
  dissoudreLesCompagnies(get, set);
  laisserLesMorts(get, set);
  formerLesBandes(get, set);
  garderLesPrisonniers(get, set, get().tourDeCampagne!.debut);
  leverLesEquipes(get, set);
  redeployerLesGuets(get, set, (lieu) => delitsRecents(get(), lieu));
  entrainerLesPostes(get, set, get().tourDeCampagne!.debut);
  pourvoirLesPostes(get, set);
  remplacerLesMorts(get, set, get().tourDeCampagne!.debut);
  avancerLesTravaux(get, set, get().tourDeCampagne!.debut);
  avancerLesChantiers(get, set, get().tourDeCampagne!.debut);
  menerLesApproches(get, set, get().tourDeCampagne!.debut);
  retenirLesGarnisons(get, set);
  cloturer(get, set, undefined, [{ verbe: 'compterLHumeur' }, { verbe: 'suivreLHumeur' }, ...leveesEchues(get()), { verbe: 'passerAuTourSuivant' }]);
}

/** Le tour suivant : les réponses aux griefs (`leverLesReponses`), les prétendants aux colonies déchues (`leverLesPretendants`), les politiques des factions, bandes levées comprises (`suivreLesPolitiques`), les plans suivis d'office (`suivreLesPlansDOffice`), numéro suivant, début à `gameTime`, ordres vidés, graine
 *  de reprise du tirage. */
export function passerAuTourSuivant(get: Get, set: Set): void {
  leverLesReponses(get, set);
  leverLesPretendants(get, set);
  suivreLesPolitiques(get, set);
  set((s: Jeu) => bandesVuesNotees(s));
  suivreLesPlansDOffice(get, set);
  const numero = get().tourDeCampagne!.numero;
  avecLeTour(set, (tour) => ({ ...tour, numero: numero + 1, debut: get().gameTime, graine: graineDuTirage(), ordres: {} }));
  journaliser(get, { genre: 'cloture', numero });
}
