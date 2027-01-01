/** LES DÉS QUI NE SONT À AUCUN PERSONNAGE (MyEdO/game#7875) : le jeu qui les jette d'office n'ouvre pas de fenêtre pour eux ; un meneur les garde,
 *  et le dé d'un héros reste à son joueur. */
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { demandeLeJoueur } from '../hote/semaine';
import { fenetreDuJeu } from './combatAuto';
import { startCascade, tirageSansLecture } from './cascade';
import { avanceJusquAuGenre } from './cascade.testkit';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { MELEE, poser } from './combatDeTest.testkit';
import { openAttackCascade } from './combat/attaque';
import { dieStep } from './etapesSansTest';
import { openPartyTest, openSequence } from './rollSeam';
import type { ReglageDuTour } from './tourDeCampagne/etat';
import { etapeDuVentVariable } from './ventVariable';
import { lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const REGLAGE: ReglageDuTour = { duree: MINUTES_PER_DAY, rencontre: 'rencontre', rencontres: 'jouees' };
const DU_MONDE = () => etapeDuVentVariable({ windTickDie: { n: 1, sides: 10 }, windTickThreshold: 1, windTicksPerDay: 1 });
const DU_HEROS = (id = 'du-heros') => { const { kind, label } = DU_MONDE(); return dieStep({ id, kind, label: label!, actorId: 'h', spec: { n: 1, sides: 10 } })!; };

/** Les étapes qui attendent une fenêtre une fois `etape` ouverte sous le réglage `reglage`. */
function ouvertes(etape: ReturnType<typeof DU_MONDE>, reglage: Partial<ReglageDuTour>, gmSeat?: number) {
  banc.setState({ party: [combattantDeTest({ id: 'h', camp: 'groupe' })], battle: null, pendingCascade: null, reglageDuTour: { ...REGLAGE, ...reglage }, net: { ...banc.getState().net, gmSeat } });
  openSequence(banc.getState, banc.setState, { title: fixtureText('Vent'), purpose: 'sequence', steps: [etape] });
  return (banc.getState().pendingCascade?.participants ?? []).map((e) => e.kind);
}

describe('un dé sans personnage', () => {
  it('tombe sans fenêtre dans le jeu qui le jette d’office, et s’ouvre ailleurs', () => {
    expect([ouvertes(DU_MONDE(), { desDuMondeDOffice: true }), ouvertes(DU_MONDE(), {})]).toEqual([[], [DU_MONDE().kind]]);
  });
  it('reste au meneur de la table', () => {
    expect(ouvertes(DU_MONDE(), { desDuMondeDOffice: true }, 0)).toEqual([DU_MONDE().kind]);
  });
});
it('le dé d’un héros reste à son joueur', () => {
  expect(ouvertes(DU_HEROS(), { desDuMondeDOffice: true })).toEqual([DU_MONDE().kind]);
});

it.each([[1, true], [0, false]])('hors combat, le Test d’un meneur se jette sans lui ; raté, il ne l’arrête qu’avec de quoi le relancer (Chance : %i)', (fortune, arrete) => {
  banc.setState({ party: [combattantDeTest({ id: 'h', camp: 'groupe', fortune })], battle: null, pendingCascade: null });
  openPartyTest(banc.getState, banc.setState, { skill: { id: 'ragot' }, actionLabel: fixtureText('Se renseigner'), difficulty: 'intermediaire', stake: combatStakeRef('marchand-ragot', undefined, banc.getState().catalogue) }, 'marchand-ragot');
  const fenetre = () => fenetreDuJeu(banc.getState())!;
  expect(demandeLeJoueur(banc.getState(), fenetre()), 'le dé pas encore jeté').toBe(false);
  imposerLesD100(99);
  const lancer = fenetre().gestes.find((g) => g.verbe === 'jetLancer')!;
  banc.getState().jetLancer(lancer.flux as never, banc.getState().pendingCascade!.participants[0].id);
  expect([banc.getState().pendingCascade!.participants[0].result?.success, demandeLeJoueur(banc.getState(), fenetre())]).toEqual([false, arrete]);
});

describe('en bataille, une table ou un dé nu', () => {
  /** A et B au contact, le jeu réglé par `reglage`. */
  function enBataille(reglage: Partial<ReglageDuTour>) {
    const mk = (id: string, x: number, camp: 'groupe' | 'ennemis') => combattantDeTest({ id, camp, pos: { x, y: 0 }, weapons: [{ ...MELEE, uid: `epee-${id}` }] });
    poser(banc, [mk('h', 0, 'groupe'), mk('e', 1, 'ennemis')], 'h');
    banc.setState({ reglageDuTour: { ...REGLAGE, ...reglage } });
  }
  const courante = () => { const pc = banc.getState().pendingCascade; return pc?.participants[pc.cursor]; };

  it('d’un héros se tire d’office, et la séquence passe les suivants', () => {
    enBataille({ desDuMondeDOffice: true });
    startCascade(banc.getState, banc.setState, { title: fixtureText('Suites'), purpose: 'combat', steps: [DU_HEROS('un'), DU_HEROS('deux')] });
    expect([courante()?.de?.result !== undefined, tirageSansLecture(banc.getState())], 'rien à y lire').toEqual([true, true]);
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCascade).toBeNull();
  });
  it('s’ouvre à son joueur dans un autre jeu', () => {
    enBataille({});
    startCascade(banc.getState, banc.setState, { title: fixtureText('Suites'), purpose: 'combat', steps: [DU_HEROS('un')] });
    expect([courante()?.id, courante()?.de?.result]).toEqual(['un', undefined]);
  });
  it('la Maladresse d’un héros se tire d’office et reste à lire à sa fenêtre', () => {
    enBataille({ desDuMondeDOffice: true });
    openAttackCascade(banc.getState, banc.setState, { attackerId: 'h', targetId: 'e', location: null, result: null, weaponUid: 'epee-h' }, fixtureText('Attaque'), 'action/attaquer');
    expect(courante()?.kind, 'le Test du héros lui reste').toBe('jetDAttaque');
    imposerLesD100(99);
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    expect(avanceJusquAuGenre(banc.getState, 'jetDeMaladresse').table?.result).toBeDefined();
    expect(tirageSansLecture(banc.getState())).toBe(false);
  });
});
