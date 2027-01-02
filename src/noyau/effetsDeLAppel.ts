/**
 * LES EFFETS D'UN APPEL (#3771), que tout hôte du noyau rend tels quels : chaque coup, chaque incantation, chaque zone
 * d'effet (#3783) et chaque son que l'appel a émis sur le bus (`EVT.ANIM_ATTACK`, `EVT.ANIM_AOE`, `EVT.SFX`), son rendu
 * résolu au catalogue `rendus.json` ; les flottants d'un coup, d'une incantation et du bus (`EVT.ANIM_FLOAT`), le chemin
 * (#3822), la traînée de son allure (#5871) et les pas d'un déplacement, le gong de la victoire et les dés du joueur (#3825). Le rendu d'une arme est celui de son objet, à défaut celui de sa forme (`shape`, #5821), à défaut celui de la manœuvre de sa sorte d'attaque naturelle (`attackKind`, #5928), à défaut celui de son Groupe (`subType`) ;
 * celui d'un sort, celui du Domaine où il est lancé ; une Prière a le sien ; une incantation ratée, le rendu commun de l'échec, teint
 * du sort, sur son seul lanceur (#5929) ; celui d'une manœuvre de zone, le sien, celui d'un Souffle
 * celui de son Type ; celui de l'allure d'un déplacement, le rendu de son action (`actions.json › rendu`). L'hôte ne décide rien : il dessine la phase et
 * joue le son qu'il reçoit. Aucune conséquence de règle.
 */
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { porteLeMarqueur } from '../data/schemas/catalogue/marqueurs';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { Projectile, VisuelDEffet, VisuelDeTrainee } from '../data/schemas/defs/scene/rendus';
import type { ActionId } from '../data/index';
import { sonDEffet, type SonDEffet } from '../data/schemas/sons/registre';
import type { TrappingData } from '../data/schemas/trappings.types';
import { catalogueDu } from '../engine/catalogueDu';
import { domaineAssocie, domaineDuLancement } from '../engine/grimoire';
import { castInfoIsPrayer } from '../engine/canauxDeMagie';
import { CATEGORY_BY_SOURCE_KIND, type Combatant, type EffectSource, type EffectSourceKind, type Weapon } from '../engine/types';
import { t as tr } from '../i18n';
import type { ChargeDAttaque, ChargeDeZone, ChargesDuBus } from './bus';
import type { Jeu } from './etat';
import { inBattleId, porteurParId } from './monde/combatants';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { positionPosee } from './monde/poseDuCorps';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { porteeEnCases } from '../engine/grid';
import { effetsAgissants } from '../engine/suspension';
import {
  discTiles,
  semisDeLaPart,
  zonesEnJeu,
  type PartDeZone,
  type BattleZone,
  type PoseDeZone,
} from './monde/zones';
import { caseDeZoneEnVue, caseEnVue, corpsEnVue, porteurEnVue, toujoursEnVue } from './visionDuGroupe';
import type { Evenement } from './partie/appels';
import { isOutOfAction } from '../engine/poseDesEtats';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

type RenduDef = EntreeDuDataset<'rendus'>;
type DomainData = EntreeDuDataset<'domains'>;

/**
 * `suite.effets` (`Effet[]`, `src/noyau/effetsDeLAppel.ts`) est ce que l'appel a joué en coups, incantations, zones,
 * flottants et sons, chacun son rendu résolu au catalogue éditable `src/data/rendus.json` : l'hôte dessine et joue ce qu'il reçoit,
 * sans rien décider.
 */
export type Effet =
  /**
   * Un `coup` (une arme, une attaque naturelle, l'attaque spéciale d'une créature sur sa cible, un Projectile magique)
   * va du combattant `de` au combattant `vers` : la phase `depart` joue à l'attaquant (`de`, `depart` et `trajet`
   * valent `null` quand l'attaquant est hors de la vue du groupe : seule l'arrivée se joue), le projectile du `trajet`
   * (`null` en mêlée) vole jusqu'à la cible en `dureeS` secondes, sa cloche haute de `hauteurM` mètres à mi-vol (la
   * vitesse et la cloche de son rendu sur la distance des deux combattants, bornée par un vol le plus court), puis la
   * phase `arrivee` de son `issue` joue sur la cible : l'impact d'une touche ou d'un critique, le manque, ou la parade
   * de l'arme qui a paré. Le `geste` conserve alors l'attaque de tête masquée par le manque ou la parade. Le rendu d'une arme est celui de sa fiche (dont `siege-engines.json › rendu`), à défaut celui
   * de sa forme (`Weapon.shape` : `apparences.json › rendu`), à défaut celui de la manœuvre de sa sorte d'attaque
   * naturelle (`Weapon.attackKind` : `maneuvers.json › rendu`), à défaut celui de son Groupe (`weaponGroups.json ›
   * rendu`) ; celui d'un sort, celui de son Domaine (`domains.json › rendu`), teint de sa `couleur` ; une Prière a le
   * sien.
   */
  | { quoi: 'coup'; de: string | null; vers: string; issue: IssueDuCoup; geste?: 'encorne' | 'machoires'; couleur: string; depart: PhaseRendue | null; trajet: TrajetRendu | null; arrivee: PhaseRendue | null; flottants: Flottant[] }
  /**
   * Une `incantation` (un sort sans projectile : bénédiction, soin, sort sur soi, où `vers` vaut `de`) joue son
   * `depart` au lanceur, puis son `arrivee` sur sa cible ; `de` et `depart` valent `null` quand le lanceur est hors de
   * la vue du groupe. Un sort dont l'incantation échoue, à projectile ou non, rend une incantation non `reussie` sur
   * son seul lanceur (`vers` vaut `de`, `arrivee` vaut `null`) : son `depart` est celui du rendu de l'échec
   * (`rendus.json › incantation-ratee`), teint de la couleur du sort, et son flottant dit l'échec au-dessus de lui.
   */
  | { quoi: 'incantation'; sort: string; de: string | null; vers: string; reussie: boolean; couleur: string; depart: PhaseRendue | null; arrivee: PhaseRendue | null; flottants: Flottant[] }
  /**
   * Une `zone` (un sort de zone, un souffle, une manœuvre de zone, #3783) part de l'auteur `de` : la phase `depart` y
   * joue, le projectile du `trajet` (`null` quand la zone se centre sur l'auteur) vole jusqu'à la case `centre`, puis
   * la phase `nappe` pose son visuel sur chacune des `cases` et joue son son au centre. Son rendu est celui de son sort
   * (le Domaine, teint de sa couleur), sinon celui de la manœuvre (`maneuvers.json › rendu`), le souffle d'une créature
   * prenant celui de son Type de Souffle (`breath-types.json › rendu`) ; sa `nappe` est le `zoneVisuel` et le `zoneSon`
   * du rendu, à défaut son impact. L'hôte reçoit le lieu de chaque case sous la clé `x,y,z`.
   * Ses `cases` sont celles que le groupe voit ; `de`, `depart` et `trajet` valent `null` quand l'auteur est hors de vue.
   */
  | { quoi: 'zone'; de: string | null; sort?: string; centre: CaseDEffet; cases: CaseDEffet[]; couleur: string; depart: PhaseRendue | null; trajet: TrajetRendu | null; nappe: PhaseRendue | null }
  /**
   * Les `flottants` d'un coup ou d'une incantation montent de la cible à son arrivée, l'un après l'autre : les Blessures
   * perdues (`-N`, à la teinte du critique sur un critique), « Encaissé » sans Blessure, « Paré », « Esquivé » ou « Raté »
   * sur un manque, « ✦ hors de combat » quand la cible tombe, « Incantation ratée » ; un `flottant` du bus (l'événement
   * `anim_float` : un soin, une déviation, un État) monte du combattant `sur`, à défaut de la case `case`, comme le nom
   * d'un État gagné pendant l'appel (`marqueGagnee`, #3834) au-dessus de son porteur. Son texte
   * vient des messages du jeu (`src/i18n`), sa `couleur` de `TEINTE_DU_FLOTTANT` ; un flottant `critique` s'écrit plus
   * grand.
   */
  | { quoi: 'flottant'; sur: string | null; etat?: string; case: CaseDEffet | null; flottant: Flottant }
  /**
   * Un `son` joue partout, `fois` fois à `ecartS` secondes d'écart : un son de scène (l'Effet de scène `playSfx`), les
   * pas d'un déplacement (un par deux cases, quatre au plus), le gong d'une victoire, les dés
   * d'un jet que l'hôte lance ou relance (`jetLancer`, `jetRelancer`) ; leurs ids sont `SONS_DE_LA_PARTIE`.
   */
  | { quoi: 'son'; son: SonDEffet; fois: number; ecartS: number }
  /**
   * Un `deplacement` (#3822, l'événement `anim_move`) est le chemin que le combattant `qui` a parcouru, en exploration
   * comme en combat, sauts, escalades et changements de couche compris : chacune de ses `cases` (`CaseDuChemin`, sa
   * couche `z` toujours dite), de celle qu'il quitte à celle où la vue le pose, et les `metres` qui la séparent de la
   * précédente, la distance de leurs sols (0 pour la première). Un déplacement d'une seule case n'en rend aucun. L'hôte
   * fait parcourir à son combattant le lieu de chaque case (station d'un navire comprise), en ligne droite
   * de l'une à l'autre, tourné à l'horizontale vers celle qu'il gagne, chaque pas au clip `walk` et en `metres` divisés
   * par la vitesse au sol de sa base (`vitesseAuSol`) multipliée par `echelleDeVitesse` de son
   * gabarit, en une durée fixe sans base posée. Le chemin d'un combattant hors du camp du groupe n'en garde que
   * la fin que le groupe voit case à case. Son `allure` est l'action (`actions.json`) que résout le déplacement (une
   * Course, une Charge, un recul), `null` quand aucune ne le nomme ; sa `trainee`, celle du rendu de cette action
   * (`actions.json › rendu`), que l'hôte dessine le long de ses cases pendant le parcours, `null` sans allure ou sans
   * traînée. Son `emportePar` est l'id du combattant qui emporte `qui` dans sa formation (`emettreLaFormation`), une
   * coque et ce qu'elle porte à bord, `null` pour un mobile qui marche : l'hôte fait suivre au combattant emporté le
   * glissement du modèle de ce porteur, si ce modèle glisse,
   * au lieu de son chemin, et le pose à sa case à l'arrivée ; sinon, son chemin en ligne droite.
   */
  | { quoi: 'deplacement'; qui: string; cases: CaseDuChemin[]; allure: ActionId | null; trainee: TraineeRendue | null; emportePar: string | null }
  /**
   * Un `geste` (#5876) est ce qu'un combattant a joué ou subi d'une règle qui le gouverne, tel que le journal de combat
   * l'écrit : une action, une manœuvre, une Psychologie, un trait ou un talent dont un effet a écrit sa ligne. L'hôte en
   * peint la vignette au-dessus de `de`, le nom de l'entité `entite` dans un cartouche, qu'il compose depuis la donnée
   * (`libelle`), teint de `couleur` ; puis la phase `rendu`, l'impact du rendu que la donnée de l'entité nomme
   * (`actions.json › rendu`, `maneuvers.json`, `psychology.json`, `traits.json`, `talents.json`), `null` quand elle n'en
   * nomme aucun. Un même combattant ne montre qu'une vignette par entité et par appel ; un auteur hors de vue n'en montre
   * aucune. `cause` est le combattant en vue dont vient la Psychologie qui prend `de` (`PsychAffliction.sourceId`), `null` sans lui.
   * `vers` est le combattant en vue, autre que `de`, que l'action vise (`CombatEvent.targetId`), `null` sans lui.
   */
  | { quoi: 'geste'; de: string; entite: EffectSource; couleur: string; rendu: PhaseRendue | null; cause: string | null; vers: string | null };

/**
 * La traînée qu'un déplacement laisse le long de son chemin, à l'allure de son action.
 */
export interface TraineeRendue {
  /** la traînée que l'hôte dessine le long des cases du déplacement (`VisuelDeTrainee`, `src/data/schemas/defs/scene/rendus.ts`). */
  visuel: VisuelDeTrainee | null;
  /** le son qu'il joue au départ du déplacement. */
  son: SonDEffet | null;
  /** sa teinte `#rrggbb`, celle du rendu de l'action. */
  couleur: string;
}

/**
 * Une phase rendue : le visuel que l'hôte dessine à son point, le son qu'il y joue.
 */
export interface PhaseRendue {
  /** le visuel que l'hôte dessine à son point (`VisuelDEffet` : `src/data/schemas/defs/scene/rendus.ts`). */
  visuel: VisuelDEffet | null;
  /** le son qu'il y joue. */
  son: SonDEffet | null;
}

/**
 * Le vol d'un projectile jusqu'à la cible.
 */
export interface TrajetRendu {
  /** le projectile qui vole. */
  projectile: Projectile;
  /** sa durée (s), à la vitesse de son rendu sur la distance des deux combattants. */
  dureeS: number;
  /** la hauteur (m) de sa cloche. */
  hauteurM: number;
}

export type IssueDuCoup = 'touche' | 'critique' | 'pare' | 'manque';

/** Une case d'un effet : (x, y) et sa couche. */
export type CaseDEffet = ChargeDeZone['centre'];

/** Un effet tel que `effetsEmis` le rend, avant la vue du groupe (`aLaVueDuGroupe`) : son auteur `de` toujours nommé. */
type EffetEmis = Exclude<Effet, { de: string | null }> | (Extract<Effet, { de: string | null }> & { de: string });

/** Une case du chemin d'un déplacement, et les mètres qui la séparent de la précédente : la distance de leurs sols
 *  (`positionPosee`), 0 pour la première. */
export type CaseDuChemin = CaseDEffet & { metres: number };

/** Le genre d'un flottant : celui d'un retour du bus (`EVT.ANIM_FLOAT`), ou l'issue d'un coup (`encaisse`, `horsDeCombat`) ;
 *  `defense` : paré, esquivé, ou un Test opposé auquel on résiste. */
export type GenreDeFlottant = ChargesDuBus['anim_float']['kind'] | 'encaisse' | 'horsDeCombat';

/** La teinte du flottant de chaque genre. */
export const TEINTE_DU_FLOTTANT: Record<GenreDeFlottant, string> = {
  blessures: '#ff5a5a', encaisse: '#b8b8c0', rate: '#b8b8c0', defense: '#6fb6ff', horsDeCombat: '#ff3030', soin: '#6fce8e', etat: '#e0b050',
};
/** La teinte du flottant des Blessures d'un Coup Critique. */
export const TEINTE_DU_CRITIQUE = '#ffd166';

/**
 * Un texte qui flotte au-dessus d'un combattant ou d'une case, à la teinte de son genre ; `critique` le grossit.
 */
export interface Flottant {
  /** son genre (`GenreDeFlottant`) : celui d'un retour du bus, ou l'issue d'un coup. */
  genre: GenreDeFlottant;
  /** le texte qui flotte. */
  texte: string;
  /** la teinte de son genre (`TEINTE_DU_FLOTTANT`), celle du critique (`TEINTE_DU_CRITIQUE`) sur un critique. */
  couleur: string;
  /** grossit le texte : les Blessures d'un Coup Critique. */
  critique: boolean;
}

/** Le son de chaque retour de la partie, par son id au registre (`src/data/schemas/sons/defs/`) : un pas,
 *  la victoire, les dés que le joueur lance. */
export const SONS_DE_LA_PARTIE = { pas: 'pas', victoire: 'gong-victoire', des: 'des' } as const;

/** Les pas d'un déplacement : un par `CASES_PAR_PAS` cases de son chemin, entre un et `PAS_MAX`, `ECART_DES_PAS_S`
 *  secondes l'un après l'autre. */
const CASES_PAR_PAS = 2;
const PAS_MAX = 4;
const ECART_DES_PAS_S = 0.22;

/** Le déplacement de `qui` sur `chemin`, sur des cases de `metresParCase` mètres dont `sol` rend la hauteur (m), à
 *  l'`allure` de l'action qui le résout et sa `trainee`, emporté par `emportePar`. */
const deplacement = (qui: string, chemin: readonly CaseDEffet[], metresParCase: number, sol: (c: CaseDEffet) => number, allure: ActionId | null, trainee: TraineeRendue | null, emportePar: string | null): EffetEmis => ({
  quoi: 'deplacement',
  qui,
  cases: chemin.map((c, i) => ({
    x: c.x, y: c.y, z: c.z ?? 0,
    metres: i === 0 ? 0 : Math.hypot((c.x - chemin[i - 1].x) * metresParCase, (c.y - chemin[i - 1].y) * metresParCase, sol(c) - sol(chemin[i - 1])),
  })),
  allure,
  trainee,
  emportePar,
});

/** Le son d'id `id` (`SONS_DE_LA_PARTIE`) joué `fois` fois, `ecartS` secondes l'un après l'autre. */
const son = (id: string, fois = 1, ecartS = 0): EffetEmis => ({ quoi: 'son', son: sonDEffet(id)!, fois, ecartS });

/** Le flottant de genre `genre` qui dit `texte`, à la teinte du critique pour les Blessures d'un Coup Critique. */
const flottant = (genre: GenreDeFlottant, texte: string, critique = false): Flottant =>
  ({ genre, texte, couleur: critique ? TEINTE_DU_CRITIQUE : TEINTE_DU_FLOTTANT[genre], critique });

/** Ce qu'une touche rend lisible : touchée, ses Blessures (ou encaissée sans Blessure), hors de combat ; manquée, paré
 *  ou esquivé quand la cible s'est défendue, raté sinon. */
interface BilanDeTouche {
  woundsLost?: number;
  defenderDefeated?: boolean;
}

function flottantsDeLaTouche(r: BilanDeTouche, issue: IssueDuCoup, defense: ChargeDAttaque['defense']): Flottant[] {
  if (issue === 'manque' || issue === 'pare') return [defense === 'aucune' ? flottant('rate', tr('fx.rate')) : flottant('defense', tr(`fx.${defense}`))];
  return [
    (r.woundsLost ?? 0) > 0 ? flottant('blessures', tr('fx.blessures', { n: r.woundsLost! }), issue === 'critique') : flottant('encaisse', tr('fx.encaisse')),
    ...(r.defenderDefeated ? [flottant('horsDeCombat', tr('fx.horsDeCombat'))] : []),
  ];
}

/** Les rendus de repli : une arme de mêlée, de tir, naturelle, sans rendu propre ni de Groupe ; un sort hors Domaine ;
 *  une Prière. */
const REPLI = { melee: 'arme-blanche', distance: 'jet', naturelle: 'attaque-naturelle', sort: 'sort-arcane', priere: 'priere' } as const;

/** Le rendu commun de l'échec d'une incantation, que chaque sort teint de sa couleur. */
const RENDU_DE_L_ECHEC = 'incantation-ratee';

const renduParId = (id: string, cat: Catalogue): RenduDef => entreeDe('rendus', id, cat)!;

/** La phase d'un rendu, de visuel `visuel` et de son `s`, nulle sans l'un ni l'autre. */
const phase = (visuel: VisuelDEffet | undefined, s: { id: string } | undefined): PhaseRendue | null => (visuel || s ? { visuel: visuel ?? null, son: s ? sonDEffet(s.id) : null } : null);

const depart = (r: RenduDef): PhaseRendue | null => phase(r.departVisuel, r.departSon);

/** La phase d'arrivée du rendu `r` : son impact, ou son manque. */
const arriveeDe = (r: RenduDef, manque: boolean): PhaseRendue | null => (manque ? phase(r.manqueVisuel, r.manqueSon) : phase(r.impactVisuel, r.impactSon));

/** Le rendu de la manœuvre de la sorte d'attaque naturelle `kind` (`maneuvers.json › rendu`), `undefined` sans elle. */
const renduDeLaSorte = (kind: string | undefined, cat: Catalogue) => (kind ? collectionDuCatalogue('maneuvers', cat).find((m) => m.kind === kind && m.rendu)?.rendu : undefined);

/** Le rendu de l'arme `w` : celui de sa fiche, celui de sa forme (`shape`, racine de `apparences.json`), celui de la
 *  manœuvre de sa sorte d'attaque naturelle (`attackKind`), celui de son Groupe, à défaut le repli de sa sorte. */
function renduDeLArme(w: Weapon, cat: Catalogue): RenduDef {
  const groupe = entreeDe('weaponGroups', groupeDeLArme(w, cat), cat);
  const fiche: TrappingData | EntreeDuDataset<'siegeEngines'> | undefined = w.subType && porteLeMarqueur('weaponGroup', 'siege', w.subType, cat)
    ? entreeDe('siegeEngines', w.trappingId, cat)
    : entreeDe('trappings', w.trappingId, cat);
  const propre = fiche?.rendu ?? entreeDe('apparences', w.shape?.id, cat)?.rendu ?? renduDeLaSorte(w.attackKind, cat) ?? (groupe?.kind === 'weapon' ? groupe.rendu : undefined);
  return renduParId(propre?.id ?? (w.natural ? REPLI.naturelle : REPLI[w.type]), cat);
}

/** Le rendu d'un sort du Domaine `domaine` (aucun : hors Domaine) et sa teinte : celui du Domaine, teint à sa couleur. */
function renduDuDomaine(domaine: DomainData | undefined, cat: Catalogue): { rendu: RenduDef; couleur: string } {
  const rendu = renduParId(domaine?.rendu?.id ?? REPLI.sort, cat);
  return { rendu, couleur: domaine?.couleur ?? rendu.couleur };
}

/** Le rendu de la Prière et sa teinte. */
function renduDeLaPriere(cat: Catalogue): { rendu: RenduDef; couleur: string } {
  const rendu = renduParId(REPLI.priere, cat);
  return { rendu, couleur: rendu.couleur };
}

/** Le rendu du sort d'id `id` et sa teinte : la Prière a le sien ; un Sort, celui du Domaine où `lanceur` le lance
 *  (`domaineDuLancement`), ou `lance` quand l'appel le dit, à défaut du Domaine associé à sa fiche ou à sa famille. LDB 47 l.307 */
export function renduDuSort(id: string, lanceur: Combatant | undefined, cat: Catalogue, lance?: string): { rendu: RenduDef; couleur: string } {
  const sort = entreeDe('spells', id, cat);
  if (sort && castInfoIsPrayer(sort)) return renduDeLaPriere(cat);
  const domaine = lance ?? (sort && lanceur ? domaineDuLancement(lanceur, sort, cat) : undefined) ?? (sort && domaineAssocie(sort, cat));
  return renduDuDomaine(entreeDe('domains', domaine, cat), cat);
}

/** Le rendu de l'action d'id `id` (`actions.json › rendu`), `null` sans lui. */
function renduDeLAction(id: string, cat: Catalogue): RenduDef | null {
  const rendu = entreeDe('actions', id, cat)?.rendu;
  return rendu ? renduParId(rendu.id, cat) : null;
}

/** Les natures d'entité dont un geste se voit : celles dont la donnée porte le `rendu` de son geste, lue dans leur catégorie
 *  (`CATEGORY_BY_SOURCE_KIND`). */
const NATURES_A_GESTE = ['action', 'manoeuvre', 'psychologie', 'trait', 'talent'] as const satisfies readonly EffectSourceKind[];
type NatureAGeste = (typeof NATURES_A_GESTE)[number];
const aUnGeste = (kind: EffectSourceKind): kind is NatureAGeste => (NATURES_A_GESTE as readonly EffectSourceKind[]).includes(kind);

/** La teinte du cartouche d'un geste dont la donnée ne nomme aucun rendu. */
export const TEINTE_DU_GESTE = '#e8dcc0';

/** Le geste de l'entité `entite` joué par `de` : sa vignette, teinte de son rendu et son impact, ou de `TEINTE_DU_GESTE`
 *  sans rendu ; aucun pour une entité hors des natures à geste (`NATURES_A_GESTE`) ou absente du catalogue. Le rendu d'une
 *  manœuvre est celui de son coup ou de sa zone, joué sur sa cible : sa vignette n'en garde que la teinte, sans impact. */
function geste(de: string, entite: EffectSource, cat: Catalogue, cause: string | null, vers: string | null): EffetEmis[] {
  const entree = aUnGeste(entite.kind) ? entreeDe(CATEGORY_BY_SOURCE_KIND[entite.kind], entite.id, cat) : undefined;
  return entree ? [vignette(de, entite, entree.rendu, cat, cause, vers)] : [];
}

/** La vignette de l'entité `entite` au-dessus de `de`, et ce que montre sur lui le rendu `rendu` que nomme sa donnée. */
function vignette(de: string, entite: EffectSource, rendu: { id: string } | null | undefined, cat: Catalogue, cause: string | null = null, vers: string | null = null): EffetEmis {
  const r = rendu ? renduParId(rendu.id, cat) : null;
  return { quoi: 'geste', de, entite: { kind: entite.kind, id: entite.id }, couleur: r?.couleur ?? TEINTE_DU_GESTE, rendu: r && entite.kind !== 'manoeuvre' ? arriveeDe(r, false) : null, cause, vers };
}

/** Un État qui prend son porteur `sur` : la vignette et le rendu que nomme sa donnée, à défaut son nom qui flotte. */
function etatGagne(sur: string, marque: EffectSource, cat: Catalogue): EffetEmis {
  const rendu = entreeDe('etats', marque.id, cat)?.rendu;
  return rendu ? vignette(sur, marque, rendu, cat) : { quoi: 'flottant', sur, etat: marque.id, case: null, flottant: flottant('etat', refLabel('etats', marque, undefined, cat)) };
}

/** La traînée d'un déplacement à l'allure de l'action d'id `allure` : celle de son rendu, `null` sans allure, sans rendu
 *  ou sans traînée. */
function traineeDeLAllure(allure: ActionId | null, cat: Catalogue): TraineeRendue | null {
  const r = allure ? renduDeLAction(allure, cat) : null;
  return r && (r.traineeVisuel || r.traineeSon) ? { visuel: r.traineeVisuel ?? null, son: r.traineeSon ? sonDEffet(r.traineeSon.id) : null, couleur: r.couleur } : null;
}

/** La durée de vol (s) la plus courte, qu'un vol à bout portant garde visible. */
const VOL_MINIMAL_S = 0.08;

/** Le trajet du rendu `r` sur `distanceM` mètres, nul sans projectile. */
const trajet = (r: RenduDef, distanceM: number): TrajetRendu | null =>
  r.projectile ? { projectile: r.projectile, dureeS: Math.max(distanceM / r.vitesseMs!, VOL_MINIMAL_S), hauteurM: r.cloche! * distanceM } : null;

/** Le coup du rendu `rendu`, teint de `couleur`, de `de` à `vers` à `distanceM` mètres, à l'issue `issue`, aux
 *  flottants `flottants` : sa phase d'arrivée est l'impact, le manque, ou la parade du rendu `parade` de l'arme qui a
 *  paré. */
function coup(rendu: RenduDef, couleur: string, issue: IssueDuCoup, de: string, vers: string, distanceM: number, parade: RenduDef | null, flottants: Flottant[]): EffetEmis {
  const arrivee = parade ? phase(parade.paradeVisuel, parade.paradeSon) : arriveeDe(rendu, issue === 'manque');
  const geste = rendu.impactVisuel;
  const naturel = (issue === 'pare' || issue === 'manque') && (geste === 'encorne' || geste === 'machoires');
  return { quoi: 'coup', de, vers, issue, ...(naturel ? { geste } : {}), couleur, depart: depart(rendu), trajet: trajet(rendu, distanceM), arrivee, flottants };
}

/** L'incantation réussie du rendu `rendu`, teinte de `couleur`, de `de` sur `vers`. */
const incantation = (sort: string, rendu: RenduDef, couleur: string, de: string, vers: string): EffetEmis =>
  ({ quoi: 'incantation', sort, de, vers, reussie: true, couleur, depart: depart(rendu), arrivee: arriveeDe(rendu, false), flottants: [] });

/** L'incantation ratée du lanceur `de`, teinte de `couleur` : sur lui seul, la phase de départ du rendu de l'échec et
 *  son flottant ; ni cible, ni trajet, ni arrivée. */
const incantationRatee = (sort: string, couleur: string, de: string, cat: Catalogue): EffetEmis =>
  ({ quoi: 'incantation', sort, de, vers: de, reussie: false, couleur, depart: depart(renduParId(RENDU_DE_L_ECHEC, cat)), arrivee: null, flottants: [flottant('rate', tr('fx.incantationRatee'))] });

/** La zone `z` du rendu `rendu`, teinte de `couleur`, dont l'auteur est à `distanceM` mètres du centre : sa nappe est
 *  la phase de zone du rendu, à défaut celle de son impact. */
function zone(rendu: RenduDef, couleur: string, z: ChargeDeZone, distanceM: number): EffetEmis {
  return {
    quoi: 'zone', de: z.de, ...(z.sort ? { sort: z.sort } : {}), centre: z.centre, cases: z.tiles, couleur, depart: depart(rendu),
    trajet: distanceM > 0 ? trajet(rendu, distanceM) : null,
    nappe: phase(rendu.zoneVisuel ?? rendu.impactVisuel, rendu.zoneSon ?? rendu.impactSon),
  };
}

/** Le rendu de la zone `z` que pose `auteur` et sa teinte : celui de son sort, celui de sa manœuvre, à défaut le repli
 *  d'un sort hors Domaine. */
function renduDeLaZone(z: Pick<ChargeDeZone, 'sort' | 'domaine' | 'rendu'>, auteur: Combatant | undefined, cat: Catalogue): { rendu: RenduDef; couleur: string } {
  if (z.sort) return renduDuSort(z.sort, auteur, cat, z.domaine);
  const rendu = renduParId(z.rendu ?? REPLI.sort, cat);
  return { rendu, couleur: rendu.couleur };
}

/**
 * Une zone qui dure (`vue.zonesQuiDurent`, `zonesQuiDurentEnVue`, `zonesEnJeu`, #3834) se voit tant qu'elle dure : celle d'un sort au rendu
 * de son Domaine, la fumée d'un Souffle au rendu de son Type, une zone de scène à son `rendu` ; sans rendu, elle ne se
 * voit pas.
 */
export interface ZoneQuiDure {
  /** la nomme d'une vue à l'autre, celle de la zone entière : une zone déjà posée reste posée. */
  cle: string;
  /** ses cases que le groupe voit (`caseDeZoneEnVue`), chacune à sa couche ; une zone sans aucune n'est pas servie. */
  cases: CaseDEffet[];
  /** celle de ses `cases` la plus proche de leur barycentre, où joue sa `boucle`. */
  centre: CaseDEffet;
  /** l'altitude où elle est posée, en pieds, comme celle d'un combattant ; 0 : au sol. */
  altitude: number;
  /** sa teinte `#rrggbb`. */
  couleur: string;
  /** le visuel posé en continu sur chacune de ses cases (`zoneVisuel` de son rendu, à défaut son impact). */
  visuel: VisuelDEffet | null;
  /** le son qu'elle joue en boucle (`rendus.json › zoneBoucle`) ; `null` : aucun. */
  boucle: SonDEffet | null;
}

/** Le rendu de la zone persistante `z` et sa teinte : le sien (une zone de scène, la fumée d'un Souffle), celui de son
 *  sort au Domaine figé à sa pose ; `null` sans l'un ni l'autre, une zone qui ne se voit pas. */
function renduDeLaZoneQuiDure(z: BattleZone, cat: Catalogue): { rendu: RenduDef; couleur: string } | null {
  if (z.rendu) return renduDeLaZone({ rendu: z.rendu.id }, undefined, cat);
  if (z.source?.kind !== 'sort') return null;
  return z.domain ? renduDuDomaine(entreeDe('domains', z.domain.id, cat), cat) : renduDuSort(z.source.id, undefined, cat);
}

/** La case des cases `cases` la plus proche de leur barycentre. */
function caseCentrale(cases: readonly CaseDEffet[]): CaseDEffet {
  const mx = cases.reduce((a, c) => a + c.x, 0) / cases.length;
  const my = cases.reduce((a, c) => a + c.y, 0) / cases.length;
  return cases.reduce((m, c) => (Math.hypot(c.x - mx, c.y - my) < Math.hypot(m.x - mx, m.y - my) ? c : m));
}

/** Les zones des gardes que portent les combattants debout (`arrowWard`, `domeWard`), chacune centrée sur son porteur.
 *  LDB 47 l.354, l.408 */
const zonesDesGardes = ({ battle, scene }: Pick<Jeu, 'battle' | 'scene'>, cat: Catalogue = catalogueDuProcessus()): BattleZone[] =>
  (battle?.combatants ?? []).flatMap((c) => (!c.pos || isOutOfAction(c, cat) ? [] : effetsAgissants(c).flatMap((e): BattleZone[] => {
    const garde = e.domeWard ?? e.arrowWard;
    return garde ? [{
      id: `garde/${c.id}/${e.source?.id ?? e.label}`, label: e.label, duration: e.duration, altitude: c.altitude, source: e.source,
      tiles: discTiles(c.pos!, porteeEnCases(garde.radiusM, echelleDe(scene)), c.pos!.z, echelleDe(scene), scene?.dimensions),
    }] : [];
  })));

/** Les zones qui durent de `etat` (`zonesEnJeu`, `zonesDesGardes`) telles que le groupe les voit (`caseDeZoneEnVue`) : `vue.zonesQuiDurent`. */
export function zonesQuiDurentEnVue(etat: Jeu & Partial<CatalogueDeLaPartie>): ZoneQuiDure[] {
  return zonesQuiDurent([...zonesEnJeu(etat, catalogueDu(etat)), ...zonesDesGardes(etat, catalogueDu(etat))], caseDeZoneEnVue(etat), catalogueDu(etat));
}

/** Ce qui s'étend au sol de `etat`, à sa teinte : chaque zone qui dure (`zonesQuiDurentEnVue`), et celle que vise le geste d'un adversaire (`EtatDeJeu.actorAoe`, `null`). */
export const nappesEnVue = (etat: Jeu & Partial<CatalogueDeLaPartie>): { cases: readonly PartDeZone[]; couleur: string | null }[] =>
  [...zonesQuiDurentEnVue(etat), ...(etat.actorAoe ? [{ cases: etat.actorAoe.cases, couleur: null }] : [])];

/** Celles des zones persistantes `zones` (`zonesEnJeu`) qui se voient, chacune à son rendu, réduite à ses cases que
 *  `montree` montre : la nappe de son rendu (son visuel de zone, à défaut celui de son impact) et son son de zone qui
 *  dure. Sa clé se lit sur la zone entière. */
function zonesQuiDurent(zones: readonly BattleZone[], montree: (c: PoseDeZone['centre']) => boolean, cat: Catalogue): ZoneQuiDure[] {
  const vues = new Map<string, number>();
  return zones.flatMap((z): ZoneQuiDure[] => {
    const r = renduDeLaZoneQuiDure(z, cat);
    if (!r || !z.tiles.length) return [];
    const milieu = caseCentrale(z.tiles);
    const base = `${z.id ?? z.rendu?.id ?? z.source?.id}@${milieu.x},${milieu.y},${milieu.z ?? 0}`;
    const rang = vues.get(base) ?? 0;
    vues.set(base, rang + 1);
    const cases = z.tiles.filter((c) => montree({ ...c, altitude: z.altitude }));
    if (!cases.length) return [];
    return [{
      cle: rang ? `${base}#${rang}` : base, cases, centre: caseCentrale(cases), altitude: z.altitude ?? 0, couleur: r.couleur,
      visuel: r.rendu.zoneVisuel ?? r.rendu.impactVisuel ?? null,
      boucle: r.rendu.zoneBoucle ? sonDEffet(r.rendu.zoneBoucle.id) : null,
    }];
  });
}

/** CRB 025 l.25 */
export const toucheDeLArme = (a: Extract<ChargeDAttaque, { weapon: Weapon }>): boolean => a.result.hit && a.coup.issue.genre !== 'manque';

/** L'effet de l'attaque `a`, entre deux combattants posés à `distanceM` mètres l'un de l'autre : l'attaque spéciale d'une
 *  créature sur sa cible, le coup du rendu de sa manœuvre, touché quand ses effets s'appliquent, manqué sinon ; un sort,
 *  au rendu du Domaine où le lance `auteur`. */
function effetDeLAttaque(a: ChargeDAttaque, auteur: Combatant | undefined, distanceM: number, cat: Catalogue): EffetEmis {
  if (a.kind === 'creature') {
    const rendu = renduParId(renduDeLaSorte(a.creatureAttack, cat)?.id ?? REPLI.naturelle, cat);
    return coup(rendu, rendu.couleur, a.result.hit ? 'touche' : 'manque', a.from, a.to, distanceM, null, []);
  }
  if (a.kind === 'spell') {
    const { rendu, couleur } = renduDuSort(a.spell, auteur, cat, a.domaine);
    if (!a.projectile) return incantation(a.spell, rendu, couleur, a.from, a.to);
    const issue: IssueDuCoup = !a.result.hit ? 'manque' : (a.result.critiques ?? 0) > 0 ? 'critique' : 'touche';
    return coup(rendu, couleur, issue, a.from, a.to, distanceM, null, flottantsDeLaTouche(a.result, issue, 'aucune'));
  }
  const rendu = renduDeLArme(a.weapon, cat);
  const gagnee = a.result.advantageTo === 'defenseur'; // LDB 12 l.160 ; EERC 030 l.39
  const pare = gagnee && a.parryWeapon !== undefined;
  const issue: IssueDuCoup = toucheDeLArme(a) ? (a.result.critical ? 'critique' : 'touche') : pare ? 'pare' : 'manque';
  const flottants = flottantsDeLaTouche(a.result, issue, gagnee ? a.defense : 'aucune');
  return coup(rendu, rendu.couleur, issue, a.from, a.to, distanceM, pare ? renduDeLArme(a.parryWeapon!, cat) : null, flottants);
}

/** La case du porteur `id` sur le plateau : sa copie de la file de combat, après le report compris (#4860). */
const caseDuPorteur = (etat: Jeu, id: string) => (inBattleId(etat.battle, id) ?? porteurParId(etat, id))?.pos;

/** Les mètres qui séparent les combattants `de` et `vers` de `etat` sur le plateau de sa scène, `null` quand l'un n'y est
 *  pas posé. */
function distanceDesCombattants(etat: Jeu, de: string, vers: string): number | null {
  const a = caseDuPorteur(etat, de);
  const b = caseDuPorteur(etat, vers);
  return a && b ? Math.hypot(b.x - a.x, b.y - a.y) * sceneMetresPerTile(etat.scene) : null;
}

/**
 * Les effets des événements `evenements` d'un appel (`ResultatDeLAppel.evenements`) sur l'état `etat` qui le suit, dans
 * leur ordre, chacun tel que le groupe le voit (`aLaVueDuGroupe`).
 *
 * - Un coup, une incantation ou une zone dont un combattant n'est pas posé sur le plateau ne rend aucun effet ;
 *   l'incantation ratée ne dépend que de son lanceur.
 * - Ce que le groupe ne voit pas ne se montre pas (`src/noyau/visionDuGroupe.ts`) : un coup ou une incantation sur une
 *   cible hors de vue, un flottant sur un combattant hors de vue ou sur une case que le groupe ne voit pas, une zone
 *   dont il ne voit aucune case, le déplacement d'un combattant qui finit hors de vue, le geste d'un combattant hors de
 *   vue ne rendent aucun effet. Une zone
 *   qui coupe la vue se montre entière dès que le groupe en voit le bord (`caseDeZoneEnVue`).
 * - `couleur` (`#rrggbb`) teint les visuels qui prennent la teinte de l'effet. Un son nomme ses variantes, des noms nus
 *   que l'hôte joue l'une à son tour, le dossier épinglé des sons
 *   (`projet/sons/provenance.json`, `hotes/godot/asset/epingles.ts`), et son `volume` propre (0..1).
 */
export function effetsDeLAppel(etat: Jeu & Partial<CatalogueDeLaPartie>, evenements: readonly Evenement[]): Effet[] {
  const cat = catalogueDu(etat);
  const gestesVus = new Set<string>(), cleDuGeste = (de: string, { kind, id }: EffectSource) => `${de}|${kind}|${id}`;
  /** La psychologie de cette entité que porte `de`. */
  const affliction = (de: string, { kind, id }: EffectSource) => (kind === 'psychologie' ? porteurParId(etat, de)?.psychState?.find((p) => p.type === id) : undefined);
  /** Une psychologie qu'un combattant porte déjà, qu'un jet confirme sans qu'elle le prenne de nouveau. */
  const dejaLa = (de: string, entite: EffectSource) => !!affliction(de, entite) && !evenements.some((e) => e.type === 'marqueGagnee' && e.porteur === de && e.marque.kind === entite.kind && e.marque.id === entite.id);
  const effetsEmis = (e: Evenement): EffetEmis[] => {
    if (e.type === 'marqueGagnee' && e.marque.kind !== 'psychologie') return e.marque.kind === 'etat' && !e.perte ? [etatGagne(e.porteur, e.marque, cat)] : [];
    if (e.type === 'marqueGagnee' || e.type === 'geste') {
      const [de, entite] = e.type === 'geste' ? [e.de, e.entite] : [e.porteur, e.marque], cle = cleDuGeste(de, entite);
      if (gestesVus.has(cle) || dejaLa(de, entite)) return [];
      gestesVus.add(cle);
      return geste(de, entite, cat, affliction(de, entite)?.sourceId ?? null, evenements.reduce<string | null>((vers, g) => vers ?? (g.type === 'geste' && cleDuGeste(g.de, g.entite) === cle ? g.vers ?? null : null), null));
    }
    if (e.type !== 'emis') return [];
    if (e.evt === 'anim_attack') {
      const auteur = porteurParId(etat, e.payload.from);
      if (e.payload.kind === 'spell' && !e.payload.result.cast) return caseDuPorteur(etat, e.payload.from) ? [incantationRatee(e.payload.spell, renduDuSort(e.payload.spell, auteur, cat, e.payload.domaine).couleur, e.payload.from, cat)] : [];
      const distanceM = distanceDesCombattants(etat, e.payload.from, e.payload.to);
      return distanceM === null ? [] : [effetDeLAttaque(e.payload, auteur, distanceM, cat)];
    }
    if (e.evt === 'anim_aoe') {
      const auteur = caseDuPorteur(etat, e.payload.de);
      if (!auteur) return [];
      const { rendu, couleur } = renduDeLaZone(e.payload, porteurParId(etat, e.payload.de), cat);
      const distanceM = Math.hypot(e.payload.centre.x - auteur.x, e.payload.centre.y - auteur.y) * sceneMetresPerTile(etat.scene);
      return [zone(rendu, couleur, e.payload, distanceM)];
    }
    if (e.evt === 'anim_float') return [{ quoi: 'flottant', sur: e.payload.to ?? null, case: e.payload.pos ?? null, flottant: flottant(e.payload.kind, e.payload.text) }];
    if (e.evt === 'anim_move') {
      const { scene } = etat;
      const allure = e.payload.allure ?? null;
      const parcours = scene && e.payload.path.length > 1 ? [deplacement(e.payload.id, e.payload.path, sceneMetresPerTile(scene), (c) => positionPosee(scene, c, cat).h ?? 0, allure, traineeDeLAllure(allure, cat), e.payload.emportePar ?? null)] : [];
      return [...parcours, son(SONS_DE_LA_PARTIE.pas, Math.min(PAS_MAX, Math.max(1, Math.floor(e.payload.path.length / CASES_PAR_PAS))), ECART_DES_PAS_S)];
    }
    if (e.evt === 'battle_over') return e.payload.issues.groupe === 'victoire' ? [son(SONS_DE_LA_PARTIE.victoire)] : [];
    if (e.evt === 'dice_roll') return [son(SONS_DE_LA_PARTIE.des)];
    if (e.evt === 'sfx') return sonDEffet(e.payload.id) ? [son(e.payload.id)] : [];
    return [];
  };
  const lanceursVus = new Set<string>();
  const effets = evenements.flatMap((e) => {
    const vus = effetsEmis(e).flatMap((effet) => aLaVueDuGroupe(etat, effet));
    if (vus.length && e.type === 'emis') {
      if (e.evt === 'anim_attack' && e.payload.kind === 'spell') lanceursVus.add(e.payload.from);
      if (e.evt === 'anim_aoe' && e.payload.sort) lanceursVus.add(e.payload.de);
    }
    return vus;
  });
  return effets.filter((e) => !(e.quoi === 'geste' && e.entite.kind === 'action' && entreeDe('actions', e.entite.id, cat)?.run === 'incanterEnActionGratuite' && lanceursVus.has(e.de)));
}

/** L'effet `e` tel que le groupe le voit sur `etat` (#3950) : sans lui quand sa cible, son porteur ou toutes ses cases
 *  (d'une zone : `caseDeZoneEnVue`) sont hors de vue ; sans auteur (`de`, son départ et son trajet) quand l'auteur l'est ; le chemin d'un combattant
 *  hors du camp du groupe réduit à la fin où son corps, ancré à chaque case, est vu (`corpsEnVue`), la première à 0 m ;
 *  le geste d'un auteur hors de vue, sans lui. Un son se rend tel quel. */
function aLaVueDuGroupe(etat: Jeu, e: EffetEmis): Effet[] {
  const enVue = (id: string) => porteurEnVue(etat, id);
  switch (e.quoi) {
    case 'coup':
      if (!enVue(e.vers)) return [];
      return [enVue(e.de) ? e : { ...e, de: null, depart: null, trajet: null }];
    case 'incantation':
      if (!enVue(e.vers)) return [];
      return [enVue(e.de) ? e : { ...e, de: null, depart: null }];
    case 'zone': {
      const cases = e.cases.filter(caseDeZoneEnVue(etat));
      if (!cases.length) return [];
      const { sort: _sort, ...sansSort } = e;
      const visible = enVue(e.de) ? e : { ...sansSort, de: null, depart: null, trajet: null };
      return [{ ...visible, cases: cases.flatMap(semisDeLaPart) }];
    }
    case 'flottant':
      if (e.sur !== null) return enVue(e.sur) ? [e] : [];
      return e.case === null || caseEnVue(etat, e.case) ? [e] : [];
    case 'deplacement': {
      if (!enVue(e.qui)) return [];
      const qui = inBattleId(etat.battle, e.qui);
      if (!qui || toujoursEnVue(etat, qui)) return [e];
      let debut = e.cases.length;
      while (debut > 0 && corpsEnVue(etat, qui, e.cases[debut - 1])) debut--;
      const fin = e.cases.slice(debut);
      return fin.length < 2 ? [] : [{ ...e, cases: fin.map((c, i) => (i === 0 ? { ...c, metres: 0 } : c)) }];
    }
    case 'geste':
      return enVue(e.de) ? [{ ...e, cause: e.cause !== null && enVue(e.cause) ? e.cause : null, vers: e.vers !== null && enVue(e.vers) ? e.vers : null }] : [];
    case 'son':
      return [e];
    default: {
      const jamais: never = e;
      return jamais;
    }
  }
}
