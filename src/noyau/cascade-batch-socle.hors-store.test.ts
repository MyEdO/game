import { aggregateBatchRolls } from './agregatDeBande';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { bonus } from '../engine/characteristics';
import { startCascade } from './cascade';
import { spyApplier, TESTE_DE_TEST } from './cascade.testkit';
import { estVerbeDeFenetre, FLOW_VERBS } from './flowVerbs';
import { VERBES_D_INTERACTION } from './combatAuto';
import { frozenOpposedBatchStep, type TestAEnjeu } from './combat/jetDuTestDeclenche';
import type { CascadeStep, BatchParticipant } from './pendings/cascade';
import type { Combatant } from '../engine/types';
import { EMPTY_FLOW, type Flow } from '../engine/flowCore';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * SOCLE des BANDES de cascade (#1117, flux `cascadeEnBande`) — les trois capacités qu'une rangée doit
 * offrir pour qu'une bande vaille une étape MONO :
 *  1. CHARGE UTILE par rangée (`BatchParticipant.meta`) : l'applier d'une bande lit, PAR RANGÉE, ce qui
 *     diverge d'un héros à l'autre. L'enjeu, lui, reste celui de l'ÉTAPE (la clé d'une bande EST
 *     l'entrée de règle mise en jeu) ;
 *  2. DÉTERMINATION par rangée (LDB 17 l.59) : `BatchParticipant.immune` marque LE porteur, les autres
 *     rangées gardant leur conséquence ;
 *  3. RÉSISTANCE (Menace) par rangée (LDB 10 l.1012-1016) : une bande dont le Test est tagué `menace`
 *     se construit (plus de fail-fast) et chaque rangée peut jouer SON auto-succès.
 */

const bandHero = (id: string, over: Partial<Combatant> = {}): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: id, seed: 2 });
  h.id = id;
  h.characteristics.endurance = 43; // Bonus d'Endurance = 4 (DR imposé de la Résistance)
  Object.assign(h, over);
  return h;
};

/** Bande GÉNÉRIQUE (`aggregate:'none'` — jets indépendants) : une rangée par héros, cible 50. La
 *  POSSESSION se dérive des rangées comme dans `bandStep` (plusieurs porteurs → `groupOwner`, un seul →
 *  SON `actorId`) : une bande anonyme n'entre plus dans une séquence (#1262 V2 L4). */
const band = (kind: string, parts: BatchParticipant[], over: Partial<Pick<CascadeStep, 'id' | 'aggregate' | 'menace' | 'meta' | 'psychologieDeCombat'>> = {}): CascadeStep =>
  ({
    id: 'bande', kind: cleDeFixture(kind), label: fixtureText('Bande'), aggregate: 'none', participants: parts, result: null,
    ...(new Set(parts.map((p) => p.id)).size > 1 ? { groupOwner: true } : { actorId: parts[0]?.id }),
    ...over,
  });

const row = (id: string, over: Partial<BatchParticipant> = {}): BatchParticipant =>
  ({ difficulty: 'intermediaire', teste: TESTE_DE_TEST, id, interactive: true, base: 50, target: 50, result: null, ...over });

beforeEach(() => {
  banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [] });
  banc.getState().ensemencerLeTirage(7);
});

describe('parité des VERBES : une bande offre ce qu’offre l’étape mono', () => {
  it('`cascadeBatch` expose TOUS les verbes de rangée de `cascade` (resist compris), et la bande offre la Détermination', () => {
    const mono = FLOW_VERBS.cascade.verbs as readonly string[];
    const bande = FLOW_VERBS.cascadeEnBande.verbs as readonly string[];
    // La validation (`valider`) est un verbe de FENÊTRE : la cascade valide l'étape, bande comprise.
    const manquants = mono.filter((v) => !estVerbeDeFenetre(v as never) && !bande.includes(v));
    expect(manquants, 'verbe de l’étape mono absent de la bande — la rangée ne peut pas jouer sa règle').toEqual([]);
    // La Psychologie ne se testant qu'en bandes, la bande offre le verbe général de la Détermination (LDB 17 l.59) :
    // le filet de parité ci-dessus ne le couvre pas, il s'exige donc nommément.
    expect(VERBES_D_INTERACTION.batch.gestes.map((g) => g.verbe), 'la Détermination n’est plus jouable nulle part').toContain('depenserLaDetermination');
  });
});

describe('CHARGE UTILE par rangée (`meta`) — l’applier lit la donnée DE LA RANGÉE', () => {
  it('chaque rangée porte SA donnée d’applier ; l’enjeu reste celui de l’étape', () => {
    const h1 = bandHero('h1'); const h2 = bandHero('h2');
    banc.setState({ party: [h1, h2] });
    const vues: { id: string; meta: unknown }[] = [];
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'bande-meta': spyApplier(vues, (step) => ({ id: 'step', meta: (step.participants ?? []).map((p) => ({ id: p.id, ...p.meta })) })) } });
    startCascade(banc.getState, banc.setState, {
      title: fixtureText('Bande'), purpose: 'test',
      steps: [band('bande-meta', [
        row(h1.id, { meta: { itemUid: 'cape', rang: 2 } }),
        row(h2.id, { meta: { itemUid: 'cape', rang: 0 } }),
      ])],
    });
    banc.getState().jetLancer('cascadeEnBande', h1.id);
    banc.getState().jetLancer('cascadeEnBande', h2.id);
    banc.getState().jetValider('cascade');
    expect(vues[0].meta).toEqual([
      { id: 'h1', itemUid: 'cape', rang: 2 },
      { id: 'h2', itemUid: 'cape', rang: 0 },
    ]);
  });
});

describe('DÉTERMINATION par rangée (LDB 17 l.59)', () => {
  const psychBand = () =>
    band('bande-psy', [row('h1'), row('h2')], {
      psychologieDeCombat: { kind: 'peur', sourceId: 'e1', sourceName: fixtureText('Bête'), indice: 2, round: 1 },
    });

  it('le verbe agit sur LA rangée : `immune` posé, Détermination débitée, l’autre rangée intacte', () => {
    const h1 = bandHero('h1', { resolve: 2 }); const h2 = bandHero('h2', { resolve: 2 });
    banc.setState({ party: [h1, h2] });
    const vues: { parts: { id: string; immune?: boolean }[] }[] = [];
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'bande-psy': spyApplier(vues, (step) => ({ parts: (step.participants ?? []).map((p) => ({ id: p.id, immune: p.immune })) })) } });
    startCascade(banc.getState, banc.setState, { title: fixtureText('Peur'), purpose: 'test', steps: [psychBand()] });

    banc.getState().depenserLaDetermination(h1.id, 'immuniserALaPsychologie');
    const st = banc.getState().pendingCascade!.participants[0];
    expect(st.participants![0].immune).toBe(true);
    expect(st.participants![0].result).toEqual({ roll: 50, target: 50, sl: 0, success: true });
    expect(st.participants![1].immune).toBeUndefined();
    expect(st.participants![1].result).toBeNull();
    expect(banc.getState().party.find((c) => c.id === h1.id)!.resolve).toBe(1);
    expect(banc.getState().party.find((c) => c.id === h2.id)!.resolve).toBe(2);

    banc.getState().jetLancer('cascadeEnBande', h2.id);
    banc.getState().jetValider('cascade');
    // L'applier de bande lit le flag PAR RANGÉE (h1 immunisé, h2 non).
    expect(vues[0].parts).toEqual([{ id: 'h1', immune: true }, { id: 'h2', immune: undefined }]);
  });

  it('bande NON psychologique → no-op (aucune Détermination brûlée)', () => {
    const h1 = bandHero('h1', { resolve: 2 });
    banc.setState({ party: [h1] });
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'bande-nue': spyApplier([], () => null) } });
    startCascade(banc.getState, banc.setState, { title: fixtureText('X'), purpose: 'test', steps: [band('bande-nue', [row(h1.id)])] });
    banc.getState().depenserLaDetermination(h1.id, 'immuniserALaPsychologie');
    expect(banc.getState().pendingCascade!.participants[0].participants![0].result).toBeNull();
    expect(banc.getState().party[0].resolve).toBe(2);
  });
});

describe('RÉSISTANCE (Menace) par rangée (LDB 10 l.1012-1016)', () => {
  it('le verbe agit sur LA rangée taguée : auto-succès à DR = Bonus d’Endurance, l’autre rangée intacte', () => {
    const talents = [{ talentId: 'resistance', spec: 'maladie', times: 1 }];
    const h1 = bandHero('h1', { talents }); const h2 = bandHero('h2', { talents });
    banc.setState({ party: [h1, h2] });
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'bande-menace': spyApplier([], () => null) } });
    startCascade(banc.getState, banc.setState, {
      title: fixtureText('Contagion'), purpose: 'test',
      steps: [band('bande-menace', [row(h1.id, { menace: 'maladie' }), row(h2.id, { menace: 'maladie' })], { menace: 'maladie' })],
    });
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', h1.id);
    const st = banc.getState().pendingCascade!.participants[0];
    expect(st.participants![0].result).toEqual({ roll: 1, target: 50, sl: bonus(43), success: true, forcee: true, sansDe: true });
    expect(st.participants![1].result).toBeNull();
    expect(banc.getState().party.find((c) => c.id === h1.id)!.usagesDeSeance).toEqual({ 'resistance|maladie': 1 });
    expect(banc.getState().party.find((c) => c.id === h2.id)!.usagesDeSeance).toBeUndefined();
  });

  it('rangée NON taguée → no-op (la spec du talent n’est pas consommée)', () => {
    const h1 = bandHero('h1', { talents: [{ talentId: 'resistance', spec: 'maladie', times: 1 }] });
    banc.setState({ party: [h1] });
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'bande-nue2': spyApplier([], () => null) } });
    startCascade(banc.getState, banc.setState, { title: fixtureText('X'), purpose: 'test', steps: [band('bande-nue2', [row(h1.id)])] });
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', h1.id);
    expect(banc.getState().pendingCascade!.participants[0].participants![0].result).toBeNull();
    expect(banc.getState().party[0].usagesDeSeance).toBeUndefined();
  });
});

describe('bande d’un Test tagué MENACE — la construction n’est plus refusée', () => {
  it('`frozenOpposedBatchStep` bâtit l’étape et propage le tag sur CHAQUE rangée', () => {
    const attaquant = bandHero('e1'); const d1 = bandHero('h1'); const d2 = bandHero('h2');
    const ft: TestAEnjeu = {
      skill: { id: 'resistance' }, menace: 'maladie', stake: { authored: 'Le Test.' },
      opposed: { attacker: 'endurance', attackerSkill: { id: 'resistance' } },
    };
    const step = frozenOpposedBatchStep(
      [d1, d2], ft, { onSuccess: EMPTY_FLOW, onFail: EMPTY_FLOW }, EMPTY_FLOW, attaquant,
      { roll: 40, target: 50, sl: drFixe(1), success: verdictFixe(true), isDouble: false }, () => false,
    );
    expect(step).toBeTruthy();
    expect(step!.menace).toBe('maladie');
    expect(step!.participants!.map((p) => p.menace)).toEqual(['maladie', 'maladie']);
  });
});

/**
 * SEAM `onOwnTestFailed` d'une BANDE (#1117 L1, réparation au SOCLE) — `commitStep` l'émet PAR RANGÉE
 * PERDANTE. Le RAW ne scope pas : MSRC 56 l.9-15 (Crampes abdominales) dit « Lorsqu'un Test se solde
 * par un échec normal ou pire, il se plie en deux de douleur, incapable de bouger ou d'agir pendant le
 * prochain Round, et gagne l'État *Sonné*. » — TOUT Test. Les bandes préexistantes (voyage) étaient donc
 * en DETTE depuis leur naissance ; la réparation au socle les guérit du même geste.
 */
const COLIQUE = { id: 'colique-de-test', phase: 'active' as const, symptoms: [{ symptom: 'crampes-abdominales' }], minutesLeft: 1e5, durationMinutes: 1e5 };

/** Pose des jets DÉTERMINISTES sur les rangées de l'étape courante, puis valide (aucun RNG en jeu). */
function commitRows(results: BatchParticipant['result'][]): void {
  const pc = banc.getState().pendingCascade!;
  const st = pc.participants[pc.cursor];
  const participants = st.participants!.map((p, k) => ({ ...p, result: results[k] }));
  banc.setState({ pendingCascade: { ...pc, participants: pc.participants.map((x, i) => (i === pc.cursor ? { ...x, participants } : x)) } });
  banc.getState().jetValider('cascade');
}

const LOSE = (target: number) => ({ roll: 99, target, sl: drFixe(-2), success: verdictFixe(false) });
const WIN = (target: number) => ({ roll: 1, target, sl: drFixe(2), success: verdictFixe(true) });

/** L'issue ratée d'un Test que chacun fait : son porteur gagne un État Exténué. */
const EXTENUE: Flow = { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } };

describe('SEAM `onOwnTestFailed` PAR RANGÉE — toute bande, pas seulement la Psychologie', () => {
  it('bande d’un Test que chacun fait (`testDeChacun`, EDOC 052 l.37/78) : la rangée ratée déclenche les Crampes de SON porteur', () => {
    const h1 = bandHero('h1', { diseases: [{ ...COLIQUE }] });
    const h2 = bandHero('h2', { diseases: [{ ...COLIQUE }] });
    banc.setState({ party: [h1, h2] });
    startCascade(banc.getState, banc.setState, {
      title: fixtureText('Traversée'), purpose: 'test',
      steps: [band('testDeChacun', [row(h1.id), row(h2.id)], { aggregate: 'none', meta: { flowLabel: 'Traversée', onFail: EXTENUE } })],
    });
    commitRows([LOSE(50), WIN(50)]);
    const [a, b] = banc.getState().party;
    expect(a.conditions.some((c) => c.id === 'sonne')).toBe(true);
    expect(b.conditions.some((c) => c.id === 'sonne')).toBe(false);
    // L'applier de la bande a bien joué SA propre conséquence en plus du seam (Exténué sur l'échec).
    expect(a.conditions.some((c) => c.id === 'extenue')).toBe(true);
    expect(b.conditions.some((c) => c.id === 'extenue')).toBe(false);
  });

  it('étampe `issueTue` : au niveau de la BANDE elle coupe tout, au niveau d’une RANGÉE elle ne coupe QUE la sienne', () => {
    const h1 = bandHero('h1', { diseases: [{ ...COLIQUE }] });
    const h2 = bandHero('h2', { diseases: [{ ...COLIQUE }] });
    banc.setState({ party: [h1, h2] });
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'bande-seam': spyApplier([], () => null) } });
    startCascade(banc.getState, banc.setState, {
      title: fixtureText('X'), purpose: 'test',
      steps: [
        band('bande-seam', [row(h1.id), row(h2.id)], { meta: { issueTue: true } }),
        band('bande-seam', [row(h1.id, { meta: { issueTue: true } }), row(h2.id)], { id: 'bande-2' }),
      ],
    });
    commitRows([LOSE(50), LOSE(50)]); // bande ENTIÈREMENT étampée → personne n'est Sonné
    expect(banc.getState().party.every((c) => !c.conditions.some((x) => x.id === 'sonne'))).toBe(true);
    commitRows([LOSE(50), LOSE(50)]); // 2ᵉ bande : seule la rangée h1 est étampée
    const [a, b] = banc.getState().party;
    expect(a.conditions.some((c) => c.id === 'sonne')).toBe(false);
    expect(b.conditions.some((c) => c.id === 'sonne')).toBe(true);
  });
});

describe('agrégat `tous` : le Test que chaque participant fait (EDOC 054 l.48)', () => {
  const jete = (id: string, sl: number, success: boolean): BatchParticipant => row(id, { result: { roll: 50, target: 50, sl: drFixe(sl), success: verdictFixe(success) } });

  it('réussi si chacun réussit, au pire DR', () => {
    expect(aggregateBatchRolls([jete('a', 3, true), jete('b', 1, true), jete('c', 4, true)], 'tous')).toEqual({ sl: 1, success: true });
  });

  it('un seul échec suffit, et le pire DR est le sien', () => {
    expect(aggregateBatchRolls([jete('a', 3, true), jete('b', -2, false), jete('c', 4, true)], 'tous')).toEqual({ sl: -2, success: false });
  });

  it('un échec à DR positif reste un échec', () => {
    expect(aggregateBatchRolls([jete('a', 3, true), jete('b', 0, false)], 'tous')).toEqual({ sl: 0, success: false });
  });
});
