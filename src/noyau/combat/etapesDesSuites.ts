/** Les étapes des suites d’un coup ou d’un sort : maladresse, localisation, volée, structure. */
import { libelleDeLEntite } from '../codex/mots/noms';
import { bandeDeFinDeCombat } from '../combatEndBands';
import { avecSigne } from '../../lib/avecSigne';
import { nomDe } from '../../engine/nom';
import type { BladeTrapFreeze } from '../pendings/gels';
import type { PendingMiscastStep } from '../pendings/incident';
import { journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import { entreeDeFait, type Applique } from '../../engine/faits';
import { DELTA_DIR8 } from '../../geometry/dir8';
import { toucheATrancher } from '../../engine/combat';
import { spendableAdvantage } from './advantagePool';
import { dir8Schema } from '../../data/schemas/grammaire/valeurs/enums';
import { hasBladeTrap } from '../../engine/qualities/dispatch';
import { consentir } from '../infraction';
import { EMPTY_FLOW, testFlow } from '../../engine/flowCore';
import { payerLaCharge } from '../consumableFlow';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { surmenageEncouru } from '../../engine/surmenage';
import { choixDeRelance } from '../surmenage';
import { rollMiscast, contrecoupALier, componentDowngrade } from '../../engine/miscast';
import { estJete } from '../../engine/tests';
import { libelleDeLaCible } from '../../data/schemas/catalogue/libelles';
import { dataLabel } from '../../data/schemas/dataLabel';
import { isStructure } from '../../engine/structures';
import { appliquerLeCritiqueDeStructure, debrisDeStructure } from './critiqueDeStructure';
import { entreesDesFaits, inBattleId, porteurParId } from '../monde/combatants';
import { detruireLaPossession } from '../possessionsFlow';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { lacherAuSol } from '../objetsAuSol';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { sortirDeLaRencontre, finDEffet } from '../../engine/conditions';
import { relanceTenueDe } from '../../engine/relanceTenue';
import { consommerLaRelance, relanceGratuite } from '../../engine/activeFlags';
import { decorVise } from '../monde/decorVise';
import { varierLIndice } from '../../engine/talentEffects';
import { applyContraction } from '../../engine/disease';
import { rangeeDeDispersion } from '../../engine/scatter';
import { dayIndex } from '../../engine/clock';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { localisationTiree } from '../tablesDeLocalisation';
import { objetChargeDe } from '../../engine/consumables';
import { bus, EVT } from '../bus';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { lierLaSuite } from '../effets/ops';
import { nePeutPasDifferer, jouerFlowEntier, MAIN_RENDUE } from '../effets/marche';
import { runCombatFlow } from './triggeredTest';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { denouerLaRangee } from '../cascade';
import { idDansLaSequence, choiceStep } from '../rollSeam';
import { tableStep } from '../etapesATable';
import { avecLesDus } from '../maladiesALaPorte';
import type { BuiltCascadeStep } from '../stepBrand';
import type { PartDeTable } from '../tablesPosees';
import { entreeDeConsequencePerdue, entreeDEtapeDuSort, entreeDeGeste, entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { applyBladeTrap } from './piege';
import { jouerLApresCoup, tirerDeLaVolee } from './apresLeCoup';
import { saisirEnLAir, desarmer } from './desarmement';
import { lancerLeSortGaranti } from './lancement';
import { solderLeCoup, infligerLeCritiqueSansTouche, imposerLeCritique, apresLeCritiqueDe, applyCoupCritiqueSec } from './critiquesDuCoup';
import { reprendreLeCoup, jouerLesTirsDeBordee, resolveDeviation } from './suiteDuCoup';
import { guiderLImpact, porterLImpact } from './impacts';
import { denouerLeContrecoup } from './contrecoupDuSort';
import { deImposeALaDissipation } from './contreSort';
import { etapeDeLArrivee, teleporterLeBatiment, teleporterLeDecor, choixDuDesarmer, directionsQuiDecalent, directionQuiEloigne } from './crochets';
import { opDeLaSource, ecartsDeLEsquive, ecarterLEsquiveur } from './coup';
import { journaliserPsy, resolveCombatPsychRow, psychRowMeta } from './psychologie';
import { confierLaSuiteDeLEtape, ouvrirLaSerieSubie } from './attaque';
import { poserLIncantationRetenue } from './incantation';
import { rendreLaTouche } from './apresLeLancer';
import { etapeDeDissipation } from './etapesDuMage';
import { annulationDeMaladresse } from './passive';
import { checkBattleOver, cloreLaReprise } from './finDeCombat';
import { remplirLeChargeurTire } from './chargeur';
import { toucheLocalisee } from './deroulementDesCritiques';
import { reprendreLeCritiqueSuspendu, instantaneAvantLeCoup, recueillirLaReprise } from './critique';
import { zoneAImpact, faitsDuGuidage, frappesParLImpact } from './zoneDuSort';
import {
  domaineDuContrecoup,
  miscastTableSpec,
  autresSujets,
  etapeDImparfaite,
  emitMiscastTriggered,
  reductionDImparfaite,
  pecheDuTirage,
  rangeeReduite,
  corruptionDuTirage,
} from './imparfaite';
import { conclureLInscription } from './lancer';
import type { CibleDeLaSerie } from './attaque';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  'deviation', 'tableDIncantationImparfaite', 'ventsDuLancement', 'maladieDeFinDeCombat', 'issueDuPiegeALame', 'piegeALame', 'psychologieDeCombat',
  'nombreDAttaquesSubies', 'nombreDeLaVolee', 'tirsDuChargeur', 'cibleDeLaVolee', 'recuperationDeMunition', 'jetDeSecondeFrappe', 'deDePiece',
  'critiqueDeStructure', 'debrisDeStructure', 'localisationDuCoup', 'localisationDuCritiqueSansTouche', 'localisationDeCritique', 'imparfaiteAIgnorer',
  'imparfaiteARelancer', 'maladresseAAnnuler', 'dissipationAImposer', 'reductionDImparfaite', 'saisieEnLAir', 'arriveeDuDecor', 'ecartDeLEsquive',
  'issueDuDesarmer', 'directionDuDesarmer', 'guidageDeLImpact', 'pointDImpact', 'destinDeLaSurvivante',
] as const;

/** Les étapes des suites d’un coup ou d’un sort : maladresse, localisation, volée, structure. */
export const APPLIERS_DES_SUITES = {
  /** L'Imparfaite Mineure est ignorée, et l'objet qui la piège se décharge ; sinon, ou l'objet perdu à la décision, elle se
   *  tire. L'écrit où le Sort s'inscrivait est achevé ou perdu avec elle. ADE II 21 l.448 ; VDM 74 l.27 */
  imparfaiteARelancer: (get, _set, step, caster) => {
    const ctx = step.incantationImparfaite;
    if (!ctx || !caster) return;
    const { catalogue } = get();
    const tenue = step.chosen === 'relancer' && !!relanceTenueDe(caster, 'imparfaite', undefined, catalogue);
    const rune = step.chosen === 'relancer' && !tenue ? relanceGratuite(caster, undefined, true, { domaine: domaineDuContrecoup(caster, ctx, catalogue) }) : undefined;
    const { jetImpose: _jet, tirageGarde: _garde, ...aNeuf } = ctx;
    const tirage = tableStep({ ...miscastTableSpec(caster, tenue ? { ...aNeuf, tirageGarde: true } : rune ? aNeuf : ctx, `${step.id}-table`, catalogue), meta: step.meta });
    return { ...(tirage ? { insert: [tirage], suite: [] } : {}), applique: rune && consommerLaRelance(caster, rune) ? [finDEffet(caster, rune)] : [] };
  },
  imparfaiteAIgnorer: (get, set, step, caster) => {
    const ctx = step.incantationImparfaite;
    if (!ctx || !caster || (step.chosen !== 'ignorer' && step.chosen !== 'subir')) return;
    const { catalogue, gameTime, campaignNarratif } = get();
    const charge = step.chosen === 'ignorer' ? objetChargeDe(caster, 'imparfaiteMineureIgnoree', objetDuNarratif(campaignNarratif, catalogue), gameTime, catalogue) : undefined;
    if (charge) {
      const suites = payerLaCharge(get, set, caster, charge);
      const applique: EntreeDuJournal[] = [entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee', ...(charge.pouvoir ? { par: charge.pouvoir.src } : {}) }), ...suites];
      if (ctx.inscription) conclureLInscription(caster, ctx.inscription, true, applique, catalogue);
      const sujets = autresSujets(caster, ctx.sujets);
      const pourEux = sujets?.length ? tableStep({ ...miscastTableSpec(caster, { ...ctx, sujets }, `${step.id}-table`, catalogue), meta: step.meta }) : undefined;
      return { applique, ...(pourEux ? { insert: [pourEux], suite: [] } : {}) };
    }
    const tirage = ctx.sortSubi ? undefined : etapeDImparfaite(get, caster, { ...miscastTableSpec(caster, ctx, `${step.id}-table`, catalogue), meta: step.meta });
    const applique = emitMiscastTriggered(get, set, caster, ctx.sort);
    if (ctx.sortSubi) applique.push(...lancerLeSortGaranti(get, set, caster, caster, ctx.sortSubi.id));
    if (ctx.inscription) conclureLInscription(caster, ctx.inscription, false, applique, catalogue);
    return { ...(tirage ? { insert: [tirage], suite: [] } : {}), applique };
  },
  /** La Maladresse est annulée contre la charge de l'arme, ou subie : la queue du coup reprend son temps. DPG 34 l.383 */
  maladresseAAnnuler: (get, set, step, porteur) => {
    const objet = [...(porteur?.items ?? []), porteur?.mannedPoste?.item].find((i) => i?.uid === step.meta?.objetMaladroit);
    const charge = step.chosen === 'annuler' && objet ? annulationDeMaladresse(get(), objet) : undefined;
    if (!charge || !porteur) return { applique: [] };
    const suites = payerLaCharge(get, set, porteur, charge);
    return { applique: [...suites, ...opDeLaSource(get, get().battle, [porteur], { op: 'maladresseIgnoree' }, porteur, charge.pouvoir?.src)] };
  },
  /** Le dé de la dissipation est imposé ou jeté : son Test s'insère. DPG 34 l.219, l.361 */
  dissipationAImposer: (get, _set, step, porteur) => {
    if (!porteur || (step.chosen !== 'jeter' && step.chosen !== 'imposer')) return;
    const impose = step.chosen === 'imposer' ? deImposeALaDissipation(get(), porteur, true)?.op.de : undefined;
    const { sort, lanceurDuSort, libelle, ni } = step.meta ?? {};
    const test = etapeDeDissipation(get, porteur, { spellId: String(sort), casterId: String(lanceurDuSort), label: String(libelle), ni: Number(ni) }, impose === undefined ? undefined : { impose });
    return test ? { insert: [test] } : undefined;
  },
  /** Le résultat de l'Imparfaite Mineure est réduit, ou gardé : son tirage se rejoue au même dé. CRB 021 l.342 */
  reductionDImparfaite: (get, _set, step, caster) => {
    const ctx = step.incantationImparfaite;
    if (!ctx || !caster || (step.chosen !== 'reduire' && step.chosen !== 'garder')) return;
    const { catalogue } = get();
    const reduction = step.chosen === 'reduire' ? reductionDImparfaite(caster, catalogue)?.valeur ?? 0 : 0;
    const tirage = tableStep({ ...miscastTableSpec(caster, { ...ctx, mod: (ctx.mod ?? 0) + reduction }, `${step.id}-table`, catalogue), meta: step.meta });
    return tirage ? { insert: [tirage], suite: [] } : {};
  },
  /** La saisie au vol de l'arme désarmée est décidée : saisie, l'arme va à l'attaquant contre son Momentum ; sinon, ou
   *  sans Momentum à la décision, elle vole. CRB 021 l.195 */
  saisieEnLAir: (get, set, step) => {
    const dz = step.meta?.desarmement;
    if (!dz || (step.chosen !== 'saisir' && step.chosen !== 'laisser')) return;
    const attaquant = porteurParId(get(), dz.attaquantId);
    const porteur = porteurParId(get(), dz.porteurId);
    if (!attaquant || !porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    const saisit = step.chosen === 'saisir' && spendableAdvantage(get().battle, attaquant) > 0;
    return { applique: saisit ? saisirEnLAir(get, set, attaquant, porteur, dz.arme) : desarmer(get, set, attaquant, porteur, dz.arme, 'chute') };
  },
  // VDM 51 l.165
  arriveeDuDecor: (get, set, step) => {
    const a = step.meta?.arriveeDuDecor, n = Number(step.chosen), { scene, catalogue: cat } = get();
    if (!a || !scene || step.chosen == null) return;
    if (a.dx === undefined) {
      const suite = etapeDeLArrivee(scene, `${step.id}-nord-sud`, garanti(step.actorId, step.id, 'lanceur qui place le décor'), { ...a, dx: n, ecarts: a.ecarts.filter(([dx]) => dx === n) });
      return { applique: [], ...(suite ? { insert: [suite] } : {}) };
    }
    const c = decorVise(scene, a.decorId, cat);
    if (c?.pos && a.ecarts.some(([, dy]) => dy === n)) (isStructure(c) ? teleporterLeBatiment : teleporterLeDecor)(get, set, c, { ...c.pos, x: c.pos.x + a.dx, y: c.pos.y + n });
    bus.emit(EVT.SCENE_DIRTY);
    return { applique: [] };
  },
  // LDB 18 l.53, l.55 ; AA 45 l.11
  localisationDuCoup: (get, set, step) => {
    const coup = step.meta?.coupALocaliser;
    if (!coup) return;
    const lieu = localisationTiree(step.table?.result?.id);
    // Le tirage qui tranche une touche de Projectile précède ses sauvegardes (`appliquerToucheDeProjectile`).
    const cible = porteurParId(get(), coup.targetId);
    const avantSauvegardes = coup.mode === 'projectile' && !!cible && toucheATrancher({ hit: !!coup.touche.mres.hit, critLocation: coup.touche.critLocation }, cible, get().catalogue);
    return rendreLaTouche(step, () => { reprendreLeCoup(get, set, coup.mode === 'sansJet' ? { ...coup, sansJet: toucheLocalisee(coup.sansJet, lieu) } : toucheLocalisee(coup, lieu), avantSauvegardes ? undefined : []); });
  },
  // LDB 14 l.3 ; LDB 18 l.53 ; LDB 46 l.30 ; CRB 038 l.51
  localisationDuCritiqueSansTouche: (get, set, step) => {
    const sec = step.meta?.critiqueSansTouche;
    if (!sec) return;
    const avantLeCoup = reprendreLeCritiqueSuspendu(get, set, step.id);
    const porteur = porteurParId(get(), step.actorId ?? '');
    const log: EntreeDuJournal[] = [];
    if (!porteur || porteur.dead) {
      solderLeCoup(get, set, avantLeCoup, log);
      return { applique: [...(porteur ? [] : [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')]), ...log] };
    }
    const auteur = sec.attackerId ? porteurParId(get(), sec.attackerId) : undefined;
    const issue = infligerLeCritiqueSansTouche(get, set, porteur, sec, localisationTiree(step.table?.result?.id), log, auteur, avantLeCoup);
    solderLeCoup(get, set, avantLeCoup, log);
    if (issue === MAIN_RENDUE) journaliser(get, set, log, 'critique', { actorId: sec.attackerId ?? '', targetId: porteur.id });
    else cloreLaReprise(get, set, porteur, log, sec.attackerId ?? '');
  },
  /** L'écart de l'Esquive est décidé : la case du sens choisi, relue à la décision. CRB 021 l.616 */
  ecartDeLEsquive: (get, set, step, esquiveur) => {
    const id = step.meta?.esquiveContreId;
    if (typeof id !== 'string' || step.chosen === undefined) return;
    const attaquant = porteurParId(get(), id);
    if (!attaquant || !esquiveur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    const choisi = ecartsDeLEsquive(get, attaquant, esquiveur).find(({ sens }) => sens === step.chosen);
    if (choisi) ecarterLEsquiveur(get, set, attaquant, esquiveur, choisi);
    return { applique: [] };
  },
  /** La distance de l'arme désarmée est choisie, ou sa saisie : saisie, elle va au vainqueur ; sinon, au palier de la
   *  direction, l'étape `directionDuDesarmer` la suit, et sans lui elle vole à cette distance dans une direction de la
   *  Dispersion. LDB 10 l.304 */
  // CRB 037 l.45 ; AA 85 l.56
  localisationDeCritique: (get, set, step) => {
    const porteur = porteurParId(get(), step.actorId ?? '');
    if (!porteur || porteur.dead) return {};
    const lieu = localisationTiree(step.table?.result?.id);
    const applique: Applique = [];
    imposerLeCritique(get, set, porteur, lieu, { severite: step.meta?.severite, entree: step.meta?.entree, sansFracture: step.meta?.sansFracture, illusion: step.meta?.illusion }, applique);
    return { applique };
  },
  /** La distance de l'arme désarmée est choisie, ou sa saisie : saisie, elle va au vainqueur ; sinon, au palier de la
   *  direction, l'étape `directionDuDesarmer` la suit, et sans lui elle vole à cette distance dans une direction de la
   *  Dispersion. LDB 10 l.304 */
  issueDuDesarmer: (get, set, step) => {
    const dz = step.meta?.desarmement;
    if (!dz || step.chosen === undefined) return;
    const attaquant = porteurParId(get(), dz.attaquantId);
    const porteur = porteurParId(get(), dz.porteurId);
    if (!attaquant || !porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    if (step.chosen === 'saisir') return { applique: saisirEnLAir(get, set, attaquant, porteur, dz.arme) };
    const distance = Number(step.chosen);
    if (!choixDuDesarmer(attaquant, porteur, dz.arme, dz.marge ?? 0, get().catalogue).direction) return { applique: desarmer(get, set, attaquant, porteur, dz.arme, 'chute', { distancePosee: distance }) };
    const cat = get().catalogue;
    const direction = choiceStep({
      id: idDansLaSequence(get, 'directionDuDesarmer'), kind: 'directionDuDesarmer', label: tr('step.directionDuDesarmer', { item: dz.arme.label }), actorId: attaquant.id,
      options: directionsQuiDecalent(cat).map((n) => {
        const r = rangeeDeDispersion(n, cat);
        return { key: String(n), label: dataLabel(libelleDeValeur(dir8Schema, DELTA_DIR8[`${r.dx},${r.dy}`])) };
      }),
      defaultChoice: String(directionQuiEloigne(get, attaquant, porteur, distance)),
      meta: { desarmement: { ...dz, distance } },
    });
    return direction ? { insert: [direction] } : undefined;
  },
  // LDB 48 l.147-149 ; CRB 071 l.237-239
  guidageDeLImpact: (get, set, step) => {
    const zoneId = step.meta?.zoneDImpact;
    if (!zoneId || !estJete(step.result)) return;
    return { applique: [], ...guiderLImpact(get, set, step, zoneId, step.result.sl) };
  },
  // LDB 48 l.147 ; CRB 071 l.239
  pointDImpact: (get, set, step) => {
    const zone = zoneAImpact(get, step.meta?.zoneDImpact ?? '');
    if (!zone || step.chosen === undefined) return;
    const [x, y] = String(step.chosen).split(',').map(Number);
    const caster = inBattleId(get().battle, zone.impact.lancer.casterId);
    if (caster) consentir(caster, faitsDuGuidage(get, caster, zone, { x, y }, frappesParLImpact(get, zone, { x, y })), get().gameTime, get().catalogue);
    const signal = porterLImpact(get, set, zone.id, { x, y });
    return { applique: [], ...confierLaSuiteDeLEtape(set, step, signal) };
  },
  /** La direction de l'arme désarmée est choisie : elle tombe à la distance et dans la direction choisies. LDB 10 l.304 */
  directionDuDesarmer: (get, set, step) => {
    const dz = step.meta?.desarmement;
    if (!dz || dz.distance === undefined || step.chosen === undefined) return;
    const attaquant = porteurParId(get(), dz.attaquantId);
    const porteur = porteurParId(get(), dz.porteurId);
    if (!attaquant || !porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    return { applique: desarmer(get, set, attaquant, porteur, dz.arme, 'chute', { distancePosee: dz.distance, direction: Number(step.chosen) }) };
  },
  /** Le dé `nombre` de l'op `attaquesSubies` est tombé (lancé ou POSÉ) : la série s'ouvre sur le héros de l'étape ou
   *  le membre de l'équipage de son `meta` (`ouvrirLaSerieSubie`) et garde la suite de l'étape. Héros
   *  introuvable = conséquence PERDUE : elle se DIT (patron `chuteDe`). */
  nombreDAttaquesSubies: (get, set, step, heros) => {
    const op = step.meta?.attaquesSubies?.[0];
    if (!op || !step.de?.result) return;
    const poste = step.meta?.posteDuMembre;
    const cible: CibleDeLaSerie | undefined = poste ? { poste } : heros && { heros };
    if (!cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    ouvrirLaSerieSubie(get, set, cible, op, step.de.result.total, step.meta?.apresSuite);
    return { applique: [], suite: [] };
  },
  tirsDuChargeur: (get, _set, step, tireur) => ({ applique: remplirLeChargeurTire(get, tireur, step) }),
  /** Le nombre de projectiles de la volée est tombé, le tir compris : les autres se résolvent. ADE II 21 l.285 */
  nombreDeLaVolee: (get, set, step) => {
    const q = step.meta?.volee;
    if (!q || !step.de?.result) return;
    jouerFlowEntier(jouerLApresCoup(get, set, { ...q, suite: { ...q.suite, volee: { restantes: step.de.result.total - 1 } } }) ? MAIN_RENDUE : undefined);
    return { applique: [] };
  },
  /** Le jet de la 2ᵉ frappe est tombé : elle s'ouvre. LDB 10 l.769 */
  jetDeSecondeFrappe: (get, set, step) => {
    const { suite, ...q } = garanti(step.meta?.secondeFrappe, step.id, 'coup de la première frappe');
    const dualMain = { ...garanti(suite?.dualMain, step.id, 'seconde frappe déclarée'), jet: garanti(step.de?.result, step.id, 'jet de la seconde frappe').total };
    jouerFlowEntier(jouerLApresCoup(get, set, { ...q, suite: { ...suite, dualMain } }) ? MAIN_RENDUE : undefined);
    return { applique: [] };
  },
  /** Le dé de la première pièce est tombé : son coup part, les autres suivent. MDG 73 l.73 */
  deDePiece: (get, set, step) => {
    const { tirs: [tir, ...tirs], ...bordee } = garanti(step.meta?.bordee, step.id, 'bordée');
    jouerFlowEntier(jouerLesTirsDeBordee(get, set, { ...bordee, tirs: [{ ...tir, de: garanti(step.de?.result, step.id, 'dé de la pièce').total }, ...tirs] }) ? MAIN_RENDUE : undefined);
    return { applique: [] };
  },
  /** AA 77 l.20-35 */
  critiqueDeStructure: (get, set, step) => {
    const { structureId, auteurId, coup } = garanti(step.meta?.critiqueDeStructure, step.id, 'Critique de Structure');
    const structure = inBattleId(get().battle, structureId);
    if (!structure) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    const avantLeCoup = instantaneAvantLeCoup(structure);
    const applique = appliquerLeCritiqueDeStructure(get, set, structure, garanti(step.table?.result, step.id, 'Critique tiré').die, auteurId ?? null);
    if (coup) apresLeCritiqueDe({ get, set, auteur: porteurParId(get(), auteurId ?? ''), cible: structure, lieu: coup.lieu, log: applique, ctx: coup.ctx, avantLeCoup })('subie', coup.origine);
    cloreLaReprise(get, set, structure, applique, auteurId ?? '');
    return { applique, dejaDites: true };
  },
  debrisDeStructure,
  /** La cible du projectile suivant de la volée est désignée. ADE II 21 l.285 */
  cibleDeLaVolee: (get, set, step) => {
    const q = step.meta?.volee;
    if (!q || step.chosen === undefined) return;
    const tireur = porteurParId(get(), q.attackerId);
    const cible = porteurParId(get(), step.chosen);
    if (!tireur || !cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    jouerFlowEntier(tirerDeLaVolee(get, set, tireur, cible, q) ? MAIN_RENDUE : undefined);
    return { applique: [] };
  },
  /** La munition retrouvée intacte gît à la case de la cible manquée. ADE II 21 l.276 */
  recuperationDeMunition: (get, set, step) => {
    const perdue = step.meta?.munitionPerdue;
    if (perdue && step.result?.success) lacherAuSol(get, set, perdue.objet, perdue.pos);
    return { applique: [] };
  },
  /** Applier UNIQUE de l'étape « Blessure critique » (#1426) : le Critique est celui que le PLI post-dé a
   *  posé (ou celui du mint quand aucune table n'est déclarée). L'étape offrait-elle ses voies ?
   *   · OUI — « Subir » applique le Critique montré, « Dévier » l'ignore (−1 PA) : `resolveDeviation` ;
   *   · NON — le Critique est subi, et sa RÉVÉLATION reste DUE (aucune fenêtre ne l'a montrée) : la
   *     reprise part sans `deviation` tranchée, ce qui laisse le chemin normal la produire.
   *  `resume:false` → la reprise de l'IA part de la FERMETURE de séquence (`jetValider('cascade')`, la sortie du bilan
   *  → `resumeSuspendedAI`). Le reste de l'attaque re-déclenché APPEND ses conséquences à la séquence
   *  (préservées par le liveMerge de commitStep). */
  deviation: (get, set, step) => rendreLaTouche(step, () => {
    const dev = step.deviation;
    // Le pli n'a pas posé le Critique : sa cible est introuvable, la conséquence se DIT (patron `sauvegarde`).
    if (!dev) return step.critSeverity ? { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] } : undefined;
    // Les faits de la Blessure critique de rang k vont à l'étape de la fenêtre k, que sa prévision annonçait
    // (`faitsPrevusDuCritique`) : celle-ci, ou une fenêtre d'avant, validée sans rien appliquer.
    const parRang = recueillirLaReprise(() => {
      if (!step.options && dev.mode !== 'self') reprendreLeCoup(get, set, dev, [...dev.decides, { crit: dev.crit, etape: step.id }]);
      else resolveDeviation(get, set, step.id, dev, step.chosen === 'devier', !!step.options);
    });
    const rang = dev.mode === 'self' ? 0 : dev.decides.length;
    const faits = parRang[rang] ?? [];
    const avant = dev.mode === 'self' ? [] : dev.decides.flatMap((d, k) => (d.etape && parRang[k]?.length ? [[d.etape, parRang[k]] as const] : []));
    if (!faits.length && !avant.length) return undefined;
    // La reprise a journalisé ses faits à leur application : l'étape les montre.
    return {
      ...(faits.length ? { applique: entreesDesFaits(get(), faits), dejaDites: true as const } : {}),
      ...(avant.length ? { faitsDesEtapesValidees: Object.fromEntries(avant) } : {}),
    };
  }),
  ventsDuLancement: (get, set, step) => {
    poserLIncantationRetenue(get, set, step, garanti(step.table?.result, step.id, 'Vents tirés').roll);
    return undefined;
  },
  /**
   * La LIGNE tirée (`result.id` via le dé posé, jamais un re-lookup local) résout le contrecoup. Une
   * ligne à RELANCE n'applique RIEN : elle INSÈRE les étapes des lancers suivants (`relance`), pilotables à leur
   * tour, chez qui un dé effectif d'au moins `relancerDes` insère une étape de plus sur la même table ; la table qui
   * relance `sansRemplacement` n'en remplace plus aucune pour toute la descendance. LDB 46 l.56-57 ; EERC 022 l.48-60
   */
  tableDIncantationImparfaite: (get, set, step, caster) => {
    const ctx = step.incantationImparfaite;
    const table = step.table;
    const rolled = table?.result;
    if (!ctx || !table || !rolled || !caster) return;
    const catalogue = get().catalogue;
    // CRB 072 l.81
    if (ctx.composantJusqua !== undefined && ctx.severity !== 'colere') {
      const { composantJusqua, ...sansComposant } = ctx;
      const due = rolled.roll <= composantJusqua ? componentDowngrade(ctx.severity) : ctx.severity;
      if (due === null) return { applique: [entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee' })] };
      if (due !== ctx.severity) {
        const etape = tableStep(miscastTableSpec(caster, { ...sansComposant, severity: due, jetImpose: rolled.roll, reductionTranchee: true }, `${step.id}-composant`, catalogue));
        return { ...(etape ? { insert: [etape] } : {}), applique: [entreeDEtapeDuSort({ etape: 'imparfaiteDegradee', lanceur: { id: caster.id, nom: nomDe(caster) } })] };
      }
    }
    const domaine = domaineDuContrecoup(caster, ctx, catalogue);
    const m = rollMiscast(ctx.severity, pecheDuTirage(caster, ctx), domaine, { tableId: table.tableId, roll: rolled.roll, mod: ctx.mod }, catalogue, surmenageEncouru(caster, domaine, catalogue));
    // GARDE DE LIGNE : le moteur doit retomber sur la ligne AFFICHÉE par le résolveur d'étape. Les deux
    // lisent le même compteur vivant ; s'il bougeait entre le dé et la validation, on appliquerait une
    // autre ligne que celle montrée — ça s'arrête ici, ça ne se subit pas en silence.
    if (m.tirage.rangee.id !== rolled.id) {
      throw new Error(`Imparfaite : la ligne appliquée (« ${m.tirage.rangee.id} ») n'est pas celle affichée (« ${rolled.id} », dé ${rolled.roll}→${rolled.die}) — le modificateur a bougé entre le jet et sa validation.`);
    }
    const relance = ctx.tirageGarde ? undefined : choixDeRelance(caster, domaine, {
      id: `${step.id}-relance`, kind: 'imparfaiteARelancer', tirage: libelleDeLaCible(m.tirage.rangee, catalogue), incantationImparfaite: { ...ctx, jetImpose: rolled.roll, tirageGarde: true }, meta: step.meta,
    }, catalogue);
    if (relance) return { insert: [relance], suite: [] };
    const reduite = rangeeReduite(caster, ctx, table, catalogue);
    if (reduite === null) return { applique: [entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee', par: reductionDImparfaite(caster, catalogue)!.source })] };
    if (reduite && reduite !== rolled.id) {
      const { source, valeur } = reductionDImparfaite(caster, catalogue)!;
      const ligne = (id: string) => libelleDeLaCible({ ...m.tirage.rangee, id }, catalogue);
      const choix = choiceStep({
        id: `${step.id}-reduction`, kind: 'reductionDImparfaite', actorId: caster.id, icon: 'feu/explosif',
        label: tr('step.reductionDImparfaite', { talent: libelleDeLEntite(source, catalogue), reduction: avecSigne(valeur) }),
        options: [{ key: 'reduire', label: tr('step.reductionDImparfaite.reduire', { ligne: ligne(reduite) }) }, { key: 'garder', label: tr('step.reductionDImparfaite.garder', { ligne: ligne(rolled.id) }) }],
        defaultChoice: 'reduire', incantationImparfaite: { ...ctx, jetImpose: rolled.roll, reductionTranchee: true }, meta: step.meta,
      });
      if (choix) return { insert: [choix], suite: [] };
    }
    const aRelancer = ctx.relancerDes !== undefined && rolled.die >= ctx.relancerDes;
    if (aRelancer || m.relance) {
      const corruption = corruptionDuTirage(get, set, caster, ctx);
      set(touchActors(get()));
      // Les lancers d'une relance ne portent ni le +10 de Péché (la Colère ne relance jamais), ni le modificateur de l'étape. CRB 070 l.184
      const { mod: _mod, tirageGarde: _garde, ...sansMod } = ctx;
      // La suite de l'étape passe au dernier lancer de sa relance.
      const relance = (over: Partial<PendingMiscastStep>, suffixe: string, meta = step.meta) =>
        etapeDImparfaite(get, caster, { ...miscastTableSpec(caster, { ...sansMod, ...over, reductionTranchee: true }, `${step.id}-${suffixe}`, catalogue), meta });
      // Un mint qui REFUSE n'insère rien (politique de la porte : DEV throw, PROD dégradé) — le canal
      // `insert` ne porte donc que les étapes réellement montées.
      const sortie = (insert: readonly (BuiltCascadeStep | undefined)[]) =>
        ({ insert: insert.filter((s): s is BuiltCascadeStep => !!s), suite: [], ...(corruption.length ? { applique: corruption } : {}) });
      if (aRelancer || !m.relance) return sortie([relance({}, 'relance')]);
      const { gravite = ctx.severity, fois = 1, relancerDes, sansRemplacement } = m.relance;
      // CRB 070 l.184
      const exces = ctx.mod && gravite !== ctx.severity ? rolled.die - 100 : 0;
      const over: Partial<PendingMiscastStep> = {
        severity: gravite, relancerDes, ...(exces > 0 ? { jetImpose: Math.min(100, exces) } : {}),
        ...(sansRemplacement ? { sansRemplacement: [...(ctx.sansRemplacement ?? []), table.tableId] } : {}),
      };
      return sortie(Array.from({ length: fois }, (_, k) => relance(over, fois === 1 ? gravite : `${gravite}-${k}`, k < fois - 1 ? { differeLaSuite: true } : step.meta)));
    }
    const lie = lierLaSuite(get, set, { verbe: 'denouerLeContrecoup', contrecoup: ctx, resultat: contrecoupALier(m), label: libelleDeLaCible(m.tirage.rangee, catalogue) });
    if (lie === MAIN_RENDUE) return;
    const fin = denouerLeContrecoup(get, set, lie);
    // Le dénouement est au journal (`finishMiscast`) ; l'étape de révélation le montre quand elle est poussée.
    return fin.affichee ? undefined : { applique: fin.applique, dejaDites: true };
  },
  /** Conséquence d'une RANGÉE de bande `maladieDeFinDeCombat` (LDB 18/20) : Test de Contraction RÉSOLU →
   *  échec = contracte la maladie (`applyContraction`). La maladie et l'incubation « Instantanée »
   *  (Contagieux) sont lues dans la charge de rangée, la bande portant l'entrée de règle commune. */
  maladieDeFinDeCombat: bandeDeFinDeCombat((get, set, _band, row, hero, meta) => {
    const disease = typeof meta.disease === 'string' ? meta.disease : undefined;
    if (!disease) return [];
    return avecLesDus(get, set, (ouvrir) => applyContraction(hero, disease, row.result!.success, ouvrir, dayIndex(get().gameTime), { ...(meta.instant === true ? { instant: true } : {}), ...(meta.transmetteur ? { transmetteur: meta.transmetteur } : {}) }, get().catalogue));
  }),
  /** Applier muet de l'étape d'affichage du Piège-lame : `applyBladeTrap` a appliqué et journalisé la conséquence,
   *  que l'étape montre. */
  issueDuPiegeALame: () => {},
  /** Applier de l'étape de CHOIX « piège-lame ». « Coup Critique » inflige le critique normal sur sa défense. Piéger
   *  sous `opposeDeForce` route un Test opposé de Force (le défenseur jette, l'attaquant oppose sa Force, le DR de la
   *  défense `defSL` s'ajoute au jet du défenseur), dont la victoire porte l'op `breakBlade`. Piéger sous `arrachement`
   *  arrache la lame sans Test (`applyBladeTrap`), saisie au vol si l'option le dit ; l'option qui tente la brisure route
   *  d'abord un Test de Force Très difficile, `defSL` en bonus de DR, dont les deux branches portent `breakBlade` et
   *  dont l'issue fait la brisure. Les Tests sont CADENCE-AWARE (`runCombatFlow`). LDB 62 l.276-278 ; LDB 14 l.3 ;
   *  CRB 086 l.270-272 */
  piegeALame: (get, set, step) => {
    const pbt = step.piegeLame;
    if (!pbt) return;
    const avantLeCoup = reprendreLeCritiqueSuspendu(get, set, step.id);
    const defender = porteurParId(get(), pbt.defenderId);
    const attacker = porteurParId(get(), pbt.attackerId);
    if (!defender || !attacker) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    const parade = defender.weapons.find((w) => w.uid === pbt.parryWeaponUid);
    if (step.chosen === 'critique') {
      const lines = [entreeDeGeste({ id: defender.id, nom: nomDe(defender) }, { verbe: 'placerUnCritique', cible: { id: attacker.id, nom: nomDe(attacker) }, circonstance: 'enDefense' })];
      applyCoupCritiqueSec(get, set, attacker, pbt.roll, 'double', { attackerId: defender.id, weapon: parade?.label ?? 'arme', weaponObj: parade }, lines, defender, avantLeCoup);
      journaliser(get, set, lines, 'information', { actorId: defender.id, targetId: attacker.id });
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
      checkBattleOver(get, set);
      return;
    }
    if (isOutOfAction(attacker, get().catalogue)) return;
    const cat = get().catalogue;
    const stake = combatStakeRef('piege-lame-force', undefined, cat);
    const drDuPiege = pbt.defSL ? { drAjoutes: [{ dr: pbt.defSL }] } : {};
    const breakBlade: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'breakBlade' }] } };
    if (hasBladeTrap(parade, cat) === 'arrachement') {
      const saisie = step.chosen === 'saisir' || step.chosen === 'saisirEtBriser';
      const bt: BladeTrapFreeze = { attackerId: attacker.id, weaponUid: pbt.weapon.uid!, mode: { regime: 'arrachement', saisie, brisure: false } };
      if (step.chosen === 'briser' || step.chosen === 'saisirEtBriser') {
        runCombatFlow({ get, set, target: defender, caster: attacker, label: 'Piège-lame', piegeALame: bt },
          testFlow<Effect>({ characteristic: 'force', difficulty: 'tresDifficile', label: 'Piège-lame', stake, ...drDuPiege }, breakBlade, breakBlade));
        return;
      }
      nePeutPasDifferer(applyBladeTrap(get, set, defender, bt, 0), 'Piège-lame sans Test de brisure');
      return;
    }
    const bt: BladeTrapFreeze = { attackerId: attacker.id, weaponUid: pbt.weapon.uid!, mode: { regime: 'opposeDeForce' } };
    // `defenderMustWin` : le piégeur est le jeteur de ce Test, la lame ne s'arrache qu'à SA victoire. LDB 62 l.278
    runCombatFlow({ get, set, target: defender, caster: attacker, label: 'Piège-lame', piegeALame: bt },
      testFlow<Effect>({ characteristic: 'force', label: 'Piège-lame', stake, ...drDuPiege, opposed: { attacker: 'force', defenderMustWin: true } }, breakBlade, EMPTY_FLOW));
  },
  /** Applier de BANDE de Psychologie de combat : la déclaration de règle est celle de l'ÉTAPE, la
   *  conséquence se joue RANGÉE PAR RANGÉE (résultat, charge utile et Détermination du porteur), et
   *  chaque verdict reste SUR SA rangée (le portrait attribue) — jamais un agrégat (`aggregate:'none'`). */
  psychologieDeCombat: (get, set, step) => {
    const cp = step.psychologieDeCombat;
    if (!cp || !step.participants) return;
    for (const part of step.participants) {
      const hero = porteurParId(get(), part.id);
      if (!hero || !part.result) { part.outcome = []; continue; }
      journaliserPsy(get, set, hero, cp.kind, denouerLaRangee(part, resolveCombatPsychRow(get, set, hero, cp, psychRowMeta(part), part.result, !!part.immune)).map((l) => l.entree));
    }
    set(touchActors(get()));
    return {};
  },
  /** ADE3 70 l.49 : la bête qui survit à son maître dépense un Point de Destin, sort de la rencontre et quitte le groupe. */
  destinDeLaSurvivante: (get, set, step, bete) => {
    if (!bete || bete.dead || step.chosen !== 'esprit') return;
    const depense = varierLIndice(bete, 'fate', -1, get().catalogue);
    if (!depense.length) return;
    const applique: Applique = depense.map((fait) => entreeDeFait(bete, fait));
    if (inBattleId(get().battle, bete.id)) sortirDeLaRencontre(bete, 'destin', null, applique, get().catalogue);
    set(touchActors(get()));
    applique.push(...detruireLaPossession(get, set, bete.id, { libelle: tr('opt.espritDeLaNature') }));
    return { applique };
  },
} satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>;
