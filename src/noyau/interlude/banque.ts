import { herosDeLInterlude, membreParId } from '../compagnies';
import { entreeDeFait, faitDArgent } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { startCascade } from '../cascade';
import { depenserDesActivites } from '../opsDIntermede';
import type { CascadeStep } from '../pendings/cascade';
import { fromBrass } from '../../engine/money';
import { payWithAllocation, soloPayer, creditBourse, faitsDuMouvement } from '../bourseFlow';
import { seuilDeLaPlanque } from '../entreprises';
import type { IdDeDepot } from '../designations';
import { refuseSi } from '../verrousDeFiche';
import { activiteDeMecenat } from '../verdictsDInterlude/offre';
import { devisDeDepot } from '../verdictsDInterlude/banque';
import { refusDeRetrait } from '../verdictsDInterlude/apprentissage';
import { depotsDeLaPeriode } from '../verdictsDInterlude/periode';
import { verificationDeFaillite } from '../verdictsDInterlude/cloture';
import { entreeDuModificateur } from '../verdictsDInterlude/tirage';
import { bankWithdrawOutcome, seuilDePerteBancaire, bankPayout } from '../../engine/activities';
import type { GenreDeDepot } from '../../engine/activities';
import { campOf } from '../../engine/relations';
import type { Combatant } from '../../engine/types';
import { t as msg } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import { idDansLaSequence } from '../rollSeam';
import { pushDie, worldStep } from '../etapesSansTest';
import type { DieStepSpec } from '../etapesSansTest';
import { nomDe, nomOuAbsence } from '../../engine/nom';
import type { EntreeDuJournal, RaisonDuRefus } from '../../engine/journal';
import { heroState } from './activite';
import { INTERLUDE_PURPOSE } from './budget';
import { INTERET_BANCAIRE, DE_BANCAIRE } from './tables';
import { openCatalogActivity } from './catalogue';
import type { BankDeposit } from './etat';

/** Refus de l'Indice d'intérêts `indice` d'un dépôt `kind` : seul un placement en porte un, entier de 1 à 10. LDB 23 l.166 */
export function refusDIndice(kind: GenreDeDepot, indice: number | undefined): RaisonDuRefus | null {
  if (indice === undefined) return null;
  if (kind !== 'investir') return { motif: 'bankIndiceHorsPlacement' };
  return Number.isInteger(indice) && indice >= 1 && indice <= 10 ? null : { motif: 'bankIndiceHorsBornes', indice };
}

/** Opérations bancaires (LDB 23 l.162-168) — dépôt (1 Activité). Invest : Statut Or/Argent ; l'Indice non choisi se tire
 *  au d10 de monde (`etapeDeLIndice`), le dépôt se constituant à sa chute.
 *  `mecenat` (ACE 93 l.49) : variante d'Opération bancaire — « au moins 5 CO » (minInvest de
 *  la donnée), gate géographique de l'Activité ; le retrait se résout par un Test d'Évaluation. */
export function bankDeposit(get: Get, set: Set, heroId: string, kind: GenreDeDepot, amountBrass: number, indice?: number): void {
  const h = herosDeLInterlude(get()).find((x) => x.id === heroId);
  if (refuseSi(get, set, (s) => (kind ? devisDeDepot(s, heroId, kind, amountBrass).refus : { motif: 'choixAFaire', choix: 'depot' }))) return;
  if (refuseSi(get, set, () => refusDIndice(kind, indice))) return;
  if (!heroState(get(), heroId) || !h) return;
  if (kind === 'investir' && indice === undefined) {
    pushDie(set, etapeDeLIndice(h, amountBrass), INTERLUDE_PURPOSE);
    return;
  }
  for (const l of constituerLeDepot(get, set, h, kind, amountBrass, indice ?? 0)) get().ecrireAuJournal(l);
}

/** Le d10 de monde de l'Indice d'intérêts du placement de `amountBrass` que `h` n'a pas choisi. LDB 23 l.166 */
function etapeDeLIndice(h: Combatant, amountBrass: number): DieStepSpec {
  return {
    id: `indice-bancaire-${h.id}`, kind: INTERET_BANCAIRE, label: msg('if.deBancaireIndice', { name: nomDe(h) }), icon: 'ressource/bourse',
    spec: { n: 1, sides: 10 }, worldOwner: true, meta: { heroId: h.id, montant: amountBrass },
  };
}

/** Constitue le dépôt `kind` de `amountBrass` de `h` à l'Indice `r` (0 hors placement), une planque au seuil que lui donne
 *  son Entreprise (`seuilDeLaPlanque`) : le débit, le dépôt, l'Activité
 *  dépensée, puis la vérification de faillite que la période exige. Rend ce qui s'écrit. LDB 23 l.162-168 ; LDB 22 l.111 */
function constituerLeDepot(get: Get, set: Set, h: Combatant, kind: GenreDeDepot, amountBrass: number, r: number): EntreeDuJournal[] {
  const heroId = h.id;
  const decouverte = kind === 'planque' ? seuilDeLaPlanque(get(), heroId) : undefined;
  const { debite: amount, depose: deposited } = devisDeDepot(get(), heroId, kind, amountBrass);
  const lines: EntreeDuJournal[] = [];
  for (const m of depotsDeLaPeriode(get(), heroId).effets) lines.push(entreeDuModificateur(m, 'depots', get().catalogue));
  const debits = soloPayer(heroId, fromBrass(amount));
  payWithAllocation(get, set, { debits, motif: 'depot' });
  const uid = get().forgerUnId('it');
  set({ bank: [...(get().bank ?? []), { uid, heroId, kind, brass: deposited, rate: decouverte ?? r }] });
  depenserDesActivites(get, set, heroId, 1, { aBanque: true });
  const source = { libelle: msg('if.deBancaireTitre') };
  lines.push(...faitsDuMouvement(get(), debits, -1, source), entreeDeFait(h, {
    genre: 'depot', cible: h.id, camp: campOf(h), montant: deposited, valeur: 1, ...(kind === 'investir' ? { depot: kind, indice: r } : kind === 'planque' && decouverte !== undefined ? { depot: kind, decouverte } : { depot: kind }),
  }, source));
  // Un dépôt en banque réputée vérifie la faillite sous la période qui l'exige. LDB 22 l.111
  const depot = (get().bank ?? []).find((b) => b.uid === uid);
  if (depot && kind === 'investir' && verificationDeFaillite(get(), heroId)) ouvrirLeDeBancaire(get, set, depot, 'faillite');
  return lines;
}

/** Le d10 de l'Indice est tombé : le placement se constitue à cet Indice. LDB 23 l.166 */
export function appliquerLIndiceBancaire(get: Get, set: Set, step: CascadeStep): EntreeDuJournal[] {
  const h = herosDeLInterlude(get()).find((x) => x.id === step.meta?.heroId);
  const indice = step.de?.result?.total;
  if (!h || indice == null) return [];
  return constituerLeDepot(get, set, h, 'investir', Number(step.meta?.montant), indice);
}

/** Retrait d'un dépôt, refusé par `refusDeRetrait` (investissement : une Activité, LDB 23 l.166 ; planque : aucune,
 *  l.168). Le d100 du retrait passe par la porte des jets (`etapeDuDeBancaire`) ; une planque liée à une Carte marine que
 *  le dépositaire garde se récupère sans dé (MDG 80 l.29). LDB 23 l.166-170 ; CRB 048 l.59, l.64 */
export function bankWithdraw(get: Get, set: Set, depotId: IdDeDepot): void {
  if (refuseSi(get, set, (s) => refusDeRetrait(s, depotId))) return;
  const dep = (get().bank ?? []).find((d) => d.uid === depotId);
  if (!dep) return;
  if (dep.kind === 'mecenat') {
    // Retrait de Mécénat (ACE 93 l.49) = 1 Activité résolue par un Test d'Évaluation Intermédiaire :
    // la modale d'Activité applique la bande (payoutPct) et consomme l'Activité à la validation.
    const def = activiteDeMecenat(get().catalogue);
    if (def) openCatalogActivity(get, set, dep.heroId, def, { depotId });
    return;
  }
  if (dep.kind === 'investir') depenserDesActivites(get, set, dep.heroId, 1, { aBanque: true });
  const h = membreParId(get(), dep.heroId);
  if (dep.chartSecured && h?.items?.some((it) => it.trappingId === 'carte-marine')) {
    for (const l of solderLeDepot(get, set, dep, null)) get().ecrireAuJournal(l);
    return;
  }
  ouvrirLeDeBancaire(get, set, dep, 'retrait');
}

/** Ce que le d100 d'un dépôt décide : son retrait, ou la vérification de faillite que la période exige (LDB 22 l.111). */
type DeBancaire = 'retrait' | 'faillite';

/** Le d100 du dépôt `dep` en dé de MONDE : il le perd à `seuilDePerteBancaire` ou moins. LDB 23 l.166-168 ;
 *  CRB 048 l.59, l.64 */
export function etapeDuDeBancaire(get: Get, dep: BankDeposit, pour: DeBancaire): CascadeStep {
  const h = membreParId(get(), dep.heroId);
  return worldStep({
    id: idDansLaSequence(get, `de-bancaire-${dep.uid}`, INTERLUDE_PURPOSE),
    kind: DE_BANCAIRE, worldOwner: true,
    label: msg(dep.kind === 'investir' ? 'if.deBancaireInvest' : 'if.deBancairePlanque', { name: nomOuAbsence(h, 'heros', dep.heroId) }),
    icon: 'ressource/bourse',
    cible: seuilDePerteBancaire(dep.kind === 'investir' ? 'investir' : 'planque', dep.rate),
    verdict: { reussite: msg(dep.kind === 'investir' ? 'if.bankFailBank' : 'if.bankFailStash'), echec: msg('if.deBancaireTient') },
    meta: { depotId: dep.uid, pour },
  });
}

/** Ouvre le d100 du dépôt `dep` (`etapeDuDeBancaire`). */
function ouvrirLeDeBancaire(get: Get, set: Set, dep: BankDeposit, pour: DeBancaire): void {
  startCascade(get, set, { title: msg('if.deBancaireTitre'), icon: 'ressource/bourse', purpose: INTERLUDE_PURPOSE, steps: [etapeDuDeBancaire(get, dep, pour)] });
}

/** Solde le dépôt `dep` sur le d100 `roll` (`null` : récupéré sans dé) : perdu sous son seuil, sinon rendu avec ses intérêts
 *  au déposant (`membreParId`) — après le gaspillage quand il participe à l'interlude ouvert, à sa place sinon.
 *  LDB 23 l.166-170 ; CRB 048 l.59, l.64 ; MyEdO/game#7101 */
function solderLeDepot(get: Get, set: Set, dep: BankDeposit, roll: number | null): EntreeDuJournal[] {
  if (dep.kind === 'mecenat') return [];
  const { bank, interlude } = get();
  const h = garanti(membreParId(get(), dep.heroId), dep.heroId, 'déposant');
  const perdu = roll !== null && bankWithdrawOutcome(dep.kind, dep.rate, roll) === 'perdu';
  const payout = perdu ? 0 : bankPayout(dep.kind, dep.brass, dep.rate);
  const st = herosDeLInterlude(get()).some((x) => x.id === dep.heroId) ? interlude?.perHero[dep.heroId] : undefined;
  const retrait = interlude && st && !perdu
    ? { ...interlude, perHero: { ...interlude.perHero, [dep.heroId]: { ...st, retraitsBrass: (st.retraitsBrass ?? 0) + payout } } }
    : undefined;
  set({ bank: (bank ?? []).filter((d) => d.uid !== dep.uid), ...(retrait ? { interlude: retrait } : {}) });
  const source = { libelle: msg('if.deBancaireTitre') };
  const depot = entreeDeFait(h, {
    genre: 'depot', cible: h.id, camp: campOf(h), montant: dep.brass, valeur: perdu ? -1 : 0, ...(dep.kind === 'investir' ? { depot: dep.kind, indice: dep.rate } : { depot: dep.kind }),
  }, source);
  if (perdu) return [depot];
  if (retrait) return [depot, { sorte: 'differe', echeance: 'cloture', fait: faitDArgent(h, payout), nom: nomDe(h) }];
  const credit = soloPayer(dep.heroId, fromBrass(payout));
  creditBourse(get, set, dep.heroId, credit[dep.heroId]);
  return [depot, ...faitsDuMouvement(get(), credit, 1, source)];
}

/** L'issue du d100 d'un dépôt : la faillite vérifiée le perd ou le laisse en banque, le retrait le solde. */
export function appliquerLeDeBancaire(get: Get, set: Set, step: CascadeStep): EntreeDuJournal[] {
  const dep = (get().bank ?? []).find((d) => d.uid === String(step.meta?.depotId ?? ''));
  const roll = step.result?.roll;
  if (!dep || roll == null) return [];
  if (step.meta?.pour === 'faillite' && !step.result!.success) return [];
  return solderLeDepot(get, set, dep, roll);
}
