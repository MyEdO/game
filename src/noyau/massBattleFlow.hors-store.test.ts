import { resolution } from '../engine/resolution.testkit';
import { bibliothequeDe, composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { capterLesEntrees } from './banc.testkit';
import { armyMight, armyStartMight, fermetureDuRoundSuivant, massBattleTrackHit } from './chocDeBataille';
import { refusDeSceneDeBataille } from './massBattleFlow';
import { batailleEnVue } from './batailleEnVue';
import type { Combatant } from '../engine/types';
import { poserLEtat } from '../engine/poseDesEtats';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { brancherLeCatalogue } from '../engine/policy';
import { activiteOuverte } from './interlude.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { applyEffects } from './effets/effets';
import { imposerLesD100 } from './battleRng.testkit';
import { etapeCourante } from './cargaison.testkit';
import * as resolutions from '../engine/resolutionDActivite';
import { secondReadOf } from './jetDeLEtape';
import type { CascadeRoll } from './pendings/cascade';
import { garanti } from '../lib/garanti';
import { auFait, catalogueDeBataille, effet, scene, sceneId, source } from './batailleDeMasse.testkit';
import {
  A,
  aguerri,
  auRound,
  banc,
  C,
  choquer,
  comptes,
  derniereLigne,
  engager,
  etape,
  groupeDeBataille,
  jeter,
  jeterAuDR,
  leftOf,
  mbState,
  partyWithWarLore,
  poster,
  prep,
  rouvrirLeBanc,
  start,
} from './batailleRangee.testkit';

beforeEach(() => rouvrirLeBanc());

describe('amorcerLaBataille / état', () => {
  it('interlude ouvert : la prépa reste DANS l\'interlude (« Interlude c\'est interlude ») — écran interlude, phase prep', () => {
    start(); // interlude ouvert (budget de préparation)
    const s = banc.getState();
    expect(s.screen).toBe('interlude'); // pas d'écran de bataille séparé : la prépa se joue dans l'interlude
    expect(armyMight(s.massBattle!.allie)).toBe(50);
    expect(armyMight(s.massBattle!.ennemi)).toBe(55);
    expect(s.massBattle?.phase).toBe('prep');
    expect(s.massBattle?.situation).toEqual([]); // composée seulement à `engagerLaBataille`
    expect(s.massBattle?.pool.length).toBeGreaterThan(0);
  });

  it('sans interlude : aucune préparation possible → bataille engagée directement (écran massBattle, phase round)', () => {
    start({}, groupeDeBataille(), { interludeLeft: 0 });
    const s = banc.getState();
    expect(s.screen).toBe('massBattle');
    expect(s.massBattle?.phase).toBe('round'); // Round 1 direct (pas de prep sans budget)
    expect(s.massBattle?.situation.length).toBeGreaterThan(0); // situation composée à l'engagement
  });

  it('refuse de s\'ouvrir en plein combat tactique', () => {
    banc.setState({ massBattle: null, battle: { combatants: [] } as any });
    banc.getState().amorcerLaBataille({ puissanceAlliee: 40, puissanceEnnemie: 40 });
    expect(banc.getState().massBattle).toBeNull();
  });

  it('le Test d’une préparation est une étape de la cascade, de son genre, qui porte son Activité et son enjeu', () => {
    start();
    prep('inspire');
    expect(etape()).toMatchObject({
      kind: 'bataille-preparation', meta: { activite: 'inspire' }, stake: { key: { kind: 'bataille-preparation', entryId: 'inspire' } },
    });
    expect(activiteOuverte(banc.getState())).toBeNull();
  });
});

describe('Situation par Round (ADE II 29 l.5-7) — sous-ensemble, pas tout le catalogue', () => {
  it('une situation authorée est présentée telle quelle (≠ catalogue complet)', () => {
    start({ situations: [['motivation', 'ligne-de-mire']] });
    auRound();
    const mb = mbState();
    expect(mb.situation).toEqual(['motivation', 'ligne-de-mire']);
    expect(mb.situation.length).toBeLessThan(mb.pool.length);
  });

  it('sans situation écrite, un dé désigne la première Scène présentée, les suivantes dans l’ordre de la liste, qui reprend à son début', () => {
    start({ situations: undefined, situationSize: 2, scenes: ['motivation', 'ligne-de-mire', 'compte-a-rebours'], plannedRounds: 2 });
    auRound();
    expect(etape()).toMatchObject({ kind: 'bataille-ouverture', worldOwner: true, de: { spec: { n: 1, sides: 3 } } });
    expect(mbState().situation).toEqual([]);
    jeter(3);
    expect(mbState().situation).toEqual(['compte-a-rebours', 'motivation']);
    banc.setState({ massBattle: { ...mbState(), imposed: ['charge'] } });
    choquer();
    banc.getState().fenetreValider('batailleDeMasse');
    jeter(1);
    expect(mbState()).toMatchObject({ situation: ['motivation', 'ligne-de-mire', 'charge'], imposed: [] });
  });

  it('une liste que la situation contient toute se présente sans dé', () => {
    start({ situations: undefined, situationSize: 2, scenes: ['motivation', 'ligne-de-mire'] });
    auRound();
    expect([etape(), mbState().situation]).toEqual([null, ['motivation', 'ligne-de-mire']]);
  });
});

describe('Discours inspirant (ADE II 28 l.15)', () => {
  it('un succès accorde +10 au Test de Puissance du premier Round, que le journal dit', () => {
    start();
    prep('inspire');
    const entrees = capterLesEntrees(banc);
    jeterAuDR(2);
    expect(mbState().firstRoundBonus).toBe(10);
    expect(mbState().activitiesDone).toContain('inspire');
    expect(comptes(entrees)).toEqual([C({
      flux: 'batailleDeMasse', quoi: 'resolution', activite: A('inspire'), effets: [{ target: 'firstRoundBonus', amount: 10 }], enchaine: [],
    })]);
  });

  it('un échec ne donne aucun bonus, et le journal dit l’Activité échouée', () => {
    start();
    prep('inspire');
    const entrees = capterLesEntrees(banc);
    jeterAuDR(-3);
    expect(mbState().firstRoundBonus).toBe(0);
    expect(mbState().activitiesDone).toContain('inspire');
    expect(comptes(entrees)).toEqual([C({ flux: 'batailleDeMasse', quoi: 'resolution', activite: A('inspire'), effets: [], reussie: false, enchaine: [] })]);
  });

  it('sa Difficulté est DÉRIVÉE de l’écart de Puissance (ADE II 28 l.15), par le canal générique des Activités', () => {
    start({ puissanceAlliee: 70, puissanceEnnemie: 40 });
    prep('inspire');
    expect(etape()?.difficulty).toBe('facile');

    rouvrirLeBanc();
    start({ puissanceAlliee: 30, puissanceEnnemie: 60 });
    prep('inspire');
    expect(etape()?.difficulty).toBe('tresDifficile');
  });
});

describe('Activités de bataille pré-combat (ADE II 28 l.23-50)', () => {
  it('Planification réussie : +10 permanent aux Tests de Puissance ; débloque l\'Infiltration', () => {
    start({}, partyWithWarLore());
    prep('planification');
    expect(etape()?.meta?.activite).toBe('planification');
    jeterAuDR(3);
    const mb = mbState();
    expect(mb.modificateurAllie).toBe(10); // Succès (DR 3 < 6) → +10 (ADE II 28 l.25)
    expect(mb.planned).toBe(true);
    expect(mb.activitiesDone).toContain('planification');
  });

  it('Planification Stupéfiante (DR ≥ 6) : +20 (ADE II 28 l.25)', () => {
    start({}, partyWithWarLore(undefined, 40));
    prep('planification');
    jeterAuDR(6);
    expect(mbState().modificateurAllie).toBe(20);
  });

  it('Sabotage requiert le Repérage ; réduit la Puissance ennemie de départ (ADE II 28 l.48-50)', () => {
    start();
    prep('sabotage');
    expect(etape()).toBeNull();
    prep('reperage');
    jeterAuDR(2);
    expect(mbState().scouted).toBe(true);
    prep('sabotage');
    jeterAuDR(2);
    expect(armyStartMight(mbState().ennemi)).toBe(50); // 55 − 5
    expect(armyMight(mbState().ennemi)).toBe(50);
  });

  it('Rassembler des forces (ADE II 28 l.40) : Stupéfiant → +10 de Puissance de DÉPART (le plafond suit)', () => {
    start({ puissanceAlliee: 50 }, groupeDeBataille().map((h) => aguerri(h, 'commandement', 40)));
    prep('rassembler-des-forces');
    jeterAuDR(6);
    expect(armyStartMight(mbState().allie)).toBe(60);
    expect(armyMight(mbState().allie)).toBe(60);
  });

  it('budget UNIQUE : sans interlude ouvert, AUCUNE préparation possible (Round 1 direct)', () => {
    start({}, partyWithWarLore(), { interludeLeft: 0 });
    expect(banc.getState().interlude).toBeNull();
    prep('inspire');
    expect(etape()).toBeNull();
    prep('planification');
    expect(etape()).toBeNull();
  });
});

describe('Meneur qui ne peut pas tenter (LDB 09 l.30, ADE II 28 l.9, ADE II 29 l.7) : refus NOMMÉ, jamais un remplaçant', () => {
  /** Met un héros hors d'action par la couture des États (LDB 16 l.113). */
  const ko = (h: Combatant): Combatant => { const c = structuredClone(h); poserLEtat(c, 'inconscient', 1, banc.getState().catalogue, { auteur: null }); return c; };

  it('Planification (soutenable) : le meneur sans Savoir (Guerre) est refusé, budget intact', () => {
    start(); // soldat + chasseur, aucun n'a d'Augmentation en Savoir (Guerre)
    const [a, b] = banc.getState().party;
    prep('planification', a.id);
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'postedCannot', qui: [a.label], action: 'Planification' });
    expect([leftOf(a.id), leftOf(b.id)]).toEqual([3, 3]);
  });

  it('Planification : le meneur sans Savoir (Guerre) n’est pas remplacé par celui qui l’a', () => {
    const [soldat, chasseur] = groupeDeBataille();
    start({}, [partyWithWarLore([soldat])[0], chasseur]);
    prep('planification', chasseur.id);
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'postedCannot', qui: [chasseur.label], action: 'Planification' });
  });

  it('Activité SOLO : le meneur Inconscient n’est pas remplacé (Discours inspirant)', () => {
    const [soldat, chasseur] = groupeDeBataille();
    start({}, [ko(soldat), chasseur]);
    prep('inspire', soldat.id);
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'postedCannot', qui: [soldat.label], action: 'Discours inspirant' });
  });

  it('Activité COMBINÉE : le meneur hors d’état de la tenter → refus nommé (Repérage)', () => {
    const [soldat, chasseur] = groupeDeBataille().map(ko);
    start({}, [soldat, chasseur]);
    prep('reperage', soldat.id);
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'postedCannot', qui: [soldat.label], action: 'Repérage' });
  });

  it('Scène de Round : ses postés hors d’état de la tenter → refus nommé (Motivation)', () => {
    start({ situations: [['motivation']] }, groupeDeBataille(), { interludeLeft: 0 });
    const [a, b] = banc.getState().party;
    const cible = () => batailleEnVue(banc.getState())!.scenes[0].postes!.find((p) => p.id === a.id)!.test?.cible;
    expect(cible(), 'le Test que chacun y ferait').toBeGreaterThan(0);
    poster('motivation', a.id, b.id);
    banc.setState({ party: banc.getState().party.map(ko) });
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'motivation');
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'postedCannot', qui: [a.label, b.label], action: 'Motivation' });
  });

  it('Scène de Round : aucun PJ posté → refus nommé, aucun Personnage élu d’office (ADE II 29 l.9)', () => {
    start({ situations: [['motivation']] }, groupeDeBataille(), { interludeLeft: 0 });
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'motivation');
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'aucunPoste', action: 'Motivation' });
    expect(mbState().actedHeroes).toEqual([]);
  });
});

describe('Test combiné d\'Activité (ADE II 28 l.19/46) — un jet vs deux compétences', () => {
  it('un effet de DR à chaque Compétence du Repérage compte à chacune des deux lectures (LDB 10 l.19 ; LDB 12 l.206)', () => {
    const lire = (bonus: number): number[] => {
      start({}, groupeDeBataille().map((h) => Object.assign(h, { activeEffects: [{ label: 'Œil vif', bonus: 0, duration: { scale: 'adventure' }, drBonus: ['chevaucher', 'perception'].map((id, i) => ({ skill: { id }, bonus: bonus * (i + 1) })) }] as never })));
      prep('reperage');
      const { id } = etape()!;
      banc.getState().jetLancer('cascade', id);
      banc.getState().jetImposerLeResultat('cascade', 1, id);
      const jete = etape()!;
      return [(jete.result as CascadeRoll).sl, secondReadOf(jete.second, jete.result as CascadeRoll)!.sl];
    };
    const [a, b] = lire(0);
    rouvrirLeBanc();
    const [a2, b2] = lire(1);
    expect([a2 - a, b2 - b].sort()).toEqual([1, 2]);
  });

  it('Repérage combiné : les deux lectures réussies → +10 au bonus de Planification, scouted', () => {
    start();
    prep('reperage');
    const e = etape()!;
    expect(e.meta?.activite).toBe('reperage');
    expect(e.second?.target).toBeGreaterThan(0); // seconde lecture = Test combiné
    jeterAuDR(2);
    expect(mbState().scouted).toBe(true);
    expect(mbState().planningBonus).toBe(10);
  });

  it('Avantage de Test : le dé du Test combiné est modulé pour ses DEUX Tests (CRB 024 l.50-54 ; LDB 12 l.206)', () => {
    start();
    prep('reperage');
    const e = etape()!;
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: e.actorId!, label: 'Source', ops: [{ op: 'grantReverseToken', sens: 'avantage', entreDeuxAventures: true, illimite: true }] }]);
    expect(Math.min(e.target!, e.second!.target), 'témoin : 17 réussit les deux Tests, 71 en rate un').toBeGreaterThanOrEqual(17);
    expect(Math.min(e.target!, e.second!.target)).toBeLessThan(71);
    imposerLesD100(71);
    banc.getState().jetLancer('cascade', e.id);
    vi.restoreAllMocks();
    const jete = etape()!;
    const r = jete.result as CascadeRoll;
    expect(r).toMatchObject({ roll: 17, success: true });
    expect(secondReadOf(jete.second, r)?.success).toBe(true);
  });

  it('Résilience sur un Test combiné à moitié réussi : la réussite forcée vaut pour ses DEUX lectures (LDB 17 l.68 ; LDB 12 l.206)', () => {
    start();
    prep('reperage');
    const e = etape()!;
    const [bas, haut] = [e.target!, e.second!.target].sort((x, y) => x - y);
    expect(haut, 'les deux cibles diffèrent : un dé entre elles réussit l’une et rate l’autre').toBeGreaterThan(bas);
    banc.getState().jetLancer('cascade', e.id);
    banc.getState().jetImposerLeResultat('cascade', haut, e.id);
    banc.setState({ party: banc.getState().party.map((h) => (h.id === e.actorId ? { ...h, resilience: 1 } : h)) });
    banc.getState().jetForcerLaReussite('cascade', e.id);
    const jete = etape()!;
    const r = jete.result as CascadeRoll;
    expect(r.success).toBe(true);
    expect(secondReadOf(jete.second, r)?.success, 'la seconde lecture du dé forcé').toBe(true);
  });

  it.each([
    { seconde: 'plus basse', chevaucher: 30, perception: 0 },
    { seconde: 'plus haute', chevaucher: 0, perception: 30 },
  ])('DR rapide, seconde cible $seconde : la Résilience choisit le meilleur dé qui réussit les deux lectures (LDB 12 l.102, l.206 ; LDB 17 l.68)', ({ chevaucher, perception }) => {
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({ ...livre, regles: { ...livre.regles, 'test-dr-rapide': true } }));
    start({}, groupeDeBataille().map((h) => aguerri(aguerri(h, 'chevaucher', chevaucher), 'perception', perception)));
    prep('reperage');
    const e = etape()!;
    const [bas, haut] = [e.target!, e.second!.target].sort((x, y) => x - y);
    expect(e.second!.target === bas, 'témoin : la seconde cible est la plus basse des deux, ou la plus haute').toBe(perception < chevaucher);
    expect(haut).toBeGreaterThan(bas);
    banc.getState().jetLancer('cascade', e.id);
    banc.getState().jetImposerLeResultat('cascade', haut, e.id);
    banc.setState({ party: banc.getState().party.map((h) => (h.id === e.actorId ? { ...h, resilience: 1 } : h)) });
    banc.getState().jetForcerLaReussite('cascade', e.id);
    const jete = etape()!;
    expect(jete.result, 'en DR rapide, le meilleur dé est le plus haut qui réussit (LDB 12 l.102)').toMatchObject({ roll: bas, success: true });
    expect(secondReadOf(jete.second, jete.result as CascadeRoll)?.success).toBe(true);
    banc.getState().jetImposerLeResultat('cascade', haut, e.id);
    expect(etape()!.result, 'le dé choisi qui rate une lecture est refusé').toMatchObject({ roll: bas });
  });

  it.each([
    ['une seule lecture réussie', 'entre', false],
    ['les deux lectures ratées', 'au-dessus', true],
  ])('un double, %s, dé %s : Maladresse %s (LDB 12 l.127, l.206)', (_cas, ou, maladresse) => {
    start({}, groupeDeBataille().map((h) => aguerri(h, 'perception', 30)));
    prep('reperage');
    const e = etape()!;
    const [bas, haut] = [e.target!, e.second!.target].sort((x, y) => x - y);
    const double = garanti([11, 22, 33, 44, 55, 66, 77, 88].find((d) => (ou === 'entre' ? d > bas && d <= haut : d > haut)), ou, 'double de fixture');
    const espion = vi.spyOn(resolutions, 'issueDActivite');
    jeter(double);
    const { issue } = garanti(espion.mock.calls[0], ou, 'bandes lues')[1];
    espion.mockRestore();
    expect(issue).toMatchObject({ reussi: false, maladresse });
  });

  it('Infiltration combinée : une seule lecture réussie NE réussit PAS l\'Activité', () => {
    start({}, partyWithWarLore());
    prep('planification');
    jeterAuDR(2);
    prep('infiltration');
    const e = etape()!;
    expect(e.meta?.activite).toBe('infiltration');
    const [bas, haut] = [e.target!, e.second!.target].sort((x, y) => x - y);
    expect(haut, 'les deux cibles diffèrent : un dé entre elles réussit l’une et rate l’autre').toBeGreaterThan(bas);
    const modBefore = mbState().modificateurAllie;
    jeter(haut);
    expect(mbState().modificateurAllie).toBe(modBefore); // aucun gain
    expect(mbState().activitiesDone).toContain('infiltration');
  });

  it('le Test de la préparation dit son Activité à la ligne « Tests » d’un Talent (LDB 10 l.747 ; ADE II 28)', () => {
    const livre = livreDe(catalogueDeBataille);
    const talent = { id: 'talent-du-banc', type: 'talents', label: 'Talent', source, max: 1, test: { matches: [{ skill: { id: 'discretion' }, donne: 'drParNiveau', when: { kind: 'testDActivite', activite: { id: 'infiltration' } } }] } };
    const catalogue = catalogueDeTest({ ...livre, 'talents.json': [...(livre['talents.json'] ?? []), talent] } as LivreDeTest);
    const dr = (id: string, prealable: string, talents: Combatant['talents']) => {
      rouvrirLeBanc(catalogue);
      start({}, partyWithWarLore().map((h) => ({ ...h, talents })));
      prep(prealable);
      jeterAuDR(2);
      prep(id);
      const e = etape()!;
      expect([e.meta?.activite, e.teste]).toEqual([id, { skill: { id: 'discretion' } }]);
      banc.getState().jetLancer('cascade', e.id);
      banc.getState().jetImposerLeResultat('cascade', 1, e.id);
      return (etape()!.result as CascadeRoll).sl;
    };
    const apport = (id: string, prealable: string) => dr(id, prealable, [{ talentId: 'talent-du-banc', times: 1 }]) - dr(id, prealable, []);
    expect([apport('infiltration', 'planification'), apport('sabotage', 'reperage')]).toEqual([1, 0]);
  });
});

describe('Scènes cinématiques — les PJ postés y participent (ADE II 29 l.7-9)', () => {
  it('deux PJ résolvent deux Scènes ; les deltas se CUMULENT avant le clash', () => {
    start({ situations: [['ligne-de-mire', 'compte-a-rebours']] });
    auRound();
    const [a, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', a);
    jeterAuDR(2);
    engager('compte-a-rebours', b);
    jeterAuDR(2);
    const mb = mbState();
    expect(armyMight(mb.ennemi)).toBe(55 - 10 - 10); // cumul (−10 Ligne de mire [succès → général tombe], −10 Compte à rebours)
    expect(mb.actedHeroes).toEqual([a, b]);
    expect(mb.resolvedScenes).toEqual(expect.arrayContaining(['ligne-de-mire', 'compte-a-rebours']));
  });

  it('une fois tous les PJ engagés, plus aucune Scène de Test ne s\'ouvre', () => {
    start({ situations: [['ligne-de-mire', 'compte-a-rebours', 'motivation']] });
    auRound();
    const [a, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', a);
    jeterAuDR(2);
    engager('compte-a-rebours', b);
    jeterAuDR(2);
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'motivation');
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'allActed' });
  });

  it('Ligne de mire : le général tombe sur un SUCCÈS (ADE II 29 l.99, DR < 6 suffit) → −10', () => {
    start({ situations: [['ligne-de-mire']] });
    auRound();
    engager('ligne-de-mire');
    jeterAuDR(2);
    expect(armyMight(mbState().ennemi)).toBe(55 - 10); // −5 (succès) −5 (général tombé)
  });

  it('Survol : le général ne tombe (−15) qu\'au Succès Stupéfiant (DR ≥ 6, ADE II 29 l.108)', () => {
    start({ situations: [['survol'], ['survol']] });
    auRound();
    engager('survol');
    jeterAuDR(2);
    expect(armyMight(mbState().ennemi)).toBe(55 - 5); // −5 seulement, général debout
  });

  it('la chute du général au Survol suit le cœur de la partie au moment de valider', () => {
    const id = 'survol-du-banc';
    const livre = livreDe(catalogueDeBataille);
    const quatrieme = catalogueDeTest({
      ...livre,
      'activities.json': [
        ...livre['activities.json']!,
        scene(id, 'Survol du banc', 'test', {
          generalDownOn: 'stupefying',
          resolution: resolution({ characteristic: 'initiative', difficulty: 'intermediaire' }, [auFait('generalDown', effet('might', -15, 'ennemi'))]),
        }),
      ],
    });
    const cinquieme = composer(bibliothequeDe(quatrieme), { ...quatrieme.composition, coeur: '5e' });
    const pilote = combattantDeTest({ id: 'pilote', camp: 'groupe', characteristics: { initiative: 65 } });
    function survolAvec(catalogue: Catalogue): number {
      banc.recomposer(catalogue);
      start({ puissanceEnnemie: 50, situations: [[id]] }, [pilote], { interludeLeft: 0 });
      poster(id, pilote.id);
      expect(batailleEnVue(banc.getState())?.scenes).toMatchObject([{ id, engager: { refus: null } }]);
      banc.getState().fenetreChoisir('batailleDeMasse', 'scene', id);
      const etapeId = etapeCourante(banc.getState).id;
      banc.getState().jetLancer('cascade', etapeId);
      banc.getState().jetImposerLeResultat('cascade', 12, etapeId);
      expect(etape()?.result).toMatchObject({ roll: 12, target: 65, success: true, sl: 5 });

      brancherLeCatalogue(() => quatrieme);
      try {
        banc.getState().jetValider('cascade');
      } finally {
        brancherLeCatalogue(() => banc.getState().catalogue);
      }
      return armyMight(mbState().ennemi);
    }

    expect([quatrieme, cinquieme, quatrieme].map(survolAvec)).toEqual([50, 35, 50]);
  });

  it('Survol : Échec Stupéfiant impose une Charge au Round suivant (ADE II 29 l.108)', () => {
    const origine = banc.getState().catalogue;
    const survol = entreeDe('activities', 'survol', origine)!;
    const charge = entreeDe('activities', 'charge', origine)!;
    const idSurvol = idDeFixtureSousCatalogue('sceneDeBataille', 'survol-prive', undefined, origine);
    const idCharge = idDeFixtureSousCatalogue('sceneDeBataille', 'charge-privee', undefined, origine);
    const nomCharge = 'Charge de la réserve';
    const livre = livreDe(origine);
    const catalogue = catalogueDeTest({ ...livre, 'activities.json': [
      ...livre['activities.json']!,
      { ...survol, id: idSurvol, resolution: JSON.parse(JSON.stringify(survol.resolution).split(JSON.stringify([charge.id])).join(JSON.stringify([idCharge]))) },
      { ...charge, id: idCharge, label: nomCharge },
    ] });
    expect(refusDeSceneDeBataille(banc.getState(), idSurvol, origine)).toEqual({ motif: 'sceneHorsSituation' });
    banc.recomposer(catalogue);
    start({ scenes: [idSurvol, idCharge], situations: [[idSurvol], ['motivation']] }, undefined, { interludeLeft: 0 });
    expect(mbState().pool).toEqual([idSurvol, idCharge]);
    expect(mbState().situation).toEqual([idSurvol]);
    poster(idSurvol, banc.getState().party[0].id);
    expect(batailleEnVue(banc.getState())?.scenes).toMatchObject([{ id: idSurvol, libelle: survol.label, engager: { refus: null } }]);
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', idSurvol);
    expect(etape()?.meta?.activite).toBe(idSurvol);
    jeterAuDR(-6);
    expect(mbState().imposed).toContain(idCharge);
    expect(banc.getState().journal).toContainEqual(expect.objectContaining({ sorte: 'compte', compte: expect.objectContaining({ enchaine: [A(idCharge)] }) }));
    choquer();
    expect(fermetureDuRoundSuivant(banc.getState())).toBeNull();
    banc.getState().fenetreValider('batailleDeMasse');
    expect(mbState().situation).toContain(idCharge);
  });
});

describe('Scène MENACE (Intrus ADE II 29 l.110)', () => {
  /** C12 (#7079) — MUTATION : rétablir l'annonce des menaces au journal (`massBattleFlow.ts`, `engagerLaBataille`). */
  it('l’engagement sous une Menace n’écrit rien au journal : la Vue de bataille porte sa pénalité', () => {
    start({ situations: [['intrus', 'ligne-de-mire']], sceneEncounters: { intrus: { id: 'enc-x' } } });
    const ecrites = capterLesEntrees(banc);
    auRound();
    expect(ecrites).toEqual([]);
    expect(batailleEnVue(banc.getState())!.menace).toBe(-20);
  });

  it('applique −20 aux Tests des autres Scènes, que le jet garde, et est levée par le combat', () => {
    start({ situations: [['intrus', 'ligne-de-mire']], sceneEncounters: { intrus: { id: 'enc-x' } } });
    auRound();
    expect(mbState().activeThreats).toContain('intrus');
    engager('ligne-de-mire');
    const e = etape()!;
    expect(e.target).toBe(Math.max(1, Math.min(99, e.base! - 20)));
    banc.getState().jetLancer('cascade', e.id);
    expect(etape()!.target).toBe(e.target); // la résolution garde la cible sous la Menace
    banc.getState().jetValider('cascade');
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'intrus', hits: 3, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Sanguinaire'), count: 3, enVue: true }] } as any,
      battle: null,
    });
    banc.getState().fenetreFermer('victoire');
    expect(mbState().activeThreats).not.toContain('intrus');
    expect(mbState().resolvedScenes).toContain('intrus');
  });
});

describe('Enchaînement de Scènes (ADE II 29 l.60) : Compte à rebours échoué → Motivation imposée', () => {
  it('impose la Scène de Motivation au Round suivant, que le journal dit avec l’échec', () => {
    start({ situations: [['compte-a-rebours'], ['ligne-de-mire']] });
    auRound();
    engager('compte-a-rebours');
    const entrees = capterLesEntrees(banc);
    jeterAuDR(-2);
    expect(mbState().imposed).toContain('motivation');
    expect(comptes(entrees)).toEqual([C({
      flux: 'batailleDeMasse', quoi: 'resolution', scene: A('compte-a-rebours'), effets: [], reussie: false, enchaine: [A(sceneId('motivation'))],
    })]);
    choquer();
    banc.getState().fenetreValider('batailleDeMasse');
    expect(mbState().situation).toContain('motivation');
    expect(mbState().imposed).toEqual([]);
  });
});

describe('Compte à rebours réussi (ADE II 29 l.60)', () => {
  it('le journal dit l’effet appliqué, son camp résolu, sans enchaînement', () => {
    start({ situations: [['compte-a-rebours']] });
    auRound();
    engager('compte-a-rebours');
    const entrees = capterLesEntrees(banc);
    jeterAuDR(2);
    expect(comptes(entrees)).toEqual([C({
      flux: 'batailleDeMasse', quoi: 'resolution', scene: A('compte-a-rebours'), effets: [{ target: 'might', side: 'ennemi', amount: -10 }], enchaine: [],
    })]);
  });
});

describe('Scène de COMBAT — touches ET kills (ADE II 29 l.30)', () => {
  it('massBattleTrackHit ne compte que les touches HÉROS → ENNEMI', () => {
    start({ situations: [['charge']] });
    auRound();
    const mb = mbState();
    banc.setState({ massBattle: { ...mb, combatScene: { sceneId: 'charge', hits: 0, hitters: [] } } });
    const hero = combattantDeTest({ id: 'h1', camp: 'groupe', bodyShape: 'bipede' });
    const foe = combattantDeTest({ id: 'e1', camp: 'ennemis', bodyShape: 'bipede' });
    const other = combattantDeTest({ id: 'h2', camp: 'groupe', bodyShape: 'bipede' });
    const g = banc.getState; const s = banc.setState;
    massBattleTrackHit(g, s, hero, foe);
    massBattleTrackHit(g, s, hero, foe);
    massBattleTrackHit(g, s, other, foe);
    massBattleTrackHit(g, s, foe, hero); // ennemi → héros : ignoré
    const cs = mbState().combatScene!;
    expect(cs.hits).toBe(3);
    expect(cs.hitters).toEqual(['h1', 'h2']);
  });

  it('Charge (ADE II 29 l.30) : réduction = −1/touche + −2/kill (5 touches + 1 kill = −7)', () => {
    start({ situations: [['charge']] });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'charge', hits: 5, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Mutant'), count: 1, enVue: true }] } as any,
      battle: null,
    });
    banc.getState().fenetreFermer('victoire');
    const after = mbState();
    expect(armyMight(after.ennemi)).toBe(55 - 7);
    expect(after.combatScene).toBeUndefined();
    expect(after.resolvedScenes).toContain('charge');
    expect(banc.getState().screen).toBe('massBattle');
  });
});
