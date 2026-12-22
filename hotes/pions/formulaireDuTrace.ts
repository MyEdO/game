/** Les éléments d'un formulaire tiré du schéma que l'Atelier des villes montre dans ses volets, et le geste qu'un jeu y joue. */
import type { Jeu } from '../../src/hote/elements';
import {
  elementsDuFormulaireTire,
  valeurDuFormulaire,
  type EcrivainDuFormulaire,
  type ElementDuFormulaire,
  type GesteDuFormulaire,
} from '../../src/hote/formulaire';
import type { FormulaireDuTrace } from '../../src/hote/traceDeVille';
import { memeJsonCanonique } from '../../src/lib/jsonCanonique.mjs';

type FormulaireTire = Omit<ReturnType<FormulaireDuTrace['formulaireDEmprise'] | FormulaireDuTrace['formulaireDeBatiment']>, 'donnee'> & { donnee: unknown };

/** Les éléments du formulaire `f` du porteur `porteur` sous les seules branches `branches`. */
export function elementsDuTrace(porteur: string, f: FormulaireTire, branches: (offerts: string[]) => string[]): ElementDuFormulaire[] {
  const ecrivain: EcrivainDuFormulaire<string> = {
    porteur, branches: branches(f.offerts.map((chemin) => 'valeur/' + chemin.join('/'))),
    emballe: (g) => ({ type: g.geste, args: [g.porteur, g.chemin, ...('valeur' in g && g.valeur !== undefined ? [g.valeur] : [])] }),
  };
  return elementsDuFormulaireTire(ecrivain, f.champs, f.donnee, f.retire, f.retraits);
}

/** Le geste que joue `jeu` parmi les éléments `elements` : celui d'une saisie ou d'un choix (`valeurDuFormulaire`), ou
 *  celui d'un bouton du formulaire, tel qu'il l'emballe. */
export function gesteDuTrace(jeu: Jeu, elements: readonly ElementDuFormulaire[]): GesteDuFormulaire<unknown> | undefined {
  const lu = valeurDuFormulaire(elements, jeu);
  if (lu || !('type' in jeu) || !elements.some((el) => el.type === 'bouton' && memeJsonCanonique(el.jeu, jeu))) return lu;
  const [porteur, chemin, ...valeur] = jeu.args as [unknown, GesteDuFormulaire<unknown>['chemin'], ...unknown[]];
  return jeu.type === 'monter' ? { geste: 'monter', porteur, chemin } : { geste: 'valeur', porteur, chemin, ...(valeur.length ? { valeur: valeur[0] } : {}) };
}
