/** Les Particularités dont l'effet dure tant que l'objet sert, sur la donnée du livre et sur une Qualité de fixture qui n'en
 *  a que la donnée. ADE II 21 l.160-181 ; MyEdO/game#738 */
import { afterEach, describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { setCadence } from '../engine/cadence';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { deDeLaPartie, deSelonLaPlage } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { feedFromMeal, joursDeVivres, mangerUnePortion, rationCount } from '../engine/provisions';
import { CHAR_KEYS, montantDe, type Combatant, type Difficulty, type ItemInstance } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, poserBattleRng, seedBattleRng } from './battleRng';
import { fireWakeTriggers } from './clockHooks';
import { runCombatFlow } from './combat/triggeredTest';
import { applySurprise } from './combat/protection';
import { attackEnv, defenseEnv } from './combat/environnement';
import { castNearCorruption } from './combat/contagionsDeFin';
import { etatDeTourNeuf } from './combat/tour';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie } from './index';
import { rollLine } from './ligneDeJet';
import { flowFromEffects } from './monde/flow';
import { type SceneEntity } from './monde/scene';
import { groupesDesPresents } from './personneChoisie';
import { runDailyUpkeep } from './upkeep';
import { corruptionsDues } from './corruptionDue.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

const DU_LIVRE = ['runes-naines', 'nature-solitaire', 'phare-des-vents', 'faim-anormale', 'poussiere-de-malepierre', 'morceau-de-malepierre'] as const;
const fixtures = (BIBLIOTHEQUE['qualities.json'] as { id: string }[])
  .filter((q) => (DU_LIVRE as readonly string[]).includes(q.id)).map((q) => ({ ...q, id: `${q.id}-fx`, label: `${q.id}-fx` }));
const catalogueDuCoeur = (coeur: '4e' | '5e'): Catalogue => catalogueAvec({ 'qualities.json': fixtures } as never, { regles: {}, coeur });
const CAT_4E = catalogueDuCoeur('4e');
const CAT_5E = catalogueDuCoeur('5e');
/** L'entrée du livre et sa jumelle de fixture. */
const jumelles = (id: (typeof DU_LIVRE)[number]): string[] => [id, `${id}-fx`];

const CARACTERISTIQUES = tableTotale(CHAR_KEYS, () => 40);
const epee = (uid: string, ...qualites: string[]) => ({
  uid, label: uid, kind: 'melee', qualities: qualites.map((id) => ({ id })), enc: 1, damage: { plusBF: true, flat: 0 }, hands: 1, subType: 'base',
}) as unknown as ItemInstance;
const rations = (n: number): ItemInstance[] => Array.from({ length: n }, (_, i) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid: `r${i}` }));
/** Le héros `h` qui porte `objets`, le premier en main. */
function heros(cat: Catalogue, objets: ItemInstance[], over: Partial<Combatant> = {}): Combatant {
  const c = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe', pos: { x: 1, y: 1 }, characteristics: CARACTERISTIQUES, items: objets,
    loadouts: [{ id: 'main', main: objets[0]?.uid }] as Combatant['loadouts'], activeLoadoutId: 'main', ...over });
  recomputeLoadout(c, cat);
  return c;
}
const autre = (id: string, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x: 2, y: 1 }, groups: ['humain'], characteristics: CARACTERISTIQUES, ...over });

const rngAvant = battleRng();
afterEach(() => { poserBattleRng(rngAvant); setCadence('manuel'); });

function auCombat(cat: Catalogue, combattants: Combatant[]): Banc {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const order = combattants.map((c) => c.id);
  banc.setState({ mode: 'battle', party: combattants.filter((c) => c.camp === 'groupe'), pendingLogQueue: [], scene: emptyScene('s', 9, 3, cat),
    battle: { combatants: combattants, order, baseOrder: order, turn: 0, round: 1, log: [], zones: [], over: null, ...etatDeTourNeuf() } as never });
  return banc;
}
const lu = (banc: Banc, id = 'h'): Combatant => (banc.getState().battle?.combatants ?? banc.getState().party).find((c) => c.id === id)!;

describe.each(jumelles('runes-naines'))('%s : la Discrétion un cran plus dure (ADE II 21 l.160)', (qualite) => {
  const ligne = (cat: Catalogue, difficulty: Difficulty, competence: string, objets: ItemInstance[]) =>
    rollLine({ actor: heros(cat, objets), test: { skill: { id: competence } }, difficulty }, cat);
  const sac = (...qualites: string[]) => [epee('nue'), epee('gravee', ...qualites)];
  const lignesDe = (l: ReturnType<typeof ligne>) => [...(l.mods ?? []), ...(l.modsDR ?? [])].filter((m) => m.ref?.id === qualite).map(montantDe);

  it('au 4e cœur, la cible est celle de l’échelon suivant, sur une ligne au nom de la Qualité', () => {
    const [avec, durci, sans] = [ligne(CAT_4E, 'intermediaire', 'discretion', sac(qualite)), ligne(CAT_4E, 'complexe', 'discretion', sac()), ligne(CAT_4E, 'intermediaire', 'discretion', sac())];
    expect(avec.target).toBe(durci.target);
    expect(avec.target).toBeLessThan(sans.target!);
    expect(lignesDe(avec)).toEqual([avec.target! - sans.target!]);
  });
  it('au cœur 5e, l’écart se compte au DR', () => {
    const [avec, sans] = [ligne(CAT_5E, 'intermediaire', 'discretion', sac(qualite)), ligne(CAT_5E, 'intermediaire', 'discretion', sac())];
    expect(avec.target).toBe(sans.target);
    expect((avec.modsDR ?? []).filter((m) => m.ref?.id === qualite)).toMatchObject([{ dr: -1 }]);
  });
  it('un autre Test n’en souffre pas, ni un échelon déjà au plus dur', () => {
    expect(lignesDe(ligne(CAT_4E, 'intermediaire', 'escalade', sac(qualite)))).toEqual([]);
    expect(lignesDe(ligne(CAT_4E, 'impossible', 'discretion', sac(qualite)))).toEqual([]);
  });
  it('deux objets gravés n’en ajoutent qu’un', () => {
    const deux = ligne(CAT_4E, 'intermediaire', 'discretion', [...sac(qualite), epee('seconde', qualite)]);
    expect([deux.target, lignesDe(deux).length]).toEqual([ligne(CAT_4E, 'complexe', 'discretion', sac()).target, 1]);
  });
});

describe('un cran de Difficulté compte aussi au Test qu’un effet jette d’office (ADE II 21 l.160)', () => {
  const flow = { kind: 'test', test: { skill: { id: 'discretion' }, difficulty: 'intermediaire', label: 'Se glisser' },
    reussite: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'a-terre' } }] } }, echec: { kind: 'sequence', etapes: [] } };
  const cat = catalogueAvec({ 'qualities.json': [...fixtures, { ...fixtures[0], id: 'glissante-fx', passive: undefined, effects: [{ trigger: 'onWake', on: 'soi', flow }] }] } as never, { regles: {}, coeur: '4e' });
  /** Le plus haut d100 qui réussit la Discrétion du porteur, jetée par `jeter`. */
  const seuil = (jeter: (banc: Banc) => void, ...qualites: string[]) => {
    const reussit = (d100: number) => {
      const banc = auCombat(cat, [heros(cat, [epee('nue'), epee('sac', 'glissante-fx', ...qualites)], { id: 'e', camp: 'ennemis' })]);
      poserBattleRng(deDeLaPartie(deSelonLaPlage((min, max) => (max === 100 ? d100 : min))));
      jeter(banc);
      return hasCondition(lu(banc, 'e'), 'a-terre');
    };
    return Math.max(...Array.from({ length: 90 }, (_, i) => i + 6).filter(reussit));
  };
  it.each([
    ['en combat', (banc: Banc) => runCombatFlow({ get: banc.getState, set: banc.setState, target: lu(banc, 'e'), caster: lu(banc, 'e'), label: 'Fixture' }, flow as never)],
    ['au réveil', (banc: Banc) => { fireWakeTriggers(banc.getState, banc.setState, [lu(banc, 'e')]); }],
  ])('%s', (_, jeter) => {
    expect([seuil(jeter), seuil(jeter, 'runes-naines-fx')]).toEqual([40, 30]);
  });
});

describe.each(jumelles('nature-solitaire'))('%s : seul ou non (ADE II 21 l.168)', (qualite) => {
  const dr = (lignes: readonly { ref?: { id?: string } }[]) => lignes.filter((l) => l.ref?.id === qualite).map((l) => (l as unknown as { dr: number }).dr);
  const duel = (cat: Catalogue, e: Partial<Combatant>, ...autres: Combatant[]) => {
    const banc = auCombat(cat, [heros(cat, [epee('solitaire', qualite)]), autre('e', e), ...autres]);
    const [h, adversaire] = [lu(banc), lu(banc, 'e')];
    return [dr(attackEnv(banc.getState, h, adversaire, h.weapons[0]).env as never), dr(defenseEnv(banc.getState(), h, adversaire, h.weapons[0]).parade as never)];
  };
  it.each([['4e', CAT_4E], ['5e', CAT_5E]] as const)('cœur %s, à l’attaque comme à la Parade : −1 DR devant quelqu’un, +1 DR devant une bête', (_, cat) => {
    expect(duel(cat, {})).toEqual([[-1], [-1]]);
    expect(duel(cat, { groups: ['bete'] })).toEqual([[1], [1]]);
  });
  it('un compagnon présent compte, mort il ne compte plus', () => {
    const bete = { groups: ['bete'] };
    expect(duel(CAT_4E, bete, autre('ami', { camp: 'groupe' }))[0]).toEqual([-1]);
    expect(duel(CAT_4E, bete, autre('ami', { camp: 'groupe', dead: true }))[0]).toEqual([1]);
  });

  const entrees: EntreesDeLaPartie = { graine: 7, catalogue: CAT_4E, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };
  /** Le DR que l'outil ajoute au Test de scène, dé réussi puis dé raté. */
  const aLEtabli = (compagnons: Combatant[], entites: SceneEntity[] = []) => [30, 60].map((de) => {
    const scene = { ...emptyScene('atelier', 4, 4, CAT_4E), id: 'atelier' };
    scene.entities.push(...entites, { id: 'etabli', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Établi', usable: { actions: [{ id: 'ouvrager', label: 'Ouvrager', flow: {
      kind: 'test', test: { characteristic: 'dexterite', difficulty: 'intermediaire', tool: 'marteau' },
      reussite: flowFromEffects([]), echec: flowFromEffects([]),
    } }] } } as never);
    const marteau = { ...itemFromTrappingById('marteau', idsDeTest)!, qualities: [{ id: qualite }] } as ItemInstance;
    const partie = creerPartie({ ...etatInitialDuJeu(), screen: 'campaign', party: [heros(CAT_4E, [marteau], { pos: { x: 0, y: 0 } }), ...compagnons], scene, flags: {} }, entrees);
    try {
      partie.envoyer({ type: 'jouerAction', args: ['etabli', 'ouvrager'] });
      partie.envoyer({ type: 'jetLancer', args: ['cascade', idDuTest(partie.etat())] });
      partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', de, idDuTest(partie.etat())] });
      return dr((testOuvert(partie.etat())!.modsDR ?? []) as never);
    } finally { partie.fermer(); }
  });
  it('à l’outil d’un Test de scène, réussi ou raté', () => {
    expect(aLEtabli([])).toEqual([[1], [1]]);
    expect(aLEtabli([autre('ami', { camp: 'groupe' })])).toEqual([[-1], [-1]]);
    expect(aLEtabli([], [{ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 3, y: 3 } } as never])).toEqual([[-1], [-1]]);
  });
});

it('les présents hors combat : le groupe et la scène, le groupe seul en interlude et en voyage (ADE II 21 l.168)', () => {
  const banc = ouvrirLeBanc({ catalogue: CAT_4E });
  const scene = emptyScene('s', 9, 3, CAT_4E);
  scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 3, y: 1 } } as never);
  const h = heros(CAT_4E, []);
  banc.setState({ party: [h, autre('ami', { camp: 'groupe' })], scene, battle: null });
  const s = banc.getState();
  expect([s, { ...s, interlude: {} as never }, { ...s, travelPlan: {} as never }].map((etat) => groupesDesPresents(etat, h).length)).toEqual([2, 1, 1]);
});

describe.each(jumelles('phare-des-vents'))('%s : qui a Seconde vue voit le porteur (ADE II 21 l.171)', (qualite) => {
  it('le voyant n’est pas surpris, son compagnon l’est', () => {
    const surpris = (...qualites: string[]) => {
      const lent = { characteristics: { ...CARACTERISTIQUES, initiative: 1 } };
      const rodeur = heros(CAT_4E, [epee('nue'), epee('phare', ...qualites)], { id: 'e', label: 'Rôdeur', camp: 'ennemis', characteristics: { ...CARACTERISTIQUES, agilite: 90 } });
      const banc = auCombat(CAT_4E, [heros(CAT_4E, [], { ...lent, talents: [{ talentId: 'seconde-vue', times: 1 }] as never }), autre('ami', { camp: 'groupe', ...lent }), rodeur]);
      setCadence('rapide');
      seedBattleRng(1);
      applySurprise(banc.getState, banc.setState, 'groupe');
      return ['h', 'ami'].map((id) => hasCondition(lu(banc, id), 'surpris'));
    };
    expect([surpris(), surpris(qualite)]).toEqual([[true, true], [false, true]]);
  });
});

const JOUR = 24 * 60;
/** L'entretien des `jours` suivants, un par un ; `apres` lit le héros à chacun. */
function passer<T>(banc: Banc, jours: number, apres: (c: Combatant) => T): T[] {
  return Array.from({ length: jours }, () => {
    banc.setState({ gameTime: (banc.getState().lastUpkeepDay + 1) * JOUR });
    runDailyUpkeep(banc.getState, banc.setState, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    return apres(lu(banc));
  });
}
const enRoute = (party: Combatant[]): Banc => {
  const banc = ouvrirLeBanc({ catalogue: CAT_4E });
  banc.setState({ party, scene: emptyScene('s', 9, 3, CAT_4E), battle: null, gameTime: 0, lastUpkeepDay: 0, pendingCascade: null });
  return banc;
};

describe.each(jumelles('faim-anormale'))('%s : manger pour deux (ADE II 21 l.164)', (qualite) => {
  const repas = (n: number, over: Partial<Combatant> = {}, jours = 4) => passer(enRoute([heros(CAT_4E, [epee('nue'), epee('affamee', qualite), ...rations(n)], over)]), jours,
    (c) => [rationCount(c), hasCondition(c, 'extenue'), c.hunger?.days ?? 0]);
  it('deux rations par jour lèvent l’Exténué ; la dernière, seule, nourrit et le laisse revenir', () => {
    expect(repas(5)).toEqual([[3, false, 0], [1, false, 0], [0, true, 0], [0, true, 1]]);
  });
  it('un Ogre en mange quatre, et se contente de deux', () => {
    expect(repas(6, { traits: [{ id: 'ogre' }] as never }, 3)).toEqual([[2, false, 0], [0, true, 0], [0, true, 1]]);
  });
  it('les jours de vivres comptent la part entière, puis la part normale', () => {
    const c = (n: number) => joursDeVivres(heros(CAT_4E, [epee('nue'), epee('affamee', qualite), ...rations(n)]), CAT_4E);
    expect([c(5), c(4), c(1), c(0)]).toEqual([3, 2, 1, 0]);
  });
  it('un repas servi vaut la part entière, sans toucher aux rations', () => {
    const h = heros(CAT_4E, [epee('nue'), epee('affamee', qualite)]);
    feedFromMeal(h);
    expect(passer(enRoute([h]), 2, (c) => [hasCondition(c, 'extenue'), c.hunger?.days ?? 0])).toEqual([[false, 0], [true, 1]]);
  });
  it.each([
    ['un plat seul le nourrit sans lever l’Exténué, et un second se mange encore', 1, 0, [[0, true, 0], [0, true, 1]], false],
    ['deux plats valent la part entière', 2, 0, [[0, false, 0], [0, true, 1]], true],
    ['un plat et une ration du sac font la part entière', 1, 1, [[0, false, 0], [0, true, 1]], false],
  ] as const)('%s', (_, plats, sac, jours, rassasie) => {
    const h = heros(CAT_4E, [epee('nue'), epee('affamee', qualite), ...rations(sac)], { hunger: { days: 1, tests: 0, failures: 0 } });
    for (let i = 0; i < plats; i++) mangerUnePortion(h, false, CAT_4E);
    expect(h.hunger).toMatchObject({ days: 0 });
    expect(h.hunger!.coveredDay === true).toBe(rassasie);
    expect(passer(enRoute([h]), 2, (c) => [rationCount(c), hasCondition(c, 'extenue'), c.hunger?.days ?? 0])).toEqual(jours);
  });
  it('l’objet quitté, l’Exténué part avec lui', () => {
    const banc = enRoute([heros(CAT_4E, [epee('nue'), epee('affamee', qualite), ...rations(3)])]);
    expect(passer(banc, 2, (c) => hasCondition(c, 'extenue'))).toEqual([false, true]);
    banc.setState({ party: [{ ...lu(banc), items: lu(banc).items!.filter((i) => i.uid !== 'affamee').concat(rations(1)) }] });
    expect(passer(banc, 1, (c) => hasCondition(c, 'extenue'))).toEqual([false]);
  });
});

describe('la malepierre portée expose une fois par jour (ADE II 21 l.166, ADE II 21 l.181)', () => {
  const [mineure, moderee] = [jumelles('poussiere-de-malepierre'), jumelles('morceau-de-malepierre')];
  const expositions = (...qualites: string[]) => {
    const banc = enRoute([heros(CAT_4E, [epee('nue'), ...qualites.map((q, i) => epee(`m${i}`, q)), ...rations(4)])]);
    banc.getState().avancerLHorloge(JOUR);
    return corruptionsDues(banc.getState()).map((p) => p.niveau);
  };
  it.each([
    ['sans elle, rien', [], []],
    ['la poussière : Mineure', [mineure[0]], ['mineure']],
    ['le morceau : Modérée', [moderee[0]], ['moderee']],
    ['deux sources : un seul Test, au pire degré', [mineure[0], moderee[0]], ['moderee']],
    ['quel que soit leur ordre', [moderee[1], mineure[1], mineure[0]], ['moderee']],
  ] as const)('%s', (_, qualites, attendu) => expect(expositions(...qualites)).toEqual(attendu));

  it('chacun des porteurs a le sien', () => {
    const porteur = (id: string) => heros(CAT_4E, [epee('nue'), epee('m', moderee[0]), ...rations(4)], { id });
    const banc = enRoute([porteur('h'), porteur('h2')]);
    banc.getState().avancerLHorloge(JOUR);
    expect(corruptionsDues(banc.getState()).map((p) => p.heroId)).toEqual(['h', 'h2']);
  });
  it.each([...mineure, ...moderee])('%s dans le groupe : le Sort se lance près d’une source de Corruption (LDB 46 l.92)', (qualite) => {
    const pres = (...qualites: string[]) => {
      const banc = enRoute([heros(CAT_4E, [epee('nue'), epee('m', ...qualites)])]);
      return castNearCorruption(banc.getState, lu(banc));
    };
    expect([pres(), pres(qualite)]).toEqual([false, true]);
  });
});
