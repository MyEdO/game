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

/** Pose le d100 des Tests de chaque compétence de `des`, tour à tour dans sa liste, ou le même à chacun ; rendu après le
 *  test. Rend la liste, tenue à jour, des compétences jetées sous un dé posé. */
export function poserLesDes(des: Readonly<Record<string, number | number[]>>): string[] {
  rendreLesDes();
  const jets: string[] = [];
  pose = true;
  precedent = poserLeModulateurDesJets((jet, roll, cible, origine) => {
    const competence = 'skill' in jet.teste ? jet.teste.skill?.id : undefined;
    const pour = competence === undefined ? undefined : des[competence];
    const de = Array.isArray(pour) ? pour.shift() : pour;
    if (competence === undefined || de === undefined) return precedent?.(jet, roll, cible, origine);
    jets.push(competence);
    return { roll: de, dr: 0, solde: 0 };
  });
  return jets;
}

afterEach(rendreLesDes);
