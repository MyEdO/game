/**
 * LES EFFETS D'UN APPEL (#3771), que tout hôte du noyau rend tels quels : chaque coup, chaque incantation, chaque zone
 * d'effet (#3783) et chaque son que l'appel a émis sur le bus (`EVT.ANIM_ATTACK`, `EVT.ANIM_AOE`, `EVT.SFX`), son rendu
 * résolu au catalogue `rendus.json` ; les flottants d'un coup, d'une incantation et du bus (`EVT.ANIM_FLOAT`), le chemin
 * (#3822), la traînée de son allure (#5871) et les pas d'un déplacement, le heurt d'un pas refusé, le gong de la victoire et les dés du joueur (#3825). Le rendu d'une arme est celui de son objet, à défaut celui de sa forme (`shape`, #5821), à défaut celui de la manœuvre de sa sorte d'attaque naturelle (`attackKind`, #5928), à défaut celui de son Groupe (`subType`) ;
 * celui d'un sort, celui du Domaine où il est lancé ; une Prière a le sien ; une incantation ratée, le rendu commun de l'échec, teint
 * du sort, sur son seul lanceur (#5929) ; celui d'une manœuvre de zone, le sien, celui d'un Souffle
 * celui de son Type ; celui de l'allure d'un déplacement, le rendu de son action (`actions.json › rendu`). L'hôte ne décide rien : il dessine la phase et
 * joue le son qu'il reçoit. Aucune conséquence de règle.
 */
import { allMusicDefs } from '../data/schemas/sons/musique';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { porteLeMarqueur } from '../data/schemas/catalogue/marqueurs';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { file as fichierAmbiance } from '../data/schemas/defs/scene/ambiance';
import type { Projectile, VisuelDEffet, VisuelDeTrainee } from '../data/schemas/defs/scene/rendus';
import type { ActionId } from '../data/index';
import { sonDEffet, sonsDEffet, type SonDEffet } from '../data/schemas/sons/registre';
import type { TrappingData } from '../data/schemas/trappings.types';
import { catalogueDu } from '../engine/catalogueDu';
import { domaineDuLancement } from '../engine/grimoire';
import { castInfoIsPrayer } from '../engine/magic';
import { CATEGORY_BY_SOURCE_KIND, type Combatant, type EffectSource, type EffectSourceKind, type Weapon } from '../engine/types';
import { t as tr } from '../i18n';
import type { ChargeDAttaque, ChargeDeZone, ChargesDuBus } from './bus';
import { sourceDuTon, type SourceDeLumiere } from './lumiereDeLaScene';
import type { Jeu } from './etat';
import { inBattleId, porteurParId } from './monde/combatants';
import { musiqueDeLaSelection, type MusiqueDeLaPartie } from './musiqueDeLaPartie';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { marqueDeLEntite, type MarqueDEtat } from './marquesDesEtats';
import { positionPosee } from './monde/spawn';
import { sceneMetresPerTile } from '../geometry/grid';
import { meteoSurLesBandes, type FxDuLieu, type MeteoDuRegard } from './monde/meteo';
import { weatherCondition, type Weather } from '../engine/travelStages';
import { visibilityDef } from '../engine/seaWeather';
import { FLAME_LIFT_M } from './monde/vision';
import {
  discTiles,
  semisDeLaPart,
  zonesEnJeu,
  type BattleZone,
  type PoseDeZone,
} from './monde/zones';
import { duCampDuGroupe } from './visionState';
import { caseDeZoneEnVue, caseEnVue, corpsEnVue, porteurEnVue } from './visionDuGroupe';
import type { Evenement } from './partie';

type RenduDef = EntreeDuDataset<'rendus'>;
type DomainData = EntreeDuDataset<'domains'>;
type ManeuverDef = EntreeDuDataset<'maneuvers'>;

/**
 * `suite.effets` (`Effet[]`, `src/noyau/effetsDeLAppel.ts`) est ce que l'appel a joué en coups, incantations, zones,
 * flottants et sons, chacun son rendu résolu au catalogue éditable `src/data/rendus.json` : Godot dessine et joue ce qu'il reçoit,
 * sans rien décider.
 * @contrat Effets
 */
export type Effet =
  /**
   * Un `coup` (une arme, une attaque naturelle, l'attaque spéciale d'une créature sur sa cible, un Projectile magique)
   * va du combattant `de` au combattant `vers` : la phase `depart` joue à l'attaquant (`de`, `depart` et `trajet`
   * valent `null` quand l'attaquant est hors de la vue du groupe : seule l'arrivée se joue), le projectile du `trajet`
   * (`null` en mêlée) vole jusqu'à la cible en `dureeS` secondes, sa cloche haute de `hauteurM` mètres à mi-vol (la
   * vitesse et la cloche de son rendu sur la distance des deux combattants, bornée par un vol le plus court), puis la
   * phase `arrivee` de son `issue` joue sur la cible : l'impact d'une touche ou d'un critique, le manque, ou la parade
   * de l'arme qui a paré. Le rendu d'une arme est celui de sa fiche (dont `siege-engines.json › rendu`), à défaut celui
   * de sa forme (`Weapon.shape` : `apparences.json › rendu`), à défaut celui de la manœuvre de sa sorte d'attaque
   * naturelle (`Weapon.attackKind` : `maneuvers.json › rendu`), à défaut celui de son Groupe (`weaponGroups.json ›
   * rendu`) ; celui d'un sort, celui de son Domaine (`domains.json › rendu`), teint de sa `couleur` ; une Prière a le
   * sien.
   */
  | { quoi: 'coup'; de: string | null; vers: string; issue: IssueDuCoup; couleur: string; depart: PhaseRendue | null; trajet: TrajetRendu | null; arrivee: PhaseRendue | null; flottants: Flottant[] }
  /**
   * Une `incantation` (un sort sans projectile : bénédiction, soin, sort sur soi, où `vers` vaut `de`) joue son
   * `depart` au lanceur, puis son `arrivee` sur sa cible ; `de` et `depart` valent `null` quand le lanceur est hors de
   * la vue du groupe. Un sort dont l'incantation échoue, à projectile ou non, rend une incantation non `reussie` sur
   * son seul lanceur (`vers` vaut `de`, `arrivee` vaut `null`) : son `depart` est celui du rendu de l'échec
   * (`rendus.json › incantation-ratee`), teint de la couleur du sort, et son flottant dit l'échec au-dessus de lui.
   */
  | { quoi: 'incantation'; de: string | null; vers: string; reussie: boolean; couleur: string; depart: PhaseRendue | null; arrivee: PhaseRendue | null; flottants: Flottant[] }
  /**
   * Une `zone` (un sort de zone, un souffle, une manœuvre de zone, #3783) part de l'auteur `de` : la phase `depart` y
   * joue, le projectile du `trajet` (`null` quand la zone se centre sur l'auteur) vole jusqu'à la case `centre`, puis
   * la phase `nappe` pose son visuel sur chacune des `cases` et joue son son au centre. Son rendu est celui de son sort
   * (le Domaine, teint de sa couleur), sinon celui de la manœuvre (`maneuvers.json › rendu`), le souffle d'une créature
   * prenant celui de son Type de Souffle (`breath-types.json › rendu`) ; sa `nappe` est le `zoneVisuel` et le `zoneSon`
   * du rendu, à défaut son impact. Godot reçoit le lieu de chaque case sous la clé `x,y,z` (`Effets.cle_de_case`).
   * Ses `cases` sont celles que le groupe voit ; `de`, `depart` et `trajet` valent `null` quand l'auteur est hors de vue.
   */
  | { quoi: 'zone'; de: string | null; centre: CaseDEffet; cases: CaseDEffet[]; couleur: string; depart: PhaseRendue | null; trajet: TrajetRendu | null; nappe: PhaseRendue | null }
  /**
   * Les `flottants` d'un coup ou d'une incantation montent de la cible à son arrivée, l'un après l'autre : les Blessures
   * perdues (`-N`, à la teinte du critique sur un critique), « Encaissé » sans Blessure, « Paré / Esquivé » ou « Raté »
   * sur un manque, « ✦ hors de combat » quand la cible tombe, « Incantation ratée » ; un `flottant` du bus (l'événement
   * `anim_float` : un soin, une déviation, un État) monte du combattant `sur`, à défaut de la case `case`, comme le nom
   * d'un État gagné pendant l'appel (`marqueGagnee`, #3834) au-dessus de son porteur. Son texte
   * vient des messages du jeu (`src/i18n`), sa `couleur` de `TEINTE_DU_FLOTTANT` ; un flottant `critique` s'écrit plus
   * grand.
   */
  | { quoi: 'flottant'; sur: string | null; case: CaseDEffet | null; flottant: Flottant }
  /**
   * Un `son` joue partout, `fois` fois à `ecartS` secondes d'écart : un son de scène (l'Effet de scène `playSfx`), les
   * pas d'un déplacement (un par deux cases, quatre au plus), le heurt d'un pas refusé, le gong d'une victoire, les dés
   * d'un jet que l'hôte lance ou relance (`jetLancer`, `jetRelancer`) ; leurs ids sont `SONS_DE_LA_PARTIE`.
   */
  | { quoi: 'son'; son: SonDEffet; fois: number; ecartS: number }
  /**
   * Un `deplacement` (#3822, l'événement `anim_move`) est le chemin que le combattant `qui` a parcouru, en exploration
   * comme en combat, sauts, escalades et changements de couche compris : chacune de ses `cases` (`CaseDuChemin`, sa
   * couche `z` toujours dite), de celle qu'il quitte à celle où la vue le pose, et les `metres` qui la séparent de la
   * précédente, la distance de leurs sols (0 pour la première). Un déplacement d'une seule case n'en rend aucun. Godot
   * fait parcourir à son combattant le lieu de chaque case (`Monde.lieu`, station d'un navire comprise), en ligne droite
   * de l'une à l'autre, tourné à l'horizontale vers celle qu'il gagne, chaque pas au clip `walk` et en `metres` divisés
   * par la vitesse au sol de sa base (`vitesseAuSol`, section « Atelier 3D ») multipliée par `echelleDeVitesse` de son
   * gabarit, en `DUREE_DEPLACEMENT_S` sans base posée. Le chemin d'un combattant hors du camp du groupe n'en garde que
   * la fin que le groupe voit case à case. Son `allure` est l'action (`actions.json`) que résout le déplacement (une
   * Course, une Charge, un recul), `null` quand aucune ne le nomme ; sa `trainee`, celle du rendu de cette action
   * (`actions.json › rendu`), que l'hôte dessine le long de ses cases pendant le parcours, `null` sans allure ou sans
   * traînée. Son `emportePar` est l'id du combattant qui emporte `qui` dans sa formation (`emettreLaFormation`), une
   * coque et ce qu'elle porte à bord, `null` pour un mobile qui marche : Godot fait suivre au combattant emporté le
   * glissement du modèle de ce porteur, si ce modèle glisse (section « Corps d'un combattant », `MontageDesModeles`),
   * au lieu de son chemin, et le pose à sa case à l'arrivée ; sinon, son chemin en ligne droite.
   */
  | { quoi: 'deplacement'; qui: string; cases: CaseDuChemin[]; allure: ActionId | null; trainee: TraineeRendue | null; emportePar: string | null }
  /**
   * Un `geste` (#5876) est ce qu'un combattant a joué ou subi d'une règle qui le gouverne, tel que le journal de combat
   * l'écrit : une action, une manœuvre, une Psychologie, un trait ou un talent dont un effet a écrit sa ligne. L'hôte en
   * peint la vignette au-dessus de `de`, le nom de l'entité `entite` dans un cartouche, qu'il compose depuis la donnée
   * (le pont de Godot le sert en `libelle`, `EffetServi`), teint de `couleur` ; puis la phase `rendu`, l'impact du rendu que la donnée de l'entité nomme
   * (`actions.json › rendu`, `maneuvers.json`, `psychology.json`, `traits.json`, `talents.json`), `null` quand elle n'en
   * nomme aucun. Un même combattant ne montre qu'une vignette par entité et par appel ; un auteur hors de vue n'en montre
   * aucune.
   */
  | { quoi: 'geste'; de: string; entite: EffectSource; couleur: string; rendu: PhaseRendue | null };

/**
 * La traînée qu'un déplacement laisse le long de son chemin, à l'allure de son action.
 * @contrat Effets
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
 * @contrat Effets
 */
export interface PhaseRendue {
  /** le visuel que l'hôte dessine à son point (`VisuelDEffet` : `src/data/schemas/defs/scene/rendus.ts`). */
  visuel: VisuelDEffet | null;
  /** le son qu'il y joue. */
  son: SonDEffet | null;
}

/**
 * Le vol d'un projectile jusqu'à la cible.
 * @contrat Effets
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

/** Le genre d'un flottant : celui d'un retour du bus (`EVT.ANIM_FLOAT`), ou l'issue d'un coup (`encaisse`, `defense` : paré
 *  ou esquivé, `horsDeCombat`). */
export type GenreDeFlottant = ChargesDuBus['anim_float']['kind'] | 'encaisse' | 'defense' | 'horsDeCombat';

/** La teinte du flottant de chaque genre. */
export const TEINTE_DU_FLOTTANT: Record<GenreDeFlottant, string> = {
  blessures: '#ff5a5a', encaisse: '#b8b8c0', rate: '#b8b8c0', defense: '#6fb6ff', horsDeCombat: '#ff3030', soin: '#6fce8e', etat: '#e0b050',
};
/** La teinte du flottant des Blessures d'un Coup Critique. */
export const TEINTE_DU_CRITIQUE = '#ffd166';

/**
 * Un texte qui flotte au-dessus d'un combattant ou d'une case, à la teinte de son genre ; `critique` le grossit.
 * @contrat Effets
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

/** Le son de chaque retour de la partie, par son id au registre (`src/data/schemas/sons/defs/`) : un pas, le heurt d'un pas
 *  refusé, la victoire, les dés que le joueur lance. */
export const SONS_DE_LA_PARTIE = { pas: 'pas', heurt: 'heurt', victoire: 'gong-victoire', des: 'des' } as const;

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
  hit?: boolean;
  woundsLost?: number;
  defenderDefeated?: boolean;
}

/** Les flottants de la touche `r` : `critique` d'un Coup Critique, `defendue` quand la cible s'est défendue. */
function flottantsDeLaTouche(r: BilanDeTouche, critique: boolean, defendue: boolean): Flottant[] {
  if (!r.hit) return [defendue ? flottant('defense', tr('fx.pareOuEsquive')) : flottant('rate', tr('fx.rate'))];
  return [
    (r.woundsLost ?? 0) > 0 ? flottant('blessures', tr('fx.blessures', { n: r.woundsLost! }), critique) : flottant('encaisse', tr('fx.encaisse')),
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
 *  (`domaineDuLancement`), ou `lance` quand l'appel le dit, de son Domaine sans lanceur connu. LDB 47 l.309 */
export function renduDuSort(id: string, lanceur: Combatant | undefined, cat: Catalogue, lance?: string): { rendu: RenduDef; couleur: string } {
  const sort = entreeDe('spells', id, cat);
  if (sort && castInfoIsPrayer(sort)) return renduDeLaPriere(cat);
  const domaine = lance ?? (sort && lanceur ? domaineDuLancement(lanceur, sort, cat) : sort?.domainId?.id);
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
function geste(de: string, entite: EffectSource, cat: Catalogue): EffetEmis[] {
  if (!aUnGeste(entite.kind)) return [];
  const entree = entreeDe(CATEGORY_BY_SOURCE_KIND[entite.kind], entite.id, cat);
  if (!entree) return [];
  const r = entree.rendu ? renduParId(entree.rendu.id, cat) : null;
  return [{ quoi: 'geste', de, entite: { kind: entite.kind, id: entite.id }, couleur: r?.couleur ?? TEINTE_DU_GESTE, rendu: r && entite.kind !== 'manoeuvre' ? arriveeDe(r, false) : null }];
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
  return { quoi: 'coup', de, vers, issue, couleur, depart: depart(rendu), trajet: trajet(rendu, distanceM), arrivee, flottants };
}

/** L'incantation réussie du rendu `rendu`, teinte de `couleur`, de `de` sur `vers`. */
const incantation = (rendu: RenduDef, couleur: string, de: string, vers: string): EffetEmis =>
  ({ quoi: 'incantation', de, vers, reussie: true, couleur, depart: depart(rendu), arrivee: arriveeDe(rendu, false), flottants: [] });

/** L'incantation ratée du lanceur `de`, teinte de `couleur` : sur lui seul, la phase de départ du rendu de l'échec et
 *  son flottant ; ni cible, ni trajet, ni arrivée. */
const incantationRatee = (couleur: string, de: string, cat: Catalogue): EffetEmis =>
  ({ quoi: 'incantation', de, vers: de, reussie: false, couleur, depart: depart(renduParId(RENDU_DE_L_ECHEC, cat)), arrivee: null, flottants: [flottant('rate', tr('fx.incantationRatee'))] });

/** La zone `z` du rendu `rendu`, teinte de `couleur`, dont l'auteur est à `distanceM` mètres du centre : sa nappe est
 *  la phase de zone du rendu, à défaut celle de son impact. */
function zone(rendu: RenduDef, couleur: string, z: ChargeDeZone, distanceM: number): EffetEmis {
  return {
    quoi: 'zone', de: z.de, centre: z.centre, cases: z.tiles, couleur, depart: depart(rendu),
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
 * @contrat Effets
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
  return z.domainId ? renduDuDomaine(entreeDe('domains', z.domainId.id, cat), cat) : renduDuSort(z.source.id, undefined, cat);
}

/** La case des cases `cases` la plus proche de leur barycentre. */
function caseCentrale(cases: readonly CaseDEffet[]): CaseDEffet {
  const mx = cases.reduce((a, c) => a + c.x, 0) / cases.length;
  const my = cases.reduce((a, c) => a + c.y, 0) / cases.length;
  return cases.reduce((m, c) => (Math.hypot(c.x - mx, c.y - my) < Math.hypot(m.x - mx, m.y - my) ? c : m));
}

/** Les zones qui durent de `etat` (`zonesEnJeu`) telles que le groupe les voit (`caseDeZoneEnVue`) : `vue.zonesQuiDurent`. */
export function zonesQuiDurentEnVue(etat: Jeu & Partial<CatalogueDeLaPartie>): ZoneQuiDure[] {
  return zonesQuiDurent(zonesEnJeu(etat), caseDeZoneEnVue(etat), catalogueDu(etat));
}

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
    if (!a.projectile) return incantation(rendu, couleur, a.from, a.to);
    const issue: IssueDuCoup = !a.result.hit ? 'manque' : (a.result.critiques ?? 0) > 0 ? 'critique' : 'touche';
    return coup(rendu, couleur, issue, a.from, a.to, distanceM, null, flottantsDeLaTouche(a.result, issue === 'critique', false));
  }
  const rendu = renduDeLArme(a.weapon, cat);
  const gagnee = a.result.advantageTo === 'defenseur'; // ni statu quo, ni Localisation absente : LDB 12 l.160 ; EERC 030 l.39
  const pare = gagnee && a.parryWeapon !== undefined;
  const issue: IssueDuCoup = a.result.hit ? (a.result.critical ? 'critique' : 'touche') : pare ? 'pare' : 'manque';
  const flottants = flottantsDeLaTouche(a.result, issue === 'critique', gagnee && a.defense !== 'aucune');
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
 * @contrat Effets
 * - Un coup, une incantation ou une zone dont un combattant n'est pas posé sur le plateau ne rend aucun effet ;
 *   l'incantation ratée ne dépend que de son lanceur.
 * - Ce que le groupe ne voit pas ne se montre pas (`src/noyau/visionDuGroupe.ts`) : un coup ou une incantation sur une
 *   cible hors de vue, un flottant sur un combattant hors de vue ou sur une case que le groupe ne voit pas, une zone
 *   dont il ne voit aucune case, le déplacement d'un combattant qui finit hors de vue, le geste d'un combattant hors de
 *   vue ne rendent aucun effet. Une zone
 *   qui coupe la vue se montre entière dès que le groupe en voit le bord (`caseDeZoneEnVue`).
 * - `couleur` (`#rrggbb`) teint les visuels qui prennent la teinte de l'effet. Un son nomme ses variantes, des noms nus
 *   que Godot lit sous `res://sons/` et joue l'une à son tour (`Effets.variante_du_son`), le dossier épinglé des sons
 *   (`projet/sons/provenance.json`, `hotes/godot/asset/epingles.ts`), et son `volume` propre (0..1).
 */
/** Les effets des événements `evenements` d'un appel (`ResultatDeLAppel.evenements`) sur l'état `etat` qui le suit, dans
 *  leur ordre, chacun tel que le groupe le voit (`aLaVueDuGroupe`). */
export function effetsDeLAppel(etat: Jeu & Partial<CatalogueDeLaPartie>, evenements: readonly Evenement[]): Effet[] {
  return effetsEmis(etat, evenements).flatMap((e) => aLaVueDuGroupe(etat, e));
}

/** Les effets des événements `evenements` sur l'état `etat`, dans leur ordre ; un coup, une incantation ou une zone dont
 *  un combattant n'est pas posé n'en rend aucun ; une incantation ratée ne dépend que de son lanceur. Un déplacement
 *  rend son chemin et sa traînée quand il quitte sa case, puis ses pas ; un pas refusé son heurt, la victoire son gong,
 *  les dés du joueur (`EVT.DICE_ROLL`) leur son ; un État gagné, son flottant sur son porteur (toute autre marque gagnée,
 *  aucun : elle se voit) ; le geste d'une ligne du journal, sa vignette, une par combattant et par entité. */
function effetsEmis(etat: Jeu & Partial<CatalogueDeLaPartie>, evenements: readonly Evenement[]): EffetEmis[] {
  const cat = catalogueDu(etat);
  const gestesVus = new Set<string>();
  return evenements.flatMap((e): EffetEmis[] => {
    if (e.type === 'marqueGagnee') return e.marque.kind === 'etat' && !e.perte ? [{ quoi: 'flottant', sur: e.porteur, case: null, flottant: flottant('etat', refLabel('etats', e.marque, undefined, cat)) }] : [];
    if (e.type === 'geste') {
      const cle = `${e.de}|${e.entite.kind}|${e.entite.id}`;
      if (gestesVus.has(cle)) return [];
      gestesVus.add(cle);
      return geste(e.de, e.entite, cat);
    }
    if (e.type !== 'emis') return [];
    if (e.evt === 'anim_attack') {
      const auteur = porteurParId(etat, e.payload.from);
      if (e.payload.kind === 'spell' && !e.payload.result.cast) return caseDuPorteur(etat, e.payload.from) ? [incantationRatee(renduDuSort(e.payload.spell, auteur, cat, e.payload.domaine).couleur, e.payload.from, cat)] : [];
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
    if (e.evt === 'move_blocked') return [son(SONS_DE_LA_PARTIE.heurt)];
    if (e.evt === 'battle_over') return e.payload.issue === 'victoire' ? [son(SONS_DE_LA_PARTIE.victoire)] : [];
    if (e.evt === 'dice_roll') return [son(SONS_DE_LA_PARTIE.des)];
    if (e.evt === 'sfx') return sonDEffet(e.payload.id) ? [son(e.payload.id)] : [];
    return [];
  });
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
      const auteur = enVue(e.de) ? {} : { de: null, depart: null, trajet: null };
      return [{ ...e, ...auteur, cases: cases.flatMap(semisDeLaPart) }];
    }
    case 'flottant':
      if (e.sur !== null) return enVue(e.sur) ? [e] : [];
      return e.case === null || caseEnVue(etat, e.case) ? [e] : [];
    case 'deplacement': {
      if (!enVue(e.qui)) return [];
      const qui = inBattleId(etat.battle, e.qui);
      if (!qui || duCampDuGroupe(etat, qui)) return [e];
      let debut = e.cases.length;
      while (debut > 0 && corpsEnVue(etat, qui, e.cases[debut - 1])) debut--;
      const fin = e.cases.slice(debut);
      return fin.length < 2 ? [] : [{ ...e, cases: fin.map((c, i) => (i === 0 ? { ...c, metres: 0 } : c)) }];
    }
    case 'geste':
      return enVue(e.de) ? [e] : [];
    case 'son':
      return [e];
    default: {
      const jamais: never = e;
      return jamais;
    }
  }
}

/** Une variante de la vitrine : l'issue d'un coup, l'incantation réussie ou ratée d'un sort sans projectile, ou la zone
 *  d'un sort de zone. */
export type VarianteDeVitrine = 'touche' | 'manque' | 'pare' | 'incantation' | 'incantation-ratee' | 'zone';

/** Une entrée de la vitrine : un rendu d'arme, un Domaine ou la Prière, et l'effet de chacune de ses variantes. */
export interface EntreeDeVitrine {
  id: string;
  label: string;
  variantes: { variante: VarianteDeVitrine; effet: Effet }[];
}

/** Un effet de la vitrine, par l'id et le libellé de ce qu'il montre. */
export interface EffetDeVitrine {
  id: string;
  label: string;
  effet: Effet;
}

/**
 * La vitrine (`vitrine`, #3777) donne à l'atelier chaque effet que le jeu joue, de l'auteur `de`, en case (0, 0), à la
 * cible `vers` posée à `distanceM` mètres, des cases de `metresParCase` mètres, chacun résolu comme en combat :
 * @contrat Effets
 */
export interface VitrineDesEffets {
  /** l'auteur, en case (0, 0). */
  de: string;
  /** la cible, en case (`distanceM` / `metresParCase`, 0). */
  vers: string;
  /** les mètres qui séparent l'auteur de la cible. */
  distanceM: number;
  /** les mètres du côté d'une case. */
  metresParCase: number;
  /**
   * chaque rendu d'arme (`{ id, label, variantes }`), ses variantes `touche`, `manque`, et `pare` quand son rendu porte
   * une parade ;
   */
  armes: EntreeDeVitrine[];
  /**
   * chaque Domaine, le sort hors Domaine et la Prière, leurs variantes `touche` et `manque` (le trait) puis
   * `incantation` et `incantation-ratee` (sans projectile), puis `zone`, centrée sur la case de la cible ; un rendu de
   * sort ne se montre jamais parmi les armes ;
   */
  sorts: EntreeDeVitrine[];
  /**
   * chaque manœuvre de zone (`{ id, label, effet }`), centrée sur la cible si elle vise une zone, sinon sur l'auteur ;
   */
  manoeuvres: EffetDeVitrine[];
  /** chaque Type de Souffle, sa zone centrée sur la cible ; aucun rendu de zone ne se montre parmi les armes ; */
  souffles: EffetDeVitrine[];
  /** chaque son d'effet du registre (`{ id, label, effet }`), musique exclue ; */
  sons: EffetDeVitrine[];
  /** chaque ton de lumière (`{ id, label, source }`), sa source posée au lieu de la cible (section « Lumière ») ; */
  lumieres: { id: string; label: string; source: SourceDeLumiere }[];
  /**
   * par id d'objet, le coup qui touche de chaque engin de siège, résolu par le rendu de son objet, celui que l'atelier
   * joue quand l'engin posé attaque ;
   */
  attaques: Record<string, Effet>;
  /** chaque genre de flottant et le critique (`{ id, label, effet }`), un `flottant` sur la cible ; */
  flottants: EffetDeVitrine[];
  /** chaque musique du registre (`{ id, label, musique }`, `musique` comme `vue.musique`, section « Musique ») ; */
  musiques: { id: string; label: string; musique: MusiqueDeLaPartie }[];
  /** chaque rendu qu'une zone qui dure peut porter (`{ id, label, zone }`), sa zone posée autour de la cible (#3834) ; */
  zonesQuiDurent: { id: string; label: string; zone: ZoneQuiDure }[];
  /** chaque entité qui porte une marque en donnée (`{ id, label, marque }`, `id` : `<nature>/<id>`) : chaque État, chaque
   *  Psychologie, chaque action marquée, sa marque à la valeur 1, comme `vue.marques` (#3834, #5876) ; */
  marques: { id: string; label: string; marque: MarqueDEtat }[];
  /**
   * chaque météo du catalogue (`{ id, label, meteo }`), dans son ordre,
   * `meteo` comme `monde.meteo` au regard `tactique` (section « Monde »),
   * sur la bande de cases de l'auteur à la cible, au sol plat à ciel ouvert (#4081) ;
   */
  meteos: { id: string; label: string; meteo: MeteoDuRegard }[];
  /**
   * le déplacement de l'auteur sur un chemin qui tourne depuis sa case, que la base posée parcourt à « Parcourir un
   * chemin » (onglet Animation).
   */
  deplacement: Effet;
  /**
   * chaque action dont le rendu porte une traînée (`{ id, label, effet }`), le déplacement de l'auteur sur le chemin de
   * `deplacement` à son allure (#5871) ;
   */
  allures: EffetDeVitrine[];
  /**
   * le geste sans rendu, puis chaque rendu de geste (`{ id, label, effet }`), joué par l'auteur au nom de la première
   * entité qui le porte.
   */
  gestes: EffetDeVitrine[];
}

const AUTEUR_DE_LA_VITRINE = 'auteur';
const CIBLE_DE_LA_VITRINE = 'cible';
const DISTANCE_DE_LA_VITRINE_M = 12;
/** Le rayon (cases) d'une zone de la vitrine, et celui qu'éclaire une lumière de la vitrine. */
const RAYON_DE_ZONE_DE_LA_VITRINE = 1;
const RAYON_DE_LUMIERE_DE_LA_VITRINE = 5;
/** Les Blessures et le soin que montrent les flottants de la vitrine. */
const BLESSURES_DE_LA_VITRINE = 3;
/** Le chemin que l'auteur de la vitrine parcourt depuis sa case, sur le sol plat de la vitrine. */
const CHEMIN_DE_LA_VITRINE: readonly CaseDEffet[] = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 1 }, { x: 2, y: 2 }];

/** Les flottants de la touche de la vitrine à l'issue `issue`. */
const flottantsDeLaVitrine = (issue: IssueDuCoup): Flottant[] =>
  flottantsDeLaTouche({ hit: issue === 'touche' || issue === 'critique', woundsLost: BLESSURES_DE_LA_VITRINE }, issue === 'critique', issue === 'pare');

/** La zone de la vitrine que `de` pose autour de la case `centre`, au rendu de `origine` (`renduDeLaZone`), l'auteur à
 *  `distanceM` mètres du centre. */
function zoneDeLaVitrine(de: string, centre: CaseDEffet, origine: Pick<ChargeDeZone, 'sort' | 'domaine' | 'rendu'>, distanceM: number, cat: Catalogue): Effet {
  const z: ChargeDeZone = { de, centre, tiles: discTiles(centre, RAYON_DE_ZONE_DE_LA_VITRINE), ...origine };
  const { rendu, couleur } = renduDeLaZone(z, undefined, cat);
  return zone(rendu, couleur, z, distanceM);
}

/** Les variantes d'un sort de rendu `rendu` teint de `couleur` : son trait qui touche ou manque, son incantation sans
 *  projectile réussie, son incantation ratée sur le lanceur, et sa zone autour de la case `centre` de la cible. */
function variantesDuSort({ rendu, couleur }: { rendu: RenduDef; couleur: string }, de: string, vers: string, distanceM: number, centre: CaseDEffet, cat: Catalogue): EntreeDeVitrine['variantes'] {
  return [
    { variante: 'touche', effet: coup(rendu, couleur, 'touche', de, vers, distanceM, null, flottantsDeLaVitrine('touche')) },
    { variante: 'manque', effet: coup(rendu, couleur, 'manque', de, vers, distanceM, null, flottantsDeLaVitrine('manque')) },
    { variante: 'incantation', effet: incantation(rendu, couleur, de, vers) },
    { variante: 'incantation-ratee', effet: incantationRatee(couleur, de, cat) },
    { variante: 'zone', effet: zone(rendu, couleur, { de, centre, tiles: discTiles(centre, RAYON_DE_ZONE_DE_LA_VITRINE) }, distanceM) },
  ];
}

/** Les manœuvres qui posent une zone : autour du point visé (`zone`), ou autour de leur auteur. */
const CIBLAGES_DE_ZONE = new Set<ManeuverDef['ciblage']>(['zone', 'adversairesAutour', 'toutAutour', 'surLeTrajet']);

/** La vitrine des effets (`VitrineDesEffets`). Un rendu que porte un sort (un Domaine, le hors Domaine, la Prière), une
 *  manœuvre, un Type de Souffle ou l'allure d'une action se montre parmi eux, jamais parmi les armes ; une arme montre sa parade
 *  quand son rendu en porte une. */
export function vitrineDesEffets(cat: Catalogue = catalogueDuProcessus()): VitrineDesEffets {
  const de = AUTEUR_DE_LA_VITRINE;
  const vers = CIBLE_DE_LA_VITRINE;
  const distanceM = DISTANCE_DE_LA_VITRINE_M;
  const metresParCase = sceneMetresPerTile(null);
  const caseDeLAuteur: CaseDEffet = { x: 0, y: 0 };
  const caseDeLaCible: CaseDEffet = { x: distanceM / metresParCase, y: 0 };
  const deZone = collectionDuCatalogue('maneuvers', cat).filter((m) => CIBLAGES_DE_ZONE.has(m.ciblage));
  const domains = collectionDuCatalogue('domains', cat);
  const breathTypes = collectionDuCatalogue('breathTypes', cat);
  const rendus = collectionDuCatalogue('rendus', cat);
  const etats = collectionDuCatalogue('etats', cat);
  const actionsRendues = (cat['actions.json'] ?? []).flatMap((a) => (a.rendu ? [{ action: a, rendu: renduParId(a.rendu.id, cat) }] : []));
  const aGeste = NATURES_A_GESTE.flatMap((kind) => collectionDuCatalogue(CATEGORY_BY_SOURCE_KIND[kind], cat).map((e) => ({ entite: { kind, id: e.id }, rendu: e.rendu ? e.rendu.id : e.rendu })));
  const pasDArme = new Set<string>([
    REPLI.sort, REPLI.priere, RENDU_DE_L_ECHEC,
    ...domains.flatMap((d) => (d.rendu ? [d.rendu.id] : [])),
    ...deZone.flatMap((m) => (m.rendu ? [m.rendu.id] : [])),
    ...breathTypes.map((b) => b.rendu.id),
    ...actionsRendues.map((a) => a.rendu.id),
    ...aGeste.flatMap((g) => (g.rendu ? [g.rendu] : [])),
  ]);
  const armes = rendus.filter((r) => !pasDArme.has(r.id)).map((r): EntreeDeVitrine => ({
    id: r.id,
    label: r.label,
    variantes: [
      { variante: 'touche', effet: coup(r, r.couleur, 'touche', de, vers, distanceM, null, flottantsDeLaVitrine('touche')) },
      { variante: 'manque', effet: coup(r, r.couleur, 'manque', de, vers, distanceM, null, flottantsDeLaVitrine('manque')) },
      ...(r.paradeVisuel || r.paradeSon ? [{ variante: 'pare' as const, effet: coup(r, r.couleur, 'pare', de, vers, distanceM, r, flottantsDeLaVitrine('pare')) }] : []),
    ],
  }));
  const horsDomaine = renduParId(REPLI.sort, cat);
  const priere = renduDeLaPriere(cat);
  const sorts: EntreeDeVitrine[] = [
    ...domains.map((d) => ({ id: d.id, label: d.label, variantes: variantesDuSort(renduDuDomaine(d, cat), de, vers, distanceM, caseDeLaCible, cat) })),
    { id: horsDomaine.id, label: horsDomaine.label, variantes: variantesDuSort(renduDuDomaine(undefined, cat), de, vers, distanceM, caseDeLaCible, cat) },
    { id: priere.rendu.id, label: priere.rendu.label, variantes: variantesDuSort(priere, de, vers, distanceM, caseDeLaCible, cat) },
  ];
  const manoeuvres = deZone.map((m): EffetDeVitrine => ({
    id: m.id,
    label: m.label,
    effet: m.ciblage === 'zone'
      ? zoneDeLaVitrine(de, caseDeLaCible, { rendu: m.rendu?.id }, distanceM, cat)
      : zoneDeLaVitrine(de, caseDeLAuteur, { rendu: m.rendu?.id }, 0, cat),
  }));
  const souffles = breathTypes.map((b): EffetDeVitrine => ({ id: b.id, label: b.label, effet: zoneDeLaVitrine(de, caseDeLaCible, { rendu: b.rendu.id }, distanceM, cat) }));
  const sons = sonsDEffet.map((d): EffetDeVitrine => ({ id: d.id, label: d.label, effet: son(d.id) }));
  const lumieres = collectionDuCatalogue('lightTones', cat).map((t) => ({
    id: t.id,
    label: t.label,
    source: sourceDuTon(t, { cle: t.id, x: caseDeLaCible.x, y: caseDeLaCible.y, z: 0, hM: FLAME_LIFT_M }, RAYON_DE_LUMIERE_DE_LA_VITRINE),
  }));
  const attaques = Object.fromEntries(collectionDuCatalogue('siegeEngines', cat).map((t) => {
    const rendu = renduParId(t.rendu?.id ?? REPLI.distance, cat);
    return [t.id, coup(rendu, rendu.couleur, 'touche', de, vers, distanceM, null, flottantsDeLaVitrine('touche'))];
  }));
  const echantillons: [string, Flottant][] = [
    ['blessures', flottant('blessures', tr('fx.blessures', { n: BLESSURES_DE_LA_VITRINE }))],
    ['critique', flottant('blessures', tr('fx.blessures', { n: BLESSURES_DE_LA_VITRINE }), true)],
    ['encaisse', flottant('encaisse', tr('fx.encaisse'))],
    ['rate', flottant('rate', tr('fx.rate'))],
    ['defense', flottant('defense', tr('fx.pareOuEsquive'))],
    ['horsDeCombat', flottant('horsDeCombat', tr('fx.horsDeCombat'))],
    ['soin', flottant('soin', tr('fx.soin', { n: BLESSURES_DE_LA_VITRINE }))],
    ['etat', flottant('etat', refLabel('etats', etats[0], undefined, cat))],
  ];
  const flottants = echantillons.map(([id, f]): EffetDeVitrine => ({ id, label: f.texte, effet: { quoi: 'flottant', sur: vers, case: null, flottant: f } }));
  const musiques = allMusicDefs().map((d) => ({ id: d.id, label: d.label, musique: musiqueDeLaSelection({ def: d.id })! }));
  const casesDeLaZone = discTiles(caseDeLaCible, RAYON_DE_ZONE_DE_LA_VITRINE);
  const zones = rendus.filter((r) => r.zoneVisuel ?? r.impactVisuel).map((r) => ({
    id: r.id,
    label: r.label,
    zone: zonesQuiDurent([{ label: r.label, tiles: casesDeLaZone, duration: { scale: 'rounds', left: 1 }, rendu: { id: r.id } }], () => true, cat)[0],
  }));
  const marquees: { kind: EffectSourceKind; entrees: readonly { id: string; label: string; marqueCouleur?: string; marqueVisuel?: string }[] }[] = [
    { kind: 'etat', entrees: etats },
    { kind: 'psychologie', entrees: collectionDuCatalogue('psychologies', cat) },
    { kind: 'action', entrees: collectionDuCatalogue('actions', cat).filter((a) => a.marqueCouleur ?? a.marqueVisuel) },
  ];
  const marques = marquees.flatMap(({ kind, entrees }) => entrees.map((e) => ({ id: `${kind}/${e.id}`, label: e.label, marque: marqueDeLEntite({ kind, id: e.id }, cat) })));
  const bande = [{ y: caseDeLAuteur.y, x0: caseDeLAuteur.x, x1: caseDeLaCible.x }];
  const surLaBande = (fx: FxDuLieu): MeteoDuRegard => meteoSurLesBandes(fx, bande, metresParCase, { groundM: 0, topGroundM: 0 }, 'tactique');
  const { weather: parTemps, visibilite: parVisibilite } = cat[fichierAmbiance].iso;
  const meteos = [
    ...Object.entries(parTemps).map(([id, fx]) => ({ id, label: weatherCondition(id as Weather, cat).label, meteo: surLaBande({ temps: fx!, visibilite: null }) })),
    ...Object.entries(parVisibilite).map(([id, fx]) => ({ id, label: visibilityDef(id, cat).label, meteo: surLaBande({ temps: null, visibilite: fx! }) })),
  ];
  const allures = actionsRendues.flatMap(({ action }): EffetDeVitrine[] => {
    const trainee = traineeDeLAllure(action.id, cat);
    return trainee ? [{ id: action.id, label: action.label, effet: deplacement(de, CHEMIN_DE_LA_VITRINE, metresParCase, () => 0, action.id, trainee, null) }] : [];
  });
  const nu = aGeste.find((g) => g.rendu === null);
  const gestes = [...(nu ? [nu] : []), ...[...new Set(aGeste.flatMap((g) => (g.rendu ? [g.rendu] : [])))].map((id) => aGeste.find((g) => g.rendu === id)!)]
    .flatMap(({ entite, rendu }): EffetDeVitrine[] => geste(de, entite, cat).map((effet) => ({ id: rendu ?? 'geste', label: rendu ? renduParId(rendu, cat).label : tr('fx.gesteSansRendu'), effet })));
  return {
    de, vers, distanceM, metresParCase, armes, sorts, manoeuvres, souffles, sons, lumieres, attaques, flottants, musiques, zonesQuiDurent: zones, marques, meteos,
    deplacement: deplacement(de, CHEMIN_DE_LA_VITRINE, metresParCase, () => 0, null, null, null), allures, gestes,
  };
}
