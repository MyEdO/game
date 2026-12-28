/** L'état d'un pont et ce qui en tient ses parties, son catalogue et ses sessions. */
import type { ErreurDePage } from '../../../src/lib/tracesDePage';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import type { Catalogue, EntreesDeLaPartie, Livre, Regard, ResultatDeLAppel, SessionDEdition, SessionDuCompendium, entreesDesFiches } from '../../../src/noyau';
import type { PanneauDeLHote } from '../../../src/hote/elements';
import type { RosterDuJeu, RosterMontre } from '../../../src/hote/roster';
import type { OuvertureDuSalon } from '../../../src/hote/salon';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { ErreurDeGeste, type ouvrirLeLancement, valider } from '../../../src/hote/partie';
import type { Stockage } from '../../../src/lib/stockage';
import type { ContenuDUnJeu, catalogueDeLaPartie } from '../../../src/hote/contenu';
import type { Salon } from './salonDuReseau';
import type { reglesDuStockage } from '../../../src/hote/reglesMaison';
import type { ZonesDeLaSuite } from '../../../src/hote/ecran/ensemble';
import type { ModelesServis } from './decors';
import type { MondePublie, SourceDuMonde } from './monde';
import type { jouerLaTransaction } from '../../../src/hote/compendium';

/** Une erreur de la page (`error`, `unhandledrejection`) ou du réseau, relevée entre deux appels de `erreursGlobales`. */
export type ErreurGlobale = Omit<ErreurDePage, 'pile'>;

/** Une partie que le pont tient (`tenir`) ; `miroir` : celle d'un invité assis, reflet de la partie de l'hôte ;
 *  `avis` : les avis de l'hôte sur elle (sauvegarde élaguée, session du salon), que sa prochaine `Suite` ou sa
 *  clôture dit. */
export type Tenue = PartieDeLHote & {
  file: ResultatDeLAppel[];
  refusRecus: string[];
  avis: string[];
  refusPrioritaire: boolean;
  aDire: boolean;
  miroir: boolean;
  pas: number;
  panneau: PanneauDeLHote;
  roster: RosterMontre;
  regard: Regard;
};

/** Pose l'ouverture `o`, et lève le drapeau de la partie ouverte. */
export const poserLOuverture = (pont: EtatDuPont, o: OuvertureDuSalon): void => {
  pont.ouverture = o;
  if (pont.ouverte) pont.ouverte.aDire = true;
};

/** Le catalogue que le pont sert : celui de la partie qu'il tient, sinon celui de l'hôte sous la composition du contenu
 *  et les règles du joueur. */
export const catalogueDuPont = (pont: EtatDuPont): Catalogue => (pont.ouverte ?? pont.jonction)?.partie.etat().catalogue ?? composerLeJeu({ ...pont.contenu.composition, regles: pont.regles });

/** Remet le catalogue que le pont sert (`catalogueDuPont`) aux sessions de l'éditeur et du Compendium. */
export const remettreLesSessions = (pont: EtatDuPont): void => {
  const cat = catalogueDuPont(pont);
  if (pont.codex) pont.codex = { ...pont.codex, catalogue: cat };
  if (pont.edition) pont.edition = { ...pont.edition, session: { ...pont.edition.session, catalogue: cat } };
};

/** Recompose le catalogue de la partie tenue sous sa composition, puis remet le catalogue du pont aux sessions
 *  (`remettreLesSessions`), après qu'une écriture du Compendium a remplacé la bibliothèque de l'hôte. */
export const remettre = (pont: EtatDuPont): void => {
  const tenue = (pont.ouverte ?? pont.jonction)?.partie;
  tenue?.recomposer(composerLeJeu(tenue.etat().catalogue.composition));
  remettreLesSessions(pont);
};

export const demarree = (pont: EtatDuPont) => {
  if (!pont.ouverte) throw new ErreurDeGeste('validation', 'aucune partie : demarrer ou ouvrir d’abord');
  return pont.ouverte;
};

/** Refuse `methode`, qui ouvre une partie, quand une partie est ouverte ou qu'un salon se rejoint. */
export const sansPartie = (pont: EtatDuPont, methode: string): void => {
  valider(!pont.ouverte, `${methode} : une partie est ouverte ; quitter d’abord`);
  valider(!pont.jonction, `${methode} : un salon se rejoint ; quitter le salon d’abord`);
};

/** L'état d'un pont, que ses méthodes lisent et changent. */
export interface EtatDuPont {
  readonly stockage: Stockage | null;
  readonly contenu: ContenuDUnJeu<Livre>;
  /** Vrai quand l'hôte sait demander à nouveau la recette d'un décor (`retablirDecors`). */
  readonly secoursDesDecors: boolean;
  /** Le catalogue commun et les scénarios de test que le jeu remet (`catalogueDeLaPartie`). */
  readonly catalogueDesScenarios: ReturnType<typeof catalogueDeLaPartie>;
  /** Les entrées des fiches de dossier que le jeu remet, servies à la session d'édition que le pont ouvre. */
  readonly entreesServies: ReturnType<typeof entreesDesFiches>;
  /** Le roster du jeu du pont dans son stockage, `null` sans stockage (MyEdO/game#5218). */
  readonly rosterDuJeu: RosterDuJeu | null;
  /** Le service `persisterLeHeros` du pont, celui de toutes ses parties : le héros déjà au roster du jeu y est mis à
   *  jour, sous le catalogue de la partie (#3041). */
  readonly persisterLeHeros: EntreesDeLaPartie['persisterLeHeros'];
  /** Le salon du pont, sur la partie ouverte ; aucun sans réseau. */
  readonly salon: Salon | null;
  /** Les levées hors d'un appel de Godot, que `erreursGlobales` rend et vide. */
  readonly erreurs: ErreurGlobale[];
  /** Les règles maison du joueur, lues au stockage, écrites par les réglages : celles des parties qu'il ouvre ou
   *  rejoint. Sans stockage, elles restent pour la session. */
  regles: ReturnType<typeof reglesDuStockage>;
  ouverte: Tenue | null;
  /** La partie que le pont tient pendant qu'il rejoint un salon, avant que son joueur soit assis (méthode `salon`). */
  jonction: Tenue | null;
  /** Les lignes des miroirs clos que `nouvelles` dira (`quittee`), le rang de la suivante et le jour dit
   *  (`lignesDuJournal`), `null` sans clôture à dire. */
  quittee: { lignes: ZonesDeLaSuite['journal.lignes']; rang: number; jour: number | null } | null;
  /** Le rang du prochain avis (`lignesDesAvis`), unique sur toutes les parties du pont et `quittee` : un avis n'est pas
   *  une entrée du journal, il ne compte pas au rang des lignes du journal (`PartieDeLHote.lignes`, `quittee.rang`). */
  rangDesAvis: number;
  /** Le numéro du premier jeton de la prochaine partie : celui qui suit le dernier de la partie quittée (`quitter`). */
  premierJeton: number;
  /** L'ouverture du salon que le pont tient, hors de la partie. */
  ouverture: OuvertureDuSalon;
  /** Les manifestes et les modèles du dernier `modeles`, que `composer` et les corps de la vue lisent. */
  modeles: ModelesServis | null;
  /** Les mondes rendus et leur révision, tenue par source le temps d'une publication et de ses replis. */
  readonly mondesPublies: Partial<Record<SourceDuMonde, MondePublie>>;
  revisionDuMonde: number;
  /** La session de l'éditeur de carte (`editer`) et la couche du dernier monde qu'elle a rendu. */
  edition: { session: SessionDEdition; coucheRendue: number } | null;
  /** La session du Compendium (`compendium`), `null` avant qu'il s'ouvre. */
  codex: SessionDuCompendium | null;
  /** La transaction du Compendium jouée sur sa bibliothèque candidate, dont l'hôte n'a pas rendu l'issue de l'écriture
   *  disque ; elle survit à la réouverture du Compendium. */
  enAttente: Extract<ReturnType<typeof jouerLaTransaction>, { ok: true }> | null;
  /** Ce qui construit le lancement de la dernière scène mise à l'essai par l'éditeur, que `demarrer { essai }` ouvre. */
  essai: Parameters<typeof ouvrirLeLancement>[2] | null;
}

/** Les méthodes d'un sujet du pont, par nom : chacune lit son entrée `json` et rend sa réponse. */
export type MethodesDuPont = Record<string, (pont: EtatDuPont, json?: string | null) => object>;
