/** Ce que le chargement de `methodes-d-intrigue.json` refuse. HEPG 51 ; HEPG 52 ; MyEdO/game#7489 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { RUMEUR } from '../../../../engine/methodeDIntrigueDeTest.testkit';
import { parserSousCatalogue } from '../../catalogue/references';
import { schema } from './methodes-d-intrigue';

/** Les fautes de la méthode `m`, chacune à son chemin. */
function fautes(m: object): string[] {
  const r = parserSousCatalogue(schema, [m], catalogueDuProcessus());
  return r.success ? [] : r.error.issues.map((i) => `${i.path.slice(1).join('.')} : ${i.message}`);
}

const [repandre, ecouter] = RUMEUR.actes;
const [murmure, fracas] = RUMEUR.tactiques;
const [curieuse, craintive] = RUMEUR.leviers;
const actes = (...a: object[]) => ({ ...RUMEUR, actes: a });
const issues = (...i: object[]) => actes(repandre, { ...ecouter, issues: i });
const effets = (e: object) => issues({ drMin: 1, label: 'a', effects: e }, { drMax: 0, label: 'b' });

describe('le chargement d’une méthode d’intrigue', () => {
  it('admet une seconde méthode, autre de complexités, de tactiques, d’actes et de démasquage', () => {
    expect(fautes(RUMEUR)).toEqual([]);
  });

  it.each<[string, object, string]>([
    ['un trou de DR', issues({ drMin: 2, label: 'a' }, { drMax: 0, label: 'b' }), 'actes.1.issues : aucune issue au DR +1'],
    ['un recouvrement', issues({ drMin: 0, label: 'a' }, { drMax: 1, label: 'b' }), 'actes.1.issues : 2 issues au DR −0'],
    ['un DR −0 sans issue', issues({ on: 'reussite', drMin: 0, label: 'a' }, { drMax: -1, label: 'b' }), 'actes.1.issues : aucune issue au DR −0'],
    ['une complexité sans issue', issues({ label: 'a', complexite: { id: 'rue' } }), 'actes.1.issues : aucune issue au DR −1, complexité « palais »'],
    ['une tactique sans issue', actes({ ...repandre, issues: repandre.issues.slice(1) }), 'actes.0.issues : aucune issue au DR +0, complexité « rue », tactique « murmure »'],
    ['un acte à Test et à tactique', actes({ ...repandre, test: ecouter.test }), 'actes.0.test : un acte a son Test'],
    ['un acte sans Test', actes({ ...ecouter, test: undefined }), 'actes.0.test : un acte a son Test'],
    ['deux tactiques au même Test', { ...RUMEUR, tactiques: [murmure, { ...fracas, tests: murmure.tests }] }, 'tactiques.1.tests.0 : Test « discretion'],
    ['un Test de tactique sans sujet', { ...RUMEUR, tactiques: [murmure, { ...fracas, tests: [{}] }] }, 'tactiques.1.tests.0 : un Test désigne'],
    ['des leviers à trou', { ...RUMEUR, leviers: [curieuse, { ...craintive, min: 62 }] }, 'leviers : les rangées ne couvrent pas le d100'],
    ['des complications sous 100', { ...RUMEUR, complications: [{ ...RUMEUR.complications[0], max: 99 }] }, 'complications : les rangées ne couvrent pas le d100'],
    ['une tactique de levier absente', { ...RUMEUR, leviers: [curieuse, { ...craintive, tactique: { id: 'nulle' } }] }, 'leviers.1.tactique.id : '],
    ['une complexité d’effet absente', effets({ complexite: { id: 'nulle' } }), 'actes.1.issues.0.effects.complexite'],
    ['une adhésion d’effet absente', effets({ adhesion: { id: 'nulle' } }), 'actes.1.issues.0.effects.adhesion.id : '],
    ['une tactique requise absente', issues({ label: 'a', tactiques: ['nulle'] }), 'actes.1.issues.0.tactiques.0 : '],
    ['des effets vides', effets({}), 'actes.1.issues.0.effects : aucun effet'],
    ['un modificateur nul', effets({ modificateur: { dr: 0, label: 'x' } }), 'actes.1.issues.0.effects.modificateur.dr : '],
  ])('refuse %s', (_, methode, faute) => {
    expect(fautes(methode).some((f) => f.startsWith(faute)), fautes(methode).join('\n')).toBe(true);
  });
});
