/**
 * CORPS, SELLE, PLAIES ET GESTES QUI LÈVENT, joués : chaque Sort fait ce que son livre annonce. LDB 43 ; LDB 48 ; VDM 06 ; VDM 07 ; VDM 08 ; VDM 10 ;
 * VDM 11 ; PDTC 27 ; LRCC 23 ; MDG 11 ; EDOC 13 ; ADE3 56 ; ADE3 64
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, JEU_DE_TEST_5E, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { applyLeafOps } from './combatEffects';
import {
  advanceTurn,
  applyCast,
  castTargetBlock,
  constaterLesMisesHorsDeCombat,
  effectiveSpellOf,
  etatDeTourNeuf,
  refusDIncanter,
} from './combatFlow';
import { fenetreDIncantation } from './fenetreDIncantation';
import { emptyScene, type Scene } from './monde/scene';
import { discTiles } from './monde/zones';
import { auCombat, incanter, valider } from './optionsDeSurincantation.testkit';
import { fireTriggers } from './triggeredEffects';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ligneDeLocalisationVisee } from '../engine/combat';
import { effectiveChar } from '../engine/characteristics';
import { poserLEtat, purgerLesEtats, stacks, testStatePenaltyParts } from '../engine/conditions';
import { gestesDesEffets } from '../engine/gesteOffert';
import { areGrappling, setGrapple } from '../engine/grapple';
import { applyOps } from '../engine/ops';
import type { CastResult } from '../engine/magic';
import { itemFromTrappingById } from '../engine/items';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nuitDuDormeur } from '../engine/rest';
import { drFixe } from '../engine/tests.testkit';
import { removeSurgicalTrauma } from '../engine/trauma';
import type { Combatant, Weapon } from '../engine/types';
import { testScene } from '../scenes/test-fixture';

type Coeur = '4e' | '5e';
const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, kind: Combatant['kind'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, kind, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { 'force-mentale': 40, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 }, ...plus,
} as Partial<Combatant>);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'heros', 5, plus);
/** Un adversaire hors de cause : le combat ne finit pas sans lui. */
const loin = () => pion('loin', 'ennemi', 29);

function ouvrir(coeur: Coeur, tous: Combatant[], enCombat = true, scene: Partial<Scene> = {}): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1, ...scene }, gameTime: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.kind === 'heros'),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return banc;
}
const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
const cat = (b: Banc) => b.getState().catalogue;
interface Des { de?: number; choix?: string }
const jouer = (b: Banc, { de, choix }: Des = {}): string[] => draineCascade(b.getState, 200, (e) => (e.target != null ? de : undefined), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
interface Lancer extends Des { sur?: string[]; centre?: { x: number; y: number }; rayon?: number; dr?: number; auteur?: string }
/** `auteur` lance `id`, réussi à `dr` DR, et joue ses étapes. */
function lancer(b: Banc, id: string, { sur = ['mage'], centre, rayon = 2, dr = 0, auteur = 'mage', ...des }: Lancer = {}): void {
  const qui = lu(b, auteur);
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: des.choix } as Parameters<typeof effectiveSpellOf>[0], qui, cat(b))!;
  applyCast(b.getState, b.setState, qui, sur.map((x) => lu(b, x)), spell, jet(dr), false, undefined, centre ? { pose: { centre, cases: discTiles(centre, rayon), forme: { kind: 'disque', rayon } } } : {});
  jouer(b, des);
}
/** Le Round finit et le suivant s'ouvre. */
const finDuRound = (b: Banc, des?: Des): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(b.getState, b.setState);
  jouer(b, des);
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
};
const tourDe = (b: Banc, id: string): void => b.setState((s) => ({ battle: { ...s.battle!, ...etatDeTourNeuf(), turn: s.battle!.order.indexOf(id) } }));

const enSelle = (b: Banc, cavalier: string, monture: string): void => {
  lu(b, cavalier).mountId = monture;
  lu(b, monture).riderId = cavalier;
};
const talent = (talentId: string, spec: string) => ({ talents: [{ talentId, spec, times: 1 }] }) as unknown as Partial<Combatant>;

describe('Fauche-démon (LDB 48 l.341)', () => {
  const bannir = (dr: number) => {
    const b = ouvrir('4e', [
      mage(), pion('demon', 'ennemi', 9, { traits: [{ id: 'demoniaque' }] } as never),
      pion('voit', 'ennemi', 11), pion('ailleurs', 'ennemi', 12),
      pion('lumiere', 'heros', 13, talent('magie-des-arcanes', 'lumiere')), loin(),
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
    const b = ouvrir('4e', [mage(), pion('demon', 'ennemi', 9, { traits: [{ id: 'demoniaque' }], dead: true, deces: { genre: 'effet' } } as never), pion('voit', 'ennemi', 11), loin()]);
    constaterLesMisesHorsDeCombat(b.getState, b.setState);
    expect(stacks(lu(b, 'voit'), 'aveugle')).toBe(0);
  });
});

describe('Destrier d’Ombre (LDB 48 l.605 ; VDM 08 l.364)', () => {
  it.each([['ombres', 20], ['feu', -20]] as const)('au Domaine %s, le cavalier du Destrier monte à %i, et lui seul', (spec, ecart) => {
    const b = ouvrir('4e', [mage(talent('magie-des-arcanes', spec)), pion('ami', 'heros', 5), loin()]);
    const monter = (id: string) => testStatePenaltyParts(lu(b, id), 'chevaucher', {} as never, cat(b)).reduce((n, l) => n + l.value, 0);
    const avant = monter('mage'), ami = monter('ami');
    lancer(b, 'destrier-d-ombre');
    const destrier = b.getState().battle!.combatants.find((c) => c.summon)!;
    b.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'mage' ? { ...c, mountId: destrier.id } : c.id === destrier.id ? { ...c, riderId: 'mage', pos: { x: 5, y: 5 } } : c)) } }));
    expect([monter('mage') - avant, monter('ami') - ami]).toEqual([ecart, 0]);
  });
});

describe('Malédiction d’Anraheir (VDM 11 l.376)', () => {
  it.each([[1, 0], [99, 1]] as const)('Chevaucher au dé %i : la monture en fuite garde %i Brisé', (de, brise) => {
    const b = ouvrir('4e', [pion('cavalier', 'heros', 12), pion('cheval', 'heros', 12, { traits: [{ id: 'dresse-monture' }] } as never), pion('sorcier', 'ennemi', 5)]);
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
    const b = ouvrir('4e', [pion('cavalier', 'heros', 12), pion('cheval', 'heros', 12, { traits: [{ id: 'dresse-monture' }] } as never), pion('sorcier', 'ennemi', 5)]);
    lancer(b, 'malediction-d-anraheir', { sur: ['cavalier', 'cheval'], centre: { x: 12, y: 5 }, de: 99, auteur: 'sorcier' });
    expect([stacks(lu(b, 'cheval'), 'brise'), gestesDesEffets(lu(b, 'cavalier')).length]).toEqual([1, 0]);
  });
});

describe('Êtres du dessous (VDM 06 l.403)', () => {
  const engloutir = (forces: [cavalier: number, monture: number], de: number, kind: 'heros' | 'ennemi' = 'heros') => {
    const de100 = (force: number) => ({ characteristics: { force, endurance: 30, 'force-mentale': 40, initiative: 30 } }) as unknown as Partial<Combatant>;
    const b = ouvrir('4e', [pion('mage', kind === 'heros' ? 'ennemi' : 'heros', 5), pion('cavalier', kind, 12, de100(forces[0])), pion('cheval', kind, 12, de100(forces[1])), pion('tiers', kind === 'heros' ? 'ennemi' : 'heros', 25), pion('reste', kind, 28)]);
    enSelle(b, 'cavalier', 'cheval');
    imposerLesD100(de);
    const spell = effectiveSpellOf({ spellId: 'etres-du-dessous' } as Parameters<typeof effectiveSpellOf>[0], lu(b, 'mage'), cat(b))!;
    applyCast(b.getState, b.setState, lu(b, 'mage'), [lu(b, 'cavalier')], spell, jet(0), false, undefined, {});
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
    const b = engloutir([20, 70], 60, 'ennemi');
    expect(lu(b, 'cavalier').activeEffects?.filter((e) => e.retireDuJeu).length ?? 0).toBe(0);
  });
});

describe('Corps de feu (VDM 10 l.342)', () => {
  it.each([[1, true], [99, false]] as const)('au Calme de %i, qui l’empoigne tient sa prise : %s', (de, tient) => {
    const b = ouvrir('4e', [mage(), pion('lutteur', 'heros', 6), loin()]);
    lancer(b, 'corps-de-feu');
    setGrapple(lu(b, 'lutteur'), lu(b, 'mage'));
    poserLEtat(lu(b, 'mage'), 'empetre' as string, 1, cat(b), { auteur: 'lutteur' });
    finDuRound(b, { de });
    expect([areGrappling(lu(b, 'mage'), lu(b, 'lutteur')), stacks(lu(b, 'mage'), 'empetre') > 0, stacks(lu(b, 'lutteur'), 'en-flammes') > 0]).toEqual([tient, tient, true]);
  });
});

describe('Regard lubrique (PDTC 27 l.63)', () => {
  const ARC = { label: 'Arc', type: 'distance', damage: { flat: 0 }, qualities: [] } as unknown as Weapon, EPEE = { label: 'Épée', type: 'melee', damage: { flat: 0 }, qualities: [] } as unknown as Weapon;
  const malus = (b: Banc, cible: string, arme = ARC) => (ligneDeLocalisationVisee(lu(b, 'mage'), lu(b, cible), arme, 'bras-gauche', undefined, cat(b)) as { value: number } | undefined)?.value ?? 0;
  const regarder = () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemi', 7), pion('autre', 'ennemi', 7), loin()]);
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
    const b = ouvrir(coeur, [mage(), pion('e', 'heros', 6), loin()]);
    lesDesA(5, de, () => lancer(b, 'caresse-maudite', { sur: ['e'] }));
    const e = lu(b, 'e');
    expect([e.critEntriesSuffered?.length, (e.traumas ?? []).filter((x) => x.kind === 'fracture').length, stacks(e, 'sonne') > 0]).toEqual([1, 0, true]);
  });
});

describe('Flétrissement (LRCC 23 l.303)', () => {
  const fletrir = (dr: number, plus: Partial<Combatant> = {}) => {
    const b = ouvrir('4e', [mage(), pion('e', 'heros', 6, plus), loin()]);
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
    lesDesA(d10, 1, () => lancer(b, 'larmes-de-shallya', { sur: ['e'] }));
    expect(E(b)).toBe(rendue);
  });
  it('qui survit par le Destin à 1 d’Endurance ne regagne que ce qui lui manque encore', () => {
    const b = fletrir(6, { fate: 1, characteristics: { endurance: 5, 'force-mentale': 40 } } as never);
    nuits(b, 12, 0);
    expect(E(b)).toBe(5);
  });
});

describe('Malédiction de la maîtresse cruelle (MDG 11 l.205)', () => {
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
    const b = ouvrir('4e', [mage(), pion('e', 'heros', 6, { ...PLAIE, ...plus })], false);
    lancer(b, 'caresse-de-rhya', { sur: ['e'], choix });
    return b;
  };
  const attendre = (b: Banc, minutes: number) => { b.getState().avancerLHorloge(minutes); jouer(b); };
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
    const b = soigner('maladie', { diseases: [{ id: 'colique', phase: 'active', symptoms: [], minutesLeft: 1e5, durationMinutes: 1e5, ...(magique ? { magique } : {}) }] } as never);
    attendre(b, 10);
    expect(lu(b, 'e').diseases?.length ?? 0).toBe(reste);
  });
  it('une maladie contractée par un Sort est dite magique', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'heros', 6)], false);
    applyLeafOps(b.getState, b.setState, lu(b, 'e'), { type: 'ops', ops: [{ op: 'contractDisease', disease: { id: 'colique' } }], source: { kind: 'sort', id: 'fletrissement' } } as never, { catalogue: cat(b), auteurId: 'mage', idNeuf: b.getState().forgerUnId, caster: lu(b, 'mage') } as never);
    jouer(b);
    expect(lu(b, 'e').diseases?.map((d) => d.magique)).toEqual([true]);
  });
});

describe('Fléau de la chair (PDTC 27 l.222)', () => {
  const chair = (b: Banc) => (lu(b, 'e').traumas ?? []).filter((x) => x.traumaId === 'excroissances-de-chair');
  const FLEAU = 'spells/fleau-de-la-chair';
  const fleau = (plus: Partial<Combatant> = {}) => {
    const b = ouvrir('4e', [mage(), pion('e', 'heros', 9, plus), loin()]);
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
    lancer(b, 'larmes-de-shallya', { sur: ['e'] });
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

describe('Esclave des Ténèbres (EDOC 13 l.339)', () => {
  it.each([[1, 'destin', 0, false], [1, 'succomber', 1, true], [0, 'succomber', 0, true]] as const)('à %i Point de Destin, « %s » : il en reste %i, possédé : %s', (fate, choix, reste, possede) => {
    const b = ouvrir('4e', [pion('mage', 'ennemi', 5, { characteristics: { 'force-mentale': 90 } } as never), pion('e', 'heros', 6, { fate, characteristics: { 'force-mentale': 5 } } as never), loin()]);
    lancer(b, 'esclave-des-tenebres', { sur: ['e'], de: 50, choix });
    expect([lu(b, 'e').fate, (lu(b, 'e').traits ?? []).some((x) => x.id === 'demoniaque')]).toEqual([reste, possede]);
  });
});

const effetsDe = (c: Combatant, id: string) => (c.activeEffects ?? []).filter((e) => e.effectId === id || e.sourceSpellId === id);

describe('Obsession (EDOC 13 l.355)', () => {
  const sortDe = (b: Banc) => effectiveSpellOf({ spellId: 'obsession' } as Parameters<typeof effectiveSpellOf>[0], lu(b, 'mage'), cat(b))!;
  const obseder = () => {
    const b = ouvrir('4e', [mage(), pion('h', 'heros', 6, { characteristics: { endurance: 40 }, items: [{ ...itemFromTrappingById('dague', idsDeTest)!, uid: 'dague' }] } as never)], false);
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

describe('Parole de Tzeentch (EDOC 13 l.528)', () => {
  it('à la Maladresse, l’Ambition à court terme se ferme pour 1d10 semaines, le Sort levé', () => {
    const b = ouvrir('4e', [mage({ characteristics: { 'force-mentale': 40, intelligence: 90 } } as never), pion('e', 'heros', 6, { characteristics: { intelligence: 5, endurance: 30, 'force-mentale': 40 } } as never), loin()]);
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

describe('Projection astrale (VDM 07 l.445)', () => {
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
    jouer(b, { choix: 'rester' });
    expect([effetsDe(lu(b, 'mage'), 'projection-astrale').length, b.getState().pendingCorruption ? 1 : 0]).toEqual([0, exposition]);
  });
  it.each([['revenir', 0], ['rester', 1]] as const)('en campagne, le lanceur choisit de « %s » : %i exposition', (choix, exposition) => {
    const b = ouvrir('4e', [mage(), pion('h', 'heros', 6)], false);
    lancer(b, 'projection-astrale');
    b.getState().avancerLHorloge(5 * 60);
    jouer(b, { choix });
    expect([effetsDe(lu(b, 'mage'), 'projection-astrale').length, b.getState().pendingCorruption ? 1 : 0]).toEqual([0, exposition]);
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
    geste(b, 'mage', 'pustule-toxique');
    expect(refusDuSort(b, 'pustule-toxique')).toBeNull();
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

describe('Transe ambrée (VDM 11 l.436)', () => {
  const transe = (kind: Combatant['kind'], options: string[]) => {
    const combat = auCombat({ id: 'c', x: 3, kind }, { id: 'loin', x: 12 });
    const { banc: b } = combat;
    b.setState((st) => ({ gameTime: st.gameTime + 3 * 1440 }));
    incanter(combat, 'transe-ambree', 'c');
    b.getState().jetRegler('incantation', 'optionsDeSurincantation', options.map((o) => `spells:transe-ambree:${o}`));
    const offre = fenetreDIncantation(b.getState())!.options!.options.map((o) => o.refus?.motif ?? null);
    valider(b);
    jouer(b, { de: 99 });
    const fins = (combat.qui('c').activeEffects ?? []).flatMap((e) => (e.duration.scale === 'clock' ? [(e.duration.until - b.getState().gameTime) / 1440] : []));
    return { offre, jours: fins.length ? Math.max(...fins) : undefined };
  };
  it('hiberner est gratuit et dure jusqu’au prochain équinoxe ou solstice, au seul gré d’une cible volontaire', () => {
    const [sans, avec, hostile] = [transe('heros', []), transe('heros', ['hibernation']), transe('ennemi', ['hibernation'])];
    expect([sans.offre, avec.offre, hostile.offre]).toEqual([[null], [null], ['conditionDOptionNonTenue']]);
    expect([sans.jours! < 1, avec.jours! > 1 && avec.jours! <= 101, hostile.jours === undefined || hostile.jours < 1]).toEqual([true, true, true]);
  });
});
