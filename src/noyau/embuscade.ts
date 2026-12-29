/**
 * L'EMBUSCADE SUR UNE ROUTE (MyEdO/game#7467, plan `docs/plans/2026-12-22-embuscades-de-hors-la-loi.md`) : au pas du tour où
 * une compagnie passe le milieu d'une route guettée, elle repère la bande ou non ; montée ou en voiture, elle évite son
 * barrage ou s'y arrête ; arrêtée, la bourse ou la vie. DSLF 099 l.3-21
 */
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
import { cargoTotalEnc } from '../engine/cargo';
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
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { partagerLeGain } from './bourseFlow';
import { issueOpposee } from './cascade';
import { faitsDeCargaison } from './carriers';
import { applyEffects } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { designeLaCompagnie, effectifDeLaCompagnie, membresDebout, vueDeLaCompagnie } from './compagnies';
import { ballotsDe, livraisonsDe } from './convoi';
import { lotDeLObjet, patchDuTransfert } from './monde/carrier';
import { jouerLaRangee } from './rangeesDeTable';
import { choiceStep, monoStep, openSequence, type GroupeDuTest } from './rollSeam';
import { estTenueParUnSiege } from './sieges';
import { designeLaRoute } from './worldMap';
import { perdreLeBateau } from './voyageursDuTrajet';

/** Une embuscade du tour : la bande qui la tend, sa proie, la route et le mode où elle y voyage. */
export interface Embuscade { bande: IdDeCompagnie; proie: IdDeCompagnie; route: IdDeRoute; mode: TravelMode }

/** Ce que juge une paire d'étapes d'une embuscade, ou l'étape de choix de la sommation ; `repere` : au barrage, la proie l'a vue venir. */
export type ActeDEmbuscade = Embuscade & { acte: 'reperage' | 'barrage' | 'sommation' | 'menace'; repere?: true };

type RegleDEmbuscade = 'embuscade-de-hors-la-loi' | 'detroussement';

/** La table du délit de qui détrousse. DSLF 099 l.13-19 */
const TABLE_DU_DETROUSSEMENT = 'detroussement-de-grand-chemin';

/** Le DR de qui a repéré l'embuscade au Test d'éviter son barrage. DSLF 099 l.9 */
const DR_DU_REPERAGE = 2;

const journaliser = (get: Get, { bande, proie, route }: Embuscade, issue: Extract<FaitDuTour, { genre: 'embuscade' }>['issue']): void => void get().ecrireAuJournal({ sorte: 'tour', fait: {
  genre: 'embuscade', numero: get().tourDeCampagne!.numero, bande: designeLaCompagnie(get(), bande), proie: designeLaCompagnie(get(), proie), route: designeLaRoute(get(), route), issue,
} });

/** Le Test nommé `cle` de la règle `regle`, étape `rang` de l'acte `acte`, jeté par `groupe` au nom de la compagnie `qui`. */
function etapeDeLEmbuscade<R extends RegleDEmbuscade>(s: Jeu & CatalogueDeLaPartie, acte: ActeDEmbuscade, rang: 0 | 1, regle: R, cle: TestDe<R>, qui: IdDeCompagnie, groupe: GroupeDuTest, surLeDR: readonly LigneDeDR[] = []): BuiltCascadeStep {
  const cat = catalogueDu(s);
  const test = testDeRegle(regle, cle, cat);
  return garanti(monoStep({
    id: `embuscade-${acte.bande}-${acte.proie}-${acte.acte}-${rang}`, kind: 'embuscade', label: dataLabel(designeLaCompagnie(s, qui).nom), difficulty: test.difficulty,
    stake: derivedStake({ kind: 'regle', id: regle }, cat), test: { skill: test.skill }, groupe, meta: { embuscade: acte, differeLaSuite: true },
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
    title: garanti(entreeDe('regles', 'embuscade-de-hors-la-loi', catalogueDu(s)), e.route, 'règle de l’embuscade').label, purpose: 'test',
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

/** La proie arrêtée : tenue par un siège, elle choisit de céder sa bourse ou de tenir tête ; sinon la bande la menace
 *  (`etapesDeLaMenace`). DSLF 099 l.13 */
function etapesDeLArret(s: Jeu & CatalogueDeLaPartie, { bande, proie, route, mode }: Embuscade): BuiltCascadeStep[] {
  if (!estTenueParUnSiege(s, proie)) return etapesDeLaMenace(s, { bande, proie, route, mode });
  const choix = choiceStep({
    id: `embuscade-${bande}-${proie}-sommation`, kind: 'embuscade', actorId: membresDebout(s, proie)[0].id, label: t('step.sommation', { bande: designeLaCompagnie(s, bande).nom }),
    options: [{ key: 'ceder', label: t('step.sommation.ceder') }, { key: 'refuser', label: t('step.sommation.refuser') }], defaultChoice: 'refuser',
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
  const { a, b } = garanti(s.worldMap!.routes.find((r) => r.id === route), route, 'route du détroussement');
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

/** La bande `bande`, victorieuse, prend la cargaison de la compagnie `proie`, morts compris : ses ballots à livrer
 *  (`ballotsDe`) et ce qui porte ses lots, chargé, passent à son premier membre debout. Valeur maison. MyEdO/game#7625 */
export function prendreLaCargaison(get: Get, set: SetFn, bande: IdDeCompagnie, proie: IdDeCompagnie): void {
  const s = get();
  const [meneur] = membresDebout(s, bande);
  if (!meneur) return;
  const victimes = effectifDeLaCompagnie(s, proie);
  const livraisons = livraisonsDe(s, proie);
  const source = { entite: { kind: 'regle' as const, id: 'detroussement' } };
  const { patch, faits } = patchDuTransfert(s, victimes.flatMap((h) => ballotsDe(h, livraisons).map((i) => ({ de: h.id, lot: lotDeLObjet(h.items ?? [], i.uid), vers: meneur.id }))), catalogueDu(s), source);
  const chargees = s.possessions.filter((p) => p.cargo?.length && victimes.some((h) => h.id === p.ownerId));
  set(patch);
  set((etat: Jeu) => ({ possessions: etat.possessions.map((p) => (chargees.some((c) => c.uid === p.uid) ? { ...p, ownerId: meneur.id } : p)) }));
  for (const p of chargees) perdreLeBateau(get, set, p.uid);
  s.ecrireAuJournal(faits);
  s.ecrireAuJournal(chargees.flatMap((p) => faitsDeCargaison(vueDeLaCompagnie(get(), bande), p.uid, p.cargo!.map(({ cargoId, enc }) => ({ cargoId, enc })), cargoTotalEnc(p.cargo!), source)));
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

/** Juge à son étape `step` l'acte d'une embuscade : le choix de la sommation, ou le second de ses deux Tests (`issueOpposee`). Repérée ou non, l'embuscade
 *  passe au barrage si la proie est montée ou en voiture et que la bande sait la barrer (`saitBarrer`) ; sinon, repérée, la
 *  proie passe ; arrêtée (`etapesDeLArret`), elle cède sa bourse seule ou elle est menacée. La menace gagnée, elle est détroussée (`detrousser`), un objet par DR net après le
 *  premier, ou, tenue par un siège, effrayée (`effrayer`) avant de se battre ; perdue, elle se bat (`seBattre`). DSLF 099 l.9-21 */
export function jugerLEmbuscade(get: Get, set: SetFn, step: CascadeStep, ctx: Parameters<CascadeApplier>[4], seBattre: (e: Embuscade) => void): ReturnType<CascadeApplier> {
  const acte = garanti(step.meta?.embuscade, step.id, 'acte de l’embuscade');
  if (acte.acte === 'sommation') {
    if (step.chosen !== 'ceder') return { insert: etapesDeLaMenace(get(), acte) };
    journaliser(get, acte, 'detroussement');
    return void detrousser(get, set, acte.bande, acte.proie, acte.route, 0);
  }
  const paire = ctx.steps[ctx.index - 1];
  const premier = paire?.meta?.embuscade;
  if (premier?.bande !== acte.bande || premier.proie !== acte.proie || premier.acte !== acte.acte) return undefined;
  const s = get();
  const { winner, netSL } = issueOpposee(paire, step, catalogueDu(s));
  const gagne = winner === 'attaquant';
  if (acte.acte === 'reperage') {
    if (acte.mode !== 'pied' && saitBarrer(s, acte.bande)) return { insert: etapesDuBarrage(s, acte, gagne) };
    if (!gagne) return { insert: etapesDeLArret(s, acte) };
    return void journaliser(get, acte, 'evitee');
  }
  if (acte.acte === 'barrage') return gagne ? { insert: etapesDeLArret(s, acte) } : void journaliser(get, acte, 'evitee');
  if (gagne && !estTenueParUnSiege(s, acte.proie)) {
    journaliser(get, acte, 'detroussement');
    return void detrousser(get, set, acte.bande, acte.proie, acte.route, Math.max(0, netSL - 1));
  }
  journaliser(get, acte, 'combat');
  if (gagne) effrayer(get, set, acte.proie, garanti(membresDebout(s, acte.bande).find((h) => h.id === paire.actorId), paire.id, 'meneur de la menace'), netSL);
  return void seBattre(acte);
}
