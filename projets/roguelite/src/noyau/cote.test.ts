/** Les destinations jouables du comptoir (MyEdO/game#6499, #6502, #6503). */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../../../../src/hote/catalogue';
import { entreeDe, placeServices } from '../../../../src/noyau';
import { carteDeLustrie, COLONIE, RELAIS_DU_COMPTOIR, SALLE_DU_COMPTOIR, scenesDeLustrie } from './cote';
import { JEU } from './lustrie';
import { rencontreDuSite } from './maitre';

describe('la côte de Lustrie', () => {
  it('chaque site a sa scène, une piste depuis la colonie et une sortie vers un port marchand', () => {
    const cat = composerLeJeu(JEU.composition);
    const carte = carteDeLustrie(cat);
    const scenes = new Set(scenesDeLustrie(carte, cat).map((scene) => scene.id));
    expect(scenes.size).toBe(carte.places.length);
    for (const lieu of carte.places) expect(scenes.has(lieu.scene.id)).toBe(true);
    expect(new Set(carte.routes.map((r) => r.id)).size).toBe(carte.routes.length);
    for (const route of carte.routes) expect(route.etapes).toBeGreaterThan(0);
    expect(carte.regions).toMatchObject([{ profilDeVoyage: { id: 'lustrie' }, nouveauMonde: true }]);
    const sites = carte.places.filter((p) => p.site);
    expect(sites).toHaveLength(8);
    expect(sites.filter((p) => !p.site?.rangee)).toHaveLength(1);
    expect(new Set(sites.map((p) => p.site?.rangee)).size).toBe(8);
    const pistes = carte.routes.filter((r) => r.modes.includes('pied'));
    for (const site of sites) {
      expect(site.site?.repli?.id).toBe(COLONIE);
      expect(pistes.some((r) => r.a.id === COLONIE && r.b.id === site.id)).toBe(true);
      const sortie = pistes.find((r) => r.a.id === site.id);
      expect(carte.places.find((p) => p.id === sortie?.b.id)?.market).toBeDefined();
    }
  });

  it('chaque rangée possède son terrain, les maîtres ne se présentent que si on les affronte', () => {
    const cat = composerLeJeu(JEU.composition);
    const carte = carteDeLustrie(cat);
    const scenes = scenesDeLustrie(carte, cat);
    const terrains = new Set<string>();
    for (const lieu of carte.places) {
      if (!lieu.site) continue;
      const rangee = lieu.site.rangee ?? 'rien-ne-subsiste';
      const scene = scenes.find((s) => s.id === lieu.scene.id);
      expect(scene?.encounters).toHaveLength(0);
      terrains.add(JSON.stringify(scene?.layers[0].tiles));
      const combat = rencontreDuSite(rangee, 4, cat);
      if (rangee === 'rien-ne-subsiste' || rangee === 'cite-ensevelie') {
        expect(combat).toBeNull();
      } else {
        expect(combat?.scene.layers).toEqual(scene?.layers);
        expect(combat?.scene.encounters).toMatchObject([{ id: combat?.rencontre }]);
      }
    }
    expect(terrains.size).toBe(8);
  });

  it('les cinq escales joignables à pied et en mer offrent le négoce des deux frets et la vente du butin', () => {
    const cat = composerLeJeu(JEU.composition);
    const carte = carteDeLustrie(cat);
    const ports = carte.places.filter((p) => p.port && p.id !== COLONIE);
    expect(Object.fromEntries(ports.map((p) => [p.id, p.services?.filter((s) => s.niveau).length]))).toEqual({
      'skeggi': 19, 'port-reaver': 8, 'swamp-town': 6, 'santa-magritta': 5, 'citadelle-du-crepuscule': 15,
    });
    for (const port of ports) {
      const trajets = carte.routes.filter((r) => r.a.id === COLONIE && r.b.id === port.id);
      expect(trajets.some((r) => r.sea && r.modes.includes('mer'))).toBe(true);
      expect(trajets.some((r) => r.modes.includes('pied'))).toBe(true);
      const services = placeServices(port, undefined, cat);
      expect(services.map((s) => s.kind)).toEqual(expect.arrayContaining(['port', 'marche']));
      expect(services.find((s) => s.kind === 'boutique')?.offres).toMatchObject([{ id: 'entrer' }]);
    }
  });

  it('le bois initial couvre les quatre établissements de la compagnie', () => {
    const cat = composerLeJeu(JEU.composition);
    for (const [id, enc] of Object.entries({
      [RELAIS_DU_COMPTOIR]: 20, 'hospice-du-comptoir': 40, 'forge-du-comptoir': 40, [SALLE_DU_COMPTOIR]: 30,
    })) {
      expect(entreeDe('lieuxServices', id, cat)?.niveaux).toMatchObject([
        { cout: { objets: [{ fret: { id: 'bois-mer' }, enc }] } },
      ]);
    }
  });
});
