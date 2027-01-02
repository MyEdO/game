/** La partie distincte d'un groupe sur la carte initiale d'une campagne : son groupe qui se fonde, puis son tour. */
import {
  chefDeBande,
  coeurDeLaPartie,
  rangsDeLaBande,
  compagnieParId,
  creationDuSiege,
  effectifDeLaCompagnie,
  apercuDeLEngagement,
  engagementDeLaRecrue,
  actorStatus,
  admisParLOrigine,
  careerLabelFor,
  departVers,
  entreeDe,
  fabriqueLocale,
  ficheDuPorteur,
  EMPTY_FLOW,
  flowFromEffects,
  dayIndex,
  fxDuLieu,
  hashSeed,
  intentionDAffectationAuPatron,
  libelleDuStatut,
  lieuDuGroupe,
  membresDeLaCompagnieDuGroupe,
  metierDeLaRecrue,
  meteoDuLieu,
  MINUTES_PER_DAY,
  PARTICIPANT_LOCAL,
  partieEnCours,
  refusDeLancer,
  refusDePrendreLOffre,
  refusDeRecruter,
  refusDuRepos,
  type Catalogue,
  type Coeur,
  type Combatant,
  type FxDuLieu,
  type HerosEngage,
  acquisDe,
  type HommePrete,
  type Livre,
  type RecrueDuProfil,
  type Jeu as Partie,
  type SaveGame,
  partieDeLAffaire,
  type MeteoDuLieu,
  fenetreDuJeu,
  gesteDeResoudreLeTour,
  joueursDeLaRencontre,
  rencontreAuxDesDuMonde,
  ordresDuSiege,
  secoursDu,
  siegeDe,
  siegesDeLaRencontre,
  compagniesDe,
  refusDeLaRencontreDistante,
  tourADerouler,
  prendLeTour,
  surfaceDesEtapes,
  stepInteraction,
  employeurDuGroupe,
  humanizeRefus,
  groupeSansBande,
  siegeDuParticipant,
  termeDUneBande,
  VERBE_DE_SORTIE,
  VERBE_DE_VALIDATION,
  type FenetreDuJeu,
  type Intention,
  hebergementsDuLieu,
  originesDuGroupe,
  optionsDuMembre,
  horsDesRangs,
  type CreatorDraft,
  AXES_DU_CIEL,
  libelleDuCiel,
} from '../noyau/index';
import type { IdDeLieu } from '../lib/idDeLieu';
import { metierDe } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { bouton, type Jeu, type PanneauDeLHote } from './elements';
import { chefPretALaTete, comptesDeLaFondation, zonesDeLaFondation, type ZonesDeLaFondation } from './fondation';
import { jouerLAppel } from './geste';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import {
  jouerLeJeu,
  jouerLeResultat,
  lignesSuivantes,
  refusDesResultats,
  resultatParReprise,
  type CoupJoue,
  type PartieDeLHote,
} from './jouerLeJeu';
import {
  accroche,
  apresLeChoix,
  brouillonAuxChoix,
  choixDuPersonnage,
  individuDeLEspece,
  leverLeHeros,
  type ChoixDuPersonnage,
  type HerosPret,
} from './herosPrets';
import { regle, type Composition } from '../data/schemas/catalogue/catalogue';
import type { PartieAuGroupe } from './partie';
import type { OffreDuRepaire, PartieDeCampagne } from './partieDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus, enjeuDuTest, type IssueDeRencontre, type RencontreClose } from './rencontre';
import { mettreAJourLeRoster, type RosterDuJeu } from './roster';
import { aDesDesNeufs, sauvegardable } from './sauvegardes';
import { departEnScene } from './enScene';
import { redigerLEntree } from './journal';
import { projeter } from './projection';
import { PROJECTION_SANS_BORNE } from './formesDeLaProjection';
import { NOM_DE_VERBE } from './verbes.generated';
import type { BataillesEnFond, TravailCede } from './bataillesEnFond';
import { affaireEnAttente, bataillesAuLoin, jouerAuLoin, ouvrirLaRencontre, remettreLeRapport, rendreLeRapport } from './tour';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

interface AffaireDerivee { derivee: PartieDeLHote; recus: CoupJoue['resultats'] }
/** Une rencontre du tour ouverte dans sa partie dérivée, et les sièges présents qui s'y battent (`joueurs`) ; `rejouer` la ferme sans la
 *  rendre au monde et la rouvre à d'autres dés. MyEdO/game#6358 ; MyEdO/game#8041 */
export interface RencontreOuverte extends AffaireDerivee { visite: null; joueurs: readonly number[]; rendre(issue: IssueDeRencontre['issue'], panneau: PanneauDeLHote): CoupJoue; rejouer(): RencontreOuverte }
/** La visite du site `visite` dans sa partie dérivée ; `reprendre` la ferme et la rouvre de la sauvegarde `save`. MyEdO/game#7024 ;
 *  MyEdO/game#8041 */
export interface VisiteOuverte extends AffaireDerivee { visite: IdDeLieu; rendre(panneau: PanneauDeLHote): CoupJoue; reprendre(save: SaveGame): VisiteOuverte }
/** Une affaire du tour ouverte, et les résultats de son ouverture. */
export type AffaireOuverte = RencontreOuverte | VisiteOuverte;

/** Un début de la campagne : son récit, à qui il est réservé (`null` : à chacun), les héros prêts qui peuvent le vivre, et la
 *  scène du lieu où il commence. MyEdO/game#7883 */
export interface OrigineAChoisir { id: string; titre: string; sousTitre: string; desc: string; reserve: string | null; prets: readonly string[]; scene: string }

/** Un personnage devant l'origine choisie : ce qui la lui ferme, et ce qu'il y change (`selonLui`). MyEdO/game#7883 */
export interface PersonnageDevantLOrigine { refus: string | null; selonLui: string | null }

/** Les étapes d'une route dont le tirage se lit sans arrêter le groupe, un dé nu excepté : le temps qu'il y fait. */
const LUES_EN_CHEMIN: ReadonlySet<string> = new Set(['etape-meteo']);

/** La fenêtre qui tient la main sur la route demande-t-elle le joueur : un choix, une rencontre ou un coup à lire ? Un Test s'y joue
 *  sans lui. PUR. MyEdO/game#7827 ; MyEdO/game#7967 */
function decisionEnRoute(s: Partie): boolean {
  const f = fenetreDuJeu(s);
  if (!f || s.battle || f.cle !== 'cascade') return true;
  const { etape } = f;
  if (!etape || enjeuDuTest(s, etape)) return false;
  const interaction = stepInteraction(etape);
  return !etape.de && !LUES_EN_CHEMIN.has(etape.kind) && (interaction === 'choix' || interaction === 'quantite' || interaction === 'affichage');
}

/** La fenêtre qui tient la main laisse-t-elle dépenser un point : de Chance sur un Test (`enjeuDuTest`), de Détermination contre un État ?
 *  PUR. MyEdO/game#7827 */
function pointADepenser(s: Partie): boolean {
  const etape = fenetreDuJeu(s)?.etape;
  return !!etape && (enjeuDuTest(s, etape) === 'aDecider'
    || fenetreADessiner(s)!.gestes.some((g) => g.verbe === NOM_DE_VERBE.depenserLaDetermination && g.ouvert && !g.raison));
}

/** La fenêtre qui tient la main sur `s` n'a-t-elle rien à dire ? MyEdO/game#7875 */
const estMuette = (s: Partie, cat: Catalogue = catalogueDuProcessus()): boolean => !zonesDeLEcran(s, projeter(s, 0, 0, PROJECTION_SANS_BORNE), fenetreADessiner(s), null, null, [], cat)['fenetre.corps'].length;

/** La fenêtre qui tient la main dans un lieu ne demande-t-elle rien au joueur : des dés nus, un bilan qui ne dit rien
 *  (`estMuette`), ou ce qu'on vient de lui remettre, que son sac reçoit ? Hors d'une conversation et d'un site qu'il fouille, un jeu qui jette d'office les dés du
 *  monde (`ReglageDuTour.desDuMondeDOffice`) y joue aussi les Tests où aucun point ne se dépense (`pointADepenser`). PUR. MyEdO/game#7827 ; MyEdO/game#7875 */
function sansDecisionDansUnLieu(s: Partie, cat: Catalogue = catalogueDuProcessus()): boolean {
  const f = fenetreDuJeu(s);
  if (s.battle) return false;
  if (s.reglageDuTour?.desDuMondeDOffice && !s.dialogue && !s.site && !decisionEnRoute(s) && !pointADepenser(s)) return true;
  return f?.cle === 'butin' || (f?.cle === 'cascade' && (f.etape ? !!f.etape.de : estMuette(s, cat)));
}

/** Le groupe à la table `o` : le nom du lieu où il se tient (`ici`, absent en route), et la compagnie qui l'emploie. */
export function groupeALaTable(o: PartieDeLHote) {
  const s = o.partie.etat();
  return { ici: lieuDuGroupe(s)?.label, employeur: employeurDuGroupe(s) };
}

/** Lie au chef de la compagnie `compagnie` de `o` (`chefDeBande`) chacun de ses autres membres
 *  vivants sans patron, hors ses lieutenants (`affecterAuPatron`) ; rend ce que chaque lien joue. MyEdO/game#5201 § 1 */
export function lierAuChef(o: PartieDeLHote, compagnie: Partie['compagnieDuGroupe'], panneau: PanneauDeLHote): CoupJoue[] {
  const s = o.partie.etat();
  const chef = chefDeBande(s, compagnie);
  const suivants = effectifDeLaCompagnie(s, compagnie).filter((h) => h.patron === undefined && !h.dead && h.id !== chef?.id && rangsDeLaBande(s, compagnie)(h.id) === undefined);
  return chef ? suivants.map((h) => jouerLeJeu(o, intentionDAffectationAuPatron(h.id, chef.id), panneau)) : [];
}

/** La fenêtre `f` montre-t-elle la fin d'une bande : son récap, ou son anéantissement. */
const estUneFin = (f: FenetreDuJeu): boolean => f.cle === 'finDeChapitre' || f.cle === 'aneantissement';
/** Le geste qui clôt la fin d'une bande que montre la fenêtre `f` ; `null` hors d'elle. */
const fermerLaFin = (f: FenetreDuJeu): Intention | null =>
  (estUneFin(f) ? { type: f.cle === 'aneantissement' ? VERBE_DE_SORTIE : VERBE_DE_VALIDATION, args: [f.cle] } as Intention : null);

/** Un chef prêt à mener la compagnie : ce qui l'engage, et le héros qu'il sera, sous l'id que l'écran lui donne. */
interface ChefPret { engagement: HerosEngage; heros: Combatant }

/** Les chefs prêts de la compagnie du groupe de `o` : `chefs-prets` recrues de l'offre `recrues` de son lieu, qui peuvent avoir un rang (`horsDesRangs`), un de chaque
 *  métier avant un second du même, chacun de la graine de la partie et de son rang ; aucun hors du lieu qui la porte.
 *  MyEdO/game#5215 */
function chefsPrets(o: PartieDeLHote, recrues: OffreDuRepaire): ChefPret[] {
  const s = o.partie.etat();
  const flow = lieuDuGroupe(s)?.services?.find((x) => x.id === recrues.etablissement)?.offres?.find((x) => x.id === recrues.offre)?.flow;
  const profil = flow?.kind === 'effet' && flow.effet.type === 'offrirDesRecrues' ? s.profilsDeCompagnie[flow.effet.profil] : undefined;
  const liste = profil?.recrues ?? [];
  const metier = (r: (typeof liste)[number]) => metierDeLaRecrue(r, s.catalogue);
  const premier = (r: (typeof liste)[number], i: number) => liste.findIndex((x) => metier(x) === metier(r)) === i;
  const prets: ChefPret[] = [], combien = regle('chefs-prets', s.catalogue);
  for (const r of [...liste.filter(premier), ...liste.filter((r, i) => !premier(r, i))]) {
    if (prets.length >= combien) break;
    const graine = hashSeed(`chef/${s.suiteDesBrouillons.graine}/${liste.indexOf(r)}`);
    const engagement = o.partie.leverUneRecrue(() => engagementDeLaRecrue(o.partie, s, r, graine, compagnieParId(s, s.compagnieDuGroupe)?.faction));
    const heros = engagement && { ...apercuDeLEngagement(engagement, s, fabriqueLocale(`chef-${liste.indexOf(r)}`)), id: `chef-pret/${liste.indexOf(r)}` };
    if (heros && !horsDesRangs(heros, s.catalogue)) prets.push({ engagement, heros });
  }
  return prets;
}

/** Les verbes qui changent l'effectif de la compagnie qui se fonde : engager, recruter, renvoyer. #6048 */
const VERBES_DE_L_EFFECTIF: ReadonlySet<string> = new Set([NOM_DE_VERBE.renvoyerLeHeros, NOM_DE_VERBE.changerDeCompagnie, NOM_DE_VERBE.recruterLeHeros]);

/** Le lancement d'une partie joueur : le lieu d'où elle part (`depart`, absent : celui de la compagnie de sa faction), le niveau de
 *  difficulté où elle s'ouvre (`niveau`, absent : celui de la sauvegarde, sinon le jeu tel quel), et la
 *  sauvegarde qu'elle reprend, ou la graine, les règles maison, les livres écartés, le cœur de règles et les factions à des joueurs d'une partie neuve, la sienne
 *  en tête, les hommes que sa semaine 0 lui a prêtés, qui se présentent parmi ses premières recrues, et le `monde` anéanti dont elle compose
 *  la suite (`essaiDeLaSuite`), devant lequel se lisent ses origines. */
export type LancementDePartie = { depart?: string; niveau?: string } & (
  | { reprise: ReturnType<PartieDeCampagne['sauver']> }
  | { reprise?: undefined; graine: number; regles?: Composition['regles']; livresEcartes?: Composition['livresEcartes']; coeur?: Coeur; factions?: readonly string[]; pretes?: readonly HommePrete[]; monde?: ReturnType<PartieDeLHote['partie']['etat']> }
);

/** La partie joueur de `campagne` au `lancement`, ses héros gardés au roster `roster` de son jeu, s'il en garde, les batailles que
 *  personne ne voit jouées en fond par `fond`, s'il y en a un. */
export function ouvrirLaPartieJoueur(campagne: PartieDeCampagne, lancement: LancementDePartie, roster?: RosterDuJeu, fond?: BataillesEnFond, cat: Catalogue = catalogueDuProcessus()) {
  const persister = roster && ((heros: Combatant, cat: Catalogue) => mettreAJourLeRoster(roster, cat, heros));
  const { niveau } = lancement;
  const ouverte = lancement.reprise ? campagne.recharger(niveau === undefined ? lancement.reprise : { ...lancement.reprise, data: { ...lancement.reprise.data, niveau } }, persister)
    : campagne.ouvrir(lancement.graine, { regles: lancement.regles, livresEcartes: lancement.livresEcartes, coeur: lancement.coeur, humaines: lancement.factions, niveau, persisterLeHeros: persister });
  const o: PartieDeLHote = { ...ouverte, lignes: 0, jour: null, ...(roster ? { roster: { de: roster, avis: null } } : {}) };
  // Comme au premier tour de la carte, solder les jets des compagnies initiales avant tout recrutement.
  if (!lancement.reprise) jouerLesGestesAttendus(o, [], {}, () => null);
  const etat = o.partie.etat;
  const { depart } = lancement;
  /** Le participant dont la fenêtre `f` du monde montre la fin (`termeDUneBande`), autre que celui de cette partie ; `null`
   *  sinon. MyEdO/game#5325 */
  const finDUnAutre = (f: FenetreDuJeu | null): number | null => {
    const terme = f && estUneFin(f) ? termeDUneBande(etat()) : undefined;
    return terme && terme.bande.participant !== PARTICIPANT_LOCAL ? terme.bande.participant : null;
  };
  /** Personne ne joue la fenêtre `f` du monde : la fin d'un joueur sans siège, l'étape de cascade qu'aucun siège ne surface
   *  (`surfaceDesEtapes`), et, d'un groupe sans bande (`groupeSansBande`), celle qu'aucun autre siège ne tient. */
  const sansPersonne = (t: PartieDeLHote, f: FenetreDuJeu): boolean => {
    const s = t.partie.etat(), fin = finDUnAutre(f);
    if (fin !== null) return siegeDuParticipant(s.net, fin) === undefined;
    return f.cle === 'cascade' && (surfaceDesEtapes(t.partie.etat, f.etape ? [f.etape] : s.pendingCascade!.participants) === 'I' || (groupeSansBande(s) && siegeDeLaFenetre() === null));
  };
  /** Le siège d'un autre joueur qui lit la fin de sa bande, présent ou en reconnexion, ou le siège présent d'un autre joueur qui tient seul la fenêtre ouverte au monde, hors combat : celui de son porteur, de
   *  chaque rangée d'une étape à rangées, au bilan de chaque étape qui a un porteur ; `null` sinon. MyEdO/game#6356 */
  const siegeDeLaFenetre = (): number | null => {
    const s = etat(), f = s.battle ? null : fenetreDuJeu(s);
    if (!f) return null;
    const fin = finDUnAutre(f);
    if (fin !== null) return siegeDuParticipant(s.net, fin) ?? null;
    const porteurs = (f.etape ? [f.etape] : f.cle === 'cascade' ? s.pendingCascade!.participants : [])
      .flatMap((etape) => etape.participants?.map((r) => r.id) ?? (etape.actorId === undefined && !f.etape ? [] : [etape.actorId]));
    const sieges = new Set((porteurs.length ? porteurs : [f.proprietaire]).map((id) => siegeDe(s, id)));
    const [siege] = sieges;
    return sieges.has(s.net.mySeat) || s.net.presence[siege] === 'absent' ? null : siege;
  };
  /** Entre dans la scène du lieu `lieu`, par défaut celui du départ ; rend l'entrée. */
  const entrer = (poser: (coup: CoupJoue) => void, lieu = lieuDuDepart()): CoupJoue => {
    const { scene: { id: entreeDuLieu } } = lieu;
    const scene = etat().campaignDoc!.scenes.find((x) => x.id === entreeDuLieu)!;
    const entree = jouerLeResultat(o, o.partie.entrer({ scene, lieu: lieu.id }), null);
    poser(entree);
    return entree;
  };
  /** Le lieu `id` de la carte, par défaut celui d'où part la partie. */
  const lieuDuDepart = (id: string | undefined = depart) => garanti(id === undefined ? lieuDuGroupe(etat()) : etat().worldMap!.places.find((x) => x.id === id), id ?? 'groupe', 'lieu de départ');
  const aUnPatron = () => etat().successionDuPatron !== null;
  /** L'état devant lequel se lisent les origines : celui de la partie, ou du monde dont elle compose la suite, sans la mémoire des morts. */
  const devantLesOrigines = () => (lancement.reprise || !lancement.monde ? etat() : { ...lancement.monde, party: etat().party, flags: {} });
  /** Les personnages prêts de la campagne, hors ceux qui sont morts dans le monde dont la partie compose la suite. MyEdO/game#7026 */
  const personnagesPrets = (): readonly HerosPret[] => {
    const morts = new Set(lancement.reprise || !lancement.monde ? [] : [...lancement.monde.personnagesTenus, ...lancement.monde.party.flatMap((h) => (h.dead ? h.personnage ?? [] : []))]);
    return campagne.prets.filter((p) => !morts.has(p.id));
  };
  let prets: ChefPret[] | undefined;
  let ciel: { catalogue: Catalogue; meteo: MeteoDuLieu; instant: { jour: number; minute: number; fx: FxDuLieu; libelle?: string } } | undefined;
  const jouer = (effets: Parameters<typeof flowFromEffects>[0], panneau: PanneauDeLHote) =>
    jouerLeResultat(o, o.partie.jouerLeFlowDeScene({ flow: flowFromEffects(effets) }), panneau);
  /** La rencontre en attente, aux dés du monde, que personne ne voit : jouée dans un fil de fond de `fond`, avec celles qui la suivent, elle
   *  cède la promesse de son rapport ; sans lui, jouée ici, elle cède à chaque reprise (`jouerAuLoin`). Puis rend le coup du monde.
   *  MyEdO/game#7689 ; MyEdO/game#7989 */
  function* rencontreSansJoueur(panneau: PanneauDeLHote): Generator<TravailCede, CoupJoue> {
    const [bataille] = bataillesAuLoin(etat());
    let rapport: Awaited<ReturnType<BataillesEnFond['rapportDe']>> = null;
    if (fond) yield fond.rapportDe(bataille).then((r) => { rapport = r; });
    return yield* resultatParReprise(o, remettreLeRapport(o, rapport ?? (yield* jouerAuLoin(campagne.contenu, bataille, cat))), panneau);
  }
  /** Joue ce qui se présente sans décision du joueur : sur la route, ses dés du monde, ses Tests, leur clôture
   *  (`decisionEnRoute`) ; dans un lieu, les dés nus et les objets
   *  remis (`sansDecisionDansUnLieu`), et les secours au groupe à terre (`secoursDu`). MyEdO/game#7827 ; MyEdO/game#7967 */
  const sansDecision = (panneau: PanneauDeLHote): CoupJoue => {
    const resultats: CoupJoue['resultats'] = [];
    jouerLesGestesAttendus(o, [], { ecouter: (r) => { resultats.push(r); }, choisir: (f, s) => (!f.etape && sansDecisionDansUnLieu(s, cat) ? choisirSansJoueur(f, s) : null) }, (s) => ((lieuDuGroupe(s) ? !sansDecisionDansUnLieu(s, cat) : decisionEnRoute(s)) ? true : null));
    if (secoursDu(etat())) resultats.push(...jouerLeJeu(o, { type: NOM_DE_VERBE.releverLeGroupe, args: [] }, panneau).resultats);
    return { panneau, journal: lignesSuivantes(o, resultats.flatMap((r) => r.journal)), resultats };
  };
  /** Met à la tête du groupe le héros du brouillon `d`, à la place de qui s'y tenait ; rend ce brouillon levé. */
  const menerPar = (d: CreatorDraft, panneau: PanneauDeLHote): { coup: CoupJoue; brouillon: CreatorDraft } => {
    const brouillon = leverLeHeros(o.partie, d);
    for (const h of etat().party) jouerLeJeu(o, { type: NOM_DE_VERBE.renvoyerLeHeros, args: [h.id] }, panneau);
    return { brouillon, coup: jouerLeResultat(o, o.partie.envoyer({ type: NOM_DE_VERBE.recruterLeHeros, args: [{ brouillon }] } as never), panneau) };
  };
  /** Les compagnies de ce joueur qui attendent un ordre, hors de celles d'un joueur absent, que l'IA mène. MyEdO/game#5325 */
  const aOrdonner = () => ordresDuSiege(etat(), etat().net.mySeat)
    .filter((x) => !x.ordre && x.offre.length && compagnieParId(etat(), x.compagnie)!.participant === undefined).map((x) => x.compagnie);
  /** Ouvre l'écran du lieu où se tient le groupe ; rien s'il l'est déjà, ou en route. */
  const ouvrirLeLieu = (panneau: PanneauDeLHote): CoupJoue => (lieuDuGroupe(etat()) && !etat().lieuOuvert
    ? jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLeLieu, args: [] }, panneau) : { panneau, journal: [], resultats: [] });
  return {
    o,
    depart: () => lieuDuDepart().label,
    /** L'id de la scène de ce lieu. */
    sceneDuDepart: () => lieuDuDepart().scene.id,
    /** La faction de la compagnie du groupe, ou `null` tant qu'elle reste à choisir ; `undefined` : le départ est fixe. */
    faction: () => (depart === undefined ? compagnieParId(etat(), etat().compagnieDuGroupe)?.faction ?? null : undefined),
    /** Le cœur de règles de la partie. */
    coeur: () => coeurDeLaPartie(etat().catalogue),
    /** Où en est le groupe : sans aucun membre, sa compagnie qui se fonde, ou entré dans sa campagne (`partieEnCours`).
     *  MyEdO/game#5215 */
    avancement: () => (partieEnCours(etat()) ? 'enCampagne' : membresDeLaCompagnieDuGroupe(etat()).length ? 'fondation' : 'sansMembre'),
    lieu: () => lieuDuGroupe(etat())?.id,
    climat() {
      const jeu = etat(), meteo = meteoDuLieu(jeu);
      const jour = dayIndex(jeu.gameTime), minute = jeu.gameTime - jour * MINUTES_PER_DAY;
      if (!ciel || ciel.catalogue !== jeu.catalogue || AXES_DU_CIEL.some((axe) => ciel!.meteo[axe] !== meteo[axe])) {
        const fx = fxDuLieu(meteo, jeu.catalogue);
        const libelle = libelleDuCiel(meteo, jeu.catalogue) || undefined;
        ciel = { catalogue: jeu.catalogue, meteo, instant: { jour, minute, fx, libelle } };
      } else if (ciel.instant.minute !== minute || ciel.instant.jour !== jour) ciel.instant = { ...ciel.instant, jour, minute };
      return ciel.instant;
    },
    /** Pourquoi la partie ne commence pas : le groupe ne se lance pas (`refusDeLancer`), ou une fin perdue de la campagne
     *  l'attend déjà (`Jeu.finsTenues`). MyEdO/game#5215 */
    refusDuDepart(): string | null {
      const s = etat(), tenues = s.finsTenues[PARTICIPANT_LOCAL] ?? {};
      const fin = s.campaignNarratif?.clotures?.find((c) => c.perdue && c.id in tenues);
      return humanizeRefus(refusDeLancer(s), s.catalogue) ?? (fin ? t('ecran.groupe.depart.refus', { raison: fin.sousTitre?.texte ?? fin.titre }) : null);
    },
    /** Le chef prêt que l'écran désigne par `id` (`chefs`). */
    chef: (id: string): Combatant | undefined => prets?.find((c) => c.heros.id === id)?.heros,
    /** Les zones de la compagnie qui se fonde (`zonesDeLaFondation`), ses chefs prêts (`chefsPrets`) devant celui que le
     *  joueur crée. */
    fondation(): ZonesDeLaFondation {
      const s = etat(), { recrues } = campagne, zones = zonesDeLaFondation(s);
      if (!recrues || !zones['fondation.chefs'].length) return zones;
      prets ??= chefsPrets(o, recrues);
      const chefs = prets.map(({ engagement, heros }) => chefPretALaTete(heros, bouton(
        `recruter/${heros.id}`, t('ecran.fondation.prendreLaTete'), { type: NOM_DE_VERBE.recruterLeHeros, args: [engagement] }, false, humanizeRefus(refusDeRecruter(s, engagement), s.catalogue),
      ), s.catalogue));
      return { ...zones, 'fondation.chefs': [...chefs, ...zones['fondation.chefs']] };
    },
    /** Les comptes de la compagnie qui se fonde (`comptesDeLaFondation`). */
    comptes: () => comptesDeLaFondation(etat()),
    /** Le refus d'un geste qui changerait l'effectif d'une compagnie à chef pendant la création d'un membre, dont l'entrée,
     *  en chef ou à gages, se fixe à l'ouverture (`ouvrirLaCreation`) ; `null` sinon. #6048 */
    refusDuJeu: (jeu: Jeu): string | null =>
      (aUnPatron() && etat().creation && 'type' in jeu && VERBES_DE_L_EFFECTIF.has(jeu.type) ? t('ecran.groupe.refus.creationEnCours') : null),
    /** Ouvre la création d'un membre dans la compagnie à chef, à gages s'il n'en est pas le chef (`optionsDuMembre`), avant
     *  que l'écran ne la montre ; rien ailleurs, ou sur une création en cours. */
    ouvrirLaCreation(panneau: PanneauDeLHote): CoupJoue[] {
      const compagnie = etat().compagnieDuGroupe;
      return aUnPatron() && !creationDuSiege(etat()) ? [jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLaCreation, args: [{ compagnie, options: optionsDuMembre(etat(), compagnie) }] }, panneau)] : [];
    },
    /** Ce qui suit le geste `jeu` : les dés d'un héros engagé joués (`sansDecision`) dans un jeu qui jette d'office ceux du monde (`ReglageDuTour.desDuMondeDOffice`), dans une compagnie à chef, chaque membre lié à son chef (`lierAuChef`), et le candidat
     *  engagé à gages, au groupe (`engagerLeHeros`) ; avant le départ, les recrues de la faction présentées au chef
     *  (`PartieDeCampagne.recrues`) dès que l'offre se prend. Rend la phrase du journal sur le candidat engagé qui part
     *  aussitôt, `null` sans. AA 74 l.201 ; MyEdO/game#5215 */
    suivre(jeu: Jeu, panneau: PanneauDeLHote, poser: (coup: CoupJoue) => void): string | null {
      const { recrues } = campagne, compagnie = etat().compagnieDuGroupe;
      const engage = 'type' in jeu && jeu.type === NOM_DE_VERBE.changerDeCompagnie && jeu.args[1] === compagnie;
      const recrute = 'type' in jeu && jeu.type === NOM_DE_VERBE.recruterLeHeros;
      if (recrute && etat().reglageDuTour?.desDuMondeDOffice) poser(sansDecision(panneau));
      if (aUnPatron() && (engage || recrute || ('creation' in jeu && jeu.creation?.geste === 'engager'))) lierAuChef(o, compagnie, panneau).forEach(poser);
      const venu = engage && membresDeLaCompagnieDuGroupe(etat()).some((h) => h.id === jeu.args[0]);
      const parti = engage && !venu ? etat().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'gages' && e.fait.cible === jeu.args[0]).pop() : undefined;
      if (aUnPatron() && venu) poser(jouerLeJeu(o, { type: NOM_DE_VERBE.engagerLeHeros, args: [jeu.args[0]] }, panneau));
      if (recrues && !partieEnCours(etat()) && !refusDePrendreLOffre(etat(), recrues.etablissement, recrues.offre)) {
        poser(jouerLeJeu(o, { type: NOM_DE_VERBE.prendreLOffre, args: [recrues.etablissement, recrues.offre] }, panneau));
        if (!lancement.reprise && lancement.pretes) poser(jouerLeResultat(o, o.partie.rappelerLesPretes(lancement.pretes), panneau));
      }
      return parti ? redigerLEntree(parti, cat) : null;
    },
    /** Lève dans le groupe la troupe `troupe` qu'on lui prête, ses dés joués d'office ; rend ce qu'il en reste quand on le lui demande : chacun, son
     *  engagement tant qu'il vit. MyEdO/game#5215 */
    preter(troupe: readonly RecrueDuProfil<Livre>[]): () => HommePrete[] {
      const { faction } = garanti(compagnieParId(etat(), etat().compagnieDuGroupe), 'groupe', 'compagnie du groupe');
      const leves = troupe.map((recrue, i) => {
        const engagement = garanti(o.partie.leverUneRecrue(() => engagementDeLaRecrue(o.partie, etat(), recrue, hashSeed(`prete/${etat().suiteDesBrouillons.graine}/${i}`), faction)), `${i}`, 'homme prêté');
        jouerLeJeu(o, { type: NOM_DE_VERBE.recruterLeHeros, args: [engagement] }, null);
        jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
        return { recrue, engagement, id: etat().party.slice(-1)[0].id };
      });
      return () => leves.map(({ recrue, engagement, id }) => {
        const vif = etat().party.find((h) => h.id === id && !h.dead);
        return vif ? { recrue, engagement, acquis: acquisDe(vif) } : { recrue, engagement: null, acquis: null };
      });
    },
    sauvegardable: () => sauvegardable(etat()),
    entrer,
    personnagesPrets,
    /** Met à la tête du groupe le héros prêt `id` de la campagne, à la place de qui s'y tenait. MyEdO/game#7827 */
    prendre(id: string, panneau: PanneauDeLHote) {
      const pret = campagne.prets.find((p) => p.id === id)!;
      return menerPar({ ...brouillonAuxChoix(pret, etat().suiteDesBrouillons.graine, campagne.prets.indexOf(pret) + 1, etat().catalogue), personnage: pret.id }, panneau);
    },
    /** Le personnage que le joueur compose, que l'origine `origine` admet, parti de l'Espèce et de la Carrière du héros prêt
     *  `depuis`. */
    aComposer: (origine: string, depuis: HerosPret): CreatorDraft => ({
      ...brouillonAuxChoix({ ...depuis, nom: '' }, etat().suiteDesBrouillons.graine, campagne.prets.length + 1, etat().catalogue), admis: admisParLOrigine(devantLesOrigines(), origine),
    }),
    menerPar,
    /** Le brouillon `d` sous le nom que tire une autre graine, la `rang`-ième après la sienne : seul son nom change. */
    sousUnAutreNom: (d: CreatorDraft, rang: number): CreatorDraft => ({ ...d, label: leverLeHeros(o.partie, { ...d, label: '', seed: d.seed + rang }).label }),
    apresLeChoix: (d: CreatorDraft, choix: ChoixDuPersonnage, id: string) => apresLeChoix(d, choix, id, etat().catalogue),
    choixDuPersonnage: (d: CreatorDraft) => choixDuPersonnage(d, etat().catalogue),
    /** Ce qu'il faut savoir du héros `h` avant de le jouer : son peuple et son métier, ce qu'il sait le mieux faire, ce qu'il
     *  porte. */
    presentation(h: Combatant) {
      const cat = etat().catalogue;
      const fiche = garanti(ficheDuPorteur(etat(), h.id), h.id, 'fiche du héros composé');
      return {
        peuple: { nom: individuDeLEspece(h.species!, etat().catalogue), texte: accroche(entreeDe('species', h.species!, cat)?.desc ?? '') },
        metier: { nom: metierDe(h, cat)!, texte: accroche(entreeDe('careers', h.career!, cat)?.desc ?? '') },
        forts: fiche.competences.filter((c) => c.avances > 0).sort((a, b) => b.avances - a.avances || b.valeur - a.valeur).slice(0, 5).map((c) => c.libelle),
        porte: fiche.possessions.map((x) => x.libelle),
      };
    },
    /** Ce qu'est le héros prêt `p` en une ligne : son Espèce et sa Carrière. */
    quiEstPret: (p: HerosPret) => [individuDeLEspece(p.espece, etat().catalogue), careerLabelFor({ career: p.carriere, appearance: { sex: p.sexe } })].join(' · '),
    origines(): OrigineAChoisir[] {
      const s = devantLesOrigines();
      const devant = personnagesPrets().map((p) => ({ nom: p.nom, origines: originesDuGroupe(s, { species: p.espece, career: p.carriere }) }));
      return originesDuGroupe(s).map(({ origine }, k) => ({
        id: origine.id, titre: origine.titre, sousTitre: origine.sousTitre?.texte ?? '', desc: origine.desc ?? '',
        reserve: origine.refus?.texte ?? null, prets: devant.filter((p) => !p.origines[k].refus).map((p) => p.nom),
        scene: lieuDuDepart(origine.lieu?.id).scene.id,
      }));
    },
    /** Le héros prêt `pret`, ou le groupe composé sans lui, devant l'origine `id`. */
    devantLOrigine(id: string, pret?: HerosPret): PersonnageDevantLOrigine {
      const s = devantLesOrigines();
      const { refus, selonLui } = originesDuGroupe(s, pret && { species: pret.espece, career: pret.carriere }).find((x) => x.origine.id === id)!;
      return { refus: humanizeRefus(refus, s.catalogue), selonLui };
    },
    /** Commence la partie, l'ouverture du jeu jouée (`jouerLOuverture`), au lieu de l'origine `id` de la campagne, qui y pose
     *  ce qu'elle donne (`flow`) ; sans origine, au départ de la partie. Le groupe s'y pose, et joue les déclencheurs de sa case. `suite` : il
     *  entre dans un monde déjà ouvert. MyEdO/game#7827 ; MyEdO/game#5215 ; MyEdO/game#7875 ; MyEdO/game#7026 */
    commencer(poser: (coup: CoupJoue) => void, id?: string, suite = false) {
      const origine = originesDuGroupe(etat()).find((x) => x.origine.id === id)?.origine;
      const lieu = lieuDuDepart(origine?.lieu?.id);
      const entree = entrer(poser, lieu);
      if (!suite) campagne.jouerLOuverture(o);
      poser(jouerLeResultat(o, o.partie.jouerLArrivee(origine?.flow ?? EMPTY_FLOW), entree.panneau));
    },
    /** Le lancement d'une partie d'essai où se compose qui prend la suite de celle-ci : ses règles, son niveau, son monde, d'autres dés. MyEdO/game#7026 */
    essaiDeLaSuite(): LancementDePartie {
      const s = etat(), { regles } = s.catalogue.composition;
      return { depart, graine: hashSeed(`suite/${s.suiteDesBrouillons.graine}/${s.suiteDesBrouillons.rang}/${s.gameTime}`), regles, coeur: coeurDeLaPartie(s.catalogue), niveau: s.niveau ?? undefined, monde: s };
    },
    /** Le héros du brouillon `d` prend la suite du groupe anéanti, en reprenant ce qu'il tenait (`reprendre`) ou non ; lève son refus. MyEdO/game#7026 */
    prendreLaSuite(d: CreatorDraft, reprendre: boolean): CoupJoue {
      const coup = jouerLeResultat(o, o.partie.envoyer({ type: NOM_DE_VERBE.prendreLaSuite, args: [{ brouillon: leverLeHeros(o.partie, d) }, reprendre] } as never), null);
      const raison = refusDesResultats(o, coup.resultats);
      if (raison) throw new Error(raison);
      return coup;
    },
    /** Ce qu'est le héros en une ligne : son Espèce, son métier (`metierDe`), son Statut. MyEdO/game#7827 */
    quiEst: (h: Combatant) => [h.species && individuDeLEspece(h.species, etat().catalogue), metierDe(h, etat().catalogue), libelleDuStatut(actorStatus(h, etat().catalogue))].filter(Boolean).join(' · '),
    /** Mène le groupe vers le lieu `lieu` (`departVers`) jusqu'à y être dans sa ville, ou ordonne son départ ; vers le sien,
     *  il sort de l'établissement où il est. MyEdO/game#7827 */
    partir(lieu: string, panneau: PanneauDeLHote): CoupJoue {
      if (lieu === lieuDuGroupe(etat())?.id) return jouerLeJeu(o, departEnScene(etat(), lieu)!.jeu, panneau);
      const cible = etat().worldMap!.places.find((x) => x.id === lieu)!.id;
      const total: CoupJoue = { panneau, journal: [], resultats: [] };
      for (let d = departVers(etat(), cible); d; d = d.surLeChamp ? departVers(etat(), cible) : null) {
        if (d.refus) throw new Error(humanizeRefus(d.refus, etat().catalogue));
        const avant = lieuDuGroupe(etat())?.id;
        const coup = jouerLeJeu(o, { type: d.geste.verbe, args: [...d.geste.args] }, total.panneau);
        total.panneau = coup.panneau;
        total.journal.push(...coup.journal);
        total.resultats.push(...coup.resultats);
        if (d.surLeChamp && lieuDuGroupe(etat())?.id === avant) break;
      }
      return total;
    },
    /** Ouvre la nuit du groupe : le lit de l'hébergement du lieu qui en vend un, sinon le bivouac. MyEdO/game#7827 */
    nuit(panneau: PanneauDeLHote): CoupJoue {
      const s = etat();
      const auberge = hebergementsDuLieu(s).find((h) => refusDuRepos(s, h.id) === null);
      return auberge ? jouerLeJeu(o, { type: NOM_DE_VERBE.ouvrirLeRepos, args: [auberge.id] }, panneau) : jouer([{ type: 'rest', lodging: 'camp', jours: 1 }], panneau);
    },
    /** Donne l'ordre de tenir à chaque compagnie de ce joueur qui en attend un (`aOrdonner`). MyEdO/game#5325 */
    tenirLesAutres: (panneau: PanneauDeLHote): CoupJoue[] => aOrdonner()
      .map((compagnie) => jouerLeJeu(o, { type: NOM_DE_VERBE.ordonner, args: [compagnie, { verbe: 'tenir' }] }, panneau)),
    ouvrirLeLieu,
    /** Ouvre l'interlude d'une semaine. */
    semaine: (panneau: PanneauDeLHote): CoupJoue => jouer([{ type: 'interlude', semaines: 1 }], panneau),
    /** L'ordre que donne `args` prend-il son tour au groupe (`prendLeTour`) ? MyEdO/game#8024 */
    prendLeTour: ([compagnie, ordre]: Parameters<ReturnType<typeof etat>[typeof NOM_DE_VERBE.ordonner]>) => compagnie === etat().compagnieDuGroupe && prendLeTour(etat(), compagnie, ordre),
    /** Le tour se déroule-t-il de lui-même (`tourADerouler`), rien n'attendant le joueur. MyEdO/game#7827 */
    tourDu: () => tourADerouler(etat()) && !etat().battle && !etat().dialogue && !fenetreDuJeu(etat()),
    /** Résout le tour de campagne (`gesteDeResoudreLeTour`) de l'écran du lieu du groupe, ses fenêtres laissées au joueur, et cède
     *  à chaque reprise de l'horloge (`resultatParReprise`) ; lève son refus. MyEdO/game#7024 ; MyEdO/game#5982 */
    *tourSuivant(panneau: PanneauDeLHote): Generator<void, CoupJoue> {
      const ouverture = ouvrirLeLieu(panneau);
      if (refusDesResultats(o, ouverture.resultats)) return ouverture;
      const { geste, refus } = gesteDeResoudreLeTour(etat());
      if (refus) throw new Error(humanizeRefus(refus, etat().catalogue));
      return yield* resultatParReprise(o, jouerLAppel(o.partie, { type: geste.verbe, args: [...geste.args] }), panneau);
    },
    /** Pourquoi les ordres de la semaine ne se donnent pas encore, hors l'attente des autres sièges et la fin de la campagne,
     *  que le monde dit à cette bande ; `null` : ils se donnent. */
    refusDOrdonner(): string | null {
      const { refus } = gesteDeResoudreLeTour(etat());
      return refus?.motif === 'ordresAttendus' || refus?.motif === 'campagneFinie' ? null : humanizeRefus(refus, etat().catalogue);
    },
    /** Joue les fenêtres qu'aucun joueur ne tient à la table `t`, le monde ou une visite (`sansPersonne`) ; jusqu'à la première autre fenêtre ou au repos, jamais en combat ; un coup vide
     *  quand aucune n'attend. MyEdO/game#7392 */
    sansJoueur(panneau: PanneauDeLHote, t = o): CoupJoue {
      const resultats: CoupJoue['resultats'] = [];
      const ecouter = (r: CoupJoue['resultats'][number]) => { resultats.push(r); };
      jouerLesGestesAttendus(t, [], { ecouter, choisir: (f, s) => fermerLaFin(f) ?? choisirSansJoueur(f, s) }, (s) => {
        const f = s.battle ? null : fenetreDuJeu(s);
        return f && sansPersonne(t, f) ? null : true;
      });
      return { panneau, journal: lignesSuivantes(t, resultats.flatMap((r) => r.journal)), resultats };
    },
    siegeDeLaFenetre,
    /** La fenêtre ouverte au monde est-elle la fin d'un autre joueur ? MyEdO/game#5325 */
    finAilleurs: () => finDUnAutre(fenetreDuJeu(etat())) !== null,
    /** Joue au monde le geste `type` du siège `siege`, sous l'autorité de ce siège ; le bilan qu'il tient, dont les étapes
     *  sans porteur sont au monde, et la fin de sa bande se closent sous celle du monde. MyEdO/game#6356 ; MyEdO/game#5325 */
    auSiege(siege: number, type: string, args: readonly unknown[], panneau: PanneauDeLHote): CoupJoue {
      const f = siegeDeLaFenetre() === siege ? fenetreDuJeu(etat())! : null;
      const cloture = f && (finDUnAutre(f) !== null ? type === fermerLaFin(f)!.type : type === NOM_DE_VERBE.fenetreFermer && !f.etape);
      return jouerLeResultat(o, o.partie.envoyer({ type, args, ...(cloture ? {} : { siege }) } as Parameters<typeof o.partie.envoyer>[0]), panneau);
    },
    sansDecision,
    /** Joue la première affaire du tour en attente (`affaireEnAttente`) : une rencontre aux dés du monde
     *  (`rencontreAuxDesDuMonde`), le travail qui la joue sans joueur et rend le coup du monde ; sinon ouverte dans sa partie dérivée, que
     *  `rendre` clôt : une rencontre, sur l'issue de son combat, la visite d'un site, sans issue. Celle d'un autre joueur
     *  (`refusDeLaRencontreDistante`) se joue chez lui : son `siege`. `null` : aucune n'attend. MyEdO/game#7024 ;
     *  MyEdO/game#6359 */
    affaire(panneau: PanneauDeLHote): { siege: number } | { sansJoueur: Generator<TravailCede, CoupJoue> } | AffaireOuverte | null {
      const affaire = affaireEnAttente(etat());
      if (!affaire) return null;
      fond?.jouer(bataillesAuLoin(etat()));
      if (refusDeLaRencontreDistante(etat())) return { siege: siegesDeLaRencontre(etat(), compagniesDe(affaire)).find((siege) => siege !== 0)! };
      if ('visite' in affaire) {
        const visitee = (derivee: PartieAuGroupe, recus: CoupJoue['resultats']): VisiteOuverte => ({
          visite: affaire.lieu.lieu, derivee: { ...derivee, lignes: 0, jour: null }, recus,
          rendre: (alors) => jouerLeResultat(o, rendreLeRapport(o, derivee).resultat, alors),
          reprendre(save) {
            derivee.partie.fermer();
            return visitee(campagne.recharger(save), []);
          },
        });
        const { lancement, ...derivee } = ouvrirLaRencontre(o, campagne.contenu);
        return visitee(derivee, [lancement]);
      }
      if (rencontreAuxDesDuMonde(etat())) return { sansJoueur: rencontreSansJoueur(panneau) };
      const joueurs = joueursDeLaRencontre(etat());
      const livree = (partie: SaveGame): RencontreOuverte => {
        const { lancement, ...derivee } = ouvrirLaRencontre(o, campagne.contenu, partie);
        return {
          visite: null, joueurs, derivee: { ...derivee, lignes: 0, jour: null }, recus: [lancement],
          rendre: (issue, alors) => jouerLeResultat(o, rendreLeRapport(o, derivee, issue).resultat, alors),
          rejouer() {
            derivee.partie.fermer();
            return livree(aDesDesNeufs(partie));
          },
        };
      };
      return livree(partieDeLAffaire(etat()));
    },
    /** Rend au monde l'affaire que porte la partie `save`, jouée par un autre joueur, sur l'`issue` de sa rencontre, d'une
     *  visite sans issue ; lève le refus du monde. MyEdO/game#6359 */
    rendreLAffaire(save: SaveGame, issue: RencontreClose['issue'] | undefined, panneau: PanneauDeLHote): CoupJoue {
      const derivee = campagne.recharger(save);
      return jouerLeResultat(o, (issue === undefined ? rendreLeRapport(o, derivee) : rendreLeRapport(o, derivee, issue)).resultat, panneau);
    },
  };
}
