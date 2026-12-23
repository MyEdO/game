/**
 * LE CADRE DE LA CARTE JOUÉ À L'HÔTE TEXTE (MyEdO/game#4277) : le groupe se tient dans une ville à plan, la carte de la
 * partie (`Projection.monde`) montre son plan ; la sortie que ce plan offre, jouée par les seuls outils de l'hôte
 * (`changerDeCadre`), montre la carte du monde, la ville en un symbole, à la partie que rejoue son fichier.
 *
 * Carte, scènes et scénario CONSTRUITS.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { fermerLaTable, table } from './hote.testkit';
import { lireLeFichier, rejouer } from './partieTexte';
import { projeter } from './vue';
import { catalogueDeLaPartie } from '../../src/hote/contenu';
import { contenu as contenuDuCommun } from '../../src/scenes/fixtures/contenuDuCommun';
import { buildScene } from '../../src/noyau/mapSpec';
import { heros } from '../../src/noyau/herosDeRencontre.testkit';
import { carteEcrite } from '../../src/noyau/worldMap';
import type { TestScenario } from '../../src/scenes/test-scenarios/_shared';

/** La scène du lieu `lieu`. */
const sceneDu = (lieu: string) => buildScene({ id: `scene-${lieu}`, label: lieu, size: [6, 6], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour' });

/** Le Palais, dans la ville à plan d'Altdorf, où part le groupe ; le Bourg, hors de toute ville, par une route. */
const carte = () => carteEcrite({
  id: 'carte-de-ville-texte', label: 'Carte',
  regions: [{ id: 'altdorf', label: 'Altdorf', plan: { pos: { x: 30, y: 40 } } }],
  places: [
    { id: 'palais', label: 'Le Palais', pos: { x: 20, y: 20 }, scene: { id: 'scene-palais' }, region: { id: 'altdorf' } },
    { id: 'bourg', label: 'Le Bourg', pos: { x: 80, y: 80 }, scene: { id: 'scene-bourg' } },
  ],
  routes: [{ id: 'route', a: { id: 'palais' }, b: { id: 'bourg' }, km: 10, modes: ['pied'] }],
});

const SCENARIO: TestScenario = {
  id: 'carte-de-ville-texte', order: 0, category: 'scenarios', icon: 'scenario/voyage', title: 'Carte de ville', tests: 'le cadre de la carte à l’hôte texte', partyNote: 'Un meneur',
  construire: () => ({ party: [heros('meneur', 40, [])], scene: sceneDu('palais'), extraScenes: [sceneDu('bourg')], worldMap: carte() }),
};
const CONTENU = { ...contenuDuCommun, scenarios: [SCENARIO] };
const CATALOGUE = catalogueDeLaPartie(CONTENU.scenarios);

afterEach(fermerLaTable);

/** La carte de la partie que rejoue le fichier `texte`, telle que l'hôte texte la projette. */
function mondeDuFichier(texte: string) {
  const { entete, gestes } = lireLeFichier(CATALOGUE, CONTENU.campagnes, texte);
  const r = rejouer(CATALOGUE, CONTENU.campagnes, CONTENU, entete, gestes);
  try {
    return structuredClone(projeter(r.partie.etat(), r.gestes.length, r.journal.length).monde!);
  } finally {
    r.partie.fermer();
  }
}

describe('le cadre de la carte à l’hôte texte', () => {
  it('le groupe en ville, la carte montre son plan ; la sortie qu’il offre, jouée, montre le monde', () => {
    const tb = table(undefined, [SCENARIO]);
    const n = tb.nouvelle(SCENARIO.id, { graine: 7 });
    expect(n.erreur, n.texte).toBeNull();
    const enVille = mondeDuFichier(tb.fichier());
    const r = tb.jouer({ verbe: enVille.ville!.sortie!.verbe, args: enVille.ville!.sortie!.args });
    expect(r.erreur, r.texte).toBeNull();
    const monde = mondeDuFichier(tb.fichier());
    expect([enVille.ville?.id, monde.ville, monde.lieux.map((l) => [l.id, !!l.ville, l.ici])])
      .toEqual(['altdorf', null, [['altdorf', true, true], ['bourg', false, false]]]);
  });
});
