/**
 * LE TOUR DU COMBAT DANS GODOT (#7160) : sur chaque vue figée de la recette de l'écran (`figerVuesDeLEcran`), et sur la
 * vue d'un actif dans un État (`poserLEtat`), chaque élément de l'actif (`combat.actif`) et des rangs de l'ordre
 * (`combat.ordre`) a sa zone dans le meuble et le rang de Godot ; ce que le kit rend seul (`ChampDuKit`) n'en demande aucune.
 */
import { describe, it, expect } from 'vitest';
import { figerVuesDeLEcran } from '../recettes/ecran';
import { nomme, zonesDeLaScene } from '../scenes.testkit';
import type { Entite } from '../../../src/hote/elements';
import { catalogueDeLaPartie } from '../../../src/hote/contenu';
import { zonesDeLEcran } from '../../../src/hote/ecran';
import { fenetreADessiner } from '../../../src/hote/gestes';
import { nouvelEntete, ouvrirLaPartie } from '../../../src/hote/partieDeTest';
import { projeter, PROJECTION_SANS_BORNE } from '../../../src/hote/projection';
import { COND, poserLEtat } from '../../../src/engine/conditions';
import { catalogueDu } from '../../../src/engine/catalogueDu';
import { contenu as contenuDuCommun } from '../../../src/scenes/fixtures/contenuDuCommun';
import type { Jeu } from '../../../src/noyau/index';

/** La vue du combat du dôme au premier tour, son actif à terre (`COND.aTerre`). */
function vueDUnActifDansUnEtat(): ReturnType<typeof zonesDeLEcran> {
  const cat = catalogueDeLaPartie([]);
  const { partie } = ouvrirLaPartie(cat, contenuDuCommun, nouvelEntete(cat, 'dome', { graine: 7 }), () => {});
  try {
    partie.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
    const b = partie.etat().battle!;
    const actif = structuredClone(b.combatants.find((c) => c.id === b.order[b.turn])!);
    poserLEtat(actif, COND.aTerre, 1, catalogueDu(partie.etat()));
    const etat: Jeu = { ...partie.etat(), battle: { ...b, combatants: b.combatants.map((c) => (c.id === actif.id ? actif : c)) } };
    return zonesDeLEcran(etat, projeter(etat, 0, 0, PROJECTION_SANS_BORNE), fenetreADessiner(etat), null, null, []);
  } finally {
    partie.fermer();
  }
}

/** Les ids que les zones `elements` de la scène `scene` nomment. */
const nommesPar = (scene: string): string[] => zonesDeLaScene(scene).filter((z) => z.source === 'elements').flatMap((z) => z.ids ?? []);

describe('le tour du combat dans Godot', () => {
  it('chaque élément de l’actif et des rangs de l’ordre a sa zone dans le meuble et le rang', { timeout: 60_000 }, () => {
    const meuble = nommesPar('composants/meuble.tscn');
    const rang = nommesPar('composants/rang.tscn');
    const vues = [...figerVuesDeLEcran().map((v) => v.zones), vueDUnActifDansUnEtat()];
    const actifs = vues.flatMap((v) => v['combat.actif']);
    const rangs = vues.flatMap((v) => v['combat.ordre']).filter((e): e is Entite => e.type === 'entite');
    expect(actifs.length * rangs.length, 'témoin : des actifs et des rangs figés').toBeGreaterThan(0);
    expect(actifs.some((e) => e.elements.some((x) => x.id.endsWith(COND.aTerre))), 'témoin : un actif dans un État').toBe(true);
    expect([
      ...actifs.flatMap((e) => e.elements).filter((x) => !nomme(meuble, x.id)).map((x) => `actif:${x.id}`),
      ...rangs.flatMap((e) => e.elements).filter((x) => !nomme(rang, x.id)).map((x) => `rang:${x.id}`),
    ], 'aucun élément sans zone').toEqual([]);
  });
});
