/** La carte du Reikland du paquet du projet, jugée par ses seules gardes génériques, sur chacune de ses entrées.
 *  MyEdO/game#5584 ; MyEdO/game#5631 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { idDeMotifDeTraceSchema, idDeMotifDeZoneSchema, idDeMotifPoseSchema } from '../../../src/data/schemas/grammaire/valeurs/motifs';
import { parseProject } from '../../../src/noyau/documentDeProjet';
import chroniquesProjet from '../chroniques-projet.json';

const cat = composerLeJeu({ regles: {} });
const { scenes, worldMap } = parseProject(structuredClone(chroniquesProjet), cat);
const carte = worldMap!;

describe('la carte du Reikland', () => {
  it('chaque lieu est un lieu du Codex des lieux', () => {
    const codex = new Set<string>((cat['locations.json'] ?? []).map((l) => l.id));
    expect(carte.places.filter((p) => !codex.has(p.id)).map((p) => p.id)).toEqual([]);
  });

  it('chaque lieu mène à une scène du paquet', () => {
    const paquet = new Set(scenes.map((s) => s.id));
    expect(carte.places.filter((p) => !paquet.has(p.scene.id)).map((p) => p.id)).toEqual([]);
  });

  it('chaque route relie deux lieux de la carte', () => {
    const lieux = new Set(carte.places.map((p) => p.id));
    expect(carte.routes.filter((r) => !lieux.has(r.a.id) || !lieux.has(r.b.id) || r.a.id === r.b.id).map((r) => r.id)).toEqual([]);
  });

  it('depuis chaque lieu, tout autre lieu est atteignable par les routes de la carte', () => {
    const voisins = new Map<string, string[]>(carte.places.map((p) => [p.id, []]));
    for (const r of carte.routes) {
      if (r.from?.id !== r.b.id) voisins.get(r.a.id)?.push(r.b.id);
      if (r.from?.id !== r.a.id) voisins.get(r.b.id)?.push(r.a.id);
    }
    const atteints = (depart: string): Set<string> => {
      const vus = new Set([depart]);
      for (const ici of vus) for (const v of voisins.get(ici) ?? []) vus.add(v);
      return vus;
    };
    const isoles = carte.places.flatMap((p) => {
      const vus = atteints(p.id);
      return carte.places.filter((q) => !vus.has(q.id)).map((q) => `${p.id} → ${q.id}`);
    });
    expect(isoles).toEqual([]);
  });

  it('aucune route n’est une liaison déduite à vol d’oiseau : chacune suit un chemin ou un cours d’eau relevé. MyEdO/game#5702', () => {
    expect(carte.routes.filter((r) => /vol d[’']oiseau/.test(r.provenances?.km?.maison ?? '')).map((r) => r.id)).toEqual([]);
  });

  it('le schéma du projet valide le paquet, sa carte et ses scènes', () => {
    expect(() => parseProject(structuredClone(chroniquesProjet), cat)).not.toThrow();
  });

  it('la carte porte son décor : des zones et des tracés, chacun d’un motif du registre', () => {
    const decor = carte.decor!;
    expect(decor.zones.length).toBeGreaterThan(0);
    expect(decor.traces.length).toBeGreaterThan(0);
    const fautifs = [
      ...decor.poses.filter((p) => !idDeMotifPoseSchema.safeParse(p.motif).success),
      ...decor.zones.filter((z) => !idDeMotifDeZoneSchema.safeParse(z.motif).success),
      ...decor.traces.filter((t) => !idDeMotifDeTraceSchema.safeParse(t.motif).success),
    ];
    expect(fautifs.map((e) => e.id)).toEqual([]);
  });
});
