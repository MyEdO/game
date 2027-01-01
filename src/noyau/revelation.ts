/**
 * CE QU'UN SORT RÉVÈLE — l'op `reveler` : un fait vrai de l'état, dit au seul siège du lanceur, que rien d'autre ne change. #6255
 */
import { prevoirLaMeteo } from './meteoPrevue';
import { findArcanePhenomenonById } from '../data/schemas/catalogue/arcanePhenomena';
import { entreeDe, libelleDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { planDeLEspece } from '../data/schemas/catalogue/planDeBestiaire';
import { dataLabel } from '../data/schemas/dataLabel';
import { refCouvre } from '../data/schemas/grammaire/ref';
import type { MetalOuGemme } from '../data/schemas/grammaire/valeurs/armure';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { capacitesMagiques, qualitesDArtisanat } from '../data/schemas/catalogue/objets';
import { ouvrageDArtisanat } from '../engine/activities';
import { bourseOf } from '../engine/bourse';
import { caracteristiquesEffectives } from '../engine/characteristics';
import { estUnPoison, usageDePoison } from '../engine/consumables';
import { degresDExposition, mutationsComptees } from '../engine/corruption';
import { niveauDeLEtablissement } from '../engine/croissances';
import { estUnMalefice, lancerDe, sortsActifs } from '../engine/dispel';
import { entreeDeFait, faitDeConnaissance } from '../engine/faits';
import { auteurDeLaCause, entiteDeLaCause } from '../engine/fortune';
import { rangDuMois } from '../engine/clock';
import { tempeteDuLieu } from './meteoDuLieu';
import { garanti } from '../lib/garanti';
import { EMPTY_FLOW, opsRetenues, type EffectTrigger } from '../engine/flowCore';
import { evalCondition } from '../engine/conditionsDuFlux';
import { reecrireFlow } from '../engine/marcheDuFlux';
import { distanceEntre, porteeEnCases } from '../engine/grid';
import { domainesPratiques } from '../engine/grimoire';
import { ficheDObjetPorte } from '../engine/items/naissance';
import { itemFromTrappingById, objetTenu } from '../engine/items/gabarit';
import { resteAApprendre, toutApprendre } from '../engine/items/connaissance';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { itemLabel } from '../engine/items/don';
import { metauxEtGemmesDe, objetsVisables } from '../engine/items/usure';
import { sePorteAReception } from '../engine/items/port';
import type { ObjetVise } from '../engine/items/usure';
import type { EntreeDuJournal, FaitRevele, IntentionRevelee, LieuRevele, MaleficeRevele, MortRevelee, ObjetRevele } from '../engine/journal';
import { effectiveMovement } from '../engine/encumbrance';
import { nomDe } from '../engine/nom';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx, RevelationAuLanceur } from '../engine/ops/contexte';
import { opIsDamage, opIsHostileControl } from '../engine/polariteDesOps';
import { effectivelyHostile } from '../engine/relations';
import { testValue } from '../engine/skills';
import { effetsAgissants } from '../engine/suspension';
import { effectiveTalents, traitsPortes } from '../engine/talentsPossedes';
import { semble } from '../engine/trauma';
import type { SpellData } from '../data';
import { effectRef, type CharKey, type Combatant, type ItemInstance } from '../engine/types';
import { facingToward, rotateDir8 } from '../geometry/dir8';
import { echelleDe } from '../geometry/grid';
import type { IdDeLieu } from '../lib/idDeLieu';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { accueilDuGroupe } from './accueil';
import { conditionCtxDe } from './bourseFlow';
import { combatConditionCtx } from './combat/flowEval';
import { applyEffects } from './effets/effets';
import { flowRestant } from './effets/declencheurs';
import { nePeutPasDifferer } from './effets/marche';
import { compagnieTenante, placeDuHeros } from './compagnies';
import type { Jeu } from './etat';
import { caseDuCorps, faitsDuLieu } from './faitsDuLieu';
import { predictionDeLaFiche } from './ficheDuPorteur';
import type { Get, Set } from './flowTypes';
import { ouvrirDialogue } from './dialogue';
import { lieuxALaRonde, naturelsALaRonde } from './milieuxDeLaCarte';
import { distanceDeCombat } from './monde/lineOfSight';
import { acteursEnJeu, inBattleId, porteursDeSorts } from './monde/combatants';
import { phenomenesDeLaScene } from './magieDuLieu';
import { indiceDuNarratif, objetDuNarratif } from './monde/resolveursDuNarratif';
import { casesDeFace, dialoguesDeLaScene, porteMasquee, type SceneEntity } from './monde/scene';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { pnjSansCase } from './monde/spawn';
import { actionsAuthorees } from './monde/usable';
import { ownsLocal } from './netOwnership';
import { objetsPerdus, porteurDuLot } from './objetsAuSol';
import { ambitionsDuPorteur } from './partyFlow';
import { personnesRencontrees } from './personneChoisie';
import { sourceDeLaGraine } from './rollSeam';
import { nomEnVue, pnjsEnVue } from './visionDuGroupe';
import { caseDuRegard } from './visionState';
import { lieuDuGroupe, nomDuLieu, tailleDuLieu } from './worldMap';

type ChampDUnePersonne = NonNullable<RevelationAuLanceur['champs']>[number];
type EtatLu = Jeu & { readonly catalogue: Catalogue };

/** Un être ou un objet que révèle l'op `reveler` : son id, son nom tel que le groupe le connaît, sa case, et ce que l'op en dit. */
export interface PresenceRevelee { id: string; nom: PlayerText; pos: { x: number; y: number; z?: number }; faits?: readonly FaitRevele[] }

/** Le dialogue de l'entité `id` de la scène. */
function dialogueDe({ scene }: Pick<Jeu, 'scene'>, id: string) {
  const ref = scene?.entities.find((e) => e.id === id)?.dialogueId;
  return scene && ref ? dialoguesDeLaScene(scene).get(ref.id) : undefined;
}

/** L'intention de `c` pour `lanceur` : au combat, son camp ; sinon l'attaque que son dialogue peut déclencher, puis le but de la compagnie
 *  qui le tient. */
function intentionDe(s: Jeu, lanceur: Combatant, c: Combatant): IntentionRevelee {
  if (inBattleId(s.battle, c.id) && !s.battle?.over) return { nature: 'camp', hostile: effectivelyHostile(lanceur, c) };
  if (!opsRetenues(dialogueDe(s, c.id), (n) => n.type === 'startCombat').next().done) return { nature: 'attaque' };
  const motif = compagnieTenante(s, c.id)?.pilotage?.motif;
  return motif ? { nature: 'but', but: motif.but, lieu: nomDuLieu(s.worldMap, motif.cible.lieu) } : { nature: 'rien' };
}

/** Le personnage `id` de la scène dit-il un mensonge au groupe : une réplique marquée `mensonge`, à son dialogue ou à celui d'un autre où il prend la parole ? LDB 43 l.289 */
const mentAuGroupe = ({ scene }: Pick<Jeu, 'scene'>, id: string): boolean => !!scene && [...dialoguesDeLaScene(scene).values()].some((d) => d.nodes.some((n) => n.mensonge
  && (n.speakerId ? n.speakerId.id === id : scene.entities.some((e) => e.id === id && e.dialogueId?.id === d.id))));

/** Les événements qui lèvent un des effets du Sort `spellId` : ceux dont le Flow joue `leverLEffetDurable`. RM 48 l.51 */
const leveesDuSort = (spellId: string, cat: Catalogue): EffectTrigger[] => {
  const declenches = opsRetenues(entreeDe('spells', spellId, cat)?.effects, (n) => typeof n.trigger === 'string' && !opsRetenues(n.flow, (o) => o.op === 'leverLEffetDurable').next().done);
  return [...new Set([...declenches].map((n) => n.trigger as EffectTrigger))];
};

/** `c` porte-t-il une tenue ou une armure, sous laquelle une mutation échappe au regard ? VDM 27 l.278 */
const enTenue = (c: Combatant): boolean => (c.items ?? []).some((i) => !!i.equipped && !i.container && sePorteAReception(i));

/** Les maléfices que porte `c`, chacun avec ce qu'il lui reste et ce qui le lève. RM 48 l.51 */
const maleficesDe = (c: Combatant, cat: Catalogue): MaleficeRevele[] => sortsActifs([c], [], cat).filter(({ spellId }) => estUnMalefice(spellId, cat)).map(({ spellId }) => {
  const duree = c.activeEffects?.find((e) => lancerDe(e)?.spellId === spellId)?.duration;
  return { sort: spellId, levee: leveesDuSort(spellId, cat), ...(duree?.scale === 'rounds' ? { reste: { rounds: duree.left } } : duree?.scale === 'clock' ? { reste: { jusquA: duree.until } } : {}) };
});

/** Les effets durables de `c` qu'une Activité tient en réserve pour son prochain Test : les symboles d'Augure. VDM 19 l.22 ; VDM 45 l.64 */
const presagesDe = (c: Combatant): string[] => effetsAgissants(c).flatMap((e) => (e.effectId && e.source?.kind === 'activite' && e.passive?.some((o) => o.op === 'testMod' && o.usage === 'prochain') ? [e.effectId] : []));

/** Les Attributs du corps. VDM 33 l.120 */
const ATTRIBUTS_PHYSIQUES = ['force', 'endurance', 'initiative', 'agilite', 'dexterite'] as const satisfies readonly CharKey[];

/** Les métaux et les gemmes de l'objet `uid` de `c`. ISS 10 l.55 */
function matieresDe(c: Combatant, uid: string, cat: Catalogue): MetalOuGemme[] {
  const objet = (c.items ?? []).find((i) => i.uid === uid) ?? c.weapons.find((w) => w.uid === uid);
  return objet ? metauxEtGemmesDe(objet, cat) : [];
}

/** Ce que `champ` dit de `c` : `nombre`, au plus tant de Traits ; `auRegard`, ce qui s'en voit seulement ; `sensMagique`, ce qu'en livrent les sens magiques,
 *  rien d'un être qui leur semble ordinaire ; `vents`, ces Domaines seuls. LDB 47 l.340 ; ISS 14 l.43 */
function faitDeLaPersonne(s: EtatLu, lanceur: Combatant, c: Combatant, champ: ChampDUnePersonne, { nombre, auRegard, sensMagique, ventsDeMagie: vents }: { nombre?: number; auRegard?: true } & Pick<RevelationAuLanceur, 'sensMagique' | 'ventsDeMagie'> = {}): FaitDUnePersonne {
  const nom = nomDe(c), { catalogue: cat } = s;
  const muet = !!sensMagique && semble(c, 'ordinaire', cat);
  const duVent = (d: string | undefined): boolean => !muet && (!vents || vents.some((v) => v === d));
  const sorts = () => sortsActifs([c], [], cat).filter((x) => duVent(entreeDe('spells', x.spellId, cat)?.domain?.id));
  switch (champ) {
    case 'ambitions': return { quoi: champ, nom, ambitions: ambitionsDuPorteur(s, { heros: c.id }).filter((a) => !a.accomplie).map((a) => ({ sorte: a.sorte.id, titre: dataLabel(a.ambition.titre) })) };
    case 'sante': return {
      quoi: champ, nom, blessures: c.wounds.current, max: c.wounds.max, etats: (c.conditions ?? []).map((e) => e.id), critiques: c.criticalWounds ?? 0, maladies: (c.diseases ?? []).map((m) => m.id),
    };
    case 'attributPhysique': {
      const valeurs = caracteristiquesEffectives(c, cat);
      return { quoi: champ, nom, attribut: ATTRIBUTS_PHYSIQUES.reduce((m, k) => (valeurs[k] > valeurs[m] ? k : m)) };
    }
    case 'profil': return { quoi: champ, nom, mouvement: effectiveMovement(c, cat), blessures: c.wounds.max, caracteristiques: caracteristiquesEffectives(c, cat) };
    case 'competences': return { quoi: champ, nom, competences: (c.skills ?? []).map((x) => ({ id: x.id, ...(x.spec === undefined ? {} : { spec: x.spec }), valeur: testValue(c, { skill: x }, undefined, cat) })) };
    case 'talents': return { quoi: champ, nom, talents: effectiveTalents(c, cat).map((x) => ({ id: x.talentId, ...(x.spec === undefined ? {} : { spec: x.spec }), rang: x.times })) };
    case 'traits': return { quoi: champ, nom, ids: [...new Set(traitsPortes(c, cat).map((x) => x.id))].slice(0, nombre) };
    case 'mutations': return { quoi: champ, nom, ids: (auRegard ? (c.mutations ?? []).filter((m) => m.kind === 'physique' && !semble(c, 'sansTache', cat) && !(entreeDe('mutations', m.id, cat)?.sousLaTenue && enTenue(c))) : mutationsComptees(c)).map((m) => m.id) };
    case 'sorts': return { quoi: champ, nom, ids: sorts().map((x) => x.spellId) };
    case 'sorcier': return { quoi: champ, nom, oui: !muet && domainesPratiques(c, cat).length > 0 };
    case 'mensonge': return { quoi: champ, nom, oui: mentAuGroupe(s, c.id) };
    case 'reticence': return { quoi: champ, nom };
    case 'specialisation': {
      const [forte] = muet ? [] : (c.skills ?? []).filter((x) => refCouvre({ id: 'focalisation' }, x) && x.spec !== undefined).sort((a, b) => b.advances - a.advances);
      return { quoi: champ, nom, ...(forte ? { domaine: forte.spec } : {}) };
    }
    case 'presages': return { quoi: champ, nom, effets: presagesDe(c) };
    case 'malefices': return { quoi: champ, nom, malefices: maleficesDe(c, cat) };
    case 'magie': return {
      quoi: champ, nom, vents: [...new Set([...domainesPratiques(c, cat).filter(duVent), ...sorts().flatMap((x) => entreeDe('spells', x.spellId, cat)?.domain?.id ?? [])])].filter((d) => entreeDe('domains', d, cat)?.ventDeMagie),
      ...(sorts().length ? { sort: true as const } : {}),
    };
    case 'metal': return { quoi: champ, nom, objets: objetsVisables(c, { dans: 'possessions', matiere: 'metal' }, cat).map((o) => ({ nom: o.label, matieres: matieresDe(c, o.uid, cat) })), pistoles: bourseOf(c).silver };
    case 'auteur': return { quoi: champ, nom, ...(lanceur.id === c.id ? {} : { auteur: nomDe(lanceur) }) };
    case 'corruption': return { quoi: champ, nom, points: c.corruption ?? 0, ...(degresDExposition(c, cat).length ? { trait: true as const } : {}) };
    case 'motivation': return { quoi: champ, nom, ...(c.motivation === undefined ? {} : { motivation: c.motivation }) };
    case 'destinee': {
      const texte = c.destinee && c.destinee.nature !== 'proposee' ? predictionDeLaFiche(s, c.destinee, s.catalogue).texte : null;
      return { quoi: champ, nom, ...(texte === null ? {} : { prediction: texte }) };
    }
    case 'intention': return { quoi: champ, nom, intention: intentionDe(s, lanceur, c) };
    default: throw new Error(`reveler : « ${champ} » ne se dit pas d'une personne.`);
  }
}

type FaitDUnePersonne = Extract<FaitRevele, { nom: PlayerText; quoi: ChampDUnePersonne }>;
/** Le fait `f` dit-il quelque chose, ou seulement qu'il n'y a rien à dire ? */
const ditQuelqueChose = (f: FaitDUnePersonne): boolean => (f.quoi === 'corruption' ? f.points > 0 || !!f.trait : f.quoi === 'competences' ? f.competences.length > 0 : f.quoi === 'talents' ? f.talents.length > 0 : f.quoi === 'traits' || f.quoi === 'mutations' || f.quoi === 'sorts' ? f.ids.length > 0
  : f.quoi === 'metal' ? f.objets.length > 0 || f.pistoles > 0 : f.quoi === 'magie' ? f.vents.length > 0 || !!f.sort : f.quoi === 'sorcier' ? f.oui : f.quoi === 'specialisation' ? !!f.domaine : f.quoi === 'presages' ? f.effets.length > 0 : f.quoi === 'malefices' ? f.malefices.length > 0 : true);

/** Un effet de scène ou une op qui nuit à qui le subit. LDB 47 l.53 */
const EFFETS_NUISIBLES: ReadonlySet<unknown> = new Set(['zoneBlast', 'fall', 'inflictDisease', 'inflictTrauma', 'corruptionExposure', 'waterExposure']);
/** Le Flow `flow` nuit-il hors de la réussite d'un Test ? LDB 47 l.53 */
const nuitHorsReussite = (flow: unknown, cat: Catalogue): boolean => !opsRetenues(
  reecrireFlow(flow as Flow, (n) => (n.kind === 'test' ? { ...n, reussite: EMPTY_FLOW } : n)),
  (n) => EFFETS_NUISIBLES.has(n.type) || (typeof n.op === 'string' && (opIsDamage(n as GameOp) || opIsHostileControl(n as GameOp, cat))),
).next().done;

/** Le nom du décor `e`, celui de l'auteur ou de son type. */
export const libelleDuDecor = (e: SceneEntity, cat: Catalogue) => dataLabel(e.label ?? libelleDe('props', garanti(e.kind === 'prop' ? e.decor : undefined, e.id, 'type du décor').id, cat));

/** Ce que l'objet `it` a de dangereux : un poison, lui ou sa charge, un vivre gâté ou qui rend malade. LDB 47 l.53 */
function dangersDeLObjet(s: EtatLu, it: ItemInstance): Extract<FaitRevele, { quoi: 'danger' }>['dangers'] {
  const { catalogue: cat } = s, resoudre = objetDuNarratif(s.campaignNarratif, cat), fiche = ficheDObjetPorte(it, resoudre);
  const enduit = (it.enchants ?? []).some((e) => (e.onHitEffects ?? []).some((x) => usageDePoison(x.flow)));
  const etat = entreeDe('etatsDObjet', it.etat?.id, cat);
  return [...(estUnPoison(fiche, resoudre) || enduit ? ['poison' as const] : []), ...(etat?.repas && nuitHorsReussite(etat.repas, cat) ? ['gate' as const] : [])];
}

/** L'ouvrage qui referait l'objet `it`, aux Atouts, aux Défauts et au Sort qu'il porte ; `undefined` : nul ne le fabrique. HEPG 47 l.125 ; ADE II 21 l.25-36 */
function ouvrageDeLObjet({ catalogue: cat }: EtatLu, it: ItemInstance): Extract<FaitRevele, { quoi: 'fabrication' }>['ouvrage'] {
  const fiche = entreeDe('trappings', it.trappingId, cat);
  if (!fiche) return undefined;
  const siens = it.qualities.map((q) => q.id).filter((id) => !fiche.qualities?.some((q) => q.id === id)), admis = qualitesDArtisanat(cat);
  const parmi = (ids: readonly string[]): string[] => siens.filter((id) => ids.includes(id));
  const cote = ouvrageDArtisanat(fiche, { atouts: parmi([...admis.atouts, ...capacitesMagiques(cat)]), defauts: parmi(admis.defauts), sort: it.spec }, undefined, cat);
  return cote && cote.materialsBrass !== null ? { dr: cote.dr, materiaux: cote.materialsBrass } : undefined;
}

/** Ce que `champs` disent de la mort de `c`. ADE II 13 l.73 ; VDM 57 l.228 */
function mortDe(s: EtatLu, c: Combatant, champs: RevelationAuLanceur['champs'] = []): MortRevelee {
  const deces = garanti(c.deces, c.id, 'décès');
  const auteurId = auteurDeLaCause(deces), entite = entiteDeLaCause(deces), auteur = auteurId ? acteursEnJeu(s).find((x) => x.id === auteurId) : undefined;
  const espece = champs.includes('espece') ? planDeLEspece(c.species, s.catalogue)?.label : undefined;
  return {
    ...(champs.includes('cause') ? { cause: { genre: deces.genre, ...(auteur ? { auteur: nomDe(auteur) } : {}), ...(entite ? { source: effectRef({ source: entite }) } : {}) } } : {}),
    ...(champs.includes('date') ? { a: deces.a ?? s.gameTime } : {}),
    ...(espece === undefined ? {} : { espece: dataLabel(espece) }),
  };
}

/** Les personnes de la scène que ni le combat ni l'état ne tient encore en jeu, chacune sur sa fiche (`ficheDuPnjDeScene`). */
export const personnesHorsJeu = (s: EtatLu): Combatant[] => {
  const enJeu = new Set(acteursEnJeu(s).map((c) => c.id));
  return (s.scene?.entities ?? []).filter((e) => e.kind === 'personnage' && !enJeu.has(e.id)).flatMap((e) => ficheDuPnjDeScene(s, e.id, accueilDuGroupe(s)) ?? []);
};

/** Ceux sur qui un Sort peut tenir et, hors combat, les personnes de la scène, chacun à la case où il se tient (`caseDuCorps`) ; la coque du trajet, à celle
 *  du groupe qu'elle porte. */
export const acteursPlaces = (s: EtatLu): { acteur: Combatant; place: Combatant }[] =>
  [...porteursDeSorts(s), ...(s.battle ? [] : personnesHorsJeu(s))].flatMap((acteur) => {
    const pos = !s.battle && acteur.id === s.travelPlan?.vehicle?.id ? s.partyPos : caseDuCorps(s, acteur);
    return pos ? [{ acteur, place: { ...acteur, pos } }] : [];
  });

/** Les corps en jeu et ceux de la scène que nul combat ne mène, chacun à sa case. */
function corpsDeLaScene(s: EtatLu): Combatant[] {
  const acteurs = acteursEnJeu(s).map((c): Combatant => (s.battle || !s.party.some((h) => h.id === c.id) ? c : { ...c, pos: s.partyPos }));
  return [...acteurs, ...personnesHorsJeu(s)];
}

/** Les morts à `metres` au plus de `porteur`, tombés depuis `mois` mois au plus. VDM 57 l.228 */
function mortsAutour(s: EtatLu, porteur: Combatant, metres: number, mois: number): Combatant[] {
  const { scene, catalogue } = s, centre = caseDuRegard(s, porteur);
  if (!scene || !centre) return [];
  return corpsDeLaScene(s).filter((c) => c.dead && c.deces && c.pos && rangDuMois(s.gameTime, catalogue) - rangDuMois(c.deces.a ?? s.gameTime, catalogue) <= mois
    && distanceDeCombat(scene, { ...porteur, pos: centre }, c, catalogue) <= porteeEnCases(metres, echelleDe(scene)));
}

/** Les êtres vivants de la scène, embusqués compris, à `metres` au plus de `porteur`, ou de `centre`, hors lui. */
function vivantsAutour(s: EtatLu, porteur: Combatant, metres: number, centre = caseDuRegard(s, porteur)): (Combatant & { pos: PresenceRevelee['pos'] })[] {
  const { scene, catalogue } = s;
  if (!scene || !centre) return [];
  return corpsDeLaScene(s).flatMap((c) => (c.id === porteur.id || c.dead || !c.pos
    || distanceDeCombat(scene, { ...porteur, pos: centre }, c, catalogue) > porteeEnCases(metres, echelleDe(scene)) ? [] : [{ ...c, pos: c.pos }]));
}

/** Les êtres à `metres` au plus de `porteur` que retient l'op `op` (`parmi`, `enVue`), avec ce que ses `champs` disent d'eux, ceux dont ils ne disent rien écartés ;
 *  `lanceur` : qui les cherche. */
function presencesAutour(s: EtatLu, porteur: Combatant, lanceur: Combatant, metres: number, { parmi, enVue, champs }: Pick<RevelationAuLanceur, 'parmi' | 'enVue' | 'champs'>): PresenceRevelee[] {
  const lieu = faitsDuLieu(() => s);
  return vivantsAutour(s, porteur, metres).flatMap((c) => {
    if (parmi && !evalCondition(parmi, combatConditionCtx(c, { label: '', caster: lanceur, now: s.gameTime, catalogue: s.catalogue }, lieu), s.catalogue)) return [];
    const nom = nomEnVue(s, c.id);
    if (enVue && nom === null) return [];
    const vu = nom ?? t('vision.horsDeVue');
    const faits = champs?.map((champ) => faitDeLaPersonne(s, lanceur, c, champ, { auRegard: true })).filter(ditQuelqueChose).map((f): FaitRevele => ({ ...f, nom: vu }));
    return faits && !faits.length ? [] : [{ id: c.id, nom: vu, pos: c.pos, ...(faits ? { faits } : {}) }];
  });
}

/** Les objets à `metres` au plus de `porteur`, ou de `centre`, que `viser` retient des possessions d'un porteur : au sol, dans un décor qui en garde, puis parmi les possessions de ceux qui s'y tiennent et de `porteur`. VDM 27 l.39 */
export function objetsAutour(s: EtatLu, porteur: Combatant, metres: number, viser: (c: Combatant) => readonly Pick<ObjetVise, 'uid' | 'label'>[], centre = caseDuRegard(s, porteur)): (ObjetRevele & { id: string; pos: PresenceRevelee['pos'] })[] {
  const { scene, objetsAuSol, catalogue: cat, flags } = s;
  if (!scene || !centre) return [];
  const portee = porteeEnCases(metres, echelleDe(scene));
  let rang = 0;
  const deLaFiche = (id: string): ItemInstance[] => { const it = itemFromTrappingById(id, () => `${id}-${rang += 1}`, objetDuNarratif(s.campaignNarratif, cat), undefined, cat); return it ? [it] : []; };
  const admis = (lot: readonly ItemInstance[]) => viser(porteurDuLot(porteur, lot));
  const desDecors = scene.entities.filter((e) => distanceEntre(echelleDe(scene), centre, e.pos) <= portee).flatMap((e) => {
    const pos = { ...e.pos, z: e.z };
    if (objetsAuSol[e.id]) return admis(objetsAuSol[e.id]).map((o) => ({ id: o.uid, nom: o.label, pos }));
    if (e.kind !== 'prop') return [];
    const gardes = actionsAuthorees(e, flags).flatMap((a) => [...opsRetenues(flowRestant(e.id, a, flags), (n) => n.type === 'giveTrapping' && n.objet !== undefined)])
      .flatMap((n) => deLaFiche((n.objet as { id: string }).id));
    return admis(gardes).map((o) => ({ id: `${e.id}/${o.uid}`, nom: o.label, chez: libelleDuDecor(e, cat), pos }));
  });
  const surEux = [...vivantsAutour(s, porteur, metres, centre), { ...porteur, pos: centre }]
    .flatMap((c) => viser(c).map((o) => ({ id: o.uid, nom: o.label, chez: c.id === porteur.id ? nomDe(c) : nomEnVue(s, c.id) ?? t('vision.horsDeVue'), pos: c.pos })));
  return [...desDecors, ...surEux];
}

/** Les objets de la nature que cherche l'op `reveler` (`cibleObjet`). */
const objetsDuFiltre = ({ catalogue }: EtatLu, vise: NonNullable<RevelationAuLanceur['cibleObjet']>) => (c: Combatant): readonly ObjetVise[] => objetsVisables(c, vise, catalogue);

/** Les objets à `metres` au plus de `porteur` qu'habite un esprit (`ItemInstance.etat`) que retient `parmi`. LDB 50 l.23 ; CRB 073 l.21 */
function objetsHabitesAutour(s: EtatLu, porteur: Combatant, metres: number, parmi: RevelationAuLanceur['parmi']) {
  const { catalogue: cat } = s;
  const retenu = (id: string): boolean => !!parmi && evalCondition(parmi, combatConditionCtx(pnjSansCase({ ref: id }, id, id, sourceDeLaGraine, cat), { label: '', now: s.gameTime, catalogue: cat }), cat);
  return objetsAutour(s, porteur, metres, (c) => objetsVisables(c, { dans: 'possessions' }, cat).filter(({ uid }) => { const esprit = c.items?.find((i) => i.uid === uid)?.etat?.esprit; return !!esprit && retenu(esprit); }));
}

/** Les lieux de `nature` à `metres` au plus du groupe, sur la carte du monde. LDB 48 l.698 ; VDM 39 l.263 ; DSLF 018 l.33 */
function lieuxAutour(s: EtatLu, metres: number, nature: NonNullable<RevelationAuLanceur['nature']>): LieuRevele[] {
  const { worldMap, scene, catalogue: cat } = s, km = metres / 1000;
  const ici = lieuDuGroupe(s)?.id;
  const pres = (id: IdDeLieu | undefined) => (id === undefined ? {} : { pres: nomDuLieu(worldMap, id) });
  if (nature === 'naturels') {
    const deLaCarte = worldMap && ici ? naturelsALaRonde(worldMap, ici, km, cat) : [];
    const deLaScene = (scene?.milieux ?? []).filter((m) => !entreeDe('milieux', m, cat)?.bati && !deLaCarte.some((x) => x.milieu === m));
    return [...deLaScene.map((milieu) => ({ milieu })), ...deLaCarte.map(({ milieu, lieu }) => ({ milieu, ...pres(lieu) }))];
  }
  const alentour = worldMap && ici ? lieuxALaRonde(worldMap, ici, km) : [];
  if (nature === 'receleurs') {
    const ctx = conditionCtxDe(s);
    return alentour.flatMap((p): LieuRevele[] => {
      const etablissement = p.services?.find((e) => niveauDeLEtablissement({ niveauxEffectifs: ctx.monde?.niveauxEffectifs, cat }, p.id, e)?.recel);
      if (etablissement) return [{ etablissement: dataLabel(etablissement.label ?? refLabel('lieuxServices', etablissement.kind, undefined, cat)), ...pres(p.id) }];
      return (tailleDuLieu(p, ctx) ?? 0) >= TAILLE_D_UNE_VILLE ? [pres(p.id)] : [];
    }).slice(0, 1);
  }
  const scenes = [...(scene && !alentour.some((p) => p.scene.id === scene.id) ? [{ id: scene.id, lieu: undefined }] : []), ...alentour.map((p) => ({ id: p.scene.id, lieu: p.id }))];
  return scenes.flatMap(({ id: la, lieu }) => phenomenesDeLaScene(s, la)
    .filter(({ id }) => TELLURIQUES.has(garanti(findArcanePhenomenonById(id, cat), id, 'phénomène arcanique').kind)).map(({ id }) => ({ phenomene: id, ...pres(lieu) })));
}

/** La Taille à partir de laquelle un lieu est une ville. MSRC 40 l.43-49 */
const TAILLE_D_UNE_VILLE = 3;
/** Ce qui conduit ou borne une ligne de force : elle, sa jonction, la pierre levée. VDM 39 l.263 */
const TELLURIQUES: ReadonlySet<string> = new Set(['ligne-de-force', 'nexus', 'pierre-gardienne']);

/** Les êtres et les objets que des sorts en cours révèlent au siège local (`ActiveEffect.passive`), un héros lanceur les disant au sien seul. */
export function presencesRevelees(s: EtatLu): PresenceRevelee[] {
  const vus = new Map<string, PresenceRevelee>();
  for (const porteur of acteursEnJeu(s)) {
    for (const effet of porteur.activeEffects ?? []) {
      const lanceurId = lancerDe(effet)?.casterId ?? porteur.id;
      const lanceur = acteursEnJeu(s).find((c) => c.id === lanceurId) ?? porteur;
      if (lanceur.camp !== 'groupe' || !ownsLocal(s, lanceurId)) continue;
      for (const op of effet.passive ?? []) {
        if (op.op !== 'reveler' || typeof op.radiusM !== 'number') continue;
        const trouves = op.quoi === 'presences' ? [...presencesAutour(s, porteur, lanceur, op.radiusM, op), ...(op.champs ? [] : objetsHabitesAutour(s, porteur, op.radiusM, op.parmi))] : op.cibleObjet ? objetsAutour(s, porteur, op.radiusM, objetsDuFiltre(s, op.cibleObjet)) : [];
        for (const { id, nom, pos, ...reste } of trouves) vus.set(id, { id, nom, pos, ...('faits' in reste ? { faits: reste.faits } : {}) });
      }
    }
  }
  return [...vus.values()];
}

/** Le cap, sur le plan de la scène, du Nord, de `cible` ou d'un objet perdu, vus de `lanceur`. LDB 47 l.239-245 ; RM 48 l.315 ; VDM 45 l.207 */
function directionRevelee(s: EtatLu, lanceur: Combatant, cible: Combatant, { vers, objet }: Pick<RevelationAuLanceur, 'vers' | 'objet'>): FaitRevele {
  if (vers === 'objetPerdu') {
    const perdu = objetsPerdus(s).find((o) => o.id === objet), ou = caseDuRegard(s, lanceur);
    return { quoi: 'direction', nom: perdu ? dataLabel(perdu.label) : t('journal.revelation.objetPerdu'), ...(perdu?.pos && ou && (ou.x !== perdu.pos.x || ou.y !== perdu.pos.y) ? { cap: facingToward(ou, perdu.pos, s.scene ? echelleDe(s.scene) : undefined) } : {}) };
  }
  if (vers !== 'cible') return { quoi: 'direction', cap: rotateDir8('N', Math.round((s.scene?.northDeg ?? 0) / 45)) };
  const [de, a] = [lanceur, cible].map((c) => (s.party.some((h) => h.id === c.id) ? caseDuRegard(s, c) : c.pos));
  const nom = nomEnVue(s, cible.id) ?? nomDe(cible);
  return { quoi: 'direction', nom, ...(de && a && (de.x !== a.x || de.y !== a.y) ? { cap: facingToward(de, a, s.scene ? echelleDe(s.scene) : undefined) } : {}) };
}

/** Le premier indice de la scène que le groupe ignore : au dialogue de `cible`, sinon ailleurs dans la scène. */
function indiceSuivant(s: Pick<Jeu, 'clues' | 'campaignNarratif' | 'scene'>, cible: Pick<Combatant, 'id'>) {
  const { clues, campaignNarratif, scene } = s;
  const connu = indiceDuNarratif(campaignNarratif);
  for (const lieu of [dialogueDe(s, cible.id), scene?.dialogues, scene?.triggers, scene?.entities]) {
    for (const n of opsRetenues(lieu, (e) => e.type === 'revealClue')) {
      const { indiceId } = n as { indiceId: string };
      if (!clues[indiceId] && connu(indiceId)) return { type: 'revealClue' as const, indiceId };
    }
  }
  return undefined;
}

/** Les PNJ de la scène, hors rencontre, que le groupe connaît (`pnjsEnVue`) et que `spell` peut viser : il révèle une personne, la fait parler ou la détourne de lui. */
export const pnjsAReveler = (s: Jeu, spell: Pick<SpellData, 'effects'>): Combatant[] =>
  (opsRetenues(spell.effects, (n) => (n.op === 'reveler' && (n.quoi === 'personne' || n.quoi === 'parole')) || n.op === 'detourneDeLAuteur').next().done ? [] : pnjsEnVue(s));

/** Fait parler `cible`, ou la personne connue `connu`, où qu'elle soit : son dialogue s'ouvre hors d'un combat, sinon elle livre un indice que le groupe
 *  ignore, à défaut rien. LDB 48 l.520 ; VDM 45 l.147 ; VDM 57 l.238 ; ADE I 23 l.48 */
function faireParler(get: Get, set: Set, lanceur: Combatant, cible: Combatant, connu: string | undefined): FaitRevele {
  const s = get(), loin = connu === undefined ? undefined : [...personnesRencontrees(s, {}, lanceur), ...personnesRencontrees(s, { morts: true }, lanceur)].find((p) => p.id === connu);
  const scene = loin?.scene ?? s.scene, id = loin?.entite.id ?? cible.id, nom = loin?.label ?? (connu === undefined ? nomEnVue(s, cible.id) ?? nomDe(cible) : nomDe(garanti(placeDuHeros(s, connu), connu, 'recherché du monde').heros));
  const dialogue = connu !== undefined && !loin ? undefined : dialogueDe({ scene }, id);
  if (dialogue && !s.dialogue && (!s.battle || s.battle.over) && lanceur.camp === 'groupe') {
    set({ dialogue: ouvrirDialogue(s, dialogue, id, loin && loin.scene.id !== s.scene?.id ? loin.scene.id : undefined) });
    return { quoi: 'parole', nom };
  }
  const effet = connu !== undefined && !loin ? undefined : indiceSuivant({ ...s, scene }, { id });
  if (!effet) return { quoi: 'parole', nom, muette: true };
  nePeutPasDifferer(applyEffects(get, set, [effet], undefined, undefined, { heroId: lanceur.id }), 'revelation.parole');
  return { quoi: 'parole', nom };
}

/** Révèle les portes dissimulées à `metres` au plus de `porteur`, sans Test, et rend leur nombre. VDM 45 l.118 */
export function revelerLesPassages(get: Get, set: Set, porteur: Combatant, metres: number): number {
  const { scene } = get(), centre = caseDuRegard(get(), porteur);
  if (!scene || !centre) return 0;
  const portee = porteeEnCases(metres, echelleDe(scene));
  const portes = (scene.walls ?? []).filter((seg) => porteMasquee(scene, seg) && (seg.z ?? 0) === (centre.z ?? 0) && casesDeFace(seg, 'les-deux').some((c) => distanceEntre(echelleDe(scene), centre, c) <= portee));
  if (portes.length) nePeutPasDifferer(applyEffects(get, set, portes.map(({ x, y, side, z }) => ({ type: 'setDoor' as const, x, y, side, z: z ?? 0, revealed: true as const })), undefined, undefined, { heroId: porteur.id }), 'revelation.passages');
  return portes.length;
}

/** Révèle les portes dissimulées qu'atteint un passif `reveler` `passages` d'un membre du groupe, là où il vient de se poser. VDM 45 l.118 */
export function eclairerLesPassages(get: Get, set: Set): void {
  for (const h of get().party) for (const o of (h.activeEffects ?? []).flatMap((e) => e.passive ?? [])) {
    if (o.op === 'reveler' && o.quoi === 'passages' && typeof o.radiusM === 'number') revelerLesPassages(get, set, h, o.radiusM);
  }
}

/** Les champs qui disent les pensées d'une personne, tus sous une apparence `secret`. HEPG 37 l.71 */
const PENSEES: ReadonlySet<ChampDUnePersonne> = new Set(['motivation', 'intention', 'ambitions', 'mensonge']);

/** Le crochet d'`applyOps` qui JOUE l'op `reveler` (`OpsCtx.onRevelation`). */
export function crochetDeRevelation(get: Get, set: Set): Required<Pick<OpsCtx, 'onRevelation'>> {
  return {
    onRevelation: (cible, op, quantite, ctx) => {
      const lanceur = ctx.caster ?? cible;
      const lecteur = op.a === 'cible' ? cible : lanceur;
      const auSiege = op.a === 'groupe' ? {} : lecteur.camp === 'groupe' ? { auSiegeDe: lecteur.id } : { auMJ: true as const };
      const dire = (revele: FaitRevele): EntreeDuJournal => ({ sorte: 'revelation', revele, ...auSiege });
      const s: EtatLu = get(), nombre = op.count === undefined ? undefined : Number(op.count);
      if (nombre === 0) return [];
      const tait = op.connu === undefined && semble(cible, 'secret', s.catalogue);
      switch (op.quoi) {
        case 'personne': return (op.champs ?? []).map((champ) => dire(tait && PENSEES.has(champ) ? { quoi: 'parole', nom: nomDe(cible), muette: true } : faitDeLaPersonne(s, lanceur, cible, champ, { nombre, sensMagique: op.sensMagique, ventsDeMagie: op.ventsDeMagie })));
        case 'objet': {
          const uids = [op.objet ?? ctx.objet ?? []].flat();
          if (op.champs?.includes('fabrication')) return (cible.items ?? []).filter((it) => uids.includes(it.uid)).map((it) => {
            const ouvrage = ouvrageDeLObjet(s, it);
            return dire({ quoi: 'fabrication', objet: dataLabel(itemLabel(it, s.catalogue)), ...(ouvrage ? { ouvrage } : {}) });
          });
          if (op.champs) {
            const decor = s.scene?.entities.find((e) => e.kind === 'prop' && uids.includes(e.id));
            const dits = decor ? [{ objet: libelleDuDecor(decor, s.catalogue), dangers: actionsAuthorees(decor, s.flags).some((a) => nuitHorsReussite(a.flow, s.catalogue)) ? ['piege' as const] : [] }]
              : (cible.items ?? []).filter((it) => uids.includes(it.uid)).map((it) => ({ objet: dataLabel(itemLabel(it, s.catalogue)), dangers: dangersDeLObjet(s, it).slice(0, nombre) }));
            return dits.map((d) => dire({ quoi: 'danger', ...d }));
          }
          const caches = (cible.items ?? []).filter((it) => uids.includes(it.uid) && resteAApprendre(it));
          if (!caches.length) return [dire({ quoi: 'objetSansSecret' })];
          const appris = caches.map((it) => ({ it, x: toutApprendre(it, s.catalogue) }));
          recomputeLoadout(cible, s.catalogue);
          return appris.map(({ it, x }) => ({ ...entreeDeFait(lanceur, faitDeConnaissance(lanceur, objetTenu(it), x)), ...auSiege }));
        }
        case 'indice': {
          for (let n = 0; n < quantite; n += 1) {
            const effet = indiceSuivant(get(), cible);
            if (!effet) return n ? [] : [dire({ quoi: 'aucunIndice' })];
            nePeutPasDifferer(applyEffects(get, set, [effet], undefined, undefined, { heroId: lanceur.id }), 'revelation.indice');
          }
          return [];
        }
        case 'direction': return [dire(directionRevelee(s, lanceur, cible, op))];
        case 'mort': return [dire(op.radiusM === undefined ? { quoi: 'mort', nom: nomDe(cible), ...(cible.deces ? { mort: mortDe(s, cible, op.champs) } : {}) }
          : { quoi: 'morts', metres: quantite, morts: mortsAutour(s, cible, quantite, nombre ?? quantite).map((c) => mortDe(s, c, op.champs)) })];
        case 'meteo': return prevoirLaMeteo(get, set, quantite, lanceur) ? [] : [dire({ quoi: 'aucuneMeteo' })];
        case 'tempetes': {
          const tempete = tempeteDuLieu(s);
          return [dire(tempete ? { quoi: 'tempete', ...tempete } : { quoi: 'aucuneTempete' })];
        }
        case 'presences': {
          const vus = presencesAutour(s, cible, lanceur, quantite, op);
          return op.champs && vus.length ? vus.flatMap((p) => p.faits ?? []).map(dire) : [dire({ quoi: 'presences', noms: [...vus, ...(op.champs ? [] : objetsHabitesAutour(s, cible, quantite, op.parmi))].map((p) => p.nom), metres: quantite })];
        }
        case 'objets': return [dire({ quoi: 'objets', objets: objetsAutour(s, cible, quantite, (c) => objetsDuFiltre(s, garanti(op.cibleObjet, op.op, 'objets cherchés'))(c).filter(({ uid }) => op.objet === undefined || uid === op.objet)).map(({ nom, chez }) => ({ nom, ...(chez === undefined ? {} : { chez }) })), metres: quantite })];
        case 'lieux': {
          const nature = garanti(op.nature, op.op, 'nature des lieux');
          return [dire({ quoi: 'lieux', nature, lieux: lieuxAutour(s, quantite, nature), km: Math.round(quantite / 100) / 10 })];
        }
        case 'parole': return [dire(tait ? { quoi: 'parole', nom: nomDe(cible), muette: true } : faireParler(get, set, lanceur, cible, op.connu))];
        case 'passages': return [dire({ quoi: 'passages', nombre: revelerLesPassages(get, set, cible, quantite), metres: quantite })];
      }
    },
  };
}
