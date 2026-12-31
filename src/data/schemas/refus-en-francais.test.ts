/**
 * LANGUE des refus de schéma (#1588) — règle 4 : l'écran est en français, et un refus de schéma EST
 * ce que l'auteur lit quand le Compendium ou l'éditeur rejettent sa saisie. La carte d'erreurs FR de
 * zod est posée UNE fois (`src/lib/zodEnFrancais.ts`).
 *
 * Deux volets, chacun sur le chemin RÉEL de son cas :
 *  - la porte par FICHIER (`validateDataset`) — le refus que le Compendium rend au save ;
 *  - la GARDE DE CLASSE : tout fichier de PRODUCTION de `src/**` qui importe zod en VALEUR atteint la
 *    locale transitivement. Sans elle, un schéma futur bâti hors de la grammaire parlerait anglais
 *    sans qu'aucun banc ne bouge.
 *
 * Le refus reste NOMINATIF : chemin du champ et options attendues sont conservés. Traduire n'est pas
 * appauvrir.
 */
import { describe, it, expect } from 'vitest';
import { resolve, sep } from 'node:path';
import { clotureDImports, sourceALExecution, type Arc } from '../../../scripts/guards/lib/importGraph.mjs';
import { readCorpus } from '../../../scripts/guards/lib/sourceCorpus.mjs';
import { validateDataset } from './validate';
import weatherJson from '../weather.json';
import { catalogueDuProcessus } from '../catalogueDuProcessus';

/** Les mots que zod prononce en ANGLAIS, toutes familles d'issue confondues (sa locale `en`). */
const ANGLAIS = /\bInvalid\b|\bToo small\b|\bToo big\b|\bUnrecognized keys?\b|\bexpected\b|\breceived\b/;

/** Le chemin absolu de `rel`, tel que la marche nomme ses modules (`clotureDImports`). */
const posix = (rel: string): string => resolve(rel).split(sep).join('/');

const copie = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

describe('les refus de schéma parlent français (#1588)', () => {
  it('porte par FICHIER — une OPTION hors énumération : refus français, au chemin, options conservées', () => {
    const doc = copie(weatherJson);
    const temperature = doc.temperatures[0]!;
    Object.assign(temperature, { exposure: 'tiede' });

    const dit = validateDataset('weather.json', doc, catalogueDuProcessus());

    expect(dit, 'le document corrompu doit être refusé').not.toBeNull();
    expect(dit).not.toMatch(ANGLAIS);
    expect(dit).toContain(`Températures « ${temperature.id} » › Exposition`);
    // Les options attendues restent NOMMÉES : un refus qui dirait seulement « invalide » n'apprend rien.
    expect(dit).toContain('"chaleur"');
    expect(dit).toContain('"froid"');
  });

  /**
   * GARDE DE CLASSE — la question n'est pas « ce cas parle-t-il français ? » mais « un schéma
   * PEUT-IL naître hors de la locale ? ». Réponse mesurée sur le source À L'EXÉCUTION : un import que
   * la compilation efface ne porte aucun effet de module, il ne compte donc ni comme porteur de zod ni
   * comme atteinte (`sourceALExecution`, `scripts/guards/lib/importGraph.mjs`).
   */
  it('GARDE — tout fichier de production de `src/**` important zod en VALEUR atteint la locale', { timeout: 120_000 }, () => {
    const LOCALE = 'src/lib/zodEnFrancais.ts';
    const ZOD_EN_VALEUR = /\bfrom\s*['"]zod['"]|\bimport\s*['"]zod['"]/;

    const porteurs = readCorpus(['src'])
      .filter(({ rel }) => rel !== LOCALE)
      // Un source dont le TEXTE ne nomme pas zod n'en importe rien : seul le reste passe par l'oracle.
      .filter(({ rel, text }) => ZOD_EN_VALEUR.test(text) && ZOD_EN_VALEUR.test(sourceALExecution(rel, text)))
      .map(({ rel }) => rel);

    // Plancher anti-faux-vert : un porteur TÉMOIN dans `schemas/**` et un hors, que le périmètre doit voir.
    expect(porteurs, 'périmètre sans ses témoins = faux vert : la garde ne mesurerait rien')
      .toEqual(expect.arrayContaining(['src/data/schemas/defs/scene/props.ts', 'src/noyau/persistance/bibliotheque.ts']));

    // UNE marche depuis tous les porteurs, puis ses arcs remontés depuis la locale.
    const cache = new Map<string, Arc[] | null>();
    clotureDImports(porteurs.map(posix), { typesEffaces: true, cache });
    const importeurs = new Map<string, string[]>();
    for (const [abs, arcs] of cache) for (const { cible } of arcs ?? []) importeurs.set(cible, [...(importeurs.get(cible) ?? []), abs]);
    const atteignent = new Set([posix(LOCALE)]);
    for (const abs of atteignent) for (const importeur of importeurs.get(abs) ?? []) atteignent.add(importeur);
    const orphelins = porteurs.filter((f) => !atteignent.has(posix(f)));
    expect(orphelins).toEqual([]);
  });
});
