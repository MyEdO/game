import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Formula } from '../../engine/ops/formules';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { seaWeatherLabel } from '../../engine/seaWeather';
import { spellFlowSection } from './describe';
import { humanizeFormula, humanizeQuantite } from './mots/nombres';
import { humanizeOp } from './humanize';
import { traitOctroyeLisible } from './mots/noms';
import { opRow } from './opRows';

const REGLE = 'maladie-conscience-determination-minutes';
const ETAT = 'sonne';
const SOURCE = { book: 'livre-des-descriptions-de-test', page: 1 };

const OBJET = {
  id: 'dague' as const, type: 'trappings' as const, label: 'Dague du témoin', accord: 'feminin' as const, categorie: 'trapping' as const,
  subType: null, availability: null, qualities: [], price: null, source: SOURCE,
};

const MORSURE = { id: 'morsure' as const, type: 'traits' as const, label: 'Morsure du témoin', attaque: true as const, source: SOURCE };

const A = catalogueDeTest({
  'reglesOptionnelles.json': [{
    id: REGLE, type: 'reglesOptionnelles', label: 'Intensité du froid', citation: 'Fixture du Codex',
    source: SOURCE, group: 'Test', kind: 'param', default: 1, min: 1, max: 10,
  }],
  'trappings.json': [OBJET],
  'etats.json': [{ id: ETAT, type: 'etats', label: 'Frisson', source: SOURCE, marqueCouleur: '#335577' }],
  'traits.json': [MORSURE],
  regles: { [REGLE]: 4 },
});

const B = catalogueDeTest({
  'reglesOptionnelles.json': [{
    id: REGLE, type: 'reglesOptionnelles', label: 'Intensité de la chaleur', citation: 'Fixture du Codex',
    source: SOURCE, group: 'Test', kind: 'param', default: 1, min: 1, max: 10,
  }],
  'trappings.json': [OBJET],
  'etats.json': [{ id: ETAT, type: 'etats', label: 'Chaleur', source: SOURCE, marqueCouleur: '#773355' }],
  'traits.json': [MORSURE],
  regles: { [REGLE]: 7 },
});

const LECTURES = [
  { cat: A, valeur: 4, nomDeLaRegle: 'Intensité du froid', nomDeLEtat: 'Frisson' },
  { cat: B, valeur: 7, nomDeLaRegle: 'Intensité de la chaleur', nomDeLEtat: 'Chaleur' },
  { cat: A, valeur: 4, nomDeLaRegle: 'Intensité du froid', nomDeLEtat: 'Frisson' },
];
const FORMULE: Formula = { sum: [{ rule: REGLE }, 2] };
const EFFET: GameOp = { op: 'condition', id: { id: ETAT }, value: { rule: REGLE } };

const RIEN: Flow = { kind: 'sequence', etapes: [] };
const FLOW: Flow = {
  kind: 'test',
  test: { characteristic: 'endurance' },
  echec: RIEN,
  reussite: {
    kind: 'si',
    condition: { kind: 'compare', subject: { who: 'target', etat: ETAT }, op: '>=', value: 1 },
    alors: {
      kind: 'effet',
      effet: {
        type: 'ops',
        ops: [{ op: 'rollTable', die: { n: 1, sides: 2 }, entries: [{ min: 1, max: 2, ops: [EFFET] }] }],
      },
    },
  },
};

describe('descriptions du Codex sous le catalogue reçu', () => {
  it('rend les précipitations et la hauteur de chute du catalogue de chaque appel', () => {
    const vide = catalogueDeTest({});
    const precipitation = idDeFixtureSousCatalogue('seaPrecipitation', 'pluie-de-test', undefined, vide);
    const table = idDeFixtureSousCatalogue('fallHeightTable', 'chute-de-test', undefined, vide);
    const station = idDeFixtureSousCatalogue('station', 'poste-de-test', undefined, vide);
    const meteo: GameOp = { op: 'meteoImposee', jours: 1, meteo: { precipitations: { id: precipitation } } };
    const chute: GameOp = { op: 'fall', hauteur: { table: { id: table } } };

    function lecture(pluie: string, nomTable: string, hauteur: number) {
      const die = { n: 1, sides: 10 };
      const cat = catalogueDeTest({
        'sea-weather.json': {
          type: 'sea-weather', id: 'meteo-de-test', label: 'Météo de test', source: SOURCE,
          table: { die, entries: [] },
          seasonMod: { saisons: { printemps: 0, ete: 0, automne: 0, hiver: 0 }, source: SOURCE },
          warmSeaMod: 0, precipitations: [{ id: precipitation, label: pluie, source: SOURCE }],
          visibilites: [], vents: [], windTickThreshold: 1, windTicksPerDay: 1,
          roseDesVents: { die, entries: [] }, effetDuVentGreementDelta: { arriere: 0, lateral: 0, face: 0 },
          affaler: { difficulty: 'intermediaire', failCritLocation: { id: 'coque' }, driftPctOfSpeed: 0 },
          encalmine: { currentM: 0, towEmbarcation: { id: 'embarcation-de-bord' }, towPropulsion: { id: 'avirons' }, towM: 0, towManDR: 0 },
        },
        'stations.json': [{ id: station, type: 'stations', label: 'Poste du témoin', desc: 'Poste de test.', source: SOURCE }],
        'tables-de-coque.json': [{
          type: 'tables-de-coque', id: 'navire', label: 'Table de test', source: SOURCE, critiqueAZero: 'toutCoup',
          tablesDeChute: [{ id: table, label: nomTable, bandes: [{ sizes: ['moyenne'], hauteurs: { [station]: hauteur } }] }],
        }],
      });
      return { cat, pluie, nomTable, hauteur };
    }

    const a = lecture('Averse fine', 'Chute du balcon', 7);
    const b = lecture('Pluie battante', 'Chute du mât', 19);
    expect(seaWeatherLabel({ precipitations: '' }, vide)).toBe('');
    expect(() => seaWeatherLabel({ precipitations: '', temperature: idDeFixtureSousCatalogue('temperature', 'froid', undefined, vide), vent: 'brise' }, vide))
      .toThrow('[document sea-weather.json] « froid »');
    expect(() => seaWeatherLabel({ vent: 'brise' }, a.cat)).toThrow('sea-weather.json : « brise » absent de vents');
    expect(() => humanizeOp(chute, vide)).toThrow(`« ${table} »`);
    for (const { cat, pluie, nomTable, hauteur } of [a, b, a]) {
      expect(humanizeOp(meteo, cat)).toContain(pluie);
      const texte = humanizeOp(chute, cat);
      expect(texte).toContain(nomTable);
      expect(texte).toContain(`${hauteur} m`);
    }
  });

  it('rend la formule, sa note et la puce selon le catalogue de chaque appel', () => {
    for (const { cat, valeur, nomDeLaRegle, nomDeLEtat } of LECTURES) {
      expect(humanizeFormula(FORMULE, cat)).toBe(`${valeur} (règle « ${nomDeLaRegle} ») + 2`);
      expect(humanizeQuantite(FORMULE, cat)).toEqual({
        valeur: `${valeur} + 2`,
        note: ` (règle « ${nomDeLaRegle} »)`,
      });
      expect(opRow(EFFET, undefined, cat)).toMatchObject({
        t: 'ref', category: 'etats', id: ETAT, label: nomDeLEtat,
        show: `${valeur} (règle « ${nomDeLaRegle} ») × ${nomDeLEtat}`,
      });
    }
  });

  it('rend le Mouvement à formule dans la phrase et la pastille du catalogue de chaque appel', () => {
    const op: GameOp = { op: 'moveMod', mod: { sum: [{ rule: REGLE }, 2] } };
    for (const { cat, valeur, nomDeLaRegle } of LECTURES) {
      const formule = `${valeur} (règle « ${nomDeLaRegle} ») + 2`;
      expect(humanizeOp(op, cat)).toContain(formule);
      expect(opRow(op, undefined, cat)).toMatchObject({ t: 'ref', id: 'mouvement', badge: `+${formule}` });
    }
  });

  it('rend l’indice du trait octroyé avec la règle du catalogue de chaque appel', () => {
    const op: GameOp = { op: 'grantTrait', trait: { id: 'morsure', value: { rule: REGLE } } };
    for (const { cat, valeur, nomDeLaRegle } of LECTURES) {
      expect(traitOctroyeLisible(op, humanizeFormula, cat)).toContain(`${valeur} (règle « ${nomDeLaRegle} »)`);
    }
  });

  it('rend la quantité remise dans la phrase et la pastille du catalogue de chaque appel', () => {
    const remise: GameOp = { op: 'giveTrapping', objet: { id: OBJET.id }, count: FORMULE };
    for (const { cat, valeur, nomDeLaRegle } of LECTURES) {
      const quantite = `${valeur} (règle « ${nomDeLaRegle} ») + 2`;
      expect(humanizeOp(remise, cat)).toBe(`reçoit ${quantite}× ${OBJET.label}`);
      expect(opRow(remise, undefined, cat)).toMatchObject({ t: 'ref', label: OBJET.label, badge: `×${quantite}` });
      const unite = { ...remise, count: 1 };
      expect(humanizeOp(unite, cat)).toBe(`reçoit ${OBJET.label}`);
      expect(opRow(unite, undefined, cat)).toMatchObject({ t: 'ref', badge: undefined });
      const parTranche: GameOp = { ...remise, parDR: { every: 2, amount: 1 }, parTranche: 3 };
      const echelle = '(+1 par 2 DR, une unité par tranche de 3)';
      expect(humanizeOp(parTranche, cat)).toBe(`reçoit ${quantite}× ${OBJET.label} ${echelle}`);
      expect(opRow(parTranche, undefined, cat)).toMatchObject({ badge: `×${quantite} ${echelle}` });
    }
  });

  it('rend le même Flow sous chaque catalogue dans la phrase, le détail et les rangées de la table', () => {
    for (const { cat, valeur, nomDeLaRegle, nomDeLEtat } of LECTURES) {
      const mention = `${valeur} (règle « ${nomDeLaRegle} ») × l'État *${nomDeLEtat}*`;
      const rows = spellFlowSection(FLOW, [], undefined, cat)?.rows;
      expect(rows).toEqual(expect.arrayContaining([
        expect.objectContaining({ t: 'text', text: expect.stringContaining(mention) }),
        expect.objectContaining({ t: 'fold', text: expect.stringContaining(mention) }),
        { t: 'sub', label: `Si la cible porte *${nomDeLEtat}*` },
        expect.objectContaining({
          t: 'ref', category: 'etats', id: ETAT, label: nomDeLEtat,
          show: `${valeur} (règle « ${nomDeLaRegle} ») × ${nomDeLEtat}`,
        }),
      ]));
    }
  });
});
