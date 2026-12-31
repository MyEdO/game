/**
 * REGISTRE DES ACTIONS — le CODE derrière `src/data/actions.json` (spec HUD « Zone 12 »).
 *
 * Trois tables, trois responsabilités, aucune logique en JSON :
 *  - `ACTION_GATES`    — les PRÉDICATS d'offre, par id. Source UNIQUE : `CombatConsole` et `turnEconomy`
 *                        les consomment (ils en tenaient chacun une dérivation manuscrite, et la
 *                        divergence a déjà coûté un bug — Détermination, commit `0e14119b`).
 *  - `ACTION_CANDIDATES` — les SÉLECTEURS impurs (listes de cibles/objets), enveloppes NOMMÉES des
 *                        fonctions existantes : aucune n'est réécrite ici.
 *  - `ENTREES_PAR_RUN` — les GESTES : le verbe du noyau qui joue chaque offre et ses arguments (#3610).
 *
 * Une offre est un geste déclaré (`Offre.geste`, `gesteDeLOffre`) : le clavier, la console, les pastilles et les hôtes
 * jouent son verbe ; le verbe de la barre juge son geste (`refusDuGeste`), dont l'offre est la projection sur ses
 * candidats (`Offre.gate`), plus
 * jamais par des closures anonymes publiées positionnellement.
 */
import { sortsAussiSansTest } from '../engine/sortsDuPnj';
import { SANS_TEST } from '../engine/sortsDuPnj';
import { catalogueDu } from '../engine/catalogueDu';
import type { Combatant } from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeCompetence, IdDeCondition } from './designations';
import { runesDormantesDe } from './defautsDeRune';
import { entityPickables } from './effets/butin';
import { auContact } from './monde/footprint';
import { effectSourcesOf } from './triggeredEffects';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { currentTargetingMode } from './targetingModes';
import { armeTientUnPion, isOutOfAction } from '../engine/poseDesEtats';
import { nomDuCritique } from './reparationEnRoute';
import { compatibleAmmo } from '../engine/items/munitions';
import { nomDeLaPanoplie } from './libelles';
import { itemLabel } from '../engine/items/don';
import { allongeDeLaPrise } from '../engine/items/reception';
import { isConsumable, usagesAuChoix, type UsageVise } from '../engine/consumables';
import { type GesteOffertPorte } from '../engine/gesteOffert';
import { libelleDeLUsage } from './verdictDeConsommation';
import { availableAttacks, attaqueImmediate, enginMene, manoeuvreSurSoiJouable, type AttackOption } from './effetsDeManoeuvre';
import { routeDuTrace } from './conduiteDeCoque';
import { DIR8_ORDER, rotateDir8 } from '../geometry/dir8';
import { selfManeuversOf } from '../engine/creatureAttacks';
import { estUneOuverture, ouvertureDuSoin } from './soin';
import { campAuContact } from './monde/combatGeometry';
import { hasWaterContainer, waterSprayCandidates } from '../engine/suffocation';
import { alliesAPorteeDeVoix } from './monde/commandTeam';
import { alliesSansBouclier } from './combat/porteBouclier';
import { controlsCombatant } from './netOwnership';
import { surfaceTientLaMain } from './modalArbiter';
import { ciblesDuGesteOffert, gestesAuGreDe } from './visee';
import type { DispellableSpell } from '../engine/dispel';
import { sortsDisponibles } from '../engine/sortsDuPnj';
import { parcheminsSus, type ParcheminPorte } from '../engine/lecture';
import { nomDuSort, sortsDuGrimoire } from '../engine/grimoire';
import { combatAdvantageSkills } from '../engine/skillCombatApps';
import { activeCombatant } from './combat/arme';
import { runesAPortee, sortsDissipables } from './combat/incantation';
import { stationsAPrendre, type StationAPrendre } from './stationABord';
import { mountablesNear, ciblesDirigees } from './mount';
import { sIncanteEnActionGratuite } from './refusDuTour';
import { servablePostes, crewPosteOf, objetsUtilisables } from './monde/shipPostes';
import { type ItemInstance, type ShipPoste, type Weapon, type WeaponLoadout } from '../engine/types';
import { pushSlot } from './siegePush';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { SelecteurDAction } from '../data/schemas/defs/combat/actions';
import { garanti } from '../lib/garanti';
import { peutDissiper } from '../engine/testDeMagie';
import { t } from '../i18n';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { aPorteeDe } from './monde/exploreNav';
import { decorInapercu, nomEnVue } from './visionDuGroupe';
import { nomDe } from '../engine/nom';
import {
  ACTION_GATES,
  type ActionCtx,
  type ActionDef,
  type ActionGate,
  armesADistance,
  armesARecharge,
  type ContexteDOffre,
  et,
  GATE_ETAT_PORTE,
  type ManeuverDef,
  no,
  secoursALaCoque,
  type SecoursALaCoque,
  voileDuContexte,
} from './gestesOfferts';

/** Les entrées de REMÈDE du registre — celles que la donnée porte au gate `etat-porte`.
 * Le catalogue peut partager des collections avec la bibliothèque vivante. Le cache garde son identité sans les geler. */
const remedesDuCatalogue = memoParIdentite((cat: Catalogue) =>
  collectionDuCatalogue('actions', cat).filter((a) => [a.gate].flat().includes(GATE_ETAT_PORTE)));

export function remedes(cat: Catalogue = catalogueDuProcessus()): ActionDef[] {
  return remedesDuCatalogue(cat);
}

/** Verdict d'offre d'une action, par son id — porte de lecture UNIQUE pour les surfaces.
 *  Le champ `gate` de l'entrée peut nommer PLUSIEURS prédicats : ils se composent par l'ET séquentiel
 *  déjà écrit (`et`) — toutes passent, sinon la PREMIÈRE raison refusée est rendue (aucune raison
 *  fabriquée). Une condition de plus sur une action = une ligne de JSON, jamais un gate composé à la main. */
export function actionGate(actionId: string, ctx: ActionCtx): ActionGate {
  const def = entreeDe('actions', actionId, catalogueDu(ctx));
  if (!def) return no({ motif: 'actionInconnue', id: actionId });
  const noms = Array.isArray(def.gate) ? def.gate : [def.gate];
  return et(...noms.map((g) => ACTION_GATES[g]))({ ...ctx, def });
}

/** Contexte des sélecteurs : impurs par nature (ils lisent le combat, parfois la scène). */
export interface ActionSelectorCtx extends ActionCtx {
  state: Jeu & Partial<CatalogueDeLaPartie>;
  /** Arme visée quand le sélecteur dépend d'une arme précise (munitions compatibles). */
  weaponUid?: string;
}

export function catalogueDuSelecteur(ctx: Pick<ActionSelectorCtx, 'state' | 'catalogue'>): Catalogue {
  return ctx.catalogue ?? catalogueDu(ctx.state ?? ctx);
}

/** Ceux que l'actif, son contenant d'eau en main (`hasWaterContainer`), peut asperger à son contact : une Créature marine de son camp
 *  hors de l'eau (`waterSprayCandidates`), et quiconque porte un effet `onAsperge`. MDG 82 l.19 ; VDM 63 l.65 */
export function ciblesAAsperger({ active, battle, scene, campaignNarratif }: Pick<ActionCtx, 'active' | 'battle' | 'scene' | 'campaignNarratif'>, cat: Catalogue): Combatant[] {
  if (!hasWaterContainer(active)) return [];
  const marines = waterSprayCandidates(active, campAuContact(scene, battle, active), cat);
  const craintLEau = (c: Combatant): boolean => effectSourcesOf(c, objetDuNarratif(campaignNarratif, cat), undefined, cat).some(({ effects }) => effects.some((e) => e.trigger === 'onAsperge'));
  return battle.combatants.filter((c) => marines.includes(c) || (c.id !== active.id && !isOutOfAction(c, cat) && auContact(scene, active, c) && craintLEau(c)));
}

/** Les Sorts que le porteur peut dissiper (`sortsDissipables`), s'il le peut (`peutDissiper`).
 *  LDB 46 l.161-165 ; ADE3 56 l.137 ; DPG 34 l.361 */
function sortsADissiper(ctx: ActionSelectorCtx): DispellableSpell[] {
  const cat = catalogueDuSelecteur(ctx);
  return peutDissiper(ctx.active, cat, true) ? sortsDissipables(ctx.state) : [];
}

/** Une manœuvre sur soi à offrir, ou celle qui mène un engin sur le tracé `trace` (`tracesAOffrir`). */
type ManoeuvreSurSoi = ManeuverDef & { trace?: string };

/** Les tracés qui s'offrent sous l'aperçu de la marche de `def` (`battle.preview`) : partir sur celui qu'il montre, son prix et ce
 *  qui reste dits, l'allonger d'un pas, ou en reprendre le dernier. EW 18 l.31-35 */
function tracesAOffrir({ battle, scene, active }: ActionSelectorCtx, def: ManeuverDef, cat: Catalogue): ManoeuvreSurSoi[] {
  const apercu = battle.preview?.kind === 'marche' && battle.preview.maneuverId === def.id ? battle.preview : undefined;
  const engin = apercu && enginMene(battle, active, def, cat);
  const route = engin && routeDuTrace(scene, battle, engin.coque, apercu.trace, cat);
  if (!apercu || !engin || !route) return [];
  const { points, cap, suites } = route, { marche } = engin;
  const pas = suites.map((trace): ManoeuvreSurSoi => {
    const [sens, virage] = trace.slice(trace.lastIndexOf(',') + 1).split(':') as ['avant' | 'arriere', string], n = Number(virage);
    const distance = t('distance.metres', { m: marche[sens] });
    return { ...def, trace, label: n
      ? t(`offre.marche.${sens}.virer`, { distance, n: Math.abs(n) * 360 / DIR8_ORDER.length, cap: t(`incantation.direction.${rotateDir8(cap, n)}`) })
      : t(`offre.marche.${sens}`, { distance }) };
  });
  return [
    ...(points ? [{ ...def, trace: apercu.trace, label: t('offre.marche.partir', { points, jauge: marche.jauge, reste: marche.points - points }) }] : []),
    ...pas,
    ...(points ? [{ ...def, trace: apercu.trace.split(',').slice(0, -1).join(','), label: t('offre.marche.reprendre') }] : []),
  ];
}

/** Les manœuvres sur soi d'`activation` que l'actif peut jouer (`manoeuvreSurSoiJouable`), chacune suivie des tracés qu'elle offre
 *  (`tracesAOffrir`). */
const manoeuvresSurSoiJouables = (ctx: ActionSelectorCtx, activation: ManeuverDef['activation']): ManoeuvreSurSoi[] => {
  const cat = catalogueDuSelecteur(ctx);
  return selfManeuversOf(ctx.active, cat).filter((m) => m.activation === activation && manoeuvreSurSoiJouable(ctx.battle, ctx.active, m, cat))
    .flatMap((def) => [def, ...tracesAOffrir(ctx, def, cat)]);
};

/** Un geste offert à l'actif, sur la cible qu'il désigne. */
interface GesteAuChoix { offert: GesteOffertPorte; cible: Combatant | undefined }
/** Les gestes offerts à l'actif pour la part du tour `cout` (l'Action sans elle), chacun sur chacune de ses cibles. */
const gestesOffertsAuCout = (ctx: ActionSelectorCtx, cout: GesteOffertPorte['effet']['gesteOffert']['cout']): GesteAuChoix[] =>
  gestesAuGreDe(ctx, ctx.active, catalogueDuSelecteur(ctx)).filter((g) => g.effet.gesteOffert.cout === cout)
    .flatMap((offert) => ciblesDuGesteOffert(ctx.battle, ctx.scene, voileDuContexte(ctx), ctx.active, offert, catalogueDuSelecteur(ctx), ctx.gameTime).map((cible) => ({ offert, cible })));

/** Les SÉLECTEURS de candidats, par id (`candidates` de `actions.json`) — enveloppes nommées des
 *  fonctions déjà écrites. */
export const ACTION_CANDIDATES: Record<SelecteurDAction, (ctx: ActionSelectorCtx) => unknown[]> = {
  'montures-adjacentes': ({ active, battle, scene, state }) => mountablesNear(state, battle, scene, active),
  /** Les stations que l'actif peut demander, à bord ou au contact d'un véhicule (`stationsAPrendre`). */
  'stations-a-prendre': (ctx) => stationsAPrendre(ctx.battle, ctx.scene, ctx.active, catalogueDuSelecteur(ctx)),
  'pieces-servables': (ctx) => servablePostes(ctx.scene, ctx.active, ctx.battle.combatants, catalogueDuSelecteur(ctx)).filter(({ poste }) => !poste.station),
  /** Celles qui nomment leur station. EW 16 l.17-31 */
  'pieces-a-bord': (ctx) => servablePostes(ctx.scene, ctx.active, ctx.battle.combatants, catalogueDuSelecteur(ctx)).filter(({ poste }) => poste.station),
  /** La pièce POUSSABLE que l'actif sert — l'entité qui porte le geste de Pousser (spec zone 4 : le
   *  geste vit sur ce qui l'offre). Le verdict d'AFFORDANCE est celui de la source unique déjà écrite
   *  (`pushSlot.show` : chef d'un engin à roues résolu, arme + affût présents, ADE II 29 l.149) — une
   *  pièce non poussable (pierrier naval) n'est donc pas un candidat, et n'ouvre aucune pastille muette.
   *  La coque, elle, se lit à la source unique de l'appartenance à un équipage (`crewPosteOf`). */
  'piece-poussable': (ctx) => {
    if (!pushSlot(ctx.active, ctx.battle.combatants, catalogueDuSelecteur(ctx)).show) return [];
    const sp = crewPosteOf(ctx.active.id, ctx.battle.combatants);
    return sp ? [sp] : [];
  },
  'cibles-soin': (ctx) => {
    const s = { ...ctx.state, battle: ctx.battle, catalogue: catalogueDuSelecteur(ctx) };
    return campAuContact(ctx.scene, ctx.battle, ctx.active).filter((c) => estUneOuverture(ouvertureDuSoin(s, ctx.active, c)));
  },
  'cibles-aspersion': (ctx) =>
    ciblesAAsperger(ctx, catalogueDuSelecteur(ctx)),
  'allies-a-portee-de-voix': ({ active, battle, scene }) => alliesAPorteeDeVoix(scene, active, battle.combatants),
  'allies-sans-bouclier-adjacents': (ctx) => alliesSansBouclier(ctx.scene, ctx.battle, ctx.active, catalogueDuSelecteur(ctx)),
  /** Les adversaires que sa monture frappe (`ciblesDirigees`). AA 67 l.33-38 */
  'cibles-de-la-monture': (ctx) => ciblesDirigees(ctx.scene, ctx.battle, ctx.active, catalogueDuSelecteur(ctx)),
  /** Dissiper est un Test de Langue (Magick) (`LDB 46 l.161-165`) : qui ne peut la tenter (`knowsCastingSkill`) n'a rien
   *  à dissiper. Le mode Dissiper (`dissipation`) s'offre une fois s'il en existe un. */
  'sorts-dissipables': sortsADissiper,
  /** Les MÊMES Sorts, chacun le candidat de son geste (`dissipation-sort` → `dissiperLeSort`, `ACTION_PORTEURS`). */
  'sorts-a-dissiper': sortsADissiper,
  /** Méthodes d'Avantage POSSÉDÉES (dédupliquées par Compétence : un Savoir groupé = une case). Le
   *  PLAFOND ne filtre plus ici : il est le verdict d'offre `avantage-sous-plafond`, qui laisse la case
   *  dessinée fermée avec sa raison — une seule source, jamais un filtre muet doublé d'un gate. */
  'competences-avantage': (ctx) =>
    [...new Map(combatAdvantageSkills(ctx.active, catalogueDuSelecteur(ctx)).map((s) => [s.skillId, s])).values()],
  /** Attaques de TRAIT qui ARMENT le clic, une cible ou un point à désigner (`attaque-trait`), et attaques IMMÉDIATES,
   *  sans cible (`attaque-zone`) : le tri se lit à la forme de ciblage de leur manœuvre (`attaqueImmediate`). L'attaque
   *  d'ARME est le geste du conduit (`attaque`), jamais une case de la grille. */
  'attaques-de-trait': (ctx) =>
    availableAttacks(ctx.scene, ctx.active, ctx.battle, catalogueDuSelecteur(ctx)).filter((a) => a.kind !== 'arme' && !attaqueImmediate(a)),
  'attaques-de-zone': (ctx) =>
    availableAttacks(ctx.scene, ctx.active, ctx.battle, catalogueDuSelecteur(ctx)).filter((a) => a.kind !== 'arme' && attaqueImmediate(a)),
  /** Les Sorts que l'actif a (`sortsDisponibles`), puis ceux qu'il lit à son grimoire (`sortsDuGrimoire`). LDB 47 l.21 */
  'sorts-du-heros': (ctx) => {
    const cat = catalogueDuSelecteur(ctx);
    return [...sortsDisponibles(ctx.active, cat), ...sortsDuGrimoire(ctx.active, cat)].map((id) => ({ id, label: nomDuSort(ctx.active, id, cat) }));
  },
  /** Ceux des `sorts-du-heros` que l'actif incante en Action gratuite. CRB 021 l.728 */
  'sorts-en-action-gratuite': (ctx) => {
    const cat = catalogueDuSelecteur(ctx);
    return ACTION_CANDIDATES['sorts-du-heros'](ctx).filter((c) => {
      const spell = entreeDe('spells', (c as { id: string }).id, cat);
      return !!spell && sIncanteEnActionGratuite(ctx.active, spell, cat);
    });
  },
  /** Les Sorts que l'actif connaît et peut aussi lancer sans Test (`sortsAussiSansTest`). EDOC 084 l.36 */
  'sorts-sans-test': (ctx) => sortsAussiSansTest(ctx.active, catalogueDuSelecteur(ctx)).map((id) => ({ id, label: nomDuSort(ctx.active, id, catalogueDuSelecteur(ctx)) })),
  parchemins: (ctx) => parcheminsSus(ctx.active, objetDuNarratif(ctx.state?.campaignNarratif, catalogueDuSelecteur(ctx))),
  /** Les runes que l'actif frappe sur les objets posés à portée de main (`runesAPortee`). DPG 34 l.441-443 */
  'runes-a-frapper': (ctx) => (ctx.state ? runesAPortee({ ...ctx.state, catalogue: catalogueDuSelecteur(ctx) }, ctx.active) : []),
  /** Les États PORTÉS, au catalogue `etats` : un marqueur narratif (`NARRATIVE_MARKERS`) n'en est pas un. La réserve de
   *  Détermination est le verdict d'offre (`determination-en-reserve`), qui dit son refus. LDB 17 l.61 ; LDB 85 */
  'etats-retirables': (ctx) => ctx.active.conditions.filter((c) => entreeDe('etats', c.id, catalogueDuSelecteur(ctx))),
  /** Les gestes que les effets de l'actif lui offrent, un par source et par cible au choix (`ciblesDuGesteOffert`) : ceux qui
   *  prennent l'Action, le Mouvement, puis les gratuits. MSRC 10 l.113 ; LDB 13 l.106 */
  'gestes-offerts': (ctx) => gestesOffertsAuCout(ctx, undefined),
  'gestes-offerts-de-mouvement': (ctx) => gestesOffertsAuCout(ctx, 'mouvement'),
  'gestes-offerts-gratuits': (ctx) => gestesOffertsAuCout(ctx, 'gratuit'),
  /** Les secours offerts au véhicule de l'actif (`secoursALaCoque`). MDG 67 l.27, MDG 68 l.24, MDG 70 l.25 */
  'etats-de-la-coque': (ctx) => secoursALaCoque({ ...ctx, catalogue: catalogueDuSelecteur(ctx) }),
  consommables: (ctx) => {
    const resolveTrapping = objetDuNarratif(ctx.state?.campaignNarratif, catalogueDuSelecteur(ctx));
    return objetsUtilisables(ctx.active, ctx.battle.combatants).filter((item) => isConsumable(item, resolveTrapping, catalogueDuSelecteur(ctx))).flatMap((objet): UsageOffert[] => {
      const usages = usagesAuChoix(objet, resolveTrapping, catalogueDuSelecteur(ctx));
      return usages.length ? usages.map((usage) => ({ objet, usage })) : [{ objet }];
    });
  },
  /** Les objets que l'actif porte : chacun se pose au sol (`poserLObjet`). */
  'objets-portes': ({ active }) => [...active.items ?? []],
  'armes-a-distance': ({ active }) => armesADistance(active),
  /** Les armes à distance qui ont un cycle de charge (`reload`) : c'est l'arme que `rechargerLArme` recharge. */
  'armes-a-recharge': (ctx) => armesARecharge(ctx.active, catalogueDuSelecteur(ctx)),
  /** Les armes de l'actif qui tiennent un pion (`armeTientUnPion`) : celles dont `mettreFinALEntrave` lève l'entrave. */
  'armes-qui-entravent': ({ active, battle }) => active.weapons.filter((w) => !!w.uid && armeTientUnPion(battle.combatants, w.uid)),
  /** Les runes capricieuses qui dorment sur ce que l'actif porte ou sert (`reveillerLaRune`). DPG 33 l.60 */
  'runes-a-reveiller': ({ active }) => runesDormantesDe(active),
  /** Les munitions compatibles de l'arme visée, ou de chaque arme à distance quand aucune n'est visée : la paire de
   *  l'arme et de sa munition, que `approvisionnerLArme` reçoit. */
  'munitions-compatibles': (ctx) => {
    const { active, weaponUid, state } = ctx;
    const cat = catalogueDuSelecteur(ctx);
    const resolveTrapping = objetDuNarratif(state?.campaignNarratif, cat);
    const visee = active.weapons.find((x) => x.uid === weaponUid);
    return (visee ? [visee] : armesADistance(active)).flatMap((arme) => compatibleAmmo(resolveTrapping, active, arme, cat).map((munition) => ({ arme, munition })));
  },
  /** Les manœuvres sur soi jouables (`manoeuvreSurSoiJouable`), celles qui prennent l'Action, puis les gratuites : leur
   *  `activation` fixe la part du tour qu'elles prennent. */
  'manoeuvres-sur-soi': (ctx) => manoeuvresSurSoiJouables(ctx, 'action'),
  'manoeuvres-sur-soi-gratuites': (ctx) => manoeuvresSurSoiJouables(ctx, 'free'),
  /** Les sets d'armes du porteur, chacun nommé par ses armes (`nomDeLaPanoplie`). */
  'sets-d-armes': (ctx) =>
    (ctx.active.loadouts ?? []).map((set) => ({ set, label: nomDeLaPanoplie(ctx.active, set, catalogueDuSelecteur(ctx)) })),
  'objets-au-sol': (ctx) => {
    const { active, state } = ctx;
    if (!state || !active.pos) return [];
    const flags = state.flags ?? {};
    const cat = catalogueDuSelecteur(ctx);
    const objetDe = objetDuNarratif(state.campaignNarratif, cat);
    return (state.scene?.entities ?? [])
      // La portée se lit à la SOURCE UNIQUE (`exploreNav.aPorteeDe`, étage compris) : ce que l'alvéole
      // propose de ramasser est exactement ce que `ramasserLObjet` acceptera.
      .filter((e) => e.kind === 'prop' && !decorInapercu(state, e) && aPorteeDe(state.scene, { ...active.pos!, altitude: active.altitude }, e, cat, allongeDeLaPrise(active, state.objetsAuSol[e.id]?.[0].enc ?? 0, cat)))
      // L'ÉPUISEMENT n'est pas une garde séparée : `entityPickables` ne rend que les feuilles des
      // actions ENCORE jouables (`actionsAuthorees` filtre les drapeaux), donc un décor épuisé sort
      // avec zéro candidat sans qu'une seconde garde ait à redire la même chose.
      .flatMap((e) => entityPickables(state.scene, e, flags, objetDe, state.objetsAuSol, cat).map((p) => ({ entityId: e.id, ...p })));
  },
};

/** Un consommable offert, et son usage quand il en a plusieurs (`usagesAuChoix`). MSRC 09 l.7-23 ; ZI 47 l.27-30 */
interface UsageOffert { objet: ItemInstance; usage?: UsageVise }

/** L'IDENTITÉ DÉCLARÉE d'un candidat : QUI le PORTE (`porteurId` — une entité du champ pour une
 *  pastille, l'objet paramètre d'une alvéole pour un geste secondaire), les PARAMÈTRES que son
 *  verbe attend, et le nom du candidat quand un même porteur en offre plusieurs (deux pièces
 *  d'une coque, deux objets d'un tas). */
export interface ActionPorteur {
  porteurId: string;
  args: ContexteDOffre;
  /** Nom du CANDIDAT (pas de l'action), quand ce n'est pas une entité du champ : ce qui le distingue des autres
   *  candidats de la même entrée. */
  label?: string;
}

/** Un PORTEUR déclaré : la fonction qui traduit un candidat en identité + arguments, et les CLÉS de case que ces
 *  arguments portent (`cles`), que le registre lit sans candidat (verrou de chargement `verifierLesClesDesignables`). */
export type PorteurDeclare = ((candidat: unknown, cat: Catalogue) => ActionPorteur | null) & { readonly cles: readonly (keyof ContexteDOffre)[] };

/** Déclare un porteur sur ses clés `cles` : ses arguments n'en portent pas d'autre (vérifié à la compilation). */
export function declarerPorteur<K extends keyof ContexteDOffre>(
  cles: readonly K[], porter: (candidat: unknown, cat: Catalogue) => (Omit<ActionPorteur, 'args'> & { args: Pick<ContexteDOffre, K> }) | null,
): PorteurDeclare {
  return Object.assign((c: unknown, cat: Catalogue) => porter(c, cat), { cles });
}

const porteurDArme = declarerPorteur(['weaponUid'], (c) => {
  const w = c as { uid: string; label?: string };
  return { porteurId: w.uid, args: { weaponUid: w.uid }, label: w.label };
});

/** Le porteur d'un Sort du héros : son id. */
const porteurDeSort = declarerPorteur(['spellId'], (c) => {
  const { id, label } = c as { id: string; label: string };
  return { porteurId: id, args: { spellId: id }, label };
});

/** Le porteur d'une manœuvre sur soi : elle-même, désignée par son id et son tracé. */
const porteurDeManoeuvreSurSoi = declarerPorteur(['maneuverId', 'trace'], (c) => {
  const { id, label, trace } = c as ManoeuvreSurSoi;
  return { porteurId: trace === undefined ? id : `${id}/${trace}`, args: { maneuverId: id, ...(trace === undefined ? {} : { trace }) }, label };
});

/** Le porteur d'une pièce à servir : sa coque, la pièce désignée par son uid. */
const porteurDePiece = declarerPorteur(['posteUid'], (c) => {
  const sp = c as { hull: Combatant; poste: ShipPoste };
  return { porteurId: sp.hull.id, args: { posteUid: sp.poste.item.uid }, label: sp.poste.item.label };
});

/** Le porteur d'un geste offert (`jouerLeGesteOffert`) : la source de l'effet, et la cible au choix. */
const porteurDeGesteOffert = declarerPorteur(['gesteOffertId', 'targetId'], (c) => {
  const { offert: { id, effet }, cible } = c as GesteAuChoix;
  return cible
    ? { porteurId: `${id}@${cible.id}`, args: { gesteOffertId: id, targetId: cible.id }, label: t('offre.gesteSurCible', { geste: effet.label, cible: nomDe(cible) }) }
    : { porteurId: id, args: { gesteOffertId: id }, label: effet.label };
});

/** Les PORTEURS, par id de SÉLECTEUR (`candidates`) : une enveloppe NOMMÉE par sélecteur, qui traduit
 *  SON candidat en identité + arguments de son geste. Même patron qu'`ENTREES_PAR_RUN` (une entrée = une
 *  forme, jamais un aiguillage par type de candidat écrit dans une surface). Aucune
 *  DEVINETTE d'identité (`o?.id ?? o?.uid`) : le registre la DÉCLARE, les deux surfaces qui offrent
 *  des candidats (pastilles du champ, gestes secondaires de la console) la LISENT. Toute action dont
 *  la surface offre par candidat doit avoir la sienne — garde `action-atteignabilite`. */
export const ACTION_PORTEURS: Partial<Record<SelecteurDAction, PorteurDeclare>> = {
  'montures-adjacentes': declarerPorteur(['targetId'], (c) => {
    const m = c as Combatant;
    return { porteurId: m.id, args: { targetId: m.id } };
  }),
  'stations-a-prendre': declarerPorteur(['shipId', 'stationId'], (c) => {
    const { vehicule, station } = c as StationAPrendre;
    return { porteurId: vehicule.id, args: { shipId: vehicule.id, stationId: station.id }, label: station.label };
  }),
  'pieces-servables': porteurDePiece,
  'pieces-a-bord': porteurDePiece,
  'piece-poussable': declarerPorteur([], (c) => {
    const sp = c as { hull: Combatant; poste: ShipPoste };
    return { porteurId: sp.hull.id, args: {}, label: sp.poste.item.label };
  }),
  'objets-au-sol': declarerPorteur(['entityId', 'pickKey'], (c) => {
    const o = c as { entityId: string; key: string; label: string };
    return { porteurId: o.entityId, args: { entityId: o.entityId, pickKey: o.key }, label: o.label };
  }),
  /** Un SORT du héros, nommé avec le Domaine où il le retient (`nomDuSort`) : c'est son id que porte
   *  l'alvéole du sort, et lui que le geste secondaire de Focalisation paramètre. */
  'sorts-du-heros': porteurDeSort,
  'sorts-en-action-gratuite': porteurDeSort,
  /** Un Sort que le porteur lance sans Test (`incanterLeSort`). EDOC 084 l.36 */
  'sorts-sans-test': declarerPorteur(['spellId', 'itemUid'], (c) => { const { id, label } = c as { id: string; label: string }; return { porteurId: id, args: { spellId: id, itemUid: SANS_TEST }, label }; }),
  /** Un parchemin du porteur et un Sort qu'il porte (`incanterLeSort`). ADE II 21 l.418 ; LRCC 21 l.334 */
  parchemins: declarerPorteur(['spellId', 'itemUid'], (c, cat) => {
    const { item, sort, recueil } = c as ParcheminPorte;
    const label = itemLabel(item, cat);
    return { porteurId: recueil ? `${item.uid}/${sort}` : item.uid, args: { spellId: sort, itemUid: item.uid }, label: recueil ? t('objet.sortDeLObjet', { objet: label, sort: refLabel('spells', { id: sort }, undefined, cat) }) : label };
  }),
  /** Une rune et l'objet posé où elle se frappe (`incanterLeSort`). DPG 34 l.441-443 */
  'runes-a-frapper': declarerPorteur(['spellId', 'itemUid'], (c, cat) => {
    const { item, sort } = c as ParcheminPorte;
    return { porteurId: `${item.uid}/${sort}`, args: { spellId: sort, itemUid: item.uid }, label: garanti(entreeDe('spells', sort, cat), sort, 'rune').label };
  }),
  /** Une ARME à distance : son `uid` porte le candidat (l'alvéole de recharge en est paramétrée). */
  'armes-a-distance': porteurDArme,
  'armes-a-recharge': porteurDArme,
  'armes-qui-entravent': porteurDArme,
  /** Une rune endormie et l'objet qui la porte (`reveillerLaRune`). DPG 33 l.60 */
  'runes-a-reveiller': declarerPorteur(['itemUid', 'qualityId'], (c, cat) => {
    const { item, rune } = c as ReturnType<typeof runesDormantesDe>[number];
    return { porteurId: `${item.uid}/${rune}`, args: { itemUid: item.uid, qualityId: rune }, label: garanti(entreeDe('qualities', rune, cat), rune, 'rune').label };
  }),
  /** Une ATTAQUE de trait : son id porte le candidat, et c'est lui que `armerLAttaque` arme. */
  'attaques-de-trait': declarerPorteur(['attackId'], (c) => {
    const a = c as AttackOption;
    return { porteurId: a.id, args: { attackId: a.id }, label: a.label };
  }),
  /** Une MUNITION d'une arme à distance : la paire que `approvisionnerLArme` reçoit. */
  'munitions-compatibles': declarerPorteur(['ammoUid', 'weaponUid'], (c) => {
    const { arme, munition } = c as { arme: Weapon; munition: ItemInstance };
    return { porteurId: munition.uid, args: { ammoUid: munition.uid, weaponUid: arme.uid }, label: munition.label };
  }),
  /** Un allié à asperger (`aspergerDEau`) : une entité du champ. */
  'cibles-aspersion': declarerPorteur(['targetId'], (c) => {
    const cible = c as Combatant;
    return { porteurId: cible.id, args: { targetId: cible.id } };
  }),
  /** Un allié à qui transmettre le Momentum (`transmettreLeMomentum`). CRB 037 l.29 */
  'allies-a-portee-de-voix': declarerPorteur(['targetId'], (c) => {
    const allie = c as Combatant;
    return { porteurId: allie.id, args: { targetId: allie.id } };
  }),
  /** Un allié adjacent sans bouclier à qui prêter les PA du sien (`transmettreLaProtection`). CRB 021 l.592 */
  'allies-sans-bouclier-adjacents': declarerPorteur(['targetId'], (c) => {
    const allie = c as Combatant;
    return { porteurId: allie.id, args: { targetId: allie.id } };
  }),
  /** L'adversaire que la monture attaque (`dirigerLaMonture`). AA 67 l.33-38 */
  'cibles-de-la-monture': declarerPorteur(['targetId'], (c) => {
    const cible = c as Combatant;
    return { porteurId: cible.id, args: { targetId: cible.id } };
  }),
  /** Une méthode d'Avantage : sa Compétence (`gagnerLAvantage`). */
  'competences-avantage': declarerPorteur(['skillId'], (c, cat) => {
    const { skillId } = c as { skillId: IdDeCompetence };
    return { porteurId: skillId, args: { skillId }, label: entreeDe('skills', skillId, cat)?.label };
  }),
  /** Une manœuvre sur soi (`manoeuvrerSurSoi`). */
  'manoeuvres-sur-soi': porteurDeManoeuvreSurSoi,
  'manoeuvres-sur-soi-gratuites': porteurDeManoeuvreSurSoi,
  /** Un Sort à dissiper, par son lanceur (`dissiperLeSort`). */
  'sorts-a-dissiper': declarerPorteur(['spellId', 'casterId'], (c) => {
    const d = c as DispellableSpell;
    return { porteurId: `${d.spellId}@${d.casterId}`, args: { spellId: d.spellId, casterId: d.casterId }, label: d.label };
  }),
  /** Un consommable du porteur, dans l'un de ses usages s'il en a plusieurs (`utiliserLObjet`). */
  consommables: declarerPorteur(['itemUid', 'usage'], (c, cat) => {
    const { objet, usage } = c as UsageOffert;
    return {
      porteurId: objet.uid, args: { itemUid: objet.uid, ...(usage ? { usage } : {}) },
      label: usage ? t('offre.usage', { objet: objet.label, usage: libelleDeLUsage(usage, cat) }) : objet.label,
    };
  }),
  /** Un objet du porteur à poser au sol (`poserLObjet`). */
  'objets-portes': declarerPorteur(['itemUid'], (c, cat) => {
    const objet = c as ItemInstance;
    return { porteurId: objet.uid, args: { itemUid: objet.uid }, label: itemLabel(objet, cat) };
  }),
  /** Un set d'armes du porteur (`prendreLaPanoplie`). */
  'sets-d-armes': declarerPorteur(['loadoutId'], (c) => {
    const { set, label } = c as { set: WeaponLoadout; label: string };
    return { porteurId: set.id, args: { loadoutId: set.id }, label };
  }),
  /** Un État porté (`depenserLaDetermination(…, 'retirerUnEtat', id)`) : la pastille de l'État. */
  'etats-retirables': declarerPorteur(['conditionId'], (c, cat) => {
    const etat = c as { id: IdDeCondition };
    return { porteurId: etat.id, args: { conditionId: etat.id }, label: entreeDe('etats', etat.id, cat)?.label };
  }),
  'gestes-offerts': porteurDeGesteOffert,
  'gestes-offerts-de-mouvement': porteurDeGesteOffert,
  'gestes-offerts-gratuits': porteurDeGesteOffert,
  /** Le secours d'un marin à un État ou à un Critique de son véhicule (`seRemettre`), et les Rounds qu'il y a déjà consacrés. */
  'etats-de-la-coque': declarerPorteur(['crewId', 'afflictionId', 'shipId'], (c, cat) => {
    const { marin, coque, affliction } = c as SecoursALaCoque;
    const def = entreeDe('etats', affliction, cat);
    const rounds = def?.recover?.rounds;
    return {
      porteurId: `${affliction}@${marin.id}`, args: { crewId: marin.id, afflictionId: affliction, shipId: coque.id },
      label: t('offre.secours', { etat: def?.label ?? nomDuCritique(affliction, cat), marin: nomDe(marin), effort: rounds ? t('offre.secours.rounds', { faits: marin.tache?.etat === affliction ? marin.tache.rounds : 0, rounds }) : '' }),
    };
  }),
  /** Une attaque de ZONE : `lancerLAttaqueDeZone` la résout par son `id`. */
  'attaques-de-zone': declarerPorteur(['attackId'], (c) => {
    const a = c as AttackOption;
    return { porteurId: a.id, args: { attackId: a.id }, label: a.label };
  }),
};


/** L'offre de `def` sur `args` est-elle armée ? Son intention est celle que vise le siège (`localIntent`), ou le mode
 *  qu'elle arme (`armed`, son `mode`) est celui du combat, sur le sort élu (`selectedSpellId`) et l'objet où il se lit
 *  (`selectedSupportUid`) quand elle en désigne un ; ou l'aperçu de marche est celui de sa manœuvre. */
export function offreArmee(etat: Pick<Jeu, 'battle' | 'localIntent'>, def: ActionDef, args: ContexteDOffre = {}): boolean {
  const b = etat.battle;
  if (b?.preview?.kind === 'marche' && args.maneuverId === b.preview.maneuverId && args.trace === undefined) return true;
  if (def.intent && etat.localIntent?.actionId === def.id) return true;
  return !!def.armed && !!b && b.action === def.mode && (!args.spellId || (b.selectedSpellId === args.spellId && b.selectedSupportUid === args.itemUid && !!b.sortLibre === (def.run === 'incanterEnActionGratuite')));
}

/** Ce que l'acte prend dans l'économie du tour, en toutes lettres, dit à l'endroit du geste (spec HUD zone 4 :
 *  « coût de l'Action affiché »). `null` = rien à annoncer. */
export function actionCostLabel(economie: ActionDef['coutAction']): string | null {
  return economie === 'aucun' ? null : t(`acost.${economie}`);
}

/** L'état de la BARRE de l'actif (#2898) — verdict UNIQUE, lu par la console et par l'hôte texte :
 *  • `spectatrice` — personne n'agit (pause de Round, combat clos), ou l'actif n'est pas piloté par ce siège
 *    (`controlsCombatant` : ennemi, Auto-combat, autre siège coop) ;
 *  • `tenue` — une surface partagée tient la main (`surfaceTientLaMain` : modale, fenêtre hors-modale qui se
 *    déclare `tientLaMain`, surface hors `pending*`) ;
 *  • `ouverte` — l'actif joue ses offres (`offresDeLActif`). */
export type EtatDeLaBarre =
  | { forme: 'ouverte'; active: Combatant; battle: BattleState }
  | { forme: 'spectatrice' | 'tenue'; raison: RaisonDuRefus };

export function etatDeLaBarre(s: Jeu): EtatDeLaBarre {
  const battle = s.battle;
  const active = battle && !battle.over ? activeCombatant(battle) : undefined;
  if (!battle || !active) return { forme: 'spectatrice', raison: { motif: 'personneNAgit' } };
  if (!controlsCombatant(s, active)) return { forme: 'spectatrice', raison: { motif: 'nonPilote', qui: garanti(nomEnVue(s, active.id), active.id, 'nom de l’actif') } };
  if (surfaceTientLaMain(s)) return { forme: 'tenue', raison: { motif: 'mainTenue' } };
  return { forme: 'ouverte', active, battle };
}

/** Les actions d'INTERLUDE du ciblage COURANT : les entrées `surface: 'interlude'` dont le `mode` est celui
 *  que rend l'aiguilleur (`currentTargetingMode`). Ce sont les SORTIES d'un ciblage par la carte ; la touche
 *  d'annulation ne prend que celles qui portent `exitSafe`. Aucune : mode ordinaire (attaque, cast, soin…). */
export function currentInterludeActions(get: () => Jeu & Partial<CatalogueDeLaPartie>): ActionDef[] {
  const modeId = currentTargetingMode(get).id;
  return collectionDuCatalogue('actions', catalogueDu(get())).filter((a) => a.surface === 'interlude' && a.mode === modeId);
}
