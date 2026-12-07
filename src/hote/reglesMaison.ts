/**
 * LES RÈGLES MAISON d'un hôte (#3041, #5081) : l'hôte les tient en valeur, les persiste au mieux sur le `Stockage` qu'il
 * fournit et les compose dans le catalogue de la partie ouverte (`composerLeJeu`, `Partie.recomposer`) ; le verrou est
 * celui du noyau (`reglesMaisonMutables`). Une lecture qui élague réécrit le jeu élagué et CUMULE son TÉMOIN dans le
 * même `Stockage` (#1463 LD.1, `hote/temoin.ts`) ; `prendreLeTemoinDesReglesMaison` le consomme. Un stockage absent
 * (`null`) ou qui lève : les règles restent celles de la session.
 */
import {
  elaguerLePersiste, initialNet, memesRegles, OPTIONAL_RULES, reglesMaisonMutables, rienDElague,
  type Partie, type RegleOptionnelleId, type RetraitsDElagage, type RuleValue,
} from '../noyau/index';
import { regleActive, type Composition } from '../data/schemas/catalogue/catalogue';
import { lireDictionnaire, type Stockage } from '../lib/stockage';
import { composerLeJeu } from './catalogue';
import { prendreLeTemoin, temoigner, TEMOIN_DES_RETRAITS } from './temoin';

const CLE_DES_REGLES = 'wfrp4.house-rules';
const CLE_DU_TEMOIN = 'wfrp4.house-rules.temoin';

/** Les règles maison d'un hôte. */
type Regles = Composition['regles'];

/** La partie ouverte que l'hôte règle. */
export type PartieReglee = Pick<Partie, 'etat' | 'recomposer' | 'reprojeterLEquipement'>;

/** Les règles maison que `stockage` persiste, aucune sans elles ; celles que le registre courant refuse sortent du
 *  stockage, et leur témoin y est cumulé (`hote/temoin.ts`). */
export function reglesDuStockage(stockage: Stockage | null): Regles {
  const persiste = lireDictionnaire(stockage, CLE_DES_REGLES);
  if (!persiste) return {};
  const { regles, retraits } = elaguerLePersiste({ regles: persiste });
  if (!rienDElague(retraits)) {
    enregistrer(stockage, regles);
    temoigner(stockage, CLE_DU_TEMOIN, TEMOIN_DES_RETRAITS, retraits);
  }
  return regles;
}

/** Le témoin des règles retirées par les lectures depuis la dernière prise, RETIRÉ de `stockage` : `null` sans
 *  retrait. */
export function prendreLeTemoinDesReglesMaison(stockage: Stockage | null): RetraitsDElagage | null {
  return prendreLeTemoin(stockage, CLE_DU_TEMOIN, TEMOIN_DES_RETRAITS);
}

/** Les règles `regles` de l'hôte, la règle `id` réglée à `valeur` sous le verrou de `partie` (hors partie : aucun),
 *  persistées et composées dans le catalogue de `partie` (`changerUneRegle`) ; `null` si le verrou refuse. */
export function reglerUneRegleMaison(stockage: Stockage | null, regles: Regles, partie: PartieReglee | null, id: RegleOptionnelleId, valeur: RuleValue): Regles | null {
  return changerUneRegle(stockage, regles, partie, id, (r) => ({ ...r, [id]: valeur }));
}

/** Les règles `regles` de l'hôte, la règle `id` remise à son défaut sous le verrou de `partie` (`changerUneRegle`) ;
 *  `null` si le verrou refuse. */
export function remettreUneRegleMaison(stockage: Stockage | null, regles: Regles, partie: PartieReglee | null, id: RegleOptionnelleId): Regles | null {
  return changerUneRegle(stockage, regles, partie, id, ({ [id]: _retiree, ...r }) => r);
}

/** Applique `changer` aux règles de l'hôte, qu'il persiste, et à celles du catalogue de la partie ouverte, qu'il
 *  recompose si elles changent ; l'équipement se reprojette quand la règle `id` le demande (`reprojetteEquipement`) et que sa valeur
 *  change. */
function changerUneRegle(stockage: Stockage | null, regles: Regles, partie: PartieReglee | null, id: RegleOptionnelleId, changer: (r: Regles) => Regles): Regles | null {
  if (!reglesMaisonMutables(partie?.etat() ?? { battle: null, net: initialNet() }).mutable) return null;
  const miennes = changer(regles);
  enregistrer(stockage, miennes);
  const avant = partie?.etat().catalogue;
  if (partie && avant && !memesRegles(changer(avant.composition.regles), avant.composition.regles)) {
    const apres = composerLeJeu({ ...avant.composition, regles: changer(avant.composition.regles) });
    partie.recomposer(apres);
    if (OPTIONAL_RULES.find((r) => r.id === id)?.reprojetteEquipement && regleActive(id, apres) !== regleActive(id, avant)) partie.reprojeterLEquipement();
  }
  return miennes;
}

function enregistrer(stockage: Stockage | null, regles: Regles): void {
  try {
    stockage?.setItem(CLE_DES_REGLES, JSON.stringify(regles));
  } catch {
    // quota plein / stockage indisponible : les règles restent celles de la session
  }
}
