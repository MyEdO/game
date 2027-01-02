/**
 * Les Ambitions toutes faites d'une sorte (`exemples`), celle prise comme une autre (`deLaSorte`), l'étape que le joueur
 * déclare (`declaree`), le Trait sans Cible d'une Ambition en cours, celle qui se garde (`tenace`) et l'op qui l'abandonne,
 * sur des sortes de fixture. HEPG 17 l.9-48 ; HEPG 18 l.7-13 ; MyEdO/game#7492
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as activitesSchema } from '../data/schemas/defs/regles/activities';
import { schema as sortesSchema } from '../data/schemas/defs/personnages/sortesDAmbition';
import { schema as traitsSchema } from '../data/schemas/defs/creatures/traits';
import { narratifSchema, type Ambition } from '../data/schemas/defs-scenes/narratif';
import type { ActivityDef } from '../engine/equipageDEtape';
import { campaignStart, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Coeur } from '../engine/modeleDeProgression';
import { nourri } from '../engine/privation.testkit';
import type { ContexteDeTest } from '../engine/types';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { carnetEnVue } from './campagne';
import { draineCascade } from './cascade.testkit';
import { applyEffects, relireLesConditionsDEtat, runFlow } from './effets/effets';
import { placeDuHeros } from './compagnies';
import { engage } from './creation/engagement.testkit';
import { confirmerLeTestDuFlow, pratiquer, tirerSansEffet } from './interlude.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { ecrireActeur } from './monde/combatants';
import { testFlow } from './monde/flow';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { intentAllowedFor } from './netOwnership';
import { initialNet } from './etat';
import { lireSave, snapshotSave } from './persistance/save';
import { refusDeLActivite } from './verdictsDInterlude/apprentissage';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

const COEURS = ['4e', '5e'] as const;
const REGLE = 'regle-du-banc';
const [HUMEUR, HANTISE, IDEE_FIXE, SONGE, RENONCER] = ['humeur-du-banc', 'hantise-du-banc', 'idee-fixe-du-banc', 'songe-du-banc', 'renoncer-du-banc'];
const COMPROMIS = 'test-compromis';

const source = sourceDuCoeur('4e');
const px = (amount: number) => [{ op: 'px', amount }];
const elfe = { kind: 'all', of: [{ kind: 'species', id: 'hauts-elfes' }, { kind: 'regle', rule: { id: REGLE }, value: true }] };
const ops = (...o: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } });
const revers = (op: string, value: number) => ({ kind: 'si', condition: { kind: 'compare', subject: { who: 'target', jauge: { id: HUMEUR } }, op, value }, alors: ops({ op: 'testMod', amount: -2, unite: 'dr', effet: COMPROMIS }) });
const leve = (trigger: string) => ({ trigger, on: 'soi', flow: ops({ op: 'leverLEffetDurable', effet: COMPROMIS }) });

const TRAIT = { id: HANTISE, type: 'traits', label: HANTISE, desc: 'Hanté.', source, rendu: null, passive: [{ op: 'issueDeSeance', issues: ['reussite', 'echec'], contexte: 'psych', moment: 'toutMoment' }], effects: [
  { trigger: 'onIssueChoisie', on: 'soi', flow: revers('<=', 0) },
  { trigger: 'onHorloge', tousLes: { semaines: 1 }, on: 'soi', flow: revers('==', -1) },
  leve('onOwnTestPassed'), leve('onOwnTestFailed'),
] };
const palier = (id: string, n: number) => ({ id, label: id, desc: id, min: n, max: n, source });
const JAUGE = { id: HUMEUR, type: 'jauges', label: HUMEUR, porteur: 'personnage', base: 0, source, facteurs: [], paliers: [palier('sombre', -1), palier('juste', 0), palier('clair', 1)] };
const exemple = (id: string, etape: object) => ({ id, titre: id, desc: 'Le récit.', etapes: [{ id: `${id}-etape`, desc: 'Le but.', ...etape }] });
const longue = { id: 'ambition-longue' };
const fixe = { when: elfe, aLaPlaceDe: longue, deLaSorte: longue, tenace: true, tantQuElleCourt: { trait: { id: HANTISE } }, auSolde: px(25), suivanteALaSeance: true };
const songe = (id: string) => ({ when: elfe, aLaPlaceDe: { id }, auSolde: [{ op: 'charDRBonus', characteristic: 'force', bonus: 1, surReussite: true, durationDays: 1 }, ...px(7)], suivanteALaSeance: true });
const SORTES = [
  { id: IDEE_FIXE, type: 'sortesDAmbition', label: IDEE_FIXE, source, portee: 'heros', coeurs: { '4e': fixe, '5e': fixe }, exemples: [exemple('collection', { declaree: true }), exemple('doctrine', { declaree: true })] },
  { id: SONGE, type: 'sortesDAmbition', label: SONGE, source, portee: 'heros', coeurs: { '4e': songe('ambition-courte'), '5e': songe('ambition-longue') }, exemples: [exemple('dragon', { declaree: true }), exemple('vague', { declaree: true })] },
];
const ACTIVITE = {
  id: RENONCER, type: 'activities', label: RENONCER, icon: 'ressource/determination', source, contexts: ['interlude'], temps: { activites: 1 },
  flow: { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'complexe', stake: { authored: 'Y renoncer.' } }, reussite: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'abandonnerLAmbition', sorte: { id: IDEE_FIXE } }] } }, echec: EMPTY_FLOW },
  when: { kind: 'has', who: 'target', what: 'trait', ref: { id: HANTISE } }, refus: { texte: 'Rien à quoi renoncer.' },
} as unknown as ActivityDef;

const catalogue = (coeur: Coeur, allumee = true): Catalogue => catalogueAvec({
  'reglesOptionnelles.json': [{ type: 'reglesOptionnelles', id: REGLE, label: REGLE, citation: 'HEPG 17 l.9', group: 'Psychologie', kind: 'flag', default: false }], 'jauges.json': [JAUGE], 'traits.json': [TRAIT], 'sortesDAmbition.json': SORTES, 'activities.json': [ACTIVITE],
} as never, { regles: { [REGLE]: allumee }, coeur });

const GLOIRE = { ...exemple('gloire', { when: { kind: 'flag', expr: 'gloire' } }), sorte: longue } as Ambition;
const FORTUNE = { ...exemple('fortune', { when: { kind: 'flag', expr: 'fortune' } }), sorte: longue } as Ambition;

/** Le banc au cœur `coeur`, règle `allumee` : le haut-elfe `e1` et l'humain `h1`, `ambitions` au narratif. */
function ouvrir(coeur: Coeur = '4e', { allumee = true, ambitions = [GLOIRE, FORTUNE] }: { allumee?: boolean; ambitions?: Ambition[] } = {}): Banc {
  resetSceneRegistry();
  const cat = catalogue(coeur, allumee);
  const banc = ouvrirLeBanc({ catalogue: cat });
  const scene = emptyScene('scene', 6, 6);
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'scene', worldMap: null, narratif: { ...emptyNarratif(), ambitions }, projet: null });
  for (const id of ['e1', 'h1']) banc.getState().recruterLeHeros(engage(id, undefined, cat));
  banc.setState((s) => ecrireActeur(s, ['e1', 'h1'], ({ progression: _progression, ...h }) => nourri({ ...h, activeEffects: [], ...(coeur === '5e' ? { progression: '5e' as const } : {}), xp: 0, talents: [], traits: [], species: h.id === 'e1' ? 'hauts-elfes' : 'humains-reiklander' })));
  banc.setState({ gameTime: campaignStart(), lastUpkeepDay: dayIndex(campaignStart()), lastNightDay: dayIndex(campaignStart()) });
  return banc;
}
const lui = (b: Banc, id = 'e1') => garanti(placeDuHeros(b.getState(), id), id, 'héros placé').heros;
const humeur = (b: Banc, score: number) => b.setState((s) => ecrireActeur(s, 'e1', (h) => ({ ...h, jauges: { [HUMEUR]: { score } } })));
const finDeSeance = (b: Banc) => { applyEffects(b.getState, b.setState, [{ type: 'sessionEnd' }]); };
const enCours = (b: Banc) => b.getState().objectives.map((o) => o.id.replace('-etape', ''));
const hante = (b: Banc) => (lui(b).traits ?? []).some((t) => t.id === HANTISE);
const compromis = (b: Banc) => (lui(b).activeEffects ?? []).filter((e) => e.effectId === COMPROMIS).length;
/** Ce qu'offre le carnet à `qui` : chaque Ambition, et les sortes sous lesquelles elle se prend aussi. */
const offres = (b: Banc, qui = 'e1') => Object.fromEntries(carnetEnVue(b.getState()).choix.filter((c) => c.heros?.id === qui).flatMap((c) => c.offertes.map((o) => [o.ambition.id, o.comme.map((x) => x.sorte.id)])));
const refus = (b: Banc) => b.getState().refus?.raison.motif;
const declarer = (b: Banc, id: string, qui = 'e1') => b.getState().declarerLEtape(`${id}-etape`, qui);
/** Un Test de Force de `e1`, sous `contexte` ; `issue` : décidée par l'usage de séance, sinon jetée à `de`. */
const tester = (b: Banc, contexte?: ContexteDeTest, issue?: 'reussite' | 'echec', de = 50) => {
  runFlow(b.getState, b.setState, testFlow({ characteristic: 'force', difficulty: 'intermediaire', noSupport: true, ...(contexte ? { contexte } : {}) }, EMPTY_FLOW as never, EMPTY_FLOW as never), 'Test', { heroId: 'e1' });
  if (issue) b.getState().jetDeciderLIssue('cascade', issue, idDuTest(b.getState()));
  else { imposerLesD100(de); b.getState().jetLancer('cascade', idDuTest(b.getState())); }
  const { success, sl, drDeReussite } = garanti(testOuvert(b.getState()), 'test', 'Test ouvert');
  b.getState().jetValider('cascade');
  return { success, sl, drDeReussite };
};
const couler = (b: Banc, jours: number) => { b.getState().laisserPasserLeTemps(jours * MINUTES_PER_DAY); };
const passer = (b: Banc, jours: number) => { couler(b, jours); draineCascade(b.getState); };

afterEach(() => { vi.restoreAllMocks(); });

describe('la grammaire', () => {
  const CAT = catalogue('4e');
  const fautes = (schema: Parameters<typeof parserSousCatalogue>[0], v: unknown) => parserSousCatalogue(schema, v, CAT).error?.issues.map((i) => i.path.join('.'));

  it('les fixtures se lisent', () => {
    expect([fautes(sortesSchema, SORTES), fautes(traitsSchema, [TRAIT]), fautes(activitesSchema, [ACTIVITE]), fautes(narratifSchema, { ...emptyNarratif(), ambitions: [GLOIRE] })]).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('une étape à la fois jugée et déclarée, un id d’Ambition ou d’étape déjà pris par un exemple : refusés', () => {
    const [fixee, songee] = SORTES;
    const deux = { ...fixee, exemples: [exemple('collection', { declaree: true, when: { kind: 'always' } })] };
    expect(fautes(sortesSchema, [deux])).toEqual(['0.exemples.0.etapes.0.declaree']);
    expect(fautes(sortesSchema, [fixee, { ...songee, exemples: [exemple('collection', { declaree: true })] }])?.every((p) => p.startsWith('1.exemples.0'))).toBe(true);
    const narratif = (a: object) => fautes(narratifSchema, { ...emptyNarratif(), ambitions: [{ ...a, sorte: longue }] });
    expect(narratif(exemple('dragon', {}))).toContain('ambitions.0.id');
    expect(narratif({ ...exemple('neuve', {}), etapes: [{ id: 'dragon-etape', desc: 'Le but.' }] })).toEqual(['ambitions.0.etapes.0.id']);
  });
});

describe('les Ambitions toutes faites d’une sorte', () => {
  it.each(COEURS)('au cœur %s : offertes à qui la Condition s’ouvre ; règle éteinte, rien', (coeur) => {
    const b = ouvrir(coeur);
    expect(offres(b)).toEqual({ gloire: [IDEE_FIXE], fortune: [IDEE_FIXE], collection: [], doctrine: [], dragon: [], vague: [] });
    expect(offres(b, 'h1')).toEqual({ gloire: [], fortune: [] });
    expect(offres(ouvrir(coeur, { allumee: false }))).toEqual({ gloire: [], fortune: [] });
  });

  it('une partie sans Ambition au narratif les offre', () => {
    expect(Object.keys(offres(ouvrir('4e', { ambitions: [] })))).toEqual(['dragon', 'vague', 'collection', 'doctrine']);
  });
});

describe('l’étape que le joueur déclare (HEPG 18 l.9-11)', () => {
  it.each(COEURS)('au cœur %s : déclarée, payée une fois ; la place reste prise jusqu’à la fin de la séance', (coeur) => {
    const b = ouvrir(coeur);
    b.getState().fixerLAmbition('dragon', 'e1');
    relireLesConditionsDEtat(b.getState, b.setState);
    expect([enCours(b), lui(b).xp], 'rien ne la solde seule').toEqual([['dragon'], 0]);
    expect(carnetEnVue(b.getState()).objectifs.find((o) => o.nature === 'ambition')).toMatchObject({ etapes: [{ declarer: { verbe: 'declarerLEtape', args: ['dragon-etape', 'e1'] } }] });
    declarer(b, 'dragon');
    expect([enCours(b), lui(b).xp]).toEqual([[], 7]);
    declarer(b, 'dragon');
    expect([refus(b), lui(b).xp], 'une fois').toEqual(['etapeNonDeclarable', 7]);
    b.getState().fixerLAmbition('vague', 'e1');
    expect([refus(b), enCours(b)], 'place gardée').toEqual(['ambitionEntamee', []]);
    finDeSeance(b);
    b.getState().fixerLAmbition('vague', 'e1');
    expect(enCours(b)).toEqual(['vague']);
  });

  it('en combat aussi, et le gain vaut toute réussite jusqu’au lendemain', () => {
    const b = ouvrir();
    b.getState().fixerLAmbition('dragon', 'e1');
    b.setState({ battle: { combatants: [lui(b)], order: ['e1'], turn: 0, round: 1, log: [], over: null } } as never);
    declarer(b, 'dragon');
    expect(enCours(b)).toEqual([]);
    b.setState((s) => ({ party: s.party.map((h) => s.battle!.combatants.find((c) => c.id === h.id) ?? h), battle: null }));
    expect(tester(b, undefined, undefined, 3)).toMatchObject({ success: true, drDeReussite: 1 });
    passer(b, 2);
    expect(tester(b, undefined, undefined, 3).drDeReussite ?? 0).toBe(0);
  });

  it('une étape qui ne se déclare pas, ou celle d’un autre, se refuse ; en coop, au siège du héros', () => {
    const b = ouvrir();
    b.getState().fixerLAmbition('gloire', 'e1');
    declarer(b, 'gloire');
    expect([refus(b), enCours(b)]).toEqual(['etapeNonDeclarable', ['gloire']]);
    b.getState().fixerLAmbition('dragon', 'e1');
    declarer(b, 'dragon', 'h1');
    expect(enCours(b)).toContain('dragon');
    b.setState({ net: { ...initialNet(), role: 'host', ownership: { e1: 1, h1: 0 } } } as never);
    expect([0, 1].filter((x) => intentAllowedFor(b.getState(), x, 'declarerLEtape', ['dragon-etape', 'e1']))).toEqual([1]);
  });
});

describe('une Ambition prise comme une autre sorte (HEPG 17 l.9)', () => {
  const prise = (coeur: Coeur = '4e', score = 0) => {
    const b = ouvrir(coeur);
    b.getState().fixerLAmbition('gloire', 'e1', IDEE_FIXE);
    relireLesConditionsDEtat(b.getState, b.setState);
    humeur(b, score);
    return b;
  };

  it.each(COEURS)('au cœur %s : le Trait tient tant qu’elle court, elle paie ce que paie la sorte prise, et se relit', (coeur) => {
    const b = prise(coeur);
    expect([enCours(b), hante(b)]).toEqual([['gloire'], true]);
    expect(carnetEnVue(b.getState()).objectifs.find((o) => o.nature === 'ambition')).toMatchObject({ comme: { id: IDEE_FIXE } });
    const lue = lireSave(JSON.stringify(snapshotSave(b.getState(), '2026-12-16T00:00:00Z')), null, b.getState().catalogue);
    expect(typeof lue === 'string' ? lue : lue.data.ambitionsPrises).toEqual([{ ambition: 'gloire', sorte: IDEE_FIXE, porteur: { heros: 'e1' } }]);
    applyEffects(b.getState, b.setState, [{ type: 'setFlag', flag: 'gloire' }]);
    relireLesConditionsDEtat(b.getState, b.setState);
    expect([lui(b).xp, hante(b)]).toEqual([25, false]);
  });

  it.each(COEURS)('au cœur %s : une seule s’accomplit par séance, déclarée ou prise au paquet', (coeur) => {
    for (const [prendre, accomplir] of [
      [(b: Banc) => b.getState().fixerLAmbition('collection', 'e1'), (b: Banc) => declarer(b, 'collection')],
      [(b: Banc) => b.getState().fixerLAmbition('gloire', 'e1', IDEE_FIXE), (b: Banc) => { applyEffects(b.getState, b.setState, [{ type: 'setFlag', flag: 'gloire' }]); relireLesConditionsDEtat(b.getState, b.setState); }],
    ] as const) {
      const b = ouvrir(coeur);
      prendre(b);
      accomplir(b);
      expect([enCours(b), lui(b).xp]).toEqual([[], 25]);
      b.getState().fixerLAmbition('doctrine', 'e1');
      expect(refus(b), 'un exemple').toBe('ambitionEntamee');
      b.getState().fixerLAmbition('fortune', 'e1', IDEE_FIXE);
      expect(refus(b), 'une du paquet').toBe('ambitionEntamee');
      declarer(b, 'doctrine');
      expect([refus(b), enCours(b), lui(b).xp]).toEqual(['etapeNonDeclarable', [], 25]);
      finDeSeance(b);
      b.getState().fixerLAmbition('doctrine', 'e1');
      declarer(b, 'doctrine');
      expect(lui(b).xp, 'la séance suivante').toBe(50);
    }
  });

  it('prise à sa propre sorte, aucun Trait ; sous une sorte qui ne la prend pas, refusée', () => {
    const b = ouvrir();
    b.getState().fixerLAmbition('gloire', 'e1', SONGE);
    expect([refus(b), enCours(b)]).toEqual(['ambitionNonOfferte', []]);
    b.getState().fixerLAmbition('gloire', 'e1');
    relireLesConditionsDEtat(b.getState, b.setState);
    expect([enCours(b), hante(b)]).toEqual([['gloire'], false]);
  });

  it('l’issue se décide une fois par séance ; le Test suivant, et lui seul, perd 2 DR', () => {
    const b = prise();
    const nu = tester(b).sl;
    expect(tester(b, 'psych', 'reussite')).toMatchObject({ success: true, sl: 0 });
    expect(compromis(b)).toBe(1);
    expect(tester(b).sl).toBe(nu - 2);
    expect([compromis(b), tester(b).sl]).toEqual([0, nu]);
    runFlow(b.getState, b.setState, testFlow({ characteristic: 'force', difficulty: 'intermediaire', noSupport: true, contexte: 'psych' }, EMPTY_FLOW as never, EMPTY_FLOW as never), 'Test', { heroId: 'e1' });
    b.getState().jetDeciderLIssue('cascade', 'echec', idDuTest(b.getState()));
    expect(refus(b), 'une fois par séance').toBe('jetFerme');
    b.getState().jetLancer('cascade', idDuTest(b.getState()));
    b.getState().jetValider('cascade');
    finDeSeance(b);
    expect(tester(b, 'psych', 'echec')).toMatchObject({ success: false });
  });

  it('aucun revers au clair ; au sombre, un par semaine, même sans usage', () => {
    const clair = prise('4e', 1);
    tester(clair, 'psych', 'reussite');
    passer(clair, 8);
    expect(compromis(clair)).toBe(0);
    const juste = prise('4e', 0);
    passer(juste, 8);
    expect(compromis(juste)).toBe(0);
    const sombre = prise('4e', -1);
    couler(sombre, 9);
    expect(compromis(sombre)).toBe(1);
    draineCascade(sombre.getState);
    tester(sombre);
    expect(compromis(sombre), 'joué').toBe(0);
    couler(sombre, 9);
    expect(compromis(sombre), 'la semaine suivante').toBe(1);
  });

  it('elle se garde ; l’Activité, ouverte à qui tient le Trait, l’abandonne et le Trait part', () => {
    const b = prise();
    b.getState().fixerLAmbition('fortune', 'e1');
    expect([refus(b), enCours(b)]).toEqual(['ambitionTenace', ['gloire']]);
    b.setState({ screen: 'interlude', bank: [] });
    b.actions.ouvrirLInterlude(3);
    tirerSansEffet(b.getState);
    expect([refusDeLActivite(b.getState(), 'h1', ACTIVITE), refusDeLActivite(b.getState(), 'e1', ACTIVITE)]).toEqual([{ motif: 'accesReserve', texte: 'Rien à quoi renoncer.' }, null]);
    pratiquer(b.getState, 'e1', RENONCER);
    confirmerLeTestDuFlow(b, false, -1);
    expect([enCours(b), hante(b)], 'raté').toEqual([['gloire'], true]);
    pratiquer(b.getState, 'e1', RENONCER);
    confirmerLeTestDuFlow(b, true, 1);
    relireLesConditionsDEtat(b.getState, b.setState);
    expect([enCours(b), hante(b), lui(b).xp]).toEqual([[], false, 0]);
  });
});
