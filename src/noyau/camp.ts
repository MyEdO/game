/** Le camp : campeurs, exposition, privations, marche forcée et pourvoi. */
import { aCampeParActivite } from './campDuTrajet';
import { severiteDExposition, type Ciel } from '../engine/ciel';
import type { IconId } from '../data/schemas/icons';
import type { Combatant, Difficulty, EffectSource } from '../engine/types';
import { type EntreeDuJournal } from '../engine/journal';
import { porteurParId } from './monde/combatants';
import { peutTenter, testValue } from '../engine/skills';
import { infectionsActives } from '../engine/cycleDesMaladies';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { issueDeTest } from '../engine/issueDeTest';
import { testDeLInfection } from './entretien/tests';
import { exposureTestCount, fixerLEcheanceDExposition, heaviestPossession, mettreALAbri, partyHasTent, type ExposureKind } from '../engine/exposure';
import { testDeRegle } from '../engine/reglesChiffrees';
import { bandeDeNuit, nextExposureWave, exposureWaveBand } from './nightBands';
import { idDansLaSequence, monoStep, choiceStep } from './rollSeam';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { type BuiltCascadeStep } from './stepBrand';
import type { CascadeStep } from './pendings/cascade';
import { aCourtDeVivres, appliquerLeTestDePrivation, type Besoin, vivresAssuresParmi } from '../engine/provisions';
import { entreeOfferteDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { jouerDesOps } from './effets/ops';
import { attendSonDestin } from './combat/hitModifiers';
import { appliquerLEchecDePrivation } from './echecDePrivation';
import { appliquerLEchecDExposition } from './echecDExposition';
import { expositionDeLaNuit } from './combat/meteo';
import { meteoDuLieu, cielSubiPar } from './meteoDuLieu';
import type { Get, Set } from './flowTypes';
import { dataLabel } from '../data/schemas/dataLabel';
import { t, type MsgKey } from '../i18n';
import { milieuxDuTest } from './milieuxDeLaCarte';

/** Libellé de la Compétence lancée, lu à la DONNÉE par id STABLE — jamais un littéral au call-site (#1341). */
export const SKILL_RESISTANCE = (cat: Catalogue): string => refLabel('skills', { id: 'resistance' }, undefined, cat);

/** Les campeurs vivants d'ids `ids`, relus dans l'état courant ; ni qui attend son Destin (`attendSonDestin`). */
export const campeursVivants = (get: Get, ids: readonly string[]): Combatant[] => ids.flatMap((id) => {
  const h = porteurParId(get(), id);
  return h && !h.dead && !attendSonDestin(get(), h) ? [h] : [];
});

/** Bande d'Exposition dehors, au camp ou en attendant, à l'adresse `id` (la route par défaut). LDB 18 l.324-332, CRB 037 l.55 */
export function buildExposureBand(
  get: Get, camperIds: readonly string[], nuit: Pick<ReturnType<typeof expositionDeLaNuit>, 'temperature'>, tests: number,
  { attente, id }: { attente?: true; id?: string } = {},
): ReturnType<typeof exposureWaveBand> {
  const { catalogue } = get();
  if (!nuit.temperature || tests <= 0) return { bande: [], applique: [] };
  return exposureWaveBand(campeursVivants(get, camperIds), {
    route: 'exposition-nocturne', auRepos: !attente, id, ...(attente ? { id: idDansLaSequence(get, 'exposition-nocturne', 'upkeep'), differeLaSuite: true } : {}), volet: nuit.temperature.volet, difficulte: nuit.temperature.difficulte, vagues: tests, temperature: nuit.temperature.id, etape: null,
    stake: stakeRef('nuit', 'exposition-nocturne', undefined, catalogue),
  }, catalogue);
}

/** L'applier commun des routes d'Exposition (`EXPOSURE_BAND_KINDS`). LDB 18 l.328-332 */
export const appliquerLExposition = bandeDeNuit((get, set, band, row, hero) => {
  if (hero.dead) return;
  const kind = band.meta?.kind as ExposureKind;
  fixerLEcheanceDExposition(hero, get().gameTime, get().catalogue);
  if (row.result!.success) return { applique: [] };
  const issue = issueDeTest(row.result!, { requis: 0 }, get().catalogue);
  // LDB 18 l.330
  const heavy = kind === 'chaleur' && entreeOfferteDe('stakes', 'exposition-delestage', get().catalogue) ? heaviestPossession(hero, get().catalogue) : undefined;
  const drop = heavy ? choiceStep({
    id: `${band.id}-${row.id}-drop`, kind: 'exposition-delestage', actorId: hero.id, icon: 'objet/divers',
    label: t('step.possessionLourde'),
    options: [{ key: 'jeter', label: t('opt.jeter', { quoi: heavy.label }) }, { key: 'garder', label: t('opt.garderPaquetage') }],
    defaultChoice: 'garder', // consommé par `runCascadeImmediate` (repos multi-jours)
    meta: { issue, ...(band.meta?.temperature ? { temperature: band.meta.temperature } : {}) },
  }) : undefined;
  if (heavy && drop) {
    return { applique: [], insert: [drop] };
  }
  // L'horloge est déjà à l'aube. CRB 037 l.55-59 et #6164 c.7652158286.
  const vagues = Number(band.meta?.waves ?? 1);
  const restantes = vagues - Number(band.meta?.wave ?? 0) - 1;
  const ecoulees = band.kind === 'exposition-nocturne' && vagues > 1 ? Math.round(8 * 60 * restantes / vagues) : 0;
  return appliquerLEchecDExposition(get, set, hero, kind, band.meta?.temperature, issue, ecoulees);
}, (get, _set, band, _ctx, suites) => suitesPuisVague(get, band, suites));

/** L'applier de la bande de Faim ou de Soif : le Test réussi, ou l'échec et son dé (`appliquerLEchecDePrivation`). LDB 18 l.336-340 */
export function appliquerLaPrivationDeLaNuit(besoin: Besoin) {
  return bandeDeNuit((get, set, _band, row, hero) => (row.result!.success
  ? { applique: appliquerLeTestDePrivation(hero, besoin, true, null, get().catalogue, crochetsDeBlessure(get, set).onPerteHorsCoup).log }
  : appliquerLEchecDePrivation(get, set, hero, besoin)));
}

/** Les étapes `suites` qu'ouvre un échec d'Exposition (délestage, dé de la défaillance), puis la vague suivante de `band` :
 *  elle se construit après elles, la dernière la déclenche (`meta.nextWaveOf`). */
export function suitesPuisVague(get: Get, band: CascadeStep | undefined, suites: readonly BuiltCascadeStep[]): BuiltCascadeStep[] {
  if (!band) return [...suites];
  if (!suites.length) return nextExposureWave(get, band);
  const last = suites[suites.length - 1];
  last.meta = { ...last.meta, nextWaveOf: String(band.id) };
  return [...suites];
}

/** Les ops `ops` de `source` (une maladie, ou l'origine d'un symptôme octroyé), jouées à son porteur `hero` : elle est l'entité
 *  SOURCE de ce qu'elles infligent. */
export function opsDeLaSource(get: Get, set: Set, hero: Combatant, ops: readonly GameOp[], source: EffectSource | undefined,
  ctx: Pick<OpsCtx, 'location' | 'issue' | 'onTempsDeMaladie'>): EntreeDuJournal[] {
  const { forgerUnId, catalogue } = get();
  return jouerDesOps(get, set, hero, ops, { idNeuf: forgerUnId, auteurId: null, ...(source ? { source } : {}), catalogue, ...ctx });
}

/** Icône d'étape de cascade par `kind` de Test d'entretien différé. */
export const UPKEEP_STEP_ICON: Record<string, IconId> = {
  'plaie-ouverte': 'medical/infection', 'infection-plaie': 'medical/infection',
  faim: 'repos/repas-fait-maison', 'maladie-test-quotidien': 'medical/infection', 'maladie-perte-localisee': 'medical/infection',
  'localisation-de-maladie': 'medical/infection', 'maladie-persistance': 'medical/infection',
  'maladie-fin-de-duree': 'medical/infection', 'maladie-epreuve-tiree': 'medical/infection', 'maladie-fin-de-symptome': 'medical/infection', 'protection-du-soignant': 'medical/infection',
  'convalescence-fracture': 'medical/bequille', contagion: 'medical/infection', 'risque-de-contagion': 'medical/infection', recuperation: 'repos/lit', cauchemar: 'creature/hurlement', 'extenue-tenace': 'repos/lit',
  'animal-neglige': 'voyage/en-selle', 'soin-des-animaux': 'voyage/en-selle',
};

/** La table des suites de la bête négligée (`tables.json`). AA 66 l.9 */
export const ANIMAL_NEGLIGE_SUITE = 'animal-neglige-suite';
/** La table des voleurs de la chambre commune (`tables.json`), et la règle qui l'ouvre. LDB 66 l.26 */
export const VOLEURS = 'voleurs-de-la-chambre-commune';
/** Le libellé et l'icône de l'étape de chaque table de la nuit (`tirerLaTableDeLaNuit`). */
export const TABLES_DE_LA_NUIT = {
  [ANIMAL_NEGLIGE_SUITE]: { label: 'step.animalNegligeSuite', icon: 'voyage/en-selle' },
  [VOLEURS]: { label: 'step.voleursDeLaChambreCommune', icon: 'ressource/bourse' },
} as const satisfies Record<string, { label: MsgKey; icon: IconId }>;

/** Le Test de marche forcée du marcheur `h` (`testDeRegle`) sous le `ciel` qu'il subit (`cielSubiPar`), étape de
 *  nuit. LDB 51 l.195 ; EDOC 052 l.35 */
export function etapeDeMarcheForcee(h: Combatant, ciel: Ciel | undefined, cat: Catalogue): BuiltCascadeStep | undefined {
  const test = testDeRegle('temps-de-voyage', 'marche-forcee', cat);
  return monoStep({ id: `march-${h.id}`, kind: 'marche-forcee', actor: h, label: dataLabel(test.label), icon: 'voyage/a-pied',
    difficulty: test.difficulty, stake: stakeRef('nuit', 'marche-forcee', undefined, cat), ligne: { test: { skill: test.skill, contexte: 'marcheForcee' }, ciel } }, cat);
}

/** Les Tests de marche forcée des marcheurs `ids` encore en vie du groupe. LDB 51 l.195 */
export const etapesDeLaMarche = (get: Get, ids: readonly string[]): BuiltCascadeStep[] =>
  get().party.flatMap((h) => (ids.includes(h.id) && !h.dead ? etapeDeMarcheForcee(h, cielSubiPar(get(), h.id), get().catalogue) ?? [] : []));

export function lendemainDeLInfection(hero: Combatant, jour: number, fin: number, cat: Catalogue): BuiltCascadeStep[] {
  if (!(jour < fin) || hero.dead || !infectionsActives(hero, cat)) return [];
  const spec = testDeLInfection(hero, fin, cat);
  const etape = monoStep({
    id: `infection-${hero.id}-j${jour + 1}`, kind: spec.kind, actor: hero, label: spec.label,
    icon: 'medical/infection', rollLabel: SKILL_RESISTANCE(cat), difficulty: spec.difficulty,
    stake: stakeRef('nuit', spec.kind, undefined, cat), ligne: { test: spec.test },
    meta: { ...spec.meta, day: jour + 1 },
  }, cat);
  return etape ? [etape] : [];
}

const SURVIE = { skill: { id: 'survie-en-exterieur' } } as const;

/** Ce que la chaîne du camp d'une compagnie porte d'étape en étape : l'aube `day`, la `difficulte` du Test, ses `campeurs`,
 *  les `pourvus` et les `testes` ; `milieux` : ceux où il se monte ; `expose` : sa nuit réglée joue ensuite leur Exposition (`expositionDuCamp`). */
export interface ChaineDuCamp { day: number; difficulte: Difficulty; milieux: string[]; expose?: true; campeurs: string[]; pourvus: string[]; testes: string[] }

/** La Difficulté du Test du camp sous le temps du lieu du groupe (`meteoDuLieu`), à la rudesse de sa température ; la
 *  valeur maison `campement-difficulte` sans rudesse. LDB 09 l.552 */
function difficulteDuCampDuGroupe(get: Get): Difficulty {
  const { catalogue } = get();
  const severite = severiteDExposition(meteoDuLieu(get()), catalogue);
  return severite === 'clement' ? regle('campement-difficulte', catalogue) : severite === 'difficile' ? 'intermediaire' : 'difficile';
}

/** L'étape du camp : l'un des `candidats`, que le groupe désigne, tente la Survie en extérieur, à la Difficulté de la
 *  chaîne `chaine` qu'elle porte ; aucune sans candidat qui peut tenter. LDB 09 l.552 ; LDB 12 l.189 ; MyEdO/game#6112 */
export function etapeDuCamp(candidats: Combatant[], chaine: ChaineDuCamp, cat: Catalogue): BuiltCascadeStep | undefined {
  return monoStep({ id: `campement-j${chaine.day}-${chaine.campeurs[0]}-${chaine.testes.length + 1}`, kind: 'campement', label: t('step.campement'), icon: 'repos/campement',
    difficulty: chaine.difficulte, stake: stakeRef('nuit', 'abri-de-fortune', undefined, cat),
    groupe: { membres: candidats, sansSoutien: true }, test: SURVIE, cadreDuTest: { activite: { id: 'monter-camp', milieux: chaine.milieux } }, meta: { ...chaine } }, cat);
}

/** Les `campeurs` dans l'ordre où le DR d'un testeur les pourvoit : ceux qui ne peuvent pas tenter (`peutTenter`), puis
 *  les plus faibles valeurs de Survie en extérieur (`testValue`), l'ordre des `campeurs` à égalité.
 *  LDB 09 l.552 ; MyEdO/game#6112 */
export function ordreDuPourvoi(campeurs: readonly Combatant[], cat: Catalogue): Combatant[] {
  const cle = (h: Combatant) => (peutTenter(h, SURVIE, cat) ? testValue(h, SURVIE, undefined, cat) : -Infinity);
  return campeurs.map((h, i) => ({ h, i, k: cle(h) })).sort((a, b) => a.k - b.k || a.i - b.i).map(({ h }) => h);
}

/** Le camp des `presents` d'une compagnie, à l'aube du jour `day` : l'étape de son premier testeur (`etapeDuCamp`) parmi ceux
 *  que le Test aurait à pourvoir ; sous une tente (`partyHasTent`), qui a ses vivres
 *  (`aCourtDeVivres`) est déjà pourvu, valeur maison ; sans ceux dont une Activité a joué ce camp (`aCampeParActivite`). DSLF 119 l.33 ; LDB 09 l.552 ; LDB 12 l.189 ; MyEdO/game#6112 ; MyEdO/game#7616 */
export function etapesDuCamp(presents: Combatant[], camp: Pick<ChaineDuCamp, 'day' | 'difficulte' | 'expose'>, s: Parameters<typeof milieuxDuTest>[0] & Parameters<typeof aCampeParActivite>[0], cat: Catalogue): BuiltCascadeStep[] {
  const campeurs = presents.filter((h) => !aCampeParActivite(s, h.id, camp.day));
  if (!campeurs.length) return [];
  const demunis = partyHasTent(campeurs) ? aCourtDeVivres(campeurs, vivresAssuresParmi(campeurs) ? 0 : 1, cat) : campeurs;
  const pourvus = campeurs.filter((h) => !demunis.includes(h)).map((h) => h.id);
  const st = etapeDuCamp(demunis, { ...camp, milieux: [...milieuxDuTest(s, campeurs[0].id, SURVIE)], campeurs: campeurs.map((h) => h.id), pourvus, testes: [] }, cat);
  return st ? [st] : [];
}

/** Le camp des `campeurs` de la compagnie du groupe, à l'aube du jour `day` (`etapesDuCamp`, `difficulteDuCampDuGroupe`) ;
 *  `expose` : leur Exposition suit. LDB 09 l.552 ; MyEdO/game#5859 */
export const etapesDuCampDuGroupe = (get: Get, campeurs: Combatant[], day: number, expose?: true): BuiltCascadeStep[] =>
  etapesDuCamp(campeurs, { day, difficulte: difficulteDuCampDuGroupe(get), expose }, get(), get().catalogue);

/** Le Test de Résistance du testeur `h` dont le Test du camp a échoué, à l'aube du jour `day`. LDB 09 l.552 */
export const etapeDeResistanceDuCamp = (h: Combatant, day: number, cat: Catalogue): BuiltCascadeStep | undefined => monoStep({
  id: `campement-resistance-${h.id}`, kind: 'campement-resistance', actor: h, label: t('step.campementResistance'),
  icon: 'repos/campement', rollLabel: SKILL_RESISTANCE(cat), difficulty: 'intermediaire',
  stake: stakeRef('nuit', 'abri-de-fortune', undefined, cat),
  ligne: { test: { skill: { id: 'resistance' }, characteristic: 'endurance', contexte: 'etat' } },
  meta: { day },
}, cat);

/** L'Exposition du groupe engagé parmi les campeurs `ids` d'une nuit réglée : ceux que la Tente ou un Test du camp abrite
 *  (`pourvus`), puis les autres. LDB 09 l.552 ; LDB 18 l.326 ; CRB 037 l.57-59 ; plan
 *  `docs/plans/2026-12-03-tour-de-campagne.md` § 3.17 */
export function expositionDuCamp(get: Get, ids: readonly string[], pourvus: readonly string[]): BuiltCascadeStep[] {
  const { catalogue, ecrireAuJournal, party } = get();
  const nuit = expositionDeLaNuit(get);
  if (nuit.severite === 'clement') return [];
  const engages = party.flatMap((h) => (ids.includes(h.id) ? [h.id] : []));
  return [true, false].flatMap((abrite) => {
    const campeurs = engages.filter((id) => (nuit.tente || pourvus.includes(id)) === abrite);
    const tests = exposureTestCount(nuit.severite, abrite, catalogue);
    if (abrite && !tests) ecrireAuJournal(campeursVivants(get, campeurs).flatMap((h) => mettreALAbri(h, catalogue)));
    const { bande, applique } = buildExposureBand(get, campeurs, nuit, tests, abrite ? { id: 'exposition-nocturne-abrites' } : {});
    ecrireAuJournal(applique);
    return bande;
  });
}
