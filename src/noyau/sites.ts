/**
 * LES SITES À FOUILLER — l'entrée du groupe sur un site, la visite d'une compagnie de l'IA en expédition, la rangée de la
 * table de sites (`sites.json`) du lieu que désigne son dé ou sa destination connue, les fouilles que la rangée offre (des
 * Activités, issue par `appliquerIssueActivite`), les conséquences qu'emporte la prise d'un objet (`trappings.json`,
 * `consequences`), le grief qu'il porte (`ItemInstance.grief`), d'où se dérivent les poursuites en scène du groupe, et le
 * combat contre la garde ou les poursuivants (`ActivityDef.adversaires`).
 * Chaque table et chaque Activité se lit au catalogue de la partie (`catalogueDu`).
 * Lustria 84 l.9-51 ; Lustria 85 l.23-51 ; MyEdO/game#7014, MyEdO/game#6501, MyEdO/game#7442, MyEdO/game#5274.
 */
import type { PlayerText } from '../i18n/playerText';
import { dataLabel } from '../data';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { rangeeDeSite, type RangeeDeSite } from '../data/schemas/catalogue/sites';
import type { Id } from '../data/schemas/grammaire/ref';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { activityById, specsAuTest, travelActivitySpec, travelActivitySpecs, type ActivityDef, type TravelActivitySpec } from '../engine/activities';
import { cibleAtteinte, seTenteAuSite } from '../engine/postesDEtape';
import { bourseBrass } from '../engine/bourse';
import { croissanceDuLieu } from '../engine/croissances';
import { catalogueDu } from '../engine/catalogueDu';
import type { DiceSpec } from '../engine/dice';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { estUnBien, faitsDe, type Applique } from '../engine/faits';
import { evalCondition } from '../engine/flowCore';
import { valeurSansActeur } from '../engine/formule';
import { isOutOfAction } from '../engine/conditions';
import { avisDesForces, forceAuCombat, forceDuGroupe, type AvisDeCombat } from './prevision';
import { refusHorsDEtatDAgir } from './refusDuTour';
import { entreeDeDonnee, entreeDePiste, type EntreeDuJournal, type FaitDuTour, type MainDeFouille, type RaisonDuRefus } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { maxBy } from '../engine/pick';
import { testValue } from '../engine/skills';
import { deDeLaTableTiree, findTableEntry, tableOuverte } from '../engine/tables';
import { cibleDe, estJete, type EchecSansJet, type JetPose } from '../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type GriefDeLObjet, type ItemInstance } from '../engine/types';
import { dire, t } from '../i18n';
import { garanti } from '../lib/garanti';
import { appliquerIssueActivite, voiesDeLActivite } from './activityIssue';
import { runCascadeImmediate, type TableStepDef } from './cascade';
import { testDExposition } from './corruptionFlow';
import { tenuParUnHumain } from './sieges';
import { runFlow } from './effets/effets';
import { rencontreDeLaScene } from './effets/refus';
import { cloturer, comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { jouerFlowEntier, MAIN_RENDUE } from './effets/marche';
import type { EtatDeJeu, Jeu, MemoireDeCompagnie } from './etat';
import { journalAvec, vueParLaCompagnie } from './journal';
import { memoireDeLaCompagnie } from './partDesCles';
import type { IdDeCompagnie } from './designations';
import type { CascadeStepMeta } from './pendings/etape';
import { porterSiPossible } from './affairesDesMorts';
import {
  avecLaCompagnie,
  compagnieDeLaPlace,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  estDUnJoueur,
  membresDebout,
  passifsDeLaBande,
  placeDuHeros,
  refusDuLieuOccupe,
  type VoyageursDuTrajet,
  compagnieTenante,
  refusDeLaTenue,
} from './compagnies';
import { griefsDuMonde, leseDuSite, type GriefDetenu } from './griefs';
import { rumeurSurLeSite } from './rumeurs';
import { chancesDuJet } from './soldeDuJet';
import { ecrireLesPorteurs, patchDesGriefs } from './monde/carrier';
import { touchActors } from './combatOrParty';
import { journaliser } from './combatLog';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { placeDeLAdversaire, sceneAuxAdversaires } from './bandeDeRencontre';
import { flowFromEffects } from './monde/flow';
import { sceneDuLieu } from './monde/registreDesScenes';
import type { Scene } from './monde/scene';
import type { IdDeLieu } from '../lib/idDeLieu';
import { designeLeLieu, lieuDuGroupe, regionsDe, routesDuLieu, type EtatDuLieuDuGroupe, type MapPlace } from './worldMap';
import { conditionCtxDe, partagerLeGain, trajetEnLecture } from './bourseFlow';
import { recompenserLaCompagnie } from './piloteDesCompagnies';
import type { Get, Set } from './flowTypes';
import type { GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { recapDe } from './recapLine';
import { refuserGeste } from './refusVisible';
import { rangsDeLaBande } from './lieutenants';
import { changerLeCoffre } from './coffre';
import { desGardes, rangDeLaMain, recolteDeLaMain } from './mainDeFouille';
import { deSansFenetre } from './testSansFenetre';
import { candidatsDuTest, choiceStep, composeRollLabel, groupeDUnSeul, libelleDuTeste, monoStep, openSequence, tableStep, type GroupeDuTest } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { entrepris } from './gardesDuTest';

/** Ce qu'un site garde de toute visite, celle du groupe comme celle d'une compagnie : sa rangée d'une table de sites, la piste
 *  d'une autre expédition déclarée à l'entrée (Lustria 84 l.44) et les fouilles non répétables déjà soldées. MyEdO/game#7203 */
export interface SiteConnu {
  rangee: string;
  surPiste: boolean;
  closes: string[];
  /** Les défenses dont le groupe a vaincu les adversaires au combat : ces occupants manquent à toute visite suivante.
   *  MyEdO/game#7672 */
  vaincues?: string[];
}

/** Ce qu'une visite tient du site et emporte avec elle. */
export interface VisiteDuSite {
  /** Défenses de cette visite. */
  vague?: number;
  voieLibre?: boolean;
  /** Les jours joués de la visite d'une compagnie de l'IA, bornés par la semaine du tour (`jourDeVisite`). MyEdO/game#7129 */
  jour?: number;
}

/** Le site ouvert du groupe : le lieu dont l'état est à `sitesVisites`, ou, sans destination cartographiée, le site que le scénario
 *  ouvre (`horsCarte`), dont l'état vit et meurt avec sa visite. MyEdO/game#7203 */
export type SiteOuvert = VisiteDuSite & ({ lieu: IdDeLieu; horsCarte?: never } | { horsCarte: SiteConnu; lieu?: never });

/** Le site connu d'un lieu, ou hors carte, sous les yeux de qui le visite. */
type EtatDuSite = SiteConnu & VisiteDuSite & { lieu?: IdDeLieu };

/** La catégorie Codex des rangées des tables de sites. */
const CATEGORIE_DES_RANGEES = 'rangeesDeSite';

/** L'étape à table de la table de sites `id` : ses ids ne croisent ceux d'aucune autre famille tirable. */
const tableTirable = (id: string): string => `sites/${id}`;

/** Les tables de sites de la partie, tirables ; à borne haute ouverte, leur dernière rangée prend tout dé au-delà.
 *  Lustria 84 l.11 */
const tablesDesSites = (cat: Catalogue): ReadonlyMap<string, TableStepDef> => new Map(collectionDuCatalogue('tablesDeSites', cat).map((table) => {
  const rows = tableOuverte(table.entries);
  return [tableTirable(table.id), {
    label: table.label,
    die: deDeLaTableTiree(table),
    rows: rows.map((r) => ({ min: r.min, max: r.max, id: r.id, label: r.label })),
    lines: (die: number) => [findTableEntry(rows, die).label],
    entryCategory: CATEGORIE_DES_RANGEES,
  }];
}));

type TableDeSites = EntreeDuDataset<'tablesDeSites'>;
type TableAMain = TableDeSites & Required<Pick<TableDeSites, 'main'>>;
const estAMain = (table: TableDeSites | undefined): table is TableAMain => table?.main !== undefined;

const ETAPE_DE_DECOUVERTE = 'entreeAuSite';
const ETAPE_DE_FOUILLE = 'fouilleDuSite';
const ETAPE_DU_RAMASSAGE = 'ramassage';

/** La fouille `activite` de `heros` que les dés de son butin font attendre : son issue, ce que le héros portait `avant`
 *  et la minute `depuis` laquelle il fouille ; `visite`, celle d'une compagnie de l'IA. Lustria 84 l.44-51 */
export interface FouilleAFinir {
  heros: string;
  activite: string;
  reussie: boolean;
  /** Le héros a pu fouiller (`TravelActivitySpec.refus`). */
  tentee: boolean;
  jete: boolean;
  avant: { objets: readonly string[]; laiton: number };
  depuis: number;
  visite?: VisiteDuSite;
}
/** Les genres d'étape que ce module déclare (`GenreDEtape`, `tablesPosees.ts`). */
export const GENRES_D_ETAPE = [ETAPE_DE_DECOUVERTE, ETAPE_DE_FOUILLE, ETAPE_DU_RAMASSAGE] as const;

/** Refus d'entrer sur un site : rangée hors de toute table de sites du catalogue `cat`, ou, sans rangée, table hors de ce
 *  catalogue, modificateur du dé qui n'est pas un entier positif ou nul (Lustria 84 l.11) ; `null` : le groupe entre. PUR. */
function refusDEntrerAuSite(cat: Catalogue, rangee?: string, table?: string, modificateur = 0): RaisonDuRefus | null {
  if (rangee !== undefined && !rangeeDeSite(rangee, cat)) return { motif: 'rangeeInconnue', id: rangee };
  if (rangee === undefined && !entreeDe('tablesDeSites', table, cat)) return { motif: 'tableDeSitesInconnue' };
  return Number.isInteger(modificateur) && modificateur >= 0 ? null : { motif: 'modificateurDuSite' };
}

/** Le site ne se fouille-t-il que d'office, à la suite d'une bataille ou d'un croisement (`ReglageDuTour.fouille`). PUR.
 *  MyEdO/game#5274 ; MyEdO/game#7875 */
const seFouilleDOffice = (s: Pick<Jeu, 'reglageDuTour' | 'tourDeCampagne'>): boolean => !!s.reglageDuTour?.fouille && !!s.tourDeCampagne;

/** Le modificateur que vaut au dé de sa fouille la dernière bataille de la compagnie `compagnie` au lieu `lieu` au tour `numero`
 *  (`ReglageDuTour.fouille`) : nul au vaincu, à l'impasse et au croisement. PUR. MyEdO/game#5215 */
function modificateurDeLaBataille(s: Pick<Jeu, 'reglageDuTour' | 'faitsDuTour'>, lieu: IdDeLieu, compagnie: IdDeCompagnie, numero: number): number {
  const derniere = s.faitsDuTour.flatMap(({ fait }) => {
    if (fait.genre === 'croisement') return fait.numero === numero && fait.lieu.id === lieu && fait.compagnies.some((c) => c.id === compagnie) ? [false] : [];
    if (fait.genre !== 'issue' || fait.numero !== numero || !('lieu' in fait) || fait.lieu.id !== lieu) return [];
    const rencontre = s.faitsDuTour.find(({ rang }) => rang === fait.origine)?.fait;
    const engagee = rencontre?.genre === 'rencontre' && rencontre.camps.flat().some((c) => c.id === compagnie);
    return engagee ? [!!fait.vainqueurs?.some((c) => c.id === compagnie)] : [];
  }).pop();
  return derniere ? s.reglageDuTour?.fouille?.vainqueur ?? 0 : 0;
}

/** `noeud`, les dés de ses formules à leur face haute : ce que rend une fouille à la compagnie dont un membre debout tient l'op passive `trouvaillesAuMaximum`.
 *  Le dé d'une table se jette encore. PUR. MyEdO/game#5215 */
function trouvailleAuMaximum<T>(noeud: T): T {
  if (Array.isArray(noeud)) return noeud.map(trouvailleAuMaximum) as T;
  if (typeof noeud !== 'object' || noeud === null) return noeud;
  if ('dice' in noeud) {
    const { n, sides, plus = 0 } = noeud.dice as DiceSpec & { plus?: number };
    return (n * sides + plus) as T;
  }
  return Object.fromEntries(Object.entries(noeud).map(([cle, valeur]) => [cle, trouvailleAuMaximum(valeur)])) as T;
}

/** Ce que la compagnie `compagnie` ajoute au dé de la table de sites `table` qu'elle ouvre au lieu `lieu` : ses membres debout
 *  (op passive `decalageDeSite`), et chaque modificateur de la table dont la Condition est vraie d'elle, à ce lieu ou par l'une
 *  des routes qui y mènent, régions du lieu comprises (`hasItem.duTrajet`), une fois. PUR. Salzenmund 65 l.44 ; Lustria 84 l.11 ; MyEdO/game#6500 */
function decalageDuDeDeSite(s: Jeu & CatalogueDeLaPartie, compagnie: IdDeCompagnie, table: EntreeDuDataset<'tablesDeSites'>, lieu: MapPlace | undefined): number {
  const cat = s.catalogue;
  const desMembres = passifsDeLaBande(s, compagnie, 'decalageDeSite').reduce((n, { mod }) => n + mod, 0);
  if (!table.modificateurs) return desMembres;
  const ctx = conditionCtxDe(s, compagnie), monde = garanti(ctx.monde, compagnie, 'monde de la compagnie au site');
  const parRoute = lieu && s.worldMap ? routesDuLieu(s.worldMap, lieu.id).map((r) => {
    const trajet = trajetEnLecture(s.worldMap, r.id);
    return { ...ctx, monde: { ...monde, trajet: { ...trajet, regions: [...trajet.regions, ...regionsDe(s.worldMap, { lieu: lieu.id })] } } };
  }) : [];
  return table.modificateurs.filter(({ when }) => [ctx, ...parRoute].some((c) => evalCondition(when, c, cat))).reduce((n, { mod }) => n + valeurSansActeur(mod, cat), desMembres);
}

/** La visite d'une autre compagnie attend-elle d'être jouée au lieu du groupe (`TourDeCampagne.rencontres`) : elle part du site tel
 *  qu'il est et le rend tel qu'elle le laisse. PUR. MyEdO/game#7203 */
const visiteAttendueIci = (s: Pick<Jeu, 'tourDeCampagne' | 'compagnieDuGroupe'> & EtatDuLieuDuGroupe): boolean => {
  const ici = lieuDuGroupe(s)?.id;
  return !!s.tourDeCampagne?.rencontres.some((r) => 'visite' in r && r.visite !== s.compagnieDuGroupe && r.lieu.lieu === ici);
};

/** Refus d'agir au site : le lieu qu'une autre bande joue (`refusDuLieuOccupe`) ou visite (`visiteAttendueIci`), ou une étape d'un
 *  site (`GENRES_D_ETAPE`) à jouer, dans la séquence ouverte ou parquée ; `null` : aucun. PUR. */
function refusDAgirAuSite(s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades' | 'compagnies' | 'compagnieDuGroupe' | 'tourDeCampagne'> & EtatDuLieuDuGroupe): RaisonDuRefus | null {
  if (visiteAttendueIci(s)) return { motif: 'lieuOccupe' };
  const sequences = [...(s.pendingCascade ? [s.pendingCascade] : []), ...s.suspendedCascades];
  return refusDuLieuOccupe(s, s.compagnieDuGroupe)
    ?? (sequences.some((c) => c.participants.slice(c.cursor).some((p) => GENRES_D_ETAPE.some((genre) => genre === p.kind))) ? { motif: 'fouilleEnCours' } : null);
}

/** Refus de changer le site où se tient le groupe (y entrer, le quitter) : des poursuivants, ou le refus d'y agir
 *  (`refusDAgirAuSite`) ; `null` : il change. PUR. */
const refusDeChangerDeSite = (s: Jeu): RaisonDuRefus | null => (poursuivants(s).length ? { motif: 'poursuivantsASemer' } : refusDAgirAuSite(s));

type EtatDeFouille = Pick<Jeu, 'site' | 'pendingCascade' | 'suspendedCascades' | 'party' | 'detenus' | 'battle' | 'possessions' | 'sitesVisites' | 'tourDeCampagne' | 'gameTime'> & Partial<CatalogueDeLaPartie> & EtatDuLieuDuGroupe;

/** Le site du lieu `ici`, par défaut celui du groupe (`lieuDuGroupe`) : sa rangée, connue par l'auteur (`MapPlace.site`)
 *  ou découverte au cours d'une visite antérieure du groupe ou d'une compagnie (`sitesVisites`), la table qui la tire,
 *  sa piste, ses fouilles closes et ses défenses vaincues ; `null` hors de tout site. */
export function siteIci(s: Pick<EtatDeJeu, 'sitesVisites'> & EtatDuLieuDuGroupe, ici: MapPlace | undefined = lieuDuGroupe(s)) {
  if (!ici?.site) return null;
  const visite = siteVisite(s, ici.id);
  return { lieu: ici, rangee: visite?.rangee ?? ici.site.rangee, table: ici.site.table?.id, surPiste: visite?.surPiste ?? ici.site.surPiste ?? false, closes: visite?.closes ?? [], ...(visite?.vaincues ? { vaincues: visite.vaincues } : {}) };
}

/** Le site visité du lieu `lieu` ; `undefined` : nul n'y est entré. */
const siteVisite = ({ sitesVisites }: Pick<EtatDeJeu, 'sitesVisites'>, lieu: IdDeLieu): SiteConnu | undefined =>
  (Object.prototype.hasOwnProperty.call(sitesVisites, lieu) ? sitesVisites[lieu] : undefined);

/** Ce que le lieu `ici` garde de son site (`siteIci`) ; `null` hors de tout site, ou à rangée inconnue. PUR. */
export function siteConnu(s: Pick<EtatDeJeu, 'sitesVisites'> & EtatDuLieuDuGroupe, ici: MapPlace | undefined): SiteConnu | null {
  const site = siteIci(s, ici);
  return site?.rangee === undefined ? null : connuDe({ ...site, rangee: site.rangee });
}

/** Ce que le site `etat` garde d'une visite à l'autre. */
const connuDe = ({ rangee, surPiste, closes, vaincues }: SiteConnu): SiteConnu => ({ rangee, surPiste, closes, ...(vaincues ? { vaincues } : {}) });

/** Ce que la visite du site `etat` en emporte. */
const visiteDe = ({ vague, voieLibre, jour }: VisiteDuSite): VisiteDuSite => ({ ...(vague ? { vague } : {}), ...(voieLibre ? { voieLibre } : {}), ...(jour ? { jour } : {}) });

/** Le site des `voyageurs` et sa rangée : pour le groupe, le site qu'il a ouvert (`EtatDeJeu.site`) ; pour une compagnie,
 *  le site connu de son lieu (`siteConnu`) ; `null` hors de tout site, ou à rangée inconnue. */
function rangeeEnCours(s: EtatDeFouille, voyageurs: VoyageursDuTrajet = 'groupe'): { etat: EtatDuSite; rangee: RangeeDeSite } | null {
  const etat = voyageurs === 'groupe' ? siteDuGroupe(s) : siteDeLaCompagnie(s, voyageurs.compagnie);
  return etat && { etat, rangee: garanti(rangeeDeSite(etat.rangee, catalogueDu(s)), etat.rangee, 'rangée du site en cours') };
}

function siteDuGroupe({ site, sitesVisites }: Pick<EtatDeFouille, 'site' | 'sitesVisites'>): EtatDuSite | null {
  if (!site) return null;
  return { ...(site.horsCarte ?? { ...garanti(siteVisite({ sitesVisites }, site.lieu), site.lieu, 'site ouvert du groupe'), lieu: site.lieu }), ...visiteDe(site) };
}

function siteDeLaCompagnie(s: EtatDeFouille, compagnie: IdDeCompagnie): EtatDuSite | null {
  const ici = lieuDuGroupe(s, compagnie);
  const connu = siteConnu(s, ici);
  return connu && ici ? { ...connu, lieu: ici.id } : null;
}

/** Écrit au lieu `lieu` ce que son site garde de toute visite : la seule écriture de `sitesVisites`, hors l'oubli (`sansLeSite`) et le lieu
 *  qu'une autre partie rend entier. MyEdO/game#7203 */
export const ecrireLeSite = (set: Set, lieu: IdDeLieu, site: SiteConnu): void =>
  set((s: Jeu) => ({ sitesVisites: { ...s.sitesVisites, [lieu]: connuDe(site) } }));

/** Écrit le site `etat` que visitent les `voyageurs` : ce qu'il garde à son lieu, et la visite du groupe à son site ouvert ; hors
 *  carte, l'un et l'autre au site ouvert. */
function ecrireLaVisite(set: Set, voyageurs: VoyageursDuTrajet, etat: EtatDuSite): void {
  if (etat.lieu) ecrireLeSite(set, etat.lieu, etat);
  if (voyageurs === 'groupe') set({ site: { ...visiteDe(etat), ...(etat.lieu ? { lieu: etat.lieu } : { horsCarte: connuDe(etat) }) } });
}

/** Les fouilles que la rangée `rangee` offre encore au site `etat` : ni défense ni poursuite, non closes, et de piste
 *  sur une piste déclarée seulement. Lustria 84 l.44 ; #5274 A11 */
function fouillesOffertes(etat: Pick<EtatDuSite, 'closes' | 'surPiste'>, rangee: RangeeDeSite, cat: Catalogue): ActivityDef[] {
  if (rangee.surPiste && !etat.surPiste) return [];
  return rangee.fouilles.flatMap((id) => {
    const def = activityById(id, cat);
    return def && !def.poursuite && !def.defense && !etat.closes.includes(id) ? [def] : [];
  });
}

/** Le lieu `lieu` porte-t-il un site qui offre encore une fouille : de rangée inconnue, ou dont la rangée connue
 *  (`siteIci`) en offre une (`fouillesOffertes`). Lu par le but `explorer` (`CANDIDATS`, `tourDeCampagne/`). PUR.
 *  MyEdO/game#7014 */
export function siteAFouiller(s: Pick<EtatDeJeu, 'sitesVisites'> & EtatDuLieuDuGroupe & Partial<CatalogueDeLaPartie>, lieu: MapPlace): boolean {
  const cat = catalogueDu(s);
  const ici = siteIci(s, lieu);
  if (!ici) return false;
  return ici.rangee === undefined || fouillesOffertes(ici, garanti(rangeeDeSite(ici.rangee, cat), ici.rangee, 'rangée du site'), cat).length > 0;
}

/** Les Activités que demande le site du lieu `lieu` : ses défenses et ses fouilles encore offertes ; aucune sur une rangée
 *  inconnue ou épuisée. PUR. MyEdO/game#7616 */
export function activitesDuSite(s: Pick<EtatDeJeu, 'sitesVisites'> & EtatDuLieuDuGroupe & Partial<CatalogueDeLaPartie>, lieu: MapPlace): ActivityDef[] {
  const cat = catalogueDu(s);
  const ici = siteIci(s, lieu);
  if (!ici || ici.rangee === undefined) return [];
  const rangee = garanti(rangeeDeSite(ici.rangee, cat), ici.rangee, 'rangée du site');
  const offertes = fouillesOffertes(ici, rangee, cat);
  return offertes.length ? [...gardesDeLaRangee(rangee, cat), ...offertes] : [];
}

/** Le grief `grief` se poursuit-il en scène, là où se tient le groupe : une poursuite de croissance, au lieu de ce type de
 *  croissance ; d'expédition, sur un site, sorti de celui de la prise (`parti`) ; sinon, sur le site de la prise.
 *  Lustria 85 l.27-51 */
function enScene(s: EtatDeFouille, grief: GriefDeLObjet): boolean {
  const poursuite = activityById(grief.poursuite, catalogueDu(s))?.poursuite;
  const ici = poursuite?.croissance && lieuDuGroupe(s);
  if (poursuite?.croissance) return ici !== undefined && croissanceDuLieu(ici, catalogueDu(s))?.id === poursuite.croissance.id;
  if (!s.site) return false;
  return poursuite?.expedition ? grief.parti === true : s.site.lieu === grief.site;
}

/** Les griefs que détient le groupe (`griefsDuMonde`) et que rien n'a encore répondus (`levees`). MyEdO/game#6501 */
const griefsSansReponseDuGroupe = (s: EtatDeFouille): GriefDetenu[] =>
  griefsDuMonde(s).filter((g) => g.compagnie === s.compagnieDuGroupe && !g.grief.levees);

/** Les poursuites en scène du groupe : l'activité de chaque grief sans réponse qu'il détient
 *  (`griefsSansReponseDuGroupe`) et qui se poursuit là où il se tient (`enScene`), chacune une fois ; aucune quand tous
 *  ses héros sont morts. Lustria 85 l.27-51 ; MyEdO/game#6501 */
function poursuivants(s: EtatDeFouille): ActivityDef[] {
  if (s.party.every((h) => h.dead)) return [];
  const ids = new Set(griefsSansReponseDuGroupe(s).flatMap(({ grief }) => (enScene(s, grief) ? [grief.poursuite] : [])));
  return [...ids].map((id) => garanti(activityById(id, catalogueDu(s)), id, 'activité de poursuite'));
}

/** Les défenses de la rangée `rangee`. Lustria 84 l.50 */
const gardesDeLaRangee = (rangee: RangeeDeSite, cat: Catalogue): ActivityDef[] => rangee.fouilles.flatMap((id) => {
  const def = activityById(id, cat);
  return def?.defense ? [def] : [];
});

/** Les défenses qui barrent le site `etat` : celles de sa vague, moins les vaincues (`SiteConnu.vaincues`). Plusieurs
 *  approches d'une même vague sont des alternatives. La dernière vague tient le site ensuite. */
const defenses = (etat: EtatDuSite, rangee: RangeeDeSite, cat: Catalogue): ActivityDef[] =>
  (etat.voieLibre ? [] : vagueDuSite(etat, rangee, cat).filter((d) => !etat.vaincues?.includes(d.id)));

/** Les défenses de la vague du site `etat`, vaincues comprises. */
function vagueDuSite(etat: Pick<EtatDuSite, 'vague'>, rangee: RangeeDeSite, cat: Catalogue): ActivityDef[] {
  const defs = gardesDeLaRangee(rangee, cat);
  const rangs = defs.map((d) => d.defense ?? 1);
  const vague = Math.min(...rangs.filter((n) => n >= (etat.vague ?? 1)));
  return defs.filter((d) => d.defense === (Number.isFinite(vague) ? vague : Math.max(...rangs)));
}

/** La semaine que le tour de campagne laisse au groupe sur un site est-elle passée, à compter de la minute où sa visite a
 *  commencé (`TourDeCampagne.rencontres`), sinon du début du tour : la borne de la compagnie de l'IA (`jourDeVisite`) ;
 *  jamais hors du tour. PUR. Valeur maison, `sites.json`. MyEdO/game#7024 */
function semaineDeVisitePassee(s: EtatDeFouille): boolean {
  if (!s.tourDeCampagne) return false;
  const { rencontres, debut } = s.tourDeCampagne;
  const depuis = rencontres.flatMap((r) => ('visite' in r && r.visite === s.compagnieDuGroupe ? [r.minute] : []))[0] ?? debut;
  return s.gameTime - depuis >= joursParSemaine(catalogueDu(s)) * MINUTES_PER_DAY;
}

/** Refus de la fouille `fouille` par le héros `heros` : le refus d'agir au site (`refusDAgirAuSite`), la semaine de sa visite passée
 *  (`semaineDeVisitePassee`), hors de tout site, fouille que la rangée n'offre pas, fouille de piste hors piste (Lustria 84 l.44), fouille close
 *  (#5274 A11), héros hors du groupe ou hors d'état d'agir (`refusHorsDEtatDAgir`) ; `null` : il fouille. PUR. */
export function refusDeFouillerLeSite(s: EtatDeFouille, heros: string, fouille: string): RaisonDuRefus | null {
  const poursuites = poursuivants(s);
  if (poursuites.length) {
    if (!poursuites.some((d) => d.id === fouille)) return { motif: 'poursuivantsASemer' };
  } else {
    const enCours = rangeeEnCours(s);
    if (!enCours) return { motif: 'horsSite' };
    const { etat, rangee } = enCours;
    if (etat.lieu && etat.lieu !== lieuDuGroupe(s)?.id) return { motif: 'autreSite' };
    const refus = refusDAgirAuSite(s);
    if (refus) return refus;
    const def = activityById(fouille, catalogueDu(s));
    if (!def || def.poursuite || !rangee.fouilles.some((id) => id === fouille)) return { motif: 'fouilleAbsente', rangee: dataLabel(rangee.label) };
    if (rangee.surPiste && !etat.surPiste) return { motif: 'horsPiste' };
    if (etat.closes.includes(fouille)) return { motif: 'fouilleClose' };
    if (semaineDeVisitePassee(s)) return { motif: 'semaineDeVisitePassee' };
    const gardes = defenses(etat, rangee, catalogueDu(s));
    if ((gardes.length || def.defense) && !gardes.some((d) => d.id === fouille)) return { motif: 'defensesAFranchir' };
  }
  const h = s.party.find((x) => x.id === heros);
  if (!h) return { motif: 'herosAbsentDuGroupe' };
  return refusHorsDEtatDAgir(h, catalogueDu(s)) ? { motif: 'horsDEtat', qui: nomDe(h) } : null;
}

/** Ouvre le site au groupe, sa rangée et la piste déclarée écrites à son lieu si nul ne l'y a encore visité ; l'entrée qui désigne la
 *  rangée. Lustria 84 l.9-11 */
function poserLeSite(get: Get, set: Set, rangee: string, surPiste: boolean): Applique {
  const ici = lieuDuGroupe(get());
  const lieu = ici?.site && ici.id;
  const site = (lieu && siteVisite(get(), lieu)) || { rangee, surPiste, closes: [] };
  ecrireLaVisite(set, 'groupe', { ...site, ...(lieu ? { lieu } : {}) });
  return [entreeDeDonnee({ category: CATEGORIE_DES_RANGEES, id: site.rangee })];
}

/** Chacun des objets `recus` par le héros `heros`, dont le trapping est une prise d'une activité de poursuite de la rangée
 *  `rangee`, reçoit son grief : sa puissance lésée (`leseDuSite`), la première de ces activités, le lieu du site `lieu`,
 *  la minute `depuis` et la compagnie du héros, son auteur (`compagnieDeLaPlace`). Lustria 85 l.23-51 ; MyEdO/game#6501 ;
 *  MyEdO/game#7023 */
function poserLesGriefs(get: Get, set: Set, heros: string, recus: readonly ItemInstance[], rangee: RangeeDeSite, lieu: IdDeLieu | undefined, depuis: number): void {
  const poursuites = rangee.fouilles.flatMap((id) => {
    const def = activityById(id, get().catalogue);
    return def?.poursuite ? [{ id, prises: def.poursuite.prises }] : [];
  });
  const lese = lieu === undefined ? undefined : leseDuSite(get(), lieu);
  const place = placeDuHeros(get(), heros);
  const auteur = place && compagnieDeLaPlace(get(), place);
  const griefDe = (trapping: string | undefined): GriefDeLObjet | undefined => {
    const poursuite = poursuites.find((p) => p.prises.some((objet) => objet === trapping));
    return poursuite && { ...(lese ? { lese } : {}), poursuite: poursuite.id, ...(lieu ? { site: lieu } : {}), depuis, ...(auteur === undefined ? {} : { auteur }) };
  };
  const griefs = new Map(recus.flatMap((i) => { const grief = griefDe(i.trappingId); return grief ? [[i.uid, grief] as const] : []; }));
  if (!griefs.size) return;
  set(ecrireLesPorteurs(get(), { [heros]: (items) => items.map((i) => { const grief = griefs.get(i.uid); return grief ? { ...i, grief } : i; }) }, get().catalogue));
}

/** Le site `etat` au soir du jour où l'Activité `def` de la rangée `rangee` s'est jouée, `reussie` ou non, `tentee` si
 *  le héros l'a pu, `trouvaille` faite ou non : la défense franchie libère la voie jusqu'à sa vague ; la fouille se clôt à sa trouvaille sur une rangée non
 *  répétable (#5274 A11), et dès sa tentative quand elle ne coûte aucun jour ; sur une rangée répétable, elle reprend la voie libérée, ou libre faute d'occupants, et appelle la vague suivante. Une seule
 *  transition, celle du groupe et de la compagnie en visite. Lustria 84 l.50 ; MyEdO/game#7129 */
function apresLeJour(etat: EtatDuSite, rangee: RangeeDeSite, def: ActivityDef, reussie: boolean, tentee: boolean, trouvaille: boolean, cat: Catalogue): EtatDuSite {
  if (def.defense) return reussie ? { ...etat, voieLibre: true, vague: def.defense } : etat;
  const site = { ...etat };
  if (!rangee.repetable && (trouvaille || (tentee && !def.jours))) site.closes = [...etat.closes, def.id];
  if (rangee.repetable && vagueDuSite(etat, rangee, cat).length && !defenses(etat, rangee, cat).length) {
    delete site.voieLibre;
    site.vague = (etat.vague ?? 1) + 1;
  }
  return site;
}

/** Une poursuite `def` résolue répond aux griefs sans réponse de son activité que détient le groupe (`levees`).
 *  MyEdO/game#6501 */
function repondreALaPoursuite(get: Get, set: Set, def: ActivityDef): void {
  const repondus = griefsSansReponseDuGroupe(get()).filter(({ grief }) => grief.poursuite === def.id);
  set(patchDesGriefs(get(), repondus, (g) => ({ ...g, levees: (g.levees ?? 0) + 1 }), get().catalogue));
}

/** Applique au héros l'issue de sa fouille (`appliquerIssueActivite`) et retouche ses voyageurs (`touchActors`), puis
 *  finit la fouille (`finirLaFouille`), à la chute des dés de son butin quand ils tiennent la main. Une poursuite
 *  résolue, réussie ou non, répond aux griefs (`repondreALaPoursuite`) ; son échec est payé par l'issue de l'Activité.
 *  Rend ce qu'elle a appliqué, déjà dit ou non (`dejaDites`, `cascade.ts`). Lustria 85 l.23-51 ; MyEdO/game#6501 */
function resoudreLaFouille(
  get: Get, set: Set, hero: Combatant, def: ActivityDef, spec: TravelActivitySpec,
  roll: JetPose | EchecSansJet | null,
  visite?: VisiteDuSite,
): { applique: Applique; dejaDites?: true } {
  const fouille: FouilleAFinir = {
    heros: hero.id, activite: def.id, reussie: roll?.success === true, tentee: spec.refus == null, jete: estJete(roll),
    avant: { objets: (hero.items ?? []).map((i) => i.uid), laiton: bourseBrass(hero) }, depuis: get().gameTime,
    ...(visite ? { visite } : {}),
  };
  const attendus = comptePorteursDeSuite(get());
  const compagnie = compagnieDeLaPlace(get(), garanti(placeDuHeros(get(), hero.id), hero.id, 'place du héros de la fouille'));
  const butin = passifsDeLaBande(get(), compagnie, 'trouvaillesAuMaximum').length ? trouvailleAuMaximum(def) : def;
  const { applique, result } = appliquerIssueActivite(get, set, hero, butin, spec, roll);
  if (butin.flow && result.success) jouerFlowEntier(runFlow(get, set, butin.flow, dataLabel(def.label), { heroId: hero.id, pourSaCompagnie: true }));
  set(touchActors(get()));
  if (def.poursuite) {
    repondreALaPoursuite(get, set, def);
    return { applique };
  }
  if (comptePorteursDeSuite(get()) > attendus) {
    confierLaSuite(set, [{ verbe: 'finirLaFouille', ...fouille }]);
    return { applique };
  }
  return finirLaFouille(get, set, fouille, applique);
}

/** Finit la fouille : fait passer le jour au site (`apresLeJour`, `ecrireLaVisite`), pose le grief de chaque objet reçu depuis `avant`
 *  (`poserLesGriefs`) et dit une fois chaque conséquence qu'un objet reçu déclenche (`consequences` de l'objet)
 *  (Lustria 85 l.23-51 ; #5274 A3 ; MyEdO/game#6501). Les voyageurs sont ceux du héros : le groupe,
 *  dont le site ouvert passe le jour, la défense manquée comprise ; ou sa compagnie (`compagnieDeLaPlace`), celle du groupe
 *  comprise, quand l'IA la mène en visite (`visite`), dont la défense franchie mène à
 *  une fouille (`tenterAuSite`), la défense manquée et la fouille jetée au jour suivant (`jourDeVisite`), et l'Activité
 *  sans jet (`estJete`) finit la visite (`finirLaVisite`), sa trouvaille payée (`ReglageDuTour.fouille`) (MyEdO/game#7014, MyEdO/game#7129) ; fouillé d'office
 *  (`seFouilleDOffice`), ce qui sert à la bande se met en usage (`porterSiPossible`). Rend `applique` et ce
 *  qu'elle y ajoute, déjà dit au journal avant la journée qu'elle ouvre (`dejaDites`, `cascade.ts`). */
function finirLaFouille(get: Get, set: Set, { heros, activite, reussie, tentee, jete, avant, depuis, visite }: FouilleAFinir, applique: Applique): { applique: Applique; dejaDites?: true } {
  const def = garanti(activityById(activite, get().catalogue), activite, 'Activité de fouille');
  const voyageurs: VoyageursDuTrajet = visite ? { compagnie: compagnieDeLaPlace(get(), garanti(placeDuHeros(get(), heros), heros, 'place du héros en visite')) } : 'groupe';
  const enCours = garanti(rangeeEnCours(get(), voyageurs), def.id, 'site de la fouille');
  const { rangee } = enCours;
  const etat = { ...enCours.etat, ...visite };
  const hero = garanti(placeDuHeros(get(), heros), heros, 'héros de la fouille').heros;
  const recus = (hero.items ?? []).filter((i) => !avant.objets.includes(i.uid));
  const trouvaille = recus.length > 0 || bourseBrass(hero) > avant.laiton;
  const site = apresLeJour(etat, rangee, def, reussie, tentee, trouvaille, get().catalogue);
  ecrireLaVisite(set, voyageurs, site);
  let dit = applique;
  if (!def.defense) {
    poserLesGriefs(get, set, heros, recus, rangee, etat.lieu, depuis);
    dit = [...dit, ...partagerLeGain(get, set, heros, avant.laiton)];
    const declenchees = [...new Set(recus.flatMap((i) => entreeDe('trappings', i.trappingId, get().catalogue)?.consequences ?? []))];
    dit = [...dit, ...declenchees.map((id) => entreeDeDonnee({ category: 'regles', id }))];
    if (seFouilleDOffice(get())) for (const { uid, kind } of recus) if (kind === 'misc') porterSiPossible(get(), get, heros, uid);
  }
  if (voyageurs === 'groupe') {
    if (def.defense && jete && !reussie) confierLaSuite(set, [{ verbe: 'avancerHorloge', minutes: MINUTES_PER_DAY }]);
    return { applique: dit };
  }
  journaliser(get, set, dit, 'information', { actorId: heros });
  const px = trouvaille && !def.defense ? get().reglageDuTour?.fouille?.trouvaille : undefined;
  if (px) recompenserLaCompagnie(get, set, voyageurs.compagnie, px);
  if (!jete) finirLaVisite(set, voyageurs.compagnie, site.lieu);
  else if (def.defense && reussie) tenterAuSite(get, set, voyageurs.compagnie, fouillesOffertes(site, rangee, get().catalogue), site);
  else jourDeVisite(get, set, voyageurs.compagnie, site, rangee);
  return dit.length ? { applique: dit, dejaDites: true } : { applique: dit };
}

/** Le dé `etape` d'un site : `dOffice`, à la visite d'une compagnie, il tombe sur place, tenue par un siège ou non ; sinon dans sa
 *  fenêtre. MyEdO/game#7875 */
function jouerALaVisite(get: Get, set: Set, etape: BuiltCascadeStep, title: PlayerText, dOffice: boolean): void {
  if (dOffice) runCascadeImmediate(get, set, [etape], { title, purpose: 'test', arret: 'horsOrdres' });
  else openSequence(get, set, { title, icon: etape.icon ?? 'interface/rechercher', purpose: 'test', steps: [etape] });
}

/** Qui jette le Test de l'Activité `def` d'un site pour `hero` : à une fouille, lui, soutenu par les membres debout de sa
 *  compagnie ; à une défense ou une poursuite, lui seul. LDB 12 l.187-195 ; CRB 024 l.144-146 ; MyEdO/game#8005 */
const equipeDeLaFouille = (s: EtatDeFouille, hero: Combatant, def: ActivityDef): GroupeDuTest => (def.defense || def.poursuite ? groupeDUnSeul(hero)
  : { membres: membresDebout(s, compagnieDeLaPlace(s, garanti(placeDuHeros(s, hero.id), hero.id, 'place du fouilleur'))), impose: hero });

/** La fouille `def` tentée par le héros : un Test par la porte des Tests, sinon (Activité sans Test, ou Test que le héros
 *  ne peut pas tenter) l'issue directe (`resoudreLaFouille`) ; la visite `visite` d'une compagnie de l'IA portée par
 *  l'étape (`CascadeStepMeta.visite`). Lustria 84 l.44-51 ; #5274 A12 ; MyEdO/game#7129 */
function tenterLaFouille(get: Get, set: Set, hero: Combatant, def: ActivityDef, visite?: VisiteDuSite): void {
  const cat = get().catalogue;
  const specs = travelActivitySpecs(hero, def, {}, cat);
  const jouables = specsAuTest(specs);
  if (!jouables.length) {
    const issue = resoudreLaFouille(get, set, hero, def, garanti(specs[0], def.id, 'spec de fouille'), null, visite && visiteDe(visite));
    if (!issue.dejaDites) for (const l of recapDe(issue.applique)) get().ecrireAuJournal(l.entree, hero.id);
    return;
  }
  const etape = monoStep({
    id: `${ETAPE_DE_FOUILLE}-${hero.id}-${def.id}`, kind: ETAPE_DE_FOUILLE, label: composeRollLabel(hero, def.label, {}, cat),
    groupe: equipeDeLaFouille(get(), hero, def), test: voiesDeLActivite(jouables), difficulty: DIFFICULTE_PAR_DEFAUT,
    stake: stakeRef('activite', def.id, undefined, cat),
    meta: { activityId: def.id, differeLaSuite: true, ...(visite ? { visite: visiteDe(visite) } : {}) },
  }, cat);
  if (etape) jouerALaVisite(get, set, etape, dataLabel(def.label), !!visite);
}

/** La fouille `fouille` ouverte au héros du groupe (`tenterLaFouille`), puis ses jours passent au groupe.
 *  Lustria 84 l.44-51 ; #5274 A12 */
function fouiller(get: Get, set: Set, hero: Combatant, fouille: string): void {
  const def = garanti(activityById(fouille, get().catalogue), fouille, 'Activité de fouille');
  const avant = comptePorteursDeSuite(get());
  tenterLaFouille(get, set, hero, def);
  if (def.jours) {
    cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'avancerHorloge', minutes: def.jours * MINUTES_PER_DAY }]);
  }
}

/** La table de sites `table` ouverte au dé du monde, à l'étape `id` : sa rangée tirée, au modificateur `modificateur`
 *  et à celui de la compagnie qui l'ouvre (`decalageDuDeDeSite`), s'applique sous `meta` (`TABLES.appliers`). Lustria 84 l.11 */
function ouvrirLaDecouverte(get: Get, set: Set, id: string, table: string | undefined, meta: CascadeStepMeta & { compagnie?: IdDeCompagnie }, modificateur = 0): void {
  const tiree = garanti(entreeDe('tablesDeSites', table, get().catalogue), id, 'table de sites à tirer');
  const compagnie = meta.compagnie ?? get().compagnieDuGroupe;
  const mod = modificateur + decalageDuDeDeSite(get(), compagnie, tiree, lieuDuGroupe(get(), compagnie));
  const etape = tableStep({
    id, kind: ETAPE_DE_DECOUVERTE, label: dataLabel(tiree.label), icon: 'navigation/des', worldOwner: true,
    table: { tableId: tableTirable(garanti(table, id, 'table de sites à tirer')), ...(mod ? { mod } : {}) },
    stake: stakeRef('flux', 'site-decouverte', undefined, get().catalogue),
    meta,
  });
  if (etape) jouerALaVisite(get, set, etape, dataLabel(tiree.label), meta.compagnie !== undefined);
}

/** Les dés que la compagnie `compagnie` jette pour fouiller le lieu `lieu`, à la table `table` : un par chef et lieutenant debout (`rangsDeLaBande`), plus ce que les siens savent chercher
 *  (`decalageDuDeDeSite`). PUR. MyEdO/game#5215 */
function desDeLaFouille(s: Jeu & CatalogueDeLaPartie, compagnie: IdDeCompagnie, table: TableAMain, lieu: MapPlace): { fouilleurs: string[]; dePlus: number } {
  const rang = rangsDeLaBande(s, compagnie);
  return { fouilleurs: membresDebout(s, compagnie).filter((h) => rang(h.id) !== undefined).map((h) => h.id), dePlus: decalageDuDeDeSite(s, compagnie, table, lieu) };
}

/** La compagnie `compagnie` jette sa main (`desDeLaFouille`, `modificateur` dés de plus) à la table `table` du site inconnu `ici` : la rangée qu'elle lit, et ce qu'elle
 *  ramasse, versé à son coffre. MyEdO/game#5215 */
function jeterLaMain(get: Get, set: Set, compagnie: IdDeCompagnie, ici: NonNullable<ReturnType<typeof siteIci>>, table: TableAMain, modificateur: number): { rangee: string; main: MainDeFouille } {
  const { die, entries, main } = table, cat = get().catalogue;
  const { fouilleurs, dePlus } = desDeLaFouille(get(), compagnie, table, ici.lieu), jeter = () => deSansFenetre(die);
  const des = desGardes([...fouilleurs.map((par) => ({ face: jeter(), par })), ...Array.from({ length: fouilleurs.length ? dePlus + modificateur : 0 }, () => ({ face: jeter() }))], main.max);
  const n = recolteDeLaMain(des, main, ici.lieu.site?.richesse);
  if (n) changerLeCoffre(set, compagnie, main.objet.id, n);
  return { rangee: findTableEntry(tableOuverte(entries), rangDeLaMain(des)).id, main: { des, objet: { id: main.objet.id, nom: refLabel('trappings', main.objet, undefined, cat) }, n } };
}

/** La rangée du site inconnu `ici` (`siteIci`) dont court une rumeur fausse (`rumeurSurLeSite`), sans dé : la première de sa table,
 *  et l'entrée du journal qui la dément ; `null` : le dé la dira. Valeur maison. Lustria 84 l.11 ; MyEdO/game#7128 */
function rangeeDeLaRumeurFausse(s: Jeu & CatalogueDeLaPartie, { lieu: { id: lieu }, table }: NonNullable<ReturnType<typeof siteIci>>): { rangee: string; dite: Applique } | null {
  if (!rumeurSurLeSite(s, lieu)?.fausse) return null;
  const { entries } = garanti(entreeDe('tablesDeSites', table, s.catalogue), lieu, 'table du site de la rumeur');
  return { rangee: findTableEntry(tableOuverte(entries), 1).id, dite: [entreeDePiste({ genre: 'rumeur-dementie', site: designeLeLieu(s.worldMap, lieu) })] };
}

/** La rangée `rangee` découverte à son lieu par la compagnie `compagnie` en visite, écrite (`ecrireLeSite`) et dite après
 *  `dite`, puis la visite reprise (`visiterLeSite`). MyEdO/game#7014 */
function decouvrirEnVisite(get: Get, set: Set, compagnie: IdDeCompagnie, rangee: string, surPiste: boolean, dite: Applique = [], main?: MainDeFouille): void {
  const lieu = garanti(lieuDuGroupe(get(), compagnie), compagnie, 'lieu de la compagnie en visite').id;
  ecrireLeSite(set, lieu, { rangee, surPiste, closes: [] });
  journaliser(get, set, dite, 'information', { actorId: compagnie });
  visiterLeSite(get, set, compagnie, main);
}

/** La visite de son site par la compagnie `compagnie` de l'IA, à son arrivée en expédition : sa rangée inconnue se
 *  découvre à la main de dés de la table (`jeterLaMain`) ou à son dé (`ouvrirLaDecouverte`), au modificateur de sa bataille (`modificateurDeLaBataille`), ou sans lui sous une rumeur
 *  fausse (`rangeeDeLaRumeurFausse`), qui écrit la rangée au lieu et reprend la visite (`decouvrirEnVisite`) ; sa rangée connue, dite
 *  au journal (fait `fouille`), son premier jour (`jourDeVisite`). Ni l'horloge du monde, ni le site ouvert du groupe.
 *  Lustria 84 l.9-51 ; MyEdO/game#7014 */
export function visiterLeSite(get: Get, set: Set, compagnie: IdDeCompagnie, main?: MainDeFouille): void {
  const enCours = rangeeEnCours(get(), { compagnie });
  if (!enCours) {
    const ici = garanti(siteIci(get(), lieuDuGroupe(get(), compagnie)), compagnie, 'site de la visite');
    const fausse = rangeeDeLaRumeurFausse(get(), ici);
    if (fausse) return decouvrirEnVisite(get, set, compagnie, fausse.rangee, ici.surPiste, fausse.dite);
    const { numero } = garanti(get().tourDeCampagne, compagnie, 'tour de la visite');
    const modificateur = modificateurDeLaBataille(get(), ici.lieu.id, compagnie, numero), table = entreeDe('tablesDeSites', ici.table, get().catalogue);
    if (estAMain(table)) {
      const jetee = jeterLaMain(get, set, compagnie, ici, table, modificateur);
      return decouvrirEnVisite(get, set, compagnie, jetee.rangee, ici.surPiste, [], jetee.main);
    }
    return ouvrirLaDecouverte(get, set, `${ETAPE_DE_DECOUVERTE}-${compagnie}`, ici.table, { surPiste: ici.surPiste, compagnie }, modificateur);
  }
  const { etat, rangee } = enCours;
  get().ecrireAuJournal({ sorte: 'tour', fait: {
    genre: 'fouille', numero: garanti(get().tourDeCampagne, compagnie, 'tour de la visite').numero, compagnie: designeLaCompagnie(get(), compagnie),
    lieu: designeLeLieu(get().worldMap, garanti(etat.lieu, compagnie, 'lieu du site visité')), rangee: { id: rangee.id, nom: rangee.label }, ...(main ? { main } : {}),
  } });
  jourDeVisite(get, set, compagnie, etat, rangee);
}

interface FouilleAuJournal { fait: Extract<FaitDuTour, { genre: 'fouille' }>; debut: number; fin: number }
/** Du journal `entrees`, la dernière fouille de la compagnie `compagnie`, au tour `numero` s'il est dit : son fait (`fouille`), son
 *  rang `debut` et celui du fait du tour suivant, où elle finit ; `null` : aucune. PUR. MyEdO/game#7875 */
export function fouilleAuJournal(entrees: readonly EntreeDuJournal[], compagnie: IdDeCompagnie, numero?: number): FouilleAuJournal | null {
  let trouvee: FouilleAuJournal | null = null as FouilleAuJournal | null;
  for (const [rang, e] of entrees.entries()) {
    if (e.sorte !== 'tour') continue;
    if (trouvee?.fin === entrees.length) trouvee.fin = rang;
    if (e.fait.genre === 'fouille' && e.fait.compagnie.id === compagnie && (numero ?? e.fait.numero) === e.fait.numero) trouvee = { fait: e.fait, debut: rang, fin: entrees.length };
  }
  return trouvee;
}
/** Un jour de la visite de la compagnie `compagnie` au site `etat` de la rangée `rangee`, compté (`jour`) : la défense
 *  de sa vague (`defenses`) si une fouille reste offerte, sinon une fouille offerte
 *  (`fouillesOffertes`), tentée par le meilleur membre debout (`tenterAuSite`) ; aucune fouille offerte, ou la semaine
 *  du tour jouée (`joursParSemaine`), la fin de la visite. Lustria 84 l.50 ; MyEdO/game#7014 ; MyEdO/game#7129 */
function jourDeVisite(get: Get, set: Set, compagnie: IdDeCompagnie, etat: EtatDuSite, rangee: RangeeDeSite): void {
  const jour = (etat.jour ?? 0) + 1;
  if (jour > joursParSemaine(get().catalogue)) return finirLaVisite(set, compagnie, etat.lieu);
  const cat = get().catalogue;
  const offertes = fouillesOffertes(etat, rangee, cat);
  const gardes = offertes.length ? defenses(etat, rangee, cat) : [];
  tenterAuSite(get, set, compagnie, gardes.length ? gardes : offertes, { ...etat, jour });
}

/** L'Exposition à la Corruption que la réussite de l'Activité `def` coûte à qui la joue. LDB 19 l.29 */
const expositionDe = (def: ActivityDef) => def.reussite?.find((o) => o.op === 'corruptionExposure' && o.niveau !== undefined);

/** Ce que la compagnie `compagnie` jette pour fouiller le lieu `lieu` à une main de dés : ses dés, ceux qu'elle aurait la bataille gagnée (`victoire`), l'objet qu'elle ramasse et la
 *  richesse du lieu ; `null` : sa table n'en a pas, ou il ne se fouille pas d'office. PUR. MyEdO/game#5215 */
export interface FouilleAVenir { des: number; victoire: number; objet: Id<'trapping'>; richesse: number }
export function fouilleAVenir(s: Jeu & CatalogueDeLaPartie, lieu: MapPlace, compagnie: IdDeCompagnie): FouilleAVenir | null {
  const table = seFouilleDOffice(s) ? entreeDe('tablesDeSites', lieu.site?.table?.id, s.catalogue) : undefined;
  if (!estAMain(table)) return null;
  const { main } = table, { fouilleurs, dePlus } = desDeLaFouille(s, compagnie, table, lieu);
  return { des: Math.min(main.max, fouilleurs.length + dePlus), victoire: Math.min(main.max, fouilleurs.length + dePlus + s.reglageDuTour!.fouille!.vainqueur), objet: main.objet.id, richesse: lieu.site?.richesse ?? 0 };
}

/** Les membres debout de la compagnie `compagnie` qui peuvent se risquer à l'Activité `def` (`seTenteAuSite`), le plus résistant à son Exposition d'abord, et sa `valeur` au
 *  Test `test` qu'elle lui coûte (`testDExposition`). PUR. LDB 19 l.29 ; valeur maison MyEdO/game#7875 */
function parResistance(s: Jeu & Partial<CatalogueDeLaPartie>, compagnie: IdDeCompagnie, def: ActivityDef) {
  const cat = catalogueDu(s);
  const exposition = expositionDe(def);
  const { test } = testDExposition((exposition?.op === 'corruptionExposure' && exposition.nature) || 'physique', undefined, cat);
  return membresDebout(s, compagnie).filter((hero) => seTenteAuSite(def, cibleAtteinte(hero, def, cat)))
    .map((hero) => ({ hero, test, valeur: testValue(hero, test, undefined, cat) })).sort((a, b) => b.valeur - a.valeur);
}

const LAISSER = 'laisser', UN_AUTRE = 'autre';

/** Demande au joueur de la compagnie `compagnie`, au site `etat`, qui joue l'Activité `def` qui expose à la Corruption : le plus
 *  résistant, un autre, ou personne ; `tous` : chacun, à son nom (`TABLES.appliers`). MyEdO/game#7875 */
function demanderQuiRamasse(get: Get, set: Set, compagnie: IdDeCompagnie, def: ActivityDef, etat: EtatDuSite, tous: boolean): void {
  const s = get(), cat = s.catalogue;
  const membres = parResistance(s, compagnie, def);
  const objets = def.reussite?.reduce((n, o) => n + (o.op === 'giveTrapping' && typeof o.count !== 'object' ? o.count ?? 1 : 0), 0) ?? 0;
  const plusieurs = objets > 1;
  const { desc } = garanti(rangeeDeSite(etat.rangee, cat), etat.rangee, 'rangée du site de la question');
  const lieu = designeLeLieu(s.worldMap, garanti(etat.lieu, compagnie, 'lieu du site de la question')).nom;
  const etape = choiceStep({
    id: `${ETAPE_DU_RAMASSAGE}-${compagnie}-${def.id}${tous ? '-tous' : ''}`, kind: ETAPE_DU_RAMASSAGE, actorId: membres[0].hero.id, icon: 'interface/rechercher',
    label: t('step.ramassage', { dit: desc ?? '' }),
    stake: stakeRef('activite', def.id, undefined, cat),
    options: [
      ...membres.slice(0, tous ? undefined : 1).map(({ hero, test, valeur }, k) => ({
        key: hero.id, label: t(plusieurs ? 'opt.ramassage.lesPrendre' : 'opt.ramassage.laPrendre', { nom: nomDe(hero) }),
        ...(k === 0 ? { detail: t('opt.ramassage.plusResistant') } : {}), exige: `${libelleDuTeste(test, cat)} ${valeur}`,
      })),
      ...(tous || membres.length < 2 ? [] : [{ key: UN_AUTRE, label: t('opt.ramassage.autre'), detail: t('opt.ramassage.autre.detail') }]),
      { key: LAISSER, label: t(plusieurs ? 'opt.ramassage.lesLaisser' : 'opt.ramassage.laLaisser'), detail: t('opt.ramassage.laisser.detail') },
    ],
    meta: { activityId: def.id, lieu: etat.lieu, compagnies: [compagnie], visite: visiteDe(etat), differeLaSuite: true },
  });
  if (etape) openSequence(get, set, { title: t('site.fouille.titre', { lieu }), icon: 'interface/rechercher', purpose: 'sequence', steps: [etape] });
}

/** Une des Activités `offertes` du site `etat` que la compagnie `compagnie` peut mener (`ActivityDef.when`) tentée par le membre debout de la compagnie `compagnie` à la meilleure cible,
 *  ses États comptés (`cibleAtteinte`), valeur maison du tour (`tenterLaFouille`), la visite portée par son étape ; celle qui expose à la Corruption, par le plus
 *  résistant (`parResistance`), ou par qui le joueur désigne (`demanderQuiRamasse`) ; la
 *  fin de la visite (`finirLaVisite`) quand nul ne peut s'y risquer (`seTenteAuSite`). MyEdO/game#7014, MyEdO/game#7616 */
function tenterAuSite(get: Get, set: Set, compagnie: IdDeCompagnie, offertes: readonly ActivityDef[], etat: EtatDuSite): void {
  const { catalogue } = get();
  const contexte = conditionCtxDe(get(), compagnie), defs = offertes.filter(({ when }) => !when || evalCondition(when, contexte, catalogue));
  const risquee = defs.find(expositionDe);
  const envoye = risquee && parResistance(get(), compagnie, risquee)[0];
  if (envoye) return tenuParUnHumain(get(), envoye.hero.id) ? demanderQuiRamasse(get, set, compagnie, risquee, etat, false) : tenterLaFouille(get, set, envoye.hero, risquee, etat);
  const tentatives = defs.flatMap((def) => membresDebout(get(), compagnie).flatMap((hero) => {
    const cible = cibleAtteinte(hero, def, catalogue);
    return seTenteAuSite(def, cible) ? [{ hero, def, cible }] : [];
  }));
  const meilleure = maxBy(tentatives, ({ cible }) => cible)?.item;
  if (meilleure) tenterLaFouille(get, set, meilleure.hero, meilleure.def, etat);
  else finirLaVisite(set, compagnie, etat.lieu);
}

/** Les sites visités `visites`, celui du lieu `lieu` oublié. */
export const sansLeSite = (lieu: IdDeLieu, { [lieu]: _passee, ...restent }: Jeu['sitesVisites']): Jeu['sitesVisites'] => restent;

/** La mémoire de la compagnie `compagnie`, que son joueur mène hors du groupe, sa fouille ajoutée à son journal (`fouilleAuJournal`) : son
 *  fait, et les biens que les siens y ont pris, à son point de vue (`vueParLaCompagnie`). PUR. MyEdO/game#7875 */
function avecSaFouille(s: Jeu, compagnie: IdDeCompagnie): MemoireDeCompagnie {
  const memoire = memoireDeLaCompagnie(s, compagnie);
  const fouille = fouilleAuJournal(s.journal, compagnie, s.tourDeCampagne?.numero);
  if (!fouille) return memoire;
  const siens = new Set(effectifDeLaCompagnie(s, compagnie).map((h) => h.id));
  const lignes = s.journal.slice(fouille.debut, fouille.fin).filter((e, i) => i === 0 || faitsDe([e]).some((f) => estUnBien(f) && siens.has(f.cible)));
  return { ...memoire, ...journalAvec(memoire, lignes.map(({ ailleurs: _loin, ...e }) => vueParLaCompagnie(s, e as EntreeDuJournal, compagnie)), s) };
}

/** La fin de la visite de la compagnie `compagnie` au site du lieu `lieu` : le lieu oublié quand chaque camp a sa fouille neuve
 *  (`ReglageDuTour.fouille`), et son expédition partie pour ce site visitée (`Compagnie.pilotage.expedition`), sa fouille à la mémoire de celle d'un joueur (`avecSaFouille`) ; hors scène, et au rendu de la
 *  visite jouée en scène (`rendreLaRencontre`). MyEdO/game#7014 ; MyEdO/game#7015 */
export function finirLaVisite(set: Set, compagnie: IdDeCompagnie, lieu: IdDeLieu | undefined): void {
  const ici = garanti(lieu, compagnie, 'lieu du site visité');
  set((s: Jeu) => ({
    ...(s.reglageDuTour?.fouille ? { sitesVisites: sansLeSite(ici, s.sitesVisites) } : {}),
    compagnies: avecLaCompagnie(s.compagnies, compagnie, (c) => (c.pilotage?.expedition?.site === ici ? { ...c, pilotage: { ...c.pilotage, expedition: { ...c.pilotage.expedition, visitee: true } } }
      : estDUnJoueur(c) && compagnie !== s.compagnieDuGroupe ? { ...c, memoire: avecSaFouille(s, compagnie) } : c)),
  }));
}

/** L'entrée offerte sur place, ou la sortie du site ouvert, avec le même verrou que le verbe ; aucune entrée où le site se
 *  fouille d'office (`seFouilleDOffice`). MyEdO/game#6500 ; MyEdO/game#7875 */
export function siteDuLieuEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): (GesteFermable & { nom: string }) | null {
  if (s.site) return { nom: t('site.sortir'), geste: { verbe: 'quitterLeSite', args: [] }, refus: refusDeChangerDeSite(s) };
  const site = siteIci(s);
  if (!site || seFouilleDOffice(s)) return null;
  return {
    nom: dire('site.entrer', { lieu: site.lieu.label }),
    geste: { verbe: 'entrerAuSite', args: [] },
    refus: refusDeChangerDeSite(s) ?? refusDEntrerAuSite(catalogueDu(s), site.rangee, site.table),
  };
}

/** La garde ou les poursuivants que le groupe affronte : ses poursuites en scène, sinon les défenses de la vague devant
 *  une fouille encore ouverte. Lustria 84 l.44-51, Lustria 85 l.27-51 ; MyEdO/game#7442 */
function gardeEnScene(s: EtatDeFouille): ActivityDef[] {
  const poursuites = poursuivants(s);
  if (poursuites.length) return poursuites;
  const enCours = rangeeEnCours(s);
  const cat = catalogueDu(s);
  return enCours && fouillesOffertes(enCours.etat, enCours.rangee, cat).length ? defenses(enCours.etat, enCours.rangee, cat) : [];
}

/** Le plateau de la garde ou des poursuivants : la scène du lieu où se tient le groupe (`sceneDuLieu`). MyEdO/game#7442 */
const plateauDeLaGarde = (s: Pick<Jeu, 'scene'> & EtatDuLieuDuGroupe): Scene | null | undefined => sceneDuLieu(s.scene, lieuDuGroupe(s));

/** La case de la scène où se tient un adversaire (`placeDeLAdversaire`). */
const placeDeLaGarde = (scene: Scene | null | undefined) =>
  scene?.encounters.flatMap((r) => placeDeLAdversaire(scene, r) ?? [])[0];

/** Les membres du groupe debout, qui s'engagent contre la garde. */
const engagesDuGroupe = (s: Jeu & Partial<CatalogueDeLaPartie>) => s.party.filter((h) => !isOutOfAction(h, catalogueDu(s)));

/** Refus d'affronter la garde ou les poursuivants de l'Activité `fouille` : elle ne tient pas le groupe en respect, n'a pas
 *  d'adversaires, le site pas de lieu ou la scène pas de place pour eux ; la semaine passée (`semaineDeVisitePassee`), sauf
 *  pour des poursuivants ; le refus d'agir au site (`refusDAgirAuSite`) ; aucun héros debout ; `null` : le combat
 *  s'engage. PUR. MyEdO/game#7442 */
function refusDAffronterLaGarde(s: Jeu & Partial<CatalogueDeLaPartie>, fouille: string): RaisonDuRefus | null {
  if (!gardeEnScene(s).some((d) => d.id === fouille && d.adversaires && (d.poursuite || s.site?.lieu)) || !placeDeLaGarde(plateauDeLaGarde(s))) return { motif: 'sansGarde' };
  if (!poursuivants(s).length && semaineDeVisitePassee(s)) return { motif: 'semaineDeVisitePassee' };
  return refusDAgirAuSite(s) ?? (engagesDuGroupe(s).length ? null : { motif: 'aucunCombattant' });
}

const RENCONTRE_DE_LA_GARDE = 'garde-du-site';

/** Le groupe qui fuit le combat de ses poursuivants les a semés (`repondreALaPoursuite`) ; rien d'un autre combat. LDB 15 l.94 ; MyEdO/game#7976 */
export function semerAuCombat(get: Get, set: Set): void {
  if (rencontreDeLaScene(get(), RENCONTRE_DE_LA_GARDE)) for (const def of poursuivants(get())) repondreALaPoursuite(get, set, def);
}

/** La suite de la victoire sur la garde `def` : elle est franchie, et le groupe revient à la scène `retour`. */
const victoireSurLaGarde = (retour: Pick<Scene, 'id'>, def: ActivityDef): FlowDeScene => flowFromEffects([
  { type: 'franchirLaGarde', activite: { id: def.id as Id<'activity'> } },
  { type: 'transition', scene: { id: retour.id } },
]);

/** La scène `lieu` où les adversaires de `def` tiennent leur place (`placeDeLaGarde`, `sceneAuxAdversaires`). */
const sceneDeLaGarde = (get: Get, lieu: Scene, def: ActivityDef): Scene =>
  sceneAuxAdversaires({ ...lieu, id: get().forgerUnId('scene') }, garanti(placeDeLaGarde(lieu), lieu.id, 'place de la garde'), [{ id: RENCONTRE_DE_LA_GARDE, adversaires: def.adversaires ?? [] }], get().catalogue);

export function creerActionsDesSites(get: Get, set: Set) {
  return {
    entrerAuSite: (rangee, modificateur = 0, surPiste = false, table) => {
      const ici = siteIci(get());
      if (get().site?.lieu) return void refuserGeste(get, set, { motif: 'siteDejaOuvert' });
      if (ici) {
        if ((rangee !== undefined && rangee !== ici.rangee) || (table !== undefined && table !== ici.table)) return void refuserGeste(get, set, { motif: 'autreRangee' });
        rangee = ici.rangee;
        table = ici.table;
        surPiste = ici.surPiste;
      }
      const refus = refusDeChangerDeSite(get()) ?? (ici && seFouilleDOffice(get()) ? { motif: 'siteSansBataille' } : refusDEntrerAuSite(get().catalogue, rangee, table, modificateur));
      if (refus) return void refuserGeste(get, set, refus);
      if (rangee !== undefined) {
        for (const entree of poserLeSite(get, set, rangee, surPiste)) get().ecrireAuJournal(entree);
        return;
      }
      const fausse = ici && rangeeDeLaRumeurFausse(get(), ici);
      if (fausse) {
        for (const entree of [...fausse.dite, ...poserLeSite(get, set, fausse.rangee, surPiste)]) get().ecrireAuJournal(entree);
        return;
      }
      ouvrirLaDecouverte(get, set, ETAPE_DE_DECOUVERTE, table, { surPiste }, modificateur);
    },
    quitterLeSite: () => {
      const refus = refusDeChangerDeSite(get()) ?? (get().site ? null : { motif: 'horsSite' });
      if (refus) return void refuserGeste(get, set, refus);
      const partis = griefsSansReponseDuGroupe(get()).filter(({ grief }) => !grief.parti && activityById(grief.poursuite, get().catalogue)?.poursuite?.expedition);
      set({
        site: null,
        ...patchDesGriefs(get(), partis, (g) => ({ ...g, parti: true }), get().catalogue),
      });
    },
    fouillerLeSite: (heros, fouille) => {
      const refus = refusDeFouillerLeSite(get(), heros, fouille);
      if (refus) return void refuserGeste(get, set, refus);
      fouiller(get, set, garanti(get().party.find((h) => h.id === heros), heros, 'héros qui fouille'), fouille);
    },
    affronterLaGarde: (fouille) => {
      const refus = refusDAffronterLaGarde(get(), fouille);
      if (refus) return void refuserGeste(get, set, refus);
      const def = garanti(activityById(fouille, get().catalogue), fouille, 'garde affrontée');
      const retour = garanti(plateauDeLaGarde(get()), fouille, 'scène de la garde');
      get().entrerDansLaScene(sceneDeLaGarde(get, retour, def), [RENCONTRE_DE_LA_GARDE, victoireSurLaGarde(retour, def)]);
    },
    franchirLaGarde: (fouille) => {
      const def = garanti(activityById(fouille, get().catalogue), fouille, 'garde franchie');
      if (def.poursuite) return repondreALaPoursuite(get, set, def);
      if (!def.defense) return;
      const avecElle = <E extends SiteConnu>(site: E): E => ({ ...site, vaincues: [...new Set([...site.vaincues ?? [], def.id])] });
      const enCours = rangeeEnCours(get());
      if (enCours) return ecrireLaVisite(set, 'groupe', avecElle(apresLeJour(enCours.etat, enCours.rangee, def, true, true, false, get().catalogue)));
      const ici = lieuDuGroupe(get());
      const connu = siteConnu(get(), ici);
      if (ici && connu) ecrireLeSite(set, ici.id, avecElle(connu));
    },
  } satisfies FabriqueDuNoyau;
}

/** Une fouille de la rangée en vue : son Activité, ses jours, sa répétition, sa piste, si elle est close, son geste par
 *  héros du groupe avec son refus, et le combat des membres debout du groupe (`engages`) contre ses adversaires (`refusDAffronterLaGarde`), `null` quand
 *  elle n'en oppose aucun ici. */
export interface FouilleEnVue {
  activite: string;
  nom: string;
  jours: number;
  repetable: boolean;
  surPiste: boolean;
  close: boolean;
  /** `test` : la Compétence du Test et les chances de ce héros, en pour cent ; `null` sans jet. */
  gestes: (GesteFermable & { heros: string; test: { libelle: string; chances: number } | null })[];
  /** `avis` : ce que vaut le combat, à la force des adversaires et du groupe (`avisDesForces`). */
  combat: (GesteFermable & { engages: number; adversaires: { creature: string; nom: string; nombre: number }[]; avis: AvisDeCombat }) | null;
}

/** Le site où se tient le groupe : sa rangée, les règles que ses fouilles désignent (défenses et butin, #5274 A2), la
 *  piste déclarée et les fouilles de la rangée. */
export interface SiteEnVue {
  /** `dit` : ce que le lieu donne à voir, dans les mots de sa table. */
  rangee: { id: string; nom: string; dit?: string };
  regles: string[];
  surPiste: boolean;
  fouilles: FouilleEnVue[];
  /** Suite de la victoire sur un maître que l'hôte oppose à la place de la garde ; absente lorsque la voie est libre. */
  victoire?: FlowDeScene;
}

function testDuFouilleur(s: Jeu & Partial<CatalogueDeLaPartie>, h: Combatant, def: ActivityDef): { libelle: string; chances: number } | null {
  const cat = catalogueDu(s);
  const jouables = specsAuTest(travelActivitySpecs(h, def, {}, cat));
  const propose = jouables.length ? candidatsDuTest(equipeDeLaFouille(s, h, def), voiesDeLActivite(jouables), { difficulty: DIFFICULTE_PAR_DEFAUT }, cat)?.propose : undefined;
  return propose?.teste ? { libelle: libelleDuTeste(propose.teste, cat), chances: Math.round(chancesDuJet(s, { porteur: h.id, teste: propose.teste }, cibleDe(propose)) * 100) } : null;
}

function actionEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, def: ActivityDef, rangee?: RangeeDeSite): FouilleEnVue {
  const cat = catalogueDu(s), engages = engagesDuGroupe(s);
  return {
    activite: def.id, nom: def.label, jours: def.jours ?? 0, repetable: !!rangee?.repetable, surPiste: !!rangee?.surPiste,
    close: !!siteDuGroupe(s)?.closes.includes(def.id),
    gestes: s.party.map((h) => ({ heros: h.id, test: testDuFouilleur(s, h, def), geste: { verbe: 'fouillerLeSite', args: [h.id, def.id] }, refus: refusDeLaTenue(compagnieTenante(s, h.id)) ?? refusDeFouillerLeSite(s, h.id, def.id) })),
    combat: def.adversaires && placeDeLaGarde(plateauDeLaGarde(s)) ? {
      engages: engages.length,
      adversaires: def.adversaires.map(({ id, count: nombre }) => ({ creature: id, nom: refLabel('creatures', { id }, undefined, cat), nombre })),
      avis: avisDesForces(forceDuGroupe(s), def.adversaires.reduce((n, { id, count }) => { const c = entreeDe('creatures', id, cat)?.char; return n + count * forceAuCombat(c?.B, c?.['capacite-de-combat']); }, 0)),
      geste: { verbe: 'affronterLaGarde', args: [def.id] }, refus: refusDAffronterLaGarde(s, def.id),
    } : null,
  };
}

/** Les conséquences actuellement jouables, y compris au retour dans une colonie sans site. */
export function poursuitesEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): FouilleEnVue[] {
  return poursuivants(s).map((def) => actionEnVue(s, def));
}

/** Le site où se tient le groupe (`EtatDeJeu.site`) ; `null` hors de tout site. PUR. */
export function siteEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): SiteEnVue | null {
  const enCours = rangeeEnCours(s);
  if (!enCours) return null;
  const { etat, rangee } = enCours;
  const defs = rangee.fouilles.map((id) => garanti(activityById(id, catalogueDu(s)), id, 'Activité de fouille'));
  const fouilles = defs.filter((d) => !d.poursuite && !d.defense);
  const gardes = fouilles.some((d) => !etat.closes.includes(d.id)) ? defenses(etat, rangee, catalogueDu(s)) : [];
  const plateau = plateauDeLaGarde(s);
  return {
    rangee: { id: rangee.id, nom: rangee.label, ...(rangee.desc === undefined ? {} : { dit: rangee.desc }) },
    regles: [...new Set(defs.flatMap((d) => (d.rule ? [d.rule.id] : [])))],
    surPiste: etat.surPiste,
    ...(gardes.length && etat.lieu && plateau && !poursuivants(s).length ? {
      victoire: victoireSurLaGarde(plateau, gardes[0]),
    } : {}),
    fouilles: [...gardes, ...fouilles].map((def) => actionEnVue(s, def, rangee)),
  };
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Lustria 84 l.11 ; la découverte d'une compagnie en visite (`visiterLeSite`, `meta.compagnie`) écrit sa rangée à
     *  son lieu (`sitesVisites`) et reprend la visite, la rangée dite avant elle (`dejaDites`). MyEdO/game#7014 */
    [ETAPE_DE_DECOUVERTE]: (get, set, step) => {
      const rangee = step.table?.result?.id;
      if (!rangee) return;
      const surPiste = step.meta?.surPiste === true;
      const compagnie = step.meta?.compagnie;
      if (typeof compagnie !== 'string') return { applique: poserLeSite(get, set, rangee, surPiste) };
      decouvrirEnVisite(get, set, compagnie, rangee, surPiste);
      return { applique: [] };
    },
    /** Lustria 84 l.44-51 */
    [ETAPE_DE_FOUILLE]: entrepris((get, set, step, hero) => {
      if (!step.result || !hero) return;
      const def = typeof step.meta?.activityId === 'string' ? activityById(step.meta.activityId, get().catalogue) : undefined;
      const spec = def ? travelActivitySpec(hero, def, { teste: step.teste }, get().catalogue) : null;
      if (!def || !spec) return;
      return resoudreLaFouille(get, set, hero, def, spec, step.result, step.meta?.visite);
    }),
    /** Qui joue l'Activité que la question désigne, ou la fouille close sans elle, et le jour suivant de la visite. MyEdO/game#7875 */
    [ETAPE_DU_RAMASSAGE]: (get, set, step) => {
      const compagnie = garanti(step.meta?.compagnies, step.id, 'compagnie de la question')[0];
      const def = garanti(activityById(garanti(step.meta?.activityId as string | undefined, step.id, 'Activité de la question'), get().catalogue), step.id, 'Activité de la question');
      const enCours = garanti(rangeeEnCours(get(), { compagnie }), step.id, 'site de la question');
      const etat = { ...enCours.etat, ...step.meta?.visite };
      const avant = comptePorteursDeSuite(get());
      if (step.chosen === UN_AUTRE) demanderQuiRamasse(get, set, compagnie, def, etat, true);
      else if (step.chosen === LAISSER) {
        const laisse = { ...etat, closes: [...etat.closes, def.id] };
        ecrireLaVisite(set, { compagnie }, laisse);
        jourDeVisite(get, set, compagnie, laisse, enCours.rangee);
      } else tenterLaFouille(get, set, garanti(membresDebout(get(), compagnie).find((h) => h.id === step.chosen), step.id, 'membre qui ramasse'), def, etat);
      const suite = step.meta?.apresSuite ?? [];
      if (!suite.length || comptePorteursDeSuite(get()) <= avant) return undefined;
      confierLaSuite(set, suite);
      return { applique: [], suite: [] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    finirLaFouille: (get, set, { verbe: _verbe, ...fouille }) => {
      const issue = finirLaFouille(get, set, fouille, []);
      if (!issue.dejaDites) journaliser(get, set, issue.applique, 'information', { actorId: fouille.heros });
    },
  },
  famillesTirables: [tablesDesSites],
} satisfies FragmentDeTables;
