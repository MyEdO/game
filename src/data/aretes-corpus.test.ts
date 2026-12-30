import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue } from './schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from './schemas/catalogue/catalogueDeTest.testkit';
import { areteDessinee, masqueDuRegard, plateauDeLaScene } from '../noyau/monde/aretes';
import { heightAt, isWalkable, type Scene } from '../noyau/monde/scene';
import { estAbsent, terrainAbsent } from '../noyau/monde/terrain';
import { volumeDepuis } from '../noyau/monde/volume/volume';
import { casesMontrees } from '../noyau/monde/volume/volume.testkit';
import { bassinDeLaCaraque } from '../noyau/planDeNavire.testkit';
import { garanti } from '../lib/garanti';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const CAT = catalogueDuProcessus();
const structureAppearances = CAT['structureAppearance.json'];
const terrains = collectionDuCatalogue('terrains', CAT);

describe('les apparences de croisée livrées', () => {
  it('chaque apparence avec window.frame donne sa couleur au vantail de l’arête', () => {
    const porteuses = structureAppearances.filter((apparence) => apparence.window?.frame !== undefined);
    expect(porteuses.length, 'le catalogue fournit au moins une couleur de cadre').toBeGreaterThan(0);
    const monde = emptyScene('cadres-des-croisees', 4, 4, CAT);
    expect(
      porteuses
        .filter((apparence) => {
          const arete = areteDessinee(monde, { x: 0, y: 0, side: 'N', appearance: apparence.id, window: true }, CAT);
          return arete.piece !== 'fenetre' || arete.palette.accent !== apparence.window!.frame;
        })
        .map((apparence) => apparence.id),
      'chaque cadre de croisée déclaré doit atteindre la couleur accent de l’arête',
    ).toEqual([]);
  });
});

describe('plateau de la caraque — édition des terrains', () => {
  it('le plateau et son masque suivent deux catalogues de terrain sur la même scène et reviennent aux valeurs du premier (#4040)', () => {
    const base = bassinDeLaCaraque('E', ['nid-de-pie'], CAT);
    const { w } = base.dimensions;
    const vide = terrainAbsent(CAT);
    const poses = new Set(base.layers.flatMap((l) => l.tiles));
    const avecSol = (sol: string): Scene => ({ ...base, layers: base.layers.map((l) => (l.z === 3 ? { ...l, tiles: l.tiles.map((t, i) => (i === 4 * w + 11 ? sol : t)) } : l)) });
    const sol = garanti(terrains.map((t) => t.id).find((id) => !poses.has(id) && !estAbsent(id, CAT) && isWalkable(avecSol(id), 11, 4, 3, undefined, CAT)), 'terrains', 'un terrain marchable que la scène ne porte pas');
    const n = avecSol(sol);
    expect(n.layers.flatMap((l) => l.tiles).filter((t) => t === sol), `seule la case (11, 4, 3) porte « ${sol} »`).toHaveLength(1);
    const passerelle = [{ x: 11, y: 4, z: 3 }];
    const lu = (cat: Catalogue) => {
      const plateau = plateauDeLaScene(n, {}, passerelle, 'plateau', cat);
      const masque = masqueDuRegard(n, passerelle, 'plateau', cat);
      return { plateau, masque, hune: casesMontrees(volumeDepuis(n, null, undefined, cat).volume, masque).has('11,4,2') };
    };
    const avant = lu(CAT);
    expect(avant.hune, 'la hune, couvrant la passerelle où se tient le groupe, retirée').toBe(false);
    expect(avant.plateau.coupesDesNavires, 'le navire coupé au plancher de la hune').toEqual({ c1: heightAt(n, 11, 4, 2) });
    expect(lu(CAT).plateau, 'sous le même catalogue, le plateau relu est le même objet').toBe(avant.plateau);
    const sansPasserelle = catalogueDeTest({
      ...livreDe(CAT),
      'terrains.json': terrains.map((t) => (t.id === sol ? { ...t, absence: true } : t.id === vide ? { ...t, absence: undefined } : t)),
    });
    const edite = lu(sansPasserelle);
    expect(edite.hune, `« ${sol} » absent : la case (11, 4, 3) n'est plus couverte par la hune, montrée`).toBe(true);
    expect(edite.plateau.coupesDesNavires.c1, `« ${sol} » absent : le navire n’est plus coupé au plancher de la hune`).not.toBe(heightAt(n, 11, 4, 2));
    expect(edite.masque, `« ${sol} » absent : le masque change`).not.toEqual(avant.masque);
    expect(edite.plateau.cleDuRetrait, `« ${sol} » absent : la clé du retrait change`).not.toBe(avant.plateau.cleDuRetrait);
    expect(edite.plateau.oeilsSousPlafond, `« ${sol} » absent : la case (11, 4, 3) ne plafonne plus l’œil`).not.toEqual(avant.plateau.oeilsSousPlafond);
    expect(edite.plateau.cleDuMonde, 'catalogue édité : la clé du monde change').not.toBe(avant.plateau.cleDuMonde);
    const retour = lu(CAT);
    expect([retour.plateau.coupesDesNavires, retour.masque, retour.plateau.oeilsSousPlafond], 'le premier catalogue garde ses coupes, son masque et ses yeux')
      .toEqual([avant.plateau.coupesDesNavires, avant.masque, avant.plateau.oeilsSousPlafond]);
  });
});
