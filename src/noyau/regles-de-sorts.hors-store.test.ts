/**
 * Les clauses de Sorts qui se jouent : la colonne durable de Tempête de flammes, le portail de Déchirer l'Aethyr, le Coup Critique
 * à « 00 » de Malédiction du Destin, la chute de Collet d'Abulla, le profil entier de Transformation de Kadon, les murs d'Appel
 * fissurant et les comportements de Bête indomptée.
 * VDM 63 l.269 ; EDOC 103 l.58-66 ; VDM 45 l.133 ; VDM 27 l.65 ; VDM 69 l.21-39, l.213-229 ; LRCC 23 l.187-197
 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { retirerLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { dissipateSpell } from '../engine/dispel';
import { makeRNG } from '../engine/dice';
import { effectiveChar } from '../engine/characteristics';
import { engage } from '../engine/engagement';
import { chebyshev } from '../engine/grid';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { mainsNuesSiDesarme } from '../engine/items/armesDuPorteur';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { fearSourceFor } from '../engine/psychology';
import { campOf } from '../engine/relations';
import { skillBaseValue } from '../engine/skills';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { Combatant } from '../engine/types';
import type { Flow } from '../engine/flowCore';
import { catalogueDuJeu5e } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { applyCriticalToTarget } from './combat/critique';
import { critSeverityDecl } from './combat/deroulementDesCritiques';
import { castCommitZone } from './combat/lancement';
import { crochetDePoussee } from './combat/poussee';
import { openRoundEndCascade } from './combat/passageDuTour';
import { castTargetBlock, refusDIncanter } from './combat/incantation';
import { checkBattleOver } from './combat/finDeCombat';
import { finalizeBattle } from './combat/victoire';
import { crochetDuCavalier } from './combat/crochets';
import { coupEnCours } from './combat/defense';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { runCombatHooks } from './combatHooks';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { betesHorsRencontre } from './monde/combatants';
import { dureeEnMinutes } from './monde/zones.testkit';
import { casesBarrees, decayZones, zoneCovers } from './monde/zones';
import { placerLeCouple } from './monde/spawn';
import { structureIsDown, type Scene } from './monde/scene';
import { auCombat, CAT, incanter, prendre, prendreLaForme, sort, valider } from './optionsDeSurincantation.testkit';
import { jeuDeCritique, resolveCritique } from '../engine/critical';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

type Combat = ReturnType<typeof auCombat>;
const finDuRound = ({ banc }: Combat) => runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {} });
const zoneDe = ({ banc }: Combat) => banc.getState().battle!.zones!.slice(-1)[0];
const poser = ({ banc }: Combat, x: number) => castCommitZone(banc.getState, banc.setState, { x, y: 4 });
/** Répond aux Tests ouverts par le dé `de`. */
const jeterTout = ({ banc }: Combat, de: number) => {
  for (let n = 0; banc.getState().pendingCascade && n < 20; n++) avanceEtapeCascade(banc.getState, () => de);
};
/** `scene`, sa colonne `x` murée. */
const avecMur = (scene: Scene, x: number): Scene => ({ ...scene, walls: Array.from({ length: 8 }, (_, y) => ({ x, y, side: 'E' as const })) });
const IMMUNISE_AU_FEU = { traits: [{ id: 'immunite', arg: 'magie-flamboyante' }] } as unknown as Partial<Combatant>;

describe('Tempête de flammes', () => {
  it('projette hors d’elle ceux qu’elle couvre, barre l’entrée, et tient jusqu’au lever du soleil', () => {
    const combat = auCombat({ id: 'a', x: 6 });
    incanter(combat, 'tempete-de-flammes', 'a');
    poser(combat, 6);
    jeterTout(combat, 50);
    const zone = zoneDe(combat);
    expect(zoneCovers(zone, combat.qui('a'))).toBe(false);
    expect(stacks(combat.qui('a'), 'a-terre')).toBe(1);
    expect(casesBarrees([zone], combat.qui('a'), [], null, CAT)).toEqual(zone.tiles);
    expect(dureeEnMinutes(zone, combat.banc.getState().gameTime)).toBeGreaterThan(60);
  });

  it('l’immunisé au Domaine du Feu y entre', () => {
    const combat = auCombat({ id: 'a', x: 6 }, { id: 'b', x: 12, plus: IMMUNISE_AU_FEU });
    incanter(combat, 'tempete-de-flammes', 'a');
    poser(combat, 6);
    expect(casesBarrees([zoneDe(combat)], combat.qui('b'), [], null, CAT)).toEqual([]);
  });
});

describe('Déchirer l’Aethyr', () => {
  const ouvrir = (option: number, de?: number, spec = 'nurgle') => {
    const combat = auCombat({ id: 'c', x: 8 }, { id: 'm', x: 9, plus: { traits: [{ id: 'mort-vivant' }] } as Partial<Combatant> });
    combat.qui('l').talents!.push({ talentId: 'magie-du-chaos', spec, times: 1 });
    incanter(combat, 'dechirer-l-aethyr', 'l', undefined, de);
    if (option) combat.banc.getState().jetRegler('cascade', 'surincantationOption', option, idDeLIncantation(combat.banc.getState()));
    if (de === undefined) poser(combat, 5);
    else valider(combat.banc);
    return combat;
  };
  const venus = ({ banc }: Combat) => banc.getState().battle!.combatants.filter((c) => c.summon);

  it('à chaque fin de Round un démon du Domaine passe le portail, un de plus par +5 DR, sans pilote ni Instable', () => {
    const un = ouvrir(0);
    finDuRound(un);
    expect(venus(un).map((c) => [c.creatureId, c.camp, c.aiControlled, c.summon!.expiresAtRound])).toEqual([['porte-peste-de-nurgle', 'groupe', true, undefined]]);
    expect(venus(un)[0].activeEffects?.some((e) => e.suppressedSource?.id === 'instable')).toBe(true);
    const deux = ouvrir(5);
    finDuRound(deux);
    expect(venus(deux)).toHaveLength(2);
  });

  it('qui le voit teste sa Résistance ou gagne un Point de Corruption, le mort-vivant excepté', () => {
    const combat = ouvrir(0);
    combat.qui('c').characteristics.endurance = 1;
    combat.qui('m').characteristics.endurance = 1;
    finDuRound(combat);
    jeterTout(combat, 99);
    expect([combat.qui('l').corruption, combat.qui('m').corruption ?? 0]).toEqual([1, 0]);
  });

  it('y entrer tue ; un Point de Destin sauve', () => {
    const combat = ouvrir(0);
    combat.qui('c').fate = 1;
    const entrer = (id: string) => combat.banc.getState().battle && crochetDePoussee(combat.banc.getState, combat.banc.setState)
      .onPoussee({ op: 'push', metres: 20, direction: 'O' } as Extract<GameOp, { op: 'push' }>, 20, combat.qui(id), { rng: makeRNG(1), idNeuf: idsDeTest, auteurId: null } as never);
    entrer('c');
    expect([combat.qui('c').dead ?? false, combat.qui('c').fate]).toEqual([false, 0]);
  });

  it('l’Incantation ratée ouvre le portail à des démons hostiles d’une divinité rivale', () => {
    const combat = ouvrir(0, 99);
    finDuRound(combat);
    expect(venus(combat).map((c) => [c.creatureId, c.camp])).toEqual([['horreur-rose', 'ennemis']]);
  });
});

describe('Malédiction du Destin', () => {
  const maudire = (fate: number) => {
    const combat = auCombat({ id: 'c', x: 3, plus: { fate } });
    incanter(combat, 'malediction-du-destin', 'c');
    prendre(combat.banc, 'malediction-du-destin', 'destin-fatal');
    valider(combat.banc);
    return combat;
  };
  it('sans Point de Destin, le prochain Coup Critique vaut « 00 » ; avec un, elle le perd', () => {
    const sans = maudire(0);
    expect(critSeverityDecl(sans.qui('c'), 'corps', 0, false, sans.banc.getState().catalogue).forcedRoll).toBe(100);
    const avec = maudire(1);
    expect([avec.qui('c').fate, avec.qui('c').activeEffects?.some((e) => e.critiqueFatal) ?? false]).toEqual([0, false]);
  });
  it('une seule fois', () => {
    const combat = maudire(0);
    const marquee = () => combat.qui('c').activeEffects?.some((e) => e.critiqueFatal) ?? false;
    expect(marquee()).toBe(true);
    applyCriticalToTarget(combat.qui('c'), 'corps', 0, [], combat.banc.setState, { get: combat.banc.getState, prerolled: resolveCritique(jeuDeCritique(false, CAT), combat.qui('c'), 'corps', { forcedRoll: 1 }, CAT) });
    expect(marquee()).toBe(false);
  });
  /** Le Sort s'ouvre-t-il sur `cible` ? */
  const viser = ({ banc: { getState } }: Combat, cible = 'c') => {
    getState().incanterLeSort('l', 'malediction-du-destin');
    if (getState().battle!.selectedSpellId) cliquerSurLeCombattant(getState, cible, { confirm: true });
    return !!incantationEnCours(getState());
  };
  it.each([['4e', CAT], ['5e', catalogueDuJeu5e()]] as const)('au cœur %s, une seule par cible, et la cible est en Ligne de Vue', (_coeur, catalogue) => {
    const ouvrir = (scene = (s: Scene) => s) => {
      const combat = auCombat({ id: 'c', x: 5 });
      combat.banc.recomposer(catalogue);
      combat.qui('l').skills.push({ id: 'focalisation', spec: 'cieux', characteristic: 'force-mentale', advances: 1 }); // CRB 070 l.57-59
      combat.banc.setState({ scene: scene(combat.banc.getState().scene!) });
      return combat;
    };
    const combat = ouvrir();
    incanter(combat, 'malediction-du-destin', 'c');
    valider(combat.banc);
    combat.banc.setState({ battle: { ...combat.banc.getState().battle!, acted: false } });
    const portees = () => combat.qui('c').activeEffects!.filter((e) => e.sourceSpellId === 'malediction-du-destin').length;
    expect([portees(), viser(combat), viser(ouvrir()), viser(ouvrir((s) => avecMur(s, 4)))]).toEqual([1, false, true, false]);
  });
  it('au cœur 4e, une seconde cible se maudit tant que la première l’est ; la première est refusée', () => {
    const combat = auCombat({ id: 'c', x: 4 }, { id: 'd', x: 5 });
    const { getState, setState } = combat.banc;
    const maudits = () => ['c', 'd'].map((id) => (combat.qui(id).activeEffects ?? []).filter((e) => e.sourceSpellId === 'malediction-du-destin').length);
    incanter(combat, 'malediction-du-destin', 'c');
    valider(combat.banc);
    setState({ battle: { ...getState().battle!, acted: false } });
    combat.qui('l').focus = { spell: 'malediction-du-destin', dr: sort('malediction-du-destin').cn! } as Combatant['focus'];
    expect([viser(combat, 'c'), maudits(), viser(combat, 'd')]).toEqual([false, [1, 0], true]);
    jeterLIncantation(getState());
    getState().jetImposerLeResultat('cascade', 13, idDeLIncantation(getState()));
    valider(combat.banc);
    expect(maudits()).toEqual([1, 1]);
  });
});

describe('Collet d’Abulla', () => {
  const soulevee = (...options: string[]) => {
    const combat = auCombat({ id: 'c', x: 3 });
    incanter(combat, 'collet-d-abulla', 'c');
    if (options.length) prendre(combat.banc, 'collet-d-abulla', ...options);
    valider(combat.banc);
    return combat;
  };
  it('soulève de 2 mètres, 2 de plus par prise, en une seule chute quand le Sort s’achève', () => {
    const hauteurs = (c: Combat) => c.qui('c').activeEffects!.flatMap((e) => (e.souleveDe ? [e.souleveDe] : []));
    expect([hauteurs(soulevee()), hauteurs(soulevee('lever', 'lever'))]).toEqual([[2], [6]]);
    const combat = soulevee('lever', 'lever');
    const avant = combat.qui('c').wounds.current;
    for (const { porteur, echus } of dissipateSpell([combat.qui('c')], 'collet-d-abulla', 'l', [], CAT)) jouerLesFinsDEffet(combat.banc.getState, combat.banc.setState, porteur, echus);
    jeterTout(combat, 9);
    expect(combat.qui('c').wounds.current).toBeLessThan(avant);
  });
  it('au Round suivant elle est tenue à 5 mètres au-dessus du lanceur et le suit ; sans Empêtré, elle tombe à côté de lui', () => {
    const combat = auCombat({ id: 'c', x: 6 });
    incanter(combat, 'collet-d-abulla', 'c');
    valider(combat.banc);
    const { getState, setState } = combat.banc;
    const [c, l] = [() => combat.qui('c'), () => combat.qui('l')];
    expect(c().pos).toMatchObject({ x: 6, y: 4 });
    finDuRound(combat);
    expect([c().pos, c().activeEffects!.flatMap((e) => e.souleveDe ?? [])]).toEqual([l().pos, [5]]);
    placerLeCouple(getState().battle, getState().scene, l(), { x: 3, y: 5 }, CAT);
    expect(c().pos).toMatchObject({ x: 3, y: 5 });
    const avant = c().wounds.current;
    retirerLEtat(c(), 'empetre', stacks(c(), 'empetre'), CAT);
    checkBattleOver(getState, setState);
    jeterTout(combat, 9);
    expect([c().activeEffects!.some((e) => e.souleveDe), c().wounds.current < avant]).toEqual([false, true]);
    expect(c().pos).not.toEqual(l().pos);
  });
  it.each([[0, 2, 5], [1, 4, 7], [4, 10, 10]])('%i prise(s) de hauteur : %i mètres au lancer, %i au Round suivant, et la chute de cette hauteur', (prises, auLancer, ensuite) => {
    const perdues = (combat: Combat) => {
      const avant = combat.qui('c').wounds.current;
      retirerLEtat(combat.qui('c'), 'empetre', stacks(combat.qui('c'), 'empetre'), CAT);
      checkBattleOver(combat.banc.getState, combat.banc.setState);
      jeterTout(combat, 9);
      return avant - combat.qui('c').wounds.current;
    };
    const hauteur = (combat: Combat) => combat.qui('c').activeEffects!.flatMap((e) => e.souleveDe ?? []);
    const lever = () => soulevee(...Array.from({ length: prises }, () => 'lever'));
    const [relachee, tenue] = [lever(), lever()];
    finDuRound(tenue);
    expect([hauteur(relachee), hauteur(tenue)]).toEqual([[auLancer], [ensuite]]);
    expect(perdues(tenue) - perdues(relachee)).toBe(3 * (ensuite - auLancer)); // LDB 15 l.80
  });
  /** `c` tenue au-dessus du lanceur, à qui l'Action revient. */
  const tenue = () => {
    const combat = auCombat({ id: 'c', x: 6 });
    incanter(combat, 'collet-d-abulla', 'c');
    valider(combat.banc);
    finDuRound(combat);
    combat.banc.setState({ battle: { ...combat.banc.getState().battle!, acted: false } });
    return combat;
  };
  it('le lanceur court : elle court avec lui', () => {
    const combat = tenue();
    const { getState } = combat.banc;
    getState().armerLIntention('course');
    getState().cliquerLaCase({ x: 9, y: 4 }, undefined, { confirm: true });
    jeterTout(combat, 10);
    expect(combat.qui('l').pos!.x).toBeGreaterThan(2);
    expect(combat.qui('c').pos).toEqual(combat.qui('l').pos);
  });
  describe('le lanceur disparaît jusqu’au Round suivant (Eau de la terre)', () => {
    const disparus = () => {
      const combat = tenue();
      incanter(combat, 'eau-de-la-terre');
      valider(combat.banc);
      combat.banc.getState().cliquerLaCase({ x: 9, y: 4 });
      expect(combat.qui('l').pos).toBeUndefined();
      return combat;
    };
    const resurgir = (combat: Combat) => {
      const { getState, setState } = combat.banc;
      setState({ battle: { ...getState().battle!, zones: decayZones(getState().battle!.zones, getState().gameTime).zones } });
      openRoundEndCascade(getState, setState);
      jeterTout(combat, 9);
    };
    it('elle disparaît avec lui, nul ne la vise, puis elle resurgit au-dessus de lui', () => {
      const combat = disparus();
      expect(combat.qui('c').pos).toBeUndefined();
      expect(castTargetBlock(combat.banc.getState, combat.qui('l'), sort('malediction-du-destin'), combat.qui('c'))).toMatchObject({ reason: 'los' });
      resurgir(combat);
      expect([combat.qui('l').pos, combat.qui('c').pos]).toMatchObject([{ x: 9, y: 4 }, { x: 9, y: 4 }]);
    });
    it('relâchée entre-temps, elle tombe à côté de la case où il resurgit', () => {
      const combat = disparus();
      const { getState, setState } = combat.banc;
      const avant = combat.qui('c').wounds.current;
      retirerLEtat(combat.qui('c'), 'empetre', stacks(combat.qui('c'), 'empetre'), CAT);
      checkBattleOver(getState, setState);
      jeterTout(combat, 9);
      expect(combat.qui('c').wounds.current).toBeLessThan(avant);
      resurgir(combat);
      expect([combat.qui('l').pos, chebyshev(combat.qui('c').pos!, { x: 9, y: 4 })]).toMatchObject([{ x: 9, y: 4 }, 1]);
    });
  });
});

describe('Transformation de Kadon', () => {
  it('le profil du monstre remplace le sien, Intelligence et Force Mentale exceptées', () => {
    const combat = auCombat({ id: 'c', x: 9 });
    incanter(combat, 'transformation-de-kadon');
    prendreLaForme(combat.banc, 'grand-aigle');
    valider(combat.banc);
    const l = combat.qui('l'), { char } = entreeDe('creatures', 'grand-aigle', CAT)!;
    expect((['capacite-de-combat', 'initiative', 'sociabilite', 'intelligence', 'force-mentale'] as const).map((k) => effectiveChar(l, k, CAT)))
      .toEqual([char['capacite-de-combat'], char.initiative, char.sociabilite, 40, 30]);
    expect([skillBaseValue(l, { skill: { id: 'perception' } }, CAT), skillBaseValue(l, { skill: { id: 'priere' } }, CAT)]).toEqual([85, char.sociabilite]);
    expect(effectiveTalents(l, CAT).map((x) => x.talentId)).toEqual(['vision-nocturne']);
    expect(l.talents!.length, 'les siens lui reviennent').toBeGreaterThan(0);
  });
});

describe('Appel fissurant', () => {
  const fendre = (...options: string[]) => {
    const combat = auCombat({ id: 'c', x: 12 });
    const walls = [{ x: 4, y: 4, side: 'E' as const }, { x: 4, y: 7, side: 'E' as const }];
    combat.banc.setState({ scene: { ...combat.banc.getState().scene!, walls } as Scene });
    incanter(combat, 'appel-fissurant');
    if (options.length) prendre(combat.banc, 'appel-fissurant', ...options);
    poser(combat, 4);
    expect(incantationEnCours(combat.banc.getState()), 'la fissure s’ouvre').toBeNull();
    return walls.map((w) => structureIsDown(combat.banc.getState().scene!, w));
  };
  it('à 2 mètres, les murs qu’elle franchit s’effondrent ; ceux qu’elle ne franchit pas tiennent', () => {
    expect(fendre('largeur')).toEqual([true, false]);
  });
  it('à 1 mètre, ils risquent de s’effondrer : une Blessure critique de structure', () => {
    expect(sort('appel-fissurant').target).toMatchObject({ structures: { effet: { ops: [{ op: 'blessureCritique', lieu: 'corps' }] } } });
    expect(fendre()[1]).toBe(false);
  });
});

describe('Bête indomptée', () => {
  /** Les ops que subit l'animal. */
  const opsDeLAnimal = () => {
    const issue = (sort('bete-indomptee').effects as Extract<Flow, { kind: 'sequence' }>).etapes[0] as Extract<Flow, { kind: 'si' }>;
    return (issue.alors as unknown as { effet: { ops: GameOp[] } }).effet.ops;
  };
  /** Les ops de la rangée `de` du d10 des actions de la cible. */
  const rangee = (de: number) => {
    let trouvee: GameOp[] = [];
    const voir = (n: unknown): void => {
      if (Array.isArray(n)) return n.forEach(voir);
      if (!n || typeof n !== 'object') return;
      const o = n as { min?: number; max?: number; ops?: GameOp[] };
      if (typeof o.min === 'number' && o.min <= de && de <= o.max!) trouvee = o.ops!;
      Object.values(n).forEach(voir);
    };
    voir(sort('bete-indomptee').effects);
    return trouvee;
  };
  const jouer = (combat: Combat, ops: GameOp[]) => {
    opsAuxDes(combat.qui('c'), ops, { idNeuf: idsDeTest, auteurId: null, catalogue: CAT, label: 'Bête indomptée', caster: combat.qui('l'), sourceSpellId: 'bete-indomptee', sourceSpell: { spellId: 'bete-indomptee', casterId: 'l', ni: 4, label: 'Bête indomptée' }, source: { kind: 'sort', id: 'bete-indomptee' }, ...crochetDePoussee(combat.banc.getState, combat.banc.setState), ...crochetDuCavalier(combat.banc.getState, combat.banc.setState) } as never, makeRNG(1));
    return combat;
  };
  const subir = (de: number, ...autres: Parameters<typeof auCombat>) => jouer(auCombat({ id: 'c', x: 10 }, ...autres), rangee(de));
  it('Distraite : elle perd son Action, pas son Mouvement', () => {
    const c = subir(1).qui('c');
    expect([!!c.loseNextAction, !!c.loseNextMovement]).toEqual([true, false]);
  });
  it('Paniquée : elle court quelque part ; Amicale : vers le plus proche', () => {
    const loinDe = (c: Combatant, x: number, y: number) => chebyshev(c.pos!, { x, y });
    expect(loinDe(subir(4).qui('c'), 10, 4)).toBeGreaterThan(0);
    expect(subir(7, { id: 'v', x: 16 }).qui('c').pos).toMatchObject({ x: 14, y: 4 });
  });
  it('Paniquée : elle attaque la créature qu’elle heurte', () => {
    const versElle = rangee(4).map((op) => (op.op === 'push' ? { ...op, direction: 'versLePlusProche' as const } : op));
    const combat = auCombat({ id: 'c', x: 10 }, { id: 'v', x: 12, camp: 'groupe' });
    mainsNuesSiDesarme(combat.qui('c'), combat.qui('c').weapons, false, CAT);
    expect(coupEnCours(jouer(combat, versElle).banc.getState())).toBe(true);
  });
  it('l’animal, son cavalier en selle, s’enfuit jusqu’à dissipation', () => {
    const combat = auCombat({ id: 'c', x: 10 }, { id: 'v', x: 10 });
    combat.qui('c').riderId = 'v';
    combat.qui('v').mountId = 'c';
    jouer(combat, opsDeLAnimal().filter((op) => op.op !== 'aLAutreEnSelle'));
    expect([stacks(combat.qui('c'), 'brise'), campOf(combat.qui('c')), combat.qui('v').mountId]).toEqual([1, 'ennemis', 'c']);
    dissipateSpell([combat.qui('c')], 'bete-indomptee', 'l', [], CAT);
    expect(stacks(combat.qui('c'), 'brise')).toBe(0);
  });
  it.each([[false, true, 0], [true, false, 1]])('dissipée avant la fin de la rencontre : %s ; perdue : %s', (dissipee, perdue, restantes) => {
    const combat = auCombat({ id: 'c', x: 10, camp: 'groupe' });
    const { getState, setState } = combat.banc;
    setState({
      possessions: [{ uid: 'c', nature: 'bete', ownerId: 'l', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'mule' } }],
      party: getState().party.filter((h) => h.id !== 'c'),
    });
    jouer(combat, opsDeLAnimal());
    if (dissipee) dissipateSpell([combat.qui('c')], 'bete-indomptee', 'l', [], CAT);
    finalizeBattle(getState, setState);
    setState({ battle: null });
    expect(getState().possessions.map((p) => !!p.destroyed)).toEqual([perdue]);
    const hors = betesHorsRencontre(getState());
    expect([hors.length, hors.some((c) => stacks(c, 'brise') > 0)]).toEqual([restantes, false]);
  });
  it('Enragée : Peur (1) à tous, sauf au Talent Magie des Arcanes (Bête)', () => {
    const combat = subir(10);
    const peur = () => fearSourceFor(combat.qui('l'), { genre: 'combattant', c: combat.qui('c') } as never, undefined, CAT)?.indice;
    expect(peur()).toBe(1);
    combat.qui('l').talents!.push({ talentId: 'magie-des-arcanes', spec: 'bete', times: 1 });
    expect(peur()).toBeUndefined();
  });
  it('l’animal jette le cavalier qui rate Chevaucher', () => {
    const combat = auCombat({ id: 'c', x: 3 }, { id: 'v', x: 3 });
    combat.qui('c').riderId = 'v';
    combat.qui('v').mountId = 'c';
    combat.qui('v').characteristics.agilite = 1;
    const [op] = opsDeLAnimal() as Extract<GameOp, { op: 'aLAutreEnSelle' }>[];
    crochetDuCavalier(combat.banc.getState, combat.banc.setState).onCavalier(op, combat.qui('c'), { rng: makeRNG(1), idNeuf: idsDeTest, auteurId: 'l', catalogue: CAT, label: 'Bête indomptée', source: { kind: 'sort', id: 'bete-indomptee' } } as never);
    jeterTout(combat, 99);
    expect([combat.qui('v').mountId, combat.qui('c').riderId]).toEqual([undefined, undefined]);
  });
});

describe('disparaître et surgir', () => {
  /** Les cases où `id` laisse surgir le lanceur, la scène changée par `plus`. */
  const arrivees = (id: string, plus: (s: Scene) => Partial<Scene> = () => ({})) => {
    const combat = auCombat({ id: 'c', x: 14 });
    combat.banc.setState((s) => ({ scene: { ...s.scene!, ...plus(s.scene!) } }));
    incanter(combat, id);
    valider(combat.banc);
    return { combat, a: (x: number) => combat.banc.getState().battle!.reachable.has(`${x},4`) };
  };
  const colonne = (s: Scene, x: number, terrain: string): Scene['layers'] => s.layers.map((l) => ({ ...l, tiles: l.tiles.map((t, i) => (i % s.dimensions.w === x ? terrain : t)) })) as never;
  it.each(['eau-de-la-terre', 'portail-d-ombre'])('%s : le mur debout arrête la terre, pas l’ombre (LDB 48 l.721, l.677)', (id) => {
    const { a } = arrivees(id, (s) => ({ walls: avecMur(s, 5).walls }));
    expect([a(4), a(8)]).toEqual([true, id === 'portail-d-ombre']);
  });
  it('Eau de la terre ne surgit ni sur la dalle ni ne part du pavé (LDB 48 l.721)', () => {
    const { a } = arrivees('eau-de-la-terre', (s) => ({ layers: colonne(s, 6, 'dalle') }));
    expect([a(5), a(6), a(7)]).toEqual([true, false, true]);
    const combat = auCombat({ id: 'c', x: 14 });
    const refus = () => refusDIncanter(combat.banc.getState(), combat.qui('l'), sort('eau-de-la-terre') as never)?.motif;
    expect(refus()).toBeUndefined();
    combat.banc.setState((s) => ({ scene: { ...s.scene!, layers: colonne(s.scene!, 2, 'pave') } }));
    expect(refus()).toBe('conditionDeLancement');
  });
  it('Portail d’Ombre surprend les Engagés du départ et ceux de l’arrivée, eux seuls (LDB 48 l.677)', () => {
    const combat = auCombat({ id: 'd', x: 3 }, { id: 'a', x: 10 }, { id: 'n', x: 14 });
    engage(combat.qui('l'), combat.qui('d'));
    incanter(combat, 'portail-d-ombre');
    valider(combat.banc);
    combat.banc.getState().cliquerLaCase({ x: 9, y: 4 });
    jeterTout(combat, 50);
    expect(['d', 'a', 'n'].map((id) => stacks(combat.qui(id), 'surpris'))).toEqual([1, 1, 0]);
  });
  it('Eau de la terre surprend à son irruption ceux qu’elle Engage, pas ceux qu’elle quitte (LDB 48 l.721)', () => {
    const combat = auCombat({ id: 'd', x: 3 }, { id: 'a', x: 10 });
    engage(combat.qui('l'), combat.qui('d'));
    incanter(combat, 'eau-de-la-terre');
    valider(combat.banc);
    const { getState, setState } = combat.banc;
    getState().cliquerLaCase({ x: 9, y: 4 });
    expect(['d', 'a'].map((id) => stacks(combat.qui(id), 'surpris'))).toEqual([0, 0]);
    setState({ battle: { ...getState().battle!, zones: decayZones(getState().battle!.zones, getState().gameTime).zones } });
    openRoundEndCascade(getState, setState);
    jeterTout(combat, 9);
    expect(['d', 'a'].map((id) => stacks(combat.qui(id), 'surpris'))).toEqual([0, 1]);
  });
});
