/** LA COMPOSITION DU PROJET MALEPIERRE (MyEdO/game#5215) : ce que la campagne ajoute à la base (`livre`) et ce qu'elle en change
 *  (`modifications`), tout en donnée (`composition.json`) : la table des ruines et ses fouilles, les factions et leurs relations,
 *  les francs-tireurs, les plans des recrues, la garde-robe et le cours de la malepierre.
 *  LDB 10 l.109 ; LDB 19 l.51 ; LDB 59 l.54 ; LDB 75 l.5 ; CRB 018 l.1605 ; CRB 043 l.35 ; CRB 101 l.13 ; ACE 42 l.35, l.37 ;
 *  LRCC 14 l.5 ; HOW 05 l.7 ; DSLF 027 l.58 ; Lustria 84 l.44 ; Lustria 85 l.31 ; valeurs d'adaptation MyEdO/game#5215 */
import type { JeuOuvert } from '../../src/hote/partie';
import composition from './composition.json';

/** Ce que la campagne ajoute à la base. */
export const LIVRE = composition.livre;

/** Les bandes, dont un joueur fonde l'une et l'IA mène les autres. */
export const IDS_DES_BANDES = [
  'bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs', 'culte-des-possedes', 'clan-eshin', 'morts-vivants', 'peaux-vertes',
] as const;
/** L'id d'une bande de Mordheim. */
export type Bande = (typeof IDS_DES_BANDES)[number];

/** La composition du jeu, sous laquelle sa partie se joue et son paquet se juge : le cœur de règles de la 5e, que le joueur
 *  change à la nouvelle partie (MyEdO/game#7000), et les espèces du livre fan Peuples du bestiaire, celles de ses bandes
 *  (MyEdO/game#5216, MyEdO/game#5998), et leurs variantes (#6003) ; un livre en VO s'y lit en français, par l'effet de chaque entrée (MyEdO/game#7875). CRB 005 l.13 ; CRB 102 l.19 ; LDB 76 l.45 */
export const COMPOSITION = {
  coeur: '5e', proseVO: 'enClair', regles: { 'conscience-professionnelle': false, 'creation-peuples-du-bestiaire': true, 'facultatifs-a-la-creation': true, 'groupe-evanoui-se-reveille': true, 'gages-taux-pct': 0, 'gages-equipement-pct': 50, 'solde-des-hommes-de-main': true, 'commande-au-comptoir': true, 'operations-bancaires': false, 'combat-egalite-initiative': 'office', 'marche-fonds-part': 0, 'marche-defectueux-part': 0 },
  modifications: composition.modifications as unknown as NonNullable<JeuOuvert['composition']['modifications']>, livre: LIVRE,
} as const;
