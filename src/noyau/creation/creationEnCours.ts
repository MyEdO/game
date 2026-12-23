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
  avecLeJetDEspece,
  avecLeSecondLancer,
  avecLaFaceDeCaracteristique,
  avecLeJetDuSigne,
  avecLeJetDeLAstre,
  draftSpecies,
  especesOffertes,
  rangeesDuTirageDEspece,
  tirageEntier,
  varianteDuJet,
  variantesOffertes,
  withEtatCivil,
  withVariante,
  type CreatorDraft,
} from './brouillon';
import { remplirJusquAuTirage } from './defauts';
import { apresLeGeste, brouillonDeLaPartie, gestesOfferts, porteurDuBrouillon, type GesteDuBrouillon } from './vueDeLaCreation';
import {
  intentionDEngagement,
  refusDeLEdition,
  refusDEngagement,
  refusDeLEntreeDeLEngagement,
  type EntreeAJuger,
  type EntreeDeLEngagement,
} from './engagement';
import type { Jeu } from '../etat';
import type { IdDeCompagnie } from '../designations';
import { compagnieParId } from '../compagnies';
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
import { dieStep, openSequence, tableStep } from '../rollSeam';
import type { TableStepDef } from '../cascade';
import type { BuiltCascadeStep } from '../stepBrand';
import { mutationTableStep } from '../corruptionFlow';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { deDuSousTirageDesSignes, tableDesRacesAleatoires } from '../../data/schemas/catalogue/creation';
import { portionDeLaColonne, tableDeCarrieres } from '../../data/schemas/catalogue/carrieresAleatoires';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../../data/schemas/dataLabel';
import { deDeLaTableTiree, findTableEntry } from '../../engine/tables';
import { entreeDeDonnee, type RaisonDuRefus } from '../../engine/journal';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { mutationOfRow, mutationSubTableFor } from '../../data/schemas/catalogue/mutations';
import { cleDuTrait } from '../../engine/statEntry';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { CHAR_KEYS, CHAR_LABELS } from '../../engine/types';
import { rangeeDuSigneAuJet, variantesDuSigneAuJet } from '../../engine/creation';
import type { PlayerText } from '../../i18n/playerText';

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

/** Le refus d'ouvrir une création à engager par `entree` : une autre est en cours, nommée par le siège de son porteur ;
 *  sinon le refus de l'entrée (`refusDeLEntreeDeLEngagement`) ; `null` si elle s'ouvre. */
export const refusDOuvrirLaCreation = (s: Pick<Jeu, 'creation'> & Parameters<typeof refusDeLEntreeDeLEngagement>[0], entree: EntreeAJuger): RaisonDuRefus | null =>
  (s.creation ? { motif: 'creationDejaOuverte', siege: nomDuSiege(s.net, siegeDe(s, s.creation.porteur)) } : refusDeLEntreeDeLEngagement(s, entree));

/** La création en cours que tient le siège qui décide (`decidingSeat`) ; `null` sans création, ou celle d'un autre siège. */
export const creationDuSiege = (s: Pick<Jeu, 'creation' | 'battle' | 'net' | 'participantLocal' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>): CreationEnCours | null =>
  (s.creation && siegeDe(s, s.creation.porteur) === decidingSeat(s) ? s.creation : null);

/** Le brouillon `d` à destination de la compagnie `compagnie` (`null` : hors du groupe) : sa faction est celle de la
 *  compagnie (`CreatorDraft.faction`). MyEdO/game#5215 */
function versLaCompagnie(s: Pick<Jeu, 'compagnies'>, d: CreatorDraft, compagnie: IdDeCompagnie | null): CreatorDraft {
  const { faction: _faction, ...sans } = d;
  const faction = compagnie === null ? undefined : compagnieParId(s, compagnie)?.faction;
  return faction === undefined ? sans : { ...sans, faction };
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

/** L'ouverture de la création en cours sur le prochain brouillon de la partie, ou sur une copie de `brouillon` au porteur de ce
 *  prochain, à engager par `entree`, à destination de sa compagnie (`versLaCompagnie`), au siège qui décide (`decidingSeat`) ; refusée et dite quand une autre est en cours,
 *  que l'entrée se refuse (`refusDOuvrirLaCreation`) ou l'édition de `brouillon` (`refusDeLEdition`). */
export function creerActionsDeLaCreation(get: Get, set: Set) {
  return {
    ouvrirLaCreation: (entree, brouillon) => {
      const refus = refusDOuvrirLaCreation(get(), entree) ?? (brouillon ? refusDeLEdition(brouillon.procedure, get().catalogue) : null);
      if (refus) {
        refuserGeste(get, set, refus);
        return;
      }
      const tire = get().tirerUnBrouillon();
      const compagnie = 'horsGroupe' in entree ? null : 'compagnie' in entree ? entree.compagnie : get().compagnieDuGroupe;
      const destine = versLaCompagnie(get(), brouillon ? structuredClone(brouillon) : tire.brouillon, compagnie);
      poserLaCreation(get, set, { creation: { ...tire, brouillon: destine, entree }, siege: decidingSeat(get()) });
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
 *  tirée parmi les offertes (1dN), la mutation de sa variante sur son Tableau ; la carrière sur le Tableau des Classes
 *  et Carrières aléatoires, le second lancer sur la table de sa variante ; chaque d10 des Caractéristiques ; le signe
 *  astral sur le Tableau des Signes astrologiques et le sous-tirage de sa rangée à variantes, l'ascendant et chaque
 *  demeure céleste sur le même Tableau. LDB 04 l.91 ; CRB 006 l.5-17 ; LDB 76 l.45 ; LDB 85 l.245 ; LDB 05 l.208-212,
 *  l.337 ; AA 02 l.109-113 ; ADE II 03 l.36-63, l.496, l.514 ; #6048 */
export const GENRES_D_ETAPE = [
  'tirageDEspece',
  'tirageDEspeceParCarriere',
  'facultatifsALaCreation',
  'tirageDeFacultatifs',
  'mutationDeCreation',
  'tirageDeCarriere',
  'secondLancerDeCarriere',
  'jetDeCaracteristique',
  'tirageDuSigne',
  'sousTirageDuSigne',
  'tirageDeLAstrologie',
] as const;
type GenreDeLaCreation = (typeof GENRES_D_ETAPE)[number];

/** Les d10 des dix 2d10 du brouillon `d`, deux par Caractéristique dans l'ordre de `CHAR_KEYS`, au rang de sa relance.
 *  LDB 05 l.337, l.341 */
const etapesDesCaracteristiques = (d: CreatorDraft, porteur: string): (BuiltCascadeStep | undefined)[] =>
  CHAR_KEYS.flatMap((k) => [k, k]).map((k, i) => dieStep({
    id: `jetDeCaracteristique-${porteur}-${d.charRerolls}-${i}`, kind: 'jetDeCaracteristique', actorId: porteur, spec: { n: 1, sides: 10 },
    label: t('crea.etape.caracteristique', { carac: CHAR_LABELS[k], rang: (i % 2) + 1 }),
  }));

/** Le dé de genre `kind` à `faces` faces du porteur du brouillon `porteur`. */
const deDeLaCreation = (kind: GenreDeLaCreation, porteur: string, faces: number, label: PlayerText): BuiltCascadeStep | undefined =>
  dieStep({ id: `${kind}-${porteur}`, kind, label, actorId: porteur, spec: { n: 1, sides: faces } });

/** Les Tableaux des Races aléatoires (`especesAleatoires`), un par table imprimée : la ligne tirée est l'espèce
 *  nominale de sa race. LDB 04 l.93-101 ; NADJ 14 l.66-75 ; ADE II 02 l.112-121 */
const tablesDesRaces = memoParIdentite((cat: Catalogue) => new Map(collectionDuCatalogue('especesAleatoires', cat).map((doc): [string, TableStepDef] => [doc.id, {
  label: dataLabel(doc.label),
  die: deDeLaTableTiree(doc),
  rows: doc.entries,
  lines: (de) => [dataLabel(garanti(entreeDe('species', findTableEntry(doc.entries, de).id, cat), doc.id, 'espèce du Tableau des Races aléatoires').label)],
  entryCategory: 'especes',
}])));

/** Le Tableau des Classes et Carrières aléatoires, une table par colonne, et par colonne avec sa portion
 *  (`tableDeCarrieres`), et la table de chaque variante : la ligne tirée est la carrière. LDB 05 l.214-299 ; MDG 09 l.9 ;
 *  AA 02 l.109-128 ; VDM 03 l.17-31 */
const tablesDesCarrieres = memoParIdentite((cat: Catalogue) => new Map(collectionDuCatalogue('carrieresAleatoires', cat).map((doc): [string, TableStepDef] => {
  const { die, entries } = doc.kind === 'variante'
    ? { die: deDeLaTableTiree(doc), entries: doc.entries }
    : tableDeCarrieres(doc.kind === 'portion' ? garanti(doc.colonne, doc.id, 'colonne de la portion') : doc.id, doc.kind === 'portion', cat);
  return [doc.id, {
    label: dataLabel(doc.label),
    die,
    rows: entries,
    lines: (de) => [dataLabel(garanti(entreeDe('careers', findTableEntry(entries, de).id, cat), doc.id, 'carrière du Tableau des Classes et Carrières aléatoires').label)],
    entryCategory: 'careers',
  }];
})));

/** L'étape du jet de carrière de `d` sur la table de sa colonne, avec les Côtiers s'il les a pris (`coastalSwap`) ;
 *  aucune sans espèce. LDB 05 l.210-212 ; MDG 09 l.9 */
function etapeDeLaCarriere(d: CreatorDraft, porteur: string, cat: Catalogue): BuiltCascadeStep | undefined {
  const sp = draftSpecies(d, cat);
  if (!sp) return undefined;
  const table = (d.coastalSwap && portionDeLaColonne(sp.refCareer, cat)?.id) || sp.refCareer;
  return tableStep({
    id: `tirageDeCarriere-${porteur}-${d.careerRolls.length}`, kind: 'tirageDeCarriere', label: t('crea.etape.carriere'), actorId: porteur,
    table: { tableId: table }, stake: stakeRef('flux', 'carriere-aleatoire', undefined, cat),
  });
}

/** L'étape du second lancer du jet de carrière `i` de `d`, sur la table de sa variante (`varianteDuJet`) ; aucune
 *  sans variante à tirer. AA 02 l.109-113 ; VDM 03 l.17-19 */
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
 *  variantes ; aucune pour un catalogue sans signes. ADE II 03 l.42-63 */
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
 *  rangée à variantes, sur la table de son sous-tirage. ADE II 03 l.36, l.63 */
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
 *  astrologiques. ADE II 03 l.496, l.514 */
function etapeDeLAstrologie(porteur: string, cat: Catalogue, demeure?: { id: string; label: string }): BuiltCascadeStep | undefined {
  return tableStep({
    id: `tirageDeLAstrologie-${porteur}-${demeure?.id ?? 'ascendant'}`, kind: 'tirageDeLAstrologie', actorId: porteur,
    ...(demeure && { meta: { demeure: demeure.id } }),
    label: demeure ? dataLabel(demeure.label) : t('crea.etape.ascendant'),
    table: { tableId: cat['stars.json'].id }, stake: stakeRef('flux', 'astrologie', undefined, cat),
  });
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
  const table = tableDesRacesAleatoires(new Set(especesOffertes(d, cat).map((s) => s.refChar)), cat);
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

/** L'étape qu'un geste du brouillon ouvre au porteur, sur le brouillon qu'il laisse et avec ses arguments, et la page
 *  qui titre sa séquence : le tirage de l'espèce, celui de la variante, la mutation d'une variante choisie, le jet de
 *  carrière et son second lancer, les d10 des Caractéristiques, le signe astral, l'ascendant et les demeures célestes. */
function etapeDuGeste(
  d: CreatorDraft, porteur: string, cat: Catalogue, g: GesteDuBrouillon,
): { page: 'species' | 'variante' | 'career' | 'chars' | 'star'; etapes: readonly (BuiltCascadeStep | undefined)[] } | undefined {
  switch (g.geste) {
    case 'tirerLEspece': return { page: 'species', etapes: [etapeDeLEspece(d, porteur, cat)] };
    case 'tirerUneVariante': return { page: 'variante', etapes: [deDeLaCreation('facultatifsALaCreation', porteur, 2, t('crea.etape.varianteOuAucune'))] };
    case 'variante': return { page: 'variante', etapes: [etapeDeLaMutation(d, porteur, cat)] };
    case 'tirerLaCarriere': return { page: 'career', etapes: [etapeDeLaCarriere(d, porteur, cat)] };
    case 'tirerLaVariante': return { page: 'career', etapes: [etapeDuSecondLancer(d, porteur, cat, g.args[0])] };
    case 'tirerLesCaracteristiques':
    case 'relancerLesCaracteristiques': return { page: 'chars', etapes: etapesDesCaracteristiques(d, porteur) };
    case 'tirerLeSigne': return { page: 'star', etapes: [etapeDuSigne(porteur, cat)] };
    case 'tirerLAstrologie': return {
      page: 'star',
      etapes: [etapeDeLAstrologie(porteur, cat), ...collectionDuCatalogue('celestialHouses', cat).map((h) => etapeDeLAstrologie(porteur, cat, h))],
    };
    default: return undefined;
  }
}

/** Où vit un brouillon mené : la création d'un siège, ou la levée d'un générateur. */
type Menee = 'creation' | 'levee';

/** Le brouillon mené `ou` et son porteur. */
const menee = (get: Get, ou: Menee): BrouillonTire => garanti(get()[ou], ou, 'brouillon mené');

/** Où vit le brouillon du porteur `porteur` : la levée en cours s'il est le sien, sinon la création d'un siège. */
const ouMene = (get: Get, porteur: string | undefined): Menee => (porteur !== undefined && get().levee?.porteur === porteur ? 'levee' : 'creation');

/** Le brouillon `brouillon` écrit au brouillon mené `ou`. */
function ecrire(get: Get, set: Set, ou: Menee, brouillon: CreatorDraft): void {
  if (ou === 'levee') set({ levee: { ...menee(get, 'levee'), brouillon } });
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

/** Le brouillon `depart` posé au slot `levee` le temps de `mener`, puis retiré quoi qu'il arrive. #6118 */
function sousLaLevee<T>(set: Set, depart: CreatorDraft, mener: () => T): T {
  set({ levee: { brouillon: depart, porteur: porteurDeLaLevee(depart) } });
  try {
    return mener();
  } finally {
    set({ levee: null });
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
 *  défauts de la création, ou au seul tirage d'un générateur, chaque tirage joué par son geste, puis retirée. #6118 */
export function creerLaLevee(get: Get, set: Set) {
  return {
    leverLeBrouillon: (depart, jusqua) => sousLaLevee(set, depart, () => {
      for (;;) {
        const pas = remplirJusquAuTirage(menee(get, 'levee').brouillon, jusqua, get().catalogue);
        if ('refus' in pas) return { refus: pas.refus };
        ecrire(get, set, 'levee', pas.brouillon);
        if (!pas.tirage) return pas.brouillon;
        leverUnTirage(get, set, pas.tirage);
      }
    }),
    leverLeTirage: (depart, tirage) => sousLaLevee(set, depart, () => leverUnTirage(get, set, tirage)),
  } satisfies Pick<MachinerieDuNoyau, 'leverLeBrouillon' | 'leverLeTirage'>;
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
     *  variante. */
    mutationDeCreation: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const c = menee(get, ou);
      const v = garanti(c.brouillon.variante, step.id, 'variante à mutation');
      const cat = get().catalogue;
      const { tableId, result } = garanti(step.table, step.id, 'table de la mutation');
      const rolled = garanti(result, step.id, 'ligne tirée');
      const m = mutationOfRow(rolled.id, rolled.roll, cat);
      const sub = mutationSubTableFor(tableId, m, cat);
      if (!sub) {
        ecrire(get, set, ou, { ...c.brouillon, variante: { ...v, mutation: m.id } });
        return;
      }
      const suivante = mutationTableStep('mutationDeCreation', c.porteur, sub, undefined, cat);
      return suivante ? { insert: [suivante] } : undefined;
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
     *  (`avecLeSecondLancer`). AA 02 l.109-113 */
    secondLancerDeCarriere: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const i = garanti(step.meta?.jetDeCarriere, step.id, 'jet de carrière du second lancer');
      const { roll, id } = garanti(step.table?.result, step.id, 'ligne tirée');
      ecrire(get, set, ou, avecLeSecondLancer(menee(get, ou).brouillon, i, roll, get().catalogue));
      return { applique: [entreeDeDonnee({ category: 'careers', id }, { nature: 'carriereTiree', jet: roll })] };
    },
    /** La face du d10 suivant des dix 2d10 (`avecLaFaceDeCaracteristique`). LDB 05 l.337 */
    jetDeCaracteristique: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      ecrire(get, set, ou, avecLaFaceDeCaracteristique(menee(get, ou).brouillon, garanti(step.de?.result, step.id, 'dé tombé').roll));
    },
    /** Le signe de la rangée que le d100 tombé atteint (`avecLeJetDuSigne`) ; une rangée à variantes appelle son
     *  sous-tirage. ADE II 03 l.36-63 */
    tirageDuSigne: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const c = menee(get, ou);
      const cat = get().catalogue;
      const { roll } = garanti(step.table?.result, step.id, 'ligne tirée');
      if (variantesDuSigneAuJet(roll, cat).length) return { insert: [garanti(etapeDuSigne(c.porteur, cat, roll), step.id, 'sous-tirage du signe')] };
      ecrire(get, set, ou, avecLeJetDuSigne(c.brouillon, roll, undefined, cat));
    },
    /** La variante de la rangée du jet de l'étape que le dé tombé atteint (`avecLeJetDuSigne`). ADE II 03 l.63 */
    sousTirageDuSigne: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const jet = garanti(step.meta?.jetDuSigne, step.id, 'jet du signe');
      const { roll } = garanti(step.table?.result, step.id, 'ligne tirée');
      ecrire(get, set, ou, avecLeJetDuSigne(menee(get, ou).brouillon, jet, roll, get().catalogue));
    },
    /** La rangée imprimée que le d100 tombé atteint, posée à l'ascendant ou à la demeure céleste de l'étape
     *  (`avecLeJetDeLAstre`). ADE II 03 l.496, l.514 */
    tirageDeLAstrologie: (get, set, step) => {
      const ou = ouMene(get, step.actorId);
      const { roll } = garanti(step.table?.result, step.id, 'ligne tirée');
      const demeure = step.meta?.demeure;
      ecrire(get, set, ou, avecLeJetDeLAstre(menee(get, ou).brouillon, demeure ? { demeure } : 'ascendant', roll, get().catalogue));
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDesRaces, tablesDesCarrieres, tablesDesSignes],
} satisfies FragmentDeTables;
