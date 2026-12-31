import { atelierDuHeros, materielDuBrassage, voieDeBrassage } from '../../engine/brassage';
import { testsDeLActivite } from '../../engine/equipageDEtape';
import type { PorteurDuFlow } from '../pendings/dialogue';
import { aggregateBatchRolls } from '../agregatDeBande';
import { herosDeLInterlude } from '../compagnies';
import { touchActors } from '../combatOrParty';
import { ecrireActeur, ecrireLePorteur } from '../monde/combatants';
import type { Jeu } from '../etat';
import { entreeDeFait, faitDAcquis, faitDeConnaissance, faitDObjet, quiSApprennent } from '../../engine/faits';
import type { ConnaissanceDObjet } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { isImpressiveSuccess, isImpressiveFailure, isAstoundingSuccess, isAstoundingFailure } from '../../engine/paliersDeTest';
import { ECHEC_SANS_JET, estJete } from '../../engine/tests';
import { jouerLesOpsDuMonde } from '../opsDuMonde';
import { estOpDuMonde } from '../../engine/famillesDOps';
import { drainPendingLog } from '../effets/journal';
import { jouerDesOps } from '../effets/ops';
import { resoudreLeDressage } from '../dressage';
import { chantierDe, cumulerLOuvrage, depenserDesActivites, differerALaCloture } from '../opsDIntermede';
import type { Cloture, SoupconDObjet } from '../pendings/cloture';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { CascadeApplier } from '../cascade';
import { PA_PER_SC } from '../../engine/money';
import { prixDeLEtape } from '../bourseFlow';
import { lieuDuGroupe } from '../worldMap';
import { modDeLAtelier, sourceDuHeros } from '../entreprises';
import { objetTenu } from '../../engine/items/gabarit';
import {
  estDActivation,
  estEvidente,
  identifierLObjet,
  porteUneAura,
  reconnaitreLesEvidentes,
  soupconner,
  toutApprendre,
} from '../../engine/items/connaissance';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { paARendre, remettreEnEtat } from '../../engine/repair';
import { parseRefKey } from '../../engine/careerSlots';
import { joursParSemaine } from '../../engine/clock';
import { refuseSi } from '../verrousDeFiche';
import { progresDeLaSeance } from '../progresEtendu';
import { activiteDuVerbe } from '../verdictsDInterlude/accueil';
import { ciblesDActivite } from '../verdictsDInterlude/artefact';
import { refusDeConfirmerLActivite } from '../verdictsDInterlude/confirmation';
import { opsDeReussite } from '../verdictsDInterlude/cibles';
import { revenusDeLaPeriode, refusDeRevenus, sansLeTirageDesRevenus, dansLaCarriere } from '../verdictsDInterlude/revenus';
import { interditsIci } from '../verdictsDInterlude/periode';
import { bonusDesEchecs, soutienDInterlude, carriereDesRevenus } from '../verdictsDInterlude/voiesDuTest';
import type { PriseDesRevenus } from '../verdictsDInterlude/revenus';
import { activityById, matchOutcomes, RESOLVER_OWNER } from '../../engine/activities';
import type { ActivityDef, ActivityResolver } from '../../engine/equipageDEtape';
import type { OutcomeBand, ResolverOf } from '../../engine/activities';
import { campOf } from '../../engine/relations';
import { applyOps } from '../../engine/ops';
import { entreeSansObjet, reussiteSansObjet } from '../../engine/ops/sansObjet';
import { gelerOpsCtx } from '../../engine/ops/contexte';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { issueDeMarge, issueDeTest } from '../../engine/issueDeTest';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { subirLEnergieEtrangere } from '../combat/contrecoupDuSort';
import { energieDe } from '../../engine/energieEtrangere';
import { cleDuSortAApprendre } from '../depenseDePx';
import { depenserPx, jouerAchatDeProgression } from '../progressionDuHeros';
import { jouerLesSuitesDuGain } from '../gainsDEntreprise';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { getTestPolicy } from '../../engine/testPolicy';
import type { Combatant, ItemInstance, EffectSource } from '../../engine/types';
import { qualitesDeLObjet } from '../../engine/qualities/dispatch';
import { t } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { bandRowOfStep } from '../bandes';
import { pushDie } from '../etapesSansTest';
import { stepDetail } from '../libellesDeJet';
import { nomDe } from '../../engine/nom';
import { entreeDeNarration, entreeDeCompte } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { paireDeLArtefact, etapesDuProduitFini, porterLePlan, seanceDeLOuvrage } from './ouvrages';
import type { ResolverResult } from './revenus';
import { gagnerLesRevenus, regagnerUnStandingAuxRevenus, compteCommeLesRevenus, mecenatPayout } from './revenus';
import type { ActiviteJetee } from './activite';
import type { InterludeHeroState } from './etat';
import { activitySource, heroState } from './activite';
import { apprendreLeTalent, payerLeTuteur } from './entrainement';
import { depenserPourLaReputation, FOULE_ACQUISE } from './reputation';
import { INTERLUDE_PURPOSE } from './budget';
import { openCatalogActivity } from './catalogue';

/** Verse à l'artefact le DR le plus faible des deux Tests de sa séance, puis joue la conséquence de la bande de son Activité ;
 *  à sa cible, les deux Tests du produit fini la suivent, au Savoir et au Métier des mêmes créateurs. ADE II 21 l.94-104 ;
 *  DPG 33 l.49 */
export const appliquerLaSeance: CascadeApplier = (get, set, step, _hero, sctx) => {
  const paire = paireDeLArtefact(step, sctx);
  if (!paire) return {};
  const cat = get().catalogue;
  const vise = { ouvrageDe: garanti(step.meta?.ouvrageDe, step.id, 'héros de l’artefact'), chantier: garanti(step.meta?.chantier, step.id, 'artefact en cours') };
  const chantier = chantierDe(get, { heroId: vise.ouvrageDe, uid: vise.chantier });
  const { fait, cible } = chantier.ouvrage;
  const jet = aggregateBatchRolls(paire.map(bandRowOfStep), 'tous');
  const { total, done, echoue } = progresDeLaSeance(jet, paire.map(({ result }) => result), fait, cible, cat);
  const applique = [cumulerLOuvrage(chantier, total, echoue, cat)];
  set(touchActors(get()));
  if (!done) {
    const def = garanti(activityById(chantier.ouvrage.activite, cat), chantier.ouvrage.activite, 'Activité de l’artefact');
    const issue = issueDeTest(ECHEC_SANS_JET, { gagne: jet.success, net: jet.sl }, cat);
    const suites = matchOutcomes(def, { issue, roll: null }, cat).flatMap(({ consequence }) => consequence ?? []);
    return { applique, ...(suites.length ? { suite: [suiteDeLIssue(suites, def, vise.ouvrageDe, issue, vise.chantier === undefined ? {} : { ouvrage: vise.chantier })] } : {}) };
  }
  const insert = etapesDuProduitFini(vise, step.icon, (role, { label }) => {
    const jete = garanti(paire[role === 'savant' ? 0 : 1], role, 'Test du créateur');
    const actor = garanti(herosDeLInterlude(get()).find((x) => x.id === jete.actorId), role, 'créateur de l’artefact');
    const test = garanti(jete.teste, role, 'Test du créateur');
    return { actor, test, titre: dataLabel(label), mods: [...[modDeLAtelier(get(), actor.id, test) ?? []].flat(), ...soutienDInterlude(get(), actor, test)] };
  }, cat);
  return { applique, insert };
};

/** Les Revenus de `h` (`gagnerLesRevenus`) : ils maintiennent le rang
 *  (`didRevenus`), rendent un Standing perdu aux devoirs du rang, lèvent l'interdit d'une autre ville
 *  (`Combatant.revenusInterditsAux`), et acquièrent les Activités que la période leur fait
 *  valoir. LDB 23 l.189-191 ; CRB 048 l.19 ;
 *  CRB 046 l.49 ; ADE3 06 l.40 ; ADE3 09 l.31 ; Salzenmund 71 l.96 */
function prendreLesRevenus(get: Get, set: Set, h: Combatant, pct: number, prise: PriseDesRevenus): ResolverResult {
  const cat = get().catalogue;
  const { lines } = gagnerLesRevenus(get, set, h, pct, prise);
  const parEvenement = revenusDeLaPeriode(get(), dansLaCarriere(h, prise.gain?.carriere), prise.sourceId);
  lines.push(...regagnerUnStandingAuxRevenus(h, cat));
  if (h.revenusInterditsAux && lieuDuGroupe(get())) h.revenusInterditsAux = interditsIci(get(), h);
  // Les Activités que la période fait valoir aux Revenus : leur réussite est acquise. CRB 046 l.49
  for (const id of parEvenement.effets.flatMap((m) => m.activitesComptees ?? [])) {
    const comptee = garanti(activityById(id, get().catalogue), id, 'Activité comptée aux Revenus');
    lines.push(...jouerLesOpsDIssue(get, set, h, opsDeReussite(comptee) ?? [], comptee, issueDeMarge(0)));
  }
  return { lines, patch: { didRevenus: true } };
}

/** Les Revenus que vaut l'Activité `pa` pour le héros dont la carrière la compte comme telle (`compteCommeRevenus`) :
 *  toute la part sur une réussite de l'Activité, la moitié sur son échec ; rien pour un autre héros. CRB 048 l.131, l.153 */
function revenusDeLActivite(get: Get, set: Set, pa: ActiviteJetee, h: Combatant, reussie: boolean): ResolverResult {
  const def = activityById(pa.activityId, get().catalogue);
  return compteCommeLesRevenus(def, h) ? prendreLesRevenus(get, set, h, reussie ? 100 : 50, { gain: { carriere: h.career, reussi: reussie } }) : { lines: [] };
}

/** Ce résolveur appartient-il à la famille INTERLUDE (`RESOLVER_OWNER`) ? */
const ownedByInterlude = (r: ActivityResolver): r is ResolverOf<'interlude'> => RESOLVER_OWNER[r] === 'interlude';

/** Dispatch des résolveurs BESPOKE d'issue d'Activité (`ActivityDef.resolver` + bandes `resolver`) —
 *  chacun RÉUTILISE une logique PURE existante et implémente la règle RAW vérifiée. Le `patch` porte
 *  les deltas d'état d'interlude (le `set` final est fait par `appliquerLActivite`). FERMÉ sur le
 *  sous-ensemble POSSÉDÉ par l'interlude (`RESOLVER_OWNER`) : un résolveur d'une autre famille qui
 *  arriverait ici est une erreur de routage, elle CRIE. */
function runActivityResolver(get: Get, set: Set, resolver: ActivityResolver, pa: ActiviteJetee, h: Combatant, st: InterludeHeroState, bande?: Pick<OutcomeBand, 'payoutPct'>): ResolverResult {
  if (!ownedByInterlude(resolver)) {
    throw new Error(`résolveur ${resolver} (famille ${RESOLVER_OWNER[resolver]}) invoqué par le dispatch d'INTERLUDE`);
  }
  const cat = get().catalogue;
  const def = garanti(activityById(pa.activityId, cat), pa.activityId, 'Activité du catalogue');
  switch (resolver) {
    case 'dressageAnimal': {
      if (!pa.success || !pa.dressage) return { lines: [] };
      return { lines: resoudreLeDressage(get, set, h, pa.dressage, 'interlude', joursParSemaine(cat)) };
    }
    case 'income': {
      // Revenus : le gain du Statut à la part de la bande (`payoutPct`), crédité après le gaspillage ; une autre Activité
      // à `income` qui compte son propre Statut (`statut`) n'en a que le gain, sauf à compter comme les Revenus ; les Revenus par une Source de
      // l'Entreprise du héros, au Statut de la Source, la Source notée pour son repos. LDB 08 l.110-118 ; LDB 23 l.189 ;
      // CRB 048 l.143-155 ; Lustria 88 l.49-52 ; ADE3 06 l.40 ; ADE3 18 l.27 ; ADE3 19 l.25
      const pct = bande?.payoutPct ?? 100;
      const gain = { carriere: carriereDesRevenus(h, pa.identite, cat), reussi: pa.success, parTalent: pa.parTalent };
      if (def.statut) return compteCommeLesRevenus(def, h) ? prendreLesRevenus(get, set, h, pct, { statut: def.statut, gain }) : gagnerLesRevenus(get, set, h, pct, { statut: def.statut });
      const source = sourceDuHeros(get(), h.id, pa.sourceId);
      const emprunt = pa.identite === undefined ? undefined : { ...garanti(entreeDe('careerLevels', pa.identite, cat), pa.identite, 'identité').statut, impose: true } as const;
      const revenus = prendreLesRevenus(get, set, h, pct, source ? { statut: source.statut, sourceId: source.id } : { statut: emprunt, gain });
      if (!source) return revenus;
      return { ...revenus, lines: [...revenus.lines, ...jouerLesSuitesDuGain(get, set, h, source.id)], patch: { ...revenus.patch, sourcesDeRevenus: [...st.sourcesDeRevenus ?? [], source.id] } };
    }
    case 'learnTalent': {
      // Apprentissage particulier (LDB 23 l.64-70) : « Sur un succès, vous avez appris le Talent. Sinon,
      // vous avez échoué […] et gagnez un modificateur de +10 pour chaque tentative ratée » ; « dépensant
      // en vain des PX et de l'argent » → argent du tuteur ET PX consommés MÊME sur échec.
      const cle = pa.talent;
      if (!cle) return { lines: [] };
      // Tuteur payé dans TOUS les cas — débité APRÈS l'écriture des PX (`depenserPx`) : la Bourse se lit
      // sur l'acteur écrit (`actorIn`).
      const tuteur = garanti(prixDeLEtape(get(), pa, h.id), cle, 'prix du tuteur');
      const sourceDuTuteur = { entite: activitySource(pa) };
      if (pa.success) {
        // Achat jugé avant la confirmation (`refusDeConfirmerLActivite`) : sans Talent acquis, rien n'est débité.
        const ligne = apprendreLeTalent(get, set, h, cle, tuteur, sourceDuTuteur);
        if (ligne && h.echecsDApprentissage?.[cle]) set((s) => ecrireLePorteur(s, h.id, ({ echecsDApprentissage: { [cle]: _, ...autres } = {}, ...c }) => ({ ...c, echecsDApprentissage: autres })));
        return { lines: ligne ? [ligne] : [] };
      }
      depenserPx(get, set, h.id, (lu) => ({ ...lu, xp: Math.max(0, (lu.xp ?? 0) - (pa.xpCost ?? 0)) }), sourceDuTuteur); // PX perdus en vain (échec)
      const echecs = (h.echecsDApprentissage?.[cle] ?? 0) + 1;
      set((s) => ecrireLePorteur(s, h.id, (c) => ({ ...c, echecsDApprentissage: { ...c.echecsDApprentissage, [cle]: echecs } })));
      payerLeTuteur(get, set, h.id, tuteur, sourceDuTuteur);
      return { lines: [entreeDeCompte({ flux: 'interlude', quoi: 'apprentissageRate', par: { id: h.id, nom: nomDe(h) }, talent: parseRefKey(cle), bonus: bonusDesEchecs(echecs) })] };
    }
    case 'reparationDArmure': {
      // ADE3 24 l.26-30 ; ADE3 22 l.27
      const travail = ciblesDActivite(get(), h, def).armures.find((x) => x.cle === pa.itemUid);
      if (!travail || !pa.success || pa.sl <= 0) return { lines: [] };
      const { item, pour } = travail;
      const total = paARendre(item, cat, pour);
      const pointsRendus = Math.min(total, pa.sl);
      remettreEnEtat(item, cat, pointsRendus, pour);
      recomputeLoadout(h, cat);
      const activite = activitySource(pa);
      const fait = pour
        ? faitDObjet(h, objetTenu(item), 'ajustee', pointsRendus, pointsRendus < total ? { reste: total - pointsRendus } : {})
        : faitDObjet(h, objetTenu(item), 'reparee', pointsRendus);
      return { lines: [entreeDeFait(h, fait, { entite: activite })] };
    }
    case 'identify': {
      // ADE II 21 l.43-52 ; paliers du cœur, CRB 024 l.97-108
      const { paliers } = getTestPolicy(cat);
      const it = (h.items ?? []).find((i) => i.uid === pa.itemUid);
      if (!it) return { lines: [] };
      const activite = activitySource(pa);
      const apprend = (x: ConnaissanceDObjet) => {
        recomputeLoadout(h, cat);
        return { lines: [entreeDeFait(h, faitDeConnaissance(h, objetTenu(it), x), { entite: activite })] };
      };
      if (isImpressiveSuccess(pa.success, pa.sl, paliers)) { // ADE II 21 l.45-46
        return apprend(toutApprendre(it, cat));
      }
      if (pa.success) { // ADE II 21 l.47-48
        const minime = pa.sl < paliers.normal;
        return apprend({ issue: 'identifiee', valeur: 1, ...quiSApprennent(identifierLObjet(it, h, cat, (_q, rang) => minime && rang === 0)) });
      }
      const { apprises } = quiSApprennent(reconnaitreLesEvidentes(it, h, cat)); // ADE II 21 l.49-52
      const reconnues = apprises ? apprend({ issue: 'reconnues', valeur: 1, apprises }).lines : [];
      if (isImpressiveFailure(pa.success, pa.sl, paliers)) { // ADE II 21 l.51-52
        return { lines: [...reconnues, ...seMeprendre(get, set, h, { objet: it.uid, activite, nombre: isAstoundingFailure(pa.success, pa.sl, paliers) ? 2 : 1, soupcons: [] })] };
      }
      if (pa.sl <= -2) return { lines: [...reconnues, ...apprend({ issue: 'meprise', valeur: 0 }).lines] }; // ADE II 21 l.50
      return { lines: reconnues }; // ADE II 21 l.49
    }
    case 'masterWeapon': {
      const it = (h.items ?? []).find((i) => i.uid === pa.itemUid);
      if (!it?.trappingId) return { lines: [] };
      const maitrisee = it.trappingId;
      set((s) => ecrireLePorteur(s, h.id, (c) => ({ ...c, masteredWeapons: [...new Set([...(c.masteredWeapons ?? []), maitrisee])] })));
      const activite = activitySource(pa);
      return { lines: [entreeDeFait(h, faitDAcquis(h, { quoi: 'maitrise', objet: objetTenu(it) }, false), { entite: activite })] };
    }
    case 'identifyByResearch': {
      // ACE 93 l.33-42 ; paliers du cœur, CRB 024 l.97-108
      const it = ciblesDActivite(get(), h, def).artefacts.find((i) => i.uid === pa.itemUid);
      if (!it) return { lines: [] };
      const activite = activitySource(pa);
      const apprend = (x: ConnaissanceDObjet) => {
        recomputeLoadout(h, cat);
        return { lines: [entreeDeFait(h, faitDeConnaissance(h, objetTenu(it), x), { entite: activite })] };
      };
      if (pa.sl >= getTestPolicy(cat).paliers.impressionnant) {
        return apprend(toutApprendre(it, cat));
      }
      if (pa.success) {
        const apprises = identifierLObjet(it, h, cat, (q) => estDActivation(q, cat));
        if (porteUneAura(it, cat)) it.magicKnown = true;
        return apprend({ issue: 'identifiee', valeur: 1, ...quiSApprennent(apprises) });
      }
      return { lines: [] };
    }
    case 'memorizeDiscount': {
      if (!pa.spellId) return { lines: [] };
      // ACE 93 l.55
      jouerAchatDeProgression(get, set, { verbe: 'acheterLeSort', args: [h.id, pa.spellId] }, { discountXp: Math.max(0, pa.sl) * 100 });
      return { lines: [] };
    }
    case 'combatTraining': {
      // Entraînement au Combat (LDB 23 l.203-207) : « sur un succès, vous pouvez inverser un Test de
      // la Compétence associée une fois pendant votre prochaine aventure » — jeton d'inversion SCOPÉ
      // (op existant, MÊME canal que « Observer une cible »).
      const competence = pa.teste.skill;
      if (!competence || !pa.success) return { lines: [] };
      return { lines: applyOps(h, [{ op: 'grantReverseToken', skill: competence }], { idNeuf: get().forgerUnId, auteurId: null, label: pa.label, source: activitySource(pa), catalogue: cat }) };
    }
    case 'punchausen': {
      // AA 85 l.44-48
      const competence = pa.teste.skill;
      if (!pa.success || !competence) return { lines: [] };
      const ops: GameOp[] = [{ op: 'grantReverseToken', skill: competence }, { op: 'money', montant: { brass: { times: { of: { dice: { n: 2, sides: 10 } }, facteur: PA_PER_SC } } } }];
      return { lines: jouerDesOps(get, set, h, ops, { idNeuf: get().forgerUnId, auteurId: null, label: pa.label, source: activitySource(pa), catalogue: cat }) };
    }
    case 'reputation': {
      const entite = activitySource(pa);
      return depenserPourLaReputation(get, set, h, pa.costBrass ?? 0,
        isAstoundingSuccess(pa.success, pa.sl, getTestPolicy(cat).paliers) ? 2 : pa.success ? 1 : isAstoundingFailure(pa.success, pa.sl, getTestPolicy(cat).paliers) ? -1 : 0,
        { entite });
    }
    case 'dissensionScout': {
      // Semer la dissension (LDB 23 l.234-246), 1ʳᵉ des DEUX Activités requises : Ragot Accessible
      // pour repérer les personnalités influentes du coin — débloque la 2ᵉ Activité (Charme) CETTE
      // interlude ; aucun effet mécanique en soi (pas de GameOp : la 2ᵉ Activité seule agit).
      if (!pa.success) {
        const revenus = revenusDeLActivite(get, set, pa, h, false);
        return { lines: revenus.lines, patch: { ...revenus.patch } };
      }
      return { lines: [], patch: { dissensionReady: true } };
    }
    case 'dissensionEmeute': {
      // LDB 23 l.240-246 ; CRB 048 l.133-137
      const revenus = revenusDeLActivite(get, set, pa, h, pa.success);
      const cible = pa.designee;
      const gagnes = pa.success && cible ? applyOps(h, FOULE_ACQUISE.map((effet) => ({ op: 'effetDurable', effet, target: cible, pourLaProchaineAventure: 'pendant' })), { idNeuf: get().forgerUnId, auteurId: null, label: pa.label, source: activitySource(pa), catalogue: cat }) : [];
      return { lines: [...revenus.lines, ...gagnes], patch: { ...revenus.patch, dissensionReady: false } };
    }
    case 'invention': {
      // Plan d'une invention : CRB 048 l.165, l.169
      const id = garanti(pa.invention, h.id, 'invention du Plan');
      const bonus = Math.max(0, pa.sl);
      if (pa.success) porterLePlan(get, h, def, id, bonus);
      const plan = { genre: 'ouvrage', cible: h.id, camp: campOf(h), ouvrage: { id }, etape: 'planifie' } as const;
      return { lines: [entreeDeFait(h, pa.success ? { ...plan, valeur: 1, bonus } : { ...plan, valeur: -1 })] };
    }
    // Résolveurs d'interlude SANS branche ici : leur issue est produite en amont (`entrainement` par
    // `entrainementStart`, `mecenat` par `bankDeposit`/`bankWithdraw` ; `knowledgeResearch` est gaté à
    // l'ouverture, son issue vient de ses bandes `outcomes` ; les Activités que joue un verbe hors du catalogue :
    // `changerDeCarriere`, `commanderLObjet`, `solderLaFaveur`, `ouvrirLeRituel` ; `evasion`, son Test étendu par `ouvrirLEvasion` ; `amende`, par `payerLAmende`). Cas ÉNUMÉRÉS, jamais un `default` qui avale.
    case 'entrainement':
    case 'mecenat':
    case 'knowledgeResearch':
    case 'passageDeNiveau':
    case 'changementDeCarriere':
    case 'commande':
    case 'rachatDeFaveur':
    case 'ritualFocus':
    case 'evasion':
    case 'amende':
      return { lines: [] };
    default: {
      const jamais: never = resolver;
      throw new Error(`résolveur d'interlude non dispatché : ${String(jamais)}`);
    }
  }
}

/** Les Particularités du catalogue (sous-type `particularite`) que `item` ne porte pas, ni en propre ni de famille, hors
 *  `deja` et celles que `c` verrait (`estEvidente`). ADE II 21 l.49-52 */
function particularitesASoupconner(item: ItemInstance, c: Combatant, deja: readonly string[], cat: Catalogue): string[] {
  const exclues = new Set([...qualitesDeLObjet(item, cat).map((r) => r.id), ...deja]);
  return collectionDuCatalogue('qualities', cat).filter((q) => q.subType === 'particularite' && !exclues.has(q.id) && !estEvidente(q.id, c, cat)).map((q) => q.id);
}

/** `h` se méprend sur l'objet étudié (`etude`) : un dé désigne chaque Particularité qu'il lui prête à tort, la seule
 *  candidate sans dé ; toutes désignées, l'objet les porte et l'entrée rendue le dit. ADE II 21 l.51-52 */
export function seMeprendre(get: Get, set: Set, h: Combatant, etude: SoupconDObjet): EntreeDuJournal[] {
  const item = garanti(h.items?.find((i) => i.uid === etude.objet), etude.objet, 'objet étudié');
  const { activite, soupcons } = etude;
  const parmi = soupcons.length < etude.nombre ? particularitesASoupconner(item, h, soupcons, get().catalogue) : [];
  if (parmi.length === 1) return seMeprendre(get, set, h, { ...etude, soupcons: [...soupcons, parmi[0]] });
  if (parmi.length) {
    pushDie(set, {
      id: `qualiteDObjet-${h.id}`, kind: 'qualiteDObjet', actorId: h.id, icon: 'navigation/des',
      label: stepDetail(t('step.qualiteDObjet'), dataLabel(item.label)), spec: { n: 1, sides: parmi.length },
      meta: { etude: { ...etude, parmi } },
    }, INTERLUDE_PURPOSE);
    return [];
  }
  const [premier, ...autres] = soupcons.map((id) => ({ id }));
  soupconner(item, soupcons);
  return [entreeDeFait(h, faitDeConnaissance(h, objetTenu(item), { issue: 'meprise', valeur: 0, ...(premier ? { soupcons: [premier, ...autres] } : {}) }), activite ? { entite: activite } : undefined)];
}

/** Reprend les Revenus de `c` : rejugés (`refusDeRevenus`) sans l'interdit de ville que leur tirage vient de poser, qui ne
 *  vaut que pour les suivants, puis ouverts. Salzenmund 71 l.69, l.96 */
export function reprendreLesRevenus(get: Get, set: Set, c: Extract<Cloture, { verbe: 'reprendreLesRevenus' }>): void {
  const def = garanti(activityById(c.activite, get().catalogue), c.activite, 'Activité de Revenus');
  if (refuseSi(get, set, (s) => refusDeRevenus({ ...s, ...ecrireActeur(s, c.heroId, (h) => ({ ...h, revenusInterditsAux: undefined })) }, c.heroId, def))) return;
  openCatalogActivity(get, set, c.heroId, def, {});
}

/** Le patch qui retire à `h` les modificateurs du tirage de ses Revenus une fois ceux-ci pris (`sansLeTirageDesRevenus`).
 *  Salzenmund 71 l.69 */
function leverLeTirage(s: Jeu, h: Combatant, cat: Catalogue): Pick<Jeu, 'interlude'> {
  const st = s.interlude?.perHero[h.id];
  return { interlude: s.interlude && st?.modificateurs
    ? { ...s.interlude, perHero: { ...s.interlude.perHero, [h.id]: { ...st, modificateurs: sansLeTirageDesRevenus(st.modificateurs, h, cat) } } }
    : s.interlude };
}

/** Joue sur `h` les ops d'issue `ops` de l'Activité `def` sous l'issue `issue` : une issue sans objet se DIT (`applyOps` la tait),
 *  le reste suit le chemin d'une feuille (`jouerDesOps`). Rend les lignes du journal. ACE 93 l.15 */
function jouerLesOpsDIssue(get: Get, set: Set, h: Combatant, ops: GameOp[], def: ActivityDef, issue: IssueDeTest): EntreeDuJournal[] {
  const source: EffectSource = { kind: 'activite', id: def.id };
  const lines: EntreeDuJournal[] = [];
  const sansObjet = reussiteSansObjet(h, ops, { issue, source });
  if (sansObjet) lines.push(entreeSansObjet(h, sansObjet));
  lines.push(...jouerDesOps(get, set, h, ops, { idNeuf: get().forgerUnId, auteurId: null, label: def.label, source, issue, catalogue: get().catalogue }));
  return lines;
}

/** La clôture qui joue les `suites` de l'issue `issue` de l'Activité `def`, portées par le héros `heroId`, sur ce que la séance met en jeu (`enJeu`). DPG 33 l.49 ; VDM 75 l.280-282 */
const suiteDeLIssue = (suites: Flow[], def: ActivityDef, heroId: string, issue: IssueDeTest, enJeu: Pick<PorteurDuFlow, 'ouvrage' | 'cuvee' | 'objet'>): Cloture =>
  ({ verbe: 'reprendreFlow', flow: { kind: 'sequence', etapes: suites }, label: def.label, porteur: { heroId, activite: def.id, ...enJeu }, issue });

/** Applique le Test jeté d'une Activité à résolveur (consomme l'Activité) ; une entrée d'offre se joue par son Flow
 *  (`pratiquer`), et un ouvrage avance ou s'achève (`seanceDeLOuvrage`). L'issue vient de la DONNÉE de l'`ActivityDef` — bandes `outcomes` (GameOp, `resolver` et `consequence` de bande) OU
 *  `resolver` DIRECT (Revenus/Artisanat/Apprentissage/Identification, sans table). Les `patch` des résolveurs sont
 *  ACCUMULÉS puis fusionnés dans l'unique écriture finale ; les Flows de l'issue suivent ses lignes (`suite`). */
export const appliquerLActivite: CascadeApplier = (get, set, { id, result, teste, meta }, h) => {
  if (!estJete(result) || !teste || 'puissance' in teste) return;
  const enCours = garanti(meta?.activiteEnCours, id, 'Activité du Test');
  const pa: ActiviteJetee = { ...enCours, teste, jet: result, sl: result.sl, success: result.success };
  const st = heroState(get(), pa.heroId);
  const def = activityById(pa.activityId, get().catalogue);
  if (refuseSi(get, set, (s) => refusDeConfirmerLActivite(s, pa)) || !st || !h || !def) return;
  const lines: EntreeDuJournal[] = [];
  const closeOps: GameOp[] = [];
  const opsDuMonde: GameOp[] = [];
  let patch: Partial<InterludeHeroState> = {};
  const suites: Flow[] = [];
  const source = activitySource(pa);
  // La Maladresse choisit les bandes `on:'maladresse'` (`matchOutcomes`). LDB 12 l.127 ; ACE 93 l.15
  const issue = issueDeTest(result, { requis: 0 }, get().catalogue);
  // TT 11 l.114-120
  if (!pa.success) {
    const { artefacts, sorts } = ciblesDActivite(get(), h, def);
    const etudie = artefacts.find((i) => i.uid === pa.itemUid);
    const appris = sorts.find((x) => cleDuSortAApprendre(x) === pa.spellId);
    lines.push(...subirLEnergieEtrangere(get, set, h, [etudie && energieDe(etudie, get().catalogue), appris?.domaine ?? appris?.spell.domain?.id]));
  }
  // Sans bandes propres, l'Activité à résolveur lit celles de l'Activité du verbe (`activiteDuVerbe`). Lustria 88 l.49
  const seance = pa.chantier && def.ouvrage ? seanceDeLOuvrage(get, set, pa, h, def) : undefined;
  if (seance) lines.push(...seance.lines);
  const outcomes = def.issues?.length || !def.resolver || !ownedByInterlude(def.resolver) ? def.issues : activiteDuVerbe(h, def.resolver, get().catalogue)?.issues;
  const resoudre = (resolver: ActivityResolver, bande?: OutcomeBand): void => {
    const r = runActivityResolver(get, set, resolver, pa, h, st, bande);
    lines.push(...r.lines);
    closeOps.push(...(r.closeOps ?? []));
    patch = { ...patch, ...r.patch };
  };
  // Résolveur DIRECT (pas de table d'issues) : Revenus/Apprentissage/Identification —
  // ils agissent/consomment MÊME sur échec (RAW). Les résolveurs de BANDE restent dans la boucle.
  if (def.resolver && !outcomes?.length) resoudre(def.resolver);
  else {
    for (const band of matchOutcomes({ ...def, issues: outcomes }, { issue, roll: result.roll }, get().catalogue)) {
      if (band.note) lines.push(entreeDeNarration(dataLabel(band.note)));
      opsDuMonde.push(...(band.ops ?? []).filter(estOpDuMonde));
      lines.push(...jouerLesOpsDIssue(get, set, h, (band.ops ?? []).filter((o) => !estOpDuMonde(o)), def, issue));
      if (band.consequence) suites.push(band.consequence);
      if (band.payoutPct != null && pa.depotId) lines.push(...mecenatPayout(get, set, h, pa.depotId, band.payoutPct, { entite: source }));
      if (band.resolver) resoudre(band.resolver, band);
    }
  }
  lines.push(...drainPendingLog(get, set).map((e) => e.entree));
  // Écriture UNIQUE : diffère les issues de clôture, consomme l'Activité, fusionne le patch des résolveurs.
  differerALaCloture(get, set, pa.heroId, { ops: closeOps, ctx: gelerOpsCtx({ idNeuf: get().forgerUnId, auteurId: null, label: def.label, source, issue }) });
  depenserDesActivites(get, set, pa.heroId, def, def.resolver === 'mecenat' ? { ...patch, aBanque: true } : patch, pa);
  if (patch.didRevenus) set(leverLeTirage(get(), h, get().catalogue));
  set(touchActors(get()));
  // Après l'écriture du héros : une op du monde réécrit l'état qu'elle lit. LSS 41 l.33
  // VDM 21 l.17 ; VDM 75 l.282
  const voie = seance?.cuvee?.preparee.voie;
  const materiel = voie === undefined ? testsDeLActivite(def).flatMap(({ skill }) => (skill && atelierDuHeros(h, skill, get().catalogue)) ?? [])[0] : materielDuBrassage(h, voieDeBrassage(voie, get().catalogue), get().catalogue);
  const objet = materiel && { uid: materiel.uid };
  const { lignes } = jouerLesOpsDuMonde(get, set, opsDuMonde, { label: def.label, source, issue, ...(objet ? { objet } : {}), referent: () => h, heros: () => [h.id] });
  // DSLF 099 l.23-41
  const revenus = patch.didRevenus && pa.sourceId === undefined && h.career ? entreeDe('careers', h.career, get().catalogue)?.suiteDesRevenus : undefined;
  if (revenus) suites.push(revenus);
  return {
    applique: [...lines, ...lignes],
    suite: [
      ...(seance?.flows ?? []).map((flow): Cloture => ({ verbe: 'reprendreFlow', flow, label: def.label, porteur: { heroId: garanti(pa.chantier, h.id, 'ouvrage du Test').heroId, activite: def.id } })),
      ...(suites.length ? [suiteDeLIssue(suites, def, h.id, issue, { ...(seance?.cuvee ? { cuvee: seance.cuvee } : pa.chantier ? { ouvrage: pa.chantier.uid } : {}), ...(objet ? { objet } : {}) })] : []),
    ],
  };
};
