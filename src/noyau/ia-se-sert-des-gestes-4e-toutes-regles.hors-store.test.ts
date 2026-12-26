/**
 * L'IA SE SERT DE CHAQUE GESTE du cœur 4e, toutes les règles optionnelles actives (#5042) : son tour joué emploie dans une situation de combat
 * au moins chaque manœuvre, chaque geste qu'un sort ou un objet offre et chaque geste de la barre, ou l'entrée figure au
 * stock (`STOCK`), qui ne peut que baisser.
 */
import { scenario as belierPorte } from '../scenes/test-scenarios/42-belier-porte';
import { scenario as duelNaval } from '../scenes/test-scenarios/duel-naval';
import { suiteDesGestes } from './iaDuContenu.suites.testkit';

suiteDesGestes('4e', true, { duelNaval, belierPorte });
