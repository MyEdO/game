/**
 * RÉPARER UNE COQUE EN ROUTE, hors bataille, à bord comme à la halte (`tables-de-coque.json › reparations`) : un Critique avec
 * le matériel de bord, ou de fortune un Critique ou des Blessures, qui reviennent à la fin de l'aventure
 * (`rendreLesAvaries`). Chaque dé est à la porte. EER 014 l.115 ; DPG 28 l.25 ; #7421
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { coeurDeLaPartie, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { formatDice } from '../engine/dice';
import { sertLeMetier } from '../engine/items';
import type { Applique } from '../engine/faits';
import { materielDeBord } from '../engine/feuDeCoque';
import { entreeDeCompte, entreeDeGeste, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { tableDeLaCoque } from '../engine/shipBuild';
import { critiquesEnVigueur, defaireLeRafistolage, entreeDuCritiqueDeNavire, estRafistole, rafistoler } from '../engine/critiquesAuRegistre';
import { peutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { estJete } from '../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, libelleDeDifficulte, type Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { accueilDuMonde, pushStep } from './cascade';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { fixerLUsureDuMateriel } from './incendieDeCoque';
import { designeGaranti } from './ligneDeJet';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { actorIn, equipageApte } from './monde/combatants';
import { damageHull } from './monde/shipDamage';
import { appliquerAuNavire, navireVise } from './navireOps';
import type { CascadeStep } from './pendings';
import { refusAQuai } from './portFlow';
import { refuserGeste } from './refusVisible';
import { choiceStep, dieStep, idDansLaSequence, monoStep, openSequence, testeurDOffice } from './rollSeam';
import { fixerLesCritiquesDuNavire, setVesselHull } from './seaVoyageFlow';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['choixDeReparation', 'reparationDeCoque', 'blessuresRafistolees'] as const;

type EtatAReparer = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qu'on répare : le Critique `critique` du registre avec le matériel de bord, ou, de fortune, ce Critique ou des
 *  Blessures sans lui. EER 014 l.115 ; DPG 28 l.25 */
export interface GesteDeReparation { voie: 'critique' | 'fortune'; critique?: string }

const TERMINER = 'terminer';
const cleDuGesteDeReparation = ({ voie, critique }: GesteDeReparation): string => (critique === undefined ? voie : `${voie}/${critique}`);

/** La coque du navire de campagne et ce que sa table en laisse réparer en route ; `undefined` sans rien. PUR. */
function coqueAReparer(s: EtatAReparer) {
  const coque = navireVise(s)?.coque;
  const reparations = coque && tableDeLaCoque(coque, catalogueDu(s))?.reparations;
  return reparations && { coque, reparations };
}

/** Le navire de campagne se répare-t-il en route ? EER 014 l.115 ; DPG 28 l.25. PUR. */
export const seRepareEnRoute = (s: EtatAReparer): boolean => coqueAReparer(s) !== undefined;

type Reparations = NonNullable<ReturnType<typeof coqueAReparer>>['reparations'];
type TestDeReparation = Pick<Reparations['fortune'], 'skill' | 'characteristic' | 'difficulty' | 'minutes'>;

/** Les membres du groupe qui portent les outils du Métier de `test` et peuvent le tenter. EER 014 l.115 ; DPG 28 l.25 */
const reparateurs = (s: EtatAReparer, test: TestDeReparation): Combatant[] => {
  const cat = catalogueDu(s);
  return equipageApte(s.party).filter((h) => peutTenter(h, test, cat)
    && (!test.skill || (h.items ?? []).some((i) => sertLeMetier({ id: i.trappingId, spec: i.spec }, 'outils', garanti(test.skill, h.id, 'Métier de la réparation'), cat))));
};

function refusDuReparateur(s: EtatAReparer, test: TestDeReparation): RaisonDuRefus | undefined {
  if (reparateurs(s, test).length) return undefined;
  const savant = equipageApte(s.party).find((h) => peutTenter(h, test, catalogueDu(s)));
  return savant && test.skill ? { motif: 'sansOutils', qui: nomDe(savant), metier: test.skill } : refusPersonneNePeutTenter(designeGaranti(test, 'refusDuReparateur'));
}

type OffreDeReparation = GesteDeReparation & { test: TestDeReparation; refus?: RaisonDuRefus; restants?: number };

/** Ce que le groupe peut entreprendre sur la coque abîmée, chaque geste à son refus. EER 014 l.115 ; DPG 28 l.25. PUR. */
function offresDeReparation(s: EtatAReparer): OffreDeReparation[] {
  const visee = coqueAReparer(s);
  if (!visee) return [];
  const { coque, reparations: { critique, fortune } } = visee;
  const cles = [...new Set(coque.critEntriesSuffered)];
  const lot = critique && materielDeBord(coque, catalogueDu(s)).find((m) => m.objet === critique.materiel.id);
  const refusDeFortune = refusDuReparateur(s, fortune);
  return [
    ...(critique && lot ? cles.map((cle): OffreDeReparation => ({
      voie: 'critique', critique: cle, test: critique, restants: lot.restants,
      refus: lot.restants ? refusDuReparateur(s, critique) : { motif: 'sansMaterielDeBord', objet: critique.materiel },
    })) : []),
    ...critiquesEnVigueur(cles).map((cle): OffreDeReparation => ({ voie: 'fortune', critique: cle, test: fortune, refus: refusDeFortune })),
    ...(coque.wounds.current < coque.wounds.max ? [{ voie: 'fortune', test: fortune, refus: refusDeFortune } satisfies OffreDeReparation] : []),
  ];
}

/** Le refus de réparer en route le navire de campagne : rien d'abîmé, ou le motif de chaque geste ; `null` : le groupe s'y met.
 *  EER 014 l.115 ; DPG 28 l.25. PUR. */
export function refusDeReparerEnRoute(s: EtatAReparer): RaisonDuRefus | null {
  const offres = offresDeReparation(s);
  if (!offres.length) return { motif: 'hullIntact' };
  return offres.every((o) => o.refus) ? offres[offres.length - 1].refus ?? null : null;
}

const nomDuCritique = (cle: string, cat: Catalogue) => {
  const nom = dataLabel(entreeDuCritiqueDeNavire(cle, cat).entree.label);
  return estRafistole(cle) ? t('shipCrit.rafistole', { critique: nom }) : nom;
};

/** LE CHOIX DE RÉPARER, tenu par le réparateur d'office : chaque geste dit son Test, son temps et ce qu'il use ; `undefined`
 *  quand aucun ne se tente. EER 014 l.115 ; DPG 28 l.25 */
export function etapeDuChoixDeReparation(get: Get): BuiltCascadeStep | undefined {
  const s = get();
  const { catalogue } = s;
  const offres = offresDeReparation(s);
  const ouverte = offres.find((o) => !o.refus);
  if (!ouverte) return undefined;
  const { fortune } = garanti(coqueAReparer(s), 'navire', 'coque à réparer').reparations;
  const degats = formatDice(fortune.blessures.dice);
  const dit = ({ test, voie, critique, restants }: OffreDeReparation) => {
    const base = {
      minutes: test.minutes,
      test: t('extinction.test', { test: testSkillLabel(test, catalogue) ?? '', difficulte: libelleDeDifficulte(test.difficulty ?? DIFFICULTE_PAR_DEFAUT, coeurDeLaPartie(catalogue)) }),
    };
    return voie === 'critique' ? t('reparation.detailCritique', { ...base, n: restants ?? 0 })
      : critique === undefined ? t('reparation.detailBlessures', { ...base, degats }) : t('reparation.detailFortune', base);
  };
  return choiceStep({
    id: idDansLaSequence(get, 'choix-de-reparation'), kind: 'choixDeReparation', label: t('step.reparation'), icon: 'voyage/reparer',
    actorId: garanti(testeurDOffice({ membres: reparateurs(s, ouverte.test) }, ouverte.test, 'role', catalogue), 'groupe', 'réparateur de l’appareil').actor.id,
    options: [
      ...offres.map((o) => ({
        key: cleDuGesteDeReparation(o),
        label: o.critique === undefined ? t('reparation.blessures') : t(`reparation.${o.voie}`, { critique: nomDuCritique(o.critique, catalogue) }),
        detail: dit(o), ...(o.refus ? { refus: o.refus } : {}),
      })),
      { key: TERMINER, label: t('reparation.terminer') },
    ],
    defaultChoice: TERMINER,
  });
}

/** Le groupe répare son appareil là où il est posé. EER 014 l.115 ; DPG 28 l.25 */
export function reparerEnRoute(get: Get, set: Set): void {
  const refus = refusAQuai(get()) ?? refusDeReparerEnRoute(get());
  if (refus) return void refuserGeste(get, set, refus);
  const choix = etapeDuChoixDeReparation(get);
  if (choix) openSequence(get, set, { title: t('step.reparation'), icon: 'voyage/reparer', purpose: 'test', steps: [choix] });
}

/** Met à la porte le Test du geste `o`, parmi qui a les outils. EER 014 l.115 ; DPG 28 l.25 */
function eprouver(get: Get, set: Set, o: OffreDeReparation): void {
  const { catalogue } = get();
  const { voie, critique, test: { minutes, difficulty = DIFFICULTE_PAR_DEFAUT, skill, characteristic } } = o;
  const { fortune } = garanti(coqueAReparer(get()), 'navire', 'coque à réparer').reparations;
  const etape = monoStep({
    id: idDansLaSequence(get, 'reparation-de-coque'), kind: 'reparationDeCoque', icon: 'voyage/reparer', difficulty,
    label: voie === 'critique' ? t('step.reparation') : t('step.reparationDeFortune'),
    groupe: { membres: reparateurs(get(), o.test) }, test: { skill, characteristic },
    stake: voie === 'critique' ? stakeRef('voyage', 'reparation-de-coque', { values: { minutes } }, catalogue)
      : critique === undefined ? stakeRef('voyage', 'reparation-de-fortune', { values: { minutes, degats: formatDice(fortune.blessures.dice) } }, catalogue)
      : stakeRef('voyage', 'critique-rafistole', { values: { minutes } }, catalogue),
    meta: { reparation: { voie, ...(critique === undefined ? {} : { critique }) } },
  }, catalogue);
  if (etape) pushStep(set, etape, accueilDuMonde);
}

/** Rouvre le choix de réparer si un geste se tente encore. */
function reprendre(get: Get, set: Set): void {
  const choix = etapeDuChoixDeReparation(get);
  if (choix) pushStep(set, choix, accueilDuMonde);
}

/** Le Critique `cle` devient `suite` au registre, ou en sort. */
function changerLeCritique(get: Get, set: Set, cle: string, suite: readonly string[]): Applique {
  const vessel = garanti(get().vessel, 'navire', 'navire réparé');
  const cles = vessel.criticals ?? [];
  const rang = cles.indexOf(cle);
  return fixerLesCritiquesDuNavire(get, set, vessel, cles.flatMap((c, i) => (i === rang ? suite : [c])));
}

/** Une pièce `objet` du matériel de bord est usée ; rend ce qu'il en reste. EER 014 l.115 */
function userLeMateriel(get: Get, set: Set, objet: string): number {
  const coque = garanti(navireVise(get())?.coque, 'navire', 'coque réparée');
  coque.materielUse = { ...coque.materielUse, [objet]: (coque.materielUse?.[objet] ?? 0) + 1 };
  fixerLUsureDuMateriel(get, set, { materielUse: coque.materielUse });
  return garanti(materielDeBord(coque, get().catalogue).find((m) => m.objet === objet), objet, 'matériel de bord').restants;
}

/** Le Test réussi du geste `g` : le Critique sort du registre et use une pièce, ou y reste rafistolé ; le dé des Blessures va à
 *  la porte. EER 014 l.115 ; DPG 28 l.25 */
function reussir(get: Get, set: Set, step: CascadeStep, g: GesteDeReparation): Applique {
  const { catalogue } = get();
  const { reparations: { critique, fortune } } = garanti(coqueAReparer(get()), step.id, 'coque à réparer');
  if (g.critique === undefined) {
    const de = dieStep({
      id: idDansLaSequence(get, 'blessures-rafistolees'), kind: 'blessuresRafistolees', icon: 'voyage/reparer', actorId: step.actorId, label: t('step.reparationDeFortune'),
      spec: fortune.blessures.dice, mod: garanti(step.result, step.id, 'Test de la réparation').sl, meta: step.meta,
      stake: stakeRef('voyage', 'reparation-de-fortune', { values: { minutes: fortune.minutes, degats: formatDice(fortune.blessures.dice) } }, catalogue),
    });
    if (de) pushStep(set, de, accueilDuMonde);
    return [];
  }
  const reparateur = garanti(actorIn(get(), step.actorId ?? ''), step.id, 'réparateur');
  const objet = g.voie === 'critique' ? garanti(critique, step.id, 'réparation d’un Critique').materiel : undefined;
  const materiel = objet && { objet: { id: objet.id }, restants: userLeMateriel(get, set, objet.id) };
  const leve = changerLeCritique(get, set, g.critique, materiel ? [] : [rafistoler(g.critique)]);
  return [
    ...leve,
    entreeDeGeste({ id: reparateur.id, nom: nomDe(reparateur) }, { verbe: 'remettreEnEtat', critique: nomDuCritique(g.critique, catalogue), ...(materiel ? { materiel } : {}) }),
  ];
}

/** Les Blessures rendues de fortune, comptées à part : elles reviennent. DPG 28 l.25 */
function rafistolerLaCoque(get: Get, set: Set, amount: number): Applique {
  const blessures = () => garanti(navireVise(get())?.coque, 'navire', 'coque réparée').wounds.current;
  const avant = blessures();
  const applique = appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount }] }, { idNeuf: get().forgerUnId, auteurId: null, label: t('step.reparationDeFortune') });
  const vessel = garanti(get().vessel, 'navire', 'navire réparé');
  set({ vessel: { ...vessel, blessuresRafistolees: (vessel.blessuresRafistolees ?? 0) + blessures() - avant } });
  return applique;
}

/** LA FIN DE L'AVENTURE rend au navire de campagne ce qui n'était que rafistolé : ses Critiques font effet, ses Blessures sont de
 *  nouveau perdues. DPG 28 l.25 */
export function rendreLesAvaries(get: Get, set: Set): EntreeDuJournal[] {
  const { vessel, catalogue } = get();
  if (!vessel) return [];
  const { blessuresRafistolees = 0, criticals = [] } = vessel;
  const revenus = criticals.filter(estRafistole).map(defaireLeRafistolage);
  if (!blessuresRafistolees && !revenus.length) return [];
  fixerLesCritiquesDuNavire(get, set, { ...vessel, blessuresRafistolees: undefined }, criticals.map(defaireLeRafistolage));
  const { coque } = garanti(navireVise(get()), vessel.uid, 'coque du navire de campagne');
  const pertes = damageHull(coque, Math.min(blessuresRafistolees, coque.wounds.current), { label: t('step.reparationDeFortune'), sansDeduction: true, idNeuf: get().forgerUnId });
  setVesselHull(get, set, coque.wounds.current, coque.wounds.max);
  return [
    ...pertes,
    ...revenus.map((cle): EntreeDuJournal => {
      const { entree, localisation } = entreeDuCritiqueDeNavire(cle, catalogue);
      return { sorte: 'critiqueDeNavire', critique: { localisation, rangee: { category: 'rangeesDeCritiqueDeCoque', id: entree.id } } };
    }),
  ];
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    choixDeReparation: (get, set, step) => {
      const offre = offresDeReparation(get()).find((o) => cleDuGesteDeReparation(o) === step.chosen);
      if (offre) eprouver(get, set, offre);
    },
    reparationDeCoque: (get, set, step) => {
      const geste = garanti(step.meta?.reparation, step.id, 'réparation en cours');
      if (!estJete(step.result)) return;
      const { critique, fortune } = garanti(coqueAReparer(get()), step.id, 'coque à réparer').reparations;
      const { minutes } = garanti(geste.voie === 'critique' ? critique : fortune, step.id, 'réparation de la coque');
      get().avancerLeTemps(minutes);
      const applique = [entreeDeCompte({ flux: 'voyage', quoi: 'travaux', minutes }), ...(step.result.success ? reussir(get, set, step, geste) : [])];
      if (!step.result.success || geste.critique !== undefined) reprendre(get, set);
      return { applique };
    },
    blessuresRafistolees: (get, set, step) => {
      const applique = rafistolerLaCoque(get, set, garanti(step.de?.result, step.id, 'dé des Blessures rendues').total);
      reprendre(get, set);
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
