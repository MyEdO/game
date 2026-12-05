/**
 * LA CRÉATION EN COURS DANS LA PARTIE (#6048) : le brouillon qu'un siège crée, son porteur et l'entrée où il s'engagera
 * (`Jeu.creation`), une création à la fois. Le siège du porteur est `net.ownership[porteur]` (`siegeDe`), posé par
 * l'ouverture (`ouvrirLaCreation`) au siège qui ouvre, retiré par l'engagement ou l'abandon. La création est une fenêtre
 * (`SURFACES_HORS_PENDING.creation`) que seul ce siège joue : un geste offert du brouillon (`fenetreChoisir('creation',
 * 'jouer', cle)`, `gestesOfferts`), l'engagement (`fenetreValider('creation')`), l'abandon (`fenetreFermer('creation')`).
 * La page qu'un hôte montre reste à l'hôte (`CreationOuverte`, `src/hote/elements.ts`).
 */
import type { CreatorDraft } from './brouillon';
import { apresLeGeste, brouillonDeLaPartie, gestesOfferts, porteurDuBrouillon } from './vueDeLaCreation';
import { intentionDEngagement, refusDeLEntreeDeLEngagement, type EntreeAJuger, type EntreeDeLEngagement } from './engagement';
import type { Jeu } from '../etat';
import type { Get, Set, SetDesClesReservees } from '../flowTypes';
import type { ActionsDuNoyau } from '../actionsDuNoyau';
import type { MachinerieDuNoyau } from '../machinerieDuNoyau';
import type { CorpsDesChoix } from '../choixDesFenetres';
import type { ValidationsDeFenetre } from '../validationDeFenetre';
import type { SortiesDeFenetre } from '../sortieDeFenetre';
import { decidingSeat } from '../netOwnership';
import { nomDuSiege, siegeDe } from '../sieges';
import { recruterLeHeros, remplacerLeHeros } from '../partyFlow';
import { refuserGeste } from '../refusVisible';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';

/** La création en cours : son brouillon, son porteur (l'id stable du brouillon dans la suite de la partie,
 *  `porteurDuBrouillon`, que `net.ownership` attribue au siège qui crée) et l'entrée où l'engagement le fait entrer
 *  (`intentionDEngagement`). */
export interface CreationEnCours {
  brouillon: CreatorDraft;
  porteur: string;
  entree: EntreeDeLEngagement;
}

/** Un brouillon tiré de la suite de la partie : le brouillon et son porteur. */
export type BrouillonTire = Pick<CreationEnCours, 'brouillon' | 'porteur'>;

/** Le refus d'ouvrir une création à engager par `entree` : une autre est en cours, nommée par le siège de son porteur ;
 *  sinon le refus de l'entrée (`refusDeLEntreeDeLEngagement`) ; `null` si elle s'ouvre. */
export const refusDOuvrirLaCreation = (s: Pick<Jeu, 'creation'> & Parameters<typeof refusDeLEntreeDeLEngagement>[0], entree: EntreeAJuger): string | null =>
  (s.creation ? t('creation.refus.ouverte', { siege: nomDuSiege(s.net, siegeDe(s, s.creation.porteur)) }) : refusDeLEntreeDeLEngagement(s, entree));

/** La création en cours que tient le siège qui décide (`decidingSeat`) ; `null` sans création, ou celle d'un autre siège. */
export const creationDuSiege = (s: Pick<Jeu, 'creation' | 'battle' | 'net' | 'party' | 'compagnies' | 'possessions'>): CreationEnCours | null =>
  (s.creation && siegeDe(s, s.creation.porteur) === decidingSeat(s) ? s.creation : null);

/** L'écrivain unique de la suite des brouillons (`suiteDesBrouillons`, clé réservée) : le brouillon de son rang et son
 *  porteur, dont il avance le rang. #5717 */
export function creerSuiteDesBrouillons(get: Get, set: SetDesClesReservees) {
  return {
    tirerUnBrouillon: () => {
      const { suiteDesBrouillons: { graine, rang }, catalogue } = get();
      set({ suiteDesBrouillons: { graine, rang: rang + 1 } });
      return { brouillon: brouillonDeLaPartie(graine, rang, catalogue), porteur: porteurDuBrouillon(graine, rang) };
    },
  } satisfies Pick<MachinerieDuNoyau, 'tirerUnBrouillon'>;
}

/** La création `pose.creation` posée, son porteur attribué au siège `pose.siege` ; `null` : la création retirée, son
 *  porteur rendu. */
function poserLaCreation(get: Get, set: Set, pose: { creation: CreationEnCours; siege: number } | null): void {
  const { net, creation: avant } = get();
  const ownership = { ...net.ownership };
  if (avant) delete ownership[avant.porteur];
  if (pose) ownership[pose.creation.porteur] = pose.siege;
  set({ creation: pose?.creation ?? null, net: { ...net, ownership } });
}

/** L'ouverture de la création en cours sur le prochain brouillon de la partie, à engager par `entree`, au siège qui
 *  décide (`decidingSeat`) ; refusée et dite quand une autre est en cours ou que l'entrée se refuse
 *  (`refusDOuvrirLaCreation`). */
export function creerActionsDeLaCreation(get: Get, set: Set) {
  return {
    ouvrirLaCreation: (entree: EntreeDeLEngagement) => {
      const refus = refusDOuvrirLaCreation(get(), entree);
      if (refus) {
        refuserGeste(get, set, refus);
        return;
      }
      poserLaCreation(get, set, { creation: { ...get().tirerUnBrouillon(), entree }, siege: decidingSeat(get()) });
    },
  } satisfies Pick<ActionsDuNoyau, 'ouvrirLaCreation'>;
}

const enCours = (get: Get): CreationEnCours => garanti(get().creation, 'creation', 'création en cours');

/** Le geste offert de clé `cle` (`gestesOfferts`), que `fenetreChoisir` n'a admis que parmi les ouverts, joué sur le
 *  brouillon en cours. */
export function choixDeLaCreation(get: Get, set: Set) {
  return {
    creation: {
      jouer: (cle) => {
        const c = enCours(get);
        const { geste } = garanti(gestesOfferts(c.brouillon, get().catalogue).find((g) => g.cle === cle), cle, 'geste offert');
        set({ creation: { ...c, brouillon: apresLeGeste(c.brouillon, geste, get().catalogue) } });
      },
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** L'engagement de la création en cours (`intentionDEngagement`, par son entrée) ; engagée, elle se retire. */
export function validationsDeLaCreation(get: Get, set: Set) {
  return {
    creation: () => {
      const c = enCours(get);
      const i = intentionDEngagement(c.brouillon, c.entree);
      if (i.type === 'recruterLeHeros' ? recruterLeHeros(get, set, ...i.args) : remplacerLeHeros(get, set, ...i.args)) poserLaCreation(get, set, null);
    },
  } satisfies Partial<ValidationsDeFenetre>;
}

/** L'abandon de la création en cours : elle se retire. */
export function sortiesDeLaCreation(get: Get, set: Set) {
  return { creation: () => poserLaCreation(get, set, null) } satisfies Partial<SortiesDeFenetre>;
}
