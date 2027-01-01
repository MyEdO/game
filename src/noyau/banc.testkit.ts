/**
 * LE BANC DU NOYAU (#3058) : un test de règle pilote le noyau sans le store web, sur le propriétaire du jeu que compose
 * aussi la partie (`ouvrirLeProprietaire`, `proprietaireDuJeu.ts`). Le banc n'ajoute que ce que lit un test : l'état,
 * l'écriture et l'abonnement de zustand, les actions du noyau, et l'horloge virtuelle du noyau (`horlogeVirtuelle`)
 * par les quatre gestes des minuteurs factices de Vitest et leur abandon, sans `setTimeout`. Il ne se joue que dans la suite du noyau (`*.hors-store.test.ts`).
 *
 * Il s'ouvre sans surcharge de règle d'un test (`effacerLesSurcharges`) : ses règles sont celles de son catalogue.
 *
 * Sa fermeture s'enregistre par `onTestFinished` à son OUVERTURE : les `onTestFinished` jouent en ordre inverse, et la
 * restauration d'`avecLesTables` (`noyau.testkit.ts`), posée après, joue avant elle (`branchement.ts`).
 *
 * Le propriétaire planifie le tick automatique à chaque écriture (`planifierLeTickAuto`), comme le store de production
 * après `initCombatAuto` (`src/main.tsx`). Écart : un test du store qui n'appelle pas `initCombatAuto` ne le planifie pas.
 */
import { onTestFinished } from 'vitest';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { JeuDeLHote, JeuDuNoyau, MachinerieDuNoyau } from './machinerieDuNoyau';
import { CADENCE_DEFAULT } from '../engine/cadence';
import { campaignStart } from '../engine/clock';
import { faitsDe } from '../engine/faits';
import { DES_FIXES_DEFAULT } from '../engine/fixedDie';
import { effacerLesSurcharges } from '../engine/policy';
import { type EtatDeJeu, type Jeu } from './etat';
import { horlogeVirtuelle } from './horlogeVirtuelle';
import { ouvrirLeProprietaire, type Ecrit } from './proprietaireDuJeu';
import type { EntreesDeLaPartie, Partie } from './partie';
import type { ResultatDeLAppel } from './partie/appels';
import type { Jeton } from './plateforme';
import { gesteDeLOffre, offreDeId } from './verbesDeLaBarre';
import { type ContexteDOffre } from './gestesOfferts';
import { garanti } from '../lib/garanti';
import type { DocumentDAuteur } from './campagne';
import type { CandidatDuTest } from './pendings/test';
import { candidatsDeLEtape } from './jetDeGroupe';
import { nomDuSiege, worldSeat } from './sieges';
import type { EntreeDuJournal } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { versionDeLaBibliotheque } from '../data/versionDataset';
import { composer, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import { patchDeLEquipement } from './monde/carrier';
import { avecActivite } from '../engine/activiteMer.testkit';
import type { ActivityDef } from '../engine/equipageDEtape';
import { etatInitialDuJeu } from './etatInitial';

/** Les entrées d'un banc : l'état de départ fusionné à `etatInitialDuJeu()` sur l'écran de la campagne, où se joue la
 *  partie, au groupe de `TAILLE_DU_GROUPE_DE_TEST` (la barre de l'actif n'est ouverte que là, `etatDeLaBarre`), et les entrées de D8 (`EntreesDeLaPartie`), par
 *  défaut `ENTREES_DU_BANC`. */
export type EntreesDuBanc = Partial<EntreesDeLaPartie> & { etat?: Partial<EtatDeJeu> };

export interface Banc {
  getState: () => JeuDuNoyau;
  setState: (ecrit: Ecrit) => void;
  subscribe: (fn: (etat: Jeu, prev: Jeu) => void) => () => void;
  actions: ActionsDuNoyau & MachinerieDuNoyau;
  /** Remplace le catalogue de la partie du banc (`ProprietaireDuJeu.recomposer`). */
  recomposer: (catalogue: Catalogue) => void;
  /** Recompose le catalogue de la partie du banc sur la base vivante, sous sa composition (`composer`) : ce que l’hôte
   *  fait après une écriture confirmée du Compendium. Une écriture au seam faite après l'ouverture ne l'atteint que par lui. */
  recomposerSurLaBase: () => void;
  /** Presse la case `actionId` comme un hôte (#3610) : joue, par l'action de l'état, le geste que son offre déclare
   *  (`gesteDeLOffre`) sur les arguments `args` de sa case ; une case sans geste lève. */
  jouerLaCase: (actionId: string, args?: ContexteDOffre) => void;
  /** Reprend chaque jeton d'échéance au plus `ms` plus tard, ceux que les reprises programment dans la fenêtre compris
   *  (`vi.advanceTimersByTime`) ; rend le nombre de reprises. */
  avancer: (ms: number) => number;
  /** Avance jusqu'à l'échéance du dernier jeton en attente à l'appel, ceux programmés dans la fenêtre compris
   *  (`vi.runOnlyPendingTimers`). */
  reprendreLesEnAttente: () => number;
  /** Reprend toute la prochaine échéance, ex æquo compris (`vi.advanceTimersToNextTimer`). */
  jusquALaProchaine: () => number;
  /** Reprend tout, ceux que chaque reprise programme compris, jusqu'à ce qu'aucun n'attende (`vi.runAllTimers`). */
  reprendreTout: () => number;
  /** Reprend la prochaine échéance (`jusquALaProchaine`) tant que `cond` est faux sur l'état, au plus `max` fois, et
   *  s'arrête dès qu'aucun jeton n'attend ; rend le nombre d'échéances reprises. */
  jusquA: (cond: (etat: Jeu) => boolean, max?: number) => number;
  /** Abandonne tous les jetons en attente, sans les reprendre (≈ `vi.clearAllTimers`). */
  abandonner: () => void;
  /** Le nombre de jetons en attente. */
  enAttente: () => number;
}

/** Donne au siège local de `banc` le rôle MJ, à qui se montrent les tirages du monde (`tirageVisible`, `estLeMJ`), ou l'en
 *  retire. */
export const mettreLeMJ = (banc: Banc, present = true): void => banc.setState((s) => ({ net: { ...s.net, gmSeat: present ? s.net.mySeat : undefined } }));

/** Ouvre un banc pour le test COURANT (dans le test ou son `beforeEach`), fermé à sa fin. */
export function ouvrirLeBanc(entrees: EntreesDuBanc = {}): Banc {
  let pose: BancPose | null = null;
  // Enregistrée AVANT la pose : hors d'un test, `onTestFinished` lève et rien n'est posé.
  onTestFinished(() => pose?.fermer());
  pose = poserLeBanc(entrees);
  return pose.banc;
}

/** Les entrées que la partie de `banc` écrit à son puits (`ecrireAuJournal`) à partir de l'appel, dans l'ordre : le
 *  journal du store est plafonné, la capture ne l'est pas. Le puits réel écrit toujours. */
export function capterLesEntrees(banc: Pick<Banc, 'getState' | 'setState'>): EntreeDuJournal[] {
  const entrees: EntreeDuJournal[] = [];
  const puits = banc.getState().ecrireAuJournal;
  banc.setState({ ecrireAuJournal: (msg, porteur) => { entrees.push(...[msg].flat()); return puits(msg, porteur); } });
  return entrees;
}

/** Exécute `fn` avec `def` posée au seam (`avecActivite`) et la partie de `banc` recomposée sur elle (`recomposerSurLaBase`). */
export const avecActiviteRecomposee = <T>(banc: Pick<Banc, 'recomposerSurLaBase'>, def: ActivityDef, fn: () => T): T => avecActivite(def, () => {
  banc.recomposerSurLaBase();
  return fn();
});

/** Joue `corps` sur un banc ouvert HORS d'un test (à la collecte d'un `describe`), fermé à son retour, levée comprise. */
export function surUnBancHorsTest<T>(corps: (banc: Banc) => T): T {
  const pose = poserLeBanc({});
  try {
    return corps(pose.banc);
  } finally {
    pose.fermer();
  }
}

interface BancPose { banc: Banc; fermer: () => void }

/** La taille du groupe que déclare le jeu des tests (`EtatDeJeu.tailleDuGroupe`) : celle du banc, et celle qu'un test
 *  donne à l'ouverture d'une partie par l'hôte (`ouvrirAuGroupe`). */
export const TAILLE_DU_GROUPE_DE_TEST = 4;

/** Ce que déclare le jeu des tests à l'ouverture d'une partie par l'hôte (`ouvrirAuGroupe`) : sa taille du groupe,
 *  aucun contenu de projet et aucune succession du patron. */
export const JEU_DE_TEST = Object.freeze({ tailleDuGroupe: TAILLE_DU_GROUPE_DE_TEST, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } });

/** Le jeu des tests (`JEU_DE_TEST`) sous le cœur de règles 5e (`coeurDeLaPartie`). #6161 */
export const JEU_DE_TEST_5E = Object.freeze({ ...JEU_DE_TEST, composition: { regles: {}, coeur: '5e' as const } });

/** Le catalogue composé de chaque composition à la version courante des documents (`versionDeLaBibliotheque`) : les bancs d'un
 *  même contenu le partagent, et avec lui ce que le noyau retient par catalogue. #8108 */
const composes = { version: -1, parComposition: new Map<string, Catalogue>() };
function catalogueCompose(composition: Composition): Catalogue {
  const version = versionDeLaBibliotheque(), cle = JSON.stringify(composition);
  if (composes.version !== version) { composes.parComposition.clear(); composes.version = version; }
  const retenu = composes.parComposition.get(cle) ?? composer(BIBLIOTHEQUE, composition);
  composes.parComposition.set(cle, retenu);
  return retenu;
}

/** Le catalogue de la bibliothèque sous les règles maison `regles`, composé comme l'hôte le compose (`hote/catalogue`). */
export const catalogueDuBanc = (regles: Composition['regles'] = {}): Catalogue => catalogueCompose({ regles });

/** Le catalogue du jeu des tests sous le cœur 5e (`JEU_DE_TEST_5E`). #6162 */
export const catalogueDuJeu5e = (regles: Composition['regles'] = {}): Catalogue => catalogueCompose({ ...JEU_DE_TEST_5E.composition, regles: { ...JEU_DE_TEST_5E.composition.regles, ...regles } });

/** Les règles maison d'un banc qui joue une autre mécanique que la déroute d'une bande (`deroute.ts`) : ni fuite, ni Test
 *  avant que toute la bande soit tombée. */
export const SANS_DEROUTE = { 'deroute-seuil-premier-test': 100, 'deroute-seuil-fuite': 100 } as const satisfies Composition['regles'];

/** Les entrées de D8 d'un banc sans entrée : la graine 1, le catalogue sans règle maison composé à l'heure où on les
 *  lit (`catalogueDuBanc`), la cadence et les dés fixés par défaut, le héros persisté nulle part. */
const DEFAUTS_DU_BANC: Omit<EntreesDeLaPartie, 'catalogue'> = { graine: 1, cadence: CADENCE_DEFAULT, desFixes: DES_FIXES_DEFAULT, persisterLeHeros: () => {} };
export const ENTREES_DU_BANC: EntreesDeLaPartie = Object.freeze({
  ...DEFAUTS_DU_BANC,
  get catalogue() {
    return catalogueDuBanc();
  },
});

function poserLeBanc({ etat, catalogue = catalogueDuBanc(), ...entrees }: EntreesDuBanc): BancPose {
  effacerLesSurcharges();
  let suivant = 0;
  const jetons = new Map<number, Jeton>();
  const horloge = horlogeVirtuelle((id) => {
    const jeton = jetons.get(id)!;
    jetons.delete(id);
    proprietaire.reprendre(jeton);
    return [];
  });
  const initial = etatInitialDuJeu(etat?.gameTime ?? campaignStart(catalogue));
  const proprietaire = ouvrirLeProprietaire({ ...initial, screen: 'campaign', tailleDuGroupe: TAILLE_DU_GROUPE_DE_TEST, ...etat }, { ...DEFAUTS_DU_BANC, ...entrees, catalogue }, (jeton, delai) => {
    const id = suivant++;
    jetons.set(id, jeton);
    horloge.armer([{ id, delai }]);
  });
  const banc: Banc = {
    getState: proprietaire.get,
    setState: proprietaire.set as Banc['setState'],
    subscribe: proprietaire.abonner,
    actions: proprietaire.actions,
    recomposer: proprietaire.recomposer,
    recomposerSurLaBase: () => proprietaire.recomposer(composer(BIBLIOTHEQUE, proprietaire.get().catalogue.composition)),
    jouerLaCase: (actionId, args = {}) => {
      const etat = proprietaire.get();
      const offre = garanti(offreDeId(actionId, etat.catalogue), actionId, 'offre du banc');
      const g = garanti(gesteDeLOffre(etat, offre, args), actionId, 'geste de la case');
      (proprietaire.get()[g.verbe] as (...a: unknown[]) => void)(...g.args);
    },
    avancer: horloge.avancer,
    reprendreLesEnAttente: horloge.reprendreLesEnAttente,
    jusquALaProchaine: horloge.jusquALaProchaine,
    reprendreTout: horloge.vider,
    jusquA: (cond, max = 50) => {
      let pas = 0;
      while (pas < max && !cond(proprietaire.get()) && horloge.enAttente() > 0) {
        horloge.jusquALaProchaine();
        pas++;
      }
      return pas;
    },
    abandonner: () => {
      proprietaire.abandonner();
      horloge.abandonner();
      jetons.clear();
    },
    enAttente: horloge.enAttente,
  };
  return { banc, fermer: proprietaire.fermer };
}

/** La partie du banc telle qu'un hôte la règle (`jouerUnReglage`, `hote/reglages.ts`) : son état, sa recomposition, la
 *  reprojection de son équipement et la reprise de sa cadence, comme la partie (`partie.ts`) les joue. */
export function partieDuBanc(banc: Banc): Pick<Partie, 'etat' | 'recomposer' | 'reprojeterLEquipement'> & { reprendreLaCadence: () => void } {
  return {
    etat: banc.getState,
    recomposer: banc.recomposer,
    reprojeterLEquipement: () => {
      const patch = patchDeLEquipement(banc.getState());
      if (patch) banc.setState(patch);
    },
    reprendreLaCadence: () => banc.getState().reprendreLaCadence(),
  };
}

/** Le document d'auteur remis (`DocumentDAuteur`) ; `null` sans document, ou pour un document de naufrage. */
export const documentDAuteur = (s: Pick<Jeu, 'document'>): DocumentDAuteur | null => (s.document?.genre === 'auteur' ? s.document : null);

/** Les candidats du Test de groupe de l'étape courante, ceux de sa voie retenue (`candidatsDeLEtape`) : aucun quand un seul
 *  membre peut y participer sur une seule voie. */
export const candidatsDuTest = (s: Pick<Jeu, 'pendingCascade'>): readonly CandidatDuTest[] =>
  candidatsDeLEtape(s.pendingCascade?.participants[s.pendingCascade.cursor]) ?? [];

/** Les entrées que l'appel `r` écrit au journal. */
export const entreesDeLAppel = ({ journal }: ResultatDeLAppel): EntreeDuJournal[] => journal.flatMap((l) => (l.de === 'journal' ? [l.entree] : []));

/** Ce que dit l'appel `r` de la partie `p` : ses entrées au journal, et le refus du geste à l'écran (`refuserGeste`). */
export const ditParLAppel = (p: Pick<Partie, 'etat'>, r: ResultatDeLAppel): { journal: EntreeDuJournal[]; refus: RaisonDuRefus | null } =>
  ({ journal: entreesDeLAppel(r), refus: p.etat().refus?.raison ?? null });

/** Les entrées que la partie `s` a écrites depuis `rang`, son compte d'alors (`lignesAuJournal`) : le journal est borné,
 *  sa longueur ne les compte pas. */
export const journalDepuis = (s: Pick<Jeu, 'journal' | 'lignesAuJournal'>, rang: number): EntreeDuJournal[] =>
  s.journal.slice(Math.max(s.journal.length - (s.lignesAuJournal - rang), 0));

/** Les rations reçues à ce journal : un fait de possession par receveur, son id et son nombre. */
export const rationsRecues = (journal: readonly EntreeDuJournal[]): [string, number][] => faitsDe(journal).flatMap((f): [string, number][] =>
  (f.genre === 'possession' && f.valeur > 0 && 'trapping' in f.objet && f.objet.trapping === 'ration' ? [[f.cible, f.valeur]] : []));

/** Ce que dit le geste `geste` joué sur le banc : les entrées qu'il ajoute au journal, et le refus qu'il dit à l'écran
 *  (`refuserGeste`), `null` s'il n'en dit aucun. */
export function ditParLeGeste(banc: Pick<Banc, 'getState'>, geste: () => void): { journal: EntreeDuJournal[]; refus: RaisonDuRefus | null } {
  const avant = banc.getState();
  geste();
  const apres = banc.getState();
  return { journal: journalDepuis(apres, avant.lignesAuJournal), refus: apres.refus !== avant.refus ? apres.refus?.raison ?? null : null };
}

/** Le refus d'une décision de groupe au siège qui ne la tient pas : il nomme le siège du monde (`worldSeat`), #4813. */
export const refusAuSiegeDuMonde = (s: Pick<Jeu, 'net'>): RaisonDuRefus => ({ motif: 'decideParUnAutreSiege', siege: nomDuSiege(s.net, worldSeat(s)) });

/** Le noyau de la partie `partie`, l'écrivain de son journal compris, qu'aucun hôte n'atteint (`JeuDeLHote`). */
export const noyauDe = (partie: { etat: () => JeuDeLHote }): JeuDuNoyau => partie.etat() as JeuDuNoyau;
