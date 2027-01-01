/**
 * #7465 — le familier créé n'est que de son maître (`lienAuMaitre`) : il ne se cède pas, part avec lui, sert ses auras, et
 * disparaît à sa mort, où qu'il soit, sans être hérité ni traumatiser personne. VDM 83 l.15
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { constaterDeces } from '../engine/fortune';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Possession } from '../engine/possession';
import { assistantsDe } from '../engine/skills';
import type { Combatant } from '../engine/types';
import { texteRedige } from '../hote/journal.testkit';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { finalizeBattle } from './combat/victoire';
import { finalizeHeroDeath, instantaneAvantLeCoup } from './combat/critique';
import { touchActors } from './combatOrParty';
import { inBattleId, porteurParId } from './monde/combatants';
import { refusGestePossession } from './possessionsFlow';
import { draineEtapes } from './cascade.testkit';

type Bete = Possession & { nature: 'bete' };

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  g().ensemencerLeTirage(7);
});

const g = () => banc.getState();
const cat = () => g().catalogue;
const heros = (label: string, seed: number) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed }, cat());
const CREE = 'familier-de-pouvoir';
const AU_LIEU = { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } } as const;
const familier = (ownerId: string, plus: Partial<Bete> = {}): Bete =>
  ({ uid: 'pos-a', nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: CREE }, ...plus });
/** Un animal lié : l'espèce ordinaire, et le Trait qui le lie. */
const lie = (ownerId: string, plus: Partial<Bete> = {}): Bete =>
  familier(ownerId, { ref: { id: 'chat-familier' }, learnedTraits: [collectionDuCatalogue('traits', cat()).find((t) => t.capabilities?.lienDeVie)!.id], ...plus });
const poser = (maitre: Combatant, betes: Bete[], enCombat = false) => {
  banc.setState({ party: [maitre, heros('Autre', 2)] });
  if (enCombat) g().lancerLaScene(testScene());
  banc.setState({ possessions: betes });
  if (!enCombat) return;
  g().lancerLeCombat('enc-mutants');
  draineEtapes(g);
  g().fenetreValider('debutDuRound');
  banc.abandonner();
};
const porteur = (id: string) => porteurParId(g(), id)!;
/** Pose la bête sur la case voisine de son maître. */
const accoler = (maitreId: string) => {
  const battle = g().battle!;
  const { x, y } = inBattleId(battle, maitreId)!.pos!;
  inBattleId(battle, 'pos-a')!.pos = { x: x + 1, y };
  banc.setState({ battle: { ...battle } });
};
const possession = (uid = 'pos-a') => g().possessions.find((p) => p.uid === uid);
const constater = () => constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
const tuer = (id: string) => {
  constaterDeces(porteur(id), { genre: 'coup' }, null, [], cat());
  banc.setState(touchActors(g()));
  constater();
};
const journal = () => g().journal.concat((g().battle?.log ?? []).map((l) => l.entree));
const pertes = () => journal().filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession');
const eprouves = () => (g().pendingCascade?.participants ?? []).map((e) => e.actorId);

describe('son maître mort, il disparaît (VDM 83 l.15)', () => {
  it.each([
    ['hors combat', false, {}],
    ['laissé à un lieu', false, { location: AU_LIEU }],
    ['laissé à un lieu, maître en combat', true, { location: AU_LIEU }],
    ['en combat', true, {}],
  ] as [string, boolean, Partial<Bete>][])('%s : une seule fois, sans mourir, et le journal dit pourquoi', (_cas, enCombat, plus) => {
    const maitre = heros('Maître', 1);
    poser(maitre, [familier(maitre.id, plus)], enCombat);
    tuer(maitre.id);
    constater();
    expect(possession()).toMatchObject({ destroyed: true });
    expect((possession() as Bete).corps?.dead).toBeFalsy();
    expect(pertes()).toHaveLength(1);
    expect(texteRedige(pertes()[0])).toContain('mort de Maître');
    expect(eprouves()).toEqual([]);
    if (enCombat) finalizeBattle(banc.getState, banc.setState);
    expect(possession()).toMatchObject({ destroyed: true });
  });

  it('engagé, il sort de la rencontre et le tour passe à un autre', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, [familier(maitre.id)], true);
    const { battle } = g();
    banc.setState({ battle: { ...battle!, turn: battle!.order.indexOf('pos-a') } });
    expect(battle!.order).toContain('pos-a');
    tuer(maitre.id);
    expect(inBattleId(g().battle, 'pos-a')).toMatchObject({ outOfRencontre: true, exitReason: 'finDInvocation' });
    expect(journal().filter((e) => e.sorte === 'fait' && e.fait.genre === 'presence')).toHaveLength(1);
    advanceTurn(banc.getState, banc.setState);
    const actif = g().battle!.order[g().battle!.turn];
    expect(['pos-a', maitre.id]).not.toContain(actif);
  });

  it.each([['survivre', false], ['accepter', true]] as const)('la mort que le Destin suspend le garde ; « %s » : disparu %s', (issue, disparu) => {
    const maitre = { ...heros('Maître', 1), fate: 1 };
    poser(maitre, [familier(maitre.id)], true);
    const h = porteur(maitre.id);
    finalizeHeroDeath(banc.getState, banc.setState, h, instantaneAvantLeCoup(h), []);
    constater();
    expect(g().pendingFateSave).toMatchObject({ heroId: maitre.id });
    expect(possession()!.destroyed).toBeFalsy();
    g().fenetreChoisir('destin', 'issue', issue);
    constater();
    expect([!!porteur(maitre.id).dead, !!possession()!.destroyed, !!inBattleId(g().battle, 'pos-a')!.outOfRencontre]).toEqual([disparu, disparu, disparu]);
  });

  it('il n’est jamais hérité, même renvoyé avant le constat ; l’animal lié passe à l’héritier', () => {
    const maitre = { ...heros('Maître', 1), dead: true };
    poser(maitre, [familier(maitre.id), lie(maitre.id, { uid: 'pos-b' }), familier(maitre.id, { uid: 'pos-c', ref: { id: 'chien-de-trait' } })]);
    const heritier = g().party[1].id;
    g().renvoyerLeHeros(maitre.id);
    expect(g().possessions.map((p) => [p.uid, p.ownerId])).toEqual([['pos-b', heritier], ['pos-c', heritier]]);
  });

  it('l’animal lié et la bête ordinaire du même mort lui survivent ; le familier d’un autre aussi', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, [familier(maitre.id), lie(maitre.id, { uid: 'pos-b' }), familier(maitre.id, { uid: 'pos-c', ref: { id: 'chien-de-trait' } })]);
    banc.setState({ possessions: [...g().possessions, familier(g().party[1].id, { uid: 'pos-d' })] });
    tuer(maitre.id);
    expect(g().possessions.map((p) => [p.uid, !!p.destroyed])).toEqual([['pos-a', true], ['pos-b', false], ['pos-c', false], ['pos-d', false]]);
    expect(new Set(eprouves())).toEqual(new Set(['pos-b']));
  });
});

describe('le lien au maître', () => {
  it('renvoyé, le maître l’emmène ; il ne se cède pas', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, [familier(maitre.id)]);
    expect(refusGestePossession(g(), 'pos-a', { kind: 'abandonner' })).toEqual({ motif: 'lieeASonMaitre' });
    g().renvoyerLeHeros(maitre.id);
    expect(g().possessions).toEqual([]);
  });

  it.each([['le familier créé', familier, 0], ['l’animal lié', lie, 1]] as const)('%s mort, son maître reçoit %#', (_nom, bete, traumas) => {
    const maitre = heros('Maître', 1);
    poser(maitre, [bete(maitre.id)]);
    tuer('pos-a');
    expect(possession()).toMatchObject({ destroyed: true });
    expect((g().pendingCascade?.participants ?? []).filter((e) => e.kind === 'traitDeTraumatisme').map((e) => e.actorId)).toEqual(traumas ? [maitre.id] : []);
    if (!traumas) expect(eprouves()).toEqual([]);
  });

  it.each([false, true])('ses auras de compagnon et son Assistance magique servent son maître (en combat : %s)', (enCombat) => {
    const maitre = heros('Maître', 1);
    poser(maitre, [familier(maitre.id, { learnedTraits: ['compagnon-resilience'] })], enCombat);
    if (enCombat) accoler(maitre.id);
    expect((porteur(maitre.id).passifsProjetes ?? []).map((m) => [m.de, m.op.op])).toEqual([['pos-a', 'grantTalent'], ['pos-a', 'grantTalent'], ['pos-a', 'assistance']]);
  });

  it.each([false, true])('son Talent d’Assistant aide son maître (en combat : %s) (ADE3 71 l.11)', (enCombat) => {
    const maitre = heros('Maître', 1);
    poser(maitre, [familier(maitre.id, { corps: { talents: [{ talentId: 'assistant-animal', times: 1 }] } } as Partial<Bete>)], enCombat);
    if (enCombat) accoler(maitre.id);
    expect(assistantsDe(porteur(maitre.id), { skill: { id: 'survie-en-exterieur' } })).toEqual(['pos-a']);
  });

  it('les trois fiches créées portent `lienAuMaitre` sans `lienDeVie`, l’animal lié les deux', () => {
    const liens = (id: string) => { const c = entreeDe('traits', id, cat())!.capabilities!; return [!!c.lienAuMaitre, !!c.lienDeVie]; };
    expect([liens('familier-cree'), liens('familier-lie')]).toEqual([[true, false], [true, true]]);
  });
});
