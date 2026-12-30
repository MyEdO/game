/**
 * LE CONTRE-SORT EN ÉTAPES DE LA SÉQUENCE (#6586 L6) : chaque candidat tenu par un humain déclare à son tour (contrer
 * seul, s'unir, passer), les autres sont déclarés d'office, puis la bande des jeteurs se lance contre le Test
 * d'Incantation figé et son applier écrit l'issue sur l'incantation. LDB 46 l.156, l.162 ; LDB 12 l.153-166, l.189,
 * l.198 ; LDB 16 l.13 ; ADE II 2 l.768 ; fiche `user-doctrine-declaration-avant-jets`.
 */
import { describe, it, expect, beforeEach, onTestFinished } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { BattleState, Jeu } from './etat';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { castSpell, ouvrirLIncantation } from './combat/incantation';
import { pousserLeContreSort } from './combat/contreSort';
import { entreesDuContreSort } from './combatDeTest.testkit';
import { rollBatchParticipant, stepOpposedFreeze, passerDevant } from './cascade';
import { pushBand } from './rollSeam';
import { battleRng, seedBattleRng } from './battleRng';
import { sortDeTest, poserLesSorts } from './sortDeTest.testkit';
import { castTestDRModsInconditionnels, castTestDRModsSurReussite, castTestOf, castingValue, incantationArcane } from '../engine/magic';
import { cibleDe, cibleDuTest, evaluateTest } from '../engine/tests';
import { TESTE_DE_TEST, draineEtapes } from './cascade.testkit';
import { drFixe } from '../engine/tests.testkit';
import { deFixe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { fixtureText } from '../i18n/fixtureText';
import { cleDeFixture } from './noyau.testkit';
import { tickCombatAuto } from './combatAuto';
import { resetCadence, setCadence } from '../engine/cadence';
import { libelleDuGeste } from './libelles';
import { t } from '../i18n';
import { fermeturesDuFlux } from './verbesOuverts';
import type { RollVerb } from './flowVerbs';
import { contreSortAttendu } from './combat/contreSort';
import { JET_FIGE, jetFigeRevele, intentAllowedFor } from './netOwnership';
import { snapshotSave, chargerLaSave } from './persistance/save';
import { poserLElan } from '../engine/elan';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { nomDe } from '../engine/nom';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { lesDesA } from './battleRng.testkit';
import { tableTotale } from '../lib/tableTotale';
import { COND, testStatePenalty, projeterLesEtats } from '../engine/conditions';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';

const SORT = sortDeTest('sort-contre-sort-en-etapes', { label: 'Fléchette de test', cn: 2 });
const MISSILE = sortDeTest('sort-siphonne-projectile', { label: 'Trait de test', cn: 2, missile: true, damage: 4, range: { kind: 'distance', value: 30, unite: 'm' }, target: { kind: 'count', n: 1 } });
const surLaCible = (id: string): SpellData['effects'] => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id }, value: 1 }] } }) as SpellData['effects'];
const ZONE = sortDeTest('sort-siphonne-zone', { label: 'Nuée de test', cn: 2, range: { kind: 'distance', value: 30, unite: 'm' }, target: { kind: 'area', span: 'diameter', metres: 5 }, effects: surLaCible('aveugle') });
const SOI = sortDeTest('sort-siphonne-soi', { label: 'Hâte de test', cn: 2, target: { kind: 'self' }, duration: { kind: 'rounds', value: 3 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'agilite', mod: 10 }] } } as SpellData['effects'] });
poserLesSorts(SORT, MISSILE, ZONE, SOI);

/** Les Talents et les Traits que lit le Contre-sort, déclarés par la suite : le Talent d'Arcanes dont la spécialisation est
 *  le Domaine (`combat.castingKind`, `arcaneDomainOf`), le Talent lié à Langue (Magick) (`test.matches`,
 *  `niveauxAuDR`, LDB 10 l.19), le Trait qui porte la Caractéristique d'incantation (`capabilities.castingChar`,
 *  `castingCharKey`, ADE II 2 l.768) et le Trait de lanceur (`capabilities.spellcaster`, `knowsCastingSkill`, LDB 85 l.205-207). Composé à l'ouverture du banc, après la pose des Sorts de la suite. */
const ARCANES = 'magie-des-arcanes-de-test';
const TALENT_LIE = 'talent-lie-a-la-langue-magick-de-test';
const INCANTATION_PAR_L_ENDURANCE = 'incantation-par-l-endurance-de-test';
const LANCEUR_DE_SORTS = 'lanceur-de-sorts-de-test';
const AVEUGLE_SI_DISSIPE = 'aveugle-si-dissipe-de-test';
const TRAIT_FICTIF = 'rapt-de-sort-de-test';
const TALISMAN = 'talisman-de-dissipation-de-test';
const catalogueDeLaSuite = () => catalogueAvec({
  'trappings.json': [{
    id: TALISMAN, type: 'trappings', label: 'Talisman de dissipation de test', accord: 'masculin', categorie: 'trapping', subType: null, availability: null,
    qualities: [], price: null, source: { book: 'archives-de-l-empire-2', page: 66 }, passive: [{ op: 'testMod', amount: 3, unite: 'dr', contexte: 'dissipation' }],
  }],
  'talents.json': [
    { id: ARCANES, type: 'talents', label: 'Magie des Arcanes de test', max: 1, test: null, specsSource: 'arcaneDomains',
      source: { book: 'livre-de-base', page: 140 }, combat: { castingKind: 'arcane' } },
    { id: TALENT_LIE, type: 'talents', label: 'Talent lié à Langue (Magick) de test', max: 1,
      test: { raw: 'Langue (Magick) quand vous faites une Incantation', matches: [{ skill: { id: 'langue', spec: 'magick' } }] },
      source: { book: 'livre-de-base', page: 136 } },
  ],
  'tables.json': [{ id: 'table-de-rapt-de-test', type: 'tables', kind: 'tiree', label: 'Rapt de test', die: { n: 1, sides: 6 }, source: { book: 'livre-de-base', page: 1 },
    entries: [{ id: 'rapt', min: 1, max: 6, label: 'Rapt', ops: [{ op: 'detournerLeSort', par: 'auteur' }] }] }],
  'traits.json': [
    { id: AVEUGLE_SI_DISSIPE, type: 'traits', label: 'Aveuglé si dissipé, de test', source: { book: 'livre-de-base', page: 1 },
      effects: [{ trigger: 'onSonSortDissipe', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'aveugle' }, value: 1 }] } } }] },
    { id: TRAIT_FICTIF, type: 'traits', label: 'Rapt de Sort de test', source: { book: 'livre-de-base', page: 1 },
      effects: [{ trigger: 'onSortAdverse', on: 'victime', flow: { kind: 'test', test: { characteristic: 'sociabilite', difficulty: 'intermediaire', opposed: { attacker: 'sociabilite' } },
        reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'rollTable', table: { id: 'table-de-rapt-de-test' as never } }] } } } }] },
    { id: INCANTATION_PAR_L_ENDURANCE, type: 'traits', label: 'Incantation par l’Endurance de test',
      source: { book: 'archives-de-l-empire-2', page: 31 }, capabilities: { castingChar: 'endurance', castingSkill: { id: 'langue', spec: 'magick' } } },
    { id: LANCEUR_DE_SORTS, type: 'traits', label: 'Lanceur de Sorts de test', source: { book: 'livre-de-base', page: 340 },
      capabilities: { spellcaster: true } },
  ],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDeLaSuite() }); });
const g = (): JeuDuNoyau => banc.getState();

/** Un lanceur de Langue (Magick) : `intelligence` + `avances`, du Domaine `domaine` s'il en a un. */
function lanceur(id: string, kind: 'heros' | 'ennemi', intelligence: number, avances: number, domaine?: string, talents: Combatant['talents'] = []): Combatant {
  return combattantDeTest({
    id, label: id, kind, characteristics: { intelligence, 'force-mentale': 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: avances }],
    talents: [...(domaine ? [{ talentId: ARCANES, spec: domaine, times: 1 }] : []), ...talents],
  });
}

/** Le combat de `combattants` où `lanceurId` a incanté le Sort de fixture sur `cibleId`, son Test d'Incantation figé
 *  (`roll` sur `target`, DR `sl`), l'étape-hôte de l'incantation au curseur. */
function incantationFigee(combattants: Combatant[], lanceurId: string, cibleId: string, jet: { roll: number; target: number; sl: number }, sort: ReturnType<typeof sortDeTest> = SORT): void {
  const ids = combattants.map((c) => c.id);
  const battle = { combatants: combattants, order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
  banc.setState({ party: combattants.filter((c) => c.kind === 'heros'), battle, mode: 'battle', scene: testScene(), pendingCascade: null, });
  ouvrirLIncantation(g, banc.setState, combattants.find((c) => c.id === lanceurId)!, { casterId: lanceurId, targetId: cibleId, spellId: sort.id, missile: !!sort.missile, result: null });
  reglerLIncantation(banc.setState, { result: { cast: true, roll: jet.roll, target: jet.target, sl: drFixe(jet.sl), isCritical: false, isFumble: false } });
}

/** Le Contre-sort des `candidats`, poussé par la suite de l'hôte d'incantation qui cède la main (fenêtre d'insertion). */
function contrer(candidats: string[]): void {
  const porteurs = candidats.map((id) => g().battle!.combatants.find((c) => c.id === id)!);
  passerDevant(g, banc.setState, () => pousserLeContreSort(g, banc.setState, porteurs));
}

const courante = (): CascadeStep => { const p = g().pendingCascade!; return p.participants[p.cursor]; };
const combattant = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const genres = (): string[] => g().pendingCascade!.participants.map((st) => st.kind);

function declarer(choix: string): void {
  g().jetRegler('cascade', 'choix', choix, courante().id);
  g().jetValider('cascade');
}

const derniereEntree = () => { const log = g().battle!.log; return log[log.length - 1]; };
const bandeDuContreSort = (): CascadeStep => g().pendingCascade!.participants.find((st) => st.kind === 'contre-sort')!;

describe('#6586 — Contre-sort en étapes : le cas canonique', () => {
  const ouvrir = (ilyanwe: Combatant, jet: { roll: number; target: number; sl: number }) => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), ilyanwe, lanceur('berta', 'heros', 20, 0)], 'chamane', 'berta', jet);
    contrer(['ilyanwe']);
  };

  it('Ilyanwe déclare d’abord, seule et sans partenaire pour s’unir, avant tout jet', () => {
    ouvrir(lanceur('ilyanwe', 'heros', 60, 60), { roll: 50, target: 50, sl: 0 });
    const decl = courante();
    expect(decl).toMatchObject({ kind: 'declaration-de-contre-sort', actorId: 'ilyanwe', defaultChoice: 'solo', annulable: {}, meta: { contreSort: [{ id: 'ilyanwe' }] } });
    expect(decl.options!.map((o) => [o.key, o.label, o.refus ?? null])).toEqual([
      ['solo', t('valeur.declaration.solo'), null],
      ['soutenu', t('valeur.declaration.soutenu'), { motif: 'sansPartenaire' }],
      ['passer', t('valeur.declaration.passer'), null],
    ]);
    expect(libelleDuGeste({ verbe: 'jetValider', flux: 'cascade' }, g().catalogue, g()), 'le geste de validation dit « Déclarer »').toBe('Déclarer');
    expect(genres(), 'aucune bande avant la déclaration').toEqual(['declaration-de-contre-sort', 'incantation']);
  });

  it('« Contrer seul » qui l’emporte : la bande d’une rangée contre le Test figé, puis le Sort est dissipé', () => {
    ouvrir(lanceur('ilyanwe', 'heros', 60, 60), { roll: 50, target: 50, sl: 0 });
    declarer('solo');
    const bande = courante();
    expect(bande).toMatchObject({ kind: 'contre-sort', actorId: 'ilyanwe', aggregate: 'none', meta: { opposed: { aT: castTestOf(incantationEnCours(g())!.result!), attackerId: 'chamane' } } });
    expect(bande.participants!.map((p) => [p.id, p.interactive, p.result])).toEqual([['ilyanwe', true, null]]);
    expect(combattant('ilyanwe').dispelledThisRound, 'l’essai du Round est engagé').toBe(true);
    seedBattleRng(3);
    g().jetLancer('cascadeEnBande', 'ilyanwe');
    const rangee = bandeDuContreSort().participants![0];
    expect(rangee.result && 'success' in rangee.result && rangee.result.success, 'prémisse : la rangée l’emporte').toBe(true);
    g().jetValider('cascade');
    expect(incantationEnCours(g())!.result).toMatchObject({ dispelled: true, cast: false });
    expect(derniereEntree()).toMatchObject({ kind: 'sort', actorId: 'ilyanwe', targetId: 'chamane' });
  });

  it('« Contrer seul » qui échoue : l’incantation prend le DR du Test opposé', () => {
    ouvrir(lanceur('ilyanwe', 'heros', 10, 1), { roll: 10, target: 60, sl: 5 });
    declarer('solo');
    seedBattleRng(3);
    g().jetLancer('cascadeEnBande', 'ilyanwe');
    const r = bandeDuContreSort().participants![0].result!;
    expect('success' in r && r.success, 'prémisse : la rangée perd').toBe(false);
    g().jetValider('cascade');
    expect(incantationEnCours(g())!.result!.dispelled).toBeFalsy();
    expect(incantationEnCours(g())!.result!.sl, 'DR net du Test opposé').toBe(5 - ('sl' in r ? r.sl : 0));
    expect(derniereEntree()).toMatchObject({ kind: 'sort', actorId: 'ilyanwe' });
  });
});

describe('#6586 — Contre-sort en étapes : s’unir', () => {
  it('deux lanceurs du même Domaine s’unissent : une rangée, celle du meneur, avec le Soutien de l’autre', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w2', 'heros', 40, 10, 'feu')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w2']);
    expect(courante().options!.find((o) => o.key === 'soutenu')!.refus, 'un partenaire du même Domaine').toBeUndefined();
    declarer('soutenu');
    expect(courante()).toMatchObject({ kind: 'declaration-de-contre-sort', actorId: 'w2', meta: { contreSort: [{ id: 'w1', choix: 'soutenu' }, { id: 'w2' }] } });
    declarer('soutenu');
    const rangees = courante().participants!;
    expect(rangees.map((p) => p.id), 'le Test Soutenu n’a qu’un jet, celui du plus fort').toEqual(['w1']);
    expect(rangees[0].mods?.some((m) => m.by?.some((b) => b.id === 'w2')), 'la ligne de Soutien nomme l’aidant').toBe(true);
    expect([combattant('w1').dispelledThisRound, combattant('w2').dispelledThisRound], 'chaque uni engage son essai').toEqual([true, true]);
  });

  it('sans lanceur du même Domaine, « S’unir » naît refusé', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w3', 'heros', 40, 10, 'mort')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w3']);
    expect(courante().options!.find((o) => o.key === 'soutenu')!.refus).toEqual({ motif: 'sansPartenaire' });
  });
});

describe('#6586 — Contre-sort en étapes : la valeur de la rangée', () => {
  /** La rangée de `id` dans la bande, une fois les `choix` déclarés dans l'ordre des candidats. */
  function rangeeDe(combattants: Combatant[], choix: string[], id: string): BatchParticipant {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), ...combattants], 'chamane', combattants[0].id, { roll: 50, target: 50, sl: 0 });
    contrer(combattants.map((c) => c.id));
    for (const c of choix) declarer(c);
    return bandeDuContreSort().participants!.find((p) => p.id === id)!;
  }
  const valeur = (id: string): number => castingValue(combattant(id), incantationArcane(), g().catalogue);

  it('la Caractéristique d’incantation d’un Trait fait la rangée : Langue (Magick) sur l’Endurance (ADE II 2 l.768)', () => {
    const ogre = combattantDeTest({
      id: 'ogre', label: 'ogre', kind: 'heros', characteristics: { intelligence: 20, endurance: 70, 'force-mentale': 40 },
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }], traits: [{ id: INCANTATION_PAR_L_ENDURANCE }],
    });
    const rangee = rangeeDe([ogre, lanceur('berta', 'heros', 20, 0)], ['solo', 'passer'], 'ogre');
    expect([rangee.base, rangee.target], 'Endurance 70 et 10 Augmentations, à Difficulté Intermédiaire').toEqual([80, 80]);
  });

  it('le meneur des unis jette à sa valeur + 10 par aidant (LDB 12 l.189 ; LDB 46 l.162)', () => {
    const rangee = rangeeDe([lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w2', 'heros', 40, 10, 'feu')], ['soutenu', 'soutenu'], 'w1');
    expect(rangee.target).toBe(valeur('w1') + 10);
  });

  it('le Soutien du meneur tient sur la Résilience puis sur le dé fixé (LDB 12 l.189 ; LDB 17 l.68)', () => {
    onTestFinished(resetDesFixes);
    rangeeDe([lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w2', 'heros', 40, 10, 'feu')], ['soutenu', 'soutenu'], 'w1');
    const attendu = valeur('w1') + 10;
    combattant('w1').resilience = 1;
    setDesFixes(true);
    g().jetForcerLaReussite('cascadeEnBande', 'w1');
    const forcee = bandeDuContreSort().participants![0];
    expect([forcee.id, forcee.target, combattant('w1').resilience], 'la Résilience du meneur garde le Soutien').toEqual(['w1', attendu, 0]);
    g().jetImposerLeResultat('cascadeEnBande', 7, 'w1');
    const fixee = bandeDuContreSort().participants![0];
    const r = fixee.result!;
    expect(['roll' in r && r.roll, fixee.target], 'le dé fixé du meneur garde le Soutien').toEqual([7, attendu]);
  });

  it('le Soutien plafonne au Bonus de Caractéristique du meneur : l’uni le plus faible ne mène pas, deux aidants donnent +20 (LDB 12 l.189, l.198)', () => {
    const rangees = (): string[] => bandeDuContreSort().participants!.map((p) => p.id);
    const rangee = rangeeDe([lanceur('w1', 'heros', 12, 20, 'feu'), lanceur('w2', 'heros', 40, 10, 'feu'), lanceur('w3', 'heros', 40, 15, 'feu')], ['soutenu', 'soutenu', 'soutenu'], 'w3');
    expect(rangees(), 'le plus fort des unis mène').toEqual(['w3']);
    expect(rangee.target).toBe(valeur('w3') + 20);
  });

  it('le meneur des unis est classé sur la Caractéristique d’incantation de son Trait : Endurance plutôt qu’Intelligence (ADE II 2 l.768 ; LDB 12 l.189)', () => {
    const ogre = combattantDeTest({
      id: 'ogre', label: 'ogre', kind: 'heros', characteristics: { intelligence: 20, endurance: 70, 'force-mentale': 40 },
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }], traits: [{ id: INCANTATION_PAR_L_ENDURANCE }],
      talents: [{ talentId: ARCANES, spec: 'feu', times: 1 }],
    });
    const rangee = rangeeDe([lanceur('w1', 'heros', 50, 20, 'feu'), ogre], ['soutenu', 'soutenu'], 'ogre');
    expect(bandeDuContreSort().participants!.map((p) => p.id), 'Endurance 70 + 10 l’emporte sur Intelligence 50 + 20').toEqual(['ogre']);
    expect(rangee.target).toBe(valeur('ogre') + 10);
  });

  it('un porteur du seul Trait Lanceur de Sorts mène les unis de son Domaine, sur sa seule Intelligence (LDB 85 l.205-207 ; LDB 12 l.189 ; LDB 46 l.162)', () => {
    // https://github.com/MyEdO/game/issues/6586#issuecomment-7600244717
    const sorciere = combattantDeTest({ id: 'sorciere', label: 'sorciere', kind: 'heros', characteristics: { intelligence: 70, 'force-mentale': 40 },
      traits: [{ id: LANCEUR_DE_SORTS }], talents: [{ talentId: ARCANES, spec: 'feu', times: 1 }] });
    const rangee = rangeeDe([sorciere, lanceur('w2', 'heros', 40, 10, 'feu')], ['soutenu', 'soutenu'], 'sorciere');
    expect(bandeDuContreSort().participants!.map((p) => p.id)).toEqual(['sorciere']);
    expect([rangee.base, rangee.target], 'Intelligence 70, soutenue par w2').toEqual([70, 80]);
  });

  it('un contre-lanceur Exténué jette à la valeur saine plus la pénalité d’État (LDB 16 l.13)', () => {
    const cible = (conditions: Combatant['conditions']): number => {
      banc = ouvrirLeBanc({ catalogue: catalogueDeLaSuite() });
      const ilyanwe = lanceur('ilyanwe', 'heros', 60, 20);
      projeterLesEtats(ilyanwe, conditions);
      return rangeeDe([ilyanwe, lanceur('berta', 'heros', 20, 0)], ['solo', 'passer'], 'ilyanwe').target!;
    };
    const saine = cible([]);
    const extenuee = cible([{ id: COND.extenue, value: 2 }]);
    const etats = testStatePenalty(combattant('ilyanwe'), { id: 'langue' }, {}, g().catalogue);
    expect(etats, 'prémisse : l’État pénalise Langue (Magick)').toBeLessThan(0);
    expect(extenuee).toBe(saine + etats);
  });

  it('la porte du groupe et le jet lisent la même valeur, passif de Langue et Avantage compris (LDB 18 l.200-202 ; LDB 46 l.125)', () => {
    const w1 = lanceur('w1', 'heros', 60, 20, 'feu');
    const w2 = lanceur('w2', 'heros', 45, 20, 'feu');
    const w1Sain = castingValue(w1, incantationArcane(), g().catalogue);
    w1.activeEffects = [{ label: 'Mâchoire de test', bonus: 0, duration: { scale: 'rounds', left: 9 }, passive: [{ op: 'skillMod', skill: { id: 'langue' }, mod: -40 }] }] as never;
    poserLElan(w2, 1);
    const rangee = rangeeDe([w1, w2], ['soutenu', 'soutenu'], 'w2');
    expect(bandeDuContreSort().participants!.map((p) => p.id), 'la plus haute valeur testée mène').toEqual(['w2']);
    expect(rangee.target).toBe(valeur('w2') + 10);
    expect(valeur('w1')).toBe(w1Sain - 40);
    expect(w1Sain, 'prémisse : sans le passif, w1 mènerait').toBeGreaterThan(valeur('w2'));
  });
});

describe('#6586 — Contre-sort en étapes : la déclaration en coop', () => {
  it('déclarer est le geste du siège qui tient le candidat : un autre siège est refusé', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w3', 'heros', 40, 10, 'mort')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w3']);
    banc.setState({ net: { ...g().net, mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: { w1: 1, w3: 2 }, slots: [0, 1, 2, 0] } as Jeu['net'] });
    const decl = courante();
    expect(decl, 'prémisse : la déclaration de w1, tenu par le siège 1').toMatchObject({ kind: 'declaration-de-contre-sort', actorId: 'w1' });
    expect([1, 2].map((siege) => intentAllowedFor(g(), siege, 'jetRegler', ['cascade', 'choix', 'solo', decl.id]))).toEqual([true, false]);
  });
});

describe('#6586 — Contre-sort en étapes : les témoins', () => {
  it('ennemis sans siège : déclarés d’office (le plus fort contre seul), aucune déclaration, sa rangée née roulée contre le jet figé', () => {
    incantationFigee([lanceur('h', 'heros', 40, 10), lanceur('e1', 'ennemi', 50, 30), lanceur('e2', 'ennemi', 20, 1)], 'h', 'e1', { roll: 1, target: 99, sl: 9 });
    seedBattleRng(5);
    contrer(['e1', 'e2']);
    const bande = courante();
    expect(genres(), 'la bande passe devant l’incantation, sans déclaration').toEqual(['contre-sort', 'incantation']);
    const [rangee] = bande.participants!;
    expect(bande.participants!.map((p) => [p.id, p.interactive])).toEqual([['e1', false]]);
    seedBattleRng(5);
    expect(rangee.result).toEqual(rollBatchParticipant({ ...rangee, interactive: true, result: null }, battleRng(), stepOpposedFreeze(bande)));
    seedBattleRng(5);
    expect(rangee.result, 'le jet figé décide de l’issue').not.toEqual(rollBatchParticipant({ ...rangee, interactive: true, result: null }, battleRng()));
    expect([combattant('e1').dispelledThisRound, combattant('e2').dispelledThisRound ?? null]).toEqual([true, null]);
    g().jetValider('cascade');
    expect(derniereEntree()).toMatchObject({ kind: 'sort', actorId: 'e1' });
  });

  it('le témoin d’une bande opposée poussée par `pushBand` se roule contre le jet figé de la bande', () => {
    incantationFigee([lanceur('h', 'heros', 40, 10), lanceur('e1', 'ennemi', 50, 30)], 'h', 'e1', { roll: 40, target: 50, sl: 1 });
    const meta = { opposed: { aT: evaluateTest(1, cibleDuTest(100), 100), attackerName: fixtureText('Adversaire') } };
    const rangee: Omit<BatchParticipant, 'interactive'> = { id: 'e1', teste: TESTE_DE_TEST, difficulty: 'intermediaire', base: 50, target: 50, result: null };
    seedBattleRng(9);
    passerDevant(g, banc.setState, () => pushBand(g, banc.setState, { stake: { authored: 'Le Test.' }, id: 'bande', kind: cleDeFixture('sonde-6586-bande'), meta, rows: [rangee] }));
    const roulee = courante().participants![0];
    seedBattleRng(9);
    expect(roulee.result).toEqual(rollBatchParticipant({ ...rangee, interactive: true }, battleRng(), stepOpposedFreeze({ meta })));
    seedBattleRng(9);
    expect(roulee.result, 'le jet figé décide de l’issue').not.toEqual(rollBatchParticipant({ ...rangee, interactive: true }, battleRng()));
  });
});

describe('#6586 — Contre-sort en étapes : « Annuler » est « Passer »', () => {
  /** Deux héros de Domaines différents déclarent ; le premier passe par `geste`, le second passe. */
  function chaine(geste: () => void) {
    banc = ouvrirLeBanc({ catalogue: catalogueDeLaSuite() });
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w3', 'heros', 40, 10, 'mort')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w3']);
    geste();
    const seconde = courante();
    const avant = genres();
    declarer('passer');
    return {
      seconde: { id: seconde.id, actorId: seconde.actorId, options: seconde.options, meta: seconde.meta },
      genres: avant,
      sequence: g().pendingCascade!.participants.map(({ chosen: _chosen, ...st }) => st),
      cast: incantationEnCours(g())!.result,
      essais: g().battle!.combatants.map((c) => c.dispelledThisRound ?? null),
    };
  }

  it('le même état final, hors le choix posé, et aucune bande quand tous passent', () => {
    const passer = chaine(() => declarer('passer'));
    const annuler = chaine(() => g().jetAnnuler('cascade'));
    expect(annuler).toEqual(passer);
    expect(passer.seconde.meta).toEqual({ contreSort: [{ id: 'w1', choix: 'passer' }, { id: 'w3' }] });
    expect(passer.genres).toEqual(['declaration-de-contre-sort', 'declaration-de-contre-sort', 'incantation']);
    expect(passer.sequence.map((st) => st.kind), 'la dernière déclaration rend la main à l’incantation, sans bande').toEqual(passer.genres);
    expect(passer.essais).toEqual([null, null, null]);
  });

  it('« Annuler » de la dernière déclaration donne l’état de « Passer », hors le choix posé', () => {
    /** w1 contre seul, puis w3 décline par `geste` : la séquence sans les choix posés, l'issue et les essais. */
    const fin = (geste: () => void) => {
      banc = ouvrirLeBanc({ catalogue: catalogueDeLaSuite() });
      incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w3', 'heros', 40, 10, 'mort')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
      contrer(['w1', 'w3']);
      declarer('solo');
      expect(courante(), 'prémisse : la dernière déclaration tient le curseur').toMatchObject({ kind: 'declaration-de-contre-sort', actorId: 'w3' });
      geste();
      const p = g().pendingCascade!;
      return {
        sequence: { ...p, participants: p.participants.map(({ chosen: _chosen, ...st }) => st) },
        cast: incantationEnCours(g())!.result,
        essais: g().battle!.combatants.map((c) => c.dispelledThisRound ?? null),
      };
    };
    const passer = fin(() => declarer('passer'));
    const annuler = fin(() => g().jetAnnuler('cascade'));
    expect(passer.sequence.participants.map((st) => st.kind), 'prémisse : la bande de w1 suit les déclarations').toEqual(['declaration-de-contre-sort', 'declaration-de-contre-sort', 'contre-sort', 'incantation']);
    expect(annuler).toEqual(passer);
  });
});

describe('#6586 — Contre-sort en étapes : DR de Dissipation', () => {
  it('la rangée prend les DR de Dissipation d’un jet réussi, qui ne jouent que sur une réussite', () => {
    const talents = [{ talentId: TALENT_LIE, times: 1 }];
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('ilyanwe', 'heros', 60, 20, undefined, talents), lanceur('berta', 'heros', 20, 0)], 'chamane', 'berta', { roll: 50, target: 50, sl: 0 });
    contrer(['ilyanwe']);
    declarer('solo');
    const bonus = castTestDRModsSurReussite(combattant('ilyanwe'), 'dissipation', { env: {} }, g().catalogue);
    expect(bonus, 'prémisse : le Talent lié donne un DR sur réussite').toBeGreaterThan(0);
    expect(castTestDRModsInconditionnels(combattant('ilyanwe'), 'dissipation', { env: {} }, g().catalogue), 'prémisse : rien sur un échec').toBe(0);
    const rangee = courante().participants![0];
    const dr = (de: number) => rollBatchParticipant(rangee, deFixe(de)).sl - evaluateTest(de, cibleDe(rangee)).sl;
    expect([dr(1), dr(95)]).toEqual([bonus, 0]);
  });
});

describe('#6586 — Contre-sort en étapes : trois voies du jet, un DR (#948)', () => {
  /** Le dé commun aux trois voies : celui que la Résilience prend d'elle-même en policy standard. */
  const DE = 1;
  /** Ilyanwe, un Talent lié à Langue (Magick) ×1 et un plastron de 2 PA, contre seule l'incantation figée à DR 0 :
   *  sa rangée après la voie `voie`. */
  function rangeeApres(voie: (id: string) => void): { sl?: number; roll?: number; target: number } {
    const ilyanwe = lanceur('ilyanwe', 'heros', 40, 21, undefined, [{ talentId: TALENT_LIE, times: 1 }]);
    ilyanwe.items = [{ uid: 'plastron', kind: 'armor', label: fixtureText('Plastron'), equipped: true, pa: 2, locs: ['corps'], qualities: [], enc: 0 }];
    ilyanwe.resilience = 1;
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), ilyanwe, lanceur('berta', 'heros', 20, 0)], 'chamane', 'berta', { roll: 50, target: 50, sl: 0 });
    contrer(['ilyanwe']);
    declarer('solo');
    voie('ilyanwe');
    const rangee = bandeDuContreSort().participants![0];
    const r = rangee.result!;
    return { ...('sl' in r ? { sl: r.sl, roll: r.roll } : {}), target: rangee.target! };
  }

  it('un objet porté ajoute ses DR au jet du Contre-sort (ADE II 04 l.479)', () => {
    const drDuTalisman = (porte: boolean): number => {
      const ilyanwe = lanceur('ilyanwe', 'heros', 40, 21);
      ilyanwe.items = [{ ...itemFromTrappingById(TALISMAN, idsDeTest, undefined, undefined, g().catalogue)!, equipped: porte }];
      incantationFigee([lanceur('chamane', 'ennemi', 30, 10), ilyanwe], 'chamane', 'ilyanwe', { roll: 50, target: 50, sl: 0 });
      contrer(['ilyanwe']);
      declarer('solo');
      lesDesA(1, DE, () => g().jetLancer('cascadeEnBande', 'ilyanwe'));
      const r = bandeDuContreSort().participants![0].result!;
      return 'sl' in r ? r.sl : Number.NaN;
    };
    const nu = drDuTalisman(false);
    expect(drDuTalisman(true)).toBe(nu + 3);
  });

  it('dé naturel, dé saisi et Résilience portent les DR de Dissipation, sans l’armure (LDB 10 l.19 ; LDB 46 l.150, l.156 ; LDB 17 l.68)', () => {
    onTestFinished(resetDesFixes);
    const naturel = rangeeApres((id) => lesDesA(1, DE, () => g().jetLancer('cascadeEnBande', id)));
    setDesFixes(true);
    const saisi = rangeeApres((id) => {
      lesDesA(1, 88, () => g().jetLancer('cascadeEnBande', id));
      g().jetImposerLeResultat('cascadeEnBande', DE, id);
    });
    const resilience = rangeeApres((id) => g().jetForcerLaReussite('cascadeEnBande', id));
    const attendu = evaluateTest(DE, cibleDuTest(naturel.target)).sl + 1;
    expect(attendu, 'prémisse : au-dessus du plancher du Test opposé').toBeGreaterThan(1);
    expect([naturel, saisi, resilience].map((r) => [r.roll, r.sl])).toEqual([[DE, attendu], [DE, attendu], [DE, attendu]]);
  });
});

describe('#6586 — Contre-sort en étapes : le dé de la rangée visée, le départage à DR égal', () => {
  it('le dé choisi par la Résilience va à la rangée visée, l’autre reste intacte, et l’emporte d’au moins +1 DR sur le jet figé (LDB 17 l.68)', () => {
    onTestFinished(resetDesFixes);
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('a', 'heros', 40, 20), lanceur('b', 'heros', 40, 20)], 'chamane', 'a', { roll: 5, target: 90, sl: 8 });
    combattant('b').resilience = 2;
    contrer(['a', 'b']);
    declarer('solo');
    declarer('solo');
    setDesFixes(true);
    g().jetForcerLaReussite('cascadeEnBande', 'b');
    expect(combattant('b').resilience, 'un point de Résilience dépensé').toBe(1);
    g().jetImposerLeResultat('cascadeEnBande', 11, 'b');
    const rangees = bandeDuContreSort().participants!;
    expect(rangees.find((p) => p.id === 'a')!.result, 'la rangée de a n’a rien reçu').toBeNull();
    const r = rangees.find((p) => p.id === 'b')!.result!;
    expect('sl' in r && [r.roll, r.sl], 'le dé choisi, au plancher du jet figé').toEqual([11, 9]);
    expect(combattant('b').resilience, 'le dé choisi ne re-dépense rien').toBe(1);
    lesDesA(1, 99, () => g().jetLancer('cascadeEnBande', 'a'));
    g().jetValider('cascade');
    expect(incantationEnCours(g())!.result).toMatchObject({ dispelled: true });
    expect(derniereEntree()).toMatchObject({ kind: 'sort', actorId: 'b' });
  });

  /** Le jet figé du chamane, valeur nue 60, DR 1 ; Ilyanwe de valeur nue `nue` jette `de` à DR 1 aussi. */
  function aDREgal(nue: number, de: number): void {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('ilyanwe', 'heros', 30, nue - 30), lanceur('berta', 'heros', 20, 0)], 'chamane', 'berta', { roll: 13, target: 25, sl: 1 });
    reglerLIncantation(banc.setState, (pc) => ({ result: { ...pc.result!, base: 60 } }));
    contrer(['ilyanwe']);
    declarer('solo');
    lesDesA(1, 99, () => g().jetLancer('cascadeEnBande', 'ilyanwe'));
    g().jetImposerLeResultat('cascadeEnBande', de, 'ilyanwe');
    const r = bandeDuContreSort().participants![0].result!;
    expect('sl' in r && r.sl, 'prémisse : DR égal au jet figé').toBe(1);
    g().jetValider('cascade');
  }

  it.each([
    ['la plus haute dissipe', 75, 65, true],
    ['la plus basse laisse le Sort', 45, 33, false],
  ] as const)('à DR égal, la valeur nue relue du chanteur départage contre celle du lanceur : %s (LDB 12 l.160)', (_cas, nue, de, dissipe) => {
    onTestFinished(resetDesFixes);
    setDesFixes(true);
    aDREgal(nue, de);
    expect(!!incantationEnCours(g())!.result!.dispelled).toBe(dissipe);
  });

  it('à DR égal, le Soutien n’entre pas dans la valeur nue du meneur : le lanceur plus compétent garde son Sort (LDB 12 l.160, l.189)', () => {
    onTestFinished(resetDesFixes);
    setDesFixes(true);
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 30, 25, 'feu'), lanceur('w2', 'heros', 30, 10, 'feu')], 'chamane', 'w1', { roll: 13, target: 25, sl: 1 });
    reglerLIncantation(banc.setState, (pc) => ({ result: { ...pc.result!, base: 60 } }));
    contrer(['w1', 'w2']);
    declarer('soutenu');
    declarer('soutenu');
    expect(bandeDuContreSort().participants!.map((p) => [p.id, p.target]), 'prémisse : le meneur jette à 55 + 10, au-dessus des 60 du lanceur').toEqual([['w1', 65]]);
    lesDesA(1, 99, () => g().jetLancer('cascadeEnBande', 'w1'));
    g().jetImposerLeResultat('cascadeEnBande', 55, 'w1');
    const r = bandeDuContreSort().participants![0].result!;
    expect('sl' in r && r.sl, 'prémisse : DR égal au jet figé').toBe(1);
    g().jetValider('cascade');
    expect(!!incantationEnCours(g())!.result!.dispelled, 'nue 55 du meneur contre 60 du lanceur').toBe(false);
  });
});

describe('#6586 — Contre-sort en étapes : cadence et sauvegarde', () => {
  it('Auto-combat : la déclaration prend son défaut, « Contrer seul », et la bande suit', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('ilyanwe', 'heros', 60, 60), lanceur('berta', 'heros', 20, 0)], 'chamane', 'berta', { roll: 50, target: 50, sl: 0 });
    setCadence('auto');
    try {
      contrer(['ilyanwe']);
      expect(courante().kind, 'prémisse : la déclaration tient le curseur').toBe('declaration-de-contre-sort');
      tickCombatAuto(g, banc.setState);
      expect(g().pendingCascade!.participants.find((st) => st.kind === 'declaration-de-contre-sort')!.chosen).toBe('solo');
      expect(courante().participants!.map((p) => [p.id, p.interactive]), 'Auto-combat : la rangée est un témoin né roulé').toEqual([['ilyanwe', false]]);
    } finally {
      resetCadence();
    }
  });

  it('la séquence sérialisée en pleine chaîne garde les déclarations faites', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w2', 'heros', 40, 10, 'feu')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w2']);
    declarer('soutenu');
    banc.setState({ pendingCascade: JSON.parse(JSON.stringify(g().pendingCascade)) });
    expect(courante().meta).toEqual({ contreSort: [{ id: 'w1', choix: 'soutenu' }, { id: 'w2' }] });
    declarer('soutenu');
    expect(courante().participants!.map((p) => p.id), 'la déclaration restaurée compose le Test Soutenu').toEqual(['w1']);
  });
});

describe('#6586 — l’incantation cède la main au Contre-sort (« Valider » de l’hôte)', () => {
  /** Le héros `h` incante sur `e1`, les ennemis `e1` et `e2` (Langue (Magick), sans siège) au contact. */
  const herosContreTemoins = (jet = { roll: 1, target: 99, sl: 9 }) =>
    incantationFigee([lanceur('h', 'heros', 40, 10), lanceur('e1', 'ennemi', 50, 30), lanceur('e2', 'ennemi', 20, 1)], 'h', 'e1', jet);
  const etapes = (): string[] => g().pendingCascade!.participants.map((st) => `${st.kind}${st.committed ? '[C]' : ''}`);
  /** Le Sort du chamane sur Berta, Ilyanwe à portée : la candidate tenue. */
  const chamaneSurBerta = (ilyanwe: Combatant, jet: { roll: number; target: number; sl: number }) => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), ilyanwe, lanceur('berta', 'heros', 20, 0)], 'chamane', 'berta', jet);
    combattant('chamane').pos = { x: 0, y: 0 };
    combattant('ilyanwe').pos = { x: 1, y: 1 };
    combattant('berta').pos = { x: 1, y: 0 };
    expect(contreSortAttendu(g(), incantationEnCours(g())!).map((c) => c.id), 'prémisse : Ilyanwe est candidate').toContain('ilyanwe');
  };

  it('lanceur héros, candidats ennemis : déclarés d’office, l’hôte validé garde le jet figé, la bande puis l’hôte qui reprend', () => {
    herosContreTemoins();
    const jet = incantationEnCours(g())!.result;
    seedBattleRng(5);
    g().jetValider('cascade');
    expect(etapes(), 'l’hôte cède : bande des témoins, puis l’hôte qui reprend').toEqual(['contre-sort', 'incantation']);
    expect(incantationEnCours(g()), 'le jet figé reste, le moment du Contre-sort est consommé').toMatchObject({ result: jet, counterspellRouted: true });
    expect(courante().participants!.map((p) => [p.id, p.interactive])).toEqual([['e1', false]]);
    g().jetValider('cascade');
    expect(courante(), 'l’hôte qui reprend tient le curseur').toMatchObject({ kind: 'incantation', actorId: 'h' });
    expect(courante().committed).toBeFalsy();
    expect(contreSortAttendu(g(), incantationEnCours(g())!), 'sur l’hôte qui reprend, plus de Contre-sort dû').toEqual([]);
    g().jetValider('cascade');
    expect(incantationEnCours(g()), '« Valider » de l’hôte qui reprend applique et vide le slot').toBeNull();
  });

  it('candidate héroïne tenue : sa déclaration précède la bande, puis l’hôte qui reprend ; dissipé, rien ne s’applique', () => {
    chamaneSurBerta(lanceur('ilyanwe', 'heros', 60, 60), { roll: 50, target: 50, sl: 0 });
    g().jetValider('cascade');
    expect(etapes()).toEqual(['declaration-de-contre-sort', 'incantation']);
    declarer('solo');
    expect(etapes(), 'la bande s’insère avant l’hôte qui reprend').toEqual(['declaration-de-contre-sort[C]', 'contre-sort', 'incantation']);
    seedBattleRng(3);
    g().jetLancer('cascadeEnBande', 'ilyanwe');
    g().jetValider('cascade');
    expect(incantationEnCours(g())!.result).toMatchObject({ dispelled: true, cast: false });
    const journal = g().battle!.log.length;
    g().jetValider('cascade');
    expect(incantationEnCours(g())).toBeNull();
    expect(g().battle!.log.slice(journal).some((l) => l.kind === 'sort' && l.actorId === 'chamane'), 'le Sort dissipé ne s’applique pas').toBe(false);
  });

  it('Contre-sort raté : l’hôte qui reprend applique le DR du Test opposé', () => {
    chamaneSurBerta(lanceur('ilyanwe', 'heros', 10, 1), { roll: 10, target: 60, sl: 5 });
    g().jetValider('cascade');
    declarer('solo');
    seedBattleRng(3);
    g().jetLancer('cascadeEnBande', 'ilyanwe');
    const r = bandeDuContreSort().participants![0].result!;
    g().jetValider('cascade');
    const net = 5 - ('sl' in r ? r.sl : 0);
    expect(incantationEnCours(g())!.result!.sl, 'prémisse : l’issue du Test opposé est écrite avant l’hôte qui reprend').toBe(net);
    g().jetValider('cascade');
    expect(incantationEnCours(g())).toBeNull();
  });

  it('sans candidat : aucune cession, l’hôte seul applique', () => {
    incantationFigee([lanceur('h', 'heros', 40, 10), lanceur('e1', 'ennemi', 50, 30)], 'h', 'e1', { roll: 1, target: 99, sl: 9 });
    combattant('e1').dispelledThisRound = true;
    expect(contreSortAttendu(g(), incantationEnCours(g())!)).toEqual([]);
    g().jetValider('cascade');
    expect(incantationEnCours(g()), 'appliqué au premier « Valider »').toBeNull();
  });

  it('un Lanceur de Sorts sans Langue (Magick) est candidat, déclaré d’office, sa rangée sur sa seule Intelligence (LDB 85 l.205-207 ; LDB 46 l.156)', () => {
    // https://github.com/MyEdO/game/issues/6586#issuecomment-7600244717
    const sorcier = combattantDeTest({ id: 'e1', label: 'e1', kind: 'ennemi', characteristics: { intelligence: 50, 'force-mentale': 40 }, traits: [{ id: LANCEUR_DE_SORTS }] });
    incantationFigee([lanceur('h', 'heros', 40, 10), sorcier], 'h', 'e1', { roll: 1, target: 99, sl: 9 });
    expect(contreSortAttendu(g(), incantationEnCours(g())!).map((c) => c.id)).toEqual(['e1']);
    seedBattleRng(5);
    g().jetValider('cascade');
    expect(etapes(), 'l’hôte cède à la bande du sorcier, sans déclaration').toEqual(['contre-sort', 'incantation']);
    expect(courante().participants!.map((p) => [p.id, p.base])).toEqual([['e1', 50]]);
  });

  it('une héroïne au seul Trait Lanceur de Sorts déclare par son siège, puis jette sur sa seule Intelligence (LDB 85 l.205-207 ; LDB 46 l.156)', () => {
    // https://github.com/MyEdO/game/issues/6586#issuecomment-7600244717
    chamaneSurBerta(combattantDeTest({ id: 'ilyanwe', label: 'ilyanwe', kind: 'heros', characteristics: { intelligence: 60, 'force-mentale': 40 }, traits: [{ id: LANCEUR_DE_SORTS }] }), { roll: 50, target: 50, sl: 0 });
    g().jetValider('cascade');
    expect(courante()).toMatchObject({ kind: 'declaration-de-contre-sort', actorId: 'ilyanwe' });
    declarer('solo');
    expect(bandeDuContreSort().participants!.map((p) => [p.id, p.base])).toEqual([['ilyanwe', 60]]);
  });

  it('un Lanceur de Sorts Inconscient n’est pas candidat (LDB 16 l.113)', () => {
    const sorcier = combattantDeTest({ id: 'e1', label: 'e1', kind: 'ennemi', characteristics: { intelligence: 50, 'force-mentale': 40 }, traits: [{ id: LANCEUR_DE_SORTS }],
      conditions: [{ id: COND.inconscient, value: 1 }] });
    incantationFigee([lanceur('h', 'heros', 40, 10), sorcier], 'h', 'e1', { roll: 1, target: 99, sl: 9 });
    expect(contreSortAttendu(g(), incantationEnCours(g())!)).toEqual([]);
  });

  it('le jet figé ferme ce qui le change sur l’hôte qui reprend ; « Valider » reste ouvert', () => {
    herosContreTemoins({ roll: 90, target: 50, sl: -4 });
    incantationEnCours(g())!.result!.cast = false;
    combattant('h').fortune = 2;
    combattant('h').resilience = 2;
    seedBattleRng(5);
    g().jetValider('cascade');
    g().jetValider('cascade');
    expect(courante()).toMatchObject({ kind: 'incantation', actorId: 'h' });
    const fermes = fermeturesDuFlux(g(), 'cascade', idDeLIncantation(g()));
    const figes = ['relancer', 'ajouterUnDR', 'pactiser', 'forcerLaReussite', 'imposerLeResultat', 'annuler', 'inverser'] as const;
    expect(tableTotale(figes, (v) => fermes[v])).toEqual(tableTotale(figes, () => 'jetFige'));
    expect(fermes.valider, 'la clôture reste ouverte').toBeNull();
    const avant = { cast: incantationEnCours(g()), fortune: combattant('h').fortune, resilience: combattant('h').resilience };
    const gestes: [RollVerb, () => void][] = [
      ['relancer', () => g().jetRelancer('cascade', idDeLIncantation(g()))],
      ['ajouterUnDR', () => g().jetAjouterUnDR('cascade', idDeLIncantation(g()))],
      ['pactiser', () => g().jetPactiser('cascade', idDeLIncantation(g()))],
      ['forcerLaReussite', () => g().jetForcerLaReussite('cascade', idDeLIncantation(g()))],
      ['imposerLeResultat', () => g().jetImposerLeResultat('cascade', 1, idDeLIncantation(g()))],
      ['annuler', () => g().jetAnnuler('cascade')],
      ['inverser', () => g().jetInverser('cascade', idDeLIncantation(g()))],
    ];
    for (const [verbe, geste] of gestes) {
      banc.setState({ refus: null });
      geste();
      expect({ verbe, cast: incantationEnCours(g()), fortune: combattant('h').fortune, resilience: combattant('h').resilience }, `${verbe} ne change pas le jet figé`).toEqual({ verbe, ...avant });
      expect(g().refus?.raison, `${verbe} : le refus se dit`).toEqual({ motif: 'jetFerme', fermeture: 'jetFige' });
    }
    g().jetValider('cascade');
    expect(incantationEnCours(g())).toBeNull();
  });

  it('avant « Valider », le jet du lanceur reste caché à la candidate ; après la cession, la bande prend le relais', () => {
    chamaneSurBerta(lanceur('ilyanwe', 'heros', 60, 60), { roll: 50, target: 50, sl: 0 });
    const revele = () => jetFigeRevele(g(), JET_FIGE.incantation(incantationEnCours(g())!, contreSortAttendu(g(), incantationEnCours(g())!)));
    expect(revele(), 'la candidate n’a pas déclaré').toBe(false);
    g().jetValider('cascade');
    expect(revele(), 'le moment consommé : le jet figé n’est plus masqué par l’incantation').toBe(true);
  });

  it('une sauvegarde en pleine chaîne rend le jet figé et la séquence', () => {
    chamaneSurBerta(lanceur('ilyanwe', 'heros', 60, 60), { roll: 50, target: 50, sl: 0 });
    g().jetValider('cascade');
    expect(courante().kind, 'prémisse : en pleine chaîne').toBe('declaration-de-contre-sort');
    const save = JSON.parse(JSON.stringify(snapshotSave(g(), '2026-12-10T00:00:00Z')));
    const { etat } = chargerLaSave(save, g().catalogue);
    expect(incantationEnCours(etat)).toEqual(incantationEnCours(g()));
    expect(etat.pendingCascade).toEqual(g().pendingCascade);
  });
});

describe('#6586 — une option refusée ne se choisit pas', () => {
  it('« S’unir » refusé : le choix est refusé et dit, rien n’est posé', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w3', 'heros', 40, 10, 'mort')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w3']);
    const refus = courante().options!.find((o) => o.key === 'soutenu')!.refus;
    expect(refus, 'prémisse : « S’unir » naît refusé').toEqual({ motif: 'sansPartenaire' });
    g().jetRegler('cascade', 'choix', 'soutenu', courante().id);
    expect(courante().chosen, 'le choix refusé n’est pas posé').toBeUndefined();
    expect(g().refus?.raison).toEqual(refus);
  });
});

describe('#6586 — lanceur conduit par l’IA : la chaîne passe par le pilote de la séquence, le tour d’IA reprend', () => {
  const POS: Record<string, { x: number; y: number }> = { lanceur: { x: 0, y: 0 }, e1: { x: 1, y: 1 }, berta: { x: 1, y: 1 }, cible: { x: 1, y: 0 }, h: { x: 6, y: 6 } };
  /** Le combat de `combattants` (dans l'ordre du tour), au Tour du premier, sans Action consommée. */
  function tourDe(combattants: Combatant[]): void {
    const ids = combattants.map((c) => c.id);
    const battle = { combatants: combattants, order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState;
    banc.setState({ party: combattants.filter((c) => c.kind === 'heros'), battle, mode: 'battle', scene: testScene(), pendingCascade: null, });
  }
  const pose = (c: Combatant, ou: keyof typeof POS, extra: Partial<Combatant> = {}): Combatant => Object.assign(c, { pos: POS[ou] }, extra);
  /** Les étapes que la séquence a montrées, relevées à chaque écriture du slot. */
  function releve(): { etapes: Set<string>; stop: () => void } {
    const etapes = new Set<string>();
    const stop = banc.subscribe((s) => { for (const st of s.pendingCascade?.participants ?? []) etapes.add(`${st.kind}:${st.actorId ?? ''}`); });
    return { etapes, stop };
  }
  const lancerLeSort = (lanceurId: string, cibleId: string) => castSpell(g, banc.setState, combattant(lanceurId), combattant(cibleId), SORT.id, null);

  it('a — lanceur ennemi, candidate tenue : déclaration puis rangée à l’humaine, l’hôte qui reprend est le moment partagé, puis le tour reprend', () => {
    tourDe([pose(lanceur('e1', 'ennemi', 50, 20), 'lanceur'), pose(lanceur('berta', 'heros', 60, 60), 'berta'), pose(lanceur('cible', 'heros', 20, 0), 'cible'), pose(lanceur('h', 'heros', 20, 0), 'h')]);
    seedBattleRng(4);
    lancerLeSort('e1', 'cible');
    expect(courante(), 'prémisse : l’incantation de l’IA est jetée, son « Valider » est à la table').toMatchObject({ kind: 'incantation', actorId: 'e1', groupOwner: true });
    g().jetValider('cascade');
    expect(courante(), 'la déclaration attend l’humaine').toMatchObject({ kind: 'declaration-de-contre-sort', actorId: 'berta' });
    expect(g().battle!.acted, 'le tour de l’IA reste suspendu').toBe(false);
    declarer('solo');
    expect(courante().participants!.map((p) => [p.id, p.interactive, p.result]), 'sa rangée lui est surfacée').toEqual([['berta', true, null]]);
    g().jetLancer('cascadeEnBande', 'berta');
    g().jetValider('cascade');
    expect(courante(), 'l’hôte qui reprend, même spécification que l’hôte qui a cédé').toMatchObject({ kind: 'incantation', actorId: 'e1', groupOwner: true });
    expect(courante().committed).toBeFalsy();
    g().jetValider('cascade');
    expect([incantationEnCours(g()), g().pendingCascade]).toEqual([null, null]);
    expect(g().battle!.acted, 'le tour de l’IA reprend : son Action est consommée').toBe(true);
    banc.avancer(5000);
    expect(g().battle!.order[g().battle!.turn], 'la main passe au combattant suivant').toBe('berta');
  });

  it('a — lanceur héros conduit par l’IA, candidat tenu par le siège MJ : sa déclaration et sa rangée attendent, l’hôte qui reprend se joue d’office', () => {
    tourDe([pose(lanceur('lanceur', 'heros', 50, 20), 'lanceur', { aiControlled: true }), pose(lanceur('e1', 'ennemi', 60, 60), 'e1'), pose(lanceur('cible', 'ennemi', 20, 0), 'cible')]);
    banc.setState({ net: { ...g().net, gmSeat: 0 } });
    seedBattleRng(4);
    lancerLeSort('lanceur', 'cible');
    expect(courante(), 'l’hôte joué d’office a cédé : la déclaration du MJ attend').toMatchObject({ kind: 'declaration-de-contre-sort', actorId: 'e1' });
    expect(genres()).toEqual(['declaration-de-contre-sort', 'incantation']);
    declarer('solo');
    expect(courante().participants!.map((p) => [p.id, p.interactive, p.result])).toEqual([['e1', true, null]]);
    g().jetLancer('cascadeEnBande', 'e1');
    g().jetValider('cascade');
    expect([incantationEnCours(g()), g().pendingCascade], 'l’hôte qui reprend s’est joué d’office').toEqual([null, null]);
    expect(derniereEntree()).toMatchObject({ kind: 'sort' });
    expect(g().battle!.acted, 'le tour de l’IA reprend').toBe(true);
    banc.avancer(5000);
    expect(g().battle!.order[g().battle!.turn]).toBe('e1');
  });

  it('b — lanceur héros conduit par l’IA, seuls candidats sans siège : toute la chaîne se joue d’office et le tour reprend', () => {
    tourDe([pose(lanceur('lanceur', 'heros', 50, 20), 'lanceur', { aiControlled: true }), pose(lanceur('h', 'heros', 20, 0), 'h'), pose(lanceur('e1', 'ennemi', 60, 60), 'e1'), pose(lanceur('cible', 'ennemi', 20, 0), 'cible')]);
    const vu = releve();
    seedBattleRng(4);
    try { lancerLeSort('lanceur', 'cible'); } finally { vu.stop(); }
    expect([...vu.etapes], 'cession, bande des témoins, hôte qui reprend : aucune déclaration').toEqual(['incantation:lanceur', 'contre-sort:e1']);
    expect([incantationEnCours(g()), g().pendingCascade]).toEqual([null, null]);
    expect(entreesDuContreSort(g, 'lanceur').map((e) => e.actorId), 'le témoin a contré').toEqual(['e1']);
    expect(combattant('e1').dispelledThisRound).toBe(true);
    expect(g().battle!.acted, 'le tour de l’IA reprend').toBe(true);
    banc.avancer(5000);
    expect(g().battle!.order[g().battle!.turn], 'la main passe au héros suivant').toBe('h');
  });

  it('c — Auto-combat : la candidate prend « Contrer seul », sa rangée naît témoin, la chaîne va au bout', () => {
    tourDe([pose(lanceur('e1', 'ennemi', 50, 20), 'lanceur'), pose(lanceur('berta', 'heros', 60, 60), 'berta'), pose(lanceur('cible', 'heros', 20, 0), 'cible')]);
    setCadence('auto');
    const choix: (string | undefined)[] = [];
    const rangees: [string, boolean | undefined][] = [];
    const stop = banc.subscribe((s) => {
      for (const st of s.pendingCascade?.participants ?? []) {
        if (st.kind === 'declaration-de-contre-sort' && st.chosen && !choix.length) choix.push(st.chosen);
        if (st.kind === 'contre-sort' && !rangees.length) rangees.push(...st.participants!.map((p): [string, boolean | undefined] => [p.id, p.interactive]));
      }
    });
    try {
      seedBattleRng(4);
      lancerLeSort('e1', 'cible');
      tickCombatAuto(g, banc.setState);
      banc.jusquA((s) => !incantationEnCours(s) && !s.pendingCascade);
    } finally {
      stop();
      resetCadence();
    }
    expect(choix, 'la déclaration prend son défaut').toEqual(['solo']);
    expect(rangees, 'Auto-combat : la rangée est un témoin né roulé').toEqual([['berta', false]]);
    expect([incantationEnCours(g()), g().pendingCascade]).toEqual([null, null]);
    expect(entreesDuContreSort(g, 'e1').map((e) => e.actorId)).toEqual(['berta']);
    expect(g().battle!.acted, 'le tour de l’IA reprend').toBe(true);
  });
});

describe('#6586 — Contre-sort en étapes : plusieurs jeteurs', () => {
  /** Le DR d'une rangée jetée de la bande. */
  const drDe = (id: string): number => { const r = bandeDuContreSort().participants!.find((p) => p.id === id)!.result!; return 'sl' in r ? r.sl : 0; };
  const reussie = (id: string): boolean => { const r = bandeDuContreSort().participants!.find((p) => p.id === id)!.result!; return 'success' in r && r.success; };

  it('deux « Contrer seul » jettent chacun leur rangée et engagent leur essai ; un succès quelconque dissipe', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('faible', 'heros', 10, 1), lanceur('fort', 'heros', 60, 60)], 'chamane', 'faible', { roll: 50, target: 50, sl: 0 });
    contrer(['faible', 'fort']);
    declarer('solo');
    declarer('solo');
    expect(courante().participants!.map((p) => p.id), 'chacun jette séparément').toEqual(['faible', 'fort']);
    expect([combattant('faible').dispelledThisRound, combattant('fort').dispelledThisRound]).toEqual([true, true]);
    seedBattleRng(3);
    g().jetLancer('cascadeEnBande', 'faible');
    g().jetLancer('cascadeEnBande', 'fort');
    expect([reussie('faible'), reussie('fort')], 'prémisse : le premier rate, le second l’emporte').toEqual([false, true]);
    g().jetValider('cascade');
    expect(incantationEnCours(g())!.result).toMatchObject({ dispelled: true, cast: false });
    expect(derniereEntree()).toMatchObject({ kind: 'sort', actorId: 'fort' });
  });

  it('la bande ne se clôt pas tant qu’un jeteur n’a pas jeté (#3324)', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('a', 'heros', 10, 1), lanceur('b', 'heros', 12, 1)], 'chamane', 'a', { roll: 10, target: 60, sl: 5 });
    contrer(['a', 'b']);
    declarer('solo');
    declarer('solo');
    const jet = incantationEnCours(g())!.result;
    seedBattleRng(4);
    g().jetLancer('cascadeEnBande', 'a');
    g().jetValider('cascade');
    expect(courante().kind, 'la bande tient le curseur').toBe('contre-sort');
    expect(bandeDuContreSort().participants!.map((p) => [p.id, p.result === null]), 'b n’a pas jeté').toEqual([['a', false], ['b', true]]);
    expect(incantationEnCours(g())!.result, 'l’issue n’est pas écrite').toEqual(jet);
  });

  it('échec collectif : l’incantation prend le DR du meilleur Test opposé', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('a', 'heros', 10, 1), lanceur('b', 'heros', 12, 1)], 'chamane', 'a', { roll: 10, target: 60, sl: 5 });
    contrer(['a', 'b']);
    declarer('solo');
    declarer('solo');
    seedBattleRng(4);
    g().jetLancer('cascadeEnBande', 'a');
    g().jetLancer('cascadeEnBande', 'b');
    expect([reussie('a'), reussie('b')], 'prémisse : les deux ratent').toEqual([false, false]);
    expect(drDe('a'), 'prémisse : des DR distincts').not.toBe(drDe('b'));
    const meilleur = drDe('a') > drDe('b') ? 'a' : 'b';
    const dr = Math.max(drDe('a'), drDe('b'));
    g().jetValider('cascade');
    expect(incantationEnCours(g())!.result!.dispelled).toBeFalsy();
    expect(incantationEnCours(g())!.result!.sl).toBe(5 - dr);
    expect(derniereEntree()).toMatchObject({ kind: 'sort', actorId: meilleur });
  });

  it('deux unis et un seul : la rangée du meneur des unis et celle du seul', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w2', 'heros', 40, 10, 'feu'), lanceur('w3', 'heros', 30, 10, 'mort')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w2', 'w3']);
    declarer('soutenu');
    declarer('soutenu');
    declarer('solo');
    expect(courante().participants!.map((p) => p.id)).toEqual(['w3', 'w1']);
    expect(['w1', 'w2', 'w3'].map((id) => combattant(id).dispelledThisRound)).toEqual([true, true, true]);
  });

  it('un candidat du même Domaine qui lui est hostile n’est pas un partenaire : « S’unir » naît refusé', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10, 'mort'), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('e1', 'ennemi', 40, 10, 'feu')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'e1']);
    expect(courante().options!.find((o) => o.key === 'soutenu')!.refus).toEqual({ motif: 'sansPartenaire' });
  });

  it('au-delà du Bonus de Caractéristique du meneur, l’uni de trop est refusé avec le motif du Test de groupe (LDB 12 l.198)', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 19, 60, 'feu'), lanceur('w2', 'heros', 40, 10, 'feu'), lanceur('w3', 'heros', 30, 10, 'feu')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    contrer(['w1', 'w2', 'w3']);
    declarer('soutenu');
    declarer('soutenu');
    expect(courante().options!.find((o) => o.key === 'soutenu')!.refus).toEqual({ motif: 'tropDAidants', jeteur: nomDe(combattant('w1')), n: 1 });
  });

  it('le meneur des unis est celui que le jet classe le plus fort, Avantage compris (LDB 46 l.125)', () => {
    incantationFigee([lanceur('chamane', 'ennemi', 30, 10), lanceur('w1', 'heros', 50, 20, 'feu'), lanceur('w2', 'heros', 40, 20, 'feu')], 'chamane', 'w1', { roll: 50, target: 50, sl: 0 });
    expect(castingValue(combattant('w2'), incantationArcane(), g().catalogue), 'prémisse : sans l’Avantage, w1 est le plus fort').toBeLessThan(castingValue(combattant('w1'), incantationArcane(), g().catalogue));
    poserLElan(combattant('w2'), 3);
    contrer(['w1', 'w2']);
    declarer('soutenu');
    declarer('soutenu');
    expect(courante().participants!.map((p) => p.id)).toEqual(['w2']);
  });
});

describe('Le Sort siphonné : l’adversaire d’un Sort acquis le détourne. VDM 15 l.214-230', () => {
  type Camp = 'heros' | 'ennemi';
  const face = (camp: Camp): Camp => (camp === 'heros' ? 'ennemi' : 'heros');
  /** `mage` et `compagnon` font face à `porteur`, du camp `camp`, qui tient `trait` ; `mage` réussit `sort` contre lui. */
  const poser = (camp: Camp, sort: ReturnType<typeof sortDeTest>, { trait = 'siphonnage-de-sort', volonte = 80, traitDuMage }: { trait?: string; volonte?: number; traitDuMage?: string } = {}) => {
    const la = (c: Combatant, x: number, valeurs: Partial<Combatant['characteristics']>): Combatant => ({ ...c, pos: { x, y: 2 }, characteristics: { ...c.characteristics, ...valeurs } });
    const combattants = [
      { ...la(lanceur('mage', face(camp), 40, 30), 2, { 'force-mentale': 20, sociabilite: 10 }), traits: traitDuMage ? [{ id: traitDuMage }] : [] }, la(lanceur('compagnon', face(camp), 30, 0), 3, {}),
      { ...la(lanceur('porteur', camp, 30, 0), 6, { 'force-mentale': volonte, sociabilite: 90 }), traits: trait ? [{ id: trait }] : [] },
    ];
    incantationFigee(combattants, 'mage', sort.target?.kind === 'self' ? 'mage' : 'porteur', { roll: 22, target: 70, sl: 5 }, sort);
    reglerLIncantation(banc.setState, { result: null });
    g().jetLancer('cascade', courante().id);
    g().jetImposerLeResultat('cascade', 21, courante().id);
  };
  /** Joue l’incantation jusqu’au bout : `d10` au dé de la table, `d100` aux Tests du mage, `cible` au choix du porteur. */
  const jouer = ({ d10 = 3, d100 = 100, voie = 'Oui', cible = 'compagnon' }: { d10?: number; d100?: number; voie?: string; cible?: string } = {}): CascadeStep[] => {
    const vues = [courante()];
    lesDesA(d10, d100, () => {
      g().jetValider('cascade');
      vues.push(...draineEtapes(g, 40, (e) => (e.meta?.operationsDe && e.kind === 'operationsDe' ? d10 : e.target != null ? d100 : undefined),
      (e) => e.options?.find((o) => (e.kind === 'cibleDuSortDetourne' ? o.key === cible : o.label === voie))?.key));
    });
    return vues;
  };
  const perdues = (id: string): number => { const { current, max } = combattant(id).wounds; return max - current; };
  const motifs = () => g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'sansObjet' && 'motif' in entree.raison ? [entree.raison.motif] : []));
  const atteints = (de: (c: Combatant) => boolean) => ['mage', 'compagnon', 'porteur'].filter((id) => de(combattant(id)));
  const blesses = () => atteints((c) => c.wounds.current < c.wounds.max);
  const aveugles = () => atteints((c) => c.conditions.some((e) => e.id === COND.aveugle));
  const hates = () => atteints((c) => (c.activeEffects ?? []).some((e) => e.sourceSpellId === SOI.id));
  const inconscient = () => combattant('mage').conditions.some((c) => c.id === COND.inconscient);
  const rouvrir = () => { banc = ouvrirLeBanc({ catalogue: catalogueDeLaSuite() }); };

  const ACQUIS = [['ennemi', 1], ['ennemi', 3], ['ennemi', 8], ['ennemi', 10], ['heros', 1], ['heros', 3], ['heros', 8], ['heros', 10]] as const;

  it.each(ACQUIS)('Projectile magique, porteur %s, %i au dé : perdu, pris, partagé, ou perdu dans deux Explosions (l.224-227)', (camp, d10) => {
    poser(camp, MISSILE);
    const vues = jouer({ d10 });
    expect(blesses()).toEqual({ 1: [], 3: ['compagnon'], 8: ['compagnon', 'porteur'], 10: ['mage', 'compagnon', 'porteur'] }[d10]);
    if (d10 === 10) expect(perdues('mage'), '6 Dégâts moins le Bonus d’Endurance').toBe(3);
    expect(motifs()).toEqual([{ 1: 'sortPerdu', 3: 'sortDetourne', 8: 'sortPartage', 10: 'sortPerdu' }[d10]]);
    expect(inconscient(), 'le Calme raté du lanceur, de 3 à 10 (l.229-230)').toBe(d10 > 1);
    expect(combattant('mage').corruption ?? 0).toBe(d10 > 1 ? 2 : 0);
    expect(vues.filter((e) => e.kind === 'cibleDuSortDetourne').map((e) => [e.actorId, e.options!.map((o) => o.key)]))
      .toEqual(camp === 'heros' && (d10 === 3 || d10 === 8) ? [['porteur', ['mage', 'compagnon']]] : []);
  });

  it.each(ACQUIS)('Sort de zone, porteur %s, %i au dé : le porteur le pose sur ses adversaires (l.225)', (camp, d10) => {
    poser(camp, ZONE);
    jouer({ d10 });
    expect(aveugles()).toEqual({ 1: [], 3: ['mage', 'compagnon'], 8: ['mage', 'compagnon', 'porteur'], 10: [] }[d10]);
  });

  it.each(ACQUIS)('Sort sur soi, porteur %s, %i au dé : le porteur en est la cible, sa durée courante (l.225)', (camp, d10) => {
    poser(camp, SOI);
    jouer({ d10 });
    expect(hates()).toEqual({ 1: [], 3: ['porteur'], 8: ['mage', 'porteur'], 10: [] }[d10]);
    if (d10 === 3) expect(combattant('porteur').activeEffects![0].duration).toEqual({ scale: 'rounds', left: 3 });
  });

  it.each(['ennemi', 'heros'] as const)('opposition perdue ou refusée, porteur %s : le Sort part tel quel, DR compris (l.218)', (camp) => {
    const issue = (volonte: number, trait: string, voie?: string) => {
      rouvrir();
      poser(camp, MISSILE, { trait, volonte });
      const sl = incantationEnCours(g())!.result!.sl;
      jouer({ d100: 1, voie });
      const lances = g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'incantation' ? [entree.issue] : []));
      return { sl, lances, perdues: perdues('porteur'), blesses: blesses(), motifs: motifs(), inconscient: inconscient() };
    };
    const sansTrait = issue(5, '');
    expect(sansTrait.blesses).toEqual(['porteur']);
    expect(issue(5, 'siphonnage-de-sort')).toEqual(sansTrait);
    if (camp === 'heros') expect({ ...issue(80, 'siphonnage-de-sort', 'Non'), perdues: 0 }).toEqual({ ...sansTrait, perdues: 0 });
  });

  it('le porteur lance le Sort au DR acquis par le lanceur (l.225)', () => {
    poser('ennemi', MISSILE);
    const { sl } = incantationEnCours(g())!.result!;
    expect(sl, 'prémisse : un DR autre que le NI').not.toBe(MISSILE.cn);
    jouer();
    expect(g().battle!.log.flatMap(({ entree }) => (entree.sorte === 'incantation' ? [[entree.lanceur, entree.issue]] : []))).toEqual([['porteur', { genre: 'lance', dr: sl, garanti: true }]]);
  });

  it('un Sort détourné n’est pas un Sort dissipé (l.224)', () => {
    poser('ennemi', MISSILE, { traitDuMage: AVEUGLE_SI_DISSIPE });
    jouer({ d10: 1 });
    expect([motifs(), aveugles()]).toEqual([['sortPerdu'], []]);
  });

  it('le Calme réussi laisse le lanceur debout, sans Corruption (l.229)', () => {
    poser('heros', SOI, { volonte: 95 });
    jouer({ d100: 1 });
    expect([hates(), inconscient(), combattant('mage').corruption ?? 0]).toEqual([['porteur'], false, 0]);
  });

  it('sans cible que ce Sort permette, le Sort détourné est perdu, et le dit (l.225)', () => {
    poser('ennemi', { ...MISSILE });
    for (const id of ['mage', 'compagnon']) combattant(id).pos = { x: 200, y: 200 };
    jouer();
    expect([blesses(), motifs()]).toEqual([[], ['sortDetourne', 'sortDetourneSansCible']]);
  });

  it('hors combat, un héros d’un autre camp siphonne de même le Sort d’un héros (l.218)', () => {
    poser('heros', SOI);
    const party = g().battle!.combatants.map((c): Combatant => ({ ...c, kind: 'heros', ...(c.id === 'porteur' ? { activeEffects: [{ effectId: 'allegeance', label: 'charme', bonus: 0, duration: { scale: 'permanent' }, allegeance: { camp: 'hostile' } }] } : {}) }));
    banc.setState({ battle: null, mode: 'exploration', party });
    jouer();
    const de = (id: string) => g().party.find((c) => c.id === id)!;
    expect(de('porteur').activeEffects!.map((e) => e.sourceSpellId)).toEqual([undefined, SOI.id]);
    expect([de('mage').activeEffects ?? [], de('mage').conditions.map((c) => c.id), de('mage').corruption]).toEqual([[], [COND.inconscient], 2]);
  });

  it('un Trait fictif, d’une autre Caractéristique et d’une autre table, vole le Sort par sa seule donnée', () => {
    poser('ennemi', MISSILE, { trait: TRAIT_FICTIF, volonte: 5 });
    const vues = jouer({ d10: 1 });
    expect(vues.map((e) => [e.kind, e.label])).toContainEqual(['testDeclenche', 'Sociabilité']);
    expect([blesses(), motifs(), inconscient()]).toEqual([['compagnon'], ['sortDetourne'], false]);
  });
});
