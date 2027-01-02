/**
 * REGISTRE DES ACTIONS — le CODE derrière `src/data/actions.json` (spec HUD « Zone 12 »).
 *
 * Deux tables, deux responsabilités, aucune logique en JSON :
 *  - `ACTION_GATES`    — les PRÉDICATS d'offre, par id. Source UNIQUE : `CombatConsole` et `turnEconomy`
 *                        les consomment (ils en tenaient chacun une dérivation manuscrite, et la
 *                        divergence a déjà coûté un bug — Détermination, commit `0e14119b`).
 *  - `ACTION_CANDIDATES` — les SÉLECTEURS impurs (listes de cibles/objets), enveloppes NOMMÉES des
 *                        fonctions existantes : aucune n'est réécrite ici.
 * Les GESTES qui jouent les offres vivent à part (`ENTREES_PAR_RUN`, `verbesDeLaBarre.ts`, #3610).
 *
 * Une offre est un geste déclaré (`Offre.geste`, `gesteDeLOffre`) : le clavier, la console, les pastilles et les hôtes
 * jouent son verbe ; le verbe de la barre juge son geste (`refusDuGeste`), dont l'offre est la projection sur ses
 * candidats (`Offre.gate`), plus
 * jamais par des closures anonymes publiées positionnellement.
 */
import { sortsAussiSansTest } from '../engine/sortsDuPnj';
import { catalogueDu } from '../engine/catalogueDu';
import type { Combatant} from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { runesDormantesDe } from './defautsDeRune';
import { entityPickables } from './effets/butin';
import { auContact } from './monde/footprint';
import { effectSourcesOf } from './triggeredEffects';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import {
  currentTargetingMode,
} from './targetingModes';
import { armeTientUnPion, isOutOfAction } from '../engine/poseDesEtats';
import { compatibleAmmo } from '../engine/items/munitions';
import { nomDeLaPanoplie } from './libelles';
import { allongeDeLaPrise } from '../engine/items/reception';
import { isConsumable, usagesAuChoix} from '../engine/consumables';
import { type GesteOffertPorte } from '../engine/gesteOffert';
import { availableAttacks, attaqueImmediate, enginMene, manoeuvreSurSoiJouable} from './effetsDeManoeuvre';
import { routeDuTrace } from './conduiteDeCoque';
import { DIR8_ORDER, rotateDir8 } from '../geometry/dir8';
import { selfManeuversOf } from '../engine/creatureAttacks';
import { estUneOuverture, ouvertureDuSoin } from './soin';
import { campAuContact } from './monde/combatGeometry';
import { hasWaterContainer, waterSprayCandidates } from '../engine/suffocation';
import { alliesAPorteeDeVoix, alliesAEncourager } from './monde/commandTeam';
import { alliesSansBouclier } from './combat/porteBouclier';
import { controlsCombatant } from './netOwnership';
import { surfaceTientLaMain } from './modalArbiter';
import { ciblesDuGesteOffert, gestesAuGreDe } from './visee';
import type { DispellableSpell } from '../engine/dispel';
import { sortsDisponibles } from '../engine/sortsDuPnj';
import { parcheminsSus} from '../engine/lecture';
import { nomDuSort, sortsDuGrimoire } from '../engine/grimoire';
import { combatAdvantageSkills } from '../engine/skillCombatApps';
import { activeCombatant } from './combat/arme';
import { sortsDissipables } from './combat/incantation';
import { runesAPortee } from './combat/supportDuSort';
import { stationsAPrendre} from './stationABord';
import { mountablesNear, ciblesDirigees } from './mount';
import { sIncanteEnActionGratuite, refusHorsDAction } from './refusDuTour';
import { servablePostes, crewPosteOf, objetsUtilisables } from './monde/shipPostes';
import { pushSlot } from './siegePush';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RunDAction, SelecteurDAction } from '../data/schemas/defs/combat/actions';
import { garanti } from '../lib/garanti';
import { peutDissiper } from '../engine/testDeMagie';
import { t } from '../i18n';
import { aPorteeDe } from './monde/exploreNav';
import { decorInapercu, nomEnVue } from './visionDuGroupe';
import {
  ACTION_GATES,
  type ActionCtx,
  type ActionDef,
  type ActionGate,
  armesADistance,
  armesARecharge,
  type ContexteDOffre,
  et,
  etatDeclare,
  type ManeuverDef,
  no,
  voileDuContexte,
  lieuDuContexte,
} from './gestesOfferts';
import { competencesDeDefense } from './combat/choixDeDefense';
import { noyesASecourir } from './nage';
import { armeDuCoupDeGrace } from './combat/resolution';
import { type GesteAuChoix, type ManoeuvreSurSoi, type UsageOffert } from './porteursDAction';
import { secoursALaCoque} from './combat/secoursALaCoque';
import { regleDElanJoue } from '../engine/elan';
import { activeLoadout } from '../engine/items/lots';
import { COND } from '../engine/etatsNommes';

/** Les \`run\` des offres jouées hors de la barre ouverte (`etatDeLaBarre`) et du tour de leur siège : la pause de Round, la
 *  levée de main, la sortie d'un interlude. Leurs gates les jugent, puis le verbe qu'elles déclarent, avec sa route. #3610 */
const HORS_DE_LA_BARRE: ReadonlySet<RunDAction> = new Set<RunDAction>([
  'lancerLeRound',
  'leverLaMain',
  'fermerLeBalayage',
  'renoncerALaSecondeFrappe',
  'renoncerALaCarte',
  'renoncerALaZone',
  'renoncerAuSortJete',
  'validerLaDesignation',
  'desarmerLaBatterie',
  'resterSurPlace',
]);

/** L'offre de `run` est-elle un geste du tour de l'actif, refusé hors de la barre ouverte ? #3610 */
export const estDeLaBarre = (run: RunDAction): boolean => !HORS_DE_LA_BARRE.has(run);

/** Verdict d'offre d'une action, par son id — porte de lecture UNIQUE pour les surfaces.
 *  Le champ `gate` de l'entrée peut nommer PLUSIEURS prédicats : ils se composent par l'ET séquentiel
 *  déjà écrit (`et`) — toutes passent, sinon la PREMIÈRE raison refusée est rendue (aucune raison
 *  fabriquée). Une condition de plus sur une action = une ligne de JSON, jamais un gate composé à la main.
 *  Hors de combat, l'actif n'a de geste de la barre que la dépense qui retire son Inconscient et la fin de son tour.
 *  LDB 16 l.113, l.117 ; CRB 042 l.131, l.137 */
export function actionGate(actionId: string, ctx: ActionCtx): ActionGate {
  const def = entreeDe('actions', actionId, catalogueDu(ctx));
  if (!def) return no({ motif: 'actionInconnue', id: actionId });
  if (def.run && estDeLaBarre(def.run) && def.run !== 'terminerLeTour' && !(def.run === 'retirerUnEtat' && ctx.args?.conditionId === COND.inconscient)) {
    const refus = refusHorsDAction(ctx.active, catalogueDu(ctx));
    if (refus) return no(refus);
  }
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
  const marines = waterSprayCandidates(active, campAuContact(scene, battle, active, cat), cat);
  const craintLEau = (c: Combatant): boolean => effectSourcesOf(c, objetDuNarratif(campaignNarratif, cat), undefined, cat, 'onAsperge').length > 0;
  return battle.combatants.filter((c) => marines.includes(c) || (c.id !== active.id && !isOutOfAction(c, cat) && auContact(scene, active, c, cat) && craintLEau(c)));
}

/** Les Sorts que le porteur peut dissiper (`sortsDissipables`), s'il le peut (`peutDissiper`).
 *  LDB 46 l.161-165 ; ADE3 56 l.137 ; DPG 34 l.361 */
function sortsADissiper(ctx: ActionSelectorCtx): DispellableSpell[] {
  const cat = catalogueDuSelecteur(ctx);
  return peutDissiper(ctx.active, cat, true) ? sortsDissipables(ctx.state) : [];
}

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

/** Les gestes offerts à l'actif pour la part du tour `cout` (l'Action sans elle), chacun sur chacune de ses cibles. */
const gestesOffertsAuCout = (ctx: ActionSelectorCtx, cout: GesteOffertPorte['effet']['gesteOffert']['cout']): GesteAuChoix[] =>
  gestesAuGreDe(lieuDuContexte(ctx), ctx.active, catalogueDuSelecteur(ctx)).filter((g) => g.effet.gesteOffert.cout === cout)
    .flatMap((offert) => ciblesDuGesteOffert(ctx.battle, ctx.scene, voileDuContexte(ctx), ctx.active, offert, catalogueDuSelecteur(ctx), ctx.gameTime).map((cible) => ({ offert, cible })));

/** Les SÉLECTEURS de candidats, par id (`candidates` de `actions.json`) — enveloppes nommées des
 *  fonctions déjà écrites. */
export const ACTION_CANDIDATES: Record<SelecteurDAction, (ctx: ActionSelectorCtx) => unknown[]> = {
  'montures-adjacentes': ({ active, battle, scene, state }) => mountablesNear(state, battle, scene, active, catalogueDu(state)),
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
    const sp = crewPosteOf(ctx.active.id, ctx.battle.combatants, catalogueDu(ctx));
    return sp ? [sp] : [];
  },
  'cibles-soin': (ctx) => {
    const s = { ...ctx.state, battle: ctx.battle, catalogue: catalogueDuSelecteur(ctx) };
    return campAuContact(ctx.scene, ctx.battle, ctx.active, s.catalogue).filter((c) => estUneOuverture(ouvertureDuSoin(s, ctx.active, c)));
  },
  'cibles-noyees': (ctx) => noyesASecourir(ctx.scene, ctx.battle, ctx.active, catalogueDuSelecteur(ctx)),
  'cibles-aspersion': (ctx) =>
    ciblesAAsperger(ctx, catalogueDuSelecteur(ctx)),
  /** Les Inconscients que l'actif peut tuer sans jet (`armeDuCoupDeGrace`). LDB 18 l.36 ; AA 46 l.9 ; CRB 036 l.185 */
  'inconscients-a-achever': (ctx) => {
    const { state, battle, active } = ctx;
    if (!state) return [];
    const s = { ...state, battle, catalogue: catalogueDuSelecteur(ctx) };
    return battle.combatants.filter((c) => armeDuCoupDeGrace(() => s, active, c));
  },
  'allies-a-portee-de-voix': (ctx) => alliesAPorteeDeVoix(ctx.scene, ctx.active, ctx.battle.combatants, catalogueDuSelecteur(ctx)),
  /** Ceux que l'encouragement touche. LDB 09 l.124 ; CRB 037 l.27 */
  'allies-a-encourager': (ctx) => {
    const cat = catalogueDuSelecteur(ctx);
    return regleDElanJoue('commandementDuLDB', cat) ? alliesAPorteeDeVoix(ctx.scene, ctx.active, ctx.battle.combatants, cat) : alliesAEncourager(ctx.scene, ctx.active, ctx.battle.combatants, etatDeclare(ctx.def), cat);
  },
  'allies-sans-bouclier-adjacents': (ctx) => alliesSansBouclier(ctx.scene, ctx.battle, ctx.active, catalogueDuSelecteur(ctx)),
  /** Les adversaires que sa monture frappe (`ciblesDirigees`). AA 67 l.33-38 */
  'cibles-de-la-monture': (ctx) => ciblesDirigees(ctx.scene, ctx.battle, ctx.active, catalogueDuSelecteur(ctx)),
  /** Dissiper est un Test de Langue (Magick) (`LDB 46 l.161-165`) : qui ne peut la tenter (`knowsCastingSkill`) n'a rien
   *  à dissiper. Le mode Dissiper (`dissipation`) s'offre une fois s'il en existe un. */
  'sorts-dissipables': sortsADissiper,
  /** Les MÊMES Sorts, chacun le candidat de son geste (`dissipation-sort` → `dissiperLeSort`, `ACTION_PORTEURS`). */
  'sorts-a-dissiper': sortsADissiper,
  /** Les Compétences dont l'actif peut se défendre (`competencesDeDefense`). LDB 13 l.108-110 ; CRB 034 l.43-45 */
  'competences-de-defense': (ctx) => competencesDeDefense(ctx.battle, ctx.active, catalogueDuSelecteur(ctx)),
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
    return objetsUtilisables(ctx.active, ctx.battle.combatants, catalogueDu(ctx)).filter((item) => isConsumable(item, resolveTrapping, catalogueDuSelecteur(ctx))).flatMap((objet): UsageOffert[] => {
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
  /** Les sets d'armes que le porteur n'a pas en main, chacun nommé par ses armes (`nomDeLaPanoplie`). */
  'sets-d-armes': (ctx) =>
    (ctx.active.loadouts ?? []).filter((set) => set.id !== activeLoadout(ctx.active)?.id).map((set) => ({ set, label: nomDeLaPanoplie(ctx.active, set, catalogueDuSelecteur(ctx)) })),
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
