/**
 * La Fortune retire une instance de tout État, verrou compris, au cœur 5e ; l'Inconscient retiré sans que sa cause soit
 * levée revient à la fin du Round. Le cœur 4e refuse le retrait sous verrou. Dépense et États de fixture : le retrait
 * verrou compris se lit sur la dépense (`verrouCompris`), la rechute sur l'État (`revientSiSaCauseTient`).
 * #6166 ; LDB 17 l.61 ; LDB 16 l.117 ; CRB 042 l.33, l.135, l.137
 */
import { describe, expect, it } from 'vitest';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { depense, reserve, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { blesseDeTest, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { hasCondition, poserInconscientDeSaignement, raisonRefusDetermination, syncDerivedConditions } from '../engine/conditions';
import { limiteDeCritiques, poserLEtat, releaseConditionLocks, retirerLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { faitsDe } from '../engine/faits';
import type { Combatant } from '../engine/types';
import type { Coeur } from '../engine/modeleDeProgression';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE } from './banc.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { etatDeTourNeuf } from './combat/tour';
import { emptyScene } from './monde/sceneNeuve';

const { regles: _regles, ...base } = livreDe(catalogueDuBanc());

/** Les États de la fixture au cœur `coeur` : l'Inconscient y revient si sa cause tient au seul cœur 5e. */
const etats = (coeur: Coeur) => {
  const etat = { type: 'etats', marqueCouleur: '#779966', source: sourceDuCoeur(coeur) } as const;
  return [
    { ...etat, id: 'hemorragique', label: 'Saignement de test', perStack: true },
    { ...etat, id: 'inconscient', label: 'Inconscient de test', nonCumulable: true, ...(coeur === '5e' ? { revientSiSaCauseTient: true as const } : {}) },
    { ...etat, id: 'sonne', label: 'Sonné de test' },
  ];
};

/** La Détermination de la fixture : le retrait d'un État au cœur 4e, le retrait verrou compris à fenêtre d'un Round au 5e. */
const DETERMINATION = reserve('determination', [depense('retirerUnEtat', '4e')],
  [depense('retirerUnEtat', '5e', { resolveWindow: { echelle: 'rounds', left: 1 }, verrouCompris: true })]);

const catalogueDe = (coeur: Coeur): Catalogue => composer({
  ...base,
  'etats.json': etats(coeur),
  'characteristics.json': (base['characteristics.json'] ?? []).map((e) => (e.id === 'determination' ? DETERMINATION : e)),
} satisfies LivreDeTest, { ...(coeur === '5e' ? { coeur: '5e' as const } : {}), regles: { ...SANS_DEROUTE, 'combat-mort-subite': 'off' } });

/** Un combat où le héros `h` (1 Fortune au 5e, 1 Détermination au 4e) reçoit ses États par `poser`. */
function combat(coeur: Coeur, poser: (h: Combatant, cat: Catalogue) => void) {
  const catalogue = catalogueDe(coeur);
  const { getState, setState } = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  const h = blesseDeTest(5, { id: 'h', camp: 'groupe', pos: { x: 2, y: 2 }, ...(coeur === '5e' ? { progression: '5e', fortune: 1 } : { resolve: 1 }) });
  poser(h, catalogue);
  const autre = combattantDeTest({ id: 'autre', camp: 'groupe', pos: { x: 4, y: 3 } });
  const e = blesseDeTest(10, { id: 'e', camp: 'ennemis', pos: { x: 7, y: 7 }, porteurDeFiche: FICHE_DE_TEST });
  const order = [h.id, autre.id, e.id];
  setState({
    party: [h, autre], mode: 'battle', scene: emptyScene('fortune-et-inconscient'),
    battle: { ...etatDeTourNeuf(), combatants: [h, autre, e], order, baseOrder: [...order], turn: 0, round: 1, log: [], over: null },
  });
  const heros = () => getState().battle!.combatants.find((c) => c.id === 'h')!;
  const depenser = (etat: string) => getState().depenserLaDetermination('h', 'retirerUnEtat', etat);
  const finDuRound = () => {
    setState({ battle: { ...getState().battle!, turn: order.length - 1 } });
    advanceTurn(getState, setState);
    expect(getState().battle!.round).toBe(2);
  };
  const posesDInconscient = () => faitsDe(getState().battle!.log.map((l) => l.entree))
    .filter((f) => f.genre === 'etat' && f.cible === 'h' && f.id === 'inconscient' && f.valeur > 0);
  return { catalogue, heros, depenser, finDuRound, posesDInconscient };
}

/** Le héros saigne et tombe Inconscient de son saignement. */
const saigneEtTombe = (h: Combatant, cat: Catalogue) => {
  poserLEtat(h, 'hemorragique', 1, cat, { auteur: null });
  poserInconscientDeSaignement(h, null, cat);
};

describe('la Fortune retire l’Inconscient retenu par le saignement (CRB 042 l.33, l.137)', () => {
  it('au cœur 5e, l’État part, la Fortune est débitée, et il revient à la fin du Round tant que le saignement tient', () => {
    const { heros, depenser, finDuRound, posesDInconscient, catalogue } = combat('5e', saigneEtTombe);
    depenser('inconscient');
    expect({ inconscient: hasCondition(heros(), 'inconscient', catalogue), fortune: heros().fortune }).toEqual({ inconscient: false, fortune: 0 });
    const posesAvant = posesDInconscient().length;
    finDuRound();
    expect(hasCondition(heros(), 'inconscient', catalogue), 'la cause tient : l’Inconscient revient').toBe(true);
    expect(posesDInconscient().length, 'la rechute n’est pas au journal').toBe(posesAvant + 1);
  });

  it('au cœur 5e, le saignement arrêté pendant le Round lève la cause : l’Inconscient ne revient pas', () => {
    const { heros, depenser, finDuRound, catalogue } = combat('5e', saigneEtTombe);
    depenser('inconscient');
    retirerLEtat(heros(), 'hemorragique', 'tous', catalogue);
    finDuRound();
    expect(hasCondition(heros(), 'inconscient', catalogue)).toBe(false);
  });

  it('au cœur 5e, au-delà de sa limite de Critiques, la rechute relance le délai avant la mort (CRB 038 l.92)', () => {
    const { heros, depenser, finDuRound, catalogue } = combat('5e', (h, cat) => {
      h.criticalWounds = limiteDeCritiques(h, cat) + 1;
      saigneEtTombe(h, cat);
    });
    const delai = limiteDeCritiques(heros(), catalogue);
    expect(heros().roundsAvantMortParCritiques).toBe(delai);
    depenser('inconscient');
    expect(heros().roundsAvantMortParCritiques, 'l’Inconscient retiré arrête le délai').toBeUndefined();
    finDuRound();
    expect(hasCondition(heros(), 'inconscient', catalogue)).toBe(true);
    expect(heros().roundsAvantMortParCritiques, 'l’Inconscient subi de nouveau relance le délai').toBe(delai);
  });

  it('au cœur 4e, le retrait sous verrou est refusé, raison dite, réserve intacte', () => {
    const { heros, depenser, catalogue } = combat('4e', saigneEtTombe);
    expect(raisonRefusDetermination(heros(), 'inconscient', catalogue)).toBeTruthy();
    depenser('inconscient');
    expect({ inconscient: hasCondition(heros(), 'inconscient', catalogue), resolve: heros().resolve }).toEqual({ inconscient: true, resolve: 1 });
  });
});

describe('l’Inconscient de rencontre retiré par la Fortune, et l’Aide médicale (CRB 042 l.137 ; LDB 18 l.53)', () => {
  const horsDeCombat = (h: Combatant, cat: Catalogue) => { poserLEtat(h, 'inconscient', 1, cat, { auteur: null, duree: { finDeRencontre: true } }); };

  it.each([[false, true], [true, false]] as const)('Aide médicale pendant le Round : %s → l’Inconscient revient : %s', (aide, revient) => {
    const { heros, depenser, finDuRound, catalogue } = combat('5e', horsDeCombat);
    depenser('inconscient');
    expect(hasCondition(heros(), 'inconscient', catalogue)).toBe(false);
    if (aide) releaseConditionLocks(heros(), 'medicalAid', catalogue);
    finDuRound();
    expect(hasCondition(heros(), 'inconscient', catalogue)).toBe(revient);
  });
});

describe('un autre État retiré par la Fortune ne revient pas (CRB 042 l.33)', () => {
  it('au cœur 5e, un pion de Sonné verrouillé part et ne revient pas à la fin du Round', () => {
    const { heros, depenser, finDuRound, catalogue } = combat('5e', (h, cat) => { poserLEtat(h, 'sonne', 2, cat, { pose: { unlockBy: 'medicalAid' } }); });
    depenser('sonne');
    expect({ sonne: stacks(heros(), 'sonne', catalogue), fortune: heros().fortune }).toEqual({ sonne: 1, fortune: 0 });
    finDuRound();
    expect(stacks(heros(), 'sonne', catalogue)).toBe(1);
  });
});

describe('l’Inconscient dérivé retiré par la Fortune revient avec sa source (CRB 042 l.137)', () => {
  it('au cœur 5e, la source suspendue le temps du Round le repose à la fin du Round', () => {
    const { heros, depenser, finDuRound, catalogue } = combat('5e', (h, cat) => {
      h.activeEffects = [{ label: 'Sommeil de test', bonus: 0, duration: { scale: 'permanent' }, sourceSpellId: 'sort-de-fixture',
        passive: [{ op: 'condition', id: { id: 'inconscient' } }] }];
      syncDerivedConditions(h, cat);
    });
    expect(hasCondition(heros(), 'inconscient', catalogue), 'l’effet de fixture ne porte pas son État').toBe(true);
    depenser('inconscient');
    expect({ inconscient: hasCondition(heros(), 'inconscient', catalogue), fortune: heros().fortune }).toEqual({ inconscient: false, fortune: 0 });
    finDuRound();
    expect(hasCondition(heros(), 'inconscient', catalogue)).toBe(true);
  });
});
