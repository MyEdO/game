/**
 * L'EMBUSCADE SUR UNE ROUTE (MyEdO/game#7467, plan `docs/plans/2026-12-22-embuscades-de-hors-la-loi.md`) : au pas du tour où
 * une compagnie passe le milieu d'une route guettée, elle repère la bande ou non ; montée ou en voiture, elle évite son
 * barrage ou s'y arrête ; arrêtée, la bourse ou la vie. En mer, elle court devant le navire de la bande (MyEdO/game#8024). DSLF 099 l.3-21 ;
 * MDG 65 l.5-50
 */
import { displayStep } from './etapesSansTest';
import type { Get, Set as SetFn } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeCompagnie, IdDeRoute } from './designations';
import { constaterAuLieu } from './humeurDesLieux';
import type { Jeu } from './etat';
import type { CascadeStep } from './pendings/cascade';
import type { BuiltCascadeStep } from './stepBrand';
import type { CascadeApplier } from './cascade';
import type { Combatant, ItemInstance, LigneDeDR } from '../engine/types';
import type { FaitDuTour } from '../engine/journal';
import type { TestDe } from '../engine/ruleRefs';
import type { TravelMode } from '../engine/travel';
import { bourseInstanceOf, bourseOf } from '../engine/bourse';
import { cargoTotalEnc, passerLeLot } from '../engine/cargo';
import { metresParPoint } from '../engine/coque';
import { nomDe } from '../engine/nom';
import { pursuitOutcome } from '../engine/pursuit';
import { ecartDeLaManche, navigationMaritime } from '../engine/seaNavigation';
import { mApresAvarie } from '../engine/shipCritical';
import { catalogueDu } from '../engine/catalogueDu';
import { objetsAPrix, valeurDeLObjet } from '../engine/items/inventaire';
import { toBrass } from '../engine/money';
import { opPsy } from '../engine/psych/opsPsy';
import { PSY } from '../engine/psych/registry';
import { isPsychImmune, psychImmuneToFrom, sourceCombattant } from '../engine/psychology';
import { testDeRegle } from '../engine/reglesChiffrees';
import { membreAuTest, peutTenter } from '../engine/skills';
import { findTableEntry } from '../engine/tables';
import { bourseBrass } from '../engine/bourse';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { cibleEnVue } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { partagerLeGain } from './bourseFlow';
import { issueOpposee } from './jetDeLEtape';
import { previsionDuTour } from './prevision';
import { faitsDeCargaison, persistCarriersCargo, porteurAQuai } from './carriers';
import { applyEffects } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { compagnieParId, designeLaCompagnie, effectifDeLaCompagnie, membresDebout, vueDeLaCompagnie } from './compagnies';
import {
  amarrerLeBateau,
  bateauDeLaCompagnie,
  bateauDuGuet,
  coqueDuBateau,
  passifsDuBateau,
  propulsionTenue,
  type BateauPossede,
  type PropulsionTenue,
} from './bateauDuVoyage';
import { issueDeCrise } from './voyageEnMer/poursuite';
import { ballotsDe, livraisonsDe } from './convoi';
import { lotDeLObjet, patchDuTransfert } from './monde/carrier';
import { jouerLaRangee } from './rangeesDeTable';
import {
  choiceStep,
  monoStep,
  openSequence,
} from './rollSeam';
import { type GroupeDuTest } from './jetDeGroupe';
import { estTenueParUnSiege } from './sieges';
import { designeLaRoute, routeEnMer, type MapRoute } from './worldMap';

/** Une embuscade du tour : la bande qui la tend, sa proie, la route et le mode où elle y voyage. */
export interface Embuscade { bande: IdDeCompagnie; proie: IdDeCompagnie; route: IdDeRoute; mode: TravelMode }

/** Ce que juge une paire d'étapes d'une embuscade, ou l'étape de choix de la sommation ; `repere` : au barrage, la proie l'a vue venir. */
export type ActeDEmbuscade = Embuscade & ({ acte: 'reperage' | 'barrage' | 'sommation' | 'menace'; repere?: true } | ActeDePoursuite);

/** Une manche de la poursuite en mer : son rang et la Distance où elle s'ouvre. MDG 65 l.11 */
interface ActeDePoursuite { acte: 'poursuite'; manche: number; distance: number }

type RegleDEmbuscade = 'embuscade-de-hors-la-loi' | 'detroussement';

/** La table du délit de qui détrousse. DSLF 099 l.13-19 */
const TABLE_DU_DETROUSSEMENT = 'detroussement-de-grand-chemin';

/** Le DR de qui a repéré l'embuscade au Test d'éviter son barrage. DSLF 099 l.9 */
const DR_DU_REPERAGE = 2;

/** La route `id` de la carte, où se tend l'embuscade. */
const routeDe = (s: Jeu, id: IdDeRoute): MapRoute => garanti(s.worldMap?.routes.find((r) => r.id === id), id, 'route de l’embuscade');

const journaliser = (get: Get, { bande, proie, route }: Embuscade, issue: Extract<FaitDuTour, { genre: 'embuscade' }>['issue']): void => void get().ecrireAuJournal({ sorte: 'tour', fait: {
  genre: 'embuscade', numero: get().tourDeCampagne!.numero, bande: designeLaCompagnie(get(), bande), proie: designeLaCompagnie(get(), proie), route: designeLaRoute(get(), route), issue,
} });

/** Ce qui nomme l'étape `rang` de l'acte `acte`, au nom de la compagnie `qui`. */
const etapeNommee = (s: Jeu, acte: ActeDEmbuscade, rang: 0 | 1, qui: IdDeCompagnie) => ({
  id: `embuscade-${acte.bande}-${acte.proie}-${acte.acte}${acte.acte === 'poursuite' ? `-${acte.manche}` : ''}-${rang}`, kind: 'embuscade' as const,
  label: dataLabel(designeLaCompagnie(s, qui).nom), meta: { embuscade: acte, differeLaSuite: true as const, ...(qui === acte.bande ? {} : { subi: true as const }) },
});

/** Le Test nommé `cle` de la règle `regle`, étape `rang` de l'acte `acte`, jeté par `groupe` au nom de la compagnie `qui`. */
function etapeDeLEmbuscade<R extends RegleDEmbuscade>(s: Jeu & CatalogueDeLaPartie, acte: ActeDEmbuscade, rang: 0 | 1, regle: R, cle: TestDe<R>, qui: IdDeCompagnie, groupe: GroupeDuTest, surLeDR: readonly LigneDeDR[] = []): BuiltCascadeStep {
  const cat = catalogueDu(s);
  const test = testDeRegle(regle, cle, cat);
  return garanti(monoStep({
    ...etapeNommee(s, acte, rang, qui), difficulty: test.difficulty, stake: derivedStake({ kind: 'regle', id: regle }, cat), test: { skill: test.skill }, groupe,
    ...(surLeDR.length ? { ligne: { surLeDR: () => surLeDR } } : {}),
  }, cat), cle, 'Test de l’embuscade');
}

/** Le membre debout de la compagnie `id` à la plus faible, ou à la meilleure valeur au Test nommé `cle`, seul à le jeter.
 *  DSLF 099 l.9 */
function seul(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, cle: TestDe<'embuscade-de-hors-la-loi'>, sens: Parameters<typeof membreAuTest>[2]): GroupeDuTest {
  const cat = catalogueDu(s);
  const { skill } = testDeRegle('embuscade-de-hors-la-loi', cle, cat);
  const capables = membresDebout(s, id).filter((h) => peutTenter(h, { skill }, cat));
  return { membres: [garanti(membreAuTest(capables, { skill }, sens, cat), id, 'jeteur de l’embuscade')], sansSoutien: true };
}

/** Un membre debout de la compagnie `bande` sait-il barrer la route (`peutTenter`) ? LDB 09 l.30 */
const saitBarrer = (s: Jeu & CatalogueDeLaPartie, bande: IdDeCompagnie): boolean =>
  membresDebout(s, bande).some((h) => peutTenter(h, { skill: testDeRegle('embuscade-de-hors-la-loi', 'barrer', catalogueDu(s)).skill }, catalogueDu(s)));

/** L'embuscade `e` s'ouvre : la meilleure Perception de la proie contre la pire Discrétion de la bande. DSLF 099 l.9 */
export function tendreLEmbuscade(get: Get, set: SetFn, e: Embuscade): void {
  const s = get();
  const acte: ActeDEmbuscade = { ...e, acte: 'reperage' };
  openSequence(get, set, {
    title: dataLabel(garanti(entreeDe('regles', 'embuscade-de-hors-la-loi', catalogueDu(s)), e.route, 'règle de l’embuscade').label), purpose: 'test',
    steps: [
      etapeDeLEmbuscade(s, acte, 0, 'embuscade-de-hors-la-loi', 'reperer', e.proie, seul(s, e.proie, 'reperer', 'meilleur')),
      etapeDeLEmbuscade(s, acte, 1, 'embuscade-de-hors-la-loi', 'guetter', e.bande, seul(s, e.bande, 'guetter', 'plusFaible')),
    ],
  });
}

/** Les deux Tests du barrage : Piégeage de la bande, contre Chevaucher en selle, Conduite d'attelage en voiture. DSLF 099 l.9 */
function etapesDuBarrage(s: Jeu & CatalogueDeLaPartie, e: Embuscade, repere: boolean): BuiltCascadeStep[] {
  const acte: ActeDEmbuscade = { ...e, acte: 'barrage', ...(repere ? { repere: true } : {}) };
  const eviter = e.mode === 'monture' ? 'eviter-en-selle' : 'eviter-en-voiture';
  const regle = garanti(entreeDe('regles', 'embuscade-de-hors-la-loi', catalogueDu(s)), e.route, 'règle de l’embuscade');
  const vue: LigneDeDR[] = repere ? [{ label: regle.label, dr: DR_DU_REPERAGE, famille: 'jet', ref: { category: 'regles', id: regle.id } }] : [];
  return [
    etapeDeLEmbuscade(s, acte, 0, 'embuscade-de-hors-la-loi', 'barrer', e.bande, { membres: membresDebout(s, e.bande) }),
    etapeDeLEmbuscade(s, acte, 1, 'embuscade-de-hors-la-loi', eviter, e.proie, { membres: membresDebout(s, e.proie) }, vue),
  ];
}

/** Un bord de la poursuite : sa compagnie, son navire et la propulsion qui le mène (`propulsionTenue`). */
interface BordDeLaPoursuite { qui: IdDeCompagnie; navire: BateauPossede; propulsion: PropulsionTenue }

/** Les deux bords de la poursuite de `e` : la bande sur celui d'où elle guette (`bateauDuGuet`), la proie sur celui de son trajet. PUR. */
function bordsDeLaPoursuite(s: Jeu & CatalogueDeLaPartie, e: Embuscade): { bande: BordDeLaPoursuite; proie: BordDeLaPoursuite } {
  const route = routeDe(s, e.route);
  const bord = (qui: IdDeCompagnie, sien: BateauPossede | undefined): BordDeLaPoursuite => {
    const navire = garanti(sien, qui, 'navire de la poursuite');
    return { qui, navire, propulsion: garanti(propulsionTenue(s, qui, navire, route) ?? undefined, navire.uid, 'propulsion de la poursuite') };
  };
  return { bande: bord(e.bande, bateauDuGuet(s, e.bande, route)), proie: bord(e.proie, bateauDeLaCompagnie(s, e.proie)) };
}

/** Le Test de Navigation d'un bord, étape `rang` de la manche `acte`, à la Compétence de sa propulsion ; les passifs du navire de la bande, à quai
 *  jusque-là, y pèsent comme ceux de la proie sur son voyage (`passifsDuVoyage`). Nul ne sait le mener : la même étape, qui le dit, sans jet. MDG 65 l.25 ; MDG 72 l.50 */
function etapeDeNavigation(s: Jeu & CatalogueDeLaPartie, acte: ActeDEmbuscade, rang: 0 | 1, { qui, navire, propulsion }: BordDeLaPoursuite): BuiltCascadeStep {
  const cat = catalogueDu(s);
  const passifs = qui === acte.bande ? passifsDuBateau(navire, cat).flatMap(({ op, label = nomDe(coqueDuBateau(navire, cat)), src }) => (op.op === 'testMod' && typeof op.amount === 'number' ? [{ label, ref: cibleEnVue(src), de: op.unite === 'dr', valeur: op.amount }] : [])) : [];
  const nommee = etapeNommee(s, acte, rang, qui);
  return (propulsion.menee ? monoStep({
    ...nommee, difficulty: 'intermediaire', stake: derivedStake({ kind: 'regle', id: 'course-poursuite-en-mer' }, cat), test: { skill: propulsion.competence }, groupe: { membres: membresDebout(s, qui) },
    ligne: {
      surLeDR: () => passifs.filter(({ de }) => de).map(({ label, ref, valeur }) => ({ label, famille: 'circonstance', ref, dr: valeur })),
      surLaCible: passifs.filter(({ de }) => !de).map(({ label, ref, valeur }) => ({ label, famille: 'circonstance', ref, value: valeur })),
    },
  }, cat) : undefined) ?? displayStep({ ...nommee, worldOwner: true, label: t('sv.sansPilote', { compagnie: nommee.label }) });
}

/** La manche `manche` de la poursuite, ouverte à la Distance `distance` : un Test par bord, la bande d'abord. MDG 65 l.25 */
function etapesDeLaPoursuite(s: Jeu & CatalogueDeLaPartie, { bande, proie, route, mode }: Embuscade, manche: number, distance: number): BuiltCascadeStep[] {
  const e: Embuscade = { bande, proie, route, mode };
  const acte: ActeDEmbuscade = { ...e, acte: 'poursuite', manche, distance };
  const bords = bordsDeLaPoursuite(s, e);
  return [etapeDeNavigation(s, acte, 0, bords.bande), etapeDeNavigation(s, acte, 1, bords.proie)];
}

/** La Distance où la proie d'un guet en mer s'échappe : celle de la rangée `poursuite.guet.echappement`. MDG 65 l.13-19 */
const echappementAuGuet = (cat: Catalogue): number => {
  const { guet, escapeDistances } = navigationMaritime(cat).poursuite;
  return garanti(escapeDistances.find(({ id }) => id === guet.echappement), guet.echappement, 'Distance d’échappement du guet').distance;
};

/** Juge la manche `acte` à ses deux étapes : la Distance où elle laisse la proie (`ecartDeLaManche`, `poursuite.guet.rounds`), et l'issue
 *  (`pursuitOutcome`) ; rattrapée, la proie est arrêtée (`etapesDeLArret`) ; sinon, la manche suivante. MDG 65 l.5-50 */
function jugerLaPoursuite(get: Get, acte: Extract<ActeDEmbuscade, { acte: 'poursuite' }>, deLaBande: CascadeStep, deLaProie: CascadeStep): ReturnType<CascadeApplier> {
  const s = get();
  const cat = catalogueDu(s);
  const bords = bordsDeLaPoursuite(s, acte);
  const enCourse = ({ propulsion: { m, avarie } }: BordDeLaPoursuite, step: CascadeStep) => ({ m: mApresAvarie(m, avarie), dr: issueDeCrise(step).sl, arrete: avarie.bloque });
  const { rounds } = navigationMaritime(cat).poursuite.guet;
  const route = routeDe(s, acte.route);
  const distance = acte.distance + rounds * ecartDeLaManche(enCourse(bords.proie, deLaProie), enCourse(bords.bande, deLaBande), metresParPoint(route.voie?.id, cat), cat);
  const issue = pursuitOutcome(distance, echappementAuGuet(cat));
  if (issue === 'escaped') return void journaliser(get, acte, 'evitee');
  return { insert: issue === 'caught' ? etapesDeLArret(s, acte) : etapesDeLaPoursuite(s, acte, acte.manche + 1, distance) };
}

/** La poursuite en mer que joue la fenêtre ouverte de `s` : ses deux compagnies, sa Distance et celle qui sauve la proie ; `null` sans elle. PUR. */
export function poursuiteEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): { bande: ReturnType<typeof designeLaCompagnie>; proie: ReturnType<typeof designeLaCompagnie>; fuit: boolean; distance: number; echappement: number } | null {
  const { pendingCascade: p } = s;
  const acte = p?.participants[p.cursor]?.meta?.embuscade;
  if (acte?.acte !== 'poursuite') return null;
  return { bande: designeLaCompagnie(s, acte.bande), proie: designeLaCompagnie(s, acte.proie), fuit: estTenueParUnSiege(s, acte.proie), distance: acte.distance, echappement: echappementAuGuet(catalogueDu(s)) };
}

/** La proie arrêtée : tenue par un siège, elle choisit de céder sa bourse ou de tenir tête ; sinon la bande la menace
 *  (`etapesDeLaMenace`). DSLF 099 l.13 */
function etapesDeLArret(s: Jeu & CatalogueDeLaPartie, { bande, proie, route, mode }: Embuscade): BuiltCascadeStep[] {
  if (!estTenueParUnSiege(s, proie)) return etapesDeLaMenace(s, { bande, proie, route, mode });
  const choix = choiceStep({
    id: `embuscade-${bande}-${proie}-sommation`, kind: 'embuscade', actorId: membresDebout(s, proie)[0].id, label: t('step.sommation', { bande: designeLaCompagnie(s, bande).nom }),
    options: [{ key: 'ceder', label: t('step.sommation.ceder') }, { key: 'refuser', label: t('step.sommation.refuser'), detail: previsionDuTour(s, { route }, [compagnieParId(s, proie)!], [compagnieParId(s, bande)!]) }], defaultChoice: 'refuser',
    stakeRule: { category: 'regles', id: 'detroussement' }, meta: { embuscade: { bande, proie, route, mode, acte: 'sommation' }, differeLaSuite: true },
  });
  return choix ? [choix] : [];
}

/** Les deux Tests de la menace : Intimidation de la bande contre Calme de la proie. DSLF 099 l.19 */
function etapesDeLaMenace(s: Jeu & CatalogueDeLaPartie, { bande, proie, route, mode }: Embuscade): BuiltCascadeStep[] {
  const acte: ActeDEmbuscade = { bande, proie, route, mode, acte: 'menace' };
  return [
    etapeDeLEmbuscade(s, acte, 0, 'detroussement', 'menacer', bande, { membres: membresDebout(s, bande) }),
    etapeDeLEmbuscade(s, acte, 1, 'detroussement', 'tenir-bon', proie, { membres: membresDebout(s, proie) }),
  ];
}

/** Ce que la compagnie `proie` cède : la Bourse la mieux garnie, puis `objets` objets à prix (`objetsAPrix`), ceux qu'on ne
 *  porte pas équipés d'abord, les plus chers en tête (`valeurDeLObjet`). DSLF 099 l.19 */
function butinDe(s: Jeu & CatalogueDeLaPartie, proie: IdDeCompagnie, objets: number): { de: string; lot: ItemInstance[] }[] {
  const cat = catalogueDu(s);
  const victimes = effectifDeLaCompagnie(s, proie);
  const enBourse = (h: Combatant) => toBrass(bourseOf(h));
  const [riche] = victimes.filter((h) => enBourse(h) > 0).sort((a, b) => enBourse(b) - enBourse(a));
  const cedes = victimes.flatMap((h) => objetsAPrix(h, cat).map((i) => ({ h, i })))
    .sort((a, b) => Number(!!a.i.equipped) - Number(!!b.i.equipped) || valeurDeLObjet(b.i, cat) - valeurDeLObjet(a.i, cat)).slice(0, objets);
  return [...(riche ? [{ h: riche, i: garanti(bourseInstanceOf(riche), riche.id, 'Bourse garnie') }] : []), ...cedes]
    .map(({ h, i }) => ({ de: h.id, lot: lotDeLObjet(h.items ?? [], i.uid) }));
}

/** La compagnie `bande` détrousse la compagnie `proie` sur la route `route`, dont les deux lieux s'en ressentent (constat `detrousse`) : sa bourse et `objets` objets (`butinDe`) passent à qui mène la
 *  menace, qui partage la bourse (`partagerLeGain`) et en répond selon leur valeur (`TABLE_DU_DETROUSSEMENT`). DSLF 099 l.13-19 ; DSLF 091 l.59-61 ; MyEdO/game#7467 */
export function detrousser(get: Get, set: SetFn, bande: IdDeCompagnie, proie: IdDeCompagnie, route: IdDeRoute, objets: number): void {
  const s = get();
  const { a, b } = routeDe(s, route);
  for (const { id } of [a, b]) constaterAuLieu(get, set, id, 'detrousse');
  const cat = catalogueDu(s);
  const membres = membresDebout(s, bande);
  const meneur = membreAuTest(membres, { skill: testDeRegle('detroussement', 'menacer', cat).skill }, 'meilleur', cat);
  if (!meneur) return;
  const butin = butinDe(s, proie, objets);
  const valeur = butin.flatMap(({ lot }) => lot).reduce((somme, i) => somme + (i.money ? toBrass(i.money) : valeurDeLObjet(i, cat)), 0);
  const { patch, faits } = patchDuTransfert(s, butin.map((m) => ({ ...m, vers: meneur.id })), cat, { entite: { kind: 'regle', id: 'detroussement' } });
  set(patch);
  s.ecrireAuJournal(faits);
  s.ecrireAuJournal(partagerLeGain(get, set, meneur.id, bourseBrass(meneur)));
  s.ecrireAuJournal(jouerLaRangee(get, set, findTableEntry(findEffectTableById(TABLE_DU_DETROUSSEMENT, cat).entries, Math.max(1, valeur)), membresDebout(get(), bande).filter((h) => h.id === meneur.id), { referent: meneur.id }));
}

const PRISE = { entite: { kind: 'regle' as const, id: 'detroussement' } };

/** Les ballots à livrer (`ballotsDe`) de la compagnie `proie`, morts compris, passent à `meneur`. MyEdO/game#7625 */
function prendreLesBallots(get: Get, set: SetFn, meneur: Combatant, proie: IdDeCompagnie): void {
  const s = get();
  const ballots = ballotsDe(effectifDeLaCompagnie(s, proie), livraisonsDe(s, proie));
  const { patch, faits } = patchDuTransfert(s, ballots.map(({ de, objet }) => ({ de: de.id, lot: lotDeLObjet(de.items ?? [], objet.uid), vers: meneur.id })), catalogueDu(s), PRISE);
  set(patch);
  s.ecrireAuJournal(faits);
}

/** La bande `bande` prend à la compagnie `proie`, qui lui cède en mer, ses ballots à livrer, et de sa cale autant de lots que la sienne en charge
 *  (`passerLeLot`), les plus chers d'abord ; la proie garde son navire. Sur terre, rien de plus que sa bourse. Valeur maison. MyEdO/game#8024 */
function allegerLaCale(get: Get, set: SetFn, e: Embuscade): void {
  const [meneur] = membresDebout(get(), e.bande);
  if (!meneur || !routeEnMer(routeDe(get(), e.route), get().catalogue)) return;
  prendreLesBallots(get, set, meneur, e.proie);
  const s = get();
  const cat = catalogueDu(s);
  const { bande, proie } = bordsDeLaPoursuite(s, e);
  const [chezElle, chezLui] = [bande, proie].map(({ qui, navire }) => porteurAQuai(vueDeLaCompagnie(s, qui), navire, cat));
  const prise = [...chezLui.cargo].sort((a, b) => b.basePriceGold - a.basePriceGold).reduce((x, lot) => {
    const { from, to, moved } = passerLeLot(x.from, x.to, lot.uid, lot.enc, s.forgerUnId);
    return { from, to, lots: moved ? [...x.lots, { cargoId: lot.cargoId, enc: moved }] : x.lots };
  }, { from: chezLui, to: chezElle, lots: [] as { cargoId: string; enc: number }[] });
  if (!prise.lots.length) return;
  set(persistCarriersCargo(s, [prise.from, prise.to].map(({ id, cargo }) => ({ carrierId: id, cargo }))));
  s.ecrireAuJournal(faitsDeCargaison(vueDeLaCompagnie(get(), proie.qui), proie.navire.uid, prise.lots.map(({ cargoId, enc }) => ({ cargoId, enc: -enc })), cargoTotalEnc(prise.from.cargo), PRISE));
  s.ecrireAuJournal(faitsDeCargaison(vueDeLaCompagnie(get(), bande.qui), bande.navire.uid, prise.lots, cargoTotalEnc(prise.to.cargo), PRISE));
}

/** La bande `bande`, victorieuse, prend la cargaison de la compagnie `proie`, morts compris : ses ballots à livrer
 *  (`prendreLesBallots`), ce qui porte ses lots avec elle, chargé, et le navire de son trajet, qui s'amarre au lieu de la bande, passent à son premier membre
 *  debout ; ce qu'elle a laissé ailleurs lui reste. Valeur maison. MyEdO/game#7625 ; MyEdO/game#8024 */
export function prendreLaCargaison(get: Get, set: SetFn, bande: IdDeCompagnie, proie: IdDeCompagnie): void {
  const [meneur] = membresDebout(get(), bande);
  if (!meneur) return;
  prendreLesBallots(get, set, meneur, proie);
  const s = get();
  const victimes = effectifDeLaCompagnie(s, proie);
  const navire = s.tourDeCampagne?.trajets[proie]?.bateau;
  const lieu = compagnieParId(s, bande)?.position?.lieu;
  const prises = s.possessions.filter((p) => (p.uid === navire || (p.cargo?.length && p.location.kind !== 'au-lieu')) && victimes.some((h) => h.id === p.ownerId));
  set((etat: Jeu) => ({ possessions: etat.possessions.map((p) => (prises.some((c) => c.uid === p.uid) ? { ...p, ownerId: meneur.id } : p)) }));
  if (navire !== undefined && lieu !== undefined) amarrerLeBateau(set, navire, { kind: 'au-lieu', ref: { lieu } });
  s.ecrireAuJournal(prises.filter((p) => p.cargo?.length).flatMap((p) => faitsDeCargaison(vueDeLaCompagnie(get(), bande), p.uid, p.cargo!.map(({ cargoId, enc }) => ({ cargoId, enc })), cargoTotalEnc(p.cargo!), PRISE)));
}

/** Chaque membre debout de la proie `proie`, tenue par un siège et menacée avec succès au DR net `net`, a Peur du meneur `meneur`, sauf immunité (`isPsychImmune`, `psychImmuneToFrom`), au début du combat
 *  qui suit : l'Indice d'Intimider en combat (`regles.peurInfligee`). DSLF 099 l.21 ; LDB 09 l.287 ; CRB 037 l.33 */
function effrayer(get: Get, set: SetFn, proie: IdDeCompagnie, meneur: Combatant, net: number): void {
  const s = get();
  const cat = catalogueDu(s);
  const peur = garanti(entreeDe('regles', 'intimider-en-combat', cat)?.peurInfligee, 'intimider-en-combat', 'Peur infligée');
  const pose = opPsy.peurInfligee(peur, meneur.id, net);
  for (const h of membresDebout(s, proie).filter((x) => !isPsychImmune(x, undefined, cat) && !psychImmuneToFrom(x, sourceCombattant(meneur), PSY.peur, cat))) {
    jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: h.id, ops: [{
      op: 'effetsDeclenches', effet: 'menace-sur-la-route',
      effects: [{ trigger: 'onCombatStart', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [pose, { op: 'leverLEffetDurable', effet: 'menace-sur-la-route' }] } } }],
    }] }], undefined, undefined, { heroId: h.id }));
  }
}

/** La proie de `e` cède : sa bourse et `objets` objets (`detrousser`), et en mer sa cargaison (`allegerLaCale`). DSLF 099 l.13-19 */
function depouiller(get: Get, set: SetFn, e: Embuscade, objets: number): void {
  journaliser(get, e, 'detroussement');
  detrousser(get, set, e.bande, e.proie, e.route, objets);
  allegerLaCale(get, set, e);
}

/** Juge à son étape `step` l'acte d'une embuscade : le choix de la sommation, ou le second de ses deux Tests (`issueOpposee`). Repérée ou non, l'embuscade
 *  passe, en mer, à la poursuite (`etapesDeLaPoursuite`), sur terre au barrage si la proie est montée ou en voiture et que la bande sait la barrer (`saitBarrer`) ; sinon, repérée, la
 *  proie passe ; arrêtée (`etapesDeLArret`), elle cède (`depouiller`) ou elle est menacée. La menace gagnée, elle est dépouillée, un objet par DR net après le
 *  premier, ou, tenue par un siège, effrayée (`effrayer`) avant de se battre ; perdue, elle se bat (`seBattre`). DSLF 099 l.9-21 */
export function jugerLEmbuscade(get: Get, set: SetFn, step: CascadeStep, ctx: Parameters<CascadeApplier>[4], seBattre: (e: Embuscade) => void): ReturnType<CascadeApplier> {
  const acte = garanti(step.meta?.embuscade, step.id, 'acte de l’embuscade');
  if (acte.acte === 'sommation') {
    if (step.chosen !== 'ceder') return { insert: etapesDeLaMenace(get(), acte) };
    return void depouiller(get, set, acte, 0);
  }
  const paire = ctx.steps[ctx.index - 1];
  const premier = paire?.meta?.embuscade;
  if (premier?.bande !== acte.bande || premier.proie !== acte.proie || premier.acte !== acte.acte || (premier.acte === 'poursuite' && acte.acte === 'poursuite' && premier.manche !== acte.manche)) return undefined;
  const s = get();
  if (acte.acte === 'poursuite') return jugerLaPoursuite(get, acte, paire, step);
  const { winner, netSL } = issueOpposee(paire, step, catalogueDu(s));
  const gagne = winner === 'attaquant';
  if (acte.acte === 'reperage') {
    const { surprise, reperee } = navigationMaritime(catalogueDu(s)).poursuite.guet;
    if (routeEnMer(routeDe(s, acte.route), catalogueDu(s))) return { insert: etapesDeLaPoursuite(s, acte, 1, gagne ? reperee : surprise) };
    if (acte.mode !== 'pied' && saitBarrer(s, acte.bande)) return { insert: etapesDuBarrage(s, acte, gagne) };
    if (!gagne) return { insert: etapesDeLArret(s, acte) };
    return void journaliser(get, acte, 'evitee');
  }
  if (acte.acte === 'barrage') return gagne ? { insert: etapesDeLArret(s, acte) } : void journaliser(get, acte, 'evitee');
  if (gagne && !estTenueParUnSiege(s, acte.proie)) {
    return void depouiller(get, set, acte, Math.max(0, netSL - 1));
  }
  journaliser(get, acte, 'combat');
  if (gagne) effrayer(get, set, acte.proie, garanti(membresDebout(s, acte.bande).find((h) => h.id === paire.actorId), paire.id, 'meneur de la menace'), netSL);
  return void seBattre(acte);
}
