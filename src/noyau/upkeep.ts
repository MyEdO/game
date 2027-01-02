/**
 * Entretien QUOTIDIEN du groupe (#T2/#T3) — source unique, anti-double-comptage.
 *
 * « Tout est horodaté » : `runDailyUpkeep` traite les FRANCHISSEMENTS DE JOUR entre `lastUpkeepDay` et le jour
 * courant, et les aubes de la réserve et des bêtes hors du groupe depuis `derniereAubeDeLaReserve`. Ses appelants : le pas
 * d'horloge (`preparerLEntretienQuotidien`, `horloge.ts`), la nuit (`buildNightCascade`) et le sommeil d'office
 * (`sleepParty`, `restFlow.ts`) ; le voyage DIFFÈRE l'entretien à la cascade de nuit (plus bas).
 *
 * Par journée écoulée et par héros (#T3 — cascade RAW) :
 *  1. repas sur le garde-manger du jour, le Talent d'un des siens (`nourrisDuJour`), la cale du navire à bord en mer, le sac (LDB 66 l.20) sinon, ou faim
 *     (LDB 18 l.335-341) — cf. `engine/provisions` ;
 *  2. cycle du minuit des MALADIES, puis leur vie jusqu'au minuit suivant (LDB 20 : temps CALENDAIRE, repos ou pas) —
 *     `dailyDiseaseUpkeep` ; jusqu'à ce minuit, elles ont vécu au pas de l'horloge (`vivreLesMaladiesDuPas`) (+ soins d'un soignant du groupe ou d'un veilleur de la scène où le groupe se tient
 *     depuis le début de la journée soldée, `enSceneDepuis`, `veilleursDeLaScene`, LDB 09 l.265) ;
 *  3. CONVALESCENCE des Blessures critiques (LDB 18 l.220 : « un nombre de jours égal à 30 – votre Bonus d'Endurance »,
 *     calendaire) — `tickTraumaRecovery`.
 *  4. effets du RÉVEIL authorés en DONNÉE (`onWake`, le jour d'une nuit jouée) — `fireWakeTriggers`
 *     (noyau/clockHooks), sans code par KIND de porteur.
 *  5. TRAIN DE VIE : jours comptés et semaines jugées — `jugerLesTrainsDeVie` (noyau/trainDeVie), LDB 08 l.93-101.
 *  6. GAGES : chaque semaine franchie, la solde des membres à gages — `reglerLesGages` (noyau/gages), LDB 75 l.5.
 *  7. EXPLOITATIONS : ce que les biens des héros rapportent et coûtent, noté — `noterLesExploitations` (noyau/exploitations),
 *     Salzenmund 65 l.74-95.
 * Par journée et par bête ou serviteur possédé (`betesEntretenues`), à sa place (`placesDesBetes`) : pour la bête, pitance, écurie
 * (celle d'une Entreprise, `ecuriesDEntreprise`, puis celle du lieu ou de l'auberge), soins ou négligence ; plaies, maladies, récupération.
 * AA 66 l.7-9, AA 70 l.29 ; LDB 66 l.14 ; LDB 20 l.10-14 ; LSS 41 l.45
 * (Corruption : AUCUN déclencheur temporel dans LDB 19 — rien à câbler, vérifié à la source ; les
 * mutations à cadence quotidienne des suppléments passent par leurs effets `onHorloge`, que joue l'avance de l'horloge.)
 *
 * `purgeClockEffects` (appelé à CHAQUE passage, même sans franchissement de jour) dissipe les effets
 * à durée d'HORLOGE arrivés à échéance : contrecoups d'incantation `castPenalties.untilTime`
 * (LDB 46/40 — « Pensez à vos actes » une semaine, Drain de puissance N minutes…). Sa cadence n'est
 * PAS l'entretien mais la COUTURE du temps (`purgeSurAvanceDHorloge` ← `avancerLHorloge`) :
 * le voyage terrestre et la journée de mer avancent l'horloge et DIFFÈRENT l'entretien à la cascade
 * de nuit.
 */
import {
  type Entretien,
  type OptionsDeLEntretien,
  absent,
  bornesDeLEntretien,
  faitsDeLEntretien,
  nourriParSonTravail,
  vecuDe,
  vecuParLaCompagnie,
} from './entretien/faits';
import { MINUTES_PER_DAY, aubeApresNuits, dayIndex } from '../engine/clock';
import type { Combatant } from '../engine/types';
import { lieuALaBorne } from './lieuDeLaReserve';
import { dater, debiterLesCarnets, paieLaNote, persister } from './entretien/carnets';
import { contagionsDesCouchages } from './ouvertureDuRepos';
import { type LigneDEntretien, ecrireLesLignes, lignesDEntretien } from './entretien/lignes';
import { nuitDuDormeur } from '../engine/rest';
import { differe } from './entretien/tests';
import { betesALEntretien, ecrireActeur, estMembreHorsGroupe, inBattleId, possessionEnJeu, possessionsDesBetesTouchees } from './monde/combatants';
import { betesALaBorne, idsDesBetesDuGroupe, journeeDesBetes, tenirLesEcuries } from './entretien/betes';
import { fireWakeTriggers } from './clockHooks';
import { auGite, campe, etapeResumeePour } from './entretien/journee';
import { aLInterieur } from './sortiesDeLaScene';
import { openSequence } from './rollSeam';
import { t } from '../i18n';
import { nightBands } from './nightBands';
import { regle } from '../data/schemas/catalogue/catalogue';
import { applyOps } from '../engine/ops';
import { rationsDeCale } from '../engine/provisions';
import { faitsDesVivres, navireVise } from './navireOps';
import type { fichesGardees } from './monde/sceneNpc';
import type { Applique } from '../engine/faits';
import { toBrass } from '../engine/money';
import { garderSousLeursScenes, purgeClockEffects, reprendreLesDissipations } from './entretien/horloge';
import { reposerLesBlesses } from './shipCrew';
import { tickCampaignVesselWeek } from './conseilDeBord';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { reglerLesGages } from './gages';
import { suivreLesAffiches } from './recrutement';
import { noterLesExploitations } from './exploitations';
import { payerLeTravail } from './travailDesCompagnies';
import { jugerLesTrainsDeVie } from './trainDeVie';
import { attablerLeJour, jourFranchi, journeeDesAbsents, journeeDesEngages, journeeDesReservistes, journeesDesGardes } from './entretien/jours';
import { harmoniserLesBetes } from './dressage';
import type { Get, Set } from './flowTypes';
import { soignerLesCompagnies } from './medicFlow';
import { compteOuvert, compterLaDepense, trainDeVieCompte } from '../engine/trainDeVie';
import { eprouverLaRegion } from './maladiesDeRegion';
import { EVT, bus } from './bus';
import { compagnieParId } from './compagnies';
import { etapesDuCampDe } from './nuitAuCamp';
import { estEnMer } from './worldMap';
import { seLaverAuRepos } from './toiletteDuRepos';
import { toitDuCouchage } from './restFlow';

/** Couche `h` pour la nuit qui finit à l'aube du jour `d` : il se lave (`seLaverAuRepos`), `sousToit` ou non, puis dort (`nuitDuDormeur`). LDB 46 l.68 ; LDB 18 l.294 */
const coucher = (ent: Entretien, h: Combatant, d: number, sousToit: boolean): void => {
  ent.lines.push(...lignesDEntretien([
    ...seLaverAuRepos(ent.get(), h, sousToit),
    ...nuitDuDormeur(h, differe(ent.get, ent.set, h, d, ent.opts.onDeferTest, ent.cat), { jour: d - 1 }, ent.cat),
  ], h.id));
};
/** Ce que la nuit qui finit à l'aube du jour `d` fait à chaque dormeur, et le camp de chaque compagnie. LDB 18 l.294 */
const passerLAube = (ent: Entretien, d: number): void => {
  const aube = d * MINUTES_PER_DAY + ent.minuteDAube;
  const dormeurs: Combatant[] = [];
  /** Si chaque membre de la réserve couché dort sous un toit, que partage sa bête. LDB 20 l.200 */
  const toits = new Map<string, boolean>();
  for (const entree of ent.servicesDeLaReserve) {
    const { heros } = entree.membre;
    const borne = lieuALaBorne(entree.membre, aube);
    if (absent(ent, heros) || d <= vecuDe(ent, heros.id).aube) continue;
    // LDB 18 l.294 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.15
    const service = borne ? entree.services.get(borne) : undefined;
    if (borne && (!service?.couchage || aubeApresNuits(borne.depuis, 1, ent.cat) > aube)) continue;
    const prise = service?.couchage ? { lodging: service.couchage, food: 'rien' } as const : null;
    const lieu = borne && prise && !paieLaNote(ent, entree, borne, prise, aube) ? null : borne;
    if (!lieu && !ent.idsAuMonde.has(heros.id)) continue;
    if (lieu && prise) for (const c of contagionsDesCouchages(service!.nuit, prise, heros, d - 1, ent.cat)) ent.contagion(c);
    const sousToit = lieu && prise ? toitDuCouchage(prise.lodging) !== 'campement' : auGite(heros, d);
    toits.set(heros.id, sousToit);
    coucher(ent, heros, d, sousToit);
    dormeurs.push(heros);
  }
  if (ent.groupeDort && d > ent.nuitDuGroupe) {
    if (ent.party.some((membre) => inBattleId(ent.bataille, membre.id))) ent.nuitsManquees++;
    else {
      const sousToit = (id: string | undefined): boolean => aLInterieur(ent.get()) || ent.party.some((h) => h.id === id && auGite(h, d));
      for (const h of ent.party) {
        if (absent(ent, h)) continue;
        coucher(ent, h, d, sousToit(h.id));
        dormeurs.push(h);
      }
      for (const b of betesALEntretien(ent.get())) if (!absent(ent, b)) coucher(ent, b, d, sousToit(possessionEnJeu(ent.get(), b.id)?.ownerId));
      ent.derniereNuitDuGroupe = d;
    }
  }
  // LDB 18 l.294 ; #7726
  const duGroupe = idsDesBetesDuGroupe(ent);
  for (const { heros, lieu, compagnie, heberge, possession: p } of betesALaBorne(ent, aube)) {
    if (d <= vecuParLaCompagnie(ent, compagnie).aube || duGroupe.has(heros.id) || inBattleId(ent.bataille, heros.id) || !(lieu ? aubeApresNuits(lieu.depuis, 1, ent.cat) <= aube : ent.compagniesAuMonde.has(compagnie))) continue;
    coucher(ent, heros, d, (p.location.kind === 'au-lieu' ? undefined : toits.get(p.ownerId)) ?? heberge);
  }
  ent.set({ possessions: possessionsDesBetesTouchees(ent.get()) });
  ent.lines.push(...fireWakeTriggers(ent.get, ent.set, dormeurs, aube));
  camper(ent, d, aube);
};
/** Les Tests du camp de chaque compagnie au monde ; une compagnie en mer (`estEnMer`) dort à bord, et le groupe à l'intérieur d'un établissement (`aLInterieur`) ne campe pas. LDB 09 l.552 ; MDG 15 l.9 ; Lustria 83 l.17 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.17 */
const camper = (ent: Entretien, d: number, aube: number): void => {
  for (const compagnie of ent.compagniesAuMonde) {
    if (estEnMer(ent.get(), compagnie, ent.cat)) continue;
    const campeurs = ent.servicesDeLaReserve.flatMap(({ membre }) =>
      (ent.compagnieParHeros.get(membre.heros.id) === compagnie && d > vecuDe(ent, membre.heros.id).aube && campe(ent.get(), membre, aube) && !etapeResumeePour(ent.get(), membre.heros.id) ? [membre.heros] : []));
    if (compagnie === ent.etat.compagnieDuGroupe) {
      if (ent.derniereNuitDuGroupe === d && d > ent.nuitDuGroupe && !aLInterieur(ent.get())) campeurs.unshift(...ent.party.filter((h) => !absent(ent, h) && !auGite(h, d)));
      if (campeurs.length) ent.opts.onCamp(campeurs, d);
    } else if (campeurs.length) {
      openSequence(ent.get, ent.set, { title: t('step.campement'), icon: 'repos/campement', purpose: 'upkeep',
        steps: nightBands(etapesDuCampDe(ent.get, compagnie, campeurs, d)) });
    }
  }
};
/** La privation de sommeil des nuits manquées du groupe. LDB 16 l.92 */
const priverDeSommeil = (ent: Entretien): void => {
  const privation = 'voyage-privation-de-sommeil';
  if (regle(privation, ent.cat) === true) {
    const missed = ent.groupeDort ? ent.nuitsManquees : Math.max(0, ent.today - Math.max(ent.last, ent.get().lastNightDay));
    if (missed > 0) {
      for (const membre of ent.party) {
        const h = ent.quotidien ? inBattleId(ent.bataille, membre.id) ?? membre : membre;
        if (absent(ent, h)) continue;
        const applique = applyOps(h, [{ op: 'condition', id: { id: 'extenue' }, value: missed }], {
          idNeuf: ent.get().forgerUnId, auteurId: null, catalogue: ent.cat, source: { kind: 'regleOptionnelle', id: privation },
        });
        ent.lines.push(...lignesDEntretien(applique, h.id));
      }
    }
  }
};
/** Range la cale que les repas ont entamée. */
const rangerLaCale = (ent: Entretien): void => {
  const vessel = ent.get().vessel;
  if (ent.cale && ent.provisions && vessel && rationsDeCale(ent.provisions) > rationsDeCale(ent.cale.lots)) {
    ent.set({ vessel: { ...vessel, provisions: ent.cale.lots } });
    const coque = navireVise(ent.get())?.coque;
    if (coque) ent.lines.unshift(...faitsDesVivres(coque, ent.provisions, ent.cale.lots, { libelle: t('upkeep.sourceRepasALaCale') }, ent.cat).map((entree) => ({ entree })));
  }
};
/** Ce qui suit l'entretien d'un jour franchi : blessés au repos, équipage payé, gages, affiches, exploitations, travail. #216, #1652 */
const suitesDeLEntretien = (ent: Entretien, gardees: ReturnType<typeof fichesGardees>, reposDesGardes: Applique): void => {
  for (const [id, part] of Object.entries(ent.opts.nuitPayee ?? {})) dater(ent, id, ent.today, toBrass(part));
  garderSousLeursScenes(ent.get, ent.set, gardees);
  if (reposDesGardes.length) ent.get().ecrireAuJournal(reposDesGardes);
  ent.lines.push(...lignesDEntretien(reposerLesBlesses(ent.get, ent.set, ent.today - ent.last)));
  ent.lines.push(...lignesDEntretien(tickCampaignVesselWeek(ent.get, ent.set, ent.today, (de) => ent.opts.onDeferTest({ ...de, heroId: WORLD_STEP_OWNER, day: ent.today }))));
  ent.lines.push(...reglerLesGages(ent.get, ent.set, ent.today).map(({ entree, compagnie }) => ({ entree, actorId: compagnie })));
  suivreLesAffiches(ent.get, ent.set, ent.today);
  noterLesExploitations(ent.get, ent.set, ent.last, ent.today);
  payerLeTravail(ent.get, ent.set);
};
/** Les trains de vie de ceux que l'entretien suit, engagés et réserve de chaque bande d'un joueur, avec leurs dépenses datées.
 *  LDB 58 l.36 ; LDB 08 l.112 ; MyEdO/game#7182 */
const tenirLesTrainsDeVie = (ent: Entretien): void => {
  ent.lines.push(...jugerLesTrainsDeVie(ent.get, ent.set, ent.bandes.flatMap(({ compagnie, membres }) => {
    const dernierJour = Math.min(Math.max(ent.last, vecuParLaCompagnie(ent, compagnie).jour), ent.today);
    const offert = compagnie === ent.etat.compagnieDuGroupe && ent.opts.fedDaily === 'offert';
    const engages = new Set(membres.map(({ id }) => id));
    const reserve = ent.reserve.flatMap(({ heros: { id } }) => (ent.compagnieParHeros.get(id) === compagnie && !engages.has(id) ? [id] : []));
    return [...engages, ...reserve].map((id) => ({
      id, dernierJour, nourri: (jour: number) => (offert && engages.has(id)) || nourriParSonTravail(ent, id, jour * MINUTES_PER_DAY),
    }));
  }), ent.today, ent.depensesDatees));
};
/** Le jour `d` franchi : tables, journées de chacun, bêtes, et le réveil d'une nuit déjà dormie. */
const vivreLeJour = (ent: Entretien, d: number): void => {
  const jour = jourFranchi(ent, d);
  const tables = attablerLeJour(ent, jour);
  journeeDesEngages(ent, jour, tables);
  journeeDesReservistes(ent, jour, tables);
  journeeDesAbsents(ent, jour);
  journeeDesBetes(ent, jour);
  ent.lines.push(...harmoniserLesBetes(ent.get, ent.set));
  if (!ent.quotidien && d === ent.etat.lastNightDay && jour.bandesDuJour[0]?.compagnie === ent.etat.compagnieDuGroupe) ent.lines.push(...fireWakeTriggers(ent.get, ent.set, ent.party));
};

/** Traite les journées écoulées depuis le dernier entretien (rations/faim, maladies, convalescence)
 *  + nuits de la réserve et purge des effets d'horloge. Appelé par le pas
 *  d'horloge (`preparerLEntretienQuotidien`), la nuit (`buildNightCascade`) et le sommeil d'office (`sleepParty`).
 *  Le temps passe pour le groupe engagé ET pour les réservistes suivis (`reserveSoumiseALEntretien`), chaque membre
 *  au logement où il se tient (`serviceDuLieu`) : repas, veille, nuit (MyEdO/game#5302), la note de chaque repas et de chaque
 *  nuit payée de sa bourse, sinon il quitte l'établissement (`sejourClos`, MyEdO/game#5906), hors des jours d'une semaine
 *  où il travaille (`Compagnie.travail`), puis les Revenus des semaines travaillées (`payerLeTravail`) ; un membre non logé d'une
 *  compagnie au monde (`compagnieAuMonde`) dort où elle se tient (MyEdO/game#5585), le groupe engagé compris sous un tour
 *  de campagne, hors combat, sa dernière aube dormie posée en `lastNightDay` (MyEdO/game#7163) ; il y campe, les Tests du camp après sa nuit (`etapesDuCampDe`,
 *  MyEdO/game#5803, MyEdO/game#6112) : joués d'office dans l'itération de l'aube pour une autre compagnie que celle du groupe, remis à `onCamp` pour
 *  la sienne (MyEdO/game#5859). Les Tests vont à `onDeferTest`, les
 *  Contractions des couchages pris à `onContagion` ; ceux d'un membre hors du groupe s'ouvrent à leur instant (`differe`, `contracte`).
 *  Une bête ou un serviteur du groupe (`betesALEntretien`) dort avec lui ; tout autre que l'entretien suit, à l'aube (LDB 18 l.294, MyEdO/game#7726).
 *  RENVOIE les lignes du bilan : chaque appelant les AFFICHE (révélation témoin / bilan de nuit /
 *  recap de voyage) — le journal seul ne suffit pas (personne ne le lit). Celles d'un membre hors du groupe
 *  (`estMembreHorsGroupe`) ne vont qu'au journal, comme ses Tests se jouent d'office (`jetSurfaced`) ; celles d'un repas
 *  (`repas`) n'ouvrent aucune révélation au pas d'horloge. Une compagnie n'y revit ni le jour ni l'aube qu'elle a vécus chez
 *  son joueur (`Compagnie.vecu`, MyEdO/game#5325). */
export function runDailyUpkeep(get: Get, set: Set, opts: OptionsDeLEntretien): LigneDEntretien[] {
  // Dissipations d'effets d'horloge : au FRANCHISSEMENT de jour, elles font partie du rapport
  // visible (hors franchissement — rythme combat — le journal et les icônes d'État suffisent).
  // Celles déjà dissipées par la COUTURE du temps depuis le dernier entretien (voyage terrestre,
  // journée de mer : ces chemins avancent l'horloge sans entretien) y sont REPRISES, sans quoi elles
  // ne vivraient que dans le journal.
  const purged = [...reprendreLesDissipations(get, set), ...purgeClockEffects(get, set)];
  if (dayIndex(get().gameTime) > get().lastUpkeepDay) soignerLesCompagnies(get, set);
  const etat = get();
  const bornes = bornesDeLEntretien(etat, opts);
  const { last, derniereAube, today, jourDeLaDerniereAube, entretienDu, nuitSansMinuit } = bornes;
  // LDB 58 l.36 ; MyEdO/game#7129
  const { nuitPayee } = opts;
  if (!entretienDu && nuitPayee) {
    set((s) => ecrireActeur(s, Object.keys(nuitPayee), (h) => (h.dead || !trainDeVieCompte(h, etat.catalogue) ? h
      : { ...h, trainDeVie: compterLaDepense(compteOuvert(h, last, etat.catalogue), toBrass(nuitPayee[h.id]!)) })));
  }
  if (!entretienDu && !nuitSansMinuit && jourDeLaDerniereAube <= derniereAube) return [];
  const ent = faitsDeLEntretien(get, set, opts, etat, bornes);
  const { lines } = ent;
  for (let d = Math.min(last, derniereAube) + 1; d <= today; d++) {
    if (d > last) vivreLeJour(ent, d);
    if (d > derniereAube && d <= jourDeLaDerniereAube) passerLAube(ent, d);
  }
  if (nuitSansMinuit) tenirLesEcuries(ent);
  priverDeSommeil(ent);
  rangerLaCale(ent);
  const { gardees, detenus, reposDesGardes } = journeesDesGardes(ent);
  persister(ent, detenus);
  debiterLesCarnets(ent);
  if (entretienDu) suitesDeLEntretien(ent, gardees, reposDesGardes);
  tenirLesTrainsDeVie(ent);
  ecrireLesLignes(get, lines);
  // Ce qu'une aube déjà passée a posé peut être échu à l'heure courante.
  lines.push(...purgeClockEffects(get, set));
  if (entretienDu) for (const id of ent.compagniesAuMonde) eprouverLaRegion(get, set, id);
  if (lines.length) bus.emit(EVT.SCENE_DIRTY);
  // les dissipations du jour font partie du bilan affiché ; MyEdO/game#5585
  return [...(entretienDu ? [...purged, ...reprendreLesDissipations(get, set)] : []), ...lines].filter(({ actorId }) => actorId === undefined
    || !(compagnieParId(etat, actorId) ? actorId !== etat.compagnieDuGroupe : estMembreHorsGroupe(etat, actorId)));
}
