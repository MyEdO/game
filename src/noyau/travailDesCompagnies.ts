/**
 * LE TRAVAIL DES COMPAGNIES PILOTÉES (MyEdO/game#5906, MyEdO/game#6083), valeur maison du tour de campagne : une compagnie
 * pilotée qui tient dans une agglomération, dont les bourses ne couvrent pas un jour de son logement, se met au travail
 * dès la semaine courante (`seMettreAuTravail`, `Compagnie.travail`) ; une compagnie qui marche n'y entre pas. Chaque semaine complète au travail, chaque membre vivant qui y travaille depuis son début fait ses Revenus (`payerLeTravail`), nets
 * de sa subsistance : l'entretien ne lui débite ni la nuit ni la pitance d'une semaine où il travaille (`runDailyUpkeep`). Elle ne
 * repart qu'au premier jour d'une semaine (`retenueAuTravail`). Sa paie vaut Revenus pris : à la fin de chaque période
 * d'entre-deux (`entre-deux-a-poste-semaines`), elle clôt l'entre-deux de ses membres par le devis de l'interlude
 * (`entreDeuxALaPaie`, `devisDeCloture`, `appliquerLeDevis`). LDB 08 l.105-112 ; LDB 23 l.5 ; CRB 044 l.25 ;
 * CRB 048 l.19, l.143-153 ; MyEdO/game#7009
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { Combatant } from '../engine/types';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { compagnieParId, effectifDeLaCompagnie, avecLaCompagnie, membreParId, reserveDuHeros } from './compagnies';
import { lieuDuGroupe, type MapPlace } from './worldMap';
import { estUneAgglomeration } from '../engine/croissances';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { couvreSaNote, logementDuLieu, logerLaCompagnieASonLieu, noteDuJour } from './lieuDeLaReserve';
import { creditBourse } from './bourseFlow';
import { devisDeCloture, revenusDeLaPeriode, testDeGain } from './verdictsDInterlude';
import { appliquerLeDevis, jouerLesSuitesDeCloture, regagnerUnStandingAuxRevenus } from './interludeFlow';
import { ecrireActeur } from './monde/combatants';
import { regle } from '../data/schemas/catalogue/catalogue';
import { bourseOf } from '../engine/bourse';
import { composeRollLabel, monoStep, ouvrirLEtape } from './rollSeam';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { battleRng } from './battleRng';
import { activityById, matchOutcomes, statusIncome } from '../engine/activities';
import { actorStatus, statutDesGains } from '../engine/social';
import { sourceDeGain, sourceDuHeros } from './entreprises';
import { semaineCourante } from '../engine/gages';
import { dayIndex, joursParSemaine } from '../engine/clock';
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

/** La compagnie pilotée `id` de `s`, posée à un lieu à `taille` (`estUneAgglomeration`), est-elle sans le sou : un membre
 *  vivant ne couvre pas un jour de sa note au logement du lieu (`logementDuLieu`, `noteCouverte`) ? Hors d'un lieu habité,
 *  jamais. PUR. LDB 08 l.107 ; MyEdO/game#6083 */
export function sansLeSou(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie): boolean {
  const lieu = compagnieParId(s, id)?.pilotage && lieuDuGroupe(s, id);
  const ref = lieu && estUneAgglomeration(lieu) ? logementDuLieu(s, lieu, id) : undefined;
  return ref !== undefined && !noteCouverte(s, id, ref);
}

/** La compagnie `id` de `s` doit-elle tenir pour travailler : au travail (`Compagnie.travail`), hors du premier jour d'une
 *  semaine dont les précédentes sont payées et qui suit au moins une semaine payée depuis sa première semaine de travail
 *  (`travail.depuis`). PUR. */
export function retenueAuTravail(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie): boolean {
  const travail = compagnieParId(s, id)?.travail;
  const aLaBorne = dayIndex(s.gameTime) % joursParSemaine(s.catalogue) === 0 && travail?.semaine === semaineCourante(s)
    && travail.semaine > Math.min(...Object.values(travail.depuis));
  return travail !== undefined && !aLaBorne;
}

/** La compagnie `id` qui tient : sans le sou et sans travail, elle se met au travail à la semaine courante
 *  (`semaineCourante`) ; au travail, chaque membre vivant absent de `travail.depuis` y entre à la semaine courante
 *  (`Compagnie.travail.depuis`), et la compagnie loge à son lieu (`logerLaCompagnieASonLieu`). MyEdO/game#6083 */
export function seMettreAuTravail(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const travail = compagnieParId(s, id)?.travail;
  if (!travail && !sansLeSou(s, id)) return;
  const courante = semaineCourante(s);
  const depuis = Object.fromEntries(effectifDeLaCompagnie(s, id).filter((h) => !h.dead).map((h) => [h.id, travail?.depuis[h.id] ?? courante]));
  set({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, travail: { semaine: travail?.semaine ?? courante, depuis } })) });
  logerLaCompagnieASonLieu(get, set, id);
}

/** L'entre-deux de la période de la compagnie au travail `id` de `s` : ses membres (`effectifDeLaCompagnie`), et l'état
 *  de chaque membre vivant que dit sa paie de la période (`Compagnie.travail.paie`) : payé, il a pris ses Revenus, qui lui
 *  restent dans la limite de sa bourse ; ni Activité ni modificateur de la période ; la période de
 *  `entre-deux-a-poste-semaines` semaines. PUR. LDB 23 l.5, l.33 ; CRB 044 l.25 ; CRB 048 l.19 ; MyEdO/game#7009 */
export function entreDeuxALaPaie(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie): { membres: Combatant[]; itl: Parameters<typeof devisDeCloture>[2] } {
  const paie = compagnieParId(s, id)?.travail?.paie ?? {};
  const membres = effectifDeLaCompagnie(s, id);
  const perHero = Object.fromEntries(membres.filter((h) => !h.dead).map((h) => [h.id, {
    left: 0, granted: 0, didRevenus: paie[h.id] !== undefined, revenueBrass: Math.min(toBrass(bourseOf(h)), paie[h.id] ?? 0),
  }]));
  return { membres, itl: { perHero, weeks: regle('entre-deux-a-poste-semaines', s.catalogue) } };
}

/** Les Revenus des semaines complètes au travail : pour chaque compagnie pilotée au travail, chaque semaine de
 *  `travail.semaine` à la semaine courante exclue, chaque membre vivant qui y travaille (`travail.depuis`), hors un membre
 *  à gages, que ses gages paient (`Combatant.gages`, `reglerLesGages`), fait son Test de
 *  gain (`testDeGain`), par la Source de son Entreprise qui passe son Statut (`sourceDeGain`) s'il en a une, au modificateur
 *  de ses Tests de gain (`modDeGain`) sur la cible, par l'étape mono (`monoStep`, résolue à l'applier
 *  `revenusDuTravail`) ; la semaine qui finit une période d'entre-deux (`entre-deux-a-poste-semaines`), la compagnie clôt
 *  l'entre-deux de ses membres (`entreDeuxALaPaie`, `devisDeCloture`, `appliquerLeDevis`), chaque membre payé y regagnant
 *  un Standing perdu aux devoirs du rang (`regagnerUnStandingAuxRevenus`), et sa paie de la période retirée, puis les suites
 *  de la clôture jouées sur ses membres (`jouerLesSuitesDeCloture`) ; puis `travail.semaine` passe à la semaine courante.
 *  Hors combat seulement. LDB 08 l.105-112 ; LDB 23 l.5 ; CRB 044 l.25 ; CRB 048 l.19, l.143-153 ; ADE3 06 l.40 ;
 *  ADE3 07 l.27-29 ; LDB 75 l.5 ; valeur maison (M28, #5481) ; MyEdO/game#7009 ; MyEdO/game#7060 ; MyEdO/game#7129 */
export function payerLeTravail(get: Get, set: Set): void {
  if (get().battle) return;
  const semaine = semaineCourante(get());
  for (const { id, travail } of get().compagnies) {
    if (!travail || !compagnieParId(get(), id)?.pilotage || travail.semaine >= semaine) continue;
    for (let w = travail.semaine; w < semaine; w++) {
      for (const h of effectifDeLaCompagnie(get(), id).filter((x) => !x.dead && !x.gages && (travail.depuis[x.id] ?? semaine) <= w)) {
        const cat = get().catalogue;
        const source = sourceDeGain(get(), h);
        const gain = testDeGain(h, cat, source);
        if (!gain) continue;
        const step = monoStep({
          id: REVENUS_DU_TRAVAIL, kind: REVENUS_DU_TRAVAIL, actor: h, label: composeRollLabel(h, gain.revenus.label, gain.test, cat), difficulty: gain.difficulty,
          stake: stakeRef('activite', gain.revenus.id, undefined, cat),
          ligne: { test: gain.test, surLaCible: gain.mod ? [gain.mod] : [] },
          meta: source ? { activite: gain.revenus.id, sourceDeRevenu: source.id } : { activite: gain.revenus.id },
        }, cat);
        if (step) ouvrirLEtape(get, set, step, gain.revenus.label);
      }
      if ((w + 1) % regle('entre-deux-a-poste-semaines', get().catalogue) !== 0) continue;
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
      set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, travail: { ...garanti(c.travail, id, 'travail de la compagnie'), paie: undefined } })) }));
      for (const l of lignes) get().ecrireAuJournal(l);
      jouerLesSuitesDeCloture(get, set, { impayes, testsDeGain: devis.testsDeGain });
    }
    set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, travail: { ...garanti(c.travail, id, 'travail de la compagnie'), semaine } })) }));
  }
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [REVENUS_DU_TRAVAIL] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le gain du Statut à la part de la bande d'issue de l'Activité (`payoutPct`), crédité à la bourse du membre, au
     *  Statut de la Source de son Entreprise qu'il a prise quand il passe le sien (`statutDesGains`). Le membre est le
     *  porteur de l'étape, réserve comprise ; accru du pourcentage que la période pose sur cette Source
     *  (`revenusDeLaPeriode`). LDB 08 l.110-118 ; CRB 048 l.145-153 ; ADE3 06 l.40 ; ADE3 18 l.31 */
    [REVENUS_DU_TRAVAIL]: (get, set, step, hero) => {
      if (!hero || !step.result) return {};
      const cat = get().catalogue;
      const def = garanti(activityById(String(step.meta?.activite), cat), String(step.meta?.activite), 'Activité de Revenus');
      const { success, sl, roll } = step.result;
      const bande = garanti(matchOutcomes(def, { success, sl, roll: roll ?? null }).find((b) => b.payoutPct != null), def.id, 'bande d’issue des Revenus');
      const source = sourceDuHeros(get(), hero.id, step.meta?.sourceDeRevenu === undefined ? undefined : String(step.meta.sourceDeRevenu));
      const { tier, standing } = statutDesGains(actorStatus(hero, cat), source?.statut);
      const pct = source ? revenusDeLaPeriode(get(), hero, source.id).pct : 0;
      const gain = Math.max(0, Math.floor((toBrass(statusIncome(tier, standing, battleRng(), bande.payoutPct)) * (100 + pct)) / 100));
      const { compagnie } = garanti(reserveDuHeros(get(), hero.id), hero.id, 'membre d’une compagnie au travail');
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
} satisfies FragmentDeTables;
