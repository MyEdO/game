/**
 * L'IA SE SERT DE CHAQUE SORT du cœur 4e (#5042), une tranche par fichier de ce nom : sa décision pèse chacun dans une
 * situation de combat au moins, ou il figure au stock (`STOCK`), qui ne peut que baisser.
 */
import { suiteDesSorts } from './iaDuContenu.suites.testkit';

suiteDesSorts(import.meta.url, '4e');
