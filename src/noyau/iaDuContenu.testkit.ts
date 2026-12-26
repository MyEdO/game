/**
 * LE CONTENU PROPOSÉ À L'IA (#5042) : le porteur qui ne connaît qu'une entrée du catalogue, les situations de combat où
 * la lui proposer, et ce qu'en font la décision (`decisionNotee`) ou son tour joué. Un sort est servi quand un candidat de la
 * décision le lance ou le focalise avec une utilité au-dessus de 0, qu'il l'emporte ou non sur la frappe de l'épée.
 */
import { casterTalents, sortDeLEdition, talentOuvre, type CasterTalent } from '../engine/grimoire';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST, tombeDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { COND, poserLEtat } from '../engine/conditions';
import { engage } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, recomputeLoadout, sertLeMetier } from '../engine/items';
import { OPTIONAL_RULES } from '../engine/policy';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Condition } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { collectionDuCatalogue, composer, regleOffertePour, type Catalogue, type Composition } from '../data/schemas/catalogue/catalogue';
import type { ActionId } from '../data';
import { drFixe } from '../engine/tests.testkit';
import { poserLElan } from '../engine/elan';
import { PSY } from '../engine/psych/registry';
import { spellIsOffensive } from '../engine/polariteDesOps';
import { garanti } from '../lib/garanti';
import { offresDeLActif, type Offre } from './actionRegistry';
import type { Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf, poser } from './combatDeTest.testkit';
import { aiTurnLog, applyCast, buildAiInput, clearAiTurnLog } from './combatFlow';
import { availableAttacks } from './combatManeuvers';
import { consumeAiRanking, decisionNotee, setAiTrace, type EnemyAction } from './monde/ai';
import type { Jeu } from './etat';
import { tientLeTour } from './monde/combatants';
import type { Scene } from './monde/scene';
import { STOCK, type Famille } from './iaDuContenu.stock.testkit';
import { mountUp } from './mount';
import { deDeCombat, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';

/** Le catalogue du cœur `coeur`, ses règles optionnelles à leur défaut, ou toutes actives : chaque interrupteur mis, chaque
 *  mode éteint à son premier choix. */
export function catalogueDeLaPasse(coeur: Coeur, toutesLesRegles: boolean): Catalogue {
  const regles = !toutesLesRegles ? {} : Object.fromEntries(OPTIONAL_RULES.filter((r) => regleOffertePour(r, coeur)).flatMap((r): [string, string | boolean][] => {
    if (r.kind === 'flag') return [[r.id, true]];
    return r.kind === 'mode' && r.default === 'off' ? [[r.id, garanti(r.options?.find((o) => o !== 'off'), r.id, 'choix du mode')]] : [];
  }));
  return composer(BIBLIOTHEQUE, { regles: regles as Composition['regles'], coeur });
}

/** Les sorts que l'IA peut lancer en combat sous `cat` : ceux de son édition, rituels exclus. */
export const sortsDuCombat = (cat: Catalogue): SpellData[] => collectionDuCatalogue('spells', cat).filter((s) => !s.isRitual && sortDeLEdition(s, cat));

const PROFIL = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 35, endurance: 35, initiative: 40, agilite: 40, dexterite: 40, intelligence: 65, 'force-mentale': 65, sociabilite: 65 } as const;
const PORTEUR = 'porteur';
/** Les graines des dés d'une situation : le relevé d'une entrée ne dépend pas de celles qui la précèdent ; une manœuvre
 *  qu'ouvrent les dés du tour les essaie toutes. */
const GRAINES = [1, 2, 3, 4] as const;

/** Ce que l'entrée proposée exige de la scène : le Talent qui l'ouvre, la forme d'arme et les Groupes d'adversaires
 *  qu'elle nomme, les Groupes et les Traits que lisent ses Conditions, les Groupes de ceux qu'elle touche, les outils et les Compétences de son support. */
interface Exigences { talents: Combatant['talents']; formes: readonly string[]; groupes: string[]; traits: string[]; siens: string[]; outils: readonly string[]; skills: Combatant['skills'] }

const SANS_EXIGENCE: Exigences = { talents: [], formes: [], groupes: [], traits: [], siens: [], outils: [], skills: [] };

/** Les valeurs du champ `cle`, à toute profondeur de `noeud`. */
function valeursDuChamp(noeud: unknown, cle: string): unknown[] {
  if (!noeud || typeof noeud !== 'object') return [];
  return Object.entries(noeud).flatMap(([k, v]) => (k === cle ? [v] : valeursDuChamp(v, cle)));
}

/** Les Talents de lanceur du catalogue, chacun sous chaque spécialisation, et ce qu'ils ouvrent (`casterTalents`). */
function talentsDeLanceur(cat: Catalogue): { talent: Combatant['talents'][number]; ouvre: CasterTalent[] }[] {
  const specs = [undefined, ...collectionDuCatalogue('domains', cat).map((d) => d.id), ...collectionDuCatalogue('gods', cat).map((d) => d.id)];
  return collectionDuCatalogue('talents', cat).filter((t) => t.combat?.castingKind).flatMap((t) => specs.map((spec) => {
    const talent = { talentId: t.id, times: 1, ...(spec ? { spec } : {}) };
    return { talent, ouvre: casterTalents(combattantDeTest({ talents: [talent] }), cat) };
  }));
}

/** Une situation de combat : ses combattants, le porteur en tête, posés pour ce qu'exige l'entrée proposée. */
type Situation = (e: Exigences) => Combatant[];

/** L'atelier des situations sous le catalogue `cat`. */
function situationsSous(cat: Catalogue) {
  const vents = collectionDuCatalogue('domains', cat).map((d) => ({ id: 'focalisation', spec: d.id, characteristic: 'force-mentale' as const, advances: 30 }));
  const competences = [
    { id: 'langue', spec: 'magick', characteristic: 'intelligence' as const, advances: 30 }, { id: 'priere', characteristic: 'sociabilite' as const, advances: 30 },
    { id: 'focalisation', characteristic: 'force-mentale' as const, advances: 30 }, { id: 'emprise-sur-les-animaux', characteristic: 'force-mentale' as const, advances: 30 }, ...vents,
  ];
  /** Les mêmes Compétences, qu'un bonus sert encore. */
  const aguerris = competences.map((x) => ({ ...x, advances: 15 }));
  const arsenal = collectionDuCatalogue('trappings', cat).filter((t) => t.categorie === 'melee' || t.categorie === 'distance');
  const armeDeForme = (formes: readonly string[]): string => garanti(arsenal.find((t) => t.shape && formes.includes(t.shape.id)), formes.join(), 'arme de cette forme').id;
  const pion = (id: string, kind: 'heros' | 'ennemi', x: number, y: number, formes: readonly string[], over: SurchargeDeCombattant = {}): Combatant => {
    const c = combattantDeTest({ id, label: id, kind, ...(kind === 'ennemi' ? { porteurDeFiche: FICHE_DE_TEST } : {}), characteristics: PROFIL, wounds: blessuresDeBase(14), pos: { x, y }, ...over });
    c.items = [{ ...garanti(itemFromTrappingById(armeDeForme(formes), idsDeTest, undefined, undefined, cat), formes.join(), 'arme'), equipped: true }];
    c.loadouts = [{ id: 'set', main: c.items[0].uid }];
    c.activeLoadoutId = 'set';
    recomputeLoadout(c, cat);
    return c;
  };
  const EPEE = ['epee'];
  const ARC = ['arc'];
  const porteur = (e: Exigences, over: SurchargeDeCombattant = {}, formes = EPEE) => {
    const c = pion(PORTEUR, 'ennemi', 3, 5, e.formes.length ? e.formes : formes, { talents: e.talents, skills: [...competences, ...e.skills!], ...over });
    c.items = [...c.items!, ...e.outils.map((id) => garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'outil'))];
    return c;
  };
  const allie = (x: number, y: number, over?: SurchargeDeCombattant) => pion('allie', 'ennemi', x, y, EPEE, over);
  const adversaire = (n: number, x: number, y: number, over?: SurchargeDeCombattant) => pion(`adversaire-${n}`, 'heros', x, y, EPEE, over);
  const blesse = (c: Combatant, restantes: number, ...etats: (typeof COND)[keyof typeof COND][]): Combatant => {
    c.wounds = { ...c.wounds, current: restantes };
    for (const id of etats) poserLEtat(c, id, 1, cat, { auteur: null });
    return c;
  };
  /** `c` en lanceur vêtu de cuir, qui focalise un Sort de Nécromancie. */
  const lanceur = (c: Combatant, acquises = aguerris): Combatant => {
    const sort = garanti(sortsDuCombat(cat).find((s) => s.domainId?.id === 'necromancie'), 'necromancie', 'sort de Domaine');
    c.items = [...c.items!, { ...garanti(itemFromTrappingById('veste-de-cuir', idsDeTest, undefined, undefined, cat), 'veste-de-cuir', 'armure'), equipped: true }];
    c.skills = acquises;
    c.spells = [sort.id];
    c.focus = { spell: sort.id, dr: 1 };
    recomputeLoadout(c, cat);
    return c;
  };
  /** `c` en prêtre vêtu de métal, qui connaît une Bénédiction. */
  const pretre = (c: Combatant): Combatant => {
    c.items = [...c.items!, { ...garanti(itemFromTrappingById('plastron', idsDeTest, undefined, undefined, cat), 'plastron', 'armure'), equipped: true }];
    c.skills = aguerris;
    c.spells = ['benediction-de-bataille'];
    recomputeLoadout(c, cat);
    return c;
  };
  const desarme = (c: Combatant): Combatant => { c.items = []; recomputeLoadout(c, cat); return c; };
  /** `c` porte les Groupes et les Traits que lisent les Conditions du sort. */
  const nomme = (e: Exigences, c: Combatant): Combatant => ({ ...c, groups: [...c.groups ?? [], ...e.groupes], traits: [...c.traits ?? [], ...e.traits.map((id) => ({ id }))] });
  const auContact = (a: Combatant, b: Combatant, ...reste: Combatant[]) => { engage(a, b); return [a, b, ...reste]; };
  const vise = (e: Exigences): SurchargeDeCombattant => ({ groups: [...new Set(['mort-vivant', 'demon', ...e.groupes])], traits: [{ id: 'mort-vivant' }, { id: 'demoniaque', value: 8 }, ...e.traits.map((id) => ({ id }))], corruption: 3 });
  const BETE: SurchargeDeCombattant = { groups: ['bete'], characteristics: { ...PROFIL, intelligence: 10, 'force-mentale': 15 } };
  const cache = (forme: 'invisible' | 'leurre'): SurchargeDeCombattant => ({ activeEffects: [{ label: forme, bonus: 0, duration: { scale: 'rounds', left: 6 }, passive: [{ op: 'inapercu', forme }] }] });
  const situations = {
    allieBlesse: (e) => [porteur(e), blesse(allie(3, 6), 2, COND.hemorragique, COND.empoisonne), adversaire(1, 10, 5)],
    groupeADistance: (e) => [porteur(e), allie(2, 7), adversaire(1, 9, 5), adversaire(2, 9, 6), adversaire(3, 10, 5)],
    contact: (e) => auContact(porteur(e), adversaire(1, 4, 5), adversaire(2, 9, 8), allie(1, 7)),
    allieATerre: (e) => [porteur(e), tombeDeTest(allie(3, 6)), adversaire(1, 10, 5)],
    allieEntrave: (e) => [porteur(e), blesse(allie(3, 6), 10, COND.sonne, COND.aveugle, COND.empetre, COND.enFlammes, COND.brise), adversaire(1, 10, 5)],
    allieAuContact: (e) => [porteur(e), ...auContact(allie(6, 5), adversaire(1, 7, 5)), adversaire(2, 10, 9)],
    porteurBlesse: (e) => [blesse(porteur(e), 4, COND.hemorragique, COND.empoisonne), allie(2, 7), adversaire(1, 8, 5)],
    vises: (e) => [porteur(e), allie(2, 7), adversaire(1, 9, 5, vise(e)), adversaire(2, 9, 6, vise(e)), adversaire(3, 10, 5, vise(e))],
    visesAuContact: (e) => auContact(porteur(e), adversaire(1, 4, 5, vise(e)), adversaire(2, 4, 4, vise(e))),
    adversaireLanceur: (e) => [porteur(e), allie(2, 7), lanceur(adversaire(1, 8, 5), competences)],
    allieCritique: (e) => [porteur(e), blesse({ ...allie(3, 6), criticalWounds: 2 }, 0, COND.aTerre), adversaire(1, 10, 5)],
    adversairePresqueVaincu: (e) => [porteur(e), blesse(adversaire(1, 8, 5), 1, COND.aTerre)],
    tireurs: (e) => [porteur(e, {}, ARC), pion('allie', 'ennemi', 2, 7, ARC), pion('adversaire-1', 'heros', 9, 5, ARC)],
    allieLanceur: (e) => [porteur(e), lanceur(allie(3, 6)), adversaire(1, 8, 5)],
    porteurDesarme: (e) => auContact(desarme(porteur(e)), adversaire(1, 4, 5), allie(1, 7)),
    adversaireEthere: (e) => auContact(porteur(e), adversaire(1, 4, 5, { groups: ['mort-vivant', 'morts-vivants-etheres'], traits: [{ id: 'ethere' }] }), allie(1, 7)),
    nommesDesDeuxCamps: (e) => auContact(nomme(e, porteur(e)), nomme(e, adversaire(1, 4, 5)), nomme(e, blesse(allie(3, 6), 4, COND.hemorragique))),
    petitNomme: (e) => [porteur(e), { ...nomme(e, adversaire(1, 5, 5)), size: 'petite' }],
    seulContreTous: (e) => [porteur(e), ...[[6, 4], [6, 5], [6, 6], [7, 4], [7, 5], [7, 6]].map(([x, y], n) => adversaire(n + 1, x, y))],
    adversairePretre: (e) => [porteur(e), allie(2, 7), pretre(adversaire(1, 5, 5))],
    allieMort: (e) => [porteur(e), { ...blesse(allie(3, 6), 0), dead: true, deces: {} } as Combatant, adversaire(1, 10, 5)],
    allieEffraye: (e) => { const a = allie(3, 6); a.psychState = [{ type: PSY.peur, sourceId: 'adversaire-1', indice: 1, active: true }, { type: PSY.animosite, active: true }]; return [porteur(e), a, adversaire(1, 10, 5)]; },
    beteAuContact: (e) => auContact(porteur(e), { ...nomme(e, adversaire(1, 4, 5, BETE)), size: 'petite' }, allie(1, 7)),
    corrompuAuContact: (e) => auContact(porteur(e), adversaire(1, 4, 5, { corruption: 4 }), allie(1, 7)),
    lanceursAuContact: (e) => auContact(porteur(e), desarme(lanceur(adversaire(1, 4, 5), competences)), desarme(lanceur(allie(3, 6)))),
    porteurLanceur: (e) => [desarme(lanceur(porteur(e))), adversaire(1, 8, 5)],
    porteurPretre: (e) => [desarme(pretre(porteur(e))), adversaire(1, 8, 5)],
    alliePretre: (e) => [porteur(e), desarme(pretre(allie(3, 6))), adversaire(1, 8, 5)],
    allieAsphyxie: (e) => [porteur(e), allie(3, 6, { activeEffects: [{ label: 'fumée', bonus: 0, duration: { scale: 'rounds', left: 6 }, suffocates: true }] }), adversaire(1, 10, 5)],
    allieExtenue: (e) => [porteur(e), blesse(allie(3, 6), 10, COND.extenue), adversaire(1, 8, 5)],
    porteurExtenue: (e) => [blesse(porteur(e), 10, COND.extenue), adversaire(1, 8, 5)],
    adversaireFortune: (e) => [porteur(e), allie(2, 7), adversaire(1, 6, 5, { fortune: 2, career: 'noble', careerLevel: 4 })],
    adversaireInvisible: (e) => auContact(porteur(e), nomme(e, adversaire(1, 4, 5, cache('invisible'))), adversaire(2, 9, 8), allie(1, 7)),
    adversaireLeurre: (e) => auContact(porteur(e), adversaire(1, 4, 5, cache('leurre')), adversaire(2, 9, 8), allie(1, 7)),
    beteADistance: (e) => [porteur(e), allie(2, 7), { ...nomme(e, adversaire(1, 9, 5, BETE)), size: 'petite' }],
    incantateursAuContact: (e) => auContact(porteur(e), pretre(adversaire(1, 4, 5)), lanceur(adversaire(2, 4, 4), competences), allie(1, 9)),
    adversaireExpert: (e) => auContact(porteur(e), adversaire(1, 4, 5, { characteristics: { ...PROFIL, 'capacite-de-combat': 70 } }), allie(1, 7)),
    adversaireNocturne: (e) => auContact(porteur(e), adversaire(1, 4, 5, { traits: [{ id: 'vision-nocturne' }] }), allie(3, 6)),
    adversaireFrenetique: (e) => auContact(porteur(e), adversaire(1, 4, 5, { traits: [{ id: 'frenesie' }] }), allie(1, 7)),
    adversaireTombe: (e) => auContact(porteur(e), blesse(adversaire(1, 4, 5, { criticalWounds: 2 }), 0, COND.aTerre), allie(1, 7)),
    allieMutile: (e) => [porteur(e), allie(3, 6, { career: 'mendiant', careerLevel: 1, criticalWounds: 1, traumas: [{ id: 'jambe', crb: true, kind: 'dechirure', location: 'jambeG', severity: 'mineur', label: 'Déchirure' }] as unknown as Combatant['traumas'] }), adversaire(1, 8, 5)],
    allieAgonisant: (e) => [porteur(e), blesse(allie(3, 6, { criticalWounds: 5 }), 0, COND.aTerre, COND.inconscient, COND.hemorragique), adversaire(1, 9, 5)],
  } satisfies Record<string, Situation>;
  return { situations, pion, porteur, allie, adversaire, blesse, auContact, competences };
}

/** L'objet posé où se frappe `sort`, et comment (`TrappingData.lecture`). DPG 34 l.441-443 */
function supportDeFrappe(sort: SpellData, cat: Catalogue) {
  return collectionDuCatalogue('trappings', cat).flatMap(({ id, lecture }) => (lecture && 'famille' in lecture && lecture.famille === sort.family ? [{ id, lecture }] : []))[0];
}

/** Ce qu'exige `sort` : le premier Talent d'`ouvreurs` qui l'ouvre, ou de quoi le frapper sur son support, et ce que ses
 *  effets et sa cible nomment. */
function exigencesDuSort(sort: SpellData, ouvreurs: ReturnType<typeof talentsDeLanceur>, cat: Catalogue): Exigences {
  const lecture = supportDeFrappe(sort, cat)?.lecture;
  const outillage = lecture?.outillage;
  const conditions = ['condition', 'qui', 'conditionDeLancement', 'affects'].flatMap((cle) => valeursDuChamp(sort, cle)) as Condition[];
  const duChaos = conditions.flatMap((c) => (c.kind === 'casterChaosDomain' ? [c.is] : []))[0];
  const ouvrent = ouvreurs.filter(({ ouvre }) => ouvre.some((t) => talentOuvre(t, sort, cat)));
  const ouvreur = (duChaos ? ouvrent.find(({ talent }) => talent.spec === duChaos) : undefined) ?? ouvrent[0];
  const lus = (nature: 'group' | 'trait'): string[] => [...new Set(conditions.flatMap((c) => portesParLaCondition(c, nature)))];
  return {
    talents: [...(ouvreur ? [ouvreur.talent] : []), ...(lecture ? [{ talentId: lecture.talent.id, times: 1 }] : [])],
    skills: lecture ? [{ ...lecture.skill, characteristic: 'dexterite', advances: 40 }] : [],
    outils: (outillage?.metiers ?? []).map((spec) => garanti(collectionDuCatalogue('trappings', cat).find((o) => sertLeMetier({ id: o.id }, outillage!.role, { id: 'metier', spec }, cat)), spec, 'outils du métier').id),
    formes: valeursDuChamp(sort.effects, 'requiresWeapon').flat() as string[],
    groupes: [...valeursDuChamp(sort.effects, 'onlyGroups').flat() as string[], ...lus('group'),
      ...valeursDuChamp(sort.effects, 'arg').filter((g) => collectionDuCatalogue('groups', cat).some(({ id }) => id === g)) as string[]], traits: [...lus('trait'), ...(sort.target?.kind === 'bete' ? sort.target.traits : [])],
    siens: [sort.target && 'affects' in sort.target ? sort.target.affects : undefined, ...valeursDuChamp(sort.effects, 'parmi') as Condition[]].flatMap((c) => portesParLaCondition(c, 'group')),
  };
}

/** Le site où `sort` se lance, sur la scène `scene` : la région du milieu qu'exigent ses Conditions, où se tient la compagnie,
 *  son support posé à côté du porteur, et l'allié, sa bête quand il en vise une. */
function siteDuSort({ compagnies, compagnieDuGroupe }: Jeu, scene: Scene, sort: SpellData, cat: Catalogue): Pick<Jeu, 'scene' | 'worldMap' | 'compagnies' | 'possessions'> {
  const exiges = valeursDuChamp([sort.conditionDeLancement, sort.effects], 'est').flat();
  const milieu = collectionDuCatalogue('milieux', cat).find((m) => exiges.includes(m.id));
  const support = supportDeFrappe(sort, cat);
  const region = { id: 'region', label: 'Région', ...(milieu ? { milieux: [milieu.id] } : {}) };
  return {
    scene: { ...scene, ...(support ? { entities: [{ id: support.id, kind: 'prop', decor: { id: support.id }, pos: { x: 2, y: 5 } }] } : {}) } as Scene,
    worldMap: { id: 'carte', label: 'Carte', routes: [], regions: [region], places: [{ id: 'site', label: 'Site', scene: { id: scene.id }, region: { id: region.id } }] } as unknown as Jeu['worldMap'],
    possessions: sort.target?.kind === 'bete' ? [{ uid: 'allie', ownerId: PORTEUR, nature: 'bete', ref: { id: 'mule' }, location: { kind: 'avec-son-proprietaire' }, items: [] }] as unknown as Jeu['possessions'] : [],
    compagnies: compagnies.map((c) => (c.id === compagnieDuGroupe ? { ...c, position: { lieu: 'site' } as unknown as typeof c.position } : c)),
  };
}

/** Le porteur `c`, sa réserve de Focalisation du Sort `sort` faite. */
const pret = (c: Combatant, sort: SpellData): Combatant => ({ ...c, focus: { spell: sort.id, dr: (sort.cn ?? 0) } });

/** Une entrée du catalogue que l'IA ne sert dans aucune situation ; `offerte` : elle lui était ouverte dans l'une. */
export interface NonServie { id: string; offerte: boolean }

/** Propose à l'IA chaque sort de `sorts`, seul offert à sa décision, dans chaque situation jusqu'à la première où il pèse
 *  dans la décision (`consumeAiRanking`). Rend les sorts qui n'y pèsent jamais, ceux dont une décision a changé l'état du jeu (`ecarts`) et
 *  celles qui ont levé (`leves`). */
export function sortsNonServis(banc: Banc, sorts: readonly SpellData[]): { nonServis: NonServie[]; ecarts: string[]; leves: string[] } {
  const cat = banc.getState().catalogue;
  const { situations } = situationsSous(cat);
  const durable = sortDurable(cat);
  const poses: Pose[] = [
    ...Object.entries(situations).map(([nom, situation]) => ({ nom, situation })),
    ...(['adversairePresqueVaincu', 'visesAuContact', 'allieATerre', 'allieLanceur', 'petitNomme', 'nommesDesDeuxCamps', 'seulContreTous', 'adversairePretre', 'allieMort', 'contact', 'lanceursAuContact', 'incantateursAuContact', 'adversaireTombe', 'beteADistance', 'allieMutile', 'allieAgonisant', 'porteurLanceur', 'porteurPretre', 'adversaireEthere'] as const).map((nom) => ({ nom: `${nom}, réserve faite`, situation: situations[nom], reserve: true as const })),
    { nom: 'allieSousUnSort', situation: situations.groupeADistance, preparer: () => lancer(banc, durable, enJeu(banc, 'adversaire-1'), enJeu(banc, 'allie')) },
    { nom: 'allieAuContactSousUnSort', situation: situations.allieEffraye, preparer: () => lancer(banc, durable, enJeu(banc, 'adversaire-1'), enJeu(banc, 'allie')) },
    { nom: 'dansLeNoir', situation: situations.contact, scene: { ambientLight: 'tenebres' } },
    { nom: 'nocturneDansLeNoir', situation: situations.adversaireNocturne, scene: { ambientLight: 'tenebres' } },
    { nom: 'dansLaPenombre', situation: situations.contact, scene: { ambientLight: 'nuit' } },
    { nom: 'dansLaPenombre, réserve faite', situation: situations.contact, scene: { ambientLight: 'nuit' }, reserve: true },
  ];
  const ouvreurs = talentsDeLanceur(cat);
  const nonServis: NonServie[] = [];
  const ecarts: string[] = [];
  const leves: string[] = [];
  for (const sort of sorts) {
    const exigences = exigencesDuSort(sort, ouvreurs, cat);
    let offerte = false;
    const sert = ({ nom, situation, reserve, preparer, scene }: Pose): boolean => {
      const [moi, ...autres] = situation(exigences);
      for (const c of [moi, ...autres]) if (c.kind === moi.kind) c.groups = [...c.groups ?? [], ...exigences.siens];
      const connu = { ...moi, spells: [...moi.spells ?? [], sort.id] };
      banc.actions.ensemencerLeTirage(GRAINES[0]);
      poser(banc, [reserve && sort.cn ? pret(connu, sort) : connu, ...autres], PORTEUR);
      banc.setState((s) => siteDuSort(s, { ...s.scene!, ...scene }, sort, cat));
      preparer?.();
      const avant = etatVivant(banc);
      let pese = false;
      setAiTrace(true);
      try {
        const complete = buildAiInput(enJeu(banc, PORTEUR), banc.getState);
        const entree = { ...complete, spells: complete.spells!.filter((x) => x.id === sort.id) };
        offerte ||= entree.spells.length > 0;
        decisionNotee(entree);
        pese = consumeAiRanking().some((c) => c.spell === sort.id && c.utility > 0);
      } catch (erreur) {
        leves.push(`${sort.id} · ${nom} : ${(erreur as Error).message}`);
      } finally {
        setAiTrace(false);
      }
      if (etatVivant(banc) !== avant) ecarts.push(`${sort.id} · ${nom}`);
      return pese;
    };
    if (!poses.some(sert)) nonServis.push({ id: sort.id, offerte });
  }
  return { nonServis, ecarts, leves };
}

/** Une situation posée pour un sort : `reserve`, sa réserve de Focalisation faite ; `scene`, ce que son lieu a
 *  de propre ; `preparer` finit la mise en place par le jeu. */
interface Pose { nom: string; situation: Situation; reserve?: true; scene?: Partial<Scene>; preparer?: () => void }

const enJeu = (banc: Banc, id: string): Combatant => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');

/** Le sort à durée qui détourne l'allié qui le subit. */
const sortDurable = (cat: Catalogue): SpellData => garanti(sortsDuCombat(cat).find((x) => x.id === 'consentement'), 'consentement', 'sort offensif à durée');

/** L'état du jeu en JSON, hors du catalogue de la partie. */
function etatVivant(banc: Banc): string {
  const { catalogue: _, ...etat } = banc.getState();
  return JSON.stringify(etat);
}

/** Le geste de la barre que prend chaque décision de l'IA jouée hors du verbe de son offre ; `null` : le verbe le dit. */
const GESTE_DE_LA_DECISION: Record<EnemyAction['kind'], ActionId | null> = {
  incantation: 'incantation', incantationDeZone: 'incantation', focalisation: 'focalisation', tir: 'attaque', melee: 'attaque', deplacement: 'mouvement',
  rechargement: 'rechargement', saut: 'saut', depenseDeRessource: 'determination-etat', servirLePoste: 'service-poste', poussee: 'poussee', sortieDuCombat: 'sortie-du-combat',
  franchir: null, ouvrirLaPorte: null, empoignade: null, manoeuvreSurSoi: null, gesteOffert: null, attaqueDeZone: null, survol: null, fin: null,
};

/** Les verbes que déclare la barre (`ActionDef.run`). */
const VERBES_DE_LA_BARRE = new Set<string>((BIBLIOTHEQUE['actions.json'] as readonly { run: string }[]).map((a) => a.run));

/** Ce qu'un tour de l'IA a joué et ce que la barre lui offrait ouvert : les gestes (`actions`) et leur contenu, une
 *  manœuvre (`maneuvers`) ou l'effet d'un geste offert (`gestes`). */
interface TourReleve { joue: Set<string>; offert: Set<string> }

/** Les arguments d'un geste, ses derniers absents tus. */
const argumentsEcrits = (args: readonly unknown[]): string => JSON.stringify(args.slice(0, args.reduce<number>((n, a, i) => (a === undefined ? n : i + 1), 0)));

/** Joue en cadence automatique le tour du porteur parmi `combattants`, le premier d'entre eux, et le relève ; l'état du
 *  banc revient à celui d'avant. `preparer` finit la mise en place par les verbes du jeu. */
function releverLeTour(banc: Banc, combattants: readonly Combatant[], preparer: () => void = () => {}, graine: number = GRAINES[0]): TourReleve {
  const g = banc.getState;
  const releve: TourReleve = { joue: new Set(), offert: new Set() };
  const depart = { ...g() };
  banc.actions.ensemencerLeTirage(graine);
  poser(banc, [...combattants], PORTEUR);
  preparer();
  const autre = combattants.find((c) => c.kind === 'heros')!;
  const tientLaMain = () => tientLeTour(g().battle, PORTEUR);
  const moi = () => enJeu(banc, PORTEUR);
  const contenu = ({ actionId, args }: Offre): string[] => {
    const manoeuvre = args.maneuverId ?? (args.attackId && availableAttacks(g().scene, moi(), g().battle!, g().catalogue).find((o) => o.id === args.attackId)?.def?.id);
    return [`actions/${actionId}`, ...(manoeuvre ? [`maneuvers/${manoeuvre}`] : []), ...(args.gesteOffertId ? [`gestes/${args.gesteOffertId}`] : [])];
  };
  const offres = () => offresDeLActif({ active: moi(), battle: g().battle!, scene: g().scene, netMode: g().net.mode, gameTime: g().gameTime, state: g() });
  const verbes = Object.fromEntries(Object.entries(banc.actions).filter(([, f]) => typeof f === 'function').map(([verbe, jouer]) => [verbe, (...args: unknown[]) => {
    if (tientLaMain()) {
      const intention = verbe === 'cliquerLaCase' ? (args[2] as { intentionId?: string } | undefined)?.intentionId : undefined;
      if (intention) releve.joue.add(`actions/${intention}`);
      const cle = argumentsEcrits(args);
      if (VERBES_DE_LA_BARRE.has(verbe)) for (const o of offres()) {
        if (o.gate.ok) contenu(o).forEach((x) => releve.offert.add(x));
        if (o.geste?.verbe === verbe && argumentsEcrits(o.geste.args) === cle) contenu(o).forEach((x) => releve.joue.add(x));
      }
    }
    return (jouer as (...a: unknown[]) => unknown)(...args);
  }]));
  banc.setState(verbes);
  clearAiTurnLog();
  ouvrirLeTourSuivant(banc, autre.id, PORTEUR);
  if (tientLaMain()) for (const o of offres()) if (o.gate.ok) contenu(o).forEach((x) => releve.offert.add(x));
  banc.jusquA((s) => !tientLeTour(s.battle, PORTEUR), 200);
  for (const { id, action } of aiTurnLog()) {
    const geste = id === PORTEUR && GESTE_DE_LA_DECISION[action.split(/[ @→]/)[0] as EnemyAction['kind']];
    if (geste) releve.joue.add(`actions/${geste}`);
  }
  banc.abandonner();
  banc.setState({ ...Object.fromEntries(Object.keys(g()).map((cle) => [cle, undefined])), ...depart });
  return releve;
}

/** Ce qu'une Condition veut voir porté (`has`, hors d'une négation) : les ids de la nature `nature`. */
function portesParLaCondition(c: Condition | undefined, nature: 'arme' | 'trait' | 'group'): string[] {
  if (c?.kind === 'all' || c?.kind === 'any') return c.of.flatMap((x) => portesParLaCondition(x, nature));
  return c?.kind === 'has' && c.what === nature && c.ref ? [c.ref.id] : [];
}

/** Joue un tour dans chaque situation jusqu'à celle où l'IA joue `cle` ; rend l'entrée `id` si aucune ne l'a servie. */
function chercher(id: string, cle: string, tours: readonly (() => TourReleve)[]): NonServie[] {
  let offerte = false;
  const servie = tours.some((jouer) => {
    const { joue, offert } = jouer();
    offerte ||= offert.has(cle);
    return joue.has(cle);
  });
  return servie ? [] : [{ id, offerte }];
}

/** Les manœuvres du catalogue que l'IA ne joue dans aucune situation, portées par le Trait qui les octroie. */
function manoeuvresNonServies(banc: Banc, relever: typeof releverLeTour): NonServie[] {
  const cat = banc.getState().catalogue;
  const { situations } = situationsSous(cat);
  return collectionDuCatalogue('maneuvers', cat).flatMap((m) => {
    const trait = collectionDuCatalogue('traits', cat).find((t) => t.grantsManeuvers?.some((x) => x.id === m.id));
    const poses = !trait ? [] : [situations.contact, situations.groupeADistance, situations.visesAuContact];
    return chercher(m.id, `maneuvers/${m.id}`, GRAINES.flatMap((graine) => poses.map((situation) => () => {
      const [moi, ...autres] = situation(SANS_EXIGENCE);
      moi.traits = [{ id: trait!.id, value: 40, ...(m.ecartDeTailleMin ? { arg: 'enorme' } : {}) }, ...portesParLaCondition(m.ouverte, 'trait').map((id) => ({ id }))];
      if (m.ecartDeTailleMin) moi.size = 'enorme';
      const armes = portesParLaCondition(m.ouverte, 'arme');
      if (armes.length) {
        moi.items = armes.map((id) => ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'arme'), equipped: true }));
        moi.loadouts = [{ id: 'set', main: moi.items[0].uid }];
        recomputeLoadout(moi, cat);
      }
      poserLElan(moi, 5);
      return relever(banc, [moi, ...autres], undefined, graine);
    })));
  });
}

/** Les situations où la barre offre ses gestes à un porteur qui sait et porte de quoi tous les jouer. */
function situationsDesGestes(banc: Banc): Record<string, { combattants: () => Combatant[]; preparer?: () => void }> {
  const cat = banc.getState().catalogue;
  const { pion, allie, adversaire, blesse, auContact, competences } = situationsSous(cat);
  const objets = collectionDuCatalogue('trappings', cat);
  const casque = objets.find((o) => o.categorie === 'armor' && o.qualities?.some((q) => q.id === 'visiere'))?.id;
  const soins = objets.filter((o) => valeursDuChamp(o.consumable, 'op').includes('heal')).slice(0, 3).map((o) => o.id);
  const talents = collectionDuCatalogue('talents', cat).filter((t) => !t.combat?.castingKind).map((t) => ({ talentId: t.id, times: 1 }));
  const savoirs = collectionDuCatalogue('skills', cat).filter((k) => !competences.some((c) => c.id === k.id)).map((k) => ({ id: k.id, characteristic: k.characteristic, advances: 30 }));
  const equiper = (c: Combatant, ids: readonly (string | undefined)[], loadout?: { main: string; secondaire?: string }): Combatant => {
    c.items = [...(c.items ?? []), ...ids.filter((id) => id !== undefined).map((id) => ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'objet'), uid: id, equipped: true }))];
    if (loadout) { c.loadouts = [{ id: 'set', ...loadout }]; c.activeLoadoutId = 'set'; }
    recomputeLoadout(c, cat);
    return c;
  };
  const bouclier = garanti(objets.find((o) => o.shield)?.id, 'bouclier', 'objet');
  const expert = (over: SurchargeDeCombattant = {}, formes: readonly string[] = ['epee']): Combatant => {
    const c = equiper(pion(PORTEUR, 'ennemi', 3, 5, formes, { talents, skills: [...competences, ...savoirs] as Combatant['skills'], resolve: 2, resilience: 2, fortune: 2, fate: 1, ...over }), [casque, ...soins]);
    poserLElan(c, 5);
    return c;
  };
  const ordinaire = (over: SurchargeDeCombattant = {}, formes: readonly string[] = ['epee']): Combatant =>
    pion(PORTEUR, 'ennemi', 3, 5, formes, { skills: [...competences, ...savoirs] as Combatant['skills'], ...over });
  const auBouclier = (over?: SurchargeDeCombattant) => { const c = expert(over); return equiper(c, [bouclier], { main: c.items![0].uid, secondaire: bouclier }); };
  const sous = (...etats: (typeof COND)[keyof typeof COND][]) => () => [blesse(expert(), 10, ...etats), adversaire(1, 8, 5)];
  const animal: SurchargeDeCombattant = { groups: ['animal'], traits: [{ id: 'bestial' }] };
  const monture = () => pion('monture', 'ennemi', 3, 5, ['epee'], { traits: [{ id: 'taille', arg: 'grande' }, { id: 'dresse-monture' }] });
  const enSelle = (...etats: (typeof COND)[keyof typeof COND][]) => () => {
    const [cavalier, cheval] = [expert(), blesse(monture(), 14, ...etats)];
    mountUp(cavalier, cheval, [], cat);
    return [cavalier, cheval, adversaire(1, 9, 5)];
  };
  const durable = sortDurable(cat);
  const projectile = garanti(sortsDuCombat(cat).filter((x) => x.missile).sort((a, b) => (b.cn ?? 0) - (a.cn ?? 0))[0], 'projectile', 'sort');
  const lanceur = (over: SurchargeDeCombattant = {}) => expert({ spells: [projectile.id], talents: [...talents, ...exigencesDuSort(projectile, talentsDeLanceur(cat), cat).talents], ...over });
  return {
    lanceur: { combattants: () => [lanceur(), adversaire(1, 9, 5)] },
    reserveFaite: { combattants: () => [pret(lanceur(), projectile), adversaire(1, 9, 5)] },
    sousUnSort: {
      combattants: () => [lanceur(), allie(3, 6), adversaire(1, 9, 5)],
      preparer: () => lancer(banc, durable, enJeu(banc, 'adversaire-1'), enJeu(banc, 'allie')),
    },
    auContact: { combattants: () => auContact(auBouclier(), adversaire(1, 4, 5), allie(3, 6)) },
    aMainsNues: { combattants: () => { const c = expert(); c.items = []; recomputeLoadout(c, cat); return auContact(c, adversaire(1, 4, 5)); } },
    encercle: { combattants: () => auContact(blesse(expert(), 3), adversaire(1, 4, 5), adversaire(2, 4, 4), adversaire(3, 4, 6)) },
    aDistance: { combattants: () => [expert(), allie(2, 7), adversaire(1, 9, 5)] },
    archer: { combattants: () => [expert({}, ['arc']), adversaire(1, 9, 5)] },
    arbaletrier: { combattants: () => [expert({}, ['arbalete']), adversaire(1, 9, 5)] },
    fusilier: { combattants: () => [expert({}, ['pistolet']), allie(8, 5), adversaire(1, 9, 5)] },
    compagnonBlesse: { combattants: () => [expert(), blesse(allie(3, 6), 2, COND.hemorragique), adversaire(1, 10, 9)] },
    compagnonATerre: { combattants: () => [expert(), tombeDeTest(allie(3, 6)), adversaire(1, 10, 9)] },
    compagnonEnFlammes: { combattants: () => [expert(), blesse(allie(3, 6), 10, COND.enFlammes, COND.empoisonne), adversaire(1, 10, 9)] },
    compagnonBrise: { combattants: () => [expert(), blesse(allie(3, 6), 10, COND.brise), adversaire(1, 10, 9)] },
    blesse: { combattants: () => [blesse(expert(), 3, COND.hemorragique), adversaire(1, 9, 5)] },
    aTerre: { combattants: sous(COND.aTerre) }, empetre: { combattants: sous(COND.empetre) }, enFlammes: { combattants: sous(COND.enFlammes) },
    brise: { combattants: sous(COND.brise) }, sonne: { combattants: sous(COND.sonne) }, aveugle: { combattants: sous(COND.aveugle) },
    animal: { combattants: () => auContact(expert(), adversaire(1, 4, 5, animal)) },
    enSelle: { combattants: enSelle() }, enSelleEffrayee: { combattants: enSelle(COND.brise) },
    // Un porteur que l'adversaire blesse : sans talent, sans Avantage.
    malArme: { combattants: () => { const c = ordinaire(); c.items = []; recomputeLoadout(c, cat); return auContact(c, adversaire(1, 4, 5)); } },
    faceAuFort: { combattants: () => auContact(ordinaire(), adversaire(1, 4, 5, { characteristics: { ...PROFIL, force: 80, 'capacite-de-combat': 80 } })) },
    faceALElan: { combattants: () => { const c = adversaire(1, 4, 5); poserLElan(c, 5); const moi = expert(); poserLElan(moi, 0); return auContact(moi, c); } },
    faceAuFauve: { combattants: () => auContact(ordinaire(), adversaire(1, 4, 5, { ...animal, characteristics: { ...PROFIL, force: 80, 'capacite-de-combat': 80, 'force-mentale': 10 } })) },
    tirDeFortune: { combattants: () => [ordinaire({ characteristics: { ...PROFIL, 'capacite-de-tir': 8 } }, ['arc']), adversaire(1, 11, 9)] },
    allieApeure: { combattants: () => { const a = allie(3, 6); a.psychState = [{ type: PSY.peur, sourceId: 'adversaire-1', indice: 1 }]; return [ordinaire(), a, adversaire(1, 11, 9)]; } },
    monture: { combattants: () => [expert(), { ...monture(), pos: { x: 3, y: 6 } }, adversaire(1, 10, 5)] },
  };
}

/** `caster` lance `sort` sur `cible`, réussi, ses fenêtres drainées. */
function lancer(banc: Banc, sort: SpellData, caster: Combatant, cible: Combatant): void {
  applyCast(banc.getState, banc.setState, caster, [cible], sort, { cast: true, roll: 44, target: 60, sl: drFixe(2), isCritical: false, isFumble: false }, false, undefined, {});
  draineCascade(banc.getState);
  donnerUnTourNeuf(banc, PORTEUR);
}

/** Les sorts et les objets qui offrent un geste (`gesteOffert`) que l'IA ne joue pas au tour qui suit leur effet, l'objet employé
 *  ou son État déclencheur subi. */
function gestesOffertsNonServis(banc: Banc, relever: typeof releverLeTour): NonServie[] {
  const cat = banc.getState().catalogue;
  const situations = Object.values(situationsSous(cat).situations).slice(0, 8);
  const offre = (noeud: unknown) => valeursDuChamp(noeud, 'op').includes('gesteOffert');
  const sorts = sortsDuCombat(cat).filter((s) => offre(s.effects)).flatMap((sort) => chercher(sort.id, `gestes/spells/${sort.id}`, situations.map((situation) => () =>
    relever(banc, situation(SANS_EXIGENCE), () => lancer(banc, sort, enJeu(banc, PORTEUR), spellIsOffensive(sort, cat) ? enJeu(banc, 'adversaire-1') : enJeu(banc, PORTEUR))))));
  const objets = collectionDuCatalogue('trappings', cat).filter((o) => offre(o.effects) || offre(o.consumable)).flatMap((objet) => chercher(objet.id, `gestes/trappings/${objet.id}`, situations.map((situation) => () => {
    const [moi, ...autres] = situation(SANS_EXIGENCE);
    moi.items = [...moi.items!, { ...garanti(itemFromTrappingById(objet.id, idsDeTest, undefined, undefined, cat), objet.id, 'objet'), uid: objet.id }];
    return relever(banc, [moi, ...autres], () => {
      const { int } = battleRng();
      deDeCombat(100);
      if (offre(objet.consumable)) banc.actions.utiliserLObjet(objet.id);
      else for (const e of objet.effects ?? []) if (e.condition) poserLEtat(enJeu(banc, PORTEUR), e.condition, 1, cat, { auteur: null });
      draineCascade(banc.getState);
      donnerUnTourNeuf(banc, PORTEUR);
      battleRng().int = int;
    });
  })));
  return [...sorts, ...objets];
}

/** Ce que l'IA ne sert pas de ses gestes, tour joué : les manœuvres, les gestes que lui offre un effet, et les gestes de la
 *  barre (`actions`), que relèvent aussi les tours des deux premiers. */
export function gestesNonServis(banc: Banc): { manoeuvres: NonServie[]; gestesOfferts: NonServie[]; gestes: NonServie[] } {
  const cat = banc.getState().catalogue;
  const cumul: TourReleve = { joue: new Set(), offert: new Set() };
  const relever: typeof releverLeTour = (...args) => {
    const releve = releverLeTour(...args);
    releve.joue.forEach((x) => cumul.joue.add(x));
    releve.offert.forEach((x) => cumul.offert.add(x));
    return releve;
  };
  const manoeuvres = manoeuvresNonServies(banc, relever);
  const gestesOfferts = gestesOffertsNonServis(banc, relever);
  for (const { combattants, preparer } of Object.values(situationsDesGestes(banc))) relever(banc, combattants(), preparer);
  const gestes = collectionDuCatalogue('actions', cat).filter((a) => !cumul.joue.has(`actions/${a.id}`)).map((a) => ({ id: a.id, offerte: cumul.offert.has(`actions/${a.id}`) }));
  return { manoeuvres, gestesOfferts, gestes };
}

/** Les familles de gestes, que relève un même jeu de tours (`gestesNonServis`). */
export const FAMILLES_DE_GESTES = ['manoeuvres', 'gestesOfferts', 'gestes'] as const satisfies readonly Famille[];

/** L'écart d'un relevé à son stock : ce que l'IA ne sert pas sans y figurer, et ce qui y figure alors qu'elle le sert ou qu'il
 *  n'est plus au catalogue. `ACCORD` : aucun. */
export interface EcartAuStock { ignoresHorsDuStock: string[]; auStockMaisServis: string[] }
export const ACCORD: EcartAuStock = { ignoresHorsDuStock: [], auStockMaisServis: [] };

/** Les entrées `nonServis` de la `famille` que le stock du `coeur` ne porte pas. */
export const nonServisHorsDuStock = (nonServis: readonly NonServie[], coeur: Coeur, famille: Famille): string[] =>
  nonServis.filter(({ id }) => !(id in STOCK[coeur][famille])).map(({ id, offerte }) => `${id}${offerte ? '' : ' (jamais offert)'}`);

/** L'écart de `nonServis` au stock du `coeur`, dont `retenu` choisit les entrées que le relevé juge. */
export const ecartsAuStock = (nonServis: readonly NonServie[], coeur: Coeur, famille: Famille, retenu: (id: string) => boolean = () => true): EcartAuStock => ({
  ignoresHorsDuStock: nonServisHorsDuStock(nonServis, coeur, famille),
  auStockMaisServis: Object.keys(STOCK[coeur][famille]).filter((id) => retenu(id) && !nonServis.some((x) => x.id === id)),
});

/** Les `sorts` que le stock du `coeur` ne porte pas : l'IA les sert. */
export const sortsServis = (sorts: readonly SpellData[], coeur: Coeur): SpellData[] => sorts.filter((s) => !(s.id in STOCK[coeur].sorts));
