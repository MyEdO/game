/**
 * L'IA SE SERT DE CHAQUE GESTE DE LA BARRE au cœur 5e, toutes les règles optionnelles actives (#5042), une tranche par fichier de ce nom : son tour
 * joue ou pèse chacun dans une situation de combat au moins, ou l'entrée figure au stock (`STOCK`), qui ne peut que baisser.
 */
import { scenario as belierPorte } from '../scenes/test-scenarios/42-belier-porte';
import { scenario as duelNaval } from '../scenes/test-scenarios/duel-naval';
import { suiteDesGestes } from './iaDuContenu.suites.testkit';

suiteDesGestes(import.meta.url, '5e', true, { duelNaval, belierPorte });
