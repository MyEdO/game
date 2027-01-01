/**
 * LA DÉLÉGATION DU PLAN (MyEdO/game#5214 D2, #5601) : le canal d'achat du noyau (`canalDuNoyau`), qui achète par les seuls
 * verbes du joueur, et le verbe qui fait suivre au héros son plan conseillé par ce canal (`suivreLePlanDuHeros`), geste du
 * joueur qui délègue comme du pilote IA (`jouerPourLIA`) ; les dés dont un achat du plan dépend tombent à la porte juste
 * avant lui, un par étape de monde, la face de la graine d'avance (`leverLeDeDuPlan`, #7589). Module feuille sous `fabriquesDuNoyau` : il compose le plan
 * (`monde/planDuNiveau`), l'étal (`merchantFlow`, `achatsALEtal`) et les gestes de l'objet sans qu'aucun d'eux ne le lise.
 */
import { objetsACocher } from '../engine/casesDeCarriere';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Combatant } from '../engine/types';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { IdDeCompagnie, IdDeMembre } from './designations';
import {
  equipementManquant,
  niveauxAEquiper,
  objetsManquants,
  offreDAchat,
  planDe,
  possessionsDuPlan,
  suivreLePlan,
  type CanalDAchat,
  type RepriseDuPlan,
  type SelectionDuJeu,
} from './monde/planDuNiveau';
import type { Cloture } from './pendings/cloture';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { gabaritDObjet } from '../engine/items/gabarit';
import { unitesDeLObjet } from '../engine/items/inventaire';
import { encombrementPorte } from '../engine/items/charge';
import { estLeBienDeLHomme, tientSaBourse } from './lieutenants';
import { jouerPourLIA, runCascadeImmediate } from './piloteDeCascade';
import { amovibles } from './repartitionDeLaCharge';
import { refusDuChoixNomme } from './choixDeFenetre';
import { confierLaSuite } from './effets/suites';
import { dieStep } from './etapesSansTest';
import { idDansLaSequence, type JetDeSource } from './rollSeam';
import { stepDetail } from './libellesDeJet';
import { metaDesVoyageurs } from './voyageursDuTrajet';
import { lignesDuLieu, selectionDuLieu } from './merchantFlow';
import { type LigneDAchat } from './etalDuMarchand';
import { tenirSiMieux, porterSiPossible } from './affairesDesMorts';
import { auxEtalsDuLieu, enStock, faireReparer, fermerLEtal, payerALEtal } from './achatsALEtal';
import { compagnieDeLaPlace, compagnieParId, membreParId, placeDuHeros } from './compagnies';
import {
  piloteIAAgit,
  withActingSeat,
} from './netOwnership';
import { siegeDe } from './sieges';
import { surfaceTientLaMain } from './modalArbiter';
import { refuserGeste } from './refusVisible';
import { bourseBrass, bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { catalogEntryOf } from '../engine/articles';
import { heroCombatMount } from '../engine/mountTravel';
import { coutDUneSemaine } from '../engine/trainDeVie';
import { nomDe } from '../engine/nom';
import { parseRefKey, refKey } from '../engine/careerSlots';
import { garanti } from '../lib/garanti';
import { memoByDeps } from '../lib/memoParIdentite';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';
import type { GestesDe } from './classesDesActions';

/** Ce qu'un achat change au héros `heroId` de l'état `s` : ses PX, ses sorts, ses objets et sa bourse. */
function empreinteDAchat(s: Jeu, heroId: string): string {
  const c = garanti(membreParId(s, heroId), heroId, 'héros du plan');
  return JSON.stringify([c.xp ?? 0, c.spells ?? [], (c.items ?? []).map((i) => [i.uid, !!i.equipped]), bourseOf(c)]);
}

/** L'achat de l'article `article` par le héros `heroId`, de sa bourse, au premier étal du lieu de sa compagnie qui le porte
 *  (`auxEtalsDuLieu`). */
function acheterLArticle(actions: ActionsDuNoyau, get: Get, heroId: string, article: string): RaisonDuRefus | null {
  const compagnie = compagnieDeLaPlace(get(), garanti(placeDuHeros(get(), heroId), heroId, 'héros placé'));
  return auxEtalsDuLieu(actions, get, compagnie, () => {
    if (!enStock(get(), article)) return undefined;
    return payerALEtal(actions, get, [{ article, heroId }], heroId);
  }) ?? null;
}

/** Le canal d'achat du noyau (`CanalDAchat`) au héros `heroId` : l'achat de PX joue le geste de son offre (`offreDAchat`),
 *  l'objet la suite de l'étal du lieu (`acheterLArticle`), par les seuls verbes `actions`. Le refus de l'offre se rend ; un
 *  verbe joué qui ne change ni PX, ni objets, ni bourse au héros (`empreinteDAchat`) rend un refus, son propre refus allant
 *  au siège qui le capte (`refuserGeste`). L'étal ne reste jamais ouvert. MyEdO/game#5214 */
export function canalDuNoyau(actions: ActionsDuNoyau, get: Get, heroId: string): CanalDAchat {
  return {
    etat: get,
    acheter: (a) => {
      const nom = nomDe(garanti(membreParId(get(), heroId), heroId, 'héros du plan'));
      const offre = a.genre === 'objet' ? null : offreDAchat(get(), heroId, a);
      if (a.genre !== 'objet' && !offre) return { motif: 'achatNonOffert', qui: nom };
      if (offre?.refus) return offre.refus;
      const avant = empreinteDAchat(get(), heroId);
      let refus: RaisonDuRefus | null = null;
      if (offre) (actions[offre.geste.verbe] as (...x: unknown[]) => void)(...offre.geste.args);
      else if (a.genre === 'objet') refus = acheterLArticle(actions, get, heroId, refKey(a.ref.id, a.ref.spec));
      fermerLEtal(actions, get);
      if (refus) return refus;
      return empreinteDAchat(get(), heroId) === avant ? { motif: 'achatSansEffet', qui: nom } : null;
    },
  };
}

/** `c` sans les munitions dont il ne possède pas un lot plein (`gabaritDObjet`). */
function sansLotEntame(c: Combatant, cat: Catalogue): Combatant {
  const unites = (id: string | undefined) => (c.items ?? []).reduce((n, i) => n + (i.trappingId === id ? unitesDeLObjet(i) : 0), 0);
  return { ...c, items: c.items?.filter((i) => i.kind !== 'ammo' || i.trappingId === undefined || unites(i.trappingId) >= unitesDeLObjet(gabaritDObjet(i.trappingId, undefined, undefined, cat) ?? i)) };
}

/** Le membre `heroId` vend aux étals du lieu de la compagnie `compagnie` chaque arme, bouclier ou armure qui l'encombre sans qu'il s'en serve
 *  (`amovibles`) ni que son plan l'attende, à son niveau ou aux suivants (`niveauxAEquiper`), si c'est son bien (`estLeBienDeLHomme`). LDB 59 l.54 ;
 *  LDB 61 l.5 ; MyEdO/game#7875 */
function vendreCeQuiEncombre(actions: ActionsDuNoyau, get: Get, compagnie: IdDeCompagnie, heroId: IdDeMembre): void {
  const deTrop = (): string[] => {
    const s = get(), cat = s.catalogue, h = garanti(membreParId(s, heroId), heroId, 'membre à gages'), plan = planDe(h, cat);
    if (!plan) return [];
    const attendus = new Set(niveauxAEquiper(plan, h.careerLevel ?? 1).flatMap((careerLevel) => [...possessionsDuPlan({ ...h, careerLevel }, cat)]));
    return amovibles(s, h).filter((i) => (i.kind === 'melee' || i.kind === 'distance' || i.kind === 'armor') && encombrementPorte(i, h, cat) > 0
      && !attendus.has(i) && estLeBienDeLHomme(s, h, i)).map((i) => i.uid);
  };
  if (!deTrop().length) return;
  auxEtalsDuLieu(actions, get, compagnie, () => {
    const vendus = deTrop().filter((uid) => refusDuChoixNomme(get(), 'marchand', 'ajouterALaVente', uid) === null);
    for (const uid of vendus) actions.fenetreChoisir('marchand', 'ajouterALaVente', uid);
    if (vendus.length) actions.fenetreChoisir('marchand', 'vendre', true);
    return deTrop().length ? undefined : null;
  });
}

/** Le membre `heroId`, qui tient sa bourse (`tientSaBourse`), porte et prend en main ce qu'il possède (`porterSiPossible`, `tenirSiMieux`), vend ce qui l'encombre (`vendreCeQuiEncombre`), fait
 *  réparer ce qu'il a d'abîmé (`faireReparer`) puis achète aux étals du lieu chaque objet qui manque à son plan (`objetsManquants`), une munition sous son lot plein comprise (`sansLotEntame`), ceux de son niveau puis des suivants (`niveauxAEquiper`), porté ou tenu, puis, équipé pour son niveau, chaque dotation du suivant qui lui cocherait une case (`objetsACocher`), la moins chère d'abord, tant que sa bourse
 *  garde une semaine de vie (`coutDUneSemaine`) ; un objet absent ou trop cher attend, comme ce que paie la réserve de la bande (`LigneDAchat.coffre`), où seul le pilote puise. LDB 57 l.36 ; CRB 018 l.25 ; MyEdO/game#7875 */
export function sEquiperDeSaBourse(actions: ActionsDuNoyau, get: Get, heroId: string): void {
  const membre = () => garanti(membreParId(get(), heroId), heroId, 'membre à gages');
  const { catalogue } = get();
  for (const { uid, kind } of membre().items ?? []) {
    if (kind === 'armor' || kind === 'misc') porterSiPossible(actions, get, heroId, uid);
    else tenirSiMieux(actions, get, heroId, uid);
  }
  const reserve = coutDUneSemaine(membre(), catalogue);
  const compagnie = compagnieDeLaPlace(get(), garanti(placeDuHeros(get(), heroId), heroId, 'héros placé'));
  vendreCeQuiEncombre(actions, get, compagnie, heroId);
  faireReparer(actions, get, compagnie, reserve, heroId);
  const canal = canalDuNoyau(actions, get, heroId);
  const puise = !!compagnieParId(get(), compagnie)?.pilotage;
  let lignes: LigneDAchat[] | undefined;
  /** Les articles `voulu` du lieu qu'il peut payer, du moins cher au plus cher. */
  const enVente = (voulu: (id: string) => boolean) => (lignes ??= lignesDuLieu(get(), heroId)).flatMap((l) => (voulu(l.id) && l.refus === null && (puise || !l.coffre) && l.prix ? [{ id: l.id, sous: toBrass(l.prix) }] : []))
    .filter(({ sous }) => sous + reserve <= bourseBrass(membre())).sort((a, b) => a.sous - b.sous);
  const plan = planDe(membre(), catalogue);
  for (const careerLevel of plan ? niveauxAEquiper(plan, membre().careerLevel ?? 1) : []) {
    for (const ref of objetsManquants(() => ({ ...sansLotEntame(membre(), catalogue), careerLevel }), catalogue)) {
      if (!enVente((id) => id === refKey(ref.id, ref.spec)).length) continue;
      const avant = new Set(membre().items?.map((i) => i.uid));
      if (canal.acheter({ genre: 'objet', ref })) return;
      for (const { uid } of membre().items?.filter((i) => !avant.has(i.uid)) ?? []) tenirSiMieux(actions, get, heroId, uid);
      lignes = undefined;
    }
  }
  if (!plan || equipementManquant(membre(), catalogue).length) return;
  for (let reste = objetsACocher(membre(), catalogue).length; reste > 0; reste--) {
    const [article] = enVente((id) => objetsACocher(membre(), catalogue).some((ids) => ids.includes(parseRefKey(id).id)));
    if (!article || acheterLArticle(actions, get, heroId, article.id)) return;
    fermerLEtal(actions, get);
    lignes = undefined;
  }
}

/** Le héros `heroId`, à pied (`heroCombatMount`), achète de sa bourse la bête la plus chère que vende le lieu et qui le portera, une semaine de vie gardée.
 *  MyEdO/game#5215 */
export function prendreUneMonture(actions: ActionsDuNoyau, get: Get, heroId: string): void {
  const s = get(), { catalogue: cat } = s, h = garanti(membreParId(s, heroId), heroId, 'cavalier');
  if (heroCombatMount(h, s.possessions, cat)) return;
  const reserve = coutDUneSemaine(h, cat);
  const portera = (article: string) => {
    const bete = catalogEntryOf(article, cat)?.unit;
    if (bete?.kind !== 'bete') return false;
    const { dresse } = garanti(entreeDe('creatures', bete.id, cat)?.purchase, article, 'bête en vente');
    return heroCombatMount(h, [{ uid: article, nature: 'bete', ref: { id: bete.id }, ownerId: heroId, location: { kind: 'avec-son-proprietaire' }, items: [], learnedTraits: dresse }], cat) !== undefined;
  };
  const [ligne] = lignesDuLieu(s, heroId).flatMap(({ id, prix, refus }) => (refus === null && prix && portera(id) ? { id, prix: toBrass(prix) } : []))
    .filter(({ prix }) => prix + reserve <= bourseBrass(h)).sort((a, b) => b.prix - a.prix);
  if (ligne) acheterLArticle(actions, get, heroId, ligne.id);
}

/** Refus du verbe `suivreLePlanDuHeros` au membre `membreId` : membre inconnu, en combat, ou sous une fenêtre qui tient la
 *  main (`surfaceTientLaMain`, l'étal ouvert compris, son panier intact), hors l'écran du lieu ; `null` : il suit son plan. Verdict UNIQUE du
 *  verbe et de son offre (`planEnVue`). PUR. MyEdO/game#5214 */
export function refusDeSuivreLePlan(s: Jeu, membreId: string): RaisonDuRefus | null {
  if (!membreParId(s, membreId)) return { motif: 'horsDesPlaces' };
  if (s.battle) return { motif: 'planEnCombat' };
  return surfaceTientLaMain(s, 'ecranDuLieu') ? { motif: 'mainTenue' } : null;
}

type SuiteDuPlan = Extract<Cloture, { verbe: 'suivreLePlan' }>;

const DE_DU_PLAN = 'planDeCarriereDe';

/** Jette à la porte le dé `jet` du plan du héros `heroId`, étape de monde à la face de la graine ; `suite` : la reprise du
 *  plan, si le siège du monde fixe ses dés (`attendUnVraiChoix`), le dé rendant alors `null` ; sans elle, il tombe sur
 *  place. #7589 */
function leverLeDeDuPlan(get: Get, set: Set, heroId: string, { cle, spec: { n, sides }, libelle, graine }: JetDeSource, suite?: SuiteDuPlan): number | null {
  const place = garanti(placeDuHeros(get(), heroId), heroId, 'héros placé');
  const compagnie = compagnieDeLaPlace(get(), place);
  const etape = garanti(dieStep({
    id: idDansLaSequence(get, `${DE_DU_PLAN}-${cle}`), kind: DE_DU_PLAN, label: stepDetail(dataLabel(nomDe(place.heros)), libelle), icon: 'navigation/des', worldOwner: true,
    spec: { n, sides }, forcedRoll: graine,
    meta: { opsDeCle: cle, ...metaDesVoyageurs(compagnie === get().compagnieDuGroupe ? 'groupe' : { compagnie }), ...(suite && { planSuivi: [suite] }) },
  }), cle, 'dé du plan');
  const jouees = runCascadeImmediate(get, set, [etape], { title: t('plan.titre'), purpose: 'sequence', ...(suite && { arret: 'vraisChoix' as const }) });
  return jouees ? garanti(jouees[0].de?.result, cle, 'dé tombé').roll : null;
}

/** Le plan prend-il le niveau suivant dès que le courant est achevé : là où ce passage est une semaine au camp (`ReglageDuTour.depuisLeCamp`). PUR. CRB 048 l.45 ; MyEdO/game#7875 */
export const rangDAbord = (s: Jeu): boolean => !!s.reglageDuTour?.depuisLeCamp;

/** Le héros `heros` suit son plan (`suivreLePlan`) depuis `reprise` par le canal du noyau, sous la sélection du lieu relue à
 *  chaque état (`selectionDuLieu`), sans les objets s'il ne dépense que ses PX (`pxSeuls`), sans une étape de PX si `objetsSeuls`, ses dés à la porte (`leverLeDeDuPlan`). Le refus de l'objet (`refusDObjet`) se dit
 *  (`refuserGeste`) ; rien d'acheté, celui qui arrête le plan aussi. MyEdO/game#5601 ; MyEdO/game#5214 ; #7589 */
function suivre(get: Get, set: Set, { heros, reprise, pxSeuls }: Pick<SuiteDuPlan, 'heros' | 'reprise' | 'pxSeuls'>, objetsSeuls = false): void {
  const lancer = (jet: JetDeSource, enCours: RepriseDuPlan<RaisonDuRefus>) =>
    leverLeDeDuPlan(get, set, heros, jet, { verbe: 'suivreLePlan', heros, reprise: enCours, ...(pxSeuls && { pxSeuls }), ...(piloteIAAgit() ? { ia: true as const } : {}) });
  const selection = memoByDeps<SelectionDuJeu>();
  const r = suivreLePlan(canalDuNoyau(get(), get, heros), heros, lancer, (a) => !(pxSeuls && a.genre === 'objet') && selection([get()], () => selectionDuLieu(get(), heros))(a), reprise, { objetsSeuls, rangDAbord: rangDAbord(get()) });
  if (r.enAttente) return;
  const refus = r.achats.length ? r.refusDObjet : r.refus ?? r.refusDObjet;
  if (refus) refuserGeste(get, set, refus);
}

/** Le membre `membreId` suit son plan (`suivre`), pour ses PX ou ses objets `seuls` ; le pilote IA le confie au plan d'un autre
 *  dont le dé attend. */
function deleguer(get: Get, set: Set, membreId: IdDeMembre, seuls?: 'px' | 'objets'): void {
  const pxSeuls = seuls === 'px' || undefined;
  const reprise: RepriseDuPlan<RaisonDuRefus> = { faces: {}, refusDObjet: null };
  if (piloteIAAgit() && get().pendingCascade?.participants.some((x) => x.meta?.planSuivi)) {
    return confierLaSuite(set, [{ verbe: 'suivreLePlan', heros: membreId, reprise, ia: true, ...(pxSeuls && { pxSeuls }) }]);
  }
  const refusDuVerbe = refusDeSuivreLePlan(get(), membreId);
  if (refusDuVerbe) return void refuserGeste(get, set, refusDuVerbe);
  suivre(get, set, { heros: membreId, reprise, pxSeuls }, seuls === 'objets');
}

/** Le membre `membreId` dépense ses PX selon son plan, sans rien acheter à l'étal (`deleguer`). MyEdO/game#7875 */
export const depenserLesPxDuPlan = (get: Get, set: Set, membreId: IdDeMembre): void => deleguer(get, set, membreId, 'px');

/** Le membre `membreId` tient-il sa bourse (`tientSaBourse`) : ses objets ne suivent que ses propres achats (`sEquiperDeSaBourse`). */
const achetePourLui = (s: Jeu, membreId: string): boolean => {
  const h = membreParId(s, membreId);
  return !!h && tientSaBourse(s, h);
};

/** Le membre `membreId`, sans PX à dépenser, achète les objets de son plan, sauf s'il tient sa bourse (`deleguer`). La première étape de PX d'un plan se paie toujours. */
export const acheterLesObjetsDuPlan = (get: Get, set: Set, membreId: IdDeMembre): void => { if (!achetePourLui(get(), membreId)) deleguer(get, set, membreId, 'objets'); };

/** Les actions que `creerActionsDuPlan` joue. */
export interface ActionsDuPlan {
  /** Le membre `membreId` suit son plan conseillé, PX et objets de l'étal de son lieu, jusqu'au premier refus
   *  (`delegationDuPlan.ts`). MyEdO/game#5601 */
  suivreLePlanDuHeros: (membreId: IdDeMembre) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  suivreLePlanDuHeros: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDuPlan>;

/** Le verbe de la délégation (`deleguer`), sans les objets de qui tient sa bourse. `leverLeDeDuPlan` : le dé d'un plan que suit le canal d'un projet (`MachinerieDuNoyau`). */
export function creerActionsDuPlan(get: Get, set: Set) {
  return {
    suivreLePlanDuHeros: (membreId: IdDeMembre) => deleguer(get, set, membreId, achetePourLui(get(), membreId) ? 'px' : undefined),
    leverLeDeDuPlan: (heroId, jet) => garanti(leverLeDeDuPlan(get, set, heroId, jet), jet.cle, 'dé tombé d’office'),
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [DE_DU_PLAN] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** APPLIER d'un dé du plan : tombé d'une fenêtre, il confie à la clôture de sa séquence le plan repris à sa face ; sur
     *  place, l'appelant lit sa face. */
    [DE_DU_PLAN]: (get, set, step) => {
      const [suite] = step.meta?.planSuivi ?? [];
      if (!suite || !get().pendingCascade?.participants.some((x) => x.id === step.id)) return;
      const cle = String(garanti(step.meta?.opsDeCle, step.id, 'clé du dé'));
      const { roll } = garanti(step.de?.result, step.id, 'dé tombé');
      confierLaSuite(set, [{ ...suite, reprise: { ...suite.reprise, faces: { ...suite.reprise.faces, [cle]: roll } } }]);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    /** Le plan repris au siège qui tient le héros, ou par le pilote IA — verbe de CLÔTURE (#1508) : tant qu'une séquence tient
     *  le slot, il s'y confie. #7589 */
    suivreLePlan: (get, set, c) => {
      if (get().pendingCascade) return confierLaSuite(set, [c]);
      if (c.ia) jouerPourLIA(get, c.heros, () => suivre(get, set, c));
      else withActingSeat(siegeDe(get(), c.heros), () => suivre(get, set, c));
    },
  },
} satisfies FragmentDeTables;
