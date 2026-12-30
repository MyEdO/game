/**
 * Chaque Test de Flow de scène (simple, de chacun, opposé) joue sa branche sous SA propre issue, jamais celle du Flow
 * parent, que la suite garde. LDB 12 l.92-94, l.127, l.164 ; LDB 14 l.15 ; EDOC 08 l.227 ; LDB 60 l.50 (#6204)
 *
 * L'issue d'un Test de scène traverse son Flow : la branche ouverte par le Test, l'étape de choix qu'elle ouvre et la
 * clôture qui porte la suite la gardent, sauvegarde relue comprise. LDB 12 l.127
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FlowDeScene as Flow } from '../data/schemas/defs-scenes/effets';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { EMPTY_FLOW, type FlowTest } from '../engine/flowCore';
import { issueDeTest } from '../engine/issueDeTest';
import { cibleBrute, evaluateTest } from '../engine/tests';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { catalogueDuDuel } from './elanDuDuel.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { ouvrirLeBanc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { runFlow } from './effets/effets';
import { testFlow } from './monde/flow';
import { chargerLaSave, snapshotSave } from './persistance/save';
import { idDuTest, testOuvert } from './testDeScene.testkit';

const marque = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
const lit = (nom: string): Flow => ({
  kind: 'sequence', etapes: [
    { kind: 'si', condition: { kind: 'maladresse' }, alors: marque(`${nom}-maladresse`) },
    { kind: 'si', condition: { kind: 'slThreshold', op: '<=', value: -2 }, alors: marque(`${nom}-dr`) },
  ],
});
/** Les deux branches d'un même Test : chacune dit qu'elle est jouée, puis ce qu'elle lit de l'issue. */
const BRANCHES = { reussite: { kind: 'sequence', etapes: [marque('reussite'), lit('branche')] } as Flow, echec: { kind: 'sequence', etapes: [marque('echec'), lit('branche')] } as Flow };
const ECHEC: Flow = { kind: 'sequence', etapes: [lit('branche'), { kind: 'choix', invite: 'Continuer', options: [{ id: 'oui', label: 'Oui', flow: lit('choix') }, { id: 'non', label: 'Non' }] }, lit('cloture')] };

describe('l’issue d’un Test de scène', () => {
  it.each([
    [66, ['branche-dr', 'branche-maladresse', 'choix-dr', 'choix-maladresse', 'cloture-dr', 'cloture-maladresse']],
    [65, ['branche-dr', 'choix-dr', 'cloture-dr']],
  ])('un %i raté : branche, choix et clôture relus de la sauvegarde lisent la même issue', (d100, attendus) => {
    const banc = ouvrirLeBanc({ desFixes: true, etat: { party: [combattantDeTest({ id: 'a', label: 'a', camp: 'groupe', characteristics: { dexterite: 40 } })] } });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', drRequis: 0 }, EMPTY_FLOW, ECHEC));
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', d100, idDuTest(banc.getState()));
    banc.getState().jetValider('cascade');
    const cascade = banc.getState().pendingCascade;
    expect(cascade?.participants[cascade.cursor]?.kind).toBe('choixDeFlux');
    banc.setState(chargerLaSave(JSON.parse(JSON.stringify(snapshotSave(banc.getState(), 'x')))).etat);
    avanceEtapeCascade(banc.getState, undefined, () => 'oui');
    expect(Object.keys(banc.getState().flags).sort()).toEqual(attendus);
  });
});

describe('la branche lit l’issue de SON Test, la suite celle du parent', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  const heros = (id: string) => combattantDeTest({ id, label: id, camp: 'groupe', characteristics: { dexterite: 40 } });
  const drapeaux = (banc: ReturnType<typeof ouvrirLeBanc>) => Object.keys(banc.getState().flags).sort();
  /** Le parent : un 66 contre 20, raté à DR −4, Maladresse. */
  const parent = (cat: Catalogue) => issueDeTest(evaluateTest(66, cibleBrute({ roll: 66, target: 20 })), { requis: 0 }, cat);
  /** Joue `test`, ses BRANCHES puis `lit('suite')`, sous le parent maladroit ; chaque rangée au dé de son héros. */
  function sousLeParent(test: FlowTest, des: Record<string, number>, rival?: number) {
    const banc = ouvrirLeBanc({ desFixes: true, etat: { party: Object.keys(des).map(heros) } });
    if (rival !== undefined) imposerLesD100(rival);
    runFlow(banc.getState, banc.setState, { kind: 'sequence', etapes: [{ kind: 'test', test, ...BRANCHES } as Flow, lit('suite')] }, 'Parent', undefined, parent(banc.getState().catalogue));
    avanceEtapeCascade(banc.getState, (etape, rangee) => des[rangee?.id ?? etape.actorId!]);
    return drapeaux(banc);
  }
  const SUITE = ['suite-dr', 'suite-maladresse'];
  const CHACUN: FlowTest = { characteristic: 'dexterite', difficulty: 'intermediaire', chacun: 'tous' };
  const OPPOSE: FlowTest = { characteristic: 'dexterite', difficulty: 'intermediaire', stake: { key: { dataset: 'combat', kind: 'interlude-evenement' } }, opposed: { attacker: 'force', adversaire: { id: 'humain' } } } as FlowTest;

  it.each<[string, Record<string, number>, string[]]>([
    ['raté d’un cheveu sans double : ni DR ni Maladresse du parent', { a: 45, b: 10 }, ['echec']],
    ['le pire DR est −2, sans double', { a: 65, b: 10 }, ['branche-dr', 'echec']],
    ['un seul rate sur un double', { a: 66, b: 10 }, ['branche-dr', 'branche-maladresse', 'echec']],
    ['un double réussi à côté d’un raté sans double', { a: 45, b: 22 }, ['echec']],
    ['réussi par tous', { a: 11, b: 10 }, ['reussite']],
  ])('« chacun », %s', (_, des, attendus) => {
    expect(sousLeParent(CHACUN, des)).toEqual([...attendus, ...SUITE].sort());
  });

  it('opposé : le DR net signé et la Maladresse du jet propre', () => {
    const adversaire = 90; // raté de beaucoup : il perd contre un 66
    expect(sousLeParent(OPPOSE, { a: 66 }, adversaire), '66 raté qui l’emporte').toEqual(['branche-maladresse', 'reussite', ...SUITE].sort());
    expect(sousLeParent(OPPOSE, { a: 95 }, 1), 'perdu de loin').toEqual(['branche-dr', 'echec', ...SUITE].sort());
    expect(sousLeParent(OPPOSE, { a: 95 }, 96), 'raté de −5, mais perdu d’un DR ou moins').not.toContain('branche-dr');
  });
});

describe('un DR exigé ne fait pas une Maladresse (LDB 12 l.92-94, l.127)', () => {
  /** Le Test de Dextérité au marteau Bâclé, à DR `requireSL` exigé, dé `d100` posé après le dé `avant` ; `pratique` : l'outil
   *  ajoute 1 DR au Test raté. LDB 60 l.22 */
  function auMarteau(d100: number, requireSL: number, { cat, dexterite = 40, pratique = false, avant }: { cat?: Catalogue; dexterite?: number; pratique?: boolean; avant?: number } = {}) {
    const marteau = { ...itemFromTrappingById('marteau', idsDeTest)!, qualities: [{ id: 'bacle' }, ...(pratique ? [{ id: 'pratique' }] : [])] };
    const hero = combattantDeTest({ id: 'a', label: 'a', camp: 'groupe', characteristics: { dexterite }, items: [marteau] });
    const banc = ouvrirLeBanc({ desFixes: true, ...(cat ? { catalogue: cat } : {}), etat: { party: [hero] } });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', difficulty: 'intermediaire', tool: 'marteau', drRequis: requireSL }, BRANCHES.reussite, BRANCHES.echec));
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    if (avant !== undefined) banc.getState().jetImposerLeResultat('cascade', avant, idDuTest(banc.getState()));
    const avantLeDe = testOuvert(banc.getState())!;
    banc.getState().jetImposerLeResultat('cascade', d100, idDuTest(banc.getState()));
    const pose = testOuvert(banc.getState())!;
    banc.getState().jetValider('cascade');
    return { avant: avantLeDe, pose, drapeaux: Object.keys(banc.getState().flags).sort(), brise: !!banc.getState().party[0].items![0].destroyed };
  }

  it('un double réussi sous le DR exigé prend l’échec, sans Maladresse, et l’objet Bâclé tient', () => {
    expect(auMarteau(33, 3)).toMatchObject({ pose: { success: false }, drapeaux: ['echec'], brise: false });
  });

  it('un double raté est une Maladresse et brise l’objet Bâclé (LDB 60 l.50)', () => {
    expect(auMarteau(66, 3)).toMatchObject({ pose: { success: false }, drapeaux: ['branche-dr', 'branche-maladresse', 'echec'], brise: true });
  });

  it('un nouveau dé ne garde pas l’échec de l’ancien', () => {
    expect(auMarteau(66, 3, { avant: 33 })).toMatchObject({ avant: { success: false }, pose: { success: false }, brise: true });
    expect(auMarteau(11, 1, { avant: 40 })).toMatchObject({ avant: { success: false }, pose: { success: true }, brise: false });
  });

  it('en 5e, un double raté que l’outil Pratique porte à une réussite sous le DR exigé n’est pas une Maladresse (CRB 024 l.43-46)', () => {
    const cat = catalogueDuDuel({ regles: {}, coeur: '5e' });
    expect(auMarteau(66, 6, { cat, dexterite: 60 })).toMatchObject({ pose: { success: false }, brise: true });
    expect(auMarteau(66, 6, { cat, dexterite: 60, pratique: true })).toMatchObject({ pose: { success: false }, drapeaux: ['echec'], brise: false });
  });

  it.each([[33, true], [10, false]])('au DR exigé 3 contre 40, un %i réussi sous lui est un Test raté de son porteur : %s', (d100, rate) => {
    const depit = { id: 'depit', source: 'depit', label: 'Dépit', duration: { scale: 'days', left: 1 }, effects: [{ trigger: 'onOwnTestFailed', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'sonne' } }] } } }] } as never;
    const banc = ouvrirLeBanc({ desFixes: true, etat: { party: [combattantDeTest({ id: 'a', label: 'a', camp: 'groupe', characteristics: { dexterite: 40 }, activeEffects: [depit] })] } });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', difficulty: 'intermediaire', drRequis: 3 }, EMPTY_FLOW, EMPTY_FLOW));
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', d100, idDuTest(banc.getState()));
    banc.getState().jetValider('cascade');
    expect(banc.getState().party[0].conditions?.some((c) => c.id === 'sonne') ?? false).toBe(rate);
  });
});
