/** La dissipation : qui lance le contre-sort, qui s'y unit, ce qui se dissipe. */
import type { OptionsDuGroupe } from '../../engine/skills';
import type { Jeu } from '../etat';
import type { IncantationEnCours, DeclarationDeContreSort } from '../pendings/incantation';
import type { JetDuGroupe } from '../pendings/test';
import type { Combatant } from '../../engine/types';
import { sommeDesModificateursDR } from '../../engine/types';
import type { ModLine } from '../../engine/combat';
import { advantageModLine } from '../../engine/modificateursDAttaque';
import { castPenaltyLines } from '../../engine/canauxDeMagie';
import {
  DIFFICULTE_DU_CONTRE_SORT,
  isDispellableSpell,
  soutenuPartners,
  castTestOf,
  lignesDuTestDeMagie,
  counterspellOutcomeFrom,
  peutDissiper,
  voieDuContreSort,
} from '../../engine/testDeMagie';
import type { MagieDuTest, CastResult } from '../../engine/magic';
import type { SpellLike } from '../../engine/canauxDeMagie';
import { politiqueDIncantation } from '../../engine/politiqueDIncantation';
import { cibleDe } from '../../engine/tests';
import { assiste, type SujetContextualise } from '../../engine/skills';
import { porteurParId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { cannotDefend } from '../../engine/porteeDUnTest';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { testeurDOffice, testeurPrevu, type CampSansSiege, candidatsDuTest, composerLeJet } from '../jetDeGroupe';
import type { LigneDuGroupe } from '../jetDeGroupe';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { chancesDuJet } from '../soldeDuJet';
import type { SpellData, JeuAvecCatalogue } from './arme';
import type { VoieDeDissipation } from './incantation';
import { type LigneDeDR } from '../../engine/difficultes';
import { magieDuLieu } from '../magieDuLieu';

/**
 * Le Sort FIGÉ de `pc` est-il encore dissipable ? GARDE UNIQUE du Contre-sort (`LDB 46 l.159`), lue
 * par l'aiguilleur ET par le jet inline — plus deux gardes divergentes.
 *  - `isDispellableSpell` : `LDB 46 l.159` (« Si un Sort vous cible ») ;
 *  - effet d'Incantation Critique EFFECTIVEMENT CHOISI (`pc.critChoice` ÉCRIT — aucun défaut lu ici,
 *    `LDB 46 l.28` : sans choix, l'effet retenu est le lancer sur les Imparfaites Mineures, pas un des
 *    trois) = Force inéluctable → indissipable, sur un DR suffisant (`LDB 46 l.32`, `pc.result.cast`) ou au
 *    choix seul (`VDM 10 l.56` ; `CRB 070 l.17`).
 *    « Puissance totale » (`LDB 46 l.31`, `VDM 10 l.55`) reste dissipable, et l'ABOUTISSEMENT du Sort
 *    n'est PAS une condition : `LDB 46 l.159` fait de l'incantation l'objet du Test opposé et rend sa
 *    réussite POSTÉRIEURE.
 */
export function isDispellableCast(pc: IncantationEnCours, spell: SpellLike, cat: Catalogue): boolean {
  // Un refus d'incanter n'a pas de Test d'Incantation à opposer. LDB 46 l.159
  if (!pc.result || pc.result.dispelled || (pc.result.target <= 0 && !pc.result.sansTest)) return false;
  if (!isDispellableSpell(spell)) return false;
  const ineluctable = pc.critChoice === 'ineluctable'
    && (!politiqueDIncantation('forceIneluctableExigeLeNi', cat) || pc.result.cast);
  return !ineluctable;
}

/** Ce que la valeur du Contre-sort de `c` fond hors du Test (`castingValue`) : ses contrecoups à Langue (Magick) et son
 *  Avantage. LDB 46 l.128 */
const lignesDuContreSort = (cat: Catalogue, voie: VoieDeDissipation) => (c: Combatant): ModLine[] =>
  [...(voie(c).skill ? castPenaltyLines(c, 'langue', undefined, cat) : []), ...[advantageModLine(c, cat)].filter((l) => l !== null)];

/** Ce que le Sort contré ajoute à la ligne des jeteurs : son Domaine et leurs lignes au DR, selon ce que teste chacun. */
export type LigneDuContreSort = Pick<LigneDuGroupe, 'domaine'> & { surLeDR?: (c: Combatant, teste: SujetContextualise) => readonly LigneDeDR[] };

/** La voie de chacun là où il se tient (`magieDuLieu`). EDO 21 l.25 */
export const voieDuLieu = (s: Jeu & CatalogueDeLaPartie): VoieDeDissipation => (c) => voieDuContreSort(c, magieDuLieu(s, c), s.catalogue);

/** Le Test que jette qui contre seul : sa voie, ce que sa valeur fond et qui le peut. LDB 46 l.128, l.159 */
function testDuContreSort(s: Jeu & CatalogueDeLaPartie): [OptionsDuGroupe, VoieDeDissipation] {
  const cat = s.catalogue, voie = voieDuLieu(s);
  const lignes = lignesDuContreSort(cat, voie);
  return [{ extraMod: (c) => lignes(c).reduce((n, l) => n + l.value, 0), tenter: (c) => peutDissiper(c, cat) }, voie];
}

/** Celui des `membres` qui contrerait seul, tel que l'IA l'attend. LDB 12 l.189 */
export function contreLanceurPrevu(s: Jeu & CatalogueDeLaPartie, membres: readonly Combatant[]): Combatant | undefined {
  const [options, voie] = testDuContreSort(s);
  const prevu = testeurPrevu({ membres, ...options }, voie, s.catalogue);
  return membres.find((c) => c.id === prevu?.id);
}

/** Celui du camp sans siège `membres` qui contre seul. LDB 12 l.189 */
export function contreLanceurDOffice(s: Jeu & CatalogueDeLaPartie, membres: CampSansSiege): Combatant | undefined {
  const [options, voie] = testDuContreSort(s);
  return testeurDOffice({ membres, ...options }, voie, s.catalogue);
}

/** La chance que `contreur`, contre seul, laisse aboutir une incantation réussie de `spell` (`CastTestModsContext.passeLeContreSort`),
 *  `chances` gardant celles de ses Tests pour la décision. LDB 46 l.159 ; CRB 070 l.149 */
export function passeLeContreSortDe(s: JeuAvecCatalogue, contreur: Combatant, spell: SpellData, env: MagieDuTest, chances: Map<string, number>): (incante: CastResult) => number {
  const cat = catalogueDu(s);
  const jet = contreSortUni([contreur], [contreur.id], cat, [], { surLeDR: (c, teste) => lignesDuTestDeMagie(c, 'dissipation', 'toujours', { env, dissipe: spell, teste }, cat) }, (c) => voieDuContreSort(c, env, cat));
  if ('refus' in jet) return () => 1;
  const teste = garanti(jet.teste, contreur.id, 'ce que teste le Contre-sort');
  const drNet = politiqueDIncantation('drApresContreSort', cat) !== 'incantation';
  const parDR = new Map<number, number>();
  return (incante) => {
    const connue = parDR.get(incante.sl);
    if (connue !== undefined) return connue;
    const fige = castTestOf(incante, cat);
    const egalitePerdue = counterspellOutcomeFrom(contreur, fige, fige, cat, teste).dispelled;
    const ni = drNet ? incante.niRequired ?? 0 : 0;
    const drQuiContre = Math.max(0, ni > 0 ? incante.sl - ni + 1 : incante.sl + (egalitePerdue ? 0 : 1));
    const cle = `${contreur.id}|${sommeDesModificateursDR(jet.modsDR ?? [])}|${drQuiContre}`;
    const contre = chances.get(cle) ?? chancesDuJet(s, { porteur: contreur.id, teste, contexte: 'dissipation' }, cibleDe(jet), drQuiContre, jet.modsDR);
    chances.set(cle, contre);
    parDR.set(incante.sl, 1 - contre);
    return 1 - contre;
  };
}

/** Le jet du Contre-sort uni que composent les `participants` parmi `membres` et `aides`, qui ne jettent pas
 *  (`composerLeJet`), ou son refus : aidants du même Domaine non hostiles (`soutenuPartners`) ou qui assistent le jeteur
 *  (`assiste`), sans l'adjacence de LDB 12 l.196, arbitrage [entériné 2026-08-04] #1042 ;
 *  un membre que ses statuts empêchent de se défendre par sa `voie` (`cannotDefend`) ne le jette pas ; une Résistance à la
 *  Magie n'a pas de Domaine et ne s'unit à aucune. `surLeDR` : les lignes au DR de chaque jeteur ; aucune n'entre dans un
 *  refus. LDB 12 l.187-198 ; LDB 46 l.165 ; LDB 16 l.125 ; ADE3 71 l.11 ; CRB 034 l.43-45 */
export function contreSortUni(
  membres: readonly Combatant[], participants: readonly string[], cat: Catalogue, aides: readonly Combatant[] = [], { surLeDR, ...ligne }: LigneDuContreSort = {},
  voie: VoieDeDissipation = (c) => voieDuContreSort(c, {}, cat),
): JetDuGroupe | { refus: RaisonDuRefus } {
  const tous = [...membres, ...aides];
  const porte = candidatsDuTest({
    membres,
    soutiens: () => tous,
    eligible: (aidant, jeteur, sujet) => assiste(jeteur, aidant, sujet) || (!!voie(aidant).skill && !!voie(jeteur).skill && soutenuPartners(jeteur, [aidant], cat).length > 0),
    tenter: (c) => peutDissiper(c, cat) && !cannotDefend(c, cat, voie(c).skill),
    dansLaValeur: lignesDuContreSort(cat, voie),
  }, voie, { difficulty: DIFFICULTE_DU_CONTRE_SORT, contexte: 'dissipation', enDefense: true, ...ligne, ...(surLeDR ? { surLeDR: (c) => surLeDR(c, voie(c)) } : {}) }, cat);
  if (!porte) return { refus: { motif: 'sansJeteur' } };
  return composerLeJet(porte.candidats, participants, (id) => tous.find((c) => c.id === id));
}

/** Combattants des candidats au Contre-sort `candidats` (ids → acteurs vivants de l'état). PUR. */
export function counterspellActors(s: Jeu, candidats: readonly { id: string }[]): Combatant[] {
  return candidats.map((p) => porteurParId(s, p.id)).filter((c): c is Combatant => !!c);
}

/** Pourquoi le candidat `id` ne peut pas S'UNIR au Test Soutenu, `null` s'il le peut : aucun autre des `candidats` ne
 *  partage son Domaine sans lui être hostile (`soutenuPartners`, LDB 46 l.165), ou les candidats déjà unis et lui ne
 *  composent pas le jet (`composerLeJet`, LDB 12 l.189, l.195-198). Lu par l'étape de déclaration du Contre-sort
 *  (`pousserLaSuiteDuContreSort`), dont l'option `soutenu` porte ce refus. */
export function refusDeSUnir(s: Jeu & Partial<CatalogueDeLaPartie>, candidats: readonly DeclarationDeContreSort[], id: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const actors = counterspellActors(s, candidats);
  const me = actors.find((c) => c.id === id);
  if (me && !soutenuPartners(me, actors, cat).length) return { motif: 'sansPartenaire' };
  const unis = new Set([...candidats.filter((p) => p.choix === 'soutenu').map((p) => p.id), id]);
  const jet = contreSortUni(actors.filter((c) => unis.has(c.id)), [...unis], cat, [], undefined, (c) => voieDuContreSort(c, magieDuLieu(s, c), cat));
  return 'refus' in jet ? jet.refus : null;
}
