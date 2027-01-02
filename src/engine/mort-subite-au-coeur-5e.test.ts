/** Zéro Blessure exact, sans dépassement. LDB 18 l.15+46 ; AA 42 l.5, AA 45 l.43-45 ; CRB 038 l.9+96-98 ; #6164 */
import { MALADIES_DE_TEST } from './maladie.testkit';
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, FICHE_DE_TEST, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import {
  applyZeroWounds,
  hasCondition,
  loseWounds,
  projeterLesEtats,
  tickDeath,
  appliquerMortSubite,
} from './conditions';
import { isOutOfAction, sourceDeLEtat, usesSuddenDeath, basculerHorsDeCombat } from './poseDesEtats';
import { faitsDe, type Applique } from './faits';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const source = { book: 'livre-de-base', page: 1 };
const livre = {
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'etats.json': ['a-terre', 'inconscient', 'hemorragique'].map((id) => ({
    id, type: 'etats' as const, label: id, nonCumulable: id !== 'hemorragique', marqueCouleur: '#6a6a90', source,
  })),
  'talents.json': [
    { id: 'protection', type: 'talents', label: 'Protection de test', max: 1, source, combat: { exclutMortSubite: true } },
    { id: 'chanceux', type: 'talents', label: 'Sans protection', max: 1, source },
  ],
} satisfies LivreDeTest;

function catalogue(coeur: '4e' | '5e', aa: boolean) {
  return composer(aa ? { ...livre, ...AUX_ARMES_DE_TEST } : livre, {
    coeur, regles: aa ? { 'combat-aa-blessures': 'aa' } : {},
  });
}

const heros = () => blesseDeTest(3, { id: 'h', camp: 'groupe', characteristics: { endurance: 30 } });
const adversaire = (profil: SurchargeDeCombattant = {}) =>
  blesseDeTest(3, { id: 'e', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, ...profil });

describe.each([
  { coeur: '4e', aa: false, chute: true, saignement: true, figurantHorsCombat: false },
  { coeur: '4e', aa: true, chute: true, saignement: false, figurantHorsCombat: true },
  { coeur: '5e', aa: false, chute: false, saignement: false, figurantHorsCombat: true },
  { coeur: '5e', aa: true, chute: false, saignement: false, figurantHorsCombat: true },
] as const)('Zéro exact sous $coeur, Aux Armes $aa', ({ coeur, aa, chute, saignement, figurantHorsCombat }) => {
  it('le héros reste exclu de la Mort Subite et seule la 4e le fait tomber puis perdre connaissance après BE Rounds', () => {
    const cat = catalogue(coeur, aa);
    const h = heros();
    expect(usesSuddenDeath(h, cat)).toBe(false);
    expect(loseWounds(h, 3, 'e', [], null, cat)).toBe(3);
    expect([h.wounds.current, hasCondition(h, 'a-terre', cat), isOutOfAction(h, cat)]).toEqual([0, chute, false]);
    for (let round = 1; round <= 3; round++) tickDeath(h, [], cat);
    expect(hasCondition(h, 'inconscient', cat)).toBe(false);
    tickDeath(h, [], cat);
    expect([hasCondition(h, 'a-terre', cat), hasCondition(h, 'inconscient', cat), !!h.dead]).toEqual([chute, chute, false]);
  });

  it('un pion Hémorragique à zéro ne suffit à faire perdre connaissance que sous le LDB (LDB 16 l.105)', () => {
    const cat = catalogue(coeur, aa);
    const h = heros();
    projeterLesEtats(h, [...h.conditions, { id: 'hemorragique', value: 1 }]);
    loseWounds(h, 3, 'e', [], null, cat);
    expect([h.wounds.current, hasCondition(h, 'inconscient', cat)]).toEqual([0, saignement]);
  });

  it('qui s’évanouit d’être resté à zéro garde l’auteur de sa chute', () => {
    const cat = catalogue(coeur, aa);
    const h = heros();
    loseWounds(h, 3, 'e', [], null, cat);
    basculerHorsDeCombat(h, null, () => projeterLesEtats(h, [...h.conditions, { id: 'inconscient', value: 1 }]), cat);
    expect([isOutOfAction(h, cat), h.misHorsDeCombatPar]).toEqual([true, 'e']);
  });

  it('le figurant sort dès zéro sous le CRB ou Aux Armes, le LDB attend le dépassement ; l’auteur de la perte est retenu dès zéro (#5578)', () => {
    const cat = catalogue(coeur, aa);
    const e = adversaire();
    expect(usesSuddenDeath(e, cat)).toBe(true);
    loseWounds(e, 3, 'h', [], null, cat);
    expect([isOutOfAction(e, cat), e.misHorsDeCombatPar]).toEqual([figurantHorsCombat, 'h']);
    expect(hasCondition(e, 'inconscient', cat)).toBe(coeur === '5e' && !aa);
  });
});

it('la protection contre la Mort Subite suit le Talent accordé et son échéance (AA 45 l.45, CRB 038 l.98)', () => {
  const e = adversaire();
  const duration = { scale: 'rounds' as const, left: 1 };
  e.activeEffects = [{ label: 'Protection de test', bonus: 0, duration, grantedTalent: { talentId: 'protection' } }];
  const crb = catalogue('5e', false);
  const aa = catalogue('4e', true);
  expect(usesSuddenDeath(e, catalogue('4e', false))).toBe(true);
  expect(usesSuddenDeath(e, aa)).toBe(false);
  expect(usesSuddenDeath(e, crb)).toBe(false);
  duration.left = 0;
  expect(usesSuddenDeath(e, aa)).toBe(true);
  expect(usesSuddenDeath(e, crb)).toBe(true);
});

describe('Mort Subite du CRB (CRB 038 l.96-98)', () => {
  it.each([false, true])('une seule issue et le premier auteur conservé, le figurant meurt : %s', (deces) => {
    const cat = catalogue('5e', false);
    const e = adversaire(deces ? { meurtSubitement: true } : {});
    const journal: Applique = [];
    loseWounds(e, 3, 'h', journal, null, cat);
    expect(faitsDe(journal)).toMatchObject([
      { genre: 'blessures', cible: e.id, valeur: -3 },
      deces ? { genre: 'mort', cible: e.id } : { genre: 'etat', cible: e.id, id: 'inconscient', valeur: 1 },
    ]);
    const reprises: Applique = [];
    applyZeroWounds(e, 'autre', reprises, cat);
    expect(loseWounds(e, 1, 'autre', reprises, null, cat)).toBe(0);
    expect(reprises).toEqual([]);
    expect([!!e.dead, hasCondition(e, 'inconscient', cat), e.misHorsDeCombatPar]).toEqual([deces, !deces, 'h']);
    if (deces) expect(e.deces).toEqual({ genre: 'coup', assaillantId: 'h' });
    else expect(sourceDeLEtat(e, 'inconscient')).toBe('h');
  });

  it.each([
    { profil: {}, expose: true },
    { profil: { important: true }, expose: false },
    { profil: { talents: [{ talentId: 'protection', times: 1 }] }, expose: false },
    { profil: { talents: [{ talentId: 'chanceux', times: 1 }] }, expose: true },
  ])('portée pour $profil', ({ profil, expose }) => {
    const cat = catalogue('5e', false);
    const e = adversaire(profil);
    expect(usesSuddenDeath(e, cat)).toBe(expose);
    loseWounds(e, 3, 'h', [], null, cat);
    expect([isOutOfAction(e, cat), hasCondition(e, 'inconscient', cat), !!e.dead]).toEqual([expose, expose, false]);
  });
});

describe('le PNJ important et l’issue écrite sur le PNJ (LDB 18 l.46 ; AA 45 l.43-45 ; CRB 038 l.96-98)', () => {
  it.each(['4e', '5e'] as const)('sous Aux Armes au cœur %s, le PNJ important à 0 Blessure n’est pas sorti par la Mort subite', (coeur) => {
    const cat = catalogue(coeur, true);
    const e = adversaire({ important: true, meurtSubitement: true });
    loseWounds(e, 3, 'h', [], null, cat);
    expect([usesSuddenDeath(e, cat), e.wounds.current, isOutOfAction(e, cat), !!e.dead]).toEqual([false, 0, false, false]);
  });

  const parZero = (e: ReturnType<typeof adversaire>, journal: Applique, cat: ReturnType<typeof catalogue>) => { loseWounds(e, 3, 'h', journal, null, cat); };
  describe.each([
    { regime: 'ldb', coeur: '4e', aa: false, inconscient: true, sortir: (...[e, journal, cat]: Parameters<typeof parZero>) => appliquerMortSubite(e, 'h', journal, cat) },
    { regime: 'aa', coeur: '4e', aa: true, inconscient: false, sortir: parZero },
    { regime: 'aa', coeur: '5e', aa: true, inconscient: false, sortir: parZero },
    { regime: 'crb', coeur: '5e', aa: false, inconscient: true, sortir: parZero },
  ] as const)('régime $regime, cœur $coeur', ({ coeur, aa, inconscient, sortir }) => {
    const cat = catalogue(coeur, aa);
    const sorti = (profil: SurchargeDeCombattant) => {
      const e = adversaire(profil);
      const journal: Applique = [];
      sortir(e, journal, cat);
      return { e, morts: faitsDe(journal).filter((f) => f.genre === 'mort').map((f) => f.cible) };
    };

    it('le figurant qui meurt subitement meurt, l’assaillant pour cause', () => {
      const { e, morts } = sorti({ meurtSubitement: true });
      expect([!!e.dead, e.deces, hasCondition(e, 'inconscient', cat), hasCondition(e, 'a-terre', cat), morts])
        .toEqual([true, { genre: 'coup', assaillantId: 'h' }, false, false, ['e']]);
    });

    it('le figurant sans le champ sort du combat sans mourir', () => {
      const { e, morts } = sorti({});
      expect([!!e.dead, isOutOfAction(e, cat), hasCondition(e, 'inconscient', cat), morts]).toEqual([false, true, inconscient, []]);
    });

    it('la mort suspendue le laisse Inconscient (ISS 14 l.31)', () => {
      const { e } = sorti({ meurtSubitement: true, activeEffects: [{ label: 'Suspendu', bonus: 0, duration: { scale: 'rounds', left: 1 }, mortSuspendue: true }] });
      expect([!!e.dead, hasCondition(e, 'inconscient', cat)]).toEqual([false, true]);
    });
  });
});
