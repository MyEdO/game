/**
 * Le dessoûlage, un fait (#4574, #6952, #6849) : la rangée de Dessoûlage validée fixe l'échéance de l'ivresse à 10 – DR
 * heures et la dit par le fait `ivresse` −1 et son délai ; à cette échéance, l'ivresse part et la gueule de bois du
 * Tableau d'Ivresse se joue. LDB 09 l.483
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc } from './banc.testkit';
import { catalogueDeTest, REGLES_DE_FAIM_ET_SOIF, REGLES_DE_GUERISON, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { nomDe } from '../engine/nom';
import { MINUTES_PER_DAY } from '../engine/clock';
import { avanceEtapeCascade } from './cascade.testkit';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { dePoseDe } from '../engine/journal.testkit';
import type { Combatant } from '../engine/types';
import { drunkCharPenalties } from '../engine/passifsDIvresse';
import { stacks } from '../engine/pionsDEtat';

/** Le malus d'ivresse à l'Intelligence, 0 sans lui. */
const malusDIntelligence = (c: Combatant): number => drunkCharPenalties(c, 'intelligence', catalogue)[0] ?? 0;

const source = { book: 'livre-de-base', page: 1 };
const catalogue = catalogueDeTest({
  'calendarPhases.json': LIVRE_D_AMBIANCE['calendarPhases.json'],
  'reglesOptionnelles.json': [
    ...REGLES_DES_FLUX,
    { type: 'reglesOptionnelles', id: 'voyage-privation-de-sommeil', label: 'Privation de sommeil (nuit forcée)', citation: 'LDB 18', group: 'Voyage', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'conserver-les-apparences', label: 'Conserver les apparences', citation: 'LDB 08 l.93-101', group: 'Social', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'marche-tenir-comptes', label: 'Tenir les comptes (Statut)', citation: 'LDB 59 l.9', group: 'Marché', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'entretien-des-animaux-suites', label: 'Suites de la négligence des animaux', citation: 'AA 66 l.9', group: 'Possessions', kind: 'flag', default: true },
    { type: 'reglesOptionnelles', id: 'penurie-d-eau', label: 'Pénurie d’eau', citation: 'LDB 18 l.338', group: 'Voyage', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'animaux-par-soigneur', label: 'Animaux par soigneur', citation: 'AA 66 l.9', group: 'Possessions', kind: 'param', default: 6, min: 1, max: 12 },
    { type: 'reglesOptionnelles', id: 'entretien-des-animaux-laborieux', label: 'Entretien laborieux des animaux', citation: 'AA 66 l.7', group: 'Possessions', kind: 'mode', default: 'off', options: ['off', 'accessible', 'intermediaire'] },
  ],
  'regles.json': [...REGLES_DE_GUERISON, ...REGLES_DE_FAIM_ET_SOIF],
  'skills.json': [{ type: 'skills', id: 'resistance-a-l-alcool', label: 'Résistance à l’alcool (fixture)', characteristic: 'endurance', acces: 'base', source }],
  'stakes.json': [{ id: 'dessoulage', type: 'stakes', cascade: 'nuit', label: 'Enjeu dessoulage', template: 'Enjeu de fixture.', form: 'descripteur', source }],
  'drunkenness.json': {
    id: 'ivresse', type: 'drunkenness', label: 'Ivresse du témoin', die: { n: 1, sides: 10 }, source,
    characteristics: ['capacite-de-combat', 'capacite-de-tir', 'agilite', 'dexterite', 'intelligence'], malusParEchec: -10, echecsComptes: 3,
    gueuleDeBois: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } },
    entries: [{ id: 'hardiesse', label: 'Hardiesse', issue: 'bravoure', min: 1, max: 10 }],
  },
  'etats.json': [{ type: 'etats', id: 'extenue', label: 'Exténué (fixture)', marqueCouleur: '#ffffff', source }],
});

describe('la rangée de Dessoûlage fixe l’échéance de l’ivresse et la dit par son fait (LDB 09 l.483, #6849)', () => {
  it('au DR 3 : le fait ivresse −1 et ses 7 h ; l’ivresse tient jusqu’à l’échéance, puis part, la gueule de bois jouée', () => {
    const banc = ouvrirLeBanc({ catalogue });
    const h = combattantDeTest({
      id: 'h1', label: 'Hardi', camp: 'groupe', conditions: [], activeEffects: [], advantage: elanFixe(0), wounds: blessuresDeBase(12),
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    });
    applyOps(h, [{ op: 'intoxicate', tantQuIvre: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: -10 }] }],
      { auteurId: null, idNeuf: idsDeTest, catalogue });
    banc.setState({ battle: null, mode: 'exploration', journal: [], pendingCascade: null, pendingRest: null,
      party: [h], gameTime: 0, lastUpkeepDay: 0, lastNightDay: 0 });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const entrees = capterLesEntrees(banc);
    avanceEtapeCascade(banc.getState, (_etape, rangee) => (rangee ? 1 : undefined));
    expect(entrees).toEqual([
      dePoseDe(nomDe(h), 1),
      { sorte: 'fait', fait: { genre: 'ivresse', cible: 'h1', camp: 'groupe', valeur: -1, duree: { minutes: 420 } }, nom: nomDe(h) },
    ]);
    const lu = () => banc.getState().party[0];
    const echeance = banc.getState().gameTime + 420;
    expect(lu().activeEffects?.map((e) => [e.effectId, e.duration])).toEqual([['ivresse', { scale: 'clock', until: echeance }], ['ivresse', { scale: 'clock', until: echeance }]]);
    banc.getState().avancerLeTemps(419);
    expect([malusDIntelligence(lu()), stacks(lu(), 'extenue', catalogue)]).toEqual([-10, 0]);
    banc.getState().avancerLeTemps(1);
    expect([lu().activeEffects, malusDIntelligence(lu()), stacks(lu(), 'extenue', catalogue)]).toEqual([[], 0, 1]);
  });
});
