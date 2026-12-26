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
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { surUnBancHorsTest, type Banc } from './banc.testkit';
import type { Famille } from './iaDuContenu.stock.testkit';
import {
  ACCORD, catalogueDeLaPasse, ecartsAuStock, gestesNonServis, gestesOffertsNonServis, jugeeEn4e, manoeuvresNonServies, servies, sortsDuCombat, sortsNonServis,
  sourcesDeGeste, type CombatsDeScenario, type NonServie,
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

/** La tranche (`trancheDe`) des entrées de la `famille` au `coeur` : celles que la passe relève, et le verdict de ce que l'IA n'en
 *  sert pas. Règles par défaut, l'accord au stock, ce qu'il dit sans effet en combat jugé en 4e pour les deux cœurs (`jugeeEn4e`) ; `toutes` actives, celles qu'il ne porte pas restent servies. */
function partDeLaFamille<E extends { id: string }>(url: string, coeur: Coeur, toutes: boolean, famille: Famille, entreesDe: (cat: Catalogue) => readonly E[]) {
  const { rang, tient } = trancheDe(url);
  const cat = catalogueDeLaPasse(coeur, toutes);
  const entrees = entreesDe(cat);
  const siennes = (id: string): boolean => !jugeeEn4e(coeur, famille, id) && tient(entrees.findIndex((x) => x.id === id));
  return {
    cat, nom: `du cœur ${coeur}, ${REGLES(toutes)}, tranche ${rang + 1}`,
    entrees: (toutes ? servies(entrees, coeur, famille) : entrees).filter((x) => siennes(x.id)),
    juger: (nonServies: readonly NonServie[]): void => {
      if (toutes) expect(nonServies).toEqual([]);
      else expect(ecartsAuStock(nonServies, coeur, famille, siennes)).toEqual(ACCORD);
    },
  };
}

/** Une tranche des sorts du `coeur`. */
export function suiteDesSorts(url: string, coeur: Coeur, toutes = false): void {
  const { cat, nom, entrees, juger } = partDeLaFamille(url, coeur, toutes, 'sorts', sortsDuCombat);

  describe(`les sorts ${nom}`, () => {
    let releve: ReturnType<typeof sortsNonServis>;
    beforeAll(() => { releve = surUnBancHorsTest((banc) => { banc.recomposer(cat); return sortsNonServis(banc, entrees); }); }, 120_000);

    it('chacun est servi, ou au stock', () => { juger(releve.nonServis); });
    it('aucune décision ne change l’état du jeu', () => { expect(releve.ecarts).toEqual([]); });
    it('aucune décision ne lève', () => { expect(releve.leves).toEqual([]); });
  });
}

/** Une tranche d'une `famille` que l'IA sert à son tour joué, `relever` rendant celles des entrées qu'il ne sert pas. */
function suiteDesTours<E extends { id: string }>(
  url: string, coeur: Coeur, toutes: boolean, famille: Famille, titre: string, entreesDe: (cat: Catalogue) => readonly E[], relever: (banc: Banc, entrees: readonly E[]) => NonServie[],
): void {
  const { cat, nom, entrees, juger } = partDeLaFamille(url, coeur, toutes, famille, entreesDe);

  it(`${titre} ${nom} : chaque entrée est servie, ou au stock`, () => {
    juger(surUnBancHorsTest((banc) => { banc.recomposer(cat); setCadence('auto'); return relever(banc, entrees); }));
  }, 120_000);
}

/** Une tranche des manœuvres du `coeur`. */
export const suiteDesManoeuvres = (url: string, coeur: Coeur, toutes = false): void =>
  suiteDesTours(url, coeur, toutes, 'manoeuvres', 'les manœuvres', (cat) => collectionDuCatalogue('maneuvers', cat), manoeuvresNonServies);

/** Une tranche des sorts et objets du `coeur` qui offrent un geste. */
export const suiteDesGestesOfferts = (url: string, coeur: Coeur, toutes = false): void =>
  suiteDesTours(url, coeur, toutes, 'gestesOfferts', 'les gestes offerts', sourcesDeGeste, gestesOffertsNonServis);

/** Une tranche des gestes de la barre du `coeur`. */
export const suiteDesGestes = (url: string, coeur: Coeur, toutes: boolean, scenarios: CombatsDeScenario): void =>
  suiteDesTours(url, coeur, toutes, 'gestes', 'les gestes de la barre', (cat) => collectionDuCatalogue('actions', cat), (banc, gestes) => gestesNonServis(banc, gestes, scenarios));
