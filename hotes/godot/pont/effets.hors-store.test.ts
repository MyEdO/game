/**
 * LES EFFETS PAR LE PONT (#3771, `CONTRAT.md`) : chaque `Suite` porte les effets de son appel (`effetsDeLAppel`), que
 * Godot rend tels quels. Une charge à l'arme de mêlée rend son coup, de l'attaquant à sa cible. La vitrine de l'atelier
 * (#3777, `vitrine`) rend, hors partie, l'attaque de chaque engin de siège. Le coup dit ses flottants, le jet du joueur
 * ses dés, et la vue porte la musique de la partie (#3825), les marques des États et les zones qui durent (#3834).
 */
import { describe, it, expect } from 'vitest';
import { drainer, enFocus, erreurDe, suiteDe, table, vueDe, type Reponse } from './pont.testkit';
import { ambiance } from '../../../src/data';
import { siegeEngines, type Effet, type VitrineDesEffets } from '../../../src/noyau/index';
import { type Suite } from './pont';
import { clicDuCombattant } from '../../../src/hote/projection';

const { appel } = table();
const rendus: Effet[] = [];

/** Le geste joué, ses jetons repris, puis chaque fenêtre vidée par le geste que l'Entrée jouerait ; chaque effet
 *  rendu recueilli. */
function jouer(r: Reponse): Suite {
  let { suite, effets } = drainer(appel, r);
  rendus.push(...effets);
  for (let pas = 0; suite.vue.projection.fenetre; pas++) {
    expect(pas, 'les fenêtres se vident').toBeLessThan(20);
    ({ suite, effets } = drainer(appel, appel('jouer', enFocus(suite.vue)!.jeu)));
    rendus.push(...effets);
  }
  return suite;
}

describe('les effets par le pont', () => {
  it('la vitrine rend, hors partie, l’attaque de chaque engin de siège', () => {
    const r = appel('vitrine');
    expect(r.ok).toBe(true);
    const vitrine = r as unknown as VitrineDesEffets;
    expect(Object.keys(vitrine.attaques).sort()).toEqual(siegeEngines().map((t) => t.id).sort());
    expect(vitrine.attaques['trebuchet-ade2']).toMatchObject({ quoi: 'coup', de: vitrine.de, vers: vitrine.vers, trajet: { projectile: 'pierre' } });
    expect(vitrine.meteos.map((m) => m.id), 'chaque temps puis chaque visibilité du catalogue (#4081)').toEqual([...Object.keys(ambiance.iso.weather), ...Object.keys(ambiance.iso.visibilite)]);
    expect(vitrine.meteos.find((m) => m.id === 'pluie')?.meteo).toMatchObject({ pluie: { averses: [{ nombre: expect.any(Number) }] }, nappes: [], son: { id: 'pluie' } });
  });

  it('une charge rend le coup de l’attaquant à sa cible, son issue, son rendu et ses flottants ; le jet du joueur, ses dés ; la vue, la musique du combat', { timeout: 120_000 }, () => {
    const debut = jouer(appel('demarrer', { scenario: 'dome', graine: 7 }));
    expect(debut.vue.musique).toMatchObject({ cle: 'ctx:combat', pistes: [{ id: 'musique-combat' }] });
    expect(Object.keys(debut.vue.marques), 'les marques de chaque combattant dessiné').toEqual(debut.vue.projection.combat!.voisins.liste.map((c) => c.id));
    expect(debut.vue.zonesQuiDurent, 'aucune zone ne dure au début du combat').toEqual([]);
    const heros = debut.vue.projection.combat!.actif!.id;
    const armee = jouer(appel('jouer', { type: 'armerLIntention', args: ['charge'] }));
    const [cible] = armee.vue.projection.combat!.cibles.liste;
    const approche = suiteDe(appel('jouer', clicDuCombattant(armee.vue, cible)));
    expect(approche.effets).toContainEqual(expect.objectContaining({ quoi: 'deplacement', qui: heros }));
    expect(approche.vue.projection.fenetre).toBeNull();
    expect(approche.programmes).toEqual([{ id: expect.any(Number), delai: expect.any(Number), apresDeplacement: [heros] }]);
    const [programme] = approche.programmes;

    const autreAttaque = suiteDe(appel('jouer', { type: 'armerLAttaque', args: ['arme'] }));
    const clic = clicDuCombattant(autreAttaque.vue, cible)!;
    const tentative = appel('jouer', { type: clic.type, args: [...clic.args, { confirm: true }] });
    expect(tentative).toMatchObject({ ok: false, erreur: { categorie: 'regle', message: 'Une frappe est déjà en attente.' } });
    expect(vueDe(appel('vue')).projection.fenetre).toBeNull();

    expect(appel('reglages', { type: 'preference', args: ['combat-cadence', 'auto'] })).toMatchObject({ ok: true });
    const enAuto = drainer(appel, appel('nouvelles')).suite;
    expect(enAuto.vue.projection.combat?.actif?.id).toBe(heros);
    expect(enAuto.vue.projection.fenetre).toBeNull();
    expect(appel('reglages', { type: 'preference', args: ['combat-cadence', 'manuel'] })).toMatchObject({ ok: true });

    const frappe = appel('reprendre', { jeton: programme.id });
    expect(suiteDe(frappe).vue.projection.fenetre?.cle).toBe('cascade');
    expect(erreurDe(appel('reprendre', { jeton: programme.id }))).toEqual({
      categorie: 'validation', message: `jeton inconnu : ${programme.id}`,
    });
    jouer(frappe);
    const coups = rendus.filter((e) => e.quoi === 'coup' && e.de === heros);
    expect(coups).toHaveLength(1);
    const [coup] = coups;
    expect(coup, 'le coup du héros est dans la suite').toMatchObject({ quoi: 'coup', vers: cible, issue: expect.stringMatching(/^(touche|critique|pare|manque)$/), couleur: expect.stringMatching(/^#[0-9a-f]{6}$/), trajet: null });
    expect(coup!.quoi === 'coup' && coup!.arrivee?.son?.fichiers.length, 'son arrivée joue un son du registre').toBeGreaterThan(0);
    expect(coup!.quoi === 'coup' && coup!.flottants.length, 'son arrivée dit son issue').toBeGreaterThan(0);
    expect(rendus.some((e) => e.quoi === 'son' && e.son.id === 'des'), 'le jet lancé fait rouler les dés').toBe(true);
  });
});
