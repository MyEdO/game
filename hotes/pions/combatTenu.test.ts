// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { IssueDuCombat } from '../../src/hote/combat';
import { reglerUnePreference } from '../../src/hote/preferences';
import { preferenceDef } from '../../src/noyau/preferences';
import type { Entete } from '../../src/hote/partieDeTest';
import { ouvrirLeCombatTenu } from './combatTenu';
import type { DessinsDeLHote } from './elements';
import { cliquer, jouerAuClic } from './combatTenu.testkit';
import { partieDuScenario } from './partie.testkit';

/** Les dessins de l'hôte de test : aucun tracé, un portrait par id. */
const DESSINS: DessinsDeLHote = {
  icone: () => '', fond: () => '', paysage: () => '', portrait: (id) => `<i data-combattant="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

/** « La salle et le réduit » à la graine 3, en cadence `cadence`, ouverte au combat tenu dans un écran du document. */
function tenir(cadence: Entete['cadence']) {
  const ouverte = partieDuScenario('salle-et-reduit', 3, cadence);
  const ecran = document.createElement('div');
  document.body.replaceChildren(ecran);
  let issue: IssueDuCombat | null = null;
  ouvrirLeCombatTenu(ecran, { ...ouverte, lignes: 0, jour: null }, [ouverte.lancement], { habillage: {}, dessins: DESSINS, stockage: null, fin: (i) => { issue = i; } });
  return { ecran, issue: () => issue, fermer: () => ouverte.partie.fermer() };
}

describe('le combat tenu de « La salle et le réduit » joué au clic dans les pions (#5209)', () => {
  const cadence = preferenceDef('combat-cadence')!.get();
  afterEach(() => { reglerUnePreference(null, 'combat-cadence', cadence); });

  for (const mode of ['manuel', 'rapide'] as const) {
    it(`en cadence ${mode}, chaque geste pressé à l'écran (fenêtre, cible, case, fin du tour) mène la rencontre à son issue, rendue au projet`, () => {
      const t = tenir(mode);
      try {
        const compte = jouerAuClic(t.ecran, () => !!t.issue());
        const issue = t.issue();
        expect(issue?.issue, JSON.stringify(compte)).toMatch(/^(victoire|defaite)$/);
        expect(compte.case, 'aucune case atteignable pressée').toBeGreaterThan(0);
        expect(compte.cible, 'aucune cible pressée').toBeGreaterThan(0);
        expect(issue!.pas.some((p) => p.coups.length > 0), 'aucun coup relevé').toBe(true);
        expect(t.ecran.hidden, 'l’écran reste ouvert après l’issue').toBe(true);
      } finally {
        t.fermer();
      }
    });
  }

  it('basculée de manuel à auto au tour d’un héros, la rencontre avance seule jusqu’à son écran de fin, puis rend son issue', () => {
    const t = tenir('manuel');
    try {
      const racine = t.ecran.firstElementChild as HTMLElement;
      for (let n = 0; n < 5 && !racine.querySelector('.pion.actif.camp-heros'); n++) cliquer(racine.querySelector('[data-zone^="fenetre."] .plaque.armee[data-jeu]')!);
      expect(racine.querySelector('[data-zone="combat.offres"] [data-id="fin-de-tour"]:not([disabled])'), 'le tour n’est pas celui d’un héros').toBeTruthy();
      cliquer(racine.querySelector('.cadence [data-id="preference/combat-cadence/auto"]')!);
      for (let n = 0; n < 5 && !t.issue(); n++) {
        const fin = racine.querySelector('[data-zone^="fenetre."] .plaque.armee[data-jeu]');
        expect(fin, 'la rencontre ne va pas seule à son écran de fin').toBeTruthy();
        cliquer(fin!);
      }
      expect(t.issue()?.issue).toMatch(/^(victoire|defaite)$/);
    } finally {
      t.fermer();
    }
  });
});
