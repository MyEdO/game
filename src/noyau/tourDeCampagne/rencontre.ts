import type { Get, Set } from '../flowTypes';
import type { Compagnie, Jeu } from '../etat';
import type { IdDeCompagnie, IdDeRoute } from '../designations';
import { etatDePolitique, valeursDeclarees } from '../../data/schemas/defs-scenes/formes-d-etat';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { EntreeDuJournal } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Possession } from '../../engine/possession';
import type { Combatant } from '../../engine/types';
import type { SaveGame } from '../persistance/formeDeLaSave';
import { emettreLaFinDuVoyage } from '../finDuTrajet';
import { idDeRosterDuMembre } from '../persistance/roster';
import { etatDuHerosRetire } from '../succession';
import type { Id } from '../../data/schemas/grammaire/ref';
import { refusDesButs, refusDuProfil } from '../profilsDeCompagnie';
import { memeTenant, tenantDe } from '../../engine/factions';
import { griefsDuMonde } from '../griefs';
import { lotDeLObjet, patchDuTransfert, resolveCarrier } from '../monde/carrier';
import { dureeEnJours } from '../../engine/clock';
import { auLoinEnEclaireur, participantDeLaCompagnie, compagnieParId, effectifDeLaCompagnie, membresDebout, menaceDe } from '../compagnies';
import { constaterDeces } from '../../engine/fortune';
import { ecrireLePorteur } from '../monde/combatants';
import { enceinteDuLieu } from '../constructionsDuLieu';
import type { EtatDesCompagnies } from '../compagnies';
import { estTenueParUnSiege, joueursDeLaRencontre, nomDuSiege, siegesDeLaRencontre, tenuParUnHumain } from '../sieges';
import { placeById } from '../worldMap';
import { bandeRendue } from '../partDesCles';
import type { BandeRendue } from '../partDesCles';
import type { MarquePosee } from '../../engine/croissances';
import { bateauPerdu, rebrousse, trajetSansBateau } from '../voyageursDuTrajet';
import { garanti } from '../../lib/garanti';
import { artefactsDe } from '../../engine/items/inventaire';
import { meneurParmi } from '../lieutenants';
import { seServirDe } from '../remiseDObjets';
import { detrousser, prendreLaCargaison } from '../embuscade';
import { biensTenus } from '../developpement';
import { refusDuTermeDeBareme } from '../../engine/modeleDeProgression';
import { siteConnu, type SiteConnu } from '../sites';
import { surfaceTientLaMain } from '../modalArbiter';
import type { ScheduledEffect } from '../pendings/echeances';
import { t } from '../../i18n';
import { graineDerivee } from '../../engine/dice';
import { cleDuNoeud } from '../../data/schemas/grammaire/lieu';
import { catalogueDu } from '../../engine/catalogueDu';
import { gardeDuLieu } from '../garde';
import { constaterAuLieu } from '../humeurDesLieux';
import { pillerLeCoffre } from '../affairesDuCoffre';
import { connaitLesPrisonniers } from '../captifs';
import { seBattent } from '../hostilites';
import { preneurDuLieu } from '../pretentions';
import { prendreDeForce } from '../priseDuLieu';
import { preneurDuCamp, chasserLaGarnison } from '../prisonniers';
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { conditionSchema, type Condition } from '../../data/schemas/grammaire/mecanique/conditions';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { sceneAuteurDuRegistre } from '../monde/registreDesScenes';
import type { Scene } from '../monde/scene';
import type { IssuesDuTour, ReglageDuTour, OuDeLaRencontre, RencontreDuTour, TrajetDuTour } from './etat';
import { dureeDuTour, leveesDu, politiquesDu, reponsesDu, equipesDu } from './reglage';
import { campDeLaPlace, preneusesAuLieu, aPrendre, aUnMembreVivant } from './presence';
import { nomDuLieuDe, memeLieu } from './croisements';
import { ouDeLaRencontre, avecLeTour } from './journal';
import { refusSansTour } from './ordres';

/** Ce qui refuse le réglage `r` sur la carte, les profils de compagnie et le catalogue de `s` et les scènes de la partie
 *  (`sceneDe`) : une durée non entière ou nulle, la scène d'un lieu qui manque aux scènes de la partie ou ne porte pas la
 *  rencontre du réglage à ancre `adversaire`, une route sans combat (`MapRoute.ambush`) ou dont la scène manque ou ne
 *  porte pas la rencontre de son combat à ancre `adversaire` (MyEdO/game#6082), une levée d'une
 *  faction absente du catalogue, d'un profil que le jeu ne déclare pas ou dont elle n'engage pas une recrue
 *  (`refusDuProfil`, MyEdO/game#5215), ou d'un rythme ou d'un plafond non entier ou nul
 *  (MyEdO/game#5959), ou d'une condition refusée (MyEdO/game#8124), une réponse d'une activité absente du catalogue ou sans poursuite, ou d'un profil que le jeu ne
 *  déclare pas (MyEdO/game#6501), l'équipe d'une sorte sans le poste où elle prend ses hommes, ou d'une faction ou d'un profil
 *  inconnus (MyEdO/game#7728), la politique d'une faction ou d'un profil inconnus, d'une valeur que le narratif ne déclare pas ou prise deux fois, d'une condition ou de buts refusés (`refusDesButs`), ou d'une conduite vers un lieu absent de la carte, ou sans dernier choix toujours recevable (MyEdO/game#8011), la bande des déserteurs d'une faction ou d'un profil inconnus (MyEdO/game#7713), un délai d'oubli non entier ou nul (MyEdO/game#7022), des paliers de victoire dont le
 *  premier rapport n'est pas 0, qui ne croissent pas ou dont le terme de barème est refusé (`refusDuTermeDeBareme`,
 *  MyEdO/game#7430), un modificateur de fouille qui n'est pas un entier positif ou nul (Lustria 84 l.11), un scénario de poids non entier ou nul (MyEdO/game#5215), un terme refusé des PX du combat (MyEdO/game#5204) ; `null` s'il est admis. Jugé à l'ouverture d'une partie
 *  (`ouvrirAuGroupe`, son registre des scènes) et au lancement d'un projet (`chargerLeProjet`, ses scènes). */
export function refusDuReglageDuTour(r: ReglageDuTour, s: Pick<Jeu, 'worldMap' | 'profilsDeCompagnie'> & Partial<Pick<Jeu, 'campaignNarratif'>> & { readonly catalogue?: Catalogue }, sceneDe: (id: string) => Scene | undefined): RaisonDuRefus | null {
  const entier = (n: number) => Number.isInteger(n) && n > 0;
  const duree = dureeDuTour(r, catalogueDu(s));
  if (!entier(duree)) return { motif: 'dureeDuTourNonEntiere', duree };
  const illisible = (when: Condition | undefined) => when !== undefined && !parserSousCatalogue(conditionSchema, when, catalogueDu(s)).success;
  for (const [faction, { profil, rythme: declare, plafond, when, transfugeDe = faction }] of leveesDu(r)) {
    const rythme = dureeEnJours(declare, catalogueDu(s));
    const inconnue = [faction, transfugeDe].find((f) => !entreeDe('factions', f, catalogueDu(s)));
    if (inconnue !== undefined) return { motif: 'leveeFactionInconnue', faction: inconnue };
    if (!Object.keys(s.profilsDeCompagnie).includes(profil)) return { motif: 'leveeProfilInconnu', faction, profil };
    const raison = refusDuProfil(s.profilsDeCompagnie[profil], catalogueDu(s), s.worldMap, faction);
    if (raison) return { motif: 'leveeRecrueRefusee', faction, raison };
    if (!entier(rythme)) return { motif: 'leveeRythmeNonEntier', faction, rythme };
    if (!entier(plafond)) return { motif: 'leveePlafondNonEntier', faction, plafond };
    if (illisible(when)) return { motif: 'leveeCondition', faction };
  }
  for (const [faction, choix] of politiquesDu(r)) {
    if (!entreeDe('factions', faction, catalogueDu(s))) return { motif: 'leveeFactionInconnue', faction };
    const valeurs = valeursDeclarees(etatDePolitique(s.campaignNarratif?.etats, faction));
    const absente = choix.find(({ valeur }, i) => !valeurs.some((v) => v.id === valeur) || choix.findIndex((c) => c.valeur === valeur) !== i);
    if (absente) return { motif: 'politiqueInconnue', faction, valeur: absente.valeur };
    const profil = choix.flatMap(({ buts }) => Object.keys(buts ?? {})).find((p) => !Object.keys(s.profilsDeCompagnie).includes(p));
    if (profil !== undefined) return { motif: 'leveeProfilInconnu', faction, profil };
    const sansSens = choix.find(({ when }) => illisible(when));
    if (sansSens) return { motif: 'politiqueCondition', faction, valeur: sansSens.valeur };
    const perdu = choix.find(({ conduite }) => conduite?.lieu && !(s.worldMap && placeById(s.worldMap, conduite.lieu.id)));
    if (perdu) return { motif: 'politiqueConduite', faction, valeur: perdu.valeur, lieu: perdu.conduite!.lieu!.id };
    for (const { valeur, buts = {} } of choix) for (const siens of Object.values(buts)) {
      const raison = siens ? refusDesButs(siens) : null;
      if (raison) return { motif: 'politiqueButs', faction, valeur, raison };
    }
    const dernier = choix[choix.length - 1];
    if (!dernier || dernier.siMenacee || dernier.when) return { motif: 'politiqueSansRepli', faction };
  }
  const oubli = r.oubli === undefined ? undefined : dureeEnJours(r.oubli, catalogueDu(s));
  if (oubli !== undefined && !entier(oubli)) return { motif: 'delaiDOubliNonEntier', oubli };
  if (r.victoire) {
    const rapports = r.victoire.map((p) => p.rapport);
    if (rapports[0] !== 0 || !rapports.every((n, i) => i === 0 || n > rapports[i - 1])) return { motif: 'paliersDeVictoireNonCroissants', rapports };
  }
  if (r.fouille && !(Number.isInteger(r.fouille.vainqueur) && r.fouille.vainqueur >= 0)) return { motif: 'modificateurDuSite' };
  const horsPoids = r.scenarios?.find(({ poids }) => !entier(poids));
  if (horsPoids) return { motif: 'scenarioPoidsNonEntier', scenario: horsPoids.id, poids: horsPoids.poids };
  const terme = [...(r.victoire ?? []).map((p) => p.px), ...[r.survie, r.prise, r.combat?.antagoniste, r.fouille?.trouvaille].flatMap((x) => x ?? [])].map(refusDuTermeDeBareme).find((x) => x !== null);
  if (terme) return terme;
  for (const [activite, { profil }] of reponsesDu(r)) {
    if (!entreeDe('activities', activite, catalogueDu(s))?.poursuite) return { motif: 'reponseActiviteInconnue', activite };
    if (!Object.keys(s.profilsDeCompagnie).includes(profil)) return { motif: 'reponseProfilInconnu', activite, profil };
  }
  for (const [sorte, { poste, profil, faction }] of equipesDu(r)) {
    if (!entreeDe('lieuxServices', sorte, catalogueDu(s))?.marques?.some((m) => m.id === poste && m.poste)) return { motif: 'equipeSansPoste', sorte, poste };
    if (!entreeDe('factions', faction, catalogueDu(s))) return { motif: 'leveeFactionInconnue', faction };
    if (!Object.keys(s.profilsDeCompagnie).includes(profil)) return { motif: 'leveeProfilInconnu', faction, profil };
  }
  if (r.deserteurs) {
    const { faction, profil, de } = r.deserteurs;
    const inconnue = [faction, ...de].find((f) => !entreeDe('factions', f, catalogueDu(s)));
    if (inconnue !== undefined) return { motif: 'leveeFactionInconnue', faction: inconnue };
    if (!Object.keys(s.profilsDeCompagnie).includes(profil)) return { motif: 'leveeProfilInconnu', faction, profil };
  }
  const porte = (doc: Scene, rencontre: string) => doc.encounters?.some((e) => e.id === rencontre && e.adversaire !== undefined);
  for (const route of s.worldMap?.routes ?? []) {
    if (!route.ambush) return { motif: 'routeSansPlateau', route: route.id };
    const { scene: { id: scene }, encounter: rencontre } = route.ambush;
    const doc = sceneDe(scene);
    if (!doc) return { motif: 'plateauDeRouteAbsent', route: route.id, scene };
    if (!porte(doc, rencontre)) return { motif: 'routeSansRencontre', route: route.id, scene, rencontre };
  }
  const refusDeLEnceinte = (label: string, scene: string): RaisonDuRefus | null => {
    const enceinte = sceneDe(scene);
    if (!enceinte) return { motif: 'sceneDeLieuAbsente', lieu: dataLabel(label), scene };
    return rencontreDAssaut(enceinte, 'groupe') && rencontreDAssaut(enceinte, 'ennemis') ? null : { motif: 'enceinteSansAssaut', lieu: dataLabel(label), scene };
  };
  for (const lieu of s.worldMap?.places ?? []) {
    const doc = sceneDe(lieu.scene.id);
    if (!doc) return { motif: 'sceneDeLieuAbsente', lieu: dataLabel(lieu.label), scene: lieu.scene.id };
    if (!porte(doc, r.rencontre)) {
      return { motif: 'sceneSansRencontre', lieu: dataLabel(lieu.label), scene: lieu.scene.id, rencontre: r.rencontre };
    }
    const refus = lieu.assaut && refusDeLEnceinte(lieu.label, lieu.assaut.id);
    if (refus) return refus;
  }
  return s.worldMap?.enceinteBatie ? refusDeLEnceinte(s.worldMap.label, s.worldMap.enceinteBatie.id) : null;
}

/** Ce qu'une affaire jouée dans sa partie dérivée rend au monde (`rendreLaRencontre`) : où elle se tient et son tour, les
 *  possessions de ses membres, les gens des biens de ses héros (`biensRendus`), son journal et ce que sa bande porte, dont
 *  ceux qu'on y a abattus (`BandeRendue`) ; pour une rencontre, l'issue de chaque camp (`issues`), les compagnies de ses
 *  camps telles qu'elle les laisse et le groupe engagé (`party`) quand la compagnie du groupe en est, vide sinon
 *  (MyEdO/game#5221) ; pour une visite, ses membres vivants à l'entrée, moins ceux qui en sont partis, tels qu'elle les laisse (`party`) et le site tel
 *  qu'elle le laisse (`site`, MyEdO/game#7015). */
export type RapportDeRencontre = OuDeLaRencontre & {
  numero: number;
  party: Combatant[];
  possessions: Possession[];
  biens: { ref: RefDeLieu; marques: MarquePosee[] }[];
  journal: EntreeDuJournal[];
  /** Les membres mis à la geôle ou sortis du monde pendant l'affaire, chacun avec l'effet de son terme. MyEdO/game#7658 */
  detenus: { detenu: Jeu['detenus'][number]; termes: ScheduledEffect[] }[];
  /** Ce que garde la partie des héros sortis (`EtatDeSuccession.retires`). LDB 19 l.89 */
  retires: NonNullable<Jeu['succession']['retires']>;
  /** Ce que rend la compagnie du groupe de la partie dérivée, ceux qu'on y a abattus compris ; absent quand elle n'est
   *  pas de l'affaire. MyEdO/game#5325 */
  bande?: BandeRendue;
} & ({
  issues: IssuesDuTour;
  compagnies: Compagnie[];
  enfuis: readonly string[];
  /** Les minuteries de la partie, hors de celles du groupe rendu. MyEdO/game#6358 */
  minuteries: ScheduledEffect[];
  /** Ce que chaque camp a lu de son scénario (`introductionsDesCamps`). MyEdO/game#6358 */
  introductions?: readonly string[];
  /** Les drapeaux de la partie. MyEdO/game#6358 */
  drapeaux: Jeu['flags'];
} | { site: SiteConnu });

/** Les compagnies de l'affaire `r` : celles de ses camps, ou la compagnie en visite. */
export const compagniesDe = (r: RencontreDuTour): IdDeCompagnie[] => ('visite' in r ? [r.visite] : r.camps.flat());
export const idsDesMembres = (c: Compagnie): string[] => c.reserve.map((m) => m.heros.id);
/** Les ids de l'effectif des compagnies `ids` de `s` (`effectifDeLaCompagnie`, `party` compris pour la compagnie du
 *  groupe). MyEdO/game#5221 */
export const membresDe = (s: EtatDesCompagnies, ids: readonly IdDeCompagnie[]): ReadonlySet<string> =>
  new Set(ids.flatMap((id) => effectifDeLaCompagnie(s, id).map((h) => h.id)));

/** La rencontre de compagnies de la scène `doc` où le camp `assaillant` donne l'assaut (`EncounterDef.siege`,
 *  `EncounterDef.adversaire`). PUR. MyEdO/game#7566 */
const rencontreDAssaut = (doc: Scene, assaillant: 'groupe' | 'ennemis') => doc.encounters.find((e) => e.siege === assaillant && e.adversaire !== undefined);

type SansLeFait<R> = R extends unknown ? Omit<R, 'fait' | 'minute'> : never;
/** Deux camps ou plus qui s'affrontent à un lieu ou sur une route, que la rencontre ait eu lieu ou non. */
export type AffrontementDuTour = SansLeFait<Extract<RencontreDuTour, { camps: unknown }>>;

/** L'assaut que donne la rencontre `r` à l'enceinte de son lieu (`enceinteDuLieu`) : son plateau, le rang du camp de la place
 *  (`campDeLaPlace`), et le premier de ceux qui l'assaillent ; `undefined` : aucun, ou l'on se bat en rase campagne, ou l'on s'y rosse. PUR. MyEdO/game#7566 */
export function assautDuLieu(s: Jeu, r: AffrontementDuTour): { enceinte: string; defenseur: number; assaillant: 'groupe' | 'ennemis' } | undefined {
  if (!('lieu' in r) || r.rase || r.rixe) return undefined;
  const enceinte = enceinteDuLieu(s, placeById(s.worldMap!, r.lieu.lieu));
  const defenseur = enceinte && campDeLaPlace(s, r.camps.map((camp) => camp.map((id) => garanti(compagnieParId(s, id), id, 'compagnie de la rencontre'))), r.lieu.lieu);
  return enceinte && defenseur !== undefined ? { enceinte: enceinte.id, defenseur, assaillant: defenseur === 0 ? 'ennemis' : 'groupe' } : undefined;
}

/** Le plateau de l'affaire `r` du monde `s` : à un assaut (`assautDuLieu`), la scène de l'enceinte et la rencontre où
 *  l'assaillant la force (`rencontreDAssaut`) ; sinon sa scène (`MapPlace.scene`), avec la rencontre du réglage
 *  (`ReglageDuTour.rencontre`) pour une rencontre, seule pour une visite (MyEdO/game#7015) ; ou le combat de sa route
 *  (`MapRoute.ambush`), sa scène et sa rencontre. PUR. MyEdO/game#6082 ; MyEdO/game#7566 */
export function plateauDeLaRencontre(s: Jeu, r: RencontreDuTour): { scene: string; rencontre?: string } {
  const carte = garanti(s.worldMap, 'worldMap', 'carte de la rencontre');
  if ('lieu' in r) {
    const place = garanti(placeById(carte, r.lieu.lieu), r.lieu.lieu, 'lieu de la rencontre');
    const { scene: { id: scene } } = place;
    const assaut = 'camps' in r ? assautDuLieu(s, r) : undefined;
    if (assaut) {
      const { enceinte, assaillant } = assaut;
      const doc = garanti(sceneAuteurDuRegistre(enceinte), enceinte, 'scène de l’assaut');
      return { scene: enceinte, rencontre: garanti(rencontreDAssaut(doc, assaillant), enceinte, 'rencontre de l’assaut').id };
    }
    return 'visite' in r ? { scene } : { scene, rencontre: garanti(s.reglageDuTour, 'reglageDuTour', 'réglage du tour de la rencontre').rencontre };
  }
  const combat = garanti(carte.routes.find((x) => x.id === r.route)?.ambush, r.route, 'combat de la route de la rencontre');
  return { scene: combat.scene.id, rencontre: combat.encounter };
}

/** Ce qui distingue la rencontre `r` aux tirages d'un tour (`partieDeLaRencontre`, `scenarioDeLaRencontre`) : son lieu et les
 *  compagnies de ses camps, ou sa route et sa minute, et le nombre des camps déjà vaincus quand d'autres se la disputent encore ; rien de ce que le
 *  monde fait ailleurs. PUR. MyEdO/game#6316 ; MyEdO/game#7989 */
export const clesDeLaRencontre = (r: Extract<RencontreDuTour, { camps: unknown }>): (string | number)[] =>
  [...('lieu' in r ? [cleDuNoeud(r.lieu), ...compagniesDe(r)] : ['en-chemin', r.route, r.minute]), ...(r.vaincus ? [r.vaincus.length] : [])];

/** La partie dérivée de la première affaire en attente de `monde`, la partie d'une bande du monde
 *  (`partieDeLAffaire`) : sans détenu, ses seules compagnies de l'affaire, celle du groupe, et les équipes des repaires,
 *  que `sourdsALAppel` compte, sans position ; pour une rencontre, celle-ci entière avec le groupe engagé
 *  (`party`) quand elle est d'un camp, sinon vide, sans `party`, sans fin en cours ni nuit manquée et hors carte (MyEdO/game#5221, plan du lot B
 *  § « Rencontre du groupe (G3) ») ; pour une rencontre en chemin, ses compagnies toutes sur la route, qui en guette une comprise (`embuscadesDuTour`) ; pour une visite, la compagnie en visite devient celle du groupe, ses membres vivants
 *  le groupe engagé et ses morts sa réserve, la compagnie du groupe du monde vide et hors carte, sans site ouvert
 *  (MyEdO/game#7015) ; aucun détenu ni l'effet de son terme (MyEdO/game#7658), les réputations de ses compagnies, les possessions de leurs membres (`membresDe`), son tour réduit à cette affaire, et le tirage du
 *  flux dérivé du tour à la rencontre (`clesDeLaRencontre`), ou à la visite de sa compagnie (`fluxDerive`). PUR. */
export function partieDeLaRencontre(monde: SaveGame): SaveGame {
  const { data } = monde;
  const tour = garanti(data.tourDeCampagne, 'tourDeCampagne', 'tour de la partie du monde');
  const rencontre = garanti(tour.rencontres[0], tour.numero, 'rencontre en attente du tour');
  const ids = new Set(compagniesDe(rencontre));
  const visite = 'visite' in rencontre ? rencontre.visite : undefined;
  const groupeEngage = ids.has(data.compagnieDuGroupe);
  const effectif = visite === undefined ? [] : effectifDeLaCompagnie(data, visite);
  const compagnieDuGroupe = visite ?? data.compagnieDuGroupe;
  const compagnies = data.compagnies.flatMap((c) => {
    if (c.id === visite) return [{ ...c, reserve: c.reserve.filter((m) => m.heros.dead) }];
    return ids.has(c.id) ? ['lieu' in rencontre ? c : { ...c, position: null }] : c.id === data.compagnieDuGroupe ? [{ ...c, reserve: [], position: null }] : c.pilotage?.equipe ? [{ ...c, position: null }] : [];
  });
  const party = visite !== undefined ? effectif.filter((h) => !h.dead) : groupeEngage ? data.party : [];
  const membres = membresDe({ party, compagnies, compagnieDuGroupe }, [...ids]);
  const deLaRencontre = <T>(par: Partial<Record<IdDeCompagnie, T>>) => Object.fromEntries(Object.entries(par).filter(([id]) => ids.has(id)));
  return {
    ...monde,
    sceneLabel: nomDuLieuDe(data, rencontre),
    data: {
      ...data, party, journal: [], reperesDuJournal: [], compagnies, compagnieDuGroupe, detenus: [], reputations: deLaRencontre(data.reputations), ...(visite === undefined && !groupeEngage ? { finsTenues: {}, lastNightDay: data.lastUpkeepDay } : {}), scheduledEffects: data.scheduledEffects.filter((e) => e.detenu === undefined),
      possessions: data.possessions.filter((p) => membres.has(p.ownerId)),
      tourDeCampagne: { ...tour, ordres: deLaRencontre(tour.ordres), trajets: deLaRencontre(tour.trajets), rencontres: [rencontre] },
    },
    tirage: graineDerivee(tour.graine, tour.numero, ...('visite' in rencontre ? ['visite', rencontre.visite] : clesDeLaRencontre(rencontre))),
  };
}

/** Ce que lit le rapport d'une affaire de sa partie dérivée. */
type PartieDeLAffaire = Parameters<typeof bandeRendue>[0] & Pick<Jeu, 'tourDeCampagne' | 'journal' | 'sitesVisites' | 'worldMap' | 'tenants'>;

/** Ce que rend au monde la compagnie du groupe d'une partie dérivée (`bandeRendue`), hors ses possessions et ses détenus :
 *  les unes se jugent avec les membres du rapport, les autres sont restés au monde. PUR. */
function bandeDeLAffaire(partie: PartieDeLAffaire): BandeRendue {
  const { possessions: _possessions, detenus: _detenus, journal: _journal, reperesDuJournal: _reperes, ...bande } = bandeRendue(partie, (id) => id === partie.compagnieDuGroupe);
  return { ...bande, scheduledEffects: bande.scheduledEffects.filter((e) => e.detenu === undefined && (e.participant === undefined || estDuGroupeRendu(partie, e))) };
}

/** Ce que la partie dérivée `partie` a retenu ou sorti des siens : les détenus de l'affaire et les héros retirés. PUR. */
const gardesEtSortis = (partie: PartieDeLAffaire): Pick<RapportDeRencontre, 'detenus' | 'retires'> => ({
  detenus: partie.detenus.map((detenu) => ({ detenu, termes: partie.scheduledEffects.filter((e) => e.detenu === detenu.heros.id) })), retires: partie.succession.retires ?? {},
});
/** Les héros que rend le rapport `rapport` à la geôle. */
export const gardes = (rapport: Pick<RapportDeRencontre, 'detenus'>): Combatant[] => rapport.detenus.map((d) => d.detenu.heros);

/** Les biens que tiennent les héros de `party` et leurs gens, tels que la partie dérivée `partie` les laisse. PUR. MyEdO/game#7728 */
const biensRendus = (partie: PartieDeLAffaire, party: readonly Combatant[]): RapportDeRencontre['biens'] =>
  biensTenus(partie).filter(({ heroId }) => party.some((h) => h.id === heroId)).map(({ ref, service }) => ({ ref, marques: [...service.marques ?? []] }));
/** La minuterie `effet` est-elle au participant qui tient le groupe de `partie` ? */
const estDuGroupeRendu = (partie: PartieDeLAffaire, effet: ScheduledEffect): boolean =>
  effet.participant === participantDeLaCompagnie(partie, partie.compagnieDuGroupe);

/** Le rapport de l'affaire jouée dans la partie dérivée `partie` (`partieDeLaRencontre`) : d'une rencontre, d'issue
 *  `issue` au camp du groupe, celle de chaque camp telle que le combat l'a posée (`RencontreDuTour.issues`), sinon lue de la sienne (`issuesFaceAFace`), où elle se tient et son tour, les compagnies de ses camps, le groupe engagé quand la compagnie du groupe en
 *  est, les possessions de leurs membres (`membresDe`) et son journal (MyEdO/game#5221) ; d'une visite, sans issue, son
 *  lieu et son tour, le groupe engagé, ses possessions, son journal, et ce que son lieu garde
 *  du site (`siteConnu`) (MyEdO/game#7015). PUR. */
export function rapportDeLaRencontre(partie: PartieDeLAffaire, issue: IssuesDuTour[number]): Extract<RapportDeRencontre, { issues: unknown }>;
export function rapportDeLaRencontre(partie: PartieDeLAffaire): RapportDeRencontre;
export function rapportDeLaRencontre(partie: PartieDeLAffaire, issue?: IssuesDuTour[number]): RapportDeRencontre {
  const tour = garanti(partie.tourDeCampagne, 'tourDeCampagne', 'tour de la partie dérivée');
  const rencontre = garanti(tour.rencontres[0], tour.numero, 'rencontre de la partie dérivée');
  if (issue === undefined) {
    const { lieu } = garanti('visite' in rencontre ? rencontre : undefined, tour.numero, 'visite de la partie dérivée');
    const site = garanti(siteConnu(partie, placeById(garanti(partie.worldMap, 'worldMap', 'carte de la visite'), lieu.lieu)), lieu.lieu, 'site de la visite');
    const party = effectifDeLaCompagnie(partie, partie.compagnieDuGroupe);
    const gens = [...party, ...partie.detenus.map((d) => d.heros)];
    return {
      lieu, numero: tour.numero, site, party, ...gardesEtSortis(partie),
      possessions: partie.possessions.filter((p) => gens.some((h) => h.id === p.ownerId)), biens: biensRendus(partie, gens), journal: [...partie.journal], bande: bandeDeLAffaire(partie),
    };
  }
  const jouee = garanti('visite' in rencontre ? undefined : rencontre, tour.numero, 'rencontre de la partie dérivée');
  const ids = compagniesDe(jouee);
  const compagnies = ids.map((id) => garanti(compagnieParId(partie, id), id, 'compagnie de la rencontre'));
  const auxFers = partie.detenus.map((d) => d.heros);
  const membres = new Set([...membresDe(partie, ids), ...auxFers.map((h) => h.id)]);
  const duGroupe = ids.includes(partie.compagnieDuGroupe);
  const party = duGroupe ? [...partie.party] : [];
  return {
    ...ouDeLaRencontre(rencontre), numero: tour.numero, issues: (issue === 'impasse' ? undefined : jouee.issues) ?? issuesFaceAFace(issue, jouee.camps.length), compagnies, ...gardesEtSortis(partie), ...(duGroupe ? { bande: bandeDeLAffaire(partie) } : {}), drapeaux: partie.flags,
    minuteries: partie.scheduledEffects.filter((e) => e.detenu === undefined && (!duGroupe || (e.participant !== undefined && !estDuGroupeRendu(partie, e)))), enfuis: jouee.enfuis ?? [], introductions: jouee.introductions,
    party, possessions: partie.possessions.filter((p) => membres.has(p.ownerId)), biens: biensRendus(partie, [...party, ...auxFers]), journal: [...partie.journal],
  };
}

/** L'affaire des compagnies `compagnies` de `s`, par défaut la première en attente, se joue-t-elle en `auto` aux dés du
 *  monde : aucune n'est tenue (`tenuParUnHumain`). PUR. MyEdO/game#5221, plan du lot B § « Hôte du tour » ;
 *  MyEdO/game#7015 ; MyEdO/game#7138 */
export const rencontreAuxDesDuMonde = (s: Jeu, compagnies: readonly IdDeCompagnie[] = compagniesDe(s.tourDeCampagne!.rencontres[0])): boolean =>
  !compagnies.some((id) => tenuParUnHumain(s, id));

/** Refus d'ouvrir au monde la première affaire de la file de `s` : à une table à room (`net.roomCode`), un siège présent autre
 *  que celui du monde la tient seul (`siegesDeLaRencontre`), et la joue chez lui ; `null` sinon, une rencontre de bandes de
 *  plusieurs joueurs présents (`joueursDeLaRencontre`) comprise. PUR. MyEdO/game#5221,
 *  plan du lot B § « Siège distant (G6) » ; MyEdO/game#7015 ; MyEdO/game#6358 */
export function refusDeLaRencontreDistante(s: Jeu): RaisonDuRefus | null {
  const rencontre = garanti(s.tourDeCampagne?.rencontres[0], 'rencontres', 'rencontre en attente du tour');
  const distants = s.net.roomCode === null ? [] : siegesDeLaRencontre(s, compagniesDe(rencontre)).filter((siege) => siege !== 0);
  return distants.length && joueursDeLaRencontre(s).length < 2 ? { motif: 'siegeDistant', sieges: distants.map((siege) => nomDuSiege(s.net, siege)) } : null;
}

/** `a` et `b` désignent-ils le même endroit : le même lieu, ou la même route. */
const memeEndroit = (a: OuDeLaRencontre, b: OuDeLaRencontre): boolean =>
  'lieu' in a ? 'lieu' in b && memeLieu(a.lieu, b.lieu) : !('lieu' in b) && a.route === b.route;
/** `a` et `b` portent les mêmes ids, chacun autant de fois (multiensembles). */
const memesIds = (a: readonly string[], b: readonly string[]): boolean => {
  const [x, y] = [[...a].sort(), [...b].sort()];
  return x.length === y.length && x.every((id, i) => id === y[i]);
};
/** Les ids `rendus` sont-ils tous des ids `attendus`, chacun une fois au plus. */
const sansIntrus = (rendus: readonly string[], attendus: readonly string[]): boolean =>
  new Set(rendus).size === rendus.length && rendus.every((id) => attendus.includes(id));
/** Le rapport `rapport` rend-il en `rendus` les seuls `membres`, et tous les vivants que l'affaire n'a pas fait partir : sortis
 *  du jeu sans retour (`RapportDeRencontre.retires`), ou à gages et impayés (`reglerLesGages`). PUR. LDB 19 l.89 ; LDB 75 l.5 */
const rendTous = (rapport: RapportDeRencontre, membres: readonly Combatant[], rendus: readonly string[]): boolean =>
  sansIntrus(rendus, membres.map((h) => h.id))
  && membres.every((h) => h.dead || h.gages || rendus.includes(h.id) || [h.id, idDeRosterDuMembre(h)].some((id) => etatDuHerosRetire(rapport, id)?.sortie !== undefined));

/** Le rapport de rencontre `rapport` au groupe du monde `s` : les engagés de la bande qui tenait le groupe de la partie
 *  dérivée rentrés à leur réserve, et ceux du monde engagés, quand ce n'est pas la même. PUR. MyEdO/game#5325 */
export function auGroupeDuMonde<R extends RapportDeRencontre>(s: Jeu, rapport: R): R {
  const sienne = rapport.bande?.compagnieDuGroupe;
  if (!('issues' in rapport) || sienne === undefined || sienne === s.compagnieDuGroupe) return rapport;
  const engages = new Set(s.party.map((h) => h.id));
  const duMonde = rapport.compagnies.find((c) => c.id === s.compagnieDuGroupe)?.reserve.filter((m) => engages.has(m.heros.id)) ?? [];
  return {
    ...rapport, party: duMonde.map((m) => m.heros),
    compagnies: rapport.compagnies.map((c) => (c.id === sienne ? { ...c, reserve: [...rapport.party.map((heros) => ({ heros, lieu: null })), ...c.reserve] }
      : c.id === s.compagnieDuGroupe ? { ...c, reserve: c.reserve.filter((m) => !engages.has(m.heros.id)) } : c)),
  };
}

/** Refus de `rendreLaRencontre`, appel de l'hôte (`Partie.rendreLaRencontre`) : aucun tour déclaré, en combat, sous une
 *  fenêtre autre que l'écran du lieu qui tient la main (`surfaceTientLaMain`), aucune affaire en attente, un rapport d'un
 *  autre endroit, d'un autre tour ou d'une autre sorte (rencontre ou visite) que la première ; pour une visite, un groupe engagé rendu (`RapportDeRencontre.party`) qui porte un autre que les
 *  membres de sa compagnie au monde (MyEdO/game#7015) ; pour une rencontre, d'autres compagnies que les siennes,
 *  une compagnie dont la réserve rendue porte un autre que ses membres (un membre passé d'une compagnie à l'autre ou
 *  en double compris), un groupe engagé rendu qui porte un autre que celui du monde quand la compagnie du groupe en
 *  est, quiconque sinon ; un membre vivant qui manque sans être parti (`rendTous`) ; ou une possession d'un autre propriétaire ; `null` : le rapport est rendu. PUR. MyEdO/game#5221 */
export function refusDeRendreLaRencontre(s: Jeu, rapport: RapportDeRencontre): RaisonDuRefus | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (surfaceTientLaMain(s, 'ecranDuLieu')) return { motif: 'mainTenue' };
  const rencontre = s.tourDeCampagne!.rencontres[0];
  if (!rencontre) return { motif: 'sansRencontre' };
  if (rapport.numero !== s.tourDeCampagne!.numero || !memeEndroit(rapport, rencontre)) return { motif: 'autreRencontre' };
  const ids = compagniesDe(rencontre);
  if (rapport.bande && !ids.includes(rapport.bande.compagnieDuGroupe)) return { motif: 'autresCompagnies' };
  if ('visite' in rencontre) {
    if (!('site' in rapport)) return { motif: 'autreRencontre' };
    const rendus = [...rapport.party, ...gardes(rapport)].map((h) => h.id);
    if (!rendTous(rapport, effectifDeLaCompagnie(s, rencontre.visite), rendus)) return { motif: 'autresMembres' };
    return rapport.possessions.every((p) => rendus.includes(p.ownerId)) ? null : { motif: 'autrePossession' };
  }
  if ('site' in rapport) return { motif: 'autreRencontre' };
  if (!memesIds(rapport.compagnies.map((c) => c.id), ids)) return { motif: 'autresCompagnies' };
  if (rapport.compagnies.some((c) => !sansIntrus(idsDesMembres(c), idsDesMembres(compagnieParId(s, c.id)!)))) return { motif: 'autresMembres' };
  const party = ids.includes(s.compagnieDuGroupe) ? s.party : [];
  if (!sansIntrus(rapport.party.map((h) => h.id), party.map((h) => h.id))) return { motif: 'autresMembres' };
  const rendus = [...membresDe({ ...rapport, compagnieDuGroupe: s.compagnieDuGroupe }, ids), ...gardes(rapport).map((h) => h.id)];
  if (!rendTous(rapport, ids.flatMap((id) => effectifDeLaCompagnie(s, id)), rendus)) return { motif: 'autresMembres' };
  return rapport.possessions.every((p) => rendus.includes(p.ownerId)) ? null : { motif: 'autrePossession' };
}

/** La prise sans combat, valeur maison du tour, plan § 3.12 : chaque lieu, dans l'ordre de `worldMap.places`, dont les
 *  compagnies qui s'y tiennent pour le prendre (`preneusesAuLieu`) sont d'une seule faction, aucun combat en suspens, et
 *  que cette faction peut prendre (`aPrendre`) et qu'aucune garde ne défend (`gardeDuLieu`), passe à elle
 *  (`prendreDeForce`) ; celle à qui on l'a pris (`aPerdu`) le reprend la première, si nul ne l'y combat (`seBattent`) ; aucun des lieux `croises`, où des bandes hostiles se croisent. MyEdO/game#7014 ; MyEdO/game#7672 */
export function prendreLesLieuxSansCombat(get: Get, set: Set, croises: readonly IdDeLieu[]): void {
  for (const p of (get().worldMap?.places ?? []).filter(({ id }) => !croises.includes(id))) {
    const s = get();
    const presentes = preneusesAuLieu(s, p.id);
    const preneur = preneurDuLieu(presentes, p.id);
    if (!preneur) continue;
    const privee = 'compagnie' in preneur ? presentes.filter((c) => c.id === preneur.compagnie.id) : undefined;
    const libre = privee ? presentes.every((c) => privee.includes(c) || !seBattent(s)(privee[0], c, { lieu: p.id })) : new Set(presentes.map((c) => c.faction)).size === 1;
    if (libre && aPrendre(s, privee ? undefined : presentes[0].faction, p.id) && !gardeDuLieu(s, p.id)) prendreDeForce(get, set, { lieu: p.id }, preneur, (privee ?? presentes).map((c) => c.id));
  }
}

/** L'issue de chacun des `nombre` camps d'une rencontre, lue de celle `issue` du premier : les autres l'emportent quand il perd. PUR. */
export const issuesFaceAFace = (issue: IssuesDuTour[number], nombre = 2): IssuesDuTour =>
  [issue, ...Array.from({ length: nombre - 1 }, () => (issue === 'impasse' ? issue : issue === 'victoire' ? 'defaite' : 'victoire'))];

/** Ce que les issues d'une rencontre font de ses camps : le rang de ceux qui l'emportent et de ceux qui ont perdu. MyEdO/game#5210 */
export interface PartageDeLIssue { readonly gagnants: readonly number[]; readonly battus: readonly number[] }

/** Le partage des issues `issues` ; `null` : une impasse, personne ne l'emporte ou personne n'a perdu. PUR. */
export function partageDeLIssue(issues: IssuesDuTour): PartageDeLIssue | null {
  const rangs = (gagne: boolean) => issues.flatMap((issue, rang) => (issue !== 'impasse' && (issue === 'victoire') === gagne ? [rang] : []));
  const [gagnants, battus] = [rangs(true), rangs(false)];
  return gagnants.length && battus.length ? { gagnants, battus } : null;
}

/** Les compagnies qui l'emportent et celles qui ont perdu. */
export interface VainqueursEtVaincus { readonly vainqueurs: readonly IdDeCompagnie[]; readonly vaincus: readonly IdDeCompagnie[] }
/** Les compagnies de la rencontre `r` selon son partage `partage`. PUR. */
export const vainqueursEtVaincus = (r: Extract<RencontreDuTour, { camps: unknown }>, { gagnants, battus }: PartageDeLIssue): VainqueursEtVaincus =>
  ({ vainqueurs: gagnants.flatMap((rang) => r.camps[rang]), vaincus: battus.flatMap((rang) => r.camps[rang]) });

/** La prise du lieu `lieu` d'une rencontre par le camp `vainqueur` sur le camp `vaincu` : si son tenant est une faction
 *  du camp vaincu, ou personne, ou si sa garde (`Compagnie.garde`) est vaincue, le camp
 *  vainqueur en devient le tenant (`preneurDuLieu`, op `changerDeTenant`), fait `prise` au journal ; rien tant qu'une garde le défend encore
 *  (`gardeDuLieu`). Valeur maison du tour, plan § 3.8. */
function prendreLeLieu(get: Get, set: Set, vainqueur: readonly IdDeCompagnie[], vaincu: readonly IdDeCompagnie[], lieu: RefDeLieu): void {
  const s = get();
  const preneur = preneurDuLieu(vainqueur.map((id) => garanti(compagnieParId(s, id), id, 'compagnie victorieuse')), lieu.lieu);
  const tenant = tenantDe(s, lieu);
  const tenuParLeVaincu = tenant === null || vaincu.some((id) => {
    const { faction: f, garde } = garanti(compagnieParId(s, id), id, 'compagnie vaincue');
    return garde || (f !== undefined && memeTenant(tenant, { faction: { id: f } }));
  });
  if (preneur && tenuParLeVaincu && !gardeDuLieu(s, lieu.lieu)) prendreDeForce(get, set, lieu, preneur, vainqueur);
}

/** L'après de la rencontre de lieu `r`, que l'emportent les vainqueurs de `camps` (`null` : une impasse) : la prise du lieu (`prendreLeLieu`) ; chaque compagnie du camp
 *  vaincu qui garde un membre vivant y est vaincue (`Compagnie.vaincue`), hors de lice (`enLice`), et le quitte à
 *  son premier ordre à membre debout (`ordreDeLIA`), et chaque compagnie du camp vainqueur ne l'est plus ; une impasse ne fait rien de
 *  cela. Puis la garde du lieu, dont le pays s'en ressent (constat `bataille`), quitte la partie, et sa garnison chassée avec elle (`chasserLaGarnison`).
 *  Valeur maison du tour, plan § 3.13 étendu au lieu. MyEdO/game#6081 ; MyEdO/game#7672 */
export function apresLaRencontreDeLieu(get: Get, set: Set, r: Extract<RencontreDuTour, { camps: unknown }> & { lieu: RefDeLieu }, camps: VainqueursEtVaincus | null): void {
  if (camps) {
    prendreLeLieu(get, set, camps.vainqueurs, camps.vaincus, r.lieu);
    vaincreAuLieu(get, set, camps.vainqueurs, camps.vaincus);
  }
  const garde = [...r.camps, ...r.vaincus ?? []].flat().find((id) => compagnieParId(get(), id)?.garde);
  if (garde === undefined) return;
  constaterAuLieu(get, set, r.lieu.lieu, 'bataille');
  const captifs = camps !== null && connaitLesPrisonniers(get(), compagnieParId(get(), garde)!) && preneurDuCamp(get(), camps.vainqueurs) !== undefined;
  chasserLaGarnison(get, set, garde, r.lieu.lieu, captifs);
}

/** Chaque menace (`menaceDe`) de `vaincu` n'a plus un membre vivant. MyEdO/game#5215 */
export function acheverLesVaincus(get: Get, set: Set, vaincu: readonly IdDeCompagnie[]): void {
  const s = get();
  const vivants = vaincu.filter((id) => menaceDe(s, compagnieParId(s, id)) !== undefined).flatMap((id) => effectifDeLaCompagnie(s, id)).filter((h) => !h.dead);
  if (vivants.length) set(ecrireLePorteur(s, vivants.map((h) => h.id), (h) => {
    const mort = structuredClone(h);
    constaterDeces(mort, { genre: 'coup' }, null, [], catalogueDu(s));
    return mort;
  }));
}

/** Chaque compagnie de `vaincu` qui garde un membre vivant vaincue à son lieu (`Compagnie.vaincue`), hors de lice
 *  (`enLice`), et chaque compagnie de `vainqueur` qui ne l'est plus : l'après d'une rencontre de lieu
 *  (`apresLaRencontreDeLieu`) et d'un bras de fer ; le camp vainqueur pille le coffre de chaque vaincue (`pillerLeCoffre`). Valeur maison du tour, plan § 3.13 étendu au lieu. MyEdO/game#6081 ;
 *  MyEdO/game#7191 */
export function vaincreAuLieu(get: Get, set: Set, vainqueur: readonly IdDeCompagnie[], vaincu: readonly IdDeCompagnie[]): void {
  const vaincues = vaincu.filter((id) => aUnMembreVivant(get(), id));
  for (const id of vaincu) pillerLeCoffre(get, set, id, { bataille: vainqueur });
  set((s: Jeu) => ({
    compagnies: s.compagnies.map(({ vaincue, ...c }) => (vaincues.includes(c.id) ? { ...c, vaincue: true } : vainqueur.includes(c.id) || !vaincue ? c : { ...c, vaincue })),
  }));
}

/** L'après de la rencontre en chemin `r`, que perdent les compagnies `vaincus`, à sa minute `m` (`RencontreDuTour.minute`) : chaque trajet
 *  de ses compagnies reste à confronter depuis `m` (`aConfronterDepuis`) ; chaque trajet vaincu d'une compagnie
 *  à membre vivant rebrousse chemin (`rebrousse`), sans le bateau que le vainqueur lui a pris (`trajetSansBateau`), le voyage qu'il fait demi-tour finit (`emettreLaFinDuVoyage`) ; une bande au guet vaincue (`bandesAuGuet`) l'est à son lieu (`vaincreAuLieu`). Valeur maison du tour, plan § 3.13. */
export function apresLaRencontreEnChemin(get: Get, set: Set, r: Extract<RencontreDuTour, { camps: unknown }> & { route: IdDeRoute; minute: number }, vaincus: readonly IdDeCompagnie[]): void {
  const s = get();
  const m = r.minute;
  const { trajets } = s.tourDeCampagne!;
  const route = garanti(s.worldMap?.routes.find((x) => x.id === r.route), r.route, 'route de la rencontre');
  const apres = compagniesDe(r).flatMap((id): [IdDeCompagnie, TrajetDuTour][] => {
    const tr = trajets[id];
    if (!tr) return [];
    if (!vaincus.includes(id) || !aUnMembreVivant(s, id)) return [[id, { ...tr, aConfronterDepuis: m }]];
    const sien = tr.bateau !== undefined && bateauPerdu(s, id, tr.bateau) ? trajetSansBateau(tr, route, catalogueDu(s)) : tr;
    return [[id, rebrousse(sien, m)]];
  });
  avecLeTour(set, (tour) => ({ ...tour, trajets: { ...tour.trajets, ...Object.fromEntries(apres) } }));
  vaincreAuLieu(get, set, [], bandesAuGuet(get(), vaincus));
  for (const [id, tr] of apres) if (tr.vers !== trajets[id]!.vers) emettreLaFinDuVoyage(get, set, { compagnie: id });
}

/** La compagnie `c` est-elle celle d'assaillants d'une route (`poserLesAssaillants`) : sur pied sans tenir de lieu ? PUR. DSLF 113 */
export const estAssaillante = (c: Pick<Compagnie, 'garde' | 'position'> | undefined): boolean => !!c?.garde && !c.position;

/** Celles des compagnies `ids` d'une rencontre en chemin de `s` qui guettaient la route : sans trajet, hors des assaillants d'une route (`estAssaillante`). PUR. MyEdO/game#7467 */
const bandesAuGuet = (s: Jeu, ids: readonly IdDeCompagnie[]): IdDeCompagnie[] => ids.filter((id) => !s.tourDeCampagne!.trajets[id] && !estAssaillante(compagnieParId(s, id)));

/** L'après d'une embuscade où la rencontre en chemin sur `route` a fini, ses compagnies `camps` : la bande y est la compagnie sans
 *  trajet, hors des assaillants d'une route (`estAssaillante`). Victorieuse, elle prend la bourse de chaque compagnie vaincue
 *  (`detrousser`), et sa cargaison (`prendreLaCargaison`), sauf d'une compagnie tenue par un siège (`estTenueParUnSiege`). Valeur maison du tour. DSLF 099 l.13-21 ; MyEdO/game#7467 */
export function apresLEmbuscade(get: Get, set: Set, route: IdDeRoute, camps: VainqueursEtVaincus): void {
  const vainqueurs = bandesAuGuet(get(), camps.vainqueurs);
  const detroussees = camps.vaincus.filter((id) => !estTenueParUnSiege(get(), id));
  for (const bande of vainqueurs) for (const proie of detroussees) {
    detrousser(get, set, bande, proie, route, 0);
    prendreLaCargaison(get, set, bande, proie);
  }
}

/** La restitution, à l'issue d'une rencontre : chaque objet que détient une compagnie vaincue, morts
 *  compris (`griefsDuMonde`), et dont le grief désigne lésée la faction d'une compagnie qui l'emporte, passe
 *  (`patchDuTransfert`, qui éteint le grief) au premier membre debout (`membresDebout`) de la première compagnie de cette
 *  faction qui en a un ; sans lui, rien. Lustria 85 l.51 ; MyEdO/game#6501 */
export function restituer(get: Get, set: Set, { vainqueurs, vaincus }: VainqueursEtVaincus): void {
  const s = get();
  const receveur = (faction: Id<'faction'>) => vainqueurs.flatMap((id) => (compagnieParId(s, id)?.faction === faction ? membresDebout(s, id) : []))[0];
  const mouvements = griefsDuMonde(s).flatMap(({ objet, grief, porteur, compagnie }) => {
    const vers = compagnie !== undefined && vaincus.includes(compagnie) && grief.lese !== undefined ? receveur(grief.lese) : undefined;
    const de = vers && resolveCarrier(s, porteur);
    return de ? [{ de: porteur, vers: vers.id, lot: lotDeLObjet(de.nature === 'heros' ? de.hero.items ?? [] : de.possession.items, objet.uid) }] : [];
  });
  if (!mouvements.length) return;
  const { patch, faits } = patchDuTransfert(s, mouvements, catalogueDu(s), { libelle: t('bourse.source.restitution') });
  set(patch);
  get().ecrireAuJournal(faits);
}

/** Les artefacts (`TrappingData.artefact`) que portent encore ceux des `vaincus` restés à terre, hors des `enfuis`,
 *  passent (`patchDuTransfert`) au meneur (`meneurParmi`) de la première compagnie des `vainqueurs` qui a un membre debout,
 *  qui les porte (`seServirDe`) ; sans lui, rien. Valeur maison. MyEdO/game#5215 */
export function prendreLesArtefacts(get: Get, set: Set, { vainqueurs, vaincus }: VainqueursEtVaincus, enfuis: readonly string[]): void {
  const s = get(), cat = catalogueDu(s);
  const preneur = vainqueurs.flatMap((id) => meneurParmi(membresDebout(s, id), compagnieParId(s, id)?.lieutenants) ?? [])[0];
  const mouvements = !preneur ? [] : vaincus.flatMap((id) => {
    const saufs = new Set([...enfuis, ...membresDebout(s, id).map((h) => h.id)]);
    return effectifDeLaCompagnie(s, id).filter((h) => !saufs.has(h.id) && !auLoinEnEclaireur(s, id, h.id));
  })
    .flatMap((h) => artefactsDe(h, cat).map((i) => ({ de: h.id, vers: preneur.id, lot: lotDeLObjet(h.items ?? [], i.uid) })));
  if (!mouvements.length) return;
  const { patch, faits } = patchDuTransfert(s, mouvements, cat, { libelle: t('fenetre.butin') });
  const pris = new Set(mouvements.flatMap((m) => m.lot.map((i) => i.uid)));
  set(patch);
  set(ecrireLePorteur(get(), [preneur!.id], (h) => seServirDe(h, (h.items ?? []).filter((i) => pris.has(i.uid)), cat)));
  get().ecrireAuJournal(faits);
}
