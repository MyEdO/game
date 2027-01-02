/**
 * LE CONTENU PROPOSÉ À L'IA (#5042) : le porteur qui ne connaît qu'une entrée du catalogue, les situations de combat où
 * la lui proposer, et ce qu'en font la décision (`decisionNotee`) ou son tour joué. Un sort est servi quand un candidat de la
 * décision le lance ou le focalise avec une utilité au-dessus de 0, qu'il l'emporte ou non sur la frappe de l'épée.
 */
import { PASSE } from './laissezPasser.testkit';
import { casterTalents, sortDeLEdition, talentOuvre, type CasterTalent } from '../engine/grimoire';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST, tombeDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { contractDisease } from '../engine/disease';
import { COND, poserLEtat, retirerLEtat, syncDerivedConditions } from '../engine/conditions';
import { engage } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { effetDIvresseDeTest } from '../engine/ivresseDeTest.testkit';
import { itemFromTrappingById, sertLeMetier } from '../engine/items/gabarit';
import { lacherLaTenue } from '../engine/items/lacher';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { unloadWeapon } from '../engine/items/munitions';
import { hydratePoste } from '../engine/items/postes';
import type { Coeur } from '../engine/modeleDeProgression';
import { runCombatFlow } from './combat/triggeredTest';
import { spellOps, type Condition } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { collectionDuCatalogue, composer, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { drFixe } from '../engine/tests.testkit';
import { avecSequelles } from '../engine/trauma';
import { traumaAuxDes } from '../engine/trauma.testkit';
import { elanDe, poserLElan } from '../engine/elan';
import { ciblePsy } from '../engine/psych/ciblage';
import { PSY } from '../engine/psych/registry';
import { campOf } from '../engine/relations';
import { spellIsOffensive } from '../engine/polariteDesOps';
import { spellSupportOf } from '../engine/spellspec';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { offresDeLActif, type Offre } from './actionRegistry';
import type { Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf, ouvrirLeCombat, poser, verserLesReserves } from './combatDeTest.testkit';
import { aiTurnLog, clearAiTurnLog } from './combat/journalIA';
import { applyCast } from './combat/resolutionDuSort';
import { buildAiInput } from './combat/vueIA';
import { availableAttacks } from './combatManeuvers';
import { consumeAiRanking, setAiTrace } from './monde/ai/candidats';
import { decisionNotee } from './monde/ai';
import type { EnemyAction } from './monde/ai/contrat';
import type { Jeu } from './etat';
import { inBattleId, tientLeTour } from './monde/combatants';
import { placeCombatant } from './monde/spawn';
import type { Scene } from './monde/scene';
import { applyShipPostes, serveChef } from './monde/shipPostes';
import { casesDeLaZdE } from './monde/zones';
import { crochetDuSol } from './objetsAuSol';
import { runCombatHooks } from './combatHooks';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { entiteDeLaLigne } from './combatLog';
import { isVehicle } from '../engine/coque';
import { structureCombatant } from '../engine/structures';
import { GESTE_A_L_ETAT, GESTE_DE_LA_DECISION, GESTE_DU_VERBE, VERBES_DE_LA_BARRE } from './iaDuContenu.gestes.testkit';
import { RAISONS_D_ABSENCE, sansInteret, STOCK, type Famille } from './iaDuContenu.stock.testkit';
import { coqueQuiPrendLEau, METIERS_DE_L_ENGIN, servantsDUnEngin, type PoseDeCoque } from './iaDuContenu.engins.testkit';
import { offresNotees } from './gestesDeLIA';
import { mountUp } from './mount';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { deDeCombat, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';

/** Le catalogue du cœur `coeur`, ses règles optionnelles à leur défaut. */
export const catalogueDeLaPasse = (coeur: Coeur): Catalogue => composer(BIBLIOTHEQUE, { regles: {}, coeur });

/** Les sorts que l'IA peut lancer en combat sous `cat` : ceux de son édition, rituels exclus. */
export const sortsDuCombat = (cat: Catalogue): SpellData[] => collectionDuCatalogue('spells', cat).filter((s) => !s.isRitual && sortDeLEdition(s, cat));

const PROFIL = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 35, endurance: 35, initiative: 40, agilite: 40, dexterite: 40, intelligence: 65, 'force-mentale': 65, sociabilite: 65 } as const;
const PORTEUR = 'porteur';
/** Les graines des dés d'une situation : le relevé d'une entrée ne dépend pas de celles qui la précèdent ; une manœuvre
 *  qu'ouvrent les dés du tour les essaie toutes. */
const GRAINES = [1, 2] as const;

/** Ce que l'entrée proposée exige de la scène : le Talent qui l'ouvre, la forme d'arme et les Groupes d'adversaires
 *  qu'elle nomme, les Groupes et les Traits que lisent ses Conditions, les Groupes de ceux qu'elle touche, les outils et les Compétences de son support. */
interface Exigences { talents: Combatant['talents']; formes: readonly string[]; armes: readonly string[]; groupes: string[]; traits: string[]; siens: string[]; outils: readonly string[]; skills: Combatant['skills'] }

const SANS_EXIGENCE: Exigences = { talents: [], formes: [], armes: [], groupes: [], traits: [], siens: [], outils: [], skills: [] };

/** Les valeurs du champ `cle`, à toute profondeur de `noeud`, hors de ce qu'une Condition nie. */
function valeursDuChamp(noeud: unknown, cle: string): unknown[] {
  if (!noeud || typeof noeud !== 'object' || ('kind' in noeud && noeud.kind === 'not')) return [];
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
  /** `c`, l'arme `id` pour tout objet, en main. */
  const armer = (c: Combatant, id: string): Combatant => {
    c.items = [{ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'arme'), equipped: true }];
    c.loadouts = [{ id: 'set', main: c.items[0].uid }];
    c.activeLoadoutId = 'set';
    recomputeLoadout(c, cat);
    return c;
  };
  const pion = (id: string, camp: 'groupe' | 'ennemis', x: number, y: number, formes: readonly string[], over: SurchargeDeCombattant = {}): Combatant => {
    const c = combattantDeTest({ id, label: id, camp, ...(camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST } : {}), characteristics: PROFIL, wounds: blessuresDeBase(14), pos: { x, y }, ...over });
    return armer(c, armeDeForme(formes));
  };
  const EPEE = ['epee'];
  const ARC = ['arc'];
  const porteur = (e: Exigences, over: SurchargeDeCombattant = {}, formes = EPEE) => {
    const c = pion(PORTEUR, 'ennemis', 3, 5, e.formes.length ? e.formes : formes, { talents: e.talents, skills: [...competences, ...e.skills!], ...over });
    if (e.armes.length) armer(c, e.armes[0]);
    c.items = [...c.items!, ...e.outils.map((id) => garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'outil'))];
    return c;
  };
  const allie = (x: number, y: number, over?: SurchargeDeCombattant) => pion('allie', 'ennemis', x, y, EPEE, over);
  const adversaire = (n: number, x: number, y: number, over?: SurchargeDeCombattant) => pion(`adversaire-${n}`, 'groupe', x, y, EPEE, over);
  const blesse = (c: Combatant, restantes: number, ...etats: (typeof COND)[keyof typeof COND][]): Combatant => {
    c.wounds = { ...c.wounds, current: restantes };
    for (const id of etats) poserLEtat(c, id, 1, cat, { auteur: null });
    return c;
  };
  /** `c` en lanceur vêtu de cuir, qui focalise un Sort de Nécromancie. */
  const lanceur = (c: Combatant, acquises = aguerris): Combatant => {
    const sort = garanti(sortsDuCombat(cat).find((s) => s.domain?.id === 'necromancie'), 'necromancie', 'sort de Domaine');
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
  const coque = (...pose: PoseDeCoque): Combatant => coqueQuiPrendLEau(cat, ...pose);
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
    tireurs: (e) => [porteur(e, {}, ARC), pion('allie', 'ennemis', 2, 7, ARC), pion('adversaire-1', 'groupe', 9, 5, ARC)],
    allieLanceur: (e) => [porteur(e), lanceur(allie(3, 6)), adversaire(1, 8, 5)],
    porteurDesarme: (e) => auContact(desarme(porteur(e)), adversaire(1, 4, 5), allie(1, 7)),
    adversaireEthere: (e) => auContact(porteur(e), adversaire(1, 4, 5, { groups: ['mort-vivant', 'morts-vivants-etheres'], traits: [{ id: 'ethere' }] }), allie(1, 7)),
    nommesDesDeuxCamps: (e) => auContact(nomme(e, porteur(e)), nomme(e, adversaire(1, 4, 5)), nomme(e, blesse(allie(3, 6), 4, COND.hemorragique))),
    petitNomme: (e) => [porteur(e), { ...nomme(e, adversaire(1, 5, 5)), size: 'petite' }],
    enFile: (e) => [porteur(e), adversaire(1, 6, 5), adversaire(2, 7, 5)],
    seulContreTous: (e) => [porteur(e), ...[[6, 4], [6, 5], [6, 6], [7, 4], [7, 5], [7, 6]].map(([x, y], n) => adversaire(n + 1, x, y))],
    adversairePretre: (e) => [porteur(e), allie(2, 7), pretre(adversaire(1, 5, 5))],
    allieMort: (e) => [porteur(e), { ...blesse(allie(3, 6), 0), dead: true, deces: {} } as Combatant, adversaire(1, 10, 5)],
    allieEffraye: (e) => { const a = allie(3, 6); a.psychState = [{ type: PSY.peur, sourceId: 'adversaire-1', indice: 1, active: true }, { type: PSY.animosite, active: true }]; return [porteur(e), a, adversaire(1, 10, 5)]; },
    beteAuContact: (e) => auContact(porteur(e), { ...nomme(e, adversaire(1, 4, 5, BETE)), size: 'petite' }, allie(1, 7)),
    animalAuContact: (e) => auContact(porteur(e), adversaire(1, 4, 5, { ...BETE, groups: ['animaux-domestiques'] }), allie(1, 7)),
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
    adversaireEntrave: (e) => [porteur(e), allie(2, 7), blesse(adversaire(1, 5, 5), 10, COND.empetre)],
    adversaireExpert: (e) => auContact(porteur(e), adversaire(1, 4, 5, { characteristics: { ...PROFIL, 'capacite-de-combat': 70 } }), allie(1, 7)),
    adversaireNocturne: (e) => auContact(porteur(e), adversaire(1, 4, 5, { traits: [{ id: 'vision-nocturne' }] }), allie(3, 6)),
    adversaireFrenetique: (e) => auContact(porteur(e), adversaire(1, 4, 5, { traits: [{ id: 'frenesie' }] }), allie(1, 7)),
    adversaireTombe: (e) => auContact(porteur(e), blesse(adversaire(1, 4, 5, { criticalWounds: 2 }), 0, COND.aTerre), allie(1, 7)),
    allieMutile: (e) => [porteur(e), allie(3, 6, { career: 'mendiant', careerLevel: 1, criticalWounds: 1, traumas: [{ id: 'jambe', crb: true, kind: 'dechirure', localisation: 'jambeG', gravite: 'mineur', label: 'Déchirure' }] as unknown as Combatant['traumas'] }), adversaire(1, 8, 5)],
    allieEstropie: (e) => [porteur(e), allie(3, 6, { traumas: avecSequelles(undefined, [traumaAuxDes('fracture-torse-majeure', { be: 3 }, 'corps', cat)]) }), adversaire(1, 8, 5)],
    alliePhobique: (e) => [porteur(e), ...auContact(allie(4, 5, { psychTraits: [{ type: PSY.phobie, indice: 2, cible: ciblePsy.individu('adversaire-1') }] }), adversaire(1, 5, 5))],
    demonInvisible: (e) => auContact(porteur(e), adversaire(1, 4, 5, { ...cache('invisible'), groups: ['demon'], traits: [{ id: 'demoniaque', value: 8 }] }), adversaire(2, 9, 8), allie(1, 7)),
    encercle: (e) => auContact(porteur(e), ...[[2, 4], [3, 4], [4, 4], [4, 5], [4, 6], [3, 6], [2, 6]].map(([x, y], n) => adversaire(n + 1, x, y)) as [Combatant, ...Combatant[]]),
    sousLesTirs: (e) => [porteur(e), pion('adversaire-1', 'groupe', 11, 5, ARC), pion('adversaire-2', 'groupe', 11, 6, ARC)],
    porteurArcher: (e) => [porteur(e, {}, ARC), adversaire(1, 8, 5), adversaire(2, 8, 6)],
    adversaireEnchante: (e) => { const a = adversaire(1, 8, 5); a.items![0].qualities = [...a.items![0].qualities ?? [], { id: 'magique' }]; recomputeLoadout(a, cat); return [porteur(e), allie(2, 7), a]; },
    allieAgonisant: (e) => [porteur(e), blesse(allie(3, 6, { criticalWounds: 5 }), 0, COND.aTerre, COND.inconscient, COND.hemorragique), adversaire(1, 9, 5)],
    aBord: (e) => [porteur(e), allie(3, 6), nomme(e, adversaire(1, 8, 5)), coque('navire-allie', 'ennemis', 3, 5, [PORTEUR, 'allie']), coque('navire-adverse', 'groupe', 8, 5, ['adversaire-1'])],
    aBordAuLarge: (e) => [porteur(e), allie(3, 6), adversaire(1, 30, 5), coque('navire-allie', 'ennemis', 3, 5, [PORTEUR, 'allie']), coque('navire-adverse', 'groupe', 30, 5, ['adversaire-1'])],
    aBordFaceAuxPieces: (e) => {
      const [artilleur, navire] = [nomme(e, adversaire(1, 18, 5)), coque('navire-adverse', 'groupe', 18, 5, ['adversaire-1'], 'navire-faucon')];
      serveChef(artilleur, navire.postes![0], cat);
      return [porteur(e), allie(3, 6), artilleur, coque('navire-allie', 'ennemis', 3, 5, [PORTEUR, 'allie'], 'forteresse-de-mort'), navire];
    },
    humains: (e) => [porteur(e), allie(3, 6, { species: 'humains-reiklander' }), adversaire(1, 8, 5, { species: 'humains-reiklander' })],
    allieAuFerAbime: (e) => { const a = allie(3, 6); a.items![0].damageTaken = 2; recomputeLoadout(a, cat); return [porteur(e), a, adversaire(1, 8, 5)]; },
    devantUnePorte: (e) => [porteur(e), { ...structureCombatant(garanti(entreeDe('structures', 'porte', cat), 'porte', 'structure'), 'porte', cat), camp: 'groupe', pos: { x: 6, y: 5 } }, adversaire(1, 9, 5)],
  } satisfies Record<string, Situation>;
  /** Les autres Compétences, qu'aucune situation de sort ne donne au porteur. */
  const savoirs = collectionDuCatalogue('skills', cat).filter((k) => !competences.some((c) => c.id === k.id)).map((k) => ({ id: k.id, characteristic: k.characteristic, advances: 30 }));
  return { situations, pion, porteur, allie, adversaire, blesse, auContact, competences, savoirs };
}

/** L'objet posé où se frappe `sort`, et comment (`TrappingData.lecture`). DPG 34 l.441-443 */
function supportDeFrappe(sort: SpellData, cat: Catalogue) {
  return collectionDuCatalogue('trappings', cat).flatMap(({ id, lecture }) => (lecture && 'famille' in lecture && lecture.famille === sort.famille ? [{ id, lecture }] : []))[0];
}

/** Le Groupe que porte un membre du Groupe `id`, le premier qu'inclut un Groupe composite (`GroupData.inclut`). */
function groupePorte(id: string, cat: Catalogue): string {
  const inclus = entreeDe('groups', id, cat)?.inclut?.[0];
  return inclus ? groupePorte(inclus, cat) : id;
}

/** Ce qu'exige `sort` : le premier Talent d'`ouvreurs` qui l'ouvre, ou de quoi le frapper sur son support, et ce que ses
 *  effets et sa cible nomment. */
function exigencesDuSort(sort: SpellData, ouvreurs: ReturnType<typeof talentsDeLanceur>, cat: Catalogue): Exigences {
  const lecture = supportDeFrappe(sort, cat)?.lecture;
  const outillage = lecture?.outillage;
  const conditions = ['condition', 'when', 'conditionDeLancement', 'affects', 'who'].flatMap((cle) => valeursDuChamp(sort, cle)).filter((v) => typeof v === 'object') as Condition[];
  const duChaos = conditions.flatMap((c) => (c.kind === 'casterChaosDomain' ? [c.is] : []))[0];
  const ouvrent = ouvreurs.filter(({ ouvre }) => ouvre.some((t) => talentOuvre(t, sort, cat)));
  const ouvreur = (duChaos ? ouvrent.find(({ talent }) => talent.spec === duChaos) : undefined) ?? ouvrent[0];
  const lus = (nature: 'group' | 'trait'): string[] => [...new Set(conditions.flatMap((c) => portesParLaCondition(c, nature)))];
  return {
    talents: [...(ouvreur ? [ouvreur.talent] : []), ...(lecture ? [{ talentId: lecture.talent.id, times: 1 }] : [])],
    skills: lecture ? [{ ...lecture.skill, characteristic: 'dexterite', advances: 40 }] : [],
    outils: (outillage?.metiers ?? []).map((spec) => garanti(collectionDuCatalogue('trappings', cat).find((o) => sertLeMetier({ id: o.id }, outillage!.role, { id: 'metier', spec }, cat)), spec, 'outils du métier').id),
    formes: valeursDuChamp(sort.effects, 'requiresWeapon').flat() as string[],
    armes: valeursDuChamp(sort.effects, 'armes').flat() as string[],
    groupes: [...valeursDuChamp(sort.effects, 'onlyGroups').flat() as string[], ...lus('group'),
      ...valeursDuChamp(sort.effects, 'arg').filter((g) => collectionDuCatalogue('groups', cat).some(({ id }) => id === g)) as string[]].map((g) => groupePorte(g, cat)), traits: [...lus('trait'), ...(sort.target?.kind === 'bete' ? sort.target.traits : [])],
    siens: [sort.target && 'affects' in sort.target ? sort.target.affects : undefined, ...valeursDuChamp(sort.effects, 'parmi') as Condition[]].flatMap((c) => portesParLaCondition(c, 'group')).map((g) => groupePorte(g, cat)),
  };
}

/** Ce qu'un sort exige du lieu où il se lance : le milieu de sa région, le phénomène de la magie qui l'ouvre, son support, et la
 *  bête qu'il vise. */
interface SiteDuSort { milieu?: string; phenomene?: string; support?: string; bete: boolean }

/** Le site qu'exige `sort` : le milieu que lisent ses Conditions, le phénomène où il se lance, l'objet posé où il se frappe, la bête qu'il vise. */
function siteQuExige(sort: SpellData, cat: Catalogue): SiteDuSort {
  const exiges = valeursDuChamp([sort.conditionDeLancement, sort.effects], 'est').flat();
  const lancement = valeursDuChamp([sort.conditionDeLancement], 'est').flat();
  return { milieu: collectionDuCatalogue('milieux', cat).find((m) => exiges.includes(m.id))?.id, phenomene: cat['arcane-phenomena.json'].phenomena.find((p) => lancement.includes(p.id))?.id, support: supportDeFrappe(sort, cat)?.id, bete: sort.target?.kind === 'bete' };
}

/** Le `site` posé sur la scène `scene` : la région de son milieu, où se tient la compagnie, son phénomène, son support à côté du porteur, et
 *  l'allié, bête de celui-ci s'il en faut une. */
function siteDuSort({ compagnies, compagnieDuGroupe }: Jeu, scene: Scene, { milieu, phenomene, support, bete }: SiteDuSort): Pick<Jeu, 'scene' | 'worldMap' | 'compagnies' | 'possessions' | 'travelPlan'> {
  const region = { id: 'region', label: 'Région', ...(milieu ? { milieux: [milieu] } : {}) };
  return {
    travelPlan: null,
    scene: { ...scene, ...(phenomene ? { magie: { phenomena: [{ id: phenomene }] } } : {}), ...(support ? { entities: [{ id: support, kind: 'prop', decor: { id: support }, pos: { x: 2, y: 5 } }] } : {}) } as Scene,
    worldMap: { id: 'carte', label: 'Carte', routes: [], regions: [region], places: [{ id: 'site', label: 'Site', scene: { id: scene.id }, region: { id: region.id } }] } as unknown as Jeu['worldMap'],
    possessions: bete ? [{ uid: 'allie', ownerId: PORTEUR, nature: 'bete', ref: { id: 'mule' }, location: { kind: 'avec-son-proprietaire' }, items: [] }] as unknown as Jeu['possessions'] : [],
    compagnies: compagnies.map((c) => (c.id === compagnieDuGroupe ? { ...c, position: { lieu: 'site' } as unknown as typeof c.position } : c)),
  };
}

/** Le porteur `c`, sa réserve de Focalisation du Sort `sort` faite. */
const pret = (c: Combatant, sort: SpellData): Combatant => ({ ...c, focus: { spell: sort.id, dr: (sort.cn ?? 0) } });

/** Une entrée du catalogue que l'IA ne sert dans aucune situation ; `offerte` : elle lui était ouverte dans l'une, et porte un
 *  effet en donnée. */
export interface NonServie { id: string; offerte: boolean }

/** Ce qu'une situation pose pour un sort : ce qu'il exige de ses combattants, le site où il se lance. */
interface MiseEnPlaceDuSort { exigences: Exigences; site: SiteDuSort }

/** Les sorts `sorts`, réunis par la mise en place que `de` rend à chacun. */
function parMiseEnPlace(sorts: readonly SpellData[], de: (sort: SpellData) => MiseEnPlaceDuSort): { siens: SpellData[]; mise: MiseEnPlaceDuSort }[] {
  const lots = new Map<string, { siens: SpellData[]; mise: MiseEnPlaceDuSort }>();
  for (const sort of sorts) {
    const mise = de(sort);
    const cle = JSON.stringify(mise);
    if (!lots.has(cle)) lots.set(cle, { siens: [], mise });
    lots.get(cle)!.siens.push(sort);
  }
  return [...lots.values()];
}

/** Ce que rend `sortsNonServis`. */
interface ReleveDesSorts { nonServis: NonServie[]; ecarts: string[]; leves: string[] }

/** Le relevé des `sorts` du `coeur` (`sortsNonServis`), ceux qui n'y pèsent pas sans être au stock proposés de nouveau, chacun seul
 *  connu : ce que vaut un sort dépend des autres. */
export function releveDesSorts(banc: Banc, sorts: readonly SpellData[], coeur: Coeur): ReleveDesSorts {
  const ensemble = sortsNonServis(banc, sorts, coeur);
  const douteux = new Set(ensemble.nonServis.map(({ id }) => id).filter((id) => horsDuStock(coeur)('sorts', id)));
  const seuls = sorts.filter(({ id }) => douteux.has(id)).map((sort) => sortsNonServis(banc, [sort], coeur));
  return {
    nonServis: [...ensemble.nonServis.filter(({ id }) => !douteux.has(id)), ...seuls.flatMap((r) => r.nonServis)],
    ecarts: [ensemble, ...seuls].flatMap((r) => r.ecarts), leves: [ensemble, ...seuls].flatMap((r) => r.leves),
  };
}

/** Propose à l'IA les sorts de `sorts`, ceux de même mise en place (`miseEnPlace`) offerts ensemble à sa décision, dans chaque
 *  situation jusqu'à la première où chacun pèse dans la décision (`consumeAiRanking`), puis un à un, leur réserve faite. Rend les sorts qui n'y pèsent jamais, ceux dont une décision a changé l'état du jeu (`ecarts`) et
 *  celles qui ont levé (`leves`). */
function sortsNonServis(banc: Banc, sorts: readonly SpellData[], coeur: Coeur): ReleveDesSorts {
  const cat = banc.getState().catalogue;
  const { situations } = situationsSous(cat);
  const durable = sortDurable(cat);
  const malefice = garanti(entreeDe('spells', 'malediction-de-malchance', cat), 'malediction-de-malchance', 'maléfice à durée');
  const poses: Pose[] = [
    ...Object.entries(situations).map(([nom, situation]) => ({ nom, situation, scene: ETENDUES[nom] })),
    ...(['adversairePresqueVaincu', 'visesAuContact', 'allieATerre', 'allieLanceur', 'petitNomme', 'nommesDesDeuxCamps', 'seulContreTous', 'adversairePretre', 'allieMort', 'contact', 'lanceursAuContact', 'incantateursAuContact', 'adversaireTombe', 'beteADistance', 'allieMutile', 'allieAgonisant', 'porteurLanceur', 'porteurPretre', 'adversaireEthere', 'encercle', 'porteurArcher'] as const).map((nom) => ({ nom: `${nom}, réserve faite`, situation: situations[nom], reserve: true as const })),
    { nom: 'allieSousUnSort', situation: situations.groupeADistance, preparer: () => lancer(banc, durable, enJeu(banc, 'adversaire-1'), enJeu(banc, 'allie')) },
    { nom: 'allieAuContactSousUnSort', situation: situations.allieEffraye, preparer: () => lancer(banc, malefice, enJeu(banc, 'adversaire-1'), enJeu(banc, 'allie')) },
    { nom: 'aBordParCalmePlat', situation: situations.aBord, preparer: () => banc.setState({ travelPlan: { sea: { heading: 'nord', windFrom: 'est', weather: { vent: 'calme-plat' } } } as unknown as Jeu['travelPlan'] }) },
    { nom: 'devantUneFlamme', situation: situations.groupeADistance, scene: { entities: [{ id: 'torche', kind: 'prop', decor: { id: 'torche-plantee' }, pos: { x: 4, y: 5 } }] as Scene['entities'] } },
    { nom: 'adversaireConnu', situation: situations.contact, scene: { entities: [{ id: 'adversaire-1', kind: 'personnage', pos: { x: 4, y: 5 }, creature: { id: 'humain' } }] as unknown as Scene['entities'] }, preparer: () => banc.setState(({ scene }) => ({ personnesVues: { [scene!.id]: { 'adversaire-1': 'Adversaire' } } }) as unknown as Partial<Jeu>) },
    { nom: 'dansLeNoir', situation: situations.contact, scene: { ambientLight: 'tenebres' } },
    { nom: 'nocturneDansLeNoir', situation: situations.adversaireNocturne, scene: { ambientLight: 'tenebres' } },
    { nom: 'dansLaPenombre', situation: situations.contact, scene: { ambientLight: 'nuit' } },
    ...['', ', réserve faite'].flatMap((suite): Pose[] => [
      { nom: `separesParLEau${suite}`, situation: situations.enFile, scene: plaine(12, (x) => (x === 4 || x === 5 ? 'eau' : 'herbe')) },
      { nom: `auBordDuFleuve${suite}`, situation: situations.allieBlesse, scene: plaine(12, (x) => (x > 3 && x < 9 ? 'eau' : 'herbe')) },
      { nom: `entraveDansLEau${suite}`, situation: situations.adversaireEntrave, scene: plaine(12, (x) => (x === 5 ? 'eau-peu-profonde' : 'herbe')) },
      { nom: `auPiedDeLaTerrasse${suite}`, situation: situations.enFile, scene: TERRASSE },
      { nom: `allieDerriereUnMur${suite}`, situation: situations.allieBlesse, scene: MASQUE },
    ].map((p) => (suite ? { ...p, reserve: true as const } : p))),
    { nom: 'dansLaPenombre, réserve faite', situation: situations.contact, scene: { ambientLight: 'nuit' }, reserve: true },
  ];
  /** Un allié du lanceur touche la cible de sa zone. */
  const allieDansLaZone: Pose = { nom: 'allieAuContact, réserve faite', situation: situations.allieAuContact, reserve: true };
  const ouvreurs = talentsDeLanceur(cat);
  // Une scène par lieu, dont le noyau retient les mesures d'une pose à l'autre.
  const lieux = new Map<Pose['scene'], Scene>();
  const enCeLieu = (scene: Scene, lieu: Pose['scene']): Scene => {
    if (!lieu) return scene;
    if (!lieux.has(lieu)) lieux.set(lieu, { ...scene, ...lieu });
    return lieux.get(lieu)!;
  };
  const nonServis: NonServie[] = [];
  const ecarts: string[] = [];
  const leves: string[] = [];
  /** Ceux de `essayes` que pèse la décision dans la situation `pose`, la mise en place `exigences` et `site` les servant tous. */
  const servisPar = ({ nom, situation, reserve, preparer, scene }: Pose, essayes: readonly SpellData[], { exigences, site }: MiseEnPlaceDuSort): Set<string> => {
    const [moi, ...autres] = situation(exigences);
    for (const c of [moi, ...autres]) if (c.camp === moi.camp) c.groups = [...c.groups ?? [], ...exigences.siens];
    const connu = { ...moi, spells: [...moi.spells ?? [], ...essayes.map((x) => x.id)] };
    banc.actions.ensemencerLeTirage(GRAINES[0]);
    poser(banc, [reserve ? pret(connu, essayes[0]) : connu, ...autres], PORTEUR);
    banc.setState((s) => siteDuSort(s, enCeLieu(s.scene!, scene), site));
    preparer?.();
    const avant = etatVivant(banc);
    const pesent = new Set<string>();
    const relevee = () => `${essayes.map((x) => x.id).join(' + ')} · ${nom}`;
    setAiTrace(true);
    try {
      const complete = buildAiInput(enJeu(banc, PORTEUR), banc.getState);
      const entree = { ...complete, spells: complete.spells!.filter((x) => essayes.some((y) => y.id === x.id)) };
      // Une décision à qui aucun d'eux n'est offert ne les pèse pas.
      if (!entree.spells.length) return pesent;
      for (const x of entree.spells) offerts.add(x.id);
      decisionNotee(entree);
      for (const { action, utility } of consumeAiRanking()) if ('spell' in action && action.spell && utility > 0) pesent.add(action.spell);
    } catch (erreur) {
      leves.push(`${relevee()} : ${(erreur as Error).message}`);
    } finally {
      setAiTrace(false);
    }
    if (etatVivant(banc) !== avant) ecarts.push(relevee());
    return pesent;
  };
  const offerts = new Set<string>();
  for (const { siens, mise } of parMiseEnPlace(sorts, (sort) => ({ exigences: exigencesDuSort(sort, ouvreurs, cat), site: siteQuExige(sort, cat) }))) {
    // Servie ou non, une zone se décide aussi là où elle couvre un des siens.
    let restants = siens.filter((sort) => sort.target?.kind !== 'area' || !servisPar(allieDansLaZone, [sort], mise).has(sort.id));
    for (const pose of poses.filter((p) => !p.reserve)) {
      if (!restants.length) break;
      const servis = servisPar(pose, restants, mise);
      restants = restants.filter((sort) => !servis.has(sort.id));
    }
    // Sans NI, une réserve de Focalisation ne change rien à la pose ; ni à un sort dont le stock dit l'effet sans intérêt, que sa chance de partir n'y rend pas.
    nonServis.push(...restants.filter((sort) => !sort.cn || sansInteret(coeur, sort.id) || !poses.some((pose) => pose.reserve && servisPar(pose, [sort], mise).has(sort.id))).map((sort) => ({ id: sort.id, offerte: offerts.has(sort.id) && spellSupportOf(sort) !== 'narratif' })));
  }
  return { nonServis, ecarts, leves };
}

/** Une situation posée pour un sort : `reserve`, sa réserve de Focalisation faite ; `scene`, ce que son lieu a
 *  de propre ; `preparer` finit la mise en place par le jeu. */
interface Pose { nom: string; situation: Situation; reserve?: true; scene?: Partial<Pick<Scene, 'ambientLight' | 'layers' | 'walls' | 'entities'>>; preparer?: () => void }

const enJeu = (banc: Banc, id: string): Combatant => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');

/** Le sort à durée qui détourne l'allié qui le subit. */
const sortDurable = (cat: Catalogue): SpellData => garanti(sortsDuCombat(cat).find((x) => x.id === 'consentement'), 'consentement', 'sort offensif à durée');

/** L'état du jeu en JSON, hors du catalogue de la partie. */
function etatVivant(banc: Banc): string {
  const { catalogue: _, ...etat } = banc.getState();
  return JSON.stringify(etat);
}

/** Ce qu’un tour de l’IA a servi, joué ou pesé au-dessus de 0 à son ouverture, et ce que la barre lui offrait ouvert : les
 *  gestes (`actions`) et leur contenu, une
 *  manœuvre (`maneuvers`) ou l'effet d'un geste offert (`gestes`). */
interface TourReleve { servi: Set<string>; offert: Set<string> }

/** Les arguments d'un geste, ses derniers absents tus. */
const argumentsEcrits = (args: readonly unknown[]): string => JSON.stringify(args.slice(0, args.reduce<number>((n, a, i) => (a === undefined ? n : i + 1), 0)));

/** Ce que pèse au-dessus de 0 la décision du porteur, qu'il l'emporte ou non : ses candidats (`consumeAiRanking`) et les
 *  offres notées de la barre (`offresNotees`), chacun par son contenu. */
function gestesPeses(banc: Banc, porteur: string, offres: readonly Offre[], contenu: (o: Offre) => string[]): string[] {
  const moi = enJeu(banc, porteur);
  const input = buildAiInput(moi, banc.getState);
  setAiTrace(true);
  try {
    const decision = decisionNotee(input);
    const candidats = consumeAiRanking().filter(({ utility }) => utility > 0).flatMap(({ action }) => offres.filter(({ actionId, args }) => {
      if ('spell' in action) return actionId !== 'incantation-gratuite' && (actionId === 'focalisation') === (action.kind === 'focalisation') && args.spellId === action.spell && args.itemUid === ('supportUid' in action ? action.supportUid : undefined);
      if (action.kind === 'gesteOffert') return args.gesteOffertId === action.gesteId;
      if (action.kind === 'manoeuvreSurSoi') return args.maneuverId === action.maneuverId;
      if (action.kind === 'attaqueDeZone') return args.attackId === action.attaqueId;
      return actionId === GESTE_DE_LA_DECISION[action.kind];
    }).flatMap(contenu));
    return [...candidats, ...offresNotees({ get: banc.getState, moi, input, decision }).flatMap(({ offre }) => contenu(offre))];
  } finally {
    setAiTrace(false);
  }
}

/** Ce qu'un tour relevé a de propre : son lieu (`scene`), la fin de sa mise en place par les verbes du jeu (`preparer`), la
 *  graine de ses dés, et le contenu cherché, qui l'arrête dès qu'il est servi (`cherche`). */
interface MiseEnPlace { scene?: Partial<Scene>; preparer?: () => void; graine?: number; cherche?: string }

/** Joue en cadence automatique le tour du porteur et le relève : parmi `ouverture`, `PORTEUR`, ou dans le combat qu'elle ouvre,
 *  celui qu'elle nomme. L'état du banc revient à celui d'avant. */
function releverLeTour(banc: Banc, ouverture: readonly Combatant[] | (() => string), { preparer, scene, graine = GRAINES[0], cherche }: MiseEnPlace = {}): TourReleve {
  const g = banc.getState;
  const releve: TourReleve = { servi: new Set(), offert: new Set() };
  const depart = { ...g() };
  banc.actions.ensemencerLeTirage(graine);
  const porteur = typeof ouverture === 'function' ? ouverture() : PORTEUR;
  if (typeof ouverture !== 'function') poser(banc, [...ouverture], PORTEUR);
  if (scene) {
    banc.setState((s) => ({ scene: { ...s.scene!, ...scene } }));
    for (const c of g().battle!.combatants) if (c.pos) placeCombatant(c, g().scene, c.pos, g().catalogue);
  }
  preparer?.();
  const depuis = structuredClone(enJeu(banc, porteur));
  const { order, combatants } = garanti(g().battle, porteur, 'combat ouvert');
  const finir = (): TourReleve => {
    banc.abandonner();
    banc.setState({ ...tableTotale(Object.keys(g()), () => undefined), ...depart });
    return releve;
  };
  // Un effet qui range le porteur dans l'autre camp clôt le combat : son tour ne vient pas.
  const autre = combatants.find((c) => order.includes(c.id) && campOf(c) !== campOf(depuis));
  if (!autre) return finir();
  const tientLaMain = () => tientLeTour(g().battle, porteur);
  const moi = () => enJeu(banc, porteur);
  const contenu = ({ actionId, args }: Offre): string[] => {
    const attaques = availableAttacks(g().scene, moi(), g().battle!, g().catalogue);
    const manoeuvre = args.maneuverId ?? (actionId === 'attaque' ? attaques.find((o) => o.kind === 'arme')?.id : args.attackId && attaques.find((o) => o.id === args.attackId)?.def?.id);
    return [`actions/${actionId}`, ...(manoeuvre ? [`maneuvers/${manoeuvre}`] : []), ...(args.gesteOffertId ? [`gestes/${args.gesteOffertId}`] : [])];
  };
  const offres = () => offresDeLActif({ active: moi(), battle: g().battle!, scene: g().scene, netMode: g().net.mode, gameTime: g().gameTime, state: g() });
  const verbes = Object.fromEntries(Object.entries(banc.actions).filter(([, f]) => typeof f === 'function').map(([verbe, jouer]) => [verbe, (...args: unknown[]) => {
    if (tientLaMain()) {
      const intention = verbe === 'cliquerLaCase' ? (args[2] as { intentionId?: string } | undefined)?.intentionId : undefined;
      if (intention) releve.servi.add(`actions/${intention}`);
      if (verbe in GESTE_DU_VERBE && isVehicle(moi())) releve.servi.add(`actions/${GESTE_DU_VERBE[verbe]}`);
      const cle = argumentsEcrits(args);
      if (VERBES_DE_LA_BARRE.has(verbe)) for (const o of offres()) {
        if (o.gate.ok) contenu(o).forEach((x) => releve.offert.add(x));
        if (o.geste?.verbe === verbe && argumentsEcrits(o.geste.args) === cle) contenu(o).forEach((x) => releve.servi.add(x));
      }
    }
    return (jouer as (...a: unknown[]) => unknown)(...args);
  }]));
  banc.setState(verbes);
  clearAiTurnLog();
  ouvrirLeTourSuivant(banc, autre.id, porteur);
  if (tientLaMain()) {
    for (const o of offres()) if (o.gate.ok) contenu(o).forEach((x) => releve.offert.add(x));
    gestesPeses(banc, porteur, offres(), contenu).forEach((x) => releve.servi.add(x));
  }
  const trouve = () => cherche !== undefined && releve.servi.has(cherche);
  if (trouve()) return finir();
  banc.jusquA((s) => !tientLeTour(s.battle, porteur) || trouve(), 200);
  for (const { id, action } of aiTurnLog()) {
    const geste = id === porteur && GESTE_DE_LA_DECISION[action.split(/[ @→]/)[0] as EnemyAction['kind']];
    if (geste) releve.servi.add(`actions/${geste}`);
  }
  const { battle } = g();
  const acteur = inBattleId(battle, porteur);
  for (const ligne of battle?.log ?? []) {
    const entite = ligne.actorId === porteur || acteur?.crewIds?.includes(ligne.actorId ?? '') ? entiteDeLaLigne(ligne) : undefined;
    if (entite?.kind === 'action') releve.servi.add(`actions/${entite.id}`);
  }
  if (battle && acteur) for (const [id, joue] of Object.entries(GESTE_A_L_ETAT)) if (joue(battle, acteur, depuis)) releve.servi.add(`actions/${id}`);
  return finir();
}

/** Ce qu'une Condition veut voir porté (`has`, hors d'une négation) : les ids de la nature `nature`. */
function portesParLaCondition(c: Condition | undefined, nature: 'arme' | 'trait' | 'group'): string[] {
  if (c?.kind === 'all' || c?.kind === 'any') return c.of.flatMap((x) => portesParLaCondition(x, nature));
  return c?.kind === 'has' && c.what === nature && c.ref ? [c.ref.id] : [];
}

/** Joue un tour dans chaque situation jusqu'à celle où l'IA joue `cle`, que chaque tour cherche ; rend l'entrée `id` si aucune ne l'a servie. */
function chercher(id: string, cle: string, tours: readonly ((cherche: string) => TourReleve)[]): NonServie[] {
  let offerte = false;
  const servie = tours.some((jouer) => {
    const { servi, offert } = jouer(cle);
    offerte ||= offert.has(cle);
    return servi.has(cle);
  });
  return servie ? [] : [{ id, offerte }];
}

/** Celles des `manoeuvres` que l'IA ne joue dans aucune situation, portées par le Trait ou le symptôme qui les octroie. */
export function manoeuvresNonServies(banc: Banc, manoeuvres: readonly EntreeDuDataset<'maneuvers'>[]): NonServie[] {
  const cat = banc.getState().catalogue;
  const { situations, competences, porteur, allie, adversaire, blesse, auContact } = situationsSous(cat);
  const FORT = { ...PROFIL, force: 80, 'capacite-de-combat': 70 };
  /** Les adversaires qu'une manœuvre vise au défaut de leur cuirasse ou de leurs coups, et le meneur dont la voix porte les siens. */
  const faceA: Record<string, Situation> = {
    unBlinde: (e) => { const c = adversaire(1, 4, 5); c.items = [...c.items!, { ...garanti(itemFromTrappingById('plastron', idsDeTest, undefined, undefined, cat), 'plastron', 'armure'), equipped: true }]; recomputeLoadout(c, cat); return auContact(porteur(e), c, allie(1, 7)); },
    unMeneur: (e) => auContact(porteur(e, { skills: [...competences, ...e.skills!, { id: 'commandement', characteristic: 'sociabilite', advances: 40 }] }), adversaire(1, 4, 5), allie(1, 7)),
    unFort: (e) => auContact(blesse(porteur(e, { characteristics: { ...PROFIL, agilite: 90, 'capacite-de-combat': 40 } }), 10), adversaire(1, 4, 5, { characteristics: FORT, wounds: blessuresDeBase(40) }), allie(1, 7)),
  };
  return manoeuvres.flatMap((m) => {
    const trait = collectionDuCatalogue('traits', cat).find((t) => t.grantsManeuvers?.some((x) => x.id === m.id));
    const symptome = collectionDuCatalogue('symptoms', cat).find((t) => t.grantsManeuvers?.some((x) => x.id === m.id));
    const armes = portesParLaCondition(m.ouverte, 'arme');
    const exigees = (valeursDuChamp(m.effects, 'skill') as { id: string; spec?: string }[]).filter((k) => !competences.some((c) => c.id === k.id));
    const poses: Pick<Pose, 'nom' | 'situation' | 'scene'>[] = !trait && !symptome ? [] : [...(['contact', 'groupeADistance', 'visesAuContact', 'allieAuContact', 'enFile', 'porteurBlesse', 'sousLesTirs', 'encercle', 'lanceursAuContact'] as const).map((nom) => ({ nom, situation: situations[nom] })), ...Object.entries(faceA).map(([nom, situation]) => ({ nom, situation })), ...(trait ? servantsDUnEngin(trait.id, cat) : []).map(({ nom, station, adversaires, engin, scene }) => ({ nom, scene, situation: (e: Exigences) => [porteur(e, { station, skills: [...competences, ...METIERS_DE_L_ENGIN] }), ...adversaires.map(([x, y], n) => adversaire(n + 1, x, y)), engin(PORTEUR)] }))];
    // L'élan plein, puis celui du seul prix.
    const elans = [...new Set([5, m.coutEnAvantage])];
    return chercher(m.id, `maneuvers/${m.id}`, GRAINES.flatMap((graine) => poses.flatMap(({ situation, scene }) => elans.map((elan) => (cherche) => {
      const [moi, ...autres] = situation({ ...SANS_EXIGENCE, skills: exigees.map((k) => ({ ...k, characteristic: 'capacite-de-combat', advances: 40 })) });
      moi.traits = [...(trait ? [{ id: trait.id, value: 40, ...(m.ecartDeTailleMin ? { arg: 'enorme' } : {}) }] : []), ...(m.ciblage === 'surLeTrajet' ? [{ id: 'vol', value: 40 }] : []), ...portesParLaCondition(m.ouverte, 'trait').map((id) => ({ id }))];
      if (symptome) moi.diseases = [{ ...garanti(contractDisease(garanti(collectionDuCatalogue('maladies', cat).find((x) => x.symptoms?.some((y) => y.symptom === symptome.id)), symptome.id, 'maladie').id, undefined, cat), symptome.id, 'maladie'), phase: 'active' }];
      syncDerivedConditions(moi, cat);
      if (m.ecartDeTailleMin) moi.size = 'enorme';
      moi.fortune = 2;
      if (armes.length) {
        moi.items = armes.map((id) => ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'arme'), equipped: true }));
        moi.loadouts = [{ id: 'set', main: moi.items[0].uid }];
        recomputeLoadout(moi, cat);
      }
      poserLElan(moi, elan);
      return releverLeTour(banc, [moi, ...autres], { graine, scene, cherche });
    }))));
  });
}

const colonnes = <T,>(w: number, de: (x: number) => T): T[] => Array.from({ length: w * 12 }, (_, i) => de(i % w));
/** Une plaine de `w` cases sur 12, au sol `sol` par colonne. */
const plaine = (w: number, sol: (x: number) => Terrain = () => 'herbe') => ({ dimensions: { w, h: 12 }, layers: [{ z: 0, tiles: colonnes(w, sol) }] });

/** Une terrasse de deux mètres à l'est de la colonne 4, visible d'en bas, qui ne se grimpe que par une paroi à l'écart. LDB 85 l.160-162 */
const TERRASSE: Pose['scene'] = {
  layers: plaine(12).layers.map((c) => ({ ...c, height: colonnes(12, (x) => (x > 4 ? 2 : 0)) })),
  walls: [{ x: 4, y: 8, side: 'E', climb: { kind: 'surface' } }],
};
/** Les situations qui veulent plus de place que la scène du banc. */
const ETENDUES: Record<string, Pose['scene']> = { aBordFaceAuxPieces: plaine(30), aBordAuLarge: plaine(40) };
/** Un pan de mur à côté du porteur. */
const MASQUE: Pose['scene'] = { layers: plaine(12).layers.map((c) => ({ ...c, tiles: c.tiles.map((t, i) => (i === 6 * 12 + 4 ? 'mur' : t)) })) };

/** Un combat que seul un scénario ouvre, donné par le banc qui l'emploie. */
interface CombatDeScenario {
  id: string;
  construire: (ids: typeof idsDeTest, cat: Catalogue) => { party: Combatant[]; scene: Scene };
  autoCombat?: Parameters<typeof ouvrirLeCombat>[3];
}
/** Les combats de scénario que joue le relevé des gestes : deux navires, un bélier à une porte. */
export interface CombatsDeScenario { duelNaval: CombatDeScenario; belierPorte: CombatDeScenario }

/** Les situations où la barre offre ses gestes à un porteur qui sait et porte de quoi tous les jouer. */
function situationsDesGestes(banc: Banc, { duelNaval, belierPorte }: CombatsDeScenario): Record<string, MiseEnPlace & { combattants: () => Combatant[] | (() => string) }> {
  const cat = banc.getState().catalogue;
  const { pion, allie, adversaire, blesse, auContact, competences, savoirs } = situationsSous(cat);
  const objets = collectionDuCatalogue('trappings', cat);
  const casque = objets.find((o) => o.categorie === 'armor' && o.qualities?.some((q) => q.id === 'visiere'))?.id;
  const soins = objets.filter((o) => valeursDuChamp(o.consumable, 'op').includes('heal')).slice(0, 3).map((o) => o.id);
  const ouvreurs = new Set(collectionDuCatalogue('actions', cat).filter((a) => valeursDuChamp(a, 'type').includes('talent')).flatMap((a) => valeursDuChamp(a, 'id')));
  /** Les Talents qui servent un geste : ceux du combat, hors l'incantation, et ceux qui ouvrent une action. */
  const talents = collectionDuCatalogue('talents', cat).filter((t) => (t.combat ? !t.combat.castingKind : ouvreurs.has(t.id))).map((t) => ({ talentId: t.id, times: 1 }));
  /** La première arme de mêlée du catalogue à la Qualité `qualite`. */
  const arsenalDe = (qualite: string): string => garanti(objets.find((o) => o.categorie === 'melee' && o.qualities?.some((q) => q.id === qualite)), qualite, 'arme').id;
  const equiper = (c: Combatant, ids: readonly (string | undefined)[], loadout?: { main: string; secondaire?: string }): Combatant => {
    c.items = [...(c.items ?? []), ...ids.filter((id) => id !== undefined).map((id) => ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, cat), id, 'objet'), uid: id, equipped: true }))];
    if (loadout) { c.loadouts = [{ id: 'set', ...loadout }]; c.activeLoadoutId = 'set'; }
    recomputeLoadout(c, cat);
    return c;
  };
  const bouclier = garanti(objets.find((o) => o.shield)?.id, 'bouclier', 'objet');
  const expert = (over: SurchargeDeCombattant = {}, formes: readonly string[] = ['epee']): Combatant => {
    const c = equiper(pion(PORTEUR, 'ennemis', 3, 5, formes, { talents, skills: [...competences, ...savoirs] as Combatant['skills'], resolve: 2, resilience: 2, fortune: 2, fate: 1, ...over }), [casque, ...soins]);
    poserLElan(c, 5);
    return c;
  };
  const ordinaire = (over: SurchargeDeCombattant = {}, formes: readonly string[] = ['epee']): Combatant =>
    pion(PORTEUR, 'ennemis', 3, 5, formes, { skills: [...competences, ...savoirs] as Combatant['skills'], ...over });
  const auBouclier = (over?: SurchargeDeCombattant) => { const c = expert(over); return equiper(c, [bouclier], { main: c.items![0].uid, secondaire: bouclier }); };
  const sous = (...etats: (typeof COND)[keyof typeof COND][]) => () => [blesse(ordinaire(), 10, ...etats), adversaire(1, 8, 5)];
  const animal: SurchargeDeCombattant = { groups: ['animal'], traits: [{ id: 'bestial' }] };
  const NERVEUX = [{ id: 'nerveux' }];
  const monture = (traits: readonly { id: string }[] = [{ id: 'dresse-monture' }]) => pion('monture', 'ennemis', 3, 5, ['epee'], { traits: [{ id: 'taille', arg: 'grande' }, ...traits] });
  const enSelle = (traits?: readonly { id: string }[], ...etats: (typeof COND)[keyof typeof COND][]) => () => {
    const [cavalier, cheval] = [ordinaire(), blesse(monture(traits), 14, ...etats)];
    mountUp(cavalier, cheval, [], cat);
    return [cavalier, cheval, adversaire(1, 9, 5)];
  };
  const enSelleAuContact = (cavalierDe: () => Combatant, traits?: readonly { id: string }[]) => () => {
    const [cavalier, cheval, foe] = [cavalierDe(), monture(traits), adversaire(1, 4, 5)];
    mountUp(cavalier, cheval, [], cat);
    engage(cavalier, foe);
    engage(cheval, foe);
    return [cavalier, cheval, foe];
  };
  const armer = (c: Combatant, id: string): Combatant => { c.items = []; return equiper(c, [id], { main: id }); };
  const perturbante = arsenalDe('perturbante');
  const enEntrave = (c: Combatant): Combatant => armer(c, arsenalDe('immobilisante'));
  const blinde = (c: Combatant): Combatant => equiper(c, ['plastron']);
  const chasseur = (): Combatant => {
    const c = ordinaire({}, ['arc']);
    c.items = [...c.items!, ...collectionDuCatalogue('trappings', cat).filter((o) => o.categorie === 'ammunition' && o.id.startsWith('fleche')).slice(0, 4).map((o) => ({ ...garanti(itemFromTrappingById(o.id, idsDeTest, undefined, undefined, cat), o.id, 'munition'), uid: o.id }))];
    recomputeLoadout(c, cat);
    return c;
  };
  const EPEE_SEULE = ['epee'];
  const FORT: SurchargeDeCombattant = { characteristics: { ...PROFIL, force: 80, endurance: 90, 'capacite-de-combat': 80 } };
  /** `c`, un héros que son joueur laisse à l'IA. */
  const enMain = (c: Combatant): Combatant => ({ ...c, camp: 'groupe', aiControlled: true });
  const aDeuxPanoplies = (c: Combatant): Combatant => {
    const epee = c.items![0];
    const arc = { ...garanti(itemFromTrappingById('arc', idsDeTest, undefined, undefined, cat), 'arc', 'arme'), uid: 'arc-du-porteur', equipped: true };
    return Object.assign(c, { items: [epee, arc], loadouts: [{ id: 'melee', main: epee.uid }, { id: 'tir', main: arc.uid }], activeLoadoutId: 'tir' });
  };
  const aRune = (c: Combatant, defaut: 'latent' | 'capricieuse' = 'latent'): Combatant => { c.items![0].qualities = [...c.items![0].qualities, { id: 'rune-de-decoupe', rune: { le: 1, defaut } }]; recomputeLoadout(c, cat); return c; };
  /** La rune qui se frappe en combat, et l'objet posé où elle se frappe. */
  const frappee = sortsDuCombat(cat).find((x) => supportDeFrappe(x, cat));
  const enclume = frappee && supportDeFrappe(frappee, cat);
  const graveur = (): Combatant => {
    const e = frappee ? exigencesDuSort(frappee, [], cat) : SANS_EXIGENCE;
    return equiper(ordinaire({ talents: e.talents, skills: e.skills, spells: frappee ? [frappee.id] : [] }), e.outils);
  };
  const lisant = (c: Combatant): Combatant => {
    c.talents = [...c.talents, { talentId: 'lire-ecrire', times: 1 }];
    c.items = [...c.items!, { ...garanti(itemFromTrappingById('parchemin-de-sort', idsDeTest, undefined, undefined, cat), 'parchemin-de-sort', 'objet'), uid: 'parchemin', spec: garanti(projectiles.find((x) => x.target?.kind === 'count'), 'projectile', 'sort').id }];
    return c;
  };
  const accelerateur = entreeDe('spells', 'distorsion-temporelle', cat);
  const affut = (x: number, y: number, crewIds: string[] = []): Combatant => combattantDeTest({
    id: 'affut', label: 'affut', camp: 'ennemis', pos: { x, y }, weapons: [], inert: true, wounds: blessuresDeBase(0), postes: [{ ...hydratePoste({ engin: { id: 'baliste' } }, 'baliste', cat), crewIds }],
  });
  /** Le duel naval, ses navires à portée de tir : la coque adverse, `retouche` faite. */
  const duel = (retouche?: (navire: Combatant, equipage: Combatant[]) => void) => (): string => {
    const { party, scene } = duelNaval.construire(idsDeTest, cat);
    ouvrirLeCombat(banc, scene, party, garanti(duelNaval.autoCombat, duelNaval.id, 'combat'));
    const navire = enJeu(banc, 'cogue-duel');
    retouche?.(navire, (navire.crewIds ?? []).map((id) => enJeu(banc, id)));
    return navire.id;
  };
  /** Le siège au bélier, que son chef sert sous la conduite de l'IA, `retouche` faite à la porte. */
  const siege = (retouche?: (porte: Combatant) => void) => (): string => {
    const { party, scene } = belierPorte.construire(idsDeTest, cat);
    ouvrirLeCombat(banc, scene, party, garanti(belierPorte.autoCombat, belierPorte.id, 'combat'));
    const { combatants } = banc.getState().battle!;
    const chef = garanti(combatants.find((c) => c.mannedPoste?.crewIds?.[0] === c.id), belierPorte.id, 'chef du bélier');
    chef.aiControlled = true;
    retouche?.(garanti(combatants.find((c) => c.structureEdge), belierPorte.id, 'porte'));
    return chef.id;
  };
  const sortNomme = (id: string): SpellData => garanti(entreeDe('spells', id, cat), id, 'sort');
  const durable = sortDurable(cat);
  const projectiles = sortsDuCombat(cat).filter((x) => x.missile).sort((a, b) => (b.cn ?? 0) - (a.cn ?? 0));
  const projectile = garanti(projectiles[0], 'projectile', 'sort');
  /** Une Mutation qui ouvre un Sort sans Test, et ce Sort, que son porteur connaît aussi. */
  const ouvrante = garanti(collectionDuCatalogue('mutations', cat).flatMap((mutation) =>
    (mutation.passive ?? []).flatMap((o) => (o.op === 'sortOuvert' && o.sansTest && o.spell ? [{ mutation, sort: sortNomme(o.spell.id) }] : [])))[0], 'sortOuvert', 'Mutation');
  const lanceur = (over: SurchargeDeCombattant = {}) => expert({ spells: [projectile.id], talents: [...talents, ...exigencesDuSort(projectile, talentsDeLanceur(cat), cat).talents], ...over });
  return {
    lanceur: { combattants: () => [lanceur(), adversaire(1, 9, 5)] },
    sortOuvertSansTest: { combattants: () => [expert({ spells: [ouvrante.sort.id], mutations: [ouvrante.mutation], talents: [...talents, ...exigencesDuSort(ouvrante.sort, talentsDeLanceur(cat), cat).talents] }), adversaire(1, 5, 5)] },
    reserveFaite: { combattants: () => [pret(lanceur(), projectile), adversaire(1, 9, 5)] },
    sousUnSort: {
      combattants: () => [lanceur(), allie(3, 6), adversaire(1, 9, 5)],
      preparer: () => lancer(banc, durable, enJeu(banc, 'adversaire-1'), enJeu(banc, 'allie')),
    },
    auContact: { combattants: () => auContact(auBouclier(), adversaire(1, 4, 5), allie(3, 6)) },
    aMainsNues: { combattants: () => { const c = expert(); c.items = []; recomputeLoadout(c, cat); return auContact(c, adversaire(1, 4, 5)); } },
    aMainsNuesFaceAuFort: { combattants: () => { const c = expert(); c.items = []; recomputeLoadout(c, cat); return auContact(c, blesse(adversaire(1, 4, 5, FORT), 14)); } },
    encercle: { combattants: () => auContact(blesse(expert(), 3), adversaire(1, 4, 5), adversaire(2, 4, 4), adversaire(3, 4, 6)) },
    // Un Inconscient au contact, personne debout à portée, sous l'option 5e qui le laisse tuer. LDB 18 l.36 ; CRB 036 l.185
    devantLInconscient: {
      combattants: () => [ordinaire({ movement: 0 }), blesse(adversaire(1, 4, 5), 0, COND.aTerre, COND.inconscient), adversaire(2, 11, 9, { movement: 0 })],
      preparer: () => reglerLaPartie('combat-cible-sans-defense-letale', true),
    },
    aDistance: { combattants: () => [expert(), allie(2, 7), adversaire(1, 9, 5)] },
    archer: { combattants: () => [expert({}, ['arc']), adversaire(1, 9, 5)] },
    arbaletrier: { combattants: () => [expert({}, ['arbalete']), adversaire(1, 9, 5)] },
    fusilier: { combattants: () => [expert({}, ['pistolet']), allie(8, 5), adversaire(1, 9, 5)] },
    compagnonBlesse: { combattants: () => [expert(), blesse(allie(3, 6), 2, COND.hemorragique), adversaire(1, 10, 9)] },
    blesse: { combattants: () => [blesse(expert(), 3, COND.hemorragique), adversaire(1, 9, 5)] },
    aTerre: { combattants: sous(COND.aTerre) }, empetre: { combattants: sous(COND.empetre) }, enFlammes: { combattants: sous(COND.enFlammes) },
    animal: { combattants: () => auContact(expert(), adversaire(1, 4, 5, animal)) },
    enSelle: { combattants: enSelle() }, enSelleEffrayee: { combattants: enSelle(undefined, COND.brise) }, enSelleAuBoyau: { combattants: () => enSelle()().map((c) => (c.id === PORTEUR ? { ...c, size: 'petite' as const } : c)), scene: { layers: plaine(12, (x) => (x === 4 || x === 5 ? 'boyau' : 'herbe')).layers } },
    // Un porteur que l'adversaire blesse : sans talent, sans Avantage.
    malArme: { combattants: () => { const c = ordinaire(); c.items = []; recomputeLoadout(c, cat); return auContact(c, adversaire(1, 4, 5)); } },
    faceAuFort: { combattants: () => auContact(ordinaire(), adversaire(1, 4, 5, { characteristics: { ...PROFIL, force: 80, 'capacite-de-combat': 80 } })) },
    auBordDeTomber: { combattants: () => auContact(blesse(ordinaire(), 4), adversaire(1, 4, 5, FORT), allie(3, 6)) },
    faceAuCloue: {
      combattants: () => {
        const c = equiper(armer(expert(), perturbante), [bouclier], { main: perturbante, secondaire: bouclier });
        return auContact(c, blesse(adversaire(1, 4, 5, FORT), 30, COND.empetre));
      },
    },
    faceALElan: {
      combattants: () => { const c = adversaire(1, 4, 5); poserLElan(c, 5); const moi = expert(); poserLElan(moi, 0); return auContact(moi, c); },
      preparer: () => banc.setState((s) => ({ battle: { ...s.battle!, advantagePools: { groupe: 5, ennemis: 0 } } })),
    },
    // La réserve du camp, sous l'option qui l'ouvre. AA 84 l.29-39
    aLaReserve: {
      combattants: () => auContact(ordinaire(), adversaire(1, 4, 5)),
      preparer: () => { reglerLaPartie('combat-aa-avantage-groupe', true); verserLesReserves(banc, 0, 6); },
    },
    faceAuFauve: { combattants: () => auContact(ordinaire(), adversaire(1, 4, 5, { ...animal, characteristics: { ...PROFIL, force: 80, 'capacite-de-combat': 80, 'force-mentale': 10 } })) },
    tirDeFortune: { combattants: () => [ordinaire({ characteristics: { ...PROFIL, 'capacite-de-tir': 8 } }, ['arc']), adversaire(1, 11, 9)] },
    allieApeure: { combattants: () => { const a = allie(3, 6); a.psychState = [{ type: PSY.peur, sourceId: 'adversaire-1', indice: 1 }]; return [ordinaire(), a, adversaire(1, 11, 9)]; } },
    // Un lieu, un objet ou un compagnon que le geste demande.
    aLEcurie: { combattants: () => [ordinaire(), { ...monture(), mountable: true, pos: { x: 3, y: 6 } }, adversaire(1, 10, 5)] },
    cavalierAuContact: { combattants: enSelleAuContact(ordinaire) },
    cavalierEmerite: { combattants: enSelleAuContact(() => ordinaire({ talents: [{ talentId: 'cavalier-emerite', times: 1 }], skills: [{ id: 'chevaucher', characteristic: 'agilite', advances: 40 }] }), NERVEUX) },
    cavalierDesarme: { combattants: enSelleAuContact(() => { const c = ordinaire(); c.items = []; recomputeLoadout(c, cat); return c; }, NERVEUX) },
    auLoin: { combattants: () => [ordinaire(), adversaire(1, 28, 5)], scene: plaine(30) },
    // Un Mouvement dont la réussite franchit les 2 m. LDB 15 l.76
    auBordDuGouffre: {
      combattants: () => [ordinaire({ movement: 6, pos: { x: 3, y: 5, z: 1 } }), adversaire(1, 10, 5, { pos: { x: 10, y: 5, z: 1 } })],
      scene: { layers: [...plaine(12).layers, { z: 1, tiles: colonnes(12, (x) => (x === 4 ? 'vide' : 'plancher')), height: colonnes(12, (x) => (x === 4 ? 0 : 4)) }], metresPerTile: 1 },
    },
    devantLePassage: { combattants: () => [ordinaire(), adversaire(1, 9, 5)], scene: { layers: plaine(12, (x) => (x === 4 || x === 5 ? 'boyau' : 'herbe')).layers } },
    fuyardAuBord: { combattants: () => [blesse(ordinaire({ pos: { x: 0, y: 5 }, resolve: 0 }), 6, COND.brise), adversaire(1, 7, 5)] },
    briseSeul: { combattants: () => [blesse(ordinaire({ resolve: 2 }), 12, COND.brise), adversaire(1, 5, 5)] },
    fuyardEngage: { combattants: () => auContact(blesse(ordinaire({ resolve: 0 }), 6, COND.brise), adversaire(1, 4, 5)) },
    redoute: { combattants: () => { const foe = adversaire(1, 6, 5, { characteristics: { ...PROFIL, force: 80, 'capacite-de-combat': 80, 'force-mentale': 10 } }); foe.psychState = [{ type: PSY.peur, sourceId: PORTEUR, indice: 1, active: true }]; return [ordinaire(), foe]; } },
    craintif: { combattants: () => { const c = ordinaire({ resolve: 2 }); c.psychState = [{ type: PSY.peur, sourceId: 'adversaire-1', indice: 3, active: true }]; return auContact(c, adversaire(1, 4, 5)); } },
    estropie: { combattants: () => auContact(ordinaire({ resolve: 2, criticalWounds: 1, traumas: avecSequelles(undefined, [traumaAuxDes('fracture-torse-majeure', { be: 3 }, 'corps', cat)]) }), adversaire(1, 4, 5)) },
    ivre: { combattants: () => auContact(ordinaire({ resolve: 2, activeEffects: [effetDIvresseDeTest(3)] }), adversaire(1, 4, 5)) },
    archerSansTrait: { combattants: () => [chasseur(), adversaire(1, 9, 5)] },
    archerEnMain: { combattants: () => [enMain(chasseur()), pion('adversaire-1', 'ennemis', 9, 5, EPEE_SEULE)] },
    archerAuTas: { combattants: () => [enMain(chasseur()), ...[[8, 5], [8, 6], [9, 5], [9, 6], [8, 4], [9, 4]].map(([x, y], n) => pion(`adversaire-${n + 1}`, 'ennemis', x, y, EPEE_SEULE))] },
    dompteurRedoute: { combattants: () => { const chien = adversaire(1, 6, 5, { ...animal, porteurDeFiche: { ref: 'chien' }, characteristics: { ...PROFIL, force: 80, 'capacite-de-combat': 80, 'force-mentale': 10 } }); chien.psychState = [{ type: PSY.peur, sourceId: PORTEUR, cause: 'dresser', indice: 1, active: true }]; return [ordinaire({ skills: [{ id: 'dressage', spec: 'chien', characteristic: 'intelligence', advances: 50 }] }), chien]; } },
    dompteur: { combattants: () => auContact(ordinaire({ skills: [{ id: 'dressage', spec: 'chien', characteristic: 'intelligence', advances: 50 }] }), adversaire(1, 4, 5, { ...animal, porteurDeFiche: { ref: 'chien' }, characteristics: { ...PROFIL, force: 80, 'capacite-de-combat': 80, 'force-mentale': 10 } })) },
    soigneurDeMarine: { combattants: () => [equiper(ordinaire(), ['outre-a-eau']), blesse(allie(3, 6, { traits: [{ id: 'creature-marine' }], offTerrain: true }), 1), adversaire(1, 10, 9)] },
    armeEntravante: {
      combattants: () => auContact(enEntrave(ordinaire()), adversaire(1, 4, 5)),
      preparer: () => poserLEtat(enJeu(banc, 'adversaire-1'), COND.empetre, 1, cat, { pose: { armeQuiEntrave: enJeu(banc, PORTEUR).weapons[0].uid } }),
    },
    armePerturbante: { combattants: () => auContact(armer(ordinaire(), perturbante), blinde(adversaire(1, 4, 5)), allie(3, 6)) },
    hybride: { combattants: () => auContact(aDeuxPanoplies(ordinaire()), adversaire(1, 4, 5)) },
    runeDormante: { combattants: () => auContact(aRune(ordinaire({ fortune: 2, groups: ['nain'] })), adversaire(1, 4, 5)) },
    runeCapricieuse: {
      combattants: () => auContact(aRune(ordinaire({ fortune: 2, groups: ['nain'] }), 'capricieuse'), adversaire(1, 4, 5)),
      preparer: () => runCombatHooks('onCombatStart', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, audience: banc.getState().battle!.combatants, sink: () => {} }),
    },
    graveur: { combattants: () => [graveur(), adversaire(1, 8, 5), allie(2, 7)], scene: { entities: enclume ? [{ id: enclume.id, kind: 'prop', decor: { id: enclume.id }, pos: { x: 2, y: 5 } }] : [] } as Partial<Scene> },
    armeAuSol: {
      combattants: () => auContact(ordinaire(), adversaire(1, 4, 5)),
      preparer: () => { const c = enJeu(banc, PORTEUR); lacherLaTenue(c, c.weapons[0], idsDeTest, crochetDuSol(banc.getState, banc.setState).onLacher, [], cat); },
    },
    lecteur: { combattants: () => [lisant(expert()), adversaire(1, 8, 5)] },
    actionDePlus: { combattants: () => [ordinaire(), adversaire(1, 4, 5)], ...(accelerateur ? { preparer: () => lancer(banc, accelerateur, enJeu(banc, PORTEUR), enJeu(banc, PORTEUR)) } : {}) },
    affutALaMain: { combattants: () => [ordinaire(), affut(3, 6), adversaire(1, 10, 5)], scene: { layers: plaine(12, (x) => (x === 6 ? 'vide' : 'herbe')).layers } },
    commandantDEquipe: { combattants: () => { const tous = [expert({ characteristics: { ...PROFIL, 'capacite-de-tir': 80 } }), affut(7, 7, ['allie']), allie(7, 6), adversaire(1, 7, 1)]; applyShipPostes(tous, cat); return tous; } },
    visiereOuverte: { combattants: () => { const c = equiper(ordinaire(), [casque]); if (casque) c.items!.slice(-1)[0].visiereOuverte = true; return auContact(c, adversaire(1, 4, 5)); } },
    arbaletrierDemuni: {
      combattants: () => {
        const c = ordinaire({}, ['arbalete']);
        c.items = [...c.items!, ...objets.filter((o) => o.categorie === 'ammunition' && o.id.startsWith('carreau')).map((o) => ({ ...garanti(itemFromTrappingById(o.id, idsDeTest, undefined, undefined, cat), o.id, 'munition'), uid: o.id }))];
        recomputeLoadout(c, cat);
        unloadWeapon(c, c.weapons[0]);
        return [c, adversaire(1, 9, 5)];
      },
    },
    coudeACoude: {
      combattants: () => {
        const talents = [{ talentId: 'coude-a-coude', times: 1 }];
        const moi = ordinaire({ talents });
        poserLElan(moi, 5);
        return auContact(moi, adversaire(1, 4, 5), allie(3, 6, { talents }));
      },
    },
    mageDeGuerre: { combattants: () => { const c = ordinaire({ spells: ['flechette'], talents: [{ talentId: 'mage-de-guerre', times: 1 }, ...talentsDeLanceur(cat).slice(0, 1).map(({ talent }) => talent)] }); poserLElan(c, 5); return auContact(c, adversaire(1, 4, 5)); } },
    boutoir: {
      combattants: () => {
        const c = armer(ordinaire({ characteristics: { ...PROFIL, force: 10, 'capacite-de-combat': 80 } }), perturbante);
        poserLElan(c, 5);
        return auContact(equiper(c, [bouclier], { main: perturbante, secondaire: bouclier }), adversaire(1, 4, 5, FORT));
      },
    },
    gardeDesSiens: { combattants: () => { const c = ordinaire(); c.items = []; recomputeLoadout(c, cat); return auContact(c, adversaire(1, 4, 5, FORT), allie(5, 5)); } },
    montureEnDeroute: {
      combattants: () => {
        const [cavalier, cheval] = [ordinaire(), monture()];
        poserLEtat(cheval, COND.brise, 9, cat);
        mountUp(cavalier, cheval, [], cat);
        return [cavalier, cheval, adversaire(1, 5, 5)];
      },
    },
    lameContreLame: {
      combattants: () => {
        const gauche = { characteristics: { ...PROFIL, 'capacite-de-combat': 50, agilite: 10 } };
        const moi = ordinaire({ ...gauche, talents: [{ talentId: 'battement', times: 1 }, { talentId: 'desarmer', times: 1 }], skills: [] });
        const foe = adversaire(1, 4, 5, gauche);
        const renforts = [[5, 5], [4, 4], [4, 6], [5, 4]].map(([x, y], n) => pion(`renfort-${n}`, 'ennemis', x, y, EPEE_SEULE));
        for (const sien of renforts) engage(sien, foe);
        return auContact(moi, foe, ...renforts);
      },
    },
    escrimeurSansRapiere: { combattants: () => auContact(ordinaire({ talents: [{ talentId: 'feinte', times: 1 }], skills: [{ id: 'corps-a-corps', spec: 'escrime', characteristic: 'capacite-de-combat', advances: 60 }] }), adversaire(1, 4, 5)) },
    // Un porteur que sa frappe laisse à l'Avantage qui paie le hurlement.
    hurleur: { combattants: () => { const c = ordinaire({ traits: [{ id: 'hurlement-fantomatique', value: 40 }] }); poserLElan(c, 5); return auContact(c, adversaire(1, 4, 5, { characteristics: { ...PROFIL, 'capacite-de-combat': 5, agilite: 5 } })); } },
    meneur: { combattants: () => { const c = ordinaire(); poserLElan(c, 1); return auContact(c, adversaire(1, 4, 5), allie(3, 6)); } },
    devotDeKhaine: { combattants: () => auContact(ordinaire({ traits: [{ id: 'cri-de-guerre-de-khaine' }, { id: 'sang-verse-pour-khaine' }] }), adversaire(1, 4, 5), adversaire(2, 4, 4)) },
    volantSousLesTirs: { combattants: () => [ordinaire({ traits: [{ id: 'vol', value: 20 }] }), pion('adversaire-1', 'groupe', 28, 5, ['arc'])], scene: plaine(30) }, noyeAuContact: { combattants: () => [ordinaire(), blesse(allie(4, 6), 10, COND.inconscient), adversaire(1, 10, 9)], scene: { layers: plaine(12, (x) => (x === 4 ? 'eau' : 'herbe')).layers } },
    metamorphe: { combattants: () => auContact(ordinaire({ traits: [{ id: 'metamorphose', value: 40 }] }), adversaire(1, 4, 5)) },
    sousUnGesteOffert: { combattants: () => [ordinaire(), adversaire(1, 9, 5)], preparer: () => subirLeSort(banc, sortNomme('feux-follets')) }, sousUnGesteGratuit: { combattants: () => [ordinaire(), adversaire(1, 9, 5, REDOUTABLE)], preparer: () => subirLeSort(banc, sortNomme('malice-de-ranald'), 10) },
    // Un combat que seul un scénario ouvre : deux navires, un bélier.
    navireAuLarge: { combattants: () => duel((navire) => { banc.setState((s) => ({ facing: { ...s.facing, [navire.id]: 'E' } })); }) },
    navireABordee: { combattants: () => duel((navire) => { navire.pos = { x: 6, y: 3 }; banc.setState((s) => ({ facing: { ...s.facing, [navire.id]: 'E' } })); }) },
    navireChanteur: {
      combattants: () => duel((_, [chanteur]) => {
        chanteur.talents = [...chanteur.talents, ...collectionDuCatalogue('seaShanties', cat).map(({ id }) => ({ talentId: 'chanson-de-marin', spec: id, times: 1 }))];
        chanteur.skills = [...chanteur.skills ?? [], { id: 'divertissement', spec: 'chant', characteristic: 'sociabilite', advances: 40 }];
      }),
    },
    navireVide: {
      combattants: () => duel((navire, equipage) => {
        const [piece] = navire.postes!;
        const chef = garanti(equipage[equipage.length - 1], navire.id, 'chef de pièce');
        piece.crewIds = [chef.id];
        applyShipPostes(banc.getState().battle!.combatants, cat);
        unloadWeapon(chef, chef.weapons.find((w) => w.uid === piece.item.uid), piece);
      }),
    },
    belier: { combattants: () => siege() },
    belierSansEmploi: { combattants: () => siege((porte) => { porte.wounds = { ...porte.wounds, current: 0 }; porte.dead = true; banc.setState((s) => ({ battle: { ...s.battle!, victoryCondition: undefined } })); }) },
  };
}

/** La zone que pose à l'écart le lanceur d'un sort à Zone d'Effet (`lancer`). */
const DISQUE = { kind: 'disque', rayon: 1 } as const;

/** `caster` lance `sort` sur `cible`, réussi, ses fenêtres drainées. */
function lancer(banc: Banc, sort: SpellData, caster: Combatant, cible: Combatant): void {
  const centre = caster.pos && { ...caster.pos, y: caster.pos.y - 3 };
  const joue = { ...sort, ...(sort.duration?.kind === 'clock' && sort.duration.de ? { desDuSort: { duree: 1 } } : {}) };
  applyCast(banc.getState, banc.setState, PASSE, caster, [cible], joue, { cast: true, roll: 44, target: 60, sl: drFixe(2), isCritical: false, isFumble: false }, false, undefined, sort.target?.kind === 'area' && centre && caster.pos ? { pose: { centre, cases: casesDeLaZdE(DISQUE, caster.pos, centre, centre.z, banc.getState().scene), forme: DISQUE } } : {});
  draineCascade(banc.getState);
  donnerUnTourNeuf(banc, PORTEUR);
}

/** Un adversaire dont le Profil passe de loin celui du porteur. */
const REDOUTABLE: SurchargeDeCombattant = { characteristics: { ...PROFIL, endurance: 90, 'capacite-de-combat': 80, 'capacite-de-tir': 80 }, wounds: blessuresDeBase(40) };

/** Le porteur sous l'effet de `sort`, qu'il a lancé, les dés du combat à la face `de` ; ou sous celui de l'adversaire
 *  (`aSaVictime`). */
function subirLeSort(banc: Banc, sort: SpellData, de?: number, aSaVictime = false): void {
  const { catalogue: cat } = banc.getState();
  const { int } = battleRng();
  if (de) deDeCombat(de);
  const [moi, foe] = [enJeu(banc, PORTEUR), enJeu(banc, 'adversaire-1')];
  lancer(banc, sort, aSaVictime ? foe : moi, spellIsOffensive(sort, cat) && !aSaVictime ? foe : moi);
  battleRng().int = int;
  // L'adversaire remis des États du lancer, que le geste rejoue.
  for (const { id } of [...foe.conditions]) retirerLEtat(foe, id, 'tous', cat);
}

/** Un sort, un objet, un Trait ou un Talent qui offre un geste (`gesteOffert`). */
type SourceDeGeste = { id: string } & ({ sort: SpellData } | { objet: EntreeDuDataset<'trappings'> } | { porte: 'traits' | 'talents' });

const offreUnGeste = (noeud: unknown): boolean => valeursDuChamp(noeud, 'op').includes('gesteOffert');

/** Les sorts, les objets, les Traits et les Talents du catalogue qui offrent un geste. */
export const sourcesDeGeste = (cat: Catalogue): SourceDeGeste[] => [
  ...sortsDuCombat(cat).filter((s) => offreUnGeste(s.effects)).map((sort) => ({ id: sort.id, sort })),
  ...collectionDuCatalogue('trappings', cat).filter((o) => offreUnGeste(o.effects) || offreUnGeste(o.consumable)).map((objet) => ({ id: objet.id, objet })),
  ...(['traits', 'talents'] as const).flatMap((porte) => collectionDuCatalogue(porte, cat).filter((x) => offreUnGeste(x.passive)).map(({ id }) => ({ id, porte }))),
];

/** Celles des `sources` dont l'IA ne joue pas le geste au tour qui suit leur effet, l'objet employé ou son État déclencheur subi. */
export function gestesOffertsNonServis(banc: Banc, sources: readonly SourceDeGeste[]): NonServie[] {
  const cat = banc.getState().catalogue;
  const { situations: toutes, porteur, adversaire, allie } = situationsSous(cat);
  const cuirasse = (c: Combatant): Combatant => { c.items = [...c.items!, { ...garanti(itemFromTrappingById('plastron', idsDeTest, undefined, undefined, cat), 'plastron', 'armure'), equipped: true }]; recomputeLoadout(c, cat); return c; };
  const situations: Situation[] = [...Object.values(toutes).slice(0, 8), toutes.petitNomme, (e) => [porteur(e), adversaire(1, 9, 5, REDOUTABLE), allie(1, 7)]];
  /** Rien d'autre à faire : l'adversaire au-delà du vide. */
  const isole: Situation = (e) => { const c = cuirasse(porteur(e, { skills: [] })); poserLElan(c, 10); return [c, adversaire(1, 11, 5)]; };
  const poses = [{ situation: isole, mise: { scene: { layers: plaine(12, (x) => (x > 3 && x < 11 ? 'vide' : 'herbe')).layers } } }, ...situations.map((situation) => ({ situation, mise: {} }))];
  const parLeSort = (sort: SpellData): NonServie[] => {
    // Le geste que le sort offre à celui qu'il blesse se joue au tour de sa victime.
    const aSaVictime = spellIsOffensive(sort, cat) && spellOps(sort.effects, 'target').some((op) => op.op === 'gesteOffert');
    // Un tirage à une table se rejoue à sa plus haute face.
    const des = valeursDuChamp(sort.effects, 'op').includes('rollTable') ? [undefined, 10] : [undefined];
    return chercher(sort.id, `gestes/spells/${sort.id}`, poses.flatMap(({ situation, mise }) => des.map((de) => (cherche: string) =>
      releverLeTour(banc, situation(SANS_EXIGENCE), { ...mise, cherche, preparer: () => subirLeSort(banc, sort, de, aSaVictime) }))));
  };
  const parLObjet = (objet: EntreeDuDataset<'trappings'>): NonServie[] => chercher(objet.id, `gestes/trappings/${objet.id}`, poses.map(({ situation, mise }) => (cherche) => {
    const [moi, ...autres] = situation(SANS_EXIGENCE);
    moi.items = [...moi.items!, { ...garanti(itemFromTrappingById(objet.id, idsDeTest, undefined, undefined, cat), objet.id, 'objet'), uid: objet.id, equipped: true }];
    return releverLeTour(banc, [moi, ...autres], { ...mise, cherche, preparer: () => {
      const { int } = battleRng();
      const elan = elanDe(enJeu(banc, PORTEUR));
      deDeCombat(100);
      if (offreUnGeste(objet.consumable)) banc.actions.utiliserLObjet(objet.id);
      else for (const e of objet.effects ?? []) if (e.etat) runCombatFlow({ get: banc.getState, set: banc.setState, target: enJeu(banc, PORTEUR), caster: enJeu(banc, PORTEUR), label: objet.id }, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: e.etat } }] } });
      draineCascade(banc.getState);
      poserLElan(enJeu(banc, PORTEUR), elan);
      donnerUnTourNeuf(banc, PORTEUR);
      battleRng().int = int;
    } });
  }));
  const parCeQuIlPorte = (id: string, porte: 'traits' | 'talents'): NonServie[] => chercher(id, `gestes/${porte}/${id}`, poses.map(({ situation, mise }) => (cherche) => releverLeTour(banc,
    situation(SANS_EXIGENCE).map((c, i) => (i ? c : { ...c, ...(porte === 'traits' ? { traits: [...c.traits ?? [], { id }] } : { talents: [...c.talents, { talentId: id, times: 1 }] }) })), { ...mise, cherche })));
  return sources.flatMap((x) => ('sort' in x ? parLeSort(x.sort) : 'objet' in x ? parLObjet(x.objet) : parCeQuIlPorte(x.id, x.porte)));
}

/** Ceux des `gestes` de la barre que l'IA ne sert dans aucune situation (`situationsDesGestes`), tour joué. */
export function gestesNonServis(banc: Banc, gestes: readonly { id: string }[], scenarios: CombatsDeScenario): NonServie[] {
  let restants = gestes.map(({ id }): NonServie => ({ id, offerte: false }));
  for (const { combattants, ...mise } of Object.values(situationsDesGestes(banc, scenarios))) {
    if (!restants.length) break;
    const { servi, offert } = releverLeTour(banc, combattants(), mise);
    restants = restants.filter(({ id }) => !servi.has(`actions/${id}`)).map(({ id, offerte }) => ({ id, offerte: offerte || offert.has(`actions/${id}`) }));
  }
  return restants;
}

/** L'écart d'un relevé à son stock : ce que l'IA ne sert pas sans y figurer, ce qui y figure alors qu'elle le sert ou qu'il
 *  n'est plus au catalogue, et ce qu'il dit absent alors que le relevé l'a vu offert. `ACCORD` : aucun. */
export interface EcartAuStock { ignoresHorsDuStock: string[]; auStockMaisServis: string[]; absentsMaisOfferts: string[] }
export const ACCORD: EcartAuStock = { ignoresHorsDuStock: [], auStockMaisServis: [], absentsMaisOfferts: [] };

/** Les entrées `nonServis` de la `famille` que le stock du `coeur` ne porte pas. */
const nonServisHorsDuStock = (nonServis: readonly NonServie[], coeur: Coeur, famille: Famille): string[] =>
  nonServis.filter(({ id }) => horsDuStock(coeur)(famille, id)).map(({ id, offerte }) => `${id}${offerte ? '' : ' (jamais offert)'}`);

/** L'écart de `nonServis` au stock du `coeur`, dont `retenu` choisit les entrées que le relevé juge. */
export const ecartsAuStock = (nonServis: readonly NonServie[], coeur: Coeur, famille: Famille, retenu: (id: string) => boolean = () => true): EcartAuStock => ({
  ignoresHorsDuStock: nonServisHorsDuStock(nonServis, coeur, famille),
  auStockMaisServis: Object.keys(STOCK[coeur][famille]).filter((id) => retenu(id) && !nonServis.some((x) => x.id === id)),
  absentsMaisOfferts: nonServis.flatMap(({ id, offerte }) => { const raison = STOCK[coeur][famille][id]; return offerte && raison && RAISONS_D_ABSENCE.includes(raison) ? [`${id} (${raison})`] : []; }),
});

/** Le stock du `coeur` ne porte-t-il pas l'entrée `id` de la `famille` ? */
const horsDuStock = (coeur: Coeur) => (famille: Famille, id: string): boolean => !(id in STOCK[coeur][famille]);

/** L'entrée `id` de la `famille` est-elle au stock des deux cœurs pour un même motif, que les nombres du cœur ne décident pas : son
 *  relevé en 4e vaut-il pour la 5e ? */
export const jugeeEn4e = (coeur: Coeur, famille: Famille, id: string): boolean => {
  const motif = STOCK['4e'][famille][id];
  return coeur === '5e' && motif !== undefined && motif !== 'aSesDepens' && motif === STOCK['5e'][famille][id];
};
