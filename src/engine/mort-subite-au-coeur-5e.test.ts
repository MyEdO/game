/** Zéro Blessure exact, sans dépassement. LDB 18 l.15+46 ; AA 42 l.5, AA 45 l.43-45 ; CRB 038 l.9+96-98 ; #6164 */
import { MALADIES_DE_TEST } from './maladie.testkit';
import { describe, expect, it } from 'vitest';
import { composer, type Composition } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, FICHE_DE_TEST, type SurchargeDeCombattant } from './combattantDeTest.testkit';
import {
  applyZeroWounds,
  hasCondition,
  loseWounds,
  projeterLesEtats,
  tickDeath,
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

function catalogue(coeur: '4e' | '5e', aa: boolean, regles: Composition['regles'] = {}) {
  return composer(aa ? { ...livre, ...AUX_ARMES_DE_TEST } : livre, {
    coeur, regles: aa ? { ...regles, 'combat-aa-blessures': 'aa' } : regles,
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
    const cat = catalogue(coeur, aa, { 'combat-mort-subite': 'tous' });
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
  const crb = catalogue('5e', false, { 'combat-mort-subite': 'tous' });
  const aa = catalogue('4e', true);
  expect(usesSuddenDeath(e, catalogue('4e', false))).toBe(true);
  expect(usesSuddenDeath(e, catalogue('4e', true, { 'combat-mort-subite': 'tous' }))).toBe(true);
  expect(usesSuddenDeath(e, aa)).toBe(false);
  expect(usesSuddenDeath(e, crb)).toBe(false);
  duration.left = 0;
  expect(usesSuddenDeath(e, aa)).toBe(true);
  expect(usesSuddenDeath(e, crb)).toBe(true);
});

describe('Mort Subite du CRB (CRB 038 l.96-98)', () => {
  it.each([false, true])('une seule issue et le premier auteur conservé, décès choisi %s', (deces) => {
    const cat = catalogue('5e', false, deces ? { 'combat-mort-subite-deces': true } : {});
    const e = adversaire();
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
    { mode: 'figurants', profil: { important: true }, expose: false },
    { mode: 'tous', profil: { important: true }, expose: true },
    { mode: 'tous', profil: { talents: [{ talentId: 'protection', times: 1 }] }, expose: false },
    { mode: 'tous', profil: { talents: [{ talentId: 'chanceux', times: 1 }] }, expose: true },
    { mode: 'off', profil: {}, expose: false },
  ])('portée $mode pour $profil', ({ mode, profil, expose }) => {
    const cat = catalogue('5e', false, { 'combat-mort-subite': mode });
    const e = adversaire(profil);
    expect(usesSuddenDeath(e, cat)).toBe(expose);
    loseWounds(e, 3, 'h', [], null, cat);
    expect([isOutOfAction(e, cat), hasCondition(e, 'inconscient', cat), !!e.dead]).toEqual([expose, expose, false]);
  });
});
