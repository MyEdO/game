import { qualitesSues } from '../../engine/items/connaissance';
import { touchActors } from '../combatOrParty';
import type { Applique } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { pushStep } from '../cascade';
import { jouerLaRangee } from '../rangeesDeTable';
import type { CascadeStep } from '../pendings/cascade';
import {
  avecLEntreprise,
  ecrireLesEntreprises,
  entrepriseDe,
  entrepriseDuHeros,
  entrepriseSansSuites,
  etablissementsDEntreprise,
  porteurDuPalier,
} from '../entreprises';
import { visitesDesGriefs } from '../griefs';
import { lierLesTirages } from '../../engine/marcheDuFlux';
import { itemLabel } from '../../engine/items/don';
import { evenementDuJet } from '../verdictsDInterlude/tirage';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { refKey } from '../../engine/careerSlots';
import { ciblePsyLue, libelleDeCible } from '../../engine/psych/ciblage';
import { ciblesDeRancune } from '../../engine/psych/ciblesAcquises';
import { nomDIndividu } from '../monde/sceneNpc';
import { findEffectTableById } from '../../data/schemas/catalogue/effectTables';
import type { Combatant } from '../../engine/types';
import { t } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { choiceStep } from '../rollSeam';
import { nomDe } from '../../engine/nom';
import { entreeDeDonnee } from '../../engine/journal';
import { jouerLEvenementTire } from './evenement';
import { INTERLUDE_PURPOSE } from './budget';
import { pousserLEvenementSuivant } from './tirages';

/** L'issue de l'expédition de l'étape `step` pour `hero` : la rangée tirée, sa mise liée (`{tire:'mise'}`), jouée sur
 *  lui. Lustria 88 l.78-87 */
export function appliquerLExpedition(get: Get, set: Set, step: CascadeStep, hero: Combatant | undefined): Applique | undefined {
  const tire = step.table?.result;
  if (!tire || !hero || !step.table) return undefined;
  const mise = garanti(step.table.mod, step.id, 'mise de l’expédition');
  const rangee = garanti(findEffectTableById(step.table.tableId, get().catalogue).entries.find((r) => r.id === tire.id), tire.id, 'rangée d’expédition');
  const { ops } = lierLesTirages({ mise: { tire: 'mise', de: mise }, ops: rangee.ops }, () => mise);
  return jouerLaRangee(get, set, { ...rangee, ops }, [hero], 'chaqueHeros');
}

/** Étape de la suite d'un Événement d'Entreprise (`Entreprise.suites`) : la rangée `rangee` jouée pour `hero` à son
 *  rang (`suiteDEvenement`). ADE3 11 l.27 ; ADE3 12 l.39 ; ADE3 15 l.27 ; ADE3 16 l.29 ; ADE3 18 l.31 ; ADE3 19 l.33 */
function etapeDeLaSuite(hero: Combatant, rangee: string, label = t('step.suiteDEvenement')): CascadeStep {
  return {
    id: `interlude-suite-${hero.id}-${rangee}`,
    kind: 'suiteDEvenement', actorId: hero.id, icon: 'navigation/des',
    label,
    meta: { rangeeDeSuite: rangee },
  };
}

/** Les étapes des visites que valent aux `participants` les griefs de leurs objets (`visitesDesGriefs`) : la première rangée
 *  de la table de la visite, jouée comme une suite. ADE II 21 l.160, l.359 */
export const etapesDesVisites = (participants: readonly Combatant[], cat: Catalogue): CascadeStep[] =>
  visitesDesGriefs(participants, cat).map(({ hero, visite }) => {
    const table = findEffectTableById(visite, cat);
    return etapeDeLaSuite(hero, garanti(table.entries[0]?.id, visite, 'première rangée de la visite'), dataLabel(table.label));
  });

/** Les étapes où chaque participant renomme la Cible des Qualités `cibleRenommable` qu'il connaît à ses objets, tous les exemplaires de
 *  l'une ensemble, parmi ses Rancunes de sang (`ciblesDeRancune`), quand il n'en tient plus contre elle ; la garder est le
 *  choix par défaut. DPG 34 l.53 */
export const etapesDesCiblesARenommer = (get: Get, participants: readonly Combatant[], cat: Catalogue): CascadeStep[] =>
  participants.flatMap((h) => (h.items ?? []).flatMap((it) => {
    const cibles = new Map(qualitesSues(it).flatMap((q) => (q.arg !== undefined && entreeDe('qualities', q.id, cat)?.capabilities?.cibleRenommable ? [[refKey(q.id, q.arg), { id: q.id, arg: q.arg }] as const] : [])));
    return [...cibles].flatMap(([cle, { id, arg }]) => {
      const actuelle = garanti(ciblePsyLue(arg, cat), arg, 'Cible de la Qualité'), rancunes = ciblesDeRancune(h, cat);
      if (!rancunes.length || rancunes.includes(actuelle)) return [];
      return choiceStep({
        id: `interlude-cible-${it.uid}-${cle}`,
        kind: 'cibleRenommee', actorId: h.id, icon: 'mecanique/psychologie',
        label: t('step.cibleRenommee', { name: nomDe(h), objet: itemLabel(it, cat) }),
        options: [actuelle, ...rancunes].map((cible) => ({ key: cible, label: libelleDeCible(cible, nomDIndividu(get()), cat) })),
        defaultChoice: actuelle,
        meta: { cibleARenommer: { uid: it.uid, id, arg } },
      }) ?? [];
    });
  }));

/** Les étapes des suites que les Entreprises gardent pour l'interlude qui s'ouvre (`quand`), chacune retirée de son
 *  Entreprise, hors `chaqueInterlude` : jouée pour son tireur s'il est des `participants`, sinon, hors `duTireur`, pour
 *  l'investisseur que désigne `porteurDuPalier` ; sans porteur, elle ne se joue pas. ADE3 09 l.31 ; ADE3 11 l.27 ; ADE3 12 l.39 ; ADE3 15 l.27 ;
 *  ADE3 16 l.29 ; ADE3 19 l.33 */
export function etapesDesSuites(get: Get, set: Set, participants: readonly Combatant[]): CascadeStep[] {
  return etablissementsDEntreprise(get()).flatMap((ref) => {
    const suites = (entrepriseDe(get(), ref)?.suites ?? []).flatMap((x) => ('moment' in x ? [x] : []));
    if (!suites.length) return [];
    const palier = participants.find((h) => h.id === porteurDuPalier(get(), ref, participants));
    ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (e) => entrepriseSansSuites(e, (x) => 'moment' in x && x.moment === 'interludeSuivant')));
    return suites.flatMap((x) => {
      const porteur = participants.find((h) => h.id === x.heroId) ?? ('duTireur' in x ? undefined : palier);
      return porteur ? [etapeDeLaSuite(porteur, x.rangee)] : [];
    });
  });
}

/** Étape FINALE de la séquence : le dénouement de GROUPE (bourses), après TOUS les dénouements par
 *  héros (`pertesDArgentDuTirage`). */
export function purseStep(): CascadeStep {
  return {
    id: 'interlude-purse',
    kind: 'bourseDInterlude', icon: 'ressource/bourse',
    label: t('step.bourseDInterlude'),
  };
}

/** DÉNOUEMENT d'un Événement pour UN héros, appelé par l'applier de son étape. Le dé et la table de l'étape sont
 *  l'autorité : ils sont persistés (`evenement`) et la rangée se résout sur cette table ; `inverse`, le jet est celui que
 *  le héros a inversé, et nul autre ne l'inversera cet interlude ; les suites que son Entreprise garde après chaque tirage
 *  de cette table, lues avant la rangée, se jouent derrière elle pour lui. Renvoie les lignes de journal.
 *  LDB 22 l.5 ; CRB 047 l.5 ; Lustria 87 l.7 ; Lustria 86 l.100 ; ADE3 18 l.31 */
export function finishInterludeEvent(get: Get, set: Set, hero: Combatant, evenement: { tableId: string; roll: number }, inverse = false): Applique {
  const itl = get().interlude;
  const st = itl?.perHero[hero.id];
  if (!itl || !st) return [];
  const ev = evenementDuJet(evenement.tableId, evenement.roll, get().catalogue);
  itl.perHero[hero.id] = { ...st, evenement };
  const { bienEnJeu: _, ...sansBien } = itl;
  set({ interlude: { ...sansBien, ...(inverse ? { inversion: hero.id } : {}) }, ...touchActors(get()) });
  const ref = entrepriseDuHeros(get(), hero.id);
  const suites = (ref ? entrepriseDe(get(), ref)?.suites ?? [] : []).filter((x) => 'apres' in x && x.apres === evenement.tableId);
  const rangee = jouerLEvenementTire(get, set, ev, hero);
  for (const x of suites) pushStep(set, etapeDeLaSuite(hero, x.rangee), INTERLUDE_PURPOSE);
  pousserLEvenementSuivant(get, set, hero);
  return [
    entreeDeDonnee({ category: 'effectTableRows', id: ev.id }, { nature: 'evenementDuHeros', nom: nomDe(hero) }),
    ...rangee,
  ];
}
