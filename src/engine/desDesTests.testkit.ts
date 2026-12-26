/** Les dés des Tests posés par une suite : le d100 de chaque Test d'une compétence nommée, par le modulateur des jets
 *  (`poserLeModulateurDesJets`), le modulateur en place gardé pour les autres. */
import { afterEach } from 'vitest';
import { poserLeModulateurDesJets, type ModulateurDesJets } from './tests';

let precedent: ModulateurDesJets | undefined;
let pose = false;

/** Rend le modulateur d'avant `poserLesDes` ; sans pose, ne touche à rien. */
export function rendreLesDes(): void {
  if (pose) poserLeModulateurDesJets(precedent);
  pose = false;
}

/** Pose le d100 des Tests de chaque Compétence ou Caractéristique de `des`, tour à tour dans sa liste, ou le même à chacun ; rendu après le
 *  test. Rend la liste, tenue à jour, des Tests jetés sous un dé posé. */
export function poserLesDes(des: Readonly<Record<string, number | number[]>>): string[] {
  rendreLesDes();
  const jets: string[] = [];
  pose = true;
  precedent = poserLeModulateurDesJets((jet, roll, cible, origine) => {
    const teste = 'skill' in jet.teste && jet.teste.skill ? jet.teste.skill.id : 'characteristic' in jet.teste ? jet.teste.characteristic : undefined;
    const pour = teste === undefined ? undefined : des[teste];
    const de = Array.isArray(pour) ? pour.shift() : pour;
    if (teste === undefined || de === undefined) return precedent?.(jet, roll, cible, origine);
    jets.push(teste);
    return { roll: de, dr: 0, solde: 0 };
  });
  return jets;
}

afterEach(rendreLesDes);
