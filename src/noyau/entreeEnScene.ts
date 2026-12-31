/** Entrée en scène : partie neuve (`lancerLaScene`, `chargerLeProjet`), changement de scène (`quitterLaScene`) et entrée
 *  dans une scène construite en gardant le monde (`entrerDansLaScene`). */
import { registerScene, sceneAuteurDuRegistre, sceneDuRegistre, sceneOuLOnEntre } from './monde/registreDesScenes';
import { rectJouable, startOf, type Scene } from './monde/scene';
import type { NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import { findFreeTile } from './monde/combatGeometry';
import { spawnFacing } from './monde/exploreNav';
import { meneurDuMonde, poserCapDuGroupe } from './monde/combatants';
import { emettreLeDeplacement } from './combatPlacement';
import { etatInitialDuJeu, type Jeu } from './etat';
import * as possessionsFlow from './possessionsFlow';
import { bus, EVT } from './bus';
import { entreeDeNarration, type RaisonDuRefus } from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';
import { openEncounterPsych } from './encounterPsychFlow';
import { poserLeGroupe } from './marcheDuGroupe';
import { jouerFlowEntier } from './effets/marche';
import { runFlow } from './effets/effets';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { PendingCascade } from './pendings/cascade';
import { signalerLesMatieres } from './metauxEtGemmes';
import { pushReveal } from './effets/journal';
import { emptyNarratif } from './monde/campaignNarratif';
import { garanti } from '../lib/garanti';
import { refuserGeste } from './refusVisible';
import { reprendreLePilote, suspendActiveCascade, dropSceneEntrySteps, dropBattleSequences, reprendreLaPileALArrivee, resumeSuspendedCascade } from './cascade';
import { cloreLeCombatQuitte } from './combat/finDeCombat';
import { emmenerLesInvocations } from './summonFlow';
import * as partyFlow from './partyFlow';
import { premierJeuDuGroupe } from './succession';
import { mutationDeLaScene } from './monde/sceneInstance';
import { sceneApresLeCombat } from './monde/zones';
import { resetFields } from './stateFields';
import { TIME_COST } from '../engine/timeCost';
import { campaignStart, dayIndex, MINUTES_PER_DAY, minutesUntilNext } from '../engine/clock';
import { lieuDeLaScene } from './worldMap';
import { refusDesCompagniesDeDepart } from './tourDeCampagne/departs';
import { refusDuReglageDuTour } from './tourDeCampagne/rencontre';
import { refusDuProfil } from './profilsDeCompagnie';
import { avecLaCompagnie, avecLaPosition, herosPlaces } from './compagnies';
import { poserLEntrepriseDeDepart, poserLesBiensDuHeros } from './tenueFlow';
import { poserLesContactsDeDepart } from './contacts';
import type { Get, Set, SetDesClesReservees } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { compteursDeRencontreRemis, horsDeLaScene } from '../engine/persistence';
import { confierAuxNaissances, ouvrirLesNaissances } from './naissances';
import { entreDansUnInterieur, eprouverLEntree } from './entree';
import type { FragmentDeTables } from './tablesPosees';
import type { Pt } from './monde/path';
import type { Applique } from '../engine/faits';
import { sansLesGensDuBord } from './voyageEnMer/bord';
import { estLaSceneDuBord } from './registresDuBord';

/** La BORNE hors combat des compteurs de rencontre (`compteursDeRencontreRemis`) : la scène quittée `sceneId` les remet
 *  aux héros du groupe, dont les effets bornés à elle sortent dans `sortis` (`horsDeLaScene`), et aux fiches gardées de ses
 *  PNJ (`fichesDesPnj`). #2333 ; LDB 41 l.17 ; LDB 09 l.260 ; #5056 ; HEPG 44 l.195 */
function compteursDeRencontreBornesALaScene(s: Pick<Jeu, 'party' | 'fichesDesPnj'>, sceneId: string, sortis: Applique, cat: Catalogue): Pick<Jeu, 'party' | 'fichesDesPnj'> {
  return {
    party: s.party.map((h) => horsDeLaScene(compteursDeRencontreRemis(h, cat), sortis, cat)),
    fichesDesPnj: s.fichesDesPnj.map((g) => (g.sceneId === sceneId ? { ...g, fiche: compteursDeRencontreRemis(g.fiche, cat) } : g)),
  };
}

/** Pourquoi le groupe ne quitte pas la scène pour `sceneId` : elle n'est pas au registre ; `null` sinon. Verdict de
 *  `quitterLaScene` et de l'effet `transition`. PUR. */
export const refusDeQuitterLaScene = (sceneId: string): RaisonDuRefus | null =>
  (sceneDuRegistre(sceneId) ? null : { motif: 'sceneInconnue', id: sceneId });

/** Le départ d'une carte est-il déjà posé dans la partie `s` : une compagnie pilotée (`Compagnie.pilotage`) s'y tient,
 *  ce que seules la pose des compagnies de départ (`poserLesCompagniesDeDepart`) et les levées du tour qui la suit
 *  font naître. PUR. MyEdO/game#7148 */
const departPose = (s: Pick<Jeu, 'compagnies'>): boolean => s.compagnies.some((c) => c.pilotage !== undefined);

/** Les instances de scène `instances` une fois la scène `quittee` quittée, sans place de héros : son delta contre sa scène
 *  auteur (`mutationDeLaScene`), retiré quand elle n'en a pas. PUR. #707 */
export function instancesALaSortie(instances: Jeu['sceneInstances'], quittee: Jeu['scene'], cat: Catalogue): Jeu['sceneInstances'] {
  if (!quittee) return instances;
  const { [quittee.id]: _passee, ...autres } = instances;
  const auteur = sceneAuteurDuRegistre(quittee.id);
  const mutation = auteur && mutationDeLaScene(sansLesGensDuBord(quittee), auteur, cat);
  return mutation ? { ...autres, [quittee.id]: mutation } : autres;
}

/** Avant la première scène de la partie, les séquences ouvertes (les dés d'un héros entré au groupe, `recruterLeHeros`, et
 *  ce qu'ils ouvrent) se résolvent d'office : l'état neuf du lancement ne les garde pas. #7589 */
function solderAvantLaPremiereScene(get: Get, set: SetDesClesReservees): void {
  if (get().scene) return;
  for (let c = get().pendingCascade; c; c = get().pendingCascade) {
    set({ pendingCascade: null });
    reprendreLePilote(get, set, { ...c, piloteImmediat: {} });
    resumeSuspendedCascade(get, set);
  }
}

/** L'accueil du groupe dans sa scène : la Psychologie à la rencontre des PNJ présents, les matières que ses runes y cherchent, puis la carte d'entrée de zone, une
 *  étape d'affichage poussée en séquence PROPRE (`own`) : elle passe devant les Tests de Sang-froid, parqués par la doctrine
 *  du slot et repris à sa clôture ; le journal garde l'archive. */
function accueillirEnScene(get: Get, set: Set): void {
  openEncounterPsych(get, set);
  signalerLesMatieres(get, set);
  const { scene } = get();
  if (scene?.startMessage) pushReveal(get, set, { kind: 'entreeEnScene', title: dataLabel(scene.label), lines: [entreeDeNarration(dataLabel(scene.startMessage.texte))], sceneId: scene.id }, { own: true });
}

/** Le groupe arrive dans sa scène : ses PNJ naissent (`ouvrirLesNaissances`), `EVT.ARRIVEE_EN_SCENE`, puis l'accueil, qu'une
 *  naissance encore ouverte joue à sa clôture ; le point de reprise de l'hôte garde l'une et l'autre. Rend l'accueil qui reste
 *  à jouer. #7589 */
function arriverEnScene(get: Get, set: Set, neuve: boolean): () => void {
  ouvrirLesNaissances(get, set);
  const attend = confierAuxNaissances(get, set, [{ verbe: 'accueillirEnScene' }]);
  bus.emit(EVT.ARRIVEE_EN_SCENE, { sceneId: garanti(get().scene, 'scene', 'scène d’arrivée').id, neuve });
  return () => { if (!attend) accueillirEnScene(get, set); };
}

/** Joue ce que vaut au groupe son arrivée là où il se tient : le Flow `flow`, puis les déclencheurs de sa case. Une séquence
 *  ouverte ou parquée, dont l'accueil de la scène, passe devant : l'arrivée se joue à la clôture de la dernière. */
export function jouerLArrivee(get: Get, set: Set, flow?: Flow): void {
  const { pendingCascade, suspendedCascades: [derniere, ...parquees] } = get();
  const avecLArrivee = (c: PendingCascade): PendingCascade => ({ ...c, apresSequence: [...(c.apresSequence ?? []), { verbe: 'jouerLArrivee', ...(flow ? { flow } : {}) }] });
  if (derniere) return set({ suspendedCascades: [avecLArrivee(derniere), ...parquees] });
  if (pendingCascade) return set({ pendingCascade: avecLArrivee(pendingCascade) });
  if (!flow) return void poserLeGroupe(get, set, get().partyPos);
  jouerFlowEntier(runFlow(get, set, flow));
  jouerLArrivee(get, set);
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: { accueillirEnScene, jouerLArrivee: (get, set, { flow }) => jouerLArrivee(get, set, flow) },
} satisfies FragmentDeTables;

/** Ce que la partie garde d'une scène construite `id` d'une entrée précédente, retiré : ses PNJ renaissent, sans fiche ni
 *  instance gardée. */
function sansLaScenePrecedente(s: Pick<Jeu, 'sceneInstances' | 'fichesDesPnj' | 'scenesNees' | 'objetsAuSol'>, id: string): Pick<Jeu, 'sceneInstances' | 'fichesDesPnj' | 'scenesNees' | 'objetsAuSol'> {
  const { [id]: precedente, ...sceneInstances } = s.sceneInstances;
  const partis = precedente?.entitesChangees?.map((e) => e.id) ?? [];
  return {
    sceneInstances,
    fichesDesPnj: s.fichesDesPnj.filter((g) => g.sceneId !== id),
    scenesNees: s.scenesNees.filter((x) => x !== id),
    objetsAuSol: Object.fromEntries(Object.entries(s.objetsAuSol).filter(([x]) => !partis.includes(x))),
  };
}

export function creerActionsDEntreeEnScene(get: Get, set: SetDesClesReservees) {
  /** Le changement de scène de `quitterLaScene` ; `construite` : la scène d'arrivée entre neuve (`sansLaScenePrecedente`). */
  const changerDeScene = (sceneId: string, entry?: string, pos?: Pt, construite = false): void => {
    const refus = refusDeQuitterLaScene(sceneId);
    if (refus) return void refuserGeste(get, set, refus);
    const target = garanti(sceneDuRegistre(sceneId), sceneId, 'scène d’arrivée');
    const heroStart = target.entities.find((e) => e.kind === 'heroStart');
    const start = pos || (entry && target.entryPoints?.[entry]) || startOf(target) || findFreeTile(target);
    // Orientation d'ENTRÉE : authorée SEULEMENT si on spawne réellement au heroStart (ni `pos` forcé
    // ni point d'entrée nommé) ; sinon vers le CONTENU de la NOUVELLE carte (le cap hérité de
    // l'ancienne scène n'a aucun sens ici — en POV il peut regarder le vide hors-carte).
    const authored = !pos && !(entry && target.entryPoints?.[entry]) ? heroStart?.facing : undefined;
    // La bataille QUITTÉE tombe ci-dessous (`battle: null`) : ses séquences partent avec elle (`dropBattleSequences`), puis,
    // sans issue, elle se clôt (`cloreLeCombatQuitte`) — sa fin de rencontre ouvre sa propre séquence et le groupe en
    // reçoit le report AVANT la capture de la scène quittée. LDB 18 l.171 ; LDB 20 l.25, l.86 ; #5612
    if (get().battle) dropBattleSequences(get, set);
    const close = cloreLeCombatQuitte(get, set);
    if (entreDansUnInterieur(get().scene, target)) eprouverLEntree(get, set, 'batiment');
    // Couture UNIVERSELLE de suspension (noyau/cascade.ts) : une cascade active PARQUÉE au lieu d'être
    // perdue par `resetFields('scene')` ci-dessous (la fin de rencontre de la bataille quittée, ou la séquence
    // qu'un appelant ouvre avant de transitionner) ; l'arrivée la rend.
    const tenue = !!get().pendingCascade;
    suspendActiveCascade(get, set);
    // …puis la pile parquée perd les cartes d'entrée de la scène QUITTÉE (`dropSceneEntrySteps`) :
    // elles narrent un lieu qu'on ne joue plus, et resurgiraient par-dessus la scène d'arrivée. Le
    // reste de la pile (jour de voyage, Tests de rencontre) traverse la transition intact.
    dropSceneEntrySteps(get, set);
    // Persistance d'INSTANCE de scène (#707) : capture le delta de la scène qu'on QUITTE (entités
    // retirées — décor consommé, PNJ tué par `removeEntity`/réconciliation de combat — et flags
    // runtime de portes/structures/tuiles) vs sa base aux poses de ses navires (`mutationDeLaScene`), puis applique l'instance stockée
    // de la scène CIBLE (si déjà visitée) au clone frais ci-dessous — SEULE couture, aucun site de
    // mutation (`removeEntity`, `setDoorOpen`…) n'est instrumenté.
    // Le GROUPE quitte la scène : plus personne du groupe n'y tient de place (une scène quittée ne
    // garde pas un héros absent). Libéré AVANT la capture, sinon l'instance persistée rappellerait le
    // meneur à sa chaise au revisit — et l'assise des PNJ authorés, elle, s'y capture normalement.
    const poserLesInvocations = emmenerLesInvocations(get, set);
    const quittee = get().scene;
    const leaving = partyFlow.releaseHeroSeats(quittee && get().battle ? sceneApresLeCombat(quittee, get().battle, get().gameTime) : quittee);
    const sceneInstances = instancesALaSortie(get().sceneInstances, leaving, get().catalogue);
    // Le groupe est passé : l'assise superposée est élaguée au moment même où la scène entre en état
    // (meuble retiré par la mutation, slot disparu du catalogue, emplacement de héros que le groupe
    // courant n'atteint pas).
    const sortis: Applique = [];
    if (leaving) set((s) => compteursDeRencontreBornesALaScene(s, leaving.id, sortis, get().catalogue));
    const gardees = construite ? sansLaScenePrecedente({ ...get(), sceneInstances }, sceneId) : { sceneInstances };
    const scene = garanti(sceneOuLOnEntre({ ...get(), ...gardees }, sceneId), sceneId, 'scène auteur d’arrivée');
    set((s) => ({
      ...gardees,
      scene,
      mode: 'exploration',
      partyPos: { ...start },
      facing: poserCapDuGroupe(s.facing, authored ?? spawnFacing(start, rectJouable(target))),
      lightLevel: null, // nouvelle scène → lumière auto (un setLight ne se propage pas d'une scène à l'autre)
      // flags persistants : on conserve l'état narratif et on ajoute les
      // valeurs par défaut de la nouvelle scène pour les clés absentes.
      flags: { ...target.flags, ...s.flags },
      // Reset des champs transitoires du changement de scène (manifeste UNIQUE, scope 'scene') :
      // tous les pending* d'exploration/combat + `document`. `dialogue`/`battle` (état coeur) restent
      // explicites ci-dessous.
      ...resetFields('scene'),
      dialogue: null,
      battle: null,
      campaignSceneId: target.id,
      enSceneDepuis: s.travelPlan ? null : s.gameTime,
      // La scène de la route quittée, le voyage s'interrompt : `reprendreLeVoyage` le finira ; monté à bord, il se poursuit. MyEdO/game#6190
      ...(s.travelPlan && s.scene?.id !== target.id && !estLaSceneDuBord(s, target.id) ? { travelPlan: { ...s.travelPlan, interrupted: true } } : {}),
    }));
    poserLesInvocations();
    if (sortis.length) get().ecrireAuJournal(sortis);
    const meneur = meneurDuMonde(get());
    if (meneur) emettreLeDeplacement(get, set, meneur);
    if (target.startMessage) get().ecrireAuJournal(entreeDeNarration(dataLabel(target.startMessage.texte)));
    get().avancerLeTemps(TIME_COST.sceneTransition); // seam « tout est horodaté » : 0 en intérieur (paramétrable, #T2 extérieur/voyage)
    bus.emit(EVT.SCENE_DIRTY);
    // Point de reprise de l'hôte (`EVT.ARRIVEE_EN_SCENE`) AVANT qu'une rencontre ne démarre le combat.
    arriverEnScene(get, set, false)();
    // Teardown de la bataille close sans issue (couture UNIVERSELLE, noyau/cascade.ts), comme les sorties d'issue de
    // combat (`sortiesDIssueDeCombat`) : la pile parquée reprend, slot libre ; sinon à la clôture de ce qui le tient. Hors
    // combat, l'arrivée rend de même la main que cette sortie a prise (`tenue`, `reprendreLaPileALArrivee`) ; ce que la pile
    // portait déjà attend la clôture qui le reprend. #4123
    if (close) resumeSuspendedCascade(get, set);
    else if (tenue) reprendreLaPileALArrivee(get, set);
  };
  /** Pose la scène auteur `authored` sur une partie neuve, sous son `narratif`, à l'`heure` du premier jour, et rend l'accueil
   *  du groupe qui reste à jouer (`arriverEnScene`). */
  const poserLaScene = (authored: Scene, narratif?: NarratifBlock | null, heure?: number): (() => void) => {
    solderAvantLaPremiereScene(get, set);
    const s = get();
    const scene = registerScene(authored, s.catalogue);
    const start = scene.entities.find((e) => e.kind === 'heroStart');
    const pos = startOf(scene) ?? findFreeTile(scene);
    // Démarrage d'une partie / d'un scénario : on repart de l'état NEUF du jeu (`etatInitialDuJeu`). On ne
    // conserve l'écran, le groupe posé par `fixerLeGroupe` et ses compagnies (celle du groupe sans position), le
    // tour de campagne et l'archive de ses faits (`faitsDuTour`), les réglages du projet, les registres de participants et de Destinée, les compteurs du monde, la
    // suite des brouillons, la création en cours et la session coop.
    // L'interface se remet chez son hôte à l'entrée en scène (`EVT.ARRIVEE_EN_SCENE`).
    const {
      screen, tailleDuGroupe, formatDuContenu, successionDuPatron, offreLesPretires, richesseDeDepartDeCompagnie, profilsDeCompagnie, reglageDuTour, niveau, tourDeCampagne, faitsDuTour,
      compagnieDuGroupe, dossiersDeDestinee, prochainId, lignesAuJournal, combatsOuverts, suiteDesBrouillons, creation,
    } = s;
    const groupe = premierJeuDuGroupe(s, s.party);
    const compagnies = avecLaCompagnie(avecLaPosition(s, null).compagnies, s.compagnieDuGroupe, ({ travail: _travail, ...c }) => c).map(({ maladiesDeLaRegion: _region, billet: _billet, marchandagesDeBillet: _marchandages, ...c }) => c);
    const journal = scene.startMessage ? [entreeDeNarration(dataLabel(scene.startMessage.texte))] : [];
    const capEntrant = start?.facing ?? spawnFacing(pos, rectJouable(scene));
    const debut = campaignStart(s.catalogue);
    const neuf = etatInitialDuJeu(heure === undefined ? debut : debut + minutesUntilNext(debut, heure));
    set({
      ...neuf,
      enSceneDepuis: dayIndex(neuf.gameTime) * MINUTES_PER_DAY,
      ...groupe,
      screen, tailleDuGroupe, formatDuContenu, successionDuPatron, offreLesPretires, richesseDeDepartDeCompagnie, profilsDeCompagnie, reglageDuTour, niveau, tourDeCampagne, faitsDuTour,
      compagnies, compagnieDuGroupe,
      dossiersDeDestinee, prochainId, combatsOuverts, suiteDesBrouillons, creation,
      lignesAuJournal: lignesAuJournal + journal.length,
      scene: JSON.parse(JSON.stringify(scene)),
      mode: 'exploration',
      partyPos: pos,
      // Orientation d'ENTRÉE du meneur : authorée (facing du heroStart) sinon vers le CONTENU
      // (spawnFacing — en POV, un spawn au bord sud ne doit pas contempler le vide hors-carte).
      facing: poserCapDuGroupe({}, capEntrant),
      flags: { ...scene.flags },
      campaignSceneId: scene.id,
      journal,
      reperesDuJournal: journal.map((_, i) => ({ rang: lignesAuJournal + i, heure: neuf.gameTime })),
      campaignNarratif: narratif ?? null,
    });
    for (const entree of journal) bus.emit(EVT.LIGNE_AU_JOURNAL, { entree });
    const accueillir = arriverEnScene(get, set, true);
    // Semis des Possessions de dotation (#617/#618) — ICI, jamais `loadGame` (qui restaure
    // `data.possessions` de la save) : `poserLaScene` est le SEUL seam qui repart d'un registre
    // `possessions` vidé (le reset ci-dessus), pour toute partie neuve (créateur → campagne,
    // devtools scenario()/campaign()) — `quitterLaScene` (scène suivante d'un même projet)
    // n'y repasse pas, `party` déjà doté n'est jamais re-semé (garde de la fonction).
    possessionsFlow.seedStartingPossessions(get, set, get().party);
    bus.emit(EVT.SCENE_DIRTY);
    return accueillir;
  };
  return {
    lancerLaScene: (authored, narratif, heure) => {
      poserLaScene(authored, narratif, heure)();
    },
    chargerLeProjet: ({ scenes, entryId, worldMap, narratif, projet }) => {
      // Enregistre toutes les scènes du projet (pour que les portes reveal:'door'
      // résolvent leurs intérieurs), puis démarre la scène d'entrée.
      const entry = scenes.find((s) => s.id === entryId);
      if (!entry) throw new Error(`chargerLeProjet : scène d’entrée « ${entryId} » absente (${scenes.map((s) => s.id).join(', ')})`);
      for (const [id, profil] of Object.entries(get().profilsDeCompagnie)) {
        const refus = refusDuProfil(profil, get().catalogue, worldMap ?? null);
        if (refus) throw new Error(`chargerLeProjet : profil de compagnie « ${id} » refusé : ${JSON.stringify(refus)}`);
      }
      const refusDesCompagnies = worldMap ? refusDesCompagniesDeDepart(worldMap, get().profilsDeCompagnie, narratif?.ambitions ?? [], get().catalogue) : null;
      if (refusDesCompagnies) throw new Error(`chargerLeProjet : ${JSON.stringify(refusDesCompagnies)}`);
      const { reglageDuTour } = get();
      const refusDuReglage = reglageDuTour && refusDuReglageDuTour(reglageDuTour, { worldMap: worldMap ?? null, campaignNarratif: narratif ?? null, profilsDeCompagnie: get().profilsDeCompagnie, catalogue: get().catalogue }, (id) => scenes.find((s) => s.id === id));
      if (refusDuReglage) throw new Error(`chargerLeProjet : ${JSON.stringify(refusDuReglage)}`);
      const cat = get().catalogue;
      for (const s of scenes) registerScene(s, cat);
      const accueillir = poserLaScene(entry, narratif);
      // La carte du PROJET remplace la carte vide de l'état de départ (remise par le reset de
      // `poserLaScene`) ; un projet sans carte n'offre pas de voyage. Le départ de la carte se pose à la scène d'entrée
      // (`poserLeDepart`) avant que le groupe ne la rencontre (`accueilDuGroupe`, #7489), puis chaque héros placé pose ses
      // biens (MyEdO/game#5484) et son Entreprise de départ (MyEdO/game#5481).
      if (worldMap !== undefined) {
        set({ worldMap });
        get().poserLeDepart(entry.id);
      }
      accueillir();
      if (worldMap !== undefined) {
        for (const heros of herosPlaces(get())) {
          poserLesBiensDuHeros(get, set, heros);
          poserLesContactsDeDepart(get, set, heros.id);
          poserLEntrepriseDeDepart(get, set, heros);
        }
      }
      // Ouverture cérémonielle du chapitre (#717) : posée ICI, `poserLaScene` vient de remettre l'état à
      // l'init. Absente du paquet = démarrage direct.
      set({ pendingOuverture: structuredClone(narratif?.ouverture ?? null) }); // #2097
      // Document SOURCE de la partie (#766) : snapshot AUTO-SUFFISANT du paquet, embarqué au save par
      // `stateFields` → au chargement, `applyLoadedSave` ré-enregistre ces scènes et re-dérive le narratif.
      // Posé APRÈS `poserLaScene` (qui vide `campaignDoc` via le reset à l'init).
      set({ campaignDoc: {
        scenes, worldMap: worldMap ?? null,
        narratif: narratif ?? emptyNarratif(), startSceneId: entry.id, projet,
      } });
    },
    /** Transition vers une autre scène (conserve groupe, flags, inventaire, argent).
     *  `pos` force la case d'arrivée (utilisé par `transitionBack`). */
    quitterLaScene: (sceneId, entry, pos) => changerDeScene(sceneId, entry, pos),
    poserLeDepart: (entree, humaines) => {
      const { worldMap } = get();
      const lieu = lieuDeLaScene(worldMap, entree)?.id ?? worldMap?.depart?.id;
      set(avecLaPosition(get(), lieu === undefined ? null : { lieu }));
      if (!departPose(get())) get().poserLesCompagniesDeDepart(humaines);
    },
    entrerDansLaScene: (scene, combat, entree) => {
      registerScene(scene, get().catalogue);
      changerDeScene(scene.id, entree, undefined, !get().campaignDoc?.scenes.some((x) => x.id === scene.id));
      set({ screen: 'campaign' });
      if (combat) get().lancerLeCombat(...combat);
    },
  } satisfies FabriqueDuNoyau;
}
