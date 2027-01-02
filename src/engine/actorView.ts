/**
 * VUE d'acteur (`ActorView`) et CONTEXTE d'évaluation d'une `Condition` — SOURCE UNIQUE, côté moteur.
 *
 * Une seule projection d'un Combattant vers l'algèbre `Condition` : Flows de combat, gates d'effet
 * déclenché et VERROUS d'État (`ConditionInstance.lockedUntil`, LDB 18) évaluent leurs prédicats
 * contre la MÊME vue. Un sujet que la vue ne porte pas ne s'évalue jamais à une valeur par défaut
 * muette : il est refusé AU PARSE (`data/schemas/grammaire/mecanique/`).
 *
 * `noyau/combat/flowEval.ts` compose ce constructeur et l'enrichit du contexte de RÉSOLUTION (DR,
 * localisation, géométrie d'arène) que seul le combat connaît.
 */
import { isStructure } from './structures';
import { elanDe } from './elan';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { tableTotale } from '../lib/tableTotale';
import type { Combatant, EffectSource } from './types';
import { caracteristiquesEffectives } from './characteristics';
import { etatDeLaJauge, jaugesTenues } from './jauges';
import { SIZE_ORDER, cranDeTaille, tailleCourante } from './size';
import { campOf, estUnHeros } from './relations';
import { aggregateCapabilities, chaosDomainOf } from './combatFeatures/dispatch';
import { altitudeDe, aPassifVisible } from './trauma';
import { groupesDe } from './groups';
import { actorStatus, statutFaceA } from './social';
import { ECHELONS_DE_STATUT } from './money';
import { immunityTypes, traitCapability } from './traits/dispatch';
import { afflictionsDe, isPsychImmune, PSY, sousPeur } from './psychology';
import { isProfane } from './corruption';
import type { ActorView, ConditionCtx } from './conditionsDuFlux';
import { effectiveTalents } from './talentEffects';
import { natureSchema } from '../data/schemas/grammaire/valeurs/enums';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { estNavire, excesDeProfondeur, matsDuNavire, METRES_PAR_PIED } from './coque';
import { estAVoiles } from './shipBuild';
import { competencesTenues } from './competencesTenues';
import { possesses, skillBaseValue } from './skills';
import { sourcesDArmureA } from './armourBypass';
import { paDeLaPiece, piecesPorteesA } from './pieceDArmure';
import { LOCALISATIONS_DE_COUP } from './localisations';
import { effectiveWeaponDamage } from './weaponDamage';
import { armeAPoudre } from './oups';
import { weaponIdentity } from './items/arme';
import { isHeld } from './weaponLoad';
import { sortsConnus } from './sortsDuPnj';
import { effetsAgissants, sequellesAgissantes } from './suspension';
import { champParesseux } from '../lib/paresseux';
import { collecteDeLaFiche } from './fichesFigees';
import { effectiveMovement } from './encumbrance';
import { meleeReachRank } from './engagement';

/** Les États de `c` dont des pions sont dus à des sorts lancés, chacun avec ces sorts. EDOC 104 l.52 */
export const sortsDesEtatsDe = (c: Pick<Combatant, 'conditions'>): [string, EffectSource[]][] =>
  (c.conditions ?? []).flatMap((x): [string, EffectSource[]][] => {
    const sorts = (x.pionsLies ?? []).flatMap((p) => (p.source?.lancer ? [p.source] : []));
    return sorts.length ? [[x.id, sorts]] : [];
  });

/** Vue d'un combattant pour les Conditions d'acteur (`compare`/`relation`/`has`/`capability`) : PB +
 *  Taille/Avantage + camp + appartenances (Groupes/Talents/Traits) + valeur d'États par nom + niveau des
 *  Capacités de combat agrégées. Une par fiche tant qu'elle est figée (`surFichesFigees`). */
export const buildActorView = (c: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): ActorView | undefined =>
  (c ? collecteDeLaFiche(c, 'vue', cat, () => [vueDe(c, cat)])[0] : undefined);

function vueDe(c: Combatant, cat: Catalogue): ActorView {
  const chaosDomain = chaosDomainOf(c, cat);
  const sortsDesEtats = sortsDesEtatsDe(c);
  const immediats: Omit<ActorView, 'chars'> = {
    id: c.id, woundsCurrent: c.wounds.current, woundsMax: c.wounds.max, size: SIZE_ORDER[tailleCourante(c)],
    cranDeTaille: cranDeTaille(tailleCourante(c), cat),
    advantage: elanDe(c), camp: campOf(c),
    groups: groupesDe(c, cat), talents: effectiveTalents(c, cat).map((t) => ({ id: t.talentId, spec: t.spec })), traits: (c.traits ?? []).map((t) => t.id), immunities: immunityTypes(c, cat),
    armes: c.weapons.map(weaponIdentity),
    ...(c.items ? { objets: c.items } : {}),
    conditions: Object.fromEntries((c.conditions ?? []).map((x) => [x.id, x.value ?? 1])), capabilities: aggregateCapabilities(c, cat),
    ...(sortsDesEtats.length ? { sortsDesEtats: Object.fromEntries(sortsDesEtats) } : {}),
    ...(chaosDomain ? { chaosDomain } : {}),
    // États psy ACTIFS : ni un trait ciblé RÉSISTÉ (`active:false`), ni une Peur surmontée. LDB 21 l.25
    psych: afflictionsDe(c, cat).filter((p) => (p.type === PSY.peur ? sousPeur(p) : p.active !== false)).map((p) => p.type),
    navire: estNavire(c, cat),
    voiles: estAVoiles(c, cat),
    structure: isStructure(c),
    personnageJoueur: estUnHeros(c) && c.important !== false,
    horsDeSonTerrain: c.offTerrain === true,
    ...(c.bodyShape ? { forme: c.bodyShape } : {}),
    ...(c.dosesDuJour ? { dosesDuJour: c.dosesDuJour } : {}),
  };
  const vue = immediats as ActorView;
  champParesseux(vue, 'chars', () => caracteristiquesEffectives(c, cat));
  champParesseux(vue, 'objetsPortes', () => (c.items ?? []).filter((it) => isHeld(c, it)));
  champParesseux(vue, 'sorts', () => sortsConnus(c, cat));
  champParesseux(vue, 'objetsAgissants', () => effetsAgissants(c).flatMap((e) => (e.source?.kind === 'objet' ? [e.source.id] : [])));
  champParesseux(vue, 'effetsDurables', () => effetsAgissants(c).flatMap((e) => (e.effectId ? [{ effet: e.effectId, surLeSort: e.surLeSort, localisation: e.localisation, groupe: e.groupe, auteurId: e.auteurId }] : [])));
  champParesseux(vue, 'sequelles', () => sequellesAgissantes(c).flatMap((x) => (x.traumaId ? [x.traumaId] : [])));
  champParesseux(vue, 'maladies', () => (c.diseases ?? []).flatMap((d) => (d.phase === 'sequelle' ? [] : [d.id])));
  // `aPassifVisible` rebalaie tout le collecteur `passiveMods` (séquelles, maladies, faim/soif, ivresse…).
  champParesseux(vue, 'visiblePassive', () => aPassifVisible(c, cat));
  champParesseux(vue, 'immunitePsychologique', () => isPsychImmune(c, undefined, cat)); // CRB 115 l.136
  // Les spécialisations possédées que `ref` couvre. LDB 09 l.17, l.25, l.30
  const possedees = (ref: RefDesignee): RefDesignee[] => {
    const instances = competencesTenues(c).filter((s) => refCouvre(ref, s));
    return (instances.length > 0 ? instances.map((s) => ({ id: ref.id, spec: s.spec })) : [ref]).filter((r) => possesses(c, r, cat));
  };
  champParesseux(vue, 'profane', () => isProfane(c, cat)); // LDB 48 l.391
  // La meilleure spécialisation POSSÉDÉE de chaque Compétence, 0 sans aucune. LDB 09 l.17, l.25, l.30
  champParesseux(vue, 'competences', () => tableTotale(collectionDuCatalogue('skills', cat).map((s) => s.id), (id) => {
    return Math.max(0, ...possedees({ id }).map((r) => skillBaseValue(c, { skill: r }, cat, (k) => vue.chars[k])));
  }));
  vue.possede = (ref) => possedees(ref).length > 0;
  vue.armureA = (loc, uid) => uid !== undefined ? piecesPorteesA(c, loc, cat).reduce((n, p) => (p.uid === uid ? n + paDeLaPiece(p, cat) : n), 0) : sourcesDArmureA(c, loc, cat).filter((a) => a.portee).reduce((n, a) => n + a.pa, 0);
  champParesseux(vue, 'armureDuCorps', () => vue.armureA!('corps'));
  champParesseux(vue, 'armureDeLaTete', () => vue.armureA!('tete'));
  champParesseux(vue, 'armureDeMetal', () => LOCALISATIONS_DE_COUP.flatMap((loc) => sourcesDArmureA(c, loc, cat)).filter((a) => a.portee && a.matiere === 'metal').reduce((n, a) => n + a.pa, 0));
  champParesseux(vue, 'altitude', () => Math.max(altitudeDe(c, cat), (c.altitude ?? 0) * METRES_PAR_PIED));
  champParesseux(vue, 'enCourse', () => (c.aCouru ? 1 : 0));
  champParesseux(vue, 'meilleureArme', () => Math.max(0, ...c.weapons.map((w) => effectiveWeaponDamage(w, { bf: 0, passif: 0 }, cat))));
  champParesseux(vue, 'armesAPoudre', () => c.weapons.filter((w) => armeAPoudre(w, cat)).length);
  champParesseux(vue, 'armesADistance', () => c.weapons.filter((w) => w.type === 'distance').length);
  champParesseux(vue, 'sortsConnus', () => vue.sorts?.length ?? 0);
  champParesseux(vue, 'natures', () => natureSchema.options.filter((nature) => traitCapability(c, nature, cat)));
  champParesseux(vue, 'piecesEnEtat', () => (c.postes ?? []).filter((p) => !p.horsService && !p.item.destroyed).length);
  champParesseux(vue, 'allonge', () => meleeReachRank(c.weapons.find((w) => w.type === 'melee')) ?? 0);
  champParesseux(vue, 'jauges', () => Object.fromEntries(jaugesTenues(c, cat).map((j) => [j.id, etatDeLaJauge(c.jauges, j).score])));
  champParesseux(vue, 'joursSansManger', () => c.hunger?.days ?? 0);
  vue.blessuresCritiques = c.criticalWounds ?? 0;
  vue.corruption = c.corruption ?? 0;
  vue.peche = c.sinPoints ?? 0;
  vue.chance = c.fortune ?? 0;
  vue.focalisation = c.focus?.dr ?? 0;
  if (c.derniereCorruption !== undefined) vue.derniereCorruption = c.derniereCorruption;
  if (c.dead && c.deces) vue.mortA = c.deces.a ?? Infinity;
  if (c.initiative !== undefined) vue.initiativeDeCombat = c.initiative;
  if (c.details?.age !== undefined) vue.age = c.details.age;
  if (c.fate !== undefined) vue.destin = c.fate;
  champParesseux(vue, 'mouvement', () => effectiveMovement(c, cat));
  vue.altitudeEnPieds = c.altitude ?? 0;
  champParesseux(vue, 'excesDeProfondeur', () => excesDeProfondeur(c, cat));
  champParesseux(vue, 'mats', () => matsDuNavire(c, cat));
  if (c.career) {
    vue.statut = (devant, sien) => (sien ? statutFaceA(c, sien, cat, devant) : actorStatus(c, cat, devant));
    champParesseux(vue, 'echelonDeStatut', () => ECHELONS_DE_STATUT.indexOf(actorStatus(c, cat).tier));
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
