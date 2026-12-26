/** La garde d'un lieu en vue, et qui de ses gens en armes se rencontre encore. MyEdO/game#7672 */
import { expect, it } from 'vitest';
import { auSiege } from '../hote/geste.testkit';
import { domainesDeLaPartie } from '../hote/domaines';
import { SOLDAT, RESUMEES, enSaison, garnison, guet, partie, sousLesFactionsDeTest, veille } from '../bancDeLaGarde.testkit';
import type { MapPlace } from './worldMap';
import { gardeEnVue, tientSonPoste } from './gardeEnVue';
import { A, B, jouerLesOps } from './tourDeCampagne.testkit';

sousLesFactionsDeTest();

const CHEFS = { garnison: { id: SOLDAT, nom: 'Greta' }, guet: { id: SOLDAT } } as MapPlace['chefs'];
function tenue() {
  const o = enSaison(partie({ [A]: { ...guet(4, garnison(10)), milice: [{ id: SOLDAT, nombre: 80 }] } }, { enceintes: [A], guets: { [A]: veille(4) }, chefs: { [A]: CHEFS } }), 'ete', RESUMEES);
  const groupe = o.partie.etat().compagnieDuGroupe;
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupe }, vers: { lieu: { id: A } } } as never,
    { op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { compagnie: { id: groupe } } } as never);
  return { ...o, groupe };
}

it('les hommes, les chefs et les travaux d’un lieu se lisent au registre ; un lieu qui n’en compte pas n’en dit rien', () => {
  const o = tenue();
  auSiege(o, 'affecterDesHommes', [o.groupe, { profil: SOLDAT, nombre: 3, de: { lieu: A, poste: 'garnison' }, vers: { lieu: A, poste: 'garnison', travail: 'remplir-les-douves' as never } }]);
  const s = o.partie.etat();
  expect(gardeEnVue(s, A)).toMatchObject({
    postes: [{ poste: 'garnison', hommes: 7, auTravail: 3, morts: 0, refuse: false, chef: 'Greta' }, { poste: 'guet', hommes: 4, auTravail: 0 }, { poste: 'milice', hommes: 80 }],
    travaux: [{ faites: 0, journees: 150 }], jauges: [],
  });
  expect(gardeEnVue(s, B)).toEqual({ sue: null, postes: [], travaux: [], jauges: [] });
  const faits = domainesDeLaPartie(s).find((d) => d.id === A)!.faits;
  expect(faits).toContainEqual({ libelle: 'Garnison', valeur: '7 hommes, 3 aux travaux, chef : Greta' });
  expect(faits).toContainEqual({ libelle: 'Remplir les douves', valeur: '0 / 150 journées' });
  o.partie.fermer();
});

it('l’homme de trop quitte la rue quand son poste se dégarnit, et le chef nommé quand il perd sa place', () => {
  const o = tenue();
  const poste = { lieu: A, poste: 'garnison' as const };
  const tient = (rang: number, chef?: true) => tientSonPoste(o.partie.etat(), { ...poste, ...(chef ? { chef } : {}) }, rang);
  expect([tient(0), tient(9), tient(10), tient(0, true)]).toEqual([true, true, false, true]);
  auSiege(o, 'affecterDesHommes', [o.groupe, { profil: SOLDAT, nombre: 9, de: poste, vers: { poste: 'garnison' } }]);
  expect([tient(0), tient(1)]).toEqual([true, false]);
  const s = o.partie.etat();
  const vacant = { ...s, postesDesLieux: { ...s.postesDesLieux, [A]: { chefs: { garnison: { id: SOLDAT, vacantDepuis: s.gameTime } } } } };
  expect(tientSonPoste(vacant, { ...poste, chef: true }, 0)).toBe(false);
  o.partie.fermer();
});
