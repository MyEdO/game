/**
 * LA PARTIE (#2817 D9) — l'état d'un hôte qui n'est pas le web, au même titre que le store,
 * tenu par le propriétaire du jeu (`proprietaireDuJeu.ts`) : l'état et les actions du
 * noyau, le branchement, une plateforme dont l'appel différé rend un jeton que l'hôte rejoue par `reprendre`,
 * et les entrées de D8. Chaque appel rend son issue, les événements du bus émis pendant lui, les appels
 * différés qu'il a programmés, et les lignes de journal qu'il a écrites. Plusieurs parties s'ouvrent dans un même
 * contexte JS, une seule branchée (`branchement.ts`, #4862) : chaque entrée d'une partie la branche d'abord
 * (`ProprietaireDuJeu.brancher`), et la partie suspendue garde son état, ses jetons en vol et ses singletons.
 */
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { EtatDeJeu } from './etat';
import type { Get } from './flowTypes';
import type { Jeton, Plateforme } from './plateforme';
import type { ProprietaireDuJeu } from './proprietaireDuJeu';
import { appliquerLIntentionDUnSiege, intentionAuJeu, refusDeLIntention, refusSousUneAutreFenetre } from './intentionsDeSiege';
import { refuserGeste } from './refusVisible';
import { entrerDansLaSceneConstruite, lancerLeScenario, type EntreeEnScene, type LancementDeScenario } from './lancementDeScenario';
import { bus, EVT } from './bus';
import { verbeDeJetDe, type RollVerb } from './flowVerbs';
import type { Cadence } from '../engine/cadence';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { poserLeGroupe } from './marcheDuGroupe';
import type { Pt } from './monde/path';
import { patchDeLEquipement } from './monde/carrier';
import { detientLAutoriteDuJeu } from './netOwnership';
import { renvoyerLesHeros, transfererLeReserviste, type PorteeDeSuccession } from './compositionDuGroupe';
import { premiereCompagnieTenante, refusDeLaTenue, sujetsDuTransfert } from './compagnies';
import { installerLeReserviste, refusDInstallerLeReserviste } from './lieuDeLaReserve';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { envoyerLaBande, rendreLaBande } from './partieDeLaBande';
import type { SaveGame } from './persistance/formeDeLaSave';
import { rappelerLesPretes, type HommePrete } from './offreDeRecrues';
import { rendreLaRencontre } from './tourDeCampagne/rendu';
import { type RapportDeRencontre } from './tourDeCampagne/rencontre';
import type { CreatorDraft } from './creation/tiragesDuBrouillon';
import type { StepId } from './creation/choixDuBrouillon';
import type { GesteDuBrouillon } from './creation/pagesDeLaCreation';
import type { JeuDeLHote, MachinerieDuNoyau } from './machinerieDuNoyau';
import {
  appeler,
  brancheePour,
  brancher,
  demander,
  fermer,
  laisserLesJetons,
  ouvrirLesAppels,
  poserLInstantane,
  suspendre,
  type ResultatDeLAppel,
} from './partie/appels';
import { refusDOuvrirLeFlow } from './effets/effets';
import { jouerLArrivee } from './entreeEnScene';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { jouerLeFlowDeScene, refusDeGererUnLieuDeReserve, remettreLesDotations, sousLAutorite, type DemandeDeDotation, type FlowFourni } from './partie/gestes';

/** Une intention : l'appel d'une action du noyau, au nom du siège `siege` s'il est posé. */
export type Intention = {
  [K in keyof ActionsDuNoyau]: { type: K; args: Parameters<ActionsDuNoyau[K]>; siege?: number };
}[keyof ActionsDuNoyau];

/** Les entrées que l'hôte fournit (D8) : la graine des dés, le catalogue de la partie que l'hôte compose (règles maison
 *  comprises), la cadence, les dés fixés, et la persistance d'un héros. */
export interface EntreesDeLaPartie {
  graine: number;
  catalogue: Catalogue;
  cadence: Cadence;
  desFixes: boolean;
  persisterLeHeros: Plateforme['persisterLeHeros'];
}

export interface Partie {
  /** L'état de la partie, branchée d'abord tant qu'elle est ouverte. */
  etat: Get<JeuDeLHote>;
  reprojeterLEquipement: () => void;
  /** Le prochain brouillon de la suite de la partie (`MachinerieDuNoyau.tirerUnBrouillon`), dont il avance le rang, hors
   *  de toute création en cours. #5717 */
  tirerUnBrouillon: () => CreatorDraft;
  /** Le brouillon `depart` levé dans la partie jusqu'à l'étape `jusqua` (`MachinerieDuNoyau.leverLeBrouillon`), ou le
   *  refus d'une étape. #6118 */
  leverLeBrouillon: (depart: CreatorDraft, jusqua: StepId) => CreatorDraft | { refus: RaisonDuRefus };
  /** Le brouillon `depart` après le seul tirage `tirage` levé dans la partie (`MachinerieDuNoyau.leverLeTirage`). #6121 */
  leverLeTirage: (depart: CreatorDraft, tirage: GesteDuBrouillon) => CreatorDraft;
  /** Ce que rend `mener`, dont les levées bâtissent une même recrue (`MachinerieDuNoyau.leverUneRecrue`). MyEdO/game#7529 */
  leverUneRecrue: MachinerieDuNoyau['leverUneRecrue'];
  /** La face du dé d'un plan que suit le canal d'un projet (`MachinerieDuNoyau.leverLeDeDuPlan`). #7589 */
  leverLeDeDuPlan: MachinerieDuNoyau['leverLeDeDuPlan'];
  /** Remplace le catalogue de la partie par `catalogue` (#5069). */
  recomposer: (catalogue: Catalogue) => void;
  /** Relance les automates de la partie à la cadence choisie par son hôte. */
  reprendreLaCadence: () => ResultatDeLAppel;
  /** Joue l'intention : au nom de son `siege` s'il est posé (`appliquerLIntentionDUnSiege`), sinon par l'action de
   *  l'état (`get()[type]`), celle qu'un invité a enrobée pour la demander à l'hôte (`transmettreLesIntentions`).
   *  Une intention que son siège ne joue pas (`refusDeLIntention` : un verbe `monde` hors du siège du monde, chez l'hôte
   *  un verbe `invité` ou de jet que sa route refuse au siège local, et chez un invité une intention qui porte un siège
   *  ou un verbe `hôte`), ou qui joue une fenêtre sous celle que l'arbitre montre (`refusSousUneAutreFenetre`), se refuse
   *  (`refuserGeste`), l'issue reste `'appliquee'`. */
  envoyer: (intention: Intention) => ResultatDeLAppel;
  /** Lance un scénario construit par l'hôte (`lancerLeScenario`), comme tout appel : ce que le lancement émet
   *  et écrit revient dans SON résultat. */
  lancer: (lancement: LancementDeScenario) => ResultatDeLAppel;
  /** Fait entrer le groupe dans la scène construite par l'hôte, le monde gardé (`entrerDansLaSceneConstruite`), comme
   *  tout appel. */
  entrer: (entree: EntreeEnScene) => ResultatDeLAppel;
  /** Pose le groupe là où l'hôte le mène hors du pas à pas (`poserLeGroupe`) : le visiteur d'une ville. */
  poserLeGroupe: (lieu: Pt) => ResultatDeLAppel;
  /** Joue l'arrivée du groupe dans sa scène (`jouerLArrivee`) : le Flow `flow` qu'elle lui vaut, puis les déclencheurs de sa
   *  case, à la clôture de l'accueil. */
  jouerLArrivee: (flow: FlowDeScene) => ResultatDeLAppel;
  /** Joue un Flow fourni par l'hôte dans la scène d'exploration courante ; son `prix` s'encaisse avant lui, refusé quand les
   *  bourses ne le couvrent pas (`refusDuMontant`) ; `commun`, ce qu'il pose l'est à toute la partie (`donnerAuxAutresBandes`). */
  jouerLeFlowDeScene: (fourni: FlowFourni) => ResultatDeLAppel;
  installerLeReserviste: (id: string, logement: RefDeLieu) => ResultatDeLAppel;
  /** Passe le réserviste `id` à la réserve de la compagnie `compagnie` au même lieu (`transfererLeReserviste`). */
  transfererLeReservisteSurPlace: (id: string, compagnie: string) => ResultatDeLAppel;
  renvoyerLesHeros: (ids: readonly string[], portee: PorteeDeSuccession) => ResultatDeLAppel;
  /** Présente au groupe, parmi ses candidats, les hommes qu'on lui avait prêtés (`rappelerLesPretes`), sous l'autorité du jeu. MyEdO/game#5215 */
  rappelerLesPretes: (pretes: readonly HommePrete[]) => ResultatDeLAppel;
  remettreLesDotations: (remises: Readonly<Record<string, readonly DemandeDeDotation[]>>) => ResultatDeLAppel;
  /** Rend au monde le rapport d'une rencontre du tour jouée dans sa partie dérivée (`rendreLaRencontre`), sous
   *  l'autorité du jeu ; refusé par `refusDeRendreLaRencontre`. MyEdO/game#5753 */
  rendreLaRencontre: (rapport: RapportDeRencontre) => ResultatDeLAppel;
  /** Envoie la bande de compagnie `compagnie` chez son joueur (`envoyerLaBande`), sous l'autorité du jeu : `partie`, la
   *  sauvegarde qu'il ouvre, absente d'un refus. MyEdO/game#5325 */
  envoyerLaBande: (compagnie: string) => ResultatDeLAppel & { partie?: SaveGame };
  /** Rend au monde la partie qu'une bande a jouée chez son joueur (`rendreLaBande`), sous l'autorité du jeu. MyEdO/game#5325 */
  rendreLaBande: (save: SaveGame) => ResultatDeLAppel;
  reprendre: (jeton: Jeton) => ResultatDeLAppel;
  /** L'abonnement du propriétaire (`ProprietaireDuJeu.abonner`) : `fn` après chaque écriture, appel ou réseau ;
   *  rend le désabonnement. `fn` ne rappelle pas la partie. */
  abonner: ProprietaireDuJeu['abonner'];
  /** Remet au prochain appel les jetons du dernier, que son appelant refuse de jouer (`laisserLesJetons`). */
  laisserLesJetons: () => void;
  /** L'appel vide : rend ce qui s'est produit hors de tout appel (événements du bus, lignes écrites). Aucun
   *  `marqueGagnee` n'en sort : il ne se compare qu'entre l'entrée et la sortie d'un appel. */
  relever: () => ResultatDeLAppel;
  /** Pose l'instantané de l'hôte (`appliquerLInstantane`) ; ses lignes se comptent contre le dernier instantané reçu,
   *  jamais contre l'état local : au journal, les entrées dont le rang (`reperesDuJournal`) atteint son `lignesAuJournal` ; au journal de
   *  combat, la queue au-delà du dernier reçu si `combatsOuverts` n'a pas changé, le journal entier d'un autre combat.
   *  Chaque ligne de combat reçue qui nomme son entité pousse son geste, comme chez l'hôte. Le premier instantané, ou un
   *  `lignesAuJournal` qui recule (une autre partie), devient la référence sans ligne, ni geste, ni `marqueGagnee`. `neuve` et `autreScene` (`InstantaneApplique`) servent l'écran de l'hôte. */
  recevoir: (instantane: Record<string, unknown>) => ResultatDeLAppel & { neuve: boolean; autreScene: boolean };
  /** Suspend la partie entre deux appels (`ProprietaireDuJeu.suspendre`) : le prochain la rebranche. MyEdO/game#7945 */
  suspendre: () => void;
  fermer: () => void;
}

/** Les verbes de jet qui lancent les dés : un hôte qui les envoie joue leur son (`EVT.DICE_ROLL`). */
const LANCERS_DU_JOUEUR = new Set<RollVerb | null>(['lancer', 'relancer']);

/** Ouvre une partie sur `etatInitial` (`etatInitialDuJeu()`, ou l'état qu'un hôte a gardé), par son propriétaire
 *  (`ouvrirLeProprietaire`). */
export function creerPartie(etatInitial: EtatDeJeu, entrees: EntreesDeLaPartie): Partie {
  const appels = ouvrirLesAppels(etatInitial, entrees);
  const { proprietaire } = appels, { get, set } = proprietaire;
  return {
    etat: () => {
      if (appels.ouverte) brancher(appels);
      return get();
    },
    reprojeterLEquipement: () => {
      brancheePour(appels, 'reprojeterLEquipement');
      const patch = patchDeLEquipement(get(), entrees.catalogue);
      if (patch) set(patch);
    },
    tirerUnBrouillon: () => {
      brancheePour(appels, 'tirerUnBrouillon');
      return get().tirerUnBrouillon().brouillon;
    },
    leverLeBrouillon: (depart, jusqua) => {
      brancheePour(appels, 'leverLeBrouillon');
      return get().leverLeBrouillon(depart, jusqua);
    },
    leverLeTirage: (depart, tirage) => {
      brancheePour(appels, 'leverLeTirage');
      return get().leverLeTirage(depart, tirage);
    },
    leverUneRecrue: (mener, compagnie) => {
      brancheePour(appels, 'leverUneRecrue');
      return get().leverUneRecrue(mener, compagnie);
    },
    leverLeDeDuPlan: (heroId, jet) => {
      brancheePour(appels, 'leverLeDeDuPlan');
      return get().leverLeDeDuPlan(heroId, jet);
    },
    recomposer: (catalogue) => {
      brancheePour(appels, 'recomposer');
      proprietaire.recomposer(catalogue);
    },
    reprendreLaCadence: () => appeler(appels, 'reprendreLaCadence', () => {
      const avant = get();
      if (!detientLAutoriteDuJeu(avant)) return 'appliquee';
      avant.reprendreLaCadence();
      if (get() === avant) set({});
      return 'appliquee';
    }),
    envoyer: (recue) => {
      const intention = intentionAuJeu(get(), recue);
      let refusDuSiege: RaisonDuRefus | undefined;
      const resultat = appeler(appels, 'envoyer', () => {
        if (get().recapAjourne) set({ recapAjourne: false });
        const refus = refusDeLIntention(get(), intention)
          ?? (intention.siege === undefined && get().net.mode !== 'invite' ? refusSousUneAutreFenetre(get(), intention.type, intention.args) : null);
        if (refus) {
          refuserGeste(get, set, refus);
          return 'appliquee';
        }
        if (LANCERS_DU_JOUEUR.has(verbeDeJetDe(intention.type))) bus.emit(EVT.DICE_ROLL);
        if (intention.siege !== undefined) {
          return appliquerLIntentionDUnSiege(get, intention.siege, intention.type, intention.args, (raison) => { refusDuSiege = raison; });
        }
        (get()[intention.type] as (...args: readonly unknown[]) => unknown)(...intention.args);
        return 'appliquee';
      });
      return refusDuSiege === undefined ? resultat : { ...resultat, refus: refusDuSiege };
    },
    lancer: (lancement) => appeler(appels, 'lancer', () => {
      lancerLeScenario(get, set, lancement);
      return 'appliquee';
    }),
    entrer: (entree) => appeler(appels, 'entrer', () => {
      entrerDansLaSceneConstruite(get, set, entree);
      return 'appliquee';
    }),
    poserLeGroupe: (lieu) => appeler(appels, 'poserLeGroupe', () => {
      poserLeGroupe(get, set, lieu);
      return 'appliquee';
    }),
    jouerLArrivee: (flow) => demander(appels, 'jouerLArrivee', () => sousLAutorite(get, () => {
      const refus = refusDOuvrirLeFlow(get(), flow);
      if (!refus) jouerLArrivee(get, set, flow);
      return refus;
    })),
    jouerLeFlowDeScene: (fourni) => demander(appels, 'jouerLeFlowDeScene', () => jouerLeFlowDeScene(get, set, fourni)),
    installerLeReserviste: (id, logement) => demander(appels, 'installerLeReserviste', () => {
      const s = get();
      const refus = refusDeGererUnLieuDeReserve(s) ?? refusDeLaTenue(premiereCompagnieTenante(s, [id])) ?? refusDInstallerLeReserviste(s, id, logement, 'toutes');
      if (refus === null) installerLeReserviste(get, set, [id], logement, 'toutes');
      return refus;
    }),
    transfererLeReservisteSurPlace: (id, compagnie) => demander(appels, 'transfererLeReservisteSurPlace', () => {
      const s = get();
      return refusDeGererUnLieuDeReserve(s) ?? refusDeLaTenue(premiereCompagnieTenante(s, sujetsDuTransfert(s, id, compagnie, {}))) ?? transfererLeReserviste(get, set, id, compagnie, true);
    }),
    renvoyerLesHeros: (ids, portee) => demander(appels, 'renvoyerLesHeros', () => sousLAutorite(get, () =>
      refusDeLaTenue(premiereCompagnieTenante(get(), ids)) ?? renvoyerLesHeros(get, set, ids, portee))),
    rendreLaRencontre: (rapport) => demander(appels, 'rendreLaRencontre', () => sousLAutorite(get, () => rendreLaRencontre(get, set, rapport))),
    envoyerLaBande: (compagnie) => {
      let partie: SaveGame | undefined;
      const resultat = demander(appels, 'envoyerLaBande', () => sousLAutorite(get, () => {
        const envoi = envoyerLaBande(get, set, compagnie);
        if ('refus' in envoi) return envoi.refus;
        partie = envoi;
        return null;
      }));
      return partie === undefined ? resultat : { ...resultat, partie };
    },
    rendreLaBande: (save) => demander(appels, 'rendreLaBande', () => sousLAutorite(get, () => rendreLaBande(get, set, save))),
    rappelerLesPretes: (pretes) => demander(appels, 'rappelerLesPretes', () => sousLAutorite(get, () => {
      rappelerLesPretes(get, set, pretes);
      return null;
    })),
    remettreLesDotations: (remises) => demander(appels, 'remettreLesDotations', () => remettreLesDotations(get, set, remises)),
    reprendre: (jeton) => appeler(appels, 'reprendre', () => (proprietaire.reprendre(jeton) ? 'appliquee' : 'jeton-inconnu')),
    abonner: proprietaire.abonner,
    laisserLesJetons: () => laisserLesJetons(appels),
    relever: () => appeler(appels, 'relever', () => 'appliquee'),
    recevoir: (instantane) => {
      let drapeaux = { neuve: false, autreScene: false };
      const resultat = appeler(appels, 'recevoir', () => {
        drapeaux = poserLInstantane(appels, instantane);
        return 'appliquee';
      });
      return { ...resultat, ...drapeaux };
    },
    suspendre: () => suspendre(appels),
    fermer: () => fermer(appels),
  };
}
