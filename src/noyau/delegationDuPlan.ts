/**
 * LA DÉLÉGATION DU PLAN (MyEdO/game#5214 D2, #5601) : le canal d'achat du noyau (`canalDuNoyau`), qui achète par les seuls
 * verbes du joueur, et le verbe qui fait suivre au héros son plan conseillé par ce canal (`suivreLePlanDuHeros`), geste du
 * joueur qui délègue comme du pilote IA (`jouerPourLIA`) ; les dés dont un achat du plan dépend tombent à la porte juste
 * avant lui, un par étape de monde, la face de la graine d'avance (`leverLeDeDuPlan`, #7589). Module feuille sous `fabriquesDuNoyau` : il compose le plan
 * (`monde/planDuNiveau`), l'étal (`merchantFlow`, `lieuFlow`) et les gestes de l'objet sans qu'aucun d'eux ne le lise.
 */
import type { RaisonDuRefus } from '../engine/journal';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { FabriqueDuNoyau } from './machinerieDuNoyau';
import type { IdDeMembre } from './designations';
import { offreDAchat, suivreLePlan, type AchatDObjet, type CanalDAchat, type RepriseDuPlan, type SelectionDuJeu } from './monde/planDuNiveau';
import type { Cloture } from './pendings';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { jouerPourLIA, runCascadeImmediate } from './cascade';
import { confierLaSuite } from './combatEffects';
import { dieStep, idDansLaSequence, stepDetail, type JetDeSource } from './rollSeam';
import { metaDesVoyageurs } from './voyageursDuTrajet';
import { selectionDuLieu } from './merchantFlow';
import { echoppesAchetables, refusDeLOffreDuService } from './lieuFlow';
import { compagnieDeLaPlace, membreParId, placeDuHeros } from './compagnies';
import { gestesDeLObjet } from './gestesDeLObjet';
import { refusDuChoixNomme } from './choixDeFenetre';
import { piloteIAAgit, refusDeDecisionDeGroupe, withActingSeat } from './netOwnership';
import { siegeDe } from './sieges';
import { surfaceTientLaMain } from './modalArbiter';
import { refuserGeste } from './refusVisible';
import { bourseOf } from '../engine/bourse';
import { nomDe } from '../engine/nom';
import { refKey } from '../engine/careerSlots';
import { garanti } from '../lib/garanti';
import { memoByDeps } from '../lib/memoParIdentite';
import { dataLabel } from '../data/schemas/dataLabel';
import { t } from '../i18n';

/** Ce qu'un achat change au héros `heroId` de l'état `s` : ses PX, ses sorts, ses objets et sa bourse. */
function empreinteDAchat(s: Jeu, heroId: string): string {
  const c = garanti(membreParId(s, heroId), heroId, 'héros du plan');
  return JSON.stringify([c.xp ?? 0, c.spells ?? [], (c.items ?? []).map((i) => [i.uid, !!i.equipped]), bourseOf(c)]);
}

/** Ferme l'échoppe restée ouverte. */
function fermerLEtal(actions: ActionsDuNoyau, get: Get): void {
  if (get().merchant) actions.fenetreFermer('marchand');
}

/** L'objet `id` à l'étal ouvert, payé de la bourse du héros `heroId`, rangé chez lui, l'étal fermé, puis porté s'il se porte
 *  (`gestesDeLObjet`). L'article ou le héros que son choix refuse (`refusDuChoixNomme`) rend ce refus, rien de payé. */
function payerALEtal(actions: ActionsDuNoyau, get: Get, heroId: string, id: string): RaisonDuRefus | null {
  const article = refusDuChoixNomme(get(), 'marchand', 'ajouterAuPanier', id);
  if (article) return article;
  actions.fenetreChoisir('marchand', 'ajouterAuPanier', id);
  const payeur = refusDuChoixNomme(get(), 'marchand', 'payeur', heroId);
  if (payeur) return payeur;
  actions.fenetreChoisir('marchand', 'payeur', heroId);
  actions.fenetreChoisir('marchand', 'payer', true);
  const lignes = get().merchant?.pendingDistribution ?? [];
  for (const d of lignes) actions.fenetreChoisir('marchand', 'repartition', d.uid, heroId);
  fermerLEtal(actions, get);
  for (const d of lignes) {
    if (!('item' in d)) continue;
    const porter = gestesDeLObjet(get(), heroId, d.item.uid)?.porter;
    if (porter && !porter.porte && porter.refus === null) actions.equiperLObjet(d.item.uid, true);
  }
  return null;
}

/** L'achat de l'objet `a` par le héros `heroId`, à la première échoppe du lieu de sa compagnie dont l'offre d'achat se
 *  prend (`echoppesAchetables`, `refusDeLOffreDuService`, `prendreLOffre`) et dont l'étal le porte. L'étal est une
 *  décision de groupe (`refusDeDecisionDeGroupe`), refusée avant de l'ouvrir ; l'étal dont le tirage pose son jet au lieu
 *  de s'ouvrir (#273) rend `tirageEnAttente`. */
function acheterLObjet(actions: ActionsDuNoyau, get: Get, heroId: string, a: AchatDObjet): RaisonDuRefus | null {
  const duGroupe = refusDeDecisionDeGroupe(get());
  if (duGroupe) return duGroupe;
  const compagnie = compagnieDeLaPlace(get(), garanti(placeDuHeros(get(), heroId), heroId, 'héros placé'));
  for (const { echoppe: svc, offre } of echoppesAchetables(get(), compagnie).filter((x) => refusDeLOffreDuService(get(), x.echoppe.id, x.offre.id, compagnie) === null)) {
    actions.prendreLOffre(svc.id, offre.id, compagnie);
    if (!get().merchant && (get().pendingCascade || get().pendingEtalLot)) return { motif: 'tirageEnAttente' };
    const article = refKey(a.ref.id, a.ref.spec);
    if (get().merchant?.stock.some((l) => l.id === article && l.qty > 0)) return payerALEtal(actions, get, heroId, article);
    fermerLEtal(actions, get);
  }
  return null;
}

/** Le canal d'achat du noyau (`CanalDAchat`) au héros `heroId` : l'achat de PX joue le geste de son offre (`offreDAchat`),
 *  l'objet la suite de l'étal du lieu (`acheterLObjet`), par les seuls verbes `actions`. Le refus de l'offre se rend ; un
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
      else if (a.genre === 'objet') refus = acheterLObjet(actions, get, heroId, a);
      fermerLEtal(actions, get);
      if (refus) return refus;
      return empreinteDAchat(get(), heroId) === avant ? { motif: 'achatSansEffet', qui: nom } : null;
    },
  };
}

/** Refus du verbe `suivreLePlanDuHeros` au membre `membreId` : membre inconnu, en combat, ou sous une fenêtre qui tient la
 *  main (`surfaceTientLaMain`, l'étal ouvert compris, son panier intact) ; `null` : il suit son plan. Verdict UNIQUE du
 *  verbe et de son offre (`planEnVue`). PUR. MyEdO/game#5214 */
export function refusDeSuivreLePlan(s: Jeu, membreId: string): RaisonDuRefus | null {
  if (!membreParId(s, membreId)) return { motif: 'horsDesPlaces' };
  if (s.battle) return { motif: 'planEnCombat' };
  return surfaceTientLaMain(s) ? { motif: 'mainTenue' } : null;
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

/** Le héros `heros` suit son plan (`suivreLePlan`) depuis `reprise` par le canal du noyau, sous la sélection du lieu relue à
 *  chaque état (`selectionDuLieu`), ses dés à la porte (`leverLeDeDuPlan`). Le refus de l'objet (`refusDObjet`) se dit
 *  (`refuserGeste`) ; rien d'acheté, celui qui arrête le plan aussi. MyEdO/game#5601 ; MyEdO/game#5214 ; #7589 */
function suivre(get: Get, set: Set, { heros, reprise }: Pick<SuiteDuPlan, 'heros' | 'reprise'>): void {
  const lancer = (jet: JetDeSource, enCours: RepriseDuPlan<RaisonDuRefus>) =>
    leverLeDeDuPlan(get, set, heros, jet, { verbe: 'suivreLePlan', heros, reprise: enCours, ...(piloteIAAgit() ? { ia: true as const } : {}) });
  const selection = memoByDeps<SelectionDuJeu>();
  const r = suivreLePlan(canalDuNoyau(get(), get, heros), heros, lancer, (a) => selection([get()], () => selectionDuLieu(get(), heros))(a), reprise);
  if (r.enAttente) return;
  const refus = r.achats.length ? r.refusDObjet : r.refus ?? r.refusDObjet;
  if (refus) refuserGeste(get, set, refus);
}

/** Le verbe de la délégation : le membre `membreId` suit son plan (`suivre`) ; le pilote IA le confie au plan d'un autre
 *  dont le dé attend. `leverLeDeDuPlan` : le dé d'un plan que suit le canal d'un projet (`MachinerieDuNoyau`). */
export function creerActionsDuPlan(get: Get, set: Set) {
  return {
    suivreLePlanDuHeros: (membreId: IdDeMembre) => {
      const reprise: RepriseDuPlan<RaisonDuRefus> = { faces: {}, refusDObjet: null };
      if (piloteIAAgit() && get().pendingCascade?.participants.some((x) => x.meta?.planSuivi)) {
        return confierLaSuite(set, [{ verbe: 'suivreLePlan', heros: membreId, reprise, ia: true }]);
      }
      const refusDuVerbe = refusDeSuivreLePlan(get(), membreId);
      if (refusDuVerbe) return void refuserGeste(get, set, refusDuVerbe);
      suivre(get, set, { heros: membreId, reprise });
    },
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
