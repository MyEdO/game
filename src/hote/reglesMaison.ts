/**
 * LES RÈGLES MAISON ET LES LIVRES ÉCARTÉS d'un hôte (#3041, #5081, MyEdO/game#8053, #4919) : hors partie, le joueur règle ceux d'un jeu, que l'hôte persiste au
 * mieux sur le `Stockage` qu'il fournit et que chaque partie neuve de ce jeu prend (`reglagesDuStockage`) ; en partie, ils se
 * composent dans son catalogue (`composerLeJeu`, `Partie.recomposer`), que sa sauvegarde garde, sous le verrou du noyau
 * (`reglesMaisonMutables`). Une lecture qui élague réécrit le jeu élagué et CUMULE son TÉMOIN dans le même `Stockage`
 * (#1463 LD.1, `hote/temoin.ts`) ; `prendreLeTemoinDesReglesMaison` le consomme.
 */
import {
  elaguerLePersiste, livresAuChoix, livresEcartesAvec, memesRegles, OPTIONAL_RULES, reglesMaisonMutables, rienDElague,
  type Partie, type RaisonDuRefus, type RegleOptionnelleId, type RetraitsDElagage, type RuleValue,
} from '../noyau/index';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  defautDeLaRegle,
  livreEcarte,
  regleActive,
  regleOffertePour,
  type Catalogue,
  type Composition,
} from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { lireDictionnaire, type Stockage } from '../lib/stockage';
import { tableTotale } from '../lib/tableTotale';
import { composerLeJeu } from './catalogue';
import type { JeuQuiRelitSesSauvegardes } from './sauvegardes';
import { prendreLeTemoin, temoigner, TEMOIN_DES_RETRAITS } from './temoin';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Le jeu dont l'hôte tient les règles maison hors partie. */
export type JeuQuiSeRegle = Pick<JeuQuiRelitSesSauvegardes, 'id' | 'composition'>;

const cleDesRegles = (jeu: JeuQuiSeRegle): string => `wfrp4.house-rules.${jeu.id}`;
const cleDesLivres = (jeu: JeuQuiSeRegle): string => `wfrp4.livres-ecartes.${jeu.id}`;
const cleDuTemoin = (jeu: JeuQuiSeRegle): string => `${cleDesRegles(jeu)}.temoin`;

/** Les règles maison d'une partie, ou celles que le joueur en change. */
type Regles = Composition['regles'];

/** La partie ouverte que l'hôte règle. */
export type PartieReglee = Pick<Partie, 'etat' | 'recomposer' | 'reprojeterLEquipement'>;

/** Les règles du jeu `jeu` que le joueur a changées hors partie, persistées à `stockage`, aucune sans elles ; celles que le
 *  registre courant refuse sortent du stockage, et leur témoin y est cumulé (`hote/temoin.ts`). */
export function reglesDuStockage(stockage: Stockage | null, jeu: JeuQuiSeRegle, cat: Catalogue = catalogueDuProcessus()): Regles {
  const persiste = lireDictionnaire(stockage, cleDesRegles(jeu));
  if (!persiste) return {};
  const { regles, retraits } = elaguerLePersiste({ regles: persiste }, cat);
  if (!rienDElague(retraits)) {
    enregistrer(stockage, cleDesRegles(jeu), regles);
    temoigner(stockage, cleDuTemoin(jeu), TEMOIN_DES_RETRAITS, retraits);
  }
  return regles;
}

/** Les livres du jeu `jeu` que le joueur a écartés hors partie, persistés à `stockage`, ceux que la bibliothèque offre encore
 *  (`livresAuChoix`) ; ceux du jeu sans choix persisté. #4919 */
function livresEcartesDuStockage(stockage: Stockage | null, jeu: JeuQuiSeRegle): Composition['livresEcartes'] {
  const persiste = lireDictionnaire(stockage, cleDesLivres(jeu));
  return persiste ? livresAuChoix(composerLeJeu(jeu.composition)).flatMap(({ livre }) => (persiste[livre.id] === true ? [livre.id] : [])) : jeu.composition.livresEcartes;
}

/** Ce que le joueur a réglé du jeu `jeu` hors partie, qu'une partie neuve prend à son ouverture : ses règles changées
 *  (`reglesDuStockage`) et ses livres écartés. */
export const reglagesDuStockage = (stockage: Stockage | null, jeu: JeuQuiSeRegle, cat: Catalogue = catalogueDuProcessus()): Pick<Composition, 'regles' | 'livresEcartes'> =>
  ({ regles: reglesDuStockage(stockage, jeu, cat), livresEcartes: livresEcartesDuStockage(stockage, jeu) });

/** Le catalogue d'une partie neuve du jeu `jeu` : sa composition, sous ce que le joueur y a réglé (`reglagesDuStockage`). */
export function catalogueDUneNeuve(stockage: Stockage | null, jeu: JeuQuiSeRegle, cat: Catalogue = catalogueDuProcessus()): Catalogue {
  const { regles, livresEcartes } = reglagesDuStockage(stockage, jeu, cat);
  return composerLeJeu({ ...jeu.composition, regles: { ...jeu.composition.regles, ...regles }, livresEcartes });
}

/** Le témoin des règles du jeu `jeu` retirées par les lectures depuis la dernière prise, RETIRÉ de `stockage` : `null` sans
 *  retrait. */
export function prendreLeTemoinDesReglesMaison(stockage: Stockage | null, jeu: JeuQuiSeRegle): RetraitsDElagage | null {
  return prendreLeTemoin(stockage, cleDuTemoin(jeu), TEMOIN_DES_RETRAITS);
}

/** Règle hors partie la règle `id` du jeu `jeu` à `valeur`, absente à son défaut, et la persiste ; celle qui revient à la
 *  valeur du jeu quitte `stockage`. */
export function reglerUneRegleDuJeu(stockage: Stockage | null, jeu: JeuQuiSeRegle, id: RegleOptionnelleId, reglee?: RuleValue, cat: Catalogue = catalogueDuProcessus()): void {
  const { [id]: _, ...autres } = reglesDuStockage(stockage, jeu, cat);
  const defaut = defautDeLaRegle(definition(id), catalogueDUneNeuve(stockage, jeu, cat)), valeur = reglee ?? defaut;
  enregistrer(stockage, cleDesRegles(jeu), valeur === (jeu.composition.regles[id] ?? defaut) ? autres : { ...autres, [id]: valeur });
}

/** Propose (`propose`) ou écarte hors partie le livre `book` du jeu `jeu`, et le persiste. #4919 */
export function reglerUnLivreDuJeu(stockage: Stockage | null, jeu: JeuQuiSeRegle, book: string, propose: boolean, cat: Catalogue = catalogueDuProcessus()): void {
  enregistrer(stockage, cleDesLivres(jeu), tableTotale(livresEcartesAvec(catalogueDUneNeuve(stockage, jeu, cat), book, propose), () => true));
}

/** Recompose le catalogue de la partie `partie` sous ce que `reglages` change de sa composition ; l'équipement se reprojette quand une
 *  règle qui le demande (`reprojetteEquipement`) y change de valeur. Rend le refus du verrou du noyau, `null` sans refus. */
function recomposerLaPartie(partie: PartieReglee, reglages: (cat: Catalogue) => Partial<Pick<Composition, 'regles' | 'livresEcartes'>> | null): RaisonDuRefus | null {
  const verrou = reglesMaisonMutables(partie.etat());
  if (!verrou.mutable) return verrou.reason;
  const avant = partie.etat().catalogue, change = reglages(avant);
  if (!change) return null;
  const apres = composerLeJeu({ ...avant.composition, ...change });
  partie.recomposer(apres);
  if (collectionDuCatalogue('reglesOptionnelles', avant).some((r) => r.reprojetteEquipement && regleOffertePour(r, coeurDeLaPartie(avant)) && regleActive(r.id, apres) !== regleActive(r.id, avant))) partie.reprojeterLEquipement();
  return null;
}

/** Règle la règle `id` de la partie `partie` à `valeur`, absente à son défaut (`recomposerLaPartie`). */
export const reglerUneRegleDeLaPartie = (partie: PartieReglee, id: RegleOptionnelleId, valeur?: RuleValue): RaisonDuRefus | null =>
  recomposerLaPartie(partie, ({ composition }) => {
    const { [id]: _, ...autres } = composition.regles;
    const regles = valeur === undefined ? autres : { ...autres, [id]: valeur };
    return memesRegles(regles, composition.regles) ? null : { regles };
  });

/** Propose (`propose`) ou écarte le livre `book` dans la partie `partie`, qui garde ce qu'elle en tient déjà (`recomposerLaPartie`). #4919 */
export const reglerUnLivreDeLaPartie = (partie: PartieReglee, book: string, propose: boolean): RaisonDuRefus | null =>
  recomposerLaPartie(partie, (cat) => (livreEcarte(book, cat) !== propose ? null : { livresEcartes: livresEcartesAvec(cat, book, propose) }));

const definition = (id: RegleOptionnelleId) => garanti(OPTIONAL_RULES.find((r) => r.id === id), id, 'règle du registre');

function enregistrer(stockage: Stockage | null, cle: string, reglages: Readonly<Record<string, RuleValue>>): void {
  try {
    stockage?.setItem(cle, JSON.stringify(reglages));
  } catch {
    // quota plein : la partie neuve prend les réglages du jeu
  }
}
