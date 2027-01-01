import { garanti } from '../../lib/garanti';
import type { TableStepDef } from '../tableDEtape';
import { evenementDuJet, tableDIntermede, tablesDIntermedeDe } from '../verdictsDInterlude/tirage';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { effectTableDie } from '../../data/schemas/catalogue/effectTables';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['activite', 'evenementRegional', 'tableDuGroupe', 'tableDEvenement', 'choixDeLEntreprise', 'choixDuPret', 'suiteDEvenement', 'evenementDuBien', 'exploitationDuBien', 'evolutionDuContact', 'evenementDInterlude', 'inversionDEvenement', 'bourseDInterlude', 'deBancaire', 'interetBancaire', 'chargesDuPouvoir', 'choixDeBete', 'testDeBete', 'choixDUnObjet', 'bonusDeDressage', 'expeditionFinancee', 'effetDiffere', 'conscienceDeLExecutant', 'ordreALExecutant', 'activiteConfiee', 'seanceDArtefact', 'produitFini', 'qualiteDObjet', 'cibleRenommee'] as const;
/** Le d100 d'un dépôt (`etapeDuDeBancaire`). */
export const DE_BANCAIRE = 'deBancaire' satisfies (typeof GENRES_D_ETAPE)[number];
/** Le d10 de l'Indice d'un placement (`etapeDeLIndice`). */
export const INTERET_BANCAIRE = 'interetBancaire' satisfies (typeof GENRES_D_ETAPE)[number];
/** Le d100 de la Conscience professionnelle d'un employé payé à l'interlude (`travaillerSelonSaConscience`), et le Test de l'ordre qu'il attend. */
export const CONSCIENCE_DE_L_EXECUTANT = 'conscienceDeLExecutant' satisfies (typeof GENRES_D_ETAPE)[number];
export const ORDRE_A_L_EXECUTANT = 'ordreALExecutant' satisfies (typeof GENRES_D_ETAPE)[number];
/** Les comptes d'un établissement de héros (`pousserLExploitation`). */
export const EXPLOITATION = 'exploitationDuBien' satisfies (typeof GENRES_D_ETAPE)[number];
/** La FAMILLE des tables tirables d'intermède (`famillesTirables`) : les tables d'événements des modèles de progression et
 *  celles qui les remplacent (`tablesDIntermedeDe`), rangées et libellés lus dans la donnée à chaque lecture. LDB 22 l.5 ;
 *  CRB 046 l.5 ; CRB 047 l.5 ; Lustria 87 l.7 */
export const tablesDIntermede = (cat: Catalogue): ReadonlyMap<string, TableStepDef> => new Map(
  tablesDIntermedeDe(cat).filter((tableId) => entreeDe('effectTables', tableId, cat) !== undefined).map((tableId) => {
    const table = tableDIntermede(tableId, cat);
    return [tableId, {
      label: table.label,
      die: effectTableDie(tableId, cat),
      rows: table.entries.map((r) => ({ ...r, id: garanti(r.id, tableId, 'id de rangée') })),
      lines: (die: number) => [evenementDuJet(tableId, die, cat).label],
      entryCategory: 'effectTableRows',
    }];
  }),
);
