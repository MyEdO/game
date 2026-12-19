/** CRB 021 l.5+680, CRB 038 l.17+23+142+192 ; LDB 10 l.184. */
import { expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasSurgerySkill } from '../engine/healing';
import { talentTestSLBonus } from '../engine/magic';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { drDuSoin, unitesOffertes } from './drDuSoin';
import { jetsEnVue } from './jetsEnVue';
import { fenetreDuDRDuSoin } from './soin';

const TALENT_AUX_UNITES = 'soin-aux-unites-de-la-fixture';

function infirmerie(catalogue = catalogueDuJeu5e(), talentId: string | null = 'chirurgie') {
  const banc = ouvrirLeBanc({ catalogue, desFixes: true, cadence: 'manuel' });
  const doc = combattantDeTest({
    kind: 'heros', id: 'doc', characteristics: { intelligence: 40 },
    skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }],
    talents: talentId ? [{ talentId, times: 1 }] : [],
    items: [{ uid: 'b', label: 'Bandage de test', trappingId: 'bandages', kind: 'misc', enc: 0, equipped: false, qualities: [] }],
  });
  const patient = combattantDeTest({ kind: 'heros', id: 'patient', wounds: blessuresDeBase(24, 2) });
  banc.setState({ battle: null, mode: 'exploration', party: [doc, patient], medic: null });
  const get = banc.getState;
  get().ouvrirLeMedecin(patient.id);
  return { banc, get, doc, patient };
}

it('le Talent composé garde la chirurgie et laisse le DR de réussite par niveau au LDB', () => {
  const { doc } = infirmerie();
  const crb = catalogueDuJeu5e();
  const ldb = catalogueDuBanc();
  const chirurgie = entreeDe('talents', 'chirurgie', crb);
  expect(chirurgie).toMatchObject({ max: 1, source: { book: 'core-rulebook-5e', page: 127 } });
  expect(chirurgie).not.toHaveProperty('test');
  for (const cat of [crb, ldb]) {
    expect(hasSurgerySkill(doc, cat)).toBe(true);
    expect(talentTestSLBonus(doc, { skill: { id: 'guerison' } }, () => true, cat)).toBe(cat === crb ? 0 : 1);
  }
});

it.each([39, 30])('le choix au dé %i est réversible, persiste et remplace les DR à la validation', (de) => {
  const { get, banc } = infirmerie();
  expect(fenetreDuDRDuSoin(get())).toBeNull();
  get().jetImposerLeResultat('soins', de);
  const p = get().pendingHeal!;
  expect(p.success).toBe(true);
  expect(fenetreDuDRDuSoin(get())?.unites).toMatchObject({ choisie: false, options: [{ valeur: false }, { valeur: true }] });
  get().jetRegler('soins', 'unites', true);
  expect(fenetreDuDRDuSoin(get())?.unites.choisie).toBe(true);
  expect(drDuSoin(get().pendingHeal!)).toBe(de % 10);
  get().jetRegler('soins', 'unites', false);
  expect(drDuSoin(get().pendingHeal!)).toBe(p.sl);
  get().jetRegler('soins', 'unites', true);
  banc.setState(structuredClone({ pendingHeal: get().pendingHeal }));
  expect(jetsEnVue(get()).find((j) => j.flux === 'soins')?.lignes[0]).toMatchObject({ jet: { d100: de, dr: de % 10, reussi: true } });
  get().jetValider('soins');
  expect(get().party.find((c) => c.id === 'patient')?.wounds.current).toBe(2 + 4 + de % 10);
});

it('la quatrième édition, un soigneur sans le Talent et un échec ferment le choix', () => {
  for (const [cat, talent, de] of [[catalogueDuBanc(), 'chirurgie', 39], [catalogueDuJeu5e(), null, 39], [catalogueDuJeu5e(), 'chirurgie', 98]] as const) {
    const { get } = infirmerie(cat, talent);
    get().jetImposerLeResultat('soins', de);
    expect(get().pendingHeal?.roll).toBe(de);
    expect(fenetreDuDRDuSoin(get())).toBeNull();
    get().jetRegler('soins', 'unites', true);
    expect(get().pendingHeal?.unitesDuJet).toBeUndefined();
  }
});

/** Le champ décide, pas le cœur : au cœur 4e, un Talent de fixture qui déclare `soinAuxUnites` ouvre le choix. */
it('au cœur 4e, le Talent qui déclare les unités du dé au soin ouvre le choix', () => {
  const cat = catalogueAvec({ 'talents.json': [{
    id: TALENT_AUX_UNITES, type: 'talents', label: 'Soin aux unités de la fixture', desc: 'Texte.', source: sourceDuCoeur('4e'), max: 1, test: null,
    combat: { soinAuxUnites: true },
  }] }, catalogueDuBanc().composition);
  const { get } = infirmerie(cat, TALENT_AUX_UNITES);
  get().jetImposerLeResultat('soins', 39);
  expect(unitesOffertes(get(), get().pendingHeal)).toBe(9);
});

it('le choix est réservé à Guérison hors combat et au dé effectivement retenu', () => {
  const { get } = infirmerie();
  get().jetImposerLeResultat('soins', 39);
  get().jetRegler('soins', 'unites', true);
  const p = get().pendingHeal!;
  expect(unitesOffertes(get(), { ...p, test: 'soin-aux-animaux' })).toBeNull();
  expect(unitesOffertes(get(), { ...p, test: 'dexterite' })).toBeNull();
  expect(drDuSoin({ ...p, roll: 38 })).toBe(p.sl);
  const combatants = get().party;
  expect(unitesOffertes({ ...get(), battle: {
    combatants, order: combatants.map((c) => c.id), round: 1, turn: 0, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } }, p)).toBeNull();
});

/** CRB 076 l.111 */
it.each([[32, 2], [22, 5]])('les unités choisies du dé %i alimentent le cumul du Test étendu de Guérison de %i', (de, cumul) => {
  const { get, banc, doc, patient } = infirmerie();
  patient.traumas = [{ uid: 'epaule', location: 'brasD', label: 'Épaule de test', drCible: 6 }];
  banc.setState({ party: [doc, patient], medic: { patientId: patient.id }, pendingHeal: null });
  get().jetRegler('soins', 'mode', 'reeducation');
  get().jetLancer('soins');
  get().jetImposerLeResultat('chirurgie', de);
  expect(fenetreDuDRDuSoin(get())?.unites.geste).toMatchObject({ flux: 'chirurgie', reglage: 'unites' });
  get().jetRegler('chirurgie', 'unites', true);
  get().jetValider('chirurgie');
  expect(get().medic?.surgery).toMatchObject({ cumDR: cumul, last: { sl: de % 10 } });
});
