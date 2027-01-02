/** La résolution d'une Activité : ce que son jet donne à la boucle qui la tient. LDB 12 l.127 ; ACE Annexe I ; ADE II 29 ; MyEdO/game#5483 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { resolutionSchema, type FlowDeBoucle } from '../data/schemas/grammaire/resolutionDActivite';
import type { FaitDeBataille } from '../data/schemas/grammaire/valeurs/enums';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import { doffice, etape, resolution, si } from './resolution.testkit';
import { feuillesDeLaResolution, flowDeLOuvrage, issueAnnoncee, issueDActivite, pireIssue, testDeclare, testLibre, travailDeMer } from './resolutionDActivite';
import { issueDeTest } from './issueDeTest';
import { issue } from './tests.testkit';

const livre = {
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'skills.json': [{ id: 'survie', type: 'skills', label: 'Survie', characteristic: 'intelligence', acces: 'base', specs: [], source: { book: 'livre-de-test', page: 1 } }],
} satisfies LivreDeTest;
const cat = catalogueDeTest(livre);
const TEST = { skill: { id: 'survie' }, difficulty: 'intermediaire' } as const;

/** Le Test simple jeté à `roll`, d'issue `reussi` au DR `sl`. */
const de = (roll: number, reussi: boolean, sl: number, catalogue = cat, faits: readonly FaitDeBataille[] = []) =>
  ({ roll, issue: issueDeTest({ roll, target: 50, ...issue(sl, reussi) }, { requis: 0 }, catalogue), faits });
/** Une op qui se reconnaît à son montant. */
const marque = (n: number) => [{ op: 'heal' as const, amount: n }];
const lues = (def: { resolution: ReturnType<typeof resolution> }, jet: Omit<ReturnType<typeof de>, 'roll'> & { roll: number | null }, catalogue = cat) =>
  issueDActivite(def, jet, catalogue).ops.map((o) => (o.op === 'heal' ? o.amount : o.op));

describe('issueDActivite — la branche de l’issue, ses Conditions jugées au jet', () => {
  it('chaque issue joue sa branche, dans l’ordre', () => {
    const def = { resolution: resolution(TEST, [marque(1), marque(2)], [marque(3)]) };
    expect([lues(def, de(42, true, 2)), lues(def, de(42, false, -1))]).toEqual([[1, 2], [3]]);
  });

  it('un seuil en DR ou en palier départage ses deux branches', () => {
    const seuil = (value: number | 'impressionnant') => ({ resolution: resolution(TEST, [si({ kind: 'slThreshold', op: '>=', value }, marque(1), marque(2))]) });
    expect([3, 4, 5, 6].map((sl) => lues(seuil('impressionnant'), de(42, true, sl)))).toEqual([[2], [1], [1], [1]]);
    expect([2, 3].map((sl) => lues(seuil(3), de(42, true, sl)))).toEqual([[2], [1]]);
  });

  it('une Maladresse, un double réussi et le dé d’un Test se lisent au jet', () => {
    const def = { resolution: resolution(TEST, [si({ kind: 'double' }, marque(1)), si({ kind: 'deDuTest', value: 1 }, marque(2))], [si({ kind: 'maladresse' }, marque(3), marque(4))]) };
    expect([de(44, true, 0), de(1, true, 3), { ...de(1, true, 3), roll: null }, de(44, false, -1), de(42, false, -1)].map((jet) => lues(def, jet))).toEqual([[1], [2], [], [3], [4]]);
  });

  it('sous `test-critiques-doubles`, un double réussi à DR +2 est Stupéfiant (LDB 12 l.127)', () => {
    const doubles = catalogueDeTest({ ...livre, regles: { 'test-critiques-doubles': true } });
    const def = { resolution: resolution(TEST, [si({ kind: 'slThreshold', op: '>=', value: 'stupefiant' }, marque(1), marque(2))]) };
    expect([cat, doubles].map((c) => lues(def, de(22, true, 2, c), c))).toEqual([[2], [1]]);
    expect(lues(def, de(23, true, 2, doubles), doubles)).toEqual([2]);
  });

  it('un fait de la Scène ouvre sa branche, `not` la ferme', () => {
    const fait = (f: FaitDeBataille): Condition => ({ kind: 'faitDeBataille', fait: f });
    const def = { resolution: resolution(TEST, [si(fait('generalDown'), marque(1)), si({ kind: 'not', of: fait('intervention') }, marque(2))]) };
    expect([[], ['generalDown'], ['intervention']].map((faits) => lues(def, de(42, true, 2, cat, faits as FaitDeBataille[])))).toEqual([[2], [1, 2], []]);
  });

  it('range chaque feuille à sa boucle, et laisse à `runFlow` ce qui vise le groupe ou lit la partie', () => {
    const pese = { type: 'peserSurLaBataille', side: 'ennemi', target: 'might', echelle: 'fixed', amount: -5 } as const;
    const groupe: FlowDeBoucle = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: marque(1) } };
    const partie = si({ kind: 'flag', expr: 'ouvert' }, marque(2));
    const navire: FlowDeBoucle = { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: marque(3) } };
    const def = { resolution: resolution(TEST, [etape('abri'), pese, { type: 'enchainerLesScenes', scenes: ['charge' as never] }, groupe, partie, navire]) };
    expect(issueDActivite(def, de(42, true, 2), cat)).toEqual({ ops: [], auNavire: marque(3), etape: 'abri', bataille: [pese], scenes: ['charge'], suites: [groupe, partie] });
  });

  it('sans Test, elle donne sa branche d’office ; sans résolution, rien', () => {
    expect(issueDActivite({ resolution: doffice(etape('countsAsRest')) }, de(42, false, -1), cat).etape).toBe('countsAsRest');
    expect(issueDActivite({}, de(42, true, 1), cat)).toEqual({ ops: [], auNavire: [], bataille: [], scenes: [], suites: [] });
  });
});

describe('ce que la donnée annonce avant le jet', () => {
  const def = { resolution: resolution(TEST, [etape('abri'), si({ kind: 'slThreshold', op: '>=', value: 3 }, marque(1))], [marque(2), si({ kind: 'slThreshold', op: '<=', value: 'stupefiant' }, marque(3)), si({ kind: 'maladresse' }, marque(4))]) };
  it('`issueAnnoncee` : une réussite sans marge ; `pireIssue` : le plus bas échec, hors Maladresse', () => {
    expect(issueAnnoncee(def, cat)).toMatchObject({ etape: 'abri', ops: [] });
    expect(pireIssue(def, cat).ops).toEqual([...marque(2), ...marque(3)]);
  });
  it('le Test se lit au choix de ses voies, ou à compétence libre', () => {
    const libre = { libre: [{ id: 'survie' }], difficulty: 'intermediaire' as const };
    expect([testDeclare(def), testLibre(def)]).toEqual([TEST, undefined]);
    expect([testDeclare({ resolution: resolution(libre) }), testLibre({ resolution: resolution(libre) })]).toEqual([undefined, libre]);
  });
  it('le travail de mer d’une Activité, et de nulle autre', () => {
    expect([travailDeMer({ resolution: resolution(TEST, [{ type: 'cartographierLaMer' }]) })?.type, travailDeMer(def)]).toEqual(['cartographierLaMer', undefined]);
  });
  it('chaque feuille dit le fait le plus proche qui l’ouvre', () => {
    const scene = si({ kind: 'faitDeBataille', fait: 'combatWon' }, si({ kind: 'faitDeBataille', fait: 'intervention' }, marque(1)), marque(2));
    expect(feuillesDeLaResolution(doffice(scene, marque(3))).map((f) => f.fait)).toEqual(['intervention', 'combatLost', undefined]);
    expect(feuillesDeLaResolution(doffice(scene))[0].sur).toEqual(['alors', 'alors', 'effet']);
  });
});

describe('flowDeLOuvrage — le Flow que l’issue fait jouer d’un trait', () => {
  it('chacun des créateurs subit la sienne, après ce qui la précède', () => {
    const def = { resolution: doffice(si({ kind: 'slThreshold', op: '>=', value: 0 }, marque(1), { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: marque(2) } }, { kind: 'effet', effet: { type: 'surLesCreateurs', ops: marque(3) } }] })) };
    const subi = (heroId: string) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId, ops: marque(3) } });
    expect(flowDeLOuvrage(def, de(42, false, -2), ['a', 'b'], cat)).toEqual({ kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: marque(2) } }, { kind: 'sequence', etapes: [subi('a'), subi('b')] }] });
  });
  it('rien à jouer ne rend rien', () => {
    expect(flowDeLOuvrage({ resolution: resolution(TEST, [si({ kind: 'double' }, marque(1))]) }, de(42, true, 2), [], cat)).toBeUndefined();
  });
});

describe('la forme d’une résolution', () => {
  const fautes = (v: unknown) => parserSousCatalogue(resolutionSchema, v, cat).error?.issues.map((i) => i.path.join('.')) ?? [];
  const choix = (flow: FlowDeBoucle): FlowDeBoucle => ({ kind: 'choix', invite: 'Continuer ?', options: [{ id: 'oui', label: 'Oui', flow }, { id: 'non', label: 'Non', flow: { kind: 'sequence', etapes: [] } }] });
  it('une feuille de boucle ou une Condition du jet se place sous le Test, une séquence ou une Condition du jet', () => {
    expect(fautes(resolution(TEST, [si({ kind: 'double' }, etape('abri'))]))).toEqual([]);
    expect(fautes(resolution(TEST, [choix({ kind: 'effet', effet: etape('abri') })]))).toEqual(['reussite.options.0.flow']);
    expect(fautes(resolution(TEST, [], [si({ kind: 'flag', expr: 'ouvert' }, etape('abri'))]))).toEqual(['echec.alors']);
    expect(fautes(resolution(TEST, [choix(si({ kind: 'deDuTest', value: 1 }, marque(1)))]))).toEqual(['reussite.options.0.flow']);
  });
  it('le Test à la racine est celui de l’Activité', () => {
    expect(fautes({ kind: 'test', test: { characteristic: 'force', opposed: true }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } })).not.toEqual([]);
  });
});
