import type { Get, PatchDeFlux, Set } from '../flowTypes';
import type { Compagnie, Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie } from '../designations';
import type { Designe, EntreeDuJournal } from '../../engine/journal';
import type { Combatant, EffectSource, ModLine } from '../../engine/types';
import { CAMPS_ADVERSES } from '../../engine/relations';
import { idDeRosterDuMembre } from '../persistance/roster';
import { ecrireActeur } from '../monde/combatants';
import { nomDe } from '../../engine/nom';
import {
  compagniesDuParticipant,
  participantDeLaCompagnie,
  avecLaCompagnie,
  compagnieParId,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  hommesDebout,
  membreParId,
  membresDebout,
} from '../compagnies';
import { avanceAvecEntretien } from '../horloge';
import { parReprise } from '../reprises';
import { bandesDesJoueurs, drapeauxDeLaBande, estTenueParUnSiege, tenuParUnHumain } from '../sieges';
import { avecLaBande, memoireAvec, memoireDeLaCompagnie, minuteriesNeuves, parParticipant } from '../partDesCles';
import { pourLeLecteur, sansLesNoms } from '../visionDuGroupe';
import { journalAvec, vueParLaCompagnie } from '../journal';
import type { JournalTenu } from '../journal';
import { metaDesVoyageurs } from '../voyageursDuTrajet';
import { libelleDuTeste, monoStep, openSequence } from '../rollSeam';
import { touchActors } from '../combatOrParty';
import { garanti } from '../../lib/garanti';
import { jouerLeFlowDeLaCompagnie } from '../effets/effets';
import { referentDesVoyageurs } from '../rencontresDeVoyage';
import { cloturer, comptePorteursDeSuite, confierLaSuite, sequenceEnAttente } from '../effets/suites';
import { MAIN_RENDUE } from '../effets/marche';
import { partagerLesSacs } from '../partageDesSacs';
import { passerLesPossessions } from '../affairesDesMorts';
import { laisserPartirLeHeros } from '../partyFlow';
import { recompenserLaCompagnie } from '../piloteDesCompagnies';
import { mettreAuxFers } from '../justiceFlow';
import { remplirAuCombat } from '../chasse';
import { nombreDeMisHorsDeCombat } from '../../engine/formule';
import { valeurDeLaBande } from '../valeurDuCombattant';
import { visiterLeSite } from '../sites';
import { marquesDuMonde } from '../monde/usable';
import { listeEt, t } from '../../i18n';
import { catalogueDu } from '../../engine/catalogueDu';
import { puissanceDesMachines } from '../monde/machinesDeSiege';
import { nombreDHommes, troupesDe } from '../../engine/effectifs';
import { aguerrirLesSurvivants, engagerAuPlateau, hommesEnNombre, perdreDesHommes } from '../garde';
import { servirLeComplice } from '../approches';
import { aUnComplice } from '../renseignement';
import { jugerLaRencontre } from '../viesDesChefs';
import { noterEntreLesCamps } from '../ententes';
import { lignesDeLaFaim, machinesDesCompagnies, poidsDerriereLesMurs } from '../placeAssiegee';
import { croisementAuLieu } from '../croisement';
import { rentrerLesEclaireurs } from '../eclaireurs';
import { compterLaBataille, meneurParmi } from '../lieutenants';
import { connaitLesPrisonniers } from '../captifs';
import { capturerLesVaincus, epargneAuxPertes, preneurDuCamp } from '../prisonniers';
import { lignesDeLaSolde } from '../soldeDesTroupes';
import { puissanceDuLieu } from '../travauxDuLieu';
import { battleOutcome, puissancesDeDepart } from '../../engine/massBattle';
import type { IssueDeLaBataille } from '../../engine/massBattle';
import type { SuiteDeBataille } from '../massBattleFlow';
import { buildActorView } from '../../engine/actorView';
import type { ActorView } from '../../engine/flowCore';
import { poserInconscientSiAbsent, saigneAuRound } from '../../engine/conditions';
import { fateSaveOrDie, survivreParLeDestin } from '../../engine/fortune';
import { derivedStake } from '../../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../../data/schemas/dataLabel';
import { estUnBien } from '../../engine/faits';
import type { Applique } from '../../engine/faits';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { sceneAuteurDuRegistre } from '../monde/registreDesScenes';
import type { Scene } from '../monde/scene';
import { placeDeLAdversaire, sansSesTenanciers, sceneAuxAdversaires } from '../bandeDeRencontre';
import { mortsDesCompagnies, journaliserLesMorts, journaliser, avecLeTour } from './journal';
import { prochainePisteuse, prendreLaPiste, arriverALaMinute, tomberDansLEmbuscade } from './pistes';
import { materielDeLaRoute } from './executionDesOrdres';
import {
  jugerLaMarche,
  ouvrirLesEtapesAuPas,
  rencontresEnChemin,
  embuscadesDuTour,
  minuteDuProchainPas,
  laPlaceDevant,
  rencontresDuMonde,
  rencontresALArrivee,
  lieuxDesAffrontements,
  finDuTour,
  designeOu,
} from './croisements';
import { poserLesRencontres, fouillerSansCombat, ouvrirLesCroisements, cloreApresLesBrasDeFer } from './deroule';
import {
  acheverLesVaincus,
  prendreLesLieuxSansCombat,
  prendreLesArtefacts,
  restituer,
  apresLEmbuscade,
  apresLaRencontreEnChemin,
  apresLaRencontreDeLieu,
  assautDuLieu,
  rencontreAuxDesDuMonde,
  plateauDeLaRencontre,
  compagniesDe,
  gardes,
  issuesFaceAFace,
  partageDeLIssue,
  vaincreAuLieu,
  vainqueursEtVaincus,
  type PartageDeLIssue,
} from './rencontre';
import { rentrerAuxCamps, cederLaPlace } from './cloture';
import { poserLesAssaillants, retirerLesAssaillants } from './assaillants';
import type { CampsDuTour, IssuesDuTour, RencontreDuTour, ReglageDuTour } from './etat';
import type { RapportDeRencontre } from './rencontre';
import { fouillesDeLIssue, ouvrirLaFouille, suitUneBataille, visiteAuxDesDuMonde } from './visite';
import { aUnMembreDebout } from './presence';
import { defendreLesLieux } from './defense';

/** Étape 3, le pas du temps du tour : tant qu'une séquence est ouverte, au slot ou parquée, le pas lui confie sa suite
 *  (`confierLaSuite`, clôture `reprendreLeTour`, avec les morts d'avant son pas) et rend la main, sans juger, avancer
 *  ni clore (MyEdO/game#5904) ; sinon, chaque ordre de pister, les autres partis (`prendreLaPiste`, MyEdO/game#7875), le partage des sacs et des montures de chaque compagnie que l'IA pilote (`partagerLesSacs`, `passerLesPossessions`), la fatigue de marche et les périls de chaque trajet (`jugerLaMarche`), qui rendent la main à la séquence qu'ils ouvrent, les bandes qu'ils lancent (`poserLesAssaillants`) et les arrivées échues
 *  (`arriverALaMinute`), dont la visite qui ouvre une séquence lui confie aussi sa suite ; une affaire en attente
 *  suspend le pas, les morts de son temps depuis `morts` (`journaliserLesMorts`) dits, la première résumée si elle
 *  peut l'être (`resumerLaRencontre`), sinon jusqu'à son rendu (`rendreLaRencontre`, MyEdO/game#7015, MyEdO/game#7201) ; un croisement en chemin échu (`rencontresEnChemin`) ou la rencontre que fait une arrivée (`rencontresALArrivee`, MyEdO/game#6316) suspend le pas : les morts de son temps
 *  depuis `morts` (`journaliserLesMorts`), puis ses rencontres révélées (`poserLesRencontres`), la première résumée si
 *  elle peut l'être (`resumerLaRencontre`), dont l'issue de la dernière reprend le pas (`suivreLIssue`) ; une embuscade échue (`embuscadesDuTour`) ouvre sa séquence (`tomberDansLEmbuscade`) ; avant la fin du tour, le temps avance au prochain pas
 *  (`minuteDuProchainPas`), et si cette avance ouvre une suite, le pas suivant lui est confié (`confierLaSuite`, clôture
 *  `reprendreLeTour`, avec les morts d'avant son pas) ; à la fin du tour, les morts de son temps depuis `morts`, puis sa
 *  clôture (`defendreLesLieux`). Le groupe arrivé avant elle, le pas s'arrête et lui rend la main (`TourDeCampagne.mainRendue`).
 *  L'avance se joue par reprises (`parReprise`). plan § 3.13, § 3.17 ; MyEdO/game#5982 ; MyEdO/game#7827 */
export function reprendreLeTour(get: Get, set: Set, morts: ReadonlySet<string> = mortsDesCompagnies(get())): void {
  const suite = (): void => confierLaSuite(set, [{ verbe: 'reprendreLeTour', morts: [...morts] }]);
  for (;;) {
    if (get().pendingCascade || get().suspendedCascades.length) return suite();
    // Une rencontre attend encore, derrière la séquence qu'a ouverte l'issue de la précédente. DSLF 114 l.7-75
    if (get().tourDeCampagne!.rencontres.length) {
      journaliserLesMorts(get, morts);
      return resumerLaRencontre(get, set);
    }
    const pisteuse = prochainePisteuse(get());
    if (pisteuse) {
      prendreLaPiste(get, set, pisteuse);
      continue;
    }
    for (const { id, pilotage } of get().compagnies) {
      if (!pilotage || estTenueParUnSiege(get(), id)) continue;
      partagerLesSacs(get, id, () => materielDeLaRoute(get(), id));
      passerLesPossessions(get, set, id);
    }
    for (const { id } of get().compagnies) jugerLaMarche(get, set, id);
    if (get().pendingCascade || get().suspendedCascades.length || ouvrirLesEtapesAuPas(get, set)) return suite();
    if (poserLesAssaillants(get, set)) {
      journaliserLesMorts(get, morts);
      return resumerLaRencontre(get, set);
    }
    arriverALaMinute(get, set);
    if (get().pendingCascade || get().suspendedCascades.length) return suite();
    if (get().tourDeCampagne!.rencontres.length) {
      journaliserLesMorts(get, morts);
      return resumerLaRencontre(get, set);
    }
    const echues = [...rencontresEnChemin(get()), ...rencontresALArrivee(get())];
    if (echues.length) {
      journaliserLesMorts(get, morts);
      poserLesRencontres(get, set, echues);
      return resumerLaRencontre(get, set);
    }
    if (get().tourDeCampagne!.mainRendue) return journaliserLesMorts(get, morts);
    const [embuscade] = embuscadesDuTour(get());
    if (embuscade && embuscade.minute <= get().gameTime) {
      tomberDansLEmbuscade(get, set, embuscade);
      continue;
    }
    const pas = minuteDuProchainPas(get());
    if (get().gameTime >= pas) {
      journaliserLesMorts(get, morts);
      return defendreLesLieux(get, set);
    }
    const avant = comptePorteursDeSuite(get());
    return parReprise(get, avanceAvecEntretien(get, set, pas - get().gameTime), () => (comptePorteursDeSuite(get()) > avant ? suite() : reprendreLeTour(get, set, morts)));
  }
}

/** La suite d'une affaire de lieu, la dernière en attente : le pas du temps (`reprendreLeTour`) qui l'a révélée avant la fin du tour
 *  (`finDuTour`), sinon les bras de fer puis la clôture (`cloreApresLesBrasDeFer`). MyEdO/game#6316 */
const apresLaDerniereAffaire = (get: Get, set: Set): void =>
  (get().gameTime < finDuTour(get()) ? reprendreLeTour(get, set) : cloreApresLesBrasDeFer(get, set));

/** Étapes 5 et 6, clôture du temps du tour, ses arrivées faites (`arriverALaMinute`) et ses bandes rentrées défendre (`defendreLesLieux`) : les rencontres de lieu révélées
 *  (`rencontresDuMonde`, `poserLesRencontres`), hors des lieux où des bandes choisissent d'abord (`ReglageDuTour.croisement`, `ouvrirLesCroisements`), la prise sans combat (`prendreLesLieuxSansCombat`), la fouille des bandes sorties sans combat (`fouillerSansCombat`), puis la première
 *  affaire résumée si elle peut l'être (`resumerLaRencontre`), et sans rencontre, les bras de fer puis la clôture du
 *  tour (`cloreApresLesBrasDeFer`). */
export function denouerLesLieux(get: Get, set: Set): void {
  const croises = get().reglageDuTour!.croisement ? (get().worldMap?.places ?? []).flatMap((p) => (croisementAuLieu(get(), p.id) ? [p.id] : [])) : [];
  poserLesRencontres(get, set, rencontresDuMonde(get()).filter((r) => !croises.includes(r.lieu.lieu)));
  prendreLesLieuxSansCombat(get, set, croises);
  fouillerSansCombat(get, set, [...croises, ...lieuxDesAffrontements(get())]);
  if (croises.length) ouvrirLesCroisements(get, set, croises);
  else if (get().tourDeCampagne!.rencontres.length) resumerLaRencontre(get, set);
  else cloreApresLesBrasDeFer(get, set);
}

/** Le temps que passent à terre les vaincus sans secours (`agoniseSansSecours`) avant la clôture du tour. Valeur maison. MyEdO/game#7875 */
const MINUTES_DE_LA_DEROUTE = 60;

/** Une compagnie tenue par un siège a-t-elle un membre qui se vide de son sang (`saigneAuRound`) et plus personne debout pour le panser ? PUR. MyEdO/game#7875 */
const agoniseSansSecours = (s: Jeu): boolean => s.compagnies.some(({ id }) =>
  estTenueParUnSiege(s, id) && !aUnMembreDebout(s, id) && effectifDeLaCompagnie(s, id).some(saigneAuRound));

/** La suite du tour après ses bras de fer : la première rixe en attente, résumée si elle peut l'être (`resumerLaRencontre`) ; sans elle, l'agonie des vaincus sans secours (`agoniseSansSecours`), ses morts dits depuis `morts`, les éclaireurs puis les bandes rentrés (`rentrerLesEclaireurs`, `rentrerAuxCamps`), ce
 *  que rapporte chaque lieu (`rapporterLeLieu`), dans l'ordre de la carte, les chasses du tour (`chasserLeTour`), sa justice (`jugerLeTour`), la solde de ses troupes (`solderLesTroupes`), ses sièges (`tenirLesSieges`), ses rumeurs (`prendreLesNouvelles`) et sa clôture
 *  (`cloreLeTour`). */
export function cloreApresLesRixes(get: Get, set: Set, morts?: readonly string[]): void {
  if (get().tourDeCampagne!.rencontres.length) return resumerLaRencontre(get, set);
  if (morts) journaliserLesMorts(get, new Set(morts));
  else if (agoniseSansSecours(get())) {
    return cloturer(get, set, undefined, [{ verbe: 'avancerHorloge', minutes: MINUTES_DE_LA_DEROUTE }, { verbe: 'cloreApresLesRixes', morts: [...mortsDesCompagnies(get())] }]);
  }
  rentrerLesEclaireurs(get, set);
  rentrerAuxCamps(get, set);
  cloturer(get, set, undefined, [
    ...(get().worldMap?.places ?? []).flatMap((p) => (p.rapporte ? [{ verbe: 'rapporterLeLieu', lieu: p.id } as const] : [])),
    { verbe: 'chasserLeTour' },
    { verbe: 'jugerLeTour' },
    { verbe: 'solderLesTroupes' },
    { verbe: 'tenirLesSieges' },
    { verbe: 'prendreLesNouvelles' },
    { verbe: 'cloreLeTour' },
  ]);
}

/** Les deux premiers camps de la rencontre `r`, que la bataille de masse et l'escarmouche opposent seuls ; les suivants attendent son issue
 *  (`campsEncoreEnLice`). PUR. ADE II 27 l.5 ; MyEdO/game#5210 */
export const faceAFace = <R extends Extract<RencontreDuTour, { camps: unknown }>>(r: R): R => (r.camps.length > 2 ? { ...r, camps: [r.camps[0], r.camps[1]] } : r);

/** Les camps de la première rencontre en attente encore en lice après l'issue de `rencontre`, elle ou ses deux premiers camps (`faceAFace`) : ceux qui
 *  l'emportent (`partage`), puis ceux qui attendaient leur tour. PUR. MyEdO/game#5210 */
function campsEncoreEnLice(s: Jeu, rencontre: Extract<RencontreDuTour, { camps: unknown }>, partage: PartageDeLIssue | null): IdDeCompagnie[][] {
  const enTete = s.tourDeCampagne!.rencontres[0];
  return partage && 'camps' in enTete ? [...partage.gagnants.map((rang) => rencontre.camps[rang]), ...enTete.camps.slice(rencontre.camps.length)] : [];
}

/** Ce que dit le fait d'une issue après laquelle des camps se battent encore : les compagnies `vaincus` qu'elle met hors de lice, et celles des camps qui attendaient, après les
 *  `rencontre.camps` qu'elle opposait. PUR. MyEdO/game#5210 */
function resteEnLice(s: Jeu, rencontre: Extract<RencontreDuTour, { camps: unknown }>, vaincus: readonly IdDeCompagnie[]): { vaincus: Designe[]; attendent?: Designe[] } {
  const enTete = s.tourDeCampagne!.rencontres[0];
  const attendent = 'camps' in enTete ? enTete.camps.slice(rencontre.camps.length).flat() : [];
  const designees = (ids: readonly IdDeCompagnie[]) => ids.map((c) => designeLaCompagnie(s, c));
  return { vaincus: designees(vaincus), ...(attendent.length ? { attendent: designees(attendent) } : {}) };
}

/** La rencontre `rencontre` reste en tête, entre les camps `enLice` qui se la disputent encore (`laPlaceDevant`), déjà aux prises si aucun n'attendait, les camps `vaincus` hors d'elle, ses `enfuis` gardés ; en fiches s'ils tiennent au plateau
 *  (`engagerAuPlateau`), sinon résumée (`resumerLaRencontre`). MyEdO/game#5210 */
function disputerEncore(get: Get, set: Set, rencontre: Extract<RencontreDuTour, { camps: unknown }>, enLice: CampsDuTour, vaincus: IdDeCompagnie[][], enfuis: readonly string[]): void {
  const { introductions: _lues, issues: _rendues, ...reste } = rencontre;
  const enTete = get().tourDeCampagne!.rencontres[0];
  const auxPrises = rencontre.auxPrises || ('camps' in enTete && enTete.camps.length === rencontre.camps.length);
  const camps = laPlaceDevant(get(), rencontre, enLice);
  avecLeTour(set, (tour) => ({ ...tour, rencontres: [{ ...reste, camps, enfuis, vaincus, auxPrises }, ...tour.rencontres.slice(1)] }));
  if (!rencontreAuxDesDuMonde(get())) engagerAuPlateau(get, set, enLice);
  resumerLaRencontre(get, set);
}

/** L'après d'une rixe `r` aux issues `issues` : son fait `issue` au journal, ses morts s'il en est ; le camp vaincu cède la place (`cederLaPlace`), une impasse ne fait rien ; elle reprend entre
 *  les camps encore en lice, s'ils sont plusieurs (`disputerEncore`) ; puis la suite du tour (`cloreApresLesRixes`). Ni lieu pris, ni prisonnier, ni Expérience. Valeur maison. LDB 18 l.30 ; MyEdO/game#7194 */
function finirLaRixe(get: Get, set: Set, r: Extract<RencontreDuTour, { camps: unknown }>, issues: IssuesDuTour, morts: ReadonlySet<string>): void {
  const partage = partageDeLIssue(issues);
  const camps = partage && vainqueursEtVaincus(r, partage);
  const [premier, second, ...autres] = campsEncoreEnLice(get(), r, partage);
  const designees = (ids: readonly IdDeCompagnie[]) => ids.map((c) => designeLaCompagnie(get(), c));
  journaliser(get, { genre: 'issue', numero: get().tourDeCampagne!.numero, ...designeOu(get(), r), vainqueurs: camps && designees(camps.vainqueurs), ...(second && camps ? resteEnLice(get(), r, camps.vaincus) : {}), origine: r.fait });
  journaliserLesMorts(get, morts);
  if (camps) cederLaPlace(get, set, camps.vainqueurs, camps.vaincus);
  if (partage && second) return disputerEncore(get, set, r, [premier, second, ...autres], [...r.vaincus ?? [], ...partage.battus.map((rang) => r.camps[rang])], []);
  avecLeTour(set, (tour) => ({ ...tour, rencontres: tour.rencontres.slice(1) }));
  cloreApresLesRixes(get, set);
}

/** La suite d'une affaire de lieu : confiée à la séquence qui attend (`confierLaSuite`), sinon l'affaire suivante
 *  (`resumerLaRencontre`), et sans elle celle du tour (`apresLaDerniereAffaire`). MyEdO/game#5274 */
export function reprendreApresLeLieu(get: Get, set: Set): void {
  if (sequenceEnAttente(get())) confierLaSuite(set, [{ verbe: 'reprendreApresLeLieu' }]);
  else if (get().tourDeCampagne!.rencontres.length) resumerLaRencontre(get, set);
  else apresLaDerniereAffaire(get, set);
}

/** La règle qui résume une rencontre aux dés du monde (`resumerLaRencontre`), cause de son issue au journal.
 *  ADE II 29 l.11-15 ; MyEdO/game#7010 */
export const REGLE_DE_L_ESCARMOUCHE = { kind: 'regle', id: 'escarmouche-hors-scene' } as const satisfies EffectSource;

/** L'issue de chaque camp d'une rencontre, le camp 0 en allié, de l'issue d'une bataille (`battleOutcome`). ADE II 29 l.15 */
export const ISSUES_DE_LA_BATAILLE = { allie: issuesFaceAFace('victoire'), ennemi: issuesFaceAFace('defaite'), egalite: issuesFaceAFace('impasse') } as const satisfies Record<IssueDeLaBataille, IssuesDuTour>;

/** Le monde d'avant une rencontre, que son issue lit (`avantLaRencontre`), ses morts en ensemble. */
type MondeDAvant = Omit<SuiteDeBataille, 'retour' | 'morts'> & { morts: ReadonlySet<string> };

/** Ce que l'issue de la rencontre `rencontre` lit du monde `s` d'avant elle : ses morts (`mortsDesCompagnies`), la valeur
 *  de chaque camp, ses membres (`valeurDeLaBande`) et ses hommes en nombre (`hommesEnNombre`), ses hommes debout
 *  (`hommesParCamp`), les ids de ses membres debout (`membresDebout`) et le chef de chacune de ses compagnies (`meneurParmi`). */
export const avantLaRencontre = (s: Jeu & Partial<CatalogueDeLaPartie>, r: Extract<RencontreDuTour, { camps: unknown }>): MondeDAvant => ({
  morts: mortsDesCompagnies(s),
  debout: hommesParCamp(s, r),
  valeurs: r.camps.map((camp) => hommesEnNombre(s, camp, catalogueDu(s)).reduce((px, { homme, nombre }) => px + nombre * valeurDeLaBande([homme], catalogueDu(s)),
    valeurDeLaBande(camp.flatMap((id) => effectifDeLaCompagnie(s, id)), catalogueDu(s)))),
  idsDebout: r.camps.map((camp) => camp.flatMap((id) => membresDebout(s, id)).map((h) => h.id)),
  chefs: r.camps.map((camp) => camp.flatMap((id) => meneurParmi(membresDebout(s, id), compagnieParId(s, id)?.lieutenants)?.id ?? [])),
});

/** Le palier de victoire du réglage `r` que vaut à un camp de valeur `vainqueur` sa victoire sur un camp de valeur
 *  `vaincu` : le plus haut dont le `rapport` ne passe pas `vaincu` / `vainqueur`. Valeur maison du tour. MyEdO/game#7430 */
const palierDeVictoire = (r: ReglageDuTour, vainqueur: number, vaincu: number) =>
  r.victoire?.filter((p) => p.rapport * vainqueur <= vaincu).pop();

/** La somme des `nombres` des autres camps que celui de rang `rang`. PUR. */
const desAutres = (nombres: readonly number[], rang: number): number => nombres.reduce((n, x, i) => (i === rang ? n : n + x), 0);

/** Paie à chaque compagnie des camps de `rencontre` jouée ce que le combat lui vaut (`ReglageDuTour.combat`,
 *  `recompenserLaCompagnie`) : l'antagoniste de chaque chef d'un autre camp que l'un des siens, debout `avant`
 *  elle, y a mis hors de combat (`misHorsDeCombat`). CRB 076 l.132 ; MyEdO/game#5204 */
function payerLeCombat(get: Get, set: Set, { camps }: Extract<RencontreDuTour, { camps: unknown }>, avant: MondeDAvant): void {
  const { combat } = get().reglageDuTour!;
  if (!combat) return;
  const tombes = camps.map((_, i) => {
    const auteurs = avant.idsDebout[i].flatMap((id) => membreParId(get(), id) ?? []);
    return avant.chefs.filter((_, rang) => rang !== i).flat().reduce((n, chef) => n + nombreDeMisHorsDeCombat(auteurs, chef), 0);
  });
  camps.forEach((camp, i) => camp.forEach((id) => {
    for (let n = 0; n < tombes[i]; n++) recompenserLaCompagnie(get, set, id, combat.antagoniste);
  }));
}

/** La suite des issues `issues` des camps de la première rencontre en attente `rencontre` de `get`, jouée (`rendreLaRencontre`) ou
 *  résumée (`resumerLaRencontre`, qui en donne la règle `cause`) : son fait `issue`, les menaces vaincues achevées (`acheverLesVaincus`), ses morts depuis `avant`
 *  (`journaliserLesMorts`), les PX d'un combat joué à tous les camps (`payerLeCombat`), ceux de chaque camp vainqueur contre les vaincus (`palierDeVictoire` aux valeurs d'`avant`, `recompenserLaCompagnie` ;
 *  aucun à une impasse), les hommes des lieux aguerris, hors d'une fuite (`aguerrirLesSurvivants`), les mandats que ses vainqueurs remplissent (`remplirAuCombat`), sauf contre ceux qui ont fui (`enfuis`, et tout membre debout d'un camp en fuite), ce que
 *  leurs chefs en retiennent (`jugerLaRencontre`), et la suite d'une rencontre en chemin (`apresLaRencontreEnChemin`).
 *  Plusieurs camps sont encore en lice (`campsEncoreEnLice`) : les vaincus quittent la place (`vaincreAuLieu`), et la rencontre reste en tête, entre ces seuls camps (`disputerEncore`).
 *  Un seul, ou aucun : la restitution des objets réclamés (`restituer`), avant toute dissolution, la détrousse d'une embuscade (`apresLEmbuscade`), les vaincus pris (`capturerLesVaincus`), leurs artefacts (`prendreLesArtefacts`), la rencontre retirée, la prise du lieu d'une rencontre de lieu et
 *  le repli de ses vaincus (`apresLaRencontreDeLieu` ; aucune prise sur une route), les fouilles qu'elle ouvre à
 *  ses camps (`ouvrirLaFouille`), le choix de celles que seule l'alliance a mises du même camp vainqueur (`ouvrirLesCroisements`, MyEdO/game#7875). Puis la suivante résumée si elle peut l'être (`resumerLaRencontre`), ce que sa victoire vaut à la compagnie assaillie (`RencontreDuTour.victoire`), et quand aucune
 *  n'attend plus, la reprise du pas après une rencontre en chemin (`reprendreLeTour`), celle du tour après une
 *  rencontre de lieu (`apresLaDerniereAffaire`). MyEdO/game#5221, MyEdO/game#7010, MyEdO/game#7430, MyEdO/game#5274, MyEdO/game#5210 */
export function suivreLIssue(get: Get, set: Set, rencontre: Extract<RencontreDuTour, { camps: unknown }>, issues: IssuesDuTour, avant: MondeDAvant, enfuis: readonly string[], cause?: typeof REGLE_DE_L_ESCARMOUCHE): void {
  if ('lieu' in rencontre && rencontre.rixe) return finirLaRixe(get, set, rencontre, issues, avant.morts);
  const { numero } = get().tourDeCampagne!;
  const partage = partageDeLIssue(issues);
  const deCetteIssue = partage && vainqueursEtVaincus(rencontre, partage);
  const [premier, second, ...autres] = campsEncoreEnLice(get(), rencontre, partage);
  const vaincus = [...rencontre.vaincus ?? [], ...(partage?.battus.map((rang) => rencontre.camps[rang]) ?? [])];
  const designees = (ids: readonly IdDeCompagnie[]) => ids.map((c) => designeLaCompagnie(get(), c));
  const engages = rencontre.camps.flat().flatMap((id) => effectifDeLaCompagnie(get(), id)).filter((h) => h.gages).map((h) => ({ id: h.id, nom: nomDe(h) }));
  const fouilles = second ? undefined : fouillesDeLIssue(get(), rencontre, partage);
  const fait = journaliser(get, {
    genre: 'issue', numero, ...designeOu(get(), rencontre), vainqueurs: deCetteIssue && designees(deCetteIssue.vainqueurs), ...(second && deCetteIssue ? resteEnLice(get(), rencontre, deCetteIssue.vaincus) : {}),
    origine: rencontre.fait, ...(engages.length ? { engages } : {}), ...(fouilles ? { fouilles: designees(fouilles) } : {}), ...(cause ? { cause: { entite: cause } } : {}),
  });
  if (deCetteIssue) acheverLesVaincus(get, set, deCetteIssue.vaincus);
  journaliserLesMorts(get, avant.morts);
  if (!cause) payerLeCombat(get, set, rencontre, avant);
  if (!rencontre.auxPrises) compterLaBataille(get, set, avant.idsDebout.flat());
  if (partage && deCetteIssue) {
    const valeurDesVaincus = partage.battus.reduce((n, rang) => n + avant.valeurs[rang], 0);
    for (const rang of partage.gagnants) {
      const palier = palierDeVictoire(get().reglageDuTour!, avant.valeurs[rang], valeurDesVaincus);
      if (palier) for (const id of rencontre.camps[rang].filter((c) => !compagnieParId(get(), c)?.garde)) recompenserLaCompagnie(get, set, id, palier.px);
    }
    if (partage.battus.some((rang) => issues[rang] !== 'fuite')) {
      rencontre.camps.forEach((camp, rang) => {
        for (const { compagnie, hommes } of aguerrirLesSurvivants(get, set, camp, desAutres(avant.debout, rang))) journaliser(get, { genre: 'aguerris', numero, compagnie: designeLaCompagnie(get(), compagnie), hommes });
      });
    }
    const debout = partage.battus.flatMap((rang) => (issues[rang] === 'fuite' ? rencontre.camps[rang] : [])).flatMap((id) => membresDebout(get(), id).map((h) => h.id));
    remplirAuCombat(get, set, deCetteIssue.vainqueurs, deCetteIssue.vaincus, new Set([...avant.morts, ...enfuis, ...debout]));
  }
  const alaFin = deCetteIssue && !second ? { vainqueurs: deCetteIssue.vainqueurs, vaincus: vaincus.flat() } : null;
  if (alaFin) restituer(get, set, alaFin);
  if (alaFin && !('lieu' in rencontre)) apresLEmbuscade(get, set, rencontre.route, alaFin);
  if (deCetteIssue) {
    jugerLaRencontre(get, set, [deCetteIssue.vainqueurs, deCetteIssue.vaincus]);
    for (const rang of partage?.gagnants ?? []) noterEntreLesCamps(get, set, rencontre.camps[rang], rencontre.camps[rang], 'combatCommun');
  }
  if (!rencontre.auxPrises) rencontre.camps.forEach((camp, rang) => noterEntreLesCamps(get, set, camp, rencontre.camps.filter((_, i) => i !== rang).flat(), 'hommesCombattus'));
  if (alaFin) capturerLesVaincus(get, set, alaFin.vainqueurs, alaFin.vaincus, new Set(enfuis));
  if (alaFin) prendreLesArtefacts(get, set, alaFin, enfuis);
  if (!('lieu' in rencontre)) apresLaRencontreEnChemin(get, set, rencontre, deCetteIssue?.vaincus ?? []);
  if (deCetteIssue && second) {
    if ('lieu' in rencontre) vaincreAuLieu(get, set, deCetteIssue.vainqueurs, deCetteIssue.vaincus);
    return disputerEncore(get, set, rencontre, [premier, second, ...autres], vaincus, enfuis);
  }
  retirerLesAssaillants(get, set, rencontre);
  avecLeTour(set, (tour) => ({ ...tour, rencontres: tour.rencontres.slice(1) }));
  if ('lieu' in rencontre) {
    apresLaRencontreDeLieu(get, set, rencontre, alaFin);
    if (fouilles) ouvrirLaFouille(get, set, rencontre.lieu, fouilles, fait);
  }
  if ('lieu' in rencontre && alaFin && get().reglageDuTour!.croisement && croisementAuLieu(get(), rencontre.lieu.lieu, alaFin.vainqueurs)) return ouvrirLesCroisements(get, set, [rencontre.lieu.lieu], alaFin.vainqueurs);
  if (!('lieu' in rencontre) && rencontre.victoire && alaFin?.vainqueurs.includes(rencontre.victoire.compagnie)) {
    const { compagnie, flow } = rencontre.victoire;
    const depuis = comptePorteursDeSuite(get());
    const { applique } = jouerLeFlowDeLaCompagnie(get, set, referentDesVoyageurs(get(), { compagnie }), flow, t('tour.victoireEnRoute'));
    if (applique.length) get().ecrireAuJournal(applique);
    if (comptePorteursDeSuite(get()) > depuis) return cloturer(get, set, MAIN_RENDUE, [{ verbe: 'reprendreLeTour', morts: [...mortsDesCompagnies(get())] }]);
  }
  if (get().tourDeCampagne!.rencontres.length) resumerLaRencontre(get, set);
  else ('lieu' in rencontre ? apresLaDerniereAffaire : reprendreLeTour)(get, set);
}

/** Ce que la solde (`lignesDeLaSolde`) et la faim (`lignesDeLaFaim`) ajoutent aux Tests de Puissance du camp `ids`. PUR. ADE II 27 l.42 */
const lignesDesTroupes = (s: Jeu, ids: readonly IdDeCompagnie[]): ModLine[] => [...lignesDeLaSolde(s, ids), ...lignesDeLaFaim(s, ids)];

/** Les Rounds de bataille d'un siège. ADE II 29 l.15 */
const ROUNDS_D_UN_SIEGE = 5;

/** Le camp de la rencontre `r` qui donne l'assaut à l'enceinte de son lieu (`assautDuLieu`), 0 ou 1 ;
 *  `undefined` : ce n'est pas un siège. PUR. */
function campDuSiege(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): 0 | 1 | undefined {
  const assaut = assautDuLieu(s, r);
  return assaut && (assaut.assaillant === 'groupe' ? 0 : 1);
}

/** Le camp de la rencontre `r`, 0 ou 1, qui a un complice parmi les hommes du lieu, en face (`aUnComplice`) ; `undefined` : aucun, ou l'on se bat hors de la place. PUR. MyEdO/game#7710 */
function campAuComplice(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): 0 | 1 | undefined {
  if (!('lieu' in r) || r.rase || r.rixe) return undefined;
  return ([0, 1] as const).find((i) => aUnComplice(s, r.lieu.lieu, r.camps[i]) && r.camps[1 - i].some((id) => compagnieParId(s, id)?.garde));
}

/** Ce que coûte à la Puissance de la garde le désordre d'un complice, hors d'une enceinte : l'issue du Sabotage. PUR. ADE II 28 l.50 */
const desordreDuComplice = (cat: Catalogue): number =>
  garanti(entreeDe('activities', 'sabotage', cat)?.issues?.find((o) => 'palier' in o && o.palier === 'normal')?.battle?.find((b) => b.target === 'startMight')?.amount, 'sabotage', 'issue du Sabotage');

/** La Puissance de départ des deux camps de la rencontre `r` (`puissancesDeDepart`), le camp 0 en allié : la vue de leurs
 *  membres debout et de leurs hommes en nombre, et l'apport de leurs machines de guerre (`puissanceDesMachines`). À un
 *  siège (`campDuSiege`), les défenseurs comptent à leur poids derrière leurs murs (`poidsDerriereLesMurs`), arrondi à l'homme et pris dans leur ordre ; à un siège, le défenseur a l'apport des travaux et des constructions du lieu (`puissanceDuLieu`). Un complice de l'assaillant (`campAuComplice`) lui ouvre l'enceinte, ou désorganise une garde sans enceinte (`desordreDuComplice`). PUR. ADE II 27 l.10-20, ADE II 29 l.195 ; MyEdO/game#7672 */
function puissancesDeLaRencontre(s: Jeu & Partial<CatalogueDeLaPartie>, r: Extract<RencontreDuTour, { camps: unknown }>): ReturnType<typeof puissancesDeDepart> {
  const cat = catalogueDu(s);
  const siege = campDuSiege(s, r);
  const hommes = r.camps.map((camp) => camp.reduce((n, id) => n + hommesDebout(s, id), 0));
  const complice = campAuComplice(s, r);
  const poids = siege === undefined || siege === complice || !('lieu' in r) ? 1 : poidsDerriereLesMurs(s, r.camps[siege], r.lieu.lieu);
  const vues = r.camps.map((camp, i) => {
    const siennes = [
      ...camp.flatMap((id) => membresDebout(s, id)).map((h) => buildActorView(h, cat)!),
      ...hommesEnNombre(s, camp, cat).flatMap(({ homme, nombre }) => Array<ActorView>(nombre).fill(buildActorView(homme, cat)!)),
    ];
    return i === siege ? siennes : Array.from({ length: Math.round(siennes.length * poids) }, (_, n) => siennes[n % siennes.length]);
  });
  const defenses = siege !== undefined && 'lieu' in r ? puissanceDuLieu(s, r.lieu.lieu) : 0;
  const desordre = complice !== undefined && siege === undefined ? desordreDuComplice(cat) : 0;
  const [allie, ennemi] = r.camps.map((camp, i) => puissanceDesMachines(machinesDesCompagnies(s, camp), hommes[i], siege === i, cat) + (siege === i ? 0 : defenses) + (complice === 1 - i ? desordre : 0));
  return puissancesDeDepart(vues[0], vues[1], cat, { allie, ennemi });
}

/** Les Rounds de bataille de la rencontre `r` : ceux d'un siège (`campDuSiege`), un seul sinon. PUR. ADE II 29 l.15 */
export const roundsDeLaRencontre = (s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): number => (campDuSiege(s, r) === undefined ? 1 : ROUNDS_D_UN_SIEGE);

/** Les hommes debout de chaque camp de la rencontre `r`. PUR. */
export const hommesParCamp = (s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): number[] => r.camps.map((camp) => camp.reduce((n, id) => n + hommesDebout(s, id), 0));

/** Les pertes de chaque camp de la rencontre `rencontre`, dont la Puissance passe de `depart` à `finale` : la part perdue lui tue autant
 *  de ses hommes debout, arrondie au plus proche, et au plus un par homme debout de l'autre camp, la moitié au Round qui laisse sans Puissance les défenseurs d'un siège
 *  (`campDuSiege`), qui se rendent à qui fait des prisonniers (`preneurDuCamp`) : ses hommes en nombre
 *  (`perdreDesHommes`, fait `pertes`) et ses membres au prorata, ceux-ci du dernier au premier par le Destin
 *  (`fateSaveOrDie`, l'op `kill`), le Point de Destin dépensé d'office (`survivreParLeDestin`), Inconscient plutôt que mort celui que l'ennemi veut vivant (`epargneAuxPertes`),
 *  sauf ceux que tient un joueur (`tenuParUnHumain`). Rend ce que le Destin a appliqué, écrit
 *  au journal. Le camp `detruit` pour avoir tenu y laisse tous ses hommes. Une rixe ne tue personne. Le chef `abattu` à la bataille tombe d'abord, compté parmi les morts de son camp. Valeur maison. MyEdO/game#7672 */
export function subirLesPertes(get: Get, set: Set, rencontre: Extract<RencontreDuTour, { camps: unknown }>, puissances: readonly { depart: number; finale: number; detruit?: boolean }[], abattu?: Combatant): Applique {
  const a: Applique = [];
  if ('lieu' in rencontre && rencontre.rixe) return a;
  const cat = catalogueDu(get());
  const debout = hommesParCamp(get(), rencontre);
  const siege = campDuSiege(get(), rencontre);
  const tombe = (h: Combatant, camp: number): boolean => {
    if (epargneAuxPertes(get(), h, rencontre.camps[1 - camp])) {
      a.push(...poserInconscientSiAbsent(h, null, cat));
      return true;
    }
    const vit = fateSaveOrDie(h, { genre: 'effet', source: REGLE_DE_L_ESCARMOUCHE }, null, false, a, cat);
    if (h.mortEnSuspens) survivreParLeDestin(h, h.mortEnSuspens.cause, null, false, a, cat);
    return !vit;
  };
  const chefTombe = abattu !== undefined && tombe(abattu, 1);
  rencontre.camps.forEach((camp, i) => {
    const membres = camp.flatMap((id) => membresDebout(get(), id));
    const { depart, finale, detruit } = puissances[i];
    const perdus = detruit ? debout[i] : depart ? Math.min(debout[1 - i], Math.round((debout[i] * (depart - finale)) / depart)) : 0;
    const seRendent = !detruit && finale === 0 && siege === 1 - i && camp.every((id) => connaitLesPrisonniers(get(), compagnieParId(get(), id)!)) && preneurDuCamp(get(), rencontre.camps[siege]) !== undefined;
    const tues = seRendent ? Math.floor(perdus / 2) : perdus;
    const autres = Math.max(0, tues - (i === 1 && chefTombe ? 1 : 0));
    const enFiches = debout[i] ? Math.min(membres.length, Math.round((autres * membres.length) / debout[i])) : 0;
    for (const { compagnie, hommes } of perdreDesHommes(get, set, camp, autres - enFiches)) {
      journaliser(get, { genre: 'pertes', numero: get().tourDeCampagne!.numero, compagnie: designeLaCompagnie(get(), compagnie), hommes });
    }
    for (const h of membres.slice(membres.length - enFiches).reverse()) if (!tenuParUnHumain(get(), h.id)) tombe(h, i);
  });
  set(touchActors(get()));
  if (a.length) get().ecrireAuJournal(a);
  return a;
}

/** Le groupe, tenu par un joueur, prend-il part à la rencontre `r` : sa compagnie est du camp 0, un de ses héros debout. PUR. */
const leGroupeYPrendPart = (s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): boolean =>
  r.camps[0].includes(s.compagnieDuGroupe) && !rencontreAuxDesDuMonde(s, [s.compagnieDuGroupe]) && membresDebout(s, s.compagnieDuGroupe).length > 0;

/** L'id de la rencontre d'une Scène de combat d'une bataille du tour, selon qui elle oppose au groupe (`activities.contre`). */
const RENCONTRE_CONTRE = { troupe: 'troupe-adverse', chef: 'chef-adverse' } as const;

/** Le chef du camp adverse de la rencontre `r` : le premier debout de ses membres qui commande un poste (`MembreDeLaReserve.chef`),
 *  sinon le premier debout né d'un profil du bestiaire ; `undefined` : aucun. PUR. ADE II 29 l.116 */
export function chefAdverse(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): { heros: Combatant; profil: string } | undefined {
  const membres = r.camps[1].flatMap((id) => {
    const debout = new Set(membresDebout(s, id).map((h) => h.id));
    return (compagnieParId(s, id)?.reserve ?? []).flatMap(({ heros, chef }) => (heros.creatureId !== undefined && debout.has(heros.id) ? [{ heros, profil: heros.creatureId, chef }] : []));
  });
  return membres.find((m) => m.chef) ?? membres[0];
}

/** Le plateau des Scènes de combat de la rencontre `r` où le groupe joue sa bataille : celui de la rencontre
 *  (`plateauDeLaRencontre`), où des soldats en nombre du camp adverse, autant que le groupe a de héros debout, et son chef, s'il en a un (`chefAdverse`), tiennent la place
 *  de l'adversaire (`sceneAuxAdversaires`), chacun sa rencontre ; `undefined` : le groupe n'est dans aucune scène, le camp adverse n'a pas
 *  d'hommes en nombre, ou ce plateau pas de place pour eux. Valeur maison. ADE II 29 l.28-36, l.116 ; MyEdO/game#7672 */
function plateauDeLaBataille(s: Jeu & CatalogueDeLaPartie, r: Extract<RencontreDuTour, { camps: unknown }>, id: string): Scene | undefined {
  const { scene, rencontre } = plateauDeLaRencontre(s, r);
  const duRegistre = s.scene ? sceneAuteurDuRegistre(scene) : undefined;
  const auteur = duRegistre && sansSesTenanciers(duRegistre);
  const place = auteur?.encounters.filter((e) => e.id === rencontre).map((e) => placeDeLAdversaire(auteur, e))[0];
  if (!auteur || !place) return undefined;
  let reste = membresDebout(s, s.compagnieDuGroupe).length;
  const adversaires = r.camps[1].flatMap((c) => troupesDe(compagnieParId(s, c)?.effectif)).flatMap((troupe) => {
    const nombre = Math.min(reste, troupe.nombre);
    reste -= nombre;
    return nombre ? [{ id: troupe.id, count: nombre }] : [];
  });
  if (!adversaires.length) return undefined;
  const chef = chefAdverse(s, r);
  return sceneAuxAdversaires({ ...auteur, id, encounters: [], triggers: [], dialogues: [], startMessage: undefined }, place, [
    { id: RENCONTRE_CONTRE.troupe, adversaires },
    ...(chef ? [{ id: RENCONTRE_CONTRE.chef, adversaires: [{ id: chef.profil, count: 1 }] }] : []),
  ], s.catalogue);
}

/** Ouvre la bataille où le groupe joue la première rencontre en attente, à la Puissance `puissances` de chaque camp : ses Rounds
 *  (`roundsDeLaRencontre`), ses Scènes, celles de combat contre la troupe adverse et son chef (`plateauDeLaBataille`), la solde et la faim de ses troupes (`lignesDesTroupes`), et sa
 *  suite, la clôture `suivreLaBataille`. ADE II 29 l.5-15 ; MyEdO/game#7672 */
function ouvrirLaBataille(get: Get, rencontre: Extract<RencontreDuTour, { camps: unknown }>, puissances: { allie: number; ennemi: number }): void {
  const s = get();
  const avant = avantLaRencontre(s, rencontre);
  const [nomDesAllies, nomDesEnnemis] = rencontre.camps.map((camp) => listeEt(camp.map((id) => designeLaCompagnie(s, id).nom)));
  const retour = s.scene?.id;
  const plateau = plateauDeLaBataille(s, rencontre, s.forgerUnId('scene'));
  if (plateau) s.entrerDansLaScene(plateau);
  s.amorcerLaBataille({
    nomDesAllies, nomDesEnnemis, puissanceAlliee: puissances.allie, puissanceEnnemie: puissances.ennemi, plannedRounds: roundsDeLaRencontre(s, rencontre),
    ...(plateau ? { sceneEncounters: Object.fromEntries(collectionDuCatalogue('activities', s.catalogue).flatMap(({ id, contre }) =>
      (contre && plateau.encounters.some((e) => e.id === RENCONTRE_CONTRE[contre]) ? [[id, { id: RENCONTRE_CONTRE[contre] }]] : []))) } : {}),
  }, { ...(plateau && retour !== undefined ? { retour } : {}), ...avant, morts: [...avant.morts] },
  { allie: lignesDesTroupes(s, rencontre.camps[0]), ennemi: lignesDesTroupes(s, rencontre.camps[1]) });
}

/** L'id de l'étape du camp `camp` au Round `round` de l'escarmouche de `rencontre`, après ses camps déjà vaincus. PUR. */
export const etapeDuRound = ({ fait, vaincus }: Extract<RencontreDuTour, { camps: unknown }>, round: number, camp: 0 | 1): string =>
  `escarmouche-${[fait, ...(vaincus ? [vaincus.length] : []), round, camp].join('-')}`;

/** Ouvre le Round de bataille `round` de la première rencontre en attente, `puissances` celle de chaque camp : le Test
 *  spectaculaire de Puissance de chacun, sous la solde et la faim de ses troupes (`lignesDesTroupes`), par la porte des jets (`openSequence`), que
 *  l'applier de l'escarmouche conclut à l'étape du camp 1. Aux dés du monde (`rencontreAuxDesDuMonde`), chaque étape nomme une compagnie de son camp
 *  (`metaDesVoyageurs`) et se joue d'office. ADE II 27 l.42, ADE II 29 l.11-15 ; MyEdO/game#5982 */
export function ouvrirLeRound(get: Get, set: Set, rencontre: Extract<RencontreDuTour, { camps: unknown }>, round: number, puissances: readonly [number, number]): void {
  const s = get();
  const cat = catalogueDu(s);
  const stake = derivedStake(REGLE_DE_L_ESCARMOUCHE, cat);
  const auxDes = rencontreAuxDesDuMonde(s, compagniesDe(rencontre));
  const steps = ([0, 1] as const).map((camp) => {
    const compagnies = dataLabel(listeEt(rencontre.camps[camp].map((id) => designeLaCompagnie(s, id).nom)));
    return garanti(monoStep({
    id: etapeDuRound(rencontre, round, camp), kind: 'escarmoucheDeRencontre',
    label: compagnies, rollLabel: libelleDuTeste({ puissance: true }, cat),
    difficulty: 'intermediaire', stake, monde: compagnies, ligne: { valeur: puissances[camp], surLaCible: lignesDesTroupes(s, rencontre.camps[camp]) }, teste: { puissance: true }, meta: { roundDeBataille: round, ...(auxDes && metaDesVoyageurs({ compagnie: rencontre.camps[camp][0] })) },
  }, cat), camp, 'Test de Puissance de l’escarmouche');
  });
  openSequence(get, set, { title: t('mbf.testSpectaculaire'), purpose: 'test', steps });
}

/** La première affaire de la file de `get`, aux dés du monde (`rencontreAuxDesDuMonde`) : une visite se joue hors scène
 *  (`visiteAuxDesDuMonde`, `visiterLeSite`), retirée, puis la reprise du pas (`reprendreLeTour`), qui confie sa suite à
 *  la séquence qu'elle ouvre ou résume la suivante (MyEdO/game#7015, MyEdO/game#7201), ou la suite d'une affaire de
 *  lieu (`reprendreApresLeLieu`) pour la fouille d'après bataille (`suitUneBataille`), que joue aussi la compagnie qu'un siège
 *  tient, et qui attend la fin d'une séquence (MyEdO/game#7875).
 *  Une rencontre, sous un réglage qui les résume
 *  (`ReglageDuTour.rencontres`), et sous tout réglage, un joueur la tenant ou non, quand un camp a des hommes en nombre
 *  (`Compagnie.effectif`), se résout sans combat, deux camps après l'autre (`faceAFace`) : la Puissance de départ de chacun (`puissancesDeLaRencontre`) ; l'issue
 *  déjà décidée, sans dé, à la plus haute (`suivreLIssue`) ; sinon la bataille que le groupe y joue s'il a de la Puissance (`leGroupeYPrendPart`,
 *  `ouvrirLaBataille`), ou, sans lui, son premier Round (`ouvrirLeRound`). Rien sinon.
 *  Le complice qu'un camp avait dans la place y sert (`servirLeComplice`).
 *  ADE II 29 l.11-15 ; MyEdO/game#7010 ; MyEdO/game#7672 */
export function resumerLaRencontre(get: Get, set: Set): void {
  const s = get();
  const enAttente = s.tourDeCampagne!.rencontres[0];
  if (!enAttente) return;
  if ('visite' in enAttente) {
    const apresBataille = suitUneBataille(s, enAttente);
    if (!apresBataille && !visiteAuxDesDuMonde(s, enAttente.visite)) return;
    if (apresBataille && sequenceEnAttente(s)) return reprendreApresLeLieu(get, set);
    avecLeTour(set, (tour) => ({ ...tour, rencontres: tour.rencontres.slice(1) }));
    const avant = comptePorteursDeSuite(get());
    visiterLeSite(get, set, enAttente.visite);
    if (apresBataille) return cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'reprendreApresLeLieu' }]);
    return reprendreLeTour(get, set);
  }
  const enNombre = compagniesDe(enAttente).some((id) => nombreDHommes(compagnieParId(s, id)?.effectif) > 0);
  if (!enNombre && (s.reglageDuTour!.rencontres !== 'resumees' || !rencontreAuxDesDuMonde(s))) return;
  const rencontre = faceAFace(enAttente);
  const { allie, ennemi, decided } = puissancesDeLaRencontre(s, rencontre);
  const complice = campAuComplice(s, rencontre);
  if (complice !== undefined && 'lieu' in rencontre) servirLeComplice(get, set, rencontre.lieu.lieu, rencontre.camps[complice], campDuSiege(s, rencontre) !== undefined);
  if (decided) return suivreLIssue(get, set, rencontre, ISSUES_DE_LA_BATAILLE[battleOutcome(allie, ennemi)], avantLaRencontre(s, rencontre), [], REGLE_DE_L_ESCARMOUCHE);
  if (allie > 0 && !('lieu' in rencontre && rencontre.rixe) && leGroupeYPrendPart(s, rencontre)) return ouvrirLaBataille(get, rencontre, { allie, ennemi });
  ouvrirLeRound(get, set, rencontre, 1, [allie, ennemi]);
}

/** Les compagnies du rapport `rapport`, telles qu'il les rend, de chaque bande d'un autre joueur que celui du groupe de `s` :
 *  la compagnie de sa bande (`bandesDesJoueurs`), et les siennes. PUR. MyEdO/game#6358 */
function bandesDuRapport(s: Jeu, rapport: RapportDeRencontre): { compagnie: IdDeCompagnie; siennes: Compagnie[] }[] {
  const engagees = 'compagnies' in rapport ? rapport.compagnies : s.compagnies.filter((c) => c.id === rapport.bande?.compagnieDuGroupe);
  return bandesDesJoueurs(s).filter((b) => b.compagnie !== s.compagnieDuGroupe).flatMap(({ participant, compagnie }) => {
    const ids = new Set(compagniesDuParticipant(s, participant).map((c) => c.id));
    const siennes = engagees.filter((c) => ids.has(c.id));
    return siennes.length ? [{ compagnie, siennes }] : [];
  });
}

/** Le journal du rapport `rapport`, joué depuis le monde `s`, que garde la bande de compagnie `compagnie`, qui a vu `personnesVues` : sans ce qu'un membre
 *  d'un autre joueur y prend ou perd, ni le nom de ceux qu'elle n'a jamais vus (`sansLesNoms`), le camp des faits vu du sien (`vueParLaCompagnie`), l'introduction du scénario
 *  à son rôle. PUR. MyEdO/game#6358 */
function journalDeLaBande(s: Jeu, rapport: RapportDeRencontre, compagnie: IdDeCompagnie, personnesVues: Jeu['personnesVues']): EntreeDuJournal[] {
  if (!('compagnies' in rapport)) return rapport.journal;
  const participant = participantDeLaCompagnie(s, compagnie);
  const autres = bandesDesJoueurs(s).filter((b) => b.participant !== participant)
    .flatMap((b) => compagniesDuParticipant(s, b.participant)).flatMap((c) => effectifDeLaCompagnie(s, c.id));
  const vues = new Set(Object.values(personnesVues).flatMap((noms) => Object.keys(noms)));
  const inconnus = new Set(autres.filter((h) => !vues.has(h.id)).map((h) => h.id));
  const connus = rapport.compagnies.flatMap((c) => effectifDeLaCompagnie(s, c.id)).filter((h) => !inconnus.has(h.id));
  const aUnAutre = (e: EntreeDuJournal): boolean => {
    if (e.sorte !== 'fait' || !estUnBien(e.fait)) return false;
    const { cible } = e.fait;
    return autres.some((h) => h.id === cible);
  };
  const { rencontres: [rencontre] } = garanti(s.tourDeCampagne, compagnie, 'tour de l’affaire');
  const rang = 'camps' in rencontre ? rencontre.camps.findIndex((camp) => camp.some((id) => participantDeLaCompagnie(s, id) === participant)) : 0;
  const { introductions = [] } = rapport;
  // Le camp de rang 0 se bat sous le nom `groupe` : un autre lit son propre camp à sa place, et celui-là comme ennemi.
  const deSonCote = (e: EntreeDuJournal): EntreeDuJournal => (rang > 0 && e.sorte === 'fait' && (e.fait.camp === 'groupe' || e.fait.camp === CAMPS_ADVERSES[rang])
    ? { ...e, fait: { ...e.fait, camp: e.fait.camp === 'groupe' ? 'ennemis' : 'groupe' } } : e);
  const duSien = rapport.bande?.compagnieDuGroupe === compagnie ? rapport.journal : rapport.journal.map((e) => vueParLaCompagnie(s, deSonCote(e), compagnie));
  return pourLeLecteur(duSien.filter((e) => !aUnAutre(e)), sansLesNoms(autres.filter((h) => inconnus.has(h.id)), connus, rang > 0 && introductions[rang] !== undefined ? [[introductions[0], introductions[rang]]] : []));
}

/** Le monde `s` aux compagnies et au groupe `rendus` de l'affaire du rapport `rapport`, où sa bande rend ce qu'elle porte
 *  (`avecLaBande`), et chaque bande d'un autre joueur (`bandesDuRapport`) garde à sa mémoire (`Compagnie.memoire`) le journal
 *  de l'affaire (`journalDeLaBande`), ce qu'elle y a vu, ses minuteries, et les drapeaux posés pendant l'affaire ;
 *  `joue`, les héros de l'affaire, `avant`, le monde à son retour. PUR. MyEdO/game#5325 ; MyEdO/game#6358 */
export function rendreLaBandeDeLAffaire(s: Jeu, avant: Jeu, rendus: Pick<Jeu, 'party' | 'compagnies'>, rapport: RapportDeRencontre, joue: (heros: string) => boolean): PatchDeFlux {
  const { bande } = rapport;
  const bandes = bandesDuRapport(avant, rapport);
  const { minuteries: rendues, drapeaux } = 'issues' in rapport ? rapport : { minuteries: [], drapeaux: {} };
  const minuteries = minuteriesNeuves(s.scheduledEffects.map(({ participant: _sien, ...effet }) => effet), rendues);
  const journalDe = (id: IdDeCompagnie, vues: Jeu['personnesVues']): Partial<JournalTenu> =>
    (bandes.some((b) => b.compagnie === id) ? journalAvec(memoireDeLaCompagnie(s, id), journalDeLaBande(avant, rapport, id, vues), s) : {});
  const patch: PatchDeFlux = bande
    ? avecLaBande(s, rendus, { ...bande, ...journalDe(bande.compagnieDuGroupe, bande.personnesVues) }, (id) => id === bande.compagnieDuGroupe, joue) : rendus;
  const autres = bandes.filter((b) => b.compagnie !== bande?.compagnieDuGroupe);
  const avaient = drapeauxDeLaBande(s, bande?.compagnieDuGroupe ?? s.compagnieDuGroupe);
  const poses = Object.fromEntries(Object.entries(drapeaux).filter(([flag, valeur]) => valeur !== avaient[flag]));
  return {
    ...patch,
    flags: { ...(patch.flags ?? s.flags), ...marquesDuMonde(poses) },
    ...(minuteries.length ? { scheduledEffects: [...(patch.scheduledEffects ?? s.scheduledEffects), ...minuteries].sort(parParticipant) } : {}),
    compagnies: autres.reduce((compagnies, { compagnie, siennes }) => avecLaCompagnie(compagnies, compagnie, (c) => {
      const memoire = siennes.reduce((vecue, x) => memoireAvec(vecue, x.memoire), memoireDeLaCompagnie(s, compagnie));
      return { ...c, flags: { ...c.flags, ...poses }, memoire: { ...memoire, ...journalDe(compagnie, memoire.personnesVues) } };
    }), patch.compagnies ?? s.compagnies),
  };
}

/** Écrit au journal du monde, `avant` au retour de l'affaire, celui du rapport `rapport` (`journalDeLaBande`), quand le groupe est de l'affaire, ou aucune bande d'un joueur
 *  (`bandesDuRapport`). */
export function ecrireLeJournalDuRapport(get: Get, avant: Jeu, rapport: RapportDeRencontre): void {
  const s = get();
  if (rapport.journal.length && (rapport.bande?.compagnieDuGroupe === s.compagnieDuGroupe || !bandesDuRapport(avant, rapport).length)) s.ecrireAuJournal(journalDeLaBande(avant, rapport, s.compagnieDuGroupe, s.personnesVues));
}

/** Retire du monde les membres `engages` des compagnies d'une affaire que son rapport `rapport` ne rend pas à elles : à la
 *  geôle ceux qu'il rend détenus (`mettreAuxFers`) ; les autres quittent le monde (`laisserPartirLeHeros`) comme ils ont quitté
 *  la partie dérivée, impayés, damnés ou à la retraite, sans ce que le rapport porte d'eux : leurs biens passés à un autre, leur
 *  sortie (`EtatDeSuccession.retires`). LDB 75 l.5 ; LDB 19 l.89 ; LDB 06 l.482 ; MyEdO/game#7658 */
export function retirerLesAbsents(get: Get, set: Set, engages: readonly Combatant[], rapport: RapportDeRencontre): void {
  const rendus = [...rapport.party, ...('compagnies' in rapport ? rapport.compagnies.flatMap((c) => c.reserve.map((m) => m.heros)) : [])];
  const portes = new Set([...rapport.possessions, ...rendus.flatMap((h) => h.items ?? [])].map((x) => x.uid));
  for (const { detenu, termes } of rapport.detenus) mettreAuxFers(get, set, detenu, termes);
  const la = new Set([...rendus, ...gardes(rapport)].map((h) => h.id));
  const partis = engages.filter((h) => !la.has(h.id));
  if (!partis.length) return;
  set((s: Jeu) => ({ possessions: s.possessions.filter((p) => !portes.has(p.uid)) }));
  for (const { id } of partis) {
    set((s: Jeu) => ecrireActeur(s, id, (h) => ({ ...h, items: (h.items ?? []).filter((i) => !portes.has(i.uid)) })));
    laisserPartirLeHeros(get, set, id);
  }
  const sorties = Object.fromEntries(partis.flatMap((h) => [h.id, idDeRosterDuMembre(h)]).flatMap((id) => (id in rapport.retires ? [[id, rapport.retires[id]]] : [])));
  if (Object.keys(sorties).length) set((s: Jeu) => ({ succession: { ...s.succession, retires: { ...s.succession.retires, ...sorties } } }));
}
