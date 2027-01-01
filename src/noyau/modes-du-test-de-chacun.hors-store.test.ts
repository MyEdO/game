/**
 * Les trois modes du Test que chaque héros fait (`chacun`) : `tous`, `unSuffit`, et `pourSoi`, dont chaque héros porte sa
 * branche ; opposé au jet unique d'un adversaire ; et la voie que chacun prend quand le Test en admet plusieurs. EDOC 054 l.48 ; Lustria 83 l.114-127
 */
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { runFlow } from './effets/effets';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { EMPTY_FLOW, type FlowTest } from '../engine/flowCore';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { hasCondition } from '../engine/conditions';
import { testScene } from '../scenes/scene.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';

const [ECHOUE, REUSSI] = ['echoue-de-la-fixture', 'reussi-de-la-fixture'];
const AVANCEE = 'competence-avancee-de-la-fixture';
const CAT = (() => {
  const base = livreDe(catalogueDuBanc());
  return catalogueDeTest({
    ...base,
    'etats.json': [...(base['etats.json'] ?? []), ...[ECHOUE, REUSSI].map((id) => (
      { id, type: 'etats', label: id, desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, marqueCouleur: '#6a6a90' }))] as never,
    'skills.json': [...(base['skills.json'] ?? []), { id: AVANCEE, type: 'skills', label: 'Compétence de la fixture', desc: 'Texte.', characteristic: 'dexterite', acces: 'avancee', specs: [], source: { book: 'livre-de-base', page: 1 } }] as never,
  });
})();

/** Les Vapeurs. VDM 75 l.211 */
const VAPEURS = { op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp;

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  banc.setState({
    battle: null, scene: testScene(),
    party: [heros('fort', { force: 80, agilite: 10 }), heros('faible', { force: 20, agilite: 30 })],
  } as never);
});

const heros = (id: string, carac: { force: number; agilite: number }) => {
  const c = combattantDeTest({ id, camp: 'groupe' });
  return { ...c, characteristics: { ...c.characteristics, ...carac } };
};
const poser = (id: string, on: string): Flow => ({ kind: 'effet', effet: { type: 'ops', on, ops: [{ op: 'condition', id: { id } }] } } as never);
const test = (chacun: NonNullable<FlowTest['chacun']>, plus: Partial<FlowTest> = {}): FlowTest => ({ characteristic: 'force', chacun, ...plus });
/** Le Test joué, chaque dé posé à 50, jusqu'à la fin de sa cascade. */
function jouer(t: FlowTest, on: string, echec: Flow = poser(ECHOUE, on)): void {
  runFlow(banc.getState, banc.setState, { kind: 'test', test: t, reussite: poser(REUSSI, on), echec } as never, 'Chacun');
  for (let i = 0; i < 10 && banc.getState().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => 50);
}
/** Pour chaque héros, les États de fixture qu'il porte. */
const portes = () => banc.getState().party.map((h) => [ECHOUE, REUSSI].filter((id) => hasCondition(h, id, banc.getState().catalogue)));

describe('les modes de `chacun`, le fort réussit et le faible échoue', () => {
  it('`tous` : un seul échec, la branche échec du groupe', () => {
    jouer(test('tous'), 'groupe');
    expect(portes()).toEqual([[ECHOUE], [ECHOUE]]);
  });

  it('`unSuffit` : une seule réussite, la branche réussite du groupe ; aucune, sa branche échec', () => {
    jouer(test('unSuffit'), 'groupe');
    expect(portes()).toEqual([[REUSSI], [REUSSI]]);
    banc.setState({ party: [heros('faible-1', { force: 20, agilite: 10 }), heros('faible-2', { force: 20, agilite: 10 })] });
    jouer(test('unSuffit'), 'groupe');
    expect(portes()).toEqual([[ECHOUE], [ECHOUE]]);
  });

  it('`lePlusFaible` : le moins doué jette seul, pour tous (EDO, page 103)', () => {
    runFlow(banc.getState, banc.setState, { kind: 'test', test: test('lePlusFaible'), reussite: poser(REUSSI, 'groupe'), echec: poser(ECHOUE, 'groupe') } as never, 'Le moins doué');
    expect(banc.getState().pendingCascade?.participants[0]?.participants?.map((r) => r.id)).toEqual(['faible']);
    for (let i = 0; i < 10 && banc.getState().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => 50);
    expect(portes()).toEqual([[ECHOUE], [ECHOUE]]);
    jouer(test('lePlusFaible', { characteristic: 'agilite' }), 'groupe');
    expect(portes(), 'Agilité 10 pour le fort, qui jette 50').toEqual([[ECHOUE], [ECHOUE]]);
  });

  /** Un Test opposé à l'adversaire de la fixture, à la valeur `value`. */
  const contre = (value: number) => ({ opposed: { attacker: 'force', attackerLabel: 'Rival', value, adversaire: { id: 'humain' } } } as Partial<FlowTest>);
  it('opposé : l’adversaire jette une fois, chaque héros se mesure à ce jet (LDB 12 l.160-166 ; EDO 09 l.125-141)', () => {
    jouer(test('unSuffit', contre(5)), 'groupe');
    expect(portes(), 'le fort l’emporte sur un rival faible').toEqual([[REUSSI], [REUSSI]]);
    banc.setState({ party: [heros('faible-1', { force: 20, agilite: 10 }), heros('faible-2', { force: 20, agilite: 10 })] });
    jouer(test('unSuffit', contre(99)), 'groupe');
    expect(portes(), 'aucun ne l’emporte sur un rival fort').toEqual([[ECHOUE], [ECHOUE]]);
  });

  it('opposé : une rangée par héros devant le même jet figé, chacune au DR net, bonus compris', () => {
    runFlow(banc.getState, banc.setState, { kind: 'test', test: test('pourSoi', { ...contre(60), drAjoutes: [{ dr: 2, label: 'Aide' }] } as never), reussite: poser(REUSSI, 'heros'), echec: poser(ECHOUE, 'heros') } as never, 'Chacun');
    const bande = () => banc.getState().pendingCascade?.participants.find((e) => e.kind === 'testDeChacun');
    for (let i = 0; i < 10 && !bande(); i++) avanceEtapeCascade(banc.getState, () => 50);
    expect(bande()?.participants?.map((r) => r.id)).toEqual(['fort', 'faible']);
    const rival = bande()!.meta!.opposed!.aT.sl;
    for (let i = 0; i < 10 && banc.getState().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => 50);
    expect(portes()).toEqual([[5 - rival > 0 ? REUSSI : ECHOUE], [-1 - rival > 0 ? REUSSI : ECHOUE]]);
  });

  it('`pourSoi` : chacun porte sa propre branche', () => {
    jouer(test('pourSoi'), 'heros');
    expect(portes()).toEqual([[REUSSI], [ECHOUE]]);
  });

  /** MUTATION : `entrepris` ôté de `testDeChacun` (`effets/etapes.ts`) : rouge. */
  it.each([['pourSoi', 'heros', [[ECHOUE], [REUSSI]]], ['unSuffit', 'groupe', [[REUSSI], [REUSSI]]], ['tous', 'groupe', [[ECHOUE], [ECHOUE]]]] as const)('`%s`, tous réussis : le premier aux Vapeurs manque son Calme, donc le sien (VDM 75 l.211)', (mode, on, attendus) => {
    const [a, b] = ['a', 'b'].map((id) => heros(id, { force: 80, agilite: 80 }));
    applyOps(a, [VAPEURS], { idNeuf: idsDeTest, auteurId: null });
    banc.setState({ party: [a, b] });
    runFlow(banc.getState, banc.setState, { kind: 'test', test: { skill: { id: 'athletisme' }, chacun: mode }, reussite: poser(REUSSI, on), echec: poser(ECHOUE, on) } as never, 'Chacun');
    for (let i = 0; i < 10 && banc.getState().pendingCascade; i++) avanceEtapeCascade(banc.getState, (_e, rangee) => (rangee ? 50 : 99));
    expect(portes()).toEqual(attendus);
  });

  /** MUTATION : `node.test.subi` ôté de `ouvrirLeTestDeChacun` ou de `jouerLeTestOppose` (`effets/branches.ts`), `spec.subi` d'`openSkillTest`
   *  (`effets/testDuFlux.ts`), ou `subi` de la crue subite (`tables.json`) : rouge. */
  it.each([
    ['la crue subite', 'crues-subites', []],
    ['les hauts-fonds, un seul jeteur', 'hauts-fonds-traitres', []],
    ['les chiens du garde-chasse, opposé', 'braconnier-chiens', []],
    ['une serrure', { skill: { id: 'crochetage' } }, ['calme']],
    ['une course entreprise', { skill: { id: 'athletisme' }, chacun: 'pourSoi' }, ['calme']],
    ['une course opposée', { skill: { id: 'athletisme' }, opposed: { attacker: 'agilite', attackerLabel: 'Rival', value: 1, adversaire: { id: 'humain' } } }, ['calme']],
  ] as const)('aux Vapeurs, %s : ce dont le héros se défend n’a pas de garde, ce qu’il entreprend en a une (VDM 75 l.211)', (_, source, gardes) => {
    const cat = typeof source === 'string' ? catalogueDuBanc() : CAT;
    banc = ouvrirLeBanc({ catalogue: cat });
    const nageur = heros('a', { force: 80, agilite: 80 });
    for (const id of ['ramer', 'crochetage']) nageur.skills.push({ id, characteristic: 'agilite', advances: 10 } as never);
    applyOps(nageur, [VAPEURS], { idNeuf: idsDeTest, auteurId: null });
    banc.setState({ battle: null, scene: testScene(), party: [nageur] } as never);
    const rangee = typeof source === 'string' ? garanti(collectionDuCatalogue('effectTables', cat).flatMap((x) => x.entries).find((e) => e.id === source), source, 'rangée') : undefined;
    const flow = rangee ? rangee.consequence : { kind: 'test', test: source, reussite: EMPTY_FLOW, echec: EMPTY_FLOW };
    runFlow(banc.getState, banc.setState, flow as never, 'Essai', { heroId: 'a' });
    const jetees = draineEtapes(banc.getState, 20, () => 1).flatMap((e) => (e.participants?.[0].teste ?? e.teste)?.skill?.id ?? []);
    expect(jetees.length, 'prémisse : le Test se joue').toBeGreaterThan(0);
    expect(jetees.filter((id) => id === 'calme')).toEqual(gardes);
  });

  it('`pourSoi` : le Test de la branche est celui du héros qui la porte', () => {
    jouer(test('pourSoi'), 'heros', { kind: 'test', test: { characteristic: 'force' }, reussite: EMPTY_FLOW, echec: poser(ECHOUE, 'heros') } as never);
    expect(portes()).toEqual([[REUSSI], [ECHOUE]]);
  });

  it('chacun prend sa meilleure voie, à la Difficulté de cette voie', () => {
    jouer(test('pourSoi', { ou: [{ characteristic: 'agilite', difficulty: 'accessible' }] } as never), 'heros');
    expect(portes(), 'le faible, Agilité 30 et +20, réussit à 50 là où sa Force 20 échoue').toEqual([[REUSSI], [REUSSI]]);
  });

  it('chaque voie garde les modificateurs du Test (LDB 12 l.137)', () => {
    jouer(test('pourSoi', { ou: [{ characteristic: 'agilite', difficulty: 'accessible' }], modificateurs: [{ label: 'À travers une grille', mod: -10 }] } as never), 'heros');
    expect(portes(), 'le faible, Agilité 30, +20 et −10, échoue à 50').toEqual([[REUSSI], [ECHOUE]]);
  });
});

describe('le Savoir du lieu (`duLieu`) se teste à la région où l’on se tient ; LDB 08 l.140', () => {
  const REGION = regionDeTest('region-du-test');
  const LIEU = lieuDeTest('lieu-du-test');
  const auLieu = (savoir?: string) => banc.setState((s) => ({
    ...avecLaPosition(s, { lieu: LIEU }),
    worldMap: { id: 'w', label: 'W', routes: [], regions: [{ id: REGION, label: 'Région', savoir }], places: [{ id: LIEU, label: 'Lieu', region: { id: REGION }, pos: { x: 0, y: 0 }, scene: { id: 'scene' } }] },
    party: s.party.map((h, i) => ({ ...h, characteristics: { ...h.characteristics, intelligence: 30 }, skills: [{ id: 'savoir', spec: i ? 'histoire' : 'reikland', characteristic: 'intelligence', advances: 30 }] })),
  }) as never);
  const duLieu = { skill: { id: 'savoir' }, duLieu: true, chacun: 'unSuffit' } as FlowTest;

  it('seul celui qui a le Savoir de la région jette, à la valeur de ce Savoir', () => {
    auLieu('reikland');
    runFlow(banc.getState, banc.setState, { kind: 'test', test: duLieu, reussite: poser(REUSSI, 'groupe'), echec: poser(ECHOUE, 'groupe') } as never, 'Lieu');
    const rangees = banc.getState().pendingCascade?.participants[0].participants ?? [];
    expect(rangees.map((r) => [r.id, r.target])).toEqual([['fort', 60]]);
  });

  it('sans Savoir déclaré à la région, nul ne peut le tenter : la branche échec, sans jet', () => {
    auLieu();
    runFlow(banc.getState, banc.setState, { kind: 'test', test: duLieu, reussite: poser(REUSSI, 'groupe'), echec: poser(ECHOUE, 'groupe') } as never, 'Lieu');
    expect(banc.getState().pendingCascade).toBeNull();
    expect(portes()).toEqual([[ECHOUE], [ECHOUE]]);
  });
});

describe('le Flow que porte un héros', () => {
  const porte = (f: Flow) => runFlow(banc.getState, banc.setState, f, 'Porté', { heroId: 'faible' });

  it('le Test d’une Compétence avancée qu’il n’a pas est raté sans jet (LDB 09 l.30 ; Lustria 83 l.115)', () => {
    porte({ kind: 'test', test: { skill: { id: AVANCEE } }, reussite: poser(REUSSI, 'heros'), echec: poser(ECHOUE, 'heros') } as never);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(portes()).toEqual([[], [ECHOUE]]);
  });

  it.each([['sans bien de prix, laisser son bien est fermé', [], true], ['avec un bien de prix, le choix est ouvert', [{ valeurDeMarche: { gold: 1, silver: 0, brass: 0 } }], false]] as const)('%s (Lustria 83 l.116-117)', (_, biens, ferme) => {
    banc.setState({ party: banc.getState().party.map((h) => ({ ...h, items: biens.map((b, i) => ({ uid: `bien-${i}`, label: 'Bien', kind: 'misc', qualities: [], enc: 1, equipped: false, ...b })) })) } as never);
    porte({ kind: 'choix', invite: 'Encaisser ?', options: [{ id: 'oui', label: 'Oui' }, { id: 'non', label: 'Non', flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'objetPerdu', tirage: 'plusPrecieux' }] } } }] } as never);
    const etape = banc.getState().pendingCascade?.participants.find((e) => e.kind === 'choixDeFlux');
    expect(etape?.options?.map((x) => x.refus !== undefined)).toEqual([false, ferme]);
  });
});
