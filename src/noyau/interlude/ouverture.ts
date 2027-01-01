import { daterLesIngredients } from '../../engine/brassage';
import { herosDeLInterlude, herosPlaces, membresDeLaCompagnieDuGroupe, placeDuHeros } from '../compagnies';
import type { EtatDesParticipants } from '../compagnies';
import { touchActors } from '../combatOrParty';
import { ecrireActeur } from '../monde/combatants';
import type { Jeu } from '../etat';
import { entreeDeFait, faitDePossession, objetPossede } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { startCascade } from '../cascade';
import { jouerLaRangee } from '../rangeesDeTable';
import { rendreLesBetesGueries } from '../incidentsDeBetes';
import { depenserDesActivites, mettreEnAttente } from '../opsDIntermede';
import type { CascadeStep } from '../pendings/cascade';
import { conditionCtxDe } from '../bourseFlow';
import { lieuDuGroupe } from '../worldMap';
import { ecrireLesEntreprises, etablissementsDEntreprise, entreprisesPurgees } from '../entreprises';
import { evalCondition } from '../../engine/flowCore';
import { apportAtteint, avecLaBenediction, etablissementsBatis, niveauEnVue, structuresVacantes } from '../../engine/croissances';
import { cleDuNoeud } from '../../data/schemas/grammaire/lieu';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { recevoirLObjet } from '../../engine/items/reception';
import { unitesDeLObjet } from '../../engine/items/inventaire';
import { reglerLesGages } from '../gages';
import { dayIndex } from '../../engine/clock';
import { etapeDuRecalcul } from '../jaugesALaPorte';
import { purgeAdventureEffects } from '../entretien/horloge';
import { reglerLesJaugesDe } from '../entretien/journee';
import { tomberLesRuines } from '../ruines';
import { userLesMarques } from '../marques';
import { livrerLUnite } from '../commerceDesUnites';
import { objetDeLArticle } from '../merchantFlow';
import { catalogEntryOf, cleDeLUnite } from '../../engine/articles';
import type { UniteVendue } from '../../engine/articles';
import { activitesHorsAccueil } from '../verdictsDInterlude/tirage';
import { activiteDeLEdition, activiteDOuvrage } from '../verdictsDInterlude/accueil';
import { activitesNettes, periodeDeLInterlude } from '../verdictsDInterlude/cloture';
import { coutDeLActivite } from '../verdictsDInterlude/offre';
import { creationDArtefact } from '../../engine/activities';
import { campOf } from '../../engine/relations';
import { ecrireLeGrimoire, jetsDeLIdentite } from '../../engine/grimoire';
import { terminerLaSeance } from '../paieDesAmbitions';
import { amenager } from '../amenagements';
import { compterLesPertes, entretenirLesBiens } from '../biensDEntreprise';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Combatant } from '../../engine/types';
import { modeleDe } from '../../engine/modeleDeProgression';
import { applyHealWounds } from '../../engine/healing';
import { t as msg } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { sourceAuxFaces, pousseSi } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { nomDe } from '../../engine/nom';
import { entreeDeConsequencePerdue, entreeDeDonnee, entreeDeJalon, entreeDeRefus } from '../../engine/journal';
import type { EntreeDuJournal, RaisonDuRefus, SourceDuFait } from '../../engine/journal';
import { perdreLesConcoctions, etapesDeLaCommande, recevoirLOuvrage } from './ouvrages';
import { etapeDeLEffetDiffere } from './activiteConfiee';
import { estASolder, solderLExpedition } from '../expeditionFinancee';
import { etapeDeLExpedition, etapeSuivante, regionalDe, regionalStep } from './tirages';
import type { InterludeHeroState } from './etat';
import { budgetDActivites, activitesPassives, INTERLUDE_PURPOSE } from './budget';
import { etapesDesSuites, etapesDesVisites, etapesDesCiblesARenommer, purseStep } from './suites';
import { finishInterludeDraw } from './evenement';
import { periodeEnCours } from './periode';

/** Une commande passée au comptoir : un article, ou un ouvrage. */
type CommandeASolder = Extract<Jeu['pendingOrders'][number], { genre: 'commande' | 'ouvrage' }>;

/** Les `commandes` passées au comptoir prennent à l'interlude ouvert les Activités qu'elles doivent (`aSolder`) à qui les a passées, autant qu'il lui en reste ; les
 *  autres attendent le prochain. Rend celles qui n'en doivent plus. MyEdO/game#7875 */
function solderLesCommandes(get: Get, set: Set, commandes: readonly CommandeASolder[]): CommandeASolder[] {
  const cat = get().catalogue;
  return commandes.flatMap((o): CommandeASolder[] => {
    const h = garanti(herosDeLInterlude(get()).find((x) => x.id === o.heroId), o.heroId, 'commanditaire');
    const { id } = o.genre === 'commande' ? activiteDeLEdition(h, 'passerCommande', cat) : garanti(activiteDOuvrage(h, cat), h.id, 'Activité de l’ouvrage commandé');
    let du = o.aSolder ?? 0;
    for (; du > 0 && activitesNettes(get(), h.id) >= coutDeLActivite(get(), h.id, { id }); du--) depenserDesActivites(get, set, h.id, { id });
    const { aSolder: _, ...soldee } = o;
    mettreEnAttente(set, du ? { ...o, aSolder: du } : soldee);
    return du ? [] : [soldee];
  });
}

/** Pourquoi l'interlude ne s'ouvre pas : option éteinte (LDB 21 l.108), en combat, déjà ouvert, ou aucun héros vivant ;
 *  `null` s'il s'ouvre. Le verdict de l'effet `interlude`. PUR. */
export function refusDeLInterlude(s: Pick<Jeu, 'battle' | 'interlude'> & EtatDesParticipants & Partial<CatalogueDeLaPartie>): RaisonDuRefus | null {
  if (!regle('interlude-actif', catalogueDu(s))) return { motif: 'regleEteinte', regle: { id: 'interlude-actif' } };
  if (s.battle) return { motif: 'enCombat', effet: 'interlude' };
  if (s.interlude) return { motif: 'interludeDejaOuvert' };
  return herosDeLInterlude(s).some((h) => !h.dead) ? null : { motif: 'sansHerosVivant' };
}

/** Ouvre l'interlude : événements tirés et appliqués, commandes livrées, écran dédié ; refusé (`refusDeLInterlude`),
 *  il ne dit au journal que le combat. */
export function ouvrirLInterlude(get: Get, set: Set, weeks = 1): void {
  const etat = get();
  const cat = etat.catalogue;
  const refus = refusDeLInterlude(etat);
  if (refus) return void (refus.motif === 'enCombat' && get().ecrireAuJournal(entreeDeRefus(refus)));
  terminerLaSeance(get, set); // CRB 076 l.73 (maison, `moment-de-seance`)
  const w = Math.max(1, Math.floor(weeks));
  get().ecrireAuJournal(entreeDeJalon({ flux: 'interlude', moment: 'ouverture', semaines: w }));
  // CRB 044 l.25 ; CRB 101 l.13
  for (const { entree, compagnie } of reglerLesGages(get, set, dayIndex(periodeDeLInterlude(etat.gameTime, w, cat).reprise))) get().ecrireAuJournal(entree, compagnie);
  const lines: EntreeDuJournal[] = [];
  const party = herosDeLInterlude(get()).filter((h) => !h.dead);
  const periode = periodeEnCours(etat);
  if (!periode) {
    set({ entreDeuxAventures: { ouverte: etat.gameTime, perHero: {} } });
    // LDB 23 l.207, l.216, l.232 ; ses lignes sont déjà au journal.
    purgeAdventureEffects(get, set);
    // ADE3 09 l.15, l.115
    ecrireLesEntreprises(get, set, (es) => entreprisesPurgees(es, 'aventure'));
    // DSLF 060
    userLesMarques(get, set, 'aventure');
    // Lustria 87 l.15
    lines.push(...tomberLesRuines(get, set));
  }
  lines.push(...rendreLesBetesGueries(get, set)); // LSS 41 l.45
  // ADE3 06 l.42 ; ADE3 10 l.25
  for (const ref of etablissementsDEntreprise(get())) lines.push(...compterLesPertes(get, set, ref), ...amenager(get, set, ref), ...entretenirLesBiens(get, set, ref));
  // HEPG 16 l.15
  const recalculs: BuiltCascadeStep[] = [];
  if (!periode) for (const h of herosPlaces(get())) {
    if (!h.dead) lines.push(...reglerLesJaugesDe(h, etat.gameTime, (de) => pousseSi(recalculs, etapeDuRecalcul(`${de.kind}-${h.id}-${recalculs.length}`, h.id, de)), cat, 'aventure'));
  }
  for (const h of herosPlaces(get())) lines.push(...perdreLesConcoctions(h, cat));
  const blesses = membresDeLaCompagnieDuGroupe(get()).filter((h) => !h.dead && modeleDe(h).intermede.soinComplet && h.wounds.current < h.wounds.max);
  for (const h of blesses) applyHealWounds(h, h.wounds.max - h.wounds.current, lines, {}, cat); // CRB 044 l.19 ; CRB 101 l.17
  // Passer commande (LDB 23 l.180) : « L'objet sera achevé après votre prochaine aventure » —
  // les commandes du cycle précédent sont livrées à l'ouverture de CET interlude.
  const livraisons: CascadeStep[] = [];
  const expeditions: CascadeStep[] = [];
  const enAttente: Jeu['pendingOrders'] = [];
  const aSolder: CommandeASolder[] = [];
  const estEchu = (o: Extract<CommandeASolder, { genre: 'ouvrage' }>) => o.pretLe <= dayIndex(etat.gameTime);
  const achever = ({ heroId, objet, commande }: Extract<CommandeASolder, { genre: 'ouvrage' }>) =>
    commande && livraisons.push(...etapesDeLaCommande(heroId, objet, commande.artisans, sourceAuxFaces(new Map(Object.entries(commande.faces))).des, cat));
  const unitesLivrees: { hero: Combatant; unit: UniteVendue; source: SourceDuFait }[] = [];
  const differes: CascadeStep[] = [];
  const suivies: [Combatant, Parameters<typeof solderLExpedition>[3]][] = [];
  for (const [rang, o] of (get().pendingOrders ?? []).entries()) {
    const hero = party.find((h) => h.id === o.heroId);
    if (o.genre === 'differe') { // MyEdO/game#7489
      const place = placeDuHeros(get(), o.heroId);
      if (place?.ou === 'reserve' && !place.heros.dead) enAttente.push(o);
      else if (o.cancelFlag && etat.flags[o.cancelFlag]) continue;
      else if (hero) differes.push(etapeDeLEffetDiffere(hero, o, rang));
      else lines.push(entreeDeConsequencePerdue({ libelle: dataLabel(o.label) }, 'cible'));
      continue;
    }
    if (o.genre === 'ouvrage') { // ADE II 21 l.102, l.111
      if (hero && o.aSolder) { aSolder.push(o); continue; }
      const echu = hero && estEchu(o);
      if (echu && !o.commande) lines.push(recevoirLOuvrage(hero, o.objet, { kind: 'activite', id: creationDArtefact(cat).produitFini.id }, cat));
      else enAttente.push(o);
      if (echu) achever(o);
      continue;
    }
    if (o.genre === 'expedition') {
      if (periode || (o.suivi && !estASolder(get(), o.suivi))) enAttente.push(o); // Lustria 88 l.78 ; MyEdO/game#7026
      else if (hero && o.suivi) suivies.push([hero, { mise: o.mise, suivi: o.suivi }]);
      else if (hero) expeditions.push(etapeDeLExpedition(hero, o));
      continue;
    }
    if (!hero) continue;
    if (o.aSolder) { aSolder.push(o); continue; }
    const source = { entite: { kind: 'activite', id: activiteDeLEdition(hero, 'passerCommande', cat).id } } as const;
    const unit = catalogEntryOf(o.articleId, cat)?.unit;
    if (unit) { unitesLivrees.push({ hero, unit, source }); continue; }
    const ne = objetDeLArticle(o.articleId, get().forgerUnId, contexteDeNaissanceDObjet(hero, cat), undefined, cat);
    if (ne) {
      const it = ecrireLeGrimoire(ne, jetsDeLIdentite(ne.uid), cat);
      daterLesIngredients(it, get().gameTime, cat);
      recevoirLObjet(hero, it, cat);
      lines.push(entreeDeFait(hero, faitDePossession(hero, objetPossede(it, cat), unitesDeLObjet(it)), source));
    }
  }
  const perHero: Record<string, InterludeHeroState> = {};
  for (const h of party) {
    const refus = activitesHorsAccueil(h, get());
    const permises = refus?.activites;
    const { budget: left, devoirElfique: elfDuty, plafond } = budgetDActivites(h, w, permises, cat);
    if (refus) lines.push(entreeDeDonnee({ category: 'factions', id: refus.faction }, { nature: 'accueilRefuse', nom: nomDe(h), ...(refus.activites.length && { exceptions: true }) }));
    perHero[h.id] = { left, granted: left, revenueBrass: 0, ...structuredClone(periode?.perHero[h.id]), ...(permises && { activitesPermises: permises }), ...(elfDuty && { elfDuty }), ...(plafond !== undefined && { plafond }) };
    if (elfDuty) lines.push(entreeDeFait(h, { genre: 'activites', cible: h.id, camp: campOf(h), valeur: -1 }, { entite: modeleDe(h).intermede.devoirElfique.source })); // LDB 23 l.52-54 ; CRB 048 l.35
    for (const { delta, entite } of activitesPassives(h, cat)) lines.push(entreeDeFait(h, { genre: 'activites', cible: h.id, camp: campOf(h), valeur: delta }, entite && { entite })); // DPG 34 l.243
  }
  const regional = periode ? undefined : regionalDe(party, get());
  const { ouverte: _, perHero: __, ...deLaPeriode } = structuredClone(get().entreDeuxAventures!);
  set({ interlude: { semaines: w, phase: 'tirage', perHero, ...deLaPeriode, ...(regional ? { regional } : {}) }, bank: get().bank ?? [], pendingOrders: enAttente, screen: 'interlude', compagnies: ecrireActeur(get(), blesses.map((h) => h.id), (h) => h).compagnies });
  for (const o of solderLesCommandes(get, set, aSolder)) if (o.genre === 'ouvrage' && estEchu(o)) achever(o);
  for (const [hero, o] of suivies) lines.push(...solderLExpedition(get, set, hero, o));
  lines.push(...jouerLesSejours(get, set));
  for (const l of lines) get().ecrireAuJournal(l);
  // Le dé d'Événement de CHAQUE héros est une étape à TABLE, poussée NON RÉSOLUE (#1426) : aucun
  // effet ne lui est appliqué avant que SON dé ne tombe, et il tombe au RANG de l'étape (jamais à
  // l'appel). Ce qu'il advient de l'étape appartient au socle (`cascade.poserLeCurseur`) : une
  // fenêtre pour le siège qui tient le héros, une résolution d'office si nul siège ne le tient — et
  // l'option « Dés fixés » n'y ajoute que la POSE. L'événement régional ouvre la séquence (CRB 044 l.21-22), le
  // dénouement de GROUPE la ferme. Seule la première étape s'ouvre ici : chaque suivante se juge à son rang, poussée par le
  // dénouement de la précédente (`pousserLEvenementSuivant`, ADE3 09 l.5).
  const premiere = get().reglageDuTour?.sansEvenements ? undefined : etapeSuivante(get(), 0);
  const suites = [...etapesDesSuites(get, set, party), ...etapesDesVisites(party, cat), ...etapesDesCiblesARenommer(get, party, cat)];
  const steps: CascadeStep[] = [...recalculs, ...livraisons, ...expeditions, ...differes, ...(regional ? [regionalStep(regional.tableId, cat)] : []), ...suites, ...(premiere ? [premiere] : [])];
  // Une période où rien ne se tire n'ouvre aucune fenêtre. MyEdO/game#7875
  if (steps.length || unitesLivrees.length) startCascade(get, set, { title: msg('if.drawTitle'), icon: 'navigation/des', purpose: INTERLUDE_PURPOSE, steps: [...steps, purseStep()] });
  else get().ecrireAuJournal(finishInterludeDraw(get, set));
  // Le dé de ce que la vente a appris à l'animal s'ajoute à la séquence ouverte (`resoudreLeDressage`). ADE3 69 l.13
  for (const { hero, unit, source } of unitesLivrees) {
    const { uid, appris } = livrerLUnite(get, set, unit, hero.id, INTERLUDE_PURPOSE);
    const nom = dataLabel(garanti(catalogEntryOf(cleDeLUnite(unit), cat), unit.id, 'unité livrée').label);
    for (const e of [entreeDeFait(hero, faitDePossession(hero, { possession: { id: uid, nom } }, 1), source), ...appris]) get().ecrireAuJournal(e);
  }
  set(touchActors(get()));
}

/** Les séjours que vaut l'interlude ouvert au lieu où se tient le groupe : pour chaque établissement bâti en fonction du
 *  lieu, la rangée `auSejour` de son niveau atteint (`apportAtteint`), la Bénédiction de l'établissement nommée dans ses ops
 *  (`avecLaBenediction`), jouée une fois par `jouerLaRangee` sur les participants quand son `when` est vrai au lieu, toutes
 *  évaluées avant d'en jouer aucune ; ce qu'elle vaut pour la prochaine aventure se donne une fois par période à chacun
 *  (`InterludeHeroState.sejours`). Rend les lignes du journal. Lustria 86 l.82, l.90, l.100 */
function jouerLesSejours(get: Get, set: Set): EntreeDuJournal[] {
  const ici = lieuDuGroupe(get());
  const ctx = conditionCtxDe(get());
  if (!ici || !ctx.monde) return [];
  const cat = ctx.monde.cat;
  const vacants = structuresVacantes(ici, ctx.monde);
  const dus = etablissementsBatis(ici, (ici.services ?? []).map((sv) => sv.kind.id), cat).flatMap((sv) => {
    const sorte = entreeDe('lieuxServices', sv.kind.id, cat);
    const sejour = vacants.has(sv.id) ? undefined : apportAtteint(sorte?.niveaux, niveauEnVue(ctx.monde!, ici.id, sv), 'auSejour');
    const ops = sv.benediction ? avecLaBenediction(sejour?.ops ?? [], sv.benediction.id, sv.dieu?.id) : sejour?.ops ?? [];
    return sejour && (!sejour.when || evalCondition(sejour.when, ctx, cat)) ? [{ cle: cleDuNoeud({ lieu: ici.id, etablissement: sv.id }), label: sv.label ?? sorte?.label, ops }] : [];
  });
  const { interlude } = get();
  const heros = get().party.filter((h) => !h.dead && interlude?.perHero[h.id]);
  const lignes = dus.flatMap(({ cle, label, ops }) => {
    const [deja, neufs] = [true, false].map((l) => heros.filter((h) => (interlude?.perHero[h.id].sejours?.includes(cle) ?? false) === l));
    return [...jouerLaRangee(get, set, { label, ops }, neufs, 'chaqueHeros'), ...jouerLaRangee(get, set, { label, ops: ops.filter((o) => !('pourLaProchaineAventure' in o)) }, deja, 'chaqueHeros')];
  });
  set((s) => ({ interlude: s.interlude && { ...s.interlude, perHero: Object.fromEntries(Object.entries(s.interlude.perHero).map(([id, st]) => [id, dus.length && heros.some((h) => h.id === id) ? { ...st, sejours: [...new Set([...st.sejours ?? [], ...dus.map(({ cle }) => cle)])] } : st])) } }));
  return lignes;
}
