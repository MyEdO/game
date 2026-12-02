/** La carte du Reikland du projet, jugée par ses seules gardes génériques, sur chacune de ses entrées. MyEdO/game#5584 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { documentDeProjet, emptyNarratif } from '../../../src/noyau';
import { parseProject } from '../../../src/noyau/worldMap';
import { reikland } from '../reikland';

const cat = composerLeJeu({ regles: {} });
const { carte, scenes } = reikland(cat);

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

  it('le schéma du projet valide la carte et ses scènes', () => {
    const doc = documentDeProjet({ id: 'chroniques', type: 'projet', label: 'Chroniques', versionContenu: 1, maison: 'la carte du Reikland du projet chroniques, MyEdO/game#5584' }, scenes, { worldMap: carte, narratif: emptyNarratif() });
    expect(() => parseProject(doc, cat)).not.toThrow();
  });
});
