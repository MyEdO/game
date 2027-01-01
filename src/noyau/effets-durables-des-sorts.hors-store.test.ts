/**
 * Ce qu'un Sort laisse derrière lui : ses effets de déplacement, sa durée au calendrier, sa cadence sur qui n'est pas du
 * groupe, les malus restreints et durables qu'il pose, et qui peut le relancer ou le lever. LDB 46 l.122, l.163 ;
 * LDB 48 l.645 ; LDB 43 l.70 ; LDB 47 l.309 ; EDO 84 l.51-229 ; CRB 065 l.17 ; VDM 12 l.33
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { findSpellById, type SpellData } from '../data';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { spellDurationSchema } from '../data/schemas/grammaire/valeurs/plages';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { dawnMinute, fromDate, MINUTES_PER_DAY, toDate } from '../engine/clock';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { combatTestPenalty } from '../engine/porteeDUnTest';
import type { Flow, TriggeredEffect } from '../engine/flowCore';
import { durationClockMinutes } from '../engine/magic';
import { lignesDuTestDeMagie } from '../engine/testDeMagie';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { testValue } from '../engine/skills';
import { formatSpellDuration } from '../engine/spellRangeFormat';
import { sommeDesModificateursDR, type Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { donnerUnTourNeuf, heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { buildAiInput } from './combat/vueIA';
import { crochetDeTeleportation, poserLeTeleporte } from './combat/crochets';
import { poserLeRecul } from './combat/coup';
import { refusDuLancer } from './combat/incantation';
import { runEnemyAI } from './combat/tourDeLIA';
import { cloturer } from './effets/suites';
import { magieDuLieu } from './magieDuLieu';
import { fireTriggers } from './declenchement';
import { refusDuRituel } from './rituelFlow';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

const effet = (on: 'target' | 'caster', ...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on, ops } }) as Flow;
const perte = (amount: number): GameOp => ({ op: 'wounds', amount, ignoreTB: true, ignoreAP: true }) as GameOp;
const declenche = (trigger: string, flow: Flow, plus: object = {}): GameOp => ({ op: 'effetsDeclenches', effects: [{ trigger, on: 'soi', flow, ...plus } as unknown as TriggeredEffect] }) as GameOp;
const { variants: _v, ...BASE } = findSpellById('alerte')! as SpellData & { variants?: unknown };
const sort = (id: string, plus: object): SpellData => ({ ...BASE, id, label: `Sort ${id}`, duration: { kind: 'rounds', value: 5 }, effects: effet('target', { op: 'testMod', amount: 10 } as GameOp), ...plus }) as unknown as SpellData;
const EPREUVE: Flow = { kind: 'si', condition: { kind: 'maladresse' }, alors: effet('caster', { op: 'condition', id: { id: COND.assourdi } } as GameOp) } as Flow;
const S = 'essai-durable';
const SORTS = [sort(S, {}), sort('essai-rituel', { famille: 'arcane', ritual: { type: 'Feu', domains: ['feu'], xp: 0 }, echec: EPREUVE })];
const CAT = catalogueAvec({ 'spells.json': SORTS }, catalogueDuBanc(SANS_DEROUTE).composition);
const CAT_5E = catalogueAvec({ 'spells.json': SORTS }, { regles: SANS_DEROUTE, coeur: '5e' });

let banc: Banc;
let H: Combatant;
let E: Combatant;
const lu = (id: string) => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
function ouvrir(catalogue = CAT): void {
  banc = ouvrirLeBanc({ catalogue });
  seedBattleRng(42);
  const duel = heroFaceAUnEnnemi(banc, testScene());
  donnerUnTourNeuf(banc, duel.H.id);
  H = lu(duel.H.id);
  E = lu(duel.E.id);
  for (const c of [H, E]) {
    c.engagedWith = [];
    poserLesBlessures(c, blessuresDeBase(1000, 1000, c));
    c.skills = [...c.skills, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }];
  }
}
beforeEach(() => ouvrir());
const ctx = (plus: Partial<OpsCtx> = {}): OpsCtx => ({
  idNeuf: banc.getState().forgerUnId, caster: H, auteurId: H.id, now: banc.getState().gameTime, label: 'Sort durable', catalogue: CAT, defaultDurationRounds: 5,
  sourceSpellId: S, sourceSpell: { spellId: S, ni: 1, casterId: H.id, label: 'Sort durable' }, source: { kind: 'sort', id: S }, ...plus,
});
const poser = (c: Combatant, op: GameOp, plus?: Partial<OpsCtx>) => applyOps(c, [op], ctx(plus));
const perdu = (id: string) => 1000 - lu(id).wounds.current;

describe('`onDeplacement` : le porteur vient de se déplacer de lui-même (LDB 48 l.645)', () => {
  const EPINE = declenche('onDeplacement', effet('target', perte(7)));
  const loinDe = (c: Combatant) => { c.pos = { x: 10, y: 14 }; };

  it('la marche d’un héros le joue une fois, et ne s’annule plus', () => {
    loinDe(E);
    poser(H, EPINE);
    donnerUnTourNeuf(banc, H.id, { movedPreAction: false });
    const dest = { x: H.pos!.x - 2, y: H.pos!.y };
    for (let tap = 0; tap < 2; tap++) banc.getState().cliquerLaCase(dest);
    expect(lu(H.id).pos).toMatchObject(dest);
    expect(perdu(H.id)).toBe(7);
    banc.getState().annulerLeDeplacement();
    expect([lu(H.id).pos!.x, perdu(H.id)]).toEqual([dest.x, 7]);
  });

  it('la Course d’un ennemi le joue une fois', () => {
    E.pos = { x: 17, y: 10 };
    H.pos = { x: 5, y: 10 };
    poser(E, EPINE);
    donnerUnTourNeuf(banc, E.id);
    runEnemyAI(banc.getState, banc.setState, E.id);
    banc.reprendreLesEnAttente();
    const allures = banc.getState().battle!.log.flatMap((l) => (l.entree.sorte === 'geste' ? [l.entree.geste.verbe] : []));
    expect(allures).toContain('courir');
    expect(perdu(E.id)).toBe(7);
  });

  it('la marche ou la Charge d’un ennemi le joue une fois', () => {
    E.pos = { x: 4, y: 10 };
    poser(E, EPINE);
    donnerUnTourNeuf(banc, E.id);
    runEnemyAI(banc.getState, banc.setState, E.id);
    banc.reprendreLesEnAttente();
    expect(lu(E.id).pos).not.toMatchObject({ x: 4, y: 10 });
    expect(perdu(E.id) % 7 === 0 && perdu(E.id) > 0, `Blessures perdues : ${perdu(E.id)}`).toBe(true);
  });

  it('repoussé, il ne joue pas', () => {
    poser(E, EPINE);
    const depart = { ...E.pos! };
    const dest = { x: depart.x + 1, y: depart.y };
    expect(poserLeRecul(banc.getState, banc.setState, E, { dest, chemin: [depart, dest] }).bouge).toBe(true);
    expect([lu(E.id).pos!.x, perdu(E.id)]).toEqual([dest.x, 0]);
  });

  it('téléporté, il ne joue pas', () => {
    poser(H, EPINE);
    const depart = { ...H.pos! };
    crochetDeTeleportation(banc.getState, banc.setState).onTeleportation({ op: 'teleport', metres: 20 } as never, 20, H, ctx());
    poserLeTeleporte(banc.getState, banc.setState, { x: depart.x, y: depart.y - 3 });
    expect([lu(H.id).pos!.y, perdu(H.id)]).toEqual([depart.y - 3, 0]);
  });
});

describe('la durée d’un Sort au calendrier (EDO 84 l.51-229)', () => {
  const minutes = (duration: object, now: number) => durationClockMinutes(duration as never, H, now, 0, CAT)!;
  const mois = () => collectionDuCatalogue('calendarMonths', CAT);

  it('« 1 mois » et « 1 an » finissent au même jour, à la même heure ; une semaine a les jours du calendrier', () => {
    const now = fromDate({ annee: 2512, mois: 'sigmarzeit', jour: 12, heure: 9, minute: 30 }, CAT);
    expect(toDate(now + minutes({ kind: 'clock', unite: 'months', value: 1 }, now), CAT)).toMatchObject({ annee: 2512, mois: { id: 'sommerzeit' }, jour: 12, heure: 9, minute: 30 });
    expect(toDate(now + minutes({ kind: 'clock', unite: 'years', value: 1 }, now), CAT)).toMatchObject({ annee: 2513, mois: { id: 'sigmarzeit' }, jour: 12, heure: 9, minute: 30 });
    expect(minutes({ kind: 'clock', unite: 'weeks', value: 2 }, now)).toBe(2 * collectionDuCatalogue('calendarWeekdays', CAT).length * MINUTES_PER_DAY);
  });

  it('un mois plus court finit à son dernier jour, et l’année tourne', () => {
    const dernier = mois().length - 1;
    const now = fromDate({ annee: 2512, mois: mois()[dernier].id, jour: mois()[dernier].jours, heure: 0, minute: 0 }, CAT);
    const fin = toDate(now + minutes({ kind: 'clock', unite: 'months', value: 1 }, now), CAT);
    expect(fin).toMatchObject({ annee: 2513, mois: { id: mois()[0].id }, jour: Math.min(mois()[dernier].jours, mois()[0].jours) });
  });

  it('« jusqu’au prochain équinoxe » finit au début du premier des jours nommés ; le jour même, au suivant', () => {
    const equinoxes = collectionDuCatalogue('calendarIntercalary', CAT).filter((j) => ['mitterfruhl', 'mittherbst'].includes(j.id));
    expect(equinoxes).toHaveLength(2);
    const duration = { kind: 'prochaineFete', fetes: equinoxes.map(({ id }) => id) };
    expect(parserSousCatalogue(spellDurationSchema, duration, CAT).success).toBe(true);
    expect(formatSpellDuration(duration as never, CAT)).toBe(`Jusqu’à la prochaine fête de ${equinoxes.map(({ label }) => label).join(' ou ')}`);
    const debuts = [2512, 2513].flatMap((year) => equinoxes.map(({ id }) => fromDate({ annee: year, intercalaire: id, heure: 0, minute: 0 }, CAT))).sort((a, b) => a - b);
    const veille = debuts[0] - 60;
    expect(veille + minutes(duration, veille)).toBe(debuts[0]);
    expect(debuts[0] + 60 + minutes(duration, debuts[0] + 60)).toBe(debuts[1]);
    expect(debuts[1] + minutes(duration, debuts[1])).toBe(debuts[2]);
  });

  it('un État « jusqu’à l’aube » part au lever du jour (LDB 43 l.70)', () => {
    poser(E, { op: 'condition', id: { id: COND.assourdi }, jusquALAube: true } as GameOp);
    const pion = garanti(E.conditions.find((c) => c.id === COND.assourdi), COND.assourdi, 'État');
    const fin = Number(JSON.stringify(pion).match(/"jusquA":(\d+)/)?.[1]);
    expect(fin - banc.getState().gameTime).toBeLessThanOrEqual(MINUTES_PER_DAY);
    expect(fin % MINUTES_PER_DAY).toBe(dawnMinute(CAT));
    banc.getState().avancerLHorloge(fin - banc.getState().gameTime);
    expect(stacks(lu(E.id), COND.assourdi)).toBe(0);
  });
});

describe('l’horloge parcourt tout porteur d’un effet daté (LDB 47 l.309)', () => {
  it('un ennemi hors du groupe perd ses Blessures chaque heure, son lanceur aucune', () => {
    poser(E, declenche('onHorloge', effet('target', perte(3)), { tousLes: { minutes: 60 } }), { defaultDurationRounds: undefined, defaultUntilTime: banc.getState().gameTime + 600 });
    banc.getState().avancerLHorloge(180);
    expect([perdu(E.id), perdu(H.id)]).toEqual([9, 0]);
  });

  it('échu, il ne joue plus', () => {
    poser(E, declenche('onHorloge', effet('target', perte(3)), { tousLes: { minutes: 60 } }), { defaultDurationRounds: undefined, defaultUntilTime: banc.getState().gameTime + 90 });
    banc.getState().avancerLHorloge(180);
    expect(perdu(E.id)).toBe(3);
  });
});

describe('le malus posé par un Sort (#6368)', () => {
  it('actif dès sa pose, il survit à la fin du Sort et part à l’échéance tirée', () => {
    const avant = testValue(E, { characteristic: 'agilite' }, undefined, CAT);
    const now = banc.getState().gameTime;
    poser(E, { op: 'testMod', amount: -10, durationMinutes: 45 } as GameOp, { defaultDurationRounds: 1 });
    const malus = () => (lu(E.id).activeEffects ?? []).filter((e) => e.testMod === -10).length;
    expect(malus()).toBe(1);
    expect(E.activeEffects!.find((e) => e.testMod === -10)!.duration).toEqual({ scale: 'clock', until: now + 45 });
    banc.getState().avancerLHorloge(44);
    expect(malus(), 'la fin du Sort l’a laissé').toBe(1);
    banc.getState().avancerLHorloge(2);
    expect([malus(), testValue(lu(E.id), { characteristic: 'agilite' }, undefined, CAT)]).toEqual([0, avant]);
  });
});

describe('le `testMod` restreint posé par une op ne touche que ses Tests (LDB 16 l.29)', () => {
  const malus = (contexte: Parameters<typeof combatTestPenalty>[1]) => combatTestPenalty(E, contexte, CAT);
  it.each([
    ['d’un sens', { sense: 'vue' }, { skill: { id: 'perception' }, sense: 'vue' }, { skill: { id: 'perception' }, sense: 'ouie' }],
    ['d’une Compétence', { skills: [{ id: 'charme' }] }, { skill: { id: 'charme' } }, { skill: { id: 'perception' } }],
    ['hors d’une Compétence', { exceptSkills: [{ id: 'charme' }] }, { skill: { id: 'perception' } }, { skill: { id: 'charme' } }],
    ['d’une maladie', { diseases: ['variole-du-boucher'] }, { skill: { id: 'resistance' }, disease: 'variole-du-boucher' }, { skill: { id: 'resistance' } }],
  ] as const)('%s', (_cas, borne, vise, autre) => {
    poser(E, { op: 'testMod', amount: -20, ...borne } as unknown as GameOp);
    expect([malus(vise), malus(autre)]).toEqual([-20, 0]);
  });

  it('deux Sorts ne se cumulent pas, un Sort restreint et un global compris (LDB 46 l.122)', () => {
    poser(E, { op: 'testMod', amount: -20, skills: [{ id: 'charme' }] } as unknown as GameOp);
    applyOps(E, [{ op: 'testMod', amount: -10 } as GameOp], ctx({ sourceSpellId: 'autre-sort', sourceSpell: { spellId: 'autre-sort', ni: 1, casterId: H.id, label: 'A' }, source: { kind: 'sort', id: 'autre-sort' } }));
    expect([malus({ skill: { id: 'charme' } }), malus({ skill: { id: 'perception' } })]).toEqual([-20, -10]);
  });
});

describe('le DR d’un objet au seul contexte de dissipation', () => {
  it('+2 DR à la dissipation, rien à l’incantation', () => {
    const langue = { id: 'langue', spec: 'magick' };
    applyOps(H, [{ op: 'skillDRBonus', skill: langue, bonus: 2, contexte: 'dissipation' } as unknown as GameOp], ctx({ catalogue: CAT }));
    const dr = (kind: 'dissipation' | 'incantation') => sommeDesModificateursDR(lignesDuTestDeMagie(H, kind, 'porteur', { spell: SORTS[0], env: magieDuLieu(banc.getState(), H) }, CAT));
    expect([dr('dissipation'), dr('incantation')]).toEqual([2, 0]);
  });
});

describe('relancer et lever un Sort', () => {
  const pose = (lanceur: Combatant, cible: Combatant) => applyOps(cible, [{ op: 'testMod', amount: 10 } as GameOp], ctx({ caster: lanceur, auteurId: lanceur.id, sourceSpell: { spellId: S, ni: 1, casterId: lanceur.id, label: 'S' } }));
  const connus = () => buildAiInput(E, banc.getState).spells.map((x) => x.id);

  it.each([['4e', CAT, false], ['5e', CAT_5E, true]] as const)('en %s, l’IA relance ce que le joueur peut relancer (LDB 46 l.122 ; CRB 065 l.17)', (_ed, cat, permis) => {
    ouvrir(cat);
    E.spells = [S];
    expect(connus()).toContain(S);
    pose(E, E);
    expect(connus().includes(S)).toBe(permis);
    expect(refusDuLancer(banc.getState(), E, H, SORTS[0]) === null).toBe(permis);
  });

  it('l’effet à la touche d’une arme enchantée ne lève que le Sort de son lanceur (LDB 46 l.122)', () => {
    for (const casterId of [H.id, 'autre']) applyOps(E, [{ op: 'testMod', amount: -10 } as GameOp], ctx({ sourceSpell: { spellId: S, ni: 1, casterId, label: 'S' } }));
    const arme = garanti(H.weapons.find((w) => w.uid), H.id, 'arme tenue');
    applyOps(H, [{ op: 'augmentWeapon', onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: effet('target', { op: 'leverLEffetDurable', spell: { id: S } } as unknown as GameOp) }] } as unknown as GameOp], ctx());
    const enchantee = garanti(H.weapons.find((w) => w.onHitEffects?.length), arme.uid!, 'arme enchantée');
    fireTriggers(banc.getState, H, 'onHit', { set: banc.setState, victim: E, weapon: enchantee } as never);
    expect((E.activeEffects ?? []).filter((e) => e.testMod === -10).map((e) => e.spell?.casterId)).toEqual(['autre']);
  });

  it('un effet « à la fin des tours » transmet sa durée à ce qu’il pose sur un tiers', () => {
    applyOps(H, [declenche('onDeplacement', effet('target', { op: 'testMod', amount: -5 } as GameOp))], ctx({ defaultDurationRounds: undefined, defaultDuree: { scale: 'tours', left: 2, par: H.id } as never }));
    const porteur = garanti(H.activeEffects?.find((e) => e.effects?.length), S, 'effet porteur');
    expect(porteur.duration.scale).toBe('tours');
    fireTriggers(banc.getState, H, 'onDeplacement', { set: banc.setState } as never);
    expect(H.activeEffects!.find((e) => e.testMod === -5)?.duration).toEqual(porteur.duration);
  });
});

describe('un Rituel passe la porte de l’incantation (VDM 12 l.33)', () => {
  const RITUEL = SORTS[1];
  it('déjà actif, il se refuse à son lanceur', () => {
    H.spells = [RITUEL.id];
    H.talents = [...H.talents, { talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }];
    const motif = () => refusDuRituel({ ...banc.getState(), battle: null, party: [H] }, H, RITUEL)?.motif ?? null;
    const avant = motif();
    applyOps(H, [{ op: 'testMod', amount: 10 } as GameOp], ctx({ sourceSpellId: RITUEL.id, sourceSpell: { spellId: RITUEL.id, ni: 1, casterId: H.id, label: 'R' }, source: { kind: 'sort', id: RITUEL.id } }));
    expect(avant).not.toBe('sortDejaActif');
    expect(motif()).toBe('sortDejaActif');
  });

  it.each([[true, 1], [undefined, 0]] as const)('son échec lit la Maladresse de l’Incantation : %s', (maladresse, pions) => {
    const rituel = { lanceurId: H.id, cibleId: H.id, sort: RITUEL.id };
    cloturer(banc.getState, banc.setState, undefined, [{ verbe: 'poursuivreLeRituel', rituel: rituel as never, etape: 'echec', issue: { reussi: false, sl: -3, ...(maladresse ? { maladresse } : {}) } as never }]);
    expect(stacks(lu(H.id), COND.assourdi)).toBe(pions);
  });
});
