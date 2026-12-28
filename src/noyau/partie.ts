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
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { Prix } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { payerLePrix, prixHorsChoix, refusDuPrix } from './bourseFlow';
import { objetDeCatalogueSchema } from '../data/schemas/grammaire/reference';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Combatant, EffectSource } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { cleDeLaMarque, marquesDuCombattant, type PerteDuTour } from './marquesDesEtats';
import { garanti } from '../lib/garanti';
import { entiteDeLaLigne, type CombatEvent } from './combatLog';
import type { EntreeDuJournal, RaisonDuRefus } from '../engine/journal';
import type { EtatDeJeu, Jeu } from './etat';
import type { Suite } from './pendings/cloture';
import type { Get } from './flowTypes';
import type { Jeton, Plateforme } from './plateforme';
import { ouvrirLeProprietaire, type ProprietaireDuJeu } from './proprietaireDuJeu';
import { rattraperLesInstructionsDeDestinee } from './instructionDeDestinee';
import { appliquerLInstantane, type InstantaneApplique } from './coop';
import { appliquerLIntentionDUnSiege, intentionAuJeu, refusDeLIntention, type IssueDIntention } from './intentionsDeSiege';
import { refuserGeste } from './refusVisible';
import { entrerDansLaSceneConstruite, lancerLeScenario, type EntreeEnScene, type LancementDeScenario } from './lancementDeScenario';
import { bus, EVT, type ChargesDuBus, type TestJete } from './bus';
import { verbeDeJetDe, type RollVerb } from './flowVerbs';
import type { Cadence } from '../engine/cadence';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { poserLeGroupe } from './marcheDuGroupe';
import type { Pt } from './monde/path';
import { patchDeLEquipement } from './monde/carrier';
import { detientLAutoriteDuJeu } from './netOwnership';
import { testJeteEnVue, testsJetesMasques } from './jetsEnVue';
import { cloturer } from './effets/suites';
import { jouerFlowEntier } from './effets/marche';
import { refusDOuvrirLeFlow, relireLesConditionsDEtat, runFlow } from './effets/effets';
import { acheverLesEffetsSansEtat } from './combat/triggeredTest';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { travailEnCours } from './reprises';
import { franchirLesEtapesSansSiege } from './cascade';
import { jouerLesAppelsEnAttente } from './summonFlow';
import { surfaceTientLaMain } from './modalArbiter';
import { refusComposition, refusDEntretienDu, renvoyerLesHeros, transfererLeReserviste, type PorteeDeSuccession } from './partyFlow';
import { gabaritDObjet } from '../engine/items/gabarit';
import { type DotationResolue } from '../engine/items/dotations';
import { membresDeLaCompagnieDuGroupe, premiereCompagnieTenante, refusDeLaTenue, sujetsDuTransfert } from './compagnies';
import { patchAvecIdsNeufs } from './idsDuMonde';
import { ecrireActeur, porteurParId } from './monde/combatants';
import { recevoirLesObjetsDuCatalogue } from './remiseDObjets';
import { installerLeReserviste, refusDInstallerLeReserviste } from './lieuDeLaReserve';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { envoyerLaBande, rendreLaBande } from './partieDeLaBande';
import type { SaveGame } from './persistance/save';
import { rendreLaRencontre } from './tourDeCampagne/rendu';
import { type RapportDeRencontre } from './tourDeCampagne/rencontre';
import type { CreatorDraft, StepId } from './creation/brouillon';
import type { GesteDuBrouillon } from './creation/vueDeLaCreation';
import type { MachinerieDuNoyau } from './machinerieDuNoyau';

function refusDeGererUnLieuDeReserve(s: Jeu): RaisonDuRefus | null {
  if (!detientLAutoriteDuJeu(s)) return { motif: 'jetFerme', fermeture: 'horsSiege' };
  if (surfaceTientLaMain(s)) return { motif: 'mainTenue' };
  return refusComposition(s) ?? refusDEntretienDu(s);
}

/** Une intention : l'appel d'une action du noyau, au nom du siège `siege` s'il est posé. */
export type Intention = {
  [K in keyof ActionsDuNoyau]: { type: K; args: Parameters<ActionsDuNoyau[K]>; siege?: number };
}[keyof ActionsDuNoyau];

/** Un nom d'événement du bus (`EVT`), hors la ligne de journal, que l'appel rend dans `journal`. */
export type NomDEvenement = Exclude<(typeof EVT)[keyof typeof EVT], typeof EVT.LIGNE_AU_JOURNAL>;

/** Ce qu'un appel de la partie rend : un événement émis sur le bus, un appel différé programmé, que
 *  l'hôte rejoue par `reprendre(jeton)` après le déplacement présenté des porteurs nommés (le cas échéant) et `delai`
 *  millisecondes, une marque durable qu'un combattant porte au sortir de l'appel et ne portait pas avant (#3834, #5876), ou le geste
 *  d'une ligne du journal de combat qui nomme l'entité qui l'a causé (`entiteDeLaLigne`), joué par `de`. */
export type Evenement =
  | { [E in NomDEvenement]: { type: 'emis'; evt: E; payload: ChargesDuBus[E] } }[NomDEvenement]
  | { type: 'programme'; jeton: Jeton; delai: number; apresDeplacement?: readonly string[] }
  | { type: 'marqueGagnee'; porteur: string; marque: EffectSource; perte: PerteDuTour | null }
  | { type: 'geste'; de: string; entite: EffectSource };

/** Le geste de la ligne de combat `e` : son entité, jouée par son acteur, à défaut par la cible de son fait ; aucun
 *  sans entité ni auteur. */
function gesteDeLaLigne(e: CombatEvent): Evenement[] {
  const entite = entiteDeLaLigne(e);
  const de = e.actorId ?? (e.entree.sorte === 'fait' ? e.entree.fait.cible : undefined);
  return entite && de !== undefined ? [{ type: 'geste', de, entite }] : [];
}

/** Les entrées que l'hôte fournit (D8) : la graine des dés, le catalogue de la partie que l'hôte compose (règles maison
 *  comprises), la cadence, les dés fixés, et la persistance d'un héros. */
export interface EntreesDeLaPartie {
  graine: number;
  catalogue: Catalogue;
  cadence: Cadence;
  desFixes: boolean;
  persisterLeHeros: Plateforme['persisterLeHeros'];
}

/** Une ligne écrite pendant un appel : au journal de la partie (`journal`), ou au journal du combat
 *  (`battle.log`) ; `heure` : le temps de jeu (`gameTime`) où elle s'écrit. */
export type LigneDuJournal =
  | { de: 'journal'; entree: EntreeDuJournal; heure: number }
  | { de: 'combat'; evenement: CombatEvent; heure: number };

/** L'issue d'un appel : celle d'une intention de siège (`appliquerLIntentionDUnSiege`), `'appliquee'`
 *  sinon ; `'jeton-inconnu'` pour un `reprendre` dont le jeton n'est pas en attente. */
export type IssueDeLAppel = IssueDIntention | 'jeton-inconnu';

export interface ResultatDeLAppel {
  issue: IssueDeLAppel;
  evenements: Evenement[];
  journal: LigneDuJournal[];
  /** Motif d'un refus adressé à l'appelant. */
  refus?: RaisonDuRefus;
}

type DemandeDeDotation = Omit<DotationResolue, 'ref'> & {
  ref: Omit<DotationResolue['ref'], 'id'> & { id: string };
};

export interface Partie {
  /** L'état de la partie, branchée d'abord tant qu'elle est ouverte. */
  etat: Get;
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
   *  ou un verbe `hôte`) se refuse (`refuserGeste`), l'issue reste `'appliquee'`. */
  envoyer: (intention: Intention) => ResultatDeLAppel;
  /** Lance un scénario construit par l'hôte (`lancerLeScenario`), comme tout appel : ce que le lancement émet
   *  et écrit revient dans SON résultat. */
  lancer: (lancement: LancementDeScenario) => ResultatDeLAppel;
  /** Fait entrer le groupe dans la scène construite par l'hôte, le monde gardé (`entrerDansLaSceneConstruite`), comme
   *  tout appel. */
  entrer: (entree: EntreeEnScene) => ResultatDeLAppel;
  /** Pose le groupe là où l'hôte le mène hors du pas à pas (`poserLeGroupe`) : le visiteur d'une ville. */
  poserLeGroupe: (lieu: Pt) => ResultatDeLAppel;
  /** Joue un Flow fourni par l'hôte dans la scène d'exploration courante ; son `prix` s'encaisse avant lui, refusé quand les
   *  bourses ne le couvrent pas (`refusDuMontant`) ; `commun`, ce qu'il pose l'est à toute la partie (`donnerAuxAutresBandes`). */
  jouerLeFlowDeScene: (entree: { flow: FlowDeScene; label?: string; minutes?: number; prix?: Prix; commun?: true }) => ResultatDeLAppel;
  installerLeReserviste: (id: string, logement: RefDeLieu) => ResultatDeLAppel;
  /** Passe le réserviste `id` à la réserve de la compagnie `compagnie` au même lieu (`transfererLeReserviste`). */
  transfererLeReservisteSurPlace: (id: string, compagnie: string) => ResultatDeLAppel;
  renvoyerLesHeros: (ids: readonly string[], portee: PorteeDeSuccession) => ResultatDeLAppel;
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

/** Les entrées de `courant` ajoutées depuis `vu` : le plus long suffixe de `vu` qui ouvre `courant`, comparé
 *  par identité d'objet (un journal tronqué par sa tête s'aligne encore). */
function ajoutees<T>(vu: readonly T[], courant: readonly T[]): T[] {
  for (let k = 0; k <= vu.length; k++) {
    const garde = vu.length - k;
    if (garde > courant.length) continue;
    let aligne = true;
    for (let i = 0; i < garde && aligne; i++) aligne = courant[i] === vu[k + i];
    if (aligne) return courant.slice(garde);
  }
  return [...courant];
}

/** Le propriétaire de la partie dont un appel est en cours : aucune autre partie ne se branche pendant lui (#4862). */
let enAppel: ProprietaireDuJeu | null = null;

/** Les verbes de jet qui lancent les dés : un hôte qui les envoie joue leur son (`EVT.DICE_ROLL`). */
const LANCERS_DU_JOUEUR = new Set<RollVerb | null>(['lancer', 'relancer']);

/** Ouvre une partie sur `etatInitial` (`etatInitialDuJeu()`, ou l'état qu'un hôte a gardé), par son propriétaire
 *  (`ouvrirLeProprietaire`). */
export function creerPartie(etatInitial: EtatDeJeu, entrees: EntreesDeLaPartie): Partie {
  const tampon: Evenement[] = [];
  const lignes: LigneDuJournal[] = [];
  let ouverte = true;

  const proprietaire = ouvrirLeProprietaire(etatInitial, entrees, (jeton, delai, apresDeplacement) => {
    tampon.push({ type: 'programme', jeton, delai, ...(apresDeplacement ? { apresDeplacement } : {}) });
  });
  const { get, set } = proprietaire;
  // Le journal de la partie se capte à ses écrivains (`EVT.LIGNE_AU_JOURNAL`) ; celui du combat, dont chaque
  // entrée est un objet neuf et qu'un flux prolonge aussi sur la bataille qu'il publie plus tard (`battle.log =
  // prolonger(…)`), par comparaison à une copie, après chaque écriture, avant chaque événement émis et après chaque
  // appel : une ligne versée avant un événement le précède. Chaque ligne qui nomme son entité y pousse son geste, à son rang parmi les événements émis.
  let vuAuCombat = [...(etatInitial.battle?.log ?? [])];
  /** Les comptes du dernier instantané reçu (`recevoir`). */
  let dernierRecu: { lignesAuJournal: number; combatsOuverts: number; longueurDuCombat: number } | null = null;
  const capter = (): void => {
    const combat = get().battle?.log ?? [];
    for (const evenement of ajoutees(vuAuCombat, combat)) {
      lignes.push({ de: 'combat', evenement, heure: get().gameTime });
      tampon.push(...gesteDeLaLigne(evenement));
    }
    vuAuCombat = [...combat];
  };
  proprietaire.abonner(capter);
  proprietaire.ecouterBranche(() => {
    const desabonnements = [
      bus.on(EVT.LIGNE_AU_JOURNAL, ({ entree }: { entree: EntreeDuJournal }) => lignes.push({ de: 'journal', entree, heure: get().gameTime })),
      ...Object.values(EVT).flatMap((evt) => (evt === EVT.LIGNE_AU_JOURNAL ? [] : [bus.on(evt, (payload) => {
        capter();
        tampon.push({ type: 'emis', evt, payload } as Evenement);
      })])),
    ];
    return () => { for (const desabonner of desabonnements) desabonner(); };
  });

  const ouvertePour = (geste: string): void => {
    if (!ouverte) throw new Error(`[noyau] partie fermée : \`${geste}\` après \`fermer\``);
  };
  /** Branche la partie, ce qui lève pendant l'appel d'une autre partie. */
  const brancher = (): void => {
    if (enAppel && enAppel !== proprietaire) throw new Error('[noyau] une partie ne se branche pas pendant l’appel d’une autre');
    proprietaire.brancher();
  };
  /** Branche la partie ouverte avant le geste `geste`. */
  const brancheePour = (geste: string): void => {
    ouvertePour(geste);
    brancher();
  };
  /** Les marques durables que porte chaque combattant du combat et du groupe (`marquesDuCombattant`), lu par son id
   *  (`porteurParId`), chacune par sa clé (`cleDeLaMarque`). */
  const marquesPortees = (): Map<string, Map<string, Extract<Evenement, { type: 'marqueGagnee' }>>> => {
    const etat = get();
    const cat = catalogueDu(etat);
    const ids = new Set([...(etat.battle?.combatants ?? []), ...etat.party].map((c) => c.id));
    return new Map([...ids].map((id) => [id, new Map(marquesDuCombattant(garanti(porteurParId(etat, id), id, 'porteur des marques'), etat.battle, (autre) => porteurParId(etat, autre), cat).map((m) => [
      cleDeLaMarque(m),
      { type: 'marqueGagnee' as const, porteur: id, marque: m.id, perte: m.perte },
    ]))]));
  };
  /** Les marques portées à l'entrée de l'appel en cours, ou à la référence qu'un premier instantané reçu pose. */
  let avant = new Map<string, Map<string, unknown>>();
  /** Chaque marque qu'un combattant porte et ne portait pas `avant`. */
  const marquesGagnees = (): Evenement[] =>
    [...marquesPortees()].flatMap(([porteur, marques]) => [...marques].filter(([cle]) => !avant.get(porteur)?.has(cle)).map(([, gain]) => gain));
  /** Les Tests jetés que le groupe ne voit pas, dans l'ordre des jets : à l'ouverture, ceux que l'état initial masque. */
  let retenus: TestJete[] = testsJetesMasques(get());
  /** Les événements de l'appel, chaque Test jeté tel que le groupe le voit à sa fin (`testJeteEnVue`) : les retenus
   *  qu'il révèle d'abord, puis ceux de l'appel ; un jet masqué reste retenu. */
  const vusParLeGroupe = (evenements: Evenement[]): Evenement[] => {
    const etat = get();
    const encore: TestJete[] = [];
    const montrer = (jet: TestJete): Evenement[] => {
      const vu = testJeteEnVue(etat, jet);
      if (vu) return [{ type: 'emis', evt: EVT.TEST_JETE, payload: vu }];
      encore.push(jet);
      return [];
    };
    const vus = [...retenus.flatMap(montrer), ...evenements.flatMap((e) => (e.type === 'emis' && e.evt === EVT.TEST_JETE ? montrer(e.payload) : [e]))];
    retenus = encore;
    return vus;
  };
  /** Joue sous l'autorité du jeu l'échange `agir` du monde avec une partie dérivée, ou rend son refus. */
  const rendreAuMonde = (geste: string, agir: () => RaisonDuRefus | null): ResultatDeLAppel => {
    let refus: RaisonDuRefus | null = null;
    const resultat = appeler(geste, () => {
      refus = detientLAutoriteDuJeu(get()) ? agir() : { motif: 'jetFerme', fermeture: 'horsSiege' };
      return refus ? 'refusee' : 'appliquee';
    });
    return resultat.issue === 'refusee' ? { ...resultat, refus: refus ?? undefined } : resultat;
  };

  const agirSurUnLieuDeReserve = (geste: string, agir: (s: Jeu) => RaisonDuRefus | null): ResultatDeLAppel => {
    let refus: RaisonDuRefus | null = null;
    const resultat = appeler(geste, () => {
      const s = get();
      refus = refusDeGererUnLieuDeReserve(s) ?? agir(s);
      return refus ? 'refusee' : 'appliquee';
    });
    return refus === null ? resultat : { ...resultat, refus };
  };

  /** Un appel qui lève ne retire que les événements et les lignes venus après son entrée. */
  const appeler = (geste: string, jouer: () => IssueDeLAppel): ResultatDeLAppel => {
    brancheePour(geste);
    avant = marquesPortees();
    const [emisAvant, ecritesAvant] = [tampon.length, lignes.length];
    const englobant = enAppel;
    enAppel = proprietaire;
    try {
      const issue = jouer();
      if (!englobant && !travailEnCours(get)) {
        if (detientLAutoriteDuJeu(get())) franchirLesEtapesSansSiege(get, set);
        acheverLesEffetsSansEtat(get, set);
        constaterLesMisesHorsDeCombat(get, set);
        jouerLesAppelsEnAttente(get, set);
        relireLesConditionsDEtat(get, set);
        rattraperLesInstructionsDeDestinee(get(), set);
      }
      capter();
      return { issue, evenements: [...vusParLeGroupe(tampon.splice(0)), ...marquesGagnees()], journal: lignes.splice(0) };
    } catch (erreur) {
      capter();
      tampon.splice(emisAvant);
      lignes.splice(ecritesAvant);
      throw erreur;
    } finally {
      enAppel = englobant;
    }
  };
  /** Pose l'instantané `instantane`, puis écrit aux lignes de l'appel ce qu'il apporte depuis `dernierRecu`. */
  const poserLInstantane = (instantane: Record<string, unknown>): Omit<InstantaneApplique, 'etat'> => {
    const { etat, neuve, autreScene } = appliquerLInstantane(instantane, get());
    const combat = etat.battle?.log ?? [];
    const precedent = dernierRecu;
    vuAuCombat = [...combat];
    set(etat);
    dernierRecu = { lignesAuJournal: etat.lignesAuJournal, combatsOuverts: etat.combatsOuverts, longueurDuCombat: combat.length };
    if (!precedent || etat.lignesAuJournal < precedent.lignesAuJournal) {
      avant = marquesPortees();
      return { neuve, autreScene };
    }
    etat.journal.forEach((entree, i) => {
      const { rang, heure } = etat.reperesDuJournal[i];
      if (rang >= precedent.lignesAuJournal) lignes.push({ de: 'journal', entree, heure });
    });
    const depuis = etat.combatsOuverts === precedent.combatsOuverts ? precedent.longueurDuCombat : 0;
    for (const evenement of combat.slice(depuis)) {
      lignes.push({ de: 'combat', evenement, heure: etat.gameTime });
      tampon.push(...gesteDeLaLigne(evenement));
    }
    return { neuve, autreScene };
  };

  return {
    etat: () => {
      if (ouverte) brancher();
      return get();
    },
    reprojeterLEquipement: () => {
      brancheePour('reprojeterLEquipement');
      const patch = patchDeLEquipement(get());
      if (patch) set(patch);
    },
    tirerUnBrouillon: () => {
      brancheePour('tirerUnBrouillon');
      return get().tirerUnBrouillon().brouillon;
    },
    leverLeBrouillon: (depart, jusqua) => {
      brancheePour('leverLeBrouillon');
      return get().leverLeBrouillon(depart, jusqua);
    },
    leverLeTirage: (depart, tirage) => {
      brancheePour('leverLeTirage');
      return get().leverLeTirage(depart, tirage);
    },
    leverUneRecrue: (mener, compagnie) => {
      brancheePour('leverUneRecrue');
      return get().leverUneRecrue(mener, compagnie);
    },
    leverLeDeDuPlan: (heroId, jet) => {
      brancheePour('leverLeDeDuPlan');
      return get().leverLeDeDuPlan(heroId, jet);
    },
    recomposer: (catalogue) => {
      brancheePour('recomposer');
      proprietaire.recomposer(catalogue);
    },
    reprendreLaCadence: () => appeler('reprendreLaCadence', () => {
      const avant = get();
      if (!detientLAutoriteDuJeu(avant)) return 'appliquee';
      avant.reprendreLaCadence();
      if (get() === avant) set({});
      return 'appliquee';
    }),
    envoyer: (recue) => {
      const intention = intentionAuJeu(get(), recue);
      let refusDuSiege: RaisonDuRefus | undefined;
      const resultat = appeler('envoyer', () => {
        if (get().recapAjourne) set({ recapAjourne: false });
        const refus = refusDeLIntention(get(), intention);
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
    lancer: (lancement) => appeler('lancer', () => {
      lancerLeScenario(get, set, lancement);
      return 'appliquee';
    }),
    entrer: (entree) => appeler('entrer', () => {
      entrerDansLaSceneConstruite(get, entree);
      return 'appliquee';
    }),
    poserLeGroupe: (lieu) => appeler('poserLeGroupe', () => {
      poserLeGroupe(get, set, lieu);
      return 'appliquee';
    }),
    jouerLeFlowDeScene: ({ flow, label, minutes, prix, commun }) => {
      let refus: RaisonDuRefus | null = null;
      const resultat = appeler('jouerLeFlowDeScene', () => {
        const s = get();
        if (!detientLAutoriteDuJeu(s)) refus = { motif: 'jetFerme', fermeture: 'horsSiege' };
        else if (surfaceTientLaMain(s)) refus = { motif: 'mainTenue' };
        else if (s.battle || s.mode !== 'exploration') refus = { motif: 'actionDExploration' };
        else if (!s.scene || s.dialogue) refus = { motif: 'offreAbsente', action: dataLabel(label, t('eff.titreDeFlux')) };
        else refus = refusDOuvrirLeFlow(s, flow) ?? (prix ? refusDuPrix(s, prixHorsChoix(s, prix)) : null);
        if (refus) return 'refusee';

        if (prix) payerLePrix(get, set, prixHorsChoix(s, prix), { libelle: dataLabel(label, t('eff.titreDeFlux')) });
        const { flags, scheduledEffects } = get();
        const clotures: Suite = [
          ...(commun ? [{ verbe: 'donnerAuxAutresBandes' as const, avant: { flags, scheduledEffects } }] : []),
          ...(minutes === undefined ? [] : [{ verbe: 'avancerHorloge' as const, minutes }]),
        ];
        const suite = runFlow(get, set, flow, label);
        if (clotures.length) cloturer(get, set, suite, clotures);
        else jouerFlowEntier(suite);
        return 'appliquee';
      });
      return refus === null ? resultat : { ...resultat, refus };
    },
    installerLeReserviste: (id, logement) => agirSurUnLieuDeReserve('installerLeReserviste',
      (s) => {
        const refus = refusDeLaTenue(premiereCompagnieTenante(s, [id])) ?? refusDInstallerLeReserviste(get(), id, logement, 'toutes');
        if (refus === null) installerLeReserviste(get, set, [id], logement, 'toutes');
        return refus;
      }),
    transfererLeReservisteSurPlace: (id, compagnie) => agirSurUnLieuDeReserve('transfererLeReservisteSurPlace',
      (s) => refusDeLaTenue(premiereCompagnieTenante(s, sujetsDuTransfert(s, id, compagnie, {}))) ?? transfererLeReserviste(get, set, id, compagnie, true)),
    renvoyerLesHeros: (ids, portee) => {
      let refus: RaisonDuRefus | null = null;
      const resultat = appeler('renvoyerLesHeros', () => {
        refus = detientLAutoriteDuJeu(get())
          ? refusDeLaTenue(premiereCompagnieTenante(get(), ids)) ?? renvoyerLesHeros(get, set, ids, portee)
          : { motif: 'jetFerme', fermeture: 'horsSiege' };
        return refus ? 'refusee' : 'appliquee';
      });
      return resultat.issue === 'refusee' ? { ...resultat, refus: refus ?? undefined } : resultat;
    },
    rendreLaRencontre: (rapport) => rendreAuMonde('rendreLaRencontre', () => rendreLaRencontre(get, set, rapport)),
    envoyerLaBande: (compagnie) => {
      let partie: SaveGame | undefined;
      const resultat = rendreAuMonde('envoyerLaBande', () => {
        const envoi = envoyerLaBande(get, set, compagnie);
        if ('refus' in envoi) return envoi.refus;
        partie = envoi;
        return null;
      });
      return partie === undefined ? resultat : { ...resultat, partie };
    },
    rendreLaBande: (save) => rendreAuMonde('rendreLaBande', () => rendreLaBande(get, set, save)),
    remettreLesDotations: (remises) => {
      let refus: RaisonDuRefus | null = null;
      const resultat = appeler('remettreLesDotations', () => {
        const s = get();
        if (!detientLAutoriteDuJeu(s)) refus = { motif: 'jetFerme', fermeture: 'horsSiege' };
        else if (surfaceTientLaMain(s)) refus = { motif: 'mainTenue' };
        else refus = refusComposition(s) ?? (!s.scene || s.mode !== 'exploration' ? { motif: 'jetFerme', fermeture: 'horsSiege' } : null);
        if (refus) return 'refusee';

        const destinataires = new Map(membresDeLaCompagnieDuGroupe(s).filter((h) => !h.dead).map((h) => [h.id, h]));
        const demandes = new Map<Combatant, readonly DotationResolue[]>();
        for (const [id, dotations] of Object.entries(remises)) {
          const heros = destinataires.get(id);
          if (!heros) {
            refus = { motif: 'herosAbsentDuGroupe' };
            return 'refusee';
          }
          const catalogue: DotationResolue[] = [];
          for (const { ref, ...dotation } of dotations) {
            const objet = parserSousCatalogue(objetDeCatalogueSchema, ref, s.catalogue);
            if (!objet.success || !gabaritDObjet(objet.data.id, undefined, undefined, s.catalogue)) {
              refus = { motif: 'jetFerme', fermeture: 'horsSiege' };
              return 'refusee';
            }
            catalogue.push({ ...dotation, ref: objet.data });
          }
          if (catalogue.length) demandes.set(heros, catalogue);
        }
        if (demandes.size) set(patchAvecIdsNeufs(s, (idNeuf) => {
          const porteurs = new Map(Array.from(demandes, ([heros, dotations]) =>
            [heros.id, recevoirLesObjetsDuCatalogue(heros, dotations, idNeuf, s.catalogue).heros] as const));
          return ecrireActeur(s, [...porteurs.keys()], (heros) => porteurs.get(heros.id)!);
        }));
        return 'appliquee';
      });
      return resultat.issue === 'refusee' ? { ...resultat, refus: refus ?? undefined } : resultat;
    },
    reprendre: (jeton) => appeler('reprendre', () => (proprietaire.reprendre(jeton) ? 'appliquee' : 'jeton-inconnu')),
    abonner: proprietaire.abonner,
    relever: () => appeler('relever', () => 'appliquee'),
    recevoir: (instantane) => {
      let drapeaux = { neuve: false, autreScene: false };
      const resultat = appeler('recevoir', () => {
        drapeaux = poserLInstantane(instantane);
        return 'appliquee';
      });
      return { ...resultat, ...drapeaux };
    },
    suspendre: () => {
      ouvertePour('suspendre');
      proprietaire.suspendre();
    },
    fermer: () => {
      ouvertePour('fermer');
      ouverte = false;
      proprietaire.fermer();
      tampon.length = 0;
      retenus = [];
      lignes.length = 0;
    },
  };
}
