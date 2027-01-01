/** Les deux états de la fenêtre du Marchandage, sur les devis et les jets du jeu (#6674). */
import { testValue } from '../engine/skills';
import { t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from '../noyau/compagnies';
import { ouvrirMarchandage } from '../noyau/inspectionDeLEtal';
import { fromBrass } from '../engine/money';
import { expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { setRule } from '../engine/policy';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { lesDesA } from '../noyau/battleRng.testkit';
import {
  acheterAuMarche,
  aLaHalleDeTest,
  auPortDeTest,
  CONVOI_DE_TEST,
  deDuMarchandeur,
  marchander,
  marchanderChezLeMarchand,
  poserLeDeDuMarchandeur,
  trouverLAcheteur,
  prixEnVue,
  NAVIRE_DE_TEST,
} from '../noyau/cargaison.testkit';
import { formatMoney, type Jeu } from '../noyau/index';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import { projeter } from './projection';
import { emptyScene } from '../noyau/monde/sceneNeuve';

function lire(etat: Jeu) {
  const f = fenetreADessiner(etat);
  const p = projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
  const z = zonesDeLEcran(etat, p, f, null, null, []);
  const corps = z['fenetre.corps'];
  return {
    disposition: f?.disposition, gestes: z['fenetre.gestes'], lignes: corps.filter((e) => e.type === 'ligne'),
    jets: corps.filter((e) => e.type === 'jet'),
  };
}

function marchand(valeur?: number) {
  setRule('test-bandes-auto', 'off');
  const [h] = tousLesHerosDeScenario(idsDeTest);
  h.talents = [{ talentId: 'negociateur', times: 1 }];
  h.skills = h.skills.filter(s => s.id !== 'marchandage');
  h.skills.push({ id: 'marchandage', advances: 45 } as (typeof h.skills)[number]);
  if (valeur !== undefined) h.skills[h.skills.length - 1].advances += valeur - testValue(h, { skill: { id: 'marchandage' } });
  return h;
}

for (const port of [false, true]) for (const achat of [false, true]) {
  it(`${port ? 'port' : 'halle'} en ${achat ? 'achat' : 'vente'} : le devis, puis le prix effectif sans doublon`, () => {
    const banc = ouvrirLeBanc();
    const get = banc.getState;
    const h = marchand();
    if (port) auPortDeTest(get, banc.setState, [h]);
    else aLaHalleDeTest(get, banc.setState, [h]);
    banc.setState({ scene: emptyScene('scene-P', 2, 2) });
    if (achat) lesDesA(10, 100, () => {
      if (port) acheterAuMarche(get, 'port', NAVIRE_DE_TEST, 'bois-mer', 20);
      else acheterAuMarche(get, 'marcheDeTerre', CONVOI_DE_TEST, 'vin-eau-de-vie', 10);
    });
    else {
      if (port) get().fenetreChoisir('port', 'vendre', 'lot-1');
      else get().fenetreChoisir('marcheDeTerre', 'vendre', 'lot-2');
      trouverLAcheteur(get, () => banc.reprendreLesEnAttente(), 1, 10, 100);
    }
    const etape = marchander(get);
    // Le marchand du port de test possède lui aussi Négociateur.
    expect(!!etape.meta?.merchantNegotiator).toBe(port);
    const perte = port ? 20 : 10;
    const avant = lire(get());
    expect(avant.disposition).toBe('cascade/oppose');
    expect(avant.jets.map(j => j.id)).toEqual(['jets/0/reponse', 'jets/0/fige']);
    expect(avant.jets[1]).toMatchObject({ cible: null, dr: null, verdict: null });
    expect(avant.lignes.filter(l => l.prix || l.id.endsWith('/issue'))).toHaveLength(0);
    expect(avant.lignes.flatMap(l => l.enjeu ? [l.enjeu.pourcent] : [])).toEqual(achat ? [-10, -20, perte, perte + 10, 10] : [10, 20, -perte, -perte - 10, 10]);
    expect(avant.gestes[0]).toMatchObject({ focus: true });
    poserLeDeDuMarchandeur(get, 1);
    const apres = lire(get());
    expect(apres.gestes[0]).toMatchObject({ focus: true, libelle: 'Conclure' });
    expect(apres.lignes.filter(l => l.enjeu)).toHaveLength(0);
    expect(apres.lignes.find(l => l.id.endsWith('/issue'))?.texte).toBe('Marchandage gagné');
    expect(apres.jets[1].cible).toBeNull();
    const prix = prixEnVue(get)[0]?.detail;
    if (!prix || !('prix' in prix) || !prix.prix) throw new Error('aucun prix annoncé');
    const de = formatMoney(prix.prix.de);
    expect(avant.lignes.find(l => l.id.endsWith('/estimation'))?.texte).toContain(de);
    expect(apres.lignes.flatMap(l => l.prix ? [l.prix] : [])).toEqual([{ de, vers: formatMoney(prix.prix.vers) }]);
  });
}

it('vente au port : à 7 DR de défaite, seuil de 6, le Négociateur adverse retranche les 30 % annoncés', () => {
  const banc = ouvrirLeBanc();
  const get = banc.getState;
  auPortDeTest(get, banc.setState, [marchand(45)]);
  banc.setState({ scene: emptyScene('scene-P', 2, 2) });
  get().fenetreChoisir('port', 'vendre', 'lot-1');
  trouverLAcheteur(get, () => banc.reprendreLesEnAttente(), 1, 10, 1);
  const etape = marchander(get);
  const avant = lire(get());
  expect(avant.lignes.find(l => l.enjeu?.seuil)?.enjeu).toMatchObject({ seuil: 6, pourcent: -30 });
  expect(avant.jets[1]).toMatchObject({ cible: null, verdict: null, dr: null });
  poserLeDeDuMarchandeur(get, deDuMarchandeur(etape, -7, { groupe: Number(etape.meta?.drDuVendeur ?? 0) }));
  const apres = lire(get());
  expect(apres.lignes.find(l => l.id.endsWith('/issue'))?.texte).toBe('Marchandage perdu');
  expect(apres.lignes.find(l => l.id.endsWith('/drNet'))?.texte).toBe(t('ecran.drNet', { dr: avecSigne(-7) }));
  expect(apres.lignes.filter(l => l.prix)).toHaveLength(1);
  expect(prixEnVue(get)[0].valeur).toBe(-30);
});

it.each([5, 6])('échoppe : la méfiance annoncée puis appliquée au seuil de 6 DR (défaite de %i DR)', (ecart) => {
  const scene = emptyScene('m', 4, 4);
  scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } } as never);
  const banc = ouvrirLeBanc({ etat: { party: [marchand(45)], scene } });
  const get = banc.getState;
  get().ouvrirLeMarchand('pnj');
  const etape = marchanderChezLeMarchand(get, 'achat', 1);
  const avant = lire(get());
  expect(avant.lignes.find(l => l.enjeu?.mefiance)?.enjeu).toMatchObject({ seuil: 6, pourcent: 0 });
  expect(avant.lignes.some(l => l.id.includes('/consequence/'))).toBe(false);
  poserLeDeDuMarchandeur(get, deDuMarchandeur(etape, -ecart));
  const apres = lire(get());
  expect(apres.jets[1].cible).toBeNull();
  expect(apres.lignes.filter(l => l.enjeu)).toEqual([]);
  expect(apres.lignes.filter(l => l.id.includes('/consequence/')).map(l => l.texte))
    .toEqual(ecart === 6 ? ['Armurier se méfie de vous : plus de Marchandage.'] : []);
  get().jetValider('cascade');
  expect(!!get().merchant?.soured).toBe(ecart === 6);
});

it.each(['achat', 'vente'] as const)('échoppe en %s : le pourcentage seul avant le choix des objets', (mode) => {
  const h = marchand();
  const scene = emptyScene('m', 4, 4);
  scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } } as never);
  const [, aide] = tousLesHerosDeScenario(idsDeTest);
  aide.skills = aide.skills.filter(s => s.id !== 'marchandage');
  aide.skills.push({ id: 'marchandage', advances: 5 } as (typeof aide.skills)[number]);
  const banc = ouvrirLeBanc({ etat: { party: [h, aide], scene } });
  const get = banc.getState;
  get().ouvrirLeMarchand('pnj');
  const etape = marchanderChezLeMarchand(get, mode, 100);
  const avant = lire(get());
  expect(etape.mods?.[0].value).toBe(10);
  expect(avant.jets[0].modificateurs.map(m => m.libelle)).toContain(`${etape.mods?.[0].label} (${aide.label})`);
  expect(avant.lignes.find(l => l.id.endsWith('/enjeu/2'))?.enjeu?.pourcent).toBe(0);
  poserLeDeDuMarchandeur(get, 1);
  const apres = lire(get());
  expect(apres.lignes.filter(l => l.prix)).toHaveLength(0);
  expect(apres.lignes.find(l => l.id.endsWith('/consequence/0'))?.texte).toContain('%');
});

it('billet : les prix par voyageur des deux classes et leurs paliers, sans total fictif', () => {
  const h = marchand();
  const banc = ouvrirLeBanc({ etat: { party: [h], scene: emptyScene('a', 2, 2) } });
  const get = banc.getState;
  const a = lieuDeTest('A'), b = lieuDeTest('B');
  banc.setState({
    ...avecLaPosition(get(), { lieu: a }),
    worldMap: {
      id: 'm', label: 'Carte', places: [
        { id: a, label: 'A', pos: { x: 0, y: 0 }, scene: { id: 'a' } },
        { id: b, label: 'B', pos: { x: 9, y: 0 }, scene: { id: 'b' } },
      ],
      routes: [{ id: 'r', a: { id: a }, b: { id: b }, km: 100, modes: ['diligence'], billets: { diligence: {
        price: { exterieur: 48, interieur: 96 }, depuis: { id: a }, maison: 'test',
        marchandage: { presetId: 'vendeur', paliers: [{ seuil: 0, price: { exterieur: 36, interieur: 72 } }] },
      } } }],
    },
  });
  lesDesA(1, 100, () => ouvrirMarchandage(get, banc.setState, { kind: 'billet', compagnie: get().compagnieDuGroupe, routeId: 'r', vehicule: 'diligence', depuis: a, titre: t('out.bargainTitreBillet') }, { label: t('fenetre.marchandage'), valeur: 40 }, [h]));
  expect(lire(get()).lignes.filter(l => l.id.includes('/billet/'))).toHaveLength(2);
  poserLeDeDuMarchandeur(get, 1);
  const prix = (n: number) => formatMoney(fromBrass(n));
  expect(lire(get()).lignes.flatMap(l => l.prix ? [l.prix] : [])).toEqual([
    { de: prix(48), vers: prix(33) }, { de: prix(96), vers: prix(65) },
  ]);
});
