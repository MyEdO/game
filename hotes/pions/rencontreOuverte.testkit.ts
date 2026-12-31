/** Une rencontre ouverte à l'écran de combat des pions, pour les suites qui la jouent au clic (`ecranDeCombat.testkit.ts`). */
import type { Entete } from '../../src/hote/partieDeTest';
import type { RencontreClose } from '../../src/hote/rencontre';
import type { DessinsDeLHote } from '../kit/elements';
import { ouvrirLeCombat } from './ecranDeCombat';
import type { HabitDuCombat } from './habitDuCombat';
import { VIE_DE_LA_PAGE } from './page';
import { partieDuScenario, type Variante } from './partie.testkit';

/** Les dessins de l'hôte de test : aucun tracé, un portrait par id. */
export const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: (id) => `<i data-combattant="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

/** Le scénario `scenario` (« La salle et le réduit » sans lui) à la graine `graine`, en cadence `cadence`, sous la variante `variante`, ouverte à l'écran de combat en source vivante, à l'`habit` donné, dans un écran
 *  du document ; `close`, lue à chaque appel, la rencontre close que l'écran de combat a rendue au projet (`fin`), `null` avant ;
 *  `rejouer`, ce qui rejoue le combat fini, s'il se rejoue ; `poses`, les éléments posés dans l'écran depuis son ouverture, par classe. */
export function ouvrirLaRencontre(cadence: Entete['cadence'], graine = 3, variante: Variante = {}, scenario = 'salle-et-reduit', habit?: HabitDuCombat, rejouer?: () => void) {
  const ouverte = partieDuScenario(scenario, graine, cadence, variante);
  const ecran = document.createElement('div');
  document.body.replaceChildren(ecran);
  let close: RencontreClose | null = null;
  const ajoutes: Node[] = [];
  const garder = (rs: MutationRecord[]) => rs.forEach((r) => ajoutes.push(...r.addedNodes));
  const observateur = new MutationObserver(garder);
  observateur.observe(ecran, { childList: true, subtree: true });
  ouvrirLeCombat(ecran, { vie: VIE_DE_LA_PAGE, partie: { ...ouverte, lignes: 0, jour: null }, recus: [ouverte.lancement], dessins: DESSINS, stockage: null, habit, fin: (c) => { close = c; }, ...(rejouer ? { rejouer } : {}) });
  const racine = ecran.firstElementChild as HTMLElement;
  const poses = (classe: string) => {
    garder(observateur.takeRecords());
    return ajoutes.filter((n) => n instanceof Element && n.classList.contains(classe)).length;
  };
  return { ecran, racine, close: () => close, poses, etat: () => ouverte.partie.etat(), fermer: () => ouverte.partie.fermer() };
}
