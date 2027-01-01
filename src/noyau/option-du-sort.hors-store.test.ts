/**
 * L'option « par +N DR » d'un Sort, de bout en bout par les verbes du jeu : le lanceur lui alloue des DR du surplus au-delà
 * du NI (`jetRegler('incantation', 'surincantationOption', …)`), dans le budget commun de la Surincantation, et l'effet joue
 * les crans alloués. LDB 47 l.17 ; LDB 42 l.13 ; VDM 10 l.196 ; CRB 070 l.75-77
 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../hote/catalogue';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { issueDeMarge } from '../engine/issueDeTest';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import type { Flow } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import type { CastResult } from '../engine/magic';
import type { RuleValue } from '../engine/policy';
import { drFixe } from '../engine/tests.testkit';
import type { SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { routeTriggeredTest } from './combat/testsSubis';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { aiOvercastPlan } from './combat/incantation';
import { castCommitZone } from './combat/lancement';
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import type { BattleState } from './etatDeBataille';
import { fenetreDIncantation } from './fenetreDIncantation';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const UNE_CIBLE = { range: { kind: 'distance', value: 40, unite: 'm' }, target: { kind: 'count', n: 1 } } as const;
const ops = (on: 'target' | 'caster', ...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on, ops: liste } });
const sort = (nom: string, effects: object, champs: Partial<SpellData> = {}): EntreeVivante<SpellData> =>
  sortDeTest(nom, { cn: 2, ...UNE_CIBLE, effects, ...champs } as Partial<SpellData>);
const AVEUGLE = { op: 'condition', id: { id: 'aveugle' }, value: 1, valueParDR: { every: 2, amount: 1, de: 'option' } };

const AVEUGLANT = sort('aveuglant', ops('target', AVEUGLE));
const AVEUGLANT_DURABLE = sort('aveuglant-durable', ops('target', AVEUGLE), { duration: { kind: 'rounds', value: 3 } });
const AVEUGLANT_NI_6 = sort('aveuglant-ni-6', ops('target', { ...AVEUGLE, valueParDR: { every: 1, amount: 1, de: 'option' } }), { cn: 6 });
const MIRACLE = sort('miracle-aveuglant', ops('target', AVEUGLE), { famille: 'invocation', cn: null });
const SANS_OPTION = sort('sans-option', ops('target', { op: 'condition', id: { id: 'aveugle' }, value: 0, valueParDR: { every: 1, amount: 1 } }), { duration: { kind: 'rounds', value: 3 } });
const PROJECTILE = sort('projectile-a-option', { kind: 'sequence', etapes: [] }, { missile: true, damage: 1, damageParDR: { every: 2, amount: 2, de: 'option' } });
const PROJECTILE_AVEUGLANT = sort('projectile-aveuglant', ops('target', AVEUGLE), { missile: true, damage: 1 });
const MUR = sort('mur-a-option', ops('caster', { op: 'zone', shape: 'wall', longueurM: 2, longueurParDR: { every: 2, formule: 2, de: 'option' } }), { duration: { kind: 'rounds', value: 3 } });
const DANS_L_ECHEC = sort('option-dans-l-echec', {
  kind: 'test', test: { characteristic: 'endurance', difficulty: 'intermediaire' }, reussite: ops('target', AVEUGLE), echec: ops('target', AVEUGLE),
});
const palier = (value: number, difficulty: string) => ({ when: { kind: 'slThreshold', op: '>=', value, de: 'option' }, difficulty });
const TEST_DURCI = sort('test-durci', {
  kind: 'test', test: { characteristic: 'dexterite', difficulty: 'intermediaire', difficultyBy: [palier(4, 'difficile'), palier(2, 'complexe')] },
  reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] },
});
const AU_CHOIX = sort('option-au-choix', {
  kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: 2, de: 'option' },
  alors: { kind: 'choix', invite: 'Aveugler ?', options: [{ id: 'oui', label: 'Oui', flow: ops('target', { ...AVEUGLE, value: 0 }) }, { id: 'non', label: 'Non', flow: ops('caster', { op: 'narrative', texte: 'Rien.' }) }] },
});
const SORTS = [AU_CHOIX, AVEUGLANT, AVEUGLANT_DURABLE, AVEUGLANT_NI_6, MIRACLE, SANS_OPTION, PROJECTILE, PROJECTILE_AVEUGLANT, MUR, DANS_L_ECHEC, TEST_DURCI];

/** Un lanceur (Langue et Prière 85), une cible à 6 m, en combat. */
function ouvrirLeCombat(genreDeLaCible: 'groupe' | 'ennemis' = 'ennemis', regles: Readonly<Record<string, RuleValue>> = {}) {
  const lanceur = combattantDeTest({
    id: 'lanceur', label: 'Lanceur', camp: 'groupe', pos: { x: 2, y: 4 },
    characteristics: { intelligence: 50, sociabilite: 50, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 }, { id: 'priere', characteristic: 'sociabilite', advances: 35 }],
    talents: [{ talentId: 'invocation', spec: 'sigmar', times: 1 }], spells: SORTS.map((s) => s.id),
  });
  const cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: genreDeLaCible, pos: { x: 5, y: 4 }, wounds: blessuresDeBase(60) });
  const order = [lanceur.id, cible.id];
  const battle: BattleState = {
    combatants: [lanceur, cible], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue: composerLeJeu({ regles }) });
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('option'), metresPerTile: 2 }, battle,
    party: [lanceur, ...(genreDeLaCible === 'groupe' ? [cible] : [])], net: { ...banc.getState().net, gmSeat: 0 },
  });
  return { banc, cible: () => banc.getState().battle!.combatants.find((c) => c.id === cible.id)! };
}

/** Incante `s` sur la cible à 7 DR (13 sous 85) ; la fenêtre reste ouverte. */
function jeter(banc: Banc, s: EntreeVivante<SpellData>): void {
  const { getState: jeu } = banc;
  jeu().incanterLeSort('lanceur', s.id);
  cliquerSurLeCombattant(jeu, 'cible', { confirm: true });
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
  expect(incantationEnCours(jeu())?.result).toMatchObject({ cast: true, sl: 7 });
}
const allouer = (banc: Banc, dr: number) => banc.getState().jetRegler('cascade', 'surincantationOption', dr, idDeLIncantation(banc.getState()));
const alloue = (banc: Banc) => incantationEnCours(banc.getState())?.overcast?.option ?? 0;
function puceDeSurincantation(banc: Banc) {
  const s = banc.getState();
  const vue = projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
  return zonesDeLEcran(s, vue, fenetreADessiner(s), null, null, [])['fenetre.corps'].find((e) => e.id === 'surincantation');
}
const aveugles = (c: Parameters<typeof stacks>[0]) => stacks(c, 'aveugle');

describe('Le joueur alloue des DR du surplus à l’option du Sort', () => {
  poserLesSorts(...SORTS);

  it.each([[0, 1], [2, 2], [4, 3]])('7 DR contre NI 2, %i DR alloués : %i État(s)', (dr, etats) => {
    const { banc, cible } = ouvrirLeCombat();
    jeter(banc, AVEUGLANT);
    if (dr) allouer(banc, dr);
    banc.getState().jetValider('cascade');
    expect(aveugles(cible())).toBe(etats);
  });

  it('le réglage offre les crans de la donnée, en DR, et refuse les autres', () => {
    const { banc } = ouvrirLeCombat();
    jeter(banc, AVEUGLANT);
    const axe = fenetreDIncantation(banc.getState())!.crans.find((c) => 'reglage' in c.geste && c.geste.reglage === 'surincantationOption');
    expect(axe).toMatchObject({ libelle: 'Surincantation : Option du Sort', choisie: 0 });
    expect(axe!.options.map((o) => [o.valeur, o.libelle, o.refus])).toEqual([[0, '0 DR', null], [2, '2 DR', null], [4, '4 DR', null]]);
    allouer(banc, 3);
    expect(alloue(banc), '3 DR n’achètent aucun cran').toBe(0);
    allouer(banc, 6);
    expect(alloue(banc), '6 DR passent le surplus de 5').toBe(0);
  });

  it('le budget est commun : deux pas de Durée ne laissent qu’1 DR sur 5', () => {
    const { banc } = ouvrirLeCombat();
    const jeu = banc.getState;
    jeter(banc, AVEUGLANT_DURABLE);
    jeu().jetRegler('cascade', 'surincantationDuree', 2, idDeLIncantation(jeu()));
    allouer(banc, 2);
    expect(alloue(banc)).toBe(0);
    jeu().jetRegler('cascade', 'surincantationDuree', 1, idDeLIncantation(jeu()));
    allouer(banc, 2);
    expect(alloue(banc)).toBe(2);
    expect(fenetreDIncantation(jeu())!.surincantation).toMatchObject({ option: { restant: 1, surplus: 5 }, restant: 0 });
    jeu().jetRegler('cascade', 'surincantationDuree', 2, idDeLIncantation(jeu()));
    expect(incantationEnCours(jeu())?.overcast?.duration).toBe(1);
  });

  it('à 1 DR de surplus, une option à 1 DR s’achète, quand le budget en pas est nul', () => {
    const { banc, cible } = ouvrirLeCombat();
    jeter(banc, AVEUGLANT_NI_6);
    expect(puceDeSurincantation(banc)).toMatchObject({ valeur: '1 DR sur 1' });
    allouer(banc, 1);
    banc.getState().jetValider('cascade');
    expect(aveugles(cible())).toBe(2);
  });

  it('un Sort sans option garde ses pas, son affichage et son DR total', () => {
    const { banc, cible } = ouvrirLeCombat();
    jeter(banc, SANS_OPTION);
    expect(puceDeSurincantation(banc)).toMatchObject({ valeur: '2 pas sur 2' });
    allouer(banc, 2);
    expect(alloue(banc)).toBe(0);
    banc.getState().jetValider('cascade');
    expect(aveugles(cible())).toBe(7);
  });

  it('un Miracle paie son option sur tout son DR (LDB 42 l.7-13)', () => {
    const { banc, cible } = ouvrirLeCombat();
    jeter(banc, MIRACLE);
    allouer(banc, 6);
    banc.getState().jetValider('cascade');
    expect(aveugles(cible())).toBe(4);
  });

  it('sous VDM, un pas général coûte 1 DR et l’option garde ses crans (VDM 10 l.196)', () => {
    const { banc } = ouvrirLeCombat('ennemis', { 'magie-vdm-incantation': true });
    jeter(banc, AVEUGLANT_DURABLE);
    banc.getState().jetRegler('cascade', 'surincantationDuree', 3, idDeLIncantation(banc.getState()));
    allouer(banc, 4);
    expect(alloue(banc)).toBe(0);
    allouer(banc, 2);
    expect(alloue(banc)).toBe(2);
  });
});

describe('Les DR alloués suivent le lancer jusqu’à l’effet', () => {
  poserLesSorts(...SORTS);

  it.each(['ennemis', 'groupe'] as const)('dans la branche d’un Test de la cible (%s)', (genre) => {
    const { banc, cible } = ouvrirLeCombat(genre);
    jeter(banc, DANS_L_ECHEC);
    allouer(banc, 4);
    banc.getState().jetValider('cascade');
    draineCascade(banc.getState);
    expect(aveugles(cible())).toBe(3);
  });

  it.each([[0, 'intermediaire'], [2, 'complexe'], [4, 'difficile']])('à la Difficulté du Test de la cible : %i DR, %s (LDB 47 l.388)', (dr, difficulty) => {
    const { banc } = ouvrirLeCombat('groupe');
    jeter(banc, TEST_DURCI);
    if (dr) allouer(banc, dr);
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCascade?.participants.find((p) => p.kind === 'testDeclenche')).toMatchObject({ actorId: 'cible', difficulty });
  });

  it.each([[0, 0], [2, 1]])('au choix qu’ouvre le premier cran : %i DR, %i question(s) (VDM 27 l.65)', (dr, questions) => {
    const { banc } = ouvrirLeCombat();
    jeter(banc, AU_CHOIX);
    if (dr) allouer(banc, dr);
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCascade?.participants.filter((p) => p.kind === 'choixDeclenche') ?? []).toHaveLength(questions);
  });

  it('dans la branche d’un Test subi hors combat, repris par acteur', () => {
    const { banc } = ouvrirLeCombat('groupe');
    const { getState: jeu, setState } = banc;
    setState({ mode: 'exploration', battle: null });
    const [lanceur, cible] = jeu().party;
    routeTriggeredTest(jeu, setState, cible, lanceur, DANS_L_ECHEC.effects as Flow, {
      catalogue: jeu().catalogue, auteurId: lanceur.id, idNeuf: idsDeTest, issue: issueDeMarge(7), drDIncantation: 7, drDOption: 4,
    });
    expect(testOuvert(jeu())?.actorId).toBe('cible');
    jeu().jetLancer('cascade', idDuTest(jeu()));
    jeu().jetValider('cascade');
    expect(aveugles(jeu().party.find((c) => c.id === 'cible')!)).toBe(3);
  });

  it('sur la cible d’un Projectile, et sur ses Dégâts', () => {
    const pertes = (s: EntreeVivante<SpellData>, dr: number) => {
      const { banc, cible } = ouvrirLeCombat();
      const avant = cible().wounds.current;
      jeter(banc, s);
      if (dr) allouer(banc, dr);
      banc.getState().jetValider('cascade');
      return { perdues: avant - cible().wounds.current, etats: aveugles(cible()) };
    };
    expect(pertes(PROJECTILE_AVEUGLANT, 2).etats).toBe(2);
    expect(pertes(PROJECTILE, 4).perdues - pertes(PROJECTILE, 0).perdues).toBe(4);
  });

  it.each([[0, 1], [2, 2], [4, 3]])('à la longueur d’un mur : %i DR, %i case(s) (LDB 48 l.250)', (dr, cases) => {
    const { banc } = ouvrirLeCombat();
    jeter(banc, MUR);
    if (dr) allouer(banc, dr);
    banc.getState().jetValider('cascade');
    castCommitZone(banc.getState, banc.setState, { x: 5, y: 4 });
    expect(banc.getState().battle!.zones?.[0].tiles).toHaveLength(cases);
  });

  it('un lancer garanti n’a aucun DR d’option', () => {
    const { banc, cible } = ouvrirLeCombat();
    jouerFlowEntier(runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'lanceur' } }, spell: { id: AVEUGLANT.id }, target: { kind: 'entite', entityId: { id: 'cible' } }, mode: 'forcerLaReussite' } } as never));
    expect(aveugles(cible())).toBe(1);
  });
});

describe('Le moteur alloue le reliquat à l’option (aiOvercastPlan)', () => {
  poserLesSorts(...SORTS);
  const jet = (sl: number): CastResult => ({ cast: true, sl: drFixe(sl), niRequired: 2, roll: 10, target: 85, isCritical: false, isFumble: false });
  const lanceur = combattantDeTest({ id: 'ia', label: 'IA', camp: 'ennemis', pos: { x: 0, y: 0 }, characteristics: { 'force-mentale': 40 } });
  const heros = (id: string, x: number) => combattantDeTest({ id, label: id, camp: 'groupe', pos: { x, y: 0 }, weapons: [armeDeTest('dague')] });
  const plan = (s: EntreeVivante<SpellData>, sl: number, ...cibles: ReturnType<typeof heros>[]) =>
    aiOvercastPlan(null, lanceur, { targetId: 'h1' }, s as SpellData, jet(sl), [lanceur, ...cibles]);

  it('sans cible en plus : le plus haut cran payable, puis la Durée', () => {
    expect(plan(AVEUGLANT, 7, heros('h1', 1)).overcast).toEqual({ range: 0, zone: 0, duration: 0, targets: 0, damage: 0, option: 4 });
    expect(plan(AVEUGLANT, 4, heros('h1', 1)).overcast?.option).toBe(2);
    expect(plan(AVEUGLANT, 3, heros('h1', 1))).toEqual({});
  });

  it('les Cibles passent avant l’option', () => {
    expect(plan(AVEUGLANT, 7, heros('h1', 1), heros('h2', 2))).toEqual({
      overcast: { range: 0, zone: 0, duration: 0, targets: 1, damage: 0, option: 2 }, extraTargetIds: ['h2'],
    });
  });

  it('un surplus que l’option ne prend pas entier laisse le reste à la Durée', () => {
    const parTrois = { ...AVEUGLANT_DURABLE, effects: ops('target', { ...AVEUGLE, valueParDR: { every: 3, amount: 1, de: 'option' } }) } as EntreeVivante<SpellData>;
    expect(plan(parTrois, 7, heros('h1', 1)).overcast).toMatchObject({ option: 3, duration: 1 });
  });
});
