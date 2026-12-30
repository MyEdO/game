/** Ce qu'un véhicule du catalogue doit déclarer. SWC 05 l.31-43 ; MDG 54 l.21-37 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import vehiculesJson from '../../../vehicles.json';
import { parserSousCatalogue } from '../../catalogue/references';
import { profilDeTractionSchema } from '../../grammaire/deplacement';
import { schema as vehiculesSchema } from './vehicles';

describe('l’attelage que déclare un véhicule', () => {
  it.each([[{ min: 2, max: 4 }, true], [{ min: 0, max: 2 }, false], [{ min: 3, max: 2 }, false], [{ min: 1.5, max: 2 }, false]])('%o bêtes : admis %s', (betes, admis) => {
    expect(parserSousCatalogue(profilDeTractionSchema, { propulsion: { id: 'attelage' }, betes }, catalogueDuProcessus()).success).toBe(admis);
  });
});

describe('la Manœuvrabilité que déclare un véhicule', () => {
  it('se lit à sa racine, exigée du seul navire', () => {
    const refus = (id: string) => {
      const { manoeuvre: _sans, ...fiche } = vehiculesJson.find((v) => v.id === id)!;
      return parserSousCatalogue(vehiculesSchema, [fiche], catalogueDuProcessus()).error?.issues.map((i) => i.message).filter((m) => m.includes('Manœuvrabilité')) ?? [];
    };
    expect([refus('cogue'), refus('charrette')]).toEqual([['cogue : navire sans Manœuvrabilité'], []]);
  });
});
