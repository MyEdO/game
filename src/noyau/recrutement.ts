/**
 * LE RECRUTEMENT (MyEdO/game#5602, MyEdO/game#7781) : à qui manque un poste de son trajet ou un homme de ses rangs, un lieu à auberge ou à tableau
 * d'annonces offre des candidats, ceux qui s'y trouvent cette semaine (`sonderLeLieu`) et ceux qu'une affiche attire
 * (`suivreLesAffiches`), que la compagnie engage à gages (`engagerLeCandidat`). Le joueur et l'IA y passent par les mêmes
 * portes. EDO 09 l.127-141 ; LDB 75 l.5
 */
import { travelActivitySpec, type ActivityDef } from '../engine/equipageDEtape';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, joursParSemaine, semainesCompletes } from '../engine/clock';
import { hashSeed } from '../engine/dice';
import { fabriqueLocale } from '../engine/fabriqueDId';
import { memeVille } from '../engine/factions';
import { contratDe, gagesHebdo } from '../engine/gages';
import { entreeDeNarration } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { fromBrass, toBrass, type Money } from '../engine/money';
import { nomOuAbsence } from '../engine/nom';
import type { Combatant } from '../engine/types';
import { carriereSousLEdition } from '../data/schemas/catalogue/carrieresAleatoires';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { levelsForCareer, premierNiveau } from '../data/schemas/catalogue/porteurs';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { refCouvre } from '../data/schemas/grammaire/ref';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { memoParIdentite } from '../lib/memoParIdentite';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { especesQuiOffrent, newDraft } from './creation/tiragesDuBrouillon';
import { herosDeLEngagement, type RemplacantEngage } from './creation/engagement';
import { caractereDe, caractereTire } from './caractereDesCompagnons';
import { cleDuPosteARecruter, type Besoin, type PosteARecruter } from './besoinsDeCompagnie';
import type { IdDeCandidat, IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { etablissementDuLieu } from './justiceFlow';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { recruterLeHeros, refusDeRecruter, type OptionsDeRecrutement } from './compositionDuGroupe';
import { engagementDeLaRecrue } from './piloteDesCompagnies';
import { sourceDeLaGraine } from './rollSeam';
import { designeLeLieu, villeDuLieu } from './worldMap';

/** Quelqu'un prêt à partir du lieu `lieu` pour y tenir le poste `poste`, jusqu'au jour `jusqua` : le héros qu'il sera ;
 *  `affiche` : la compagnie dont l'affiche l'amène, `promis` : les gages qu'elle annonce, en sous de cuivre par semaine ; `engage` : il l'est déjà. */
export interface CandidatALaRoute { id: IdDeCandidat; lieu: IdDeLieu; poste: PosteARecruter; engagement: RemplacantEngage; jusqua: number; affiche?: IdDeCompagnie; promis?: number; engage?: true }

/** Une affiche de recrutement au lieu `lieu` : la compagnie qui cherche, son besoin (`Besoin`), le lieu où elle va (`vers`,
 *  absent : elle cherche pour ses rangs), les gages qu'elle offre, en sous de cuivre par semaine, le jour de sa pose et le
 *  dernier jour où elle a été lue ; `propose`, la compagnie disponible (`Compagnie.disponible`) à qui elle le propose, et
 *  `declinee`, qui a dit non. EDO 09 l.127-141 ; MyEdO/game#7781 */
export interface AfficheDeRecrutement extends Besoin { compagnie: IdDeCompagnie; lieu: IdDeLieu; vers?: IdDeLieu; gages: number; pose: number; lue: number; propose?: IdDeCompagnie; declinee?: true }

/** Une affiche telle qu'on la lit : le métier qu'elle cherche, où elle mène (`null` : dans ses rangs), ce qu'elle paie par
 *  jour, à qui s'adresser et où ; `signes`, le nom des Signes secrets qui la disent (`factions.signes`), `null` au grand
 *  jour ; `proposee` : la compagnie la propose au groupe. EDO 09 l.127-141 ; LDB 09 l.496-514 */
export interface AfficheEnVue { metier: string; vers: string | null; parJour: Money; contact: string; lieu: string; signes: string | null; proposee: boolean }

/** Un métier qui tient un poste : une carrière, son niveau, et ses gages de la semaine en sous de cuivre. */
export interface MetierDuPoste { carriere: string; niveau: number; gages: number }

type EtatDuRecrutement = Jeu & CatalogueDeLaPartie;

/** Ceux qu'un lieu peut avoir de prêts à partir chaque semaine pour un poste, et la chance de chacun d'y être, en pour cent ;
 *  leur plus haut niveau de carrière. Valeurs maison MyEdO/game#5602 */
const PRETS_AU_LIEU = 2;
const CHANCE_AU_LIEU = 50;
const NIVEAU_DES_CANDIDATS = 2;
/** La chance, chaque jour, qu'une affiche amène quelqu'un, en pour cent ; les semaines où elle reste ; ceux qu'elle fait
 *  attendre à la fois. Valeurs maison MyEdO/game#5602 */
const CHANCE_DE_L_AFFICHE = 25;
const SEMAINES_DE_L_AFFICHE = 4;
const ATTENTE_DE_L_AFFICHE = 3;

/** Les métiers qui tiennent le poste `def`, du moins au plus payé : chaque niveau de chaque carrière offerte à la création
 *  dont la compétence de gain est une des Compétences de l'Activité, hors un Statut sans revenu. LDB 07 l.82 ; CRB 018 l.65 ; LDB 75 l.5 */
export const metiersDuPoste = memoParIdentite((cat: Catalogue) => memoParIdentite((def: ActivityDef): readonly MetierDuPoste[] => {
  const cherchees = (def.tests ?? []).flatMap((o) => ('skill' in o && o.skill ? [o.skill] : []));
  const vierge = newDraft(0, cat);
  return collectionDuCatalogue('careers', cat).flatMap(({ id }): MetierDuPoste[] => {
    const gain = premierNiveau(id, cat)?.gain;
    if (!gain || !cherchees.some((c) => refCouvre(gain, c)) || carriereSousLEdition(id, cat) !== id || !especesQuiOffrent(vierge, id, cat).length) return [];
    return niveauxPayes(id, cat);
  }).sort((a, b) => a.gages - b.gages);
}));

/** Les niveaux de la carrière `carriere` que son Statut paie. LDB 75 l.5 */
const niveauxPayes = (carriere: string, cat: Catalogue): MetierDuPoste[] =>
  levelsForCareer(carriere, cat).map(({ niveau: level, statut: status }) => ({ carriere, niveau: level, gages: toBrass(gagesHebdo(status, cat)) })).filter(({ gages }) => gages > 0);

/** Les métiers du poste `poste`, du moins au plus payé, au plus haut niveau que rencontre un recruteur
 *  (`NIVEAU_DES_CANDIDATS`) : ceux qui tiennent son Activité (`metiersDuPoste`), ou celui que cherche la compagnie. */
const metiersOfferts = (poste: PosteARecruter, cat: Catalogue): readonly MetierDuPoste[] =>
  ('activite' in poste ? metiersDuPoste(cat)(activiteDuPoste(poste.activite, cat)) : niveauxPayes(poste.carriere, cat)).filter(({ niveau }) => niveau <= NIVEAU_DES_CANDIDATS);

/** Les gages qu'une affiche peut offrir pour le poste `poste`, en sous de cuivre par semaine, du moindre au plus haut : ceux
 *  de ses métiers. */
export const gagesOffertsAuPoste = (poste: PosteARecruter, cat: Catalogue): number[] => [...new Set(metiersOfferts(poste, cat).map(({ gages }) => gages))];

/** Le métier que nomme l'affiche du poste `poste` à `gages` : la carrière du mieux payé de ceux qu'elle attire. */
export function metierDeLAffiche(poste: PosteARecruter, gages: number, cat: Catalogue): string {
  const attires = metiersOfferts(poste, cat).filter((m) => m.gages <= gages);
  const { carriere } = garanti(attires[attires.length - 1], cleDuPosteARecruter(poste), 'métier de l’affiche');
  return garanti(entreeDe('careers', carriere, cat), carriere, 'carrière du métier').label;
}

/** L'Activité `id` d'un poste. */
const activiteDuPoste = (id: ActivityDef['id'], cat: Catalogue): ActivityDef => garanti(entreeDe('activities', id, cat), id, 'Activité du poste');

/** Le nom du poste `poste` : son Activité, ou le métier cherché. */
const nomDuPoste = (poste: PosteARecruter, cat: Catalogue): string =>
  ('activite' in poste ? activiteDuPoste(poste.activite, cat) : garanti(entreeDe('careers', poste.carriere, cat), poste.carriere, 'carrière du poste')).label;

/** Où l'on recrute au lieu `lieu` : le premier lieu de sa ville (`memeVille`), lui-même hors d'une ville, qui a une auberge
 *  ou un tableau d'annonces ; `undefined` : nulle part. EDO 09 l.127 ; DSLF 102 l.9 */
export function lieuDeRecrutement(s: Pick<Jeu, 'worldMap'> & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu): IdDeLieu | undefined {
  const ville = { villeDuLieu: (l: IdDeLieu) => villeDuLieu(s.worldMap, l) };
  return s.worldMap?.places.find(({ id }) => memeVille(ville, id, lieu) && etablissementDuLieu(s, id, (sorte) => sorte.affiche === true || sorte.hebergement === true))?.id;
}

/** Le héros que sera l'engagé `engagement`, une fois par référence. */
const futurHeros = memoParIdentite((cat: Catalogue) => memoParIdentite((engagement: RemplacantEngage): Combatant => herosDeLEngagement(engagement, fabriqueLocale('candidat'), cat)));

/** Le candidat de clé `cle` au poste `poste` du lieu `lieu`, d'un des `metiers`, levé des seuls dés de cette clé dans la
 *  partie (`Jeu.suiteDesBrouillons`), de la faction dont l'affiche l'amène ; aucun si aucune espèce n'offre sa carrière. */
function leverLeCandidat(lire: Get, cle: string, metiers: readonly MetierDuPoste[], c: Omit<CandidatALaRoute, 'id' | 'engagement'>): CandidatALaRoute[] {
  const flux = `${lire().suiteDesBrouillons.graine}/${cle}`, graine = hashSeed(flux);
  const { carriere, niveau } = sourceDeLaGraine(flux).parmi(metiers, t('recrutement.metier'))!;
  const employeur = c.affiche === undefined ? undefined : compagnieParId(lire(), c.affiche);
  const engagement = engagementDeLaRecrue(lire(), lire(), { carriere, niveau }, graine, employeur?.faction);
  return engagement ? [{ ...c, id: cle, engagement: { ...structuredClone(engagement), ...caractereTire(lire(), cle) } }] : [];
}

/** Le hasard de la clé `cle` dans la partie : vrai à la chance `chance`, en pour cent. */
const hasard = (s: Pick<Jeu, 'suiteDesBrouillons'>, cle: string, chance: number): boolean => sourceDeLaGraine(`hasard/${s.suiteDesBrouillons.graine}/${cle}`)({ n: 1, sides: 100 }, t('recrutement.present')) <= chance;

/** Cherche au lieu de recrutement `lieu` (`lieuDeRecrutement`) qui tiendrait le poste `poste` cette semaine : les mêmes à chaque fois qu'on demande. */
export function sonderLeLieu(get: Get, set: Set, lieu: IdDeLieu, poste: PosteARecruter): void {
  const s = get();
  const cat = s.catalogue;
  const semaine = semainesCompletes(dayIndex(s.gameTime), cat);
  const metiers = metiersOfferts(poste, cat);
  if (!metiers.length) return;
  const jusqua = (semaine + 1) * joursParSemaine(cat);
  const cles = Array.from({ length: PRETS_AU_LIEU }, (_, k) => `${lieu}/${cleDuPosteARecruter(poste)}/${semaine}/${k}`);
  const neufs = cles.filter((cle) => !s.candidats.some((c) => c.id === cle) && hasard(s, cle, CHANCE_AU_LIEU)).flatMap((cle) => leverLeCandidat(get, cle, metiers, { lieu, poste, jusqua }));
  if (neufs.length) set((etat: Jeu) => ({ candidats: [...etat.candidats, ...neufs] }));
}

const memePoste = (a: PosteARecruter, b: PosteARecruter): boolean => cleDuPosteARecruter(a) === cleDuPosteARecruter(b);
const memeAffiche = (a: Pick<AfficheDeRecrutement, 'compagnie' | 'lieu' | 'poste'>) => (b: Pick<AfficheDeRecrutement, 'compagnie' | 'lieu' | 'poste'>): boolean => a.compagnie === b.compagnie && a.lieu === b.lieu && memePoste(a.poste, b.poste);

/** L'affiche de la compagnie `compagnie` pour le poste `poste` au lieu `lieu`. */
export const afficheDe = (s: Pick<Jeu, 'affiches'>, compagnie: IdDeCompagnie, lieu: IdDeLieu, poste: PosteARecruter): AfficheDeRecrutement | undefined => s.affiches.find(memeAffiche({ compagnie, lieu, poste }));

/** L'affiche `a` telle qu'on la lit : elle nomme le premier membre vivant de sa compagnie, au lieu où elle se tient. PUR. */
export function afficheEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, a: Pick<AfficheDeRecrutement, 'compagnie' | 'poste' | 'vers' | 'gages' | 'propose'>): AfficheEnVue {
  const cat = catalogueDu(s);
  const c = compagnieParId(s, a.compagnie);
  const lieu = c?.position?.lieu;
  const signes = entreeDe('factions', c?.faction, cat)?.signes;
  return {
    metier: metierDeLAffiche(a.poste, a.gages, cat), vers: a.vers === undefined ? null : designeLeLieu(s.worldMap, a.vers).nom, parJour: fromBrass(Math.round(a.gages / joursParSemaine(cat))),
    contact: nomOuAbsence(effectifDeLaCompagnie(s, a.compagnie).find((h) => !h.dead), 'heros', a.compagnie), lieu: lieu === undefined ? '' : designeLeLieu(s.worldMap, lieu).nom,
    signes: signes ? refLabel('skills', signes, undefined, cat) : null, proposee: a.propose === s.compagnieDuGroupe,
  };
}

/** Pose l'affiche `a` au jour présent, à la place de celle de la compagnie pour ce poste à ce lieu. */
export function poserLAffiche(set: Set, a: Omit<AfficheDeRecrutement, 'pose' | 'lue'>): void {
  set((s: Jeu) => ({ affiches: [...s.affiches.filter((x) => !memeAffiche(a)(x)), { ...a, pose: dayIndex(s.gameTime), lue: dayIndex(s.gameTime) }] }));
}

/** La compagnie du groupe décline ce que lui propose l'affiche `a`, qui reste posée pour les autres. */
export const declinerLAffiche = (set: Set, a: Pick<AfficheDeRecrutement, 'compagnie' | 'lieu' | 'poste'>): void =>
  set((s: Jeu) => ({ affiches: s.affiches.map((x) => {
    const { propose: _propose, ...sans } = x;
    return memeAffiche(a)(x) ? { ...sans, declinee: true as const } : x;
  }) }));

/** Retire l'affiche `a`. */
export const retirerLAffiche = (set: Set, a: Pick<AfficheDeRecrutement, 'compagnie' | 'lieu' | 'poste'>): void =>
  set((s: Jeu) => ({ affiches: s.affiches.filter((x) => !memeAffiche(a)(x)) }));

/** Les candidats au poste `poste` du lieu `lieu` que la compagnie `compagnie` peut engager : ceux qui s'y trouvent et ceux
 *  que son affiche amène. */
export const candidatsAuPoste = (s: Pick<Jeu, 'candidats'>, compagnie: IdDeCompagnie, lieu: IdDeLieu, poste: PosteARecruter): CandidatALaRoute[] =>
  s.candidats.filter((c) => c.lieu === lieu && memePoste(c.poste, poste) && !c.engage && (c.affiche === undefined || c.affiche === compagnie));

/** Un candidat tel qu'on le lit : son nom, son métier, son trait de caractère s'il en a un, la Compétence du poste (aucune à qui entre dans les rangs) et sa valeur, ses gages de la semaine, l'avance de son
 *  engagement (`contratDe`) et ce qui le refuse par la compagnie `compagnie`. */
export interface CandidatEnVue { id: IdDeCandidat; heros: Combatant; metier: string; trait: PlayerText | null; competence: { id: string; spec?: string } | undefined; valeur: number; cible: number; gages: Money; avance: Money; refus: RaisonDuRefus | null }

/** Un candidat s'engage à gages, à ceux qu'on lui a promis. */
const optionsDuCandidat = ({ promis }: CandidatALaRoute): OptionsDeRecrutement => ({ aGages: true, ...(promis !== undefined && { promis }) });

/** Le candidat `c` tel que le lit la compagnie `compagnie`. PUR. */
export function candidatEnVue(s: EtatDuRecrutement, compagnie: IdDeCompagnie, c: CandidatALaRoute): CandidatEnVue {
  const cat = catalogueDu(s);
  const heros = futurHeros(cat)(c.engagement);
  const spec = 'activite' in c.poste ? travelActivitySpec(heros, activiteDuPoste(c.poste.activite, cat), {}, cat) : null;
  const niveau = garanti(levelsForCareer(heros.career ?? '', cat).find((l) => l.niveau === (heros.careerLevel ?? 1)), c.id, 'niveau du candidat');
  const { semaine: gages, avance } = contratDe(heros, niveau.statut, cat, c.promis);
  return {
    id: c.id, heros, metier: niveau.label, trait: caractereDe(heros, cat)[0]?.libelle ?? null, competence: spec?.test?.skill, valeur: spec?.value ?? 0, cible: spec?.refus ? 0 : spec?.target ?? 0, gages, avance,
    refus: refusDeRecruter(s, c.engagement, compagnie, optionsDuCandidat(c)),
  };
}

/** Engage à gages le candidat `id` à la compagnie `compagnie`, sa première semaine payée d'avance (`recruterLeHeros`), et
 *  retire l'affiche qui l'amène ; rend s'il est engagé. LDB 75 l.5 */
export function engagerLeCandidat(get: Get, set: Set, id: IdDeCandidat, compagnie: IdDeCompagnie): boolean {
  const c = garanti(get().candidats.find((x) => x.id === id), id, 'candidat à la route');
  if (!recruterLeHeros(get, set, c.engagement, compagnie, optionsDuCandidat(c))) return false;
  set((s: Jeu) => ({ candidats: s.candidats.map((x) => (x === c ? { ...x, engage: true as const } : x)) }));
  retirerLAffiche(set, { compagnie, lieu: c.lieu, poste: c.poste });
  return true;
}

/** Lit les affiches jusqu'au jour `jour` : chaque jour, chacune amène parfois quelqu'un à ses gages, dit au groupe quand
 *  elle est sienne ; les affiches trop vieilles, celles d'une compagnie dissoute et les candidats repartis s'effacent. */
export function suivreLesAffiches(get: Get, set: Set, jour: number): void {
  const s = get();
  if (!s.affiches.length && !s.candidats.length) return;
  const cat = s.catalogue;
  const semaine = joursParSemaine(cat);
  const presents = s.candidats.filter((c) => c.jusqua > jour);
  const venus: CandidatALaRoute[] = [];
  for (const a of s.affiches) {
    const metiers = metiersOfferts(a.poste, cat).filter(({ gages }) => gages <= a.gages);
    const attendent = presents.filter((c) => c.affiche === a.compagnie && c.lieu === a.lieu && memePoste(c.poste, a.poste) && !c.engage).length;
    const siens: CandidatALaRoute[] = [];
    for (let d = a.lue + 1; d <= jour && metiers.length && attendent + siens.length < ATTENTE_DE_L_AFFICHE; d++) {
      const cle = `${a.compagnie}/${a.lieu}/${cleDuPosteARecruter(a.poste)}/${d}`;
      if (d + semaine > jour && hasard(s, cle, CHANCE_DE_L_AFFICHE)) siens.push(...leverLeCandidat(get, cle, metiers, { lieu: a.lieu, poste: a.poste, jusqua: d + semaine, affiche: a.compagnie, promis: a.gages }));
    }
    venus.push(...siens);
  }
  set((etat: Jeu) => ({
    candidats: [...presents, ...venus],
    affiches: etat.affiches.filter((a) => jour - a.pose < SEMAINES_DE_L_AFFICHE * semaine && compagnieParId(etat, a.compagnie)).map((a) => ({ ...a, lue: jour })),
  }));
  for (const c of venus.filter((v) => v.affiche === s.compagnieDuGroupe)) {
    get().ecrireAuJournal(entreeDeNarration(t('recrutement.venu', { nom: nomOuAbsence(futurHeros(cat)(c.engagement), 'heros', c.id), lieu: designeLeLieu(s.worldMap, c.lieu).nom, poste: nomDuPoste(c.poste, cat) })));
  }
}
