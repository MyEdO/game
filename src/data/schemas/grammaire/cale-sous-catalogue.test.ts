import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../catalogue/catalogueDeTest.testkit';
import { navigationDeTest } from '../catalogue/navigationDeTest.testkit';
import { parserSousCatalogue } from '../catalogue/references';
import { effectSchema } from '../defs-scenes/effets';
import { mecaniqueDe } from './mecanique/declarationsRecursives';
import { REGIMES_DE_SCENE } from './mecanique/regimes';

/** Une op de navire ne s'exprime que dans la famille de scène (#5663). */
const opDeScene = mecaniqueDe(REGIMES_DE_SCENE).gameOp;

const BISCUITS = 'ration-biscuits-de-mer';
const CONSERVES = 'ration-nourriture-preservee';
const TONNEAU = 'tonneau-d-eau-douce';
const NAVIRE = 'navire-du-temoin';
const source = { book: 'mer-des-griffes', page: 1 } as const;
const navigation = navigationDeTest(source);

function catalogueAvecCale(vivre?: typeof BISCUITS | typeof CONSERVES) {
  return catalogueDeTest({
    'trappings.json': [BISCUITS, CONSERVES, TONNEAU].map((id) => ({
      id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null,
      availability: null, qualities: [], price: null, source,
    })),
    'vehicles.json': [{
      id: NAVIRE, type: 'vehicles', label: 'Navire du témoin', source, voies: [{ voie: { id: 'maritime' } }],
      manoeuvre: 1, ship: { crew: 1, longueurM: 4, capacity: 2, traits: [] }, propulsions: [{ propulsion: { id: 'avirons' }, m: 1, crew: 1 }],
    }],
    ...(vivre ? {
      'sea-navigation.json': { ...navigation, longsVoyages: { ...navigation.longsVoyages, vivresDeCale: [{ id: vivre }] } },
    } : {}),
  });
}

const navire = { type: 'setVessel', navire: { id: NAVIRE } } as const;
const ajustement = { type: 'adjustVessel' } as const;
const vivre = { id: BISCUITS };
const prefixeProvisions = 'GameOp « provisions » : ';

describe('vivres de cale jugés sous catalogue', () => {
  it.each([
    ['jours', opDeScene, { op: 'provisions', jours: 2, vivre }, prefixeProvisions],
    ['rations', opDeScene, { op: 'provisions', rations: 3, vivre }, prefixeProvisions],
    ['setVessel', effectSchema, { ...navire, vivre, provisions: 0 }, ''],
    ['adjustVessel', effectSchema, { ...ajustement, vivre, provisions: 0 }, ''],
  ] as const)('%s accepte le même vivre sous A et le refuse sous B au champ vivre', (_site, schema, valeur, prefixe) => {
    const catA = catalogueAvecCale(BISCUITS);
    const catB = catalogueAvecCale(CONSERVES);
    expect(parserSousCatalogue(schema, valeur, catA).success).toBe(true);

    const refus = parserSousCatalogue(schema, valeur, catB);
    expect(refus.success ? [] : refus.error.issues).toMatchObject([{
      code: 'custom',
      path: ['vivre'],
      message: `${prefixe}« ${BISCUITS} » n'est pas un vivre de la cale (sea-navigation.json, longsVoyages.vivresDeCale : ${CONSERVES}).`,
    }]);

    const sansCale = parserSousCatalogue(schema, valeur, catalogueAvecCale());
    expect(sansCale.success ? [] : sansCale.error.issues).toMatchObject([{
      code: 'custom',
      path: ['vivre'],
      message: `${prefixe}« ${BISCUITS} » n'est pas un vivre de la cale (sea-navigation.json, longsVoyages.vivresDeCale : ).`,
    }]);
  });

  it.each([navire, ajustement])('$type nomme le champ manquant dans la paire vivre et provisions', (effet) => {
    const cat = catalogueAvecCale(BISCUITS);
    const sansProvisions = parserSousCatalogue(effectSchema, { ...effet, vivre }, cat);
    expect(sansProvisions.success ? [] : sansProvisions.error.issues).toMatchObject([{
      code: 'custom',
      path: ['provisions'],
      message: `« provisions » manque : le vivre « ${BISCUITS} » reçoit un nombre de rations (jours-homme).`,
    }]);

    const sansVivre = parserSousCatalogue(effectSchema, { ...effet, provisions: 0 }, cat);
    expect(sansVivre.success ? [] : sansVivre.error.issues).toMatchObject([{
      code: 'custom',
      path: ['vivre'],
      message: '« vivre » manque : les 0 rations visent un vivre de la cale.',
    }]);
  });

  it.each([{ gateesPct: 50 }, { eauTonneaux: 2 }])('provisions %j se parse sans vivre et refuse un vivre ajouté', (branche) => {
    const cat = catalogueAvecCale();
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', ...branche }, cat).success).toBe(true);
    expect(parserSousCatalogue(opDeScene, { op: 'provisions', ...branche, vivre }, cat).success).toBe(false);
  });

  it('conserve les diagnostics de l’union pour les branches concurrentes et le vivre manquant', () => {
    const cat = catalogueAvecCale(BISCUITS);
    const concurrence = parserSousCatalogue(opDeScene, { op: 'provisions', jours: 2, rations: 3, vivre }, cat);
    expect(concurrence.success ? [] : concurrence.error.issues.map(({ message }) => message)).toContain(
      `${prefixeProvisions}Provisions EXCLUSIVES : « jours » (vivres gagnés), « gateesPct » (part gâtée), « rations » (rations d’un vivre) OU « eauTonneaux » (tonneaux d’eau) — exactement un des quatre.`,
    );

    for (const branche of [{ jours: 2 }, { rations: 3 }]) {
      const incomplet = parserSousCatalogue(opDeScene, { op: 'provisions', ...branche }, cat);
      expect(incomplet.success ? [] : incomplet.error.issues.map(({ message }) => message)).toContain(
        `${prefixeProvisions}Provisions : « jours » et « rations » nomment leur « vivre » (un vivre de la cale, sea-navigation.json longsVoyages.vivresDeCale).`,
      );
    }
  });
});

describe('un ajustement du navire porte au moins un champ (#6861)', () => {
  const parse = (valeur: object) => parserSousCatalogue(effectSchema, { ...ajustement, ...valeur }, catalogueAvecCale());

  it.each([{}, { label: '  ' }, { crew: [] }])('vide, il est refusé : %o', (valeur) => {
    const r = parse(valeur);
    expect(r.success ? [] : r.error.issues.map(({ message }) => message)).toEqual(['Un ajustement du navire porte au moins un champ à ajuster.']);
  });

  it.each([{ label: 'La Sirène' }, { morale: 0 }, { saboteurDR: 0 }])('avec un champ, il est admis : %o', (valeur) => {
    expect(parse(valeur).success).toBe(true);
  });
});
