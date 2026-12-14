/**
 * VUE d'acteur (`ActorView`) et CONTEXTE d'évaluation d'une `Condition` — SOURCE UNIQUE, côté moteur.
 *
 * Une seule projection d'un Combattant vers l'algèbre `Condition` : Flows de combat, gates d'effet
 * déclenché et VERROUS d'État (`ConditionInstance.lockedUntil`, LDB 18) évaluent leurs prédicats
 * contre la MÊME vue. Un sujet que la vue ne porte pas ne s'évalue jamais à une valeur par défaut
 * muette : il est refusé AU PARSE (`data/schemas/grammaire/mecanique.ts`).
 *
 * `noyau/combat/flowEval.ts` compose ce constructeur et l'enrichit du contexte de RÉSOLUTION (DR,
 * localisation, géométrie d'arène) que seul le combat connaît.
 */
import { elanDe } from './elan';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { tableTotale } from '../lib/tableTotale';
import { type Combatant, CHAR_KEYS } from './types';
import { effectiveChar } from './characteristics';
import { SIZE_ORDER, cranDeTaille, effectiveSize } from './size';
import { campOf } from './relations';
import { aggregateCapabilities, chaosDomainOf } from './combatFeatures/dispatch';
import { aPassifVisible } from './trauma';
import { groupesDe } from './groups';
import { immunityTypes } from './traits/dispatch';
import { isPsychImmune, PSY, sousPeur } from './psychology';
import type { ActorView, ConditionCtx } from './flowCore';
import { effectiveTalents } from './talentEffects';
import { estNavire } from './coque';

/** Vue d'un combattant pour les Conditions d'acteur (`compare`/`relation`/`has`/`capability`) : PB +
 *  Taille/Avantage + camp + appartenances (Groupes/Talents/Traits) + valeur d'États par nom + niveau des
 *  Capacités de combat agrégées. */
export function buildActorView(c: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): ActorView | undefined {
  if (!c) return undefined;
  const chaosDomain = chaosDomainOf(c, cat);
  const vue: ActorView = {
    id: c.id, woundsCurrent: c.wounds.current, woundsMax: c.wounds.max, size: SIZE_ORDER[effectiveSize(c.size)],
    cranDeTaille: cranDeTaille(c.size, cat),
    advantage: elanDe(c), camp: campOf(c),
    groups: groupesDe(c, cat), talents: effectiveTalents(c, cat).map((t) => ({ id: t.talentId, spec: t.spec })), traits: (c.traits ?? []).map((t) => t.id), immunities: immunityTypes(c.traits, cat),
    conditions: Object.fromEntries((c.conditions ?? []).map((x) => [x.id, x.value ?? 1])), capabilities: aggregateCapabilities(c, cat),
    ...(chaosDomain ? { chaosDomain } : {}),
    // États psy ACTIFS : ni un trait ciblé RÉSISTÉ (`active:false`), ni une Peur surmontée. LDB 21 l.25
    psych: (c.psychState ?? []).filter((p) => (p.type === PSY.peur ? sousPeur(p) : p.active !== false)).map((p) => p.type),
    chars: tableTotale(CHAR_KEYS, (k) => effectiveChar(c, k, cat)),
    navire: estNavire(c, cat),
    horsDeSonTerrain: c.offTerrain === true,
  };
  // `visiblePassive` est PARESSEUX : `aPassifVisible` rebalaie tout le collecteur `passiveMods`
  // (séquelles, maladies, faim/soif, ivresse…), et une seule famille de `Condition` le lit. La vue se
  // rebâtit à CHAQUE évaluation de Condition — l'accesseur ne balaie qu'au premier accès, et mémoïse
  // pour les suivants. `enumerable` : la vue reste copiable à plat (`{...vue}`) sans perdre le champ.
  let visible: boolean | undefined;
  Object.defineProperty(vue, 'visiblePassive', {
    get: () => (visible ??= aPassifVisible(c, cat)),
    enumerable: true,
    configurable: true,
  });
  // Paresseux pour la même raison : une seule famille de `Condition` le lit. CRB 115 l.136
  let immunise: boolean | undefined;
  Object.defineProperty(vue, 'immunitePsychologique', {
    get: () => (immunise ??= isPsychImmune(c, undefined, cat)),
    enumerable: true,
    configurable: true,
  });
  return vue;
}

/**
 * Contexte d'évaluation d'un VERROU d'État (`lockedUntil`, LDB 18) : le porteur est à la fois la CIBLE
 * et le référent du prédicat — un verrou est une propriété de CELUI qui porte l'État. Ce que ce
 * contexte garantit est exactement ce que le parse admet ; le reste (drapeaux de scène, horloge,
 * bourse, groupe) est REFUSÉ à l'authoring plutôt qu'évalué faux en silence.
 */
export function conditionLockCtx(c: Combatant, cat: Catalogue = catalogueDuProcessus()): ConditionCtx {
  const vue = buildActorView(c, cat);
  return { flags: {}, gameTime: 0, target: vue, caster: vue };
}
