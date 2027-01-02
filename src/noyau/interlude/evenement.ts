import { estDetenu, herosDeLInterlude } from '../compagnies';
import type { Jeu } from '../etat';
import type { GesteDuNoyau } from '../actionsDuNoyau';
import { entreeDeFait, faitDArgent } from '../../engine/faits';
import type { Applique } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { pushStep } from '../cascade';
import { jouerLaRangee } from '../rangeesDeTable';
import { fromBrass } from '../../engine/money';
import { debitBourse, conditionCtxDe } from '../bourseFlow';
import { effetActif } from '../../engine/conditions';
import { EFFET_DU_RABAIS_D_INTERMEDE } from '../../engine/effetsActifs';
import { sansRabaisDIntermede } from '../etalDuMarchand';
import { accueilliAuLieu, rangeeEnGeole, evenementDuJet, libelleDuModificateur } from '../verdictsDInterlude/tirage';
import { pertesDArgentDuTirage, activitesDeLaPeriode, activitesNettes, verificationDeFaillite } from '../verdictsDInterlude/cloture';
import type { EvenementSubi } from '../verdictsDInterlude/tirage';
import { campOf } from '../../engine/relations';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import { t } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { choiceStep } from '../rollSeam';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { echoppesAchetables, offresDInterlude, refusDeLaPrise } from '../lieuFlow';
import { libelleDAction } from '../monde/usable';
import { offresDeCommerceDeScene } from '../interactionsDExploration';
import { entreeDeDonnee } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { etapeDuDeBancaire } from './banque';
import { INTERLUDE_PURPOSE } from './budget';
import type { InterludeState } from './etat';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

/** Joue l'Événement `ev` pour chacun des héros `heros` : tel quel pour les libres, tel que la geôle le laisse pour les
 *  détenus (`rangeeEnGeole`). DSLF 093 l.5 */
export function jouerLEvenement(get: Get, set: Set, ev: EvenementSubi, heros: readonly Combatant[]): Applique {
  const detenus = heros.filter((h) => estDetenu(get(), h.id));
  return [
    ...jouerLaRangee(get, set, ev, heros.filter((h) => !detenus.includes(h)), 'chaqueHeros'),
    ...jouerLaRangee(get, set, rangeeEnGeole(ev), detenus, 'chaqueHeros'),
  ];
}

/** La rangée `ev` que tire `hero`, jouée pour lui ; hors de l'accueil du lieu (`accueilliAuLieu`), seules ses ops de tout le
 *  groupe et du marché se jouent. Une conséquence `pourTous` se joue pour chaque participant que le lieu accueille, au
 *  premier tirage de la rangée. LSS 40 l.11 ; LSS 41 l.41 */
export function jouerLEvenementTire(get: Get, set: Set, ev: ReturnType<typeof evenementDuJet>, hero: Combatant): Applique {
  const accueilli = accueilliAuLieu(hero, get());
  const { consequence, ops, ...rangee } = ev;
  const sesOps = accueilli ? ops : ops.filter((o) => o.op === 'modificateurDuMarche' || ('groupe' in o && o.groupe));
  if (!ev.pourTous) return jouerLEvenement(get, set, { ...rangee, ops: sesOps, ...(accueilli && consequence ? { consequence } : {}) }, [hero]);
  const lignes = jouerLEvenement(get, set, { ...rangee, ops: sesOps }, [hero]);
  const { rangeesTirees = [] } = conditionCtxDe(get()).monde ?? {};
  const participants = rangeesTirees.filter((id) => id === ev.id).length > 1 ? []
    : get().party.filter((h) => !h.dead && get().interlude?.perHero[h.id] && accueilliAuLieu(h, get()));
  return [...lignes, ...jouerLaRangee(get, set, { ...rangee, ops: [], consequence }, participants, 'chaqueHeros')];
}

/** Le choix du héros `hero` dont le jet d'intermède `evenement` est tombé, quand l'inverser lui est offert (`inverse`) :
 *  garder ou inverser, le garder par défaut ; l'étape porte le jet tombé. Lustria 86 l.100 */
export function choixDInverser(
  hero: Combatant, evenement: { tableId: string; roll: number }, inverse: number, cat: Catalogue,
): ReturnType<typeof choiceStep> {
  const annonce = (roll: number) => ({ roll, evenement: evenementDuJet(evenement.tableId, roll, cat).label });
  return choiceStep({
    id: `interlude-inversion-${hero.id}`, kind: 'inversionDEvenement', actorId: hero.id, icon: 'navigation/des',
    label: t('step.inversionDEvenement'),
    options: [
      { key: 'garder', label: t('if.inversion.garder', annonce(evenement.roll)) },
      { key: 'inverser', label: t('if.inversion.inverser', annonce(inverse)) },
    ],
    defaultChoice: 'garder',
    meta: { tableDInterlude: evenement.tableId, jetDInterlude: evenement.roll },
  });
}

/** DÉNOUEMENT de l'événement régional, appelé par l'applier de son étape : le dé persisté (`regional.roll`), la rangée
 *  jouée pour les seuls héros vivants dont le modèle porte la table. CRB 046 l.5 */
export function finishRegionalEvent(get: Get, set: Set, roll: number): Applique {
  const itl = get().interlude;
  const regional = itl?.regional;
  if (!itl || !regional) return [];
  set({ interlude: { ...itl, regional: { ...regional, roll } } });
  const ev = evenementDuJet(regional.tableId, roll, get().catalogue);
  const heros = herosDeLInterlude(get()).filter((h) => !h.dead && regional.heros.includes(h.id));
  return [
    entreeDeDonnee({ category: 'effectTableRows', id: ev.id }, { nature: 'evenementRegional', jet: roll, libelle: dataLabel(ev.label) }),
    ...jouerLEvenement(get, set, ev, heros),
  ];
}

/** Le DÉNOUEMENT de GROUPE du tirage, lu sur l'état une fois TOUS les dés tombés : les pertes d'argent, les
 *  modificateurs du budget d'Activités, et si les placements en banque vérifient leur faillite. Lu par l'annonce de
 *  l'étape et par son application. LDB 22 l.36, l.52, l.87, l.111, l.115, l.123 */
export function denouementDuTirage(s: Jeu) {
  const heros = Object.keys(s.interlude?.perHero ?? {});
  return {
    pertes: pertesDArgentDuTirage(s),
    activites: heros.map((heroId) => ({ heroId, effets: activitesDeLaPeriode(s, heroId) })).filter((p) => p.effets.length),
    faillite: heros.some((heroId) => verificationDeFaillite(s, heroId)) && (s.bank ?? []).some((d) => d.kind === 'investir'),
  };
}

/** Ce qui prend les pertes du tirage. LDB 22 l.36 */
const SOURCE_DU_COUP_DU_SORT = () => ({ libelle: t('bourse.source.coupDuSort') });

/** Les entrées des pertes du dénouement `d` : les faits d'argent, puis les Activités ôtées. LDB 22 l.36 */
export function entreesDesPertes(s: Jeu, d: ReturnType<typeof denouementDuTirage>, cat: Catalogue = catalogueDuProcessus()): EntreeDuJournal[] {
  const heros = (heroId: string) => garanti(herosDeLInterlude(s).find((h) => h.id === heroId), heroId, 'héros de l’interlude');
  return [
    ...d.pertes.map(({ heroId, pct, brass }) => entreeDeFait(heros(heroId), { ...faitDArgent(heros(heroId), -brass), pct }, SOURCE_DU_COUP_DU_SORT())),
    ...d.activites.flatMap(({ heroId, effets }) => effets.map((m) => entreeDeFait(heros(heroId), { genre: 'activites', cible: heroId, camp: campOf(heros(heroId)), valeur: m.delta }, { libelle: libelleDuModificateur(m, cat) }))),
  ];
}

export interface EchoppeDInterlude {
  id: string;
  libelle: string;
  geste: GesteDuNoyau;
  refus: RaisonDuRefus | null;
}

/** L'accès marchand du groupe, utilisé aussi pour décider si la phase des achats a lieu : l'offre d'achat de chaque
 *  échoppe du lieu qui en a une (`echoppesAchetables`) et les offres d'interlude des établissements du lieu
 *  (`offresDInterlude`), prises par `prendreLOffre` sous le refus de la prise (`refusDeLaPrise`), et les capacités
 *  de commerce des PNJ de la scène. #5477 ; Lustria 86 l.34-40 */
export function echoppesDInterlude(s: Jeu): EchoppeDInterlude[] {
  const boutiques = echoppesAchetables(s).map(({ echoppe, offre }): EchoppeDInterlude => ({
    id: echoppe.id, libelle: echoppe.label, geste: { verbe: 'prendreLOffre', args: [echoppe.id, offre.id] }, refus: refusDeLaPrise(s, echoppe.id, offre.id),
  }));
  const offres = offresDInterlude(s).map(({ etablissement, offre }): EchoppeDInterlude => ({
    id: `${etablissement.id}/${offre.id}`, libelle: libelleDAction(offre), geste: { verbe: 'prendreLOffre', args: [etablissement.id, offre.id] },
    refus: refusDeLaPrise(s, etablissement.id, offre.id),
  }));
  const marchands = offresDeCommerceDeScene(s).map((o): EchoppeDInterlude => ({
    id: `scene/${o.id}`, libelle: o.libelle, geste: { verbe: 'jouerAction', args: [o.id, o.actionId] }, refus: null,
  }));
  return [...boutiques, ...offres, ...marchands];
}

/** Applique le dénouement des Événements et ouvre les achats s'il y a une échoppe accessible sur place.
 *  LDB 23 l.15 ; CRB 044 l.21-24 */
export function finishInterludeDraw(get: Get, set: Set): Applique {
  const tire = get().interlude;
  const sortie: Applique = [];
  if (!tire) return sortie;
  const { bienEnJeu: _, ...itl } = tire;
  set({ interlude: itl });
  const d = denouementDuTirage(get());
  const lines = sortie;
  lines.push(...entreesDesPertes(get(), d, get().catalogue));
  for (const { heroId, brass } of d.pertes) debitBourse(get, set, heroId, fromBrass(brass), { motif: 'interlude', source: SOURCE_DU_COUP_DU_SORT() });
  const perHero = { ...itl.perHero };
  const etatDuBudget = { interlude: itl };
  for (const { heroId } of d.activites) {
    const left = activitesNettes(etatDuBudget, heroId);
    perHero[heroId] = { ...perHero[heroId], left, granted: left };
  }
  if (d.faillite) {
    for (const dep of get().bank ?? []) {
      if (dep.kind === 'investir') pushStep(set, () => etapeDuDeBancaire(get, dep, 'faillite'), INTERLUDE_PURPOSE);
    }
  }
  const etat = get();
  const achats = echoppesDInterlude({ ...etat, interlude: { ...etat.interlude!, perHero } }).some((echoppe) => echoppe.refus === null);
  sortie.push(...fixerLaPhaseDInterlude(set, achats ? 'achats' : 'activities', perHero));
  return sortie;
}

/** Fixe la phase de l'intermède ; rend ce que dit le retrait des rabais qu'elle clôt. CRB 044 l.23 ; CRB 047 l.41 */
export function fixerLaPhaseDInterlude(set: Set, phase: 'achats' | 'activities', perHero?: InterludeState['perHero']): Applique {
  const rabais: Applique = [];
  set((s: Jeu & Partial<CatalogueDeLaPartie>) => {
    const courant = s.interlude!;
    const interlude = { ...courant, phase, perHero: perHero ?? courant.perHero };
    if (phase === 'achats') return { interlude };
    const titulaires = herosDeLInterlude(s).filter((h) => effetActif(h, EFFET_DU_RABAIS_D_INTERMEDE)).map((h) => h.id);
    return { ...sansRabaisDIntermede(s, titulaires, rabais, catalogueDu(s)), interlude };
  });
  return rabais;
}
