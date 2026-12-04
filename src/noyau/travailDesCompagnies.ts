/**
 * LE TRAVAIL DES COMPAGNIES PILOTÉES (MyEdO/game#5906), valeur maison du tour de campagne : une compagnie pilotée qui tient
 * dans une agglomération à hébergement, dont les bourses ne couvrent pas une nuit de logement, se met au travail
 * (`seMettreAuTravail`, `Compagnie.travail`) ; une compagnie qui marche n'y entre pas. Chaque semaine complète au travail, chaque membre vivant qui y travaille depuis son début fait ses Revenus (`payerLeTravail`), nets
 * de sa subsistance : l'entretien ne lui débite ni la nuit ni la pitance d'une semaine où il travaille (`runDailyUpkeep`). Elle ne
 * repart qu'au premier jour d'une semaine (`retenueAuTravail`). LDB 08 l.105-112 ; CRB 048 l.143-153
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { compagnieParId, effectifDeLaCompagnie, avecLaCompagnie } from './compagnies';
import { lieuDuGroupe, tailleDuLieu } from './worldMap';
import { hebergementDuLieu, logerLaCompagnieASonLieu, noteDuJour } from './lieuDeLaReserve';
import { totalDesBourses, creditBourse } from './bourseFlow';
import { testDeGain } from './verdictsDInterlude';
import { openRoll } from './rollSeam';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { battleRng } from './battleRng';
import { activityById, matchOutcomes, statusIncome } from '../engine/activities';
import { actorStatus } from '../engine/social';
import { semaineCourante } from '../engine/gages';
import { dayIndex, joursParSemaine } from '../engine/clock';
import { canAfford, fromBrass, toBrass } from '../engine/money';
import { entreeDeFait, faitDArgent } from '../engine/faits';
import { garanti } from '../lib/garanti';
import { porteurParId } from './monde/combatants';

const REVENUS_DU_TRAVAIL = 'revenusDuTravail';

/** La compagnie pilotée `id` de `s`, posée à un lieu à `taille` (`tailleDuLieu`) qui a un hébergement ouvert à elle
 *  (`hebergementDuLieu`), est-elle sans le sou : les bourses de ses membres vivants ne couvrent pas une nuit de leur note
 *  à cet hébergement (`noteDuJour`) ? Sans hébergement, jamais. PUR. LDB 08 l.107 */
export function sansLeSou(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie): boolean {
  const lieu = compagnieParId(s, id)?.pilotage && lieuDuGroupe(s, id);
  const hebergement = lieu && tailleDuLieu(lieu) !== undefined ? hebergementDuLieu(s, lieu, id) : undefined;
  if (!lieu || !hebergement) return false;
  const vivants = effectifDeLaCompagnie(s, id).filter((h) => !h.dead);
  const ref = { lieu: lieu.id, etablissement: hebergement.id };
  const nuit = vivants.reduce((n, h) => n + noteDuJour(h, ref, s.worldMap, s.catalogue), 0);
  return !canAfford(totalDesBourses(vivants), fromBrass(nuit));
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

/** La compagnie `id` qui tient : sans le sou et sans travail, elle se met au travail à la semaine qui suit
 *  (`semaineCourante`) ; au travail, chaque membre vivant absent de `travail.depuis` y entre à la semaine qui suit
 *  (`Compagnie.travail.depuis`), et chaque membre dont la semaine de travail est venue loge à son lieu
 *  (`logerLaCompagnieASonLieu`). */
export function seMettreAuTravail(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const travail = compagnieParId(s, id)?.travail;
  if (!travail && !sansLeSou(s, id)) return;
  const courante = semaineCourante(s);
  const depuis = Object.fromEntries(effectifDeLaCompagnie(s, id).filter((h) => !h.dead).map((h) => [h.id, travail?.depuis[h.id] ?? courante + 1]));
  set({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, travail: { semaine: travail?.semaine ?? courante + 1, depuis } })) });
  logerLaCompagnieASonLieu(get, set, id, Object.keys(depuis).filter((m) => depuis[m] <= courante));
}

/** Les Revenus des semaines complètes au travail : pour chaque compagnie pilotée au travail, chaque semaine de
 *  `travail.semaine` à la semaine courante exclue, chaque membre vivant qui y travaille (`travail.depuis`) fait son Test de
 *  gain (`testDeGain`) par la porte des jets (`openRoll`, résolu à l'applier `revenusDuTravail`) ; puis `travail.semaine`
 *  passe à la semaine courante. Hors combat seulement. LDB 08 l.105-112 ; CRB 048 l.143-153 */
export function payerLeTravail(get: Get, set: Set): void {
  if (get().battle) return;
  const semaine = semaineCourante(get());
  for (const { id, travail } of get().compagnies) {
    if (!travail || !compagnieParId(get(), id)?.pilotage || travail.semaine >= semaine) continue;
    for (let w = travail.semaine; w < semaine; w++) {
      for (const h of effectifDeLaCompagnie(get(), id).filter((x) => !x.dead && (travail.depuis[x.id] ?? semaine) <= w)) {
        const gain = testDeGain(h, get().catalogue);
        if (gain) openRoll(get, set, { side: { actorId: h.id }, actionLabel: gain.revenus.label, test: gain.test, difficulty: gain.difficulty, stake: stakeRef('activite', gain.revenus.id, undefined, get().catalogue) }, REVENUS_DU_TRAVAIL, { activite: gain.revenus.id });
      }
    }
    set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, travail: { ...travail, semaine } })) }));
  }
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [REVENUS_DU_TRAVAIL] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le gain du Statut à la part de la bande d'issue de l'Activité (`payoutPct`), crédité à la bourse du membre.
     *  Le membre se lit par son porteur (`porteurParId`), réserve comprise. LDB 08 l.110-118 ; CRB 048 l.145-153 */
    [REVENUS_DU_TRAVAIL]: (get, set, step) => {
      const hero = step.actorId === undefined ? undefined : porteurParId(get(), step.actorId);
      if (!hero || !step.result) return {};
      const cat = get().catalogue;
      const def = garanti(activityById(String(step.meta?.activite), cat), String(step.meta?.activite), 'Activité de Revenus');
      const { success, sl, roll } = step.result;
      const bande = garanti(matchOutcomes(def, { success, sl, roll: roll ?? null }).find((b) => b.payoutPct != null), def.id, 'bande d’issue des Revenus');
      const { tier, standing } = actorStatus(hero, cat);
      const gain = toBrass(statusIncome(tier, standing, battleRng(), bande.payoutPct));
      if (gain === 0) return {};
      creditBourse(get, set, hero.id, fromBrass(gain));
      return { applique: [entreeDeFait(hero, faitDArgent(hero, gain))] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
