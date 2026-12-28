/** Ce que le groupe trouve à une fouille, en images (`trouvailleEnScene`) : les faits du journal, un gain par chose. MyEdO/game#7875 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuBanc, ouvrirLeBanc } from '../noyau/banc.testkit';
import { ditUnBien, fouilleEnScene, trouvailleEnScene } from './gainsEnScene';
import type { FaitApplique, LigneDuJournal } from '../noyau/index';

const banc = () => {
  const b = ouvrirLeBanc({ catalogue: catalogueDuBanc() });
  b.setState({ party: [combattantDeTest({ id: 'h', label: 'Cobaye' }), combattantDeTest({ id: 'k', label: 'Autre' })] });
  return b.getState();
};
const ligne = (f: Partial<FaitApplique> & { genre: string; valeur: number }): LigneDuJournal =>
  ({ de: 'journal', heure: 0, entree: { sorte: 'fait', fait: { cible: 'h', camp: 'groupe', ...f }, nom: fixtureText('Cobaye') } }) as never;
const vivres = (valeur: number, cible = 'h') => ligne({ genre: 'possession', cible, objet: { trapping: 'ration', nom: fixtureText('Vivres') }, valeur } as never);

describe('fouilleEnScene', () => {
  const tour = (genre: string, compagnie: string, lieu = 'Ruines') =>
    ({ de: 'journal', heure: 0, entree: { sorte: 'tour', fait: { numero: 1, genre, compagnie: { id: compagnie, nom: compagnie }, lieu: { id: lieu, nom: lieu }, rangee: { id: 'r', nom: 'Rangée' } } } }) as never as LigneDuJournal;

  it('dit la fouille des siens, son lieu et ce qu’ils y ont pris, sans ce que gagne une autre bande après eux', () => {
    const s = banc(), nous = s.compagnieDuGroupe;
    const f = fouilleEnScene(s, [vivres(9), tour('fouille', nous), vivres(2), tour('fouille', 'autre', 'Fosse'), vivres(5)]);
    expect([f?.lieu.nom, f?.titre, f?.trouvaille?.gains.map((g) => g.nombre)]).toEqual(['Ruines', 'Rangée', [2]]);
  });
  it('dit une fouille vide, et rien quand les siens n’ont pas fouillé', () => {
    const s = banc();
    expect(fouilleEnScene(s, [tour('fouille', s.compagnieDuGroupe)])).toMatchObject({ trouvaille: null, dits: ['Vos gens repartent les mains vides.'] });
    expect(fouilleEnScene(s, [tour('fouille', 'autre'), vivres(5)])).toBeNull();
  });
});

describe('trouvailleEnScene', () => {
  it('nomme qui a trouvé et réunit chaque chose à son nombre, puis l’argent', () => {
    const t = trouvailleEnScene(banc(), [vivres(4), vivres(6), ligne({ genre: 'argent', valeur: 384 })]);
    expect([t?.par, t?.gains.map(({ nom, nombre, argent }) => [nom, nombre, argent])]).toEqual([{ id: 'h', nom: 'Cobaye' }, [['Vivres', 10, undefined], ['Argent', undefined, { gold: 1, silver: 12, brass: 0 }]]]);
  });
  it('ce que les siens se passent de l’un à l’autre ne compte pas, et sans gain rien ne se dit', () => {
    const t = trouvailleEnScene(banc(), [vivres(4), vivres(-1), vivres(1, 'k')]);
    expect(t?.gains.map((g) => g.nombre)).toEqual([4]);
    const torche = ligne({ genre: 'possession', objet: { trapping: 'torche', nom: fixtureText('Torche') }, valeur: 1 } as never), rendue = ligne({ genre: 'possession', objet: { trapping: 'torche', nom: fixtureText('Torche') }, valeur: -1 } as never);
    expect(trouvailleEnScene(banc(), [vivres(4), torche, rendue])?.gains.map((g) => g.nom), 'gagnée puis perdue').toEqual(['Vivres']);
    expect(trouvailleEnScene(banc(), [vivres(-2), ligne({ genre: 'argent', valeur: -12 })])).toBeNull();
  });
  it('ce que gagne un autre que les siens ne compte pas', () => {
    expect(trouvailleEnScene(banc(), [vivres(2, 'inconnu')])).toBeNull();
    expect(trouvailleEnScene(banc(), [vivres(4), vivres(3, 'inconnu')])?.gains.map((g) => g.nombre)).toEqual([4]);
  });
  it('une ligne du journal dit un bien ou non', () => {
    expect([ditUnBien(vivres(1)), ditUnBien(ligne({ genre: 'blessures', valeur: -1 }))]).toEqual([true, false]);
  });
});
