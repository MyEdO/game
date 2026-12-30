/** MyEdO/game#7024 sur les paquets livrés : dans chaque cadre d'une carte, le plan mis en page (`planDepuis`) nomme
 *  chaque lieu du cadre et chaque sortie du plan sans recouvrement (`fautesDuPlan`). */
import { describe, expect, it } from 'vitest';
import { listerProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { lireProjetLivre } from '../../../scripts/source/projetLivre.mjs';
import { catalogueDuPaquet } from './projetsLivres.testkit';
import { ouvrirLeBanc } from '../../../src/noyau/banc.testkit';
import { ECRAN_DE_LA_CARTE_DU_MONDE } from '../../../src/noyau/miseEnPageDuPlan';
import { planDepuis } from '../../../src/noyau/carteEnVue';
import { fautesDuPlan } from '../../../src/noyau/carteEnVue.testkit';
import { parseProject } from '../../../src/noyau/documentDeProjet';
import { type WorldMap } from '../../../src/noyau/worldMap';

/** Les fautes (`fautesDuPlan`) du plan de chaque cadre de `carte` (le monde, chaque ville à plan), mis en page à l'écran
 *  de la carte du monde sur un banc qui porte la carte, vu de nulle part, chacune dite avec son cadre. */
function fautesDesPlans(carte: WorldMap): string[] {
  const banc = ouvrirLeBanc();
  banc.setState({ worldMap: carte });
  return [null, ...(carte.regions ?? []).filter((r) => r.plan).map((r) => r.id)].flatMap((cadre) => {
    const plan = planDepuis(banc.getState(), carte, null, ECRAN_DE_LA_CARTE_DU_MONDE, cadre);
    return fautesDuPlan(plan).map((f) => `cadre ${cadre ?? 'monde'} : ${f}`);
  });
}

describe('chaque lieu d’un cadre est nommé sans recouvrement — paquets livrés (MyEdO/game#7024)', () => {
  it('sur chaque carte livrée, à chaque niveau de zoom de chaque cadre, aucun nom ne coupe un autre nom ni un symbole ; au plus fort, chaque lieu du cadre et chaque sortie est nommé', () => {
    const fautes = listerProjetsLivres().flatMap((rel) => {
      const carte = parseProject(lireProjetLivre(rel), catalogueDuPaquet(rel)).worldMap;
      return carte ? fautesDesPlans(carte).map((f) => `${rel} : ${f}`) : [];
    });
    expect(fautes, fautes.join('\n')).toEqual([]);
  });
});
