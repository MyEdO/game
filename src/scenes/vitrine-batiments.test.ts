import { expect, it } from 'vitest';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { ornementsDuBati, SOUCHE } from '../noyau/monde/volume/ornements';
import { buildVitrineScene } from './vitrine-batiments.testkit';

it('la seule souche de la vitrine est celle du foyer de la forge, assise sur le toit de la forge (MyEdO/game#4797)', () => {
  const cat = catalogueDuBanc();
  const souches = ornementsDuBati(buildVitrineScene(cat), cat).filter((o) => o.prop === SOUCHE.prop);
  expect(souches).toMatchObject([{ id: 'vit-forge-foyer', source: 'souche', nappe: expect.stringContaining('vit-forge') }]);
});
