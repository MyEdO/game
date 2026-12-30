/** LE BILAN DE LA ROUTE (MyEdO/game#7967 ; MyEdO/game#6516) : chaque rangée tirée en chemin dit ce qu'elle a coûté. */
import { describe, expect, it } from 'vitest';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { FaitApplique } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { fixtureText } from '../i18n/fixtureText';
import { t } from '../i18n';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { engage } from '../noyau/creation/engagement.testkit';
import type { WorldMap } from '../noyau/worldMap';
import { bilanDeLaRoute } from './bilanDeLaRoute';

const PORT = lieuDeTest('port-du-bilan');
const rangee = (libelle: string) => ({ sorte: 'donnee', cible: { category: 'effectTableRows', id: libelle }, detail: { nature: 'rangeeCommune', jet: 1, libelle } }) as unknown as EntreeDuJournal;
const fait = (nom: string, source: string, f: object) => ({ sorte: 'fait', fait: { cible: nom, camp: 'groupe', ...f } as FaitApplique, nom, source: { libelle: source } }) as EntreeDuJournal;
const coup = (nom: string, source: string, n: number) => fait(nom, source, { genre: 'blessures', valeur: -n, mitigation: 'sans' });
const recit = (texte: string): EntreeDuJournal => ({ sorte: 'narration', texte: fixtureText(texte) });

const epreuves = (entrees: readonly EntreeDuJournal[]) => {
  const banc = ouvrirLeBanc();
  banc.getState().recruterLeHeros(engage('h1'));
  banc.setState((s) => ({
    worldMap: { id: 'carte', label: 'Carte', places: [{ id: PORT, label: 'Port', pos: { x: 0, y: 0 } }], routes: [] } as unknown as WorldMap,
    compagnies: s.compagnies.map((c) => ({ ...c, position: { lieu: PORT } })),
  }));
  return bilanDeLaRoute(banc.getState(), { lieu: undefined, minute: 0 }, entrees).epreuves;
};

describe('le bilan de la route', () => {
  it('la météo ne se lit que le jour où elle blesse', () => {
    const [clement, mauvais] = collectionDuCatalogue('weatherConditions', catalogueDuProcessus());
    const meteo = (id: string) => ({ sorte: 'donnee', cible: { category: 'weatherConditions', id } }) as EntreeDuJournal;
    expect(epreuves([meteo(clement.id), rangee('Brume'), meteo(mauvais.id), coup('Ada', mauvais.label, 9)])).toEqual([
      { nom: 'Brume', dit: t('ecran.depart.sansMal') }, { nom: mauvais.label, dit: t('ecran.depart.blessures', { nom: 'Ada', n: 9 }) },
    ]);
  });

  it('l’avarie du bateau se dit par son nom', () => {
    const [etat] = collectionDuCatalogue('etats', catalogueDuProcessus());
    expect(epreuves([rangee('Mâchoires'), fait('Barque', 'Mâchoires', { genre: 'etat', id: etat.id, valeur: 1 })])).toEqual([{ nom: 'Mâchoires', dit: t('ecran.depart.etat', { nom: 'Barque', etat: etat.label }) }]);
  });

  it('le bateau qui coule le dit, avec ses Blessures', () => {
    expect(epreuves([rangee('Écueil'), coup('Barque', 'Écueil', 7), recit('Barque coule.'), coup('Barque', 'Écueil', 3), recit('Le soir tombe.')]))
      .toEqual([{ nom: 'Écueil', dit: `${t('ecran.depart.blessures', { nom: 'Barque', n: 10 })} · Barque coule.` }]);
  });

  it('une rangée tirée par la précédente se lit avec elle, et ce qui ne touche personne passe sans mal', () => {
    expect(epreuves([rangee('Mal des marais'), rangee('Fièvre'), coup('Ada', 'Fièvre', 1), rangee('Brume'), coup('Ada', 'Faim', 2)])).toEqual([
      { nom: 'Mal des marais', dit: t('ecran.depart.uneBlessure', { nom: 'Ada', n: 1 }) },
      { nom: 'Brume', dit: t('ecran.depart.sansMal') },
    ]);
  });
});
