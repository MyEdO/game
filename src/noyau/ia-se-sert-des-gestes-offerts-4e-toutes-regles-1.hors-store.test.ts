/**
 * L'IA SE SERT DE CHAQUE GESTE OFFERT par un sort ou un objet au cœur 4e, toutes les règles optionnelles actives (#5042), une tranche par fichier de ce nom : son tour
 * joue chacun dans une situation de combat au moins, ou l'entrée figure au stock (`STOCK`), qui ne peut que baisser.
 */
import { suiteDesGestesOfferts } from './iaDuContenu.suites.testkit';

suiteDesGestesOfferts(import.meta.url, '4e', true);
