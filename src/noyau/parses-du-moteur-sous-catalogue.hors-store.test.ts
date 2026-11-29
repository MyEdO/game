/**
 * Les parses du moteur et des données jugent sous le catalogue qu'ils reçoivent (#5070, étape E3) : une valeur qui
 * désigne une entrée que seule la suite déclare passe sous le catalogue qui la porte, et se refuse sous celui du
 * processus, qui ne la porte pas.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDObjet } from '../data';
import { datasetArray, setDataset } from '../data/overrides';
import { rollMiscast } from '../engine/miscast';
import { makeRNG } from '../engine/dice';
import { opsDeRetourDEquipage } from './navireOps';
import type { CampaignVessel } from './etat';

const OBJET = 'objet-du-temoin-des-parses-du-moteur';
const ROLE = 'role-du-temoin-des-parses-du-moteur';
const ETAT = 'etat-du-temoin-des-parses-du-moteur';

const CAT = catalogueAvec({
  'trappings.json': [{ id: OBJET, type: 'trappings', label: 'Objet du témoin', categorie: 'trapping', subType: { id: 'possessions-diverses' }, availability: 'commune', price: { gold: 0, silver: 0, brass: 1 }, source: { book: 'livre-de-base', page: 1 }, qualities: [] }],
  'crew-roles.json': [{ id: ROLE, type: 'crew-roles', label: 'Rôle du témoin', skills: [], profil: { id: 'officier-mer-des-griffes' }, desc: 'Rôle du témoin.' }],
  'etats.json': [{ id: ETAT, type: 'etats', label: 'État du témoin', desc: 'État du témoin.', source: { book: 'livre-de-base', page: 1 }, marqueCouleur: '#123456' }],
});

const MINEURE_LIVREE = [...datasetArray('imparfaiteMineure')];
afterEach(() => { setDataset('imparfaiteMineure', MINEURE_LIVREE); });

describe('parses du moteur — chaque id jugé sous le catalogue passé', () => {
  it('idDObjet', () => {
    expect(idDObjet(OBJET, CAT)).toBe(OBJET);
    expect(idDObjet(OBJET, catalogueDuProcessus())).toBeUndefined();
  });

  it('opsDeRetourDEquipage : le rôle débité', () => {
    const avant = { crew: [{ roleId: ROLE, count: 1 }] } as unknown as CampaignVessel;
    const apres = { crew: [] } as unknown as CampaignVessel;
    expect(opsDeRetourDEquipage(avant, apres, 1, CAT)).toEqual([{ op: 'equipage', delta: 1, role: { id: ROLE } }]);
    expect(opsDeRetourDEquipage(avant, apres, 1, catalogueDuProcessus())).toEqual([{ op: 'equipage', delta: 1 }]);
  });

  it('rollMiscast : les ops de la rangée tirée', () => {
    const [premiere, ...suite] = MINEURE_LIVREE;
    const de = premiere.min;
    if (de === null) throw new Error('miscast-mineure : la première rangée a une borne basse ouverte');
    setDataset('imparfaiteMineure', [{ ...premiere, ops: [{ op: 'condition', id: { id: ETAT }, value: 1 }] }, ...suite]);
    expect(rollMiscast('mineure', makeRNG(1), 0, undefined, de, CAT).ops).toEqual([{ op: 'condition', id: { id: ETAT }, value: 1 }]);
    expect(() => rollMiscast('mineure', makeRNG(1), 0, undefined, de, catalogueDuProcessus())).toThrow(ETAT);
  });
});
