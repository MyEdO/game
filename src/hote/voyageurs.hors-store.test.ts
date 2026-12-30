/** LE GROUPE QUI SE COMPOSE EN SCÈNE (MyEdO/game#7801, `voyageurs.ts`) : qui s'offre, puis qui part, chacun à sa fiche et à ses gestes. */
import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { PRETIRE_DE_TEST, poserLesPretires } from '../noyau/creation/pretireDeTest.testkit';
import { idDuPretire } from '../lib/idDeHerosDuRoster';
import type { Entite } from './elements';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import { voyageursEnScene } from './voyageurs';

const LIEU = 'Altdorf', ID = idDuPretire(PRETIRE_DE_TEST.id);
function partie() {
  poserLesPretires();
  return ouvrirLeBanc({ etat: { offreLesPretires: true, tailleDuGroupe: 4 } });
}
const page = (banc: ReturnType<typeof partie>) => {
  const s = banc.getState();
  return voyageursEnScene(s, zonesDeLEcran(s, projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(s), null, null, []), LIEU, () => undefined);
};
const ids = (liste: readonly Entite[]) => liste.map((e) => e.elements.flatMap((x) => (x.type === 'portrait' ? [x.combattant] : []))[0]);
const texte = (e: Entite, id: string) => e.elements.flatMap((x) => (x.type === 'ligne' && x.id === id ? [x.texte] : []))[0];

describe('le groupe qui se compose en scène', () => {
  it('nomme le lieu du départ et compte les places ; nul chef à choisir', () => {
    const { zones, comptes } = page(partie());
    expect([zones['fondation.titre'][0].nom, texte(zones['fondation.titre'][0], 'etape'), zones['fondation.chefs']]).toEqual([LIEU, t('ecran.groupe.quiPart'), []]);
    expect(comptes.effectif).toEqual({ membres: 0, max: 4 });
  });

  it('un pré-tiré montre son métier, son espèce et ce qu’il vaut ; le geste qui le prend vient en dernier', () => {
    const { zones } = page(partie()), offert = zones['fondation.recrues'][ids(zones['fondation.recrues']).indexOf(ID)];
    expect([texte(offert, 'metier'), texte(offert, 'espece')].every(Boolean)).toBe(true);
    expect(offert.elements.some((x) => x.type === 'puce' && x.id.startsWith('profil/'))).toBe(true);
    expect(offert.elements.slice(-1)[0]).toMatchObject({ type: 'bouton', libelle: expect.stringMatching(new RegExp(`^(${t('ecran.groupe.lePrendre')}|${t('ecran.groupe.laPrendre')})$`)), jeu: { type: 'recruterLeHeros' } });
  });

  it('pris, il passe au groupe et ne s’offre plus', () => {
    const banc = partie(), { zones } = page(banc);
    const { jeu } = zones['fondation.recrues'][ids(zones['fondation.recrues']).indexOf(ID)].elements.slice(-1)[0] as unknown as { jeu: { args: Parameters<ReturnType<typeof banc.getState>['recruterLeHeros']> } };
    banc.getState().recruterLeHeros(...jeu.args);
    const apres = page(banc);
    expect([ids(apres.zones['fondation.membres']), ids(apres.zones['fondation.recrues']).includes(ID), apres.comptes.effectif?.membres]).toEqual([[ID], false, 1]);
  });
});
