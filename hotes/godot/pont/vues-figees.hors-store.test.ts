/**
 * LES VUES FIGÉES DE L'ÉCRAN (`figerVuesDeLEcran`), figées une fois pour les deux contrats qui les lisent.
 * Le tour du combat (#7160) : sur chaque vue, et sur celle d'un actif dans un État (`poserLEtat`), chaque élément de
 * l'actif (`combat.actif`) et des rangs de l'ordre (`combat.ordre`) a sa zone dans le meuble et le rang de Godot ; ce que
 * le kit rend seul (`ChampDuKit`) n'en demande aucune.
 * Le Coup Critique (#3328) : la fenêtre de sa vue dit sa localisation, les Blessures perdues, les États infligés et ses
 * effets, et pas seulement son titre.
 */
import { beforeAll, describe, it, expect } from 'vitest';
import { figerVuesDeLEcran } from '../recettes/ecran';
import { nomme, zonesDeLaScene } from '../scenes.testkit';
import type { Entite, Puce } from '../../../src/hote/elements';
import { catalogueDeLaPartie } from '../../../src/hote/contenu';
import { zonesDeLEcran } from '../../../src/hote/ecran/ensemble';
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

let figees: ReturnType<typeof figerVuesDeLEcran>;
beforeAll(() => { figees = figerVuesDeLEcran(); }, 60_000);

describe('le tour du combat dans Godot', () => {
  it('chaque élément de l’actif et des rangs de l’ordre a sa zone dans le meuble et le rang', () => {
    const meuble = nommesPar('composants/meuble.tscn');
    const rang = nommesPar('composants/rang.tscn');
    const vues = [...figees.map((v) => v.zones), vueDUnActifDansUnEtat()];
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

describe('le Coup Critique à l’écran', () => {
  it('l’étape qui révèle un Coup Critique le dit dans la fenêtre', () => {
    const corps = figees.find((v) => v.nom === 'Coup Critique')!.zones['fenetre.corps'];
    const puces = corps.filter((e): e is Puce => e.type === 'puce');
    expect(puces.find((p) => p.id === 'critique/localisation')?.valeur, 'la localisation du Coup Critique').toBeTruthy();
    expect(new Set(puces.map((p) => p.ton)).size, 'un seul ton : celui du camp de la victime').toBe(1);
    expect(corps.filter((e) => e.id.startsWith('critique/effet/')).length, 'chacun de ses effets en ligne').toBeGreaterThan(0);
  });
});
