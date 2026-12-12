/** #2967 ; LDB 59 l.54, l.60, l.66 ; LDB 62 l.135 ; LDB 73 l.23 */
import { degatsSubis } from '../engine/repair';
import { describe, expect, it } from 'vitest';
import { findTrappingById } from '../data';
import { bourseOf } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { formatMoney, fromBrass, toBrass } from '../engine/money';
import { appraiseEstimate } from '../engine/appraisal';
import { lesDesA } from './battleRng.testkit';
import { t } from '../i18n';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { applyEffects, applyEffectsLoot } from './combatEffects';
import { armurierDuRelais, troquer } from './marchand.testkit';
import { marchandEnVue } from './marchandEnVue';
import { emptyNarratif } from './monde/campaignNarratif';
import { nomDe } from '../engine/nom';
import { texteDe } from '../engine/journal.testkit';
import { catalogueDuBanc } from './banc.testkit';

const CAT = catalogueDuBanc();

const bien = objetDeCampagne({ id: 'lame-du-relais', label: 'Lame du relais', availability: 'commune', price: fromBrass(480) }, CAT);
const relique = objetDeCampagne({ ...bien, id: 'relique-du-relais', label: 'Relique du relais', availability: null }, CAT);
const prothese = objetDeCampagne({ ...findTrappingById('fausse-jambe')!, id: 'jambe-du-relais', label: 'Jambe du relais' }, CAT);

function jouer(...objets: (typeof bien)[]) {
  const hero = combattantDeTest({
    id: 'h', label: 'H', kind: 'heros', items: [], xp: 300,
    skills: [{ id: 'evaluation', characteristic: 'intelligence', advances: 10 }],
  });
  const { get, set, ouvrir } = armurierDuRelais(hero, { ...emptyNarratif(), objets });
  applyEffects(get, set, objets.map(({ id }) => ({ type: 'giveTrapping', objet: { id }, heroId: hero.id })));
  const item = (id: string) => get().party[0].items!.find((it) => it.trappingId === id)!;
  const bourse = () => toBrass(bourseOf(get().party[0]));
  return { get, set, hero, item, bourse, ouvrir };
}

describe('lectures marchandes des possessions de campagne (#2967)', () => {
  it('la vente annonce et crédite le prix de la fiche locale ; une relique hors commerce est refusée', () => {
    const { get, hero, item, bourse, ouvrir } = jouer(bien, relique);
    ouvrir();
    const vente = marchandEnVue(get())!.vente.heros.find(({ id }) => id === hero.id)!.possessions;
    expect(vente).toContainEqual(expect.objectContaining({ uid: item(bien.id).uid, objet: bien.id, gain: fromBrass(120), refus: null }));
    expect(vente.find(({ uid }) => uid === item(relique.id).uid)?.refus).toContain(relique.label);
    get().fenetreChoisir('marchand', 'ajouterALaVente', item(relique.id).uid);
    expect(get().merchant!.sellCart ?? []).toHaveLength(0);
    const avant = bourse();
    get().fenetreChoisir('marchand', 'ajouterALaVente', item(bien.id).uid);
    get().fenetreChoisir('marchand', 'vendre', true);
    expect(bourse() - avant).toBe(120);
    expect(item(bien.id)).toBeUndefined();
    expect(item(relique.id)).toBeDefined();
  });

  it('le troc cède une possession locale et reçoit la dague du stock sans échange d’argent', () => {
    const { get, hero, item, bourse, ouvrir } = jouer(bien);
    ouvrir();
    const avant = bourse();
    const debut = get().journal.length;
    troquer(get, { giveHeroId: hero.id, giveTrappingId: bien.id, getStockId: 'dague' });
    expect(item(bien.id)).toBeUndefined();
    expect(item('dague')?.label).toBe(findTrappingById('dague')!.label);
    expect(get().merchant!.stock).toEqual([{ id: 'dague', qty: 2 }]);
    expect(bourse()).toBe(avant);
    expect(get().journal.slice(debut).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'possession' ? [[e.fait.cible, e.fait.valeur, 'trapping' in e.fait.objet && e.fait.objet.trapping]] : [])),
      'le troc dit le bien cédé et le bien reçu, chez le héros cédant').toEqual([[hero.id, -1, bien.id], [hero.id, 1, 'dague']]);
  });

  /** L'estimation que l'Évaluation réussie de `bien` écrit : le prix et la Disponibilité de sa fiche (LDB 59 l.41). */
  const estimationDuBien = () => {
    const est = appraiseEstimate('commune', 480);
    expect(est, 'une Disponibilité commune s’estime au juste prix').toEqual({ min: 480, max: 480 });
    return t('mf.evaluationValeur', { item: bien.label, range: formatMoney(fromBrass(480)) });
  };

  it('l’évaluation d’une possession locale estime le prix et la disponibilité de sa fiche', () => {
    const { get, item } = jouer(bien);
    get().evaluerLObjet(item(bien.id).uid);
    lesDesA(1, 1, () => get().jetLancer('cascade'));
    get().jetValider('cascade');
    expect(get().journal.map((e) => texteDe(e))).toContain(estimationDuBien());
  });

  it('le butin de campagne est évalué avec la même fiche avant son attribution', () => {
    const { get, set } = jouer(bien);
    applyEffectsLoot(get, set, [{ type: 'giveTrapping', objet: { id: bien.id }, identified: false }], 'Coffre du relais');
    const { uid } = get().pendingLoot!.gear![0];
    get().evaluerLObjet(uid);
    lesDesA(1, 1, () => get().jetLancer('cascade'));
    get().jetValider('cascade');
    expect(get().journal.map((e) => texteDe(e))).toContain(estimationDuBien());
  });

  it('le geste de réparation débite le prix de la fiche de campagne', () => {
    const { get, set, item, bourse, ouvrir } = jouer(bien);
    const abime = item(bien.id);
    set(({ party }) => ({ party: party.map((h) => ({ ...h, items: h.items?.map((it) => it.uid === abime.uid ? { ...it, damageTaken: 1 } : it) })) }));
    ouvrir();
    const avant = bourse();
    get().fenetreChoisir('marchand', 'reparer', abime.uid);
    expect(bourse()).toBe(avant - 48);
    expect(degatsSubis(item(bien.id))).toBe(0);
  });
});

it('une prothèse du narratif acquiert ses paliers et annonce son entraînement complet', () => {
  const { get, hero, item } = jouer(prothese);
  const { uid } = item(prothese.id);
  get().entrainerLaProthese(uid);
  expect(get().party[0].xp).toBe(300);
  expect(get().journal.map((e) => texteDe(e)).slice(-1)[0]).toBe(t('pf.prosthesisNotTrainable', { name: nomDe(hero) }));
  get().equiperLObjet(uid, true);
  get().entrainerLaProthese(uid);
  expect(get().party[0].xp).toBe(200);
  expect(item(prothese.id).prosthesisMoveTrained).toBe(true);
  get().entrainerLaProthese(uid);
  expect(get().party[0].xp).toBe(0);
  expect(item(prothese.id).prosthesisTrained).toBe(true);
  get().entrainerLaProthese(uid);
  expect(get().party[0].xp).toBe(0);
  expect(get().journal.map((e) => texteDe(e)).slice(-1)[0]).toBe(t('pf.prosthesisTrained', { name: nomDe(hero), item: prothese.label }));
});
