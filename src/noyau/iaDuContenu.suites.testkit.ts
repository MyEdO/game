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

/** La tranche que tient le fichier de test `url` : ceux de son nom au numéro près (`<nom>-<k>`) se partagent un catalogue, leur
 *  nombre faisant celui des tranches ; `tient` au rang d'une entrée, qu'aucun catalogue ne porte (`-1`) dans la première. */
function trancheDe(url: string): { rang: number; tient: (i: number) => boolean } {
  const fichier = fileURLToPath(url);
  const [nom, suite] = basename(fichier).split(/(?<=-)\d+(?=\.)/);
  const tranches = readdirSync(dirname(fichier)).filter((f) => f.startsWith(nom) && f.endsWith(suite) && /^\d+$/.test(f.slice(nom.length, -suite.length)));
  const rang = tranches.indexOf(basename(fichier));
  return { rang, tient: (i) => Math.max(0, i) % tranches.length === rang };
}

const REGLES = (toutes: boolean): string => (toutes ? 'toutes les règles optionnelles actives' : 'règles par défaut');

/** Une tranche (`trancheDe`) des sorts du `coeur` : règles par défaut, l'accord au stock ; `toutes` actives, ceux qu'il ne porte
 *  pas restent servis. */
export function suiteDesSorts(url: string, coeur: Coeur, toutes = false): void {
  const { rang, tient } = trancheDe(url);
  const cat = catalogueDeLaPasse(coeur, toutes);
  const tous = sortsDuCombat(cat);
  const siens = (id: string): boolean => tient(tous.findIndex((s) => s.id === id));

  describe(`les sorts du cœur ${coeur}, ${REGLES(toutes)}, tranche ${rang + 1}`, () => {
    let releve: ReturnType<typeof sortsNonServis>;
    beforeAll(() => {
      releve = surUnBancHorsTest((banc) => { banc.recomposer(cat); return sortsNonServis(banc, (toutes ? sortsServis(tous, coeur) : tous).filter((s) => siens(s.id))); });
    }, 120_000);

    it('chacun est servi, ou au stock', () => {
      if (toutes) expect(releve.nonServis).toEqual([]);
      else expect(ecartsAuStock(releve.nonServis, coeur, 'sorts', siens)).toEqual(ACCORD);
    });
    it('aucune décision ne change l’état du jeu', () => { expect(releve.ecarts).toEqual([]); });
    it('aucune décision ne lève', () => { expect(releve.leves).toEqual([]); });
  });
}

/** Les gestes du `coeur` : règles par défaut, l'accord au stock ; `toutes` actives, ceux qu'il ne porte pas restent servis. */
export function suiteDesGestes(coeur: Coeur, toutes: boolean, scenarios: CombatsDeScenario): void {
  describe(`les gestes du cœur ${coeur}, ${REGLES(toutes)}`, () => {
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
