/**
 * LE NIVEAU D'UN ÉTABLISSEMENT (MyEdO/game#5479) : une sorte déclare ses niveaux (`lieux-services.json`), l'établissement
 * porte le niveau atteint dans la carte de l'état, et l'offre qui développe, au prix du niveau suivant (argent et objets,
 * tout ou rien), joue l'Effet `developper`, refusé avant tout paiement sur un prérequis faux. Ce qu'un niveau apporte se
 * lit par `placeServices`, du niveau 1 au niveau atteint ; le niveau se sauve et se juge à la porte de sauvegarde.
 * `docs/plans/2026-12-01-lieu-unique.md` § 3.3
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { OFFRE_QUI_DEVELOPPE, placeServices, type WorldMap } from './worldMap';
import { niveauDe, refusDeDevelopper } from './developpement';
import { fixtureText } from '../i18n/fixtureText';
import { refusDePrendreLOffre } from './lieuFlow';
import { runFlow } from './effets/effets';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ecrireActeur } from './monde/combatants';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { prixHorsChoix, refusDuPrix } from './bourseFlow';
import { toBrass } from '../engine/money';
import { avecObjet } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { unitesDuTrapping } from '../engine/items/inventaire';
import { catalogueDu } from '../engine/catalogueDu';
import { lireSave } from './persistance/save';
import { sauverLeBanc } from './persistance/save.testkit';
import { garanti } from '../lib/garanti';
import { emptyScene } from './monde/sceneNeuve';

const BOIS = 'bois-de-test';
const SORTE = 'relais-de-test';
const CHARTE = 'charte-de-test';
const source = { book: 'livre-de-base', page: 302 };
const CATALOGUE = catalogueAvec({
  'trappings.json': [{
    type: 'trappings', id: BOIS, label: 'Bois de test', accord: 'masculin', categorie: 'trapping', subType: { id: 'vetements-et-accessoires' }, qualities: [],
    availability: 'commune', price: { gold: 0, silver: 1, brass: 0 }, source,
  }],
  'lieux-services.json': [{
    id: SORTE, type: 'lieux-services', label: 'Relais de test', hebergement: true,
    niveaux: [
      { price: { montant: { brass: 100 }, payeur: 'groupe' }, apporte: { rest: { qualiteDuRepos: 'grande' } }, source },
      { price: { montant: { brass: 200 }, objets: [{ objet: { id: BOIS }, count: 2 }], payeur: 'groupe' }, prerequis: { kind: 'flag', expr: CHARTE }, source },
    ],
  }],
} as never);
const BOURG = lieuDeTest('bourg');
const RELAIS = etablissementDeTest('relais');
const REF = { lieu: BOURG, etablissement: RELAIS };

const carte = (): WorldMap => ({
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' },
    services: [{ id: RELAIS, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'Le relais' }],
  }],
});

/** Le groupe au bourg, l'écran du lieu ouvert, son meneur à 2 CO et `bois` unités de bois. */
function monter(bois: number): Banc {
  resetSceneRegistry();
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  const place = emptyScene('place', 6, 6);
  place.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  banc.getState().fixerLeGroupe(tousLesHerosDeScenario(idsDeTest));
  banc.getState().chargerLeProjet({ scenes: [place], entryId: 'place', worldMap: carte(), projet: null });
  const meneur = banc.getState().party[0].id;
  banc.setState((s) => ecrireActeur(s, s.party.map((h) => h.id), (h) => {
    let c = withBourseMoney(h, h.id === meneur ? { gold: 2, silver: 0, brass: 0 } : { gold: 0, silver: 0, brass: 0 }, idsDeTest);
    if (h.id === meneur) for (let i = 0; i < bois; i++) c = avecObjet(c, itemFromTrappingById(BOIS, idsDeTest, undefined, undefined, CATALOGUE)!, CATALOGUE);
    return c;
  }));
  banc.getState().ouvrirLeLieu();
  return banc;
}

const relais = (banc: Banc) => garanti(placeServices(banc.getState().worldMap!.places[0], undefined, catalogueDu(banc.getState())).find((sv) => sv.id === RELAIS), RELAIS, 'relais');
const bourse = (banc: Banc) => banc.getState().party.reduce((n, h) => n + toBrass(bourseOf(h)), 0);
const bois = (banc: Banc) => unitesDuTrapping(banc.getState().party, BOIS);
const developper = (banc: Banc) => banc.getState().prendreLOffre(RELAIS, OFFRE_QUI_DEVELOPPE);

describe('le niveau d’un établissement, monté par l’offre qui le développe', () => {
  it('au niveau 0, l’établissement offre de développer au coût du niveau 1 ; pris, il y monte et le niveau apporte sa qualité de repos', () => {
    const banc = monter(0);
    expect([niveauDe(banc.getState(), REF), relais(banc).rest?.quality]).toEqual([0, 'normale']);
    expect(relais(banc).offres.find((o) => o.id === OFFRE_QUI_DEVELOPPE)?.price).toEqual({ montant: { brass: 100 }, payeur: 'groupe' });
    developper(banc);
    expect([niveauDe(banc.getState(), REF), relais(banc).rest?.quality, bourse(banc)]).toEqual([1, 'grande', 380]);
  });

  it('un prérequis faux refuse l’offre avant tout paiement ; vrai, le coût court en objets la refuse encore, tout ou rien', () => {
    const banc = monter(1);
    developper(banc);
    expect(refusDePrendreLOffre(banc.getState(), RELAIS, OFFRE_QUI_DEVELOPPE)).toEqual({ motif: 'prerequisNonRempli' });
    developper(banc);
    expect([niveauDe(banc.getState(), REF), bourse(banc), bois(banc)]).toEqual([1, 380, 1]);
    banc.setState((s) => ({ flags: { ...s.flags, [CHARTE]: true } }));
    expect(refusDePrendreLOffre(banc.getState(), RELAIS, OFFRE_QUI_DEVELOPPE)).toEqual({ motif: 'paiementEnObjetsRefuse', objet: 'Bois de test', n: 2, stock: 1 });
    developper(banc);
    expect([niveauDe(banc.getState(), REF), bourse(banc), bois(banc)]).toEqual([1, 380, 1]);
  });

  it('au dernier niveau, payé en argent et en objets, la qualité apportée reste et l’offre qui développe disparaît', () => {
    const banc = monter(2);
    banc.setState((s) => ({ flags: { ...s.flags, [CHARTE]: true } }));
    developper(banc);
    developper(banc);
    expect([niveauDe(banc.getState(), REF), relais(banc).rest?.quality, bourse(banc), bois(banc)]).toEqual([2, 'grande', 180, 0]);
    expect(relais(banc).offres.map((o) => o.id)).not.toContain(OFFRE_QUI_DEVELOPPE);
  });

  it('le refus de développer dit sa raison : prérequis faux, plus haut niveau atteint, lieu qui n’est pas un établissement', () => {
    const banc = monter(2);
    developper(banc);
    const auPrerequis = refusDeDevelopper(banc.getState(), REF);
    banc.setState((s) => ({ flags: { ...s.flags, [CHARTE]: true } }));
    developper(banc);
    expect([auPrerequis, refusDeDevelopper(banc.getState(), REF), refusDeDevelopper(banc.getState(), { lieu: BOURG })])
      .toEqual([{ motif: 'prerequisNonRempli' }, { motif: 'etablissementAcheve', qui: fixtureText('Le relais') }, { motif: 'pasUnEtablissement' }]);
  });

  it('joué dans une séquence, l’Effet relit son refus : un prérequis faux ou le plus haut niveau laisse le niveau où il est', () => {
    const banc = monter(0);
    const etape = { kind: 'effet', effet: { type: 'developper', target: { lieu: { id: BOURG }, etablissement: { id: RELAIS } } } } as const;
    const sequence: FlowDeScene = { kind: 'sequence', etapes: [etape, { kind: 'effet', effet: { type: 'setFlag', flag: 'temoin', value: true } }] };
    runFlow(banc.getState, banc.setState, sequence);
    runFlow(banc.getState, banc.setState, sequence);
    expect([niveauDe(banc.getState(), REF), banc.getState().flags.temoin]).toEqual([1, true]);
    banc.setState((s) => ({ flags: { ...s.flags, [CHARTE]: true } }));
    runFlow(banc.getState, banc.setState, sequence);
    runFlow(banc.getState, banc.setState, sequence);
    expect(niveauDe(banc.getState(), REF)).toBe(2);
  });

  it('un prix qui nomme deux fois le même objet en exige la somme, tout ou rien', () => {
    const banc = monter(1);
    const prix = { montant: { brass: 100 }, objets: [{ objet: { id: BOIS }, count: 1 }, { objet: { id: BOIS }, count: 1 }], payeur: 'groupe' as const };
    expect(refusDuPrix(banc.getState(), prixHorsChoix(banc.getState(), prix))).toEqual({ motif: 'paiementEnObjetsRefuse', objet: 'Bois de test', n: 2, stock: 1 });
  });

  it('le niveau se sauve ; la porte de sauvegarde refuse un niveau que la sorte ne déclare pas', () => {
    const banc = monter(0);
    developper(banc);
    const save = JSON.parse(sauverLeBanc(banc)) as { data: { worldMap: { places: { services: { niveau?: number }[] }[] } } };
    const lue = () => lireSave(JSON.stringify(save), null, catalogueDu(banc.getState()));
    expect(save.data.worldMap.places[0].services[0].niveau).toBe(1);
    expect(typeof lue()).toBe('object');
    save.data.worldMap.places[0].services[0].niveau = 3;
    expect(lue()).toBe('sceneInvalide');
  });
});
