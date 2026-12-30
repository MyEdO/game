import { describe, it, expect } from 'vitest';
import type { z } from 'zod';
import { interditsDesSequelles, rangeeDeVoyage, sequellesDeLaBete } from './travelTables';
import { livreALaTable, rangeeAuTotal, rangeesDeVoyage } from './travelTables.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { rangeeDuMonde, schema } from '../data/schemas/defs/regles/tables';
import { schema as profils } from '../data/schemas/defs/voyage/profils-de-voyage';
import { rencontresEnPleineNatureSchema, tableDuJourSchema } from '../data/schemas/grammaire/profilDeVoyage';
import { ref } from '../data/schemas/grammaire/ref';
import { versDisque } from '../data/schemas/grammaire/prose';
import { TABLES_DE_VOYAGE } from './travelTables';

type Moment = keyof typeof TABLES_DE_VOYAGE;
type RangeeBrute = Record<string, unknown> & { id: string; min?: number | null; max?: number | null };
type TableBrute = Record<string, unknown> & { entries: RangeeBrute[] };

const LIVRE = catalogueDuProcessus();
const MOMENTS = Object.keys(TABLES_DE_VOYAGE) as Moment[];
/** La table du `moment` telle qu'au disque, à récrire. */
const auDisque = (moment: Moment): TableBrute => structuredClone(versDisque(entreeDe('effectTables', TABLES_DE_VOYAGE[moment], LIVRE)!)) as unknown as TableBrute;
/** Les fautes du schéma sur la table `t`, vide quand elle passe. */
const fautes = (t: TableBrute): string => (parserSousCatalogue(schema, [t], LIVRE).error?.issues ?? []).map((i) => `${i.path.join('.')} : ${i.message}`).join('\n');
/** Les fautes de la table du `moment` une fois récrite. */
const fautesDe = (moment: Moment, recrire: (t: TableBrute) => void): string => {
  const t = auDisque(moment);
  recrire(t);
  return fautes(t);
};

describe('la rangée d’un moment du voyage suit le catalogue reçu', () => {
  const rang = (id: string, min: number, max: number, champs: object) => ({ id, label: `${id} du témoin`, desc: 'Fixture.', min, max, ...champs });

  it('un Incident de monte : son dé, sa rangée et ce que sa séquelle interdit (EDOC 043 l.15-39)', () => {
    const cat = catalogueDeTest(livreALaTable(LIVRE, 'monte', { die: { n: 1, sides: 20 }, entries: [
      rang('faux-pas', 1, 12, { mount: { ridingPenalty: -10 } }), rang('boiterie', 13, 20, { mount: { preventsMount: true } }),
    ] }));
    expect(effectTableDie(TABLES_DE_VOYAGE.monte, cat)).toEqual({ n: 1, sides: 20 });
    expect([1, 12, 13, 20].map((jet) => rangeeAuTotal('monte', jet, cat))).toEqual(['faux-pas', 'faux-pas', 'boiterie', 'boiterie']);
    const portees = ['boiterie', 'faux-pas'] as never[];
    expect(sequellesDeLaBete({ mountInjuries: portees }, cat).map((i) => i.id)).toEqual(portees);
    expect(interditsDesSequelles({ mountInjuries: portees }, cat)).toEqual({ cavalier: true, charge: false, moitieDeLaMarche: false, allures: [] });
    expect(interditsDesSequelles({}, cat).cavalier).toBe(false);
  });

  it('un Problème de véhicule : ses opérations (EDOC 044 l.78-83)', () => {
    const accident = (blessures: number): Catalogue => catalogueDeTest(livreALaTable(LIVRE, 'vehicule', { entries: [
      rang('accident', 1, 100, { ops: [{ op: 'wounds', amount: { dice: { n: blessures, sides: 10 } } }] }),
    ] }));
    for (const n of [1, 2, 1]) expect(rangeeDeVoyage('vehicule', 'accident', accident(n))?.ops).toEqual([{ op: 'wounds', amount: { dice: { n, sides: 10 } } }]);
  });

  it('une rangée sans fourchette se nomme et ne se tire pas (SWC 05 l.95, l.171-174)', () => {
    const nommees = rangeesDeVoyage('vehicule', LIVRE).filter((r) => r.min === null).map((r) => r.id);
    expect(nommees.length).toBeGreaterThan(0);
    const tirees = findEffectTableById(TABLES_DE_VOYAGE.vehicule, LIVRE).entries.map((r) => r.id);
    for (const id of nommees) {
      expect(tirees).not.toContain(id);
      expect(rangeeDeVoyage('vehicule', id, LIVRE)?.label, id).toBeTruthy();
    }
  });
});

describe('une table de voyage se tire par son seul moment', () => {
  it.each(MOMENTS)('%s : la table passe ; une op ou une étape qui tire une table quelconque la refuse', (moment) => {
    expect(fautes(auDisque(moment))).toBe('');
    const refus = parserSousCatalogue(ref('table', undefined, 'tiree'), { id: TABLES_DE_VOYAGE[moment] }, LIVRE);
    expect(refus.success).toBe(false);
  });

  it.each(MOMENTS)('%s : un profil de voyage ne la tire ni à l’Étape, ni au jour, ni hors des routes', (moment) => {
    const table = { id: TABLES_DE_VOYAGE[moment] };
    const admet = (lecteur: z.ZodType, valeur: unknown) => parserSousCatalogue(lecteur, valeur, LIVRE).success;
    const dEtape = (id: string) => LIVRE['profils-de-voyage.json'].map((p) => (p.tablesDEtape ? { ...versDisque(p), tablesDEtape: [id] } : versDisque(p)));
    const hors = (id: string) => ({ cadence: { die: { n: 1, sides: 10 }, seuil: 8 }, tables: [id] });
    expect([admet(profils, dEtape('peripeties')), admet(tableDuJourSchema, { table: { id: 'peripeties' }, tirages: 1 }), admet(rencontresEnPleineNatureSchema, hors('peripeties'))]).toEqual([true, true, true]);
    expect([admet(profils, dEtape(table.id)), admet(tableDuJourSchema, { table, tirages: 1 }), admet(rencontresEnPleineNatureSchema, hors(table.id))]).toEqual([false, false, false]);
  });

  it('elle n’a pas de nature', () => {
    expect(fautesDe('monte', (t) => { t.nature = 'rencontre'; })).toContain('elle n’a pas de nature');
  });
});

it('un Problème de véhicule n’inflige que des opérations jouées d’office', () => {
  for (const op of [{ op: 'rumeur' }, { op: 'push', metres: 2 }])
    expect(fautesDe('vehicule', (t) => { t.entries[0].ops = [op]; }), op.op).toContain('ops');
});

it('un Événement d’Entreprise ne porte aucun champ du voyage', () => {
  const rangee = { min: 1, max: 1, ops: [] };
  const admet = (champs: object) => parserSousCatalogue(rangeeDuMonde, { ...rangee, ...champs }, LIVRE).success;
  expect(admet({})).toBe(true);
  for (const champs of [{ relache: true }, { infligeUsure: true }, { taillePortMax: 2 }, { arrete: true }, { nonMaitrise: 'casse' }]) expect(admet(champs), JSON.stringify(champs)).toBe(false);
});

describe('une rangée ne porte que les champs que joue sa table', () => {
  const ETRANGERS: Record<Moment, Record<string, unknown>> = {
    monte: { ops: [{ op: 'wounds', amount: 1 }], arrete: true, relache: true },
    vehicule: { mount: { preventsMount: true }, consequence: { kind: 'sequence', etapes: [] }, infligeUsure: true },
    bord: { ops: [{ op: 'wounds', amount: 1 }], relache: true, pourTous: true },
    escale: { infligeUsure: true, mount: { preventsMount: true } },
    rapide: { relache: true, nonMaitrise: 'parfait' },
  };
  const cas = MOMENTS.flatMap((moment) => Object.entries(ETRANGERS[moment]).map(([champ, valeur]) => [moment, champ, valeur] as const));
  it.each(cas)('%s refuse « %s »', (moment, champ, valeur) => {
    expect(fautesDe(moment, (t) => { t.entries[0][champ] = valeur; })).toContain(`« ${champ} » ne se joue pas dans cette table`);
  });

  it('une table tirée hors du voyage refuse un champ du voyage', () => {
    const table = structuredClone(versDisque(entreeDe('effectTables', 'allure-demoniaque-nurgle', LIVRE)!)) as unknown as TableBrute;
    table.entries[0].arrete = true;
    expect(fautes(table)).toContain('« arrete » n’appartient qu’à une table de voyage');
  });

  it.each(['id', 'label', 'descRef'])('chaque rangée a « %s »', (champ) => {
    expect(fautesDe('bord', (t) => { delete t.entries[3][champ]; })).toContain('Chaque rangée d’une table de voyage a son');
  });
});

describe('ce que la jauge du navire ajoute au dé (MDG 78 l.28, MDG 79 l.11, l.50)', () => {
  it.each(['bord', 'escale', 'rapide'] as const)('%s : le modificateur se dit', (moment) => {
    expect(fautesDe(moment, (t) => { delete t.modDeJauge; })).toContain('modDeJauge');
  });
  it('une table de route n’en porte pas', () => {
    expect(fautesDe('monte', (t) => { t.modDeJauge = { jauge: { id: 'humeur-de-manann' }, lecture: 'signe' }; })).toContain('modDeJauge');
  });
  it('un modificateur sans borne garde les deux extrémités ouvertes', () => {
    expect(fautesDe('bord', (t) => { delete t.borneHauteOuverte; })).toContain('ses deux extrémités restent ouvertes');
  });
});

describe('les rangées tirées couvrent leur jet d’un seul tenant', () => {
  it('un Événement de bord du milieu sans plafond', () => {
    expect(fautesDe('bord', (t) => { t.entries[10].max = null; })).toContain(`${auDisque('bord').entries[10].id}`);
  });
  it('un trou aux Événements d’escale, et une table qui s’arrête avant 21 (2d10 ± 1, l.128)', () => {
    expect(fautesDe('escale', (t) => { t.entries[3].max = (t.entries[3].max as number) - 1; })).toMatch(/ne couvrent pas/);
    expect(fautesDe('escale', (t) => { t.entries.pop(); })).toMatch(/s'arrête à 20 au lieu de 21/);
  });
  it('sous un d20, l’escale partirait de 0', () => {
    expect(fautesDe('escale', (t) => { t.die = { n: 1, sides: 20 }; })).toMatch(/commence à 1 au lieu de 0/);
  });
  it('une rangée seulement nommée n’appartient qu’aux Problèmes de véhicule', () => {
    expect(fautesDe('monte', (t) => { t.entries[1].min = null; t.entries[1].max = null; })).toMatch(/ne couvrent pas/);
  });

  it('les dés de chaque événement sont ceux de sa rangée au livre', () => {
    const nombres = (rangee: string) => rangee.replace(/–/g, '-').match(/-?\d+/g)!.map(Number).sort((a, b) => a - b);
    for (const { id, min, max, descRef } of (['bord', 'escale', 'rapide'] as const).flatMap((m) => rangeesDeVoyage(m, LIVRE))) {
      const cellule = descRef!.parts[0];
      expect.assert(cellule.kind === 'cellule', id);
      const bornes = [min, max].filter((b) => b !== null && b !== undefined);
      expect([...new Set(bornes)], id).toEqual([...new Set(nombres(cellule.row))]);
    }
  });
});

describe('un Problème de véhicule nomme la rangée qu’il devient (EDOC 044 l.87, l.103)', () => {
  const rangee = (id: string, min: number, max: number, champs: object = {}) => ({ id, min, max, label: id, descRef: auDisque('vehicule').entries[0].descRef, ops: [], ...champs });
  const table = (...entries: RangeeBrute[]) => fautes({ ...auDisque('vehicule'), entries });

  it.each(['nonMaitrise', 'nonMaitriseAuPas', 'plusViteQueLaMarche'])('%s : une rangée finale de la table, ni une inconnue ni une qui renvoie ailleurs', (champ) => {
    expect(table(rangee('depart', 1, 50, { [champ]: 'finale' }), rangee('finale', 51, 100))).toBe('');
    expect(table(rangee('depart', 1, 50, { [champ]: 'inconnue' }), rangee('finale', 51, 100))).toContain('« inconnue » ne nomme aucune rangée finale');
    expect(table(rangee('depart', 1, 50, { [champ]: 'relais' }), rangee('relais', 51, 90, { [champ]: 'finale' }), rangee('finale', 91, 100))).toContain('« relais » ne nomme aucune rangée finale');
  });
});

it('l’Usure n’inflige que des Blessures au navire (MDG 79 l.79)', () => {
  const usure = (t: TableBrute) => t.entries.find((r) => r.infligeUsure)!;
  expect(fautesDe('bord', (t) => { delete usure(t).consequence; })).toContain('L’Usure exige une conséquence');
});
