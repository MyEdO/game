/**
 * Les parses du moteur et des données jugent sous le catalogue qu'ils reçoivent (#5070, étape E3) : une valeur qui
 * désigne une entrée que seule la suite déclare passe sous le catalogue qui la porte, et se refuse sous celui du
 * processus, qui ne la porte pas.
 */
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDObjet } from '../data';
import { setDataset } from '../data/overrides';
import { tirerAuDe } from '../engine/miscast.testkit';
import { opsDeRetourDEquipage } from './navireOps';
import type { CampaignVessel } from './etat';

const OBJET = 'objet-du-temoin-des-parses-du-moteur';
const ROLE = 'role-du-temoin-des-parses-du-moteur';
const ETAT = 'etat-du-temoin-des-parses-du-moteur';

const composer = () => catalogueAvec({
  'trappings.json': [{ id: OBJET, type: 'trappings', label: 'Objet du témoin', accord: 'masculin', categorie: 'trapping', subType: { id: 'possessions-diverses' }, availability: 'commune', price: { gold: 0, silver: 0, brass: 1 }, source: { book: 'livre-de-base', page: 1 }, qualities: [] }],
  'crew-roles.json': [{ id: ROLE, type: 'crew-roles', label: 'Rôle du témoin', skills: [], profil: { id: 'officier-mer-des-griffes' }, desc: 'Rôle du témoin.' }],
  'etats.json': [{ id: ETAT, type: 'etats', label: 'État du témoin', desc: 'État du témoin.', source: { book: 'livre-de-base', page: 1 }, marqueCouleur: '#123456' }],
});
const CAT = composer();

const IMPARFAITES_LIVREES = [...collectionDuCatalogue('imparfaites', catalogueDuProcessus())];
afterEach(() => { setDataset('imparfaites', IMPARFAITES_LIVREES); });

describe('parses du moteur — chaque id jugé sous le catalogue passé', () => {
  it('idDObjet', () => {
    expect(idDObjet(OBJET, CAT)).toBe(OBJET);
    expect(idDObjet(OBJET, catalogueDuProcessus())).toBeUndefined();
  });

  it('opsDeRetourDEquipage : le rôle débité', () => {
    const avant = { crew: [{ role: ROLE, count: 1 }] } as unknown as CampaignVessel;
    const apres = { crew: [] } as unknown as CampaignVessel;
    expect(opsDeRetourDEquipage(avant, apres, 1, 0, CAT)).toEqual([{ op: 'equipage', delta: 1, role: { id: ROLE } }]);
    expect(opsDeRetourDEquipage(avant, apres, 1, 0, catalogueDuProcessus())).toEqual([{ op: 'equipage', delta: 1 }]);
  });

  it('rollMiscast : les ops de la rangée tirée', () => {
    const [premiere, ...suite] = IMPARFAITES_LIVREES.find((t) => t.id === 'miscast-mineure')!.entries;
    const de = premiere.min;
    if (de === null) throw new Error('miscast-mineure : la première rangée a une borne basse ouverte');
    const entries = [{ ...premiere, ops: [{ op: 'condition' as const, id: { id: ETAT }, value: 1 }] }, ...suite];
    setDataset('imparfaites', IMPARFAITES_LIVREES.map((t) => (t.id === 'miscast-mineure' ? { ...t, entries } : t)));
    expect(tirerAuDe('mineure', de, composer()).ops).toEqual([{ op: 'condition', id: { id: ETAT }, value: 1 }]);
    expect(() => tirerAuDe('mineure', de)).toThrow(ETAT);
  });
});
