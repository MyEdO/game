/**
 * Une réussite sans que le dé compte le dit au journal, à la fenêtre et à l'hôte texte ; un dé compté ou une réussite
 * achetée ne le dit pas. LDB 85 l.142 ; LDB 10 l.1020 ; CRB 021 l.514 ; LDB 17 l.68
 */
import { sourceDeLaGraine } from '../../src/noyau/rollSeam';
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../../src/hote/catalogue';
import { elementsDesZones, zonesDeLEtat } from '../../src/hote/ecran.testkit';
import { texteRedige } from '../../src/hote/journal.testkit';
import { fixtureText } from '../../src/i18n/fixtureText';
import { SANS_DEROUTE, ouvrirLeBanc, type Banc } from '../../src/noyau/banc.testkit';
import { applyEffects } from '../../src/noyau/effets/effets';
import { imposerLesD100 } from '../../src/noyau/battleRng.testkit';
import { startCascade } from '../../src/noyau/cascade';
import { spyApplier } from '../../src/noyau/cascade.testkit';
import { heroDuDuel, ouvrirLeCombat } from '../../src/noyau/combatDeTest.testkit';
import { spawnEnemy } from '../../src/noyau/monde/spawn';
import { avecLesTables } from '../../src/noyau/noyau.testkit';
import type { Jeu } from '../../src/noyau/etat';
import { deDeCombat, franchirLeRound, lancerLeRoundDu } from '../../src/noyau/ouvertureDuTour.testkit';
import type { BatchParticipant, CascadeStep } from '../../src/noyau/pendings/cascade';
import { chargerSurLeBanc, sauverLeBanc } from '../../src/noyau/persistance/save.testkit';
import { entreeDOppositionFigee } from '../../src/noyau/rollSeam';
import { tablesDuJeu } from '../../src/noyau/tablesDuJeu';
import { fermeturesDuFlux } from '../../src/noyau/verbesOuverts';
import { testScene } from '../../src/scenes/test-fixture';
import { jeterLAttaque } from '../../src/engine/combat';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { campDuJet } from '../../src/engine/journal';
import { castTestOf } from '../../src/engine/magic';
import { cibleDuTest, evaluateTest, forcedTR, jeterLeDe, jetPose } from '../../src/engine/tests';
import type { Combatant } from '../../src/engine/types';
import { tableTotale } from '../../src/lib/tableTotale';
import { projeter, rendreLaVue } from './vue';
import { corruptionDue } from '../../src/noyau/corruptionDue.testkit';

const COEURS = ['4e', '5e'] as const;
type Coeur = (typeof COEURS)[number];
const CATALOGUES = tableTotale(COEURS, (coeur) => composerLeJeu({ coeur, regles: SANS_DEROUTE }));
const D_OFFICE = "réussite d'office";

const RESISTANT = [{ talentId: 'resistance', spec: 'maladie', times: 1 }, { talentId: 'resistance', spec: 'corruption', times: 1 }];
const fiche = (id: string, over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, label: id, kind: 'heros', ...over });
const zombie = (coeur: Coeur): Combatant => ({ ...spawnEnemy({ ref: 'zombie' }, 'z', undefined, sourceDeLaGraine, {}, CATALOGUES[coeur]), kind: 'pnj' });

const rangee = (id: string, over: Partial<BatchParticipant> = {}): BatchParticipant =>
  ({ difficulty: 'intermediaire', teste: { characteristic: 'force-mentale' }, id, interactive: true, base: 50, target: 50, result: null, ...over });

/** Le banc au cœur `coeur`, ouvert sur une bande de Tests d'une rangée `rangees` par porteur. */
function ouvrirLaBande(coeur: Coeur, fiches: Combatant[], rangees: BatchParticipant[], over: Partial<CascadeStep> = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUES[coeur] });
  banc.setState({ battle: null, party: fiches });
  avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'bande-nue': spyApplier([], () => null) } });
  startCascade(banc.getState, banc.setState, {
    title: 'Bande', purpose: 'test',
    steps: [{ id: 'bande', kind: 'bande-nue', label: 'Bande', aggregate: 'none', participants: rangees, result: null,
      ...(rangees.length > 1 ? { groupOwner: true } : { actorId: rangees[0]?.id }), ...over } as CascadeStep],
  });
  return banc;
}

/** Le verdict de chaque jet tombé, à la fenêtre et à l'hôte texte. */
function lus(banc: Banc): { fenetre: (string | null | undefined)[]; texte: string } {
  const etat = banc.getState();
  return {
    fenetre: elementsDesZones(zonesDeLEtat(etat)).flatMap((e) => (e.type === 'jet' && e.resultat ? [e.verdict] : [])),
    texte: rendreLaVue(projeter(etat, 0, 0)).filter((l) => !l.includes('dernier refus')).join(' ').replace(/\s+/g, ' '),
  };
}
const compte = (texte: string): number => texte.split(D_OFFICE).length - 1;

describe('Un Fabriqué, 4e, dé 99', () => {
  it('la Bête des marais au début du Round : le journal dit « réussi (DR +1, d’office) »', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUES['4e'] });
    ouvrirLeCombat(banc, testScene(), [heroDuDuel()], 'enc-mutants');
    const b = banc.getState().battle!;
    const E = b.combatants.find((c) => c.kind === 'ennemi')!;
    const bete = spawnEnemy({ ref: 'bete-des-marais' }, E.id, { x: 18, y: 4 }, sourceDeLaGraine, {}, CATALOGUES['4e']);
    banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.id === E.id ? bete : c.kind === 'ennemi' ? { ...c, dead: true } : { ...c, pos: { x: 4, y: 14 } })) } });
    deDeCombat(99);
    franchirLeRound(banc, [E.id]);
    lancerLeRoundDu(banc);
    const journal = banc.getState().battle!.log.map((l) => texteRedige(l.entree));
    expect(journal.filter((l) => l.includes("d'office"))).toEqual([expect.stringContaining("réussi (DR +1, d'office)")]);
  });

  it('la fenêtre et l’hôte texte le disent de sa seule rangée, sauvegarde rechargée comprise', () => {
    const banc = ouvrirLaBande('4e', [fiche('h'), zombie('4e')], [rangee('h'), rangee('z')]);
    for (const id of ['h', 'z']) { imposerLesD100(id === 'h' ? 20 : 99); banc.getState().jetLancer('cascadeEnBande', id); }
    for (const recharge of [false, true]) {
      if (recharge) chargerSurLeBanc(banc, sauverLeBanc(banc));
      const { fenetre, texte } = lus(banc);
      expect(fenetre).toEqual(['réussite', D_OFFICE]);
      expect(compte(texte), texte).toBe(1);
      expect(texte).toContain('DR +1 ' + D_OFFICE);
    }
  });

  it('un Test opposé ne le dit que de son camp', () => {
    ouvrirLeBanc({ catalogue: CATALOGUES['4e'] }).setState({ battle: null, party: [zombie('4e')] });
    const teste = { characteristic: 'force-mentale' } as const;
    const defense = campDuJet(fixtureText('Zombie'), { teste, difficulte: 'intermediaire' }, jeterLeDe({ porteur: 'z', teste }, 99, cibleDuTest(0)));
    const texte = texteRedige(entreeDOppositionFigee({ aT: evaluateTest(20, cibleDuTest(50)), attackerName: fixtureText('Mage'), test: teste }, defense, 'attaquant'));
    expect(texte).toContain('DR +3');
    expect(texte).toContain("DR +1, d'office");
    expect(texte.split("d'office")).toHaveLength(2);
  });

  it('un Test combiné le dit de ses deux lectures', () => {
    const second = { label: 'Seconde', teste: { characteristic: 'intelligence' }, difficulty: 'intermediaire', base: 40, target: 40 } as NonNullable<BatchParticipant['second']>;
    const banc = ouvrirLaBande('4e', [zombie('4e')], [rangee('z', { second })]);
    imposerLesD100(99);
    banc.getState().jetLancer('cascadeEnBande', 'z');
    expect(lus(banc).fenetre).toEqual([D_OFFICE, D_OFFICE]);
  });
});

describe('Résistance (Menace) prise par un joueur ou par l’IA', () => {
  const teste = { characteristic: 'endurance' } as const;

  it('5e : la rangée du joueur et celle de l’IA disent la même chose', () => {
    const banc = ouvrirLaBande('5e', [fiche('h', { talents: RESISTANT }), fiche('p', { kind: 'pnj', talents: RESISTANT })],
      [rangee('h', { teste, menace: 'maladie' }), rangee('p', { teste, menace: 'maladie' })]);
    imposerLesD100(99);
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', 'h');
    banc.getState().jetLancer('cascadeEnBande', 'p');
    expect(lus(banc).fenetre).toEqual([D_OFFICE, D_OFFICE]);
    expect(compte(lus(banc).texte)).toBe(2);
  });

  it('une étape seule le dit aussi', () => {
    const banc = ouvrirLaBande('4e', [fiche('h', { talents: RESISTANT })], [], {
      participants: undefined, actorId: 'h', rollLabel: 'Endurance', label: fixtureText('Contagion'), teste, difficulty: 'intermediaire', base: 50, target: 50, menace: 'maladie',
    } as Partial<CascadeStep>);
    banc.getState().jetDeciderLIssue('cascade', 'reussite', 'bande');
    expect(lus(banc).fenetre).toEqual([D_OFFICE]);
  });

  it('une opposition à un Sort le dit aussi', () => {
    const h = fiche('h', { talents: [{ talentId: 'resistance', spec: 'magie', times: 1 }] });
    const e = fiche('e', { kind: 'ennemi' });
    const banc = ouvrirLeBanc({ catalogue: CATALOGUES['4e'] });
    banc.setState({
      party: [h], battle: { combatants: [h, e], order: ['h', 'e'], turn: 0, round: 1, log: [], over: null } as never,
      pendingCast: { casterId: 'e', targetId: 'h', spellId: 'fauche-demon', missile: false, result: { cast: true, roll: 30, target: 70, sl: 6, isCritical: false, isFumble: false } } as never,
      pendingCastOpposition: { participants: [{ id: 'h', interactive: true, result: null }], test: { characteristic: 'force-mentale' }, menace: 'magie' } as never,
    });
    banc.getState().jetDeciderLIssue('opposition', 'reussite', 'h');
    expect(banc.getState().pendingCastOpposition!.participants[0].result!.oppose).toMatchObject({ forcee: true, sansDe: true });
  });

  it('la Résistance prise contre la Corruption n’offre pas de choisir le dé ; la Résilience, si (LDB 17 l.68)', () => {
    const choisir = (geste: (jeu: Jeu) => void) => {
      const banc = ouvrirLeBanc({ catalogue: CATALOGUES['4e'] });
      banc.setState({ party: [fiche('h', { talents: RESISTANT, resilience: 1 })] });
      applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'moderee', nature: 'physique', heroId: 'h' }]);
      geste(banc.getState());
      expect(corruptionDue(banc.getState())!.success).toBe(true);
      return elementsDesZones(zonesDeLEtat(banc.getState())).some((e) => e.id.includes('jetImposerLeResultat'));
    };
    expect([choisir((jeu) => jeu.jetForcerLaReussite('cascadeEnBande', corruptionDue(jeu)!.heroId)), choisir((jeu) => jeu.jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(jeu)!.heroId))]).toEqual([true, false]);
  });

  it('une exposition à la Corruption le dit, et rien n’influe plus sur son issue décidée (LDB 10 l.1016-1020)', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUES['4e'] });
    banc.setState({ party: [fiche('h', { talents: RESISTANT, fortune: 1 })] });
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'moderee', nature: 'physique', heroId: 'h' }]);
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(banc.getState())!.heroId);
    expect(lus(banc).fenetre).toEqual([D_OFFICE]);
    const { ajouterUnDR, pactiser } = fermeturesDuFlux(banc.getState(), 'cascadeEnBande', 'h');
    expect([ajouterUnDR, pactiser]).toEqual(['jetImpose', 'jetImpose']);
    banc.getState().jetAjouterUnDR('cascadeEnBande', corruptionDue(banc.getState())!.heroId);
    expect([banc.getState().party[0].fortune, lus(banc).fenetre]).toEqual([1, [D_OFFICE]]);
  });
});

describe('Un jet forcé dont le dé compte, ou acheté, ne le dit pas', () => {
  it('la Résilience d’une rangée (LDB 17 l.68)', () => {
    const banc = ouvrirLaBande('4e', [fiche('h', { resilience: 1 })], [rangee('h')]);
    imposerLesD100(99);
    banc.getState().jetLancer('cascadeEnBande', 'h');
    banc.getState().jetForcerLaReussite('cascadeEnBande', 'h');
    expect(banc.getState().pendingCascade!.participants[0].participants![0]).toMatchObject({ forcee: true, result: { success: true, forcee: true } });
    expect(lus(banc).fenetre).toHaveLength(1);
    expect(compte(lus(banc).texte) + lus(banc).fenetre.filter((v) => v === D_OFFICE).length).toBe(0);
  });

  it('l’incantation que la Résilience a achetée, figée en face d’une rangée qui n’en garde pas le créneau', () => {
    const teste = { characteristic: 'force-mentale' } as const;
    const fige = castTestOf(jetPose(forcedTR({ porteur: 'm', teste }, 11, cibleDuTest(50), { impose: 4 })));
    expect(fige.forcee).toBe(true);
    const banc = ouvrirLaBande('4e', [fiche('h'), fiche('m')], [rangee('h')], { meta: { opposed: { aT: fige, attackerId: 'm', attackerName: fixtureText('Mage'), test: teste } } });
    imposerLesD100(20);
    banc.getState().jetLancer('cascadeEnBande', 'h');
    expect(lus(banc).fenetre).toHaveLength(2);
    expect(compte(lus(banc).texte) + lus(banc).fenetre.filter((v) => v === D_OFFICE).length).toBe(0);
  });

  it('l’attaque d’une cible sans défense, dont le dé donne le DR et la Localisation (LDB 16 l.113)', () => {
    const cat = CATALOGUES['4e'];
    const cible = fiche('c', { conditions: [{ id: 'inconscient', valeur: 1 }] as never });
    ouvrirLeBanc({ catalogue: cat }).setState({ battle: null, party: [fiche('a'), cible] });
    const teste = { skill: { id: 'corps-a-corps', spec: 'base' } } as const;
    const [bas, haut] = [12, 45].map((de) => jeterLAttaque({ porteur: 'a', teste }, de, cibleDuTest(50), 50, cible, 'melee', [], cat));
    expect([bas.forcee, bas.roll, haut.roll]).toEqual([true, 12, 45]);
    expect(bas.sl).toBeGreaterThan(haut.sl);
    expect(texteRedige({ sorte: 'jet', camp: campDuJet(fixtureText('A'), { teste, difficulte: 'intermediaire' }, bas), reussi: true })).not.toContain("d'office");
  });
});
