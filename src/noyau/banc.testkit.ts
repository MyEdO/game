/**
 * LE BANC DU NOYAU (#3058) : un test de règle pilote le noyau sans le store web, sur le propriétaire du jeu que compose
 * aussi la partie (`ouvrirLeProprietaire`, `proprietaireDuJeu.ts`). Le banc n'ajoute que ce que lit un test : l'état,
 * l'écriture et l'abonnement de zustand, les actions du noyau, et l'horloge virtuelle du noyau (`horlogeVirtuelle`)
 * par les quatre gestes des minuteurs factices de Vitest et leur abandon, sans `setTimeout`. Il ne se joue que dans la suite du noyau (`*.hors-store.test.ts`).
 *
 * Sa fermeture s'enregistre par `onTestFinished` à son OUVERTURE : les `onTestFinished` jouent en ordre inverse, et la
 * restauration d'`avecLesTables` (`noyau.testkit.ts`), posée après, joue avant elle (`branchement.ts`).
 *
 * Le propriétaire planifie le tick automatique à chaque écriture (`planifierLeTickAuto`), comme le store de production
 * après `initCombatAuto` (`src/main.tsx`). Écart : un test du store qui n'appelle pas `initCombatAuto` ne le planifie pas.
 */
import { onTestFinished } from 'vitest';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { JeuDuNoyau, MachinerieDuNoyau } from './machinerieDuNoyau';
import { CADENCE_DEFAULT } from '../engine/cadence';
import { DES_FIXES_DEFAULT } from '../engine/fixedDie';
import { etatInitialDuJeu, type EtatDeJeu, type Jeu } from './etat';
import { horlogeVirtuelle } from './horlogeVirtuelle';
import { ouvrirLeProprietaire, type Ecrit } from './proprietaireDuJeu';
import type { EntreesDeLaPartie } from './partie';
import type { Jeton } from './plateforme';
import { gesteDeLOffre, offreDeId, type ContexteDOffre } from './actionRegistry';
import { garanti } from '../lib/garanti';
import type { DocumentDAuteur } from './campagne';
import { nomDuSiege, worldSeat } from './sieges';
import { t } from '../i18n';
import { texteDe } from '../engine/journal.testkit';

/** Les entrées d'un banc : l'état de départ fusionné à `etatInitialDuJeu()` sur l'écran de la campagne, où se joue la
 *  partie, au groupe de `TAILLE_DU_GROUPE_DE_TEST` (la barre de l'actif n'est ouverte que là, `etatDeLaBarre`), et les entrées de D8 (`EntreesDeLaPartie`), par
 *  défaut `ENTREES_DU_BANC`. */
export type EntreesDuBanc = Partial<EntreesDeLaPartie> & { etat?: Partial<EtatDeJeu> };

export interface Banc {
  getState: () => JeuDuNoyau;
  setState: (ecrit: Ecrit) => void;
  subscribe: (fn: (etat: Jeu, prev: Jeu) => void) => () => void;
  actions: ActionsDuNoyau & MachinerieDuNoyau;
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

/** Ouvre un banc pour le test COURANT (dans le test ou son `beforeEach`), fermé à sa fin. */
export function ouvrirLeBanc(entrees: EntreesDuBanc = {}): Banc {
  let pose: BancPose | null = null;
  // Enregistrée AVANT la pose : hors d'un test, `onTestFinished` lève et rien n'est posé.
  onTestFinished(() => pose?.fermer());
  pose = poserLeBanc(entrees);
  return pose.banc;
}

/** Les textes que la partie de `banc` écrit à son puits (`ecrireAuJournal`) à partir de l'appel, dans l'ordre : le journal
 *  du store est plafonné, la capture ne l'est pas. Le puits réel écrit toujours. */
export function capterLeJournal(banc: Pick<Banc, 'getState' | 'setState'>): string[] {
  const textes: string[] = [];
  const puits = banc.getState().ecrireAuJournal;
  banc.setState({ ecrireAuJournal: (msg) => { textes.push(...[msg].flat().map((e) => texteDe(e))); puits(msg); } });
  return textes;
}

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
export const JEU_DE_TEST = Object.freeze({ tailleDuGroupe: TAILLE_DU_GROUPE_DE_TEST, formatDuContenu: null, successionDuPatron: null });

/** Les entrées de D8 d'un banc sans entrée : la graine 1, aucune règle maison, la cadence et les dés fixés par
 *  défaut, le héros persisté nulle part. */
export const ENTREES_DU_BANC: EntreesDeLaPartie = Object.freeze({
  graine: 1,
  reglesMaison: {},
  cadence: CADENCE_DEFAULT,
  desFixes: DES_FIXES_DEFAULT,
  persisterLeHeros: () => {},
});

function poserLeBanc({ etat, ...entrees }: EntreesDuBanc): BancPose {
  let suivant = 0;
  const jetons = new Map<number, Jeton>();
  const horloge = horlogeVirtuelle((id) => {
    const jeton = jetons.get(id)!;
    jetons.delete(id);
    proprietaire.reprendre(jeton);
    return [];
  });
  const proprietaire = ouvrirLeProprietaire({ ...etatInitialDuJeu(), screen: 'campaign', tailleDuGroupe: TAILLE_DU_GROUPE_DE_TEST, ...etat }, { ...ENTREES_DU_BANC, ...entrees }, (jeton, delai) => {
    const id = suivant++;
    jetons.set(id, jeton);
    horloge.armer([{ id, delai }]);
  });
  const banc: Banc = {
    getState: proprietaire.get,
    setState: proprietaire.set as Banc['setState'],
    subscribe: proprietaire.abonner,
    actions: proprietaire.actions,
    jouerLaCase: (actionId, args = {}) => {
      const g = garanti(gesteDeLOffre(proprietaire.get(), garanti(offreDeId(actionId), actionId, 'offre du banc'), args), actionId, 'geste de la case');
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

/** Le document d'auteur remis (`DocumentDAuteur`) ; `null` sans document, ou pour un document de naufrage. */
export const documentDAuteur = (s: Pick<Jeu, 'document'>): DocumentDAuteur | null => (s.document?.genre === 'auteur' ? s.document : null);

/** Le refus d'une décision de groupe au siège qui ne la tient pas : il nomme le siège du monde (`worldSeat`), #4813. */
export const refusAuSiegeDuMonde = (s: Pick<Jeu, 'net'>): string => t('groupe.refus.siege', { siege: nomDuSiege(s.net, worldSeat(s)) });
