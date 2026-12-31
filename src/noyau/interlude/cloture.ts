import { herosDeLInterlude, membreParId } from '../compagnies';
import { touchActors } from '../combatOrParty';
import { ecrireActeur } from '../monde/combatants';
import type { Jeu } from '../etat';
import { entreeDeFait } from '../../engine/faits';
import { garanti } from '../../lib/garanti';
import { contexteDuJet } from '../../engine/tests';
import { pushStep } from '../cascade';
import { appliquerLeChoixDeLEntreprise } from '../opsDuMonde';
import { appliquerLeChoixDuPret } from '../pretDeTalent';
import { cloturer, comptePorteursDeSuite } from '../effets/suites';
import { jouerDesOps } from '../effets/ops';
import { jouerFlowEntier, MAIN_RENDUE } from '../effets/marche';
import { runFlow } from '../effets/effets';
import { appliquerLeBonusDeDressage } from '../dressage';
import { appliquerLeChoixDeBete, appliquerLeTestDeBete } from '../incidentsDeBetes';
import { jouerLaRangee } from '../rangeesDeTable';
import { appliquerLeChoixDUnObjet, cumulerLOuvrage, ecrireLOuvrage, garderLesArtisans } from '../opsDIntermede';
import type { CascadeStep } from '../pendings/cascade';
import { fromBrass, fromBrassParCle } from '../../engine/money';
import { payWithAllocation, creditBourse, debitBourse, faitsDuMouvement } from '../bourseFlow';
import { villeDuLieu } from '../worldMap';
import {
  avecLEntreprise,
  ecrireLesEntreprises,
  entrepriseApresLInteret,
  entrepriseDe,
  entrepriseDuHeros,
  entrepriseQuiRefuse,
  entreprisesALaCloture,
  etablissementsDEntreprise,
  entreprisesPurgees,
  porteurDuPalier,
  sorteDeLEntreprise,
  TABLE_DES_IMPAYES,
} from '../entreprises';
import type { RefusDeLaDette } from '../entreprises';
import { cleDuNoeud } from '../../data/schemas/grammaire/lieu';
import { compteDeLaMarque, marquesActives } from '../../engine/croissances';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { sleepParty } from '../restFlow';
import { biensDesHeros, dechoir } from '../developpement';
import { userLesMarques } from '../marques';
import { chiffrerLExploitation, reglerLExploitation } from '../exploitations';
import { reglerLesQuotas } from '../adhesions';
import { memeVille } from '../../engine/factions';
import { testDeGain } from '../verdictsDInterlude/voiesDuTest';
import { devisDeCloture } from '../verdictsDInterlude/cloture';
import { inversionOfferte } from '../verdictsDInterlude/tirage';
import type { DevisDeCloture, InteretDeCloture } from '../verdictsDInterlude/cloture';
import { oublierLInterlude } from '../intrigueFlow';
import { resetInterruptedFavorProgress } from '../favorFlow';
import { engagerLaBataille } from '../massBattleFlow';
import { activityById } from '../../engine/activities';
import { ouvrageFixeDe } from '../../engine/ouvrages';
import { actorStatus, perdreUnStanding } from '../../engine/social';
import { dettesPayees } from '../../engine/dettes';
import { campOf } from '../../engine/relations';
import { remplacer, remplacerLePersonnel } from '../personnel';
import { amenager } from '../amenagements';
import { compterLesBiens } from '../biensDEntreprise';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { findEffectTableById, rangeesNommees } from '../../data/schemas/catalogue/effectTables';
import { findTableEntry } from '../../engine/tables';
import type { Combatant } from '../../engine/types';
import { t as msg } from '../../i18n';
import type { Get, Set } from '../flowTypes';
import { dataLabel } from '../../data/schemas/dataLabel';
import { groupeDUnSeul, monoStep, openSequence } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from '../machinerieDuNoyau';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { entreeDeDonnee, entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import type { SuiteDuReposDInterlude } from './etat';
import { acheverLOuvrageFixe, appliquerLeProduitFini } from './ouvrages';
import { INTERLUDE_PURPOSE } from './budget';
import { ouvrirLInterlude } from './ouverture';
import { bankDeposit, bankWithdraw, appliquerLeDeBancaire, appliquerLIndiceBancaire } from './banque';
import { orderItem } from './commande';
import { reprendreAvecLeTuteur } from './entrainement';
import { jeterLActiviteConfiee, travaillerSelonSaConscience, faireLeTravailPaye, appliquerLActiviteConfiee } from './activiteConfiee';
import { reprendreLesRevenus, seMeprendre, appliquerLActivite, appliquerLaSeance } from './resolution';
import { ACTIVITE_KIND } from './activite';
import { finishRegionalEvent, choixDInverser, finishInterludeDraw, entreesDesPertes, denouementDuTirage } from './evenement';
import { denouerLaTableDuGroupe, eventStep, denouerLEvenementDuBien, pousserLEvenementSuivant, denouerLEvolutionDuContact } from './tirages';
import { finishInterludeEvent, appliquerLExpedition } from './suites';
import type { GENRES_D_ETAPE } from './tables';
import { tablesDIntermede } from './tables';
import { entrepris } from '../gardesDuTest';

/** Le Test de gain des devoirs du rang de `h` (`testDeGain`). CRB 048 l.19, l.143 */
function etapeDesChargesDuPouvoir(s: Jeu & CatalogueDeLaPartie, h: Combatant): BuiltCascadeStep | undefined {
  const cat = catalogueDu(s);
  const gain = testDeGain(s, h);
  if (!gain) return undefined;
  return monoStep({
    id: `charges-du-pouvoir-${h.id}`, kind: 'chargesDuPouvoir', label: dataLabel(refLabel('regles', { id: 'charges-du-pouvoir' }, undefined, cat)),
    icon: 'caracteristique/soc', groupe: groupeDUnSeul(h), test: gain.voies, ...contexteDuJet(gain), difficulty: gain.difficulty,
    stake: combatStakeRef('charges-du-pouvoir', undefined, cat),
  }, cat);
}

/** CRB 048 l.19-25 */
function appliquerLesChargesDuPouvoir(get: Get, set: Set, step: CascadeStep, hero: Combatant | undefined): EntreeDuJournal[] {
  if (!hero || !step.result || step.result.success) return [];
  const cat = get().catalogue;
  const lu = { ...hero };
  const niveau = perdreUnStanding(lu, refLabel('regles', { id: 'charges-du-pouvoir' }, undefined, cat), cat);
  set((s: Jeu) => ecrireActeur(s, hero.id, (h) => ({ ...h, activeEffects: lu.activeEffects, careerLevel: lu.careerLevel })));
  return [niveau === null
    ? entreeDeFait(lu, { genre: 'standing', cible: lu.id, camp: campOf(lu), valeur: -1, statut: actorStatus(lu, cat), raison: 'chargesDuPouvoir' })
    : entreeDeFait(lu, { genre: 'niveauDeCarriere', cible: lu.id, camp: campOf(lu), valeur: -1, niveau, raison: 'chargesDuPouvoir' })];
}

/** Les investisseurs de l'Entreprise du héros `heroId` (`entrepriseDuHeros`) refusent son intérêt ou renient sa dette
 *  (`refus`), ou paient (`undefined`) à la clôture (`interetsDeCloture`) ; sans Entreprise, rien. ADE3 07 l.23, l.29 */
export function refuserLaDette(get: Get, set: Set, heroId: string, refus: RefusDeLaDette | undefined): void {
  const ref = entrepriseDuHeros(get(), heroId);
  if (ref) ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (e) => entrepriseQuiRefuse(e, refus)));
}

/** Les intérêts du devis (`interetsDeCloture`) : chacun payé, débité de ses investisseurs et investi, ou manqué, un impayé
 *  de plus ; le refus levé sur l'Entreprise de chaque héros du groupe (`entrepriseDuHeros`). Rend les entrées du journal qui
 *  les disent, et le porteur du palier de chaque intérêt manqué (`porteurDuPalier`). ADE3 07 l.19, l.23, l.27-29 ;
 *  ADE3 12 l.19 */
function reglerLesInterets(get: Get, set: Set, interets: readonly InteretDeCloture[]): { lignes: EntreeDuJournal[]; impayes: SuiteDuReposDInterlude['impayes'] } {
  const regles = interets.map((i) => ({
    ...i, debits: i.debits && payWithAllocation(get, set, { debits: fromBrassParCle(i.debits), motif: 'interlude' }) ? i.debits : null,
  }));
  const siennes = herosDeLInterlude(get()).flatMap((h) => entrepriseDuHeros(get(), h.id) ?? []);
  const leves = (es: Jeu['entreprises']) => siennes.reduce((acc, ref) => avecLEntreprise(acc, ref, (e) => entrepriseQuiRefuse(e, undefined)), es);
  ecrireLesEntreprises(get, set, (es) => leves(regles.reduce((acc, i) => avecLEntreprise(acc, i.entreprise, (e) => entrepriseApresLInteret(e, i.debits)), es)));
  const lignes = regles.map((i) => {
    return entreeDeDonnee({ category: 'lieuxServices', id: sorteDeLEntreprise(get(), i.entreprise) }, i.debits
      ? { nature: 'interetPaye', montant: i.montant, creancier: i.creancier }
      : { nature: 'interetManque', montant: i.montant, creancier: i.creancier, impayes: entrepriseDe(get(), i.entreprise)?.dette?.impayes ?? 0 });
  });
  const impayes = regles.flatMap((i) => {
    const heroId = i.debits ? undefined : porteurDuPalier(get(), i.entreprise, herosDeLInterlude(get()));
    return heroId === undefined ? [] : [{ heroId, entreprise: cleDuNoeud(i.entreprise) }];
  });
  return { lignes, impayes };
}

/** Chaque Entreprise garde les Sources que ses investisseurs ont prises cet interlude (`entreprisesALaCloture`), puis ce
 *  que ses Événements ont posé jusqu'à la clôture meurt (`entreprisesPurgees`), et les marques des établissements s'usent
 *  (`userLesMarques`), ses aménagements accordés au niveau qui lui reste (`amenager`) et ses biens comptés (`compterLesBiens`). ADE3 06 l.42 ; ADE3 09 l.15, l.35 ; ADE3 18 l.27 ; ADE3 19 l.25 ; DSLF 060 */
function cloreLesEntreprises(get: Get, set: Set): void {
  const prises = Object.fromEntries(Object.entries(get().interlude?.perHero ?? {}).map(([id, st]) => [id, st.sourcesDeRevenus ?? []]));
  ecrireLesEntreprises(get, set, () => entreprisesPurgees(entreprisesALaCloture(get(), prises), 'cloture'));
  userLesMarques(get, set, 'cloture');
  for (const ref of etablissementsDEntreprise(get())) for (const l of amenager(get, set, ref)) get().ecrireAuJournal(l);
  compterLesBiens(get, set);
}

/** Applique au groupe le devis `devis` de la clôture de son interlude : les rétrogradations, à chaque copie du héros
 *  (`ecrireActeur`), le niveau perdu des établissements sans entretien (`dechoir`), les gens qui manquent aux autres engagés pour l'interlude suivant (`remplacer`), les intérêts de ses Entreprises et les quotas de ses
 *  membres (`reglerLesInterets`, `reglerLesQuotas`) avant le gaspillage, le gaspillage, puis les
 *  sommes remises. Rend les entrées du journal qui le disent et les impayés des intérêts manqués. LDB 23 l.15, l.33,
 *  l.189 ; CRB 044 l.25 ; CRB 048 l.53, l.176 ; ADE3 07 l.19 ; DSLF 058 l.7 */
function appliquerLeDevis(get: Get, set: Set, devis: DevisDeCloture): { lignes: EntreeDuJournal[]; impayes: SuiteDuReposDInterlude['impayes'] } {
  const lines: EntreeDuJournal[] = [];
  for (const { heroId, niveau } of devis.retrogradations) {
    set((s: Jeu) => ecrireActeur(s, heroId, (h) => ({ ...h, careerLevel: niveau })));
    const h = garanti(membreParId(get(), heroId), heroId, 'membre rétrogradé');
    lines.push(entreeDeFait(h, { genre: 'niveauDeCarriere', cible: h.id, camp: campOf(h), valeur: -1, niveau, raison: 'sansRevenus' }));
  }
  for (const ref of devis.entretiensManques) lines.push(...dechoir(get, set, ref));
  const delaisses = new Set(devis.entretiensManques.map(cleDuNoeud));
  for (const { ref, service } of biensDesHeros(get())) {
    if (entreeDe('lieuxServices', service.kind.id, get().catalogue)?.entretien && !delaisses.has(cleDuNoeud(ref))) lines.push(...remplacer(get, set, ref, true));
  }
  const interets = reglerLesInterets(get, set, devis.interets);
  lines.push(...interets.lignes, ...reglerLesQuotas(get, set, devis.quotas));
  for (const g of devis.gaspillages) debitBourse(get, set, g.heroId, fromBrass(g.brass), { motif: 'gaspillage' });
  lines.push(...faitsDuMouvement(get(), Object.fromEntries(devis.gaspillages.map((g) => [g.heroId, fromBrass(g.brass)])), -1, { libelle: msg('if.gaspillage') }));
  for (const r of devis.revenus) creditBourse(get, set, r.heroId, fromBrass(r.brass));
  lines.push(...faitsDuMouvement(get(), Object.fromEntries(devis.revenus.map((r) => [r.heroId, fromBrass(r.brass)])), 1, { entite: { kind: 'activite', id: 'revenus' } }));
  const versees = devis.dettes.filter((d) => d.payee > 0);
  for (const { heroId, payee } of versees) {
    debitBourse(get, set, heroId, fromBrass(payee), { motif: 'interlude' });
    set((s: Jeu) => ecrireActeur(s, heroId, (h) => ({ ...h, activeEffects: dettesPayees(h, payee) })));
  }
  lines.push(...faitsDuMouvement(get(), Object.fromEntries(versees.map((d) => [d.heroId, fromBrass(d.payee)])), -1, { libelle: msg('if.dette') }));
  return { lignes: lines, impayes: interets.impayes };
}

/** Les gens qui aident l'équipe d'un ouvrage (`equipe.aide`) où une séance s'est faite cet interlude y ajoutent chacun 1 DR, de
 *  l'établissement d'un héros du groupe dans la ville où il se mène ; chacun n'en sert qu'un, le premier à qui il manque des DR ; il
 *  peut s'achever. LSS 42 l.44 */
function aiderLesOuvrages(get: Get, set: Set): void {
  const cat = get().catalogue;
  const monde = { villeDuLieu: (l: IdDeLieu) => villeDuLieu(get().worldMap, l) };
  const biens = biensDesHeros(get());
  const occupes = new Map<string, number>();
  for (const proprietaire of get().party) for (const { oeuvre, ...ouvrage } of proprietaire.ouvrages ?? []) {
    if (!oeuvre) continue;
    const def = garanti(activityById(ouvrage.activite, cat), ouvrage.activite, 'Activité de l’ouvrage');
    const fixe = garanti(ouvrageFixeDe(def), def.id, 'travail d’une équipe');
    const { lieu } = ouvrage;
    const aide = fixe.equipe?.aide;
    const gens = aide && lieu !== undefined
      ? biens.filter(({ ref, service }) => service.kind.id === aide.sorte.id && memeVille(monde, ref.lieu, lieu)).reduce((n, { ref, service }) => {
        const cle = `${cleDuNoeud(ref)}#${aide.marque}`;
        const pris = occupes.get(cle) ?? 0;
        const venus = Math.min(compteDeLaMarque(marquesActives(service), aide.marque) - pris, ouvrage.cible - ouvrage.fait - n);
        occupes.set(cle, pris + venus);
        return n + venus;
      }, 0) : 0;
    ecrireLOuvrage(proprietaire, ouvrage.uid, ouvrage);
    if (!gens) continue;
    const total = ouvrage.fait + gens;
    const { lines, flows } = total >= ouvrage.cible ? acheverLOuvrageFixe(get, { proprietaire, ouvrage }, def, fixe, 0) : { lines: [cumulerLOuvrage({ proprietaire, ouvrage }, total, false, cat)], flows: [] };
    set(touchActors(get()));
    get().ecrireAuJournal(lines);
    for (const flow of flows) jouerFlowEntier(runFlow(get, set, flow, def.label, { heroId: proprietaire.id, activite: def.id }));
  }
}

/** Clôture : applique le devis (`devisDeCloture`, `appliquerLeDevis`) que le récap affiche, puis le temps passe (repos
 *  standard, nourri sous la règle `argent-a-gaspiller`, payé chaque jour sans elle), puis les Tests de gain des
 *  devoirs du rang. Touche toutes les bourses : geste du groupe, la validation de l'interlude
 *  (`fenetreValider('interlude')`). LDB 23 l.15-17, l.33, l.189 ; CRB 047 l.93 ; CRB 048 l.19, l.176 ; ADE3 07 l.19 ;
 *  MyEdO/game#7129 */
export function cloreLInterlude(get: Get, set: Set): void {
  const itl = get().interlude;
  if (!itl) return;
  const devis = devisDeCloture({ ...get(), interlude: itl });
  const { lignes: lines, impayes } = appliquerLeDevis(get, set, devis);
  cloreLesEntreprises(get, set);
  aiderLesOuvrages(get, set);
  oublierLInterlude(set);
  // LDB 23 l.147 ; #509
  resetInterruptedFavorProgress(get, set);
  set({ interlude: null, ambitionsSoldees: [], screen: 'campaign', ...touchActors(get()) });
  for (const l of lines) get().ecrireAuJournal(l);
  const suite: SuiteDuReposDInterlude = structuredClone({ lots: devis.lots, testsDeGain: devis.testsDeGain, impayes });
  sleepParty(get, set, devis.jours, { fedDaily: regle('argent-a-gaspiller', get().catalogue) ? 'offert' : 'paye', travail: true, suite: [{ verbe: 'terminerLInterlude', suite }] });
}

/** Les suites de la clôture de l'interlude, sur ses héros vivants (`membreParId`) : le palier de la table des impayés
 *  (`TABLE_DES_IMPAYES`) de chaque intérêt manqué, le personnel parti remplacé (`remplacerLePersonnel`), puis les Tests de gain
 *  des devoirs du rang (`etapeDesChargesDuPouvoir`) par la porte des jets (`openSequence`). ADE3 07 l.27-29 ; ADE3 09 l.59 ;
 *  CRB 048 l.19 */
function jouerLesSuitesDeCloture(get: Get, set: Set, suites: Pick<SuiteDuReposDInterlude, 'impayes' | 'testsDeGain'>): void {
  for (const { heroId, entreprise } of suites.impayes) {
    const h = membreParId(get(), heroId);
    const impayes = get().entreprises[entreprise]?.dette?.impayes;
    if (!h || h.dead || impayes === undefined) continue;
    const rangee = findTableEntry(findEffectTableById(TABLE_DES_IMPAYES, get().catalogue).entries, impayes);
    for (const l of jouerLaRangee(get, set, rangee, [h], 'chaqueHeros')) get().ecrireAuJournal(l);
  }
  remplacerLePersonnel(get, set);
  const etapes = suites.testsDeGain.flatMap((id) => {
    const h = membreParId(get(), id);
    const etape = h && !h.dead ? etapeDesChargesDuPouvoir(get(), h) : undefined;
    return etape ? [etape] : [];
  });
  openSequence(get, set, { title: msg('if.chargesDuPouvoirTitre'), icon: 'caracteristique/soc', purpose: INTERLUDE_PURPOSE, steps: etapes });
}

/** ACE 93 l.15 ; CRB 048 l.19 ; ADE II 26-29 ; ADE3 07 l.27-29 */
function terminerLInterludeApresLeRepos(get: Get, set: Set, suite: SuiteDuReposDInterlude): void {
  if (suite.lots.length) {
    const avant = comptePorteursDeSuite(get());
    const after: EntreeDuJournal[] = [];
    for (const { heroId, lots } of suite.lots) {
      const h = membreParId(get(), heroId);
      if (!h || h.dead) continue;
      for (const lot of lots) after.push(...jouerDesOps(get, set, h, lot.ops, { idNeuf: get().forgerUnId, ...lot.ctx, catalogue: get().catalogue }));
    }
    set(touchActors(get()));
    for (const l of after) get().ecrireAuJournal(l);
    return cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'terminerLInterlude', suite: { ...suite, lots: [] } }]);
  }
  // La séquence ouverte la dernière tient la main : la bataille s'ouvre d'abord, sous les Tests de clôture. ADE II 28 l.9
  if (get().massBattle?.phase === 'prep') {
    engagerLaBataille(get, set);
    set({ screen: 'massBattle' });
  }
  jouerLesSuitesDeCloture(get, set, suite);
}

export function creerActionsDInterlude(get: Get, set: Set) {
  return {
    ouvrirLInterlude: (weeks) => ouvrirLInterlude(get, set, weeks),
    deposerALaBanque: (heroId, kind, amountBrass, indice) => bankDeposit(get, set, heroId, kind, amountBrass, indice),
    retirerDeLaBanque: (depotId) => bankWithdraw(get, set, depotId),
    commanderLObjet: (heroId, articleId) => orderItem(get, set, heroId, articleId),
  } satisfies FabriqueDuNoyau;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    terminerLInterlude: (get, set, { suite }) => terminerLInterludeApresLeRepos(get, set, suite),
    reprendreAvecLeTuteur,
    garderLesArtisans,
    jeterLActiviteConfiee,
    reprendreLesRevenus,
  },
  appliers: {
    /** La Particularité que désigne le dé, puis la suivante (`seMeprendre`). ADE II 21 l.51-52 */
    qualiteDObjet: (get, set, step, hero) => {
      const total = step.de?.result?.total;
      const tenue = step.meta?.etude;
      if (!hero || !tenue || total === undefined) return;
      const { parmi, ...etude } = tenue;
      return { applique: seMeprendre(get, set, hero, { ...etude, soupcons: [...etude.soupcons, parmi[total - 1]] }) };
    },
    /** La LIGNE tirée résout l'événement régional. */
    evenementRegional: (get, set, step) => {
      const rolled = step.table?.result;
      if (!rolled) return;
      return { applique: finishRegionalEvent(get, set, rolled.roll) };
    },
    /** La LIGNE tirée résout la table du groupe (`denouerLaTableDuGroupe`). LSS 48 l.39 */
    tableDuGroupe: (get, set, step) => (step.table?.result ? { applique: denouerLaTableDuGroupe(get, set, step.table, step.table.result) } : undefined),
    /** La table choisie par le héros de l'étape ouvre le tirage de son Événement (`eventStep`). ADE3 09 l.5 */
    tableDEvenement: (get, set, step, hero) => {
      if (!hero || step.chosen === undefined) return;
      pushStep(set, eventStep(hero, step.chosen, get().catalogue), INTERLUDE_PURPOSE);
      return { applique: [] };
    },
    /** La Cible choisie s'écrit sur chaque exemplaire de la Qualité (`etapesDesCiblesARenommer`). DPG 34 l.53 */
    cibleRenommee: (get, _set, step, hero) => {
      const { cibleARenommer: vise } = step.meta ?? {};
      const it = hero?.items?.find((x) => x.uid === vise?.uid);
      if (!hero || !it || !vise || step.chosen === undefined) return;
      it.qualities = it.qualities?.map((q) => (q.id === vise.id && q.arg === vise.arg ? { ...q, arg: step.chosen } : q));
      recomputeLoadout(hero, get().catalogue);
      return { applique: [] };
    },
    /** Ce que choisit le héros de l'étape pour une op de son Entreprise (`appliquerLeChoixDeLEntreprise`).
     *  ADE3 09 l.107, l.123, l.127 ; ADE3 16 l.31 ; ADE3 17 l.37 */
    choixDeLEntreprise: (get, set, step, hero) => (hero ? { applique: appliquerLeChoixDeLEntreprise(get, set, step, hero.id) } : undefined),
    /** Le Personnage à qui l'enseignant prête un rang de Talent (`appliquerLeChoixDuPret`). AA 85 l.40 */
    choixDuPret: (get, set, step, hero) => (hero ? { applique: appliquerLeChoixDuPret(get, set, step, hero.id) } : undefined),
    /** La rangée de la suite jouée pour le héros de l'étape (`etapeDeLaSuite`). ADE3 18 l.31 */
    suiteDEvenement: (get, set, step, hero) => {
      const id = step.meta?.rangeeDeSuite;
      if (!hero || typeof id !== 'string') return;
      const { rangee } = garanti(rangeesNommees(get().catalogue).find((r) => r.rangee.id === id), id, 'rangée de la suite');
      return { applique: jouerLaRangee(get, set, rangee, [hero], 'chaqueHeros') };
    },
    /** La rangée tirée, ou rejouée par une marque, résout l'Événement de l'établissement (`denouerLEvenementDuBien`).
     *  DSLF 060 l.5, l.51 */
    evenementDuBien: (get, set, step, hero) => {
      const { bien, rangeeDeSuite } = step.meta ?? {};
      const id = step.table?.result?.id ?? rangeeDeSuite;
      if (!hero || !bien || id === undefined) return;
      const { rangee } = garanti(rangeesNommees(get().catalogue).find((r) => r.rangee.id === id), id, 'rangée de l’Événement');
      return { applique: denouerLEvenementDuBien(get, set, hero, bien, rangee) };
    },
    /** Le dé tombé chiffre un compte de l'exploitation du bien, l'étape sans dé la règle (`pousserLExploitation`).
     *  Salzenmund 65 l.74-90 */
    exploitationDuBien: (get, set, step, acteur) => {
      const { bien, compte, heroId } = step.meta ?? {};
      const hero = acteur ?? get().party.find((h) => h.id === heroId);
      const total = step.de?.result?.total;
      if (!hero || !bien) return;
      const applique = compte === undefined ? reglerLExploitation(get, set, bien, hero) : [];
      if (compte !== undefined && total !== undefined) chiffrerLExploitation(get, set, bien, compte, total);
      pousserLEvenementSuivant(get, set, hero);
      return { applique };
    },
    /** La rangée tirée résout l'évolution du Contact (`denouerLEvolutionDuContact`). DSLF 053 l.9 */
    evolutionDuContact: (get, set, step, hero) => {
      const { contact } = step.meta ?? {};
      const id = step.table?.result?.id;
      if (!hero || !contact || id === undefined) return;
      const { rangee } = garanti(rangeesNommees(get().catalogue).find((r) => r.rangee.id === id), id, 'rangée de l’évolution');
      return { applique: denouerLEvolutionDuContact(get, set, hero, contact, rangee) };
    },
    /** La LIGNE tirée résout l'Événement du héros de l'étape, sauf si l'inversion de son jet lui est offerte : le choix
     *  d'inverser la suit (`inversionDEvenement`). Lustria 86 l.100 */
    evenementDInterlude: (get, set, step, hero) => {
      const rolled = step.table?.result;
      if (!rolled || !hero || !step.table) return;
      const evenement = { tableId: step.table.tableId, roll: rolled.roll };
      const inverse = inversionOfferte(get(), hero.id, evenement.tableId, evenement.roll);
      const choix = inverse !== undefined && choixDInverser(hero, evenement, inverse);
      return choix ? { insert: [choix] } : { applique: finishInterludeEvent(get, set, hero, evenement) };
    },
    /** Le héros garde son jet ou l'inverse ; inversé, nul autre ne l'inversera cet interlude. Lustria 86 l.100 */
    inversionDEvenement: (get, set, step, hero) => {
      const tableId = step.meta?.tableDInterlude;
      const roll = step.meta?.jetDInterlude;
      if (!hero || tableId === undefined || roll === undefined) return;
      const evenement = { tableId, roll };
      const inverse = step.chosen === 'inverser' ? inversionOfferte(get(), hero.id, evenement.tableId, evenement.roll) : undefined;
      if (inverse === undefined) return { applique: finishInterludeEvent(get, set, hero, evenement) };
      return { applique: finishInterludeEvent(get, set, hero, { ...evenement, roll: inverse }, true) };
    },
    bourseDInterlude: (get, set) => {
      const applique = finishInterludeDraw(get, set);
      return { applique: applique.length ? applique : [entreeDeSansObjet(msg('step.bourseDInterlude'), { motif: 'bourseIntacte' })] };
    },
    choixDeBete: appliquerLeChoixDeBete,
    testDeBete: appliquerLeTestDeBete,
    choixDUnObjet: appliquerLeChoixDUnObjet,
    bonusDeDressage: (...args) => appliquerLeBonusDeDressage(...args),
    deBancaire: (get, set, step) => ({ applique: appliquerLeDeBancaire(get, set, step) }),
    interetBancaire: (get, set, step) => ({ applique: appliquerLIndiceBancaire(get, set, step) }),
    chargesDuPouvoir: entrepris((get, set, step, hero) => ({ applique: appliquerLesChargesDuPouvoir(get, set, step, hero) })),
    expeditionFinancee: (get, set, step, hero) => {
      const applique = appliquerLExpedition(get, set, step, hero);
      return applique && { applique };
    },
    /** Son Flow est sa suite (`apresSuite`). MyEdO/game#7489 */
    effetDiffere: () => ({ applique: [] }),
    conscienceDeLExecutant: (get, set, { id, de, meta }) => {
      travaillerSelonSaConscience(get, set, garanti(meta, id, 'travail payé'), garanti(de?.result, id, 'dé tombé').total);
      return { applique: [] };
    },
    /** L'ordre donné ou non, l'employé fait son travail, bâclé sur un échec. AA 74 l.203 */
    ordreALExecutant: entrepris((get, set, step) => {
      const meta = garanti(step.meta, step.id, 'travail payé');
      faireLeTravailPaye(get, set, meta, step.result?.success ? undefined : meta.malus);
      return { applique: [] };
    }),
    [ACTIVITE_KIND]: entrepris(appliquerLActivite),
    activiteConfiee: entrepris(appliquerLActiviteConfiee),
    seanceDArtefact: entrepris(appliquerLaSeance),
    produitFini: entrepris(appliquerLeProduitFini),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  annonces: {
    /** Ce que les bourses vont perdre. */
    bourseDInterlude: (s) => {
      const entrees = entreesDesPertes(s, denouementDuTirage(s));
      return entrees.length ? entrees : [entreeDeSansObjet(msg('step.bourseDInterlude'), { motif: 'bourseIntacte' })];
    },
  } satisfies PartDeTable<'annonces', readonly ['bourseDInterlude']>,
  famillesTirables: [tablesDIntermede],
} satisfies FragmentDeTables;
