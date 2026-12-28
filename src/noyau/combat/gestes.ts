/** Les gestes du combat, que `JeuDuNoyau` porte : une fabrique par famille, sous `combat/gestes/`. */
import type { Get, Set } from '../flowTypes';
import type { FabriqueDuNoyau } from '../machinerieDuNoyau';
import { gestesDeMonture } from './gestes/monture';
import { gestesDuChamp } from './gestes/champ';
import { gestesDAttaque } from './gestes/attaque';
import { gestesDEquipage } from './gestes/equipage';
import { gestesDuMeneur } from './gestes/meneur';
import { gestesDuTour } from './gestes/tour';
import { gestesDEquipement } from './gestes/equipement';
import { gestesDeMagie } from './gestes/magie';

export function gestesDuCombat(get: Get, set: Set) {
  return {
    ...gestesDeMonture(get, set),
    ...gestesDuChamp(get, set),
    ...gestesDAttaque(get, set),
    ...gestesDEquipage(get, set),
    ...gestesDuMeneur(get, set),
    ...gestesDuTour(get, set),
    ...gestesDEquipement(get, set),
    ...gestesDeMagie(get, set),
  } satisfies FabriqueDuNoyau;
}
