/** Le marché en vue : le compte de l'achat, et le marché resté ouvert sous sa séquence. MyEdO/game#7160 */
import { afterEach, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { effacerLesSurcharges, setRule } from '../engine/policy';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { ouvrirLeBanc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { acheterAuMarche, aLaHalleDeTest, CONVOI_DE_TEST, marchander } from './cargaison.testkit';
import { verserEnBourse } from './bourse.testkit';
import { compagnieParId } from './compagnies';
import { marcheEnVue, marcheSousLaSequence, partsDuGroupe } from './marcheEnVue';

afterEach(() => effacerLesSurcharges());

function halle() {
  setRule('test-bandes-auto', 'off');
  const banc = ouvrirLeBanc();
  const heros = tousLesHerosDeScenario(idsDeTest).slice(0, 2);
  aLaHalleDeTest(banc.getState, banc.setState, heros);
  return { ...banc, heros };
}
const composer = (get: ReturnType<typeof halle>['getState'], enc: number) => {
  get().fenetreChoisir('marcheDeTerre', 'offre', 'vin-eau-de-vie');
  get().fenetreChoisir('marcheDeTerre', 'porteur', CONVOI_DE_TEST);
  get().fenetreChoisir('marcheDeTerre', 'encombrement', enc);
};
const sommeDe = (montants: { part: Parameters<typeof toBrass>[0] }[]) => montants.reduce((s, { part }) => s + toBrass(part), 0);

it('le compte de l’achat : la base et ses variations font le total, que les parts du groupe couvrent', () => {
  const { getState } = halle();
  expect(marcheEnVue(getState())!.achat).toBeNull();
  composer(getState, 10);
  const { achat, offres } = marcheEnVue(getState())!;
  expect(achat).toMatchObject({ offre: 'vin-eau-de-vie', porteur: CONVOI_DE_TEST, enc: 10, base: fromBrass(10 * toBrass(offres[0].prixParEnc)) });
  expect(achat!.variations.length).toBeGreaterThan(0);
  expect(achat!.variations.reduce((s, v) => s + v.signe * toBrass(v.montant), toBrass(achat!.base))).toBe(toBrass(achat!.total));
  expect(sommeDe(achat!.parts)).toBe(toBrass(achat!.total));
});

it('la halle ouverte par une autre compagnie montre les bourses de cette compagnie', () => {
  const { getState, setState, heros: [groupe, autre] } = halle();
  verserEnBourse(getState, setState, autre!.id, fromBrass(50000));
  composer(getState, 10);
  const s = getState(), c = compagnieParId(s, s.compagnieDuGroupe)!;
  setState({
    party: s.party.filter((h) => h.id === groupe!.id), landMarket: { ...s.landMarket!, compagnie: 'c2' },
    compagnies: [c, { ...c, id: 'c2', label: 'C2', reserve: [{ heros: s.party.find((h) => h.id === autre!.id)!, lieu: null }] }],
  });
  expect(marcheEnVue(getState())!.achat!.parts.map((p) => p.heros)).toEqual([autre!.id]);
});

it('une dépense que nulle bourse ne couvre seule se partage entre les héros', () => {
  const { getState, setState, heros } = halle();
  verserEnBourse(getState, setState, heros[1].id, fromBrass(500));
  const avoirs = partsDuGroupe(getState(), fromBrass(0), 'cargaison').map((p) => toBrass(p.bourse));
  const parts = partsDuGroupe(getState(), fromBrass(avoirs[0] + 100), 'cargaison');
  expect(parts.map((p) => p.heros)).toEqual(heros.map((h) => h.id));
  expect(sommeDe(parts)).toBe(avoirs[0] + 100);
  expect(parts.every((p) => toBrass(p.part) > 0 && toBrass(p.part) <= toBrass(p.bourse))).toBe(true);
});

it('sous le Marchandage, le marché reste en vue et dit l’offre et l’Enc qu’on y traite ; une vente dit son lot', () => {
  const { getState } = halle();
  expect(marcheSousLaSequence(getState())).toBeNull();
  lesDesA(10, 100, () => acheterAuMarche(getState, 'marcheDeTerre', CONVOI_DE_TEST, 'vin-eau-de-vie', 10));
  marchander(getState);
  expect(marcheEnVue(getState())).toBeNull();
  expect(marcheSousLaSequence(getState())).toMatchObject({ cle: 'marcheDeTerre', objet: { offre: 'vin-eau-de-vie' }, marche: { achat: { enc: 10, porteur: CONVOI_DE_TEST } } });

  const vente = halle().getState;
  const [{ vendre }] = marcheEnVue(vente())!.cargaison[0].lots;
  (vente()[vendre.geste.verbe] as (...args: unknown[]) => void)(...vendre.geste.args);
  expect(marcheSousLaSequence(vente())).toMatchObject({ objet: { lot: 'lot-2' }, marche: { achat: null } });
});
