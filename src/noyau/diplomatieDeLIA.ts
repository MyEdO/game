/**
 * LA DIPLOMATIE DES FACTIONS QUE L'ORDINATEUR MÈNE (MyEdO/game#7712) : une fois par semaine, chacune trahit un accord qui ne lui sert plus, ou en
 * propose un (`noyau/accords.ts`). Valeurs maison. DSLF 100 l.9-11 ; MCLB 45 l.34
 */
import type { Get, Set as Ecrire } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Id } from '../data/schemas/grammaire/ref';
import { collectionDuCatalogue, entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import { minutesParSemaine } from '../engine/clock';
import { rangDansLAccord, valeursDesAccords, type AccordConclu, type PartieDAccord } from '../engine/accords';
import { attitudeDuScore, gravite } from '../engine/entente';
import { nombreDHommes } from '../engine/effectifs';
import { cranEntre, relationsDe } from '../engine/factions';
import { garanti } from '../lib/garanti';
import {
  ceQueSait,
  deLaCompagnie,
  deLaFaction,
  forceDe,
  hommesEnNombre,
  jugee,
  ontUnEnnemiCommun,
  proposer,
  refusDeLaProposition,
  semainesDepuis,
  trahir,
  traite,
  type Proposition,
} from './accords';
import { estDUnJoueur } from './compagnies';
import { ententeEnvers } from './ententes';

type EnJeu = Jeu & CatalogueDeLaPartie;

/** L'accord que la faction `id` trahirait : assez vieux, avec une bien plus faible qu'elle tient au plus pour rivale. PUR. */
const aTrahir = (s: EnJeu, id: Id<'faction'>, force: (p: PartieDAccord) => number): AccordConclu | undefined => s.accords.find((x) => {
  const rang = rangDansLAccord(x.entre, deLaFaction(id));
  const { ruptureSemaines, forceDuTraitre } = valeursDesAccords(s.catalogue);
  if (rang === undefined || semainesDepuis(s, x.depuis) < ruptureSemaines) return false;
  const autre = x.entre[1 - rang];
  return force(autre) * forceDuTraitre <= force(x.entre[rang]) && gravite(attitudeDuScore(ententeEnvers(s, id, jugee(s, autre)), s.catalogue)) >= gravite('rival');
});

/** Ce que la faction `id` proposerait à la partie `autre` : à une ennemie bien plus forte, une trêve ou un tribut ; à une compagnie qu'elle estime, la garde d'un lieu, ou à sa troupe un contrat ; à qui partage une
 *  ennemie, une alliance ; à une maison amie, un mariage. PUR. LDB 54 l.84-86 ; AA 19 l.11 */
function aProposer(s: EnJeu, id: Id<'faction'>, autre: PartieDAccord, force: (p: PartieDAccord) => number): Proposition[] {
  const elle = deLaFaction(id);
  const offre = (accord: Id<'accord'>): Proposition => ({ nature: { id: accord }, entre: [elle, autre], de: 0 });
  const rapport = force(autre) / force(elle);
  const { forcePourUneTreve, forcePourUnTribut, premierPas } = valeursDesAccords(s.catalogue);
  if (gravite(cranEntre(relationsDe(s), { faction: id }, jugee(s, autre))) >= gravite('hostile')) {
    return rapport >= forcePourUnTribut ? [offre('tribut')] : rapport >= forcePourUneTreve ? [offre('treve')] : [];
  }
  const entente = ententeEnvers(s, id, jugee(s, autre));
  const demandee = (accord: Id<'accord'>): number => garanti(entreeDe('accords', accord, s.catalogue), accord, 'nature d’un accord').entente;
  const aUneCompagnie = (accord: Id<'accord'>): Proposition[] =>
    ('compagnie' in autre && entente >= demandee(accord) + premierPas ? [accord === 'serment' ? { nature: { id: accord }, entre: [autre, elle], de: 1 } : offre(accord)] : []);
  const amies = entente >= demandee('mariage') && ('compagnie' in autre || ententeEnvers(s, autre.faction.id, { faction: id }) >= demandee('mariage'));
  return [
    ...aUneCompagnie('serment'), ...(amies ? [offre('mariage')] : []), ...(ontUnEnnemiCommun(s, elle, autre) ? [offre('alliance')] : []),
    ...(nombreDHommes(hommesEnNombre(s, autre)) > 0 ? aUneCompagnie('contrat') : []),
  ];
}

/** La semaine de diplomatie des factions, dans l'ordre du catalogue, au premier tour clos de chaque semaine : une trahison, sinon une proposition, chacune. */
export function menerLaDiplomatie(get: Get, set: Ecrire): void {
  const { catalogue, tourDeCampagne, gameTime } = get();
  const semaine = minutesParSemaine(catalogue);
  if (!regle('diplomatie', catalogue) || !tourDeCampagne || Math.floor(tourDeCampagne.debut / semaine) === Math.floor(gameTime / semaine)) return;
  const enJeu = collectionDuCatalogue('factions', catalogue).filter((f) => traite(get(), f.id)).map((f) => f.id);
  const cle = (p: PartieDAccord) => ('faction' in p ? `faction:${p.faction.id}` : `compagnie:${p.compagnie.id}`);
  for (const id of enJeu) {
    const s = get();
    const forces = new Map<string, number>();
    const sait = ceQueSait(s, deLaFaction(id));
    const force = (p: PartieDAccord): number => {
      if (!forces.has(cle(p))) forces.set(cle(p), forceDe(s, p, sait));
      return forces.get(cle(p))!;
    };
    const trahi = aTrahir(s, id, force);
    if (trahi) {
      trahir(get, set, trahi, rangDansLAccord(trahi.entre, deLaFaction(id))!);
      continue;
    }
    const autres = [...enJeu.filter((f) => f !== id).map(deLaFaction), ...s.compagnies.filter(estDUnJoueur).map((c) => deLaCompagnie(c.id))].filter((p) => force(p) > 0);
    const offre = autres.flatMap((p) => aProposer(s, id, p, force)).find((x) => refusDeLaProposition(s, x) === null);
    if (offre) proposer(get, set, offre);
  }
}
