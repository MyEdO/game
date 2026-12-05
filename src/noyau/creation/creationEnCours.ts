/**
 * LA CRÉATION EN COURS DANS LA PARTIE (#6048) : le brouillon qu'un siège crée, son porteur et l'entrée où il s'engagera
 * (`Jeu.creation`), une création à la fois. Le siège du porteur est `net.ownership[porteur]` (`siegeDe`), posé par
 * l'ouverture (`ouvrirLaCreation`) au siège qui ouvre, retiré par l'engagement ou l'abandon. La création est une fenêtre
 * (`SURFACES_HORS_PENDING.creation`) que seul ce siège joue : un geste offert du brouillon (`fenetreChoisir('creation',
 * 'jouer', cle)`, `gestesOfferts`), l'engagement (`fenetreValider('creation')`), l'abandon (`fenetreFermer('creation')`).
 * La page qu'un hôte montre reste à l'hôte (`CreationOuverte`, `src/hote/elements.ts`).
 *
 * Un tirage de la création est une étape de la porte des jets (`ETAPES_DES_GESTES`), que le geste joué ouvre au porteur
 * du brouillon (`openSequence`) ; l'applier de son genre (`GENRES_D_ETAPE`, `TABLES`) écrit le résultat tombé au brouillon
 * de la création en cours. #6048
 */
import { variantesOffertes, withVariante, type CreatorDraft } from './brouillon';
import { apresLeGeste, brouillonDeLaPartie, gestesOfferts, porteurDuBrouillon, type GesteDuBrouillon } from './vueDeLaCreation';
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
import { dieStep, openSequence } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { mutationTableStep } from '../corruptionFlow';
import type { CascadeStep } from '../pendings';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { mutationOfRow, mutationSubTableFor } from '../../data/schemas/catalogue/mutations';
import { cleDuTrait } from '../../engine/statEntry';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';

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
        const brouillon = apresLeGeste(c.brouillon, geste, get().catalogue);
        set({ creation: { ...c, brouillon } });
        const etape = ETAPES_DES_GESTES[geste.geste]?.(brouillon, c.porteur, get().catalogue);
        if (etape) openSequence(get, set, { title: t('crea.page.variante'), purpose: 'test', steps: [etape] });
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

/** Les genres d'étape de la création (table `appliers`) : la variante d'espèce, aucune ou tirée (1d2), la variante tirée
 *  parmi les offertes (1dN), la mutation de sa variante sur son Tableau. LDB 76 l.45 ; LDB 85 l.245 ; #6048 */
export const GENRES_D_ETAPE = ['facultatifsALaCreation', 'tirageDeFacultatifs', 'mutationDeCreation'] as const;
type GenreDeLaCreation = (typeof GENRES_D_ETAPE)[number];

/** Le dé de genre `kind` à `faces` faces du porteur du brouillon `porteur`. */
const deDeLaCreation = (kind: GenreDeLaCreation, porteur: string, faces: number, label: PlayerText): BuiltCascadeStep | undefined =>
  dieStep({ id: `${kind}-${porteur}`, kind, label, actorId: porteur, spec: { n: 1, sides: faces } });

/** L'étape de la mutation de la variante de `d` : son Tableau (`mutationAtSpawn`) quand son Facultatif en porte un et que
 *  sa mutation n'est pas tombée ; aucune sinon. LDB 85 l.245 */
function etapeDeLaMutation(d: CreatorDraft, porteur: string, cat: Catalogue): BuiltCascadeStep | undefined {
  const v = d.variante;
  const pose = v && variantesOffertes(d, cat).find((o) => cleDuTrait(o) === v.facultatif);
  const table = pose && !v.mutation ? entreeDe('traits', pose.id, cat)?.capabilities?.mutationAtSpawn : undefined;
  return table ? mutationTableStep('mutationDeCreation', porteur, table, undefined, cat) : undefined;
}

/** L'étape qu'un geste du brouillon ouvre au porteur, sur le brouillon qu'il laisse : le tirage de la variante, la
 *  mutation d'une variante choisie. */
const ETAPES_DES_GESTES: { readonly [N in GesteDuBrouillon['geste']]?: (d: CreatorDraft, porteur: string, cat: Catalogue) => BuiltCascadeStep | undefined } = {
  tirerUneVariante: (_d, porteur) => deDeLaCreation('facultatifsALaCreation', porteur, 2, t('crea.etape.varianteOuAucune')),
  variante: etapeDeLaMutation,
};

/** La création en cours dont `step` est une étape : celle de son porteur ; `null` si elle s'est retirée depuis. */
const creationDeLEtape = (get: Get, step: CascadeStep): CreationEnCours | null => {
  const c = get().creation;
  return c && c.porteur === step.actorId ? c : null;
};

/** Le brouillon `brouillon` écrit à la création en cours `c`. */
const ecrire = (set: Set, c: CreationEnCours, brouillon: CreatorDraft) => set({ creation: { ...c, brouillon } });

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** 1 : aucune variante ; 2 : la variante se tire parmi les offertes (`tirageDeFacultatifs`). */
    facultatifsALaCreation: (get, set, step) => {
      const c = creationDeLEtape(get, step);
      if (!c) return;
      if (garanti(step.de?.result, step.id, 'dé tombé').total === 1) {
        ecrire(set, c, withVariante(c.brouillon, null, get().catalogue));
        return;
      }
      const suivante = deDeLaCreation('tirageDeFacultatifs', c.porteur, variantesOffertes(c.brouillon, get().catalogue).length, t('crea.etape.varianteTiree'));
      return suivante ? { insert: [suivante] } : undefined;
    },
    /** La variante offerte de rang tombé, posée ; sa mutation s'ouvre s'il en porte une (`etapeDeLaMutation`). */
    tirageDeFacultatifs: (get, set, step) => {
      const c = creationDeLEtape(get, step);
      if (!c) return;
      const cat = get().catalogue;
      const pose = variantesOffertes(c.brouillon, cat)[garanti(step.de?.result, step.id, 'dé tombé').total - 1];
      const brouillon = withVariante(c.brouillon, garanti(pose && cleDuTrait(pose), step.id, 'variante tombée'), cat);
      ecrire(set, c, brouillon);
      const suivante = etapeDeLaMutation(brouillon, c.porteur, cat);
      return suivante ? { insert: [suivante] } : undefined;
    },
    /** La ligne tirée (`mutationOfRow`) : sa sous-table s'insère (`mutationSubTableFor`), sinon elle est la mutation de la
     *  variante. */
    mutationDeCreation: (get, set, step) => {
      const c = creationDeLEtape(get, step);
      const v = c?.brouillon.variante;
      if (!c || !v) return;
      const cat = get().catalogue;
      const { tableId, result } = garanti(step.table, step.id, 'table de la mutation');
      const rolled = garanti(result, step.id, 'ligne tirée');
      const m = mutationOfRow(rolled.id, rolled.roll, cat);
      const sub = mutationSubTableFor(tableId, m, cat);
      if (!sub) {
        ecrire(set, c, { ...c.brouillon, variante: { ...v, mutation: m.id } });
        return;
      }
      const suivante = mutationTableStep('mutationDeCreation', c.porteur, sub, undefined, cat);
      return suivante ? { insert: [suivante] } : undefined;
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
