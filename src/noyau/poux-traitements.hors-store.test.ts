/** Les trois traitements des Poux, sur soi, à un allié et à une bête du groupe. MSR 08 l.70 ; LDB 67 l.30, l.46 ; VDM 03 l.693 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { livreAugmente } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { contractDisease, type Disease } from '../engine/disease';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Possession } from '../engine/possession';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { patientDe } from './acteDeSoin';
import { reglerLeSoin, validerLeSoin } from './soin.testkit';

const POUX = 'poux';
const OBJET = 'traitement';
const base = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({ ...base, ...livreAugmente(base, LIVRE_DE_LA_BETE) });

/** L'infirmerie traite `patient` par l'objet du soigneur ; rend le refus de l'ouvrir. */
const administrer = (b: Banc, patient: string) => {
  const { refus } = ditParLeGeste(b, () => b.actions.ouvrirLeMedecin(patient));
  if (refus) return refus;
  reglerLeSoin(b, 'acte', 'remede');
  reglerLeSoin(b, 'fourniture', OBJET);
  validerLeSoin(b);
  return null;
};
const surSoi = (b: Banc) => ditParLeGeste(b, () => b.actions.utiliserLObjet(OBJET)).refus;

const OBJETS = [
  { objet: 'peigne', reste: true },
  { objet: 'couteau-2', reste: true },
  { objet: 'savon', reste: false },
];
const PATIENTS = [
  { patient: 'soigneur', traiter: surSoi, sansPoux: 'consommableSansObjet' },
  { patient: 'allie', traiter: (b: Banc) => administrer(b, 'allie'), sansPoux: 'rienASoigner' },
  { patient: 'chien', traiter: (b: Banc) => administrer(b, 'chien'), sansPoux: 'rienASoigner' },
];
const CAS = OBJETS.flatMap((o) => PATIENTS.map((p) => ({ ...o, ...p })));

/** Le soigneur porte `objet`, et `patient` les maladies `diseases`. */
function partie(objet: string, patient: string, diseases: Disease[]): Banc {
  const du = (id: string) => (id === patient ? diseases : []);
  const chien: Possession = {
    uid: 'chien', nature: 'bete', ownerId: 'soigneur', label: 'Chien', location: { kind: 'avec-son-proprietaire' }, items: [],
    ref: { id: BETE_DE_FIXTURE }, corps: { diseases: du('chien') },
  };
  const item = { ...garanti(itemFromTrappingById(objet, idsDeTest, undefined, undefined, CAT), objet, 'objet du catalogue'), uid: OBJET };
  return ouvrirLeBanc({ catalogue: CAT, etat: {
    party: [
      combattantDeTest({ id: 'soigneur', camp: 'groupe', items: [item], diseases: du('soigneur') }),
      combattantDeTest({ id: 'allie', camp: 'groupe', diseases: du('allie') }),
    ],
    possessions: [chien],
  } });
}
const maladies = (b: Banc, id: string) => (garanti(patientDe(b.getState(), id), id, 'patient').diseases ?? []).map((d) => d.id);
const objets = (b: Banc) => b.getState().party[0]!.items!.map((i) => i.uid);

describe.each(CAS)('$objet sur $patient', ({ objet, reste, patient, traiter, sansPoux }) => {
  it.each([{ phase: 'active', contraction: { incubation: 'instant' } as const }, { phase: 'incubation', contraction: undefined }])('guérit les Poux en phase $phase', ({ phase, contraction }) => {
    const poux = garanti(contractDisease(POUX, contraction, CAT), POUX, 'maladie');
    const b = partie(objet, patient, [poux]);
    expect([poux.phase, maladies(b, patient)], 'prémisse').toEqual([phase, [POUX]]);
    expect(traiter(b)).toBeNull();
    expect(maladies(b, patient)).toEqual([]);
    expect(objets(b)).toEqual(reste ? [OBJET] : []);
  });

  it('refuse un patient sans Poux, l’objet gardé', () => {
    const b = partie(objet, patient, []);
    expect(traiter(b)).toMatchObject({ motif: sansPoux });
    expect(objets(b)).toEqual([OBJET]);
  });
});
