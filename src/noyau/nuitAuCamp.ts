/** La nuit au camp : le Test des campeurs, la cueillette et l’Exposition de la nuit. LDB 09 l.552 ; LDB 18 l.324-332 ; CRB 030 l.25, l.31 */
import type { Combatant } from '../engine/types';
import type { IdDeCompagnie } from './designations';
import { touchActors } from './combatOrParty';
import { peutTenter, testValue } from '../engine/skills';
import { type Applique } from '../engine/faits';
import { applyOps } from '../engine/ops';
import { activityById } from '../engine/activities';
import { aCampeParActivite } from './campDuTrajet';
import { trajetDEtape, voyageursDuHeros } from './voyageursDuTrajet';
import { mettreALAbri, abritesParLaTente, abritesDeLExposition, type ExposureSeverity, sansMaterielDeCamp } from '../engine/exposure';
import { type CascadeApplier } from './cascade';
import { campeursVivants, exposureWaveBand, nightBands } from './nightBands';
import { idDansLaSequence, monoStep} from './rollSeam';
import { type BuiltCascadeStep } from './stepBrand';
import { aCourtDeVivres, donnerLesRations, nourrirParLeFourrage, vivresAssuresParmi } from '../engine/provisions';
import { severiteDExposition } from '../engine/ciel';
import { forageYield, quantiteDuTest } from '../engine/travelStages';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { attendSonDestin } from './combat/hitModifiers';
import { expositionDeLaNuit } from './combat/meteo';
import { meteoDuLieu } from './meteoDuLieu';
import { milieuxDuTest } from './milieuxDeLaCarte';
import type { Get } from './flowTypes';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { COND } from '../engine/etatsNommes';
import { poserLEtat } from '../engine/poseDesEtats';
import { pousseSi } from './bandes';

/** Libellé de la Compétence lancée, lu à la DONNÉE par id STABLE — jamais un littéral au call-site (#1341). */
export const SKILL_RESISTANCE = (cat: Catalogue): string => refLabel('skills', { id: 'resistance' }, undefined, cat);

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

const SURVIE = { skill: { id: 'survie-en-exterieur' } } as const;

/** Le camp d'une compagnie : l'aube `day`, la `rudesse` du temps, les `cueilleurs` qui ont déjà cherché à manger ce
 *  jour-là, les `milieux` où il se monte ; `expose` : sa nuit réglée joue ensuite l'Exposition des campeurs (`expositionDuCamp`) ;
 *  `surLePays` : une autre compagnie que celle du groupe cueille avant d'entamer ses sacs, valeur maison. CRB 030 l.23-25 */
interface CampDeCompagnie { day: number; rudesse: ExposureSeverity; cueilleurs: string[]; milieux: string[]; expose?: true; surLePays?: true }

/** Ce que la chaîne du camp porte d'étape en étape : ses `campeurs`, les `pourvus` et les `testes` du Test en cours. Au camp
 *  d'un seul lieu (`materielCompense`), son Test trouvé ou manqué dit les `abrites` et les `extenues`, puis la chaîne passe à
 *  la cueillette. LDB 09 l.552 ; CRB 030 l.25, l.31 */
export interface ChaineDuCamp extends CampDeCompagnie { campeurs: string[]; pourvus: string[]; testes: string[]; abrites?: string[]; extenues?: string[] }

/** La nuit au camp du cœur de `cat`. LDB 09 l.552 ; CRB 030 l.31 */
export const reglesDuCamp = (cat: Catalogue) => garanti(entreeDe('regles', 'camper', cat)?.camp, 'camper', 'nuit au camp');

/** L'étape du camp : l'un des `candidats`, que le groupe désigne, tente la Survie en extérieur, à la Difficulté de la rudesse
 *  du temps, la valeur `campement-difficulte` pour celle que la règle laisse à la table ; aucune sans candidat qui peut
 *  tenter. Le Test du seul lieu de tous se soutient ; les autres, chacun le sien, non. LDB 09 l.552 ; LDB 12 l.189 ;
 *  CRB 030 l.25, l.31 ; MyEdO/game#6112 */
function etapeDuCamp(candidats: Combatant[], chaine: ChaineDuCamp, cat: Catalogue): BuiltCascadeStep | undefined {
  const { difficulties, materielCompense } = reglesDuCamp(cat);
  const cueillette = chaine.abrites !== undefined;
  const id = `j${chaine.day}-${chaine.campeurs[0]}-${chaine.testes.length + 1}`;
  return monoStep({
    ...(cueillette
      ? { id: `cueillette-${id}`, kind: 'cueillette', label: t('step.cueillette'), icon: 'repos/campement', stake: stakeRef('nuit', 'cueillette', undefined, cat) }
      : { id: `campement-${id}`, kind: 'campement', label: t('step.campement'), icon: 'repos/campement', stake: stakeRef('nuit', 'abri-de-fortune', undefined, cat) }),
    difficulty: difficulties[chaine.rudesse] ?? regle('campement-difficulte', cat),
    groupe: { membres: candidats, ...(cueillette || !materielCompense ? { sansSoutien: true } : {}) }, test: SURVIE,
    cadreDuTest: { activite: { id: cueillette ? 'approvisionnement' : 'monter-camp', milieux: chaine.milieux } }, meta: { chaineDuCamp: chaine } }, cat);
}

/** La suite de la chaîne du camp `chaine` : l'étape du campeur suivant qui reste à pourvoir et n'a pas tenté (`etapeDuCamp`) ; sans lui,
 *  l'Exposition de la nuit réglée (`expositionDuCamp`). LDB 09 l.552 ; CRB 030 l.25 */
function suiteDuCamp(get: Get, chaine: ChaineDuCamp): BuiltCascadeStep[] {
  const candidats = campeursVivants(get, chaine.campeurs).filter((h) => !chaine.pourvus.includes(h.id) && !chaine.testes.includes(h.id));
  const suivant = etapeDuCamp(candidats, chaine, get().catalogue);
  return suivant ? [suivant] : chaine.expose ? expositionDuCamp(get, chaine.campeurs, chaine.abrites ?? chaine.pourvus) : [];
}

/** Ceux de `campeurs` à qui manque de quoi manger ce soir. LDB 18 l.336 ; MyEdO/game#7616 */
const sansVivresAuCamp = (campeurs: readonly Combatant[], cat: Catalogue): Combatant[] => aCourtDeVivres(campeurs, vivresAssuresParmi(campeurs) ? 0 : 1, cat);

/** La chaîne `chaine` du camp de `campeurs`, passée du lieu trouvé ou manqué à la cueillette de qui n'a pas de vivres, ou de tous
 *  `surLePays`, une fois par jour et par campeur. CRB 030 l.23-25 */
function versLaCueillette(campeurs: readonly Combatant[], chaine: Omit<ChaineDuCamp, 'pourvus' | 'testes'> & { abrites: string[] }, cat: Catalogue): ChaineDuCamp {
  const demunis = chaine.surLePays && !vivresAssuresParmi(campeurs) ? campeurs : sansVivresAuCamp(campeurs, cat);
  return { ...chaine, pourvus: campeurs.filter((h) => !demunis.includes(h)).map((h) => h.id), testes: chaine.cueilleurs };
}

/** Les `campeurs` dans l'ordre où le DR d'un testeur les pourvoit : ceux qui ne peuvent pas tenter (`peutTenter`), puis
 *  les plus faibles valeurs de Survie en extérieur (`testValue`), l'ordre des `campeurs` à égalité.
 *  LDB 09 l.552 ; MyEdO/game#6112 */
function ordreDuPourvoi(campeurs: readonly Combatant[], cat: Catalogue): Combatant[] {
  const cle = (h: Combatant) => (peutTenter(h, SURVIE, cat) ? testValue(h, SURVIE, undefined, cat) : -Infinity);
  return campeurs.map((h, i) => ({ h, i, k: cle(h) })).sort((a, b) => a.k - b.k || a.i - b.i).map(({ h }) => h);
}

/** Le camp des `campeurs` d'une compagnie, à l'aube du jour `day`. Au camp d'un seul lieu : le Test qui le cherche, sauf
 *  si leur matériel les abrite déjà du froid, de la pluie et de l'Exposition, puis la cueillette. Ailleurs : l'étape de son premier testeur (`etapeDuCamp`) parmi ceux
 *  que le Test aurait à pourvoir ; sous une tente (`abritesParLaTente`), qui a ses vivres
 *  (`aCourtDeVivres`) est déjà pourvu, valeur maison. LDB 09 l.552 ; LDB 12 l.189 ; CRB 030 l.25, l.31 ; MyEdO/game#6112 ; MyEdO/game#7616 */
export function etapesDuCamp(campeurs: Combatant[], camp: CampDeCompagnie, cat: Catalogue): BuiltCascadeStep[] {
  const ids = campeurs.map((h) => h.id), sousLaTente = abritesParLaTente(campeurs), horsExposition = abritesDeLExposition(campeurs, cat);
  const lieuCherche = sansMaterielDeCamp(campeurs).length > 0 || regle('penurie-d-eau', cat) || (camp.rudesse !== 'clement' && campeurs.some((h) => !horsExposition.includes(h.id)));
  const deTous = reglesDuCamp(cat).materielCompense && !lieuCherche;
  const aCourt = sansVivresAuCamp(campeurs, cat);
  const demunis = reglesDuCamp(cat).materielCompense ? campeurs : campeurs.filter((h) => !sousLaTente.includes(h.id) || aCourt.includes(h));
  const chaine: ChaineDuCamp = deTous
    ? versLaCueillette(campeurs, { ...camp, campeurs: ids, abrites: [] }, cat)
    : { ...camp, campeurs: ids, pourvus: campeurs.filter((h) => !demunis.includes(h)).map((h) => h.id), testes: [] };
  const st = etapeDuCamp(campeurs.filter((h) => !chaine.pourvus.includes(h.id) && !chaine.testes.includes(h.id)), chaine, cat);
  return st ? [st] : [];
}

/** Ceux des `campeurs` dont l'Étape en cours a déjà joué une Activité de fourrage. CRB 030 l.25 */
const cueilleursDuJour = (get: Get, campeurs: readonly Combatant[]): string[] => campeurs.map((h) => h.id).filter((id) =>
  trajetDEtape(get(), voyageursDuHeros(get(), id))?.stage?.results.some((r) => r.actorId === id && activityById(r.activityId, get().catalogue)?.fourrage));

/** Le camp des `presents` de la compagnie `compagnie`, à l'aube du jour `day` (`etapesDuCamp`), sous le temps de son lieu
 *  (`meteoDuLieu`), sans ceux dont une Activité a joué ce camp (`aCampeParActivite`). `expose` : leur Exposition suit. DSLF 119 l.33 ; LDB 09 l.552 ; CRB 030 l.31 ; MyEdO/game#5859 */
export function etapesDuCampDe(get: Get, compagnie: IdDeCompagnie, presents: Combatant[], day: number, expose?: true): BuiltCascadeStep[] {
  const { catalogue } = get();
  const campeurs = presents.filter((h) => !aCampeParActivite(get(), h.id, day));
  if (!campeurs.length) return [];
  return etapesDuCamp(campeurs, { day, rudesse: severiteDExposition(meteoDuLieu(get(), compagnie), catalogue), cueilleurs: cueilleursDuJour(get, campeurs),
    milieux: [...milieuxDuTest(get(), campeurs[0].id, SURVIE)], expose, ...(compagnie !== get().compagnieDuGroupe && { surLePays: true }) }, catalogue);
}

/** Le camp des `campeurs` de la compagnie du groupe (`etapesDuCampDe`). MyEdO/game#5859 */
export const etapesDuCampDuGroupe = (get: Get, campeurs: Combatant[], day: number, expose?: true): BuiltCascadeStep[] =>
  etapesDuCampDe(get, get().compagnieDuGroupe, campeurs, day, expose);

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
    const campeurs = engages.filter((id) => (nuit.abrites.includes(id) || pourvus.includes(id)) === abrite);
    const tests = nuit.tests(abrite);
    if (abrite && !tests) ecrireAuJournal(campeursVivants(get, campeurs).flatMap((h) => mettreALAbri(h, catalogue)));
    const { bande, applique } = buildExposureBand(get, campeurs, nuit, tests, abrite ? { id: 'exposition-nocturne-abrites' } : {});
    ecrireAuJournal(applique);
    return bande;
  });
}

/** La Survie en extérieur du campeur `hero`, au camp où chacun fait la sienne ou à la cueillette (`ChaineDuCamp.abrites`) : sa réussite
 *  donne une ration à lui, puis aux moins capables (`ordreDuPourvoi`), autant que `forageYield`, et au camp les abrite ; l'échec au
 *  camp ouvre sa Résistance. LDB 09 l.552 ; CRB 030 l.25 */
export const pourvoirAuCamp: CascadeApplier = (get, set, step, hero) => {
  if (!step.result || !hero || attendSonDestin(get(), hero)) return;
  const { catalogue } = get();
  const chaine = garanti(step.meta?.chaineDuCamp, step.id, 'chaîne du camp');
  const cueillette = chaine.abrites !== undefined;
  const auCoucher = !!get().pendingCascade?.restNights?.auCoucher;
  const campeurs = campeursVivants(get, chaine.campeurs);
  const pourvus = [...chaine.pourvus];
  const applique = nourrirParLeFourrage(campeurs, catalogue);
  const insert: BuiltCascadeStep[] = [];
  if (step.result.success && !hero.dead) {
    const autres = ordreDuPourvoi(campeurs.filter((h) => h.id !== hero.id && !pourvus.includes(h.id)), catalogue);
    for (const h of [hero, ...autres].slice(0, forageYield(step.result, { fourrage: 'recherche' }, catalogue))) {
      pourvus.push(h.id);
      applique.push(...donnerLesRations([h], 1, get().forgerUnId, catalogue, { libelle: t(cueillette ? 'step.cueillette' : 'step.campement') }));
      if (auCoucher && !cueillette) applique.push(...mettreALAbri(h, catalogue));
    }
  } else if (!auCoucher && !cueillette && !hero.dead) pousseSi(insert, etapeDeResistanceDuCamp(hero, chaine.day, catalogue));
  const suite = { ...chaine, pourvus, testes: [...chaine.testes, hero.id] };
  step.meta = { chaineDuCamp: suite };
  insert.push(...suiteDuCamp(get, suite));
  set(touchActors(get(), chaine.campeurs));
  return { applique, insert: nightBands(insert, get) };
};

/** La Survie en extérieur qui cherche le lieu du camp de tous : réussie, elle les abrite et les abreuve, et compense à autant
 *  d'entre eux que `materielCompense`, dans l'ordre du groupe, la tente ou le couchage qui leur manque ; les autres démunis
 *  reçoivent l'État Exténué, à l'aube quand le camp se joue au coucher. CRB 030 l.31 */
export const trouverLeLieuDuCamp: CascadeApplier = (get, set, step, hero) => {
  if (!step.result || !hero || attendSonDestin(get(), hero)) return;
  const { catalogue, gameTime, forgerUnId: idNeuf } = get();
  const chaine = garanti(step.meta?.chaineDuCamp, step.id, 'chaîne du camp');
  const auCoucher = !!get().pendingCascade?.restNights?.auCoucher;
  const campeurs = campeursVivants(get, chaine.campeurs);
  const { result } = step;
  const extenues = sansMaterielDeCamp(campeurs).slice(quantiteDuTest(result, garanti(reglesDuCamp(catalogue).materielCompense, 'camper', 'matériel compensé')));
  const applique: Applique = [];
  if (result.success && regle('penurie-d-eau', catalogue)) {
    applique.push(...applyOps(hero, [{ op: 'vivresAssures', eauSeule: true, durationDays: 1 }], { idNeuf, auteurId: null, now: gameTime, catalogue, source: { kind: 'regle', id: 'camper' } }));
  }
  if (auCoucher) applique.push(...(result.success ? campeurs : []).flatMap((h) => mettreALAbri(h, catalogue)));
  else applique.push(...extenues.flatMap((h) => poserLEtat(h, COND.extenue, 1, catalogue)));
  const abrites = result.success ? chaine.campeurs : [];
  const suite = versLaCueillette(campeurs, { ...chaine, abrites, extenues: extenues.map((h) => h.id) }, catalogue);
  step.meta = { chaineDuCamp: suite };
  const insert = suiteDuCamp(get, suite);
  set(touchActors(get(), chaine.campeurs));
  return { applique, insert: nightBands(insert, get) };
};
