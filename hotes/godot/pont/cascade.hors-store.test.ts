/**
 * ENTRÉE DANS LA CASCADE (#3328) : « bestiaire » joué au geste en focus, comme la touche Entrée le joue. Une étape à
 * plusieurs jets (le Sang-froid face à la Terreur) jette chaque rangée puis se valide ; une étape qui attend un choix
 * (dévier ou subir le Coup Critique), un réglage de l'étape (`fenetre.reglages`), ne se valide, ne se résout ni ne se
 * termine avant lui, et rien n'y prend le focus.
 * Le Coup Critique d'une Défense ne montre pas la Défense de l'attaque suivante, déjà en attente.
 */
import { describe, it, expect } from 'vitest';
import { drainer, table, gestesDessines } from './pont.testkit';
import { clicDuCombattant } from '../../../src/hote/projection';
import type { Bouton, Choix, Element } from '../../../src/hote/elements';

const { appel } = table();
const NAVIGATION = ['jetValider@cascade', 'jetLancer@cascade*', 'fenetreFermer@cascade'];
/** Les graines du bestiaire où se cherchent les trois cas. */
const GRAINES = 30;
/** Le combat de la vue attend un geste : une fenêtre ouverte, ou le combat pas fini. */
const enCours = ({ fenetre, combat }: { fenetre: unknown; combat: { fin: unknown } | null }) => !!fenetre || (!!combat && !combat.fin);

describe('Entrée dans la cascade', () => {
  it('chaque rangée jetée puis l’étape validée ; le choix d’une étape attendu avant sa navigation ; le Coup Critique seul', () => {
    const vus = { batchValide: false, choix: false, critique: false };
    const tousVus = () => vus.batchValide && vus.choix && vus.critique;
    // Qu'un Coup Critique tombe sur un héros tient aux dés : les graines se jouent jusqu'aux trois cas.
    for (let graine = 1; graine <= GRAINES && !tousVus(); graine++) {
      let { suite } = drainer(appel, appel('demarrer', { scenario: 'bestiaire', graine }));
      let meme = { cle: '', fois: 0 };
      for (let pas = 0; pas < 100 && !tousVus() && enCours(suite.vue.projection); pas++) {
        const { fenetre, combat } = suite.vue.projection;
        let jeu: unknown;
        if (fenetre) {
          const gestes: Element[] = gestesDessines(suite.vue);
          const focus = gestes.find((g): g is Bouton => g.type === 'bouton' && g.focus);
          if (fenetre.etape?.interaction === 'batch' && focus?.id === 'jetValider@cascade') vus.batchValide = true;
          if (fenetre.etape?.genre === 'critique') {
            vus.critique = true;
            expect(suite.vue.zones['fenetre.corps'].filter((e) => e.id.startsWith('defense/')), 'le Coup Critique sans la Défense d’une autre attaque').toEqual([]);
          }
          if (focus) jeu = focus.jeu;
          else {
            // Une fenêtre hors étape (le Destin d'un héros qui tombe, LDB 17 l.31) porte son choix parmi ses gestes.
            const choix = fenetre.etape
              ? suite.vue.zones['fenetre.reglages'].find((g): g is Choix => g.type === 'choix' && g.id === 'jetRegler@cascade#choix')
              : gestes.find((g): g is Choix => g.type === 'choix');
            expect(choix, `sans focus, la fenêtre ${fenetre.cle} attend un choix`).toBeDefined();
            expect(gestes.map((g) => g.id).filter((id) => NAVIGATION.includes(id)), 'ni valider, ni tout résoudre, ni terminer avant le choix').toEqual([]);
            if (fenetre.etape) vus.choix = true;
            jeu = choix!.valeurs[0].jeu;
          }
          const cle = `${fenetre.etape?.id}/${JSON.stringify(jeu)}`;
          meme = cle === meme.cle ? { cle, fois: meme.fois + 1 } : { cle, fois: 1 };
          expect(meme.fois, `Entrée rejoue ${cle} sans effet`).toBeLessThan(8);
        } else {
          expect(combat && !combat.fin, 'le combat se poursuit').toBeTruthy();
          const offres = suite.vue.zones['combat.offres'].flatMap((x) => x.valeurs).filter((b) => !b.refus);
          jeu = combat!.intention && combat!.cibles.liste.length
            ? clicDuCombattant(suite.vue, combat!.cibles.liste[0])!
            : (offres.find((o) => o.id === 'attaque' && !combat!.intention) ?? offres.find((o) => o.id === 'fin-de-tour'))!.jeu;
        }
        ({ suite } = drainer(appel, appel('jouer', jeu)));
      }
      expect(appel('quitter')).toEqual({ ok: true });
    }
    expect(vus, `une étape à plusieurs jets validée par Entrée, un choix attendu, un Coup Critique, graines 1 à ${GRAINES}`).toEqual({ batchValide: true, choix: true, critique: true });
  }, 120_000); // banc : une bataille du bestiaire par graine, jusqu'aux trois cas
});
