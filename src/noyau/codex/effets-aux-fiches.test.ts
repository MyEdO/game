/** Aucune fiche du Codex ne tait un Flow que son entrée joue (#6677) : chaque Flow d'une copie du catalogue est tracé, puis
 *  toutes les fiches se construisent ; un Flow qu'aucune n'a lu est tu. Une variante se lit à la fiche de la partie qui la joue. */
import { expect, it, vi } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { DATASET_DE_LA_CATEGORIE } from '../../data/schemas/_cles-de-dataset.generated';
import { bibliothequeDe, composer } from '../../data/schemas/catalogue/catalogue';
import { isFlowNode } from '../../engine/flowCore';
import type { CodexItem } from './fiche';
import { categoriesIn, CODEX_GROUPS } from './registry';

const estObjet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

it('chaque Flow d’une entrée du Codex est lu par une fiche', () => {
  const livre = catalogueDuProcessus();
  const bibliotheque = JSON.parse(JSON.stringify(bibliothequeDe(livre))) as Record<string, unknown>;
  const cat = composer(bibliotheque, livre.composition);
  const tus = new Set<string>();
  const traces = new WeakSet<object>();
  const vus = new Set<object>();
  const tracer = (flow: object, chemin: string): object => {
    tus.add(chemin);
    const trace = new Proxy(flow, { get: (cible, champ, lecteur) => { tus.delete(chemin); return Reflect.get(cible, champ, lecteur); } });
    traces.add(trace);
    return trace;
  };
  const parcourir = (v: unknown, chemin: string): void => {
    if (!estObjet(v) || vus.has(v)) return;
    vus.add(v);
    for (const [cle, enfant] of Object.entries(v)) {
      if (cle === 'variants') continue;
      const ici = `${chemin}.${estObjet(enfant) && typeof enfant.id === 'string' ? enfant.id : cle}`;
      if (isFlowNode(enfant)) v[cle] = tracer(enfant, ici);
      else parcourir(enfant, ici);
    }
  };
  const auxFiches = new Set<string>(Object.values(DATASET_DE_LA_CATEGORIE).map(({ fichier }) => fichier));
  for (const [fichier, racine] of Object.entries(cat)) if (auxFiches.has(fichier)) parcourir(racine, fichier);
  const nombre = tus.size;
  // Un Proxy ne se clone pas : la copie d'une fiche garde ses Flows tracés.
  const copier = (v: unknown): unknown => {
    if (!estObjet(v) || traces.has(v)) return v;
    return Array.isArray(v) ? v.map(copier) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copier(x)]));
  };
  /** Ce que `fiche` et celles qu'elle porte montrent se bâtit à sa lecture. */
  const lire = (fiche: Pick<CodexItem, 'sections' | 'tabs'>): void => { void fiche.sections; for (const onglet of fiche.tabs ?? []) void onglet.sections; };
  vi.stubGlobal('structuredClone', copier);
  try {
    for (const categorie of CODEX_GROUPS.flatMap((g) => categoriesIn(g, bibliotheque, cat))) for (const fiche of categorie.items) lire(fiche);
  } finally {
    vi.unstubAllGlobals();
  }
  expect(nombre, 'des Flows tracés').toBeGreaterThan(1000);
  expect([...tus]).toEqual([]);
}, 60_000);
