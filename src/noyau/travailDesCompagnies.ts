/**
 * LE TRAVAIL DES COMPAGNIES (MyEdO/game#5906, MyEdO/game#6083, MyEdO/game#7147), au tour de campagne : une compagnie, celle
 * du groupe comme une compagnie pilotée, se met au travail par l'ordre `travailler` (`seMettreAuTravail`,
 * `Compagnie.travail`), dans une agglomération seulement. Chaque semaine complète au travail, chaque membre vivant qui y
 * travaille depuis son début fait ses Revenus dans le budget d'Activités de sa période (`payerLeTravail`,
 * `budgetDActivites`), nets de sa subsistance : l'entretien ne lui débite ni la nuit ni la pitance d'une semaine où il
 * travaille (`runDailyUpkeep`). Elle reste au travail tant qu'une semaine complète lui est due ou qu'aucune ne lui a été
 * payée (`retenueAuTravail`). Sa paie vaut Revenus pris : au terme de sa période, à son départ, à tout autre ordre et à une
 * rencontre, elle clôt l'entre-deux de ses membres par le devis de l'interlude (`cloreLaPeriode`, `quitterLeTravail`).
 * LDB 23 l.5, l.15 ; CRB 044 l.25 ; CRB 047 l.91-93 ; CRB 048 l.5, l.19, l.35, l.53, l.143-153 ; Lustria 83 l.100 ;
 * MyEdO/game#7009
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { Combatant } from '../engine/types';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { Cloture } from './pendings';
import { compagnieParId, effectifDeLaCompagnie, avecLaCompagnie, membreParId, placeDuHeros } from './compagnies';
import { lieuDuGroupe, type MapPlace } from './worldMap';
import { estUneAgglomeration } from '../engine/croissances';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { couvreSaNote, logementDuLieu, logerLaCompagnieASonLieu, noteDuJour } from './lieuDeLaReserve';
import { creditBourse } from './bourseFlow';
import { devisDeCloture, gainDesRevenus, testDeGain } from './verdictsDInterlude';
import { appliquerLeDevis, budgetDActivites, jouerLesSuitesDeCloture, regagnerUnStandingAuxRevenus, RYTHME_DES_ACTIVITES } from './interludeFlow';
import { ecrireActeur } from './monde/combatants';
import { bourseInstanceOf, bourseOf } from '../engine/bourse';
import { composeRollLabel, idDansLaSequence, monoStep, openSequence } from './rollSeam';
import { cloturer, confierLaSuite, MAIN_RENDUE } from './combatEffects';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { battleRng } from './battleRng';
import { activityById, matchOutcomes } from '../engine/activities';
import { sourceDeGain, sourceDuHeros } from './entreprises';
import { semaineCourante } from '../engine/gages';
import { fromBrass, toBrass } from '../engine/money';
import { entreeDeFait, faitDArgent } from '../engine/faits';
import { garanti } from '../lib/garanti';

const REVENUS_DU_TRAVAIL = 'revenusDuTravail';

/** Chaque membre vivant de la compagnie `id` de `s` couvre-t-il de sa bourse un jour de sa note au logement `ref`
 *  (`noteDuJour`, `couvreSaNote`) ? PUR. LDB 08 l.107 ; MyEdO/game#6083 ; MyEdO/game#7129 */
function noteCouverte(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, ref: RefDeLieu): boolean {
  return effectifDeLaCompagnie(s, id).filter((h) => !h.dead).every((h) => couvreSaNote(s, h, fromBrass(noteDuJour(h, ref, s))));
}

/** La compagnie `id` de `s` sera-t-elle nourrie au lieu `lieu` : il la loge (`logementDuLieu`), et soit il a une Taille
 *  (`estUneAgglomeration`), où elle paie ou travaille, soit chaque membre couvre sa note (`noteCouverte`). PUR.
 *  LDB 08 l.107 ; MyEdO/game#6083, MyEdO/game#6112 */
export function nourrieAuLieu(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, lieu: MapPlace): boolean {
  const ref = logementDuLieu(s, lieu, id);
  return ref !== undefined && (estUneAgglomeration(lieu) || noteCouverte(s, id, ref));
}

/** La compagnie `id` de `s`, posée dans une agglomération (`estUneAgglomeration`), est-elle sans le sou : un membre vivant
 *  ne couvre pas un jour de sa note au logement du lieu (`logementDuLieu`, `noteCouverte`) ? Hors d'une agglomération,
 *  jamais. PUR. LDB 08 l.107 ; MyEdO/game#6083 */
export function sansLeSou(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie): boolean {
  const lieu = lieuDuGroupe(s, id);
  const ref = lieu && estUneAgglomeration(lieu) ? logementDuLieu(s, lieu, id) : undefined;
  return ref !== undefined && !noteCouverte(s, id, ref);
}

/** La période d'une compagnie au travail, en semaines : autant que d'Activités au plafond d'une période
 *  (`RYTHME_DES_ACTIVITES`), lu à l'appel. CRB 047 l.93 ; CRB 048 l.5 ; LDB 23 l.5, l.15 */
const semainesDeLaPeriode = (): number => RYTHME_DES_ACTIVITES.plafond / RYTHME_DES_ACTIVITES.parSemaine;

/** La compagnie `id` de `s` doit-elle rester au travail : au travail (`Compagnie.travail`), une semaine complète lui est
 *  encore due, ou aucune de ses semaines n'est payée depuis sa première semaine de travail (`travail.depuis`). PUR. */
export function retenueAuTravail(s: Jeu, id: IdDeCompagnie): boolean {
  const travail = compagnieParId(s, id)?.travail;
  return travail !== undefined && !(travail.semaine === semaineCourante(s) && travail.semaine > Math.min(...Object.values(travail.depuis)));
}

/** La compagnie `id` se met au travail sur son ordre `travailler` : sans travail, sa période commence à la semaine
 *  courante (`semaineCourante`, `travail.semaine`, `travail.debut`) ; chaque membre vivant absent de `travail.depuis` y
 *  entre à la semaine courante, et la compagnie loge à son lieu (`logerLaCompagnieASonLieu`). MyEdO/game#6083 */
export function seMettreAuTravail(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const travail = compagnieParId(s, id)?.travail;
  const courante = semaineCourante(s);
  const depuis = Object.fromEntries(effectifDeLaCompagnie(s, id).filter((h) => !h.dead).map((h) => [h.id, travail?.depuis[h.id] ?? courante]));
  set({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, travail: { semaine: travail?.semaine ?? courante, debut: travail?.debut ?? courante, depuis, ...(travail?.paie ? { paie: travail.paie } : {}) } })) });
  logerLaCompagnieASonLieu(get, set, id);
}

/** L'entre-deux de la période de la compagnie au travail `id` de `s` : ses membres (`effectifDeLaCompagnie`), et l'état
 *  de chaque membre vivant que dit sa paie de la période (`Compagnie.travail.paie`) : payé, il a pris ses Revenus, qui lui
 *  restent dans la limite de sa bourse ; ni Activité ni modificateur de la période ; la période de
 *  `semainesDeLaPeriode` semaines. PUR. LDB 23 l.5, l.33 ; CRB 044 l.25 ; CRB 048 l.19 ; MyEdO/game#7009 */
export function entreDeuxALaPaie(s: Jeu, id: IdDeCompagnie): { membres: Combatant[]; itl: Parameters<typeof devisDeCloture>[2] } {
  const paie = compagnieParId(s, id)?.travail?.paie ?? {};
  const membres = effectifDeLaCompagnie(s, id);
  const perHero = Object.fromEntries(membres.filter((h) => !h.dead).map((h) => [h.id, {
    left: 0, granted: 0, didRevenus: paie[h.id] !== undefined, revenueBrass: Math.min(toBrass(bourseOf(h)), paie[h.id] ?? 0),
  }]));
  return { membres, itl: { perHero, weeks: semainesDeLaPeriode() } };
}

/** La période en cours de la compagnie `id` de `s` est-elle entamée : au travail, une de ses semaines est passée
 *  (`travail.semaine` après `travail.debut`) ? PUR. */
const periodeEntamee = (s: Jeu, id: IdDeCompagnie): boolean => {
  const travail = compagnieParId(s, id)?.travail;
  return travail !== undefined && travail.semaine > travail.debut;
};

/** L'état `s` au départ de la compagnie `id` : sa période entamée close (`periodeEntamee`), chaque membre à bourse n'y
 *  garde que ce que lui rend le devis de sa clôture (`devisDeCloture`) ; sinon `s` tel quel. État que jugent les verdicts
 *  de sa marche, que sa clôture précède. PUR. CRB 047 l.93 ; CRB 048 l.53 */
export function etatAuDepart<S extends Jeu>(s: S, id: IdDeCompagnie): S {
  if (!periodeEntamee(s, id)) return s;
  const { membres, itl } = entreDeuxALaPaie(s, id);
  const reste = new Map(devisDeCloture(s, membres, itl).revenus.map((r) => [r.heroId, r.brass]));
  return { ...s, ...ecrireActeur(s, membres.filter((h) => bourseInstanceOf(h)).map((h) => h.id), (h) => {
    const apres = structuredClone(h);
    garanti(bourseInstanceOf(apres), h.id, 'bourse du membre').money = fromBrass(reste.get(h.id) ?? 0);
    return apres;
  }) };
}

/** La compagnie au travail `id` clôt l'entre-deux de ses membres (`entreDeuxALaPaie`, `devisDeCloture`,
 *  `appliquerLeDevis`), chaque membre payé y regagnant un Standing perdu aux devoirs du rang
 *  (`regagnerUnStandingAuxRevenus`), sa paie de la période retirée et sa période suivante ouverte à sa première semaine
 *  due (`travail.debut`), puis les suites de la clôture jouées sur ses membres (`jouerLesSuitesDeCloture`). Site UNIQUE de
 *  la clôture d'une période de travail. LDB 23 l.15, l.33 ; CRB 044 l.25 ; CRB 047 l.91-93 ; CRB 048 l.19, l.53 ;
 *  ADE3 07 l.27-29 ; MyEdO/game#7009 ; MyEdO/game#7060 */
function cloreLaPeriode(get: Get, set: Set, id: IdDeCompagnie): void {
  const { membres, itl } = entreDeuxALaPaie(get(), id);
  const devis = devisDeCloture(get(), membres, itl);
  const { lignes, impayes } = appliquerLeDevis(get, set, devis, membres);
  for (const heroId of Object.keys(itl.perHero).filter((h) => itl.perHero[h].didRevenus)) {
    const lu = { ...garanti(membreParId(get(), heroId), heroId, 'membre payé') };
    const regagne = regagnerUnStandingAuxRevenus(lu, get().catalogue);
    if (!regagne.length) continue;
    set((s: Jeu) => ecrireActeur(s, heroId, (h) => ({ ...h, activeEffects: lu.activeEffects })));
    lignes.push(...regagne);
  }
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => {
    const { paie: _paie, ...travail } = garanti(c.travail, id, 'travail de la compagnie');
    return { ...c, travail: { ...travail, debut: travail.semaine } };
  }) }));
  for (const l of lignes) get().ecrireAuJournal(l);
  jouerLesSuitesDeCloture(get, set, { impayes, testsDeGain: devis.testsDeGain });
}

/** La compagnie `id` quitte le travail : sa période entamée close (`periodeEntamee`, `cloreLaPeriode`), son travail
 *  retiré (`Compagnie.travail`) ; sans travail, rien. Retrait UNIQUE du travail : son ordre autre que `travailler`, une
 *  rencontre qui l'engage, un déplacement, sa chasse hors de la carte. CRB 047 l.93 ; CRB 048 l.5, l.53 */
export function quitterLeTravail(get: Get, set: Set, id: IdDeCompagnie): void {
  if (!compagnieParId(get(), id)?.travail) return;
  if (periodeEntamee(get(), id)) cloreLaPeriode(get, set, id);
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, ({ travail: _travail, ...c }) => c) }));
}

/** La première semaine due de la compagnie au travail `id` (`travail.semaine`, avant la semaine courante), hors combat, est
 *  payée : `travail.semaine` passe à la suivante, puis chaque membre vivant qui y travaille (`travail.depuis`), hors un membre à gages, que ses gages paient
 *  (`Combatant.gages`, `reglerLesGages`), et dans le budget d'Activités de sa période (`budgetDActivites`, compté de son
 *  entrée dans la période), fait son Test de gain (`testDeGain`), par la Source de son Entreprise qui passe son Statut
 *  (`sourceDeGain`) s'il en a une, au modificateur de ses Tests de gain sur la cible, chacun une étape mono (`monoStep`,
 *  résolue à l'applier `revenusDuTravail`), toutes dans une séquence (`openSequence`) ; puis la paie se poursuit
 *  (`poursuivreLaPaie`), à la clôture de la séquence quand elle ouvre sa fenêtre (`cloturer`). LDB 75 l.5 ; CRB 048 l.5, l.35,
 *  l.143-153 ; ADE3 06 l.40 ; MyEdO/game#7060 ; MyEdO/game#7129 */
function payerLaSemaineDue(get: Get, set: Set, id: IdDeCompagnie): void {
  const travail = compagnieParId(get(), id)?.travail;
  if (get().battle || !travail || travail.semaine >= semaineCourante(get())) return;
  const w = travail.semaine;
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, travail: { ...garanti(c.travail, id, 'travail de la compagnie'), semaine: w + 1 } })) }));
  const cat = get().catalogue;
  const etapes = effectifDeLaCompagnie(get(), id).flatMap((h) => {
    const depuis = travail.depuis[h.id];
    if (h.dead || h.gages || depuis === undefined || depuis > w || w - Math.max(travail.debut, depuis) >= budgetDActivites(h, semainesDeLaPeriode(), cat).budget) return [];
    const source = sourceDeGain(get(), h);
    const gain = testDeGain(h, cat, source);
    const step = gain && monoStep({
      id: `${idDansLaSequence(get, REVENUS_DU_TRAVAIL, 'test')}-${h.id}`, kind: REVENUS_DU_TRAVAIL, actor: h, label: composeRollLabel(h, gain.revenus.label, gain.test, cat), difficulty: gain.difficulty,
      stake: stakeRef('activite', gain.revenus.id, undefined, cat),
      ligne: { test: gain.test, surLaCible: gain.mod ? [gain.mod] : [] },
      meta: source ? { activite: gain.revenus.id, sourceDeRevenu: source.id } : { activite: gain.revenus.id },
    }, cat);
    return step ? [{ step, titre: gain.revenus.label }] : [];
  });
  const resolues = openSequence(get, set, { title: etapes[0]?.titre ?? '', purpose: 'test', steps: etapes.map((e) => e.step) });
  cloturer(get, set, etapes.length > 0 && !resolues ? MAIN_RENDUE : undefined, [{ verbe: 'poursuivreLaPaie', compagnie: id, semaine: w }]);
}

/** La paie de la compagnie au travail `id` après les Tests de sa semaine `semaine` : si cette semaine finit sa période
 *  (`semainesDeLaPeriode` depuis `travail.debut`), la période se clôt (`cloreLaPeriode`), la paie se confiant à la séquence
 *  que ses suites ouvrent ; puis sa semaine due suivante (`payerLaSemaineDue`). Sans travail, rien.
 *  CRB 047 l.93 ; CRB 048 l.5 */
function poursuivreLaPaie(get: Get, set: Set, suite: Extract<Cloture, { verbe: 'poursuivreLaPaie' }>): void {
  const travail = compagnieParId(get(), suite.compagnie)?.travail;
  if (!travail) return;
  if (suite.semaine + 1 - travail.debut >= semainesDeLaPeriode()) {
    const avant = get().pendingCascade;
    cloreLaPeriode(get, set, suite.compagnie);
    if (get().pendingCascade !== null && get().pendingCascade !== avant) return confierLaSuite(set, [suite]);
  }
  payerLaSemaineDue(get, set, suite.compagnie);
}

/** Les Revenus des semaines complètes au travail : hors combat, pour chaque compagnie au travail, sa première semaine due
 *  (`payerLaSemaineDue`), dont la paie se poursuit semaine après semaine (`poursuivreLaPaie`). MyEdO/game#7009 ;
 *  MyEdO/game#7147 */
export function payerLeTravail(get: Get, set: Set): void {
  if (get().battle) return;
  for (const { id } of get().compagnies) payerLaSemaineDue(get, set, id);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [REVENUS_DU_TRAVAIL] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le gain des Revenus du membre à la part de la bande d'issue de l'Activité (`payoutPct`, `gainDesRevenus`), au
     *  Statut de la Source de son Entreprise qu'il a prise quand il passe le sien, crédité à sa bourse et à sa paie de la
     *  période. Le membre est le porteur de l'étape, engagé au groupe ou en réserve (`placeDuHeros`). LDB 08 l.110-118 ;
     *  CRB 048 l.145-153 ; ADE3 06 l.40 ; ADE3 18 l.31 */
    [REVENUS_DU_TRAVAIL]: (get, set, step, hero) => {
      if (!hero || !step.result) return {};
      const cat = get().catalogue;
      const def = garanti(activityById(String(step.meta?.activite), cat), String(step.meta?.activite), 'Activité de Revenus');
      const { success, sl, roll } = step.result;
      const bande = garanti(matchOutcomes(def, { success, sl, roll: roll ?? null }).find((b) => b.payoutPct != null), def.id, 'bande d’issue des Revenus');
      const source = sourceDuHeros(get(), hero.id, step.meta?.sourceDeRevenu === undefined ? undefined : String(step.meta.sourceDeRevenu));
      const { brass: gain } = gainDesRevenus(get(), hero, garanti(bande.payoutPct, def.id, 'part des Revenus'), battleRng(), source?.statut, source?.id);
      const place = garanti(placeDuHeros(get(), hero.id), hero.id, 'membre d’une compagnie au travail');
      const compagnie = place.ou === 'groupe' ? get().compagnieDuGroupe : place.compagnie;
      set((s: Jeu) => ({
        compagnies: avecLaCompagnie(s.compagnies, compagnie, (c) => {
          const travail = garanti(c.travail, compagnie, 'travail de la compagnie');
          return { ...c, travail: { ...travail, paie: { ...travail.paie, [hero.id]: (travail.paie?.[hero.id] ?? 0) + gain } } };
        }),
      }));
      if (gain === 0) return {};
      creditBourse(get, set, hero.id, fromBrass(gain));
      return { applique: [entreeDeFait(hero, faitDArgent(hero, gain))] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    /** La paie d'une compagnie au travail après les Tests de sa semaine — verbe de CLÔTURE (#1508). MyEdO/game#7147 */
    poursuivreLaPaie,
  },
} satisfies FragmentDeTables;
