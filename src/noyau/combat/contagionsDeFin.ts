/** Les contagions qu’un combat laisse à ses vivants. */
import { magieDuLieu } from '../magieDuLieu';
import { influenceMalveillanteDuLieu } from '../../engine/magicEnvironment';
import { garanti } from '../../lib/garanti';
import type { PlayerText } from '../../i18n/playerText';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { Combatant, Difficulty, DiseaseExposure } from '../../engine/types';
import { t as tr } from '../../i18n';
import type { IssuesDesCamps } from '../../engine/toucheResolue';
import { expositionDesDecors } from '../monde/footprint';
import { exposeChaqueJour } from '../triggeredEffects';
import { maitriseLaMalepierre, malepierreItemOf } from '../../engine/magic';
import { etapeDExposition, liesParLaCorruption } from '../corruptionFlow';
import { degresDExposition, pireExposition, recoitLaCorruption } from '../../engine/corruption';
import type { ExposureLevel } from '../../engine/corruption';
import { politiqueDIncantation } from '../../engine/politiqueDIncantation';
import { easeDifficulty } from '../../engine/tests';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { dataLabel } from '../../data/schemas/dataLabel';
import { actorIn, ecrireActeur, porteurParId, possessionEnJeu } from '../monde/combatants';
import { followsCharacterRules } from '../../engine/relations';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { partiDebout } from '../../engine/conditions';
import { diseaseDefs, epreuveDeContraction, sujetDeContraction, tireSonEpreuve } from '../../engine/disease';
import { expositionDue, trierLesExpositions } from '../../engine/expositionDeMaladie';
import type { EpreuveDeMaladie, PorteurDeMaladies } from '../../engine/disease';
import { prendreAmputationsDifferees } from '../../engine/critical';
import { dayIndex } from '../../engine/clock';
import { catalogueDu } from '../../engine/catalogueDu';
import { entreeOfferteDe, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { momentDeLaRecuperation } from '../../engine/regimeDesBlessures';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { meteoDuLieu, cielSubiPar } from '../meteoDuLieu';
import { drainPendingLog } from '../effets/journal';
import { comptePorteursDeSuite } from '../effets/suites';
import { routeTriggeredTest } from './testsSubis';
import { runCascadeImmediate } from '../piloteDeCascade';
import { libererLesPnjsHeberges } from '../cascade';
import { nightBands, splitBandRows } from '../nightBands';
import { combatEndBands } from '../combatEndBands';
import { surfaceOf } from '../surfaceDesJets';
import { monoStep, openSequence, openBand } from '../rollSeam';
import { pousseSi } from '../bandes';
import { stepPrecision } from '../libellesDeJet';
import { ligneDeContraction } from '../contraction';
import { bandeDeContraction, etapesDesEpreuves, ouvrirLesEpreuves, porteurDeContraction } from '../maladiesALaPorte';
import type { EpreuveATirer } from '../maladiesALaPorte';
import type { BuiltCascadeStep } from '../stepBrand';
import type { EntreeDuJournal } from '../../engine/journal';
import { finirLesCritiques } from './critique';
import { effacerLesTelegraphes } from './tour';
import { refermer } from '../stateFields';

/** `lanceur` est-il « à proximité d'une Influence corruptrice » (LDB 46 l.92 / page 182) ? Data-driven :
 *  soit le lieu est marqué corrompu (flag de scène/campagne `corruption`, posé par un Effet setFlag de
 *  l'éditeur — décision D1), soit la scène porte un décor à Degré d'Exposition (`expositionDesDecors`, LDB 19 l.40),
 *  soit un phénomène du lieu est une Influence malveillante (`influenceMalveillanteDuLieu`),
 *  soit un combattant présent rayonne la Corruption (Trait `corruption`, réutilise
 *  `worstCorruptionExposure`), soit un combattant présent PORTE une malepierre (« Se trouver à proximité
 *  d'une malepierre », `data/trappings.json`, reconnue par sa DONNÉE via `malepierreItemOf` — jamais par
 *  id), soit un combattant présent est exposé chaque jour par ce qu'il porte (`exposeChaqueJour`). ADE II 21 l.166, l.181.
 *  La malepierre ne compte pas pour qui la maîtrise (`maitriseLaMalepierre`). CRB 070 l.139
 *  Le Trait du lanceur ne compte pour lui que sous la « Règle du 8 » : LDB 46 l.92 ; VDM 10 l.159 ; CRB 070 l.129.
 *  Consommé par `suitesDuTest` et par la table relevée (`applyMiscast`). */
export function castNearCorruption(get: Get, lanceur: Combatant): boolean {
  const { flags, scene, battle, catalogue: cat } = get();
  if (flags['corruption'] || (scene && expositionDesDecors(scene, null, cat)) || influenceMalveillanteDuLieu(magieDuLieu(get(), lanceur), cat)) return true;
  const horsDeCause = !politiqueDIncantation('influenceCorruptrice', cat).lanceurCompris;
  if (battle && worstCorruptionExposure(battle.combatants, horsDeCause ? lanceur : null, cat)) return true;
  const combatants = battle ? battle.combatants : get().party;
  const horsDeCompte = maitriseLaMalepierre(lanceur, cat);
  return combatants.some((c) => (!horsDeCompte && !!malepierreItemOf(c)) || exposeChaqueJour(get, c));
}

/**
 * ENTRÉE DE RÈGLE d'un Test de Contraction (LDB 20) — DISCRIMINANT de bande, jamais un libellé :
 *  - `infection` : Infection Mineure d'après Blessure critique (LDB 20 l.86) ;
 *  - `contagion` : exposition à une créature/source infectée (LDB 20 l.25/l.51) ;
 *  - `chirurgie` : suites d'une opération (LDB 10 l.182, hors combat).
 * Deux entrées peuvent réclamer la MÊME maladie au MÊME personnage — d'où deux fenêtres, pas une.
 */
export type ContractionEntry = 'infection' | 'contagion' | 'chirurgie';

/** LDB 18 l.296 ; LDB 20 l.25, l.51, l.86 ; EDO 82 l.59-61 */
interface CombatEndDiseaseTest extends EpreuveDeMaladie { entry: ContractionEntry; disease: string; label: PlayerText; instant?: boolean; transmetteur?: DiseaseExposure['transmetteur'] }

/**
 * DÉCIDE et CONSOMME les Tests de fin de combat DUS pour le porteur `c` retenu par `ouvrirLaFinDeRencontre`
 * (LDB 18 l.296 ; LDB 20 l.25, l.51, l.86 ; LDB 19 ; #143 ; #6306) — SOURCE UNIQUE de
 * la décision : les marqueurs (`tookCriticalThisFight`/`woundDressed`/`diseaseExposure`/`corruptionExposure`) sont purgés ICI
 * (idempotent). Retourne la LISTE des Tests de Contraction de maladie dus + le NIVEAU d'exposition à la
 * Corruption (le plus fort du pire des créatures affrontées et de son marqueur) s'il la reçoit (`recoitLaCorruption`), ou `null`. PUR de RNG (aucun
 * jet) : le jet vit dans l'étape de cascade (manuel) OU dans la résolution inline (non-interactif).
 */
function decideCombatEndHeroTests(
  c: Combatant, worstCorruption: ExposureLevel | null, jour: number, cat: Catalogue,
): { diseases: CombatEndDiseaseTest[]; aTirer: EpreuveATirer[]; corruption: ExposureLevel | null; contenue?: Difficulty } {
  const dm = regle('maladie-mode', cat) as string;
  const diseases: CombatEndDiseaseTest[] = [];
  // Infection Mineure post-critique (LDB 20 l.86) : Résistance Très Facile (+60) — sauf blessure PANSÉE
  // (LDB 18 l.296). Règle « Utilisation des Maladies » : seul 'full' (RAW) applique l'Infection Mineure.
  if (c.tookCriticalThisFight && entreeOfferteDe('maladies', 'infection-mineure', cat)) {
    const dressed = c.woundDressed;
    if (!c.dead && !dressed && dm === 'full' && expositionDue(c, 'infection-mineure', jour, cat))
      diseases.push({ entry: 'infection', disease: 'infection-mineure', sujet: sujetDeContraction('infection-mineure', cat), difficulty: 'tresFacile', label: stepPrecision(refLabel('maladies', { id: 'infection-mineure' }, undefined, cat), tr('step.blessureCritique')) });
  }
  c.tookCriticalThisFight = false; // consommé (idempotent)
  c.woundDressed = false;
  // Exposition aux Maladies (LDB 20 l.25/51 ; LDB 85 l.187/225) — SOURCE UNIQUE `diseaseExposure` (Infecté/
  // Rongeur/Maladie/munition/Contagieux exposent via l'op `exposeDisease`). Épreuve = celle de la
  // maladie (`epreuveDeContraction`), décalée des crans de l'exposition (Contagieux,
  // EDO 82 l.59-61 : « 2 niveaux plus difficile » → shift −2 ; « incubation “Instantanée” » → `instant`).
  // 'off' : aucune contraction. Celles qui se testent à la fin du jour l'attendent (LRCC 65 l.59).
  const { dues, duJour } = trierLesExpositions(c.diseaseExposure, cat);
  const { tests, aTirer } = c.dead ? { tests: [], aTirer: [] } : contagionsDues(c, dues, jour, cat);
  diseases.push(...tests);
  c.diseaseExposure = duJour;
  const corruption = pireExposition([worstCorruption, c.corruptionExposure]);
  const contenue = corruption === worstCorruption ? undefined : c.corruptionContenue;
  c.corruptionExposure = c.corruptionContenue = undefined;
  return { diseases, aTirer, corruption: !c.dead && recoitLaCorruption(c, cat) ? corruption : null, ...(contenue ? { contenue } : {}) };
}

/** Les Tests de Contraction que doivent les `expositions` du `porteur` (op `exposeDisease`) le jour `jour` :
 *  l'épreuve de la maladie (`epreuveDeContraction`), sa Difficulté décalée des crans de l'exposition ; ou l'épreuve
 *  qu'elle tire d'abord (`aTirer`). LDB 20 l.25/51 ; EDO 82 l.59-61 ; CRB 039 l.29 ; Lustria 79 l.111-126 */
export function contagionsDues(porteur: PorteurDeMaladies, expositions: readonly DiseaseExposure[], jour: number, cat: Catalogue): { tests: CombatEndDiseaseTest[]; aTirer: EpreuveATirer[] } {
  const tests: CombatEndDiseaseTest[] = [];
  const aTirer: EpreuveATirer[] = [];
  if (regle('maladie-mode', cat) === 'off') return { tests, aTirer };
  for (const { disease, difficultyShift: crans = 0, instant, transmetteur } of expositions) {
    const def = diseaseDefs(cat)[disease];
    if (!def || !expositionDue(porteur, def.id, jour, cat)) continue;
    if (tireSonEpreuve(def.id, cat)) {
      aTirer.push({ maladieId: def.id, crans, ...(instant ? { instant: true } : {}) });
      continue;
    }
    const { sujet, difficulty } = epreuveDeContraction(def.id, porteur, cat);
    tests.push({
      entry: 'contagion',
      disease: def.id,
      sujet,
      difficulty: easeDifficulty(difficulty, crans),
      label: stepPrecision(tr('step.contagion'), refLabel('maladies', { id: def.id }, undefined, cat)),
      ...(instant ? { instant: true } : {}),
      ...(transmetteur ? { transmetteur } : {}),
    });
  }
  return { tests, aTirer };
}

/** HORS COMBAT, les expositions des porteurs `ids` (`porteurParId` : héros, réserve, bête qui suit le groupe ; op
 *  `exposeDisease`) se résolvent tout de suite : une bande de Tests de Contraction par maladie et épreuve, même
 *  applier que le bilan de combat ; les marqueurs sont consommés, sauf ceux que la fin du jour éprouve. LDB 20 l.25/51 ;
 *  Lustria 87 l.51 ; LRCC 65 l.59 */
export function ouvrirLesContagions(get: Get, set: SetFn, ids: readonly string[]): void {
  const { catalogue: cat } = get();
  const exposes = ids.flatMap((id) => {
    const h = porteurParId(get(), id);
    return h && trierLesExpositions(h.diseaseExposure, cat).dues.length ? [h] : [];
  });
  if (!exposes.length) return;
  const bandes = new Map<string, { test: CombatEndDiseaseTest; porteurs: Combatant[] }>();
  const epreuves: { id: string; aTirer: EpreuveATirer[] }[] = [];
  for (const h of exposes) {
    if (h.dead) continue;
    const { tests, aTirer } = contagionsDues(h, trierLesExpositions(h.diseaseExposure, cat).dues, dayIndex(get().gameTime), cat);
    epreuves.push({ id: h.id, aTirer });
    for (const d of tests) {
      const cle = `${d.disease}|${JSON.stringify(d.sujet)}|${d.difficulty}|${d.instant ? 'instant' : ''}|${JSON.stringify(d.transmetteur ?? null)}`;
      const bande = bandes.get(cle) ?? { test: d, porteurs: [] };
      bande.porteurs.push(h);
      bandes.set(cle, bande);
    }
  }
  for (const h of exposes) h.diseaseExposure = trierLesExpositions(h.diseaseExposure, cat).duJour;
  set((s) => ecrireActeur(s, exposes.map((h) => h.id), (h) => ({ ...h })));
  for (const { test, porteurs } of bandes.values()) {
    ouvrirLaBandeDeContraction(get, set, porteurs, test, test.label);
  }
  for (const { id, aTirer } of epreuves) ouvrirLesEpreuves(get, set, id, aTirer);
}

/** Pire Degré d'EXPOSITION à la Corruption que `combattants`, quel que soit leur camp, font subir à `c`, et le premier qui le porte ;
 *  `null` si aucun autre que lui n'est corrompu. LDB 85 l.87 ; LDB 19 l.27, l.41 */
function worstCorruptionExposure(combattants: readonly Combatant[], c: Pick<Combatant, 'id'> | null, cat: Catalogue): { niveau: ExposureLevel; auteurId: string } | null {
  const corrompus = combattants.filter((x) => x.id !== c?.id).map((x) => ({ auteurId: x.id, degres: degresDExposition(x, cat) }));
  const niveau = pireExposition(corrompus.flatMap((x) => x.degres));
  return niveau && { niveau, auteurId: garanti(corrompus.find((x) => x.degres.includes(niveau)), niveau, 'porteur du Degré').auteurId };
}

/**
 * ROUTE une bande par PILOTE : les rangées des porteurs pilotés à la main rejoignent la cascade
 * INFLUENÇABLE (`steps`), les autres (cadence auto, siège absent, hors d'action) forment une bande
 * RÉSOLUE D'OFFICE — jamais silencieuse : son applier applique et journalise. Une étape que la
 * fabrique a REFUSÉ de bander suit le chemin d'origine (elle ne peut pas se dissoudre dans une
 * scission de rangées). Couture COMMUNE aux deux familles que la fin de combat consomme : ses propres
 * jets de bilan et la file d'entretien différée.
 */
function routeBandByPilot(
  get: Get, set: SetFn, band: BuiltCascadeStep, steps: BuiltCascadeStep[], manual: (id: string) => boolean,
): void {
  if (!band.participants) {
    const c = band.actorId ? porteurParId(get(), band.actorId) : undefined;
    if (c && manual(c.id)) steps.push(band);
    else runCascadeImmediate(get, set, [band]);
    return;
  }
  const { kept, others } = splitBandRows(band, manual);
  if (kept) steps.push(kept);
  if (others) runCascadeImmediate(get, set, [others]); // conséquence appliquée + journalisée par l'applier
}

/** La fin de rencontre de la `battle` conclue : un geste différé encore en attente ne partira plus, ses télégraphes
 *  s'effacent (#3058), puis la fin de rencontre se décide sur ses combattants (`ouvrirLaFinDeRencontre`). */
export function ouvrirLaFinDeLaBataille(get: Get, set: SetFn, battle: BattleState, issues?: IssuesDesCamps): void {
  for (const c of battle.combatants) effacerLesTelegraphes(get, set, c.id);
  ouvrirLaFinDeRencontre(get, set, battle.combatants, issues);
}

/**
 * DÉCISION de fin de RENCONTRE (LDB 18/19/20) sur ses `combattants` — la bataille, ou la série d'attaques subies
 * (`fermerLaSerieSubie`) : elle PRÉCÈDE le report (`sortieDeRencontre`), qui perd les marqueurs de rencontre.
 *
 * « Une situation = une fenêtre » (#1117 L4) : les Tests dus sont bâtis pour TOUS les porteurs vivants
 * (`followsCharacterRules`, ou bête possédée : `possessionEnJeu`, #143, #6306), puis
 * REGROUPÉS par ENTRÉE DE RÈGLE (`combatEndBands`) — une bande par (Infection post-critique | Contagion
 * d'une maladie), une bande par Degré pour l'Exposition à la Corruption (le pire des créatures affrontées,
 * ou celui du décor côtoyé s'il est plus fort). Chaque bande est ensuite SCINDÉE par pilote (`routeBandByPilot`) : rangées
 * pilotées à la main dans la cascade influençable (Chance/Résilience offertes, conséquence à la
 * validation), les autres résolues d'office.
 *
 * Les marqueurs sont consommés ici. La bataille donne ses issues `issues` à la séquence ouverte (`combatEndBoundary`).
 */
export function ouvrirLaFinDeRencontre(get: Get, set: SetFn, combattants: readonly Combatant[], issues?: IssuesDesCamps): void {

  const steps: BuiltCascadeStep[] = [];
  const monos: BuiltCascadeStep[] = [];
  const inlineLines: EntreeDuJournal[] = [];
  // Amputations DIFFÉRÉES à la fin de la rencontre (LDB 18 l.171 : « Une fois la rencontre terminée… ») :
  // le nœud ARMÉ au critique (`Combatant.amputationsDues`, enjeu posé) part par la PORTE canonique — porteur
  // SURFACÉ : étape influençable APPENDÉE à la cascade 'combat' de fin de combat (`startCascade` OU-e la
  // borne quand `openSequence` suit), en bataille comme à la fermeture d'une série (`fermerLaSerieSubie`, la série
  // encore posée) ; sinon voie inline de la porte, dont le journal est drainé ici.
  for (const c of combattants) {
    if (c.dead) continue;
    for (const { critiqueId, regenerable, location, label, flow } of prendreAmputationsDifferees(c)) {
      const avant = comptePorteursDeSuite(get());
      routeTriggeredTest(get, set, c, c, flow, {
        idNeuf: get().forgerUnId, auteurId: null, label, regenerable,
        ...(critiqueId ? { critiqueId, location, origineDuCoup: 'critique' } : {}),
      });
      if (critiqueId) finirLesCritiques(get, set, c, {
        enAttente: comptePorteursDeSuite(get()) > avant,
        fins: [{ verbe: 'cloreLeCritique', cibleId: c.id, critiqueId, auteurId: null, location, label, pertes: [] }],
      }, inlineLines);
    }
  }
  inlineLines.push(...drainPendingLog(get, set).map((e) => e.entree));
  const exposes = new Map<string, { c: Combatant; niveau: NonNullable<ReturnType<typeof decideCombatEndHeroTests>['corruption']>; contenue?: Difficulty; auteurId?: string }>();
  for (const c of combattants) {
    if (c.dead || !(followsCharacterRules(c) || possessionEnJeu(get(), c.id)?.nature === 'bete')) continue; // LDB 18 l.5 ; LDB 20 l.14, l.25, l.200 ; #143 ; #6306
    const affrontee = worstCorruptionExposure(combattants, c, catalogueDu(get()));
    const decided = decideCombatEndHeroTests(c, affrontee?.niveau ?? null, dayIndex(get().gameTime), get().catalogue);
    for (const d of decided.diseases) {
      // L'id porte l'ENTRÉE DE RÈGLE en plus de la maladie : l'Infection post-critique et la Contagion
      // peuvent viser la MÊME maladie chez le MÊME personnage (LDB 20 l.86 vs l.25/l.51) — deux étapes de
      // même id étaient injoignables (la surface de rangée keye par id nu).
      const step = monoStep({
        id: `maladieDeFinDeCombat-${c.id}-${d.entry}-${d.disease}`, kind: 'maladieDeFinDeCombat', actor: c, icon: 'medical/infection',
        difficulty: d.difficulty,
        ligne: { ...ligneDeContraction(c, d.disease, meteoDuLieu(get()).subi, get().catalogue, d.sujet, d.transmetteur), ciel: undefined, combat: { kind: 'test' } },
        label: d.label, meta: { entry: d.entry, disease: d.disease, ...(d.instant ? { instant: true } : {}), ...(d.transmetteur ? { transmetteur: d.transmetteur } : {}) },
        stake: combatStakeRef('combat-fin-maladie', { entryId: d.disease }, get().catalogue),
        menace: 'maladie', // Test de Contraction = « résister à la Maladie » (Résistance (Menace), LDB 10)
      }, get().catalogue);
      pousseSi(monos, step);
    }
    steps.push(...etapesDesEpreuves(c.id, decided.aTirer, steps.length, get().catalogue));
    if (decided.corruption) exposes.set(c.id, { c, niveau: decided.corruption, contenue: decided.contenue, ...(affrontee?.niveau === decided.corruption ? { auteurId: affrontee.auteurId } : {}) });
  }
  // ADE3 70 l.45
  for (const { c, niveau, contenue, auteurId } of [...exposes.values()]) for (const lie of liesParLaCorruption(get(), c)) if (!exposes.has(lie.id)) exposes.set(lie.id, { c: lie, niveau, contenue, ...(auteurId === undefined || auteurId === lie.id ? {} : { auteurId }) });
  for (const { c, niveau, contenue, auteurId } of exposes.values()) {
    pousseSi(monos, etapeDExposition(c, { niveau, auteurId }, 'physique', contenue, undefined, get().catalogue));
  }
  // Rangée qui rejoint la cascade influençable : porteur SURFACÉ (#1262 — le héros d'un autre siège en
  // est, c'est SON joueur qui roule) et pas hors d'action, sinon par sa fuite. `isOutOfAction` est le critère MÉTIER du
  // site : ici il fait tomber le Test dans la voie RÉSOLUE D'OFFICE (il est jeté), là où la fin de Round
  // le SAUTE tout court (`openRoundEndCascade`) — divergence MESURÉE (#1265).
  const manual = (id: string) => { const c = actorIn(get(), id); return !!c && surfaceOf(get, c.id) && (partiDebout(c) || !isOutOfAction(c, get().catalogue)); };
  // Le dé d'entretien appartient aussi au héros du groupe resté hors de la file (#253, CRB 038 l.13), celui d'une
  // Exposition partagée au lié qui n'est pas de la rencontre (ADE3 70 l.45).
  const pilote = (id: string) => {
    const c = porteurParId(get(), id);
    return !!c && surfaceOf(get, id) && (partiDebout(c) || !isOutOfAction(c, get().catalogue));
  };
  if (inlineLines.length) get().ecrireAuJournal(inlineLines);
  for (const band of combatEndBands(monos)) routeBandByPilot(get, set, band, steps, pilote);
  // Tests d'entretien du FRANCHISSEMENT DE JOUR mis en file pendant le combat (#253) : consommés ICI, à la
  // MÊME cadence-awareness que les jets de fin de combat — la file porte des BANDES (#1117 L3), scindées
  // par le MÊME routage. 3ᵉ des TROIS bâtisseurs à passer par la fabrique — une file écrite par un build
  // antérieur y redevient bande au lieu de s'appliquer en MONO.
  // La file est VIDÉE (jamais rejouée) ; `lastUpkeepDay` garde l'anti-double-résolution.
  const queued = get().deferredUpkeepQueue;
  if (queued.length) {
    // Jusqu'au dernier jet d'office, la file retient les PNJ hébergés pour plusieurs Tests (#5350).
    const pilotage = momentDeLaRecuperation(get().catalogue) === 'finDuJour' ? pilote : manual;
    for (const st of nightBands(queued)) routeBandByPilot(get, set, st, steps, pilotage);
    set(refermer('deferredUpkeepQueue'));
  }
  // TOUTE la séquence est MINTÉE : les jets bâtis ici (`monoStep`, `combatEndBands`/`splitBandRows` →
  // `bandStep`) comme ceux venus de la file, qui est elle-même typée à la marque (#1262 V2) — la dernière
  // ouverture de combat par littéral passe donc par la porte.
  if (steps.length) openSequence(get, set, { title: tr('step.consequencesDuCombat'), icon: 'etat/hemorragique', purpose: 'combat', steps, ...(issues ? { borne: { combatEndBoundary: issues } } : {}) });
  if (queued.length) libererLesPnjsHeberges(get, set);
}

/** Ouvre HORS COMBAT une bande de Tests de Contraction de `disease` pour `porteurs` (applier `maladieDeFinDeCombat`). */
export function ouvrirLaBandeDeContraction(
  get: Get, set: SetFn, porteurs: readonly Combatant[], test: Pick<CombatEndDiseaseTest, 'entry' | 'disease' | 'sujet' | 'difficulty' | 'instant' | 'transmetteur'>, title: PlayerText,
): void {
  const { entry, disease, sujet, difficulty, instant, transmetteur } = test;
  const { catalogue: cat } = get();
  const bande = bandeDeContraction(`infection-${porteurs.map((p) => p.id).join('-')}-${entry}-${disease}`, 'maladieDeFinDeCombat', dataLabel(title),
    { entry, disease, difficulty, instant, transmetteur }, porteurs.map((p) => porteurDeContraction(p, disease, cielSubiPar(get(), p.id), sujet, cat, transmetteur)), cat);
  openBand(get, set, { ...bande, title, purpose: 'test' });
}

/** La pause de début de Round d'un combat fini, dont une visée de Tir rapide reste armée. LDB 11 l.97-103 */
export const sansDebutDeRound = () => refermer('pendingRoundStart', 'preemptAiming');
