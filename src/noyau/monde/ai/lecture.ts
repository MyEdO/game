/** Ce que l'IA lit du champ : portées, vues, routes et dangers. */
import { campOf, effectivelyHostile } from '../../../engine/relations';
import { metresParPointDeMouvement } from '../../../engine/movement';
import { Combatant, Weapon, type CoverClass, type EffectSource } from '../../../engine/types';
import type { Scene } from '../scene';
import { echelleDe } from '../../../geometry/grid';
import { parUnitesDeCode } from '../../../lib/ordre.mjs';
import { poseEn } from '../poseDuCorps';
import { franchissementsDeLaScene, type Franchissement } from '../../aretes';
import { aLaNage, approcheUtile, auSec, distancesDeTirVers, manhattan, placesAPortee, pointDeCase, Pt, tileKey, tileFromKey, type MoveEnv } from '../path';
import { casesDansLaPortee, distanceEntre } from '../../../engine/grid';
import { corpsDe, distanceDeContact, rayonDuCorps, pointsDuCorps } from '../footprint';
import { casesTenues } from '../combatGeometry';
import type { CorpsEnPlace } from '../espaceDeLaScene';
import { portesAOuvrir, sceneAuxPortesOuvertes } from '../roomPortals';
import { combatGeomOfList } from '../../mount';
import { plateauAQuitter, surUneIssue } from '../../combat/sortieDuCombat';
import { couvertContreLeCoup, couvertContreLeTir } from '../shipPostes';
import { cibleDegagee, distanceDeCombat, pointDeVueDe, pointVise } from '../lineOfSight';
import { rangeBandId } from '../../../engine/modificateursDAttaque';
import { porteeDeTir } from '../../../engine/items/munitions';
import { expectedDamage } from '../aiSpellValue';
import { HORIZON_DE_BENEFICE, isNeutralized } from '../pesees';
import { valeurDeLaManoeuvre, valeurDeLaVictoire } from '../valeurDUneManoeuvre';
import { finite } from '../chanceDeToucher';
import { elanDe } from '../../../engine/elan';
import { selfManeuversOf } from '../../../engine/creatureAttacks';
import { EMPTY_FLOW, type Flow } from '../../../engine/flowCore';
import { reecrireFlow } from '../../../engine/marcheDuFlux';
import { maxBy } from '../../../engine/pick';
import { restrictingConditions } from '../../../engine/conditions';
import { effectiveMovement } from '../../../engine/encumbrance';
import { cibleDeMeleeOuverte, isEngaged } from '../../../engine/engagement';
import { hasAutoClimb } from '../../../engine/traits/dispatch';
import { lignesDuCouvert, reglesIgnorees } from '../../../engine/combatFeatures/dispatch';
import type { AttackEnv } from '../../combat/environnement';
import type { PoseDeZone } from '../zones';
import { determinationDe, reserveALIA } from '../../../engine/talentEffects';
import type { Tour, Situation, Arsenal, Marche } from './etapes';
import { targetThreat, degatsDeLaFrappe, type ContexteDeLaFrappe, cleCase, routeAvecFranchissements, autourDesPortes, autourDesZones } from './frappe';
import type { GesteDArete, EnemyAction, DecisionDeLIA, CauseDeLaDecision, CastableSpell, Approche } from './contrat';
import { tracerLeClassement } from './candidats';
import { catalogueDu } from '../../../engine/catalogueDu';

/** Le Flow d'un geste offert tel que le subit une cible du Sort qui l'offre : ses feuilles `ciblesDuSort` la visent, ses Tests
 *  sont à l'auteur du geste. LDB 49 l.43 */
export const surLesCiblesDuSort = (flow: Flow): Flow => reecrireFlow(flow, (n): Flow =>
  n.kind === 'test' ? { ...n, test: { jeteur: 'auteur', ...n.test } }
    : n.kind === 'effet' && n.effet.on === 'ciblesDuSort' ? { ...n, effet: { ...n.effet, on: 'target' } } : n);
/** Le Flow d'un geste offert réduit à ce qu'y reçoit son auteur. */
export const auSeulAuteur = (flow: Flow): Flow => reecrireFlow(flow, (n): Flow => (n.kind === 'effet' && n.effet.on !== 'caster' ? EMPTY_FLOW : n));
/** Le corps qui porte la cible, sa coque ou sa monture, d'où se mesure le contact, comme au geste du joueur. */
const corpsVise = (ia: Tour, cible: Combatant): Combatant => combatGeomOfList([...ia.combattants], cible, ia.cat);
// Perçu à l'une des cases du corps qu'il vise (`pointVise`), étage compris. #5864
export const percu = (ia: Tour, h: Combatant): boolean => {
  const p = pointVise(ia.scene, pointDeVueDe(ia.enemy, ia.enemy.pos!), h, ia.los.clear, ia.cat);
  return pointsDuCorps(ia.scene, p, p, ia.cat).some((c) => ia.input.perceived!(h.altitude).has(`${c.x},${c.y},${c.z ?? 0}`));
};
/** Utilité tactique d'une ATTAQUE (mêlée/tir/sort) sur `target` : valeur de l'effet + menace de la cible
 *  + killSecure − overkill. La mise à mort ne compte que les Blessures, celles d'un sort abouti. Pour un SORT, la valeur EST `spellActionValue` (déjà = dégâts + contrôle ×
 *  fiabilité × opposition), passée précalculée ; le contrôle ne s'y ajoute pas à part (il est dedans).
 *  En MÊLÉE, le bonus de toucher de SURNOMBRE (feu concentré, Lot 4) est injecté dans l'espérance. */
export const threatOf = (ia: Tour, target: Combatant): number => {
  const vu = ia.memo.menaces.get(target.id);
  if (vu !== undefined) return vu;
  const v = finite(targetThreat(ia.resolveTrapping, ia.enemy, target, ia.scene, ia.combattants, ia.cat), 0);
  ia.memo.menaces.set(target.id, v);
  return v;
};
/** Ce que vaut à l'acteur de mettre `target` hors de combat, l'Avantage de sa victoire compris (`valeurDeLaVictoire`). */
const miseHorsDeCombat = (ia: Situation, target: Combatant): number =>
  ia.Weff.killSecure + ia.Weff.damageDealt * valeurDeLaVictoire(ia.enemy, target, ia.cat);
/** Ce que la résolution lirait du coup d'`arme` de l'acteur posé en `place` sur `cible`. Mémoïsé par décision
 *  (`MemoDeLaDecision.environs`). */
const environDe = (ia: Tour, lire: NonNullable<Tour['input']['environDuCoup']>, cible: Combatant, arme: Weapon, place: Pt): AttackEnv => {
  const deLArme = ia.memo.environs.get(arme) ?? new Map<string, AttackEnv>();
  ia.memo.environs.set(arme, deLArme);
  const k = `${cible.id}|${cleCase(place)}`;
  const vu = deLArme.get(k);
  if (vu !== undefined) return vu;
  const v = lire(place === ia.enemy.pos ? ia.enemy : poseEn(ia.scene, ia.enemy, place, ia.cat, ia.enemy.altitude), cible, arme);
  deLArme.set(k, v);
  return v;
};
/** Ce que lit l'estimation d'un coup que l'acteur porte de `place` ; sans elle, celle d'un coup encore à mener. */
export const contexteDuCoup = (ia: Tour, place?: Pt): ContexteDeLaFrappe => {
  const lire = ia.input.environDuCoup;
  return { combattants: ia.combattants, scene: ia.scene, resolveTrapping: ia.resolveTrapping, ...(lire && place ? { environ: (_, cible, arme) => environDe(ia, lire, cible, arme, place) } : {}) };
};
export const attackUtility = (
  ia: Situation,
  target: Combatant,
  src: { kind: 'melee'; weapon: Weapon; place?: Pt } | { kind: 'distance'; weapon: Weapon; dist: number; place: Pt } | { kind: 'spell'; value: number; blessures?: () => number; chance?: number },
): number => {
  const frappe = (weapon: Weapon, nue?: true): number =>
    degatsDeLaFrappe(contexteDuCoup(ia, src.kind === 'spell' ? undefined : src.place), ia.enemy, target, weapon, src.kind === 'distance' ? { dist: src.dist } : undefined, ia.cat, undefined, nue);
  const dmg = src.kind === 'spell' ? src.value : frappe(src.weapon);
  const threat = threatOf(ia, target);
  const blessures = (): number => (src.kind === 'spell' ? src.blessures?.() ?? 0 : frappe(src.weapon, true));
  const chance = src.kind === 'spell' ? src.chance ?? 1 : 1;
  const securesKill = target.wounds.current > 0 && dmg >= chance * target.wounds.current && blessures() >= target.wounds.current ? miseHorsDeCombat(ia, target) : 0;
  return ia.Weff.damageDealt * dmg + ia.Weff.threat * threat + securesKill - acharnement(ia, target);
};
/** Ce que coûte de s'en prendre à qui est neutralisé, tant qu'un autre adversaire tient debout. */
export const acharnement = (ia: Situation, target: Combatant): number => (isNeutralized(target, ia.cat) && ia.heroes.some((h) => !isNeutralized(h, ia.cat)) ? ia.Weff.overkill : 0);
/** L'utilité d'un effet de `valeur` sur les `adversaires` qu'il atteint ensemble, comme un coup sur chacun (`attackUtility`) :
 *  leur menace, et la mise hors de combat de ceux à qui il fait perdre, `seul`, assez de Blessures, l'effet abouti (sa `chance` ôtée de `valeur`). */
export const utiliteSurTous = (ia: Situation, atteints: readonly Combatant[], valeur: number, seul: (c: Combatant) => number, chance = 1): number => {
  const vises = atteints.filter((c) => !acharnement(ia, c));
  const achevables = valeur > 0 ? vises.filter((c) => c.wounds.current > 0 && valeur >= chance * c.wounds.current && seul(c) >= c.wounds.current) : [];
  return ia.Weff.damageDealt * valeur + ia.Weff.threat * vises.reduce((n, c) => n + threatOf(ia, c), 0) + achevables.reduce((n, c) => n + miseHorsDeCombat(ia, c), 0) - (vises.length || !atteints.length ? 0 : ia.Weff.overkill);
};
/** L'utilité d'un effet sur `cible` (`DecisionDeLIA.peser`). */
export const peser = (ia: Situation, cible: Combatant, valeur: number, blessures?: () => number, chance?: number): number => (effectivelyHostile(ia.enemy, cible)
  ? attackUtility(ia, cible, { kind: 'spell', value: valeur, blessures, chance })
  : ia.Weff.damageDealt * valeur + ia.menaceEnJeu);
/** La décision `action`, à l'`utilite` de l'échelle de l'acteur. */
export const noter = (ia: Situation, action: EnemyAction, utilite: number): DecisionDeLIA =>
  ({ action, utilite, poids: ia.Weff.damageDealt, peser: (cible, valeur, blessures, chance) => peser(ia, cible, valeur, blessures, chance) });
// Gardes FORCÉES (psychologie/RAW, hors scoring) : la trace = action forcée, classement VIDE.
export const forced = (ia: Situation, action: EnemyAction): DecisionDeLIA => { tracerLeClassement([]); return noter(ia, action, 0); };
export const imposer = (ia: Situation, imposee: CauseDeLaDecision, action: EnemyAction): DecisionDeLIA => ({ ...forced(ia, action), ...(action.kind !== 'fin' ? { imposee } : {}) });
/** Ce que lit l'évaluation d'un effet de l'acteur face à `refEnemy`. */
export const evaluationDe = (ia: Tour, refEnemy: Combatant | null) =>
  ({ elan: elanDe(ia.enemy), refEnemy, horizon: HORIZON_DE_BENEFICE, catalogue: ia.input.catalogue, combatants: ia.input.combatants, scene: ia.input.scene, lieu: ia.input.lieu });
/** Ce que l'acteur gagne au geste `flow` joué sur soi, chaque issue à sa chance (`valeurDeLaManoeuvre`), face à `refEnemy`. */
export const valeurSurSoi = (ia: Tour, flow: Flow, refEnemy: Combatant | null, genre?: EffectSource['kind']): number =>
  valeurDeLaManoeuvre({ coutEnAvantage: 0, effects: [{ on: 'soi', flow }] }, ia.enemy, [ia.enemy], { ...evaluationDe(ia, refEnemy), genre });
/** Les manœuvres sur soi offertes qui prennent l'Action et valent (`valeurDeLaManoeuvre`) face à `refEnemy`. */
export const capacitesSurSoi = (ia: Tour, refEnemy: Combatant | null): { action: EnemyAction; valeur: number }[] => selfManeuversOf(ia.enemy, catalogueDu(ia.input)).flatMap((def) => {
  if (def.activation !== 'action' || !ia.input.manoeuvresSurSoiOffertes.includes(def.id)) return [];
  const valeur = valeurDeLaManoeuvre(def, ia.enemy, [ia.enemy], { ...evaluationDe(ia, refEnemy), arrivee: ia.input.arriveesDesManoeuvres?.[def.id] });
  return valeur > 0 ? [{ action: { kind: 'manoeuvreSurSoi', maneuverId: def.id }, valeur }] : [];
});
// Au contact depuis la case candidate `a`, l'ennemi posé là (`poseEn`), mesuré par `distanceDeContact`.
// Mémoïsé par décision (`MemoDeLaDecision.contacts`).
export const withinMelee = (ia: Arsenal, a: Pt, h: Combatant): boolean => {
  const k = `${cleCase(a)}|${h.id}`;
  const vu = ia.memo.contacts.get(k);
  if (vu !== undefined) return vu;
  const v = distanceDeContact(ia.scene, poseEn(ia.scene, ia.corps, a, ia.cat), corpsVise(ia, h), ia.cat) <= ia.mr;
  ia.memo.contacts.set(k, v);
  return v;
};
// Au CONTACT par empreinte (LDB 15 l.12) : un grand ennemi touche depuis n'importe quelle de ses tuiles.
// `distanceDeContact` plie empreinte ET Δhauteur à l'échelle de la scène → s'aligne sur la grille d'engagement de la résolution.
export const inMelee = (ia: Arsenal, h: Combatant) => distanceDeContact(ia.scene, ia.corps, corpsVise(ia, h), ia.cat) <= ia.mr;
export const visible = (ia: Arsenal, h: Combatant): boolean => cibleDegagee(ia.scene, ia.regard, h, ia.los.clear, ia.cat);
// PORTÉE (parité avec le gate pré-clic du héros) : un tireur ne vise pas au-delà de la bande
// Extrême (Portée ×3 — rangeBandId null), un lanceur pas au-delà de la portée du sort.
// Sans portée chiffrée (arme sans `range`, sort spécial) : pas de gate (stubs/exotiques).
export const fpDist = (ia: Arsenal, h: Combatant) => distanceDe(ia, ia.pos, h);
/** La distance de combat (`distanceDeCombat`) de l'acteur posé en `place` au corps qui porte `h`. LDB 15 l.12 */
export const distanceDe = (ia: Arsenal, place: Pt, h: Combatant): number =>
  distanceDeCombat(ia.scene, place === ia.pos ? ia.corps : poseEn(ia.scene, ia.corps, place, ia.cat, ia.corps.altitude), corpsVise(ia, h), ia.cat, ia.voile);
// La portée du sort, à la distance que mesure le lancer (`castTargetBlock`). LDB 47 ; LDB 85 l.437
export const aPorteeDuSort = (ia: Arsenal, sp: CastableSpell, h: Combatant): boolean =>
  sp.range == null || (sp.data.range?.kind === 'touch' ? distanceDeContact : distanceDeCombat)(ia.scene, ia.enemy, h, ia.cat) <= sp.range;
// `cible` à la distance `d` dans une bande de portée de l'arme `w` de `tireur` (sans portée chiffrée : pas de gate). LDB 62 l.101 ; CRB 086 l.198
const dansUneBandeDe = (ia: Arsenal, tireur: Combatant, w: Weapon, d: number, cible: Combatant): boolean => {
  const portee = porteeDeTir(ia.resolveTrapping, tireur, w, ia.cat);
  return portee == null || portee <= 0 || rangeBandId(d, portee, ia.mpt, tireur, cible, ia.cat, reglesIgnorees(tireur, w, ia.cat)) != null;
};
export const aPorteeDeTir = (ia: Arsenal, d: number, cible: Combatant): boolean => !ia.armesAPortee.length || ia.armesAPortee.some((w) => dansUneBandeDe(ia, ia.enemy, w, d, cible));
export const aPorteeDe = (ia: Arsenal, w: Weapon, cible: Combatant): boolean => dansUneBandeDe(ia, ia.enemy, w, fpDist(ia, cible), cible);
// Au contact et frappable de là : la porte du geste du joueur (`refusDAttaque`), la Frénésie imposant sa cible.
export const frappableAuContact = (ia: Arsenal, h: Combatant) => inMelee(ia, h) && (ia.frenzied || cibleDeMeleeOuverte(ia.enemy, h, ia.input.combatants ?? ia.input.heroes, catalogueDu(ia.input)));
// LDB 62 l.256 ; CRB 086 l.238
export const meleeLibreContre = (ia: Tour, t: Combatant): boolean => ia.enemy.weapons.some((w) => w.type === 'melee' && !ia.input.attaqueRefusee?.(w, t));
// LdV vers un point (centre de ZdE) — de l'énumération de zone.
export const losAt = (ia: Arsenal, pt: PoseDeZone['centre']): boolean => ia.los.clear(ia.regard, pt);
// La route de marche jusqu'à l'une des `buts` sur `terrain`, `null` si aucune n'y mène.
const aPied = (ia: Marche, terrain: Scene, buts: readonly Pt[], env = ia.envDeMarche): Approche | null => {
  const route = routeAvecFranchissements(terrain, buts, env, ia.input.sauts ?? [], ia.portes, catalogueDu(ia.input), ia.input.echelleDeMarche);
  // Départ où l'empreinte ne tient pas (`walkReachableFrom`) : la marche en sort par ses voisins de pas (`reach` à 1).
  // Au déplacement libre, celui que balaie une porte ouverte de `terrain` : elle en sort par toute son atteinte.
  const enSort = (d: number) => (ia.scene.deplacement === 'libre' ? terrain !== ia.scene : d === 1);
  let depart = route.vers(ia.hereKey);
  if (depart === undefined) for (const [k, d] of ia.reach) {
    const r = enSort(d) ? route.vers(k) : undefined;
    if (r !== undefined && (depart === undefined || r + d < depart)) depart = r + d;
  }
  const departConnu = depart;
  return departConnu === undefined ? null : { auSortir: route.auSortir, vers: (k) => (k === ia.hereKey ? departConnu : route.vers(k)) };
};
// La ligne directe jusqu'à la plus proche des `buts`, par l'écart `ecart`.
const enVol = (ia: Tour, buts: readonly Pt[], ecart = (a: Pt, b: Pt) => distanceEntre(echelleDe(ia.scene), a, b)): Approche | null =>
  (buts.length ? { vers: (k) => Math.min(...buts.map((c) => ecart(tileFromKey(k), c))) } : null);
const sansLesSiens = (ia: Marche): MoveEnv => {
  const siennes = ia.scene.deplacement === 'libre' ? new Set<string>() : casesTenues(ia.squad, ia.enemy.altitude, () => true, ia.cat), autres = (cases?: Set<string>) => new Set([...cases ?? []].filter((k) => !siennes.has(k)));
  const autresCorps = (corps?: readonly CorpsEnPlace[]) => corps?.filter(({ p }) => !ia.placesDesSiens.has(p));
  return { ...ia.envDeMarche, blocked: autres(ia.envDeMarche.blocked), noStop: autres(ia.envDeMarche.noStop), corps: autresCorps(ia.envDeMarche.corps), corpsTraverses: autresCorps(ia.envDeMarche.corpsTraverses) };
};
const routeAuTravers = (ia: Marche, target: Combatant): Approche | null => {
  const t = target.pos!;
  let contacts: Pt[] | undefined;
  const places = (): Pt[] => contacts ??= placesAPortee(ia.scene, ia.corps, corpsDe(target)!, ia.mr, ia.cat).filter((a) => withinMelee(ia, a, target));
  // Une bête n'ouvre aucune porte : politique maison de l'IA. LDB 85 l.59 ; CRB 115 l.23
  const auxPortes = ia.bestial ? ia.scene : sceneAuxPortesOuvertes(ia.scene, ia.cat);
  const parLesPortes = (): Approche | null => {
    const approche = auxPortes === ia.scene ? null : aPied(ia, auxPortes, places());
    return approche && { ...approche, parLesPortes: true };
  };
  let approche: Approche | null;
  if (ia.flying) {
    const contact = ia.isShooterOrCaster ? [t] : places();
    approche = enVol(ia, contact, ia.isShooterOrCaster ? (a, b) => manhattan(a, b, echelleDe(ia.scene)) : undefined);
  } else if (ia.isShooterOrCaster) {
    approche = (auxPortes !== ia.scene && !aPied(ia, ia.scene, places()) ? parLesPortes() : null) ?? distancesDeTirVers(ia.scene, t, places, autourDesPortes(ia.scene, ia.envDeMarche, ia.portesOuvertes), catalogueDu(ia.input));
  } else approche = aPied(ia, ia.scene, places()) ?? parLesPortes() ?? (ia.squad.length ? aPied(ia, ia.scene, places(), sansLesSiens(ia)) : null);
  return approche;
};
// Il ne nage que faute de route au sec, quitte à y attendre derrière les siens.
const routeVers = (ia: Marche, target: Combatant): Approche | null =>
  (ia.envDeMarche.nage && !ia.flying ? routeAuTravers({ ...ia, envDeMarche: auSec(ia.envDeMarche) }, target) : null) ?? routeAuTravers(ia, target);
/** La route jusqu'à `target` : celle qui contourne les zones où passer blesse (`perils`), sinon celle qui les traverse. */
export const approcheVers = (ia: Marche, target: Combatant): Approche | null => {
  const vue = ia.memo.approches.get(target.id);
  if (vue !== undefined) return vue;
  const detour = ia.perils.length && !ia.flying ? routeVers({ ...ia, envDeMarche: autourDesZones(ia.scene, ia.envDeMarche, ia.perils) }, target) : null;
  const approche = detour ? { ...detour, contourne: true as const } : routeVers(ia, target);
  ia.memo.approches.set(target.id, approche);
  return approche;
};
/** Le geste vers `target` d'une approche `parLesPortes` : ouvrir d'ici la porte qui rapproche la route, sinon aller à la
 *  place d'où l'ouvrir ; `null` si aucune n'est à la portée du tour. */
export const gesteVersLaPorte = (ia: Marche, { vers }: Approche, target: Combatant): Extract<EnemyAction, { kind: 'ouvrirLaPorte' | 'deplacement' }> | null => {
  const reste = (p: Pt) => vers(tileKey(p.x, p.y, p.z ?? 0)) ?? Infinity;
  const utiles = portesAOuvrir(ia.scene, ia.pos, ia.envDeMarche.rayonM ?? rayonDuCorps(ia.enemy, ia.mpt, ia.cat), ia.movement, ia.cat).flatMap(({ id, depuis, audela }) => {
    const aPortee = depuis.filter((place) => ia.reach.has(tileKey(place.x, place.y, place.z ?? 0)));
    if (!aPortee.length) return [];
    const apres = Math.min(...audela.map(reste));
    return aPortee.flatMap((place) => (apres < reste(place) ? [{ id, place, reste: reste(place) }] : []));
  });
  const dIci = utiles.find(({ place }) => tileKey(place.x, place.y, place.z ?? 0) === ia.hereKey);
  if (dIci) return { kind: 'ouvrirLaPorte', porte: dIci.id, thenTargetId: target.id };
  const [proche] = utiles.sort((a, b) => a.reste - b.reste || parUnitesDeCode(a.id, b.id));
  return proche ? { kind: 'deplacement', to: proche.place, thenTargetId: target.id } : null;
};
/** Le Tour laisse-t-il de quoi jouer `f` : le Mouvement de tout le geste, l'Action d'une paroi, ou l'un des deux sur une
 *  échelle, gravie en plusieurs fois ? Le Grimpant n'a que son Mouvement. LDB 15 l.55-57 ; LDB 85 l.162 */
const grimpable = (ia: Tour, f: Franchissement): boolean => {
  if (f.geste !== 'escalade' || hasAutoClimb(ia.enemy, catalogueDu(ia.input))) return f.mouvement <= ia.input.movement;
  return !ia.input.sansAction || (!f.parAction && ia.input.movement > 0);
};
/** Les gestes d'arête (`franchissementsDeLaScene`) et les sauts ouverts que son Tour lui laisse depuis sa case. */
export const gestesDArete = (ia: Marche): { action: GesteDArete; arrivee: Pt; mouvement: number }[] => [
  ...franchissementsDeLaScene(ia.scene, catalogueDu(ia.input), ia.input.echelleDeMarche).filter((f) => cleCase(f.de) === ia.hereKey && grimpable(ia, f))
    .map(({ vers, geste, arrivee, mouvement }) => ({ action: { kind: 'franchir' as const, vers, geste }, arrivee, mouvement })),
  ...(ia.movement > 0 ? ia.input.sauts ?? [] : []).filter(({ de, arrivee }) => cleCase(de) === ia.hereKey && ia.input.sautOuvert?.(arrivee))
    .map(({ arrivee, cases }) => ({ action: { kind: 'saut' as const, arrivee }, arrivee, mouvement: cases })),
];
/** Les pas d'approche de `target` depuis sa case, sa route restante mesurée par son approche : chaque case atteignable qui vaut
 *  son pas (`approcheUtile`), chaque porte magique, d'où il va au contact si son Mouvement y suffit, et chaque geste d'arête (`franchissementsDeLaScene`) qui la raccourcit, Mouvement couvert, et
 *  chaque saut ouvert qui la raccourcit plus que toute case où il marche. Un combattant de mêlée ne retient jamais une case
 *  d'où sa route s'allonge ; un tireur ou un lanceur, si (portée préférée), mais il ne nage que faute de pas au sec qui rapproche. */
export const pasVers = (ia: Marche, target: Combatant, { vers: mesure, contourne, auSortir = ({ arrivee }) => mesure(cleCase(arrivee)) }: Approche): { action: EnemyAction; arrivee: Pt; reste: number; mouvement: number }[] => {
  const ici = mesure(ia.hereKey);
  const pas: { action: EnemyAction; arrivee: Pt; reste: number; mouvement: number }[] = [];
  for (const [k, mouvement] of ia.reach) {
    const reste = mesure(k);
    if (k === ia.hereKey || reste === undefined || !approcheUtile(echelleDe(ia.scene), ici, reste) || (!ia.isShooterOrCaster && ici !== undefined && reste > ici)) continue;
    if (contourne && ia.malVers(k).traversee > 0) continue;
    const to = tileFromKey(k);
    pas.push({ action: { kind: 'deplacement', to, thenTargetId: target.id }, arrivee: to, reste, mouvement });
  }
  for (const porte of ia.portesOuvertes) {
    const { entree, arrivee } = porte, reste = auSortir(porte);
    const seuil = maxBy(entree.tiles.filter((p) => ia.portee.has(cleCase(p)) && !ia.input.deplacementRetenu?.(p)), (p) => -ia.portee.get(cleCase(p))!)?.item;
    if (!seuil || reste === undefined || (ici !== undefined && reste >= ici)) continue;
    const mouvement = ia.portee.get(cleCase(seuil))!;
    const contact = !ia.isShooterOrCaster && !ia.input.dUnTrait && mouvement + reste <= ia.movement
      ? maxBy(placesAPortee(ia.scene, ia.corps, corpsDe(target)!, ia.mr, ia.cat).filter((p) => withinMelee(ia, p, target)), (p) => -distanceEntre(echelleDe(ia.scene), arrivee, p))?.item : undefined;
    pas.push({
      action: { kind: 'deplacement', to: pointDeCase(seuil.x, seuil.y, seuil.z), thenTargetId: target.id },
      ...(contact ? { arrivee: contact, reste: 0, mouvement: mouvement + reste } : { arrivee, reste, mouvement }),
    });
  }
  const gestes = gestesDArete(ia);
  const auMieux = gestes.some(({ action }) => action.kind === 'saut') ? Math.min(...[...ia.reach.keys()].map((k) => mesure(k) ?? Infinity)) : 0;
  for (const { action, arrivee, mouvement } of gestes) {
    const reste = mesure(cleCase(arrivee));
    if (reste === undefined || (action.kind === 'saut' ? reste >= auMieux : ici !== undefined && reste >= ici)) continue;
    pas.push({ action: { ...action, thenTargetId: target.id }, arrivee, reste, mouvement });
  }
  const nage = (p: { arrivee: Pt }) => aLaNage(ia.scene, p.arrivee, ia.envDeMarche, ia.cat);
  return ia.isShooterOrCaster && pas.some((p) => !nage(p) && (ici === undefined || p.reste < ici)) ? pas.filter((p) => !nage(p)) : pas;
};
/** Le couvert de l'acteur posé en `to` contre le tir de `h`. */
export const couvertDuTireur = (ia: Marche, h: Combatant, to: Pt): CoverClass => {
  const k = `${h.id}|${cleCase(to)}`;
  const vu = ia.memo.couverts.get(k);
  if (vu !== undefined) return vu;
  const regard = (sansStructure: boolean) => ia.los.cover(pointDeVueDe(h, h.pos!), pointDeVueDe(ia.enemy, to), sansStructure);
  const los = regard(false);
  const v = los.blocked ? los.cover : couvertContreLeTir(ia.scene, regard, h, corpsDe(h)!, poseEn(ia.scene, ia.corps, to, ia.cat, ia.corps.altitude), poseEn(ia.scene, ia.enemy, to, ia.cat, ia.enemy.altitude), ia.combattants, ia.cat);
  ia.memo.couverts.set(k, v);
  return v;
};
// Les Blessures espérées du coup d'`arme` d'un héros sur l'acteur posé en `to`, au couvert qu'il y trouve : contre un tir, ou
// contre qui l'y frappe sans bouger. Il ne dépend de la case que par ce couvert et la distance de tir `dist`. Mémoïsé par
// décision (`MemoDeLaDecision.degatsSubis`).
export const coupSubi = (ia: Marche, { h, monture }: Marche['heroThreatWeapons'][number], arme: Weapon, to: Pt, dist: number, nue?: true): number => {
  const auTir = arme.type === 'distance';
  const couvert = auTir ? couvertDuTireur(ia, h, to) : withinMelee(ia, to, h) ? couvertContreLeCoup(ia.scene, h, corpsDe(corpsVise(ia, h))!, poseEn(ia.scene, ia.corps, to, ia.cat, ia.corps.altitude), ia.enemy, ia.combattants, ia.cat) : 'none';
  const cle = `${h.id}|${auTir ? `distance|${dist}` : 'melee'}|${couvert}${nue ? '|nue' : ''}`;
  const vu = ia.memo.degatsSubis.get(cle);
  if (vu !== undefined) return vu;
  const env = lignesDuCouvert(couvert, h, ia.enemy, arme, ia.cat);
  const v = auTir && !dansUneBandeDe(ia, h, arme, dist, ia.enemy) ? 0 : finite(expectedDamage(h, ia.enemy, arme, auTir ? { kind: 'distance', monture, env, distanceTiles: dist, metresPerTile: ia.mpt, resolveTrapping: ia.resolveTrapping, nue } : { kind: 'melee', monture, env, nue }, ia.cat), 0);
  ia.memo.degatsSubis.set(cle, v);
  return v;
};
// Route qui reste jusqu'à une case du but de l'objectif (`EnemyTurnInput.but`), une passe par décision. MyEdO/game#5215
const routeAuBut = (ia: Marche): Approche | null => (ia.memo.but === undefined ? (ia.memo.but = ia.flying ? enVol(ia, ia.input.but!.cases) : aPied(ia, ia.scene, ia.input.but!.cases)) : ia.memo.but);
// Blessures espérées des adversaires qui atteindraient `to` à leur prochain tour : au contact au bout de leur Marche
// (LDB 15 l.12), ou d'une bande de portée de leur arme.
const dangerProche = (ia: Marche, to: Pt): number => ia.heroThreatWeapons.reduce((total, menace) => {
  const { h, melee, ranged } = menace;
  if (!h.pos) return total;
  const dist = distanceDe(ia, to, h);
  const dm = melee && dist <= ia.mr + casesDansLaPortee(metresParPointDeMouvement(ia.cat).marche * effectiveMovement(h, ia.cat), echelleDe(ia.scene)) ? coupSubi(ia, menace, melee, to, dist) : 0;
  const dr = ranged ? coupSubi(ia, menace, ranged, to, dist) : 0;
  return total + Math.max(dm, dr);
}, 0);
// Ce que vaut la case `k` pour le but : le poids de la doctrine par case de route gagnée, celles qu'un départ coûterait
// quand elle y est déjà, moins le danger ; `null` quand elle n'en rapproche pas, ou que le danger dépasse ses Blessures.
export const valeurDuBut = (ia: Marche, k: string): number | null => {
  const route = routeAuBut(ia)?.vers;
  const ici = route?.(ia.hereKey);
  if (!route || ici === undefined) return null;
  const reste = route(k);
  const gain = k !== ia.hereKey ? ici - (reste ?? ici) : ici === 0 ? Math.max(1, ...[...ia.reach.keys()].map((c) => route(c) ?? 0)) : 0;
  const danger = gain > 0 ? dangerProche(ia, tileFromKey(k)) : 0;
  return gain > 0 && danger <= ia.enemy.wounds.current ? ia.Weff.objectif * gain - ia.Weff.dangerAvoid * danger : null;
};
// Fuite (Brisé / Bestial blessé). `preferHidden` (Brisé, LDB 16 l.52 « hors de vue de l'ennemi ») :
// gagner une CACHETTE (case hors de vue de tout héros) prime sur la distance ; sinon, la plus éloignée.
export const fleeMove = (ia: Marche, preferHidden = false): EnemyAction => {
  const tiles = [...ia.reach.keys()].map(tileFromKey);
  const distOf = (t: Pt) => Math.min(...ia.heroes.map((h) => distanceEntre(echelleDe(ia.scene), t, h.pos!)));
  const vuePar = (t: Pt): boolean => ia.heroes.some((h) => h.pos && ia.los.clear(pointDeVueDe(h, h.pos), pointDeVueDe(ia.enemy, t)));
  const hidden = preferHidden ? tiles.filter((t) => !vuePar(t)) : [];
  let best = ia.pos;
  let bestDist = distOf(ia.pos);
  // Actuellement à découvert mais une cachette est atteignable → toute cachette vaut mieux que rester vu.
  if (hidden.length && vuePar(ia.pos)) { best = hidden[0]; bestDist = -1; }
  for (const t of (hidden.length ? hidden : tiles)) {
    const d = distOf(t);
    if (d > bestDist) { bestDist = d; best = t; }
  }
  if (ia.heroes[0] && tileKey(best.x, best.y, best.z ?? 0) === ia.hereKey && campOf(ia.enemy) !== 'groupe' && plateauAQuitter(ia.input.scene)
    && surUneIssue(ia.input.scene, ia.enemy, ia.cat) && !engage(ia)) return { kind: 'sortieDuCombat' };
  return !ia.heroes[0] || tileKey(best.x, best.y, best.z ?? 0) === ia.hereKey ? { kind: 'fin' } : { kind: 'deplacement', to: best, thenTargetId: ia.heroes[0].id, fuite: true };
};
// Dépense PROACTIVE de Détermination (LDB 17 l.57-61) pour se RESSAISIR : un acteur VERROUILLÉ
// (`restrictsAction`, ex. Brisé) peut dépenser 1 Détermination/pion pour RETIRER l'État (sans Test, même
// Engagé) au lieu de fuir/subir tout le combat. On ne le propose QUE si (a) la Détermination disponible
// suffit à NETTOYER ENTIÈREMENT l'État (anti-gaspi : un clear partiel laisse l'Action verrouillée) ET
// (b) agir a de la valeur (un adversaire est Engagé / au contact / atteignable en mêlée ce tour / en vue).
// Sinon, fuir/se cacher reste meilleur → null. DÉTERMINISTE (aucun RNG) ; ne touche QUE la Détermination.
export const planProactiveSpend = (ia: Marche): EnemyAction | null => {
  const resolve = determinationDe(ia.enemy);
  if (resolve <= 0 || !reserveALIA(ia.enemy)) return null;
  const clearable = restrictingConditions(ia.enemy, ia.cat).find((rc) => rc.stacks <= resolve);
  if (!clearable) return null;
  const reachableFoe = ia.adjacentFoes.length > 0 || ia.shootableHeroes.length > 0
    || [...ia.reach.keys()].some((k) => ia.heroes.some((h) => withinMelee(ia, tileFromKey(k), h)));
  if (!engage(ia) && !reachableFoe) return null; // ni Engagé ni cible joignable → se cacher vaut mieux
  return { kind: 'depenseDeRessource', resource: 'determination', via: 'retirerEtat', id: clearable.id };
};
// Un héros est « frappable ce tour » en mêlée s'il est déjà adjacent OU si une
// case atteignable lui est adjacente.
export const meleeReachableNow = (ia: Marche, h: Combatant): boolean => {
  if (withinMelee(ia, ia.pos, h)) return true;
  for (const k of ia.reach.keys()) {
    if (withinMelee(ia, tileFromKey(k), h)) return true;
  }
  return false;
};
/** L'acteur est-il Engagé ? LDB 13 l.171 */
export const engage = (ia: Tour): boolean => isEngaged(ia.enemy, ia.input.combatants ?? ia.input.heroes, ia.cat);
export const permise = (ia: Tour, t: Combatant): boolean => !ia.input.cibleInterdite?.(t.id);
