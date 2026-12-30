import type { Get, Set } from '../flowTypes';
import type { Compagnie, Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { amarrerLeBateau } from '../bateauDuVoyage';
import type { IdDeCompagnie, IdDeProfil } from '../designations';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { valeurAuPoste } from '../besoinsDeCompagnie';
import { bourseBrass } from '../../engine/bourse';
import { MINUTES_PER_DAY } from '../../engine/clock';
import {
  avecLaCompagnie,
  compagnieParId,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  enLice,
  estUnLieuDeSaFaction,
  herosDeLaReserve,
  membreParId,
  membresDebout,
} from '../compagnies';
import { estTenueParUnSiege } from '../sieges';
import { designeLeLieu } from '../worldMap';
import { logerLaCompagnieASonLieu, quitterLeLogement } from '../lieuDeLaReserve';
import { quitterLeTravail, seMettreAuTravail } from '../travailDesCompagnies';
import { faitsDuMouvement, payFromGroup } from '../bourseFlow';
import { payerLesPeages } from '../travelFlow';
import type { DevisDeTrajet } from '../travelFlow';
import { etatInitialDEtape, maladiesAuDepart } from '../voyageursDuTrajet';
import { travelModeLabels } from '../../engine/travel';
import type { Money } from '../../engine/money';
import { garanti } from '../../lib/garanti';
import { sequenceEnAttente } from '../effets/suites';
import { jouerPourLIA } from '../cascade';
import { acheteurDesPrises, debouchesDesPrises } from '../merchantFlow';
import { refusDuMarche } from '../landMarketFlow';
import { negocier } from '../negoceDesCompagnies';
import { laisserLesSedentaires } from '../gages';
import { offresDesObjets } from '../lieuFlow';
import { emplettesDesPreparatifs, faireLesEmplettes, faireReparer } from '../achatsALEtal';
import { preparatifsDuTrajet } from '../preparatifs';
import type { Preparatif } from '../preparatifs';
import { lieuDeRecrutement } from '../recrutement';
import { besoinsDuConvoi, cargaisonDe } from '../convoi';
import { laisserPartirLeHeros } from '../partyFlow';
import { visiterLeSite } from '../sites';
import { WORLD_STEP_OWNER } from '../pendings/cascade';
import { t } from '../../i18n';
import { catalogueDu } from '../../engine/catalogueDu';
import { bandesVuesNotees } from '../vueDesBandes';
import { eclaireurDeLIA } from '../eclaireurs';
import { sEquiperDeSaBourse } from '../delegationDuPlan';
import { tientSaBourse } from '../lieutenants';
import { mettreLeSiege } from '../siegesDuTour';
import type { OrdreDeCampagne } from './etat';
import { butsDe } from '../profilsDeCompagnie';
import type { MarcheOrdonnee, MarcheDuTour } from './ordres';
import { avecLeTour, deplacer, journaliserLOrdre, journaliser } from './journal';
import { sansLaCompagnie } from './deroule';
import { departDeLaFaction, departsDe } from './departs';
import { ordreDeLIA, contratsRetenus } from './forces';
import { TENIR } from './reglage';
import { refusDOrdonner, faitMarcher, marcheTenable, marcheOrdonnee, marcheDuTour } from './ordres';
import { partAFlot, recruter } from './intendance';
import { objetsCherches, previsionsDeLIA, cheminDuNegoce } from './conduite';
import { rejoindreLesHommes } from './compagnies';
import { rencontreAuxDesDuMonde } from './rencontre';

/** La compagnie `id` fait sur-le-champ sa marche `marche` dans sa ville (`marcheSurLeChamp`), sans prendre le tour : elle
 *  vend ses prises (`vendreSesPrises`), s'équipe (`sEquiper`), quitte son travail et son logement, paie son passage, sort de son lieu, le groupe de sa scène et de la carte, et entre
 *  au lieu où mène `ordre` (`entrerAuLieu`), l'ordre qu'elle avait reçu retiré ; l'ordre se dit au journal avec le motif
 *  gardé de sa compagnie (`Compagnie.pilotage.motif`). MyEdO/game#7024, MyEdO/game#7402 */
export function traverserLaVille(get: Get, set: Set, id: IdDeCompagnie, ordre: Extract<OrdreDeCampagne, { verbe: 'deplacer' }>, marche: MarcheOrdonnee): void {
  const { cost } = marche.devis.passage ?? {};
  vendreSesPrises(get, id);
  sEquiper(get, id, true);
  quitterLeTravail(get, set, id);
  if (cost) payerLePassage(get, set, id, cost);
  if (marche.devis.peages) payerLesPeages(get, set, marche.devis.peages, { compagnie: id });
  quitterLeLogement(get, set, id);
  avecLeTour(set, (tour) => ({ ...tour, ordres: sansLaCompagnie(tour.ordres, id) }));
  deplacer(get, set, id, null);
  if (id === get().compagnieDuGroupe) set({ worldMapOpen: false });
  entrerAuLieu(get, set, id, ordre.vers, journaliserLOrdre(get, id, ordre));
}

/** Avant les ordres du tour : les candidats que le groupe n'a pas engagés (`Compagnie.candidats`) quittent la partie
 *  (`laisserPartirLeHeros`), et leurs compagnies avec eux : ils n'ont part à aucun tour. MyEdO/game#5215 */
export function renvoyerLesCandidats(get: Get, set: Set): void {
  for (const { id } of get().compagnies.filter((c) => c.candidats).flatMap(herosDeLaReserve)) laisserPartirLeHeros(get, set, id);
  set((s: Jeu) => ({ compagnies: s.compagnies.filter((c) => !c.candidats) }));
}

/** Le profil que l'IA prête, le temps d'un ordre, à la bande `c` d'un joueur absent de la table (`net.roomCode`,
 *  `estTenueParUnSiege`) : celui de la compagnie de départ de sa faction (`departDeLaFaction`) ; `undefined` : elle ne se prête pas.
 *  PUR. Valeur maison MyEdO/game#5325 */
const profilPrete = (s: Jeu, c: Compagnie): IdDeProfil | undefined =>
  (s.net.roomCode === null || c.pilotage || c.participant === undefined || c.candidats || estTenueParUnSiege(s, c.id) ? undefined
    : departDeLaFaction(departsDe(garanti(s.worldMap, 'worldMap', 'carte du tour')), c.faction)?.compagnie.profil);

/** Étape 1 : chaque compagnie pilotée sans ordre que l'offre admet, celles dont le profil pèse `detrousser` après les autres, dont elles lisent la marche (`marchesAnnoncees`) : son motif (`ordreDeLIA`) devient le motif gardé de
 *  son pilotage (`Compagnie.pilotage.motif`), retiré sans motif, et elle donne son ordre par `jouerPourLIA` et le verbe
 *  `ordonner`, au siège du monde (`WORLD_STEP_OWNER`) ; son expédition non visitée dont le motif quitte le site
 *  (`Compagnie.pilotage.expedition`) est retirée, sans fait ; le grief qui l'a levée (`Compagnie.pilotage.grief`) reste.
 *  Une marche dans sa ville faite sur-le-champ (`traverserLaVille`), elle donne le suivant, tenir plutôt que revenir
 *  à un lieu quitté. La bande d'un joueur absent donne le sien sous un profil prêté (`profilPrete`), sans que rien ne s'en écrive à la compagnie. Cède après chaque compagnie.
 *  MyEdO/game#5982, MyEdO/game#7024, MyEdO/game#7013, MyEdO/game#7014, MyEdO/game#6501, MyEdO/game#7224 */
export function* donnerLesOrdresDeLIA(get: Get, set: Set): Generator<void, void> {
  const s = get(), { compagnies } = s;
  const guette = (c: Compagnie) => (butsDe(s, c)?.detrousser ?? 0) > 0;
  for (const { id } of [...compagnies.filter((c) => !guette(c)), ...compagnies.filter(guette)]) {
    const quittes: IdDeLieu[] = [];
    while (donnerLOrdreDeLIA(get, set, id, quittes));
    yield;
  }
}

/** À un lieu où elle recrute (`lieuDeRecrutement`), la compagnie `id` plus nombreuse que l'effectif de son profil, sans compter qui lui est détaché, se sépare de ses
 *  gens à gages (`Combatant.gages`), du dernier engagé au premier (`laisserPartirLeHeros`) : ceux dont le départ n'emporte rien de
 *  sa cargaison (`cargaisonDe`), n'ajoute aucun besoin à son convoi (`besoinsDuConvoi`), `aFlot` ou non, et ne la prive d'aucun poste de son profil
 *  (`ordres.postes`), hors de qui porte une prise à grief. Valeur maison du tour. LDB 75 l.5 ; MyEdO/game#7625 */
function seSeparerDesBras(get: Get, set: Set, id: IdDeCompagnie, lieu: IdDeLieu, aFlot: boolean): void {
  const { pilotage } = compagnieParId(get(), id)!;
  const { effectif, ordres } = garanti(get().profilsDeCompagnie[pilotage!.profil], id, 'profil de la compagnie');
  if (lieuDeRecrutement(get(), lieu) === undefined) return;
  const siens = () => effectifDeLaCompagnie(get(), id).filter((h) => !h.dead && h.gages?.detacheDe === undefined);
  const charge = (s: Jeu & CatalogueDeLaPartie) => cargaisonDe(s, id, true)?.enc ?? 0;
  const manquants = (s: Jeu & CatalogueDeLaPartie) => besoinsDuConvoi(s, id, aFlot).reduce((n, { requis, qui }) => n + Math.max(0, requis - qui.length), 0);
  const tenus = (s: Jeu & CatalogueDeLaPartie) => (ordres?.postes ?? []).filter(({ poste, valeur }) =>
    membresDebout(s, id).some((h) => valeurAuPoste(h, { poste: { activite: poste }, valeur }, s.catalogue) !== null)).length;
  for (const { id: heros, gages, items } of siens().reverse()) {
    if (siens().length <= effectif) return;
    if (!gages || items?.some((i) => i.grief)) continue;
    const s = get();
    const sansLui = { ...s, compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, reserve: c.reserve.filter((m) => m.heros.id !== heros) })) };
    if (charge(sansLui) === charge(s) && manquants(sansLui) <= manquants(s) && tenus(sansLui) === tenus(s)) laisserPartirLeHeros(get, set, heros);
  }
}

/** La compagnie `id` donne son ordre (`donnerLesOrdresDeLIA`), ses bras en trop congédiés (`seSeparerDesBras`), tenir au lieu de partir tant qu'elle attend une réponse
 *  (`recruter`), sans recruter au repli ; vrai quand il l'a menée ailleurs dans sa ville : elle en
 *  attend un autre. `quittes` : les lieux qu'elle y a quittés, où elle ne retourne pas ce tour-ci. */
function donnerLOrdreDeLIA(get: Get, set: Set, id: IdDeCompagnie, quittes: IdDeLieu[]): boolean {
  const s = get();
  const compagnie = compagnieParId(s, id);
  if (!compagnie || s.tourDeCampagne!.ordres[id]) return false;
  const prete = profilPrete(s, compagnie);
  if (!compagnie.pilotage && !prete) return false;
  const { ordre: voulu, motif } = ordreDeLIA(prete ? { ...s, compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, pilotage: { profil: prete, dernierTour: 0 } })) } : s, id, quittes);
  const prevu = voulu.verbe === 'deplacer' && quittes.includes(voulu.vers.lieu) ? TENIR : voulu;
  if (refusDOrdonner(s, id, prevu) !== null) return false;
  const { lieu } = garanti(compagnie.position, id, 'lieu de la compagnie ordonnée');
  if (!prete) seSeparerDesBras(get, set, id, lieu, !!motif && partAFlot(s, id, lieu, motif));
  const marche = faitMarcher(prevu);
  const attend = !prete && motif?.but !== 'replier' && recruter(get, set, id, lieu, marche ? motif : undefined);
  const ordre = attend && marche ? TENIR : prevu;
  if (get() !== s && refusDOrdonner(get(), id, ordre) !== null) return false;
  if (!prete) set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (c) => {
    const { motif: _garde, expedition, ...pilotage } = c.pilotage!;
    const gardee = expedition && (expedition.visitee || motif?.cible.lieu === expedition.site) ? { expedition } : {};
    return { ...c, pilotage: { ...pilotage, ...gardee, ...(motif ? { motif } : {}) } };
  }) }));
  jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => actions.ordonner(id, ordre));
  eclaireurDeLIA(get, set, id, motif);
  quittes.push(lieu);
  return compagnieParId(get(), id)?.position?.lieu !== lieu;
}

/** La compagnie `id` paie `cout` de passage par sa cotisation (`payFromGroup`, motif `passage`) ; chaque porteur débité
 *  reçoit son fait d'argent au journal. LDB 51 l.178 */
function payerLePassage(get: Get, set: Set, id: IdDeCompagnie, cout: Money): void {
  const debits = garanti(payFromGroup(get, set, cout, { motif: 'passage' }, { compagnie: id }), id, 'passage payable (`refusDuTrajet`)');
  get().ecrireAuJournal(faitsDuMouvement(get(), debits, -1, { libelle: t('tour.journal.passage') }));
}

/** Le motif `commercer` de la compagnie `c` la mène-t-il au lieu `lieu` ? */
const leMotifYMene = (c: Compagnie, lieu: IdDeLieu): boolean => c.pilotage?.motif?.but === 'commercer' && c.pilotage.motif.cible.lieu === lieu;

/** La compagnie `id`, pilotée et en lice (`enLice`), dont le profil pèse `commercer` (`ordres.buts`), vend à l'étal de son
 *  lieu qui en prend (`acheteurDesPrises`) les prises qu'il prend, quel que soit le motif de son ordre si elle ne vendrait pas mieux ailleurs (`debouchesDesPrises`), sous un seul geste de l'IA (`jouerPourLIA`) et par les verbes du joueur : elle ouvre l'étal, y met chacune en vente, vend et ferme
 *  l'étal ; sans étal qui en prenne, rien. MyEdO/game#7016 ; MyEdO/game#7129 ; MyEdO/game#7346 */
function vendreSesPrises(get: Get, id: IdDeCompagnie): void {
  const s = get();
  const compagnie = compagnieParId(s, id);
  if (!compagnie?.pilotage || !compagnie.position || !enLice(s, compagnie) || !((butsDe(s, compagnie)?.commercer ?? 0) > 0)) return;
  const { lieu } = compagnie.position;
  const vente = acheteurDesPrises(s, id, lieu);
  if (!vente || !(leMotifYMene(compagnie, lieu) || debouchesDesPrises(s, id, s.worldMap!.places.map((p) => p.id)).includes(lieu))) return;
  jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => {
    actions.ouvrirLaBoutique(vente.etal.id, id);
    for (const { uid } of vente.lots) actions.fenetreChoisir('marchand', 'ajouterALaVente', uid);
    actions.fenetreChoisir('marchand', 'vendre', true);
    if (get().merchant) actions.fenetreFermer('marchand');
  });
}

/** La compagnie `id` prend à son lieu la première offre ouverte qui donne un objet qu'elle cherche (`objetsCherches`,
 *  `offresDesObjets`), sinon le premier contrat qu'elle retient (`contratsRetenus`), sous un seul geste de l'IA
 *  (`jouerPourLIA`) et par le verbe du joueur (`prendreLOffre`) ; sans l'un ni l'autre, rien. MyEdO/game#7018 ;
 *  MyEdO/game#7312 */
function prendreUneOffre(get: Get, id: IdDeCompagnie): void {
  const s = get();
  const c = compagnieParId(s, id);
  const lieu = c?.position?.lieu;
  if (lieu === undefined) return;
  const [prise] = [...offresDesObjets(s, lieu, id, objetsCherches(s, id)), ...contratsRetenus(s, lieu, c!)];
  if (prise) jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => actions.prendreLOffre(prise.etablissement.id, prise.offre.id, id));
}

/** Ce que la route de la compagnie `id` demande : celle qu'elle suit, sinon celle de son motif (`previsionsDeLIA`). PUR.
 *  MyEdO/game#7616 */
export function materielDeLaRoute(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie): readonly Preparatif[] {
  const trajet = s.tourDeCampagne?.trajets[id];
  const route = trajet && s.worldMap?.routes.find((r) => r.id === trajet.route);
  return route ? preparatifsDuTrajet(s, { compagnie: id }, [{ route, jours: (trajet.arrivee - s.gameTime) / MINUTES_PER_DAY }]) : previsionsDeLIA(s, id)?.preparatifs ?? [];
}

/** Chaque membre de la compagnie `id` qui tient sa bourse (`tientSaBourse`) s'équipe de sa solde, par le pilote qui joue pour lui (`sEquiperDeSaBourse`) ; un fait du
 *  tour les groupe. MyEdO/game#7875 */
function equiperLesHommes(get: Get, id: IdDeCompagnie): void {
  const s = get();
  if (compagnieParId(s, id)?.position == null) return;
  const depenses = effectifDeLaCompagnie(s, id).filter((h) => tientSaBourse(s, h)).flatMap((h) => {
    jouerPourLIA(get, h.id, (actions) => sEquiperDeSaBourse(actions, get, h.id));
    return Math.max(0, bourseBrass(h) - bourseBrass(membreParId(get(), h.id)!)) || [];
  });
  if (depenses.length) journaliser(get, { genre: 'hommes-equipes', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), hommes: depenses.length, depense: depenses.reduce((n, x) => n + x, 0) });
}

/** La compagnie `id` qui part vers son motif achète aux étals de son lieu ce que son profil juge indispensable à son chemin
 *  (`previsionsDeLIA`, `emplettesDesPreparatifs`), payé de sa cotisation : ses vivres, ses frais de route mis de côté, puis,
 *  les notes de ses haltes gardées aussi, elle fait réparer ce qu'elle a d'abîmé (`faireReparer`) et achète le reste ; sous un seul geste de l'IA par passage (`jouerPourLIA`) et par les verbes du joueur
 *  (`faireLesEmplettes`). MyEdO/game#5602 */
function preparerLaRoute(get: Get, id: IdDeCompagnie): void {
  const acheter = (lesVivres: boolean) => {
    const s = get();
    const previsions = previsionsDeLIA(s, id);
    if (!previsions) return;
    const { emplettes } = emplettesDesPreparatifs(s, id, membresDebout(s, id).map((h) => h.id), previsions.preparatifs.filter((p) => (p.sorte === 'vivres') === lesVivres),
      { reserve: previsions.frais + (lesVivres ? 0 : previsions.auberges) });
    if (emplettes.length) jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => faireLesEmplettes(actions, get, id, emplettes));
  };
  acheter(true);
  const previsions = previsionsDeLIA(get(), id);
  if (previsions) jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => faireReparer(actions, get, id, previsions.frais + previsions.auberges));
  acheter(false);
}

/** La compagnie `id` s'équipe aux étals de son lieu : pour sa route si elle `part` (`preparerLaRoute`), puis ses membres à gages, de leur
 *  solde (`equiperLesHommes`). MyEdO/game#5602 ; MyEdO/game#7875 */
function sEquiper(get: Get, id: IdDeCompagnie, part: boolean): void {
  if (part) preparerLaRoute(get, id);
  equiperLesHommes(get, id);
}

/** Étape 2 : chaque ordre révélé, tenir à la place d'une marche devenue intenable (`marcheTenable`), s'écrit au journal, hors de l'ordre de pister que dit sa piste (`jugerLaPiste`), avec le motif gardé de sa compagnie (`Compagnie.pilotage.motif`) ;
 *  chaque compagnie vend ses prises à l'étal de son lieu (`vendreSesPrises`), puis s'y équipe (`sEquiper`), avant tout départ ; chaque compagnie qui tient ou travaille au lieu de
 *  son motif `servir` y prend une offre (`prendreUneOffre`), au lieu de son motif `commercer` y fait ses affaires à la halle (`negocier`), au lieu de son motif `explorer` sans expédition en cours y
 *  part en expédition (`partirEnExpedition`, à l'origine de son ordre) et visite son site (`visiterOuAttendre`, au rang
 *  de son fait `expedition-partie`) ; à l'ordre `travailler`, elle se met au travail
 *  (`seMettreAuTravail`), à tout autre, elle quitte le travail (`quitterLeTravail`) ; chaque compagnie qui marche paie son passage au devis de sa marche (`marcheOrdonnee`, dont
 *  `marcheTenable` garantit le plan et le paiement) par sa cotisation (`payFromGroup`), un
 *  fait d'argent par porteur débité, pose son trajet, son mode, ses heures et ses heures par jour lues à ce devis, son
 *  arrivée à la minute où elle a marché les heures du plan de ce devis (`minuteDeMarche`), quitte son logement
 *  (`quitterLeLogement`) et prend la route ; partie au motif `explorer` sans expédition en cours, elle part en expédition
 *  vers sa cible (`partirEnExpedition`), à l'origine de son ordre, sauf quand la fouille suit la bataille (`ReglageDuTour.fouille`).
 *  Cède avant chaque compagnie. LDB 51 l.172, l.178 ; plan § 3.18 ; MyEdO/game#5982, MyEdO/game#7014, MyEdO/game#7016, MyEdO/game#7018, MyEdO/game#7126,
 *  MyEdO/game#7346 */
export function* revelerEtPartir(get: Get, set: Set, ids: readonly IdDeCompagnie[] = get().compagnies.map(({ id }) => id)): Generator<void, void> {
  for (const id of ids) {
    yield;
    const s = get();
    const { ordres } = s.tourDeCampagne!;
    const recu = ordres[id];
    const compagnie = compagnieParId(s, id);
    if (!recu || compagnie?.cachee) continue;
    const ordre = marcheTenable(s, id, recu) ? recu : TENIR;
    const pilotage = compagnie?.pilotage;
    const motif = pilotage?.motif;
    const expedition = motif?.but === 'explorer' && !s.reglageDuTour?.fouille && !pilotage?.expedition;
    const faitDeLOrdre = ordre.verbe === 'pister' ? undefined : journaliserLOrdre(get, id, ordre);
    vendreSesPrises(get, id);
    sEquiper(get, id, faitMarcher(ordre));
    if (!faitMarcher(ordre)) {
      const auLieuDuMotif = motif?.cible.lieu === compagnieParId(s, id)?.position?.lieu;
      if (auLieuDuMotif && motif?.but === 'servir') prendreUneOffre(get, id);
      if (auLieuDuMotif && motif?.but === 'commercer' && refusDuMarche(get(), id) === null) negocier(get, id, s.worldMap!.places.map((p) => p.id), cheminDuNegoce(s, compagnie!));
      if (auLieuDuMotif && expedition && faitDeLOrdre !== undefined) {
        visiterOuAttendre(get, set, id, motif.cible, partirEnExpedition(get, set, id, motif.cible, faitDeLOrdre));
      }
    }
    if (ordre.verbe === 'travailler') seMettreAuTravail(get, set, id);
    else quitterLeTravail(get, set, id);
    if (ordre.verbe === 'rejoindre') {
      rejoindreLesHommes(get, set, id);
      continue;
    }
    const marche = marcheOrdonnee(s, id, ordre);
    if (!marche || faitDeLOrdre === undefined) continue;
    prendreLaRoute(get, set, id, marche.devis, marcheDuTour(s, id, marche), faitDeLOrdre);
    if (expedition) partirEnExpedition(get, set, id, motif.cible, faitDeLOrdre);
  }
}

/** La compagnie `id`, ses sédentaires laissés, paie le passage et les péages du devis `devis`, et quitte son lieu par la marche `marche`,
 *  l'état de ses Étapes lu une fois partie : fait `depart` à l'origine `origine`. */
export function prendreLaRoute(get: Get, set: Set, id: IdDeCompagnie, { passage, peages, etapes, plan }: DevisDeTrajet, marche: MarcheDuTour, origine: number): void {
  const { mode, arrivee, route, bateau } = marche;
  laisserLesSedentaires(get, set, { compagnie: id });
  if (passage?.cost) payerLePassage(get, set, id, passage.cost);
  if (peages) payerLesPeages(get, set, peages, { compagnie: id });
  quitterLeLogement(get, set, id);
  deplacer(get, set, id, null);
  if (bateau) amarrerLeBateau(set, bateau, { kind: 'avec-son-proprietaire' });
  const designeLeMode = { id: mode, nom: travelModeLabels(catalogueDu(get()))[mode] };
  const { worldMap, tourDeCampagne } = get();
  const faitDuDepart = journaliser(get, { genre: 'depart', numero: tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), vers: designeLeLieu(worldMap, marche.vers.lieu), mode: designeLeMode, arrivee, origine });
  const etat = etapes === undefined ? {} : etatInitialDEtape(get(), { compagnie: id }, route, etapes, garanti(plan, route, 'plan du trajet ordonné').days);
  avecLeTour(set, (tour) => ({ ...tour, trajets: { ...tour.trajets, [id]: { ...marche, faitDuDepart, diseasesAtStart: maladiesAuDepart(get(), { compagnie: id }), ...etat } } }));
}

/** La compagnie `id` part en expédition vers le site `site` (`Compagnie.pilotage.expedition`) : fait `expedition-partie`
 *  à l'origine `origine`, dont elle rend le rang. MyEdO/game#7014, MyEdO/game#7126 */
function partirEnExpedition(get: Get, set: Set, id: IdDeCompagnie, site: RefDeLieu, origine: number): number {
  const fait = journaliser(get, { genre: 'expedition-partie', numero: get().tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), id), site: designeLeLieu(get().worldMap, site.lieu), origine });
  set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (c) => ({ ...c, pilotage: { ...c.pilotage!, expedition: { site: site.lieu, fait } } })) }));
  return fait;
}

/** La compagnie `id` en expédition, à son site `lieu`, le visite aux dés du monde (`visiterLeSite`) quand aucune
 *  séquence n'attend (`sequenceEnAttente`) ; sinon, ou tenue par un siège (`rencontreAuxDesDuMonde`), elle met sa visite
 *  en attente (`TourDeCampagne.rencontres`) au rang du fait `fait`. Lustria 84 l.11 ; MyEdO/game#7015,
 *  MyEdO/game#7126, MyEdO/game#7201 */
function visiterOuAttendre(get: Get, set: Set, id: IdDeCompagnie, lieu: RefDeLieu, fait: number): void {
  if (rencontreAuxDesDuMonde(get(), [id]) && !sequenceEnAttente(get())) visiterLeSite(get, set, id);
  else avecLeTour(set, (tour) => ({ ...tour, rencontres: [...tour.rencontres, { visite: id, lieu, minute: get().gameTime, fait }] }));
}

/** La compagnie `id` entre au lieu `vers`, y met le siège (`mettreLeSiege`), ou s'y loge (`logerLaCompagnieASonLieu`) : fait `arrivee` à l'origine `origine` ; en
 *  expédition (`Compagnie.pilotage.expedition`), à son site non visité, elle le
 *  visite (`visiterOuAttendre`, au rang de son fait `arrivee`) ; visitée, elle rentre à un lieu de sa faction autre que son site
 *  (`estUnLieuDeSaFaction`) : fait `expedition-rentree` à l'origine de son départ, expédition retirée. MyEdO/game#7014 */
export function entrerAuLieu(get: Get, set: Set, id: IdDeCompagnie, vers: RefDeLieu, origine: number): void {
  const { numero } = get().tourDeCampagne!;
  deplacer(get, set, id, vers);
  set((s: Jeu) => bandesVuesNotees(s));
  mettreLeSiege(get, set, id);
  logerLaCompagnieASonLieu(get, set, id);
  const arrivee = journaliser(get, { genre: 'arrivee', numero, compagnie: designeLaCompagnie(get(), id), lieu: designeLeLieu(get().worldMap, vers.lieu), origine });
  const c = compagnieParId(get(), id)!;
  const expedition = c.pilotage?.expedition;
  if (!expedition) return;
  if (!expedition.visitee && vers.lieu === expedition.site) visiterOuAttendre(get, set, id, vers, arrivee);
  if (!expedition.visitee || vers.lieu === expedition.site || !estUnLieuDeSaFaction(get(), c, vers.lieu)) return;
  journaliser(get, { genre: 'expedition-rentree', numero, compagnie: designeLaCompagnie(get(), id), site: designeLeLieu(get().worldMap, expedition.site), lieu: designeLeLieu(get().worldMap, vers.lieu), origine: expedition.fait });
  set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (x) => {
    const { expedition: _rentree, ...pilotage } = x.pilotage!;
    return { ...x, pilotage };
  }) }));
}
