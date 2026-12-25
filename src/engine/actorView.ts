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
import { isStructure } from './structures';
import { elanDe } from './elan';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { tableTotale } from '../lib/tableTotale';
import { type Combatant, CHAR_KEYS, type EffectSource } from './types';
import { effectiveChar } from './characteristics';
import { etatDeLaJauge, jaugesTenues } from './jauges';
import { SIZE_ORDER, cranDeTaille, effectiveSize } from './size';
import { campOf, estUnHeros } from './relations';
import { aggregateCapabilities, chaosDomainOf } from './combatFeatures/dispatch';
import { aPassifVisible } from './trauma';
import { groupesDe } from './groups';
import { actorStatus } from './social';
import { ECHELONS_DE_STATUT } from './money';
import { immunityTypes } from './traits/dispatch';
import { afflictionsDe, isPsychImmune, PSY, sousPeur } from './psychology';
import { isProfane } from './corruption';
import type { ActorView, ConditionCtx } from './flowCore';
import { effectiveTalents } from './talentEffects';
import { estNavire } from './coque';
import { estAVoiles } from './shipBuild';
import { competencesTenues } from './competencesTenues';
import { possesses, skillBaseValue } from './skills';
import { sourcesDArmureA } from './armourBypass';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { effectiveWeaponDamage } from './weaponDamage';
import { armeAPoudre } from './oups';
import { weaponIdentity } from './items';
import { effetsAgissants } from './suspension';

/** Pose le champ `cle` de la vue en PARESSEUX : `calcul` ne tourne qu'au premier accès, puis se mémoïse.
 *  La vue se rebâtit à CHAQUE évaluation de Condition, et ces champs ne sont lus que par une famille.
 *  `enumerable` : la vue reste copiable à plat (`{...vue}`) sans perdre le champ. */
function paresseux<K extends keyof ActorView>(vue: ActorView, cle: K, calcul: () => ActorView[K]): void {
  let memo: { v: ActorView[K] } | undefined;
  Object.defineProperty(vue, cle, { get: () => (memo ??= { v: calcul() }).v, enumerable: true, configurable: true });
}

/** Les États de `c` dont des pions sont dus à des sorts lancés, chacun avec ces sorts. EDOC 13 l.443 */
export const sortsDesEtatsDe = (c: Pick<Combatant, 'conditions'>): [string, EffectSource[]][] =>
  (c.conditions ?? []).flatMap((x): [string, EffectSource[]][] => {
    const sorts = (x.pionsLies ?? []).flatMap((p) => (p.source?.lancer ? [p.source] : []));
    return sorts.length ? [[x.id, sorts]] : [];
  });

/** Vue d'un combattant pour les Conditions d'acteur (`compare`/`relation`/`has`/`capability`) : PB +
 *  Taille/Avantage + camp + appartenances (Groupes/Talents/Traits) + valeur d'États par nom + niveau des
 *  Capacités de combat agrégées. */
export function buildActorView(c: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): ActorView | undefined {
  if (!c) return undefined;
  const chaosDomain = chaosDomainOf(c, cat);
  const sortsDesEtats = sortsDesEtatsDe(c);
  const vue: ActorView = {
    id: c.id, woundsCurrent: c.wounds.current, woundsMax: c.wounds.max, size: SIZE_ORDER[effectiveSize(c.size)],
    cranDeTaille: cranDeTaille(c.size, cat),
    advantage: elanDe(c), camp: campOf(c),
    groups: groupesDe(c, cat), talents: effectiveTalents(c, cat).map((t) => ({ id: t.talentId, spec: t.spec })), traits: (c.traits ?? []).map((t) => t.id), immunities: immunityTypes(c.traits, cat),
    armes: c.weapons.map(weaponIdentity),
    conditions: Object.fromEntries((c.conditions ?? []).map((x) => [x.id, x.value ?? 1])), capabilities: aggregateCapabilities(c, cat),
    ...(sortsDesEtats.length ? { sortsDesEtats: Object.fromEntries(sortsDesEtats) } : {}),
    ...(chaosDomain ? { chaosDomain } : {}),
    // États psy ACTIFS : ni un trait ciblé RÉSISTÉ (`active:false`), ni une Peur surmontée. LDB 21 l.25
    psych: afflictionsDe(c, cat).filter((p) => (p.type === PSY.peur ? sousPeur(p) : p.active !== false)).map((p) => p.type),
    chars: tableTotale(CHAR_KEYS, (k) => effectiveChar(c, k, cat)),
    navire: estNavire(c, cat),
    voiles: estAVoiles(c, cat),
    structure: isStructure(c),
    personnageJoueur: estUnHeros(c),
    horsDeSonTerrain: c.offTerrain === true,
    ...(c.dosesDuJour ? { dosesDuJour: c.dosesDuJour } : {}),
  };
  paresseux(vue, 'objetsAgissants', () => effetsAgissants(c).flatMap((e) => (e.source?.kind === 'objet' ? [e.source.id] : [])));
  // `aPassifVisible` rebalaie tout le collecteur `passiveMods` (séquelles, maladies, faim/soif, ivresse…).
  paresseux(vue, 'visiblePassive', () => aPassifVisible(c, cat));
  paresseux(vue, 'immunitePsychologique', () => isPsychImmune(c, undefined, cat)); // CRB 115 l.136
  paresseux(vue, 'profane', () => isProfane(c, cat)); // LDB 48 l.393
  // La meilleure spécialisation POSSÉDÉE de chaque Compétence, 0 sans aucune. LDB 09 l.17, l.25, l.30
  paresseux(vue, 'competences', () => tableTotale(collectionDuCatalogue('skills', cat).map((s) => s.id), (id) => {
    const instances = competencesTenues(c).filter((s) => s.id === id);
    const designees = instances.length > 0 ? instances.map((s) => ({ id, spec: s.spec })) : [{ id }];
    return Math.max(0, ...designees.filter((r) => possesses(c, r, cat)).map((r) => skillBaseValue(c, { skill: r }, cat)));
  }));
  paresseux(vue, 'armureDuCorps', () => sourcesDArmureA(c, 'corps', cat).filter((a) => a.portee).reduce((n, a) => n + a.pa, 0));
  paresseux(vue, 'armureDeMetal', () => LOCALISATIONS_DE_COUP.flatMap((loc) => sourcesDArmureA(c, loc, cat)).filter((a) => a.portee && a.matiere === 'metal').reduce((n, a) => n + a.pa, 0));
  paresseux(vue, 'enCourse', () => (c.aCouru ? 1 : 0));
  paresseux(vue, 'meilleureArme', () => Math.max(0, ...c.weapons.map((w) => effectiveWeaponDamage(w, { bf: 0, passif: 0 }, cat))));
  paresseux(vue, 'armesAPoudre', () => c.weapons.filter((w) => armeAPoudre(w, cat)).length);
  paresseux(vue, 'jauges', () => Object.fromEntries(jaugesTenues(c, cat).map((j) => [j.id, etatDeLaJauge(c.jauges, j).score])));
  paresseux(vue, 'joursSansManger', () => c.hunger?.days ?? 0);
  vue.blessuresCritiques = c.criticalWounds ?? 0;
  vue.corruption = c.corruption ?? 0;
  vue.peche = c.sinPoints ?? 0;
  vue.chance = c.fortune ?? 0;
  vue.focalisation = c.focus?.dr ?? 0;
  if (c.derniereCorruption !== undefined) vue.derniereCorruption = c.derniereCorruption;
  if (c.initiative !== undefined) vue.initiativeDeCombat = c.initiative;
  if (c.details?.age !== undefined) vue.age = c.details.age;
  if (c.fate !== undefined) vue.destin = c.fate;
  if (c.career) {
    vue.statut = (devant) => actorStatus(c, cat, devant);
    paresseux(vue, 'echelonDeStatut', () => ECHELONS_DE_STATUT.indexOf(actorStatus(c, cat).tier));
  }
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
