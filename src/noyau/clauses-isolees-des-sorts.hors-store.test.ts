/** Les clauses qu'un seul Sort porte, jouées au point que lit chaque règle : mutation tirée selon l'espèce, Détermination qui
 *  paie un choix, fuite sans riposte, aura des Engagés, Vision nocturne doublée, soin doublé, Talent ouvert à la Carrière,
 *  Caractéristiques copiées face à la cible, direction révélée.
 *  LDB 19 l.76-83 ; EDOC 13 l.430 ; AA 06 l.507 ; LDB 48 l.530 ; MSRC 17 l.149 ; VDM 02 l.290 ; LDB 42 l.86 ;
 *  DSLF 022 l.37 ; LDB 47 l.241-247 ; RM 48 l.315 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { imposerLesD100 } from './battleRng.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { mutationTableRows, natureDeMutationDe } from '../data/schemas/catalogue/mutations';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/opsRecursives';
import { attackModifiers } from '../engine/combat';
import { testValue } from '../engine/skills';
import { crochetDeRevelation } from './revelation';
import { effetsDeSortSchema } from '../data/schemas/grammaire/sort';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { setCadence } from '../engine/cadence';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { mutationTableIdFor } from '../engine/corruption';
import { elanDe } from '../engine/elan';
import { applyHealWounds } from '../engine/healing';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { opsAuxFaces } from '../engine/opsAuxDes.testkit';
import { careerTalentAdditions, determinationDe } from '../engine/talentEffects';
import type { Combatant, Weapon } from '../engine/types';
import { testScene } from '../scenes/test-fixture';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { runCombatFlow } from './combat/triggeredTest';
import { humanizeOp } from './codex/humanize';
import { emptyScene } from './monde/scene';
import { spectateurDe } from './visionState';
import { startDisengage } from './rompreLeContact';
import { etapeTenue, prendreLaVoie } from './rompreLeContact.testkit';

const CAT = catalogueDuProcessus();
const CONTEXTE = { auteurId: null, idNeuf: idsDeTest, catalogue: CAT };
const EPEE = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] } as unknown as Weapon;
const poser = (c: Combatant, ...ops: GameOp[]) => applyOps(c, ops, { ...CONTEXTE, label: 'Sort de fixture', defaultDurationRounds: 3 });

describe('`rollMutation` sans table (LDB 19 l.76-83)', () => {
  /** Les tables jetées et la nature attachée, le dé de nature à `nature` et celui de la table à sa première rangée. */
  const tirer = (species: string, nature: number) => {
    const c = combattantDeTest({ id: 'h', kind: 'heros', species });
    const des: number[] = [];
    opsAuxFaces(c, [{ op: 'rollMutation' }], CONTEXTE, (spec) => { des.push(spec.sides); return des.length === 1 ? nature : 1; });
    return [des[0], c.mutations?.[0]?.kind];
  };
  it('au même dé, un Humain mute du corps et un Nain de l’esprit', () => {
    expect(tirer('humains-reiklander', 20)).toEqual([100, 'physique']);
    expect(tirer('nains', 20)).toEqual([100, 'mentale']);
  });

  it('la mutation vient de la table de cette nature', () => {
    const c = combattantDeTest({ id: 'h', kind: 'heros', species: 'nains' });
    const nature = natureDeMutationDe('nains', CAT).entries.find((e) => e.id === 'physique')!.min;
    const premiere = mutationTableRows(mutationTableIdFor('physique', undefined, CAT), CAT)[0]!;
    opsAuxFaces(c, [{ op: 'rollMutation' }], CONTEXTE, () => (c.mutations?.length ? 1 : nature === 1 ? 1 : premiere.min));
    expect(c.mutations?.[0]?.id).toBe(premiere.id);
  });

  it('une créature sans espèce n’a pas de tableau : l’op reste sans objet et rien ne se jette', () => {
    const c = combattantDeTest({ id: 'x', kind: 'ennemi', species: undefined });
    expect(opSansObjet(c, { op: 'rollMutation' }, CONTEXTE)).toEqual({ op: 'rollMutation' });
    opsAuxFaces(c, [{ op: 'rollMutation' }], CONTEXTE, () => { throw new Error('dé jeté'); });
    expect(c.mutations ?? []).toEqual([]);
  });
});

describe('un choix payé d’un Point de Détermination (EDOC 13 l.430)', () => {
  const etat = (id: string): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id } }] } }) as Flow;
  const CHOIX = (par?: 'cible') => ({
    kind: 'choix', ...(par ? { par } : {}), invite: 'Résister',
    options: [{ id: 'resister', label: 'Résister', cout: { en: 'determination', points: 1 } }, { id: 'subir', label: 'Subir', flow: etat('sonne') }],
  }) as unknown as Flow;
  let banc: Banc;
  let H: Combatant;
  let E: Combatant;
  beforeEach(() => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    ({ H, E } = heroFaceAUnEnnemi(banc, testScene()));
    banc.setState({ battle: { ...banc.getState().battle! } });
  });
  const points = (c: Combatant, resolve: number) => { c.resolve = resolve; };
  const lu = (c: Combatant) => reluDans(banc.getState, c);
  const jouer = (auteur: Combatant, cible: Combatant) =>
    runCombatFlow({ get: banc.getState, set: banc.setState, target: lu(cible), caster: lu(auteur), label: 'Sort', opsCtx: { source: { kind: 'sort', id: 'dard' } } }, CHOIX('cible'));
  const etape = () => { const c = banc.getState().pendingCascade!; return c.participants[c.cursor]!; };
  const choisir = (cle: string) => { banc.getState().jetRegler('cascade', 'choix', cle, etape().id); banc.getState().jetValider('cascade'); };
  const issue = (c: Combatant) => [determinationDe(lu(c)), lu(c).conditions.some((x) => x.id === 'sonne')];

  it('le schéma l’admet d’une cible, mais pas sa Chance', () => {
    const lit = (en: string) => parserSousCatalogue(effetsDeSortSchema, JSON.parse(JSON.stringify(CHOIX('cible')).replace('determination', en)), CAT).success;
    expect([lit('determination'), lit('fortune')]).toEqual([true, false]);
  });

  it('au siège de la cible : l’option dit son coût, est présélectionnée, et débite un Point', () => {
    points(H, 1);
    jouer(E, H);
    expect([etape().actorId, etape().options!.map((o) => String(o.label)), etape().defaultChoice]).toEqual([H.id, ['Résister (1 Détermination)', 'Subir'], 'resister']);
    choisir('resister');
    expect(issue(H)).toEqual([0, false]);
  });

  it('sans Point, l’option reste montrée et refuse ; l’autre se joue', () => {
    points(H, 0);
    jouer(E, H);
    expect(etape().options![0]!.refus).toEqual({ motif: 'sansDetermination' });
    choisir('subir');
    expect(issue(H)).toEqual([0, true]);
  });

  it('une cible sans siège paie si elle le peut, subit sinon', () => {
    setCadence('auto');
    points(H, 1);
    jouer(E, H);
    expect(issue(H)).toEqual([0, false]);
    jouer(E, H);
    expect(issue(H)).toEqual([0, true]);
  });
});

describe('`fuiteSansRiposte` (AA 06 l.507)', () => {
  it.each([[true, 0, 40], [false, 2, null]] as const)('sous l’effet %s : Avantage de l’adversaire %i', (sous, gagne, blessures) => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    for (const [a, b] of [[H, E], [E, H]] as const) reluDans(banc.getState, a).engagedWith = [b.id];
    E.characteristics['capacite-de-combat'] = 90;
    H.wounds = blessuresDeBase(40, 40, H);
    if (sous) poser(H, { op: 'fuiteSansRiposte' });
    imposerLesD100(20);
    const avant = elanDe(reluDans(banc.getState, E));
    startDisengage(banc.getState, banc.setState, reluDans(banc.getState, H));
    prendreLaVoie(banc.getState, 'fuir');
    vi.restoreAllMocks();
    expect(elanDe(reluDans(banc.getState, E)) - avant).toBe(gagne);
    if (blessures === null) { expect(etapeTenue(banc.getState(), 'toucheEnFuyant')).toBeDefined(); return; }
    expect(banc.getState().pendingCascade).toBeNull();
    expect([reluDans(banc.getState, H).wounds.current, reluDans(banc.getState, H).engagedWith ?? []]).toEqual([blessures, []]);
    expect(banc.getState().battle!.reachable.size).toBeGreaterThan(0);
  });
});

describe('`aura` aux `engages` (LDB 48 l.530)', () => {
  it('ne touche que l’adversaire Engagé du porteur', () => {
    const banc = ouvrirLeBanc();
    const a = (id: string, kind: 'heros' | 'ennemi', x: number, engagedWith: string[] = []) => combattantDeTest({ id, kind, pos: { x, y: 5 }, engagedWith });
    const [p, engage, libre, allie] = [a('p', 'heros', 5, ['e', 'a']), a('e', 'ennemi', 6, ['p']), a('l', 'ennemi', 4), a('a', 'heros', 5, ['p'])];
    poser(p, { op: 'aura', rangeM: 10, affects: 'engages', passive: [{ op: 'testMod', amount: -10 }] });
    banc.setState({ scene: null, battle: { combatants: [p, engage, libre, allie], order: ['p', 'e', 'l', 'a'], turn: 0, round: 1, log: [], over: null } as never });
    expect(banc.getState().battle!.combatants.map((c) => c.passifsProjetes?.length ?? 0)).toEqual([0, 1, 0, 0]);
  });
});

describe('`visionNocturne` portée par un effet (MSRC 17 l.149)', () => {
  const portee = (c: Combatant) => { const s = { ...emptyScene('nuit'), metresPerTile: 2 }; const v = spectateurDe(s, 0, [c], { x: 1, y: 1, z: 0 }, CAT); return [v.darkTiles, v.extensionTiles]; };
  const nyctalope = () => combattantDeTest({ talents: [{ talentId: 'vision-nocturne', times: 1 }] });
  it('le `facteur` double celle qu’il possède, et ne donne rien à qui n’en a pas', () => {
    const [doue, nu] = [nyctalope(), combattantDeTest()];
    expect(portee(doue)).toEqual([10, 10]);
    for (const c of [doue, nu]) poser(c, { op: 'visionNocturne', facteur: 2 });
    expect([portee(doue), portee(nu)]).toEqual([[20, 20], [0, 0]]);
  });
  it('un effet la donne à qui n’en a pas', () => {
    const c = combattantDeTest();
    poser(c, { op: 'visionNocturne', rangeM: 20, extensionM: 0 });
    expect(portee(c)).toEqual([10, 0]);
  });
  it.each([[{ facteur: 2 }, true], [{ rangeM: 1, extensionM: 1 }, true], [{ rangeM: 1 }, false], [{ facteur: 2, rangeM: 1, extensionM: 1 }, false], [{}, false]])('%j se lit : %s', (champs, admis) => {
    expect(parserSousCatalogue(gameOpSchema, { op: 'visionNocturne', ...champs }, CAT).success).toBe(admis);
  });
});

describe('`gainMultiplie` sur le soin (VDM 02 l.290)', () => {
  const blesse = () => combattantDeTest({ wounds: blessuresDeBase(12, 2) });
  it('double le soin d’une op et le regain direct, au plus jusqu’au maximum, et ne touche pas une perte', () => {
    const c = blesse();
    poser(c, { op: 'gainMultiplie', soin: true, facteur: 2 });
    applyOps(c, [{ op: 'heal', amount: 3 }], CONTEXTE);
    expect(c.wounds.current).toBe(8);
    applyHealWounds(c, -1, [], {}, CAT);
    expect(c.wounds.current).toBe(7);
    applyHealWounds(c, 4, [], {}, CAT);
    expect(c.wounds.current).toBe(12);
  });
  it('un État ou le soin, l’un des deux', () => {
    const lit = (o: object) => parserSousCatalogue(gameOpSchema, { op: 'gainMultiplie', facteur: 2, ...o }, CAT).success;
    expect([lit({ soin: true }), lit({ etat: { id: 'extenue' } }), lit({}), lit({ soin: true, etat: { id: 'extenue' } })]).toEqual([true, true, false, false]);
  });
});

describe('`grantCareerTalent` par un Sort instantané (LDB 42 l.86)', () => {
  it('ouvre à demeure le Talent aux Carrières de la cible', () => {
    const c = combattantDeTest({ kind: 'heros' });
    applyOps(c, [{ op: 'grantCareerTalent', talent: { id: 'destinee' } }], { ...CONTEXTE, label: 'Miracle' });
    expect(careerTalentAdditions(c, CAT)).toEqual([{ id: 'destinee' }]);
    expect(c.activeEffects![0]!.duration).toEqual({ scale: 'permanent' });
  });
});

describe('`copierCaracteristique.contre` (DSLF 022 l.37)', () => {
  const [moi, cible, tiers] = [
    combattantDeTest({ id: 'moi', kind: 'heros', characteristics: { intelligence: 30, 'capacite-de-combat': 25 } as never }),
    combattantDeTest({ id: 'cible', kind: 'ennemi', characteristics: { intelligence: 55, 'capacite-de-combat': 60 } as never }),
    combattantDeTest({ id: 'tiers', kind: 'ennemi' }),
  ];
  const face = (c: Combatant, characteristic: 'intelligence' | 'capacite-de-combat', adversaire: Combatant) => testValue(c, { characteristic, adversaire }, undefined, CAT);
  it('prend la valeur de la cible du Sort face à elle seule, le temps du Sort, sans toucher au profil', () => {
    const c = structuredClone(moi);
    applyOps(c, [{ op: 'copierCaracteristique', characteristics: ['intelligence', 'capacite-de-combat'], contre: 'cibleDuSort' }], { ...CONTEXTE, label: 'Malice', defaultDurationRounds: 3, victime: cible });
    expect([face(c, 'intelligence', cible) - face(moi, 'intelligence', cible), face(c, 'intelligence', tiers) - face(moi, 'intelligence', tiers)]).toEqual([25, 0]);
    expect(face(c, 'capacite-de-combat', cible) - face(moi, 'capacite-de-combat', cible)).toBe(35);
    expect(c.characteristics).toEqual(moi.characteristics);
    expect(c.activeEffects?.map((e) => e.duration)).toEqual([{ scale: 'rounds', left: 3 }, { scale: 'rounds', left: 3 }]);
  });
  it('au coup porté à la cible, la Capacité de Combat copiée pèse', () => {
    const c = structuredClone(moi);
    applyOps(c, [{ op: 'copierCaracteristique', characteristics: ['capacite-de-combat'], contre: 'cibleDuSort' }], { ...CONTEXTE, defaultDurationRounds: 3, victime: cible });
    const total = (de: Combatant, a: Combatant) => attackModifiers(de, a, EPEE, { kind: 'melee' }, CAT).mods.reduce((n, m) => n + m.value, 0);
    expect([total(c, cible) - total(moi, cible), total(c, tiers) - total(moi, tiers)]).toEqual([35, 0]);
  });
});

describe('`reveler` une direction (LDB 47 l.241-247 ; RM 48 l.315)', () => {
  const dites = (scene: object, vers: 'nord' | 'cible', posDeLaCible?: { x: number; y: number }) => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    banc.setState((s) => ({ scene: { ...s.scene!, ...scene } }));
    const cible = { ...E, pos: posDeLaCible };
    return crochetDeRevelation(banc.getState, banc.setState).onRevelation({ ...cible, pos: posDeLaCible && { x: H.pos!.x + posDeLaCible.x, y: H.pos!.y + posDeLaCible.y } }, { op: 'reveler', quoi: 'direction', vers }, 0, { ...CONTEXTE, caster: H });
  };
  it('le Nord suit l’orientation de la carte', () => {
    expect([undefined, 90, 200].flatMap((northDeg) => dites({ northDeg }, 'nord'))).toMatchObject([{ revele: { cap: 'N' } }, { revele: { cap: 'E' } }, { revele: { cap: 'S' } }]);
  });
  it('la cible se dit par son cap, sans distance, et rien d’une cible hors du plan', () => {
    const [vue] = dites({}, 'cible', { x: -3, y: 3 });
    expect(vue).toMatchObject({ sorte: 'revelation', revele: { quoi: 'direction', cap: 'SO' } });
    const [absente] = dites({}, 'cible');
    expect((absente as { revele: object }).revele).not.toHaveProperty('cap');
  });
  it('la direction seule nomme vers quoi, et la nomme toujours', () => {
    const lit = (o: object) => parserSousCatalogue(effetsDeSortSchema, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'reveler', ...o }] } }, CAT).success;
    expect([lit({ quoi: 'direction', vers: 'nord' }), lit({ quoi: 'direction' }), lit({ quoi: 'objet', vers: 'nord' })]).toEqual([true, false, false]);
  });
});

it('le Codex dit chaque clause', () => {
  expect([
    { op: 'rollMutation' }, { op: 'fuiteSansRiposte' }, { op: 'visionNocturne', facteur: 2 }, { op: 'gainMultiplie', soin: true, facteur: 2 },
    { op: 'copierCaracteristique', characteristics: ['force'], contre: 'cibleDuSort' }, { op: 'reveler', quoi: 'direction', vers: 'nord' }, { op: 'reveler', quoi: 'direction', vers: 'cible' },
    { op: 'restriction', gating: { ambitions: ['ambition-courte'] } },
  ].map((o) => humanizeOp(o as GameOp, CAT))).toEqual([
    'subit une mutation du corps ou de l’esprit, tirée selon son espèce (le temps du Sort)',
    'peut fuir sans donner ni Avantage ni attaque gratuite à l’adversaire',
    's’il a déjà la Vision nocturne, en multiplie la portée par 2',
    'regagne 2 fois les Blessures qu’on lui rend',
    'prend les Caractéristiques de la cible du Sort dans les Tests qui l’opposent à elle : Force',
    'révèle au lanceur la direction du Nord',
    'révèle au lanceur la direction de la cible',
    'ne peut plus choisir une Ambition (Ambition à court terme)',
  ]);
});
