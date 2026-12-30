/** L'IA et une prière de plusieurs Rounds : la commencer, la tenir, la laisser, par un Miracle de fixture. LDB 43 l.97 ; #8049 */
import { describe, expect, it } from 'vitest';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import type { Banc } from './banc.testkit';
import { incantationLibreVoulue } from './combat/derouleDuTour';
import { buildAiInput } from './combat/vueIA';
import { minutesDePriere } from './effets/soins';
import { decisionNotee } from './monde/ai';
import { tientLeTour } from './monde/combatants';
import { deDeCombat, jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { finDuRound, jouer, lancer, lu, ouvrir, pion, tourDe } from './sortsJoues.testkit';

const ROUNDS = 3;
const priere = (nom: string, soin: number) => sortDeTest(nom, {
  famille: 'invocation', cn: undefined, range: { kind: 'touch' }, target: { kind: 'count', n: 1 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'delayed', interruptible: 'priere', afterRounds: ROUNDS, ops: [{ op: 'heal', amount: soin }] }] } },
} as unknown as Partial<SpellData>);
const GRANDE = priere('grande-priere', 30), PETITE = priere('petite-priere', 1);
const TRAIT = sortDeTest('trait-libre', { missile: true, range: { kind: 'distance', value: 60, unite: 'm' }, target: { kind: 'count', n: 1 } } as unknown as Partial<SpellData>);
poserLesSorts(GRANDE, PETITE, TRAIT);
const LIBRE = { id: 'incantation-libre-de-test', type: 'talents', label: 'Incantation libre', max: 1, test: null, combat: { incantationLibre: { niMax: 5 } }, source: { book: 'livre-de-base', page: 1 } } as never;
poserLeDataset('talents', (livre) => [...livre, LIBRE]);

const EPEE = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
/** Le prêtre et son allié blessé, menés par l'IA, le héros à la colonne `x` ; le tour est au prêtre. */
function pose(x: number, lanceur: Partial<Combatant> = {}): Banc {
  const b = ouvrir('4e', [
    pion('pretre', 'ennemis', 5, {
      skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 50 }, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 50 }], talents: [{ talentId: 'invocation', times: 1 }],
      spells: [GRANDE.id], weapons: [EPEE], movement: 4, ...lanceur,
    } as unknown as Partial<Combatant>),
    pion('blesse', 'ennemis', 6, { wounds: { ...blessuresDeBase(60), current: 10 }, conditions: [{ id: 'inconscient', value: 1 }] } as unknown as Partial<Combatant>),
    pion('heros', 'groupe', x, { weapons: [EPEE] } as unknown as Partial<Combatant>),
  ]);
  deDeCombat(20);
  tourDe(b, 'pretre');
  return b;
}
/** Le même, sa prière `sort` dite au Round d'avant. */
function enPriere(x: number, sort = GRANDE.id, lanceur: Partial<Combatant> = {}): Banc {
  const b = pose(x, { spells: [sort], ...lanceur });
  lancer(b, sort, { sur: ['blesse'], auteur: 'pretre' });
  finDuRound(b, { de: 50 });
  tourDe(b, 'pretre');
  return b;
}
const pesee = (b: Banc) => buildAiInput(lu(b, 'pretre'), b.getState);
const voulue = (b: Banc) => decisionNotee(pesee(b)).action;
const jouerLeTour = (b: Banc): void => {
  jouerLeTourDeLIA(b, 'heros', 'pretre');
  jouer(b, { de: 20 });
  b.jusquA((s) => !tientLeTour(s.battle, 'pretre'));
};
const reste = (b: Banc): number => minutesDePriere(b.getState(), 'pretre');
const DE_PLUS = { activeEffects: [{ label: 'élan', bonus: 0, duration: { scale: 'rounds', left: 9 }, passive: [{ op: 'actionSupplementaire' }] }] } as unknown as Partial<Combatant>;

describe('l’IA commence sa prière', () => {
  it('quand rien ne vaut mieux', () => {
    expect(voulue(pose(29))).toMatchObject({ kind: 'incantation', spell: GRANDE.id, targetId: 'blesse' });
  });
  it('pas au contact d’un adversaire', () => {
    expect(voulue(pose(4))).toMatchObject({ kind: 'melee' });
  });
  it('pas pour ce qui vaut moins que son approche', () => {
    expect(voulue(pose(12, { spells: [PETITE.id] }))).toMatchObject({ kind: 'deplacement' });
  });
});

describe('l’IA tient sa prière', () => {
  it('de tour en tour, jusqu’à ce qu’elle agisse', () => {
    const b = pose(29);
    for (let r = 0; r < ROUNDS; r++) { jouerLeTour(b); finDuRound(b, { de: 50 }); }
    expect([lu(b, 'blesse').wounds.current, reste(b), lu(b, 'pretre').pos]).toEqual([40, 0, { x: 5, y: 5 }]);
  });
  it.each<[string, number, string, string]>([
    ['elle vaut mieux que l’approche', 12, GRANDE.id, 'prier'], ['l’approche vaut mieux', 12, PETITE.id, 'deplacement'], ['un adversaire est au contact', 4, GRANDE.id, 'melee'],
  ])('%s', (_quoi, x, sort, attendu) => {
    expect(voulue(enPriere(x, sort)).kind).toBe(attendu);
  });
  it('sans prendre l’Action de plus qui la romprait', () => {
    const b = pose(29, DE_PLUS);
    jouerLeTour(b);
    expect(reste(b)).toBeGreaterThan(0);
  });
  it('sans l’incantation en Action gratuite qui la romprait', () => {
    const b = enPriere(12, GRANDE.id, { spells: [GRANDE.id, TRAIT.id], talents: [{ talentId: 'invocation', times: 1 }, { talentId: 'incantation-libre-de-test', times: 1 }], advantage: elanFixe(2) } as unknown as Partial<Combatant>);
    const libre = (action: Parameters<typeof incantationLibreVoulue>[3]) => incantationLibreVoulue(b.getState, lu(b, 'pretre'), pesee(b), action);
    expect([libre({ kind: 'fin' })?.spell, libre({ kind: 'prier' })]).toEqual([TRAIT.id, null]);
  });
});
