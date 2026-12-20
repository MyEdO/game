/** MyEdO/game#7024 sur les paquets livrés : un lieu qu'une route de mer (`MapRoute.sea`) atteint touche la mer du décor de son cadre. */
import { describe, expect, it } from 'vitest';
import { listerProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { lireProjetLivre } from '../../../scripts/source/projetLivre.mjs';
import { dansLeContour } from '../../../src/noyau/decorDeCarte';
import { CADRE, RAYON_DU_LIEU, UNITES_DU_PLAN_DE_CARTE, cadreDe, parseProject, type WorldMap } from '../../../src/noyau/worldMap';

/** Les points du bord du symbole d'un lieu où la mer se cherche, autour de son centre. */
const POINTS_DU_BORD = 16;
/** Le bord du symbole d'un lieu, en unités de position autour de son centre : le cercle de son rayon au cadre (`RAYON_DU_LIEU`). */
const BORD = Array.from({ length: POINTS_DU_BORD }, (_, i) => {
  const angle = (i / POINTS_DU_BORD) * 2 * Math.PI;
  return { x: (Math.cos(angle) * RAYON_DU_LIEU * UNITES_DU_PLAN_DE_CARTE) / CADRE.w, y: (Math.sin(angle) * RAYON_DU_LIEU * UNITES_DU_PLAN_DE_CARTE) / CADRE.h };
});

/** Les lieux de la carte `carte` qu'une route de mer atteint, chacun avec son cadre (`cadreDe`, `null` au monde) et les
 *  mers (`eau/mer`) du décor de ce cadre ; un lieu dont le cadre n'a aucun décor n'y est pas. */
function ports(carte: WorldMap) {
  const atteints = new Set(carte.routes.filter((r) => r.sea).flatMap((r) => [r.a.id, r.b.id]));
  return carte.places.filter((p) => atteints.has(p.id)).flatMap((p) => {
    const cadre = cadreDe(carte, { lieu: p.id });
    const decor = cadre === null ? carte.decor : carte.regions?.find((r) => r.id === cadre)?.plan?.decor;
    return decor ? [{ lieu: p, cadre, mers: decor.zones.filter((z) => z.motif === 'eau/mer') }] : [];
  });
}

/** Les ports de `carte` (`ports`) dont le symbole ne touche aucune mer de son cadre : ni son centre ni son bord (`BORD`)
 *  n'est dans le contour de l'une d'elles. */
function portsATerre(carte: WorldMap): string[] {
  return ports(carte)
    .filter(({ lieu, mers }) => ![{ x: 0, y: 0 }, ...BORD].some((d) => mers.some((m) => dansLeContour({ x: lieu.pos.x + d.x, y: lieu.pos.y + d.y }, m.contour))))
    .map(({ lieu, cadre }) => `${lieu.id} (cadre ${cadre ?? 'monde'})`);
}

const CARTES = listerProjetsLivres().flatMap((rel) => {
  const carte = parseProject(lireProjetLivre(rel)).worldMap;
  return carte ? [[rel, carte] as const] : [];
});

describe('un port est au rivage de son cadre — paquets livrés (MyEdO/game#7024)', () => {
  it('les paquets livrés portent des ports sur une carte décorée, au monde ET dans le plan d’une région', () => {
    const cadres = CARTES.flatMap(([, carte]) => ports(carte).map((p) => p.cadre));
    expect(cadres.some((c) => c === null), 'un port au cadre du monde au moins').toBe(true);
    expect(cadres.some((c) => c !== null), 'un port dans le plan d’une région au moins').toBe(true);
  });

  it('sur chaque carte livrée, le symbole de chaque port touche une mer du décor de son cadre', () => {
    const fautes = CARTES.flatMap(([rel, carte]) => portsATerre(carte).map((port) => `${rel} : ${port}`));
    expect(fautes, fautes.join('\n')).toEqual([]);
  });
});
