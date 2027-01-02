/**
 * CORPS, SELLE, PLAIES, COUPS ET GESTES QUI LÈVENT, joués : chaque Sort fait ce que son livre annonce. AA 26-41 ; ADE II 13 ; CRB 067 ; CRB 074 ; LDB 43 ; LDB 48 ; VDM 34-39 ; VDM 07 ; VDM 08 ; VDM 10 ;
 * VDM 64-70 ; PDTC 27 ; LRCC 23 ; MDG 11 ; EDOC 085-106 ; ADE3 56 ; ADE3 64
 */
import { testValue } from '../engine/skills';
import { describe, expect, it } from 'vitest';
import { PASSE } from './laissezPasser.testkit';
import type { Banc } from './banc.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { jouerPourLIA } from './piloteDeCascade';
import { draineCascade } from './cascade.testkit';
import { applyLeafOps } from './effets/ops';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { applyAttackResult } from './combat/toucheDuCoup';
import { castTargetBlock, refusDIncanter } from './combat/incantation';
import { emitMiscastTriggered } from './combat/imparfaite';
import { lancerLeGesteOffert } from './consumableFlow';
import { resolveManeuver } from './combatManeuvers';
import { reculPerturbant } from './combatPlacement';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { drFixe } from '../engine/tests.testkit';
import { ciblesDuGesteOffert } from './visee';
import { voileDuLieu } from './meteoDuLieu';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { effectiveSpellOf } from './combat/surincantation';
import { refusDeTransmettreLElan, sourcesDesGratuitesDArme } from './refusDuTour';
import { alliesAPorteeDeVoix } from './monde/commandTeam';
import { fenetreDIncantation } from './fenetreDIncantation';
import { auCombat, incanter, valider } from './optionsDeSurincantation.testkit';
import { jet, pion, mage, loin, ouvrir, lu, cat, jouer, lancer, finDuRound, tourDe } from './sortsJoues.testkit';
import { fireTriggers } from './declenchement';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { attackModifiers, ligneDeLocalisationVisee} from '../engine/modificateursDAttaque';
import { elanFixe } from '../engine/elan.testkit';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { sommeDesModificateursDR } from '../engine/types';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import { effectivePsychTraits, sourceCombattant, vise } from '../engine/psychology';
import { spendableAdvantage } from './combat/advantagePool';
import { poserLEtat } from '../engine/poseDesEtats';
import { purgerLesEtats, removeActiveEffects } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { testStatePenaltyParts } from '../engine/porteeDUnTest';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { ouvrirLesReperages } from './combat/turnHooks';
import { gestesDesEffets } from '../engine/gesteOffert';
import { areGrappling, setGrapple } from '../engine/grapple';
import { applyOps } from '../engine/ops';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nuitDuDormeur } from '../engine/rest';
import { removeSurgicalTrauma } from '../engine/trauma';
import type { Combatant, Weapon } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import type { SpellData } from '../data';
import { psychDRAdjust } from '../engine/psych/drDuCoup';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { naitreLaTouche } from '../engine/modeDeCombat';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

/** Un soin magique d'une Blessure critique, immédiat. LDB 43 l.97 */
const SOIN_CRITIQUE = sortDeTest('soin-critique', { effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'cureCriticalWound', count: 1 }] } } } as Partial<SpellData>);
poserLesSorts(SOIN_CRITIQUE);

const enSelle = (b: Banc, cavalier: string, monture: string): void => {
  lu(b, cavalier).mountId = monture;
  lu(b, monture).riderId = cavalier;
};
const talent = (talentId: string, spec: string) => ({ talents: [{ talentId, spec, times: 1 }] }) as unknown as Partial<Combatant>;

describe('Fauche-démon (LDB 48 l.339)', () => {
  const bannir = (dr: number) => {
    const b = ouvrir('4e', [
      mage(), pion('demon', 'ennemis', 9, { traits: [{ id: 'demoniaque' }] } as never),
      pion('voit', 'ennemis', 11), pion('ailleurs', 'ennemis', 12),
      pion('lumiere', 'groupe', 13, talent('magie-des-arcanes', 'lumiere')), loin(),
    ]);
    lu(b, 'mage').characteristics['force-mentale'] = 12;
    b.setState({ facing: { voit: 'O', ailleurs: 'E', lumiere: 'O', loin: 'O', mage: 'E' } });
    lancer(b, 'fauche-demon', { sur: ['demon'], dr });
    constaterLesMisesHorsDeCombat(b.getState, b.setState);
    jouer(b);
    return ['voit', 'ailleurs', 'lumiere', 'loin', 'mage'].map((id) => stacks(lu(b, id), 'aveugle'));
  };
  it.each([[4, 4], [0, 1]])('au DR %i, qui regardait le démon banni a %i Aveuglé, le lanceur compris, l’initié de Hysh et le lointain aucun', (dr, etats) => {
    expect(bannir(dr)).toEqual([etats, 0, 0, 0, etats]);
  });
  it('le démon mort d’un autre coup n’éblouit personne', () => {
    const b = ouvrir('4e', [mage(), pion('demon', 'ennemis', 9, { traits: [{ id: 'demoniaque' }], dead: true, deces: { genre: 'effet' } } as never), pion('voit', 'ennemis', 11), loin()]);
    constaterLesMisesHorsDeCombat(b.getState, b.setState);
    expect(stacks(lu(b, 'voit'), 'aveugle')).toBe(0);
  });
});

describe('Destrier d’Ombre (LDB 48 l.603 ; VDM 51 l.126)', () => {
  it.each([['ombres', 20], ['feu', -20]] as const)('au Domaine %s, le cavalier du Destrier monte à %i, et lui seul', (spec, ecart) => {
    const b = ouvrir('4e', [mage(talent('magie-des-arcanes', spec)), pion('ami', 'groupe', 5), loin()]);
    const monter = (id: string) => testStatePenaltyParts(lu(b, id), { id: 'chevaucher' }, {} as never, cat(b)).reduce((n, l) => n + l.value, 0);
    const avant = monter('mage'), ami = monter('ami');
    lancer(b, 'destrier-d-ombre');
    const destrier = b.getState().battle!.combatants.find((c) => c.summon)!;
    b.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'mage' ? { ...c, mountId: destrier.id } : c.id === destrier.id ? { ...c, riderId: 'mage', pos: { x: 5, y: 5 } } : c)) } }));
    expect([monter('mage') - avant, monter('ami') - ami]).toEqual([ecart, 0]);
  });
});

describe('Malédiction d’Anraheir (VDM 69 l.138)', () => {
  it.each([[1, 0], [99, 1]] as const)('Chevaucher au dé %i : la monture en fuite garde %i Brisé', (de, brise) => {
    const b = ouvrir('4e', [pion('cavalier', 'groupe', 12), pion('cheval', 'groupe', 12, { traits: [{ id: 'dresse-monture' }] } as never), pion('sorcier', 'ennemis', 5)]);
    enSelle(b, 'cavalier', 'cheval');
    lancer(b, 'malediction-d-anraheir', { sur: ['cavalier', 'cheval'], centre: { x: 12, y: 5 }, de: 99, auteur: 'sorcier' });
    expect(stacks(lu(b, 'cheval'), 'brise')).toBe(1);
    tourDe(b, 'cavalier');
    const [geste] = gestesDesEffets(lu(b, 'cavalier'));
    b.actions.jouerLeGesteOffert('cavalier', geste.id as never);
    jouer(b, { de });
    expect(stacks(lu(b, 'cheval'), 'brise')).toBe(brise);
  });
  it('sans cavalier, la monture fuit et nul geste ne s’offre', () => {
    const b = ouvrir('4e', [pion('cavalier', 'groupe', 12), pion('cheval', 'groupe', 12, { traits: [{ id: 'dresse-monture' }] } as never), pion('sorcier', 'ennemis', 5)]);
    lancer(b, 'malediction-d-anraheir', { sur: ['cavalier', 'cheval'], centre: { x: 12, y: 5 }, de: 99, auteur: 'sorcier' });
    expect([stacks(lu(b, 'cheval'), 'brise'), gestesDesEffets(lu(b, 'cavalier')).length]).toEqual([1, 0]);
  });
});

describe('Êtres du dessous (VDM 39 l.162)', () => {
  const engloutir = (forces: [cavalier: number, monture: number], de: number, camp: 'groupe' | 'ennemis' = 'groupe') => {
    const de100 = (force: number) => ({ characteristics: { force, endurance: 30, 'force-mentale': 40, initiative: 30 } }) as unknown as Partial<Combatant>;
    const b = ouvrir('4e', [pion('mage', camp === 'groupe' ? 'ennemis' : 'groupe', 5), pion('cavalier', camp, 12, de100(forces[0])), pion('cheval', camp, 12, de100(forces[1])), pion('tiers', camp === 'groupe' ? 'ennemis' : 'groupe', 25), pion('reste', camp, 28)]);
    enSelle(b, 'cavalier', 'cheval');
    imposerLesD100(de);
    const spell = effectiveSpellOf({ spellId: 'etres-du-dessous' } as Parameters<typeof effectiveSpellOf>[0], lu(b, 'mage'), cat(b))!;
    applyCast(b.getState, b.setState, PASSE, lu(b, 'mage'), [lu(b, 'cavalier')], spell, jet(0), false, undefined, {});
    return b;
  };
  const etape = (b: Banc) => b.getState().pendingCascade?.participants[b.getState().pendingCascade!.cursor];
  it('le cavalier peut tester la Force de sa monture : la meilleure présélectionnée, l’autre offerte', () => {
    for (const [forces, premier] of [[[20, 70], 'cheval'], [[60, 30], 'cavalier']] as const) {
      const e = etape(engloutir([...forces], 50))!;
      expect([e.actorId, e.candidats?.map((c) => c.id).sort()]).toEqual([premier, ['cavalier', 'cheval']]);
    }
  });
  it.each([[60, 0], [95, 1]] as const)('la monture (Force 70) au dé %i : le cavalier emmené sous terre, %i', (de, pris) => {
    const b = engloutir([20, 70], de);
    jouer(b, { de });
    expect(lu(b, 'cavalier').activeEffects?.filter((e) => e.retireDuJeu).length ?? 0).toBe(pris);
    expect(lu(b, 'cheval').activeEffects?.filter((e) => e.retireDuJeu).length ?? 0).toBe(0);
  });
  it('un cavalier que nul siège ne tient prend la meilleure Force', () => {
    const b = engloutir([20, 70], 60, 'ennemis');
    expect(lu(b, 'cavalier').activeEffects?.filter((e) => e.retireDuJeu).length ?? 0).toBe(0);
  });
});

describe('Corps de feu (VDM 63 l.93)', () => {
  it.each([[1, true], [99, false]] as const)('au Calme de %i, qui l’empoigne tient sa prise : %s', (de, tient) => {
    const b = ouvrir('4e', [mage(), pion('lutteur', 'groupe', 6), loin()]);
    lancer(b, 'corps-de-feu');
    setGrapple(lu(b, 'lutteur'), lu(b, 'mage'));
    poserLEtat(lu(b, 'mage'), 'empetre' as string, 1, cat(b), { auteur: 'lutteur' });
    finDuRound(b, { de });
    expect([areGrappling(lu(b, 'mage'), lu(b, 'lutteur')), stacks(lu(b, 'mage'), 'empetre') > 0, stacks(lu(b, 'lutteur'), 'en-flammes') > 0]).toEqual([tient, tient, true]);
  });
});

describe('Corps de feu, contre l’étreinte ou les tentacules d’une créature (VDM 63 l.93)', () => {
  it.each([['etreinte-glaciale', true], ['tentacules', true], ['morsure', false]] as const)('%s : qui la porte brûle, %s', (trait, brule) => {
    const b = ouvrir('4e', [mage({ aiControlled: true, conditions: [{ id: 'surpris', stacks: 1 }] as never }), pion('e', 'ennemis', 6, { traits: [{ id: trait, value: 5 }] as never, advantage: elanFixe(3), characteristics: { 'capacite-de-combat': 90, force: 30, endurance: 30 } as never }), loin()]);
    lancer(b, 'corps-de-feu', { dr: 2 });
    tourDe(b, 'e');
    lesDesA(1, 1, () => {
      jouerPourLIA(b.getState, 'e', (a) => { a.armerLAttaque(trait); a.cliquerLaCase({ ...lu(b, 'mage').pos! }, 'mage', { confirm: true }); });
      jouer(b);
    });
    expect([lu(b, 'mage').wounds.current < 60, 60 - lu(b, 'e').wounds.current]).toEqual([true, brule ? 8 + 2 - 3 : 0]);
  });
});

const SOIN_DIFFERE = sortDeTest('soin-differe', {
  target: { kind: 'count', value: 1 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'delayed', afterMinutes: { bonusOf: 'sociabilite' }, interruptible: 'soin', ops: [{ op: 'heal', amount: { bonusOf: 'sociabilite' }, parDR: { every: 2, amount: 1 } }] }] } },
} as never);
const ETOURDIR = sortDeTest('etourdir', {
  target: { kind: 'count', value: 1 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' }, carried: true, jusquALaFinDuProchainTour: true }] } },
} as never);
poserLesSorts(SOIN_DIFFERE, ETOURDIR);

const attendre = (b: Banc, minutes: number) => { b.getState().avancerLHorloge(minutes); jouer(b); };

describe('Regard lubrique (PDTC 27 l.63)', () => {
  const ARC = { label: 'Arc', type: 'distance', damage: { flat: 0 }, qualities: [] } as unknown as Weapon, EPEE = { label: 'Épée', type: 'melee', damage: { flat: 0 }, qualities: [] } as unknown as Weapon;
  const malus = (b: Banc, cible: string, arme = ARC) => (ligneDeLocalisationVisee(lu(b, 'mage'), lu(b, cible), arme, 'bras-gauche', undefined, cat(b)) as { value: number } | undefined)?.value ?? 0;
  const regarder = () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7), pion('autre', 'ennemis', 7), loin()]);
    lancer(b, 'regard-lubrique', { sur: ['e'] });
    return b;
  };
  it('viser une Localisation ne coûte rien contre la cible seule, mêlée comprise', () => {
    const b = regarder();
    expect([malus(b, 'e'), malus(b, 'e', EPEE), malus(b, 'autre'), malus(b, 'autre', EPEE)]).toEqual([0, 0, -20, -20]);
  });
  it('au Tour où sa cible est hors de vue, le Sort cesse', () => {
    const b = regarder();
    fireTriggers(b.getState, lu(b, 'mage'), 'onTurnStart', { set: b.setState });
    expect(malus(b, 'e')).toBe(0);
    b.setState((s) => ({ scene: { ...s.scene!, walls: Array.from({ length: 11 }, (_, y) => ({ x: 5, y, side: 'E' as const })) } }));
    fireTriggers(b.getState, lu(b, 'mage'), 'onTurnStart', { set: b.setState });
    expect(malus(b, 'e')).toBe(-20);
  });
});

describe('Caresse maudite (PDTC 27 l.103)', () => {
  it.each([['4e', 71], ['4e', 97], ['5e', 51]] as const)('au cœur %s, le %i du Tableau de la tête se subit sans os brisé', (coeur, de) => {
    const b = ouvrir(coeur, [mage(), pion('e', 'groupe', 6), loin()]);
    lesDesA(5, de, () => lancer(b, 'caresse-maudite', { sur: ['e'] }));
    const e = lu(b, 'e');
    expect([e.critEntriesSuffered?.length, (e.traumas ?? []).filter((x) => x.kind === 'fracture').length, stacks(e, 'sonne') > 0]).toEqual([1, 0, true]);
  });
});

describe('Flétrissement (LRCC 23 l.301)', () => {
  const fletrir = (dr: number, plus: Partial<Combatant> = {}) => {
    const b = ouvrir('4e', [mage(), pion('e', 'groupe', 6, plus), loin()]);
    lesDesA(5, 99, () => lancer(b, 'fletrissement', { sur: ['e'], dr }));
    return b;
  };
  const E = (b: Banc) => lu(b, 'e').characteristics.endurance;
  const nuits = (b: Banc, n: number, reposDepuis?: number) => {
    for (let jour = 1; jour <= n; jour++) nuitDuDormeur(lu(b, 'e'), () => {}, { jour, reposDepuis }, cat(b));
  };
  it('un jour de repos complet rend 1 point, jamais plus que la perte ; une nuit sans repos n’en rend aucun', () => {
    const b = fletrir(3);
    expect(E(b)).toBe(27);
    nuits(b, 2);
    expect(E(b)).toBe(27);
    nuits(b, 2, 0);
    expect(E(b)).toBe(29);
    nuits(b, 5, 0);
    expect([E(b), lu(b, 'e').caracteristiquesPerdues]).toEqual([30, undefined]);
  });
  it.each([[8, 5, 27], [2, 5, 30]] as const)('à %i DR, le soin d’une Blessure critique rend le %i du dé, borné à la perte', (dr, d10, rendue) => {
    const b = fletrir(dr);
    lesDesA(d10, 1, () => lancer(b, SOIN_CRITIQUE.id, { sur: ['e'] }));
    expect(E(b)).toBe(rendue);
  });
  it('qui survit par le Destin à 1 d’Endurance ne regagne que ce qui lui manque encore', () => {
    const b = fletrir(6, { fate: 1, characteristics: { endurance: 5, 'force-mentale': 40 } } as never);
    nuits(b, 12, 0);
    expect(E(b)).toBe(5);
  });
});

describe('Malédiction de la maîtresse cruelle (MDG 53 l.62)', () => {
  const reposer = (de: number, maudit = true) => {
    const b = ouvrir('4e', [mage({ conditions: [{ id: 'extenue', value: 2 }], characteristics: { force: 40, 'force-mentale': 40, endurance: 90 } } as never)], false);
    if (maudit) lancer(b, 'malediction-de-la-maitresse-cruelle');
    b.setState({ gameTime: 1320 });
    lesDesA(5, de, () => {
      b.getState().ouvrirLeRepos();
      b.getState().fenetreValider('repos');
      jouer(b, { de });
    });
    return stacks(lu(b, 'mage'), 'extenue');
  };
  it.each([[1, true, 0], [50, true, 2], [50, false, 0]] as const)('au Calme de %i (maudit : %s), la nuit laisse %i Exténué', (de, maudit, reste) => {
    expect(reposer(de, maudit)).toBe(reste);
  });
});

describe('Caresse de Rhya (LDB 43 l.11)', () => {
  const PLAIE = { wounds: { ...blessuresDeBase(60), current: 40 } } as Partial<Combatant>;
  const soigner = (choix: string, plus: Partial<Combatant> = {}) => {
    const b = ouvrir('4e', [mage(), pion('e', 'groupe', 6, { ...PLAIE, ...plus })], false);
    lancer(b, 'caresse-de-rhya', { sur: ['e'], choix });
    return b;
  };
  const perdre = (b: Banc, id: string) => { applyOps(lu(b, id), [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }], { catalogue: cat(b), auteurId: null, idNeuf: b.getState().forgerUnId }); };
  it('au bout de 10 minutes, pas avant, le soin se fait', () => {
    const b = soigner('blessures');
    attendre(b, 9);
    expect(lu(b, 'e').wounds.current).toBe(40);
    attendre(b, 1);
    expect(lu(b, 'e').wounds.current).toBeGreaterThan(40);
  });
  it.each(['mage', 'e'])('une Blessure subie par %s le perd, et le Miracle invoqué de nouveau ne fait pas revivre le premier', (blesse) => {
    const b = soigner('blessures');
    attendre(b, 5);
    perdre(b, blesse);
    const pb = lu(b, 'e').wounds.current;
    lancer(b, 'caresse-de-rhya', { sur: ['e'], choix: 'blessures' });
    attendre(b, 5);
    expect(lu(b, 'e').wounds.current).toBe(pb);
    attendre(b, 5);
    expect(lu(b, 'e').wounds.current).toBeGreaterThan(pb);
  });
  it('un combat qui s’ouvre le perd', () => {
    const b = soigner('blessures');
    const enCours = () => b.getState().scheduledEffects.filter((e) => e.interruptible).length;
    b.setState({ scene: testScene() });
    expect(enCours()).toBe(1);
    b.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
    expect([b.getState().mode, enCours()]).toEqual(['battle', 0]);
  });
  it('le départ du lanceur le perd', () => {
    const b = soigner('blessures');
    b.setState((s) => ({ party: s.party.filter((c) => c.id !== 'mage') }));
    attendre(b, 10);
    expect(lu(b, 'e').wounds.current).toBe(40);
  });
  it.each([[undefined, 0], [true, 1]] as const)('une maladie née de la magie (%s) n’en guérit pas', (magique, reste) => {
    const b = soigner('maladie', { diseases: [{ id: 'colique-de-test', phase: 'active', symptoms: [], minutesLeft: 1e5, durationMinutes: 1e5, ...(magique ? { magique } : {}) }] } as never);
    attendre(b, 10);
    expect(lu(b, 'e').diseases?.length ?? 0).toBe(reste);
  });
  it('une maladie contractée par un Sort est dite magique', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'groupe', 6)], false);
    applyLeafOps(b.getState, b.setState, lu(b, 'e'), { type: 'ops', ops: [{ op: 'contractDisease', disease: { id: 'colique-de-test' } }], source: { kind: 'sort', id: 'fletrissement' } } as never, { catalogue: cat(b), auteurId: 'mage', idNeuf: b.getState().forgerUnId, caster: lu(b, 'mage') } as never);
    jouer(b);
    expect(lu(b, 'e').diseases?.map((d) => d.magique)).toEqual([true]);
  });
});

describe('Fléau de la chair (PDTC 27 l.222)', () => {
  const chair = (b: Banc) => (lu(b, 'e').traumas ?? []).filter((x) => x.traumaId === 'excroissances-de-chair');
  const FLEAU = 'spells/fleau-de-la-chair';
  const fleau = (plus: Partial<Combatant> = {}) => {
    const b = ouvrir('4e', [mage(), pion('e', 'groupe', 9, plus), loin()]);
    lancer(b, 'fleau-de-la-chair', { sur: ['e'], de: 99 });
    expect(chair(b)).toHaveLength(0);
    lesDesA(8, 1, () => finDuRound(b, { de: 1 }));
    return b;
  };
  it('le Sort fini, les excroissances restent, à −1 en Mouvement et −20 en Sociabilité', () => {
    const e = lu(fleau(), 'e');
    expect([effectiveChar(e, 'sociabilite'), e.criticalWounds ?? 0]).toEqual([20, 0]);
  });
  it('la Chirurgie les ôte, et le geste avec elles', () => {
    const b = fleau({ fate: 1 });
    expect(gestesDesEffets(lu(b, 'e')).map((g) => g.id)).toEqual([FLEAU]);
    removeSurgicalTrauma(lu(b, 'e'), chair(b)[0].uid, cat(b));
    expect([chair(b).length, gestesDesEffets(lu(b, 'e')).length]).toEqual([0, 0]);
  });
  it('le soin magique d’une Blessure critique les ôte', () => {
    const b = fleau();
    lancer(b, SOIN_CRITIQUE.id, { sur: ['e'] });
    expect(chair(b)).toHaveLength(0);
  });
  it.each([['destin', 0, 0], ['garder', 1, 1]])('au choix « %s », il reste %i séquelle et %i Point de Destin', (choix, restent, destin) => {
    const b = fleau({ fate: 1 });
    tourDe(b, 'e');
    b.getState().jouerLeGesteOffert('e', FLEAU);
    jouer(b, { choix });
    expect([chair(b).length, lu(b, 'e').fate]).toEqual([restent, destin]);
  });
});

describe('Esclave des Ténèbres (EDOC 103 l.78)', () => {
  it.each([[1, 'destin', 0, false], [1, 'succomber', 1, true], [0, 'succomber', 0, true]] as const)('à %i Point de Destin, « %s » : il en reste %i, possédé : %s', (fate, choix, reste, possede) => {
    const b = ouvrir('4e', [pion('mage', 'ennemis', 5, { characteristics: { 'force-mentale': 90 } } as never), pion('e', 'groupe', 6, { fate, characteristics: { 'force-mentale': 5 } } as never), loin()]);
    lancer(b, 'esclave-des-tenebres', { sur: ['e'], de: 50, choix });
    expect([lu(b, 'e').fate, (lu(b, 'e').traits ?? []).some((x) => x.id === 'demoniaque')]).toEqual([reste, possede]);
  });
});

const effetsDe = (c: Combatant, id: string) => (c.activeEffects ?? []).filter((e) => e.effectId === id || e.sourceSpellId === id);

describe('Obsession (EDOC 103 l.94)', () => {
  const sortDe = (b: Banc) => effectiveSpellOf({ spellId: 'obsession' } as Parameters<typeof effectiveSpellOf>[0], lu(b, 'mage'), cat(b))!;
  const obseder = () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6, { characteristics: { endurance: 40 }, items: [{ ...itemFromTrappingById('dague', idsDeTest)!, uid: 'dague' }] } as never)], false);
    const refus = () => castTargetBlock(b.getState, lu(b, 'mage'), sortDe(b), lu(b, 'h'))?.refus.motif ?? null;
    const avant = refus();
    b.getState().transmettreLObjet('dague', 'mage');
    return { b, avant, apres: refus() };
  };
  /** Une heure passe ; la Difficulté du Test, joué au dé `de`. */
  const heure = (b: Banc, de: number): number | undefined => {
    let seuil: number | undefined;
    b.getState().avancerLHorloge(60);
    draineCascade(b.getState, 40, (e) => { if (e.target == null) return undefined; seuil ??= e.target; return de; });
    return seuil;
  };
  it('exige un objet reçu de la cible', () => {
    const { avant, apres } = obseder();
    expect([avant, apres]).toEqual(['conditionDeLancement', null]);
  });
  it('l’objet rendu à la cible n’est plus une prise', () => {
    const { b } = obseder();
    b.getState().transmettreLObjet('dague', 'h');
    expect(lu(b, 'h').items!.map((i) => i.provenance)).toEqual([undefined]);
  });
  it('chaque échec suivi durcit le Test jusqu’à −30, une réussite le rend à +20', () => {
    const { b } = obseder();
    lancer(b, 'obsession', { sur: ['h'], dr: 2 });
    const seuils = [96, 96, 96, 96, 96, 1, 96].map((de) => heure(b, de)!);
    expect(seuils.map((x) => x - seuils[0])).toEqual([0, -20, -30, -40, -50, -50, 0]);
  });
});

describe('Parole de Tzeentch (EDOC 104 l.137)', () => {
  it('à la Maladresse, l’Ambition à court terme se ferme pour 1d10 semaines, le Sort levé', () => {
    const b = ouvrir('4e', [mage({ characteristics: { 'force-mentale': 40, intelligence: 90 } } as never), pion('e', 'groupe', 6, { characteristics: { intelligence: 5, endurance: 30, 'force-mentale': 40 } } as never), loin()]);
    lancer(b, 'parole-de-tzeentch', { sur: ['e'], de: 48 });
    for (let i = 0; i < 6 && !effetsDe(lu(b, 'e'), 'sans-ambition-courte').length; i++) {
      purgerLesEtats(lu(b, 'e'), () => true, cat(b));
      lesDesA(3, 99, () => finDuRound(b, { de: 99 }));
    }
    const [effet] = effetsDe(lu(b, 'e'), 'sans-ambition-courte');
    const semaines = effet?.duration.scale === 'clock' ? Math.round((effet.duration.until - 720) / (7 * 24 * 60)) : undefined;
    expect([semaines, effetsDe(lu(b, 'e'), 'parole-de-tzeentch').filter((e) => e !== effet).length]).toEqual([3, 0]);
  });
});

describe('Projection astrale (VDM 45 l.210)', () => {
  const expositionsDe = (etapes: readonly string[]) => etapes.filter((e) => e === 'expositionALaCorruption').length;
  it.each([[true, 0], [false, 1]] as const)('le lanceur rentré (%s) dans son corps à la fin du Sort s’expose %i fois à la Corruption', (rentre, exposition) => {
    const b = ouvrir('4e', [mage(), loin()]);
    lancer(b, 'projection-astrale');
    if (rentre) {
      const esprit = b.getState().battle!.combatants.find((c) => c.summon)!;
      tourDe(b, esprit.id);
      b.getState().jouerLeGesteOffert(esprit.id, 'spells/projection-astrale');
      jouer(b);
      finDuRound(b, { de: 96 });
    }
    b.getState().avancerLHorloge(4 * 60);
    const etapes = jouer(b, { choix: 'rester' });
    expect([effetsDe(lu(b, 'mage'), 'projection-astrale').length, expositionsDe(etapes)]).toEqual([0, exposition]);
  });
  it.each([['revenir', 0], ['rester', 1]] as const)('en campagne, le lanceur choisit de « %s » : %i exposition', (choix, exposition) => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6)], false);
    lancer(b, 'projection-astrale');
    b.getState().avancerLHorloge(5 * 60);
    const etapes = jouer(b, { choix });
    expect([effetsDe(lu(b, 'mage'), 'projection-astrale').length, expositionsDe(etapes)]).toEqual([0, exposition]);
  });
});

/** Le geste de `id` offert à `qui`, à son Tour. */
const geste = (b: Banc, qui: string, id: string): void => {
  tourDe(b, qui);
  b.getState().jouerLeGesteOffert(qui, `spells/${id}`);
  jouer(b);
};
const refusDuSort = (b: Banc, id: string) => refusDIncanter(b.getState(), lu(b, 'mage'), effectiveSpellOf({ spellId: id } as Parameters<typeof effectiveSpellOf>[0], lu(b, 'mage'), cat(b))! as never)?.motif ?? null;

describe('Pustule toxique (LRCC 23 l.351)', () => {
  it.each(['4e', '5e'] as const)('au cœur %s, le Bonus d’Endurance borne les pustules actives', (coeur) => {
    const b = ouvrir(coeur, [mage(), loin()]);
    const vus = [1, 2, 3].map(() => { lancer(b, 'pustule-toxique'); return refusDuSort(b, 'pustule-toxique'); });
    expect(vus).toEqual([null, null, 'sortDejaActif']);
    const actives = () => (lu(b, 'mage').activeEffects ?? []).filter((e) => e.sourceSpellId === 'pustule-toxique' && !e.enchantRef).length;
    const avant = actives();
    geste(b, 'mage', 'pustule-toxique');
    expect([refusDuSort(b, 'pustule-toxique'), actives()]).toEqual([null, avant - 1]);
  });
});

describe('Dague de l’Art (ADE3 56 l.15)', () => {
  const armee = (b: Banc) => lu(b, 'mage').weapons.some((w) => w.uid?.startsWith('conjure-'));
  it.each([[1, true], [99, false]] as const)('la Durée passée, la Focalisation au dé de %i : la dague tenue, %s', (de, tenue) => {
    const b = ouvrir('4e', [mage({ skills: [{ id: 'focalisation', spec: 'bete', advances: 10 }] } as never), loin()]);
    lancer(b, 'dague-de-l-art');
    const testes = new Set<string>();
    const passer = (): void => {
      b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
      advanceTurn(b.getState, b.setState);
      draineCascade(b.getState, 40, (e) => { if (e.kind === 'sortProlongeTest') testes.add(`${e.target}`); return e.target != null ? de : undefined; }, (e) => (e.kind === 'sortProlongeChoix' ? 'oui' : undefined));
      if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
    };
    const vus = Array.from({ length: 6 }, () => { passer(); return armee(b); });
    expect([vus.slice(0, 3), vus[5], [...testes]]).toEqual([[true, true, true], tenue, ['50']]);
  });
});

describe('Transe ambrée (VDM 69 l.198)', () => {
  const transe = (camp: Combatant['camp'], options: string[]) => {
    const combat = auCombat({ id: 'c', x: 3, camp }, { id: 'loin', x: 12 });
    const { banc: b } = combat;
    b.setState((st) => ({ gameTime: st.gameTime + 3 * 1440 }));
    incanter(combat, 'transe-ambree', 'c');
    b.getState().jetRegler('cascade', 'optionsDeSurincantation', options.map((o) => `spells:transe-ambree:${o}`), idDeLIncantation(b.getState()));
    const offre = fenetreDIncantation(b.getState())!.options!.options.map((o) => o.refus?.motif ?? null);
    valider(b);
    jouer(b, { de: 99 });
    const fins = (combat.qui('c').activeEffects ?? []).flatMap((e) => (e.duration.scale === 'clock' ? [(e.duration.until - b.getState().gameTime) / 1440] : []));
    return { offre, jours: fins.length ? Math.max(...fins) : undefined };
  };
  it('hiberner est gratuit et dure jusqu’au prochain équinoxe ou solstice, au seul gré d’une cible volontaire', () => {
    const [sans, avec, hostile] = [transe('groupe', []), transe('groupe', ['hibernation']), transe('ennemis', ['hibernation'])];
    expect([sans.offre, avec.offre, hostile.offre]).toEqual([[null], [null], ['conditionDOptionNonTenue']]);
    expect([sans.jours! < 1, avec.jours! > 1 && avec.jours! <= 101, hostile.jours === undefined || hostile.jours < 1]).toEqual([true, true, true]);
  });
});

describe('Qui ne peut être déplacé (VDM 69 l.208 ; VDM 51 l.294)', () => {
  /** Ce que Poussée fait parcourir à `c` et à son témoin, `c` sous le Sort `id`. */
  const pousses = (id?: string, choix?: string) => {
    const b = ouvrir('4e', [mage(), pion('c', 'groupe', 7), pion('t', 'groupe', 3), loin()]);
    if (id) lancer(b, id, { sur: ['c'], choix });
    lancer(b, 'poussee', { sur: ['c', 't'], centre: { x: 5, y: 5 }, rayon: 4 });
    return [lu(b, 'c').pos!.x - 7, 3 - lu(b, 't').pos!.x];
  };
  it('la Transe ambrée ne se pousse pas ; son voisin, si', () => {
    const [libre, temoin] = pousses();
    expect([libre > 0, temoin > 0]).toEqual([true, true]);
    const [transe, voisin] = pousses('transe-ambree');
    expect([transe, voisin > 0]).toEqual([0, true]);
  });
  describe.each([['libre', undefined, true], ['sous la Transe ambrée', 'transe-ambree', false]] as const)('%s', (_, id, bouge) => {
    const cible = () => {
      const b = ouvrir('4e', [mage(), pion('c', 'groupe', 9), pion('e', 'ennemis', 6, { size: 'grande', characteristics: { 'capacite-de-tir': 90, force: 40 } as never }), loin()]);
      if (id) lancer(b, id, { sur: ['c'] });
      return b;
    };
    it(`la langue qui la prend l’attire : ${bouge} (VDM 69 l.208)`, () => {
      const b = cible();
      resolveManeuver(b.getState, b.setState, PASSE, lu(b, 'e'), entreeDe('maneuvers', 'langue-prehensile', cat(b))!, 6, { roll: 10, target: 90, base: 90, success: true, sl: drFixe(5), isDouble: false, isCritical: false, isFumble: false } as never, 0, lu(b, 'c'));
      jouer(b, { de: 99 });
      expect([stacks(lu(b, 'c'), 'empetre') > 0, lu(b, 'c').pos!.x < 9]).toEqual([true, bouge]);
    });
    it(`le Sort d’un autre la téléporte : ${bouge} (VDM 69 l.208)`, () => {
      const b = cible();
      lancer(b, 'ailes-grises', { sur: ['c'] });
      expect((b.getState().battle!.teleportes ?? []).map((t) => t.id)).toEqual(bouge ? ['c'] : []);
    });
    it(`le coup Perturbant la fait reculer : ${bouge} (VDM 69 l.208)`, () => {
      const b = cible();
      expect(reculPerturbant(b.getState(), lu(b, 'e'), lu(b, 'c'), 4, cat(b))!.pushed > 0).toBe(bouge);
    });
  });
  it('dans l’ombre d’un autre, la cible ne se pousse pas', () => expect(pousses('substance-de-l-ombre', 'cible')[0]).toBe(0));
});

describe('Sommeil (LDB 47 l.275)', () => {
  const endormir = (...aTerre: string[]) => {
    const b = ouvrir('4e', [mage(), pion('d', 'ennemis', 7), pion('t', 'ennemis', 6), loin()]);
    for (const id of aTerre) poserLEtat(lu(b, id), 'a-terre', 1, cat(b));
    for (const id of ['d', 't']) lancer(b, 'sommeil', { sur: [id] });
    return b;
  };
  const dort = (b: Banc, id: string) => stacks(lu(b, id), 'inconscient', cat(b)) > 0;
  it('à terre elle s’endort ; debout elle tombe, consciente', () => {
    const b = endormir('d');
    expect([dort(b, 'd'), dort(b, 't'), stacks(lu(b, 't'), 'a-terre', cat(b))]).toEqual([true, false, 1]);
  });
  it('la bousculer la réveille, elle seule', () => {
    const b = endormir('d', 't');
    lancer(b, 'poussee', { sur: ['d'], centre: { x: 5, y: 5 }, rayon: 4 });
    expect([dort(b, 'd'), dort(b, 't')]).toEqual([false, true]);
  });
  it('un coup de feu la réveille', () => {
    const b = endormir('d');
    applyAttackResult(b.getState, b.setState, lu(b, 'mage'), lu(b, 'loin'), armeDeTest('pistolet'), {
      hit: false, attackerRoll: 72, netSL: -3, critical: false, advantageTo: null, defenderDefeated: false, damage: 0, woundsLost: 0, issue: MANQUE_DE_TEST,
    }, { suite: { passe: PASSE } });
    expect(dort(b, 'd')).toBe(false);
  });
});

describe('Trahison de Tzeentch au cœur 5e (CRB 074 l.91)', () => {
  const trahir = (plus: Partial<Combatant>) => {
    const b = ouvrir('5e', [mage(), pion('ami', 'ennemis', 11), pion('traitre', 'ennemis', 10, { advantage: elanFixe(1), ...plus }), loin()]);
    lancer(b, 'trahison-de-tzeentch', { sur: ['traitre'] });
    tourDe(b, 'traitre');
    const { battle } = b.getState();
    b.getState().transmettreLeMomentum('ami');
    return {
      envers: ['ami', 'mage'].map((id) => effectivePsychTraits(lu(b, 'traitre'), cat(b)).some((p) => p.type === 'animosite' && vise(p.cible!, sourceCombattant(lu(b, id)), 'percu', lu(b, 'traitre'), cat(b)))),
      refus: refusDeTransmettreLElan(battle, lu(b, 'traitre'), cat(b))?.motif,
      garde: spendableAdvantage(battle, lu(b, 'traitre')) === 1,
    };
  };
  it('la cible a l’Animosité envers ses seuls alliés et ne leur transmet plus son Avantage ; un immunisé le transmet encore', () => {
    expect(trahir({})).toEqual({ envers: [true, false], refus: 'elanIntransmissible', garde: true });
    expect(trahir({ traits: [{ id: 'fabrique' }, { id: 'immunite-psychologique' }] as never }).refus).toBeUndefined();
  });
});

describe('Vaincre les impies au cœur 5e (CRB 067 l.358)', () => {
  it('un tel ennemi tué, la Haine vaut +2 DR contre eux et rien contre un homme, jusqu’au terme du Miracle', () => {
    const vert = { groups: ['orcs', 'peau-verte'] } as never;
    const b = ouvrir('5e', [mage(), pion('orc', 'ennemis', 6, { ...vert as object, wounds: blessuresDeBase(1) }), pion('gob', 'ennemis', 7, vert), pion('homme', 'ennemis', 8), loin()]);
    lancer(b, 'vaincre-les-impies', { sur: ['mage'] });
    const dr = (id: string) => sommeDesModificateursDR(psychDRAdjust(lu(b, 'mage'), lu(b, id), cat(b))) + sommeDesModificateursDR(attackModifiers(lu(b, 'mage'), lu(b, id), armeDeTest('epee'), { kind: 'melee' }, cat(b)).modsDR);
    const avant = [dr('gob'), dr('homme')];
    applyLeafOps(b.getState, b.setState, lu(b, 'orc'), { type: 'ops', ops: [{ op: 'kill' }] } as never, { catalogue: cat(b), auteurId: 'mage', idNeuf: b.getState().forgerUnId });
    constaterLesMisesHorsDeCombat(b.getState, b.setState);
    jouer(b);
    const apres = [dr('gob'), dr('homme')];
    const [haine, double] = [lu(b, 'mage').activeEffects!.find((e) => e.grantedTrait), lu(b, 'mage').activeEffects!.find((e) => e.effectId === 'haine-redoublee')];
    expect([avant, apres, double?.duration]).toEqual([[1, 0], [2, 0], haine?.duration]);
  });
});

describe('Fureur d’Ulric au cœur 5e (CRB 067 l.436)', () => {
  const furieux = (des: number[], enFrenesie = true) => {
    const b = ouvrir('5e', [mage(), pion('cible', 'ennemis', 6), loin()]);
    lancer(b, 'fureur-d-ulric', { sur: ['mage'] });
    if (enFrenesie) applyOps(lu(b, 'mage'), [{ op: 'beginPsych', psychType: { id: 'frenesie' } }], { idNeuf: idsDeTest, auteurId: 'mage', catalogue: cat(b) });
    const gratuites = sourcesDesGratuitesDArme(lu(b, 'mage'), cat(b)).length;
    finDuRound(b, { de: 1 });
    const file = [...des];
    const coup = () => {
      const avant = lu(b, 'cible').wounds.current;
      toucherSansJouer(b);
      draineCascade(b.getState, 40, () => file.shift());
      return avant - lu(b, 'cible').wounds.current;
    };
    return { gratuites, coups: [coup(), coup()] };
  };
  const toucherSansJouer = (b: Banc) => applyAttackResult(b.getState, b.setState, lu(b, 'mage'), lu(b, 'cible'), armeDeTest('epee'), naitreLaTouche({
    attackerRoll: 32, netSL: 1, location: 'corps', damage: 5, woundsLost: 3, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
  }, 'gardee'), { suite: { passe: PASSE } });
  it('la Frénésie perd son attaque gratuite et sa première touche du tour ajoute 1d10 Dégâts, relancé et ajouté à chaque 10', () => {
    expect(furieux([4])).toEqual({ gratuites: 0, coups: [7, 3] });
    expect(furieux([10, 10, 2]).coups).toEqual([25, 3]);
    expect(furieux([4], false).coups).toEqual([3, 3]);
  });
});

describe('Commander la Légion (AA 40 l.15)', () => {
  it('l’ordre suivant atteint tout allié en vue, hors de portée de voix, et non celui qu’un mur cache', () => {
    const b = ouvrir('4e', [mage(), pion('loup', 'groupe', 28), loin()]);
    const entendent = () => alliesAPorteeDeVoix(b.getState().scene, lu(b, 'mage'), b.getState().battle!.combatants).map((c) => c.id);
    b.setState((s) => ({ scene: { ...s.scene!, metresPerTile: 20 } }));
    const avant = entendent();
    lancer(b, 'commander-la-legion', { sur: ['mage'] });
    const [vus, dos] = [entendent(), testStatePenaltyParts(lu(b, 'mage'), { id: 'commandement' }, {}, cat(b)).map((l) => l.value)];
    expect([avant, vus, dos]).toEqual([[], ['loup'], [10]]);
  });
});

describe('Frappe rapide (AA 40 l.63)', () => {
  const frapper = (de: number, x: number) => {
    const b = ouvrir('4e', [mage(), pion('cible', 'ennemis', x), pion('autre', 'ennemis', x), loin()]);
    lu(b, 'mage').weapons = [armeDeTest('epee')];
    lancer(b, 'frappe-rapide', { sur: ['mage'] });
    b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
    advanceTurn(b.getState, b.setState);
    const vues = jouer(b, { de, choix: 'autre' });
    return { frappe: vues.includes('jetDAttaque'), touche: lu(b, 'autre').wounds.current < 60, epargne: lu(b, 'cible').wounds.current === 60, agi: b.getState().battle!.acted };
  };
  it('au début du Round, le Test d’Initiative réussi porte une attaque hors du tour sur la cible choisie ; raté ou hors de portée, rien', () => {
    expect(frapper(1, 6)).toEqual({ frappe: true, touche: true, epargne: true, agi: false });
    const rien = { frappe: false, touche: false, epargne: true, agi: false };
    expect([frapper(99, 6), frapper(1, 12)]).toEqual([rien, rien]);
  });
});

describe('Trollboyaux (ADE II 13 l.107)', () => {
  const guerir = (de: number, plus: Partial<Combatant> = {}) => {
    const b = ouvrir('4e', [mage(), pion('cible', 'groupe', 6, plus), loin()]);
    poserLesBlessures(lu(b, 'cible'), { ...lu(b, 'cible').wounds, current: 20 });
    lancer(b, 'trollboyaux', { sur: ['cible'] });
    const avant = lu(b, 'cible').mutations?.length ?? 0;
    applyLeafOps(b.getState, b.setState, lu(b, 'cible'), { type: 'ops', ops: [{ op: 'heal', amount: 2 }] } as never, { catalogue: cat(b), auteurId: 'mage', idNeuf: b.getState().forgerUnId });
    constaterLesMisesHorsDeCombat(b.getState, b.setState);
    jouer(b, { de });
    for (let i = 0; i < 5; i++) finDuRound(b, { de });
    return { avant, tient: effetsDe(lu(b, 'cible'), 'trollboyaux').some((e) => e.effectId !== 'chair-de-troll'), chair: (lu(b, 'cible').mutations ?? []).map((m) => [m.id, m.horsCompte]) };
  };
  it('des Blessures regagnées, la Résistance ratée laisse une chair de troll qui survit au Sort, une mutation en apparence ; un ogre n’en a pas', () => {
    expect(guerir(99)).toEqual({ avant: 0, tient: false, chair: [['peau-etrange', true]] });
    expect(guerir(1).chair).toEqual([]);
    expect(guerir(99, { groups: ['ogre'] } as never).chair).toEqual([]);
  });
});

describe('Malédiction de malchance au cœur 5e (CRB 072 l.124-128)', () => {
  const viser = (provenance: string) => {
    const b = ouvrir('5e', [mage({ items: [{ ...itemFromTrappingById('dague', idsDeTest), provenance }] as never }), pion('cible', 'ennemis', 20, { fate: 0 }), loin()], true, { walls: Array.from({ length: 11 }, (_, y) => ({ x: 12, y, side: 'E' as const })) });
    const sort = effectiveSpellOf({ spellId: 'malediction-de-malchance', targetId: 'cible' } as Parameters<typeof effectiveSpellOf>[0], lu(b, 'mage'), cat(b))!;
    return { refus: castTargetBlock(b.getState, lu(b, 'mage'), sort, lu(b, 'cible'))?.refus?.motif ?? null, duree: sort.duration };
  };
  it('un bien de la cible la touche derrière un mur, pour des jours ; sans lui, il faut la voir', () => {
    expect(viser('cible')).toEqual({ refus: null, duree: { kind: 'clock', value: { bonusOf: 'force-mentale' }, unite: 'days' } });
    const nu = viser('loin');
    expect([nu.refus, nu.duree]).toEqual(['sansLigneDeVue', expect.not.objectContaining({ unite: 'days' })]);
  });
});

describe('Aspect sublimé (EDOC 103 l.27)', () => {
  const regarder = (de: number, plus: Partial<Combatant> = {}, observateur: Combatant['camp'] = 'groupe') => {
    const b = ouvrir('4e', [mage(plus), pion('beau', observateur === 'groupe' ? 'ennemis' : 'groupe', 7), pion('garde', observateur, 8, plus), loin()]);
    lancer(b, 'aspect-sublime', { sur: ['beau'] });
    imposerLesD100(de);
    ouvrirLesReperages(b.getState, b.setState, lu(b, 'garde'));
    jouer(b, { de });
    return JSON.stringify([b.getState().journal, b.getState().battle!.log]);
  };
  const LOUCHE = '"quoi":"apparenceFardee","nom":"beau"', SORT = '"quoi":"magie","nom":"beau","vents":[],"sort":true';
  it('la Perception réussie dit que quelque chose ne va pas ; avec Seconde vue, qu’un Sort est en place', () => {
    const voyant = { talents: [{ talentId: 'seconde-vue', times: 1 }] } as unknown as Partial<Combatant>;
    const vus = [regarder(1), regarder(99), regarder(1, voyant), regarder(1, {}, 'ennemis')];
    expect(vus.map((j) => [j.includes(LOUCHE), j.includes(SORT)])).toEqual([[true, false], [false, false], [false, true], [false, false]]);
  });
});

describe('Excrétions incontrôlables (AU2 24 l.90)', () => {
  const souffrir = (de: number) => {
    const b = ouvrir('4e', [mage(), pion('cible', 'ennemis', 6), loin()]);
    lesDesA(de, 50, () => lancer(b, 'excretions-incontrolables', { sur: ['cible'], de }));
    return { b, symptomes: (lu(b, 'cible').activeEffects ?? []).flatMap((e) => e.grantedSymptom?.symptom ?? []) };
  };
  it('donne 1d10 moins le Bonus de Force Mentale symptômes, dans l’ordre du livre', () => {
    expect([4, 6, 10].map((de) => souffrir(de).symptomes)).toEqual([[], ['convulsions', 'touxEternuements'], ['convulsions', 'touxEternuements', 'fievre', 'intoxication', 'nausee']]);
  });
  it('ses symptômes pèsent sur la cible comme ceux d’une maladie (LDB 20 l.12-14)', () => {
    const cc = (de: number) => { const { b } = souffrir(de); return testValue(lu(b, 'cible'), { characteristic: 'capacite-de-combat' }, undefined, cat(b)); };
    expect(cc(6) - cc(4)).toBe(-10);
  });
  it('à son terme, les États de ces symptômes s’en vont, les autres restent', () => {
    const { b } = souffrir(10);
    const c = lu(b, 'cible'), ctx = { idNeuf: idsDeTest, auteurId: 'mage', catalogue: cat(b) };
    applyOps(c, [{ op: 'condition', id: { id: 'extenue' }, value: 2 }], { ...ctx, source: { kind: 'symptome', id: 'nausee' } });
    applyOps(c, [{ op: 'condition', id: { id: 'extenue' } }], ctx);
    expect(stacks(c, 'extenue')).toBe(3);
    jouerLesFinsDEffet(b.getState, b.setState, c, removeActiveEffects(c, (e) => e.sourceSpellId === 'excretions-incontrolables', [], cat(b)));
    jouer(b);
    expect([stacks(lu(b, 'cible'), 'extenue'), lu(b, 'cible').activeEffects?.some((e) => e.grantedSymptom) ?? false]).toEqual([1, false]);
  });
});

describe('Malédiction de douleur paralysante (LDB 49 l.50 ; CRB 072 l.114-120)', () => {
  const repiquer = (coeur: '4e' | '5e', focalisation: number, choix: string) => {
    const b = ouvrir(coeur, [mage(), pion('cible', 'ennemis', 7), pion('autre', 'ennemis', 8), loin()]);
    lancer(b, 'malediction-de-douleur-paralysante', { sur: ['cible'], choix: 'corps', de: 1 });
    const [offert] = gestesDesEffets(lu(b, 'mage'), cat(b));
    const s = b.getState(), visees = ciblesDuGesteOffert(s.battle, s.scene, voileDuLieu(s, lu(b, 'mage')), lu(b, 'mage'), offert, cat(b), s.gameTime).map((c) => c?.id);
    const offertes: string[] = [];
    lesDesA(focalisation, focalisation, () => lancerLeGesteOffert(b.getState, b.setState, lu(b, 'mage'), offert, lu(b, 'cible')));
    draineCascade(b.getState, 60, (e) => (e.target == null ? undefined : e.actorId === 'mage' ? focalisation : 99), (e) => { offertes.push(...e.options?.map((o) => o.key) ?? []); return e.options?.some((o) => o.key === choix) ? choix : undefined; });
    return { visees, offertes, sonne: [stacks(lu(b, 'cible'), 'sonne') > 0, stacks(lu(b, 'mage'), 'sonne') > 0] };
  };
  it.each(['4e', '5e'] as const)('au cœur %s, la Focalisation réussie poignarde une autre Localisation de la seule cible, qui résiste elle-même', (coeur) => {
    const autres = ['tete', 'bras-gauche', 'bras-droit', 'jambe-gauche', 'jambe-droite', 'aucune'];
    expect(repiquer(coeur, 1, 'tete')).toEqual({ visees: ['cible'], offertes: autres, sonne: [true, false] });
    expect(repiquer(coeur, 99, 'tete')).toEqual({ visees: ['cible'], offertes: [], sonne: [false, false] });
  });
});

describe('Âme emprisonnée (VDM 57 l.31-33)', () => {
  const rompre = (sort: string) => {
    const b = ouvrir('4e', [mage(), pion('victime', 'ennemis', 6), pion('temoin', 'ennemis', 7), loin()]);
    lancer(b, 'ame-emprisonnee', { sur: ['victime'] });
    emitMiscastTriggered(b.getState, b.setState, lu(b, 'mage'), { sort });
    jouer(b);
    return { morts: ['mage', 'victime', 'temoin'].filter((id) => lu(b, id).dead), fantomes: b.getState().battle!.combatants.filter((c) => c.summon).length };
  };
  it('une Imparfaite de Télépathie brise le réceptacle : la victime meurt, son fantôme se lève ; d’un autre Sort, rien', () => {
    expect(rompre('telepathie')).toEqual({ morts: ['victime'], fantomes: 1 });
    expect(rompre('flechette')).toEqual({ morts: [], fantomes: 0 });
  });
});

describe('Torpeur soporifique (AU2 24 l.102)', () => {
  it.each([[9, 5], [4, 0]])('le d10 à %i : %i États Exténué contre un Bonus de FM de 4', (de, n) => {
    const combat = auCombat({ id: 'e', x: 5, plus: { fate: 0, characteristics: { 'force-mentale': 40, endurance: 30 } } as never });
    incanter(combat, 'torpeur-soporifique', 'e');
    lesDesA(de, de, () => { valider(combat.banc); draineCascade(combat.banc.getState, 40); });
    expect([stacks(combat.qui('e'), 'extenue'), stacks(combat.qui('e'), 'a-terre')]).toEqual([n, n ? 1 : 0]);
  });
});

describe('un soin différé se compte au lanceur et au DR de son lancer (LDB 43 l.20 ; CRB 067 l.245)', () => {
  const soin = (dr: number) => {
    const b = ouvrir('4e', [mage({ characteristics: { 'force-mentale': 40, sociabilite: 60 } } as never), pion('e', 'groupe', 6, { wounds: { ...blessuresDeBase(60), current: 20 }, characteristics: { 'force-mentale': 40, sociabilite: 10 } } as never)], false);
    lancer(b, SOIN_DIFFERE.id, { sur: ['e'], dr });
    return b;
  };
  it('le délai et le soin lisent la Sociabilité du lanceur', () => {
    const b = soin(0);
    attendre(b, 5);
    expect(lu(b, 'e').wounds.current).toBe(20);
    attendre(b, 1);
    expect(lu(b, 'e').wounds.current).toBe(26);
  });
  it('les DR du lancer grossissent le soin', () => {
    const b = soin(4);
    attendre(b, 6);
    expect(lu(b, 'e').wounds.current).toBe(28);
  });
});

describe('un Sort qui dure jusqu’à la fin du prochain Tour de son lanceur (CRB 070 l.347)', () => {
  it('lancé à son Tour, il passe ce Tour et finit au suivant', () => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 6), loin()]);
    const porteurs: string[] = [];
    lancer(b, ETOURDIR.id, { sur: ['e'] });
    for (let i = 0; i < 5; i++) {
      const { round, order, turn } = b.getState().battle!;
      if (lu(b, 'e').activeEffects?.some((x) => x.source?.id === ETOURDIR.id)) porteurs.push(`${round} ${order[turn]}`);
      advanceTurn(b.getState, b.setState);
      jouer(b);
      if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
    }
    expect(porteurs).toEqual(['1 mage', '1 e', '1 loin', '2 mage']);
  });
});
