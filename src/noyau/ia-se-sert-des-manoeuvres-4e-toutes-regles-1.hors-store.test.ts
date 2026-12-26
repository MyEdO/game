/**
 * L'IA SE SERT DE CHAQUE MANŒUVRE au cœur 4e, toutes les règles optionnelles actives (#5042), une tranche par fichier de ce nom : son tour
 * joue chacune dans une situation de combat au moins, ou l'entrée figure au stock (`STOCK`), qui ne peut que baisser.
 */
import { suiteDesManoeuvres } from './iaDuContenu.suites.testkit';

suiteDesManoeuvres(import.meta.url, '4e', true);
