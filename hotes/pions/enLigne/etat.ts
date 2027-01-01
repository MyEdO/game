/** La partie en ligne d'un joueur : ce qu'il en voit, ce que l'hôte tient du monde, et ce qui s'en lit. */
import type { PortsDuSalon, creerLeSalon } from '../../../src/hote/coop/salon';
import type { joueurDeCampagne } from '../joueurDeCampagne';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import type { PartieDeCampagne } from '../../../src/hote/partieDeCampagne';
import type { EtatDeLaTable, MondeGarde, PartieRendue, SorteDePartie } from '../../../src/hote/coop/protocol';
import type { JeuQuiRelitSesSauvegardes } from '../../../src/hote/sauvegardes';
import type { installerLaPage } from '../page';
import type { Sauvegarde } from './garde';
import type { OuvertureDuSalon } from '../../../src/hote/salon';
import { type BandeDuMonde, bandeFinie, type coeurDuMonde, hoteFini, siegesAttendus } from '../../../src/hote/bandesEnLigne';
import type { BataillePartagee } from '../../../src/hote/bataillePartagee';
import type { Reflet } from '../reflet';
import type { monterLaGestion } from '../pageDeGestion';
import { semaineZeroDue } from '../guide';
import type { gestesDuClic } from '../gestesDuClic';
import { ecrireLeTexte } from '../../../src/lib/stockage';
import { garanti } from '../../../src/lib/garanti';
import { type TableVue, factionsEnLigne } from '../../../src/hote/table';
import { t } from '../../../src/i18n';

/** Ce que la page demande au navigateur pour le salon. */
export type ReseauDeLaPage = Omit<PortsDuSalon, 'abonner' | 'bandes'>;
export type Session = ReturnType<ReturnType<typeof joueurDeCampagne>['enLigne']>;

export type Partie = PartieDeLHote['partie'];

/** Ce que la page donne à la partie en ligne. */
export interface Accueil {
  campagne: PartieDeCampagne;
  reprise: MondeGarde | null;
  jeu: JeuQuiRelitSesSauvegardes;
  duGroupe: ReturnType<typeof joueurDeCampagne>;
  reseau: ReseauDeLaPage;
  poser: ReturnType<typeof installerLaPage>;
  graine: () => number;
  decor: readonly string[];
  salle: HTMLElement;
  vie: AbortSignal;
  nouvelleSection: () => HTMLElement;
  retour: () => void;
}
/** La dernière table rejointe : son code, le nom que le joueur y porte, et la partie qu'il y joue. */
interface Garde { code: string; nom: string; id: string; save: Sauvegarde | null }

/** Ce que ce joueur voit et joue de la partie en ligne, et ce que l'hôte tient du monde. */
export interface EtatDeLaLigne {
  ecran: 'salon' | 'factions' | 'table' | 'session';
  ouverture: OuvertureDuSalon;
  table: EtatDeLaTable | null;
  avis: string | null;
  regardee?: string;
  /** La partie qui porte le réseau : la neutre, puis chez l'hôte le monde. */
  courante: Partie;
  desabonner: (() => void) | null;
  /** Ce que joue ce joueur : chez l'hôte, sa bande au monde ; chez un invité, la partie reçue, `rendue` une fois rendue,
   *  `close` une fois au monde : elle se relit, elle ne se joue plus. */
  monde: Session | null;
  sienne: { id: string; sorte: SorteDePartie; session: Session; rendue: Omit<PartieRendue, 'id'> | null; close: boolean } | null;
  /** La semaine 0 que ce joueur joue chez lui, avant de fonder sa bande. MyEdO/game#5215 */
  semaineZero: Session | null;
  /** Ce que l'hôte tient du monde : ses règles et son niveau de difficulté, ses bandes de joueurs par faction, celles que leur joueur dit prêtes, la
   *  cité ouverte, les semaines où il a donné ses ordres et demandé la résolution, les parties trop grosses. */
  coeur: ReturnType<typeof coeurDuMonde>;
  niveau: string | null;
  bandes: Map<string, BandeDuMonde>;
  pretes: Set<string>;
  tropGrosses: Set<number>;
  enCite: boolean;
  ordonnee: number;
  resolue: number;
  enService: boolean;
  /** L'affaire ou la fenêtre du monde que joue un autre siège, partie chez lui ou non encore. */
  chez: { siege: number; sorte: 'affaire' | 'jet'; envoyee: boolean } | null;
  /** La bataille que des joueurs se livrent, chez l'hôte qui la tient ; ce que ce joueur en voit, s'il s'y bat. */
  bataille: BataillePartagee | null;
  reflet: Reflet | null;
  /** Les participants d'une campagne reprise que l'hôte attend encore, ni revenus ni confiés ; le monde gardé cette semaine, et
   *  qui l'a reçu. */
  attendusEncore: Set<number>;
  mondeDeLaSemaine: { semaine: number; save: Sauvegarde } | null;
  gardiens: Set<string>;
}
export interface PartieEnLigne extends Omit<Accueil, 'poser' | 'vie'>, EtatDeLaLigne, Pick<ReturnType<typeof monterLaGestion>, 'afficher'> {
  page: AbortSignal;
  neutre: Partie;
  controle: AbortController;
  cle: string;
  garde: Garde;
  salon: ReturnType<typeof creerLeSalon>;
  /** Ce qu'un invité demande au monde dans la fenêtre qu'il y tient. */
  demandes: ReturnType<typeof gestesDuClic>;
}

export const garder = (ligne: PartieEnLigne, changement: Partial<Garde>): void => {
  Object.assign(ligne.garde, changement);
  ecrireLeTexte(ligne.reseau.stockage(), ligne.cle, JSON.stringify(ligne.garde));
};
export const net = (ligne: PartieEnLigne) => ligne.courante.etat().net;
export const semaineDuMonde = (ligne: PartieEnLigne) => garanti(ligne.courante.etat().tourDeCampagne, 'tourDeCampagne', 'tour du monde').numero;
export const maPlace = (ligne: PartieEnLigne) => ligne.table?.places.find((p) => p.siege === net(ligne).mySeat);

/** La bande de la faction `faction` a-t-elle fini la campagne au monde de cet hôte ? */
export const finie = (ligne: PartieEnLigne, faction: string | undefined): boolean => {
  const bande = faction === undefined ? undefined : ligne.bandes.get(faction);
  return !!bande && bandeFinie(ligne.courante, bande);
};

/** Ce que le monde attend du siège `siege`, sous la faction `faction` s'il en tient une ; `fini` : sa bande a fini. */
export const attendu = (ligne: PartieEnLigne, siege: number, faction: string | undefined): SorteDePartie | 'fini' | null => {
  if (!ligne.monde) return null;
  if (ligne.chez?.siege === siege) return ligne.chez.sorte;
  if (ligne.bataille?.joueurs().includes(siege)) return 'bataille';
  if (siege === 0 ? hoteFini(ligne.courante) : finie(ligne, faction)) return 'fini';
  if (faction === undefined) return null;
  if (!ligne.enCite) return ligne.pretes.has(faction) ? null : 'fondation';
  return (siege === 0 ? ligne.ordonnee !== semaineDuMonde(ligne) : siegesAttendus(ligne.courante).includes(siege)) ? 'semaine' : null;
};

export const enCours = (ligne: PartieEnLigne) => garanti(ligne.bataille, 'bataille', 'bataille de l’hôte');
export const factions = (ligne: PartieEnLigne) => factionsEnLigne(ligne.neutre.etat(), tableVue(ligne))['groupe.factions'];
export const factionDuSiege = (ligne: PartieEnLigne, siege: number) => garanti(ligne.table?.places.find((p) => p.siege === siege)?.faction, String(siege), 'faction du siège');
export const bandeDuSiege = (ligne: PartieEnLigne, siege: number) => garanti(ligne.bandes.get(factionDuSiege(ligne, siege)), String(siege), 'bande du siège');

/** La table telle que ce joueur la voit : sa partie rendue y est donnée, même avant que l'hôte le dise. */
export const tableVue = (ligne: PartieEnLigne): TableVue => {
  const { places, coeur: regles, niveau, moment } = garanti(ligne.table, 'table', 'table du salon');
  const { mySeat, roomCode, hoteAbsent, connection, mode } = net(ligne);
  // Un joueur que l'hôte attend encore n'a pas de siège : sa place porte l'opposé de son participant.
  const aRevenir = [...ligne.bandes].flatMap(([faction, { participant }]): EtatDeLaTable['places'] =>
    (ligne.attendusEncore.has(participant) ? [{ siege: -participant, nom: ligne.courante.etat().participantsDeCampagne.find((p) => p.id === participant)!.nom, faction, etat: 'absent' }] : []));
  return {
    places: [...places, ...aRevenir].map((p) => (p.siege === mySeat && ligne.sienne?.rendue ? { ...p, etat: 'pret' } : p)), coeur: regles, niveau, moment, siege: mySeat, code: roomCode ?? '',
    chezLui: ligne.monde !== null ? ligne.chez?.sorte !== 'jet' : ligne.sienne !== null && (!ligne.sienne.close || maPlace(ligne)?.etat === 'pret'),
    niveaux: ligne.campagne.guide?.niveaux ?? [], semaineZero: !!ligne.campagne.guide && !ligne.monde && semaineZeroDue(),
    aConfier: mode === 'hote' ? [...places, ...aRevenir].filter((p) => p.siege !== 0 && p.etat !== 'parti' && !finie(ligne, p.faction) && (p.etat === 'absent' || p.etat === 'attendu' || ligne.tropGrosses.has(p.siege))).map((p) => p.siege) : [],
    lien: mode !== 'invite' ? null : hoteAbsent ? t('coop.invite.attente.hoteAbsent') : connection === 'reconnexion' ? t('coop.invite.attente.reconnexion') : null,
  };
};
