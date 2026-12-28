/** Un groupe jouable sur la carte initiale du projet. La chronique en observation reste dans son fil. */
import { domainesDeLaPartie, presenceAuPoste } from '../../src/hote/domaines';
import {
  ligne,
  motifsDesPlans,
  type Bouton,
  type Entite,
  type FicheOuverte,
  type Jeu,
  type Ligne,
  type PanneauDeLHote,
  type Puce,
} from '../../src/hote/elements';
import { dessinDeLIcone } from '../../src/hote/icones';
import { fenetreADessiner } from '../../src/hote/gestes';
import { combattantDeLEcran, quandDuMonde } from '../../src/hote/projection';
import type { ServiceDeVisite } from '../immersion/immersion';
import type { Visite } from './immersion';
import { jouerLeJeu, jouerLeReglage, journalRelu, lignesSuivantes, refusDesResultats, type CoupJoue, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import { gainsDuGroupe } from '../../src/hote/ecran/fenetreDeJet';
import { lignesDuJournal } from '../../src/hote/ecran/ensemble';
import { ditUnBien, fouilleDuTourJoue, fouilleEnScene, trouvailleEnScene } from '../../src/hote/gainsEnScene';
import { decorDuLieu, gravureDeLaFouille, rencontreEnScene } from '../../src/hote/rencontreEnScene';
import { coeurARouvrir, factionARouvrir } from '../../src/hote/groupe';
import {
  bandeEnScene,
  conversationParSujet,
  departEnScene,
  enScene,
  groupeEnScene,
  jourDeRoute,
  joursDeVivres,
  marcheEnScene,
  offresDuLieu,
  precisionsDuDepart,
  sansChemin,
  type DepartEnScene,
  type SujetDeConversation,
} from '../../src/hote/enScene';
import { comptoirEnScene, REGARD_NEUF, type RegardAuComptoir } from '../../src/hote/comptoirEnScene';
import type { ChoixDuPersonnage } from '../../src/hote/herosPrets';
import { groupeALaTable, ouvrirLaPartieJoueur, type AffaireOuverte, type LancementDePartie } from '../../src/hote/joueurDeCampagne';
import { finDeCampagneEnScene, recitDeLaFenetre, recitEnScene } from '../../src/hote/recit';
import type { PartieEnvoyee, SorteDePartie } from '../../src/hote/coop/protocol';
import type { IssueDeRencontre, RencontreClose } from '../../src/hote/rencontre';
import { affaireEnAttente, refusDeRendreLaVisite, partieFinie } from '../../src/hote/tour';
import {
  AUTO_SLOT,
  avisDesRetraits,
  ecrireLaSauvegarde,
  HALTE_SLOT,
  lireLaSauvegarde,
  refusDeGarder,
  type JeuQuiRelitSesSauvegardes,
} from '../../src/hote/sauvegardes';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
import { presserDevant } from './touches';
import { bilanDeLaSemaine, semaineAuJournal, semaineNeuve, semaineQuiPasse } from '../../src/hote/bilanDeLaSemaine';
import { batailleLivree, momentsDeLaSemaine } from '../../src/hote/momentsDeLaSemaine';
import { GRAVURE_DU_CHOIX, GRAVURE_DU_MOMENT } from '../kit/momentDeScene';
import { jouerSansLeJoueur, preparerLaSemaine, type SemaineAPreparer } from '../../src/hote/semaine';
import { zonesDeLaFiche } from '../../src/hote/fiche';
import { campEnScene, citeEnScene } from '../../src/hote/citeEnScene';
import { enCommun, ficheEnScene } from '../../src/hote/ficheEnScene';
import { enLettres } from '../kit/enLettres';
import { pluriel, t } from '../../src/i18n';
import { avecLaMemoire, type Stockage } from '../../src/lib/stockage';
import { COMMANDES, TOUCHES_DU_LIEU, type MotsDesCommandes } from '../kit/commandes';
import { dessinerLesElements, elementDe, joue, journalAuPied } from '../kit/elements';
import { troupesDe } from '../kit/compagnieDeScene';
import { premiereChose, type OngletDeFiche } from '../kit/ficheDeScene';
import { monterLeGabarit } from '../kit/gabarits';
import { esc, plaque, type GesteEnRond } from '../kit/kit';
import { OUVRIR_LE_MENU } from '../kit/ouverture';
import { cartesDesHeros } from '../kit/lieuOuvert';
import { poserLEcran } from '../kit/pose';
import type { VueDeLaSemaine } from '../kit/semaineDeScene';
import { glose, nom as nomDuKit } from '../kit/textes';
import { apresLaPeinture, dessinsDeLaPage, type installerLaPage } from './page';
import { combatOuvert, ouvrirLeCombat } from './ecranDeCombat';
import { jeuDuClicDeScene, monterLEcranDeScene } from './ecranDeScene';
import { ICONES_DE_LA_CARTE, ouvrirLEcranDeLaCarte, type EcranDeLaCarte, type EcranDeLaCarteOuvert } from './ecranDeLaCarte';
import { monterLaGestion, noteDuLieu, PLAQUES_DU_LIEU, type PageDuLieu } from './pageDeGestion';
import { vueDeGestion } from './partieDeGestion';
import { gardeDeLaPartie } from './gardeDeLaPartie';
import { menuDeLaPage } from './pause';
import type { PartieEnPause } from './pauseDeScene';
import { monterLeVoile } from './voile';

/** La partie n'a pas pu s'écrire au stockage de la page. */
const EN_MEMOIRE = 'Sauvegarde en mémoire uniquement, jusqu’au rechargement.';

/** Ce que dure au moins (ms) un à-coup d'un calcul long du tour : entre deux images de la page à l'écran, ou d'une page
 *  cachée, que le navigateur ne réveille qu'une fois par seconde. */
const A_COUP_MS = { visible: 40, hidden: 1000 };
/** À quel intervalle un calcul long redit où en est le monde. */
const NOUVELLES_MS = 1000;

/** Le geste qui rend le groupe à sa route. */
const REPARTIR = 'Reprendre la route';

/** D'où la page ouvre la partie du groupe, et où sa sortie ramène : son libellé, et ce que la composition du groupe en dit. */
const SORTIES = {
  carte: { libelle: 'Retour à la carte', aide: 'Réunissez jusqu’à quatre héros. Cette partie distincte commence sur la carte initiale et conserve votre observation.' },
  titre: { libelle: 'Écran titre', aide: 'Réunissez jusqu’à quatre héros : créez-les, ou recrutez-les parmi les voyageurs de la salle.' },
  enLigne: { libelle: t('ecran.table.retour'), aide: '' },
};

/** Rend la main à la page, ou lui remet la partie `autre` à ouvrir à la place de celle-ci. */
type Retour = (autre?: ReturnType<PartieDeCampagne['sauver']>) => void;

interface Promenade {
  destination(lieu: string): Visite | undefined;
  ouvrir(visite: Visite, retour: () => void): { suspendre(pause: boolean): void; fermer(): void };
}

/** La table d'une partie en ligne, vue de la session d'un de ses joueurs : ce que sa session lui dit. MyEdO/game#5325 */
export interface TableDeLaSession {
  /** Ce que joue sa partie ; `null` : c'est le monde de l'hôte. */
  sorte: SorteDePartie | null;
  /** Montre la table. */
  montrer(): void;
  /** Le joueur dit sa bande prête. */
  fondee(): void;
  /** Le joueur a donné ses ordres de la semaine. */
  ordonnee(): void;
  /** Un geste vient de se jouer dans la partie `o`. */
  jouee(o: PartieDeLHote): void;
  /** HÔTE : l'affaire du tour, ou la fenêtre ouverte au monde, est au joueur du siège `siege`. */
  ailleurs?(siege: number, sorte: 'affaire' | 'jet'): void;
  /** HÔTE : la rencontre que se livrent plusieurs joueurs s'ouvre ; la table la mène, puis `poursuivre` reçoit le travail que
   *  `rendre` en rend. MyEdO/game#6358 */
  partagee?(affaire: Pick<AffaireOuverte, 'derivee' | 'recus'> & { rendre(issue: IssueDeRencontre['issue']): CoupJoue }): void;
  /** INVITÉ : l'affaire reçue est jouée dans `derivee`, sur l'`issue` de sa rencontre, d'une visite sans issue. */
  rendue?(derivee: PartieDeLHote, issue?: RencontreClose['issue']): void;
}

/** Une ligne du journal que la scène du groupe dit : ni la date d'un jour, ni ce que son récit tait. */
const deScene = (l: Ligne): boolean => !l.horsRecit && !l.id.startsWith('journal/jour/');

/** Les lignes `lignes`, une ligne redite d'affilée dite une fois, avec son compte. */
const sansRepetition = (lignes: readonly Ligne[]): Ligne[] => lignes
  .reduce<{ ligne: Ligne; n: number }[]>((dites, ligne) => {
    const derniere = dites[dites.length - 1];
    if (derniere?.ligne.texte === ligne.texte) derniere.n++;
    else dites.push({ ligne, n: 1 });
    return dites;
  }, [])
  .map(({ ligne, n }) => (n > 1 ? { ...ligne, texte: `${ligne.texte} (×${n})` } : ligne));

/** La partie du groupe d'un jeu de campagne : son jeu (`jeu`) et sa garde, que lit l'écran titre ; `lancer`, qui l'ouvre
 *  de cet écran, neuve à une graine de `graine` ou de sa `reprise`, `decor` derrière sa fondation, le temps de la `page`, en scène sous les
 *  mots `commandes` qu'elle donne à ses commandes, sinon à l'écran du lieu (`null`) ; `depuisLaCarte`, qui l'offre au lieu choisi sur la carte. MyEdO/game#7541 */
export function joueurDeCampagne(campagne: PartieDeCampagne, jeu: JeuQuiRelitSesSauvegardes, stockage: Stockage | null, poser: ReturnType<typeof installerLaPage>, graine: () => number, decor: readonly string[], page: AbortSignal, commandes: MotsDesCommandes | null = null, promenade?: Promenade) {
  const projet = { ...jeu, id: jeu.id + '-joueur' };
  const garde = avecLaMemoire(stockage);
  // Un jeu qui se joue en scène y met ses combats, leur pause réglant ces règles.
  const reglesEnScene = commandes ? projet.composition.regles : undefined;
  const motDuRetour = commandes?.carte?.revenir ?? t('ecran.enScene.revenir');
  /** La partie que `lancement` ouvre, sous `section`, sa sortie `sortie` vers `retour`, ou, en ligne, vers sa `table` ; ce que
   *  la table commande à la session. */
  const session = (section: HTMLElement, lancement: LancementDePartie, retour: Retour, sortie: typeof SORTIES[keyof typeof SORTIES], tableEnLigne?: TableDeLaSession) => {
    const { depart, reprise } = lancement;
    const controle = new AbortController();
    const vie = AbortSignal.any([page, controle.signal]);
    let joueur = ouvrirLaPartieJoueur(campagne, lancement);
    let { o } = joueur;
    // La visite du site où le groupe est arrivé avec son employeur, jouée dans sa partie dérivée.
    let visite: Extract<AffaireOuverte, { visite: string }> | null = null;
    /** La partie que la page montre et joue : la visite en cours, sinon le monde. */
    const table = () => visite?.derivee ?? o;
    const etat = () => table().partie.etat();
    /** La bande telle que sa semaine l'a prise : ses pages montrent encore qui la quitte ou meurt pendant qu'elle se joue. */
    let bandeDeLaSemaine: ReadonlyMap<string, ReturnType<typeof etat>['party'][number]> = new Map();
    const retenirLaBande = () => { bandeDeLaSemaine = new Map(etat().party.map((h) => [h.id, h])); };
    const dessins = dessinsDeLaPage(etat, (id) => joueur.chef(id) ?? (combattantDeLEcran(etat(), id) ? undefined : bandeDeLaSemaine.get(id)));
    const { afficher, brancher, combat } = monterLaGestion(section, dessins, vie, poser);
    const barre = document.createElement('header');
    section.prepend(barre);
    // La carte du tour en cours, montée sur la compagnie qu'elle suit.
    let route = document.createElement('div');
    section.append(route);
    let carte: { suivie: string; ecran: EcranDeLaCarteOuvert; controle: AbortController } | null = null;
    let modele: EcranDeLaCarte | null = null;
    const montrerLaCarte = (suivie: string, consultee = false): void => {
      const cle = `${suivie}/${consultee}`;
      if (carte?.suivie === cle) return carte.ecran.redessiner({ anime: true });
      carte?.controle.abort();
      const sienne = new AbortController();
      const neuve = document.createElement('div');
      neuve.className = 'carte-du-tour';
      route.replaceWith(neuve);
      route = neuve;
      carte = { suivie: cle, ecran: ouvrirLEcranDeLaCarte(route, () => modele!, AbortSignal.any([vie, sienne.signal]), suivie, { centree: consultee }), controle: sienne };
    };
    // La campagne a des origines à choisir au départ. MyEdO/game#7827
    const enHistoire = () => !!etat().campaignNarratif?.origines.length;
    // La partie se joue en scène : le lieu en plein écran, d'où s'ouvrent la carte, le carnet et la compagnie, un seul à
    // la fois ; jamais ce que le joueur relit, ses ordres donnés. MyEdO/game#7827 ; MyEdO/game#7875
    const seJoueEnScene = () => commandes !== null && commencee() && !lecture;
    // Le tour se déroule de lui-même, le groupe rendu à la main où il arrive ; sans quoi le joueur donne les ordres du tour
    // depuis la carte, puis le finit. MyEdO/game#7827
    const auJourLeJour = () => seJoueEnScene() && !visite && !!etat().reglageDuTour?.rendLaMain;
    /** Les dés du monde tombent-ils sans fenêtre (`ReglageDuTour.desDuMondeDOffice`), celle d'un autre siège exceptée ? MyEdO/game#7875 */
    const desDuMondeDOffice = () => seJoueEnScene() && !visite && !!etat().reglageDuTour?.desDuMondeDOffice && joueur.siegeDeLaFenetre() === null;
    const scene = document.createElement('div');
    section.prepend(scene);
    const voile = monterLeVoile(section);
    // Les cases que le groupe vient de parcourir, que la scène montre pas à pas, et la scène que la page montre.
    let chemin: ReturnType<typeof marcheEnScene> = [];
    let sceneVue: string | undefined;
    // À qui le groupe parle quand s'ouvre l'écran de son lieu : le meneur d'une compagnie de passage, ou ce qui tient un
    // établissement.
    let aborde: string | null = null;
    // Le sujet qu'il aborde avec qui traite ; tout geste joué en revient.
    let sujet: SujetDeConversation | null = null;
    // Le chapitre clos que le joueur a lu : `undefined` tant que la page n'a montré aucune scène, qui tient pour lu celui qu'elle trouve.
    let chapitreLu: string | null | undefined;
    /** Le groupe est-il arrivé à la case `pos`, sans que rien ne l'ait retenu en chemin ? */
    const arrive = (pos: { x: number; y: number }): boolean => {
      const s = etat();
      return s.partyPos.x === pos.x && s.partyPos.y === pos.y && !s.dialogue && !s.battle && !vueDeGestion(table(), panneau, () => null).disposition;
    };
    const marcher = (cible: { x: number; y: number; z: number }, id?: string) => tenter(() => {
      const passant = id === undefined ? undefined : enScene(etat())?.porteurs.find((p) => p.id === id && p.devant);
      const [ou, qui] = passant ? [passant.devant!, undefined] : [cible, id];
      const surPlace = !!passant && arrive(ou);
      if (!surPlace && sansChemin(etat(), ou, qui)) throw new Error(t('ecran.enScene.sansChemin'));
      aborde = id ?? null;
      if (!surPlace) poserLeCoup(jouerLeJeu(table(), jeuDuClicDeScene(NOM_DE_VERBE.cliquerLaCase)(ou, qui), panneau));
      if (passant && arrive(ou)) poserLeCoup(jouerLeJeu(table(), passant.jeu, panneau));
    });
    const grandeScene = monterLEcranDeScene(scene, dessins, { cliquer: marcher, vie });
    // `lieuTenu` : une page du lieu où le groupe commande (`PLAQUES_DU_LIEU`) ; `roles` : ceux de la route qui se prépare.
    let ouvert: 'carte' | 'carnet' | 'compagnie' | 'roles' | 'lieuTenu' | null = null;
    // Le membre du groupe que montre la page de sa compagnie.
    let membre: string | null = null;
    // La troupe que le joueur y a choisie à sa place, et s'il a demandé de renvoyer ce membre.
    let troupe: string | null = null;
    let renvoyer = false;
    // L'onglet de la fiche en scène, qui tient d'un membre à l'autre, et le geste à choix que le joueur y a déroulé.
    let onglet: OngletDeFiche = 'combat';
    /** Ce que le joueur regarde de l'échoppe ouverte. */
    let regard: RegardAuComptoir = REGARD_NEUF;
    let deroule = '';
    // Le lieu dont le groupe a rejoint la scène : l'écran d'un lieu où il vient d'arriver, ou que le tour a rouvert, y mène.
    let enPlace: string | undefined = reprise && etat().scene ? joueur.lieu() : undefined;
    let origine: string | null = null;
    // Le joueur a dit où son histoire commence, et choisit qui la vit ; le héros prêt qu'il y a pris.
    let origineDite = false;
    let pret: string | null = null;
    type Brouillon = ReturnType<typeof joueur.aComposer>;
    /** Le personnage que le joueur compose : son brouillon, le héros qu'il a donné, le volet montré ; `ouvert` : il tient l'écran. */
    let enComposition: { brouillon: Brouillon; heros: ReturnType<typeof etat>['party'][number]; volet: 'peuple' | 'metier'; ouvert: boolean; noms: number } | null = null;
    /** La semaine que la bande prépare, les membres que le joueur y a choisis, et ce que montre le panneau d'un groupe. */
    let semaine: { page: SemaineAPreparer; choisis: readonly string[]; volet: 'ordre' | 'seul' | 'nommer' } | null = null;
    /** La page de la semaine telle que le joueur l'a validée, montrée tant qu'elle se joue. */
    let semainePassee: Omit<VueDeLaSemaine, 'attente'> | null = null;
    // Ce que la bande a vécu depuis le début de sa semaine, le tour où elle l'a commencée, et vrai quand son bilan attend d'être lu : en
    // ligne, la partie reçue s'ouvre sur celui de la semaine que l'hôte vient de clore.
    let bilanDu = !!reprise && tableEnLigne?.sorte === 'semaine' && etat().tourDeCampagne!.numero > 1;
    let vecue = semaineAuJournal(etat(), bilanDu);
    let tourVecu: number | null = null;
    // Combien des moments de cette semaine le joueur a lus, avant son bilan.
    let momentsLus = 0;
    // Ce que le journal a dit depuis le dernier geste du joueur, que la scène montre.
    let depuis = 0;
    // Où commence au journal le voyage en cours, que la carte raconte.
    let voyageDepuis = 0;
    // Le lieu que le joueur a choisi sur la carte vue de son camp ; `null` : celui qu'elle choisit.
    let quartier: string | null = null;
    let panneau: PanneauDeLHote = null;
    let refus: string | null = null;
    const journal: Ligne[] = reprise ? journalRelu(o) : [];
    // Les lignes de la visite en cours, que le rapport rendu au monde redonne (`repartir`). MyEdO/game#7558
    const enVisite: Ligne[] = [];
    /** Ce qu'une fenêtre dit en scène. */
    const auDevant = (s: ReturnType<typeof etat>) => (seJoueEnScene() ? { scene: { rencontre: rencontreEnScene(s), gravure: gravureDeLaFouille(s) } } : {});
    const dire = (lignes: readonly Ligne[]) => { (visite ? enVisite : journal).push(...lignes); };
    // Ce que la séquence en cours donne au groupe, dit à l'écran du lieu où elle le rend. MyEdO/game#7459
    let recus: CoupJoue['resultats'] = tableEnLigne?.sorte === 'semaine' ? [{ issue: 'appliquee', evenements: [], journal: fouilleDuTourJoue(etat()) }] : [];
    let recusDits = false;
    /** La partie est-elle entrée dans sa campagne, son groupe fondé : une reprise au départ fixe ne se garde qu'une fois entrée. */
    const commencee = () => joueur.avancement() === 'enCampagne' || (!!reprise && (tableEnLigne ? tableEnLigne.sorte !== 'fondation' : depart !== undefined));
    // La partie se garde dès son départ ; sous une faction, dès la création de son chef commencée ou son premier membre.
    let engagee = !!reprise;
    /** Le groupe de la partie est-il entamé : un membre, ou une création commencée. */
    const entamee = () => joueur.avancement() !== 'sansMembre' || !!etat().creation;
    // Ce que le joueur regarde avant son départ, l'id de son entité : une faction à choisir (`factionAChoisir`), un chef ou un membre de sa bande (`fondationDeScene`).
    let regardee: string | undefined;
    // Ce que le joueur regarde à l'étape de la création ; vide, ce qu'elle a retenu.
    let regarde = '';
    // Vrai tant que quitter perdrait un groupe entamé, hors de toute sauvegarde : la page demande une réponse.
    let abandon = false;
    // En ligne, ses ordres donnés : la carte ou sa bande, que le joueur relit sans plus rien y jouer.
    let lecture: 'carte' | 'bande' | null = null;
    const refusDuGeste = (jeu: Jeu): string | null => (lecture && ('type' in jeu || 'suite' in jeu || 'creation' in jeu) ? t('ecran.table.donnes') : joueur.refusDuJeu(jeu));
    const retirees = avisDesRetraits(stockage, projet);
    let fermerLeLieu: Jeu | null = null;
    // La ville où le groupe peut marcher, et sa promenade en cours.
    let destination: Visite | undefined;
    let balade: { controle: ReturnType<Promenade['ouvrir']>; lieu: string; marchand: boolean } | undefined;
    // Un calcul du tour attend que la page ait peint : aucun geste ne part. MyEdO/game#7392
    let calculDu = false;
    // En ligne, un autre joueur tient l'affaire ou la fenêtre du monde : la suite l'attend (`poursuivre`).
    let ailleurs = false;
    /** Le tour en cours sur la carte du monde `monde`, sur la compagnie `suivie` : en route, ou le lieu qu'elle tient, les
     *  héros `heros` au socle, le journal, le geste `quitter` de l'employeur qu'elle est, et le tour suivant, fermé tant
     *  que la `sequence` du tour se joue. En route dans une histoire, seules les compagnies en marche s'y voient. */
    const surLaCarte = (monde: EcranDeLaCarte['monde'], suivie: string, heros: readonly Entite[], sequence: boolean, quitter: Entite | undefined): EcranDeLaCarte => {
      const ou = monde.compagnies.find((c) => c.id === suivie)?.ou;
      const nomDe = (id: string) => monde.lieux.find((l) => l.id === id)?.nom ?? '';
      const lieuEnVue = ou && 'lieu' in ou ? nomDe(ou.lieu) : undefined;
      const voyage = auJourLeJour() && ou && 'marche' in ou ? ou.marche : null;
      const { employeur } = groupeALaTable(o);
      return {
        titre: {
          nom: lieuEnVue ?? (voyage ? t('ecran.enScene.enRoute', { lieu: nomDe(voyage.vers) }) : 'En route'),
          sous: quandDuMonde(etat().gameTime), marque: voyage ? t('ecran.enScene.jourDeRoute', jourDeRoute(etat(), voyage)) : `${commandes ? 'Semaine' : 'Tour'} ${etat().tourDeCampagne!.numero}`, icone: dessinDeLIcone('expedition/cartographie'),
        },
        monde: voyage ? { ...monde, compagnies: monde.compagnies.filter((c) => 'marche' in c.ou) } : monde, motifs: motifsDesPlans(), rencontres: [], socle: cartesDesHeros(heros, dessins),
        panneaux: [...(employeur ? [{
          id: 'employeur', nom: employeur.label, icone: dessinDeLIcone('expedition/cartographie'),
          contenu: quitter ? dessinerLesElements(quitter.elements, dessins) : glose({ texte: 'Vous pourrez la quitter à son prochain arrêt.' }),
        }] : []), ...(voyage ? [{ id: 'route', nom: 'En chemin', icone: dessinDeLIcone('voyage/boussole'), contenu: journalAuPied(sansRepetition(journal.slice(voyageDepuis).filter((l) => !l.horsRecit)), dessins), aGauche: true as const }] : [{ id: 'journal', nom: 'Journal', icone: dessinDeLIcone('navigation/journal'), contenu: journalAuPied(journal, dessins) }])],
        ...(lecture ? {} : { sortie: observer() }),
        appel: lecture ? { ...observer(), fermee: false } : voyage && sequence ? undefined : { libelle: calculDu ? 'Le tour se joue…' : employeur ? 'Rester avec eux' : voyage ? REPARTIR : 'Tour suivant', attrs: 'data-tour', icone: dessinDeLIcone('interface/fin-du-tour'), fermee: sequence },
        avertissement: refus ?? (garde.enMemoire() ? EN_MEMOIRE : null),
        icones: ICONES_DE_LA_CARTE,
      };
    };
    const observer = (): GesteEnRond => ({ libelle: sortie.libelle, attrs: 'data-observer', icone: dessinDeLIcone('interface/revenir'), fermee: calculDu || !!visite || (!tableEnLigne && !joueur.sauvegardable()) });
    /** Pourquoi la visite ne se quitte pas : le site ouvert, ou dont la rangée ne se connaît qu'à l'entrée. */
    const refusDeRepartir = (): string | null => (visite ? refusDeRendreLaVisite(etat(), visite.visite) : null);
    const rendre = () => {
      section.setAttribute('aria-busy', String(calculDu));
      const s = etat();
      const { lieu, disposition, monde, commerce, pagesDuLieu, duJet, zones: vue } = vueDeGestion(table(), panneau, (_, jeu) => refusDuGeste(jeu));
      const { ici, employeur } = groupeALaTable(table());
      const lieuActuel = joueur.lieu();
      if (balade && !section.hidden) {
        if (refus !== null || lieuActuel !== balade.lieu) balade.controle.fermer();
        else if (disposition === 'marchand') balade.marchand = true;
        else if (balade.marchand && disposition === 'ecranDuLieu') {
          balade.marchand = false;
          section.hidden = true;
          balade.controle.suspendre(false);
        } else if (!balade.marchand || !s.merchant) balade.controle.fermer();
      }
      // En route, avec l'employeur du groupe, ou tant qu'une séquence se joue, la carte du monde, la
      // fenêtre qui tient la main posée dessus ; pendant l'interlude, c'est lui qu'elle garde derrière elle.
      const dit = recitDeLaFenetre(s), aRepris = !!dit && s.partyWiped && !!lireLaSauvegarde(garde, projet, HALTE_SLOT);
      const recit = dit && aRepris
        ? { ...dit, 'recit.titre': dit['recit.titre'].map((e) => ({ ...e, elements: [...e.elements, ligne('suite/halte', t('ecran.enScene.halte'))] })) } : dit;
      const sequence = calculDu || !!(s.pendingCascade || recit);
      const enMarche = employeur ? !disposition || disposition === 'ecranDuLieu' : !ici && !disposition;
      const enInterlude = !!s.interlude && sequence && !calculDu && !recit && !panneau;
      route.hidden = !(commencee() && monde && (lecture ? lecture === 'carte' : !panneau && !enInterlude && (sequence || enMarche)));
      fermerLeLieu = null;
      // Avant son départ, l'histoire se tient au choix de son origine ; un groupe qui se fonde à sa table n'a pas encore de scène.
      const auDepart = !commencee() && enHistoire() && campagne.prets.length > 0;
      section.classList.toggle('en-scene', seJoueEnScene() || (!commencee() && commandes !== null && !!(panneau || joueur.faction())));
      // La semaine se joue, ou le joueur relit la carte, ses ordres donnés.
      // Entre la bataille et ce qu'elle laisse, son issue tient la page.
      const livree = commandes && calculDu && !panneau && !visite && seJoueEnScene() ? batailleLivree(s, vecue) : null;
      if (livree) {
        const issue = livree.victoire ? 'victoire' : 'defaite';
        barre.replaceChildren();
        route.hidden = true;
        afficher({ type: 'repos', refus: null });
        return grandeScene.enFond({ moment: { gravure: `moment-${issue}`, titre: t(`ecran.moment.${issue}`), sousTitre: livree.lieu, dits: [t(`ecran.moment.retour.${issue}`)], suite: null } });
      }
      if (commandes && commencee() && monde && !visite && !auJourLeJour() && (calculDu ? !panneau : lecture === 'carte') && rendreLaCite(s, monde)) return;
      if (commandes && vue['creation.titre'].length) return montrerLaCreation(s, vue, duJet);
      if ((commencee() ? seJoueEnScene() : enHistoire()) && rendreLHistoire({ s, disposition, monde, duJet, vue, ici, suivie: employeur?.id, pagesDuLieu })) return;
      if (panneau && 'fiche' in panneau && vue['fiche.porteur'].length && (seJoueEnScene() || auDepart || (commandes && !commencee()))) return montrerLaFiche(s, panneau.fiche, vue);
      // La fenêtre qui n'est à aucun lieu garde la scène derrière elle.
      if (panneau && (commencee() ? seJoueEnScene() && ici : auDepart)) {
        grandeScene.enFond(null);
        barre.replaceChildren();
        route.hidden = true;
        return afficher({ type: 'panneau', zones: { ...vue, 'journal.lignes': [] }, disposition, refus, monde: null, duJet, ...auDevant(s) });
      }
      grandeScene.cacher();
      const fenetre = {
        type: 'panneau' as const, refus, disposition, duJet, monde: null, ...auDevant(s),
        zones: { ...vue, 'journal.lignes': [], 'groupe.heros': vue['groupe.heros'].filter((h) => h.elements.some((e) => e.type === 'jet')), 'groupe.gestes': [], 'exploration.gestes': [], 'carnet.titre': [], 'carnet.affaires': [], 'carnet.documents': [] },
      };
      if (enInterlude) {
        barre.replaceChildren();
        return afficher(fenetre);
      }
      if (!route.hidden) {
        barre.replaceChildren();
        const suivie = employeur?.id ?? s.compagnieDuGroupe;
        modele = surLaCarte(monde!, suivie, vue['groupe.heros'], sequence, vue['fenetre.corps'].find((e): e is Entite => e.type === 'entite' && e.id === `compagnie/${suivie}`));
        montrerLaCarte(suivie, seJoueEnScene() && !employeur);
        recusDits ||= !sequence;
        const enImages = seJoueEnScene() ? recitEnScene(s) : null;
        if (enImages) return afficher({ type: 'recitDeScene', refus, recit: aRepris ? { ...enImages, suite: [...enImages.suite, t('ecran.enScene.halte')] } : enImages });
        return afficher(recit ? { type: 'recit', refus, zones: recit, surLaCarte: true } : sequence && !calculDu ? { ...fenetre, surLaCarte: true } : { type: 'repos', refus: null });
      }
      const enCampagne = commencee(), faction = enCampagne ? undefined : joueur.faction();
      const aide = garde.enMemoire() ? EN_MEMOIRE : 'Sauvegarde automatique.';
      barre.hidden = faction !== undefined && !panneau;
      if (faction !== undefined && !panneau) {
        const zones = joueur.fondation(), quitter = { id: 'titre', libelle: sortie.libelle, refus: null };
        const dits = [refus, garde.enMemoire() ? EN_MEMOIRE : null, ...retirees.map((l) => l.texte)].filter(Boolean).join(' ') || null;
        if (faction === null) return afficher({ type: 'faction', decor, zones: { 'groupe.factions': vue['groupe.factions'], 'groupe.coeur': vue['groupe.coeur'], ...zones }, refus: dits, pressee: regardee, retour: quitter });
        afficher({ type: 'repos', refus: null });
        grandeScene.montrerLeDepart(s, { fondation: {
          zones, comptes: joueur.comptes(), regardee, refus: dits,
          geste: { id: 'commencer', libelle: t(tableEnLigne ? 'ecran.table.maBandeEstPrete' : 'ecran.fondation.entrer'), refus: joueur.refusDuDepart() },
          retour: !tableEnLigne && joueur.avancement() === 'sansMembre' ? { id: 'factions', libelle: t('ecran.groupe.factions.changer'), refus: null } : quitter,
        } }, joueur.sceneDuDepart());
        return;
      }
      const fermer = disposition === 'ecranDuLieu' && vue['fenetre.gestes'].find((b) =>
        b.type === 'bouton' && !b.refus && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.fenetreFermer);
      fermerLeLieu = fermer && fermer.type === 'bouton' ? fermer.jeu : null;
      const semaine = !commandes && enCampagne && !lecture && !visite && !s.interlude && !panneau && (!disposition || fermerLeLieu) && ici;
      const interlude = semaine ? { nom: 'Une semaine d’interlude', attrs: 'data-interlude' } : undefined;
      const appel = disposition !== 'ecranDuLieu' ? '' : visite ? plaque(REPARTIR, 'data-repartir', { taille: 'appel', armee: !refusDeRepartir(), fermee: !!refusDeRepartir(), icone: dessinDeLIcone('voyage/boussole') }) : lecture ? plaque(sortie.libelle, 'data-observer', { taille: 'appel', armee: true, icone: dessinDeLIcone('interface/revenir') }) : plaque('Tour suivant', 'data-tour', { taille: 'appel', armee: true, icone: dessinDeLIcone('interface/fin-du-tour') });
      destination = enCampagne && !visite && disposition === 'ecranDuLieu' && lieuActuel ? promenade?.destination(lieuActuel) : undefined;
      const parcourir = destination ? plaque('Parcourir à pied', 'data-parcourir') : '';
      const avertissement = garde.enMemoire() ? glose({ texte: aide, variante: 'avertissement' }) : '';
      const auLieu = enCampagne && !panneau && disposition === 'ecranDuLieu';
      // La composition du groupe et sa création tiennent l'écran : leur croix en sort.
      if (!enCampagne) barre.replaceChildren();
      else {
        poserLEcran(barre, monterLeGabarit('enTeteDuGroupe', {
          texte: 'Partie joueur · ' + (ici ?? 'En route') + ' · ' + aide,
          ...(interlude && !auLieu ? { interlude } : {}), ...(lieu ? {} : { sortie: observer() }),
        }, dessins));
      }
      // La page se tient toujours à l'écran du lieu : elle ne montre pas la scène où « Explorer » mène.
      const zones = { ...vue, 'journal.lignes': [...journal, ...enVisite], ...(disposition === 'ecranDuLieu' ? { 'fenetre.gestes': vue['fenetre.gestes'].filter((b) => b !== fermer) } : {}) };
      const recu = auLieu ? gainsDuGroupe(s, recus.flatMap((r) => r.journal)).map((e) =>
        noteDuLieu(dessins, 'Reçu', nomDuKit({ texte: esc(e.nom), taille: 'petit' }) + dessinerLesElements(e.elements, dessins))).join('') : '';
      recusDits ||= auLieu || !sequence;
      // Les dés d'un héros qui vient d'entrer au groupe tiennent la main, devant la page qui le compose (#7589).
      if (!enCampagne && !panneau && !sequence) {
        return afficher({
          type: 'gestion', refus, zones: { ...zones, 'groupe.avis': [...retirees, ...zones['groupe.avis']] },
          depart: abandon ? { nom: joueur.depart(), desc: 'Abandonner la préparation du groupe ?', attend: true, gestes: [{ id: 'continuer', libelle: 'Continuer', refus: null }, { id: 'abandonner', libelle: 'Abandonner', refus: null, icone: 'interface/sortir' }] }
            : { nom: joueur.depart(), desc: sortie.aide, gestes: [{ id: 'commencer', libelle: 'Commencer', refus: joueur.refusDuDepart() }] },
        });
      }
      if (lieu) return afficher({
        type: 'lieu', zones, refus, colonie: domainesDeLaPartie(s).find((d) => d.ici && d.colonie),
        sortie: observer(), avis: avertissement,
      });
      afficher({ type: 'panneau', zones, disposition, refus, monde, commerce, pagesDuLieu, duJet, auLieu: { sortie: observer(), gestes: parcourir + (interlude ? plaque(interlude.nom, interlude.attrs) : ''), appel, avis: recu + avertissement } });
    };
    /** Le geste qui mène à ce que porte le membre `m`, à la page de la compagnie. MyEdO/game#7875 */
    const alleger = (m: NonNullable<DepartEnScene['aAlleger']>) => ({ nom: t('ecran.enScene.alleger', { nom: m.nom }), attrs: `data-alleger="${esc(m.id)}"` });
    /** La fiche `ouverte` en scène, ouverte à sa chose, sinon à la première de son onglet. MyEdO/game#7875 */
    const montrerLaFiche = (s: ReturnType<typeof etat>, ouverte: FicheOuverte, vue: ReturnType<typeof vueDeGestion>['zones']): void => {
      let zones = vue, { objet } = ouverte, ajouts = ficheEnScene(s, ouverte)!;
      if (!zones['fiche.objet'].length && !ajouts.arme) {
        objet = premiereChose(zones, onglet) ?? (onglet === 'progression' ? undefined : premiereChose(zones, 'combat'));
        const fiche = { porteur: ouverte.porteur, objet };
        ajouts = ficheEnScene(s, fiche)!;
        if (!ajouts.arme) ({ zones } = vueDeGestion(table(), { fiche }, (_, jeu) => refusDuGeste(jeu)));
      }
      barre.replaceChildren();
      route.hidden = true;
      afficher({ type: 'repos', refus: null });
      grandeScene.enFond({ fiche: { zones, scene: ajouts, onglet, objet, deroule, refus } });
    };
    /** L'étape de la création que tient la page, le dé qu'elle jette devant elle. MyEdO/game#7875 */
    const montrerLaCreation = (s: ReturnType<typeof etat>, vue: ReturnType<typeof vueDeGestion>['zones'], duJet: ReturnType<typeof vueDeGestion>['duJet']): void => {
      barre.replaceChildren();
      route.hidden = true;
      afficher(vue['fenetre.titre'].length ? { type: 'panneau', zones: { ...vue, 'creation.titre': [], 'journal.lignes': [] }, refus: null, monde: null, duJet, scene: { rencontre: null } } : { type: 'repos', refus: null });
      const ecran = { creation: { zones: vue, regarde, refus } };
      const origines = joueur.origines();
      if (commencee()) grandeScene.enFond(ecran);
      else grandeScene.montrerLeDepart(s, ecran, (origines.find((x) => x.id === origine) ?? origines[0])?.scene ?? joueur.sceneDuDepart());
      section.querySelector('.gs-etapes > .tenu')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
    };
    /** La bourse de la bande, et ce que lui coûte la semaine. */
    const bourseDeLaBande = (s: ReturnType<typeof etat>) => {
      const { argent, semaine } = groupeEnScene(s);
      return { argent, precision: semaine };
    };
    /** La bande au pied de l'écran, chacun ouvrant sa fiche. */
    const auPied = (equipe: NonNullable<ReturnType<typeof enScene>>['equipe']) =>
      equipe.map((h, i) => ({ ...h, attrs: joue({ fiche: { porteur: h.id } }) + (i === 0 ? ` data-touche="${COMMANDES.fiche.touche}"` : '') }));
    /** Montre la cité vue du camp de la bande, sur le plan `monde`, en lecture seule pendant que la semaine se joue ou une fois les ordres
     *  donnés ; `false` : la bande n'a pas de camp. MyEdO/game#7875 */
    const rendreLaCite = (s: ReturnType<typeof etat>, monde: EcranDeLaCarte['monde']): boolean => {
      const cite = citeEnScene(s, monde, quartier);
      if (!cite) return false;
      const lue = calculDu || !!lecture;
      const { ambition = null, but = null } = enScene(s) ?? {};
      barre.replaceChildren();
      route.hidden = true;
      afficher({ type: 'repos', refus: null });
      grandeScene.montrerLaCite(monde, {
        cite: lue ? { ...cite, revenir: null, choisi: { ...cite.choisi, gestes: [] } } : cite, fil: { ambition, but }, semaine: cite.semaine, bourse: bourseDeLaBande(s), equipe: auPied(bandeEnScene(s)),
        outils: lecture ? [{ ...COMMANDES.menu, nom: sortie.libelle, attrs: 'data-observer' }] : calculDu ? [] : [
          { ...COMMANDES.carte, nom: cite.revenir ? 'Fermer' : motDuRetour, attrs: 'data-geste="scene"' },
          { ...COMMANDES.journal, attrs: 'data-ouvrir="carnet"' },
          { ...COMMANDES.compagnie, ...commandes?.compagnie, attrs: 'data-ouvrir="compagnie"' },
          { ...COMMANDES.menu, attrs: `data-geste="${OUVRIR_LE_MENU}"` },
        ],
        rester: lue || cite.revenir ? null : { ...COMMANDES.interlude, attrs: 'data-interlude' },
        remede: !lue && cite.choisi.aAlleger ? alleger(cite.choisi.aAlleger) : null, attente: calculDu ? semaineQuiPasse(s) : null, refus,
      });
      return true;
    };
    /** L'écran de l'histoire du groupe : le choix de son origine puis de qui la vit, sa scène, puis la carte ou le carnet qu'il ouvre d'elle ;
     *  `false` : ce qui tient la main a son propre écran. MyEdO/game#7827 */
    const rendreLHistoire = ({ s, disposition, monde, duJet, vue, ici, suivie, pagesDuLieu }: Pick<ReturnType<typeof vueDeGestion>, 'disposition' | 'monde' | 'duJet' | 'pagesDuLieu'> & {
      s: ReturnType<typeof etat>; vue: ReturnType<typeof vueDeGestion>['zones']; ici: string | undefined; suivie: string | undefined;
    }): boolean => {
      const posee = (v: Parameters<typeof afficher>[0]) => { barre.replaceChildren(); route.hidden = true; afficher(v); };
      const carnet = { ...COMMANDES.journal, attrs: 'data-ouvrir="carnet"', fermee: vue['carnet.titre'].length ? null : 'Rien au journal pour le moment.' };
      if (!commencee()) {
        const { prets } = campagne;
        if (!prets.length || s.creation || panneau) return false;
        const toutes = joueur.origines();
        const choisie = toutes.find((x) => x.id === origine) ?? toutes[0];
        posee({ type: 'repos', refus: null });
        if (!origineDite) {
          grandeScene.montrerLeDepart(s, { origines: { origines: toutes, choisie: choisie.id, refus } }, choisie.scene);
          return true;
        }
        const compose = s.party[0];
        const devant = compose && joueur.devantLOrigine(choisie.id);
        // Un personnage composé pour une autre origine ne tient plus la scène si celle-ci lui est fermée.
        const heros = devant && !devant.refus ? compose : undefined;
        const cree = heros && pret === null;
        // L'assistant complet a refait le héros : le brouillon ne le dit plus.
        if (enComposition && enComposition.heros !== s.party[0]) enComposition = null;
        const retoucher = cree ? joue({ creation: { geste: 'ouvrir', args: [heros.id, choisie.id] } }) : null;
        if (enComposition?.ouvert && cree) {
          const { brouillon, volet } = enComposition;
          const { peuples, lignees, classes, metiers } = joueur.choixDuPersonnage(brouillon);
          const { peuple, metier, forts, porte } = joueur.presentation(heros);
          const { nom, texte } = volet === 'peuple' ? peuple : metier;
          grandeScene.montrerLeDepart(s, { composition: {
            volet, ...(volet === 'peuple' ? { entrees: peuples, sous: lignees } : { entrees: classes, sous: metiers }),
            heros: { id: heros.id, nom: heros.label, qui: joueur.quiEst(heros) }, sexe: brouillon.apparence.sex ?? 'M',
            recit: { titre: nom, texte }, forts, porte, selonLui: devant!.selonLui, commencer: choisie.id, retoucher: retoucher!, refus,
          } }, choisie.scene);
          return true;
        }
        const montre = prets.find((p) => heros && p.id === pret);
        const perd = compose && pret === null ? `${compose.label} sera perdu : cliquez encore pour le remplacer.` : undefined;
        const ouvrant = (p: { refus: string | null }) => (p.refus ? { refus: p.refus } : perd ? { perd } : {});
        grandeScene.montrerLeDepart(s, { personnages: {
          personnages: [
            cree ? { nom: heros.label, sous: joueur.quiEst(heros), attrs: enComposition ? 'data-geste="composer"' : '', choisi: true }
              : { nom: 'Créer un personnage', sous: choisie.reserve ?? 'Son peuple, son métier, son nom', attrs: 'data-geste="creer"', choisi: false, ...(perd ? { perd } : {}) },
            ...prets.map((p) => ({ nom: p.nom, sous: joueur.quiEstPret(p), attrs: `data-pret="${esc(p.id)}"`, choisi: p === montre, ...ouvrant(joueur.devantLOrigine(choisie.id, p)) })),
          ],
          heros: heros ? { id: heros.id, nom: heros.label, qui: joueur.quiEst(heros) } : null,
          recit: montre ? { titre: montre.nom, texte: montre.desc } : cree ? { titre: heros.label, texte: joueur.quiEst(heros) } : { titre: choisie.titre, texte: choisie.desc },
          selonLui: heros ? devant!.selonLui : null,
          commencer: choisie.id, retoucher, refus,
        } }, choisie.scene);
        return true;
      }
      // Une fouille se tient jusqu'à ce qu'elle soit lue (`data-fouille-lue`), après le deuil des morts, avant le bilan.
      const v = !calculDu && !s.interlude && (ici || s.dialogue) ? enScene(s, aborde) : null;
      const recu = recus.flatMap((r) => r.journal), fouille = !v || v.conversation || disposition ? null : fouilleEnScene(s, recu);
      const moments = bilanDu ? momentsDeLaSemaine(s, vecue).slice(momentsLus) : [];
      const suiteDuMoment = (reste: boolean): string => t(reste ? 'ecran.moment.suite' : bilanDu ? 'ecran.moment.suite.bilan' : 'ecran.enScene.poursuivre');
      if (bilanDu && (!fouille || moments[0]?.genre === 'mort') && !calculDu && !panneau && !disposition && ouvert !== 'carnet') {
        posee({ type: 'repos', refus: null });
        const [moment] = moments;
        if (moment) {
          grandeScene.enFond({ moment: { ...moment, gravure: GRAVURE_DU_MOMENT[moment.genre], suite: { touche: 'Entrée', nom: fouille ? t('ecran.moment.suite.fouille') : suiteDuMoment(moments.length > 1), attrs: 'data-moment-lu' } } });
          return true;
        }
        grandeScene.enFond({ bilan: { bilan: bilanDeLaSemaine(s, vecue), refus, journal: carnet, suite: { touche: 'Entrée', nom: 'Semaine suivante', attrs: 'data-bilan-lu' } } });
        return true;
      }
      // En ligne, sa fin lue, le joueur tient encore la table.
      const fin = calculDu || panneau || ouvert === 'carnet' || ((auJourLeJour() || tableEnLigne) && !disposition) ? null : finDeCampagneEnScene(s);
      if (fin) {
        grandeScene.enFond(null);
        posee({ type: 'recitDeScene', refus, recit: fin });
        return true;
      }
      if (semaine && !semaine.page.lancee() && !calculDu && !panneau) {
        posee({ type: 'repos', refus: null });
        grandeScene.enFond({ semaine: laSemaineEnVue(semaine) });
        return true;
      }
      if (semainePassee && calculDu) {
        posee({ type: 'repos', refus: null });
        grandeScene.enFond({ semaine: { ...semainePassee, attente: semaineQuiPasse(s) } });
        return true;
      }
      if (!v) return false;
      const auLieu = disposition === 'ecranDuLieu';
      if (ouvert === 'carte' && monde && !panneau && (!disposition || auLieu) && rendreLaCite(s, monde)) return true;
      if (ouvert === 'carte' && monde && !panneau && (!disposition || auLieu)) {
        grandeScene.cacher();
        barre.replaceChildren();
        route.hidden = false;
        const compagnie = suivie ?? s.compagnieDuGroupe;
        const carte = surLaCarte(monde, compagnie, vue['groupe.heros'], false, undefined);
        const revenir: GesteEnRond = { libelle: motDuRetour, attrs: 'data-geste="scene"', icone: dessinDeLIcone('interface/revenir') };
        modele = {
          ...carte, socle: [], titre: { ...carte.titre, marque: undefined }, ...(auJourLeJour() || campEnScene(s) ? { sortie: undefined, appel: { ...revenir, fermee: false } } : { sortie: revenir }),
          partir: (lieu) => {
            const d = departEnScene(s, lieu);
            if (!d) return '';
            return (d.aAlleger ? plaque(esc(alleger(d.aAlleger).nom), alleger(d.aAlleger).attrs, { armee: true }) : plaque(esc(d.geste), `data-partir="${esc(lieu)}"`, { armee: true, fermee: d.refus !== null, titre: esc(d.refus ?? '') }))
              + glose({ texte: esc(d.refus ?? [...(d.surLeChamp ? ['Dans la ville'] : []), ...precisionsDuDepart({ ...d, vivres: null })].join(' · ')) });
          },
        };
        montrerLaCarte(compagnie, true);
        afficher({ type: 'repos', refus: null });
        return true;
      }
      if ((auLieu && !v.conversation) || (panneau && !s.dialogue)) return false;
      if (!s.merchant) regard = REGARD_NEUF;
      const comptoir = disposition === 'marchand' ? comptoirEnScene(s, regard) : null;
      if (comptoir) {
        posee({ type: 'repos', refus: null });
        grandeScene.enFond({ comptoir: { comptoir, sortie: t(v.commande ? 'ecran.comptoir.revenirAuCamp' : 'ecran.comptoir.sortir'), refus } });
        return true;
      }
      const recrutement = sujet === 'recrues' && v.conversation ? joueur.fondation() : null;
      if (recrutement?.['fondation.titre'].length && recrutement['fondation.recrues'].length) {
        posee({ type: 'repos', refus: null });
        grandeScene.enFond({ fondation: { zones: recrutement, comptes: joueur.comptes(), regardee, refus, geste: null, retour: { id: 'recrues-vues', libelle: t('ecran.comptoir.revenirAuCamp'), refus: null } } });
        return true;
      }
      if (ouvert === 'carnet' && vue['carnet.titre'].length && !disposition) {
        grandeScene.enFond(null);
        posee({ type: 'panneau', zones: vue, monde: null, refus, auCarnet: () => { ouvert = null; rendre(); } });
        return true;
      }
      const versLaCarte = { ...COMMANDES.carte, nom: commandes?.carte?.nom ?? COMMANDES.carte.nom, attrs: 'data-ouvrir="carte"' };
      const fermer = { ...COMMANDES.menu, nom: 'Fermer', attrs: 'data-geste="scene"' };
      const nuit = { ...COMMANDES.nuit, attrs: 'data-geste="nuit"' };
      const plaquesDuLieu = (touches: string) => (Object.keys(PLAQUES_DU_LIEU) as PageDuLieu[]).flatMap((p, i) => ((p === 'garder' || v.commande) && pagesDuLieu[p]({}) ? [{ touche: touches[i], nom: t(PLAQUES_DU_LIEU[p]), attrs: `data-page-du-lieu="${p}"` }] : []));
      if (ouvert === 'compagnie' ? !disposition : ouvert === 'roles' && disposition === 'preparatifs') {
        const { nom, membres, prets, vivres, nominations, repartir } = groupeEnScene(s);
        const choisi = membres.find((m) => m.id === membre) ?? membres[0];
        if (choisi) {
          const enRoute = ouvert === 'roles';
          const hommes = troupesDe(membres).find(([m]) => m.troupe === troupe);
          const combattre = prets === membres.length ? 'tous prêts à se battre' : `${enLettres(prets)} prêt${prets > 1 ? 's' : ''} à se battre`;
          const placeDuChoisi = zonesDeLaFiche(s, { porteur: choisi.id })['fiche.porteur'][0]?.elements ?? [];
          const rangs = ([{ id: 'mener', commande: COMMANDES.chef, dite: COMMANDES.chef.nom }, { id: 'lieutenant', commande: COMMANDES.lieutenant, dite: null }] as const).flatMap(({ id, commande, dite }) => {
            const b = elementDe(placeDuChoisi, 'bouton', id);
            return b && !b.presse ? [{ ...commande, nom: dite ?? b.libelle, attrs: joue(b.jeu), fermee: b.refus }] : [];
          });
          posee({ type: 'repos', refus: null });
          grandeScene.enFond({ compagnie: {
            nom, membres, choisi: choisi.id, troupe: hommes ? troupe : null, renvoyer, route: enRoute, refus, dit: enRoute ? null : journal.slice(depuis).filter(deScene).pop()?.texte, commun: enCommun(s, hommes?.map((m) => m.id) ?? [choisi.id]),
            rang: elementDe(placeDuChoisi, 'choix', 'rang'), rangDansLaBande: enRoute ? undefined : placeDuChoisi.find((e): e is Puce => e.type === 'puce' && e.id.startsWith('rang-de-bande/')),
            faits: [...(membres.length > 1 ? [`${enLettres(membres.length, true)} membres, ${combattre}`] : []), ...(vivres === null ? [] : [joursDeVivres(vivres)]), ...(nominations?.libres && !enRoute ? [t(nominations.libres > 1 ? 'ecran.bande.places' : 'ecran.bande.unePlace', { n: nominations.libres })] : [])],
            bourse: bourseDeLaBande(s),
            outils: enRoute ? [{ ...fermer, nom: 'Retour au départ' }] : [...(repartir ? [{ ...COMMANDES.repartir, attrs: joue(repartir.jeu), fermee: repartir.refus }] : []), ...(v.captif || !auJourLeJour() ? [] : [nuit]), ...(auJourLeJour() ? [] : [...plaquesDuLieu('TGV'), ...(visite ? [] : [versLaCarte])]), fermer],
            gestes: enRoute ? [] : [...rangs, { ...COMMANDES.donner, attrs: `data-donner="${esc(choisi.id)}"` }, { ...COMMANDES.renvoyer, attrs: 'data-renvoyer', fermee: choisi.renvoi.refus }],
            suite: enRoute ? null : { ...COMMANDES.fiche, nom: hommes ? 'Voir leurs fiches' : 'Voir sa fiche', attrs: joue({ fiche: { porteur: (hommes?.[0] ?? choisi).id } }) },
          } });
          return true;
        }
      }
      if (ouvert === 'lieuTenu' && !disposition) {
        grandeScene.enFond(null);
        posee({ type: 'panneau', disposition: 'ecranDuLieu', zones: { ...vue, 'journal.lignes': [] }, monde: null, refus, pagesDuLieu, duJet, ...auDevant(s), quitterLeLieu: () => { ouvert = null; rendre(); } });
        return true;
      }
      const offre = vue['fenetre.corps'].filter((e) => /^(recrutement|candidat)\/|^(affiche|retour)$/.test(e.id));
      if (disposition === 'preparatifs' && elementDe(offre, 'ligne', 'recrutement/poste')) {
        const { membres, bourse, places } = groupeEnScene(s);
        posee({ type: 'repos', refus: null });
        grandeScene.enFond({ recrutement: { offre, membres, refus, bagages: [bourse, places] } });
        return true;
      }
      const dialogue = !!v.conversation;
      // Vue de son camp, la semaine se choisit sur la carte ; d'un quartier où la bande passe, on revient d'abord.
      const camp = visite ? null : campEnScene(s);
      const quand = camp ? `${camp.semaine.titre} · ${camp.semaine.dates}` : v.quand;
      if (dialogue || !disposition) posee({ type: 'repos', refus: null, menu: menuDeLaPage(stockage, projet, s, (jeu) => 'quitter' in jeu, [], enPause(s, [v.lieu, quand].filter(Boolean).join(' · '))) });
      else posee({ type: 'panneau', refus, disposition, duJet, monde: null, zones: { ...vue, 'journal.lignes': [] }, surLaCarte: true, ...auDevant(s), rolesDeRoute: groupeEnScene(s).membres.some((m) => m.roles.length) ? 'data-ouvrir="roles"' : undefined });
      const apresLaBataille = fouille && batailleLivree(s, vecue);
      const trouvaille = v.conversation?.site === undefined ? null : trouvailleEnScene(s, recu);
      const gagne = new Set((fouille?.trouvaille ?? trouvaille) && lignesDuJournal(s, 0, recu.filter(ditUnBien), null).lignes.map((l) => l.texte));
      recusDits ||= dialogue || (!disposition && !fouille);
      const { depart, aborder } = visite ? {} : v.but ?? {};
      const aLaTable = tableEnLigne ? [{ ...COMMANDES.table, attrs: 'data-observer' }] : [];
      const aRemedier = depart?.aAlleger ? null : v.sorties.find((x) => refus !== null && x.depart.refus === refus)?.depart.aAlleger;
      const clos = v.chapitre?.id ?? null;
      if (chapitreLu === undefined || clos === null) chapitreLu = clos;
      const debout = new Set(bandeEnScene(s).map((m) => m.id));
      const auPlan = !camp || v.captif ? null : camp.revenir ? { ...COMMANDES.agir, nom: camp.revenir.nom, attrs: joue(camp.revenir.jeu), fermee: camp.revenir.refus, precisions: [] }
        : { ...versLaCarte, precisions: [t('ecran.cite.aPortee', { n: camp.aPortee, s: pluriel(camp.aPortee) })] };
      grandeScene.montrer(s, {
        chapitre: clos !== chapitreLu && !dialogue && !disposition ? { titre: t('ecran.enScene.chapitre'), faites: v.chapitre!.faites, suite: { ...COMMANDES.agir, nom: t('ecran.enScene.poursuivre'), attrs: `data-chapitre-lu="${esc(clos!)}"` } } : null,
        bourse: bourseDeLaBande(s),
        scene: { ...v, quand, conversation: v.conversation && conversationParSujet(v.conversation, sujet), ...(visite ? { sorties: [] } : {}) },
        outils: [
          ...(v.captif || visite || (camp && !camp.revenir) ? [] : [versLaCarte]),
          carnet,
          { ...COMMANDES.compagnie, ...commandes?.compagnie, attrs: 'data-ouvrir="compagnie"' },
          { ...COMMANDES.menu, attrs: `data-geste="${OUVRIR_LE_MENU}"` },
        ],
        equipe: auPied(camp ? v.equipe.filter((h) => debout.has(h.id)) : v.equipe),
        pied: [
          { ...COMMANDES.noms, attrs: 'data-noms' },
          ...(auJourLeJour() ? [
            ...plaquesDuLieu('TGO'),
            ...(!v.captif && v.sommeil ? [nuit] : []),
          ] : v.captif ? aLaTable : [
            ...(visite ? [{ ...COMMANDES.agir, nom: REPARTIR, attrs: 'data-repartir', fermee: refusDeRepartir() }] : []),
            ...offresDuLieu(s).map(({ id, nom, refus }, i) => ({ touche: TOUCHES_DU_LIEU[i], nom, fermee: refus, attrs: `data-offre="${esc(id)}"` })),
            ...(camp?.quartiers ? [{ ...COMMANDES.quartiers, attrs: `data-ouvrir="carte" data-quartier="${esc(camp.id)}"` }] : []),
            ...(visite ? [] : aLaTable),
          ]),
        ],
        semaine: !auPlan ? [] : [
          { ...auPlan, precision: auPlan.precisions.join(' · '), gravure: GRAVURE_DU_CHOIX[camp?.revenir ? 'camp' : 'cite'], designe: 'data-entree' },
          { ...COMMANDES.interlude, nom: t(camp?.revenir ? 'ecran.cite.resterIci' : 'ecran.cite.rester'), precision: t('ecran.cite.rester.effet'), gravure: GRAVURE_DU_CHOIX.camp, attrs: 'data-interlude' },
        ],
        mener: auPlan ? null : depart?.aAlleger ? { ...COMMANDES.agir, ...alleger(depart.aAlleger), precisions: [depart.refus!] }
          : depart ? { ...COMMANDES.agir, nom: depart.geste, attrs: `data-partir="${esc(depart.lieu)}"`, fermee: depart.refus, precisions: precisionsDuDepart(depart) }
          : aborder ? { ...COMMANDES.agir, nom: aborder.geste, attrs: joue(aborder.jeu), precisions: [] }
            : v.captif ? { ...COMMANDES.agir, nom: t('ecran.enScene.captivite'), attrs: 'data-interlude', precisions: [] } : null,
        nouvelles: sansRepetition(journal.slice(depuis).filter(deScene)).map((l) => l.texte).filter((texte) => !gagne.has(texte) && (!v.but || !texte.endsWith(v.but.titre))).slice(-3),
        trouvaille,
        fouille: fouille && { ...fouille, lieu: fouille.lieu.nom, apres: apresLaBataille && t(`ecran.moment.fouille.${apresLaBataille.victoire ? 'victoire' : 'defaite'}`), suite: { touche: 'Entrée', nom: suiteDuMoment(moments.length > 0), attrs: 'data-fouille-lue' } },
        fenetre: !dialogue && !!disposition,
        refus: disposition && !dialogue ? null : refus,
        remede: aRemedier && alleger(aRemedier),
      }, chemin, dialogue ? null : decorDuLieu(s, fouille?.lieu.id));
      chemin = [];
      if (!fouille) {
        if (s.scene!.id !== sceneVue) voile.lever(v.lieu === null ? undefined : { titre: v.lieu, sous: v.quand });
        sceneVue = s.scene!.id;
      }
      return true;
    };
    /** Ce que la partie `s`, arrêtée à `sous`, dit au menu qui la suspend. */
    const enPause = (s: ReturnType<typeof etat>, sous: string): PartieEnPause => {
      const { membres, prets, argent } = groupeEnScene(s);
      const refus = refusDeGarder(s), aJour = !visite && refus === null;
      return {
        sous, reglesDuJeu: projet.composition.regles, catalogue: s.catalogue, bourse: { argent, precision: `${enLettres(membres.length, true)} membre${membres.length > 1 ? 's' : ''}, ${enLettres(prets)} prêt${prets > 1 ? 's' : ''}` },
        garde: tableEnLigne ? null : gardeDeLaPartie(garde, projet, {
          aJour, auJourLeJour: auJourLeJour(), refus: visite ? 'Finissez votre visite d’abord.' : refus, sauver: () => campagne.sauver(o, new Date().toISOString()), reprendre: (autre) => { fermer(); retour(autre); },
        }),
        sortie: { nom: tableEnLigne ? sortie.libelle : `Revenir à ${sortie === SORTIES.carte ? 'la carte' : 'l’écran titre'}`, touche: 'T', attrs: joue({ quitter: true }), precision: tableEnLigne ? null : aJour ? 'La partie est déjà gardée' : 'Elle reprendra à sa dernière sauvegarde' },
      };
    };
    const recevoir = (resultats: CoupJoue['resultats']) => {
      const raison = refusDesResultats(table(), resultats);
      if (raison) throw new Error(raison);
    };
    /** Rend au monde la visite en cours, dont le tour reprend. */
    const repartir = () => {
      const close = visite!;
      visite = null;
      enVisite.length = 0;
      if (tableEnLigne?.rendue) {
        ailleurs = true;
        return tableEnLigne.rendue(close.derivee);
      }
      poserLeCoup(close.rendre(panneau));
    };
    /** Joue la fermeture de la fenêtre qui tient la main ; `false` si elle n'en offre aucune. */
    const fermerLaFenetre = (): boolean => {
      const fermer = vueDeGestion(table(), panneau, () => null).zones['fenetre.gestes'].find((b) => b.type === 'bouton' && !b.refus && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.fenetreFermer);
      if (fermer?.type !== 'bouton') return false;
      poserLeCoup(jouerLeJeu(table(), fermer.jeu, panneau));
      return true;
    };
    /** Rouvre l'écran du lieu où se tient le groupe quand rien ne tient la main. */
    const seTenirAuLieu = () => {
      const s = etat();
      if (!commencee() || s.partyWiped || panneau || s.interlude || s.travelPlan || !groupeALaTable(table()).ici) return;
      const disposition = fenetreADessiner(s)?.disposition;
      if (seJoueEnScene()) {
        const lieu = joueur.lieu();
        if (lieu === enPlace) {
          // L'écran du lieu ne s'ouvre que sur qui le groupe aborde.
          if (disposition === 'ecranDuLieu' && !enScene(s, aborde)?.conversation) fermerLaFenetre();
          return;
        }
        if (disposition && disposition !== 'ecranDuLieu') return;
        // Une partie sauvée hors de toute scène la rejoint par l'écran de son lieu, que rien n'a ouvert.
        if (!disposition && !s.scene) poserLeCoup(joueur.ouvrirLeLieu(panneau));
        if ((disposition || !s.scene) && !fermerLaFenetre()) return;
        enPlace = lieu;
        if (auJourLeJour() && joueur.sauvegardable()) ecrireLaSauvegarde(garde, projet, HALTE_SLOT, campagne.sauver(o, new Date().toISOString()));
        return;
      }
      if (disposition) return;
      poserLeCoup(jouerLeJeu(table(), { type: NOM_DE_VERBE.ouvrirLeLieu, args: [] }, panneau));
    };
    const poserLeCoup = (c: CoupJoue) => {
      panneau = c.panneau;
      if (c.resultats.length) sujet = null;
      dire(c.journal);
      if (!visite) vecue.entrees.push(...c.resultats.flatMap((r) => r.journal.flatMap((l) => (l.de === 'journal' ? [l.entree] : []))));
      if (recusDits) { recus = []; recusDits = false; }
      recus.push(...c.resultats);
      chemin.push(...marcheEnScene(etat(), c.resultats));
      recevoir(c.resultats);
    };
    /** Joue le tour du monde, par à-coups ; le groupe en histoire en regagne sa scène. MyEdO/game#5982 ; MyEdO/game#7827 */
    const jouerLeTour = function* (): Generator<void, void> {
      const coup = yield* joueur.tourSuivant(panneau);
      enPlace = undefined;
      ouvert = null;
      poserLeCoup(coup);
    };
    /** Tient la semaine de la bande : la page qui la prépare quand l'interlude est ouvert, puis, passée, son tour, en ligne les ordres de ce
     *  joueur ; `true` : la suite s'en charge. MyEdO/game#7875 */
    const suivreLaSemaine = (): boolean => {
      if (!semaine && etat().interlude && !visite) ouvrirLaSemaine();
      if (!semaine?.page.lancee() || !semaine.page.avancer(poserLeCoup, panneau)) return false;
      semaine = null;
      bilanDu = auJourLeJour();
      if (bilanDu) return false;
      if (tableEnLigne) ordonner(tableEnLigne);
      else if (etat().reglageDuTour?.depuisLeCamp) calculer(jouerLeTour);
      else ouvert = 'carte';
      return ouvert !== 'carte';
    };
    /** Ouvre la page de la semaine, son chef choisi. */
    const ouvrirLaSemaine = () => {
      ouvert = null;
      semaine = { page: preparerLaSemaine(o, campagne), choisis: bandeEnScene(etat()).slice(0, 1).map((m) => m.id), volet: 'ordre' };
    };
    const laSemaineEnVue = ({ page, choisis, volet }: NonNullable<typeof semaine>): VueDeLaSemaine => {
      const s = etat();
      return { semaine: page.enVue(choisis), choisis, volet, commun: enCommun(s, choisis), nominations: groupeEnScene(s).nominations, attente: null, refus };
    };
    /** La semaine qui commence se compte de l'instant présent. */
    const commencerLaSemaine = () => {
      bilanDu = false;
      semainePassee = null;
      retenirLaBande();
      vecue = semaineNeuve(etat());
      momentsLus = 0;
      tourVecu = etat().tourDeCampagne?.numero ?? null;
    };
    /** Suit le tour du monde : une partie qui commence, une semaine que le monde vient de clore. */
    const suivreLeTour = () => {
      if (!commencee() || auJourLeJour()) return;
      const { tourDeCampagne } = etat();
      if (tourVecu === null) {
        if (reprise) tourVecu = tourDeCampagne!.numero;
        else commencerLaSemaine();
      } else bilanDu ||= tourDeCampagne!.numero !== tourVecu;
    };
    /** Joue la première affaire du tour en attente : une rencontre aux dés du monde ou, le groupe s'y battant, dans l'écran
     *  de combat, qui en rend l'issue au monde ; ou la visite de site que la page ouvre. MyEdO/game#7024 */
    const jouerLAffaire = function* (): Generator<void, void> {
      const r = joueur.affaire(panneau)!;
      if ('siege' in r) return laisserA(r.siege, 'affaire');
      if ('sansJoueur' in r) return poserLeCoup(yield* r.sansJoueur);
      if (r.visite !== null) {
        visite = r;
        return recevoir(r.recus);
      }
      const { derivee, recus, joueurs, rendre: clore } = r;
      if (tableEnLigne?.partagee && joueurs.length > 1) {
        ailleurs = true;
        return tableEnLigne.partagee({ derivee, recus, rendre: (issue) => clore(issue, panneau) });
      }
      // Le combat a la page : le calcul qui le suit la repeint.
      section.removeAttribute('aria-busy');
      grandeScene.cacher();
      voile.lever();
      ouvrirLeCombat(combat, { vie, enScene: reglesEnScene, partie: derivee, dessins: dessinsDeLaPage(() => derivee.partie.etat()), stockage, recus, fin: ({ issue }) => voile.couvrir(() => tenter(() => {
        if (!tableEnLigne?.rendue) return poserLeCoup(clore(issue, panneau));
        ailleurs = true;
        tableEnLigne.rendue(derivee, issue);
      })) });
    };
    /** L'affaire ou la fenêtre du monde se joue chez le joueur du siège `siege`. */
    const laisserA = (siege: number, sorte: 'affaire' | 'jet') => {
      ailleurs = true;
      tableEnLigne!.ailleurs!(siege, sorte);
    };
    /** Ferme la partie joueur et rend la page à l'observation. */
    const quitter = () => {
      if (tableEnLigne) return tableEnLigne.montrer();
      fermer();
      retour();
    };
    const fermer = () => {
      balade?.controle.fermer();
      semaine?.page.fermer();
      afficher({ type: 'repos', refus: null });
      controle.abort();
      o.partie.fermer();
    };
    /** Joue `agir` et ce qui le suit sans le joueur : les fenêtres que personne ne tient, le combat ouvert, la visite rendue,
     *  l'affaire due (`calculer`, puis de nouveau cette suite), puis sauve et dessine. MyEdO/game#7392 */
    const jouer = (agir: () => void) => {
      try {
        agir();
        if (ailleurs) return;
        if (tableEnLigne?.sorte === 'jet') return rendre();
        if (visite && partieFinie(etat())) return jouer(repartir);
        if (commencee() && etat().screen === 'menu') {
          const halte = lireLaSauvegarde(garde, projet, HALTE_SLOT);
          if (halte) ecrireLaSauvegarde(garde, projet, AUTO_SLOT, halte);
          return quitter();
        }
        poserLeCoup(joueur.sansJoueur(panneau, table()));
        // Un dé lancé depuis la fiche se lance devant elle, pas derrière.
        if (panneau && 'fiche' in panneau && etat().pendingCascade) panneau = null;
        if ((auJourLeJour() && !panneau) || desDuMondeDOffice()) poserLeCoup(joueur.sansDecision(panneau));
        suivreLeTour();
        if (bilanDu && seJoueEnScene() && !visite && !panneau && !tableEnLigne?.ailleurs) jouerSansLeJoueur(o, panneau, poserLeCoup);
        if (etat().battle) {
          balade?.controle.fermer();
          grandeScene.cacher();
          voile.lever();
          ouvrirLeCombat(combat, { vie, enScene: reglesEnScene, partie: table(), dessins, stockage, recus: [], fin: (f) => voile.couvrir(() => tenter(() => dire(lignesSuivantes(table(), f.journal)))) });
        }
        if (combatOuvert()) return;
        if (seJoueEnScene() && !panneau && suivreLaSemaine()) return;
        const siege = tableEnLigne?.ailleurs && !visite ? joueur.siegeDeLaFenetre() : null;
        if (siege !== null) return laisserA(siege, 'jet');
        if (!visite && affaireEnAttente(etat())) return calculer(jouerLAffaire);
        if (auJourLeJour() && !panneau && joueur.tourDu()) return calculer(jouerLeTour);
        // Au jour le jour, le groupe prend ce qu'on lui remet : la scène le dit, la fiche le passe d'un héros à l'autre.
        if (auJourLeJour() && !panneau && etat().pendingLoot) fermerLaFenetre();
        seTenirAuLieu();
        tableEnLigne?.jouee(o);
        engagee ||= commencee() || (joueur.faction() !== undefined && entamee());
        if (!tableEnLigne && engagee && !visite && joueur.sauvegardable()) {
          ecrireLaSauvegarde(garde, projet, AUTO_SLOT, campagne.sauver(o, new Date().toISOString()));
        }
      } catch (e) {
        refus = e instanceof Error ? e.message : String(e);
      }
      rendre();
    };
    /** Joue `agir`, un calcul long du tour, une fois peinte la carte qui l'annonce : par à-coups, entre lesquels la page
     *  reste vivante, d'une traite sans `Worker` (jsdom). MyEdO/game#7392 ; MyEdO/game#7689 */
    const calculer = (agir: () => Iterator<void, void>) => {
      let travail: Iterator<void, void> | undefined;
      calculDu = true;
      if (section.getAttribute('aria-busy') !== 'true') rendre();
      let dessinee = performance.now();
      const suivre = () => {
        const fin = typeof Worker === 'undefined' ? Infinity : performance.now() + A_COUP_MS[document.visibilityState];
        let suite: (() => void) | null = null;
        calculDu = false;
        try {
          travail ??= agir();
          do if (travail.next().done) suite = () => {};
          while (!suite && performance.now() < fin);
        } catch (e) {
          suite = () => { throw e; };
        }
        if (suite) return jouer(suite);
        calculDu = true;
        if (commandes && performance.now() - dessinee > NOUVELLES_MS) {
          rendre();
          dessinee = performance.now();
        }
        setTimeout(suivre);
      };
      void apresLaPeinture(suivre);
    };
    /** Mène le geste `geste` du joueur quand il a la main ; en ligne, ce que la table remet n'attend pas le voile. */
    const prendre = (geste: () => void) => {
      if (combatOuvert() || calculDu || (!tableEnLigne && voile.tenu())) return;
      refus = null;
      depuis = journal.length;
      chemin = [];
      geste();
    };
    const tenter = (agir: () => void) => prendre(() => jouer(agir));
    const consulter: ServiceDeVisite = (lieu, service) => {
      const active = balade;
      if (!active || active.lieu !== lieu || joueur.lieu() !== lieu) return { refus: 'Cet établissement est dans un autre quartier. Rejoignez-le avec le groupe depuis la carte.' };
      const { disposition, zones } = vueDeGestion(o, panneau, () => null);
      const entite = zones['fenetre.corps'].find((e) => e.id === 'service/' + service);
      if (disposition !== 'ecranDuLieu' || entite?.type !== 'entite') {
        return { refus: 'Cet établissement ne propose aucun service au groupe pour le moment.' };
      }
      const offres = entite.elements
        .filter((b): b is Bouton => b.type === 'bouton' && 'type' in b.jeu && b.jeu.type === NOM_DE_VERBE.prendreLOffre)
        .map(({ id, libelle, refus, jeu }) => ({
          id, libelle, refus,
          prendre: () => {
            if (refus !== null || balade !== active || !section.hidden) return;
            tenter(() => {
              active.controle.suspendre(true);
              section.hidden = false;
              if (joueur.lieu() !== lieu) throw new Error('Le groupe a quitté ce quartier.');
              poserLeCoup(jouerLeJeu(o, jeu, panneau));
            });
          },
        }));
      return offres.length ? { offres } : { refus: 'Aucune offre n’est disponible dans cet établissement.' };
    };
    const resoudre = () => prendre(() => calculer(jouerLeTour));
    /** Donne les ordres de la semaine à la table `t` : tenir, à qui n'en a pas reçu ; rien si la partie n'a pas la main. */
    const ordonner = (t: TableDeLaSession) => {
      if (combatOuvert() || calculDu) return;
      tenter(() => {
        joueur.tenirLesAutres(panneau).forEach(poserLeCoup);
        poserLeCoup(joueur.ouvrirLeLieu(panneau));
        const raison = joueur.refusDOrdonner();
        if (raison) throw new Error(raison);
      });
      if (refus !== null) return;
      ouvert = null;
      poserLeCoup(joueur.ouvrirLeLieu(panneau));
      t.ordonnee();
    };
    /** Joue `agir`, le départ du groupe, sous le voile, puis résout le tour ; un départ qui se prépare ouvre d'abord ses
     *  préparatifs, dont la validation repasse ici. MyEdO/game#7827 */
    const prendreLaRoute = (agir: () => void) => voile.passer(() => {
      ouvert = null;
      prendre(() => calculer(function* () {
        voyageDepuis = journal.length;
        agir();
        if (!auJourLeJour()) joueur.tenirLesAutres(panneau).forEach(poserLeCoup);
        if (!etat().preparation) yield* jouerLeTour();
      }));
    });
    /** Joue `mener`, l'ordre du groupe, puis finit la semaine, en ligne celle de ce joueur ; ses autres compagnies tiennent. MyEdO/game#7875 */
    const ordonnerLeGroupe = (mener: () => void) => {
      if (!tableEnLigne) return prendreLaRoute(mener);
      tenter(mener);
      if (refus === null) ordonner(tableEnLigne);
    };
    /** Mène le groupe vers le lieu `lieu` : dans sa ville sur-le-champ, sous le voile, ailleurs par son ordre
     *  (`ordonnerLeGroupe`). MyEdO/game#7827 ; MyEdO/game#7875 */
    const partir = (lieu: string) => {
      const d = departEnScene(etat(), lieu);
      if (!d || voile.tenu()) return;
      const { refus } = d;
      if (refus !== null) return tenter(() => { throw new Error(refus); });
      const mener = () => poserLeCoup(joueur.partir(lieu, panneau));
      if (!d.surLeChamp) return ordonnerLeGroupe(mener);
      voile.passer(() => {
        ouvert = null;
        // Dans la ville, l'arrivée se voit : la scène montre le nouveau lieu, pas les pas du groupe.
        tenter(() => {
          mener();
          depuis = journal.length;
        });
      });
    };
    const prendreLePret = (id: string) => tenter(() => {
      poserLeCoup(joueur.prendre(id, panneau));
      pret = id;
      enComposition = null;
    });
    /** Le héros du brouillon `brouillon` tient la scène, au volet `volet` de sa composition ; un nom que le joueur n'écrit
     *  pas se tire, le `noms`-ième. */
    const composer = (brouillon: Brouillon, volet: 'peuple' | 'metier', noms = enComposition?.noms ?? 0) => {
      poserLeCoup(joueur.menerPar(brouillon.label || !noms ? brouillon : joueur.sousUnAutreNom(brouillon, noms), panneau));
      enComposition = { brouillon, heros: etat().party[0], volet, ouvert: true, noms };
    };
    /** Mène le groupe hors de sa scène vers le lieu `lieu` : à pied jusqu'à la sortie qui y mène, d'où il part (`partir`)
     *  si rien ne l'a retenu en chemin ; sur-le-champ depuis la carte. MyEdO/game#7827 */
    const sortir = (lieu: string) => {
      const d = departEnScene(etat(), lieu);
      const seuil = ouvert || !d || d.refus !== null ? undefined : enScene(etat())?.sorties.find((x) => x.depart.lieu === d.par);
      if (!seuil || sansChemin(etat(), seuil.pos)) return partir(lieu);
      marcher(seuil.pos);
      if (combatOuvert() || calculDu || !arrive(seuil.pos)) return;
      grandeScene.aLArrivee(() => partir(lieu));
    };
    /** Quitte la composition du groupe, une fois l'abandon confirmé quand le groupe entamé n'est pas gardé. */
    const laisser = () => {
      abandon = !engagee && entamee();
      if (abandon) rendre();
      else quitter();
    };
    /** Rouvre la partie neuve sous le cœur `coeur` pour la faction `faction`, à la graine que rend `demande`, dont le refus
     *  se dit ; rien si elle l'a déjà. */
    const rouvrir = (demande: ReturnType<typeof coeurARouvrir>, coeur: ReturnType<typeof joueur.coeur>, faction: string | undefined) => {
      if (!demande) return;
      if ('refus' in demande) throw new Error(demande.refus);
      balade?.controle.fermer();
      o.partie.fermer();
      joueur = ouvrirLaPartieJoueur(campagne, { depart, graine: demande.graine, coeur, factions: faction === undefined ? undefined : [faction] });
      ({ o } = joueur);
      panneau = null;
      journal.length = enVisite.length = 0;
    };
    brancher((jeu) => ('quitter' in jeu ? laisser() : semaine && !panneau && !semaine.page.lancee() && semaine.page.prendre(jeu, semaine.choisis) ? rendre() : 'type' in jeu && jeu.type === NOM_DE_VERBE.cliquerLaCase ? marcher(...(jeu.args as Parameters<typeof marcher>))
      : auJourLeJour() && 'type' in jeu && jeu.type === NOM_DE_VERBE.fenetreValider && etat().preparation ? prendreLaRoute(() => poserLeCoup(jouerLeJeu(table(), jeu, panneau)))
      : seJoueEnScene() && !auJourLeJour() && 'type' in jeu && jeu.type === NOM_DE_VERBE.ordonner ? ordonnerLeGroupe(() => poserLeCoup(jouerLeJeu(o, jeu, panneau))) : tenter(() => {
      if ('coeur' in jeu) return rouvrir(coeurARouvrir(etat(), jeu.coeur), jeu.coeur, joueur.faction() ?? undefined);
      if ('faction' in jeu) {
        regardee = `faction/${jeu.faction}`;
        return rouvrir(factionARouvrir(etat(), jeu.faction), joueur.coeur(), jeu.faction);
      }
      const raison = refusDuGeste(jeu);
      if (raison) throw new Error(raison);
      // Un geste déroulé reste ouvert tant que la fiche ne change pas de porteur ; celui qui se confirme se referme.
      if (deroule === 'poser-le-butin' || !(panneau && 'fiche' in panneau) || ('fiche' in jeu && jeu.fiche?.porteur !== panneau.fiche.porteur)) deroule = '';
      renvoyer = false;
      const la = joueur.lieu();
      if ('creation' in jeu && jeu.creation?.geste === 'ouvrir') joueur.ouvrirLaCreation(panneau).forEach(poserLeCoup);
      poserLeCoup(jouerLeJeu(table(), jeu, panneau));
      if (!visite) refus = joueur.suivre(jeu, panneau, poserLeCoup);
      if (seJoueEnScene() && joueur.lieu() !== la) ouvert = null;
      if (semaine && 'type' in jeu && jeu.type === NOM_DE_VERBE.designerLeLieutenant) semaine = { ...semaine, choisis: [String(jeu.args[0])], volet: 'ordre' };
      // Les recrues se présentent, et restent devant le groupe tant qu'il en engage. MyEdO/game#7875
      if ('type' in jeu && (jeu.type === NOM_DE_VERBE.prendreLOffre || jeu.type === NOM_DE_VERBE.changerDeCompagnie)) sujet = 'recrues';
    })), (reglage) => tenter(() => {
      const reprise = jouerLeReglage(table(), stockage, reglage, panneau);
      if (reprise) poserLeCoup(reprise);
    }));
    addEventListener('keydown', (e) => {
      if (!section.hidden && !combatOuvert()) presserDevant(section, e);
      if (e.key !== 'Enter' || e.defaultPrevented || section.hidden || route.hidden || (e.target as Element | null)?.closest?.('button, a, input, textarea, select, dialog, .pause')) return;
      route.querySelector<HTMLElement>('[data-touche="Entrée"]:enabled')?.click();
    }, { signal: vie });
    section.addEventListener('click', (e) => { regarde = (e.target as Element).closest<HTMLElement>('[data-detail]')?.dataset.detail ?? regarde; }, { capture: true });
    section.addEventListener('click', (e) => {
      const cible = e.target as Element;
      if (cible.closest('[data-detail]:not([data-jeu], [aria-disabled])')) return rendre();
      if (cible.closest('[data-parcourir]') && destination && promenade && !balade && !combatOuvert()) {
        const lieu = joueur.lieu();
        if (!lieu) return;
        section.hidden = true;
        const controle = promenade.ouvrir({ ...destination, climat: joueur.climat, service: consulter, auPoste: presenceAuPoste(etat) }, () => {
          balade = undefined;
          section.hidden = false;
          section.querySelector<HTMLElement>('[data-parcourir]')?.focus();
        });
        balade = { controle, lieu, marchand: false };
        return;
      }
      if (cible.closest('[data-geste="continuer"]')) {
        abandon = false;
        return rendre();
      }
      if (cible.closest('[data-observer]:enabled, [data-geste="abandonner"]')) return quitter();
      if (cible.closest('[data-geste="commencer"]:enabled')) return tableEnLigne ? tableEnLigne.fondee() : tenter(() => {
        if (!enHistoire()) joueur.commencer(poserLeCoup);
      });
      if (cible.closest('[data-geste="titre"]')) return quitter();
      if (cible.closest('[data-geste="factions"]')) return tenter(() => rouvrir({ graine: etat().suiteDesBrouillons.graine }, joueur.coeur(), undefined));
      if (cible.closest('[data-geste="recrues-vues"]')) {
        sujet = null;
        return rendre();
      }
      const vise = cible.closest<HTMLElement>('.rang-des-ecus [data-a="presse"], [data-regarde]');
      if (vise) {
        regardee = vise.dataset.regarde ?? vise.dataset.id;
        return rendre();
      }
      const debut = cible.closest<HTMLElement>('[data-origine]')?.dataset.origine;
      if (debut) {
        origine = debut;
        return rendre();
      }
      const commence = cible.closest<HTMLElement>('[data-commencer]')?.dataset.commencer;
      if (commence) return tenter(() => {
        const non = joueur.refusDuDepart();
        if (non) throw new Error(non);
        joueur.commencer(poserLeCoup, commence);
      });
      if (cible.closest('[data-geste="scene"]')) {
        ouvert = null;
        return tenter(() => { if (fermerLeLieu) poserLeCoup(jouerLeJeu(o, fermerLeLieu, panneau)); });
      }
      if (cible.closest('[data-moment-lu]')) {
        momentsLus++;
        return rendre();
      }
      if (cible.closest('[data-bilan-lu]')) return tenter(commencerLaSemaine);
      if (semaine && !calculDu) {
        const { page, choisis } = semaine;
        const pris = cible.closest<HTMLElement>('[data-semaine-membres]')?.dataset.semaineMembres?.split(',');
        const volet = cible.closest<HTMLElement>('[data-semaine-volet]')?.dataset.semaineVolet as typeof semaine.volet | undefined;
        if (pris || volet) {
          semaine = { page, choisis: pris ?? choisis, volet: volet ?? 'ordre' };
          return rendre();
        }
        if (cible.closest('[data-semaine-plan]')) return tenter(() => page.enVue(choisis).choix.plan!.jeux.forEach((jeu) => poserLeCoup(jouerLeJeu(o, jeu, panneau))));
        if (cible.closest('[data-semaine-rester]')) {
          page.fermer();
          semaine = null;
          return rendre();
        }
        if (cible.closest('[data-semaine-passer]:not([aria-disabled="true"])')) return prendre(() => {
          retenirLaBande();
          semainePassee = laSemaineEnVue({ page, choisis, volet: 'ordre' });
          calculer(function* () { yield page.lancer(); });
        });
      }
      const dit = cible.closest<HTMLElement>('[data-sujet]');
      if (dit) {
        sujet = (dit.dataset.sujet || null) as SujetDeConversation | null;
        return rendre();
      }
      if (cible.closest('[data-fouille-lue]')) {
        recus = [];
        depuis = journal.length;
        return rendre();
      }
      const lu = cible.closest<HTMLElement>('[data-chapitre-lu]')?.dataset.chapitreLu;
      if (lu !== undefined) {
        chapitreLu = lu;
        return rendre();
      }
      const regarde = cible.closest<HTMLElement>('[data-regard]')?.dataset.regard;
      if (regarde) {
        regard = { ...regard, ...(JSON.parse(regarde) as Partial<RegardAuComptoir>) };
        refus = null;
        return rendre();
      }
      const aProgresser = cible.closest<HTMLElement>('[data-a-progresser]')?.dataset.aProgresser;
      if (aProgresser) {
        onglet = 'progression';
        deroule = '';
        panneau = { fiche: { porteur: aProgresser } };
        return rendre();
      }
      const versLOnglet = cible.closest<HTMLElement>('[data-onglet-de-fiche]')?.dataset.ongletDeFiche;
      if (versLOnglet && panneau && 'fiche' in panneau) {
        onglet = versLOnglet as OngletDeFiche;
        deroule = '';
        panneau = { fiche: { porteur: panneau.fiche.porteur } };
        return rendre();
      }
      const aDerouler = cible.closest<HTMLElement>('.gs-fiche [data-a="presse"]')?.dataset.id;
      if (aDerouler) {
        deroule = deroule === aDerouler ? '' : aDerouler;
        return rendre();
      }
      const auQuartier = cible.closest<HTMLElement>('[data-quartier]')?.dataset.quartier;
      if (auQuartier !== undefined) {
        quartier = auQuartier;
        if (!cible.closest('[data-ouvrir]')) return rendre();
      } else if (cible.closest('[data-ouvrir="carte"]')) quartier = null;
      const aOuvrir = cible.closest<HTMLElement>('[data-ouvrir]')?.dataset.ouvrir;
      const choisi = cible.closest<HTMLElement>('[data-membre-en-scene]')?.dataset.membreEnScene;
      if (choisi) return tenter(() => { membre = choisi; troupe = null; renvoyer = false; });
      const versLaTroupe = cible.closest<HTMLElement>('[data-troupe-en-scene]')?.dataset.troupeEnScene;
      if (versLaTroupe) return tenter(() => { troupe = versLaTroupe; renvoyer = false; });
      if (cible.closest('[data-renvoyer]')) return tenter(() => { renvoyer = !renvoyer; });
      const donneur = cible.closest<HTMLElement>('[data-donner]')?.dataset.donner;
      if (donneur) return tenter(() => {
        onglet = 'possessions';
        deroule = 'donner';
        panneau = { fiche: { porteur: donneur } };
      });
      const charge = cible.closest<HTMLElement>('[data-alleger]')?.dataset.alleger;
      if (charge) return tenter(() => {
        if (fermerLeLieu) poserLeCoup(jouerLeJeu(o, fermerLeLieu, panneau));
        ouvert = 'compagnie';
        aborde = troupe = null;
        membre = charge;
        renvoyer = false;
      });
      if (cible.closest('[data-page-du-lieu]')) return tenter(() => { ouvert = 'lieuTenu'; });
      if (aOuvrir) return tenter(() => {
        ouvert = aOuvrir as typeof ouvert;
        aborde = null;
      });
      const offre = cible.closest<HTMLElement>('[data-offre]')?.dataset.offre;
      if (offre) return tenter(() => {
        aborde = offre;
        poserLeCoup(jouerLeJeu(table(), offresDuLieu(etat()).find((x) => x.id === offre)!.jeu, panneau));
      });
      if (cible.closest('[data-geste="nuit"]')) return tenter(() => poserLeCoup(joueur.nuit(panneau)));
      const dite = cible.closest<HTMLElement>('[data-origine-dite]')?.dataset.origineDite;
      if (dite !== undefined) {
        origine = dite || origine;
        origineDite = dite !== '';
        if (enComposition) enComposition = { ...enComposition, ouvert: false };
        const tenue = o.partie.etat().party.length > 0 && !joueur.devantLOrigine(origine!).refus;
        const premier = origineDite && !tenue && campagne.prets.find((p) => !joueur.devantLOrigine(origine!, p).refus);
        return premier ? prendreLePret(premier.id) : rendre();
      }
      if (cible.closest('[data-geste="creer"]')) return tenter(() => {
        const depuis = campagne.prets.find((p) => p.id === pret) ?? campagne.prets.find((p) => !joueur.devantLOrigine(origine!, p).refus)!;
        pret = null;
        composer(joueur.aComposer(origine!, depuis), 'metier');
      });
      const volet = cible.closest<HTMLElement>('[data-volet-du-heros]')?.dataset.voletDuHeros;
      if (enComposition && (volet || cible.closest('[data-geste="composer"]'))) {
        enComposition = { ...enComposition, ouvert: true, volet: (volet ?? enComposition.volet) as 'peuple' | 'metier' };
        return rendre();
      }
      if (enComposition && cible.closest('[data-geste="autre-nom"]')) {
        const { brouillon, volet: montre, noms } = enComposition;
        return tenter(() => composer({ ...brouillon, label: '' }, montre, noms + 1));
      }
      const auChoix = cible.closest<HTMLElement>('[data-choix]')?.dataset;
      if (auChoix && enComposition) {
        const { brouillon, volet: montre } = enComposition;
        const choix = auChoix.choix as ChoixDuPersonnage;
        const suivant = joueur.apresLeChoix(brouillon, choix, auChoix.choisi!);
        if (choix !== 'classe') return tenter(() => composer(suivant, montre));
        enComposition = { ...enComposition, brouillon: suivant };
        return rendre();
      }
      const pris = cible.closest<HTMLElement>('[data-pret]')?.dataset.pret;
      if (pris) return prendreLePret(pris);
      const vers = cible.closest<HTMLElement>('[data-partir]:not(:disabled)')?.dataset.partir;
      if (vers) return sortir(vers);
      if (cible.closest('[data-tour]')) return tableEnLigne ? ordonner(tableEnLigne) : resoudre();
      if (cible.closest('[data-repartir]:enabled')) return tenter(repartir);
      if (cible.closest('[data-interlude]')) tenter(() => {
        if (fermerLeLieu) poserLeCoup(jouerLeJeu(o, fermerLeLieu, panneau));
        if (seJoueEnScene()) ouvrirLaSemaine();
        else poserLeCoup(joueur.semaine(panneau));
      });
    });
    // Un nom proposé se remplace d'une frappe.
    section.addEventListener('focusin', (e) => (e.target as Element).closest<HTMLInputElement>('[data-champ="nom-du-heros"]')?.select(), { signal: vie });
    section.addEventListener('change', (e) => {
      const nom = (e.target as Element).closest<HTMLInputElement>('[data-champ="nom-du-heros"]');
      if (!nom || !enComposition) return;
      const { brouillon, volet } = enComposition;
      tenter(() => composer({ ...brouillon, label: nom.value.trim() }, volet));
    }, { signal: vie });
    tenter(() => { if (tableEnLigne && reprise && (tableEnLigne.sorte ?? 'semaine') === 'semaine' && joueur.avancement() !== 'enCampagne' && joueur.lieu()) joueur.entrer(poserLeCoup); });
    return {
      partie: o,
      /** Montre la session, ouverte à `quoi` une fois ses ordres donnés, et ce que la table lui refuse. */
      montrer(quoi: typeof lecture, refusDeLaTable: string | null = null) {
        lecture = quoi;
        refus = refusDeLaTable;
        section.hidden = false;
        if (!combatOuvert()) rendre();
      },
      /** Laisse l'écran à la table. */
      cacher() {
        afficher({ type: 'repos', refus: null });
        section.hidden = true;
      },
      entrer: () => tenter(() => joueur.commencer(poserLeCoup)),
      resoudre,
      finAilleurs: () => joueur.finAilleurs(),
      /** Joue au monde le geste `type` du siège `siege` ; ce qu'il a joué, que `poursuivre` suit. */
      auSiege: (siege: number, type: string, args: readonly unknown[]): CoupJoue => joueur.auSiege(siege, type, args, panneau),
      /** Rend au monde l'affaire que porte la partie `save`, jouée par un autre joueur ; ce qu'elle y a joué. */
      rendreLAffaire: (save: PartieEnvoyee['save'], issue?: RencontreClose['issue']): CoupJoue => joueur.rendreLAffaire(save, issue, panneau),
      /** Joue la suite, que rien ne retient plus ailleurs, après le coup `coup` ou celui que rend un travail long. */
      poursuivre(coup?: CoupJoue | Generator<void, CoupJoue>) {
        ailleurs = false;
        if (coup && 'next' in coup) return prendre(() => calculer(function* () { poserLeCoup(yield* coup); }));
        tenter(() => { if (coup) poserLeCoup(coup); });
      },
      fermer() {
        fermer();
        section.remove();
      },
    };
  };
  const depuisLaCarte = (section: HTMLElement, depart: string, nom: string, retour: Retour, autre?: LancementDePartie['reprise']) => {
    const ouvrir = (lancement: LancementDePartie) => { session(section, lancement, retour, SORTIES.carte); };
    if (autre) return ouvrir({ depart, reprise: autre });
    const reprise = lireLaSauvegarde(garde, projet, AUTO_SLOT);
    if (!reprise) return ouvrir({ depart, graine: graine() });
    const accueil = document.createElement('div');
    section.append(accueil);
    poserLEcran(accueil, monterLeGabarit('annonce', {
      titre: 'Partie joueur', texte: 'La partie joueur est distincte de votre observation. Un nouveau départ remplacera sa sauvegarde.',
      reponses: [{ nom: 'Reprendre', attrs: 'data-reprendre' }, { nom: 'Nouvelle partie à ' + nom, attrs: 'data-nouvelle' }, { nom: 'Retour à la carte', attrs: 'data-observer' }],
    }, dessinsDeLaPage(() => { throw new Error('annonce : aucune partie'); })));
    accueil.addEventListener('click', (e) => {
      const cible = e.target as Element;
      if (cible.closest('[data-observer]')) retour();
      if (cible.closest('[data-reprendre]')) ouvrir({ depart, reprise });
      if (cible.closest('[data-nouvelle]')) ouvrir({ depart, graine: graine() });
    });
  };
  return {
    jeu: projet, garde, reglesEnScene, depuisLaCarte,
    lancer: (section: HTMLElement, depart: string | undefined, reprise: ReturnType<PartieDeCampagne['sauver']> | null, retour: Retour) => { session(section, reprise ? { depart, reprise } : { depart, graine: graine() }, retour, SORTIES.titre); },
    /** Ouvre sous `section` la partie `lancement` d'un joueur à la table `table`. MyEdO/game#5325 */
    enLigne: (section: HTMLElement, lancement: LancementDePartie, table: TableDeLaSession) => session(section, lancement, () => {}, SORTIES.enLigne, table),
  };
}
