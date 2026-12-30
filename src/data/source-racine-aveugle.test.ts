import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { auditDataset } from '../../scripts/guards/lib/citationCoverage.mjs';

/**
 * Garde-fou « une source RACINE rend le dataset AVEUGLE » (#1467 L1b V-Src).
 *
 * `auditDataset` (`scripts/guards/lib/citationCoverage.mjs`) donne la PRIORITÉ à la racine : dès
 * qu'un objet racine porte `source`/`_source`/`maison`, le verdict est `{ total: 1, cited: 1 }` et le
 * fichier ENTIER est réputé couvert — sous-tables comprises. C'est la convention documentée pour un
 * objet de config unique (`SourceRef`, `src/data/schemas/grammaire/valeurs/source.ts`), et c'est exactement ce qui
 * la rend dangereuse pour un dataset dont les VRAIES citations vivent PAR ENTRÉE : poser une source
 * racine sur l'un d'eux ferait sortir toutes ses sous-entrées du dénominateur de la garde de
 * couverture, sans qu'aucun test ne rougisse.
 *
 * Ce test verrouille la classe MESURÉE (2026-08-27) des datasets « cités par entrée, racine nue » :
 * chacun doit rester de forme `map-of-lists`, à 100 % de couverture, et ne JAMAIS acquérir de
 * citation racine. Le compte de sous-entrées réellement mesurées est gelé : il ne peut que monter
 * (nouvelle donnée) — s'il s'effondre, c'est qu'une racine a avalé le dataset.
 */

const DATA_DIR = __dirname;

/**
 * Datasets dont la racine est NUE et dont chaque sous-entrée porte sa propre citation — relevé au
 * geste (#1467 L1b V-Src, étendu V-FLIP-CONFIG) sur les datasets de la classe « cité par entrée » : ce sont les seuls
 * dont la racine ne porte ni `source` ni `maison`, donc les seuls qu'une source racine rendrait
 * aveugles. Les autres portent déjà leur citation sur leurs entrées de premier niveau et sont
 * couverts par `citation-coverage-guard.test.ts`.
 */
const RACINE_NUE = [
  'sea-perils.json',
  'land-cargo.json',
  'river-perils.json',
  'weather.json',
  'mass-battle.json',
  'arcane-phenomena.json',
  'ship-construction.json',
  'crew-test-types.json',
  'disponibilite.json',
  'naval-progression.json',
] as const;

/** Sous-entrées RÉELLEMENT mesurées par la garde de couverture — PLANCHER (il ne peut que monter).
 *  490 au 2026-08-27 ; 570 au 2026-08-28, les 80 entrées d'`aa-criticals.json` entrant dans la classe
 *  avec leur `source` par entrée (#1467 L1b V-FLIP-CONFIG) ; 454 le même jour, `miscast.json` SORTANT
 *  de la classe (#1467 L1b V-FLIP-TABLE) : sa racine est une LISTE de 5
 *  documents, chacun portant SA `source` — aucune racine à rendre aveugle.
 *
 *  Ses 116 entrées (5 documents + 111 rangées) restent SOUS garde de couverture, mesuré : le bras
 *  `array-of-documents` d'`auditDataset` (`scripts/guards/lib/citationCoverage.mjs`) descend dans la
 *  charge `entries[]` de chaque document, rend 116/116 cités, et `citation-coverage-guard.test.ts`
 *  en gèle la morsure (une source de rangée retirée est nommée `<doc>.<rangée>`). Le retrait de la
 *  classe RACINE_NUE ne baisse donc pas la couverture réelle — il change de garde.
 *
 *  294 le 2026-09-02 : `criticals.json` ET `aa-criticals.json` SORTENT de la classe (#1657 B2a) par
 *  le MÊME chemin que `miscast` — les deux racines-objet nues sont devenues 8 documents-tables dans
 *  un seul fichier, chacun portant SA `source` (LDB 174 ×4, AA 83/83/84/85). Il n'y a plus de racine
 *  à rendre aveugle, et leurs 168 entrées (8 documents + 160 rangées) restent SOUS garde de
 *  couverture, mesuré : `auditDataset` rend `array-of-documents` 168/168.
 *
 *  272 le 2026-11-05 : les 22 cargaisons de `sea-cargo.json` et `land-cargo.json` forment le dataset-liste
 *  `cargoes.json` (#1684), cité par entrée sous `citation-coverage-guard.test.ts` (forme `array`) ;
 *  `sea-cargo.json`, sans liste, SORT de la classe et porte la citation de son chapitre à la racine
 *  (MDG 81 l.3), comme `river-navigation.json`.
 *
 *  262 le 2026-11-19 (#4381) : les 10 lignes de `mass-battle.json › warMachines` deviennent des références aux
 *  engins d'ADE II. Le catalogue `siege-engines.json` relève de la garde `citation-coverage-guard.test.ts`
 *  (forme `array`, 22/22 cités).
 *
 *  260 le 2026-12-22 (#7491) : les 2 paliers de `sea-navigation.json › forcerLeRythme` se lisent aux propulsions
 *  (`propulsions.json`, citées par entrée) ; `sea-navigation.json`, sans liste, SORT de la classe et porte la citation
 *  de son chapitre à la racine (MDG 59-70), comme `sea-cargo.json`.
 *
 *  245 le 2026-12-30 (#6599) : les tables de `sea-events.json` sont des documents de `tables.json`, qui porte SA `source`
 *  par table (forme `array`, sous `citation-coverage-guard.test.ts`).
 *
 *  231 le 2026-12-30 (#6655) : `sea-weather.json` rejoint `weather.json`, sa rose des vents `sea-navigation.json`. */
const SOUS_ENTREES_MESUREES = 231;

const lire = (f: string): unknown => JSON.parse(readFileSync(join(DATA_DIR, f), 'utf8'));

describe('source RACINE aveugle — datasets cités par entrée (#1467 L1b)', () => {
  it('aucun dataset de la classe ne porte de citation à la RACINE', () => {
    const fautifs: string[] = [];
    for (const f of RACINE_NUE) {
      const racine = lire(f) as Record<string, unknown>;
      for (const cle of ['source', '_source', 'maison']) {
        if (racine[cle] !== undefined) fautifs.push(`${f} : \`${cle}\` posée à la racine`);
      }
    }
    expect(fautifs, `citation(s) racine — les sous-entrées sortiraient de la garde :\n  ${fautifs.join('\n  ')}`).toEqual([]);
  });

  it('chacun reste de forme `map-of-lists` et cité à 100 % par entrée', () => {
    const fautifs: string[] = [];
    for (const f of RACINE_NUE) {
      const { shape, total, cited, missing } = auditDataset(lire(f));
      if (shape !== 'map-of-lists') fautifs.push(`${f} : forme « ${shape} » (map-of-lists attendue)`);
      if (cited !== total) fautifs.push(`${f} : ${total - cited} entrée(s) sans citation (${missing.slice(0, 5).join(', ')})`);
    }
    expect(fautifs, fautifs.join('\n  ')).toEqual([]);
  });

  it('le nombre de sous-entrées SOUS garde ne s’effondre pas (une racine les avalerait)', () => {
    const total = RACINE_NUE.reduce((n, f) => n + auditDataset(lire(f)).total, 0);
    expect(total).toBeGreaterThanOrEqual(SOUS_ENTREES_MESUREES);
  });
});
