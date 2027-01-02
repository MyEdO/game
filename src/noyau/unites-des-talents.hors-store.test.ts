/**
 * Le dé des unités qu'un Talent donne à un Test réussi, le même par chaque flux : fenêtre, étape de cascade,
 * soin, Test étendu, save relue. CRB 021 l.680 ; CRB 038 l.17, l.19 ; CRB 076 l.111-113
 */
import { etapeDuSoinDe, imposerAuSoin, lancerLeSoin, reglerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import { JEU_DE_TEST, JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { jetDeLEtape, jeterLEtape } from './jetDeLEtape';
import { runFlow } from './effets/effets';
import { jetsEnVue } from './jetsEnVue';
import { testFlow } from './monde/flow';
import { lireSave } from './persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { monoStep } from './rollSeam';
import { idDuTest, testOuvert } from './testDeScene.testkit';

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
  id: 'h', label: 'H', camp: 'groupe', talents: [{ id: talentId, times: 1 }],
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
    runFlow(banc.getState, banc.setState, testFlow({ ...ESCALADE, difficulty: 'intermediaire', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    imposerLesD100(de);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    const p = testOuvert(banc.getState())!;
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
    const { banc, get } = infirmerie(h);
    imposerLesD100(de);
    lancerLeSoin(banc);
    const p = soinTenu(get())!;
    return p.success ? p.sl : null;
  },
};

function infirmerie(h: Combatant, cat: Catalogue = CAT) {
  const banc = banque(h, cat);
  const patient = combattantDeTest({
    camp: 'groupe', id: 'patient', wounds: blessuresDeBase(24, 2),
    traumas: [{ uid: 'epaule', location: 'brasD', label: 'Épaule de test', drCible: 6 }],
  });
  banc.setState({ party: [h, patient], medic: null });
  banc.getState().ouvrirLeMedecin(patient.id);
  return { banc, get: banc.getState };
}

/** Les sources que la ligne du soin à l'étape montre. */
const sourcesEnVue = (banc: Banc) => {
  etapeDuSoinDe(banc);
  const ligne = jetsEnVue(banc.getState()).find((j) => j.flux === 'cascade')?.lignes[0];
  return ligne?.genre === 'test' ? ligne.sources : undefined;
};

describe('le même résultat par chaque flux', () => {
  it.each(Object.keys(FLUX))('%s', (flux) => {
    const lu = (de: number, id?: string) => FLUX[flux](heros(id), de);
    expect([7, 47, 41, 40, 78].map((de) => lu(de))).toEqual([7, 7, 2, 2, null]);
    expect([7, 47, 41, 40, 78].map((de) => lu(de, 'sans-effet')), 'sans le Talent').toEqual([6, 2, 2, 2, null]);
  });

  it('la source se voit avant le jet, puis sur le jet posé', () => {
    const { banc, get } = infirmerie(heros());
    expect(sourcesEnVue(banc)).toMatchObject([{ sens: 'unites', cause: CAUSE }]);
    imposerLesD100(47);
    lancerLeSoin(banc);
    expect(sourcesEnVue(banc)).toMatchObject([{ cause: CAUSE }]);
    expect(jetsEnVue(get()).find((j) => j.flux === 'cascade')?.lignes[0]).toMatchObject({ jet: { d100: 47, dr: 7, reussi: true } });
    expect(t('ecran.jet.unites')).toMatch(/unités/);
  });

  it('le dé fixé avant le jet et la validation du soin gardent les unités (CRB 038 l.17)', () => {
    const { banc, get } = infirmerie(heros());
    imposerAuSoin(banc, 39);
    expect(soinTenu(get())).toMatchObject({ roll: 39, sl: 9 });
    validerLeSoin(banc);
    expect(get().party.find((c) => c.id === 'patient')?.wounds.current).toBe(2 + 4 + 9);
  });

  it('le Test étendu cumule les unités et les +2 DR de sa Difficulté (CRB 076 l.111 ; CRB 024 l.71)', () => {
    for (const [de, cumul] of [[32, 5], [37, 9]] as const) {
      const { banc, get } = infirmerie(heros());
      reglerLeSoin(banc, 'acte', 'reeducation');
      lancerLeSoin(banc);
      expect(sourcesEnVue(banc)).toMatchObject([{ cause: CAUSE }]);
      imposerAuSoin(banc, de);
      const { sl } = soinTenu(get())!;
      validerLeSoin(banc);
      expect(sl, String(de)).toBe(cumul);
      if (get().medic?.surgery) expect(get().medic!.surgery!.cumDR).toBe(cumul);
    }
  });

  it('la 4e lit le même champ', () => {
    const { banc, get } = infirmerie(heros(), catalogueAvec({ 'talents.json': TALENTS }, JEU_DE_TEST.composition));
    imposerAuSoin(banc, 39);
    expect(soinTenu(get())!.sl).toBe(9);
  });
});

describe('une save prise fenêtre de soin ouverte (CRB 021 l.680)', () => {
  it('se relit au jet près', () => {
    const { banc, get } = infirmerie(heros());
    imposerAuSoin(banc, 47);
    const pose = structuredClone(soinTenu(get()));
    const texte = sauverLeBanc(banc);
    banc.setState({ pendingCascade: null });
    chargerSurLeBanc(banc, texte);
    expect(soinTenu(get())).toEqual(pose);
    expect(soinTenu(get())).toMatchObject({ sl: 7 });
  });

  it('au format d’avant (le choix `unitesDuJet`), elle est refusée et dite', () => {
    const { banc } = infirmerie(heros());
    const save = JSON.parse(sauverLeBanc(banc)) as { data: object };
    const ancienne = { ...save, version: '2605974563068927', data: { ...save.data, pendingHeal: { unitesDuJet: 47 } } };
    expect(lireSave(JSON.stringify(ancienne), null, CAT)).toBe('autreFormat');
  });
});
