/**
 * LE PROFIL DE CAMPAGNE d'une compagnie de l'IA (MyEdO/game#5214, design v3 D4) : ce qu'elle vise, effectif, recrues par
 * budget et plan, période et récompense, que le jeu déclare par id (`EtatDeJeu.profilsDeCompagnie`) et qu'une compagnie
 * désigne par son pilotage (`Compagnie.pilotage`) ; et le verdict qui le juge à l'ouverture de la partie.
 */
import type { ActivityDef } from '../engine/equipageDEtape';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { etatDePolitique } from '../data/schemas/defs-scenes/formes-d-etat';
import type { Sexe } from '../data/schemas/grammaire/valeurs/apparence';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDuJeu, Livre, LivreVide } from '../data/schemas/catalogue/composition';
import { versionDesDatasets } from '../data/versionDataset';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import { admetLEspece, refusDuFrancTireur } from '../engine/factions';
import { refusDuTermeDeBareme, type TermeDeBareme } from '../engine/modeleDeProgression';
import { refusDeLaFiche, refusDuBudget, type BudgetDEngagement, type FicheDeCreature } from './creation/engagement';
import { especesQuiOffrent, newDraft } from './creation/tiragesDuBrouillon';
import { carriereSousLEdition } from '../data/schemas/catalogue/carrieresAleatoires';
import type { IdDeProfil } from './designations';
import type { WorldMap } from './worldMap';
import type { Compagnie, Jeu } from './etat';
import type { ButDeCampagne } from '../engine/butsDeCampagne';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { allureRefusee } from './tourDeCampagne/ordres';
import type { PolitiqueDeFaction } from './tourDeCampagne/etat';
import type { SorteDePreparatif } from './preparatifs';

/** Une recrue de la création, sans dire ce qui la porte : sa carrière, son espèce (absente : celle que la création choisit), le plan qu'elle suit
 *  et si ce PNJ est important (absent : non), chaque id sous la base et le livre `L` du jeu (`IdDuJeu`). `out` : la
 *  variance en `L`, que TypeScript ne mesure pas à travers le type conditionnel d'`IdDuLivre`. */
export interface RecrueACarriere<out L extends Livre = LivreVide> {
  carriere: IdDuJeu<'career', L>;
  espece?: IdDuJeu<'species', L>;
  plan?: IdDuJeu<'planDeCarriere', L>;
  /** L'archétype de ce plan que la recrue fixe (`archetypesDe`) ; absent : tiré à sa naissance. MyEdO/game#5215 */
  archetype?: IdDuJeu<'planDeCarriere', L>;
  /** Le sexe, la tenue de la garde-robe et la forme de ses objets que la recrue fixe ; absents, ceux de sa faction
   *  (`withFaction`) ou de sa carrière, et la forme commune de l'objet.
   *  MyEdO/game#5215 */
  apparence?: { sex?: Sexe; tenue?: IdDuJeu<'gardeRobe', L>; apparencesObjets?: Readonly<Record<string, { id: IdDuJeu<'apparence', L> }>> };
  /** LDB 17 l.9 ; LDB 18 l.46 */
  important?: true;
}

/** Une recrue de la création que porte un budget (`BudgetDEngagement`). */
export interface RecrueAuBudget<out L extends Livre = LivreVide> extends RecrueACarriere<L> { budget: BudgetDEngagement }

/** Une recrue de la création qui entre au niveau `niveau` de sa carrière. MyEdO/game#6407 */
export interface RecrueAuNiveau<out L extends Livre = LivreVide> extends RecrueACarriere<L> { niveau: number }

/** Une recrue de la création : à son budget, ou au niveau où elle entre. */
export type RecrueDeCarriere<L extends Livre = LivreVide> = RecrueAuBudget<L> | RecrueAuNiveau<L>;

/** Une recrue de la donnée : la fiche de créature qu'elle engage (`FicheDeCreature`), sa créature sous la base et le livre
 *  `L` du jeu. MyEdO/game#5958 */
export interface RecrueDeFiche<out L extends Livre = LivreVide> {
  fiche: Omit<FicheDeCreature, 'ref'> & { ref: IdDuJeu<'creature', L> };
}

/** Une recrue visée : de la création (`RecrueDeCarriere`) ou de la donnée (`RecrueDeFiche`). `chef` : elle mène la bande,
 *  offerte à qui en fonde une (`chefsPrets`), jamais en renfort (`recruesDeRenfort`). MyEdO/game#5958 ; MyEdO/game#5215 */
export type RecrueDuProfil<L extends Livre = LivreVide> = (RecrueDeCarriere<L> | RecrueDeFiche<L>) & { chef?: true };

/** Un poste de la route qu'une compagnie pourvoit avant de marcher : son Activité, et la valeur au-dessous de laquelle nul
 *  ne le tient à son gré (`valeur`, absente : quiconque peut le tenter). MyEdO/game#5602 */
export interface PosteDuProfil { poste: ActivityDef['id']; valeur?: number }

/** La taille d'une menace (`ProfilDeCompagnie.menace`). */
export type TailleDeMenace = 1 | 2 | 3;

/** Combien d'hommes d'une bande peuvent être de `de`, un métier (`idDuMetier`) ou un archétype (`archetypesDe`) : `max`, et `parHomme` pour chaque homme
 *  `pour` qu'elle a. MyEdO/game#5215 */
export interface PlacesDuProfil { de: readonly string[]; max?: number; parHomme?: { nombre: number; pour: readonly string[] } }

/** Un profil de compagnie : la taille visée (`effectif`), les recrues dans l'ordre, la durée d'une période en minutes de
 *  jeu et la récompense d'une période, un terme du barème de l'édition. LDB 51 l.232-249 ; CRB 076 l.127-138 */
export interface ProfilDeCompagnie<out L extends Livre = LivreVide> {
  effectif: number;
  recrues: readonly RecrueDuProfil<L>[];
  periode: number;
  recompense: TermeDeBareme;
  /** Les recrues que la compagnie engage au plus à une période (`jouerLesToursDesCompagnies`) ; absent : une. MyEdO/game#5215 */
  renforts?: number;
  /** Les premières de ses recrues, dans leur ordre, que la compagnie engage à sa pose, payées de sa bourse (`engagerLEffectifDeDepart`), et dès
   *  lesquelles un franc-tireur la rejoint ; absent : toutes, sans rien débourser, un franc-tireur à son effectif. MyEdO/game#5215 */
  depart?: number;
  /** Une menace, de cette taille, la plus petite d'abord : elle se bat jusqu'au dernier, ni fuite ni sortie du combat, son lieu ne se prend qu'à l'abattre tout entière
   *  (`SituationDeBataille` `gardee`), et vaincue elle n'a plus un vivant (`acheverLesVaincus`) ; absent : une bande comme une autre. MyEdO/game#5215 */
  menace?: TailleDeMenace;
  /** La bande que ses recrues composent est libre, sous ces places : chaque métier de `recrues` s'offre tant qu'il lui en reste, sous chacun de ses
   *  archétypes, un métier sans place comptée toujours (`recruesOuvertes`, `noyau/offreDeRecrues.ts`) ; absent : ses recrues s'offrent une fois chacune. MyEdO/game#5215 */
  places?: readonly PlacesDuProfil[];
  /** Les engins de siège avec lesquels la compagnie est posée ou levée (`poserUneCompagnie`, `noyau/tourDeCampagne/levees.ts`) ;
   *  absent : aucun. MyEdO/game#7632 */
  engins?: readonly IdDuJeu<'engin', L>[];
  /** Les véhicules et les navires avec lesquels elle l'est aussi, où charger ses cargaisons ; absent : aucun. MyEdO/game#7625 */
  vehicules?: readonly IdDuJeu<'vehicle', L>[];
  /** Les soldats que la compagnie mobilise en nombre à sa pose, de la garnison de son lieu (`mobiliserLaTroupe`,
   *  `noyau/garde.ts`), à côté de ses recrues ; absent : aucun. MyEdO/game#7672 */
  troupe?: number;
  /** Les métiers qu'elle prend en plus de son effectif quand il s'en présente, un homme de chacun, sans les chercher
   *  (`metiersAccueillis`, `noyau/besoinsDeCompagnie.ts`) ; absent : aucun. MyEdO/game#7781 */
  accueille?: readonly IdDuJeu<'career', L>[];
  /** Absent : la compagnie tient à chaque tour de campagne. Les ordres que l'IA lui donne (`ordreDeLIA`,
   *  `noyau/tourDeCampagne/forces.ts`) : le poids de chacun de ses buts hors `replier`, sa portée en km, l'allure de ses marches,
   *  en heures de route par jour (absente : la base de la carte), et la fraction de son effectif de départ (`depart`), à défaut de son effectif, sous laquelle ses vivants
   *  la font se replier (`seuilDeRepli`, absente : jamais), ce qu'elle se procure avant de marcher, le plus pressant
   *  d'abord (`preparation`, absente : rien), les postes de sa route
   *  pour lesquels elle engage qui les tient (`postes`, absents : aucun), ce qu'elle garde en bourse au départ en plus de ses frais de route, en sous
   *  de cuivre (`reserve`, absente : rien), le solde, en sous de cuivre, sous lequel elle laisse un contrat (`contratMin`,
   *  absent : elle les prend tous), et le rapport de forces sous lequel elle ne chasse ni ne conquiert un lieu
   *  (`rapportMin`, absent : jamais elle ne renonce) ; `conquetesDeGuerre` : elle ne conquiert que les lieux d'une faction en guerre avec la sienne (MyEdO/game#7708). MyEdO/game#5695, MyEdO/game#5803, MyEdO/game#5956, MyEdO/game#5959,
   *  MyEdO/game#5602, MyEdO/game#7467, MyEdO/game#7566 */
  ordres?: {
    buts: Partial<Record<Exclude<ButDeCampagne, 'replier'>, number>>; portee: number; heuresParJour?: number; seuilDeRepli?: number;
    preparation?: readonly SorteDePreparatif[]; postes?: readonly PosteDuProfil[]; reserve?: number; contratMin?: number; rapportMin?: number; conquetesDeGuerre?: true;
  };
}

/** Ce que pèse chaque but d'un profil. */
export type ButsDuProfil = NonNullable<ProfilDeCompagnie['ordres']>['buts'];

/** Le choix de politique en cours de la faction de la compagnie `c` (`ReglageDuTour.politiques`) ; `undefined` : elle n'en a pas. PUR. MyEdO/game#8124 */
export function choixDePolitiqueDe(s: Pick<Jeu, 'reglageDuTour' | 'etats' | 'campaignNarratif'>, c: Pick<Compagnie, 'faction'>): PolitiqueDeFaction[number] | undefined {
  const choix = c.faction === undefined ? undefined : s.reglageDuTour?.politiques?.[c.faction];
  const etat = choix && etatDePolitique(s.campaignNarratif?.etats, c.faction!);
  return etat && choix.find(({ valeur }) => valeur === s.etats[etat.id]);
}

/** Les buts de la compagnie `c` : ceux que la politique en cours de sa faction (`ReglageDuTour.politiques`) donne à son profil, sinon
 *  ceux de ce profil ; `undefined` : elle n'en suit aucun. PUR. MyEdO/game#8011 */
export function butsDe(s: Pick<Jeu, 'profilsDeCompagnie' | 'reglageDuTour' | 'etats' | 'campaignNarratif'>, c: Pick<Compagnie, 'pilotage' | 'faction'> | undefined): ButsDuProfil | undefined {
  const profil = c?.pilotage?.profil;
  const siens = profil === undefined ? undefined : s.profilsDeCompagnie[profil]?.ordres?.buts;
  return (siens && choixDePolitiqueDe(s, c!)?.buts?.[profil!]) ?? siens;
}

/** Les profils de compagnie que le jeu déclare, par id, sous la base et son livre `L`. */
export type ProfilsDeCompagnie<L extends Livre = LivreVide> = Readonly<Record<IdDeProfil, ProfilDeCompagnie<L>>>;

/** Ce qui refuse la recrue `r` sous `cat` : sa fiche refusée (`refusDeLaFiche`) ou sa faction (`refusDuFrancTireur`) ; carrière, espèce ou plan inconnus,
 *  carrière qu'aucune espèce n'offre ou que son espèce n'offre pas sous la procédure de création du catalogue branché
 *  (`especesQuiOffrent`), jugée sans faction pour la première des siennes (`CareerData.factions`), sa carrière et celle de son plan lues sous l'édition de la partie (`carriereSousLEdition`), plan
 *  d'une autre carrière, niveau absent de sa carrière, budget refusé (`refusDuBudget`) ; pour la faction `faction` qui l'engage, son espèce ou toute
 *  espèce de sa carrière qu'elle n'admet pas (`especesQuiOffrent`) ; `null` si elle est admise. #1816 ; MyEdO/game#5215 */
function jugerLaRecrue(r: RecrueDuProfil<Livre>, cat: Catalogue, faction: Id<'faction'> | undefined): RaisonDuRefus | null {
  if ('fiche' in r) return refusDeLaFiche(r.fiche, cat) ?? (faction === undefined ? null : refusDuFrancTireur(faction, r.fiche.ref, cat));
  if (!entreeDe('careers', r.carriere, cat)) return { motif: 'carriereInconnue', id: r.carriere };
  if (r.espece !== undefined && !entreeDe('species', r.espece, cat)) return { motif: 'especeInconnue', id: r.espece };
  const carriere = carriereSousLEdition(r.carriere, cat) ?? r.carriere;
  const offrent = especesQuiOffrent({ ...newDraft(0, cat), faction: faction ?? entreeDe('careers', carriere, cat)?.factions?.[0], deLaCampagne: true }, carriere, cat);
  if (faction !== undefined && r.espece !== undefined && !admetLEspece(faction, r.espece, cat)) return { motif: 'especeRefusee', faction: { id: faction }, espece: { id: r.espece } };
  if (faction !== undefined && offrent.length === 0) return { motif: 'aucuneEspeceAdmise', faction: { id: faction }, carriere: { id: r.carriere } };
  if (r.espece === undefined && offrent.length === 0) return { motif: 'aucuneEspece', carriere: { id: r.carriere } };
  if (r.espece !== undefined && !offrent.some((e) => e.id === r.espece)) return { motif: 'especeSansCarriere', espece: { id: r.espece }, carriere: { id: r.carriere } };
  if (r.plan !== undefined) {
    const plan = entreeDe('plansDeCarriere', r.plan, cat);
    if (!plan) return { motif: 'planInconnu' };
    if (carriereSousLEdition(plan.carriere.id, cat) !== carriere) return { motif: 'planHorsCarriere', plan: { id: r.plan }, carriere: { id: r.carriere } };
  }
  const niveau = 'niveau' in r ? r.niveau : r.budget.naissance;
  if (niveau !== undefined && !levelsForCareer(carriere, cat).some((l) => l.niveau === niveau)) return { motif: 'niveauHorsCarriere', carriere: { id: r.carriere }, niveau };
  if ('niveau' in r) return null;
  const refus = refusDuBudget(r.budget);
  return refus && { motif: 'budgetDeLaRecrue', carriere: { id: r.carriere }, raison: refus };
}

/** Les refus de chaque recrue (`jugerLaRecrue`), par faction, mémoïsés par l'identité de la recrue, du catalogue et la version
 *  des datasets (`versionDesDatasets`) : la carte d'une partie rouverte est une copie neuve, le profil et le catalogue
 *  composé ne le sont pas. MyEdO/game#5982 ; MyEdO/game#5215 */
const refusDesRecrues = memoParIdentiteEtDeps<RecrueDuProfil<Livre>, Map<Id<'faction'> | undefined, RaisonDuRefus | null>>();

/** Le refus de la recrue `r` sous `cat` (`jugerLaRecrue`), engagée par une compagnie de la faction `faction` ; `null` : elle
 *  s'y engage. MyEdO/game#5215 */
export function refusDeLaRecrue(r: RecrueDuProfil<Livre>, cat: Catalogue, faction?: Id<'faction'>): RaisonDuRefus | null {
  const retenus = refusDesRecrues(r, [cat, versionDesDatasets()], () => new Map());
  const retenu = retenus.get(faction);
  if (retenu !== undefined) return retenu;
  const refus = jugerLaRecrue(r, cat, faction);
  retenus.set(faction, refus);
  return refus;
}

/** Ce qui refuse les ordres `o` d'un profil : une portée non finie ou non positive, un seuil de repli hors de [0, 1], une
 *  réserve négative ou non entière, un contrat minimal non fini ou non positif, un rapport de forces minimal hors de
 *  [0, 1], ou ses buts (`refusDesButs`) ; `null` s'ils sont admis. MyEdO/game#5956, MyEdO/game#5959 */
function refusDesOrdres(o: NonNullable<ProfilDeCompagnie<Livre>['ordres']>): RaisonDuRefus | null {
  if (!Number.isFinite(o.portee) || o.portee <= 0) return { motif: 'ordresPortee', portee: o.portee };
  const seuil = o.seuilDeRepli;
  if (seuil !== undefined && !(seuil >= 0 && seuil <= 1)) return { motif: 'ordresSeuilDeRepli', seuil };
  if (o.reserve !== undefined && !(Number.isInteger(o.reserve) && o.reserve >= 0)) return { motif: 'ordresReserve', reserve: o.reserve };
  if (o.rapportMin !== undefined && !(o.rapportMin >= 0 && o.rapportMin <= 1)) return { motif: 'ordresRapportMin', rapport: o.rapportMin };
  if (o.contratMin !== undefined && !(Number.isFinite(o.contratMin) && o.contratMin > 0)) return { motif: 'ordresContratMin', montant: o.contratMin };
  return refusDesButs(o.buts);
}

/** Ce qui refuse les buts `buts` : un poids du but `replier`, un poids négatif ou non fini ; `null` s'ils sont admis. PUR. MyEdO/game#5956 */
export function refusDesButs(buts: ButsDuProfil): RaisonDuRefus | null {
  if ('replier' in buts) return { motif: 'ordresPesentReplier' };
  const [but, poids] = Object.entries(buts).find(([, w]) => !Number.isFinite(w) || w! < 0) ?? [];
  return but === undefined ? null : { motif: 'ordresPoids', but, poids: poids! };
}

/** Ce qui refuse le profil `p` sous `cat` sur la carte `carte` : une recrue refusée (`refusDeLaRecrue`), engagée pour la faction `faction`, un effectif non
 *  entier, nul ou au-delà de ses recrues, chacune une place, une troupe non entière ou nulle, des renforts ou un départ non entiers ou nuls, une période non entière ou non positive, un terme de récompense
 *  refusé (`refusDuTermeDeBareme`), un engin, un véhicule ou un métier accueilli inconnus, des ordres refusés (`refusDesOrdres`), ou, la carte connue, une allure qu'elle refuse
 *  (`allureRefusee`) ; `null` s'il est admis. */
export function refusDuProfil(p: ProfilDeCompagnie<Livre>, cat: Catalogue, carte: WorldMap | null, faction?: Id<'faction'>): RaisonDuRefus | null {
  const allure = p.ordres?.heuresParJour;
  const enginInconnu = p.engins?.find((id) => !entreeDe('siegeEngines', id, cat));
  const metierInconnu = p.accueille?.find((id) => !entreeDe('careers', id, cat));
  const vehiculeInconnu = p.vehicules?.find((id) => !entreeDe('vehicles', id, cat));
  return p.recrues.map((r) => refusDeLaRecrue(r, cat, faction)).find((refus) => refus !== null)
    ?? (Number.isInteger(p.effectif) && p.effectif >= 1 && p.effectif <= p.recrues.length ? null : { motif: 'profilEffectif', recrues: p.recrues.length, effectif: p.effectif })
    ?? (p.troupe === undefined || (Number.isInteger(p.troupe) && p.troupe >= 1) ? null : { motif: 'profilTroupe', troupe: p.troupe })
    ?? (p.renforts === undefined || (Number.isInteger(p.renforts) && p.renforts >= 1) ? null : { motif: 'profilRenforts', renforts: p.renforts })
    ?? (p.depart === undefined || (Number.isInteger(p.depart) && p.depart >= 1 && p.depart <= p.effectif) ? null : { motif: 'profilDepart', depart: p.depart })
    ?? (Number.isInteger(p.periode) && p.periode > 0 ? null : { motif: 'profilPeriode', periode: p.periode })
    ?? (enginInconnu === undefined ? null : { motif: 'enginInconnu' as const, id: enginInconnu })
    ?? (vehiculeInconnu === undefined ? null : { motif: 'vehiculeInconnu' as const, id: vehiculeInconnu })
    ?? (metierInconnu === undefined ? null : { motif: 'carriereInconnue' as const, id: metierInconnu })
    ?? refusDuTermeDeBareme(p.recompense)
    ?? (p.ordres ? refusDesOrdres(p.ordres) : null)
    ?? (allure !== undefined && carte !== null && allureRefusee(allure, carte) ? { motif: 'ordresAllure', heures: allure } : null);
}
