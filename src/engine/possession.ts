/**
 * SOCLE POSSESSIONS — moteur PUR (#614).
 *
 * « Un héros, un mercenaire, une mule : le MÊME portage » — une Possession PORTE des `ItemInstance[]`
 * avec exactement les sémantiques du héros (equipped/inside/contenants). Tronc commun minimal + union
 * discriminée par `nature` (§4.1 « pas de God-object » — arbitrage user 2026-07-19).
 */
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { chargementDuVehicule } from './coque';
import { contenanceDuNavire, fichePossedee } from './navalTraits';
import type {
  Characteristics,
  Combatant,
  ItemInstance,
  QualityInstance,
  ShipPoste,
  NavalTraitRef,
} from './types';
import type { FacesDeNaissance } from './dice';
import type { CargoLot } from './cargo';
import { cargoTotalEnc } from './cargo';
import { nomDuCorps } from './nom';
import { itemLabel } from './items/don';
import { itemsEncumbrance } from './items/charge';
import { mountProfileForCreature } from './profilsDeMonture';
import type { MountInjury } from './mountTravel';
import { interditsDesSequelles } from './travelTables';
import type { CorpsDuNavire } from './corpsDuNavire';
import type { JaugesPortees } from './jauges';
import { surpoidsDesPieces } from './piecesDuBord';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { tableTotale } from '../lib/tableTotale';
import { sizeShipboardEnc, type SizeCategory } from './size';
import type { TraitsDesignes } from './statEntry';
import { traitCapability } from './traits/dispatch';
import { contributionPsy, sansLeTraitPsy } from './grantedTraits';
import type { PsychTrait } from './psychology';
import type { RaisonDuRefus } from './raisonsDuRefus';
import { entreeDe, libelleDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { estDotationDObjet } from '../data/schemas/catalogue/objets';
import { tailleDuProfil } from '../data/schemas/catalogue/porteurs';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { COND } from './etatsNommes';

/** Où se trouve une possession : avec son propriétaire, à un lieu, ou embarquée. */
export type PossessionLocation =
  | { kind: 'avec-son-proprietaire' }
  | { kind: 'au-lieu'; ref: RefDeLieu }
  | { kind: 'embarquee'; hostUid: string };

/** Réf du VIVANT — la même dualité que le spawn (`spawnEnemy` ref|statblock, `noyau/monde/spawn.ts`). */
export type LivingRef = import('zod').z.infer<typeof import('../data/schemas/defs-scenes/variantesDEffet').livingRefSchema>;

/** L'Entreprise dont une possession ou un objet est le bien : la clé de nœud de son établissement (`cleDuNoeud`), et le
 *  niveau dont un aménagement l'a livré, qui l'emporte avec lui (sans lui, l'Entreprise seule). ADE3 06 l.42 ; ADE3 09 l.11, l.131 */
export interface BienDEntreprise { readonly etablissement: string; readonly niveau?: number }

/** TRONC — toute possession : une identité possédée, localisée, qui PORTE. */
interface PossessionCommon {
  uid: string; // pos-N, anti-collision par scan du registre (jamais un compteur module)
  ownerId: string; // héros propriétaire — OBLIGATOIRE à l'acquisition ; succession si mort/retiré
  label?: string; // nom d'instance (« Marguerite »), affichage pur
  location: PossessionLocation;
  items: readonly ItemInstance[]; // LE système de sac unique — equipped/inside/contenants, primitives du héros
  cargo?: CargoLot[]; // vrac (tronc CargoCarrier)
  bien?: BienDEntreprise; // ADE3 06 l.42
  destroyed?: boolean; // perdue/morte — journal, filtrée partout
}

/** L'état d'une pièce montée que garde le registre entre deux combats. MyEdO/game#7464 ; EW 17 l.32 */
export type PieceGardee = Pick<ShipPoste, 'item' | 'ammo' | 'ammoUid' | 'horsService'>;

/** CORPS — union discriminée : zéro champ étranger à sa nature. */
export type Possession = PossessionCommon &
  (
    | ({
        ref: LivingRef; // dont statblocs GÉNÉRÉS carrière+espèce (le générateur produit un CustomStatblock)
        faces?: FacesDeNaissance; // LDB 77 l.107 ; #7589
        appearanceSeed?: string;
        blessures?: number; // Blessures courantes, absentes = au maximum du profil (`projeterLaBete`) ; #4804
        corps?: CorpsDeLaBete; // #6143 ; #6536
      } & (
        | {
            nature: 'bete';
            charsRolled?: Characteristics; // née en Personnage (`naitreEnPersonnage`), ADE3 68 l.14-31
            creation?: { domaine: string; personnalite?: number }; // le Domaine qui l'a créée, et le dé de sa personnalité. VDM 82 l.47-63, l.112-179
            mountInjuries?: MountInjury[]; // chaque séquelle une fois, dans l'ordre où elle est venue. EDOC 043 l.22-39 ; MyEdO/game#7478
            forcage?: { ordre?: true; paye?: number }; // l'ordre de la forcer malgré ses séquelles, le jour du dernier prix payé. EDOC 043 l.24, l.32
            convalescente?: string; // la rangée qui la garde au lieu jusqu'à l'intermède suivant (`incidentDeBete.convalescence`), LSS 41 l.45
            sansCavalier?: true; // LDB 85 l.112, #4804
            atteleeA?: string; // uid du véhicule possédé qu'elle tire (`betesAttelees`), EDOC 044 l.50-68 ; #6875
            learnedTraits?: string[]; // dresse-* appris (LDB 23 → LDB 85)
            valeursDesTraitsAppris?: Record<string, number>; // LDB 85 l.106 ; CRB 115 l.338
            jeune?: true; // ADE3 69 l.5-13
            dompteurId?: string; // le maître qui l'a léguée, quand elle n'accepte que son dompteur (`dompteurSeul`). AA 70 l.21
            pitanceJusquAu?: number; // le premier jour que la pitance payée ne couvre plus, AA 70 l.29
            ecurieJusquAu?: number; // le premier jour que l'écurie d'une nuit sans minuit ne couvre plus, LDB 66 l.14
            harmonie?: { avec: string; jours: number }; // jours négatifs : ce qui reste de la semaine du dressage. ADE3 70 l.7
          }
        | { nature: 'serviteur' } // T3 (LDB 75 + AA 65-74, #453 prérequis)
      ))
    | {
        nature: 'vehicule';
        vehicleId: string; // vehicles.json (catalogue UNIFIÉ post T0-a)
        qualities?: QualityInstance[]; // ADE3 09 l.27, l.91 ; ADE3 10 l.19
        wounds?: { current: number; max: number };
        conditions?: Combatant['conditions']; // les États persistants de sa coque, EW 17 l.20-40
        jauges?: JaugesPortees; // sa réserve (`VehicleData.reserve`), MDG 21 l.39
        criticals?: string[]; // les Critiques de sa coque, par leur clé, comme `CampaignVessel.criticals`, SWC 05 l.63-65
        pieces?: PieceGardee[]; // ses pièces telles que la route ou le combat les a rendues, EW 17 l.32
        upgrades?: NavalTraitRef[]; // SWC 05 l.81-83 ; EW 20
        blessuresRafistolees?: number; // rendues de fortune, comme `CampaignVessel.blessuresRafistolees`, EDOC 047 l.46
        heuresDeMarche?: number; // depuis le dernier Test de son machiniste, EW 16 l.35
      }
    | ({
        // T2 (#267/#250)
        nature: 'navire';
        qualities?: QualityInstance[]; // ADE3 09 l.27, l.91 ; ADE3 10 l.19
        avariesRafistolees?: NonNullable<Combatant['conditions']>; // réparées en route, jusqu'au bout de l'expédition, Lustria 83 l.96
        prise?: true; // prise à l'ennemi, l'équipage attend sa part de sa vente. MDG 77 l.9
      } & CorpsDuNavire)
    | {
        // Engin de siège possédé, servi en poste, jamais un objet de sac (#4143). AA 10 l.230-234
        nature: 'engin';
        exemplaire: ItemInstance; // sa pièce, que le combat prend et rend (`finalizeBattle`), fiche de siege-engines.json. MyEdO/game#7464
      }
  );

/** Un navire possédé, désarmé. */
export type NavirePossede = Extract<Possession, { nature: 'navire' }>;

/** Ce qu'un navire armé garde de sa possession : son propriétaire, ce qu'on y a rangé, l'Entreprise dont il est le bien, ses Qualités, s'il fut pris à l'ennemi.
 *  MyEdO/game#7899 ; MDG 77 l.9 */
export type TitreDuNavire = Pick<NavirePossede, 'ownerId' | 'items' | 'bien' | 'qualities' | 'prise'>;

/** La possession vivante : une bête ou un serviteur, que projette sa fiche (`projeterLaBete`). Lustria 87 l.51 ; #6536 */
export type PossessionVivante = Extract<Possession, { nature: 'bete' | 'serviteur' }>;

/** La possession `p` est-elle vivante (`PossessionVivante`) ? */
export const estVivante = <P extends Pick<Possession, 'nature'>>(p: P): p is Extract<P, { nature: 'bete' | 'serviteur' }> => p.nature === 'bete' || p.nature === 'serviteur';

/** Distribution GÉNÉRIQUE (`U` = type param NU, seule forme que TS distribue réellement sur une union
 *  — `Possession extends unknown ? … : …` sans paramètre générique NE distribue PAS, cf. incident
 *  #617/#618 Lot 1 : les literals `{vehicleId}`/`{ref}` échouaient le typecheck, collapsés vers
 *  l'intersection des clés communes). */
type Distribute<U> = U extends { nature: 'engin' } ? Omit<U, 'uid' | 'exemplaire'> & { trappingId: string } : Omit<U, 'uid'>;
/** `Omit` DISTRIBUTIF sur l'union discriminée `Possession` — `Omit<Possession,'uid'>` nu perdrait les
 *  champs propres à chaque `nature` (keyof d'une union = intersection des clés communes seulement).
 *  Un engin y nomme sa fiche : son exemplaire naît avec son uid (`ajouterLaPossession`).
 *  SOURCE UNIQUE (#617/#618 Lot 1) — `noyau/possessionsFlow.ts` la ré-exporte pour ses appelants. */
export type PossessionInput = Distribute<Possession>;

/** L'Encombrement que porte une bête emmenée par un Sort (op `allegeance.portage`) ; absent de toute autre. ADE3 34 l.29 */
export const encDePortage = (c: Pick<Combatant, 'activeEffects'> | undefined): number | undefined =>
  c?.activeEffects?.find((e) => e.allegeance?.portage !== undefined)?.allegeance?.portage;

/** Capacité de PORT, nulle quand une séquelle interdit la charge (EDOC 043 l.24) (Contenu bête / chargement véhicule / Contenance navire, EDOC 040-047/LDB 70/MDG 12) —
 *  `undefined` = source de capacité INEXISTANTE (statbloc custom sans profil de monture, serviteur qui
 *  ne porte que son propre sac). PUR. */
export function possessionCapacity(p: Possession, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  switch (p.nature) {
    case 'bete': {
      const portee = ('id' in p.ref ? mountProfileForCreature(p.ref.id, cat) : undefined)?.encPortee ?? encDePortage(p.corps);
      return portee && (interditsDesSequelles(p, cat).charge ? 0 : portee);
    }
    case 'serviteur':
      return undefined; // porte son sac (ItemInstance) comme un héros — pas de bât dédié (LDB 75)
    case 'vehicule':
      return chargementDuVehicule(fichePossedee(p, cat));
    case 'navire':
      return entreeDe('vehicles', p.vehicleId, cat)?.ship && contenanceDuNavire(p.vehicleId, p.upgrades, cat);
    case 'engin':
      return undefined;
  }
}

/** Cette bête peut-elle être montée ? Non détruite ni Inconsciente (LDB 16 l.113), sans séquelle d'Incident de monte DÉCLARÉE
 *  bloquante (`preventsMount` — « Boiteux » : « ni monté, ni porter ou tirer de charge »,
 *  EDOC 043 l.24 ; « Patte brisée » : « demeure immobile », l.26). Seule la nature `bete` est montable
 *  (véhicule/navire se conduisent, ne se chevauchent pas). PUR. */
export function possessionRideable(p: Possession, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (p.nature !== 'bete') return false;
  if (p.destroyed || p.corps?.conditions?.some((c) => c.id === COND.inconscient)) return false;
  return !interditsDesSequelles(p, cat).cavalier;
}

/** La Taille de la bête ou du serviteur `p` : celle de son corps de Personnage (`naitreEnPersonnage`), sinon celle de son profil. PUR. */
const tailleDeLaBete = (p: PossessionVivante, cat: Catalogue): SizeCategory => p.corps?.size ?? livingSize(p.ref, cat);

/** Les ids de Traits qui s'ajoutent aux `poses` d'une créature : ses Traits `appris`, et celui que confère chaque Trait
 *  posé ou appris (`traits.json › confereTrait`). PUR. LDB 23 l.128 ; LDB 85 l.108 ; CRB 115 l.346 ; DSLF 126 l.59 */
export function idsDesTraitsGagnes(poses: TraitsDesignes, appris: readonly string[], cat: Catalogue): string[] {
  const portes = new Set(poses.map((t) => t.id));
  const conferes = [...portes, ...appris].flatMap((id) => entreeDe('traits', id, cat)?.confereTrait?.id ?? []);
  return [...new Set([...appris, ...conferes])].filter((id) => !portes.has(id));
}

/** Les Traits Dressé parmi `ids`. LDB 85 l.100-118 ; AA 68 l.5-21 */
export const traitsDeDressage = (ids: readonly string[], catalogue: Catalogue): string[] =>
  ids.filter((id) => entreeDe('traits', id, catalogue)?.disciplineDeDressage);

/** Profil d'une bête-possession tel que le spawn le projette (`creatureToCombatant`, `statblockToCombatant`) : traits
 *  innés, appris et conférés (`idsDesTraitsGagnes`), Taille (`tailleDeLaBete`), id de la fiche du bestiaire. PUR. */
export function profilDeLaBete(p: Possession & { nature: 'bete' }, catalogue: Catalogue = catalogueDuProcessus()): { traits: TraitsDesignes; size: SizeCategory; creatureId?: string; dompteurId?: string } {
  const profil = 'id' in p.ref ? entreeDe('creatures', p.ref.id, catalogue) : p.ref.custom;
  const innes = profil?.traits ?? [];
  return {
    traits: [...innes, ...idsDesTraitsGagnes(innes, p.learnedTraits ?? [], catalogue).map((id) => ({ id }))],
    size: tailleDeLaBete(p, catalogue),
    creatureId: 'id' in p.ref ? p.ref.id : undefined,
    ...(p.dompteurId ? { dompteurId: p.dompteurId } : {}),
  };
}

/** L'apparence que le Domaine de sa création donne au familier `p` ; aucune à toute autre bête. VDM 82 l.23-30, l.112-179 */
export const apparenceDuFamilier = (p: PossessionVivante, cat: Catalogue) =>
  (p.nature === 'bete' && 'id' in p.ref ? entreeDe('domains', p.creation?.domaine, cat)?.formesDeFamilier?.find((f) => f.creature.id === idDuCatalogue(p)) : undefined);

/** La bête `p` partage-t-elle avec son propriétaire toute Exposition à la Corruption (Trait `corruptionPartagee`) ?
 *  ADE3 70 l.45 */
export const partageLaCorruption = (p: Possession & { nature: 'bete' }, cat: Catalogue): boolean =>
  !p.destroyed && traitCapability(profilDeLaBete(p, cat), 'corruptionPartagee', cat);

/** La possession `p` n'est-elle que de son propriétaire (Trait `lienAuMaitre`) : elle ne se cède pas, part avec lui et reçoit
 *  comme elle sert les auras au `maitre` ? ADE3 70 l.25, l.47 ; VDM 83 l.15 */
export const estLieeAuMaitre = (p: Possession, cat: Catalogue): p is Possession & { nature: 'bete' } =>
  p.nature === 'bete' && traitCapability(profilDeLaBete(p, cat), 'lienAuMaitre', cat);

/** La vie de la possession `p` est-elle liée à celle de son propriétaire (Trait `lienDeVie`) : la mort de l'un éprouve l'autre,
 *  et la bête survit à son maître ? ADE3 70 l.47 */
export const partageLaVie = (p: Possession, cat: Catalogue): p is Possession & { nature: 'bete' } =>
  p.nature === 'bete' && traitCapability(profilDeLaBete(p, cat), 'lienDeVie', cat);

/** La bête `p` sans les Traits appris qui la lient à la vie de son propriétaire (`lienDeVie`). ADE3 70 l.47 */
export const sansLeLienDeVie = (p: Possession & { nature: 'bete' }, cat: Catalogue): Possession =>
  ({ ...p, learnedTraits: p.learnedTraits?.filter((id) => !traitCapability({ traits: [{ id }] }, 'lienDeVie', cat)) });

/** Les champs de l'état de corps que garde une bête ou un serviteur possédé d'une rencontre à l'autre, comme le héros du groupe
 *  (`REPORT_DE_COMBATTANT`) : ses États, ses Blessures critiques et ce qu'elles posent, ses maladies et ses immunités,
 *  les gardes de sa mise hors de combat (`slainNotified`, `mortNotifiee`, #5347 ; `zeroNotifie`, #5578), sa faim (`hunger`), ses effets actifs,
 *  dont `projeterLaBete` rejoue l'état accordé (`reposerLesEffetsActifs`), sa Chance et son Destin, le soin de
 *  Blessures reçu depuis la rencontre (`soinRencontreUtilise`), sa mort (`dead`), sous sa cause (`deces`), sa Corruption, ses
 *  mutations, ses sets d'armes et la station qu'elle tient à bord (`station`).
 *  Les Blessures courantes vivent à part (`blessures`).
 *  LDB 16 ; LDB 18 l.25, l.34, l.336 ; LDB 20 l.123 ; LDB 46 l.96 ; LDB 09 l.525 ; AA 66 l.7 ; CRB 070 l.27 ;
 *  CRB 038 l.31+92 ; CRB 039 l.175 ; CRB 042 l.55 ; TOS 24 l.9 ; #6143 ; #6145 ; #6146 ; #6159 ; #6267 ; #6268 ; #6306 ; #6536 */
const CHAMPS_DU_CORPS_DE_LA_BETE = ['station', 'dead', 'deces', 'conditions', 'criticalWounds', 'critEntriesSuffered', 'critiquesEnCours', 'amputationsDues', 'traumas', 'handGates', 'diseases', 'maladiesSurvecues', 'protectionsDeMaladie', 'finsDeSymptome', 'residualDiseaseTestMod', 'slainNotified', 'mortNotifiee', 'zeroNotifie', 'hunger', 'activeEffects', 'fortune', 'fate', 'soinRencontreUtilise',
  'plaieOuverte', 'infectionsDePlaie', 'caracteristiquesPerdues', 'recuperationsEnAttente', 'blessuresDExposition', 'roundsAvantMortParCritiques', 'mortEnSuspens',
  'corruption', 'mutations', 'loadouts', 'activeLoadoutId'] as const satisfies readonly (keyof Combatant)[];

/** Les champs que garde de plus une bête née en Personnage (`naitreEnPersonnage`) : espèce, Taille, Augmentations,
 *  Compétences, Talents, carrière, PX, Résilience, sorts, armes maîtrisées, échecs d'Apprentissage, Focalisation, pénalités d'incantation et Dissipation en cours, Terreurs subies et Traits psychologiques
 *  acquis (`traitsPsyAcquis`). Une bête sans espèce de Personnage
 *  (`estNeeEnPersonnage`) n'en écrit aucun : son profil reste celui du bestiaire. ADE3 68 ; ADE3 72 ; #7465 */
const CHAMPS_DU_PERSONNAGE_DE_LA_BETE = ['species', 'size', 'progression', 'followsCharacterRules', 'charAdvances', 'skills', 'talents', 'career', 'careerLevel', 'careerHistory', 'careerSlotChoices',
  'casesDeCarriere', 'xp', 'resilience', 'resolve', 'spells', 'masteredWeapons', 'echecsDApprentissage', 'focus', 'castPenalties', 'dispel', 'terreursSubies', 'psychTraits'] as const satisfies readonly (keyof Combatant)[];

type CorpsDeLaBete = Partial<Pick<Combatant, (typeof CHAMPS_DU_CORPS_DE_LA_BETE)[number] | (typeof CHAMPS_DU_PERSONNAGE_DE_LA_BETE)[number]>>;

/** La bête `p` est-elle née en Personnage (`naitreEnPersonnage`) ; jamais un serviteur ? ADE3 68 l.5 */
export const estNeeEnPersonnage = (p: PossessionVivante): boolean => p.corps?.species !== undefined;

/** La bête `p` tient-elle son sac : née en Personnage d'une fiche dotée d'objets, elle porte et manie ce que disent ses
 *  `items` ? VDM 83 l.136-146 */
export const tientSonSac = (p: Possession, cat: Catalogue): boolean =>
  p.nature === 'bete' && estNeeEnPersonnage(p) && 'id' in p.ref && !!entreeDe('creatures', p.ref.id, cat)?.trappings.some(estDotationDObjet);

/** Les objets que la bête ou le serviteur `p` a sur lui, et qu'il prend en rencontre : tout le sac d'un serviteur, et d'une
 *  bête qui le tient (`tientSonSac`) ; sinon ceux qu'elle porte (`equipped`), que tient l'un de ses sets d'armes ou qui sont nés avec elle
 *  (`possessionDeDepart`), et le contenu de leurs contenants. Le reste de ses `items` est son chargement. #6267 ; #6536 */
export function objetsSurElle(p: PossessionVivante, cat: Catalogue): readonly ItemInstance[] {
  if (p.nature === 'serviteur' || tientSonSac(p, cat)) return p.items;
  const enSet = new Set(p.corps?.loadouts?.flatMap((lo) => [lo.main, lo.secondaire]));
  const siens = new Set(p.items.filter((i) => i.equipped || enSet.has(i.uid) || i.possessionDeDepart === p.uid).map((i) => i.uid));
  return p.items.filter((i) => siens.has(i.uid) || (i.inside !== undefined && siens.has(i.inside)));
}

const porteUneValeur = (v: unknown): boolean => v !== undefined && v !== 0 && v !== false && !(Array.isArray(v) && v.length === 0);

/** Les Traits psychologiques que `c` a acquis (Phobie, Trauma) : ceux de sa fiche hors de ce que sa projection repose, ses
 *  mutations, ses Traits (`contributionPsy`) et ses effets actifs. ADE II 31 l.5-7, ADE II 32 l.3-5, ADE II 33 l.3-7 ; LDB 21 l.93 ; ADE3 70 l.47 ; #7465 */
function traitsPsyAcquis(c: Pick<Combatant, 'traits' | 'psychTraits' | 'activeEffects'>, cat: Catalogue): PsychTrait[] {
  const reposes = [...(c.traits ?? []).flatMap((t) => contributionPsy(t, cat)), ...(c.activeEffects ?? []).flatMap((e) => e.grantedPsychTrait ?? [])];
  return reposes.reduce<PsychTrait[]>((reste, pt) => sansLeTraitPsy(reste, pt) ?? reste, (c.psychTraits ?? []).filter((x) => x.src?.kind !== 'mutation'));
}

/** La bête ou le serviteur `p` sous l'état de corps de `c`, sa projection (`projeterLaBete`) : morte, détruite et dételée (SWC 05 l.161) ; ses Blessures
 *  courantes, absentes au maximum du profil, et son corps (`CHAMPS_DU_CORPS_DE_LA_BETE`), réduit aux champs qui portent
 *  une valeur, sa Corruption et ses mutations telles quelles ; née en Personnage, ses champs de Personnage aussi
 *  (`CHAMPS_DU_PERSONNAGE_DE_LA_BETE`), tels quels ; celle que son registre dit attelée (`atteleeA`) n'écrit pas sa station ; et les objets de `c` à la place de ceux qu'elle avait sur elle
 *  (`objetsSurElle`), chacun à son rang, son chargement intact. Seul écrivain de la bête et du serviteur depuis leur projection. Rend `p` inchangée quand rien ne bouge. #4804 #6143 #6267 #6536 */
export function ecrireLeCorpsDeLaBete(p: PossessionVivante, c: Pick<Combatant, 'wounds' | 'traits' | 'items'> & CorpsDeLaBete, cat: Catalogue = catalogueDuProcessus()): PossessionVivante {
  const acquis = estNeeEnPersonnage(p) ? traitsPsyAcquis(c, cat) : [];
  const attelee = p.nature === 'bete' && p.atteleeA !== undefined; // #6875
  const porte: CorpsDeLaBete = { ...c, psychTraits: acquis.length ? acquis : undefined };
  const corps = tableTotale([
    ...CHAMPS_DU_CORPS_DE_LA_BETE.filter((k) => (k !== 'station' || !attelee) && (k === 'roundsAvantMortParCritiques' || k === 'corruption' || k === 'mutations' ? porte[k] != null : porteUneValeur(porte[k]))),
    ...(estNeeEnPersonnage(p) ? CHAMPS_DU_PERSONNAGE_DE_LA_BETE.filter((k) => porte[k] !== undefined) : []),
  ], (k) => structuredClone(porte[k])) as CorpsDeLaBete;
  const blessures = c.wounds.current < c.wounds.max ? c.wounds.current : undefined;
  const { blessures: _b, corps: _c, ...reste } = p;
  const rendus = new Map((c.items ?? []).map((i) => [i.uid, structuredClone(i)]));
  const siens = new Set(objetsSurElle(p, cat));
  const gardes = p.items.flatMap((i) => rendus.get(i.uid) ?? (siens.has(i) ? [] : [i]));
  for (const { uid } of p.items) rendus.delete(uid);
  const suivante: PossessionVivante = {
    ...reste,
    items: [...gardes, ...rendus.values()],
    ...(c.dead ? { destroyed: true } : {}),
    ...(blessures !== undefined ? { blessures } : {}),
    ...(Object.keys(corps).length ? { corps } : {}),
  };
  if (c.dead && suivante.nature === 'bete') delete suivante.atteleeA;
  return memeJsonCanonique(suivante, p) ? p : suivante;
}

/** Libellé affiché : `label` d'instance (« Marguerite ») sinon le libellé du catalogue de sa nature
 *  (doctrine id/label, AGENTS.md règle stricte). PUR. */
export function possessionLabel(p: Possession | PossessionInput, cat: Catalogue = catalogueDuProcessus()): string {
  if (p.label) return p.label;
  switch (p.nature) {
    case 'bete':
    case 'serviteur': {
      if (!('id' in p.ref)) return p.ref.custom.label;
      const creature = entreeDe('creatures', p.ref.id, cat);
      return creature ? nomDuCorps(creature) : p.ref.id;
    }
    case 'vehicule':
    case 'navire':
      return libelleDe('vehicles', p.vehicleId, cat);
    case 'engin':
      return 'exemplaire' in p ? itemLabel(p.exemplaire, cat) : libelleDe('siegeEngines', p.trappingId, cat);
  }
}

/** Les exemplaires de la possession `p` : ce qu'elle porte, et la pièce qu'est un engin. PUR. MyEdO/game#7464 */
export const exemplairesDeLaPossession = (p: Possession): readonly ItemInstance[] => (p.nature === 'engin' ? [p.exemplaire, ...p.items] : p.nature === 'vehicule' && p.pieces ? [...p.pieces.map(({ item }) => item), ...p.items] : p.items);

/** L'id de catalogue d'une possession (créature, véhicule, engin), `undefined` pour un statbloc custom. PUR. */
export function idDuCatalogue(p: Possession | PossessionInput): string | undefined {
  switch (p.nature) {
    case 'bete':
    case 'serviteur':
      return 'id' in p.ref ? p.ref.id : undefined;
    case 'vehicule':
    case 'navire':
      return p.vehicleId;
    case 'engin':
      return 'exemplaire' in p ? p.exemplaire.trappingId : p.trappingId;
  }
}

/** Taille effective d'un VIVANT (bête/serviteur) — la Taille de son profil (`tailleDuProfil`, `size`
 *  explicite d'un statbloc custom compris, comme au spawn) ; défaut Moyenne (LDB 85, standard implicite des espèces sans Trait). */
function livingSize(ref: LivingRef, cat: Catalogue): SizeCategory {
  return tailleDuProfil(('custom' in ref ? ref.custom : entreeDe('creatures', ref.id, cat)) ?? {}, cat);
}

/** Poids PROPRE d'une possession (hors items/cargo/embarquées) — véhicule/navire : `enc` du catalogue
 *  (`vehicles.json`, LDB 70/MDG 56) ; bête/serviteur : Enc qu'occupe un ÊTRE selon sa Taille à bord
 *  (`sizeShipboardEnc`, MDG 54 l.27-35) ; engin : celui de son exemplaire (AA 78 l.39-57). */
export function ownEnc(p: Possession, cat: Catalogue): number {
  switch (p.nature) {
    case 'vehicule':
    case 'navire':
      return entreeDe('vehicles', p.vehicleId, cat)?.enc ?? 0;
    case 'bete':
    case 'serviteur':
      return sizeShipboardEnc(cat)[tailleDeLaBete(p, cat)];
    case 'engin':
      return p.exemplaire.enc;
  }
}

/** Natures pouvant ACCUEILLIR une embarquée (§5 : « bête/véhicule sur navire : oui ; navire sur
 *  navire : non ») — seul un navire a la coque pour porter une AUTRE possession entière comme fret. */
const EMBARK_HOST_NATURES: ReadonlySet<Possession['nature']> = new Set(['navire']);

/** Natures pouvant ÊTRE embarquées — un navire ne se charge pas comme du fret (trop gros). */
export const EMBARK_CHILD_NATURES: ReadonlySet<Possession['nature']> = new Set(['bete', 'serviteur', 'vehicule']);

/** Une possession peut-elle embarquer sur cet hôte ? Borne de chaîne par NATURE (§5) — la capacité
 *  libre s'y ajoute dans `refusDEmbarquer`. PUR. */
export function canEmbark(child: Possession, host: Possession): boolean {
  if (child.uid === host.uid) return false;
  return EMBARK_HOST_NATURES.has(host.nature) && EMBARK_CHILD_NATURES.has(child.nature);
}

/** Enc DÉJÀ embarqué sur un hôte (Σ `possessionTotalEnc` des possessions `embarquee` sur lui) —
 *  brique de `refusDEmbarquer` et de l'affichage de la cale : SOURCE UNIQUE de ce calcul, jamais une
 *  2e sommation parallèle. PUR. */
export function embarkedEnc(hostUid: string, all: Possession[], cat: Catalogue = catalogueDuProcessus()): number {
  return all
    .filter((p) => !p.destroyed && p.location.kind === 'embarquee' && p.location.hostUid === hostUid)
    .reduce((s, p) => s + possessionTotalEnc(p, all, cat), 0);
}

/** `child` peut-elle embarquer sur `host` MAINTENANT (nature ET capacité libre, §5) ? `null` = oui, sinon la raison :
 *  nature incompatible (`canEmbark`), ou capacité libre de l'hôte dépassée (`used` = Enc embarqué AVEC l'enfant).
 *  Verdict UNIQUE du geste (`noyau/possessionsFlow.ts`) et de ses cibles. PUR. */
export function refusDEmbarquer(
  child: Possession, host: Possession, all: Possession[], cat: Catalogue = catalogueDuProcessus(),
): Extract<RaisonDuRefus, { motif: 'embarquementNature' | 'embarquementCapacite' }> | null {
  if (!canEmbark(child, host)) return { motif: 'embarquementNature', enfant: dataLabel(possessionLabel(child, cat)), hote: dataLabel(possessionLabel(host, cat)) };
  const capacity = possessionCapacity(host, cat);
  if (capacity == null) return null;
  const used = embarkedEnc(host.uid, all, cat) + possessionTotalEnc(child, all, cat);
  return used <= capacity ? null : { motif: 'embarquementCapacite', used, capacity };
}

/** Charge PORTÉE par une possession — items + cargaison + embarquées (Σ `possessionTotalEnc` pleine
 *  des enfants), EXCLUT son propre poids (`ownEnc`, le corps). C'est la contenance de BÂT réelle
 *  (LDB 70/EDOC 040-047/MDG 12) : ce qu'une bête/un véhicule PORTENT, jamais leur propre corps — une bête
 *  VIDE, dotée des seuls objets nés avec elle, affiche 0 (pas son poids propre, #620 Lot 2 : bug utilisateur « Cheval de trait Grande 18/20
 *  à vide » — le corps ne compte QUE quand la bête est elle-même embarquée sur un navire, cf.
 *  `embarkedEnc`/`possessionTotalEnc`, INCHANGÉS). Même garde-fou anti-cycle que `possessionTotalEnc`
 *  (les deux partagent `visited` — brique commune, pas de 3e sommation). PUR. */
export function possessionLoadEnc(p: Possession, all: Possession[], cat: Catalogue = catalogueDuProcessus()): number {
  return chargePortee(p, all, new Set(), cat);
}

/** `possessionLoadEnc`, `visited` partagé avec `encTotal` le long de la descente ; les objets nés avec une bête
 *  ou un serviteur (`possessionDeDepart`) n'y comptent que pour une bête qui tient son sac (`tientSonSac`). MDG 54 l.37 */
function chargePortee(p: Possession, all: Possession[], visited: Set<string>, cat: Catalogue): number {
  visited.add(p.uid);
  const childrenEnc = all
    .filter((c) => !c.destroyed && c.location.kind === 'embarquee' && c.location.hostUid === p.uid)
    .reduce((s, child) => s + encTotal(child, all, visited, cat), 0);
  const porteur = p.nature === 'bete' ? { id: p.uid, ...profilDeLaBete(p, cat) } : undefined;
  const charge = tientSonSac(p, cat) ? p.items : p.items.filter((i) => i.possessionDeDepart !== p.uid);
  return itemsEncumbrance(charge, cat, porteur) + cargoTotalEnc(p.cargo ?? []) + childrenEnc + (p.nature === 'navire' ? surpoidsDesPieces(p, cat) : 0);
}

/** Enc TOTAL transitif (propre + charge portée, `possessionLoadEnc`), replié dans la capacité de
 *  l'hôte pour chaque embarquée (§5 de la spec). `visited` = garde-fou ANTI-CYCLE (un registre bien
 *  formé n'en a pas — l'embarquement le valide via `canEmbark`+capacité — mais la sommation ne doit
 *  jamais boucler sur un registre corrompu) : un uid déjà visité n'est pas re-descendu, sa part n'est
 *  pas recomptée. MDG 54 l.37 · #2311 */
export function possessionTotalEnc(p: Possession, all: Possession[], cat: Catalogue = catalogueDuProcessus()): number {
  return encTotal(p, all, new Set(), cat);
}

/** `possessionTotalEnc`, `visited` partagé avec `chargePortee` le long de la descente. */
function encTotal(p: Possession, all: Possession[], visited: Set<string>, cat: Catalogue): number {
  if (visited.has(p.uid)) return 0;
  visited.add(p.uid);
  return ownEnc(p, cat) + chargePortee(p, all, visited, cat);
}
