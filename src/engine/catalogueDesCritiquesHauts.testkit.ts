/** Le registre minimal commun aux critiques de Tête et Bras. CRB 038 l.104-148 */
import { composer } from '../data/schemas/catalogue/catalogue';
import { BLESSURES_DU_BANC } from './tailles.testkit';
import { REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-des-temoins', page: 1 };
const tailles = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 1, enorme: 1, monstrueuse: 1 };
const livre: LivreDeTest = {
  'sizes.json': { id: 'sizes', type: 'sizes', valeur: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles du témoin',
    blessures: BLESSURES_DU_BANC, cranCRB: tailles, compteAuSurnombre: tailles, shipboardEnc: tailles, vehicleEnc: tailles, footprintSide: tailles },
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'etats.json': ['hemorragique', 'aveugle', 'extenue', 'a-terre', 'inconscient', 'sonne'].map((id) => ({
    id, type: 'etats' as const, label: id, nonCumulable: id === 'a-terre' || id === 'inconscient',
    marqueCouleur: '#603040', source,
  })),
  'traumas.json': [
    { id: 'amputation-plaie', type: 'traumas', label: 'Plaie opérable', desc: 'Plaie du témoin.', source,
      amputation: true, needsSurgery: true },
    { id: 'main-bras-ampute', type: 'traumas', label: 'Membre perdu', desc: 'Membre du témoin.', source,
      amputation: true, effetCrb: { atteinte: 'main', ops: [{ op: 'maxWeaponHands', hands: 1 }] }, ops: [{ op: 'maxWeaponHands', hands: 1 }] },
    { id: 'doigt-ampute', type: 'traumas', label: 'Doigt perdu', desc: 'Perte cumulable du témoin.', source,
      amputation: true, effetCrb: { atteinte: 'doigts', seuilEscalade: 5 }, cumul: { portee: 'localisation', escalade: { atLeast: 4, versTraumaId: 'main-bras-ampute', mode: 'remplace' } } },
  ],
};

export const catalogueDesCritiquesHauts = (coeur: '4e' | '5e') => composer(livre, { coeur, regles: {} });
