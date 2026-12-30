import { cibleDeFeuilleSchema } from '../../data/schemas/grammaire/mecanique/conditions';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import type { Jeu } from '../etat';
import type { Combatant } from '../../engine/types';
import type { EffectOp, CibleDeRole, CibleDeVolontaires } from '../../engine/flowCore';
import { groupeEnJeu, porteurParId } from '../monde/combatants';

/** Le héros que vise un Effet : le porteur que désigne `heroId`, où qu'il soit (`porteurParId`), aucun s'il est mort ; sans
 *  lui, celui que `pick` choisit parmi les vivants du `groupe`, le premier par défaut. SOURCE UNIQUE. MyEdO/game#5176 */
export function herosVise(s: Jeu, heroId: string | undefined, groupe: Combatant[] = groupeEnJeu(s), pick?: (heros: Combatant[]) => number): Combatant | null {
  if (!heroId) return groupe[pick ? pick(groupe) : 0] ?? null;
  const designe = porteurParId(s, heroId);
  return designe && !designe.dead ? designe : null;
}

/** Cibles d'un EffectOp de scène (`ops` on=groupe/heros) : le groupe engagé (`groupeEnJeu`), ou le héros visé (`herosVise`). */
export function effectTargets(s: Jeu, target: 'groupe' | 'heros', heroId?: string): Combatant[] {
  if (target === 'groupe') return groupeEnJeu(s);
  const vise = herosVise(s, heroId);
  return vise ? [vise] : [];
}

/**
 * VOCABULAIRE DE CIBLAGE d'un Effet de SCÈNE : une scène vise le GROUPE, UN héros désigné par son
 * `heroId` (`on` absent = `groupe`), ou le NAVIRE de campagne (`noyau/navireOps.ts`). `target`/`caster` sont ceux du DÉCLENCHÉ — cible et lanceur résolus
 * par sa porte (`routeTriggeredTest`, `combat/triggeredTest.ts`) —, que le marcheur de scène ne connaît
 * pas. SOURCE UNIQUE de la LEVÉE du handler `ops`, de sa VALIDATION (`refs`, lue par `validateScene`)
 * et de l'entrée `scene` de `CIBLES_PAR_RACINE`.
 */
const CIBLES_DU_MARCHEUR_DE_SCENE = [
  { on: 'groupe', label: libelleDeValeur(cibleDeFeuilleSchema, 'groupe') },
  { on: 'porteurs', label: libelleDeValeur(cibleDeFeuilleSchema, 'porteurs') },
  { on: 'heros', label: libelleDeValeur(cibleDeFeuilleSchema, 'heros') },
  { on: 'navire', label: libelleDeValeur(cibleDeFeuilleSchema, 'navire') },
  { on: 'role', label: 'Un rôle d’équipage' },
  { on: 'membreAuHasard', label: libelleDeValeur(cibleDeFeuilleSchema, 'membreAuHasard') },
  { on: 'volontaires', label: 'Les héros volontaires' },
] as const;
/** Les participants se résolvent par cuisson (`avecLesParticipants`) dans la branche d'un Test de scène, à son placement
 *  prouvé par `sceneFlowSchema` (#4834). */
export const CIBLES_D_EFFET_DE_SCENE = [
  ...CIBLES_DU_MARCHEUR_DE_SCENE,
  { on: 'participants', label: libelleDeValeur(cibleDeFeuilleSchema, 'participants') },
] as const;
export type CibleDEffetDeScene = (typeof CIBLES_D_EFFET_DE_SCENE)[number]['on'];

/** Le GENRE d'une cible de feuille : la valeur de `on`, ou `role` / `volontaires` pour ses formes objet
 *  (`CibleDeRole`, `CibleDeVolontaires`) — la clé que les tables de cibles (`CIBLES_PAR_RACINE`) et l'atelier lisent. */
export const genreDeCible = (on: EffectOp['on']): string | undefined => (typeof on === 'object' ? ('role' in on ? 'role' : 'volontaires') : on);

/**
 * REGISTRE des tables de cibles d'un Effet `ops`, une entrée par RACINE : chaque table offre EXACTEMENT
 * les `on` que le marcheur de sa racine honore, sous le libellé du RÔLE réel. Sa PREMIÈRE entrée est le
 * `on` d'une feuille qui n'en porte pas.
 *  - `scene` : handler `ops` (`EFFECT_HANDLERS.ops`, `effectTargets`) ;
 *  - `sort` : `runCastFlow` sur `spellFlowFor(…, 'target' | 'caster')` (`combat/lancer.ts`), sa feuille du navire par `appliquerAuNavire` ; et le sacrifice et l'échec d'un
 *    Rituel (`jouerPuis`, `rituelFlow.ts`) ;
 *  - `declenche` : `runPureFlowLines(cible, porteur, …)` (`triggeredEffects.ts`), les témoins cuits par `figerLEvenement` ; un Flow à `test` passe
 *    par la porte `routeTriggeredTest` (voie routée) ou par `resolveInlineFlowTest` (entretien hors combat) ; et le Flow
 *    d'expiration d'un effet (`jouerLesFinsDEffet`, `runCombatFlow` sur son porteur), dont le réveil et la gueule de bois
 *    du Tableau d'Ivresse (`drunkenness.json`) ; et le Test qu'impose la chute (`regles.json`, `onTestImpose`) ; et le prix d'une bête
 *    forcée (`incidents-monture.json`, `payerLePrixDuJour`, `journeeEnSelle.ts`) ; et le souffle d'un raté de tir
 *    (`trappings.json`, `jouerSurChacun`, `noyau/integrite.ts`) ;
 *  - `critique` : `routeTriggeredTest(victime, victime, …)`, depuis `applyCriticalToTarget` et
 *    `openCombatEndCascade` (`combat/finDeCombat.ts`) ;
 *  - `maladie` : `spellOps(node.fail, 'target')` (`engine/disease.ts`, `opsDeLEchec`), et `flattenFlow` de la branche
 *    d'échec d'un Test à la fin d'un symptôme (`aLaFin`, applier `maladie-fin-de-symptome`, `noyau/restFlow.ts`)
 *    et de la `persistance` d'un symptôme (`applyDiseasePersist`, `engine/disease.ts`) ;
 *  - `consommable` : `bakeConsumableFlow` réécrit toute feuille sur le buveur (`engine/consumables.ts`) ;
 *  - `critiqueDeCoque` : `bandeTriggeredTest` sur les marins touchés (`engine/shipCritical.ts`, `applyCrewHit`) ;
 *  - `consequenceDeRangee` : `runFlow` sur la `consequence` d'une rangée de table tirée — `sea-events.json`
 *    (`resolveBoardEvent`, `jouerLEvenementDePort`, `finalizeFastVoyage`, `voyageEnMer/traversee.ts`), `tables.json` et les
 *    Événements d'une sorte d'Entreprise de `lieux-services.json` (`jouerLaRangee`, `rangeesDeTable.ts`), et le Test au
 *    départ d'un profil de `profils-de-voyage.json` (`etapeOrientation`, `travelPostes.ts`), et la suite d'un échec
 *    d'Exposition d'une température de `weather.json` (`appliquerLEchecDExposition`, `echecDExposition.ts`), celle d'un
 *    temps de `weather.json` (`etapeSuiteDuTemps`, `travelPostes.ts`),
 *    celle d'une bande d'issue de `activities.json` (`appliquerLeProduitFini`, `interlude/ouvrages.ts`), et la fin de Round et
 *    le Test de la troupe d'un facteur de `mass-battle.json` (`jouerPourLesHeros`, `massBattleFlow.ts`) — le
 *    marcheur de scène, donc sa table, sans les participants : sa grammaire (`mecaniqueDe(REGIMES_DE_SCENE).flow` en mer,
 *    au départ du voyage, à la suite d'un temps et aux tables `nature: rencontre`, `mecaniqueDe(REGIMES_DU_MONDE).flow` aux autres tables et aux
 *    Événements d'Entreprise, `mecaniqueDe(REGIMES_DES_HEROS_VISES).flow` à la température) n'en prouve pas le placement ;
 *  - `offre` : `conclureLaPrise` (`interactionsDExploration.ts`) sur le `flow` d'une entrée d'offre de `activities.json`
 *    (`pratiquer`, `interlude/`) et sur celui d'une offre de sorte d'établissement de `lieux-services.json`
 *    (`prendreLOffre`, `lieuFlow.ts`), prises par la même queue, et `runFlow` sur la `suiteDesRevenus` d'une carrière
 *    (`appliquerLActivite`, `interlude/resolution.ts`) — le marcheur de scène sous son porteur
 *    (`makeEffectEnv`), dont la grammaire (`sceneFlowSchema`) prouve le placement des participants.
 */
export const CIBLES_PAR_RACINE = {
  scene: CIBLES_D_EFFET_DE_SCENE,
  sort: [{ on: 'target', label: 'La cible' }, { on: 'caster', label: 'Le lanceur' }, { on: 'ciblesDuSort', label: libelleDeValeur(cibleDeFeuilleSchema, 'ciblesDuSort') }, { on: 'navire', label: libelleDeValeur(cibleDeFeuilleSchema, 'navire') }],
  declenche: [{ on: 'target', label: 'La cible du déclencheur' }, { on: 'caster', label: 'Le porteur' }, { on: 'groupe', label: 'La compagnie du porteur' }, { on: 'compagnonsTemoins', label: libelleDeValeur(cibleDeFeuilleSchema, 'compagnonsTemoins') }, { on: 'navire', label: libelleDeValeur(cibleDeFeuilleSchema, 'navire') }],
  critique: [{ on: 'target', label: 'La victime' }],
  maladie: [{ on: 'target', label: 'Le malade' }],
  consommable: [{ on: 'target', label: 'Le buveur' }],
  critiqueDeCoque: [{ on: 'target', label: 'Le marin touché' }],
  consequenceDeRangee: CIBLES_DU_MARCHEUR_DE_SCENE,
  offre: CIBLES_D_EFFET_DE_SCENE,
} as const;
export type RacineDEffet = keyof typeof CIBLES_PAR_RACINE;
export type RacineDeCatalogue = Exclude<RacineDEffet, 'scene'>;

/** `on` (défaut `groupe`) appartient-il au vocabulaire de scène ? Garde de type : le handler narrowe
 *  dessus avant d'appeler `env.targets`. */
export function estCibleDeScene(on: EffectOp['on']): on is Exclude<CibleDEffetDeScene, 'role' | 'volontaires'> | CibleDeRole | CibleDeVolontaires {
  return CIBLES_D_EFFET_DE_SCENE.some((c) => c.on === (genreDeCible(on) ?? 'groupe'));
}
