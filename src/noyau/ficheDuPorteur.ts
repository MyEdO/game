/**
 * LA FICHE D'UN PORTEUR EN DONNÉES (#3328, #3678) — ce que la fiche d'un combattant montre en statbloc, lu de l'état :
 * son espèce et sa carrière, ses Blessures, ses Points de Destin, de Chance, de Résilience et de Détermination, ses
 * États, son Mouvement et ses Caractéristiques effectifs, ses armes à la valeur de leur Test, ses Points d'Armure
 * effectifs, ses Traits, les psychologiques en vigueur compris, ses Mutations, ses Compétences à la valeur de leur Test, ses Talents effectifs, ses sorts et
 * ses prières, leur description sous les règles actives, ses possessions, et la source du profil dont il est
 * l'instance ; l'entrée du Codex que nomme chacun de ces termes qui en désigne une (`Renvoyable`). Lecteur PUR, pour
 * tout hôte qui montre la partie.
 */
import { avecSesLocalisations, localisationsDeLaMutation } from '../engine/corruption';
import { accueilDuGroupe } from './accueil';
import type { Enfant } from '../engine/enfant';
import type { Jeu } from './etat';
import { estLeMJ } from './sieges';
import { enfantsEnVue } from './enfants';
import { defautRevele } from '../engine/defautDeRune';
import { gestesDeLaDestinee, type GestesDeLaDestinee } from './partyFlow';
import { gestesDesTirages, rangeesDeCaractere } from './tiragesDePersonnage';
import { rangeesNommees } from '../data/schemas/catalogue/effectTables';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { CONSCIENCE_PROFESSIONNELLE } from '../engine/gages';
import { maladieDeclaree } from '../engine/passifsDeMaladie';
import { documentsDe, entreeDe, libelleDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { mentionsParNature, qualitesImprimees } from '../data/schemas/catalogue/objets';
import { etatDeLaJauge, jaugesTenues, palierDeLaJauge, passifsDuPalier } from '../engine/jauges';
import { predictionDuTalent, talentDeDestinee } from '../engine/acquisitionTalents';
import { catalogueDu } from '../engine/catalogueDu';
import { sortsConnus } from '../engine/sortsDuPnj';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { porteurParId, possessionEnJeu } from './monde/combatants';
import { shipOfCrew } from './monde/shipPostes';
import { nomDuNavire } from './carriers';
import { tireLaCoque } from '../engine/shipCritical';
import { recitDeLaRangee } from './recitDeRangee';
import { nomDIndividu, pnjDeSceneHorsRencontre } from './monde/sceneNpc';
import { nomDe } from '../engine/nom';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { humanizeSommeil } from './codex/mots/noms';
import { garanti } from '../lib/garanti';
import { gardeDite } from './codex/mots/flux';
import { effetDuProdige } from './codex/effetEnClair';
import {
  entiteConnue,
  nomEnVue,
  nomObserve,
} from './visionDuGroupe';
import { cibleDeLaDotation } from '../data/schemas/catalogue/references';
import type { BrancheDeDotation } from '../data/schemas/catalogue/objets';
import { gabaritDObjet } from '../engine/items/gabarit';
import { identiteDeCiblage, libelleDePsy, libelleDeTalent, type NomDIndividu } from '../engine/psych/ciblage';
import { parsePsychTraits } from '../engine/psych/registry';
import { effectivePsychTraits, type PsychTrait } from '../engine/psychology';
import { traitsPortes } from '../engine/talentsPossedes';
import type { ChampDeReserve } from '../engine/faits';
import {
  CHAR_KEYS,
  CHAR_LABELS,
  LOCALISATIONS_DE_COUP,
  effectRef,
  locationLabel,
  type ActiveEffect,
  type CharKey,
  type Combatant,
  type Destinee,
  type HitLocation,
  type ItemInstance,
  type Weapon,
  type IssueDeDefaut,
} from '../engine/types';
import {
  caracInitiale,
  caracteristiqueAbsente,
  charModLines,
  effectiveArmourAt,
  effectiveChar,
  forceDuPorteur,
  malusDAgiliteDEncombrement,
} from '../engine/characteristics';
import { chargeSurLeMouvement, effectiveMovement, mouvementSansCharge } from '../engine/encumbrance';
import { estNavire, isVehicle } from '../engine/coque';
import { CARACTERISTIQUE_D_OBJET } from '../engine/inanimate';
import { isEngin, isInanimate } from '../engine/structures';
import { isPrayerFamily } from '../engine/combatFeatures/types';
import { effectiveSkillCharKey, skillBaseValue, testValue, testValueParts, type TestDesigne } from '../engine/skills';
import { effectiveTalents } from '../engine/talentEffects';
import { activeLoadout } from '../engine/items/lots';
import { formeResolue, type SourceDeForme } from '../engine/items/apparence';
import { isWearable } from '../engine/items/port';
import { itemLabel } from '../engine/items/don';
import { modeleSu, qualitesSues, renvoiDeLObjet, resteAApprendre } from '../engine/items/connaissance';
import { unitesDeLObjet } from '../engine/items/inventaire';
import { compteSesMunitions, libelleMunitionRequise, loadedAmmo } from '../engine/items/munitions';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { commandementsDe, culteDe, gardesDesCommandements, penitencesDe } from '../engine/magic';
import { acteRouvertLe } from '../engine/actesReconnus';
import { effetsAPenitence } from '../engine/conditions';
import { itemCapability } from '../engine/capabilities';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { isHeld, isWeaponActive, objetSourceDeLArme } from '../engine/weaponLoad';
import { attackTestOf } from '../engine/modeDeCombat';
import { profilDArme, type ProfilDArme } from '../engine/weaponStats';
import { profilDuPorteur } from '../engine/statblock';
import { qualitesDeLArmeEtDeSonObjet, raisonDuSommeil, resolveQualities, uneMagieDort } from '../engine/qualities/dispatch';
import { refKey } from '../engine/careerSlots';
import { traitLisible } from '../engine/traits/dispatch';
import type { Money } from '../engine/money';
import { bourseOf } from '../engine/bourse';
import { interetDuPret, pretDe } from '../engine/dettes';
import { livreSousSerrure, sortDesigne } from '../engine/grimoire';
import {
  charAbr,
  metierDe,
  qualityRefLabel,
  cibleEnVue,
  libelleDeLaCible,
  refLabel,
  skillInstanceLabel,
  sourceRefLabel,
  trappingRefLabel,
} from '../data/schemas/catalogue/libelles';
import type { Accord } from '../data/schemas/grammaire/valeurs/motifs';
import type { NatureDeMention } from '../data/schemas/grammaire/valeurs/monnaie';
import type { SourceRef } from '../data/schemas/grammaire/valeurs/source';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { jsonCanonique } from '../lib/jsonCanonique.mjs';
import { cibleDuCodex, type CibleDuCompendium } from './codex/registry';
import { dessinDuSortALaCouleur } from './dessinDuSort';
import { armesDuCombattant } from './equipementDessine';
import { dessinDeLArme } from './apparence/gardeRobe';
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import { enTete, t } from '../i18n';
import { attaquesDesPAReserves, type ArmeMitigee } from '../engine/armourBypass';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { matiereDObjetSchema } from '../data/schemas/grammaire/valeurs/armure';
import { dataLabel } from '../data/schemas/dataLabel';
import { cleDeLaCible } from '../engine/cibleDesignee';

/** Ce qui change une valeur de la fiche, nommé : la charge, un effet, un État. */
export interface ModificateurDeLaFiche { libelle: string; valeur: number }

/** Une Caractéristique : son abréviation, son nom, sa valeur effective (`effectiveChar`, `null` sans elle : `caracteristiqueAbsente`), son initiale, les points
 *  d'Augmentation qui s'y ajoutent (`charAdvances`), et ce qui la change (`charModLines`). LDB 07 l.45 ; CRB 045 l.15 */
export interface CaracteristiqueDeLaFiche { cle: CharKey; abrege: string; libelle: string; valeur: number | null; initiale: number; augmentations: number; modificateurs: ModificateurDeLaFiche[] }

/** Ce que la fiche nomme d'une entrée du Codex : son nom tel que le joueur le lit, et l'entrée qu'il désigne, instance
 *  comprise (`cibleDuCodex`), `null` sans entrée au Codex. */
export interface Renvoyable { libelle: string; renvoi: CibleDuCompendium | null }

/** Une Compétence : son id et sa Spécialisation (`RefDesignee`), son nom (Spécialisation comprise), la valeur de son
 *  Test (`testValue`), la Caractéristique qui la porte (`effectiveSkillCharKey`), ses Augmentations et ses `modificateurs` (`testValueParts`). */
export interface CompetenceDeLaFiche extends Renvoyable, RefDesignee { valeur: number; caracteristique: CharKey; avances: number; modificateurs: ModificateurDeLaFiche[] }

/** Un Talent effectif (`effectiveTalents`) : son id et sa Spécialisation (`RefDesignee`), son nom, son niveau, sa
 *  description sur l'entrée effective du catalogue (`composer`), `null` sans description. */
export interface TalentDeLaFiche extends Renvoyable, RefDesignee { fois: number; desc: string | null }

/** Une arme tenue, puis rangée dans un autre de ses sets (`armesDuCombattant`, MyEdO/game#5817) : son nom, la valeur du Test qui l'emploie (`attackTestOf`, à la
 *  même valeur que ses Compétences, `testValue`) et ce qu'il éprouve (`teste`, porté par `caracteristique`), les Augmentations qui y comptent (`avances`, `skillBaseValue`), les `modificateurs` qu'elle compte (`testValueParts`), son profil pour son porteur (`profilDArme`), ses Atouts et Défauts
 *  (`resolveQualities`) et son icône (`iconeDeLObjet`) ; l'arme désignée par son identité de catalogue (`trappingId`,
 *  sinon `builtinId`), l'objet qu'elle est (`uid`, `null` : une arme naturelle), et la munition qu'il lui faut et que n'a pas qui les compte (`compteSesMunitions`). */
export interface ArmeDeLaFiche extends Renvoyable { uid: string | null; valeur: number; teste: TestDesigne; caracteristique: CharKey; avances: number; modificateurs: ModificateurDeLaFiche[]; profil: ProfilDArme; qualites: Renvoyable[]; icone: string; munitionManquante: NomDeDonnee | null }

/** Les Points d'Armure effectifs d'une localisation qui en porte (`effectiveArmourAt`) : la localisation, son id et son
 *  nom à la forme du corps (`locationLabel`), ses PA contre toute attaque, et ceux qui en diffèrent contre les attaques où un effet
 *  en réserve (`attaquesDesPAReserves`). LDB 48 l.134 ; #6157 */
export interface ArmureDeLaFiche { localisation: { id: HitLocation; nom: PlayerText }; pa: number; contre: { attaque: ArmeMitigee; pa: number }[] }

/** Les PA de `a` tels que le joueur les lit : ceux contre toute attaque, puis ceux contre les attaques où ils diffèrent. */
export const paDeLaFiche = ({ pa, contre }: Pick<ArmureDeLaFiche, 'pa' | 'contre'>): string => (contre.length ? t('ecran.fiche.pa.contre', {
  pa,
  contre: contre.map(({ attaque: { type, matiere }, pa: n }) => `${n} ${t(`ecran.fiche.pa.contre.${type ?? 'arme'}`)}${matiere ? t('ecran.fiche.pa.contre.matiere', { matiere: libelleDeValeur(matiereDObjetSchema, matiere) }) : ''}`).join(', '),
}) : String(pa));

/** Une entrée nommée du profil (un Trait posé, une Mutation, un sort ou une prière connus) : son nom tel que le joueur
 *  le lit, sa description sous les règles actives, `null` sans description. */
export interface EntreeDeLaFiche extends Renvoyable { desc: string | null }

/** Une possession : l'objet qui la désigne (`uid`, le premier de celles comptées ensemble), son nom (`itemLabel`) et son
 *  accord (`accordDeLObjet`), son icône (`iconeDeLObjet`), où elle est (`etat`), combien en sont portées, l'argent qu'elle tient (`null` sans
 *  argent), le contenant où elle est rangée, son `uid` et son nom (`null` : en vrac), et l'objet du catalogue qu'elle
 *  instancie (`trappingId`). Des instances égales hors `uid` et `qty`, au même état, qui ne tiennent ni argent ni objet
 *  (`container`), se comptent ensemble. */
export interface PossessionDeLaFiche extends Renvoyable {
  uid: string;
  accord: Accord;
  icone: string;
  /** Tenue par le set actif (`enMain`, `isWeaponActive`), portée (`portee`, `equipped` de ce qui n'est pas une arme
   *  à tenir), dans un autre de ses sets (`autrePanoplie`) ; sinon un composant d'incantation (`isSpellComponent`) et
   *  le Sort qu'il favorise (`lie`, `null` : à lier), ou un grimoire (`isGrimoire`) et les Sorts qu'il contient
   *  (`sorts`, `null` : sous serrure) ; `null` : en vrac ou rangée. LDB 46 l.116 ; VDM 76 l.21-29, l.86-87 */
  etat: { sorte: 'enMain' | 'portee' | 'autrePanoplie' } | { sorte: 'composant'; lie: string | null } | { sorte: 'grimoire'; sorts: Renvoyable[] | null } | null;
  nombre: number;
  /** Ses exemplaires, chacun l'uid de son instance et les unités qu'elle compte ; le premier est `uid`. */
  exemplaires: { uid: string; unites: number }[];
  argent: Money | null;
  contenant: { uid: string; nom: string } | null;
  /** Sa magie dort (`uneMagieDort`), et ce que le groupe sait de sa `cause` : une Particularité, une rune plus ancienne ; `null` :
   *  éveillée, ou d'un objet non identifié sans cause connue. ADE II 21 l.159-172 ; DPG 33 l.37, l.43 */
  dort: { cause: string | null } | null;
  /** Ses runes naines, une entrée par exemplaire, et la minute où chacune fut gravée (`null` : plus ancienne que la partie) ;
   *  l'issue de son défaut révélé, `null` d'un défaut caché ou d'une rune qui n'en a pas ; aucune que le groupe ignore. DPG 33 l.9, l.37, l.51-60 */
  runes: (Renvoyable & { le: number | null; defaut: IssueDeDefaut | null })[];
  /** Ses autres Qualités que le groupe connaît et que sa fiche du catalogue n'imprime pas. ADE II 21 l.41 */
  qualites: Renvoyable[];
  /** Ce qui reste à en apprendre (`resteAApprendre`) : l'objet est-il `identifie`, sa `magie` est-elle sentie, quelles Particularités le
   *  groupe lui soupçonne ; `null` : plus rien. ADE II 21 l.43-52 ; LDB 10 l.334 */
  aApprendre: { identifie: boolean; magie: boolean; soupcons: Renvoyable[] } | null;
}

/** La possession `p` est équipée : tenue par le set actif ou portée. */
export const estEquipee = (p: Pick<PossessionDeLaFiche, 'etat'>): boolean => p.etat?.sorte === 'enMain' || p.etat?.sorte === 'portee';

/** L'icône de l'objet ou de l'arme `x` : celle de sa fiche, de sa forme (`formeResolue`, racine de `apparences.json`),
 *  de son Groupe (`groupeDeLArme`), à défaut `objet/divers`. Une arme que sa forme dessine (`dessinDeLArme`) la porte devant
 *  (`arme/<forme>/<icône>`) : un hôte peint la forme, ou trace l'icône. Une arme naturelle, celle du Trait qui la donne. Patron : `renduDeLArme` (`effetsDeLAppel.ts`). MyEdO/game#6587 */
export function iconeDeLObjet(x: SourceDeForme & { subType?: string; weaponGroup?: string; attackKind?: string }, cat: Catalogue): string {
  if (x.natural) return entreeDe('traits', x.attackKind, cat)?.icon ?? 'creature/griffes';
  const fiche = entreeDe('trappings', x.trappingId, cat);
  if (fiche?.icon) return fiche.icon;
  const forme = entreeDe('apparences', formeResolue(x.shape || !fiche ? x : { shape: fiche.shape }, cat), cat);
  const icone = forme?.icon ?? entreeDe('weaponGroups', groupeDeLArme(x, cat) ?? groupeDeLArme(fiche ?? {}, cat), cat)?.icon ?? 'objet/divers';
  return forme && dessinDeLArme({ id: forme.id }, {}, cat) ? `arme/${forme.id}/${icone}` : icone;
}

/** L'icône d'une entrée, par sa catégorie au Codex ; un objet, celle de sa forme (`iconeDeLObjet`) ; un Talent qui n'a pas la sienne, celle de la première Compétence qu'il aide. */
const ICONE_DE_L_ENTREE: Readonly<Record<string, (id: string, cat: Catalogue) => string | undefined>> = {
  characteristics: (id, cat) => entreeDe('characteristics', id, cat)?.icon,
  skills: (id, cat) => entreeDe('skills', id, cat)?.icon,
  talents: (id, cat) => {
    const talent = entreeDe('talents', id, cat), aidee = talent?.test?.matches?.flatMap((m) => ('skill' in m && m.skill ? [m.skill.id] : []))[0];
    return talent?.icon ?? entreeDe('skills', aidee, cat)?.icon;
  },
  spells: (id, cat) => { const sort = entreeDe('spells', id, cat); return sort && dessinDuSortALaCouleur(sort); },
  traits: (id, cat) => entreeDe('traits', id, cat)?.icon ?? 'scenario/bestiaire',
  creatures: () => 'scenario/bestiaire',
  vehicles: (id, cat) => entreeDe('vehicles', id, cat)?.icon,
  siegeEngines: (id, cat) => entreeDe('weaponGroups', groupeDeLArme(entreeDe('siegeEngines', id, cat) ?? {}, cat), cat)?.icon,
  trappings: (id, cat) => iconeDeLObjet({ trappingId: id }, cat),
};

/** L'icône de l'entrée que `renvoi` désigne, aucune d'une catégorie qui ne se dessine pas. */
export const iconeDuRenvoi = (renvoi: CibleDuCompendium | null | undefined, cat: Catalogue): string | undefined => (renvoi ? ICONE_DE_L_ENTREE[renvoi.categorie]?.(renvoi.id, cat) : undefined);

/** L'objet `id` du catalogue : sa fiche du Codex et son icône. */
export const objetEnVue = (id: string, cat: Catalogue): Renvoyable & Pick<PossessionDeLaFiche, 'icone'> =>
  ({ ...renvoyable('trappings', id, refLabel('trappings', { id }, undefined, cat), cat), icone: iconeDeLObjet(gabaritDObjet(id, undefined, undefined, cat) ?? {}, cat) });

/** Une dotation, objet ou possession, nommée à la fiche du Codex qu'elle désigne (`cibleDeLaDotation`). */
export function renvoyableDeLaDotation(ref: BrancheDeDotation, cat: Catalogue): Renvoyable {
  const { category, id } = cibleDeLaDotation(ref) ?? { category: 'trappings', id: undefined };
  return renvoyable(category, id, trappingRefLabel(ref, cat), cat);
}

/** Une dotation (`renvoyableDeLaDotation`) et son icône : d'un choix ou d'un lot, celle du premier de ses objets. */
export function dotationEnVue(ref: BrancheDeDotation, cat: Catalogue): Renvoyable & Pick<PossessionDeLaFiche, 'icone'> {
  const composee = 'pick' in ref ? ref.of[0] : 'lot' in ref ? ref.lot[0] : null;
  const cible = cibleDeLaDotation(ref);
  return { ...renvoyableDeLaDotation(ref, cat), icone: composee ? dotationEnVue(composee, cat).icone : (cible && ICONE_DE_L_ENTREE[cible.category]?.(cible.id, cat)) ?? iconeDeLObjet({}, cat) };
}

/** Les mentions d'une nature (`mentionsParNature`) : sa nature, son libellé de rubrique, et chacune, son libellé et son
 *  nombre. */
export interface MentionsDeLaFiche { nature: NatureDeMention; titre: string; mentions: { libelle: string; nombre: number }[] }

interface DestineeDeLaFiche extends GestesDeLaDestinee {
  /** Ce que sa mort laisse au personnage suivant quand elle vient comme prédit ; `null` sans son Talent. */
  succession: NonNullable<EntreeDuDataset<'talents'>['destinee']>['succession'] | null;
  prediction: { nature: Destinee['nature']; texte: string | null; ligne: Renvoyable | null } | null;
}

/** La fiche d'un porteur. */
export interface FicheDuPorteur {
  destinee?: DestineeDeLaFiche;
  /** Ses enfants nés, et ceux dont le terme court (`enfantsEnVue`). LDB 43 l.50 */
  enfants?: Enfant[];
  id: string;
  nom: PlayerText;
  espece: Renvoyable | null;
  carriere: Renvoyable | null;
  /** La rangée de sa Conscience professionnelle (`conscienceDuPorteur`), que seul le siège MJ lit. AA 74 l.186-206 */
  conscience?: Renvoyable;
  /** Le navire qu'il tire (`tireLaCoque`). TOS 24 l.9 */
  tire?: string;
  /** Ce que ses tirages de personnage montrent de lui (`rangeesDeCaractere`), et ceux qu'il peut tirer. GMB 36 l.154-209 ;
   *  GMI 01 l.38-64 */
  caractere?: { rangees: { id: string; etape: string; avec: PlayerText | null; rangee: Renvoyable; texte?: string }[]; tirages: ReturnType<typeof gestesDesTirages> };
  blessures: [courant: number, max: number];
  /** Ses réserves de Points, par le champ qu'elles écrivent, et le modèle qui les lit ; absente, une réserve qu'il n'a
   *  pas (une créature). LDB 17 ; CRB 116 l.35 */
  reserves: Pick<Combatant, 'progression' | ChampDeReserve>;
  etats: { id: string; valeur: number }[];
  /** Les gardes qu'il porte sur les commandements d'un dieu (`gardesDesCommandements`) : l'effet qui la pose, le dieu, le Test
   *  et ce que son échec coûte. LDB 41 l.76 */
  gardes: (Renvoyable & { dieu: string; detail: string })[];
  /** Ce qu'il porte jusqu'à la fin de l'aventure (`effetsDeLAventure`) : ce qui le lui a donné, la cible contre qui vaut son jeton, et combien de
   *  fois. LDB 23 l.207, l.216, l.242 ; AA 85 l.9, l.28, l.32 */
  aventure: (Renvoyable & { cible: PlayerText | null; fois: number })[];
  /** Les Marques arcaniques qu'il garde (`marquesArcaniques`), chacune et son texte. VDM 10 l.239 */
  marques: (Renvoyable & { texte: string | null })[];
  /** Les jauges qu'il tient (`jaugesTenues`), dès leur base quand elles sont réservées à des Groupes ou qu'il est une coque, une fois posées sinon ;
   *  leur palier au score, `null` sans palier, et les effets passifs qu'il lui donne (`passifsDuPalier`). */
  jauges: { id: string; libelle: string; score: number; palier: string | null; effets: readonly OpPassive[] }[];
  /** Sa bourse (`bourseOf`). */
  bourse: Money;
  /** Le prêt qu'il doit (`pretDe`), en sous de cuivre, `interet` à la prochaine échéance ; `null` : aucun. ADE3 07 l.13-29 */
  pret: { montant: number; interet: number; creancier: string; impayes: number } | null;
  mouvement: number;
  /** Son Mouvement avant sa charge et ses États (`mouvementSansCharge`), et ce que sa charge en ôte (`chargeSurLeMouvement`). */
  mouvementSansCharge: number;
  chargeSurLeMouvement: number;
  /** Ce que sa charge ôte à son Agilité (`malusDAgiliteDEncombrement`). */
  chargeSurLAgilite: number;
  caracteristiques: CaracteristiqueDeLaFiche[];
  armes: ArmeDeLaFiche[];
  /** D'une coque (`isVehicle`), ses pièces d'artillerie (`Combatant.postes`), comptées ensemble quand elles se nomment et tirent pareil. EW 17 l.32 */
  pieces?: { libelle: string; horsService: boolean; nombre: number }[];
  armure: ArmureDeLaFiche[];
  traits: EntreeDeLaFiche[];
  mutations: EntreeDeLaFiche[];
  competences: CompetenceDeLaFiche[];
  talents: TalentDeLaFiche[];
  sorts: EntreeDeLaFiche[];
  prieres: EntreeDeLaFiche[];
  /** Ses petits prodiges (`Combatant.prodiges`). ADE3 79 l.13 */
  prodiges: EntreeDeLaFiche[];
  /** Son dieu (`culteDe`), ses Points de Péché, les commandements que le jeu lui reconnaît, chacun à son prix, ses actes de
   *  pénitence, si l'un d'eux a déjà valu cette semaine, et ce que lèveront les Pénitences qu'il doit, chacun au nombre
   *  qu'il en reste ; `null` sans dieu. LDB 40 l.25-31, l.75-85, l.95 */
  foi: {
    culte: Renvoyable; peche: number; commandements: { id: string; libelle: string; peche: number }[];
    penitences: { id: string; libelle: string }[]; penitenceRouverteLe: number | null; dues: { leve: string; reste: number }[];
  } | null;
  possessions: PossessionDeLaFiche[];
  /** Ses mentions (`Combatant.mentions`), par nature. */
  mentions: MentionsDeLaFiche[];
  /** La source du profil dont le porteur est l'instance (`sourceRefLabel`), renvoyée à son livre, `null` sans profil
   *  sourcé (un héros, un statbloc d'auteur). */
  source: Renvoyable | null;
  /** Ce que le livre dit du profil dont il est l'instance (`profilDuPorteur`), en Markdown ; `null` sans texte. #2206 */
  desc: string | null;
  /** La créature du bestiaire que désigne le porteur (`porteurDeFiche.ref`), `null` sans elle (un héros, un preset,
   *  un statbloc d'auteur). */
  profil: Renvoyable | null;
}

/** La source du profil dont `c` est l'instance (`porteurDeFiche`) : la créature du bestiaire, ou celle d'un preset. */
function sourceDuProfil(c: Combatant, cat: Catalogue): SourceRef | undefined {
  const p = c.porteurDeFiche;
  if (p?.presetCreature) return p.presetCreature.source;
  return p?.ref === undefined ? undefined : entreeDe('creatures', p.ref, cat)?.source;
}

/** Ce que dit de son espèce ou de lui le profil dont `c` est l'instance (`FicheDuPorteur.desc`). */
function descriptionDuProfil(c: Combatant, cat: Catalogue): string | null {
  const profil = profilDuPorteur(c.porteurDeFiche, cat);
  return (profil && 'desc' in profil && profil.desc) || null;
}

/** Les Sorts que `c` connaît (`sortsConnus`), sous les Domaines où il les retient (`sortDesigne`), qui sont des prières (`priere`) ou n'en sont pas (`isPrayerFamily`). */
const entreesDeSorts = (c: Combatant, priere: boolean, cat: Catalogue): EntreeDeLaFiche[] =>
  sortsConnus(c, cat).flatMap((id) => {
    const sp = entreeDe('spells', id, cat);
    return sp && isPrayerFamily(sp.famille) === priere
      ? sortDesigne(c, id, cat).map((ref) => ({ libelle: refLabel('spells', ref, undefined, cat), renvoi: cibleDuCodex('spells', id, undefined, documentsDe(cat), cat), desc: sp.desc ?? null })) : [];
  });

/** Ce que lève la dernière Pénitence de l'effet `e` : le Talent qu'il suspend, les objets qu'il retient, sinon lui-même. */
const leveParLaPenitence = (e: ActiveEffect, cat: Catalogue): string =>
  e.suppressedSource?.id !== undefined ? libelleDeLaCible({ ...e.suppressedSource, id: e.suppressedSource.id }, cat)
    : e.objetsRetenus ? e.objetsRetenus.map((i) => i.label).join(', ') : e.label;

/** La foi de `c` (`FicheDuPorteur.foi`) à la minute `now`. */
export function foiDe(c: Combatant, now: number, cat: Catalogue): FicheDuPorteur['foi'] {
  const dieu = culteDe(c, cat);
  const penitences = penitencesDe(dieu, cat);
  return dieu === undefined ? null : {
    culte: renvoyable('gods', dieu, refLabel('gods', { id: dieu }, undefined, cat), cat), peche: c.sinPoints ?? 0,
    commandements: commandementsDe(dieu, cat).map((k) => ({ id: k.id, libelle: k.label, peche: k.peche })),
    penitences: penitences.map((p) => ({ id: p.id, libelle: p.label })), penitenceRouverteLe: penitences.length ? acteRouvertLe(c, penitences[0], now, cat) : null,
    dues: effetsAPenitence(c).map((e) => ({ leve: leveParLaPenitence(e, cat), reste: e.duration.scale === 'penitences' ? e.duration.left : 0 })),
  };
}

/** L'entrée `id` de la catégorie `categorie`, nommée `libelle`. */
export const renvoyable = (categorie: string, id: string | undefined, libelle: string, cat: Catalogue): Renvoyable => ({ libelle, renvoi: cibleDuCodex(categorie, id, undefined, documentsDe(cat), cat) });
/** Les séquelles et les maladies déclarées que porte `c`, chacune sous son id de puce. */
export const mauxDe = (c: Combatant, cat: Catalogue) => [
  ...(c.traumas ?? []).filter((x) => !x.cosmetic).map((x) => [`sequelle/${x.uid}`, renvoyable('traumas', x.traumaId ?? x.critiqueId, x.label, cat)] as const),
  ...(c.diseases ?? []).filter(maladieDeclaree).map((x) => [`maladie/${x.id}`, renvoyable('maladies', x.id, refLabel('maladies', { id: x.id }, undefined, cat), cat)] as const),
];

/** Le terme `libelle` d'une instance de l'entrée `id` de `categorie` (Spécialisation, Indice, niveau, page), qui la
 *  renvoie sous son nom. */
const instance = (categorie: string, id: string | undefined, libelle: string, cat: Catalogue): Renvoyable => ({ libelle, renvoi: cibleDuCodex(categorie, id, libelle, documentsDe(cat), cat) });

/** L'en-tête de la fiche : son porteur, sa carrière, ses Blessures et ses États, ce que la carte d'un héros montre. */
export type EnTeteDeFiche = Pick<FicheDuPorteur, 'id' | 'nom' | 'carriere' | 'blessures' | 'etats'>;

/** L'en-tête de la fiche du combattant `c`, lu sur lui, sous le nom `nom`. */
const enTeteDuCombattant = (c: Combatant, nom: PlayerText, cat: Catalogue): EnTeteDeFiche => ({
  id: c.id,
  nom,
  carriere: c.career ? instance('careers', c.career, metierDe(c, cat)!, cat) : null,
  blessures: [c.wounds.current, c.wounds.max],
  etats: c.conditions.map((e) => ({ id: e.id, valeur: e.value })),
});

/** Le porteur de la fiche : le combattant de la partie ou le personnage de la scène en vue hors rencontre. */
export function porteurDeLaFiche(s: Jeu & Partial<CatalogueDeLaPartie>, id: string): Combatant | undefined {
  const porteur = porteurParId(s, id);
  if (porteur) return porteur;
  const entite = s.scene?.entities.find((e) => e.id === id);
  return entite && entiteConnue(s, entite) ? pnjDeSceneHorsRencontre(s, id, accueilDuGroupe(s)) : undefined;
}

/** La prédiction `destinee` : son texte, et la rangée tirée qui la porte. */
export function predictionDeLaFiche(s: Jeu, destinee: Destinee, cat: Catalogue): NonNullable<DestineeDeLaFiche['prediction']> {
  const { nature } = destinee;
  if (nature !== 'table') return { nature, texte: destinee.texte, ligne: null };
  const rangee = rangeesNommees(cat).find((r) => r.rangee.id === destinee.rangee)?.rangee;
  return {
    nature,
    texte: recitDeLaRangee(s, destinee.rangee) ?? rangee?.desc ?? null,
    ligne: rangee ? renvoyable('effectTableRows', rangee.id, rangee.label ?? rangee.id, cat) : null,
  };
}

/** La Conscience professionnelle de l'employé `c`, sous sa règle optionnelle, pour le siège MJ de `s` (`estLeMJ`). AA 74 l.186-206 */
function conscienceDuPorteur(s: Jeu & Partial<CatalogueDeLaPartie>, c: Combatant): Renvoyable | undefined {
  const cat = catalogueDu(s);
  if (c.conscience === undefined || !estLeMJ(s) || !regle(CONSCIENCE_PROFESSIONNELLE, cat)) return undefined;
  return renvoyable('effectTableRows', c.conscience, refLabel('effectTableRows', { id: c.conscience }, undefined, cat), cat);
}

/** Le nom du navire que tire `c` (`tireLaCoque`) : celui à l'attelage duquel il est en bataille, sinon, pour une bête du groupe,
 *  le navire de campagne. TOS 24 l.9 */
function navireTire(s: Jeu & Partial<CatalogueDeLaPartie>, c: Combatant): string | undefined {
  const cat = catalogueDu(s);
  if (!tireLaCoque(c, cat)) return undefined;
  const coque = s.battle && shipOfCrew(s.battle.combatants, c.id);
  if (coque) return estNavire(coque, cat) ? nomDe(coque) : undefined;
  return s.vessel && possessionEnJeu(s, c.id) ? nomDuNavire(s.vessel, cat) : undefined;
}

/** La fiche du porteur `id`, `null` sans porteur. PUR. */
export function ficheDuPorteur(s: Jeu & Partial<CatalogueDeLaPartie>, id: string): FicheDuPorteur | null {
  const c = porteurDeLaFiche(s, id);
  if (!c) return null;
  const cat = catalogueDu(s);
  const fiche = ficheDuCombattant(c, nomDIndividu(s), cat, s.gameTime);
  const gestes = gestesDeLaDestinee(s, id);
  const prediction = c.destinee;
  const conscience = conscienceDuPorteur(s, c);
  const tire = navireTire(s, c);
  const enfants = enfantsEnVue(s, c);
  const rangees = rangeesDeCaractere(s, c).map(({ etape, cible, libelle, avec, texte }, i) => ({
    id: `${etape.id}/${i}`, etape: etape.label, avec, rangee: cible ? renvoyable(cible.category, cible.id, libelle, cat) : { libelle, renvoi: null }, ...(texte ? { texte } : {}),
  }));
  const tirages = gestesDesTirages(s, id);
  return {
    ...fiche,
    ...(enfants.length ? { enfants } : {}),
    ...(conscience ? { conscience } : {}),
    ...(tire === undefined ? {} : { tire }),
    ...(rangees.length || tirages.length ? { caractere: { rangees, tirages } } : {}),
    ...(prediction || gestes ? {
      destinee: {
        succession: talentDeDestinee(c, cat)?.succession ?? null,
        prediction: prediction ? predictionDeLaFiche(s, prediction, cat) : null,
        proposer: gestes?.proposer ?? null,
        tirer: gestes?.tirer ?? null,
        decision: gestes?.decision ?? null,
      },
    } : {}),
  };
}

/** L'en-tête de la fiche du porteur `id`, au domaine de `ficheDuPorteur` : `null` sans lui. PUR. */
export function enTeteDuPorteur(s: Jeu & Partial<CatalogueDeLaPartie>, id: string): EnTeteDeFiche | null {
  const c = porteurDeLaFiche(s, id);
  return c ? enTeteDuCombattant(c, nomEnVue(s, id) ?? nomObserve(c), catalogueDu(s)) : null;
}

/** Les runes de l'objet `it` (`PossessionDeLaFiche.runes`). */
const runesDeLObjet = (it: ItemInstance, cat: Catalogue): PossessionDeLaFiche['runes'] =>
  qualitesSues(it).filter((q) => entreeDe('qualities', q.id, cat)?.rune).map((q) => ({ ...instance('qualities', q.id, qualityRefLabel(q, cat), cat), le: q.rune?.le ?? null, defaut: defautRevele(q) ?? null }));

/** Les Qualités de l'objet `it` que dit sa ligne (`PossessionDeLaFiche.qualites`). */
function qualitesDeLObjetSu(it: ItemInstance, cat: Catalogue): Renvoyable[] {
  const fiche = entreeDe('trappings', modeleSu(it), cat);
  const imprimees = fiche && qualitesImprimees(fiche);
  return qualitesSues(it).filter((q) => !imprimees?.has(q.id) && !entreeDe('qualities', q.id, cat)?.rune).map((q) => instance('qualities', q.id, qualityRefLabel(q, cat), cat));
}

/** La fiche du Compendium qu'ouvre l'objet ou l'arme `x`, sous le nom `libelle` (`renvoiDeLObjet`). */
export const renvoyableDeLObjet = (x: Parameters<typeof renvoiDeLObjet>[0], libelle: string, cat: Catalogue): Renvoyable => {
  const vise = renvoiDeLObjet(x);
  return renvoyable(vise?.category ?? 'trappings', vise?.id, libelle, cat);
};

/** L'accord du nom que montre `it` : celui de son objet du catalogue, ou de son genre d'artefact tant que son nom est tu ; le masculin hors du
 *  catalogue. */
export const accordDeLObjet = (it: ItemInstance, cat: Catalogue): Accord =>
  (it.nomTu === undefined ? entreeDe('trappings', it.trappingId, cat) : entreeDe('artefacts', it.artefact?.id, cat))?.accord ?? 'masculin';

/** Ce qui endort l'objet `it`, si le groupe le connaît (`raisonDuSommeil`). */
const nomDuSommeil = (it: ItemInstance, cat: Catalogue): string | null => {
  const raison = raisonDuSommeil(it);
  return raison && ('id' in raison ? libelleDeLaCible(raison, cat) : humanizeSommeil(raison));
};

/** Ce qui change le Test `teste` de `c` au-delà de sa Caractéristique et de ses Augmentations. */
const modificateursDuTest = (c: Combatant, teste: TestDesigne, cat: Catalogue): ModificateurDeLaFiche[] => testValueParts(c, teste, undefined, cat).map((l) => ({ libelle: l.label, valeur: l.value }));

/** Les Qualités de l'arme `w` de `c`, celles qui dorment en son objet dites endormies. ADE II 21 l.159-172 */
function qualitesDeLaFiche(c: Combatant, w: Weapon, cat: Catalogue) {
  const agissent = new Set(resolveQualities(w, cat).map((q) => refKey(q.id, q.instance.arg)));
  return qualitesDeLArmeEtDeSonObjet(w, objetSourceDeLArme(c, w), cat).filter((q) => !q.instance.tue).map((q) => {
    const nom = qualityRefLabel(q.instance, cat);
    return instance('qualities', q.id, agissent.has(refKey(q.id, q.instance.arg)) ? nom : t('ecran.objet.qualiteEndormie', { qualite: nom }), cat);
  });
}

/** Où est chaque possession de `c` (`PossessionDeLaFiche.etat`). */
function etatsDesPossessions(c: Combatant, cat: Catalogue): (it: ItemInstance) => PossessionDeLaFiche['etat'] {
  const actif = activeLoadout(c);
  const enPanoplie = new Set((c.loadouts ?? []).filter((lo) => lo !== actif).flatMap((lo) => [lo.main, lo.secondaire]));
  return (it) => {
    const aTenir = (it.kind === 'melee' || it.kind === 'distance') && !isWearable(it, cat);
    return isWeaponActive(c, it.uid) ? { sorte: 'enMain' }
      : !aTenir && isHeld(c, it) ? { sorte: 'portee' }
        : enPanoplie.has(it.uid) ? { sorte: 'autrePanoplie' }
          : itemCapability(it, 'isSpellComponent') ? { sorte: 'composant', lie: it.sortLie === undefined ? null : libelleDe('spells', it.sortLie, cat) }
            : itemCapability(it, 'isGrimoire') ? { sorte: 'grimoire', sorts: livreSousSerrure(it, cat) ? null : (it.sortsEcrits ?? []).map((id) => renvoyable('spells', id, libelleDe('spells', id, cat), cat)) }
              : null;
  };
}

/** Les possessions de `c` avec leur état et la clé que partagent celles qui se comptent ensemble (`PossessionDeLaFiche`),
 *  `null` pour ce qui tient argent ou objet et ce dont il reste à apprendre. */
export function possessionsAvecCle(c: Combatant, cat: Catalogue): { it: ItemInstance; etat: PossessionDeLaFiche['etat']; cle: string | null }[] {
  const etatDe = etatsDesPossessions(c, cat);
  return (c.items ?? []).map((it) => {
    const etat = etatDe(it);
    return { it, etat, cle: it.money || it.container || resteAApprendre(it) ? null : `${jsonCanonique(etat)}|${jsonCanonique({ ...it, uid: undefined, qty: undefined })}` };
  });
}

/** Les Traits psychologiques en vigueur de `c` (`effectivePsychTraits`) que ni ses Traits ni ses Talents ne disent déjà. */
function psychologiesAcquises(c: Combatant, cat: Catalogue): PsychTrait[] {
  const dits = new Set((parsePsychTraits(traitsPortes(c, cat), cat).psychTraits ?? []).map((p) => identiteDeCiblage(p.type, p.cible)));
  return effectivePsychTraits(c, cat).filter((p) => !dits.has(identiteDeCiblage(p.type, p.cible)));
}

/** Les pièces d'artillerie de la coque `c`, comptées ensemble quand elles se nomment et tirent pareil. EW 17 l.32 */
function piecesDeLaCoque(c: Combatant, cat: Catalogue): NonNullable<FicheDuPorteur['pieces']> {
  const pieces = new Map<string, NonNullable<FicheDuPorteur['pieces']>[number]>();
  for (const { item, horsService = false } of c.postes ?? []) {
    const libelle = itemLabel(item, cat), cle = `${horsService}/${libelle}`;
    pieces.set(cle, { libelle, horsService, nombre: (pieces.get(cle)?.nombre ?? 0) + 1 });
  }
  return [...pieces.values()];
}

/** Les effets de `c` qui durent l'aventure, un par origine, par nom et par cible du jeton (un effet durable la dit dans son nom) ; `fois`, le nombre d'exemplaires du même effet. */
function effetsDeLAventure(c: Combatant, cat: Catalogue): FicheDuPorteur['aventure'] {
  const parOrigine = new Map<string, FicheDuPorteur['aventure'][number]>();
  const exemplaires = new Map<string, number>();
  for (const e of c.activeEffects ?? []) {
    if (e.duration.scale !== 'adventure') continue;
    const ref = effectRef(e), fiche = cibleEnVue(ref);
    const cible = e.reverseToken?.cible;
    const cle = jsonCanonique([ref, e.label, cible && cleDeLaCible(cible.designee)]);
    const exemplaire = jsonCanonique(e);
    const fois = (exemplaires.get(exemplaire) ?? 0) + 1;
    exemplaires.set(exemplaire, fois);
    const dit = parOrigine.get(cle) ?? { ...renvoyable(fiche?.category ?? 'activities', fiche?.id, e.label, cat), cible: cible ? dataLabel(cible.nom) : null, fois };
    parOrigine.set(cle, { ...dit, fois: Math.max(dit.fois, fois) });
  }
  return [...parOrigine.values()];
}

/** Les Marques arcaniques de `c`, une par rangée gardée (`rollTable.memoriser`) : son texte au livre, sinon celui que dit son op `narrative`. VDM 10 l.239 */
function marquesArcaniques(c: Combatant, cat: Catalogue): FicheDuPorteur['marques'] {
  const ids = new Set((c.activeEffects ?? []).flatMap((e) => (e.source?.kind === 'rangee' ? [e.source.id] : [])));
  return [...ids].flatMap((id) => {
    const rangee = rangeesNommees(cat).find((r) => r.rangee.id === id)?.rangee;
    if (!rangee) return [];
    const dite = rangee.ops.find((o) => o.op === 'narrative');
    return [{ ...renvoyable('effectTableRows', id, rangee.label ?? id, cat), texte: rangee.desc ?? dite?.texte ?? null }];
  });
}

/** La fiche du combattant `c`, les individus que nomment ses Traits par `nom`. PUR. */
export function ficheDuCombattant(c: Combatant, nom: NomDIndividu, cat: Catalogue = catalogueDuProcessus(), now = 0): FicheDuPorteur {
  const items = c.items ?? [], objets = trappingDuCatalogue(cat);
  const possessions: PossessionDeLaFiche[] = [];
  const empilables = new Map<string, PossessionDeLaFiche>();
  for (const { it, etat, cle } of possessionsAvecCle(c, cat)) {
    const meme = cle === null ? undefined : empilables.get(cle);
    if (meme) {
      meme.nombre += unitesDeLObjet(it);
      meme.exemplaires.push({ uid: it.uid, unites: unitesDeLObjet(it) });
      continue;
    }
    const sac = it.inside ? items.find((i) => i.uid === it.inside) : undefined;
    const possession = {
      uid: it.uid, ...renvoyableDeLObjet(it, itemLabel(it, cat), cat), accord: accordDeLObjet(it, cat),
      icone: iconeDeLObjet(it, cat), etat, nombre: unitesDeLObjet(it), exemplaires: [{ uid: it.uid, unites: unitesDeLObjet(it) }],
      argent: it.money ?? null, contenant: sac ? { uid: sac.uid, nom: itemLabel(sac, cat) } : null,
      dort: uneMagieDort(it) && (it.identified !== false || raisonDuSommeil(it)) ? { cause: nomDuSommeil(it, cat) } : null,
      runes: runesDeLObjet(it, cat),
      qualites: qualitesDeLObjetSu(it, cat),
      aApprendre: resteAApprendre(it) ? {
        identifie: it.identified !== false, magie: !!it.magicKnown,
        soupcons: (it.suspectedQualities ?? []).map((id) => renvoyable('qualities', id, refLabel('qualities', { id }, undefined, cat), cat)),
      } : null,
    };
    possessions.push(possession);
    if (cle !== null) empilables.set(cle, possession);
  }
  const force = forceDuPorteur(c, cat);
  const armes = armesDuCombattant(c, cat);
  const source = sourceDuProfil(c, cat);
  const creature = c.porteurDeFiche?.ref === undefined ? undefined : entreeDe('creatures', c.porteurDeFiche.ref, cat);
  const espece = entreeDe('species', c.species, cat);
  const pret = pretDe(c);
  return {
    ...enTeteDuCombattant(c, nomDe(c), cat),
    gardes: gardesDesCommandements(c).map(({ dieu, flow, effet }) => {
      const nom = refLabel('gods', { id: dieu }, undefined, cat);
      const ref = cibleEnVue(effectRef(effet));
      return { ...renvoyable(ref?.category ?? 'spells', ref?.id, effet.label, cat), dieu: nom, detail: enTete(gardeDite(flow, nom, cat)) };
    }),
    aventure: effetsDeLAventure(c, cat),
    marques: marquesArcaniques(c, cat),
    espece: espece ? renvoyable('especes', espece.id, espece.label, cat) : null,
    jauges: jaugesTenues(c, cat).filter((j) => j.onlyGroups || isVehicle(c) || c.jauges?.[j.id]).map((j) => {
      const { score } = etatDeLaJauge(c.jauges, j);
      const palier = palierDeLaJauge(j, score);
      return { id: j.id, libelle: j.label, score, palier: palier?.label ?? null, effets: palier ? passifsDuPalier(palier, c.details?.age) : [] };
    }),
    reserves: { progression: c.progression, fate: c.fate, fortune: c.fortune, resilience: c.resilience, resolve: c.resolve, fortuneDeBase: c.fortuneDeBase },
    bourse: bourseOf(c),
    pret: pret ? { montant: pret.montant, interet: interetDuPret(pret), creancier: pret.creancier, impayes: pret.impayes } : null,
    mouvement: effectiveMovement(c, cat),
    mouvementSansCharge: mouvementSansCharge(c, cat),
    chargeSurLeMouvement: chargeSurLeMouvement(c, cat),
    chargeSurLAgilite: malusDAgiliteDEncombrement(c, cat),
    caracteristiques: CHAR_KEYS.filter((cle) => !isInanimate(c) || cle === CARACTERISTIQUE_D_OBJET).map((cle) => {
      return { cle, abrege: charAbr(cle, cat), libelle: CHAR_LABELS[cle], valeur: caracteristiqueAbsente(c, cle, cat) ? null : effectiveChar(c, cle, cat), initiale: caracInitiale(c, cle, cat), augmentations: c.charAdvances?.[cle] ?? 0,
        // Les Traits et les Talents acquis sont déjà dans l'initiale (`caracDeProfil`).
        modificateurs: charModLines(c, cle, cat).filter((l) => l.ref?.category !== 'traits' && !(l.ref?.category === 'talents' && c.talents.some((x) => x.talentId === l.ref?.id))).map((l) => ({ libelle: l.label, valeur: l.value })) };
    }),
    armes: [...armes.tenues.map((x) => x.arme), ...armes.rangees].map((w) => { const teste = attackTestOf(c, w, w.type, { cat }); return { w, teste, caracteristique: effectiveSkillCharKey(c, teste, undefined, cat) }; }).map(({ w, teste, caracteristique }) => ({
      ...renvoyableDeLObjet({ ...w, trappingId: w.trappingId ?? w.builtinId }, w.label, cat), uid: w.uid ?? null, valeur: testValue(c, teste, undefined, cat), teste, caracteristique, avances: skillBaseValue(c, teste, cat) - effectiveChar(c, caracteristique, cat), modificateurs: modificateursDuTest(c, teste, cat), profil: profilDArme(w, force, cat),
      qualites: qualitesDeLaFiche(c, w, cat),
      icone: iconeDeLObjet(w, cat),
      munitionManquante: w.type === 'distance' && compteSesMunitions(objets, c, w, cat) && !loadedAmmo(objets, c, w, cat) ? libelleMunitionRequise(objets, w, cat) ?? null : null,
    })),
    ...(isVehicle(c) || isEngin(c) ? { pieces: piecesDeLaCoque(c, cat) } : {}),
    armure: LOCALISATIONS_DE_COUP.flatMap((l) => {
      const pa = effectiveArmourAt(c, l, cat);
      const contre = attaquesDesPAReserves(c).map((attaque) => ({ attaque, pa: effectiveArmourAt(c, l, cat, attaque) })).filter((x) => x.pa !== pa);
      return pa > 0 || contre.length ? [{ localisation: { id: l, nom: locationLabel(l, c.bodyShape) }, pa, contre }] : [];
    }),
    traits: [
      ...(c.traits ?? []).map((tp) => ({ ...instance('traits', tp.id, traitLisible(tp, nom, cat), cat), desc: entreeDe('traits', tp.id, cat)?.desc ?? null })),
      ...psychologiesAcquises(c, cat).map((p) => ({ ...instance('psychologies', p.type, libelleDePsy(p.type, p.cible, nom, cat), cat), desc: entreeDe('psychologies', p.type, cat)?.desc ?? null })),
    ],
    mutations: (c.mutations ?? []).map((m) => ({ ...renvoyable('mutations', m.id, avecSesLocalisations(m.label, localisationsDeLaMutation(m), c.bodyShape), cat), desc: m.desc ?? null })),
    competences: c.skills.map((sk) => ({
      ...instance('skills', sk.id, skillInstanceLabel(sk, cat), cat), id: sk.id, ...(sk.spec === undefined ? {} : { spec: sk.spec }), valeur: testValue(c, { skill: sk }, undefined, cat),
      caracteristique: effectiveSkillCharKey(c, { skill: sk }, undefined, cat), avances: sk.advances, modificateurs: modificateursDuTest(c, { skill: sk }, cat),
    })),
    talents: effectiveTalents(c, cat).map((tt) => ({
      ...instance('talents', tt.talentId, libelleDeTalent({ id: tt.talentId, spec: tt.spec ?? predictionDuTalent(c, tt.talentId, cat) }, nom, cat), cat),
      id: tt.talentId, ...(tt.spec === undefined ? {} : { spec: tt.spec }), fois: tt.times, desc: entreeDe('talents', tt.talentId, cat)?.desc ?? null,
    })),
    sorts: entreesDeSorts(c, false, cat),
    prieres: entreesDeSorts(c, true, cat),
    prodiges: (c.prodiges ?? []).map((id) => ({ ...renvoyable('petitsProdiges', id, refLabel('petitsProdiges', { id }, undefined, cat), cat), desc: effetDuProdige(garanti(entreeDe('petitsProdiges', id, cat), id, 'petit prodige'), cat) })),
    foi: foiDe(c, now, cat),
    possessions,
    mentions: mentionsParNature(c.mentions ?? []).map(({ nature, titre, mentions }) => ({ nature, titre, mentions: mentions.map((m) => ({ libelle: m.label, nombre: m.nombre })) })),
    source: source ? instance('books', source.book, sourceRefLabel(source, cat), cat) : null,
    desc: descriptionDuProfil(c, cat),
    profil: creature ? renvoyable('creatures', creature.id, creature.label, cat) : null,
  };
}
