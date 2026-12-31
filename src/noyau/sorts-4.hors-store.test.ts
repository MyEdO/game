/**
 * LES SORTS DU LIVRE DE BASE, joués au cœur 4 et au cœur 5 : chacun fait ce que son livre annonce. LDB 47 ; LDB 48 ; CRB 070 ;
 * CRB 071
 */
import { describe, expect, it } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { commitPlacedZone } from './combat/lancement';
import { castTargetBlock } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { applyAttackResult } from './combat/toucheDuCoup';
import { etatDeTourNeuf } from './combat/tour';
import { magieDuLieu } from './magieDuLieu';
import { decorVise } from './monde/decorVise';
import { isWalkable, leFeuBrule, type Scene, type SceneEntity } from './monde/scene';
import { combatantLights } from './monde/vision';
import { purgeClockEffects } from './entretien/horloge';
import { casesContiennent, discTiles } from './monde/zones';
import { aiDriven } from './netOwnership';
import { auCombat, incanter, valider } from './optionsDeSurincantation.testkit';
import { payeurDeLaRelance } from './relanceImposee';
import { chanceDisponible } from './reserveCommune';
import { sceneLightSources } from './visionState';
import { resolveMelee } from '../engine/toucheResolue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { desDe } from '../engine/dice.testkit';
import { dissipateSpell } from '../engine/dispel';
import { detourneDe } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { castBlockedBy } from '../engine/canauxDeMagie';
import { lignesDuTestDeMagie } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { applyOps } from '../engine/ops';
import { incomingTestLines } from '../engine/ops/passifs';
import { vivresAssuresParmi } from '../engine/provisions';
import { campOf } from '../engine/relations';
import { possesses } from '../engine/skills';
import { drFixe } from '../engine/tests.testkit';
import { incomingDamageNullified } from '../engine/mitigation';
import { immuneToSpellDomain } from '../engine/traits/dispatch';
import { CHAR_KEYS, sommeDesModificateursDR, type Combatant, type ItemInstance } from '../engine/types';
import { texteAuJournal } from '../hote/journal';
import { tableTotale } from '../lib/tableTotale';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

type Coeur = '4e' | '5e';
const COEURS: Coeur[] = ['4e', '5e'];
const FM = 40;
const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { 'force-mentale': FM, intelligence: 40, endurance: 30, initiative: 40 }, ...plus,
} as Partial<Combatant>);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'groupe', 5, plus);
const prop = (id: string, props: string, x: number, y = 5): SceneEntity => ({ id, kind: 'prop', decor: { id: props }, pos: { x, y } }) as SceneEntity;
const objet = (id: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id });

function ouvrir(coeur: Coeur, tous: Combatant[], scene: Partial<Scene> = {}, enCombat = true): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  for (const c of tous) if (c.items?.length) recomputeLoadout(c, catalogue);
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1, ...scene }, gameTime: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe'),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return banc;
}
const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
const cat = (b: Banc) => b.getState().catalogue;
interface Lancer { sur?: string[]; decor?: string; choix?: string; centre?: { x: number; y: number }; rayon?: number; dr?: number; option?: number; objet?: string; cap?: string; lieu?: string }
/** `mage` lance `id`, réussi à `dr` DR, et joue ses étapes. */
function lancer(b: Banc, id: string, { sur = ['mage'], decor, choix, centre, rayon = 2, dr = 0, option, objet: uid, cap, lieu }: Lancer = {}): void {
  const auteur = lu(b, 'mage');
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: choix, directionDePoussee: cap } as Parameters<typeof effectiveSpellOf>[0], auteur, cat(b))!;
  const cibles = decor ? [decorVise(b.getState().scene, decor, cat(b))!] : sur.map((x) => lu(b, x));
  applyCast(b.getState, b.setState, PASSE, auteur, cibles, spell, jet(dr), false, undefined, {
    ...(option ? { drDOption: option } : {}),
    ...(uid ? { objetsVises: { [cibles[0].id]: uid } } : {}),
    ...(centre ? { pose: { centre, cases: discTiles(centre, rayon), forme: { kind: 'disque', rayon } } } : {}),
  });
  draineCascade(b.getState, 200, undefined, (e) => [choix, lieu].find((c) => e.options?.some((o) => o.key === c)));
}
const dites = (b: Banc): string => {
  const s = b.getState();
  return [...s.journal, ...(s.battle?.log ?? []).map((e) => e.entree)].flatMap((e) => texteAuJournal(e, s) ?? []).join('\n');
};
const finDuRound = (b: Banc): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(b.getState, b.setState);
  draineCascade(b.getState, 40, undefined, (e) => (e.kind === 'sortProlongeChoix' ? 'non' : undefined));
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
};
/** Le geste que `id` offre au mage, son Test au dé 1. */
function jouerLeGeste(b: Banc, id: string): void {
  donnerUnTourNeuf(b, 'mage');
  b.getState().jouerLeGesteOffert('mage', `spells/${id}`);
  draineCascade(b.getState, 20, (e) => (e.target != null ? 1 : undefined));
}
const TEST_DE = (c: Combatant, quoi: string, b: Banc, milieu?: 'rural' | 'urbain') => incomingTestLines(c, { skill: { id: quoi } }, milieu as never, cat(b));

describe('la Magie mineure', () => {
  it.each(COEURS)('Alerte dit le danger de l’objet visé, sans l’identifier (%s)', (c) => {
    const b = ouvrir(c, [mage({ items: [objet('dague'), { ...objet('hallebarde'), identified: false }] }), pion('e', 'ennemis', 20)]);
    lancer(b, 'alerte', { objet: 'dague' });
    expect(dites(b)).toContain('ni poison ni piège');
    lancer(b, 'alerte', { objet: 'hallebarde' });
    expect(lu(b, 'mage').items!.map((i) => i.identified)).toEqual([undefined, false]);
  });

  it('Amitié animale lie une bête plus petite que soi, et elle seule', () => {
    const BESTIAL = { id: 'bestial' }, bete = (id: string, x: number, size: string, ...traits: object[]) => pion(id, 'ennemis', x, { size, traits } as never);
    const b = ouvrir('4e', [mage(), bete('petite', 6, 'petite', BESTIAL), bete('grande', 7, 'grande', BESTIAL), bete('gobelin', 8, 'petite')]);
    for (const x of ['petite', 'grande', 'gobelin']) lancer(b, 'amitie-animale', { sur: [x] });
    expect(['petite', 'grande', 'gobelin'].map((x) => campOf(lu(b, x)))).toEqual(['groupe', 'ennemis', 'ennemis']);
    expect(aiDriven(b.getState(), lu(b, 'petite'))).toBe(true);
  });

  it.each(COEURS)('Coup de vent souffle la petite flamme visée, pas un grand feu ni sa voisine (%s)', (c) => {
    const b = ouvrir(c, [mage()], { entities: [prop('brasero', 'brasero', 7), prop('voisin', 'brasero', 8), { ...prop('camp', 'feu-camp', 9), light: { radiusM: 20 } }] });
    const brulent = () => ['brasero', 'voisin', 'camp'].map((id) => leFeuBrule(b.getState().scene!, id));
    for (const d of ['brasero', 'camp']) lancer(b, 'coup-de-vent', { decor: d });
    expect(brulent()).toEqual([false, true, true]);
    const spell = effectiveSpellOf({ spellId: 'coup-de-vent' } as never, lu(b, 'mage'), cat(b))!;
    expect(castTargetBlock(b.getState, lu(b, 'mage'), spell as never, lu(b, 'mage'))?.refus.motif).toBe('sansObjetVise');
  });

  it.each(COEURS)('Coup de vent souffle la bougie que tient celui qu’il vise, et elle seule ; un heaume de mineur reste porté, éteint une minute (%s)', (c) => {
    const HEAUME = () => ({ ...objet('heaume-de-mineur'), equipped: true });
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 7, { items: [HEAUME()] } as never), pion('f', 'ennemis', 8, { items: [HEAUME()] } as never), pion('nu', 'ennemis', 9)], { entities: [] });
    const luit = (id: string) => combatantLights(lu(b, id), 1, cat(b)).length > 0;
    const vises = (id: string) => castTargetBlock(b.getState, lu(b, 'mage'), effectiveSpellOf({ spellId: 'coup-de-vent' } as never, lu(b, 'mage'), cat(b)) as never, lu(b, id))?.refus.motif;
    expect([luit('e'), luit('f'), vises('e'), vises('nu')]).toEqual([true, true, undefined, 'sansObjetVise']);
    lancer(b, 'coup-de-vent', { sur: ['e'] });
    expect([luit('e'), luit('f'), lu(b, 'e').items!.map((i) => [i.equipped, i.etat?.id])]).toEqual([false, true, [[true, 'eteint']]]);
    b.setState({ gameTime: b.getState().gameTime + 1 });
    purgeClockEffects(b.getState, b.setState, 1);
    expect(luit('e')).toBe(true);
  });

  it.each(COEURS)('Orbe de Hysh n’aveugle pas l’objet qu’il vise (%s)', (c) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 9)], { entities: [prop('caisse', 'caisse', 7)] });
    lancer(b, 'orbe-de-hysh', { decor: 'caisse' });
    const pose = [...b.getState().journal, ...b.getState().battle!.log.map((e) => e.entree)].filter((e) => JSON.stringify(e).includes('"aveugle"') && !JSON.stringify(e).includes('sansObjet'));
    expect(pose).toEqual([]);
    const caisse = decorVise(b.getState().scene, 'caisse', cat(b))!, aveugler = (x: Combatant) => { applyOps(x, [{ op: 'condition', id: { id: 'aveugle' } }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat(b) }); return hasCondition(x, 'aveugle'); };
    expect([aveugler(caisse), aveugler(lu(b, 'e'))]).toEqual([false, true]);
  });

  it.each(COEURS)('Créer un petit animal amène celui que le lanceur choisit, et rien sans animal des environs (%s)', (c) => {
    const b = ouvrir(c, [mage()], { milieux: ['prairie'] } as never);
    lancer(b, 'creer-un-petit-animal', { choix: 'aucun' });
    expect(b.getState().battle!.combatants).toHaveLength(1);
    lancer(b, 'creer-un-petit-animal', { choix: 'lapin' });
    const [, ...venus] = b.getState().battle!.combatants;
    expect(venus.map((x) => [x.creatureId, campOf(x)])).toEqual([['lapin', 'neutre']]);
  });

  it.each([['lampes', 20], ['torches', 10]] as const)('Feux follets : des %s éclairent à %i mètres et suivent un Test de Focalisation', (choix, rayon) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 20)], { ambiance: 'exterieur' });
    const zone = () => b.getState().battle!.zones![0];
    lancer(b, 'feux-follets', { choix, centre: { x: 10, y: 5 }, rayon: 1 });
    while (b.getState().pendingZoneADeplacer) commitPlacedZone(b.getState, b.setState, { x: 10, y: 5 });
    expect(sceneLightSources(b.getState()).map((l) => l.radiusTiles)).toContain(rayon);
    jouerLeGeste(b, 'feux-follets');
    commitPlacedZone(b.getState, b.setState, { x: 14, y: 5 });
    expect([10, 14].map((x) => casesContiennent(zone().tiles, { x, y: 5 }, b.getState().scene, cat(b)))).toEqual([false, true]);
  });

  it.each(COEURS)('Flamme magique éclaire, et allume ce que le lanceur touche (%s)', (c) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 20)], { entities: [prop('contact', 'brasero', 6), prop('loin', 'brasero', 9)] });
    for (const d of ['contact', 'loin']) lancer(b, 'coup-de-vent', { decor: d });
    lancer(b, 'flamme-magique');
    expect(lu(b, 'mage').activeEffects!.flatMap((e) => (e.light ? [[e.light.radiusM, e.light.feu]] : []))).toEqual([[c === '5e' ? 2 : 10, true]]);
    jouerLeGeste(b, 'flamme-magique');
    expect(['contact', 'loin'].map((id) => leFeuBrule(b.getState().scene!, id))).toEqual([true, false]);
  });

  it.each([['4e', [-30], []], ['5e', [], [-3]]] as const)('Pas léger gêne le Pistage en milieu rural (%s)', (c, cible, dr) => {
    const b = ouvrir(c, [mage()]);
    lancer(b, 'pas-leger');
    const lignes = (quoi: string, milieu: 'rural' | 'urbain') => { const l = TEST_DE(lu(b, 'mage'), quoi, b, milieu); return [l.surLaCible.map((x) => x.value), l.surLeDR.map((x) => x.dr)]; };
    expect([lignes('pistage', 'rural'), lignes('pistage', 'urbain'), lignes('perception', 'rural')]).toEqual([[cible, dr], [[], []], [[], []]]);
  });

  it.each(COEURS)('Putréfaction pourrit un objet organique léger, ou use le cuir à la Localisation que choisit le lanceur (%s)', (c) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 6, { items: [{ ...objet('veste-de-cuir'), equipped: true }, objet('ration')] })]);
    const cuir = () => { const { brasG, brasD, corps } = lu(b, 'e').armour; return { brasG, brasD, corps }; };
    const avant = cuir();
    lancer(b, 'putrefaction', { sur: ['e'], choix: 'objet', objet: 'ration' });
    expect([lu(b, 'e').items!.find((i) => i.uid === 'ration')?.destroyed, cuir()]).toEqual([true, avant]);
    lancer(b, 'putrefaction', { sur: ['e'], choix: 'cuir', lieu: 'brasD' });
    expect(cuir()).toEqual({ ...avant, brasD: avant.brasD - 1 });
  });

  it.each(COEURS)('Repères dit où est le nord ; Source assure l’eau du jour, pas les vivres (%s)', (c) => {
    const b = ouvrir(c, [mage()], {}, false);
    lancer(b, 'reperes');
    expect(dites(b)).toMatch(/nord/i);
    lancer(b, 'source');
    const eau = () => lu(b, 'mage').activeEffects!.flatMap((e) => e.eauAssuree ?? []);
    expect([eau(), vivresAssuresParmi(b.getState().party)]).toEqual([[true], false]);
    b.getState().avancerLHorloge(24 * 60);
    expect(eau()).toEqual([]);
  });

  it.each(COEURS)('Tendre l’oreille livre ce que la cible médite (%s)', (c) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 12)]);
    lancer(b, 'tendre-l-oreille', { sur: ['e'] });
    expect(dites(b)).toContain('e veut votre perte');
  });
});

describe('la Magie des Arcanes', () => {
  it('Bouclier magique donne son DR à la seule dissipation, le temps du Sort', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 12)]);
    const dr = (kind: 'dissipation' | 'incantation') => sommeDesModificateursDR(lignesDuTestDeMagie(lu(b, 'mage'), kind, 'porteur', { spell: effectiveSpellOf({ spellId: 'carreau' } as never, undefined, cat(b)), env: magieDuLieu(b.getState(), lu(b, 'mage')) } as never, cat(b)));
    lancer(b, 'bouclier-magique');
    expect([dr('dissipation'), dr('incantation')]).toEqual([4, 0]);
    for (let i = 0; i < 4; i++) finDuRound(b);
    expect(dr('dissipation')).toBe(0);
  });

  it.each(COEURS)('Déplacement d’objet mène un décor au cap choisi, et pas un personnage (%s)', (c) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 20)], { entities: [prop('caisse', 'caisse', 8, 3)] });
    lancer(b, 'deplacement-d-objet', { decor: 'caisse', cap: 'E', dr: 2 });
    expect(b.getState().scene!.entities[0].pos).toMatchObject({ x: 12, y: 3 });
    lancer(b, 'deplacement-d-objet', { decor: 'caisse', cap: 'E', dr: 2, option: 2 });
    expect(b.getState().scene!.entities[0].pos).toMatchObject({ x: 20, y: 3 });
    const spell = effectiveSpellOf({ spellId: 'deplacement-d-objet' } as never, lu(b, 'mage'), cat(b))!;
    expect(castTargetBlock(b.getState, lu(b, 'mage'), spell as never, lu(b, 'e'))?.refus.motif).toBe('sansObjetVise');
  });

  it.each([[5, 12], [90, 8]] as const)('Déplacement d’objet : l’adversaire au contact de l’objet le retient d’un Test opposé ; à %i en Force, il finit en %i (LDB 47 l.398)', (force, x) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8, { pos: { x: 8, y: 4 }, characteristics: { force } } as never), pion('loin', 'ennemis', 25)], { entities: [prop('caisse', 'caisse', 8, 3)] });
    lesDesA(50, 50, () => lancer(b, 'deplacement-d-objet', { decor: 'caisse', cap: 'E', dr: 2 }));
    expect(b.getState().scene!.entities[0].pos).toMatchObject({ x, y: 3 });
  });

  it('Pont jette un sol sur l’eau, puis l’eau revient', () => {
    const vide = emptyScene('scene-test', 30, 11);
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 25)], { layers: [{ ...vide.layers[0], tiles: vide.layers[0].tiles.map((t, i) => (i % 30 === 12 ? 'eau' : t)) }] });
    const passe = () => isWalkable(b.getState().scene!, 12, 5, 0, undefined, cat(b));
    expect(passe()).toBe(false);
    lancer(b, 'pont', { centre: { x: 12, y: 5 } });
    expect(passe()).toBe(true);
    for (let i = 0; i < 4; i++) finDuRound(b);
    expect(passe()).toBe(false);
  });

  it.each([['oui', true, true], ['non', false, false]] as const)('Corrosive Blood, « %s » : le Trait, ou le sang purgé', (choix, trait, malade) => {
    const b = ouvrir('5e', [mage({ diseases: [{ id: 'infection-du-sang', label: 'Infection du sang', symptoms: [] }] } as never)], {}, false);
    lancer(b, 'sang-corrosif', { choix });
    const m = lu(b, 'mage');
    expect([!!m.traits?.some((t) => t.id === 'sang-corrosif'), !!m.diseases?.length]).toEqual([trait, malade]);
  });
});

describe('les Domaines', () => {
  it.each(COEURS)('Incarnation de Wyssan interdit toute Langue et tout Savoir, le temps du Sort (%s)', (c) => {
    const skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }, { id: 'savoir', spec: 'histoire', characteristic: 'intelligence', advances: 20 }, { id: 'escalade', characteristic: 'force', advances: 5 }];
    const b = ouvrir(c, [mage({ skills } as never), pion('e', 'ennemis', 25)]);
    const permis = () => [['langue', 'magick'], ['savoir', 'histoire'], ['escalade']].map(([id, spec]) => possesses(lu(b, 'mage'), { id, ...(spec ? { spec } : {}) }, cat(b)));
    expect(permis()).toEqual([true, true, true]);
    lancer(b, 'incarnation-de-wyssan');
    expect([permis(), castBlockedBy(lu(b, 'mage'), 'langue', cat(b)) !== null]).toEqual([[false, false, true], true]);
    for (let i = 0; i < 4; i++) finDuRound(b);
    expect(permis()).toEqual([true, true, true]);
  });

  it('La lance d’Ambre traverse tant qu’elle blesse, un Dégât de moins à chaque cible', () => {
    const cible = (id: string, x: number, endurance = 30) => ({ id, x, plus: { characteristics: { endurance }, wounds: blessuresDeBase(200) } as Partial<Combatant> });
    const combat = auCombat(cible('c', 4), cible('d', 5), cible('roc', 6, 990), cible('derriere', 7));
    incanter(combat, 'la-lance-d-ambre', 'c');
    valider(combat.banc);
    const perdues = (id: string) => 200 - combat.qui(id).wounds.current;
    expect(perdues('c') - perdues('d')).toBe(1);
    expect(['roc', 'derriere'].map(perdues)).toEqual([0, 0]);
    expect(['c', 'd', 'roc'].map((id) => stacks(combat.qui(id), 'hemorragique'))).toEqual([1, 1, 0]);
  });

  it('Maître de la bête : elle suit le lanceur, puis ne l’attaque plus', () => {
    const b = ouvrir('4e', [mage(), pion('ami', 'groupe', 4), pion('loup', 'ennemis', 6, { traits: [{ id: 'bestial' }] } as never), pion('e', 'ennemis', 7)]);
    for (const x of ['loup', 'e']) lancer(b, 'maitre-de-la-bete', { sur: [x] });
    const attaquerait = () => ['mage', 'ami'].map((x) => !detourneDe(lu(b, 'loup'), lu(b, x), b.getState().battle!.combatants, cat(b)));
    expect([campOf(lu(b, 'loup')), aiDriven(b.getState(), lu(b, 'loup')), campOf(lu(b, 'e'))]).toEqual(['groupe', false, 'ennemis']);
    for (const { porteur, echus } of dissipateSpell(b.getState().battle!.combatants, 'maitre-de-la-bete', 'mage', [], cat(b))) jouerLesFinsDEffet(b.getState, b.setState, porteur, echus, true);
    expect([campOf(lu(b, 'loup')), attaquerait()]).toEqual(['ennemis', [false, true]]);
  });

  it('Vol du Destin aveugle tous ceux qu’il couvre, blesse qui n’est pas de la Bête, et change de proie', () => {
    const b = ouvrir('4e', [mage({ skills: [{ id: 'emprise-sur-les-animaux', characteristic: 'force-mentale', advances: 20 }] } as never), pion('proie', 'ennemis', 12), pion('druide', 'ennemis', 13, { talents: [{ talentId: 'magie-des-arcanes', spec: 'bete', times: 1 }] } as never), pion('loin', 'ennemis', 20)]);
    lancer(b, 'vol-du-destin', { centre: { x: 12, y: 5 } });
    finDuRound(b);
    const lus = () => ['proie', 'druide', 'loin'].map((id) => [60 - lu(b, id).wounds.current > 0, hasCondition(lu(b, id), 'aveugle', cat(b))]);
    expect(lus()).toEqual([[true, true], [false, true], [false, false]]);
    finDuRound(b);
    expect(stacks(lu(b, 'druide'), 'aveugle', cat(b))).toBeLessThanOrEqual(1);
    jouerLeGeste(b, 'vol-du-destin');
    commitPlacedZone(b.getState, b.setState, { x: 20, y: 5 });
    const avant = lu(b, 'proie').wounds.current;
    finDuRound(b);
    expect([lu(b, 'proie').wounds.current, lu(b, 'loin').wounds.current < 60]).toEqual([avant, true]);
  });

  it('Ironie du Destin met les Points de Chance en commun, le temps du Sort', () => {
    const b = ouvrir('4e', [mage({ fortune: 1 }), pion('ami', 'groupe', 6, { fortune: 3 }), pion('tiers', 'groupe', 20, { fortune: 2 })]);
    const chances = () => ['mage', 'ami', 'tiers'].map((id) => chanceDisponible(lu(b, id), b.getState().battle!.combatants));
    expect(chances()).toEqual([1, 3, 2]);
    lancer(b, 'ironie-du-destin', { sur: ['mage', 'ami'] });
    expect(chances()).toEqual([4, 4, 2]);
  });

  it('Maudit : le lanceur paie la relance des Tests de sa cible, tant qu’il a de la Chance', () => {
    const b = ouvrir('4e', [mage({ fortune: 1 }), pion('e', 'ennemis', 8), pion('f', 'ennemis', 9)]);
    lancer(b, 'maudit', { sur: ['e'] });
    const payeurs = () => ['e', 'f'].map((id) => payeurDeLaRelance(b.getState(), id)?.id ?? null);
    expect(payeurs()).toEqual(['mage', null]);
    lu(b, 'mage').fortune = 0;
    expect(payeurs()).toEqual([null, null]);
  });

  it.each([['4e', 'inconscient'], ['5e', 'sonne']] as const)('Cautériser marque à vie qui échoue au pire, jamais un Mage du Feu (%s)', (c, etat) => {
    const MARQUE = 'cicatrice-spectaculaire', FAIBLE = { characteristics: { 'force-mentale': 20, endurance: 20 } } as Partial<Combatant>;
    const b = ouvrir(c, [mage(), pion('a', 'groupe', 6, FAIBLE), pion('feu', 'groupe', 4, { ...FAIBLE, talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] } as never)]);
    for (const x of ['a', 'feu']) {
      const auteur = lu(b, 'mage');
      applyCast(b.getState, b.setState, PASSE, auteur, [lu(b, x)], effectiveSpellOf({ spellId: 'cauteriser' } as never, auteur, cat(b))!, jet(0), false, undefined, {});
      draineCascade(b.getState, 20, (e) => (e.target != null ? 99 : undefined));
    }
    expect(['a', 'feu'].map((x) => [hasCondition(lu(b, x), etat, cat(b)), !!lu(b, x).traumas?.some((t) => t.traumaId === MARQUE)])).toEqual([[true, true], [false, false]]);
  });

  it.each(COEURS.flatMap((c) => ([
    ['66, Maladresse', 66, 5, false, [1, 0]],
    ['65, simple échec', 65, 5, false, [0, 0]],
    ['66, Maladresse d’un Mage du Feu', 66, 5, true, [0, 0]],
    ['11, qui touche', 11, 98, false, [0, 1]],
  ] as const).map((cas) => [c, ...cas] as const)))('L’Épée ardente de Rhuin embrase qui elle touche, et son porteur qui la manie avec Maladresse (%s, %s)', (c, _, attaque, defense, duFeu, attendu) => {
    const quarante = tableTotale(CHAR_KEYS, () => 40);
    const b = ouvrir(c, [
      mage({ characteristics: quarante, items: [{ ...objet('epee'), equipped: true }], ...(duFeu ? { talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] } : {}) } as never),
      pion('e', 'ennemis', 6, { characteristics: quarante, weapons: [{ uid: 'baton', label: 'Bâton', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] }] } as never), pion('loin', 'ennemis', 29),
    ]);
    lancer(b, 'l-epee-ardente-de-rhuin');
    const ardente = lu(b, 'mage').weapons.find((w) => w.onHitEffects?.length)!;
    imposerLesD100(attaque, defense);
    const coup = resolveMelee(lu(b, 'mage'), lu(b, 'e'), ardente, desDe(battleRng()), {}, cat(b));
    expect([coup.attackerDetail?.roll, coup.defenderDetail?.roll], 'prémisse : les dés imposés').toEqual([attaque, defense]);
    applyAttackResult(b.getState, b.setState, lu(b, 'mage'), lu(b, 'e'), ardente, coup, { suite: { passe: PASSE } });
    draineCascade(b.getState, 20);
    expect(['mage', 'e'].map((id) => stacks(lu(b, id), 'en-flammes', cat(b)))).toEqual(attendu);
  });

  it('L’Égide d’Aqshy immunise au feu ordinaire et à l’État En flammes, pas aux Sorts du Feu', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8)]);
    lancer(b, 'l-egide-d-aqshy');
    for (const id of ['mage', 'e']) applyOps(lu(b, id), [{ op: 'condition', id: { id: 'en-flammes' } }] as never, { idNeuf: idsDeTest, auteurId: null, catalogue: cat(b) } as never);
    expect(['mage', 'e'].map((id) => { const c = lu(b, id); return [hasCondition(c, 'en-flammes', cat(b)), incomingDamageNullified(c, { types: ['feu'], magique: false, provenance: 'autre' }, cat(b)), immuneToSpellDomain(c.traits, 'feu', cat(b))]; })).toEqual([[false, true, false], [true, false, false]]);
  });

  it('Purification embrase la zone, décor compris, et rien au-delà', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 12)], { entities: [prop('dedans', 'brasero', 11), prop('dehors', 'brasero', 18)] });
    for (const d of ['dedans', 'dehors']) lancer(b, 'coup-de-vent', { decor: d });
    lancer(b, 'purification', { sur: ['e'], centre: { x: 12, y: 5 }, dr: 3 });
    const DU_DOMAINE = 1;
    expect([stacks(lu(b, 'e'), 'en-flammes', cat(b)), ...['dedans', 'dehors'].map((id) => leFeuBrule(b.getState().scene!, id))]).toEqual([3 + DU_DOMAINE, true, false]);
  });
});
