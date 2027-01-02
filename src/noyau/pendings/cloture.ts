import type { SuiteDeDeterioration } from '../../engine/deterioration';
import type { CompositionDActivite } from '../verdictsDInterlude/composition';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { IdDeCompagnie, IdDeMembre, IdDeHeros } from '../designations';
import type { Difficulty, HitLocation, Weapon, EffectSource, ItemInstance } from '../../engine/types';
import type { DiceSpec, FacesDeNaissance } from '../../engine/dice';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { RaisonDuRefus } from '../../engine/journal';
import type { MerchantStocks } from '../merchantFlow';
import type { VerdictDePoursuite } from '../../engine/pursuit';
import type { BatailleRendue, SuiteDeBataille } from '../massBattleFlow';
import type { JetPourToucher } from '../../engine/items/armure';
import type { Pt } from '../monde/path';
import type { FormuleLiee } from '../../engine/ops/formules';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtxGele } from '../../engine/ops/contexte';
import type { Teleportation } from '../monde/zones';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import type { TestResult, JetDeTest } from '../../engine/tests';
import type { IssueDeTest } from '../../engine/issueDeTest';
import type { MiscastResult } from '../../engine/miscast';
import type { ManeuverDef } from '../../data';
import type { Id, RefDesignee } from '../../data/schemas/grammaire/ref';
import type { Prix } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import type { Bande } from '../bandeDeRencontre';
import type { ChoixDeNaissance } from '../../engine/naissanceDuFamilier';
import type { CampaignVessel, MembreDuBord, RegistreDuBord } from '../etat';
import type { DialogueTransition, PorteurDuFlow } from './dialogue';
import type { ScheduledEffect, AvantLEcheance, PendingVictory, NaissanceAVenir, EvenementDePort } from './echeances';
import type { NaissanceEnCours, RituelEnCours } from './incantation';
import type { FileDeFrappes } from './fuite';
import type { IssueDuCoupDeFuite, FreeAttackFreeze, FrappesDeManoeuvre } from './gels';
import type { CascadeStepMeta } from './etape';
import type { PendingCascade, SequenceDuPilote, CascadeStep } from './cascade';
import type { PendingMiscastStep } from './incident';
import type { QueueDuCoup, ToucheDeManoeuvre } from './suiteDuCoup';

/**
 * CLÔTURE d'un verbe, différée AVEC sa continuation (#1508) — ce que le site allait faire APRÈS son
 * Flow, écrit en DONNÉE plutôt qu'en instruction.
 *
 * Elle vaut de tout porteur qui tient la main, dé comme geste : l'horloge d'une fouille tire les effets PROGRAMMÉS et
 * les ticks (Hémorragique, Poison, agonie) — jouée devant un dé de chute ou un Test, elle les tire sur des Blessures
 * qui n'ont pas encaissé.
 *
 * UNION FERMÉE de verbes SÉRIALISABLES, résolus par une TABLE (`clotures`, patron de la table `appliers`) : jamais
 * une fermeture JS. `pendingCascade` est SAUVEGARDÉ (`persistance/save.ts`) et voyage sur le réseau — une
 * clôture qui serait une fonction ne survivrait ni à l'un ni à l'autre.
 */
export type Cloture =
  /** Avancée du dialogue (nœud suivant, ou fermeture) — la clôture du choix `dialogue.reponse`/de `jetValider('test')`. */
  | { verbe: 'dialogueSuivant'; transition: DialogueTransition }
  /** L'Esquive de `corpsId` sur la route de l'engin `coqueId`, contre le jet `jet` de la marche (`conduiteDeCoque.ts`). EW 18 l.37-41 */
  | { verbe: 'subirLEperonnage'; coqueId: string; corpsId: string; jet: TestResult }
  /** Avancée d'horloge d'un verbe (fouille, dialogue) : `avancerLeTemps` (`avancerLHorloge`) en tire
   *  les effets PROGRAMMÉS et les ticks — donc APRÈS le dé, sur des Blessures encaissées. */
  | { verbe: 'avancerHorloge'; minutes: number }
  /** Le réassort de l'échoppe `entityId`, la journée de `recherche` passée (`merchantFlow.ts`). LDB 59 l.50 */
  | { verbe: 'reassortirApresLaRecherche'; entityId: string; restockPeriod: number; gossipDay: boolean; recherche: NonNullable<MerchantStocks[string]['recherche']> }
  /** La fin de l'accostage au lieu `toPlaceId` (`voyageEnMer/journee.ts`), `allow` : la relâche à terre accordée ; `evenementTire` : l'événement de
   *  port l'est déjà, il reste l'arrivée, au terme de la route `route` s'il en vient. MDG 79 l.50, l.164 */
  | { verbe: 'finirLAccostage'; toPlaceId: IdDeLieu; allow: boolean; evenementTire?: true; route?: string }
  /** Décor consommé par sa fouille (`interact.consume`). */
  | { verbe: 'retirerEntite'; entityId: string }
  /** Action authorée `unique` JOUÉE sur un décor qui RESTE (drapeau `__action_<entId>_<actionId>`,
   *  `cleActionJouee`) : c'est l'ACTION qui s'épuise, pas le décor. */
  | { verbe: 'marquerActionJouee'; entityId: string; actionId: string }
  /** L'issue d'un Test du héros (`jouerLIssueDuTest`) — elle APPLIQUE des ops, elle attend le dé. `peche`, `statuQuo` et `oppose` :
   *  `IssueDuTest`. MSRC 56 l.9 ; LDB 17 l.81 ; LDB 40 l.36 */
  | { verbe: 'issueDuTest'; actorId: string; issue: IssueDeTest; de: number | null; jet: JetDeTest; tue?: boolean; peche?: number; statuQuo?: true; oppose?: 'gagne' | 'perdu' }
  /** Seam `onIssueChoisie` d'un Test dont `actorId` a décidé l'issue par l'usage de l'entité `de`. HEPG 17 l.21 */
  | { verbe: 'issueChoisie'; actorId: string; de: import('../../engine/issueDeSeance').SourceDUsage }
  /** Effets PROGRAMMÉS dus au même pas d'horloge et pas encore joués (`fireScheduledEffects`). */
  | { verbe: 'effetsProgrammes'; restants: ScheduledEffect[] }
  /** Ce qu'une échéance commune a posé, donné aux autres bandes après son Test (`donnerAuxAutresBandes`).
   *  MyEdO/game#5325 */
  | { verbe: 'donnerAuxAutresBandes'; avant: AvantLEcheance }
  /** Échéances d'effets `onHorloge` du même pas d'horloge pas encore jouées, puis la purge de ses `minutes`
   *  (`horloge.ts`, `jouerLesEcheances`). */
  | { verbe: 'echeancesDHorloge'; restantes: import('../clockHooks').EcheanceDHorloge[]; minutes: number; retenues: import('../clockHooks').ExpositionRetenue[] }
  | { verbe: 'reprendreEntretienDesRounds'; reprise: import('../outOfCombatUpkeep').RepriseEntretienDesRounds }
  | { verbe: 'reprendreEntretienDeLHorloge'; minutes: number; apresLHorloge?: true; restantes?: number; contagion?: import('../contagion').ContagionSpec[] }
  /** CRB 037 l.55. Le Test à cette échéance suit l'entretien, puis le reste de l'attente suit le Test. */
  | { verbe: 'poursuivreLAttente'; minutes: number; echeance?: { heros: string[]; temperature: { id: Id<'temperature'>; volet: import('../../engine/exposure').ExposureKind; difficulte: Difficulty } } }
  /** Suite du tour de campagne après l'entretien de son temps (`tourDeCampagne/bataille.ts`), `morts` : les membres des compagnies
   *  morts avant son pas. MyEdO/game#5753 ; MyEdO/game#5959 */
  | { verbe: 'reprendreLeTour'; morts: readonly string[] }
  /** L'issue de la bataille où le groupe a joué la première rencontre du tour (`tourDeCampagne/bataille.ts`), `retour` la scène où il
   *  se tenait. ADE II 29 l.15 ; MyEdO/game#7672 */
  | ({ verbe: 'suivreLaBataille' } & SuiteDeBataille & BatailleRendue)
  /** La fin du trajet de la compagnie `compagnie` du tour, après la fin de sa dernière Étape (`tourDeCampagne/pistes.ts`).
   *  EDOC 052 l.43 ; EDOC 055 l.11 ; MyEdO/game#7127 */
  | { verbe: 'finirLeTrajet'; compagnie: string }
  /** Les rencontres et les prises des lieux du tour, ses bandes rentrées défendre les leurs (`tourDeCampagne/bataille.ts`). MyEdO/game#5215 */
  | { verbe: 'denouerLesLieux' }
  /** Les affaires suivantes du tour après la fouille du vainqueur d'une rencontre de lieu, puis ses bras de fer et sa
   *  clôture (`tourDeCampagne/bataille.ts`). MyEdO/game#5274 */
  | { verbe: 'reprendreApresLeLieu' }
  /** La suite du tour après ses bras de fer : les rixes qui en restent, sinon sa clôture (`tourDeCampagne/bataille.ts`) ; `morts` : ceux d'avant l'agonie des vaincus, jouée. MyEdO/game#7194 */
  | { verbe: 'cloreApresLesRixes'; morts?: string[] }
  /** La clôture du tour de campagne après ses bras de fer (`tourDeCampagne/cloture.ts`). MyEdO/game#7191 */
  | { verbe: 'cloreLeTour' }
  /** La solde des troupes du tour, avant sa clôture (`noyau/soldeDesTroupes.ts`). ADE II 27 l.41-42 ; MyEdO/game#7672 */
  | { verbe: 'solderLesTroupes' }
  /** Les sièges du tour, avant sa clôture (`noyau/siegesDuTour.ts`). ADE II 27 l.42 ; MyEdO/game#7708 */
  | { verbe: 'tenirLesSieges' }
  /** Les rumeurs du tour, avant sa clôture (`tourDeCampagne/`) ; `compagnies`, celles qui vont encore aux nouvelles, absentes :
   *  les rumeurs passent d'abord. MyEdO/game#7128 */
  | { verbe: 'prendreLesNouvelles'; compagnies?: readonly IdDeCompagnie[] }
  /** L'humeur des habitants des lieux au terme du tour, puis ce qu'elle y fait (`noyau/humeurDesLieux.ts`). EERC 108 l.5-39 ; MyEdO/game#7672 */
  | { verbe: 'compterLHumeur' }
  | { verbe: 'suivreLHumeur' }
  /** Le captif de guerre `captif` livré à la justice, son jugement rendu (`noyau/sortDesCaptifs.ts`). MyEdO/game#7707 */
  | { verbe: 'relacherLeCaptif'; captif: string }
  /** Ce que les compagnies ont décidé de captifs hors de leur partie (`Compagnie.captifsARegler`, `noyau/sortDesCaptifs.ts`). MyEdO/game#5325 */
  | { verbe: 'reglerLesCaptifs' }
  /** Le tour, une fois réglé ce que les compagnies ont décidé (`noyau/tourDeCampagne/actions.ts`). MyEdO/game#5325 */
  | { verbe: 'lancerLeTour' }
  /** `nombre` compagnies de la faction `faction` à lever, l'une après l'autre (`tourDeCampagne/actions.ts`) ; `entour` : une levée
   *  cachée s'y tient à l'entour de ce lieu, sans lui partout ; `lieu` : la cachette tirée de la première, elle seule.
   *  MyEdO/game#7467 ; #7589 */
  | { verbe: 'leverDesCompagnies'; faction: Id<'faction'>; nombre: number; entour?: IdDeLieu; lieu?: IdDeLieu }
  /** Le tour de campagne suivant, après ses levées (`tourDeCampagne/cloture.ts`). MyEdO/game#7467 */
  | { verbe: 'passerAuTourSuivant' }
  /** Les chasses du tour (`noyau/chasse.ts`), des compagnies `chasseurs`, toutes par défaut. MyEdO/game#7467 */
  | { verbe: 'chasserLeTour'; chasseurs?: readonly IdDeCompagnie[] }
  /** Les gestes de la justice du tour (`noyau/justiceDuTour.ts`), `gestes` absent : à relever, puis la clôture du tour.
   *  MyEdO/game#7420 */
  | { verbe: 'jugerLeTour'; gestes?: readonly import('../justiceDuTour').GesteDeJustice[] }
  /** Ce que rapporte le lieu tenu `lieu` à la clôture du tour (`tourDeCampagne/deroule.ts`). MyEdO/game#7431 */
  | { verbe: 'rapporterLeLieu'; lieu: IdDeLieu }
  /** Le rapport du lieu `lieu` à la compagnie `compagnie`, une fois joué ce qu'il lui vaut : ce qu'a reçu le héros `porteur`, qui portait `avant`, et son
   *  partage (`tourDeCampagne/journal.ts`). MyEdO/game#7431 */
  | { verbe: 'direLeRapport'; lieu: IdDeLieu; compagnie: IdDeCompagnie; porteur: string; avant: { argent: number; objets: Readonly<Record<string, number>> } }
  /** Le contrôle dû par les lots `lots` (`CargoLot.uid`) à l'entrée du lieu `lieu` (`controleDeCargaison.ts`). MyEdO/game#7473 */
  | { verbe: 'controlerLaCargaison'; lieu: IdDeLieu; lots: readonly string[] }
  /** L'ouverture de la halle du lieu après le contrôle de la cargaison (`landMarketFlow.ts`). MyEdO/game#7473 */
  | { verbe: 'ouvrirLeMarche' }
  /** La paie de la compagnie au travail `compagnie` après les Tests de Revenus d'une semaine
   *  (`travailDesCompagnies.ts`). MyEdO/game#7147 */
  | { verbe: 'poursuivreLaPaie'; compagnie: string }
  /** L'accueil du groupe dans sa scène, ses PNJ nés (`entreeEnScene.accueillirEnScene`). #7589 */
  | { verbe: 'accueillirEnScene' }
  /** Le Flow `flow` que vaut au groupe son arrivée, puis les déclencheurs de sa case (`entreeEnScene.jouerLArrivee`). MyEdO/game#7875 */
  | { verbe: 'jouerLArrivee'; flow?: Flow }
  /** Les renforts `ids`, leur Initiative déterminée, prennent leur rang (`combat/initiativeDeCombat.ts`). MyEdO/game#5211 */
  | { verbe: 'rangerLesRenforts'; ids: readonly string[] }
  /** Le combat demandé pendant les naissances de la scène (`confierAuxNaissances`). #7589 */
  | { verbe: 'lancerLeCombat'; rencontre: string; onVictory?: Flow; opts?: Parameters<import('../machinerieDuNoyau').MachinerieDuNoyau['lancerLeCombat']>[2] }
  /** Le plan du héros `heros` suivi, les dés d'un achat en suspens tombés (`delegationDuPlan.ts`) ; `ia` : par le pilote IA ;
   *  `pxSeuls` : sans acheter ses objets. #7589 ; MyEdO/game#7875 */
  | { verbe: 'suivreLePlan'; heros: IdDeMembre; reprise: import('../monde/planDuNiveau').RepriseDuPlan<RaisonDuRefus>; ia?: true; pxSeuls?: true | undefined }
  /** La série d'attaques subies de `op`, son assaillant et le membre du bord nés aux faces `faces` (`combat/porterLeCoup.ts`).
   *  MDG 79 l.81-84, l.96-98 ; #7589 */
  | { verbe: 'commencerLaSerieSubie'; cible: { heros: string } | { poste: MembreDuBord['poste']; id: string }; assaillant: string;
    op: Extract<GameOp, { op: 'attaquesSubies' }>; restantes: number; apresSuite?: Suite; faces: FacesDeNaissance }
  /** Les invoqués `ids` de `invocateur` posés en rencontre, nés aux faces `faces` (`summonFlow.ts`). ZI 47 l.159 ; #7589 */
  | { verbe: 'poserLesInvoques'; invocateur: string; invocation: Extract<GameOp, { op: 'summon' }> | Omit<Extract<GameOp, { op: 'summon' }>, 'op'>; opts: import('../summonFlow').SummonOpts; ids: readonly string[]; dejaDit?: true; faces: FacesDeNaissance }
  /** Le Test opposé du nœud `noeud`, que font les `heros`, son rival `rival` né aux faces `faces` (`effets/`). LDB 12 l.160-166 ; #7589 */
  | { verbe: 'opposerLeRival'; noeud: Extract<Flow, { kind: 'test' }>; label: string; porteur?: PorteurDuFlow; heros: readonly string[]; rival: string; faces: FacesDeNaissance }
  /** Le Test du nœud `noeud` que fait la créature `tiers`, née aux faces `faces`, face au `groupe` (`effets/`). DSLF 041 l.91 */
  | { verbe: 'faireJeterLeTiers'; noeud: Extract<Flow, { kind: 'test' }>; label: string; porteur?: PorteurDuFlow; groupe: readonly string[]; tiers: string; faces: FacesDeNaissance }
  /** L'acte `jeu` contre la cible de l'intrigue, sa fiche née aux faces `faces` (`intrigueFlow.ts`). HEPG 51 l.174-219 ; #7589 */
  | { verbe: 'opposerLaCible'; jeu: import('../intrigueFlow').ActeEnJeu; faces: FacesDeNaissance }
  /** Les faces `faces` des fiches des artisans gardées sur leur commande de l'ouvrage `objet`
   *  (`opsDIntermede.commanderUnOuvrage`). ADE II 21 l.83 ; #7589 */
  | { verbe: 'garderLesArtisans'; objet: string; faces: FacesDeNaissance }
  /** La bête née en Personnage une fois ses dés tombés. ADE3 68 l.5-41 ; #7589 */
  | { verbe: 'naitreEnPersonnage'; naissance: NaissanceEnCours; choix: ChoixDeNaissance; faces: FacesDeNaissance }
  | { verbe: 'jeterLActiviteConfiee'; id: string; effet: Extract<Effect, { type: 'confierUneActivite' }>; heroId: string; label: string; malus?: number; faces: FacesDeNaissance }
  /** L'entrée du groupe dans l'embuscade `then`, sa bande tirée au flux `flux` et aux faces `faces` (`travelFlow.ts`).
   *  MyEdO/game#7502 ; #7589 */
  | { verbe: 'entrerDansLEmbuscade'; then: import('../travelFlow').EmbuscadeDeRoute & { route: string }; flux: string; faces: FacesDeNaissance }
  /** L'attaque de la compagnie `compagnie` en marche au tour sur la route `route`, `surpris` ou non, sa bande tirée au flux `flux` et aux faces
   *  `faces` (`tourDeCampagne/assaillants.ts`). MyEdO/game#7134 */
  | { verbe: 'lancerLesAssaillants'; compagnie: IdDeCompagnie; route: string; flux: string; surpris: boolean; faces: FacesDeNaissance }
  /** L'entrée du héros `id` né de la fiche de créature `fiche` aux faces `faces`, recruté par le siège `siege`
   *  (`partyFlow.recruterLeHeros`). #7589 */
  | { verbe: 'accueillirLaRecrue'; id: string; fiche: import('../creation/engagement').FicheDeCreature; compagnie?: IdDeCompagnie; options: import('../partyFlow').OptionsDeRecrutement; siege: number; faces: FacesDeNaissance }
  /** Ce qui suit une passe de l'opération, ses Blessures subies (`medicFlow.suivreLaPasse`). LDB 12 l.172 ; RM 31 l.33 */
  | { verbe: 'suivreLaPasse'; minutes: number }
  /** L'opération armée après le Round de sa passe (`medicFlow.poursuivreLOperation`, LDB 12 l.172). */
  | { verbe: 'poursuivreLOperation' }
  /** La file de frappes poursuivie après celle qui a tenu la main (`combat/gratuites.poursuivreLesFrappes`). CRB 035 l.57 ; #7491 */
  | { verbe: 'poursuivreLesFrappes'; file: FileDeFrappes }
  /** Le départ du fuyard `moverId` devant `foeId`, une fois joués les créneaux de sa Fuite, et ses `brises` États Brisés
   *  (`combat/finDeCombat.completeFlee`). CRB 035 l.57 */
  | { verbe: 'completerLaFuite'; moverId: string; foeId: string; brises: number }
  /** Le Rituel `rituel` à l'étape qui suit : un tour de sa boucle, son Test de Focalisation, ou ses
   *  conséquences (`rituelFlow.poursuivreLeRituel`), qui lisent l'`issue` du Test d'Incantation ; `choix` : ceux d'avant son paiement ; `prealable` : son prochain Test préalable ; `preparation` : ses heures d'avant le premier tour ; `fin` : il quitte son site. VDM 10 l.129-141, VDM 12 l.33, l.183 */
  | { verbe: 'poursuivreLeRituel'; rituel: RituelEnCours; etape: 'choix' | 'prealable' | 'preparation' | 'tour' | 'focalisation' | 'echec' | 'fin'; issue?: IssueDeTest }
  /** Le dénouement de la poursuite d'une scène : la rencontre `encounter` s'ouvre aux poursuivis rejoints. LDB 15 l.94 */
  | { verbe: 'ouvrirLaRencontre'; encounter: string; verdict: VerdictDePoursuite }
  /** L'op `summon` hostile que `casterId` a subie hors de la rencontre, une fois son geste résolu (`summonFlow.ts`). LDB 40 l.73, l.84 */
  | { verbe: 'ouvrirLInvocation'; casterId: string; op: import('../summonFlow').Summon; opts: import('../../engine/types').PorteeDInvocation }
  /** Le dénouement de la poursuite d'un trajet : `flow` se joue à chaque poursuivi rejoint, son porteur. LSS 35 l.77 */
  | { verbe: 'subirLeRattrapage'; flow: Flow; label: string; verdict: VerdictDePoursuite }
  /** Le dénouement de la poursuite d'une scène : le dialogue `rejoints`, ou `semes`, s'y ouvre. EDO 44 l.69 */
  | { verbe: 'direLaPoursuite'; rejoints: string; semes: string; verdict: VerdictDePoursuite }
  /** Le dénouement de la poursuite d'un trajet dont la route `route` a son embuscade : elle s'ouvre aux poursuivis
   *  rejoints, et leurs poursuivants (`bande`) y tiennent la place de l'adversaire. LSS 35 l.77 */
  | { verbe: 'rejoindreLEmbuscade'; route: string; bande: Bande; verdict: VerdictDePoursuite }
  /** Le dénouement de la poursuite d'un camp qui a fui le combat (`poursuiteDuCombat.ts`). LDB 15 l.94 ; AA 83 l.113-123 */
  | { verbe: 'reprendreLeCombat'; verdict: VerdictDePoursuite }
  /** Le dénouement de la poursuite d'un recherché sommé en vain (`chasse.jugerLaTraque`). DSLF 104 l.17 */
  | { verbe: 'jugerLaTraque'; chasseur: IdDeCompagnie; objectif: string; verdict: VerdictDePoursuite }
  /** Ce que la Langue de `attackerId` fait de `cibleId` une fois la traction jouée (`combat/gratuites.acheverLaTraction`). LDB 85 l.213 ;
   *  CRB 115 l.328 */
  | { verbe: 'acheverLaTraction'; attackerId: string; cibleId: string; def: ManeuverDef }
  /** La poursuite des adversaires en fuite, que le groupe a choisie (`poursuiteDuCombat.ts`). LDB 15 l.88 */
  | { verbe: 'poursuivreLesFuyards' }
  /** La Fuite de `moverId` devant `foeId`, qui a choisi de le frapper ou d'y renoncer (`poursuiteDuCombat.ts`). AA 83 l.123 */
  | { verbe: 'jouerLaFuite'; moverId: string; foeId: string; issue: IssueDuCoupDeFuite }
  | {
    verbe: 'reprendreLaNuit'; p: import('../restFlow').PendingRest; nightsLeft: number;
    extraContagion: import('../contagion').ContagionSpec[]; reprise?: import('../restFlow').RepriseDeLaNuitReglee;
  }
  | { verbe: 'reprendreLeRepos'; reprise: import('./repos').RepriseDuRepos }
  | { verbe: 'terminerLInterlude'; suite: import('../interlude/etat').SuiteDuReposDInterlude }
  /** Le Test de la Compétence `teste` joué sur la coque `coqueId`, que son dé `roll` éprouve au moteur (`critiqueDeNavire.ts`).
   *  MDG 56 l.117 ; MSRC 39 l.248 */
  | { verbe: 'eprouverLeMoteur'; coqueId: string; teste: RefDesignee; reussi: boolean; sl: number; roll: number }
  /** L'épreuve `test` d'un coup à plusieurs `victimes`, une fois tombés les dés de ses Dégâts (`problemeDeVehicule.ts`).
   *  SWC 05 l.95, l.173-174 */
  | { verbe: 'eprouverLesVictimes'; id: string; victimes: string[]; test: import('../../engine/flowCore').FlowTestNode; ctx: OpsCtxPorte; horsOrdres?: true }
  /** Un coup a brisé en marche le véhicule `coqueId` : qui le conduit l'éprouve (`problemeDeVehicule.ts`). SWC 05 l.55 ;
   *  EDOC 047 l.25 */
  | { verbe: 'eprouverLaConduite'; coqueId: string }
  /** Le véhicule du trajet a subi en route un Problème, ses dés tombés (`problemeDeVehicule.ts`). EDOC 044 l.85-99 */
  | { verbe: 'finirAPied' }
  /** La manche que l'équipage joue contre les États de la coque `meta.hullId`, en voyage (`combat/`). MDG 70 l.21-25 ;
   *  MDG 56 l.135-154 */
  | { verbe: 'secourirLaCoque'; meta: CascadeStepMeta }
  /** Le reste du jour en mer, après la Progression et la panne qu'elle a causée (`voyageEnMer/`). MDG 56 l.117 */
  | { verbe: 'poursuivreLeJourEnMer' }
  /** La tranche de vol que les Critiques d'un « Tenir l'air » raté ont suspendue (`airVoyageFlow.ts`). EER 014 l.29 */
  | { verbe: 'poursuivreLeVol' }
  /** Le héros `heroId`, tel que la partie vient de l'écrire, porté au roster de l'hôte (`plateforme.persisterLeHeros`). */
  | { verbe: 'persisterLeHeros'; heroId: string }
  /** La route sur l'eau ou en l'air du trajet en cours, une fois le groupe monté à bord (`travelFlow.ts`). #5155 */
  | { verbe: 'poursuivreLaTraversee' }
  /** Le Test de la traversée rapide, une fois le groupe monté à bord (`voyageEnMer/journee.ts`). MDG 78 l.21-37 ; #5155 */
  | { verbe: 'ouvrirLaTraverseeRapide' }
  /** L'eau, l'horloge et l'accostage de la traversée rapide, après son palier (`voyageEnMer/journee.ts`). MDG 78 l.21-37 */
  | { verbe: 'acheverLeVoyageRapide' }
  /** L'arrivée du groupe passé en mer sur un navire marchand, ses jours de traversée écoulés (`travelFlow.ts`). MDG 78 l.56-75 */
  | { verbe: 'debarquer' }
  /** La nuit en mer après les dés de l'infestation (`voyageEnMer/journee.ts`). MDG 79 l.65 */
  | { verbe: 'passerLaNuitEnMer' }
  /** Suite du pas maritime déjà écoulé. */
  | { verbe: 'reprendreLeTempsEnMer'; borneDuPas: number; minutes: number; reste: 'horloge' | 'entretien' }
  /** Écran de victoire (`finalizeBattle`), POSÉ après le dé : il ne doit pas s'ouvrir devant lui, et
   *  ses deltas de PX/bourse se LISENT après l'encaissement — d'où les bornes AVANT (PX de chaque héros, bourse), pas un total. */
  | { verbe: 'ouvrirEcranDeVictoire'; ecran: Omit<PendingVictory, 'xp' | 'gold'>; xpAvant: Readonly<Record<string, number>>; laitonAvant: number }
  /** Dénouement d'une séquence allée au bout sous un geste hors cascade ouvert (`dispatchCascadeDone`), joué à sa
   *  fermeture. #5640 */
  | { verbe: 'denouerLaSequence'; done: PendingCascade }
  /** Reprise du pilote immédiat que le geste hors cascade ouvert par une de ses étapes a arrêté (`reprendreLePilote`),
   *  jouée à sa fermeture. #6173 */
  | { verbe: 'reprendreLePilote'; sequence: SequenceDuPilote }
  /** Teardown de fin de combat : reprise de la bataille de masse puis de la séquence parquée. */
  | { verbe: 'teardownDeVictoire'; kills: number; batailleDeMasse: boolean }
  /** Teardown du combat que le groupe n'a pas gagné : reprise de la séquence parquée, puis l'anéantissement de la partie de campagne. */
  | { verbe: 'teardownDuRepli' }
  /** Reste d'un lot d'Effets d'auteur, rejoué par le walker de SCÈNE (`runFlow`). */
  | { verbe: 'reprendreFlow'; flow: Flow; label?: string; porteur?: PorteurDuFlow; issue?: IssueDeTest }
  /** L'Activité que compose le héros `heroId`, reprise une fois lié le prix `prix` de son tuteur, ou joué ce que sa carrière place
   *  avant ses Revenus (`interlude/pratique.pratiquer`). LDB 23 l.64-70, l.130-134 ; CRB 048 l.214-226 ; Salzenmund 71 l.69 */
  | { verbe: 'reprendreLaPratique'; heroId: IdDeHeros; composition: CompositionDActivite; prix?: Prix; label: string }
  /** L'objet `objet` dont `heroId` vient d'user, affronté pour ses Groupes (`encounterPsychFlow.affronterLObjetUtilise`).
   *  ADE II 08 l.168 */
  | { verbe: 'affronterLObjetUtilise'; heroId: string; objet: string }
  /** L'usage d'un produit par `heroId`, joué une fois sa durée `duree`, en minutes, liée (`consumableFlow.jouerLUsage`), puis ses
   *  `suites`. LDB 71 l.20-35 ; LDB 72 l.22-30 ; VDM 75 l.60 */
  | { verbe: 'jouerLUsage'; heroId: string; flow: import('../../engine/flowCore').Flow; duree?: FormuleLiee; label: string; source?: EffectSource; issue?: IssueDeTest; suites?: SuiteDeDeterioration[] }
  /** La peine que garde le membre rééduqué de `heroId`, posée une fois sa durée `duree`, en minutes, liée (`medicFlow.ts`).
   *  LDB 18 l.120, l.179 */
  | { verbe: 'poserLaPeineDeReeducation'; heroId: string; ops: GameOp[]; critiqueId?: string; regenerable?: string; duree: FormuleLiee; label: string }
  /** L'enfant de `mere` et `pere` naît, conçu pour le terme `terme`, une fois sa pièce tombée : `sexe` 1, fille ; 2, fils
   *  (`noyau/enfants.ts`). LDB 43 l.50 */
  | { verbe: 'naitre'; naissance: NaissanceAVenir; terme: number; sexe: FormuleLiee; label: string }
  /** Les jours `duree` d'un travail fini au chantier, au moins un, passés une fois liés (`voyageEnMer/perils.ts`).
   *  MDG 79 l.173 ; MDG 56 l.37, l.97 */
  | { verbe: 'passerLesTravaux'; duree: FormuleLiee; label: string }
  /** La suite de la chaîne de Conduite d'attelage du jour, après les dés d'un Problème de véhicule (`travelFlow.ts`).
   *  EDOC 044 l.85-105 */
  | { verbe: 'cloreLePasDeCourse'; journee: { km: number; hours: number } }
  /** Le jour du véhicule à machine continue derrière un incident (`machineEnRoute.ts`). EW 17 */
  | { verbe: 'poursuivreLaMarche'; marche: import('../machineEnRoute').MarcheALaMachine }
  /** Ce que le véhicule du cocher `cocher` et ses passagers deviennent dans la poursuite, après les dés de son Problème
   *  (`poursuiteComplexe.ts`). EDOC 044 l.85-105 */
  | { verbe: 'suivreLAttelage'; cocher: string }
  /** La fin d'une fouille après les dés de son butin (`sites.ts`). Lustria 84 l.44-51 */
  | ({ verbe: 'finirLaFouille' } & import('../sites').FouilleAFinir)
  /** L'événement de port dont l'heure est venue (`voyageEnMer/escale.jouerLEvenementDePort`). MDG 79 l.50 */
  | ({ verbe: 'evenementDePort' } & EvenementDePort)
  /** Suite d'un événement à liaison d'équipage (`voyageEnMer/escale.jouerLEvenementDePort`), jouée après le retrait des
   *  marins : ses retours `{tire: cle}` deviennent les postes perdus depuis les registres `avant` le retrait.
   *  MDG 79 l.164 */
  | { verbe: 'ramenerLesMarins'; cle: string; suite: Flow; avant: Pick<CampaignVessel, RegistreDuBord>; label: string }
  /** Reste d'une pile de Flow d'effet déclenché, rejoué par le walker de COMBAT (`runCombatFlow`) sur
   *  sa cible et avec le contexte porté de sa pile, celui de ses frappes accordées compris. */
  | { verbe: 'reprendreFlowDeCombat'; flow: Flow; cibleId: string; ctx: OpsCtxPorte; label: string; freeAttack?: FreeAttackFreeze | FrappesDeManoeuvre }
  /** Le contrecoup tiré au Tableau d'Incantation Imparfaite, dénoué une fois liés la durée et le rayon de sa rangée
   *  (`combat/contrecoupDuSort.denouerLeContrecoup`). CRB 070 l.177, l.196 */
  | { verbe: 'denouerLeContrecoup'; contrecoup: PendingMiscastStep; resultat: MiscastResult; label: string }
  /** CRB 038 l.72+76. Les PB supplémentaires et le solde de la Blessure suivent ses Tests ; `magique` : le coup l'est
   *  (`vientDeMagie`, VDM 83 l.155). */
  | { verbe: 'cloreLeCritique'; cibleId: string; critiqueId: string; regenerable?: string; auteurId: string | null; label: string; location: HitLocation; pertes: GameOp[]; rechute?: number; magique?: true; typesDesDegats?: readonly string[] }
  /** La cible d'une série d'attaques subies rendue à son hôte après les Tests de sa fin (`combat/attaque.sortirDeLaSerieSubie`).
   *  LDB 18 l.171 */
  | { verbe: 'sortirDeLaSerieSubie' }
  /** Après-coup d'un coup appliqué (`combat/apresLeCoup.jouerLApresCoup`), confié à l'étape que son application a poussée
   *  et qui attend (`combat/toucheDuCoup.applyAttackResult`). */
  | { verbe: 'apresCoup'; queue: QueueDuCoup }
  /** Fin de la touche d'une manœuvre dont un dé fait attendre les effets, `avant` : les Blessures et l'État Empêtré de la
   *  cible avant eux (`combatManeuvers.ts`). LDB 85 l.170 */
  | { verbe: 'acheverLaManoeuvre'; touche: ToucheDeManoeuvre; avant: { pb: number; empetre: number } }
  /** Les Blessures que la coque a perdues depuis `avant` comptent comme Usure (`voyageEnMer/perils.ts`). MDG 79 l.79 */
  | { verbe: 'compterLUsure'; avant: number }
  /** Les Traits et les Talents que la frappe nue de `frappeurs` faisait taire jouent à nouveau (`combat/deplacement.taireLesDons`). TOS 28 l.73 */
  | { verbe: 'rendreLesDons'; frappeurs: string[] };

/** Les `nombre` Particularités qu'une étude ratée fait soupçonner à tort à l'objet `objet`, dont `soupcons` déjà désignées.
 *  ADE II 21 l.51-52 */
export interface SoupconDObjet { objet: string; activite?: EffectSource; nombre: number; soupcons: string[] }

/** Une clôture dont les valeurs se lient à la porte avant qu'elle se joue (`effets/ops.lierLaSuite`), libellée, un Flow sans titre excepté. */
export type ClotureALier = Extract<Cloture, { verbe: 'reprendreFlow' }> | Extract<Cloture, { verbe: 'reprendreFlowDeCombat' | 'reprendreLaPratique' | 'jouerLUsage' | 'poserLaPeineDeReeducation' | 'denouerLeContrecoup' | 'passerLesTravaux' | 'naitre' }> & { label: string };

/**
 * CONTEXTE d'une feuille d'ops PORTÉ jusqu'à sa reprise (#1508, #2689) — la partition TOTALE d'`OpsCtx`
 * (`engine/ops`) : la part GELÉE voyage telle quelle (`gelerOpsCtx`), les Combattants par ID, le reste
 * se rebâtit (`effets/ops.ctxRepris`).
 */
export interface OpsCtxPorte {
  gele: OpsCtxGele;
  casterId?: string;
  victimeId?: string;
  hullId?: string;
  crewIds?: string[];
}

/**
 * SUITE confiée au porteur qui tient la main (#2689) : une liste ORDONNÉE de clôtures, rejouée dans
 * l'ordre de la confidence (`effets/suites.confierLaSuite`, `jouerLesClotures`).
 */
export type Suite = Cloture[];

/** Le RÉFÉRENT des Formules d'une étape : celui de son contexte porté (étape mono), sinon `casterId`
 *  (bande). */
export function referentDeLEtape(step: Pick<CascadeStep, 'meta'>): string | undefined {
  return step.meta?.opsDeCtx?.casterId ?? (typeof step.meta?.casterId === 'string' ? step.meta.casterId : undefined);
}

export type IdentitesDuChoix = { sceneId: string | null; ids: string[] };

/** ADE II 21 l.276 */
export interface MunitionPerdue { objet: ItemInstance; pos: Pt }

/** Ce qui tombe à la case d'arrivée d'une Dispersion (`combat/crochets.ouvrirLaDispersion`) : l'objet d'une arme de jet ratée,
 *  déjà lâché par son lanceur ; l'objet qu'un désarmement a fait lâcher ; un corps qu'un effet déplace ; ou la munition larguée,
 *  qui explose. LDB 14 l.140-149 ; CRB 021 l.195 ; DPG 27 l.115-117 */
export type ChuteDispersee =
  | { genre: 'armeLancee'; attaquantId: string; cibleId: string; arme: Weapon; objet?: ItemInstance }
  | { genre: 'armeDesarmee'; objet: ItemInstance }
  /** L'impact différé d'un Projectile magique : la zone qui l'attend (`BattleZone.id`). CRB 071 l.239 */
  | { genre: 'impact'; zoneId: string }
  /** Le combattant sous qui une téléportation surgit. CRB 071 l.319 */
  | { genre: 'eruption'; occupantId: string; teleportation: Teleportation }
  /** Le combattant qu'un effet fait errer (op `tourImpose`). VDM 51 l.107 */
  | { genre: 'errance'; marcheurId: string }
  | { genre: 'explosion' } & SouffleAuPoint;

/** Le souffle de la pièce `arme` sur une case : ses Dégâts, le jet qui la porte et son issue, le lieu touché, la distance de son tir en
 *  cases ; `margin`, le DR du tir qui touche ; `rebond`, il est le second ; `meche`, les Rounds qu'il attend à terre. LDB 62 l.252 ; DPG 27 l.117 ; AA 64 l.15 */
export interface SouffleAuPoint { passe: LaissezPasser; attaquantId: string; distanceTiles: number; arme: Weapon; degats: number; jet: JetPourToucher; issue: IssueDeTest; lieu: HitLocation; margin?: number; rebond?: true; meche?: number }

/** La Dispersion en attente de ses dés : le lanceur et la cible, les dés de distance et leur unité, le plafond de la
 *  distance en mètres, la direction déjà tombée ou choisie, la distance choisie en `unite`, et ce qui tombe à l'arrivée.
 *  LDB 14 l.140-149 ; CRB 036 l.257-259 ; LDB 10 l.306 */
export interface DispersionDifferee {
  depuis: Pt;
  vers: Pt;
  distance: DiceSpec;
  unite: 'm' | 'pieds';
  plafondM?: number;
  direction?: number;
  distancePosee?: number;
  chute: ChuteDispersee;
}

/** Le désarmement dont l'attaquant décide l'issue : la saisie en l'air (étape `saisieEnLAir`), ou, au Désarmer, la marge
 *  du Test opposé gagné et la distance déjà choisie (étapes `issueDuDesarmer`, `directionDuDesarmer`). CRB 021 l.195 ;
 *  LDB 10 l.306 */
export interface DesarmementEnSuspens {
  attaquantId: string;
  porteurId: string;
  arme: Weapon;
  marge?: number;
  distance?: number;
}

/** Le geste qu'une étape retient et rejoue par son verbe : celui du joueur, ou un commit de clic de la machinerie. */
export interface GesteRetenu {
  verbe: keyof import('../actionsDuNoyau').ActionsDuNoyau | keyof import('../machinerieDuNoyau').MachinerieDuNoyau;
  args: import('../etat').ValeurJson[];
}
