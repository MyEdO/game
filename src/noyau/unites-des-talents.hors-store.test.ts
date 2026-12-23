/**
 * Le dé des unités qu'un Talent donne à un Test réussi, le même par chaque flux : fenêtre, Activité, étape de cascade,
 * soin, Test étendu, save relue. CRB 021 l.680 ; CRB 038 l.17, l.19 ; CRB 076 l.111-113
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { cibleDe, ISSUE_AVANT_LE_JET } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import { JEU_DE_TEST, JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { jetDeLEtape, jeterLEtape } from './cascade';
import { runFlow } from './combatEffects';
import { jetsEnVue } from './jetsEnVue';
import { rollLine } from './ligneDeJet';
import { testFlow } from './monde/flow';
import { lireSave } from './persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { monoStep } from './rollSeam';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
const talent = (id: string, matches: NonNullable<Talent['test']>['matches']): Talent =>
  ({ id, type: 'talents', label: id, source: { book: 'core-rulebook-5e', page: 1 }, max: 1, test: { matches } });
const TALENTS = [
  talent('aux-unites', [
    { skill: { id: 'escalade' }, donne: 'unites' },
    { skill: { id: 'guerison' }, when: { kind: 'not', of: { kind: 'roundDeCombat' } }, donne: 'unites' },
  ]),
  talent('sans-effet', []),
];
const CAT = catalogueAvec({ 'talents.json': TALENTS }, JEU_DE_TEST_5E.composition);
const ESCALADE = { skill: { id: 'escalade' as const } };
const CAUSE = 'talents/aux-unites';

const heros = (talentId = 'aux-unites'): Combatant => combattantDeTest({
  id: 'h', label: 'H', kind: 'heros', talents: [{ talentId, times: 1 }],
  characteristics: { force: 63, intelligence: 40 }, skills: [{ id: 'guerison', advances: 23, characteristic: 'intelligence' }],
  items: [{ uid: 'b', label: 'Bandage de test', trappingId: 'bandages', kind: 'misc', enc: 0, equipped: false, qualities: [] }],
});
function banque(h: Combatant, cat: Catalogue = CAT): Banc {
  const banc = ouvrirLeBanc({ catalogue: cat, desFixes: true, cadence: 'manuel' });
  banc.setState({ battle: null, mode: 'exploration', party: [h] });
  return banc;
}
afterEach(() => { vi.restoreAllMocks(); });

/** Le DR que le dé `de` laisse à chaque flux, contre une valeur de 63 ; `null` : le Test est raté. */
const FLUX: Record<string, (h: Combatant, de: number) => number | null> = {
  fenetre: (h, de) => {
    const banc = banque(h);
    runFlow(banc.getState, banc.setState, testFlow({ ...ESCALADE, difficulty: 'intermediaire', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    imposerLesD100(de);
    banc.getState().jetLancer('test');
    const p = banc.getState().pendingTest!;
    return p.success ? p.sl : null;
  },
  activite: (h, de) => {
    const banc = banque(h);
    const ligne = rollLine({ actor: h, test: ESCALADE, difficulty: 'intermediaire' }, CAT);
    banc.setState({ pendingActivity: {
      heroId: 'h', kind: 'catalog', label: 'A', skillLabel: 'A', skillValue: 63, difficulty: 'intermediaire', ligne,
      roll: null, target: 63, ...ISSUE_AVANT_LE_JET, teste: ESCALADE,
    } });
    imposerLesD100(de);
    banc.getState().jetLancer('activite');
    const p = banc.getState().pendingActivity!;
    return p.success ? p.sl : null;
  },
  cascade: (h, de) => {
    banque(h);
    const etape = monoStep({
      id: 'e', kind: 'frenesie', label: fixtureText('Étape'), actor: h, ligne: { test: ESCALADE }, difficulty: 'intermediaire',
      stake: stakeRef('flux', 'frenesie-test', undefined, CAT),
    }, CAT)!;
    if (!etape.teste) throw new Error('étape sans Test');
    const r = jeterLEtape(jetDeLEtape(etape), etape, de);
    return r.success ? r.sl : null;
  },
  soin: (h, de) => {
    const { get } = infirmerie(h);
    imposerLesD100(de);
    get().jetLancer('soins');
    const p = get().pendingHeal!;
    return p.success ? p.sl : null;
  },
};

function infirmerie(h: Combatant, cat: Catalogue = CAT) {
  const banc = banque(h, cat);
  const patient = combattantDeTest({
    kind: 'heros', id: 'patient', wounds: blessuresDeBase(24, 2),
    traumas: [{ uid: 'epaule', location: 'brasD', label: 'Épaule de test', drCible: 6 }],
  });
  banc.setState({ party: [h, patient], medic: null });
  banc.getState().ouvrirLeMedecin(patient.id);
  return { banc, get: banc.getState };
}

describe('le même résultat par chaque flux', () => {
  it.each(Object.keys(FLUX))('%s', (flux) => {
    const lu = (de: number, id?: string) => FLUX[flux](heros(id), de);
    expect([7, 47, 41, 40, 78].map((de) => lu(de))).toEqual([7, 7, 2, 2, null]);
    expect([7, 47, 41, 40, 78].map((de) => lu(de, 'sans-effet')), 'sans le Talent').toEqual([6, 2, 2, 2, null]);
  });

  it('la source se voit avant le jet, puis sur le jet posé', () => {
    const { get } = infirmerie(heros());
    expect(cibleDe(get().pendingHeal!).sources).toMatchObject([{ sens: 'unites', cause: CAUSE }]);
    imposerLesD100(47);
    get().jetLancer('soins');
    expect(get().pendingHeal!.sources).toMatchObject([{ cause: CAUSE }]);
    expect(jetsEnVue(get()).find((j) => j.flux === 'soins')?.lignes[0]).toMatchObject({ jet: { d100: 47, dr: 7, reussi: true } });
    expect(t('ecran.jet.unites')).toMatch(/unités/);
  });

  it('le dé fixé avant le jet et la validation du soin gardent les unités (CRB 038 l.17)', () => {
    const { get } = infirmerie(heros());
    get().jetImposerLeResultat('soins', 39);
    expect(get().pendingHeal).toMatchObject({ roll: 39, sl: 9 });
    get().jetValider('soins');
    expect(get().party.find((c) => c.id === 'patient')?.wounds.current).toBe(2 + 4 + 9);
  });

  it('le Test étendu cumule les unités et les +2 DR de sa Difficulté (CRB 076 l.111 ; CRB 024 l.71)', () => {
    for (const [de, cumul] of [[32, 5], [37, 9]] as const) {
      const { get } = infirmerie(heros());
      get().jetRegler('soins', 'mode', 'reeducation');
      get().jetLancer('soins');
      expect(cibleDe(get().pendingSurgery!).sources).toMatchObject([{ cause: CAUSE }]);
      get().jetImposerLeResultat('chirurgie', de);
      const { sl } = get().pendingSurgery!;
      get().jetValider('chirurgie');
      expect(sl, String(de)).toBe(cumul);
      if (get().medic?.surgery) expect(get().medic!.surgery!.cumDR).toBe(cumul);
    }
  });

  it('la 4e lit le même champ', () => {
    const { get } = infirmerie(heros(), catalogueAvec({ 'talents.json': TALENTS }, JEU_DE_TEST.composition));
    get().jetImposerLeResultat('soins', 39);
    expect(get().pendingHeal!.sl).toBe(9);
  });
});

describe('une save prise fenêtre de soin ouverte (CRB 021 l.680)', () => {
  it('se relit au jet près', () => {
    const { banc, get } = infirmerie(heros());
    get().jetImposerLeResultat('soins', 47);
    const pose = structuredClone(get().pendingHeal);
    const texte = sauverLeBanc(banc);
    banc.setState({ pendingHeal: null });
    chargerSurLeBanc(banc, texte);
    expect(get().pendingHeal).toEqual(pose);
    expect(get().pendingHeal).toMatchObject({ sl: 7, sources: [{ sens: 'unites' }] });
  });

  it('au format d’avant (le choix `unitesDuJet`), elle est refusée et dite', () => {
    const { banc } = infirmerie(heros());
    const save = JSON.parse(sauverLeBanc(banc)) as { data: { pendingHeal: object } };
    const ancienne = { ...save, version: '2605974563068927', data: { ...save.data, pendingHeal: { ...save.data.pendingHeal, unitesDuJet: 47 } } };
    expect(lireSave(JSON.stringify(ancienne), null, CAT)).toBe('autreFormat');
  });
});
