/** Les ressources du bord, l’équipage recueilli et les pertes au port. */
import { nombreDInscrits, shipboardSouls, posteDuMembre } from './registresDuBord';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { applyEffects } from './effets/effets';
import { finalizePortArrivalTo, runSeaDay } from './voyageEnMer/journee';
import { opsDeRetourDEquipage } from './navireOps';
import { vivreLEscale } from './evenementDePort.testkit';
import { avanceEtapeCascade, draineCascade, draineEtapes, tomberLesDes } from './cascade.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { daysPerYear, MINUTES_PER_DAY } from '../engine/clock';
import { type Flow } from '../engine/flowCore';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { Combatant } from '../engine/types';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { perdreUnMembreDuBord } from './shipCrew';
import { t } from '../i18n';
import { weeklyCrewWageBrass } from '../engine/crewMorale';
import { faitsDe, type FaitApplique } from '../engine/faits';
import { humanizeFlow } from './codex/mots/flux';
import { recruterLEquipage, rolesRecrutables } from './portFlow';
import { chargeDuNavireDeCampagne, nomDuNavire } from './carriers';
import { rationsDuVivre } from '../engine/provisions';
import { quantitesDeCale } from '../engine/caleDeTest.testkit';
import { setVesselSchema, adjustVesselSchema } from '../data/schemas/defs-scenes/variantesDEffet';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { texteRedige } from '../hote/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDe } from '../engine/moralDeTest.testkit';
import { idDuTest, testAvec } from './testDeScene.testkit';
import { BISCUITS, carte, etatFrais, FRAIS, get, opDeScene, poserLeBanc, poserLesEvenements, PRESERVEE, seaEvents, set, vivres } from '../navireFlow.testkit';

poserLeBanc();

describe('Ressources de bord en grammaire (#1652 lot 3 — MDG 79)', () => {
  beforeEach(etatFrais);

  function jour(evenement: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  }
  const consequence = (id: string) => seaEvents.boardEvents.entries.find((e) => e.id === id)?.consequence;
  const consequenceDeBord = (id: string, c: Flow) =>
    poserLesEvenements('boardEvents', seaEvents.boardEvents.entries.map((e) => (e.id === id ? { ...e, consequence: c } : e)));
  const surLeNavire = (ops: unknown[]): Effect => ({ type: 'ops', on: 'navire', ops } as never);
  const ration = (uid: string) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid });
  const rations = (h: Combatant): number => (h.items ?? []).filter((it) => it.trappingId === 'ration').length;

  it('la donnée porte la RAW : débris 1d100, épave 2d100 sur décision ; pénurie la moitié ; manne 1d10 jours et +2d10 Moral', () => {
    const navire = (ops: unknown[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops } });
    expect(consequence('debris-marins')).toEqual({ kind: 'choix', invite: 'Repêcher les caisses', options: [{ id: 'oui', label: 'Oui', flow: navire([{ op: 'cargaison', enc: { dice: { n: 1, sides: 100 } } }]) }, { id: 'non', label: 'Non' }] });
    expect(consequence('vaisseau-fantome-figurativement')).toEqual({ kind: 'choix', invite: 'Monter à bord', options: [{ id: 'oui', label: 'Oui', flow: navire([{ op: 'cargaison', enc: { dice: { n: 2, sides: 100 } } }]) }, { id: 'non', label: 'Non' }] });
    expect(consequence('penurie-de-nourriture')).toEqual(navire([{ op: 'provisions', gateesPct: 50 }]));
    expect(consequence('manne-de-manann')).toEqual(navire([
      { op: 'provisions', jours: { dice: { n: 1, sides: 10 } }, vivre: { id: FRAIS } },
      { op: 'jauge', jauge: { id: 'moral-d-equipage' }, delta: { sign: 1, dice: { n: 2, sides: 10 } } },
    ]));
  });

  it.each([['debris-marins'], ['vaisseau-fantome-figurativement']])('%s : repêcher charge une cargaison tirée, à son prix de base (MDG 79 l.83, MDG 79 l.89)', (id) => {
    const c = consequence(id) as Extract<Flow, { kind: 'choix' }>;
    consequenceDeBord(id, { ...c, options: c.options.map((o, i) => (i ? o : { ...o, flow: { kind: 'effet', effet: surLeNavire([{ op: 'cargaison', enc: 37 }]) as never } })) });
    jour(id);
    expect(get().pendingCascade?.participants.some((s) => s.kind === 'choixDeFlux')).toBe(true);
    expect(get().vessel!.cargo ?? []).toHaveLength(0);
    avanceEtapeCascade(get, undefined, () => 'oui');
    draineCascade(get);
    expect(get().vessel!.cargo).toEqual([expect.objectContaining({ enc: 37, basePriceGold: expect.any(Number) })]);
    expect(get().vessel!.cargo![0].basePriceGold).toBeGreaterThan(0);
  });

  it('débris marins : renoncer ne charge rien (« Si vous les repêchez », MDG 79 l.83)', () => {
    jour('debris-marins');
    avanceEtapeCascade(get, undefined, () => 'non');
    expect(get().vessel!.cargo ?? []).toHaveLength(0);
  });

  it('pénurie de nourriture : la moitié des provisions à bord, chaque vivre de la cale ET les rations des héros, est gâtée, arrondie par vivre (MDG 74 l.39-40)', () => {
    const [a, b, c] = get().party;
    set({
      party: [{ ...a, items: [ration('r1'), ration('r2'), ration('r3'), ration('r4')] }, { ...b, items: [ration('r5'), ration('r6'), ration('r7')] }, { ...c, items: [] }],
      vessel: { ...get().vessel!, provisions: vivres({ [FRAIS]: 41, [PRESERVEE]: 7, [BISCUITS]: 1 }) },
    });
    const debut = get().journal.length;
    applyEffects(get, set, [surLeNavire([{ op: 'provisions', gateesPct: 50 }])]);
    expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [FRAIS]: 21, [PRESERVEE]: 4, [BISCUITS]: 1 });
    expect(get().party.map(rations)).toEqual([2, 2, 0]);
    const coque = get().vessel!.uid;
    const vivre = (f: FaitApplique) => (f.genre === 'possession' && 'trapping' in f.objet ? f.objet.trapping : null);
    expect(faitsDe(get().journal.slice(debut)).flatMap((f) => (f.genre === 'possession' ? [[f.cible, vivre(f), f.valeur, f.total]] : [])),
      'un fait par héros, ses rations gâtées, puis un par vivre de la cale sur la coque, son reste compté')
      .toEqual([[a.id, expect.anything(), -2, undefined], [b.id, expect.anything(), -1, undefined], [coque, FRAIS, -20, 21], [coque, PRESERVEE, -3, 4]]);
  });

  it('pénurie de nourriture sans vivres d’équipage suivis : seules les rations des héros se gâtent', () => {
    const [a, ...reste] = get().party;
    set({ party: [{ ...a, items: [ration('r1'), ration('r2')] }, ...reste] });
    applyEffects(get, set, [surLeNavire([{ op: 'provisions', gateesPct: 50 }])]);
    expect(get().vessel!.provisions).toBeUndefined();
    expect(rations(get().party[0])).toBe(1);
  });

  it('manne de Manann : de quoi nourrir l’équipage N jours en vivres frais, une ration par marin et par jour (MDG 79 l.95 ; MDG 76 l.5)', () => {
    set({ vessel: { ...get().vessel!, provisions: vivres({ [PRESERVEE]: 5 }) } });
    const equipage = shipboardSouls(get()).crew;
    expect(equipage).toBeGreaterThan(0);
    applyEffects(get, set, [surLeNavire([{ op: 'provisions', jours: 3, vivre: { id: FRAIS } }])]);
    expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [PRESERVEE]: 5, [FRAIS]: 3 * equipage });
  });

  it('manne de Manann jouée en mer : des vivres frais entrent en cale et le Moral monte (MDG 79 l.95)', () => {
    set({ vessel: { ...get().vessel!, provisions: vivres({}) } });
    jour('manne-de-manann');
    const frais = rationsDuVivre(get().vessel!.provisions ?? [], FRAIS);
    expect(frais).toBeGreaterThan(0);
    expect(faitsDe(get().journal)).toContainEqual(expect.objectContaining({
      genre: 'possession', cible: get().vessel!.uid, objet: expect.objectContaining({ trapping: FRAIS }), valeur: frais, total: frais,
    }));
    expect(moralDe(get().vessel).score).toBeGreaterThan(75);
  });

  it('un vivre hors de la liste de la cale est refusé au parse, op comme effet de scène (MDG 76 l.11-18)', () => {
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', jours: 2, vivre: { id: FRAIS } }, get().catalogue).success).toBe(true);
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', jours: 2, vivre: { id: 'tonneau-d-eau-douce' } }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', rations: 2, vivre: { id: 'ration' } }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', rations: 2 }, get().catalogue).success).toBe(false);
    for (const id of ['diligence', 'navire-inconnu']) {
      const r = parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id } }, get().catalogue);
      expect(r.error?.issues).toEqual([expect.objectContaining({
        path: ['navire', 'id'], message: expect.stringContaining('catalogue des navires'),
      })]);
    }
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS }, provisions: 10 }, get().catalogue).success).toBe(true);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: 'tonneau-d-eau-douce' }, provisions: 10 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: 'biscuits-de-mre' }, provisions: 10 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', vivre: { id: 'tonneau-d-eau-douce' }, provisions: 10 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: 'ration' }, provisions: 10 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', jours: 3, vivre: { id: 'nourriture-course-journee' } }, get().catalogue).success).toBe(false);
  });

  it('un effet de navire pose un vivre ET ses rations : l’un sans l’autre est refusé et nomme le champ manquant (MDG 76 l.11-18)', () => {
    const sansVivre = parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, provisions: 40 }, get().catalogue);
    expect(sansVivre.success).toBe(false);
    expect(sansVivre.error!.issues.map((i) => i.message).join(' ')).toContain('« vivre »');
    const sansRations = parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', vivre: { id: FRAIS } }, get().catalogue);
    expect(sansRations.success).toBe(false);
    expect(sansRations.error!.issues.map((i) => i.message).join(' ')).toContain('« provisions »');
    expect(parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', provisions: 3 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS } }, get().catalogue).success).toBe(false);
  });

  it('une op `provisions` hors de sa forme est refusée au parse, et `jours` sans `vivre` nomme le champ manquant', () => {
    const sansVivre = parserSousCatalogue(opDeScene, { op: 'provisions', jours: 3 }, get().catalogue);
    expect(sansVivre.success).toBe(false);
    expect(sansVivre.error!.issues.map((i) => i.message).join(' ')).toContain('« vivre »');
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', gateesPct: 50, vivre: { id: BISCUITS } }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', vivre: { id: BISCUITS }, provisions: 'dix' }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', vivre: { id: BISCUITS }, provisions: { [BISCUITS]: 30 } }, get().catalogue).success).toBe(false);
  });

  it('les vivres posés par setVessel/adjustVessel sont des rations entières, jamais négatives (MDG 76 l.11-18)', () => {
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS }, provisions: 0 }, get().catalogue).success).toBe(true);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS }, provisions: -5 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(setVesselSchema, { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS }, provisions: 2.5 }, get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(adjustVesselSchema, { type: 'adjustVessel', vivre: { id: FRAIS }, provisions: -1 }, get().catalogue).success).toBe(false);
  });

  it('setVessel pose un vivre, l’op `rations` en ajoute un autre, adjustVessel pose la valeur du seul vivre nommé', () => {
    applyEffects(get, set, [
      { type: 'setVessel', navire: { id: 'cogue' }, vivre: { id: BISCUITS }, provisions: 40 } as never,
      { type: 'ops', on: 'navire', ops: [{ op: 'provisions', rations: 12, vivre: { id: FRAIS } }] } as never,
    ]);
    expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 40, [FRAIS]: 12 });
    const debut = get().journal.length;
    applyEffects(get, set, [{ type: 'adjustVessel', vivre: { id: FRAIS }, provisions: 3 } as never]);
    expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [BISCUITS]: 40, [FRAIS]: 3 });
    expect(faitsDe(get().journal.slice(debut))).toEqual([expect.objectContaining({ genre: 'possession', cible: get().vessel!.uid, objet: expect.objectContaining({ trapping: FRAIS }), valeur: -9, total: 3 })]);
  });

  it('setVessel au lieu portuaire du groupe pose le navire à quai : l’embauche y est acceptée (MDG 79 l.50)', () => {
    set({ vessel: null, ...avecLaPosition(get(), { lieu: lieuDeTest('B') }) });
    applyEffects(get, set, [{ type: 'setVessel', navire: { id: 'cogue' } } as never]);
    expect(get().vessel!.escale).toBe('B');
    const role = rolesRecrutables()[0]!.id;
    recruterLEquipage(get, set, role);
    expect(get().vessel!.crew).toEqual([{ role: role, count: 1 }]);
  });

  it('setVessel hors d’un lieu portuaire pose le navire hors de tout quai (MDG 79 l.50)', () => {
    set({ vessel: null, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }) });
    applyEffects(get, set, [{ type: 'setVessel', navire: { id: 'cogue' } } as never]);
    expect(get().vessel).not.toHaveProperty('escale');
  });

  it('la pénurie gâte chaque vivre du lot le plus vieux au plus jeune (MDG 79 l.67)', () => {
    const now = get().gameTime;
    set({ vessel: { ...get().vessel!, provisions: [{ vivre: FRAIS, entre: now, rations: 10 }, { vivre: FRAIS, entre: now - 2 * MINUTES_PER_DAY, rations: 10 }] } });
    applyEffects(get, set, [surLeNavire([{ op: 'provisions', gateesPct: 50 }])]);
    expect(get().vessel!.provisions).toEqual([{ vivre: FRAIS, entre: now, rations: 10 }]);
  });

  it('adjustVessel embarque l’écart daté de maintenant, sans rajeunir le vieux frais, et retire du plus vieux au plus jeune (MDG 76 l.5)', () => {
    const now = get().gameTime, vieux = now - 2 * MINUTES_PER_DAY;
    set({ vessel: { ...get().vessel!, provisions: [{ vivre: FRAIS, entre: vieux, rations: 10 }] } });
    applyEffects(get, set, [{ type: 'adjustVessel', vivre: { id: FRAIS }, provisions: 15 } as never]);
    expect(get().vessel!.provisions).toEqual([{ vivre: FRAIS, entre: vieux, rations: 10 }, { vivre: FRAIS, entre: now, rations: 5 }]);
    applyEffects(get, set, [{ type: 'adjustVessel', vivre: { id: FRAIS }, provisions: 4 } as never]);
    expect(get().vessel!.provisions).toEqual([{ vivre: FRAIS, entre: now, rations: 4 }]);
  });

  it('adjustVessel sur une cale non suivie active le suivi du vivre nommé', () => {
    expect(get().vessel!.provisions).toBeUndefined();
    applyEffects(get, set, [{ type: 'adjustVessel', vivre: { id: PRESERVEE }, provisions: 8 } as never]);
    expect(quantitesDeCale(get().vessel!.provisions)).toEqual({ [PRESERVEE]: 8 });
  });

  it('manne de Manann sans vivres d’équipage suivis : le journal le dit, le Moral monte quand même', () => {
    jour('manne-de-manann');
    expect(get().vessel!.provisions).toBeUndefined();
    expect(get().journal).toContainEqual({ sorte: 'sansObjet', nom: nomDuNavire(get().vessel!), raison: { op: 'provisions', suivi: 'vivres' } });
    expect(moralDe(get().vessel).score).toBeGreaterThan(75);
  });
});

describe('Équipage recueilli et pertes au port (#1652 lot 3 — MDG 78-81, valeurs maison du 2026-11-07)', () => {
  beforeEach(etatFrais);

  function jour(evenement: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carte.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: evenement } } });
    runSeaDay(get, set);
  }
  const consequence = (id: string, table: 'boardEvents' | 'portEvents' = 'boardEvents') => (table === 'boardEvents' ? seaEvents.boardEvents.entries : seaEvents.portEvents.entries).find((e) => e.id === id)?.consequence;
  const surLeNavire = (ops: unknown[]): Effect => ({ type: 'ops', on: 'navire', ops } as never);
  /** La cogue de départ (15 inscrits) moins `n` inscrits. */
  const perdus = (n: number) => set({ vessel: { ...get().vessel!, crew: n < 15 ? [{ role: 'mousse', count: 15 - n }] : [] } });
  const inscrits = () => nombreDInscrits(get().vessel!);
  /** La cale de la cogue à son plafond dur (Contenance 300 × 150 %). */
  const calePleine = () => set({ vessel: { ...get().vessel!, cargo: [{ uid: 'plein', cargoId: 'bois-mer', enc: 450, basePriceGold: 1 }] } });
  /** Lance le Test ouvert par le flux, en pose l'issue, puis le valide. */
  const joueLeTest = (reussi: boolean) => {
    get().jetLancer('cascade', idDuTest(get()));
    set({ pendingCascade: testAvec(get(), { roll: reussi ? 1 : 99, success: verdictFixe(reussi), sl: drFixe(reussi ? 1 : -3) }) });
    get().jetValider('cascade');
  };

  it('Message dans une bouteille : secourir le naufragé, un marin de plus (MDG 79 l.81)', () => {
    perdus(3);
    jour('message-dans-une-bouteille');
    avanceEtapeCascade(get, undefined, () => 'oui');
    expect(inscrits()).toBe(13);
  });

  it('Message dans une bouteille : renoncer ne change rien', () => {
    perdus(3);
    jour('message-dans-une-bouteille');
    avanceEtapeCascade(get, undefined, () => 'non');
    expect(inscrits()).toBe(12);
  });

  it.each([
    { recrue: { role: { id: 'navigateur' } }, raison: { op: 'equipage', role: 'navigateur' } },
    { recrue: {}, raison: { op: 'equipage' } },
  ] as const)('un recueilli sans place à bord ni dans la cale avant son plafond dur n’embarque pas, et le journal le dit sans objet ($raison) (MDG 54 l.21, l.73-76)', ({ recrue, raison }) => {
    calePleine();
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 1, ...recrue, sansSolde: 'jusquAuPort' }])]);
    expect(inscrits()).toBe(15);
    expect(get().vessel!.recueillisSansSolde).toBeUndefined();
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: nomDuNavire(get().vessel!), raison }]);
  });

  it('au-delà de l’Équipage, les recueillis embarquent en surnombre jusqu’au plafond dur de la cale (MDG 54 l.21, l.73-76)', () => {
    // 3 héros et 15 inscrits occupent les 15 places et 18 Enc de cale ; 270 Enc de cargaison.
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'l', cargoId: 'bois-mer', enc: 270, basePriceGold: 1 }] } });
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 3, sansSolde: 'jusquAuPort' }])]);
    expect(get().vessel!.recueillisSansSolde).toEqual([{ role: 'mousse', count: 3 }]);
    expect(chargeDuNavireDeCampagne(get(), get().catalogue)).toBe(306);
  });

  it('recueil multiple : le registre reçoit seulement les marins qui ont pu embarquer, et le journal dit le reste sans objet (MDG 54 l.21, l.73-76)', () => {
    perdus(4); // 3 héros et 11 inscrits : une place d’Équipage, la cale à son plafond dur
    calePleine();
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 3, role: { id: 'navigateur' }, sansSolde: 'jusquAuPort' }])]);
    expect(get().vessel).toMatchObject({ crew: [{ role: 'mousse', count: 11 }], recueillisSansSolde: [{ role: 'navigateur', count: 1 }] });
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: nomDuNavire(get().vessel!), raison: { op: 'equipage', role: 'navigateur' } }]);
  });

  it('une perte d’équipage retire des marins à l’effectif', () => {
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: -2 }])]);
    expect(inscrits()).toBe(13);
  });

  it('une perte tirée entre deux postes : le dé du nombre, puis celui des postes, l’op suivante après eux (MDG 79 l.81, l.164 ; #7587)', () => {
    set({ vessel: { ...get().vessel!, crew: [{ role: 'mousse', count: 3 }, { role: 'navigateur', count: 3 }] } });
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: { times: { of: { dice: { n: 1, sides: 4 } }, facteur: -1 } } }, { op: 'equipage', delta: -1 }])]);
    expect(inscrits()).toBe(6);
    const faces = [2, 1, 4];
    expect(draineEtapes(get, 10, () => faces.shift()).map((e) => e.de?.spec)).toEqual([{ n: 1, sides: 4 }, { n: 1, sides: 6 }, { n: 1, sides: 4 }]);
    expect(get().vessel!.crew).toEqual([{ role: 'mousse', count: 2 }, { role: 'navigateur', count: 1 }]);
  });

  it('la perte des derniers marins vide les deux registres et annule la solde', () => {
    set({ vessel: { ...get().vessel!,
      crew: [{ role: 'timonier', count: 2 }], recueillisSansSolde: [{ role: 'navigateur', count: 1 }],
    } });
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: -3 }])]);
    expect(get().vessel).toMatchObject({ crew: [], recueillisSansSolde: [] });
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBe(0);
  });

  it('un recueilli sans solde au rôle par défaut sert sans paie : la solde hebdomadaire ne bouge pas (MDG 79 l.85)', () => {
    perdus(5);
    const solde = weeklyCrewWageBrass(get().vessel!.crew);
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 2, sansSolde: 'jusquAuPort' }])]);
    expect(inscrits()).toBe(12);
    expect(get().vessel!.recueillisSansSolde?.reduce((n, h) => n + h.count, 0)).toBe(2);
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBe(solde);
  });

  it('une table d’ops de navire se tire à la portée du navire (MDG 79 l.85)', () => {
    perdus(5);
    applyEffects(get, set, [surLeNavire([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [{ op: 'equipage', delta: 2 }] }] }])]);
    tomberLesDes(get);
    expect(inscrits()).toBe(12);
  });

  it('Canot : le rescapé au rôle sert sans solde jusqu’au prochain port, puis rejoint l’équipage payé (MDG 79 l.85)', () => {
    perdus(15);
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 1, role: { id: 'navigateur' }, sansSolde: 'jusquAuPort' }])]);
    expect(get().vessel!.recueillisSansSolde).toEqual([{ role: 'navigateur', count: 1 }]);
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBe(0);
    finalizePortArrivalTo(get, set, carte.places[1], true);
    expect(get().vessel!.recueillisSansSolde).toBeUndefined();
    expect(get().vessel!.crew).toEqual([{ role: 'navigateur', count: 1 }]);
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBeGreaterThan(0);
  });

  it('un recueilli à terme coexiste au même rôle avec un recueilli jusqu’au port : chacun garde son terme, l’accostage n’engage que le second (MDG 79 l.81, l.85)', () => {
    perdus(15);
    const jusqua = get().gameTime + daysPerYear(get().catalogue) * MINUTES_PER_DAY;
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 1, role: { id: 'vigie' }, sansSolde: { ans: 1 } }])]);
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 1, role: { id: 'vigie' }, sansSolde: 'jusquAuPort' }])]);
    expect(get().vessel!.recueillisSansSolde).toEqual([{ role: 'vigie', count: 1, jusqua }, { role: 'vigie', count: 1 }]);
    finalizePortArrivalTo(get, set, carte.places[1], true);
    expect(get().vessel).toMatchObject({ crew: [{ role: 'vigie', count: 1 }], recueillisSansSolde: [{ role: 'vigie', count: 1, jusqua }] });
  });

  it('au terme de son service sans solde, le recueilli rejoint l’équipage payé, et le journal le dit (MDG 79 l.81, l.85)', () => {
    perdus(15);
    applyEffects(get, set, [surLeNavire([{ op: 'equipage', delta: 2, role: { id: 'vigie' }, sansSolde: 3 }])]);
    get().avancerLHorloge(3 * MINUTES_PER_DAY - 1);
    expect(get().vessel!.recueillisSansSolde).toEqual([{ role: 'vigie', count: 2, jusqua: expect.any(Number) }]);
    expect(weeklyCrewWageBrass(get().vessel!.crew)).toBe(0);
    get().avancerLHorloge(1);
    expect(get().vessel!.recueillisSansSolde).toBeUndefined();
    expect(get().vessel!.crew).toEqual([{ role: 'vigie', count: 2 }]);
    expect(faitsDe(get().journal)).toContainEqual(expect.objectContaining({ genre: 'equipage', raison: 'engage', valeur: 2 }));
  });

  it('la mort d’un recueilli à terme retire sa ligne, pas celle du recueilli jusqu’au port au même rôle (MDG 79 l.81, l.85)', () => {
    perdus(15);
    set({ vessel: { ...get().vessel!, recueillisSansSolde: [{ role: 'vigie', count: 1, jusqua: 9 * MINUTES_PER_DAY }, { role: 'vigie', count: 2 }] } });
    const poste = posteDuMembre(get(), 0);
    expect(poste).toEqual({ role: 'vigie', registre: 'recueillisSansSolde', jusqua: 9 * MINUTES_PER_DAY });
    perdreUnMembreDuBord(get, set, poste);
    expect(get().vessel!.recueillisSansSolde).toEqual([{ role: 'vigie', count: 2 }]);
  });

  it('un recueilli à terme enlevé revient pour les jours qui lui restent (MDG 79 l.81, l.164)', () => {
    const avant = { recueillisSansSolde: [{ role: 'vigie', count: 1, jusqua: 10 * MINUTES_PER_DAY }, { role: 'vigie', count: 1 }] };
    expect(opsDeRetourDEquipage(avant, { recueillisSansSolde: [] }, 2, 4 * MINUTES_PER_DAY, get().catalogue)).toEqual([
      { op: 'equipage', delta: 1, role: { id: 'vigie' }, sansSolde: 6 },
      { op: 'equipage', delta: 1, role: { id: 'vigie' }, sansSolde: 'jusquAuPort' },
    ]);
  });

  it('le codex dit le terme d’un service sans solde (MDG 79 l.81, l.85)', () => {
    const terme = (sansSolde: unknown) => humanizeFlow({ kind: 'effet', effet: surLeNavire([{ op: 'equipage', delta: 1, sansSolde }]) }, []);
    expect(terme('jusquAuPort')).toContain(t('codex.op.equipage.sansSolde', { terme: t('codex.op.equipage.jusquAuPort') }));
    expect(terme({ ans: 1 })).toContain(t('codex.op.equipage.sansSolde', { terme: t('codex.op.pendantJours', { n: daysPerYear(), s: 's' }) }));
  });

  it('un recueilli racheté à 399 jours et 1 heure de son terme se lit pour 400 jours entiers (MDG 79 l.81, l.164)', () => {
    const avant = { recueillisSansSolde: [{ role: 'vigie', count: 1, jusqua: 399 * MINUTES_PER_DAY + 60 }] };
    const retour = opsDeRetourDEquipage(avant, { recueillisSansSolde: [] }, 1, 0, get().catalogue);
    expect(humanizeFlow({ kind: 'effet', effet: surLeNavire(retour) }, []))
      .toContain(t('codex.op.equipage.sansSolde', { terme: t('codex.op.pendantJours', { n: 400, s: 's' }) }));
  });

  it('Passager clandestin repéré (Perception Complexe réussie) : le garder à bord l’engage (MDG 79 l.176)', () => {
    perdus(2);
    poserLesEvenements('portEvents', seaEvents.portEvents.entries.map(({ min, max, id, label, desc, source }) => ({ min, max, id, label, desc, source, consequence: consequence('passager-clandestin', 'portEvents') })));
    vivreLEscale(get, set, carte.places[1]);
    joueLeTest(true);
    avanceEtapeCascade(get, undefined, () => 'oui');
    tomberLesDes(get);
    expect(inscrits()).toBe(14);
  });

  it('Passager clandestin non repéré : sa présence se découvre après 1d10 jours de voyage, et il rejoint l’équipage alors (MDG 79 l.176)', () => {
    perdus(2);
    poserLesEvenements('portEvents', seaEvents.portEvents.entries.map(({ min, max, id, label, desc, source }) => ({ min, max, id, label, desc, source, consequence: consequence('passager-clandestin', 'portEvents') })));
    vivreLEscale(get, set, carte.places[1]);
    joueLeTest(false);
    tomberLesDes(get);
    expect(inscrits()).toBe(13);
    const [{ executeAt }] = get().scheduledEffects;
    const jours = (executeAt - get().gameTime) / MINUTES_PER_DAY;
    expect(jours).toBeGreaterThanOrEqual(1);
    expect(jours).toBeLessThanOrEqual(10);
    poserLesEvenements('portEvents', seaEvents.portEvents.entries.map(({ min, max, id, label, desc, source }) => ({ min, max, id, label, desc, source })));
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('B'), lieuDeTest('A'), carte.routes[0], { cadence: 'jourParJour' })! });
    get().avancerLHorloge(executeAt - get().gameTime - 1);
    expect(inscrits()).toBe(13);
    get().avancerLHorloge(1);
    draineCascade(get);
    expect(inscrits()).toBe(14);
    expect(get().journal.map((e) => texteRedige(e))).toContain('vous découvrez sa présence');
  });

  it('Gangs des quais : 2d10 Enc perdus au prochain déchargement, levés à l’accostage suivant (MDG 79 l.169)', () => {
    expect(consequence('gangs-des-quais', 'portEvents')).toEqual({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'cargaison', perteAuDechargement: { dice: { n: 2, sides: 10 } } }] } });
    applyEffects(get, set, [surLeNavire([{ op: 'cargaison', perteAuDechargement: 7 }])]);
    expect(get().vessel!.perteAuDechargement).toBe(7);
    poserLesEvenements('portEvents', seaEvents.portEvents.entries.map(({ min, max, id, label, desc, source }) => ({ min, max, id, label, desc, source })));
    finalizePortArrivalTo(get, set, carte.places[1], true);
    expect(get().vessel!.perteAuDechargement).toBeUndefined();
  });
});
