/**
 * Manifeste des CHAMPS TRANSITOIRES du store (pendings, modales de jet, files de révélation,
 * vue éphémère…) — SOURCE UNIQUE de leur valeur initiale ET des contextes qui les réinitialisent.
 *
 * Les trois sites de reset (état initial `create()`, `quitterLaScene` = changement de scène,
 * `lancerLeCombat` = ouverture de combat) lisent UN tableau, par deux dérivés : aucun site ne re-liste
 * un champ `pending*` à la main.
 *
 * - `initialFields()` : le bloc `{ champ: init }` complet — l'état `create()` le spread (forme à plat
 *   IDENTIQUE : `snapshotSave`/coop itèrent `Object.keys(etatInitialDuJeu())`, indépendant de l'ordre).
 * - `resetFields(scope)` : le sous-ensemble `{ champ: init }` des champs dont `resetOn` inclut `scope`.
 *   Les sites de reset font `set({ ...resetFields('scene'), …spécifique })` au lieu de re-lister.
 *
 * INVARIANT : `resetFields(scope)` reproduit EXACTEMENT le patch (clés + valeurs) que le site faisait
 * à la main. Un champ réinitialisé à une valeur ≠ `init` reste EXPLICITE hors `resetFields`, sur son site.
 */
import type { EtatDeJeu } from './etat';

/** Contextes de réinitialisation. `scene` = changement de scène (`quitterLaScene`) ;
 *  `combatStart` = ouverture de combat (`lancerLeCombat`). */
export type ResetScope = 'scene' | 'combatStart';

/** TOUTES les clés `pending*` de `EtatDeJeu` — DÉRIVÉ (jamais une re-liste manuelle). Borne à la
 *  fois `STATE_FIELDS` ci-dessous (couverture reset, `satisfies` en pied) et le registre d'owner
 *  coop (`modalArbiter.ts` MODAL_DEFS.covers / HORS_MODAL) : un `pending*` ajouté à `EtatDeJeu`
 *  qui n'apparaît nulle part dans l'un des deux casse tsc, à l'endroit qui l'oublie (#284). */
export type PendingKey = { [K in keyof EtatDeJeu]-?: K extends `pending${string}` ? K : never }[keyof EtatDeJeu];

/** Le manifeste : pour chaque champ transitoire, sa valeur initiale et les contextes qui le
 *  réinitialisent. SOURCE UNIQUE des clés — `FieldKey` en est DÉRIVÉ (fin de la double-liste). Le
 *  `satisfies` borne chaque clé à `keyof EtatDeJeu` ET lie `init` au type du champ : bidirectionnel
 *  (clé fantôme ou `init` mal typé = compile rouge). */
const STATE_FIELDS = {
  pendingTest: { init: null, resetOn: ['scene'] },
  // Fenêtres de Corruption d'un HÉROS (LDB 19 l.70), comme `pendingRenounce` qui les suit : la fin de rencontre d'un
  // combat quitté (`quitterLaScene` → `cloreLeCombatQuitte`) les ouvre avant la transition, la scène d'arrivée les joue. #5612
  pendingCorruption: { init: null, resetOn: [] },
  corruptionQueue: { init: [], resetOn: [] },
  pendingBargain: { init: null, resetOn: [] },
  pendingAppraise: { init: null, resetOn: [] },
  pendingAttack: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingHandGate: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingSiegeAim: { init: null, resetOn: ['scene', 'combatStart'] },
  actorAim: { init: null, resetOn: ['combatStart'] },
  actorMove: { init: null, resetOn: ['combatStart'] },
  actorAoe: { init: null, resetOn: ['combatStart'] },
  // Retour d'IHM du dernier geste refusé (`refusVisible.ts`) : per-combat/per-scène comme le
  // télégraphe `actorAim` ci-dessus — un refus prononcé dans un combat n'ouvre pas le suivant, et
  // n'entre pas dans le checkpoint d'entrée de scène (`quitterLaScene` → `autoSave`).
  refus: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingReload: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingStateRecovery: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingSteamSave: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingDefense: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingRenounce: { init: null, resetOn: [] },
  pendingMountTarget: { init: null, resetOn: ['combatStart'] },
  pendingDisengage: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingAuContact: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingGrapple: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingInteract: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingCast: { init: null, resetOn: ['combatStart'] },
  pendingCounterspell: { init: null, resetOn: ['combatStart'] },
  pendingExtendedTest: { init: null, resetOn: [] },
  /** LOT DE DÉS d'un étal (#1426) : ouvert AVANT l'écran de marché/port, refermé à sa validation. */
  pendingEtalLot: { init: null, resetOn: ['scene'] },
  pendingForceDoor: { init: null, resetOn: [] },
  // Désignation NON annulable (EDO 02 l.91) : elle survit au changement de scène jusqu'au choix.
  pendingDesignationHeros: { init: null, resetOn: [] },
  pendingCascade: { init: null, resetOn: ['scene', 'combatStart'] },
  // Pile de cascades SUSPENDUES (noyau/cascade.ts) : DOIT survivre à `scene`/`combatStart` (c'est
  // PRÉCISÉMENT à ces cadres que la suspension pousse une entrée — un reset ICI la perdrait aussitôt).
  suspendedCascades: { init: [], resetOn: [] },
  // Tests d'entretien du franchissement de jour mis en file pendant un combat (#253) — consommés par
  // `openCombatEndCascade`. Réinitialisés à chaque nouveau combat/scène (per-combat, jamais reportés).
  deferredUpkeepQueue: { init: [], resetOn: ['scene', 'combatStart'] },
  sequence: { init: null, resetOn: ['scene', 'combatStart'] },
  // La fin de séance survit au changement de scène, comme le récap de chapitre qui l'ouvre avec lui.
  finDeSeance: { init: null, resetOn: [] },
  pendingCastOpposition: { init: null, resetOn: ['combatStart'] }, // MÊME portée que l'incantation qu'elle oppose (pendingCast/pendingCounterspell) : la fenêtre ne survit pas à son Sort
  pendingHeal: { init: null, resetOn: ['combatStart'] },
  pendingSurgery: { init: null, resetOn: [] }, // hors-combat, vit DANS l'infirmerie (medic, resetOn []) — purgé avec elle
  medic: { init: null, resetOn: [] },
  pendingRest: { init: null, resetOn: [] },
  pendingCouncil: { init: null, resetOn: [] },
  pendingCleave: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingDualStrike: { init: null, resetOn: ['scene'] },
  pendingLogQueue: { init: [], resetOn: ['scene', 'combatStart'] },
  scheduledEffects: { init: [], resetOn: [] },
  pendingBattement: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingDistraire: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingManeuver: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingRun: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingFall: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingShipManeuver: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingShipBattery: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingShanty: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingApproach: { init: null, resetOn: ['scene'] },
  pendingWard: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingFocus: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingDispel: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingFrenzy: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingRoundStart: { init: null, resetOn: [] },
  preemptAiming: { init: null, resetOn: ['scene', 'combatStart'] },
  pendingFateSave: { init: null, resetOn: [] },
  pendingVictory: { init: null, resetOn: ['combatStart'] },
  // Vol terrestre en cours (#327 A5.1) : marqueur SURVIVANT à l'ouverture de combat (posé APRÈS
  // lancerLeCombat), éteint explicitement au teardown (`denouerLeVol`). Transitoire — jamais persisté.
  cargoRaid: { init: false, resetOn: ['scene'] },
  pendingLoot: { init: null, resetOn: [] },
  document: { init: null, resetOn: [] },
  previousScene: { init: null, resetOn: [] },
  // Écran Port : fermé au changement de scène (on quitte le lieu portuaire). Activités en mer :
  // transient de voyage (ne survit à rien d'autre que la confirmation → halte de nuit).
  port: { init: null, resetOn: ['scene'] },
  pendingSeaActivities: { init: null, resetOn: [] },
  // Posé à l'accostage AVANT toute transition de scène (celle-ci n'intervient qu'à la résolution du
  // choix `relacheATerre.accorder`) — aucune scène à survivre, mais transitoire de voyage comme les autres.
  pendingShoreLeave: { init: null, resetOn: [] },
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
  // Commandes d'interlude (LDB 22-23) : purgées explicitement à l'ouverture du prochain interlude
  // (`ouvrirLInterlude`), jamais par `resetFields` (elles doivent SURVIVRE au combat/aux scènes entre-temps).
  pendingOrders: { init: [], resetOn: [] },
  // Jet d'Activité d'interlude/bataille de masse : clos par `jetAnnuler('activite')`/`jetValider('activite')`, jamais
  // par un changement de scène/combat (l'interlude n'ouvre pas de combat pendant qu'une Activité est en cours).
  pendingActivity: { init: null, resetOn: [] },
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
type FieldKey = keyof typeof STATE_FIELDS;

const FIELD_KEYS = Object.keys(STATE_FIELDS) as FieldKey[];

/** Bloc complet `{ champ: init }` des champs transitoires — assemblé dans l'état initial du store. */
export function initialFields(): Pick<EtatDeJeu, FieldKey> {
  const out = {} as Pick<EtatDeJeu, FieldKey>;
  for (const k of FIELD_KEYS) {
    // `init` est une valeur PARTAGÉE du manifeste ; les array (`[]`) ET les objets (`{}`, ex.
    // `sceneInstances`) sont copiés pour qu'aucune instance de store ne mute la valeur du manifeste
    // (sinon fuite entre parties). Les primitives (bool/number/null) restent partagées sans risque.
    const v = STATE_FIELDS[k].init;
    (out as Record<FieldKey, unknown>)[k] =
      Array.isArray(v) ? [...v] : v !== null && typeof v === 'object' ? { ...v } : v;
  }
  return out;
}

/** Sous-ensemble `{ champ: init }` des champs dont `resetOn` inclut `scope` — patch de reset. */
export function resetFields(scope: ResetScope): Partial<Pick<EtatDeJeu, FieldKey>> {
  const out: Partial<Record<FieldKey, unknown>> = {};
  for (const k of FIELD_KEYS) {
    // `satisfies` narrowit les `resetOn: []` en `never[]` → on relit via le type garanti par le satisfies.
    if (!(STATE_FIELDS[k].resetOn as readonly ResetScope[]).includes(scope)) continue;
    const v = STATE_FIELDS[k].init;
    out[k] = Array.isArray(v) ? [...v] : v;
  }
  return out as Partial<Pick<EtatDeJeu, FieldKey>>;
}
