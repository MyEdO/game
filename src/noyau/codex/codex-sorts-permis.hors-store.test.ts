/** La fiche d'une Carrière dit les seuls Sorts qu'elle laisse apprendre de chaque Talent. CRB 071 l.289 ; VDM 15 l.92-98 */
import { expect, it } from 'vitest';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { documentsDe } from '../../data/schemas/catalogue/catalogue';
import { composerLeJeu } from '../../hote/catalogue';
import { poserLesSorts, sortDeTest } from '../sortDeTest.testkit';
import { codexLookupById } from './registry';

const BORNEE = idDeFixture('career', 'bornee');
const ADMIS = sortDeTest('Admis');
poserLesSorts(ADMIS);
poserLeDataset('careers', (livre) => [...livre, {
  id: BORNEE, type: 'careers', label: 'Bornée', desc: 'Carrière de fixture.', class: { id: 'lettres' }, source: { book: 'livre-de-base', page: 1 },
  talentsBornes: [{ talent: { id: 'magie-des-arcanes', spec: 'metal' }, spells: [ADMIS.id] }],
} as unknown as (typeof livre)[number]]);

it('chaque Talent borné y tient ses Sorts, et l’onglet manque aux autres Carrières', () => {
  const cat = composerLeJeu({ regles: {} });
  const permis = (id: string) => codexLookupById('careers', id, documentsDe(cat), cat)!.tabs!.find((o) => o.title === 'Seuls Sorts permis')?.sections[0].rows;
  expect(permis(BORNEE)).toMatchObject([{ t: 'sub', label: 'Magie des Arcanes (Métal)' }, { t: 'ref', category: 'spells', id: ADMIS.id }]);
  expect(permis('soldat')).toBeUndefined();
});
