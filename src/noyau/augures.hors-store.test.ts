/** L'Augure hors de sa Compétence : potion, mystracine, liqueur de rêve et Thaumodivinator. VDM 19 l.15, l.60-67, l.96-114 ; LDB 71 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { MINUTES_PER_DAY } from '../engine/clock';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { TIME_COST } from '../engine/timeCost';
import type { Combatant } from '../engine/types';
import { withBourseMoney } from '../engine/bourse';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, type PoseDe } from './cascade.testkit';
import { interludeAuLieu, pratiquer } from './interlude.testkit';
import type { CascadeStep } from './pendings/cascade';
import { hasTalent } from '../engine/canauxDeMagie';

const cat = catalogueDuProcessus();
const LIQUEUR = 'liqueur-de-reve';

/** Les Tests et les choix de Flow de `etapes`, chacun par son libellé et son Test. */
const testsJoues = (etapes: readonly CascadeStep[]): string[] => etapes.flatMap(({ kind, label, rollLabel, difficulty }) =>
  (kind === 'choixDeFlux' ? [`choix ${label}`] : kind === 'testDeScene' || kind === 'testDeclenche' ? [`${label} · ${rollLabel} ${difficulty}`] : []));

/** Un buveur de `id` et son compagnon, à midi du premier jour. */
function buveur(id: string, pour: Partial<Combatant> = {}): { banc: Banc; h: () => Combatant; boire: (poser: PoseDe, voie?: string) => string[] } {
  const objet = { ...garanti(itemFromTrappingById(id, idsDeTest), id, 'objet'), uid: 'x', qty: 4 };
  const un = combattantDeTest({ id: 'h', label: 'h', camp: 'groupe', wounds: blessuresDeBase(20), items: [objet], fate: 2, ...pour });
  const deux = combattantDeTest({ id: 'b', label: 'b', camp: 'groupe', wounds: blessuresDeBase(20) });
  const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [un, deux], gameTime: MINUTES_PER_DAY / 2 } });
  return {
    banc, h: () => garanti(banc.getState().party.find((c) => c.id === 'h'), 'h', 'buveur'),
    boire: (poser, voie) => {
      banc.actions.utiliserLObjet('x');
      const etapes = draineEtapes(banc.getState, 60, poser, (e) => e.options?.find((o) => o.key === voie)?.key);
      return testsJoues(etapes);
    },
  };
}
/** Chaque Test sous `de`, sauf celui dont le libellé contient l'une des clés de `sauf`. */
const tests = (de: number, sauf: Record<string, number> = {}): PoseDe => (e) => (e.target == null ? undefined : Object.entries(sauf).find(([cle]) => e.label?.includes(cle))?.[1] ?? de);

const ALCOOL = 'Liqueur de rêve — Résistance à l\'alcool · Résistance à l\'alcool intermediaire';
const APPEL = 'Liqueur de rêve — entendre l\'appel · Calme accessible';

describe('la liqueur de rêve', () => {
  it('Test d’alcool réussi : ni vision ni Talent, la Corruption et l’appel se jouent quand même. VDM 19 l.100, l.104', () => {
    const { h, boire, banc } = buveur(LIQUEUR);
    expect(boire(tests(1))).toEqual([ALCOOL, APPEL]);
    expect([hasTalent(h(), 'sixieme-sens', cat), h().jauges?.['appel-des-vignobles']]).toEqual([false, undefined]);
    expect(JSON.stringify(banc.getState().journal), 'l’Exposition s’est jouée').toContain('corruption');
  });

  it('raté : ivre, le buveur a les deux Talents, et sa vision est un Test d’Augure sur l’Intelligence. VDM 19 l.101-103', () => {
    const { h, boire } = buveur(LIQUEUR);
    expect(boire(tests(1, { alcool: 95 }), 'vision')).toEqual([ALCOOL, 'choix Que t\'apporte le rêve ?', 'Augure · Intelligence intermediaire', APPEL]);
    expect(['sixieme-sens', 'perception-de-la-magie'].map((id) => hasTalent(h(), id, cat))).toEqual([true, true]);
  });

  it('ou un Point de Chance de plus. VDM 19 l.103', () => {
    const { h, boire } = buveur(LIQUEUR);
    const avant = h().fortune ?? 0;
    boire(tests(1, { alcool: 95 }), 'chance');
    expect(h().fortune).toBe(avant + 1);
  });

  it('l’appel s’entend autant de fois que le Bonus de Force Mentale ; au-delà, un Point de Destin, ou l’on part. VDM 19 l.104', () => {
    const { h, boire } = buveur(LIQUEUR);
    const bonus = Math.floor((h().characteristics['force-mentale'] ?? 0) / 10);
    expect(bonus).toBeGreaterThan(0);
    const appele = tests(1, { appel: 95 });
    const question = 'choix Résister à l\'appel des vignobles ?';
    for (let i = 1; i <= bonus; i++) {
      expect(boire(appele), `appel ${i}`).not.toContain(question);
      expect(h().jauges?.['appel-des-vignobles']?.score).toBe(i);
    }
    expect(boire(appele, 'destin')).toContain(question);
    expect([h().fate, h().retraite]).toEqual([1, undefined]);
  });

  it('qui part quitte le groupe. VDM 19 l.104', () => {
    const { banc, boire } = buveur(LIQUEUR, { jauges: { 'appel-des-vignobles': { score: 9 } } });
    boire(tests(1, { appel: 95 }), 'partir');
    expect(banc.getState().party.map((c) => c.id)).toEqual(['b']);
  });
});

describe('la mystracine et la potion', () => {
  it('s’arrêter sur les visions de la mystracine est un Test d’Intelligence Difficile, une fois par jour. VDM 19 l.15, l.114', () => {
    const { banc, boire } = buveur('mystracine');
    expect(boire(tests(1), 'vision')).toEqual(['choix S\'arrêter sur les visions de la mystracine ?', 'Augure · Intelligence difficile']);
    expect(boire(tests(1), 'vision').filter((l) => l.startsWith('Augure')), 'le même jour').toEqual([]);
    banc.setState({ gameTime: banc.getState().gameTime + MINUTES_PER_DAY });
    expect(boire(tests(1), 'vision'), 'le lendemain').toContain('Augure · Intelligence difficile');
  });

  it('les laisser passer ne jette rien', () => {
    expect(buveur('mystracine').boire(tests(1), 'laisser')).toEqual(['choix S\'arrêter sur les visions de la mystracine ?']);
  });
});

describe('la potion de divination', () => {
  it('sa fin ouvre un Test d’Augure Facile, ici sur l’Intelligence. VDM 75', () => {
    const { banc, boire } = buveur('potion-de-divination');
    expect(boire(tests(1)), 'rien avant sa fin').toEqual([]);
    banc.getState().avancerLeTemps(TIME_COST.combatRound);
    expect(testsJoues(draineEtapes(banc.getState, 60, tests(1)))).toEqual(['Augure · Intelligence facile']);
  });
});

describe('le Thaumodivinator d’Altdorf', () => {
  const consulter = (lettre: boolean): string => {
    const nu = combattantDeTest({ id: 'h', label: 'h', camp: 'groupe', wounds: blessuresDeBase(20), talents: lettre ? [{ talentId: 'lire-ecrire', times: 1 }] : [] });
    const banc = ouvrirLeBanc({ catalogue: cat, graine: 7, desFixes: false, etat: { party: [withBourseMoney(nu, { gold: 5, silver: 0, brass: 0 }, idsDeTest)] } });
    interludeAuLieu(banc, lieuDeTest('altdorf'), 1);
    pratiquer(banc.getState, 'h', 'consulter-le-thaumodivinator');
    const etapes = draineEtapes(banc.getState, 60, tests(1));
    return etapes.filter((e) => e.label === 'Augure').map((e) => `${e.rollLabel} ${e.difficulty}`).join();
  };
  it('Intelligence Accessible pour qui sait lire, Complexe sinon. VDM 19 l.66-67', () => {
    expect([consulter(true), consulter(false)]).toEqual(['Intelligence accessible', 'Intelligence complexe']);
  });
});
