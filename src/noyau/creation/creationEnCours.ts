/**
 * LA CRÉATION EN COURS DANS LA PARTIE (#6048) : le brouillon qu'un siège crée, son porteur et l'entrée où il s'engagera
 * (`Jeu.creation`), une création à la fois. Le siège du porteur est `net.ownership[porteur]` (`siegeDe`), posé par
 * l'ouverture (`ouvrirLaCreation`) au siège qui ouvre, retiré par l'engagement ou l'abandon. La création est une fenêtre
 * (`SURFACES_HORS_PENDING.creation`) que seul ce siège joue : un geste offert du brouillon (`fenetreChoisir('creation',
 * 'jouer', cle)`, `gestesOfferts`), l'engagement (`fenetreValider('creation')`), l'abandon (`fenetreFermer('creation')`).
 * La page qu'un hôte montre reste à l'hôte (`CreationOuverte`, `src/hote/elements.ts`).
 *
 * Un tirage de la création est une étape de la porte des jets (`etapeDuGeste`), que le geste joué ouvre au porteur
 * du brouillon (`openSequence`) ; l'applier de son genre (`GENRES_D_ETAPE`, `TABLES`) écrit le résultat tombé au brouillon
 * que ce porteur mène. #6048
 *
 * LA LEVÉE (#6118) : un brouillon qu'aucun siège ne crée (recrue, candidat, PNJ de l'atelier) se mène par les défauts de
 * la création (`remplirJusquAuTirage`) dans la partie, chaque tirage par la même porte, au porteur de la levée
 * (`Jeu.levee`) : aucun siège ne le tient (`sieges.tenuParUnHumain`), la porte le résout d'office. Synchrone : la levée
 * se pose et se retire dans le même appel (`leverLeBrouillon`), à côté de la création d'un siège, qu'elle ne touche pas.
 */
import {
  avecLeJetDeCarriere,
  avecLeJetDAcces,
  avecLaMutationDOption,
  avecLeJetDEspece,
  avecLeSecondLancer,
  draftSpecies,
  especesOffertes,
  rangeesDuTirageDEspece,
  tirageEntier,
  varianteDuJet,
  variantesOffertes,
  withVariante,
  type CreatorDraft,
} from './tiragesDuBrouillon';
import {
  avecLeJetDeCarriereVecue,
  mutationDOptionATirer,
  avecLaFaceDeCaracteristique,
  avecLeJetDuSigne,
  avecLeJetDeLAstre,
  avecLeJetDuTalent,
  avecLaSpecialisation,
  desDesDotations,
  destineeDuBrouillon,
  draftStatus,
  draftWealth,
  specialisationsLibres,
  speciesTalentRandomDrawn,
  tiragesDeTalentAFaire,
} from './brouillon';
import { avecLeJetDuPhysique, avecLesRangsDuNom, desDuPhysique, withFaction, withEtatCivil, refusDesJets } from './choixDuBrouillon';
import { remplirJusquAuTirage } from './defauts';
import { apresLeGeste, type GesteDuBrouillon } from './pagesDeLaCreation';
import { brouillonDeLaPartie, gestesOfferts, porteurDuBrouillon } from './vueDeLaCreation';
import {
  intentionDEngagement,
  refusDeLEdition,
  refusDeLEntreeDeLEngagement,
  type EntreeAJuger,
  type EntreeDeLEngagement,
  refusDEngagement,
} from './engagement';
import type { Jeu } from '../etat';
import type { IdDeCompagnie } from '../designations';
import { compagnieParId } from '../compagnies';
import type { Get, Set, SetDesClesReservees } from '../flowTypes';
import type { ActionsDuNoyau, HorsDesignation } from '../actionsDuNoyau';
import type { CatalogueDeLaPartie, MachinerieDuNoyau } from '../machinerieDuNoyau';
import type { CorpsDesChoix } from '../choixDesFenetres';
import type { ValidationsDeFenetre } from '../validationDeFenetre';
import type { SortiesDeFenetre } from '../sortieDeFenetre';
import { decidingSeat } from '../netOwnership';
import { nomDuSiege, siegeDe } from '../sieges';
import { recruterLeHeros, remplacerLeHeros } from '../compositionDuGroupe';
import { admisParLOrigine } from '../origines';
import { refuserGeste } from '../refusVisible';
import { dieStep } from '../etapesSansTest';
import { openSequence, type JetDeSource } from '../rollSeam';
import { tableStep } from '../etapesATable';
import type { TableStepDef } from '../tableDEtape';
import type { BuiltCascadeStep } from '../stepBrand';
import type { AdresseDeCreation } from '../../engine/adresseDeCreation';
import { mutationTableStep } from '../corruptionFlow';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { catalogueDu } from '../../engine/catalogueDu';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { deDuSousTirageDesSignes, tableDesRacesAleatoires, tableDeTalents } from '../../data/schemas/catalogue/creation';
import { portionDeLaColonne, tableDeCarrieres } from '../../data/schemas/catalogue/carrieresAleatoires';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../../data/schemas/dataLabel';
import { deDeLaTableTiree, findTableEntry } from '../../engine/tables';
import { entreeDeDonnee, type EntreeDuJournal } from '../../engine/journal';
import { type RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { mutationOfRow, mutationSubTableFor } from '../../data/schemas/catalogue/mutations';
import { cleDuTrait } from '../../engine/statEntry';
import { nomDe } from '../../engine/nom';
import type { TirageDeTalentAFaire } from '../../engine/character';
import { nomAuDeDeLaDotation, refLabel } from '../../data/schemas/catalogue/libelles';
import { gainDeStatut } from '../../engine/money';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { CHAR_KEYS, CHAR_LABELS } from '../../engine/types';
import { rangeeDuSigneAuJet, variantesDuSigneAuJet } from '../../engine/creation';
import { banqueDeNoms } from '../../engine/names';
import type { PlayerText } from '../../i18n/playerText';
import type { GestesDe } from '../classesDesActions';

/** La création en cours : son brouillon, son porteur (l'id stable du brouillon dans la suite de la partie,
 *  `porteurDuBrouillon`, que `net.ownership` attribue au siège qui crée) et l'entrée où l'engagement le fait entrer
 *  (`intentionDEngagement`), ou hors du groupe. */
export interface CreationEnCours {
  brouillon: CreatorDraft;
  porteur: string;
  entree: EntreeDeLEngagement;
}

/** Un brouillon tiré de la suite de la partie : le brouillon et son porteur. */
export type BrouillonTire = Pick<CreationEnCours, 'brouillon' | 'porteur'>;

/** La levée en cours : le brouillon qu'elle mène, `null` avant le premier, et les entrées de journal écrites pendant elle
 *  (`ecrireAuJournal`). MyEdO/game#7529 */
export interface LeveeEnCours {
  mene: BrouillonTire | null;
  entrees: readonly EntreeDuJournal[];
}

/** Le refus d'ouvrir une création à engager par `entree`, sur le brouillon `depart` quand il est donné : une autre est en
 *  cours, nommée par le siège de son porteur ; sinon le refus de l'entrée (`refusDeLEntreeDeLEngagement`), puis celui de
 *  l'édition de `depart` (`refusDeLEdition`), puis celui de ses jets (`refusDesJets`) ; `null` si elle s'ouvre. */
export const refusDOuvrirLaCreation = (s: Pick<Jeu, 'creation'> & Parameters<typeof refusDeLEntreeDeLEngagement>[0], entree: EntreeAJuger, depart?: CreatorDraft): RaisonDuRefus | null =>
  (s.creation
    ? { motif: 'creationDejaOuverte', siege: nomDuSiege(s.net, siegeDe(s, s.creation.porteur)) }
    : refusDeLEntreeDeLEngagement(s, entree) ?? (depart ? refusDeLEdition(depart.procedure, catalogueDu(s)) ?? refusDesJets(depart, catalogueDu(s)) : null));

/** La création en cours que tient le siège qui décide (`decidingSeat`) ; `null` sans création, ou celle d'un autre siège. */
export const creationDuSiege = (s: Pick<Jeu, 'creation' | 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>): CreationEnCours | null =>
  (s.creation && siegeDe(s, s.creation.porteur) === decidingSeat(s) ? s.creation : null);

/** Le brouillon `d` à destination de la compagnie `compagnie` (`null` : hors du groupe) : sa faction est celle de la
 *  compagnie (`withFaction`). MyEdO/game#5215 */
function versLaCompagnie(s: Pick<Jeu, 'compagnies'> & Partial<CatalogueDeLaPartie>, d: CreatorDraft, compagnie: IdDeCompagnie | null): CreatorDraft {
  return withFaction(d, compagnie === null ? undefined : compagnieParId(s, compagnie)?.faction, catalogueDu(s));
}

/** L'écrivain unique de la suite des brouillons (`suiteDesBrouillons`, clé réservée) : le brouillon de son rang et son
 *  porteur, dont il avance le rang, à destination de la compagnie du groupe (`versLaCompagnie`). #5717 */
export function creerSuiteDesBrouillons(get: Get, set: SetDesClesReservees) {
  return {
    tirerUnBrouillon: () => {
      const { suiteDesBrouillons: { graine, rang }, catalogue, compagnieDuGroupe } = get();
      set({ suiteDesBrouillons: { graine, rang: rang + 1 } });
      return { brouillon: versLaCompagnie(get(), brouillonDeLaPartie(graine, rang, catalogue), compagnieDuGroupe), porteur: porteurDuBrouillon(graine, rang) };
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

/** Les actions que `creerActionsDeLaCreation` joue. */
export interface ActionsDeLaCreation {
  /** Ouvre la création en cours (`Jeu.creation`, #6048) sur le brouillon `depart`, sinon sur le prochain de la partie, au
   *  siège qui décide, à engager par `entree` (`intentionDEngagement`), ou hors du groupe ; refusée et dite quand une autre
   *  est en cours, que l'entrée ou l'édition de `depart` se refuse (`refusDOuvrirLaCreation`). Ses gestes sont ceux de sa fenêtre (`fenetreChoisir`, `fenetreValider`,
   *  `fenetreFermer`). */
  ouvrirLaCreation: (entree: EntreeDeLEngagement, depart?: HorsDesignation<CreatorDraft>) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ouvrirLaCreation: { classe: 'invité', qui: 'toujours' },
} as const satisfies GestesDe<ActionsDeLaCreation>;

/** L'ouverture de la création en cours sur le brouillon `depart`, sinon sur le prochain de la partie, au porteur du
 *  prochain rang (`tirerUnBrouillon`), à engager par `entree`, à ce qu'admet son origine (`admisParLOrigine`), à destination
 *  de sa compagnie (`versLaCompagnie`), au siège qui décide (`decidingSeat`) ; refusée et dite par `refusDOuvrirLaCreation`. */
export function creerActionsDeLaCreation(get: Get, set: Set) {
  return {
    ouvrirLaCreation: (entree, depart) => {
      const refus = refusDOuvrirLaCreation(get(), entree, depart);
      if (refus) {
        refuserGeste(get, set, refus);
        return;
      }
      const tire = get().tirerUnBrouillon();
      const compagnie = 'horsGroupe' in entree ? null : 'compagnie' in entree ? entree.compagnie : get().compagnieDuGroupe;
      const admis = 'origine' in entree && entree.origine !== undefined ? admisParLOrigine(get(), entree.origine) : undefined;
      const destine = versLaCompagnie(get(), depart ? structuredClone(depart) : tire.brouillon, compagnie);
      poserLaCreation(get, set, { creation: { ...tire, brouillon: { ...destine, ...(admis && { admis }) }, entree }, siege: decidingSeat(get()) });
    },
  } satisfies Pick<ActionsDuNoyau, 'ouvrirLaCreation'>;
}

const enCours = (get: Get): CreationEnCours => garanti(get().creation, 'creation', 'création en cours');

/** Le geste offert de clé `cle` (`gestesOfferts`), que `fenetreChoisir` n'a admis que parmi les ouverts, joué sur le
 *  brouillon en cours. */
export function choixDeLaCreation(get: Get, set: Set) {
  return {
    creation: {
      renommer: (nom) => ecrire(get, set, 'creation', withEtatCivil(enCours(get).brouillon, { label: nom.trim() })),
      jouer: (cle) => {
        const { geste } = garanti(gestesOfferts(enCours(get).brouillon, get().catalogue).find((g) => g.cle === cle), cle, 'geste offert');
        jouerLeGeste(get, set, 'creation', geste);
      },
    },
  } satisfies Partial<CorpsDesChoix>;
}

/** L'engagement de la création en cours (`intentionDEngagement`, par son entrée) ; engagée, elle se retire. Hors du groupe,
 *  aucune intention : son brouillon admis (`refusDEngagement`), elle se retire ; refusé, il se dit et elle reste ouverte. */
export function validationsDeLaCreation(get: Get, set: Set) {
  return {
    creation: () => {
      const c = enCours(get);
      if ('horsGroupe' in c.entree) {
        const refus = refusDEngagement(get(), c.brouillon, c.entree);
        if (refus) refuserGeste(get, set, refus);
        else poserLaCreation(get, set, null);
        return;
      }
      const i = intentionDEngagement(c.brouillon, c.entree);
      if (i.type === 'recruterLeHeros' ? recruterLeHeros(get, set, ...i.args) : remplacerLeHeros(get, set, ...i.args)) poserLaCreation(get, set, null);
    },
  } satisfies Partial<ValidationsDeFenetre>;
}

/** L'abandon de la création en cours : elle se retire. */
export function sortiesDeLaCreation(get: Get, set: Set) {
  return { creation: () => poserLaCreation(get, set, null) } satisfies Partial<SortiesDeFenetre>;
}

/** Les genres d'étape de la création (table `appliers`) : l'espèce sur le Tableau des Races aléatoires, ou parmi les
 *  espèces qui offrent la carrière déjà choisie (1d(total)) ; la variante d'espèce, aucune ou tirée (1d2), la variante
 *  tirée parmi les offertes (1dN), la mutation de sa variante ou d'une option de création sur son Tableau ; l'accès à une
 *  option de création (d100), et la Carrière de chacune de ses rangées vécues ; la carrière sur le Tableau des Classes
 *  et Carrières aléatoires, le second lancer sur la table de sa variante ; chaque d10 des Caractéristiques ; le signe
 *  astral sur le Tableau des Signes astrologiques et le sous-tirage de sa rangée à variantes, l'ascendant et chaque
 *  demeure céleste sur le même Tableau ; chaque Talent d'espèce tiré sur sa table, et la spécialisation d'un Talent que
 *  personne ne choisit (1dN parmi les libres) ; chaque d10 de la bourse de départ, et les dés de chaque dotation ; chaque
 *  réservoir du nom (1dN), chaque jet du physique, et la prédiction de sa mort sur la table de son Talent. LDB 04 l.91 ; LDB 10 l.313 ; CRB 006 l.5-17 ; CRB 021 l.203 ; LDB 76 l.45 ; LDB 85 l.245 ;
 *  LDB 05 l.208-212, LDB 06 l.21, l.168, l.236, l.258-264, l.305-317, l.385-452 ; LDB 10 l.17 ; CRB 006 l.29 ; AA 10 l.5-9 ; ADE II 18 l.9-36, ADE II 20 l.90, l.108 ; HEPG 19 l.13, l.27 ; HEPG 20 l.9 ; #6048 */
export const GENRES_D_ETAPE = [
  'tirageDEspece',
  'tirageDEspeceParCarriere',
  'facultatifsALaCreation',
  'tirageDeFacultatifs',
  'mutationDeCreation',
  'accesDOption',
  'carriereVecue',
  'tirageDeCarriere',
  'secondLancerDeCarriere',
  'jetDeCaracteristique',
  'tirageDuSigne',
  'sousTirageDuSigne',
  'tirageDeLAstrologie',
  'tirageDeTalent',
  'specialisationDeTalent',
  'jetDeBourse',
  'jetDeDotation',
  'jetDuPlan',
  'jetDuNom',
  'jetDuPhysique',
  'tirageDeLaDestinee',
] as const;
type GenreDeLaCreation = (typeof GENRES_D_ETAPE)[number];

/** Les d10 des dix 2d10 du brouillon `d`, deux par Caractéristique dans l'ordre de `CHAR_KEYS`, au rang de sa relance.
 *  LDB 06 l.21, l.25 */
const etapesDesCaracteristiques = (d: CreatorDraft, porteur: string): (BuiltCascadeStep | undefined)[] =>
  CHAR_KEYS.flatMap((k) => [k, k]).map((k, i) => dieStep({
    id: `jetDeCaracteristique-${porteur}-${d.charRerolls}-${i}`, kind: 'jetDeCaracteristique', actorId: porteur, spec: { n: 1, sides: 10 },
    label: t('crea.etape.caracteristique', { carac: CHAR_LABELS[k], rang: (i % 2) + 1 }),
  }));

/** Les d10 qui manquent à la bourse du brouillon `d` au Statut du niveau `niveau`, au rang de leur face
 *  (`facesDeLaBourse`), puis les dés de chaque dotation sans total (`desDesDotations`). LDB 06 l.236, l.258-264 */
function etapesDesPossessions(d: CreatorDraft, porteur: string, cat: Catalogue, niveau?: number): (BuiltCascadeStep | undefined)[] {
  const { tier, standing } = draftStatus(d, niveau, cat);
  const { n, sides } = gainDeStatut(tier, standing).de;
  return [
    ...Array.from({ length: n }, (_, i) => i + 1).slice(d.facesDeLaBourse.length).map((rang) => dieStep({
      id: `jetDeBourse-${porteur}-${rang}`, kind: 'jetDeBourse', actorId: porteur, spec: { n: 1, sides }, label: t('crea.etape.bourse', { rang, n }),
    })),
    ...desDesDotations(d, cat).filter(({ adresse }) => d.jetsDesDotations?.[adresse] === undefined).map(({ adresse, ref, de }) => dieStep({
      id: `jetDeDotation-${porteur}-${adresse}`, kind: 'jetDeDotation', actorId: porteur, spec: { n: de.n, sides: de.sides },
      label: nomAuDeDeLaDotation(ref, cat), meta: { jetDeDotation: adresse },
    })),
  ];
}

/** Le dé `jet` du plan de carrière de l'engagement, la face de la graine d'avance. #7589 */
const etapeDuPlan = (porteur: string, { cle, spec: { n, sides }, libelle, graine }: JetDeSource): BuiltCascadeStep | undefined => dieStep({
  id: `jetDuPlan-${porteur}-${cle}`, kind: 'jetDuPlan', actorId: porteur, spec: { n, sides }, label: libelle, forcedRoll: graine, meta: { jetDuPlan: cle },
});

/** Un dé par réservoir encore à tirer du nom du brouillon `d` (`jetsDuNom`), à autant de faces qu'il a d'éléments ; aucun
 *  pour un réservoir d'un seul. LDB 06 l.305-317 ; NADJ 51 l.55-72 ; ADE II 08 l.224-281 */
function etapesDuNom(d: CreatorDraft, porteur: string, cat: Catalogue): (BuiltCascadeStep | undefined)[] {
  if (!d.jetsDuNom) return [];
  const { race, rangs } = d.jetsDuNom;
  const { reservoirs } = garanti(banqueDeNoms(race, d.apparence.sex, cat), race, 'banque de noms');
  return reservoirs.flatMap(({ length: sides }, i) => (i < rangs.length || sides === 1 ? [] : [dieStep({
    id: `jetDuNom-${porteur}-${i + 1}`, kind: 'jetDuNom', actorId: porteur, spec: { n: 1, sides },
    label: t('crea.etape.nom', { rang: i + 1, n: reservoirs.length }),
  })]));
}

/** Le libellé de l'étape de chaque trait du physique. */
const LIBELLE_DU_TRAIT = { age: 'crea.vue.age', height: 'crea.vue.taille', yeux: 'crea.vue.yeux', cheveux: 'crea.vue.cheveux' } as const;

/** Les dés de chaque jet du physique du brouillon `d` (`desDuPhysique`), au rang de chacun dans son trait ; aucune étape
 *  pour un trait sans dé. LDB 06 l.385-452 */
const etapesDuPhysique = (d: CreatorDraft, porteur: string, cat: Catalogue): (BuiltCascadeStep | undefined)[] =>
  desDuPhysique(d, cat).flatMap(({ trait, de: { n, sides } }, i, des) => (n === 0 ? [] : [dieStep({
    id: `jetDuPhysique-${porteur}-${trait}-${des.slice(0, i).filter((x) => x.trait === trait).length}`, kind: 'jetDuPhysique', actorId: porteur, spec: { n, sides },
    label: t(LIBELLE_DU_TRAIT[trait]), meta: { traitDuPhysique: trait },
  })]));

/** Le dé de genre `kind` à `faces` faces du porteur du brouillon `porteur`. */
const deDeLaCreation = (kind: GenreDeLaCreation, porteur: string, faces: number, label: PlayerText, meta?: BuiltCascadeStep['meta']): BuiltCascadeStep | undefined =>
  dieStep({ id: `${kind}-${porteur}`, kind, label, actorId: porteur, spec: { n: 1, sides: faces }, ...(meta && { meta }) });

/** Les Tableaux des Races aléatoires (`especesAleatoires`), un par table imprimée : la ligne tirée est l'espèce
 *  nominale de sa race. LDB 04 l.93-101 ; NADJ 50 l.11-20 ; ADE II 08 l.11-20 */
const tablesDesRaces = memoParIdentite((cat: Catalogue) => new Map(collectionDuCatalogue('especesAleatoires', cat).map((doc): [string, TableStepDef] => [doc.id, {
  label: dataLabel(doc.label),
  die: deDeLaTableTiree(doc),
  rows: doc.entries,
  lines: (de) => [dataLabel(garanti(entreeDe('species', findTableEntry(doc.entries, de).id, cat), doc.id, 'espèce du Tableau des Races aléatoires').label)],
  entryCategory: 'especes',
}])));

/** Le Tableau des Classes et Carrières aléatoires, une table par colonne, et par colonne avec sa portion
 *  (`tableDeCarrieres`), et la table de chaque variante : la ligne tirée est la carrière. LDB 05 l.214-299 ; MDG 39 l.9 ;
 *  AA 10 l.5-24 ; VDM 14 l.17-31 */
const tablesDesCarrieres = memoParIdentite((cat: Catalogue) => new Map(collectionDuCatalogue('carrieresAleatoires', cat).map((doc): [string, TableStepDef] => {
  const { die, entries } = doc.kind === 'variante'
    ? { die: deDeLaTableTiree(doc), entries: doc.entries }
    : tableDeCarrieres(doc.kind === 'portion' ? garanti(doc.colonne, doc.id, 'colonne de la portion').id : doc.id, doc.kind === 'portion', cat);
  return [doc.id, {
    label: dataLabel(doc.label),
    die,
    rows: entries,
    lines: (de) => [dataLabel(garanti(entreeDe('careers', findTableEntry(entries, de).id, cat), doc.id, 'carrière du Tableau des Classes et Carrières aléatoires').label)],
    entryCategory: 'careers',
  }];
})));

/** L'étape du jet de carrière de `d` sur la table de sa colonne, avec les Côtiers s'il les a pris (`coastalSwap`) ;
 *  aucune sans espèce. LDB 05 l.210-212 ; MDG 39 l.9 */
function etapeDeLaCarriere(d: CreatorDraft, porteur: string, cat: Catalogue): BuiltCascadeStep | undefined {
  return jetSurLaColonne(d, porteur, cat, { id: `tirageDeCarriere-${porteur}-${d.careerRolls.length}`, kind: 'tirageDeCarriere' });
}
function jetSurLaColonne(d: CreatorDraft, porteur: string, cat: Catalogue, propre: { id: string; kind: 'tirageDeCarriere' | 'carriereVecue'; meta?: BuiltCascadeStep['meta'] }): BuiltCascadeStep | undefined {
  const sp = draftSpecies(d, cat);
  if (!sp?.refCareer) return undefined;
  const table = (d.coastalSwap && portionDeLaColonne(sp.refCareer.id, cat)?.id) || sp.refCareer.id;
  return tableStep({ ...propre, label: t('crea.etape.carriere'), actorId: porteur, table: { tableId: table }, stake: stakeRef('flux', 'carriere-aleatoire', undefined, cat) });
}

/** L'étape du second lancer du jet de carrière `i` de `d`, sur la table de sa variante (`varianteDuJet`) ; aucune
 *  sans variante à tirer. AA 10 l.5-9 ; VDM 14 l.17-19 */
function etapeDuSecondLancer(d: CreatorDraft, porteur: string, cat: Catalogue, i: number): BuiltCascadeStep | undefined {
  const variante = varianteDuJet(d, i, cat);
  return variante && tableStep({
    id: `secondLancerDeCarriere-${porteur}-${i}`, kind: 'secondLancerDeCarriere', label: t('crea.etape.secondLancer'), actorId: porteur,
    table: { tableId: variante.id }, stake: stakeRef('flux', 'variante-de-carriere', undefined, cat), meta: { jetDeCarriere: i },
  });
}

/** L'id de la table du sous-tirage de la rangée `rangee` du Tableau des Signes astrologiques `signes`. */
const tableDuSousTirage = (signes: string, rangee: string): string => `${signes}/${rangee}`;

/** Le Tableau des Signes astrologiques, une ligne par rangée imprimée, et la table du sous-tirage de chaque rangée à
 *  variantes ; aucune pour un catalogue sans signes. ADE II 18 l.15-36 */
const tablesDesSignes = memoParIdentite((cat: Catalogue): ReadonlyMap<string, TableStepDef> => {
  const rangees = collectionDuCatalogue('stars', cat).filter((s) => !s.sub);
  if (!rangees.length) return new Map();
  const doc = cat['stars.json'];
  const principale: [string, TableStepDef] = [doc.id, {
    label: dataLabel(doc.label),
    die: deDeLaTableTiree(doc),
    rows: rangees.map(({ id, min, max }) => ({ id, min, max })),
    lines: (de) => [dataLabel(findTableEntry(rangees, de).label)],
    entryCategory: 'stars',
  }];
  const sousTirages = rangees.flatMap((r): [string, TableStepDef][] => {
    const variantes = variantesDuSigneAuJet(r.min, cat);
    const signe = (de: number) => garanti(entreeDe('stars', findTableEntry(variantes, de).id, cat), r.id, 'signe astral');
    return variantes.length
      ? [[tableDuSousTirage(doc.id, r.id), { label: dataLabel(r.label), die: deDuSousTirageDesSignes(cat), rows: variantes, lines: (de) => [dataLabel(signe(de).label)], entryCategory: 'stars' }]]
      : [];
  });
  return new Map([principale, ...sousTirages]);
});

/** L'étape du jet du signe astral du porteur `porteur` sur le Tableau des Signes astrologiques, ou, au jet `jet` d'une
 *  rangée à variantes, sur la table de son sous-tirage. ADE II 18 l.9, l.36 */
function etapeDuSigne(porteur: string, cat: Catalogue, jet?: number): BuiltCascadeStep | undefined {
  const signes = cat['stars.json'].id;
  const commun = { actorId: porteur, label: t('crea.etape.signe'), stake: stakeRef('flux', 'signe-astrologique', undefined, cat) };
  return jet === undefined
    ? tableStep({ ...commun, id: `tirageDuSigne-${porteur}`, kind: 'tirageDuSigne', table: { tableId: signes } })
    : tableStep({
      ...commun, id: `sousTirageDuSigne-${porteur}`, kind: 'sousTirageDuSigne', meta: { jetDuSigne: jet },
      table: { tableId: tableDuSousTirage(signes, rangeeDuSigneAuJet(jet, cat)) },
    });
}

/** L'étape du jet de l'ascendant, ou de la demeure céleste `demeure`, du porteur `porteur` sur le Tableau des Signes
 *  astrologiques. ADE II 20 l.90, l.108 */
function etapeDeLAstrologie(porteur: string, cat: Catalogue, demeure?: { id: string; label: string }): BuiltCascadeStep | undefined {
  return tableStep({
    id: `tirageDeLAstrologie-${porteur}-${demeure?.id ?? 'ascendant'}`, kind: 'tirageDeLAstrologie', actorId: porteur,
    ...(demeure && { meta: { demeure: demeure.id } }),
    label: demeure ? dataLabel(demeure.label) : t('crea.etape.ascendant'),
    table: { tableId: cat['stars.json'].id }, stake: stakeRef('flux', 'astrologie', undefined, cat),
  });
}

/** L'étape du jet de la prédiction qui manque au brouillon `d` (`destineeDuBrouillon`), sur la table de son Talent. LDB 10 l.313 ; CRB 021 l.203 */
function etapeDeLaDestinee(d: CreatorDraft, porteur: string, cat: Catalogue): BuiltCascadeStep | undefined {
  const destinee = d.jetDeLaDestinee === undefined ? destineeDuBrouillon(d, cat) : undefined;
  return destinee && tableStep({
    id: `tirageDeLaDestinee-${porteur}`, kind: 'tirageDeLaDestinee', actorId: porteur, label: refLabel('talents', { id: destinee.talentId }, undefined, cat),
    table: { tableId: destinee.table }, stake: stakeRef('flux', 'destinee', undefined, cat),
  });
}

/** Les Tableaux des Talents aléatoires (`talentsAleatoires`), un par table imprimée : la ligne tirée est le Talent.
 *  LDB 06 l.198-215 ; CRB 006 l.31-54 */
const tablesDesTalents = memoParIdentite((cat: Catalogue) => new Map(collectionDuCatalogue('talentsAleatoires', cat).map((doc): [string, TableStepDef] => {
  const { die, entries } = tableDeTalents({ id: doc.id }, cat);
  return [doc.id, {
    label: dataLabel(doc.label),
    die,
    rows: entries,
    lines: (de) => { const { id, spec } = findTableEntry(entries, de); return [refLabel('talents', { id, spec }, undefined, cat)]; },
    entryCategory: 'talents',
  }];
})));

/** L'étape du jet du Talent d'espèce `tirage` sur sa table. LDB 06 l.168 ; CRB 006 l.29 */
function etapeDuTalent(porteur: string, cat: Catalogue, { adresse, rang, table }: TirageDeTalentAFaire): BuiltCascadeStep | undefined {
  return tableStep({
    id: `tirageDeTalent-${porteur}-${adresse}-${rang}`, kind: 'tirageDeTalent', label: t('ref.talentAleatoire'), actorId: porteur,
    table: { tableId: table.id }, stake: stakeRef('flux', 'talent-aleatoire', undefined, cat), meta: { tirageDeTalent: adresse },
  });
}

/** Les étapes de la relance du Talent d'espèce tiré à `adresse`, aucune s'il n'est pas un doublon. LDB 06 l.168 */
const etapesDeLaRelance = (d: CreatorDraft, porteur: string, cat: Catalogue, adresse: string): (BuiltCascadeStep | undefined)[] =>
  speciesTalentRandomDrawn(d, cat).filter((x) => x.adresse === adresse && x.doublon).map((x) => etapeDuTalent(porteur, cat, { ...x, rang: x.rang + 1 }));

/** L'étape de la spécialisation du Talent `cible` de `d` parmi les libres (`specialisationsLibres`) ; aucune s'il n'en
 *  attend pas. LDB 10 l.17 */
function etapeDeLaSpecialisation(d: CreatorDraft, porteur: string, cat: Catalogue, cible: 'talentDeCarriere' | AdresseDeCreation): BuiltCascadeStep | undefined {
  const { length: faces } = specialisationsLibres(d, cible, cat);
  return faces ? deDeLaCreation('specialisationDeTalent', porteur, faces, t('crea.etape.specialisation'), { specialisationDe: cible }) : undefined;
}

/** L'étape du tirage de l'espèce de `d` (`rangeesDuTirageDEspece`) : le Tableau des Races aléatoires de ses espèces
 *  offertes, ou, hors du tirage entier (`tirageEntier`), un dé 1d(total) parmi les espèces admises ; aucune
 *  si aucune ne l'est. LDB 04 l.91 ; CRB 006 l.5-17 ; CRB 013 l.7-9 */
function etapeDeLEspece(d: CreatorDraft, porteur: string, cat: Catalogue): BuiltCascadeStep | undefined {
  const label = t('crea.etape.espece');
  if (!tirageEntier(d, cat)) {
    const rangees = rangeesDuTirageDEspece(d, cat);
    const total = rangees[rangees.length - 1]?.max;
    return total ? deDeLaCreation('tirageDEspeceParCarriere', porteur, total, label) : undefined;
  }
  const table = tableDesRacesAleatoires(new Set(especesOffertes(d, cat).map((s) => s.refChar.id)), cat);
  return tableStep({ id: `tirageDEspece-${porteur}`, kind: 'tirageDEspece', label, actorId: porteur, table: { tableId: table.id }, stake: stakeRef('flux', 'race-aleatoire', undefined, cat) });
}

/** L'étape de la mutation de la variante de `d` : son Tableau (`mutationAtSpawn`) quand son Facultatif en porte un et que
 *  sa mutation n'est pas tombée ; aucune sinon. LDB 85 l.245 */
function etapeDeLaMutation(d: CreatorDraft, porteur: string, cat: Catalogue): BuiltCascadeStep | undefined {
  const v = d.variante;
  const pose = v && variantesOffertes(d, cat).find((o) => cleDuTrait(o) === v.facultatif);
  const table = pose && !v.mutation ? entreeDe('traits', pose.id, cat)?.capabilities?.mutationAtSpawn : undefined;
  return table ? mutationTableStep('mutationDeCreation', porteur, table, undefined, cat) : undefined;
}

/** L'étape de la mutation que l'option `id` prise attend encore (`mutationDOptionATirer`). HEPG 19 l.27 */
function etapeDeLaMutationDOption(d: CreatorDraft, porteur: string, cat: Catalogue, id: string): BuiltCascadeStep | undefined {
  const table = mutationDOptionATirer(d, id, cat);
  return table ? mutationTableStep('mutationDeCreation', porteur, table, undefined, cat, { optionDeCreation: { id } }) : undefined;
}

/** L'étape qu'un geste du brouillon ouvre au porteur, sur le brouillon qu'il laisse et avec ses arguments, et la page
 *  qui titre sa séquence : le tirage de l'espèce, celui de la variante, la mutation d'une variante choisie, le jet de
 *  carrière et son second lancer, les d10 des Caractéristiques, le signe astral, l'ascendant et les demeures célestes, les
 *  Talents d'espèce et la relance de l'un d'eux, la spécialisation d'un Talent, les dés de la bourse et des
 *  dotations, ceux du plan de carrière, celui d'une dotation choisie une fois la bourse tombée, le nom, le physique. */
function etapeDuGeste(
  d: CreatorDraft, porteur: string, cat: Catalogue, g: GesteDuBrouillon,
): { page: 'species' | 'variante' | 'career' | 'options' | 'chars' | 'star' | 'skills.talents' | 'trappings' | 'details'; etapes: readonly (BuiltCascadeStep | undefined)[] } | undefined {
  switch (g.geste) {
    case 'tirerLEspece': return { page: 'species', etapes: [etapeDeLEspece(d, porteur, cat)] };
    case 'tirerUneVariante': return { page: 'variante', etapes: [deDeLaCreation('facultatifsALaCreation', porteur, 2, t('crea.etape.varianteOuAucune'))] };
    case 'variante': return { page: 'variante', etapes: [etapeDeLaMutation(d, porteur, cat)] };
    case 'tirerLaCarriere': return { page: 'career', etapes: [etapeDeLaCarriere(d, porteur, cat)] };
    case 'tirerLaVariante': return { page: 'career', etapes: [etapeDuSecondLancer(d, porteur, cat, g.args[0])] };
    case 'tirerLOption': {
      const [id] = g.args;
      return { page: 'options', etapes: [deDeLaCreation('accesDOption', porteur, 100, dataLabel(garanti(entreeDe('optionsDeCreation', id, cat), id, 'option de création').label), { optionDeCreation: { id } })] };
    }
    case 'option': return { page: 'options', etapes: [etapeDeLaMutationDOption(d, porteur, cat, g.args[0])] };
    case 'tirerLaCarriereVecue': {
      const [id, rangee] = g.args;
      return { page: 'options', etapes: [jetSurLaColonne(d, porteur, cat, { id: `carriereVecue-${porteur}-${id}-${rangee}`, kind: 'carriereVecue', meta: { optionDeCreation: { id, rangee } } })] };
    }
    case 'tirerLesCaracteristiques':
    case 'relancerLesCaracteristiques': return { page: 'chars', etapes: etapesDesCaracteristiques(d, porteur) };
    case 'tirerLeSigne': return { page: 'star', etapes: [etapeDuSigne(porteur, cat)] };
    case 'tirerLAstrologie': return {
      page: 'star',
      etapes: [etapeDeLAstrologie(porteur, cat), ...collectionDuCatalogue('celestialHouses', cat).map((h) => etapeDeLAstrologie(porteur, cat, h))],
    };
    case 'tirerLesTalents': return { page: 'skills.talents', etapes: tiragesDeTalentAFaire(d, cat).map((x) => etapeDuTalent(porteur, cat, x)) };
    case 'relancerLeTalent': return { page: 'skills.talents', etapes: etapesDeLaRelance(d, porteur, cat, g.args[0]) };
    case 'tirerLaSpecialisation': return { page: 'skills.talents', etapes: [etapeDeLaSpecialisation(d, porteur, cat, g.args[0])] };
    case 'dotation':
    case 'dotationDuNiveauSuivant': return { page: 'trappings', etapes: draftWealth(d, 1, cat) ? etapesDesPossessions(d, porteur, cat) : [] };
    case 'tirerLaBourse': return { page: 'trappings', etapes: etapesDesPossessions(d, porteur, cat, g.args[0]) };
    case 'tirerLePlan': return { page: 'career', etapes: g.args[1].map((jet) => etapeDuPlan(porteur, jet)) };
    case 'tirerUnNom': return { page: 'details', etapes: etapesDuNom(d, porteur, cat) };
    case 'tirerLePhysique': return { page: 'details', etapes: etapesDuPhysique(d, porteur, cat) };
    case 'tirerLaDestinee': return { page: 'details', etapes: [etapeDeLaDestinee(d, porteur, cat)] };
    default: return undefined;
  }
}

/** Où vit un brouillon mené : la création d'un siège, ou la levée d'un générateur. */
type Menee = 'creation' | 'levee';

/** Le brouillon mené `ou` et son porteur. */
const menee = (get: Get, ou: Menee): BrouillonTire => garanti(ou === 'levee' ? get().levee?.mene : get().creation, ou, 'brouillon mené');

/** Où vit le brouillon du porteur `porteur` : la levée en cours s'il est le sien, sinon la création d'un siège. */
const ouMene = (get: Get, porteur: string | undefined): Menee => (porteur !== undefined && get().levee?.mene?.porteur === porteur ? 'levee' : 'creation');

/** Le brouillon `brouillon` écrit au brouillon mené `ou`. */
function ecrire(get: Get, set: Set, ou: Menee, brouillon: CreatorDraft): void {
  if (ou === 'levee') set({ levee: { ...garanti(get().levee, ou, 'levée en cours'), mene: { ...menee(get, 'levee'), brouillon } } });
  else set({ creation: { ...enCours(get), brouillon } });
}

/** Le geste `geste` joué sur le brouillon mené `ou`, et l'étape qu'il ouvre à son porteur (`etapeDuGeste`), par la
 *  porte des jets, qui décide seule de sa surface (`openSequence`). */
function jouerLeGeste(get: Get, set: Set, ou: Menee, geste: GesteDuBrouillon): void {
  const { porteur } = menee(get, ou);
  const cat = get().catalogue;
  const brouillon = apresLeGeste(menee(get, ou).brouillon, geste, cat);
  ecrire(get, set, ou, brouillon);
  const ouverte = etapeDuGeste(brouillon, porteur, cat, geste);
  const etapes = ouverte?.etapes.filter((e): e is BuiltCascadeStep => !!e) ?? [];
  if (ouverte && etapes.length) openSequence(get, set, { title: t(`crea.page.${ouverte.page}`), purpose: 'test', steps: etapes });
}

/** Le porteur de la levée du brouillon `d` : un id stable dérivé de sa graine, qui ne désigne ni un combattant ni une
 *  création de siège (`porteurDuBrouillon`). */
const porteurDeLaLevee = (d: CreatorDraft): string => `levee/${d.seed}`;

/** La levée posée au slot `levee` le temps de `mener`, sur le brouillon `depart` s'il est donné, puis retirée quoi qu'il
 *  arrive : ses entrées en font une seule au journal (`tirages`), portée par la compagnie `compagnie` que la recrue
 *  rejoint. Ouverte pendant une autre, elle s'y ajoute et la laisse ouverte. #6118 ; MyEdO/game#7529 */
function sousLaLevee<T>(get: Get, set: Set, depart: CreatorDraft | null, mener: () => T, compagnie?: IdDeCompagnie): T {
  const englobante = get().levee;
  set({ levee: {
    mene: depart ? { brouillon: depart, porteur: porteurDeLaLevee(depart) } : englobante?.mene ?? null,
    entrees: englobante?.entrees ?? [],
  } });
  try {
    return mener();
  } finally {
    if (!englobante) {
      const { mene, entrees } = garanti(get().levee, 'levee', 'levée en cours');
      set({ levee: null });
      const qui = mene?.brouillon.label ? nomDe({ id: mene.porteur, label: mene.brouillon.label }) : null;
      if (entrees.length) get().ecrireAuJournal({ sorte: 'tirages', qui, entrees }, compagnie);
    }
  }
}

/** Le tirage `tirage` joué au brouillon de la levée (`jouerLeGeste`), qui exige que ses dés soient tombés d'office. */
function leverUnTirage(get: Get, set: Set, tirage: GesteDuBrouillon): CreatorDraft {
  const avant = menee(get, 'levee').brouillon;
  jouerLeGeste(get, set, 'levee', tirage);
  const apres = menee(get, 'levee').brouillon;
  garanti(apres !== avant ? true : undefined, tirage.geste, 'tirage tombé d’office');
  return apres;
}

/** La levée d'un brouillon (`MachinerieDuNoyau.leverLeBrouillon`, `leverLeTirage`) : posée au slot `levee`, menée par les
 *  défauts de la création, ou au seul tirage d'un générateur, chaque tirage joué par son geste, puis retirée ; et celle
 *  qui englobe les levées d'une même recrue (`leverUneRecrue`). #6118 ; MyEdO/game#7529 */
export function creerLaLevee(get: Get, set: Set) {
  return {
    leverLeBrouillon: (depart, jusqua) => sousLaLevee(get, set, depart, () => {
      for (;;) {
        const pas = remplirJusquAuTirage(menee(get, 'levee').brouillon, jusqua, get().catalogue);
        if ('refus' in pas) return { refus: pas.refus };
        ecrire(get, set, 'levee', pas.brouillon);
        if (!pas.tirage) return pas.brouillon;
        leverUnTirage(get, set, pas.tirage);
      }
    }),
    leverLeTirage: (depart, tirage) => sousLaLevee(get, set, depart, () => leverUnTirage(get, set, tirage)),
    leverUneRecrue: (mener, compagnie) => sousLaLevee(get, set, null, mener, compagnie),
  } satisfies Pick<MachinerieDuNoyau, 'leverLeBrouillon' | 'leverLeTirage' | 'leverUneRecrue'>;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** La rangée du Tableau des Races aléatoires que le d100 tombé atteint (`avecLeJetDEspece`). */
    tirageDEspece: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const { roll, id } = garanti(step.table?.result, step.id, 'ligne tirée');
      ecrire(get, set, ou, avecLeJetDEspece(menee(get, ou).brouillon, roll, get().catalogue));
      return { applique: [entreeDeDonnee({ category: 'especes', id }, { nature: 'especeTiree', jet: roll })] };
    },
    /** La rangée des espèces qui offrent la carrière que le dé tombé atteint (`avecLeJetDEspece`). */
    tirageDEspeceParCarriere: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      ecrire(get, set, ou, avecLeJetDEspece(menee(get, ou).brouillon, garanti(step.de?.result, step.id, 'dé tombé').total, get().catalogue));
    },
    /** 1 : aucune variante ; 2 : la variante se tire parmi les offertes (`tirageDeFacultatifs`). */
    facultatifsALaCreation: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const c = menee(get, ou);
      if (garanti(step.de?.result, step.id, 'dé tombé').total === 1) {
        ecrire(get, set, ou, withVariante(c.brouillon, null, get().catalogue));
        return;
      }
      const suivante = deDeLaCreation('tirageDeFacultatifs', c.porteur, variantesOffertes(c.brouillon, get().catalogue).length, t('crea.etape.varianteTiree'));
      return suivante ? { insert: [suivante] } : undefined;
    },
    /** La variante offerte de rang tombé, posée ; sa mutation s'ouvre s'il en porte une (`etapeDeLaMutation`). */
    tirageDeFacultatifs: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const c = menee(get, ou);
      const cat = get().catalogue;
      const pose = variantesOffertes(c.brouillon, cat)[garanti(step.de?.result, step.id, 'dé tombé').total - 1];
      const brouillon = withVariante(c.brouillon, garanti(pose && cleDuTrait(pose), step.id, 'variante tombée'), cat);
      ecrire(get, set, ou, brouillon);
      const suivante = etapeDeLaMutation(brouillon, c.porteur, cat);
      return suivante ? { insert: [suivante] } : undefined;
    },
    /** La ligne tirée (`mutationOfRow`) : sa sous-table s'insère (`mutationSubTableFor`), sinon elle est la mutation de la
     *  variante, ou de l'option de l'étape. */
    mutationDeCreation: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const c = menee(get, ou);
      const option = step.meta?.optionDeCreation?.id;
      const cat = get().catalogue;
      const { tableId, result } = garanti(step.table, step.id, 'table de la mutation');
      const rolled = garanti(result, step.id, 'ligne tirée');
      const m = mutationOfRow(rolled.id, rolled.roll, cat);
      const applique = [entreeDeDonnee({ category: 'mutations', id: m.id }, { nature: 'mutationTiree', jet: rolled.roll })];
      const sub = mutationSubTableFor(tableId, m, cat);
      if (!sub) {
        ecrire(get, set, ou, option !== undefined ? avecLaMutationDOption(c.brouillon, option, m.id)
          : { ...c.brouillon, variante: { ...garanti(c.brouillon.variante, step.id, 'variante à mutation'), mutation: m.id } });
        return { applique };
      }
      const suivante = mutationTableStep('mutationDeCreation', c.porteur, sub, undefined, cat, step.meta);
      return { applique, ...(suivante && { insert: [suivante] }) };
    },
    /** Le d100 de l'accès à l'option de l'étape (`avecLeJetDAcces`). HEPG 19 l.13 */
    accesDOption: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const { id } = garanti(step.meta?.optionDeCreation, step.id, 'option de création');
      ecrire(get, set, ou, avecLeJetDAcces(menee(get, ou).brouillon, id, garanti(step.de?.result, step.id, 'dé tombé').total));
    },
    /** La Carrière tirée de la rangée vécue de l'étape (`avecLeJetDeCarriereVecue`). HEPG 20 l.9 */
    carriereVecue: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const option = garanti(step.meta?.optionDeCreation, step.id, 'option de création');
      const { roll, id } = garanti(step.table?.result, step.id, 'ligne tirée');
      ecrire(get, set, ou, avecLeJetDeCarriereVecue(menee(get, ou).brouillon, option.id, garanti(option.rangee, step.id, 'rangée vécue'), roll, get().catalogue));
      return { applique: [entreeDeDonnee({ category: 'careers', id }, { nature: 'carriereTiree', jet: roll })] };
    },
    /** La carrière de la rangée que le dé tombé atteint (`avecLeJetDeCarriere`) ; le premier des deux de plus appelle le
     *  second. LDB 05 l.211 */
    tirageDeCarriere: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const c = menee(get, ou);
      const cat = get().catalogue;
      const { roll, id } = garanti(step.table?.result, step.id, 'ligne tirée');
      const brouillon = avecLeJetDeCarriere(c.brouillon, roll, cat);
      ecrire(get, set, ou, brouillon);
      const suivante = brouillon.careerRolls.length === 2 ? etapeDeLaCarriere(brouillon, c.porteur, cat) : undefined;
      return { applique: [entreeDeDonnee({ category: 'careers', id }, { nature: 'carriereTiree', jet: roll })], ...(suivante && { insert: [suivante] }) };
    },
    /** La carrière de la rangée de la variante que le dé tombé atteint, au jet de carrière de l'étape
     *  (`avecLeSecondLancer`). AA 10 l.5-9 */
    secondLancerDeCarriere: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const i = garanti(step.meta?.jetDeCarriere, step.id, 'jet de carrière du second lancer');
      const { roll, id } = garanti(step.table?.result, step.id, 'ligne tirée');
      ecrire(get, set, ou, avecLeSecondLancer(menee(get, ou).brouillon, i, roll, get().catalogue));
      return { applique: [entreeDeDonnee({ category: 'careers', id }, { nature: 'carriereTiree', jet: roll })] };
    },
    /** La face du d10 suivant des dix 2d10 (`avecLaFaceDeCaracteristique`). LDB 06 l.21 */
    jetDeCaracteristique: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      ecrire(get, set, ou, avecLaFaceDeCaracteristique(menee(get, ou).brouillon, garanti(step.de?.result, step.id, 'dé tombé').roll));
    },
    /** Le signe de la rangée que le d100 tombé atteint (`avecLeJetDuSigne`) ; une rangée à variantes appelle son
     *  sous-tirage. ADE II 18 l.9-36 */
    tirageDuSigne: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const c = menee(get, ou);
      const cat = get().catalogue;
      const { roll, id } = garanti(step.table?.result, step.id, 'ligne tirée');
      const applique = [entreeDeDonnee({ category: 'stars', id }, { nature: 'signeTire', jet: roll })];
      if (variantesDuSigneAuJet(roll, cat).length) return { applique, insert: [garanti(etapeDuSigne(c.porteur, cat, roll), step.id, 'sous-tirage du signe')] };
      ecrire(get, set, ou, avecLeJetDuSigne(c.brouillon, roll, undefined, cat));
      return { applique };
    },
    /** La variante de la rangée du jet de l'étape que le dé tombé atteint (`avecLeJetDuSigne`). ADE II 18 l.36 */
    sousTirageDuSigne: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const jet = garanti(step.meta?.jetDuSigne, step.id, 'jet du signe');
      const { roll, id } = garanti(step.table?.result, step.id, 'ligne tirée');
      ecrire(get, set, ou, avecLeJetDuSigne(menee(get, ou).brouillon, jet, roll, get().catalogue));
      return { applique: [entreeDeDonnee({ category: 'stars', id }, { nature: 'signeTire', jet: roll })] };
    },
    /** La rangée imprimée que le d100 tombé atteint, posée à l'ascendant ou à la demeure céleste de l'étape
     *  (`avecLeJetDeLAstre`). ADE II 20 l.90, l.108 */
    tirageDeLAstrologie: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const { roll, id } = garanti(step.table?.result, step.id, 'ligne tirée');
      const demeure = step.meta?.demeure;
      ecrire(get, set, ou, avecLeJetDeLAstre(menee(get, ou).brouillon, demeure ? { demeure } : 'ascendant', roll, get().catalogue));
      return { applique: [entreeDeDonnee({ category: 'stars', id }, { nature: 'astreTire', jet: roll, ...(demeure && { demeure }) })] };
    },
    /** Le Talent d'espèce de la rangée que le jet tombé atteint (`avecLeJetDuTalent`) ; un doublon dont la procédure impose
     *  la relance appelle le rang suivant. LDB 06 l.168 ; CRB 006 l.29 */
    tirageDeTalent: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const c = menee(get, ou);
      const cat = get().catalogue;
      const adresse = garanti(step.meta?.tirageDeTalent, step.id, 'tirage du Talent');
      const { tableId, result } = garanti(step.table, step.id, 'table du Talent');
      const { roll } = garanti(result, step.id, 'ligne tirée');
      const { id, spec } = findTableEntry(tableDeTalents({ id: tableId }, cat).entries, roll);
      const brouillon = avecLeJetDuTalent(c.brouillon, adresse, roll);
      ecrire(get, set, ou, brouillon);
      const relance = tiragesDeTalentAFaire(brouillon, cat).find((x) => x.adresse === adresse);
      const suivante = relance && etapeDuTalent(c.porteur, cat, relance);
      return { applique: [entreeDeDonnee({ category: 'talents', id }, { nature: 'talentTire', jet: roll, ...(spec && { spec }) })], ...(suivante && { insert: [suivante] }) };
    },
    /** La spécialisation libre de rang tombé, au Talent de l'étape (`avecLaSpecialisation`). LDB 10 l.17 */
    specialisationDeTalent: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const { brouillon } = menee(get, ou);
      const cat = get().catalogue;
      const cible = garanti(step.meta?.specialisationDe, step.id, 'Talent à spécialiser');
      const spec = specialisationsLibres(brouillon, cible, cat)[garanti(step.de?.result, step.id, 'dé tombé').total - 1];
      ecrire(get, set, ou, avecLaSpecialisation(brouillon, cible, garanti(spec, step.id, 'spécialisation tombée'), cat));
    },
    /** La face du d10 suivant de la bourse (`facesDeLaBourse`). LDB 06 l.258-264 */
    jetDeBourse: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const { brouillon } = menee(get, ou);
      ecrire(get, set, ou, { ...brouillon, facesDeLaBourse: [...brouillon.facesDeLaBourse, garanti(step.de?.result, step.id, 'dé tombé').roll] });
    },
    /** Le total naturel des dés de la dotation de l'étape, sous son adresse (`jetsDesDotations`). LDB 06 l.236 */
    jetDeDotation: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const { brouillon } = menee(get, ou);
      const adresse = garanti(step.meta?.jetDeDotation, step.id, 'dotation à dés');
      ecrire(get, set, ou, { ...brouillon, jetsDesDotations: { ...brouillon.jetsDesDotations, [adresse]: garanti(step.de?.result, step.id, 'dé tombé').roll } });
    },
    /** Le total naturel du dé du plan de carrière de l'étape, sous sa clé (`desDuPlan`). #7589 */
    jetDuPlan: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const { brouillon } = menee(get, ou);
      const cle = garanti(step.meta?.jetDuPlan, step.id, 'jet du plan');
      const { porteur, faces } = garanti(brouillon.desDuPlan, step.id, 'dés du plan');
      ecrire(get, set, ou, { ...brouillon, desDuPlan: { porteur, faces: { ...faces, [cle]: garanti(step.de?.result, step.id, 'dé tombé').roll } } });
    },
    /** Le rang tombé dans le réservoir suivant du nom (`avecLesRangsDuNom`). LDB 06 l.305-317 */
    jetDuNom: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const { brouillon } = menee(get, ou);
      const { race, rangs } = garanti(brouillon.jetsDuNom, step.id, 'nom à tirer');
      ecrire(get, set, ou, avecLesRangsDuNom(brouillon, race, [...rangs, garanti(step.de?.result, step.id, 'dé tombé').roll], get().catalogue));
    },
    /** Le total naturel des dés du trait de l'étape (`avecLeJetDuPhysique`) ; le dé en plus qu'il appelle s'insère
     *  (`desDuTrait`). LDB 06 l.385-452 */
    jetDuPhysique: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const { brouillon: avant, porteur } = menee(get, ou);
      const cat = get().catalogue;
      const trait = garanti(step.meta?.traitDuPhysique, step.id, 'trait du physique');
      const apres = avecLeJetDuPhysique(avant, trait, garanti(step.de?.result, step.id, 'dé tombé').roll, cat);
      ecrire(get, set, ou, apres);
      const connues = new Set(etapesDuPhysique(avant, porteur, cat).map((e) => e?.id));
      const appelees = etapesDuPhysique(apres, porteur, cat).filter((e): e is BuiltCascadeStep => !!e && !connues.has(e.id));
      return appelees.length ? { insert: appelees } : undefined;
    },
    /** La prédiction de la rangée que le jet tombé atteint (`jetDeLaDestinee`). LDB 10 l.313 ; CRB 021 l.203 */
    tirageDeLaDestinee: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const { brouillon, porteur } = menee(get, ou);
      const { roll, id } = garanti(step.table?.result, step.id, 'ligne tirée');
      ecrire(get, set, ou, { ...brouillon, jetDeLaDestinee: roll });
      return { applique: [entreeDeDonnee({ category: 'effectTableRows', id }, { nature: 'destinee', nom: nomDe({ id: porteur, label: brouillon.label }) })] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDesRaces, tablesDesCarrieres, tablesDesSignes, tablesDesTalents],
} satisfies FragmentDeTables;
