/**
 * L'EXPÉDITION FINANCÉE, SUIVIE : sous la règle `expedition-suivie`, la mise d'une expédition va à une compagnie du monde
 * sur le départ pour un site, qui rend sa part à qui l'a financée, une fois rentrée. Lustria 88 l.70-87 ; MyEdO/game#7026
 */
import { regle } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { sourceDuLot } from '../engine/faits';
import { entreeDeNarration, type Designe, type EntreeDuJournal } from '../engine/journal';
import { fromBrass, toBrass, toMoney } from '../engine/money';
import type { Combatant } from '../engine/types';
import { dire, t } from '../i18n';
import { bourseDeLaCompagnie, mouvementDeLaBourseDuGroupe, payerUnHerosDeLaCompagnie } from './bourseFlow';
import { avecLaCompagnie, compagnieParId, designeLaCompagnie, enLice } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { butsDe } from './profilsDeCompagnie';
import { acheteurDesPrises, valeurDesPrises } from './merchantFlow';
import type { MotifDeLIA } from './tourDeCampagne/etat';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { designeLeLieu, lieuDuGroupe } from './worldMap';

type SuiviDExpedition = NonNullable<Extract<Jeu['pendingOrders'][number], { genre: 'expedition' }>['suivi']>;

/** La source de l'argent de l'expédition, à son fait. */
const SOURCE = sourceDuLot({ label: t('tour.journal.expeditionFinancee.source') });

const enBrass = (mise: number): number => toBrass(toMoney({ gold: mise }));

/** Où irait la compagnie `c` si elle n'avait que le but `explorer` (`ordreDeLIA`) ; `undefined` : elle ne partirait pas. */
function motifDExplorer(s: Jeu & CatalogueDeLaPartie, c: Compagnie): MotifDeLIA | undefined {
  const { profil } = c.pilotage!;
  const { ordres, ...reste } = s.profilsDeCompagnie[profil];
  const { motif } = ordreDeLIA({ ...s, profilsDeCompagnie: { ...s.profilsDeCompagnie, [profil]: { ...reste, ordres: { ...ordres!, buts: { explorer: 1 } } } } }, c.id);
  return motif?.but === 'explorer' ? motif : undefined;
}

/** La compagnie qui cherche de l'argent pour une expédition, et le motif où elle irait : en lice, à un lieu, son profil pèse
 *  `explorer` et accueille des gens du dehors (`ProfilDeCompagnie.accueille`), pas déjà partie ni financée, au lieu du groupe d'abord ; aucune sans la règle `expedition-suivie`. PUR. MyEdO/game#7026 */
function quiCherche(s: Jeu & CatalogueDeLaPartie): { id: IdDeCompagnie; motif: MotifDeLIA } | undefined {
  if (!regle('expedition-suivie', catalogueDu(s))) return undefined;
  const ici = lieuDuGroupe(s)?.id;
  const financee = (id: IdDeCompagnie) => s.pendingOrders.some((o) => o.genre === 'expedition' && o.suivi?.compagnie.id === id);
  const libres = s.compagnies.filter((c) => c.pilotage && c.position && !c.pilotage.expedition && s.profilsDeCompagnie[c.pilotage.profil]?.accueille?.length && (butsDe(s, c)?.explorer ?? 0) > 0 && enLice(s, c) && !financee(c.id));
  for (const c of [...libres.filter((x) => x.position!.lieu === ici), ...libres.filter((x) => x.position!.lieu !== ici)]) {
    const motif = motifDExplorer(s, c);
    if (motif && motif.cible.lieu !== c.position!.lieu) return { id: c.id, motif };
  }
  return undefined;
}

/** La compagnie qui cherche de l'argent pour une expédition, et son site (`quiCherche`). PUR. MyEdO/game#7026 */
export function expeditionAFinancer(s: Jeu & CatalogueDeLaPartie): { compagnie: Designe; site: Designe } | undefined {
  const vue = quiCherche(s);
  return vue && { compagnie: designeLaCompagnie(s, vue.id), site: designeLeLieu(s.worldMap, vue.motif.cible.lieu) };
}

/** La mise `mise`, en couronnes d'or, va à la compagnie qui la cherche (`quiCherche`), qui prend le motif de son expédition : son
 *  suivi ; `undefined`, rien de changé, sans elle. */
export function confierLaMise(get: Get, set: Set, mise: number): SuiviDExpedition | undefined {
  const vue = quiCherche(get());
  if (!vue) return undefined;
  const { id, motif } = vue;
  const compagnie = designeLaCompagnie(get(), id);
  const avant = toBrass(bourseDeLaCompagnie(get(), id));
  mouvementDeLaBourseDuGroupe(get, set, enBrass(mise), SOURCE, { compagnie: id });
  set((s) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, pilotage: { ...c.pilotage!, motif } })) }));
  get().ecrireAuJournal(entreeDeNarration(dire('tour.journal.expeditionFinancee', { compagnie: compagnie.nom, site: designeLeLieu(get().worldMap, motif.cible.lieu).nom })));
  return { compagnie, avant };
}

/** La compagnie `id` rentre de son expédition : ses trouvailles à vendre (`valeurDesPrises`) sont dues à qui l'a financée. */
export function noterLeRetour(get: Get, set: Set, id: IdDeCompagnie): void {
  if (!get().pendingOrders.some((o) => o.genre === 'expedition' && o.suivi?.compagnie.id === id)) return;
  const trouvailles = valeurDesPrises(get(), id);
  set((s) => ({ pendingOrders: s.pendingOrders.map((o) => (o.genre === 'expedition' && o.suivi?.compagnie.id === id ? { ...o, suivi: { ...o.suivi, trouvailles } } : o)) }));
}

/** L'expédition suivie `suivi` se solde-t-elle : sa compagnie perdue, qui a renoncé, ou rentrée, de quoi payer ses trouvailles en bourse ou plus rien à vendre où elle est. PUR. */
export function estASolder(s: Jeu & CatalogueDeLaPartie, { compagnie, trouvailles }: SuiviDExpedition): boolean {
  const c = compagnieParId(s, compagnie.id);
  if (!c) return true;
  if (trouvailles === undefined) return !(c.pilotage?.expedition || c.pilotage?.motif?.but === 'explorer');
  return toBrass(bourseDeLaCompagnie(s, c.id)) >= trouvailles || !c.position || !acheteurDesPrises(s, c.id, c.position.lieu);
}

/** Solde la mise `mise` de `hero`, payée de la bourse de la compagnie : rentrée, la valeur de ses trouvailles, jusqu'à `expedition-suivie` fois la mise ;
 *  a-t-elle renoncé, ce qu'il reste de la mise ; perdue, rien. Rend les lignes du journal. Lustria 88 l.80-87 ; MyEdO/game#7026 */
export function solderLExpedition(get: Get, set: Set, hero: Combatant, { mise, suivi }: { mise: number; suivi: SuiviDExpedition }): EntreeDuJournal[] {
  const { compagnie, avant, trouvailles } = suivi;
  const c = compagnieParId(get(), compagnie.id);
  const dit = (cle: 'perdue' | 'rien' | 'part' | 'renonce' | 'renonceSansRien') => entreeDeNarration(dire(`tour.journal.expeditionFinancee.${cle}`, { compagnie: compagnie.nom }));
  if (!c) return [dit('perdue')];
  const bourse = toBrass(bourseDeLaCompagnie(get(), c.id));
  const rentree = trouvailles !== undefined;
  const du = rentree ? Math.min(trouvailles, regle('expedition-suivie', catalogueDu(get())) * enBrass(mise)) : Math.min(bourse - avant, enBrass(mise));
  const part = Math.max(0, Math.min(du, bourse));
  const paye = part ? payerUnHerosDeLaCompagnie(get, set, c.id, hero.id, fromBrass(part), { motif: 'service', source: SOURCE }) : null;
  if (!paye) return [dit(rentree ? 'rien' : 'renonceSansRien')];
  return [dit(rentree ? 'part' : 'renonce'), ...paye];
}
