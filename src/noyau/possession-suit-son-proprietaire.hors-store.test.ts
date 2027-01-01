/**
 * Une possession qui suit son propriétaire (`avec-son-proprietaire`) voyage avec la compagnie de sa place
 * (`compagnieDeLaPossession`, `porteurLocalise`) : celle d'un réserviste d'une autre compagnie n'est pas « ici ».
 * MyEdO/game#5474
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { ciblesDEmbarquement, refusDAcces } from './possessionsFlow';
import { betesHorsRencontre } from './monde/combatants';
import { porteurLocalise } from './monde/carrier';
import { refusDePoser } from './objetsAuSol';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { itemLabel } from '../engine/items/don';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { possessionLabel, type PossessionInput } from '../engine/possession';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { dataLabel } from '../data/schemas/dataLabel';
import { testScene } from '../scenes/scene.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const NAVIRE = idDeFixture('vehicle', 'navire-de-fixture');
const BAGAGE = idDeFixture('trapping', 'bagage-de-fixture');
const OBJET = idDeFixture('trapping', 'objet-de-fixture');
const objet = (id: string, label: string): NonNullable<LivreDeTest['trappings.json']>[number] =>
  ({ id, type: 'trappings', label, accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source: SOURCE });

/** La bête de fixture, un navire et deux objets, déclarés au catalogue de la partie. */
const CAT = catalogueAvec({
  ...LIVRE_DE_LA_BETE,
  'vehicles.json': [{ id: NAVIRE, type: 'vehicles', label: 'Navire de fixture', source: SOURCE, voies: [{ voie: { id: 'maritime' } }] }],
  'trappings.json': [objet(BAGAGE, 'Bagage de fixture'), objet(OBJET, 'Objet de fixture')],
});

const AVEC = { kind: 'avec-son-proprietaire' } as const;
const bete = (ownerId: string, label: string): PossessionInput => ({ ownerId, nature: 'bete', ref: { id: BETE_DE_FIXTURE }, label, location: AVEC, items: [] });
const navire = (ownerId: string): PossessionInput => ({
  ownerId, nature: 'navire', vehicleId: NAVIRE, location: AVEC, items: [],
  jauges: moralDeTest({ score: 0 }),
} as unknown as PossessionInput);

/** Un engagé `g` au groupe, un réserviste `r` de la compagnie « Candidats » ; `g` a un cheval et un poney qui porte un
 *  objet, `r` une mule qui porte un bagage, et un navire. Toutes les entrées sont celles de `CAT`. */
function bancDeDeuxCompagnies() {
  const banc = ouvrirLeBanc({ catalogue: CAT });
  banc.getState().creerLaCompagnie('Candidats');
  const candidats = banc.getState().compagnies.find((c) => c.id !== banc.getState().compagnieDuGroupe)!.id;
  banc.getState().recruterLeHeros(engage('g'));
  banc.getState().recruterLeHeros(engage('r'), candidats);
  banc.actions.lancerLaScene(testScene());
  const cheval = banc.actions.ajouterLaPossession(bete('g', 'Cheval'));
  const mule = banc.actions.ajouterLaPossession({ ...bete('r', 'Mule'), items: [itemFromTrappingById(BAGAGE, idsDeTest, undefined, undefined, CAT)!] });
  banc.actions.ajouterLaPossession(navire('r'));
  const objetDuPoney = itemFromTrappingById(OBJET, idsDeTest, undefined, undefined, CAT)!;
  banc.actions.ajouterLaPossession({ ...bete('g', 'Poney'), items: [objetDuPoney] });
  return { banc, cheval, mule, objetDuPoney };
}

const possession = (banc: ReturnType<typeof ouvrirLeBanc>, uid: string) => banc.getState().possessions.find((p) => p.uid === uid)!;

describe('une possession suit la compagnie de son propriétaire (MyEdO/game#5474)', () => {
  it('la mule d’un réserviste de « Candidats » n’est pas ici : ni accessible, ni destinataire, ni bête hors rencontre, ni posable au sol', () => {
    const { banc, cheval, mule, objetDuPoney } = bancDeDeuxCompagnies();
    const s = banc.getState();
    const laMule = possession(banc, mule);
    expect(refusDAcces(s, possession(banc, cheval))).toBeNull();
    expect(refusDAcces(s, laMule)).toEqual({ motif: 'possessionAilleurs', chose: dataLabel(possessionLabel(laMule)) });
    const poney = s.possessions.find((p) => p.items.some((i) => i.uid === objetDuPoney.uid))!.uid;
    const cibles = gestesDeLObjet(s, poney, objetDuPoney.uid)!.donner!.choix.map(({ cible }) => (cible.nature === 'heros' ? cible.hero.id : cible.possession.uid));
    expect(cibles).toEqual(['g', cheval]);
    expect(betesHorsRencontre(s).map((c) => c.id).sort()).toEqual([cheval, poney].sort());
    const bagage = laMule.items[0];
    expect(refusDePoser(s, bagage.uid)).toEqual({ motif: 'poserHorsDuGroupe', porteur: dataLabel(possessionLabel(laMule)), objet: dataLabel(itemLabel(bagage, CAT)) });
    expect(refusDePoser(s, objetDuPoney.uid)).toBeNull();
  });

  it('le cheval d’un engagé ne s’embarque pas sur le navire d’un réserviste d’une autre compagnie', () => {
    const { banc, cheval } = bancDeDeuxCompagnies();
    expect(ciblesDEmbarquement(banc.getState(), cheval)).toEqual({ cibles: [], refus: { motif: 'aucunNavire' } });
  });

  it('renvoyer le dernier membre de « Candidats » laisse sa mule nulle part', () => {
    const { banc, mule } = bancDeDeuxCompagnies();
    banc.getState().renvoyerLeHeros('r');
    const s = banc.getState();
    const laMule = possession(banc, mule);
    expect(laMule.ownerId).toBe('r');
    expect(porteurLocalise(s, { nature: 'possession', possession: laMule }).location).toBeNull();
    expect(refusDAcces(s, laMule)).toEqual({ motif: 'possessionAilleurs', chose: dataLabel(possessionLabel(laMule)) });
  });

  it('changer de compagnie emmène la mule sans réécrire les possessions', () => {
    const { banc, mule } = bancDeDeuxCompagnies();
    const avant = banc.getState().possessions;
    banc.getState().changerDeCompagnie('r', banc.getState().compagnieDuGroupe);
    const s = banc.getState();
    expect(s.possessions).toBe(avant);
    expect(porteurLocalise(s, { nature: 'possession', possession: possession(banc, mule) }).location).toEqual({ kind: 'avec', compagnie: s.compagnieDuGroupe });
    expect(refusDAcces(s, possession(banc, mule))).toBeNull();
  });
});
