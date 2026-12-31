/**
 * LES RÈGLES MAISON d'un hôte (#3041, #5081, MyEdO/game#8053) : hors partie, le joueur règle celles d'un jeu, que l'hôte persiste au
 * mieux sur le `Stockage` qu'il fournit et que chaque partie neuve de ce jeu prend (`reglesDUnePartieNeuve`) ; en partie, elles se
 * composent dans son catalogue (`composerLeJeu`, `Partie.recomposer`), que sa sauvegarde garde, sous le verrou du noyau
 * (`reglesMaisonMutables`). Une lecture qui élague réécrit le jeu élagué et CUMULE son TÉMOIN dans le même `Stockage`
 * (#1463 LD.1, `hote/temoin.ts`) ; `prendreLeTemoinDesReglesMaison` le consomme.
 */
import {
  elaguerLePersiste, memesRegles, OPTIONAL_RULES, reglesMaisonMutables, rienDElague,
  type Partie, type RaisonDuRefus, type RegleOptionnelleId, type RetraitsDElagage, type RuleValue,
} from '../noyau/index';
import { regleActive, type Composition } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { lireDictionnaire, type Stockage } from '../lib/stockage';
import { composerLeJeu } from './catalogue';
import type { JeuQuiRelitSesSauvegardes } from './sauvegardes';
import { prendreLeTemoin, temoigner, TEMOIN_DES_RETRAITS } from './temoin';

/** Le jeu dont l'hôte tient les règles maison hors partie. */
export type JeuQuiSeRegle = Pick<JeuQuiRelitSesSauvegardes, 'id' | 'composition'>;

const cleDesRegles = (jeu: JeuQuiSeRegle): string => `wfrp4.house-rules.${jeu.id}`;
const cleDuTemoin = (jeu: JeuQuiSeRegle): string => `${cleDesRegles(jeu)}.temoin`;

/** Les règles maison d'une partie, ou celles que le joueur en change. */
type Regles = Composition['regles'];

/** La partie ouverte que l'hôte règle. */
export type PartieReglee = Pick<Partie, 'etat' | 'recomposer' | 'reprojeterLEquipement'>;

/** Les règles du jeu `jeu` que le joueur a changées hors partie, persistées à `stockage`, aucune sans elles ; celles que le
 *  registre courant refuse sortent du stockage, et leur témoin y est cumulé (`hote/temoin.ts`). */
export function reglesDuStockage(stockage: Stockage | null, jeu: JeuQuiSeRegle): Regles {
  const persiste = lireDictionnaire(stockage, cleDesRegles(jeu));
  if (!persiste) return {};
  const { regles, retraits } = elaguerLePersiste({ regles: persiste });
  if (!rienDElague(retraits)) {
    enregistrer(stockage, jeu, regles);
    temoigner(stockage, cleDuTemoin(jeu), TEMOIN_DES_RETRAITS, retraits);
  }
  return regles;
}

/** Les règles d'une partie neuve du jeu `jeu` : celles de sa composition, sous celles que le joueur a changées. */
export const reglesDUnePartieNeuve = (stockage: Stockage | null, jeu: JeuQuiSeRegle): Regles => ({ ...jeu.composition.regles, ...reglesDuStockage(stockage, jeu) });

/** Le témoin des règles du jeu `jeu` retirées par les lectures depuis la dernière prise, RETIRÉ de `stockage` : `null` sans
 *  retrait. */
export function prendreLeTemoinDesReglesMaison(stockage: Stockage | null, jeu: JeuQuiSeRegle): RetraitsDElagage | null {
  return prendreLeTemoin(stockage, cleDuTemoin(jeu), TEMOIN_DES_RETRAITS);
}

/** Règle hors partie la règle `id` du jeu `jeu` à `valeur`, absente à son défaut, et la persiste ; celle qui revient à la
 *  valeur du jeu quitte `stockage`. */
export function reglerUneRegleDuJeu(stockage: Stockage | null, jeu: JeuQuiSeRegle, id: RegleOptionnelleId, valeur: RuleValue = defautDe(id)): void {
  const { [id]: _, ...autres } = reglesDuStockage(stockage, jeu);
  enregistrer(stockage, jeu, valeur === (jeu.composition.regles[id] ?? defautDe(id)) ? autres : { ...autres, [id]: valeur });
}

/** Règle la règle `id` de la partie `partie` à `valeur`, absente à son défaut, et recompose son catalogue si elle change ;
 *  l'équipement se reprojette quand la règle le demande (`reprojetteEquipement`) et que sa valeur change. Rend le refus du verrou du
 *  noyau, `null` sans refus. */
export function reglerUneRegleDeLaPartie(partie: PartieReglee, id: RegleOptionnelleId, valeur?: RuleValue): RaisonDuRefus | null {
  const verrou = reglesMaisonMutables(partie.etat());
  if (!verrou.mutable) return verrou.reason;
  const avant = partie.etat().catalogue;
  const { [id]: _, ...autres } = avant.composition.regles;
  const regles = valeur === undefined ? autres : { ...autres, [id]: valeur };
  if (memesRegles(regles, avant.composition.regles)) return null;
  const apres = composerLeJeu({ ...avant.composition, regles });
  partie.recomposer(apres);
  if (definition(id).reprojetteEquipement && regleActive(id, apres) !== regleActive(id, avant)) partie.reprojeterLEquipement();
  return null;
}

const definition = (id: RegleOptionnelleId) => garanti(OPTIONAL_RULES.find((r) => r.id === id), id, 'règle du registre');
const defautDe = (id: RegleOptionnelleId): RuleValue => definition(id).default;

function enregistrer(stockage: Stockage | null, jeu: JeuQuiSeRegle, regles: Regles): void {
  try {
    stockage?.setItem(cleDesRegles(jeu), JSON.stringify(regles));
  } catch {
    // quota plein : la partie neuve prend les règles du jeu
  }
}
