/**
 * Le dessoûlage, un fait (#4574, #6952, #6849) : la rangée de Dessoûlage validée dit l'ivresse dissipée par le fait
 * `ivresse` −1, sans durée, puis insère la gueule de bois. LDB 09 l.485
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc } from './banc.testkit';
import { catalogueDeTest, REGLES_DE_FAIM_ET_SOIF, REGLES_DE_GUERISON, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { applyOps } from '../engine/ops';
import { nomDe } from '../engine/nom';
import { MINUTES_PER_DAY } from '../engine/clock';
import { avanceEtapeCascade } from './cascade.testkit';
import { ligneDeTexte } from '../engine/journal';
import { t } from '../i18n';

const source = { book: 'livre-de-base', page: 1 };
const catalogue = catalogueDeTest({
  'reglesOptionnelles.json': [
    ...REGLES_DES_FLUX,
    { type: 'reglesOptionnelles', id: 'voyage-privation-de-sommeil', label: 'Privation de sommeil (nuit forcée)', ref: 'LDB 18', group: 'Voyage', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'conserver-les-apparences', label: 'Conserver les apparences', ref: 'LDB 08 l.93-101', group: 'Social', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'marche-tenir-comptes', label: 'Tenir les comptes (Statut)', ref: 'LDB 59 l.9', group: 'Marché', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'entretien-des-animaux-suites', label: 'Suites de la négligence des animaux', ref: 'AA 09 l.15', group: 'Possessions', kind: 'flag', default: true },
    { type: 'reglesOptionnelles', id: 'penurie-d-eau', label: 'Pénurie d’eau', ref: 'LDB 18 l.340', group: 'Voyage', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'animaux-par-soigneur', label: 'Animaux par soigneur', ref: 'AA 09 l.15', group: 'Possessions', kind: 'param', default: 6, min: 1, max: 12 },
    { type: 'reglesOptionnelles', id: 'entretien-des-animaux-laborieux', label: 'Entretien laborieux des animaux', ref: 'AA 09 l.13', group: 'Possessions', kind: 'mode', default: 'off', options: ['off', 'accessible', 'intermediaire'] },
  ],
  'regles.json': [...REGLES_DE_GUERISON, ...REGLES_DE_FAIM_ET_SOIF],
  'skills.json': [{ type: 'skills', id: 'resistance-a-l-alcool', label: 'Résistance à l’alcool (fixture)', characteristic: 'endurance', acces: 'base', source }],
  'stakes.json': ['dessoulage', 'dessoulage-gueule-de-bois'].map((id) => ({ id, type: 'stakes' as const, cascade: 'nuit' as const, label: `Enjeu ${id}`,
    template: 'Enjeu de fixture.', form: 'descripteur' as const, source })),
  'etats.json': [{ type: 'etats', id: 'extenue', label: 'Exténué (fixture)', marqueCouleur: '#ffffff', source }],
});

describe('la rangée de Dessoûlage dit l’ivresse dissipée par son fait (LDB 09 l.485)', () => {
  it('héros ivre sous un −10 CC d’ivresse : le fait ivresse −1 seul, puis la gueule de bois insérée', () => {
    const banc = ouvrirLeBanc({ catalogue });
    const h = combattantDeTest({
      id: 'h1', label: 'Hardi', kind: 'heros', conditions: [], activeEffects: [], advantage: elanFixe(0), wounds: blessuresDeBase(12),
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    });
    applyOps(h, [{ op: 'intoxicate', tantQuIvre: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: -10 }] }],
      { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue });
    expect(h.activeEffects?.map((e) => [e.effectId, e.characteristic, e.bonus])).toEqual([['ivresse', 'capacite-de-combat', -10]]);
    banc.setState({ battle: null, mode: 'exploration', journal: [], pendingCascade: null, pendingRest: null,
      party: [h], gameTime: 0, lastUpkeepDay: 0, lastNightDay: 0 });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const entrees = capterLesEntrees(banc);
    avanceEtapeCascade(banc.getState, (_etape, rangee) => (rangee ? 1 : undefined));
    expect(entrees).toEqual([
      ligneDeTexte(t('roll.dieFixedBy', { name: nomDe(h), n: 1 })),
      { sorte: 'fait', fait: { genre: 'ivresse', cible: 'h1', camp: 'groupe', valeur: -1 }, nom: nomDe(h) },
    ]);
    expect(banc.getState().party[0].activeEffects).toEqual([]);
    expect(banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'dessoulage-gueule-de-bois').map((s) => s.participants!.map((r) => r.id))).toEqual([['h1']]);
  });
});
