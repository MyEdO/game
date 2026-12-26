/**
 * LES SUITES DE L'IA DEVANT LE CONTENU (#5042) : ce que relève `iaDuContenu.testkit.ts`, confronté au stock (`STOCK`), une
 * part par fichier de test.
 */
import { readdirSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { setCadence } from '../engine/cadence';
import type { Coeur } from '../engine/modeleDeProgression';
import { surUnBancHorsTest } from './banc.testkit';
import {
  ACCORD, catalogueDeLaPasse, ecartsAuStock, FAMILLES_DE_GESTES, gestesNonServis, horsDuStock, nonServisHorsDuStock, sortsDuCombat, sortsNonServis,
  sortsServis, type CombatsDeScenario,
} from './iaDuContenu.testkit';

/** Une tranche des sorts du `coeur`, règles par défaut : les fichiers `ia-se-sert-des-sorts-<coeur>-<k>` se partagent les
 *  sorts au rang du catalogue, `url` nommant le sien ; leur nombre fait celui des tranches. */
export function suiteDesSorts(url: string, coeur: Coeur): void {
  const fichier = fileURLToPath(url);
  const tranches = readdirSync(dirname(fichier)).filter((f) => new RegExp(`^ia-se-sert-des-sorts-${coeur}-\\d+\\.`).test(f));
  const rang = tranches.indexOf(basename(fichier));
  const cat = catalogueDeLaPasse(coeur, false);
  const sorts = sortsDuCombat(cat);
  /** Un id qui n'est plus au catalogue tombe dans la première. */
  const siens = (id: string): boolean => Math.max(0, sorts.findIndex((s) => s.id === id)) % tranches.length === rang;

  describe(`les sorts du cœur ${coeur}, tranche ${rang + 1}`, () => {
    let releve: ReturnType<typeof sortsNonServis>;
    beforeAll(() => { releve = surUnBancHorsTest((banc) => { banc.recomposer(cat); return sortsNonServis(banc, sorts.filter((s) => siens(s.id))); }); }, 120_000);

    it('chacun est servi, ou au stock', () => { expect(ecartsAuStock(releve.nonServis, coeur, 'sorts', siens)).toEqual(ACCORD); });
    it('aucune décision ne change l’état du jeu', () => { expect(releve.ecarts).toEqual([]); });
    it('aucune décision ne lève', () => { expect(releve.leves).toEqual([]); });
  });
}

/** Les sorts que l'IA sert au `coeur`, toutes les règles optionnelles actives. */
export function suiteDesSortsToutesRegles(coeur: Coeur): void {
  it(`ceux que l’IA sert au cœur ${coeur} le sont encore, toutes les règles optionnelles actives`, () => {
    const cat = catalogueDeLaPasse(coeur, true);
    const { nonServis } = surUnBancHorsTest((banc) => { banc.recomposer(cat); return sortsNonServis(banc, sortsServis(sortsDuCombat(cat), coeur)); });
    expect(nonServis).toEqual([]);
  }, 120_000);
}

/** Les gestes du `coeur` : règles par défaut, l'accord au stock ; `toutes` actives, ceux qu'il ne porte pas restent servis. */
export function suiteDesGestes(coeur: Coeur, toutes: boolean, scenarios: CombatsDeScenario): void {
  describe(`les gestes du cœur ${coeur}, ${toutes ? 'toutes les règles optionnelles actives' : 'règles par défaut'}`, () => {
    let releve: ReturnType<typeof gestesNonServis>;
    beforeAll(() => {
      releve = surUnBancHorsTest((banc) => { banc.recomposer(catalogueDeLaPasse(coeur, toutes)); setCadence('auto'); return gestesNonServis(banc, scenarios, toutes ? horsDuStock(coeur) : undefined); });
    }, 300_000);

    it.each(FAMILLES_DE_GESTES)('%s : chacun est servi, ou au stock', (famille) => {
      if (toutes) expect(nonServisHorsDuStock(releve[famille], coeur, famille)).toEqual([]);
      else expect(ecartsAuStock(releve[famille], coeur, famille)).toEqual(ACCORD);
    });
  });
}
