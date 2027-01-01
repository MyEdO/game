import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import type { StakeRef } from '../../data';
import { formatDice } from '../../engine/dice';
import { reparationMaritime } from '../../engine/seaNavigation';
import { toMoney } from '../../engine/money';
import { faitsDuMouvement, payFromGroup, porteursDeLaCotisation } from '../bourseFlow';
import { heuresDeReparation } from '../../engine/critiquesAuRegistre';
import type { CascadeStep } from '../pendings/cascade';
import type { Get, Set } from '../flowTypes';
import type { CampaignVessel } from '../etat';
import { refuserGeste } from '../refusVisible';
import { refusDeGesteAQuai } from '../portFlow';
import type { BuiltCascadeStep } from '../stepBrand';
import { t } from '../../i18n';
import { dieStep } from '../rollSeam';
import { garanti } from '../../lib/garanti';
import { appliquerAuNavire } from '../navireOps';
import type { PlayerText } from '../../i18n/playerText';
import { entreeDeRefus } from '../../engine/journal';
import type { Applique } from '../../engine/faits';
import { devisDeChantier, METIER_DU_CONSTRUCTEUR_DE_NAVIRES } from './chantier';
import { passerLesTravaux, ouvrirLesTravaux } from './perils';
import { ouvrirUneReparation } from './reparationPermanente';
import type { PorteurDeReparation } from './reparationDuGroupe';
import { blessuresDeCoqueARestaurer } from './croisiere';
import { etapeDeReparation } from './reparationDuGroupe';
import { fixerLesCritiquesDuNavire } from './coque';
import { leverLaReparationTemporaire } from './reparationTemporaire';

export const REPARATION_AU_PORT = 'mer-reparation-au-port';
export const BLESSURES_REPAREES_AU_PORT = 'mer-reparation-au-port-blessures';
export const DUREE_DE_LA_REPARATION_AU_PORT = 'mer-reparation-au-port-duree';

/** RÉPARATION au port : le constructeur local, ou celui de l'escale (`vessel.constructeurDEscale`), enchaîne les Tests de
 *  Métier (Constructeur de navires) jusqu'à la coque pleine (`poursuivreLaReparationAuPort`), sous le refus du devis ; sans
 *  Blessure perdue, le travail se conclut sans Test. MDG 69 l.5-7 ; MDG 56 l.99 ; MDG 79 l.173 */
export function reparerAuPort(get: Get, set: Set): void {
  const { vessel, catalogue: cat, party, pendingCascade, suspendedCascades } = get();
  if (!vessel) { refuserGeste(get, set, { motif: 'sansNavire' }); return; }
  if (!garanti(entreeDe('vehicles', vessel.vehicleId, cat), vessel.vehicleId, 'navire à réparer').hull) { refuserGeste(get, set, { motif: 'navireSansCoque' }); return; }
  if ([pendingCascade, ...suspendedCascades].some((p) => p?.participants.slice(p.cursor).some(
    (st) => st.kind === REPARATION_AU_PORT || st.kind === BLESSURES_REPAREES_AU_PORT || st.kind === DUREE_DE_LA_REPARATION_AU_PORT,
  ))) {
    refuserGeste(get, set, { motif: 'reparationEnCours' });
    return;
  }
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), party, porteursDeLaCotisation(get()), cat);
  if (devis.refusReparation) { refuserGeste(get, set, devis.refusReparation); return; }
  if (devis.missing <= 0) {
    const { applique, payee, minutes } = conclureLaReparationAuPort(get, set);
    get().ecrireAuJournal([...applique, ...(payee ? [passerLesTravaux(get, minutes || 60)] : [])]);
    return;
  }
  ouvrirUneReparation(get, set, REPARATIONS_AU_PORT(), REPARATION_AU_PORT, vessel, constructeurDuPort(vessel, cat), enjeuDeLaReparationAuPort(vessel, cat));
}

const REPARATIONS_AU_PORT = (): PlayerText => t('codex.fiche.reparationsAuPort');

/** Le constructeur naval qui répare `vessel` au port. MDG 69 l.7 ; MDG 79 l.173 */
const constructeurDuPort = (vessel: CampaignVessel, cat: Catalogue): Extract<PorteurDeReparation, { monde: string }> => ({
  monde: t('ecran.commerce.constructeur'), ligne: { test: METIER_DU_CONSTRUCTEUR_DE_NAVIRES, valeur: vessel.constructeurDEscale?.value ?? reparationMaritime(cat).constructeurLocal },
});

/** MDG 69 l.7 ; MDG 79 l.173 */
const enjeuDeLaReparationAuPort = (vessel: CampaignVessel, cat: Catalogue): StakeRef => {
  const { woundsPerTest, testHours } = reparationMaritime(cat);
  const degats = formatDice(woundsPerTest.dice);
  return vessel.constructeurDEscale
    ? stakeRef('voyage', 'mer-reparation-par-le-constructeur-d-escale', { values: { degats } }, cat)
    : stakeRef('voyage', REPARATION_AU_PORT, { values: { degats, heures: formatDice(testHours.dice) } }, cat);
};

/** La suite de la réparation au port après l'étape `index` : un Test de plus tant que les dés de Blessures laissent la
 *  coque entamée, sinon le dé des heures de tous les Tests, ou la conclusion sur les jours du constructeur de l'escale.
 *  MDG 69 l.7 ; MDG 79 l.173 */
export function poursuivreLaReparationAuPort(get: Get, set: Set, steps: readonly CascadeStep[], index: number): { applique?: Applique; insert?: BuiltCascadeStep[] } {
  const { catalogue: cat } = get();
  const vessel = garanti(get().vessel, 'navire', 'navire réparé au port');
  const faites = steps.slice(0, index + 1);
  const tests = faites.filter((s) => s.kind === REPARATION_AU_PORT && s.result);
  const restaurees = faites.reduce((n, s) => n + (s.kind === BLESSURES_REPAREES_AU_PORT ? s.de?.result?.total ?? 0 : 0), 0);
  if (restaurees < blessuresDeCoqueARestaurer(vessel, cat).missing) {
    return { insert: [garanti(etapeDeReparation(get, `${tests[0].id}-${tests.length}`, REPARATIONS_AU_PORT(), REPARATION_AU_PORT, vessel, constructeurDuPort(vessel, cat), enjeuDeLaReparationAuPort(vessel, cat)), REPARATION_AU_PORT, 'Test du constructeur du port')] };
  }
  const { constructeurDEscale } = vessel;
  if (constructeurDEscale) {
    const { applique, payee } = conclureLaReparationAuPort(get, set);
    if (payee) ouvrirLesTravaux(get, set, constructeurDEscale.duration, REPARATIONS_AU_PORT());
    return { applique };
  }
  const { dice } = reparationMaritime(cat).testHours;
  return { insert: [garanti(dieStep({
    id: `${tests[0].id}-duree`, kind: DUREE_DE_LA_REPARATION_AU_PORT, worldOwner: true, icon: 'voyage/reparer',
    label: t('sv.reparationDuGroupeDuree'), spec: { ...dice, n: dice.n * tests.length }, unite: 'h',
  }), DUREE_DE_LA_REPARATION_AU_PORT, 'dé des heures de la réparation au port')] };
}

/** La réparation au port se conclut : elle se paie, la coque est pleine, les Critiques du devis et la réparation temporaire
 *  partent ; `payee` dit si les bourses la couvrent, `minutes` le travail des Critiques. MDG 69 l.5-7, MDG 70 l.41 ; MDG 56 l.99 */
export function conclureLaReparationAuPort(get: Get, set: Set): { applique: Applique; payee: boolean; minutes: number } {
  const vessel = garanti(get().vessel, 'navire', 'navire réparé au port');
  const source = { libelle: REPARATIONS_AU_PORT() };
  const { missing, critiques, reparationGold } = devisDeChantier(vessel, null, get().party, porteursDeLaCotisation(get()), get().catalogue);
  const prix = toMoney({ gold: reparationGold });
  const debits = reparationGold > 0 ? payFromGroup(get, set, prix, { motif: 'navire' }) : {};
  if (!debits) return { applique: [entreeDeRefus({ motif: 'bourseInsuffisante', cout: prix })], payee: false, minutes: 0 };
  const soin = missing > 0 ? appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount: missing }] }, {
    idNeuf: get().forgerUnId, auteurId: null, label: source.libelle,
  }) : [];
  const levees = [...fixerLesCritiquesDuNavire(get, set, garanti(get().vessel, 'navire', 'navire réparé au port'), (vessel.criticals ?? []).filter((cle) => !critiques.includes(cle))), ...leverLaReparationTemporaire(get, set, source)];
  return { applique: [...soin, ...levees, ...faitsDuMouvement(get(), debits, -1, source)], payee: true, minutes: 60 * critiques.reduce((n, cle) => n + heuresDeReparation(cle, get().catalogue), 0) };
}
