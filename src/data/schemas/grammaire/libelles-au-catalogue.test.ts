/**
 * Libellés au catalogue (#5070) : un nœud qui déclare `libellesAuCatalogue` nomme ses valeurs ou ses clés par la
 * collection de cette clé sous le catalogue reçu (`valeursSous`, `libellesDesCles`), la saison (`weather.json ›
 * seasons[]`) en premier.
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { libellesDesCles, valeursDe, valeursSous } from './meta';
import { parSaison, saisonSchema } from './valeurs/meteo';
import { prixSaisonnierSchema } from './valeurs/monnaie';
import { settlementSchema } from './valeurs/enums';
import { tirageSchema } from './valeurs/des';
import { catalogueDeTest, LIVRE_DE_TEST, SOURCE_DE_TEST } from '../catalogue/catalogueDeTest.testkit';
import { cheminLisible, lieuDe, validateDataset, validateDocument } from '../validate';
import { schema as meteoSchema } from '../defs/voyage/weather';
import { MOIS_DE_FIXTURE } from '../../../engine/profilsDeVoyageDeTest.testkit';

const NOMS_DE_TEST = { printemps: 'Germinal de test', ete: 'Messidor de test', automne: 'Brumaire de test', hiver: 'Nivôse de test' };

/** Un `weather.json` de suite : quatre saisons aux libellés de test, chacune à une seule rangée, et la fiche de sa météo. */
const meteoDeTest = (label: (id: keyof typeof NOMS_DE_TEST) => string) => ({
  id: 'weather',
  type: 'weather' as const,
  label: 'Météo de la suite',
  maison: 'fixture de test',
  source: SOURCE_DE_TEST,
  saisons: (Object.keys(NOMS_DE_TEST) as (keyof typeof NOMS_DE_TEST)[]).map((id) => ({
    id,
    label: label(id),
    debut: { mois: 'jahrdrung', jour: 1 },
    provenanceDuDebut: { maison: 'fixture de test', source: SOURCE_DE_TEST },
    die: { n: 1, sides: 100 },
    entries: [{ min: 1, max: null, temps: { id: 'sec' as const } }],
  })),
  physicalTestChars: [],
  conditions: [{ id: 'sec' as const, label: 'Météo sec de test', icon: 'meteo/sec' as const }],
  temperatures: [], precipitations: [], visibilites: [], vents: [],
});

const CAT = catalogueDeTest({ ...LIVRE_DE_TEST, 'weather.json': meteoDeTest((id) => NOMS_DE_TEST[id]), 'calendarMonths.json': MOIS_DE_FIXTURE });
const SANS_METEO = catalogueDeTest({});
const IDS = { printemps: 'printemps', ete: 'ete', automne: 'automne', hiver: 'hiver' };

describe('libellés au catalogue — la saison se nomme par sa collection, sous le catalogue reçu', () => {
  it('`valeursSous` nomme chaque valeur de `saisonSchema` par le libellé de son entrée, dans l’ordre des options', () => {
    expect(Object.entries(valeursSous(saisonSchema, CAT) ?? {})).toEqual(Object.entries(NOMS_DE_TEST));
  });

  it('`libellesDesCles` nomme chaque clé de `parSaison`, quel que soit le contenu de la colonne', () => {
    expect(libellesDesCles(prixSaisonnierSchema, CAT)).toEqual(NOMS_DE_TEST);
    expect(libellesDesCles(parSaison(z.boolean()), CAT)).toEqual(NOMS_DE_TEST);
  });

  it('une entrée absente du catalogue se nomme par son id', () => {
    expect(valeursSous(saisonSchema, SANS_METEO)).toEqual(IDS);
    expect(libellesDesCles(prixSaisonnierSchema, SANS_METEO)).toEqual(IDS);
  });

  it('un nœud à libellés ÉCRITS se lit tel qu’écrit, un nœud sans déclaration reste muet', () => {
    expect(valeursSous(settlementSchema, CAT)).toEqual(valeursDe(settlementSchema));
    expect(libellesDesCles(tirageSchema, CAT)).toEqual({ dice: 'dés' });
    expect(valeursSous(z.enum(['a', 'b']), CAT)).toBeUndefined();
    expect(libellesDesCles(z.strictObject({ a: z.number() }), CAT)).toBeUndefined();
  });

  it('le lieu d’une faute nomme la saison sous le catalogue reçu', () => {
    const mer = (hiver: unknown) => ({ saisons: [{ decalages: { saison: { printemps: 0, ete: 0, automne: 0, hiver } } }] });
    const chemin = ['saisons', 0, 'decalages', 'saison', 'hiver'];
    expect(cheminLisible(lieuDe(meteoSchema, mer(0), chemin, CAT))).toMatch(new RegExp(`Décalages › Saison du calendrier › ${NOMS_DE_TEST.hiver}$`));
    const fautes = validateDocument(meteoSchema, mer('froid'), CAT) ?? [];
    const faute = fautes.find((f) => f.chemin.join('.') === chemin.join('.'));
    expect(faute?.lieu[faute.lieu.length - 1]).toMatchObject({ genre: 'champ', cle: 'hiver', nom: NOMS_DE_TEST.hiver });
  });

  it('`weather.json` refuse une saison au libellé VIDE', () => {
    expect(validateDataset('weather.json', meteoDeTest((id) => NOMS_DE_TEST[id]), CAT)).toBeNull();
    const vide = meteoDeTest((id) => (id === 'hiver' ? '' : NOMS_DE_TEST[id]));
    expect(validateDataset('weather.json', vide, catalogueDeTest({ ...LIVRE_DE_TEST, 'weather.json': vide, 'calendarMonths.json': MOIS_DE_FIXTURE }))).toContain('Libellé');
  });
});
