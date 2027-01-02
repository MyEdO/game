/**
 * Manifeste des CHAMPS TRANSITOIRES du store (pendings, modales de jet, files de révélation,
 * vue éphémère…) — SOURCE UNIQUE de leur valeur initiale ET des contextes qui les réinitialisent.
 *
 * Les sites de reset (état initial `create()`, `quitterLaScene` = changement de scène,
 * `lancerLeCombat` = ouverture de combat, `checkPartyWiped` = groupe anéanti) lisent UN tableau, par deux dérivés : aucun site ne re-liste
 * un champ `pending*` à la main.
 *
 * - `initialFields()` : le bloc `{ champ: init }` complet — l'état `create()` le spread (forme à plat
 *   IDENTIQUE : `snapshotSave`/coop itèrent `Object.keys(etatInitialDuJeu())`, indépendant de l'ordre).
 * - `refermer(...cles)` : `{ champ: init }` des champs nommés, la seule fermeture d'un champ du manifeste qu'admet le
 *   `Set` d'un flux (`flowTypes.ts`).
 * - `resetFields(scope)` : le sous-ensemble `{ champ: init }` des champs dont `resetOn` inclut `scope`.
 *   Les sites de reset font `set({ ...resetFields('scene'), …spécifique })` au lieu de re-lister.
 *
 * INVARIANT : `resetFields(scope)` reproduit EXACTEMENT le patch (clés + valeurs) que le site faisait
 * à la main. Un champ réinitialisé à une valeur ≠ `init` reste EXPLICITE hors `resetFields`, sur son site.
 */
import { tableTotale } from '../lib/tableTotale';
import type { EtatDeJeu } from './etat';

/** Contextes de réinitialisation. `scene` = changement de scène (`quitterLaScene`) ;
 *  `combatStart` = ouverture de combat (`lancerLeCombat`) ; `aneantissement` = défaite du groupe hors combat
 *  (`checkPartyWiped`). */
export type ResetScope = 'scene' | 'combatStart' | 'aneantissement';

/** TOUTES les clés `pending*` de `EtatDeJeu` — DÉRIVÉ (jamais une re-liste manuelle). Borne à la
 *  fois `STATE_FIELDS` ci-dessous (couverture reset, `satisfies` en pied) et le registre d'owner
 *  coop (`modalArbiter.ts` MODAL_DEFS.covers / HORS_MODAL) : un `pending*` ajouté à `EtatDeJeu`
 *  qui n'apparaît nulle part dans l'un des deux casse tsc, à l'endroit qui l'oublie (#284). */
export type PendingKey = { [K in keyof EtatDeJeu]-?: K extends `pending${string}` ? K : never }[keyof EtatDeJeu];

/** Le manifeste : pour chaque champ transitoire, sa valeur initiale et les contextes qui le
 *  réinitialisent. SOURCE UNIQUE des clés — `ChampTransitoire` en est DÉRIVÉ (fin de la double-liste). Le
 *  `satisfies` borne chaque clé à `keyof EtatDeJeu` ET lie `init` au type du champ : bidirectionnel
 *  (clé fantôme ou `init` mal typé = compile rouge). */
const STATE_FIELDS = {
  expositionsDesLies: { init: [], resetOn: ['combatStart'] },
  pendingSiegeAim: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingZoneADeplacer: { init: null, resetOn: ['scene', 'combatStart'] },
  actorAim: { init: null, resetOn: ['combatStart'] },
  actorMove: { init: null, resetOn: ['combatStart'] },
  actorAoe: { init: null, resetOn: ['combatStart'] },
  // Retour d'IHM du dernier geste refusé (`refusVisible.ts`) : per-combat/per-scène comme le
  // télégraphe `actorAim` ci-dessus — un refus prononcé dans un combat n'ouvre pas le suivant, et
  // n'entre pas dans le checkpoint d'entrée de scène (`quitterLaScene` → `autoSave`).
  refus: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingMountTarget: { init: null, resetOn: ['combatStart'] },
  pendingInteract: { init: null, resetOn: ['scene', 'combatStart'] },
  /** LOT DE DÉS d'un étal (#1426) : ouvert AVANT l'écran de marché/port, refermé à sa validation. */
  // Désignation NON annulable (EDO 16 l.17) : elle survit au changement de scène jusqu'au choix.
  pendingDesignationHeros: { init: null, resetOn: [] },
  pendingCascade: { init: null, resetOn: ['scene', 'combatStart', 'aneantissement'] },
  // Pile de cascades SUSPENDUES (noyau/cascade.ts) : DOIT survivre à `scene`/`combatStart` (c'est
  // PRÉCISÉMENT à ces cadres que la suspension pousse une entrée — un reset ICI la perdrait aussitôt).
  suspendedCascades: { init: [], resetOn: ['aneantissement'] },
  // Tests d'entretien du franchissement de jour mis en file pendant un combat (#253) — consommés par
  // `openCombatEndCascade`. Réinitialisés à chaque nouveau combat/scène (per-combat, jamais reportés).
  deferredUpkeepQueue: { init: [], resetOn: ['scene', 'combatStart'] },
  dissipationsDHorloge: { init: [], resetOn: [] },
  // L'état d'une situation en manches vit autant que sa séquence, au slot ou en pile. #4123
  sequence: { init: null, resetOn: ['aneantissement'] },
  medic: { init: null, resetOn: [] },
  pendingRest: { init: null, resetOn: ['aneantissement'] },
  pendingCouncil: { init: null, resetOn: [] },
  pendingCleave: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingDualStrike: { init: null, resetOn: ['scene'] },
  pendingLogQueue: { init: [], resetOn: ['scene', 'combatStart'] },
  scheduledEffects: { init: [], resetOn: [] },
  detenus: { init: [], resetOn: [] },
  pendingRoundStart: { init: null, resetOn: ['scene', 'combatStart'] },
  preemptAiming: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingFateSave: { init: null, resetOn: [] },
  fateSaveQueue: { init: [], resetOn: [] },
  pendingVictory: { init: null, resetOn: ['combatStart'] },
  // Vol terrestre en cours (#327 A5.1) : marqueur posé à l'ouverture de combat (`lancerLeCombat`,
  // `opts.convoi`), éteint explicitement au teardown (`denouerLeVol`). Transitoire — jamais persisté.
  cargoRaid: { init: false, resetOn: ['scene'] },
  pendingLoot: { init: null, resetOn: [] },
  document: { init: null, resetOn: [] },
  previousScene: { init: null, resetOn: [] },
  // Écran Port : fermé au changement de scène (on quitte le lieu portuaire). Activités en mer :
  // transient de voyage (ne survit à rien d'autre que la confirmation → halte de nuit).
  port: { init: null, resetOn: ['scene'] },
  partsReglees: { init: null, resetOn: ['scene'] },
  pendingSeaActivities: { init: null, resetOn: ['aneantissement'] },
  // Posé à l'accostage AVANT toute transition de scène (celle-ci n'intervient qu'à la résolution du
  // choix `relacheATerre.accorder`) — aucune scène à survivre, mais transitoire de voyage comme les autres.
  pendingShoreLeave: { init: null, resetOn: ['aneantissement'] },
  // Campagne publiée choisie au menu (PartyScreen) : survit jusqu'à la constitution du groupe, jamais
  // remis par un changement de scène/combat (posé AVANT toute scène de jeu).
  pendingCampaign: { init: null, resetOn: [] },
  // Document source du paquet de campagne chargé (#766) : posé par `chargerLeProjet`, SURVIT aux transitions
  // de scène (`resetOn: []`) — c'est lui qui, au chargement d'une save, ré-enregistre TOUTES les scènes
  // et re-dérive `campaignNarratif`. Entre au snapshot par ce manifeste (patron `pendingCampaign`).
  campaignDoc: { init: null, resetOn: [] },
  // Instances runtime de scène (#707) : delta capturé au départ (entités retirées, flags de porte/
  // structure) par `sceneId`, réappliqué au clone frais au revisit (`quitterLaScene`). SURVIT aux
  // transitions (`resetOn: []`), embarqué au snapshot par ce manifeste (patron `campaignDoc`) ;
  // vidé en nouvelle partie (`lancerLaScene` → reset à l'init).
  sceneInstances: { init: {}, resetOn: [] },
  // Fiches des PNJ de scène (#2333) : même portée que `sceneInstances`, à la même clé de scène.
  fichesDesPnj: { init: [], resetOn: [] },
  // Scènes nées (#7589) : même portée que `fichesDesPnj`.
  scenesNees: { init: [], resetOn: [] },
  // Commandes d'interlude (LDB 22-23) : purgées explicitement à l'ouverture du prochain interlude
  // (`ouvrirLInterlude`), jamais par `resetFields` (elles doivent SURVIVRE au combat/aux scènes entre-temps).
  pendingOrders: { init: [], resetOn: [] },
  // Cadre de campagne (#717) : l'ouverture est posée par `chargerLeProjet` APRÈS `lancerLaScene` et le récap
  // est armé en plein jeu — tous deux doivent SURVIVRE aux transitions de scène et à l'ouverture d'un
  // combat (`resetOn: []`, patron `campaignDoc`) ; ils meurent avec la partie (`lancerLaScene` → init).
  pendingOuverture: { init: null, resetOn: [] },
  pendingChapterRecap: { init: null, resetOn: [] },
  // Porte d'heure de départ (maison, #340) : posée sur la carte du monde, effacée en quittant la scène/carte.
  pendingDeparture: { init: null, resetOn: ['scene'] },
} satisfies { [K in keyof EtatDeJeu]?: { readonly init: EtatDeJeu[K]; readonly resetOn: readonly ResetScope[] } }
  & { readonly [K in PendingKey]: { readonly init: EtatDeJeu[K]; readonly resetOn: readonly ResetScope[] } };

/** Clés du manifeste — SOURCE des champs transitoires, dérivée de `STATE_FIELDS` (plus de double-liste). */
export type ChampTransitoire = keyof typeof STATE_FIELDS;

const FIELD_KEYS = Object.keys(STATE_FIELDS) as ChampTransitoire[];

/** La valeur initiale de `cle`. `init` est PARTAGÉE par le manifeste : tableau et objet se copient, qu'aucune partie ne
 *  mute celle d'une autre. */
function valeurInitiale(cle: ChampTransitoire): unknown {
  const v = STATE_FIELDS[cle].init;
  return Array.isArray(v) ? [...v] : v !== null && typeof v === 'object' ? { ...v } : v;
}

/** Les champs transitoires `cles`, chacun à sa valeur initiale. */
export function refermer<K extends ChampTransitoire>(...cles: readonly K[]): Pick<EtatDeJeu, K> {
  return tableTotale(cles, valeurInitiale) as Pick<EtatDeJeu, K>;
}

/** Bloc complet `{ champ: init }` des champs transitoires — assemblé dans l'état initial du store. */
export function initialFields(): Pick<EtatDeJeu, ChampTransitoire> {
  return refermer(...FIELD_KEYS);
}

/** Sous-ensemble `{ champ: init }` des champs dont `resetOn` inclut `scope` — patch de reset. */
export function resetFields(scope: ResetScope): Partial<Pick<EtatDeJeu, ChampTransitoire>> {
  // `satisfies` narrowit les `resetOn: []` en `never[]` → on relit via le type garanti par le satisfies.
  return refermer(...FIELD_KEYS.filter((k) => (STATE_FIELDS[k].resetOn as readonly ResetScope[]).includes(scope)));
}
