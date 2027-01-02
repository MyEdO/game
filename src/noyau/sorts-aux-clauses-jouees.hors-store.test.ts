/**
 * Les clauses que des Sorts posent sur ce que la cible porte, teste, charge ou subit, chacune jouée de l'incantation à son
 * lecteur. MyEdO/game#7528
 */
import { dureeEnMinutes } from './monde/zones.testkit';
import { describe, expect, it } from 'vitest';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { effectiveChar } from '../engine/characteristics';
import { severiteDuPorteur } from '../engine/critical';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { cibleDuTest, jeterLeDe, type JetDeTest } from '../engine/tests';
import { drDuPorteur, type JetDUneFiche } from '../engine/apportsDeLaFiche';
import { EMPTY_FLOW } from '../engine/flowCore';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { runFlow } from './effets/effets';
import { testFlow } from './monde/flow';
import { chancesDuJet } from './soldeDuJet';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { stacks } from '../engine/pionsDEtat';
import { combatTestPenalty, conditionGating, drDesEffets, testStatePenaltyParts } from '../engine/porteeDUnTest';
import { poserLEtat } from '../engine/poseDesEtats';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { effectiveMovement, encumbrancePenalties } from '../engine/encumbrance';
import { gestesDesEffets } from '../engine/gesteOffert';
import { sansVoix, sonParvient } from '../engine/voix';
import { sommeDesModificateursDR, type Combatant, type ItemInstance } from '../engine/types';
import { applyAttackResult } from './combat/toucheDuCoup';
import { castCommitZone } from './combat/lancement';
import { contexteDeQuiSOppose } from '../engine/decisionDuTest';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { lancerLeGesteOffert } from './consumableFlow';
import { actionDePlusOfferte } from './endTurnGuard';
import { alliesAPorteeDeVoix } from './monde/commandTeam';
import { auCombat, CAT, dits, incanter, MORT_VIVANT, repondre, sort, valider } from './optionsDeSurincantation.testkit';
import { mettreLeMJ, type Banc } from './banc.testkit';
import { cat, loin, lu, mage, ouvrir, pion } from './sortsJoues.testkit';
import { PASSE } from './laissezPasser.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { COND } from '../engine/etatsNommes';

const objet = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id, ...plus });
const cles = (banc: Banc) => { const c = banc.getState().pendingCascade; return c?.participants[c.cursor]?.options?.map((o) => o.key) ?? []; };
const uids = (c: Combatant) => (c.items ?? []).map((i) => i.uid);
/** Les ops de nom `op` écrites où que ce soit sous `x`. */
const opsEcrites = (x: unknown, op: string): unknown[] => {
  if (!x || typeof x !== 'object') return [];
  return [...((x as { op?: string }).op === op ? [x] : []), ...Object.values(x).flatMap((v) => opsEcrites(v, op))];
};
/** Incante `id` sur `cible`, l'`effet` de sa fenêtre retenu. */
function choisir(combat: ReturnType<typeof auCombat>, id: string, cible: string, effet?: string) {
  const { banc } = combat;
  incanter(combat, id, cible, effet);
  if (incantationEnCours(banc.getState())?.zone) castCommitZone(banc.getState, banc.setState, { x: 3, y: 4 });
  valider(banc);
  return combat;
}
/** Incante `id` sur `cible` et répond à ses choix. */
function lancer(combat: ReturnType<typeof auCombat>, id: string, cible: string, ...reponses: string[]) {
  incanter(combat, id, cible);
  valider(combat.banc);
  repondre(combat.banc, ...reponses);
  return combat;
}
const jet = <T extends JetDeTest['teste']>(porteur: string, teste: T, plus: Partial<JetDeTest> = {}): JetDeTest & { readonly teste: T } => ({ ...plus, porteur, teste });
/** La cible à 50 de `c`, sous ce que ses effets donnent au Test `j`, comme la compose la ligne du jet. */
const cibleDe = (c: Combatant, { teste, attaque, ...q }: JetDUneFiche) => {
  const ctx = { ...q, skill: teste.skill, attaque: attaque?.mode };
  return cibleDuTest(50, 'intermediaire', combatTestPenalty(c, ctx, CAT), undefined, sommeDesModificateursDR(drDesEffets(c, ctx, CAT)));
};
/** Le DR et le dé du Test `j` de `c`, le dé à 35. */
const tester = (c: Combatant, j: JetDUneFiche & JetDeTest) => { const r = jeterLeDe(j, 35, cibleDe(c, j)); return [r.sl, r.roll]; };
/** Pose `op` sur `c`, comme un Sort de cinq Rounds nommé `label`. */
const poser = (c: Combatant, op: object, label = 'fixture'): void => {
  applyOps(c, [op as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: CAT, label, source: { kind: 'sort', id: 'alerte' }, sourceSpellId: `alerte-${label}`, defaultDurationRounds: 5 } as never);
};
/** Les effets de `c` qui n'attendent que le prochain Test. */
const prochains = (c: Combatant): number => (c.activeEffects ?? []).filter((e) => e.passive?.some((p) => 'usage' in p && p.usage === 'prochain')).length;
const LANGUE = { skill: { id: 'langue', spec: 'magick' } };

/** Le Round suivant s'ouvre, les Tours de tous passés. */
const roundSuivant = ({ banc }: ReturnType<typeof auCombat>) => {
  const depart = banc.getState().battle!.round;
  for (let i = 0; i < 12 && banc.getState().battle!.round === depart; i++) { banc.getState().terminerLeTour(); draineEtapes(banc.getState); }
  lancerLeRoundDu(banc);
  draineEtapes(banc.getState);
  expect(banc.getState().battle!.round).toBe(depart + 1);
};

describe('Poids des années (VDM 57 l.211-214)', () => {
  const cible = (plus: Partial<Combatant> = {}) => auCombat({ id: 'c', x: 3, camp: 'groupe', plus: { items: [
    objet('veste-de-cuir'), objet('dague', { qualities: [{ id: 'solide' }, { id: 'raffine' }] }), objet('epee', { qualities: [{ id: 'magique' }] }), objet('hallebarde', { enc: 9 })], ...plus } });

  it('effrite un objet sans magie, d’Encombrement 2 au plus', () => {
    const c = cible();
    incanter(c, 'poids-des-annees', 'c');
    valider(c.banc);
    expect(cles(c.banc)).toEqual(['objet/veste-de-cuir', 'solide/dague', 'creature', 'aucun']);
    repondre(c.banc, 'objet/veste-de-cuir');
    expect(uids(c.qui('c'))).toEqual(['dague', 'epee', 'hallebarde']);
  });

  it('un point d’Encombrement de plus tous les 2 DR', () => {
    const offre = (dr: number) => {
      const combat = auCombat({ id: 'c', x: 3, camp: 'groupe', plus: { items: [objet('veste-de-cuir', { enc: 4 })] } });
      incanter(combat, 'poids-des-annees', 'c');
      combat.banc.getState().jetRegler('cascade', 'surincantationOption', dr, idDeLIncantation(combat.banc.getState()));
      valider(combat.banc);
      return cles(combat.banc);
    };
    expect([offre(0), offre(4)]).toEqual([['creature', 'aucun'], ['objet/veste-de-cuir', 'creature', 'aucun']]);
  });

  it('un objet Solide reste, sans aucun Atout', () => {
    const { qui } = lancer(cible(), 'poids-des-annees', 'c', 'solide/dague');
    const dague = qui('c').items!.find((i) => i.uid === 'dague')!;
    expect(dague.enchants).toEqual([expect.objectContaining({ removeType: 'atout' })]);
    expect(qui('c').activeEffects?.find((e) => e.enchantRef)?.duration).toEqual({ scale: 'permanent' });
  });

  it('épargne les créatures végétales', () => {
    /** Les Caractéristiques perdues par la créature du groupe `groupe`, vieillie, son Calme raté. */
    const vieillie = (groupe: string) => {
      const combat = auCombat({ id: 'c', x: 3, plus: { groups: [groupe] } });
      const total = () => effectiveChar(combat.qui('c'), 'force', CAT) + effectiveChar(combat.qui('c'), 'endurance', CAT);
      const avant = total();
      incanter(combat, 'poids-des-annees', 'c');
      valider(combat.banc);
      lesDesA(99, 99, () => draineCascade(combat.banc.getState, 20, undefined, (e) => (e.options?.some((o) => o.key === 'creature') ? 'creature' : undefined)));
      return avant - total() > 0;
    };
    expect(['humain', 'demon', 'mort-vivant', 'farfadets-dryades-lemures-et-hommes-arbres'].map(vieillie)).toEqual([true, false, false, false]);
  });
});

describe('Malédiction de douleur paralysante (LDB 49)', () => {
  const armes = () => ({ items: [objet('epee'), objet('bouclier')], loadouts: [{ id: 's', main: 'epee', secondaire: 'bouclier' }], activeLoadoutId: 's' }) as Partial<Combatant>;
  const sur = (o: string) => {
    const combat = auCombat({ id: 'c', x: 3, plus: armes() });
    recomputeLoadout(combat.qui('c'), CAT);
    return lancer(combat, 'malediction-de-douleur-paralysante', 'c', o).qui('c');
  };
  const seq = (c: Combatant) => (c.traumas ?? []).map((t) => [t.traumaId, t.location]);

  it('prive du bras ou de la jambe désignés le temps du Sort', () => {
    expect(seq(sur('bras-gauche'))).toEqual([['main-bras-ampute', 'brasG']]);
    expect(seq(sur('bras-droit'))).toEqual([['main-bras-ampute', 'brasD']]);
    expect(seq(sur('jambe-gauche'))).toEqual([['membre-inferieur-ampute', 'jambeG']]);
    const droite = sur('jambe-droite');
    expect(seq(droite)).toEqual([['membre-inferieur-ampute', 'jambeD']]);
    expect(droite.activeEffects?.find((e) => e.sequelles)?.duration).toMatchObject({ scale: 'rounds' });
  });

  describe('à la jambe, sur qui court', () => {
    /** `c`, au Bonus d'Endurance 0, court à son Tour, `avant` joué, puis le Sort lui prend une jambe. */
    const fauchee = (court: boolean, avant: (combat: ReturnType<typeof auCombat>) => void = () => {}) => {
      const combat = auCombat({ id: 'c', x: 3, camp: 'groupe', plus: { movement: 4, characteristics: { agilite: 90, endurance: 5 } as Combatant['characteristics'] } }, { id: 'adversaire', x: 14 });
      const { banc, qui } = combat;
      const order = ['c', 'l'];
      if (court) {
        banc.setState({ battle: { ...banc.getState().battle!, order, baseOrder: order, turn: 0 } });
        banc.getState().ouvrirLaCourse({ x: 9, y: 4 });
        draineEtapes(banc.getState, 1);
        expect(qui('c').pos!.x).toBeGreaterThan(3);
        qui('c').pos = { x: 3, y: 4 };
        banc.getState().terminerLeTour();
        draineEtapes(banc.getState, 1);
      }
      avant(combat);
      lancer(combat, 'malediction-de-douleur-paralysante', 'c', 'jambe-gauche');
      draineEtapes(banc.getState, 1);
      return qui('c');
    };
    const issue = (c: Combatant) => [stacks(c, COND.aTerre), c.wounds.max - c.wounds.current > 0];

    it('elle tombe, et sa chute la blesse (LDB 49 l.45 ; LDB 15 l.80)', () => { expect(issue(fauchee(true))).toEqual([1, true]); });
    it('qui n’a pas couru ne tombe pas', () => { expect(issue(fauchee(false))).toEqual([0, false]); });
    it('déjà à terre, elle ne retombe pas', () => { expect(issue(fauchee(true, ({ qui }) => { poserLEtat(qui('c'), COND.aTerre, 1, CAT); }))).toEqual([1, false]); });
    it('la course finit quand s’ouvre son Tour suivant', () => {
      expect(issue(fauchee(true, (combat) => {
        const { banc, qui } = combat;
        roundSuivant(combat);
        expect(qui('c').aCouru).toBeFalsy();
        for (let i = 0; i < 4 && banc.getState().battle!.order[banc.getState().battle!.turn] !== 'l'; i++) { banc.getState().terminerLeTour(); draineEtapes(banc.getState); }
      }))).toEqual([0, false]);
    });
  });

  it('le bras désigné lâche ce qu’il tenait, l’autre le garde', () => {
    const tenus = (c: Combatant) => (c.weapons ?? []).map((w) => w.uid);
    expect(tenus(sur('bras-gauche')).some((u) => u?.includes('epee'))).toBe(true);
    expect(tenus(sur('bras-droit')).some((u) => u?.includes('epee'))).toBe(false);
  });
});

describe('Les rangées « inutilisable » des Blessures critiques (LDB 18 l.110-140 ; AA 46 l.45-106)', () => {
  const entrees = CAT['criticals.json'].flatMap((t) => t.entries);
  const partie = (id: string) => {
    const e = entrees.find((x) => x.id === id)!;
    const op = [...(e.ops ?? []), ...(e.escalation?.medicalAidGate?.disable ?? [])].find((o) => o.op === 'maxWeaponHands');
    return op?.op === 'maxWeaponHands' ? op.membreInutilisable : undefined;
  };
  it.each([['choc-violent-au-bras', 'main'], ['clef-de-bras', 'bras'], ['clavicule-tordue', 'bras'], ['epaule-luxee', 'bras'], ['aa-bras-11', 'main'], ['aa-bras-51', 'bras'], ['aa-corps-41', 'bras'], ['aa-bras-96', 'bras']])(
    '%s prive de %s', (id, membre) => { expect(partie(id)).toBe(membre); });

  it('aa-jambe-81 perd la jambe, comme `tendon-rompu`', () => {
    for (const id of ['tendon-rompu', 'aa-jambe-81']) expect(entrees.find((e) => e.id === id)!.traumas, id).toContain('membre-inferieur-ampute');
  });
});

describe('Les ajouts au prochain Test (VDM 33 l.203, l.254 ; VDM 40-45)', () => {
  it('Méthode essai-erreur : +2 DR au prochain Test de la Compétence, une fois', () => {
    const { qui } = choisir(auCombat({ id: 'c', x: 3, camp: 'groupe' }), 'methode-essai-erreur', 'c', 'competence/perception');
    const perception = jet('c', { skill: { id: 'perception' } });
    expect(tester(qui('c'), jet('c', { skill: { id: 'esquive' } }))).toEqual([2, 35]);
    expect(tester(qui('c'), perception)).toEqual([4, 35]);
    expect(tester(qui('c'), perception)).toEqual([2, 35]);
  });

  it('Réfraction prismatique : le Sort échu, +1 DR à la prochaine Incantation du vent choisi, une fois (VDM 28-33)', () => {
    /** Les DR de trois Incantations de suite, le Round d'après, la Réfraction lancée ou non. */
    const trois = (refractee: boolean): number[] => {
      const combat = auCombat({ id: 'c', x: 3 }, { id: 'loin', x: 12 });
      const { banc } = combat;
      if (refractee) { incanter(combat, 'refraction-prismatique-de-habermas'); valider(banc); }
      franchirLeRound(banc, banc.getState().battle!.order);
      if (refractee) repondre(banc, 'couleur/feu');
      lancerLeRoundDu(banc);
      return ['poids-des-annees', 'sang-bouillant', 'cuisson-instantanee'].map((id) => {
        donnerUnTourNeuf(banc, 'l');
        combat.qui('l').focus = { spell: id, dr: sort(id).cn } as Combatant['focus'];
        banc.getState().incanterLeSort('l', id);
        if (!incantationEnCours(banc.getState())) cliquerSurLeCombattant(banc.getState, 'c', { confirm: true });
        lesDesA(5, 13, () => jeterLIncantation(banc.getState()));
        const { sl } = incantationEnCours(banc.getState())!.result!;
        valider(banc);
        draineCascade(banc.getState, 40);
        return sl;
      });
    };
    const temoin = trois(false);
    expect(trois(true).map((dr, i) => dr - temoin[i])).toEqual([0, 1, 0]);
  });

  it('l’ajout d’un Domaine ne vaut qu’à une Incantation de ce Domaine', () => {
    const { qui } = auCombat({ id: 'c', x: 3 });
    poser(qui('l'), { op: 'testMod', amount: 1, unite: 'dr', contexte: 'incantation', domains: ['feu'], usage: 'prochain' });
    expect(tester(qui('l'), jet('l', LANGUE, { contexte: 'incantation', domaine: 'mort' }))).toEqual([2, 35]);
    expect(tester(qui('l'), jet('l', LANGUE))).toEqual([2, 35]);
    expect(tester(qui('l'), jet('l', LANGUE, { contexte: 'incantation', domaine: 'feu' }))).toEqual([3, 35]);
    expect(tester(qui('l'), jet('l', LANGUE, { contexte: 'incantation', domaine: 'feu' }))).toEqual([2, 35]);
  });

  describe.each(['4e', '5e'] as const)('l’Incantation refaite garde les DR de celle qu’elle remplace, au cœur %s', (coeur) => {
    /** Les DR de l'Incantation au dé `de`, `refaite` ensuite, puis ceux du Sort d'après, le lanceur sous un ajout ou non. */
    const incantations = (ajout: boolean, de: number, refaite: (b: Banc) => void): number[] => {
      const lanceur = mage({
        fortune: 5, resilience: 5, characteristics: { 'force-mentale': 40, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 } as never,
        skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 45 }], spells: ['carreau'], weapons: [armeDeTest('dague')],
      });
      const b = ouvrir(coeur, [lanceur, pion('c', 'ennemis', 6, { weapons: [armeDeTest('dague')] }), loin()]);
      const jeter = (d: number) => {
        donnerUnTourNeuf(b, 'mage');
        lu(b, 'mage').focus = { spell: 'carreau', dr: 9 } as Combatant['focus'];
        b.getState().incanterLeSort('mage', 'carreau');
        if (!incantationEnCours(b.getState())) cliquerSurLeCombattant(b.getState, 'c', { confirm: true });
        lesDesA(5, d, () => jeterLIncantation(b.getState()));
      };
      const dr = () => incantationEnCours(b.getState())!.result!.sl;
      if (de === 91) applyOps(lu(b, 'mage'), [{ op: 'grantReverseToken' }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat(b), label: 'Jeton' });
      if (ajout) poser(lu(b, 'mage'), { op: 'testMod', amount: 1, unite: 'dr', contexte: 'incantation', usage: 'prochain' });
      jeter(de);
      const premier = dr();
      refaite(b);
      const second = dr();
      valider(b);
      jeter(13);
      return [premier, second, dr()];
    };
    const refaites: [string, number, (b: Banc) => void][] = [
      ['relance', 97, (b) => lesDesA(5, 13, () => b.getState().jetRelancer('cascade', idDeLIncantation(b.getState())))],
      ['dé fixé', 97, (b) => b.getState().jetImposerLeResultat('cascade', 13, idDeLIncantation(b.getState()))],
    ];
    const refaitesAu4e: typeof refaites = [
      ['dé choisi', 97, (b) => { b.getState().jetForcerLaReussite('cascade', idDeLIncantation(b.getState())); b.getState().jetImposerLeResultat('cascade', 13, idDeLIncantation(b.getState())); }],
      ['réussite forcée', 97, (b) => b.getState().jetForcerLaReussite('cascade', idDeLIncantation(b.getState()))],
      ['inversion', 91, (b) => b.getState().jetInverser('cascade', idDeLIncantation(b.getState()))],
    ];
    it.each([...refaites, ...(coeur === '4e' ? refaitesAu4e : [])])('%s : l’ajout d’un seul usage compte une fois, et plus au Sort suivant (LDB 12 l.40, l.42 ; LDB 17 l.68)', (_, de, refaite) => {
      const [temoin, aide] = [false, true].map((ajout) => incantations(ajout, de, refaite));
      expect(temoin[1], 'prémisse : le raté s’est refait').toBeGreaterThan(temoin[0]);
      expect(aide.map((x, i) => x - temoin[i])).toEqual([1, 1, 0]);
    });
  });

  it('Prémonition : ± 10 au prochain Test choisi, un seul effet à la fois', () => {
    const combat = lancer(auCombat({ id: 'c', x: 3 }), 'premonition', 'l', 'lancer-moins/esquive');
    expect(tester(combat.qui('l'), jet('l', { skill: { id: 'esquive' } }))).toEqual([3, 35]);
    expect(tester(combat.qui('l'), jet('l', { skill: { id: 'esquive' } }))).toEqual([2, 35]);
    const plus = lancer(auCombat({ id: 'c', x: 3 }), 'premonition', 'l', 'lancer-plus/calme');
    const calme = jet('l', { skill: { id: 'calme' } });
    expect(chancesDuJet(plus.banc.getState(), calme, cibleDe(plus.qui('l'), calme))).toBe(0.4);
    expect(tester(plus.qui('l'), jet('l', { skill: { id: 'calme' } }))).toEqual([1, 35]);
    expect([combat, plus].map(({ qui }) => prochains(qui('l')))).toEqual([0, 0]);
    poser(plus.qui('l'), { op: 'testMod', amount: 10, skills: [{ id: 'calme' }], usage: 'prochain' }, 'premier');
    poser(plus.qui('l'), { op: 'testMod', amount: -10, skills: [{ id: 'esquive' }], usage: 'prochain' }, 'second');
    expect(prochains(plus.qui('l'))).toBe(1);
  });
});

describe('Ce que prend le prochain Test', () => {
  const ajout = (amount: number, plus: object = {}, id = 'esquive') => ({ op: 'testMod', amount, skills: [{ id }], usage: 'prochain', ...plus });
  const esquive = jet('l', { skill: { id: 'esquive' } });

  it('l’Avantage consommé et l’effet gardé sont les bons', () => {
    const { qui } = auCombat({ id: 'c', x: 3 });
    poser(qui('l'), { op: 'grantReverseToken', skill: { id: 'esquive' }, sens: 'avantage' }, 'avantage');
    poser(qui('l'), ajout(2, { unite: 'dr' }, 'perception'), 'perception');
    expect(jeterLeDe(esquive, 53, cibleDuTest(50, 'intermediaire')).roll).toBe(35);
    expect(qui('l').activeEffects!.map((e) => e.label)).toEqual(['perception']);
  });

  it('les chances annoncées comptent le prochain ajout, que lire ne prend pas', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3 });
    poser(qui('l'), ajout(10));
    const cible = cibleDe(qui('l'), esquive);
    expect([chancesDuJet(banc.getState(), esquive, cible), chancesDuJet(banc.getState(), esquive, cible), prochains(qui('l'))]).toEqual([0.6, 0.6, 1]);
  });

  it('un Test forcé sans dé prend l’effet, une fois ; forcé après son dé, il n’en prend pas d’autre', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3 });
    Object.assign(qui('l'), { resilience: 5, resolve: 5 });
    const forcer = (lanceAvant: boolean) => {
      qui('l').activeEffects = [];
      poser(qui('l'), ajout(2, { unite: 'dr' }, 'calme'));
      runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'calme' }, difficulty: 'intermediaire', noSupport: true }, EMPTY_FLOW, EMPTY_FLOW), undefined);
      if (lanceAvant) {
        imposerLesD100(99);
        banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
        poser(qui('l'), ajout(2, { unite: 'dr' }, 'calme'), 'suivant');
      }
      banc.getState().jetForcerLaReussite('cascade', idDuTest(banc.getState()));
      const t = testOuvert(banc.getState())!;
      banc.getState().jetValider('cascade');
      return [t.success, qui('l').activeEffects!.map((e) => e.label)];
    };
    expect([forcer(false), forcer(true)]).toEqual([[true, []], [true, ['suivant']]]);
  });
});

describe('La condition d’un Sort lit sa cible, jusque dans ce qu’elle fait au lanceur', () => {
  /** Le lanceur, dans l'état `lanceur`, incante `id` sur `c`, dans l'état `cible` ; rend les deux et le journal. */
  const surCible = (id: string, cible: Partial<Combatant>, lanceur: Partial<Combatant> = {}) => {
    const combat = auCombat({ id: 'c', x: 3, plus: cible });
    Object.assign(combat.qui('l'), lanceur);
    incanter(combat, id, 'c');
    valider(combat.banc);
    return { l: combat.qui('l'), c: combat.qui('c'), dit: dits(combat.banc) };
  };
  const CRIMINEL = { groups: ['criminel'] } as Partial<Combatant>;

  it('Jugement du Roi de la neige : le lanceur subit à la place d’une cible vaillante, si blessé soit-il (LDB 43 l.244)', () => {
    const affaibli = { wounds: blessuresDeBase(40, 15) };
    const pertes = ({ l, c }: ReturnType<typeof surCible>, avant: number) => [avant - l.wounds.current > 0, 60 - c.wounds.current > 0];
    expect(pertes(surCible('jugement-du-roi-de-la-neige', {}, affaibli), 15)).toEqual([true, false]);
    expect(pertes(surCible('jugement-du-roi-de-la-neige', CRIMINEL), 40)).toEqual([false, true]);
  });

  it('Entraves à la vérité : le Péché ne vient que d’une fausse accusation (LDB 43 l.273)', () => {
    const peche = (cible: Partial<Combatant>, lanceur: Partial<Combatant> = {}) => surCible('entraves-a-la-verite', cible, lanceur).l.sinPoints ?? 0;
    expect([peche(CRIMINEL), peche({}), peche({}, CRIMINEL)]).toEqual([0, 1, 1]);
  });

  it('Destruction de Démon Mineur : la Caractéristique s’offre au lanceur contre un Démon seul (LDB 50 l.21)', () => {
    const offre = (cible: Partial<Combatant>) => {
      const combat = auCombat({ id: 'c', x: 3, plus: cible });
      incanter(combat, 'destruction-de-demon-mineur', 'c');
      valider(combat.banc);
      return cles(combat.banc).includes('agilite');
    };
    const demon = { traits: [{ id: 'demoniaque' }], characteristics: { 'force-mentale': 20 } } as unknown as Partial<Combatant>;
    expect([offre(demon), offre({})]).toEqual([true, false]);
  });
});

describe('Les contextes de Test nommés', () => {
  it('Intention inspirée : +2 DR pour résister au Charme et à l’Intimidation (VDM 22-27)', () => {
    const c = choisir(auCombat({ id: 'c', x: 3, camp: 'groupe' }), 'intention-inspiree', 'c').qui('c');
    const dr = (competence: string) => drDesEffets(c, contexteDeQuiSOppose({ skill: { id: competence } } as never, CAT), CAT).map((l) => l.dr);
    expect([dr('charme'), dr('intimidation'), dr('commandement')]).toEqual([[2], [2], []]);
  });

  it('Traversée rapide : +10 pour éviter Empêtré, porté par les Tests dont l’échec le pose (VDM 69 l.237)', () => {
    const { qui } = choisir(auCombat({ id: 'c', x: 3 }), 'traversee-rapide', 'l');
    const lignes = (contexte?: 'empetre') => testStatePenaltyParts(qui('l'), { id: 'esquive' }, contexte ? { contexte } : {}, CAT).reduce((n, l) => n + l.value, 0);
    expect([lignes(), lignes('empetre')]).toEqual([0, 10]);
  });
});

describe('Ce que la cible subit ou charge', () => {
  it('Amarante : 10 de moins au jet des Tableaux des Critiques d’un Coup Critique, et de lui seul (VDM 57 l.17)', () => {
    const c = choisir(auCombat({ id: 'c', x: 3 }), 'amarante', 'l').qui('l');
    for (const jeu of ['ldb', 'aa'] as const) expect((['coup-critique', 'depassement', 'imposee'] as const).map((origine) => severiteDuPorteur(jeu, c, 0, CAT, origine))).toEqual([-10, 0, 0]);
  });

  it('Plume de plomb : deux paliers de Surcharge de plus, ou aucun (LDB 48)', () => {
    const lourd = { characteristics: { force: 20, endurance: 20 }, items: [objet('hallebarde', { enc: 9 })] } as unknown as Partial<Combatant>;
    const sous = (o: string, plus: Partial<Combatant>) => encumbrancePenalties(choisir(auCombat({ id: 'c', x: 3, plus }), 'plume-de-plomb', 'c', o).qui('c'), CAT).tier;
    expect(sous('surcharger', { items: [] })).toBe(2);
    expect(sous('alleger', lourd)).toBe(0);
  });

  it('L’appel de Vanhel : une Action ou un Mouvement de plus aux seuls Morts-vivants, à leur prochain Tour (LDB 50 l.81)', () => {
    const offre = (o: string, plus?: Partial<Combatant>) => {
      const { banc, qui } = choisir(auCombat({ id: 'c', x: 3, plus }), 'l-appel-de-vanhel', 'c', o);
      const c = qui('c');
      return [actionDePlusOfferte({ ...c } as Combatant, { ...banc.getState().battle!, acted: true } as never, CAT), (c.activeEffects ?? []).flatMap((e) => e.passive ?? []).map((p) => p.op)];
    };
    expect(offre('action', MORT_VIVANT)).toEqual([true, ['actionSupplementaire']]);
    expect(offre('mouvement', MORT_VIVANT)[1]).toEqual(['moveScale']);
    expect(offre('action')[1]).toEqual([]);
  });
});

describe('Les clauses sous un choix', () => {
  const etats = (c: Combatant) => (c.conditions ?? []).map((e) => e.id);

  it('Charme changeant, l’air mort : ni pas, ni Action, ni parole, les sens intacts (VDM 51 l.48)', () => {
    const combat = lancer(auCombat({ id: 'c', x: 3, camp: 'groupe' }), 'charme-changeant', 'c', 'mort');
    const c = combat.qui('c');
    expect([effectiveMovement(c, CAT), !!sansVoix(c, CAT), !!conditionGating(c, CAT).noAction, etats(c)]).toEqual([0, true, true, []]);
  });

  /** Chut ! sur `c`, un allié contigu et un tiers à l'écart. */
  const chut = (forme: string) => {
    const combat = auCombat({ id: 'c', x: 3, camp: 'groupe' }, { id: 'loin', x: 8, camp: 'groupe' });
    combat.qui('l').characteristics['force-mentale'] = 40;
    return choisir(combat, 'chut', 'c', forme);
  };
  const deplacer = ({ banc, qui }: ReturnType<typeof auCombat>, id: string, x: number) => { qui(id).pos = { x, y: 4 }; banc.setState({ battle: { ...banc.getState().battle! } }); };

  it('Chut !, aucun son à l’intérieur : muet qui est dans l’aura, tant qu’il y est ; elle suit la cible (VDM 51 l.61-65)', () => {
    const combat = chut('interieur');
    const muets = () => ['l', 'c', 'loin'].filter((id) => sansVoix(combat.qui(id), CAT) !== null);
    expect(muets()).toEqual(['l', 'c']);
    deplacer(combat, 'c', 7);
    expect(muets()).toEqual(['c', 'loin']);
  });

  it('Chut ! : ce qu’un son traverse selon la forme retenue (VDM 51 l.63-65)', () => {
    const sons = (forme: string) => { const { qui } = chut(forme); return (['c>loin', 'loin>c', 'c>l'] as const).filter((p) => { const [de, vers] = p.split('>'); return sonParvient(qui(de), qui(vers)); }); };
    expect([sons('sortie'), sons('entree'), sons('interieur')]).toEqual([['loin>c', 'c>l'], ['c>loin', 'c>l'], ['loin>c']]);
  });

  it('Chut ! : un ordre ne s’entend pas au travers', () => {
    const ordres = (forme: string) => { const { banc, qui } = chut(forme); return alliesAPorteeDeVoix(banc.getState().scene, qui('c'), banc.getState().battle!.combatants).map((x) => x.id); };
    expect([ordres('sortie'), ordres('entree'), ordres('interieur')]).toEqual([['l'], ['l', 'loin'], []]);
  });

  it('Chut ! : un coup de feu n’effraie pas au travers la bête Nerveuse (LDB 85 l.249)', () => {
    const brises = (forme: string) => {
      const { banc, qui } = chut(forme);
      qui('loin').traits = [{ id: 'nerveux' }];
      applyAttackResult(banc.getState, banc.setState, qui('c'), qui('l'), armeDeTest('pistolet'), { hit: false, attackerRoll: 72, netSL: -3, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST }, { suite: { passe: PASSE } });
      draineEtapes(banc.getState);
      return stacks(qui('loin'), COND.brise);
    };
    expect([brises('sortie'), brises('entree'), brises('interieur')]).toEqual([0, 3, 0]);
  });

  it('Chut ! ne prend pas sur qui ne le souhaite pas (VDM 51 l.61)', () => {
    const { qui } = choisir(auCombat({ id: 'c', x: 3 }), 'chut', 'c', 'interieur');
    expect(sansVoix(qui('c'), CAT)).toBeNull();
  });

  const vetu = (...pieces: string[]) => {
    const combat = auCombat({ id: 'c', x: 3, plus: { items: pieces.map((id) => objet(id, { equipped: true })) } });
    recomputeLoadout(combat.qui('c'), CAT);
    return combat;
  };
  const cuirasse = () => vetu('cotte-de-mailles', 'chausses-de-mailles');
  const armure = (c: Combatant) => Object.values(c.armour).reduce((n, v) => n + v, 0);

  it('Inscription, le jet d’acide : le Point d’Armure tombe au bout de 10 Rounds (VDM 33 l.165)', () => {
    const combat = cuirasse();
    const neuve = armure(combat.qui('c'));
    choisir(combat, 'inscription', 'c');
    expect(combat.qui('c').wounds.current).toBeLessThan(60);
    for (let n = 0; n < 9; n++) roundSuivant(combat);
    expect(armure(combat.qui('c'))).toBe(neuve);
    roundSuivant(combat);
    expect(armure(combat.qui('c'))).toBe(neuve - 1);
    expect(gestesDesEffets(combat.qui('c'))).toEqual([]);
  });

  it.each([['nu', []], ['de cuir', ['plastron-de-cuir']]])('Inscription ne fait rien à l’adversaire %s, sans armure en métal (VDM 33 l.165)', (_, pieces) => {
    const { qui } = choisir(vetu(...pieces), 'inscription', 'c');
    const c = qui('c');
    expect([c.wounds.current, c.activeEffects ?? []]).toEqual([c.wounds.max, []]);
  });

  it('l’ennemi que l’IA joue enlève l’acide quand rien ne le presse', () => {
    const { banc, qui } = choisir(cuirasse(), 'inscription', 'c');
    mettreLeMJ(banc, false);
    qui('c').movement = 0;
    for (const id of ['c', 'l']) qui(id).weapons = [];
    qui('l').pos = { x: 12, y: 4 };
    qui('c').skills = [{ id: 'athletisme', characteristic: 'agilite', advances: 90 }];
    jouerLeTourDeLIA(banc, 'l', 'c');
    draineEtapes(banc.getState, 1);
    expect(gestesDesEffets(qui('c'))).toEqual([]);
  });

  /** Silence autour du lanceur, au Bonus de Force Mentale 6 : `c` à côté de lui, `loin` dehors. */
  const silence = () => {
    const combat = auCombat({ id: 'c', x: 3, camp: 'groupe' }, { id: 'loin', x: 9 });
    combat.qui('l').characteristics['force-mentale'] = 60;
    return choisir(combat, 'silence', 'l');
  };

  it('Silence : aucun son ne naît dans la zone ni n’y entre, et l’Incantation y perd 3 DR (VDM 11 l.86)', () => {
    const { qui } = silence();
    const sons = (['c>l', 'c>loin', 'loin>c'] as const).filter((p) => { const [de, vers] = p.split('>'); return sonParvient(qui(de), qui(vers)); });
    expect(sons).toEqual([]);
    expect(sansVoix(qui('c'), CAT)).toBeNull();
    const magie = (id: string) => [...drDesEffets(qui(id), { skill: { id: 'langue' }, contexte: 'incantation' }, CAT), ...drDuPorteur(qui(id), { teste: LANGUE, contexte: 'incantation' }, false, {}, CAT).toute].map((l) => [l.dr, l.ref?.id]);
    expect([magie('l'), magie('c'), magie('loin')]).toEqual([[[-3, 'silence']], [[-3, 'silence']], []]);
  });

  it('Silence reste où il est posé, tout le temps du Sort (VDM 11 l.84)', () => {
    const combat = silence();
    const { banc, qui } = combat;
    const [zone] = banc.getState().battle!.zones!;
    expect(dureeEnMinutes(zone, banc.getState().gameTime)).toBe(6);
    deplacer(combat, 'c', 9);
    deplacer(combat, 'loin', 2);
    expect([sonParvient(qui('c'), qui('c')), sonParvient(qui('loin'), qui('l'))]).toEqual([true, false]);
    for (let n = 0; n < 3; n++) roundSuivant(combat);
    expect(banc.getState().battle!.zones).toHaveLength(1);
  });

  it.each<[string, string, Combatant['camp']]>([['lui-même', 'l', 'ennemis'], ['un allié', 'c', 'groupe']])('Inscription gravée sur ce que porte %s n’inflige rien (VDM 33 l.163)', (_, cible, kind) => {
    const combat = choisir(auCombat({ id: 'c', x: 3, camp: kind }), 'inscription', cible);
    const c = combat.qui(cible);
    expect([c.wounds.current, c.activeEffects ?? []]).toEqual([c.wounds.max, []]);
  });

  it('Inscription : l’acide enlevé à temps ne ronge rien', () => {
    const combat = choisir(cuirasse(), 'inscription', 'c');
    const [acide] = gestesDesEffets(combat.qui('c'));
    expect(acide.id).toBe('spells/inscription');
    lancerLeGesteOffert(combat.banc.getState, combat.banc.setState, combat.qui('c'), acide, undefined);
    draineEtapes(combat.banc.getState, 1);
    expect(gestesDesEffets(combat.qui('c'))).toEqual([]);
    const neuve = armure(combat.qui('c'));
    for (let n = 0; n < 11; n++) roundSuivant(combat);
    expect(armure(combat.qui('c'))).toBe(neuve);
  });
});

describe('Plus de clause de règle en texte', () => {
  it.each(['poids-des-annees', 'methode-essai-erreur', 'refraction-prismatique-de-habermas', 'intention-inspiree', 'traversee-rapide', 'amarante', 'plume-de-plomb', 'l-appel-de-vanhel', 'chut', 'silence'])(
    '%s n’a plus de `narrative`', (id) => { expect(JSON.stringify(sort(id).effects)).not.toContain('"narrative"'); });

  it('Cautériser ne redit pas l’Inconscient que le Sort pose (LDB 48)', () => {
    expect(JSON.stringify(opsEcrites(sort('cauteriser').effects, 'narrative'))).not.toContain('Inconscient');
  });
});

describe('Le métal des objets', () => {
  it.each(['couteau-de-lancer', 'hache-de-lancer', 'pistolet', 'arquebuse', 'clef', 'clou', 'ciseau', 'menottes', 'marteau', 'pelle', 'piege-a-homme', 'outils-de-crochetage', 'trident-de-triton'])(
    '%s est en métal', (id) => { expect(itemFromTrappingById(id, idsDeTest)!.matiere).toBe('metal'); });
  it.each(['veste-de-cuir', 'baton-de-combat', 'corde', 'fiole-d-ichor-demoniaque'])('%s ne l’est pas', (id) => { expect(itemFromTrappingById(id, idsDeTest)!.matiere).not.toBe('metal'); });
});
