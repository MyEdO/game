/**
 * LE PILOTE DES COMPAGNIES DE L'IA (MyEdO/game#5214, design v3 D4) : à l'entretien de l'horloge, chaque compagnie pilotée
 * joue un tour par période échue depuis son dernier tour (`jouerLesToursDesCompagnies`). Un tour reçoit d'abord la
 * récompense de sa période, un fait du monde (l'op `px`, `jouerLesOpsDuMonde`), puis son pilote joue par les seuls verbes
 * du joueur (`jouerPourLIA`) : il engage la première recrue manquante que le recrutement admet, puis fait suivre son plan à
 * chaque membre (`suivreLePlanDuHeros`). Une compagnie de départ naît à son effectif par la même porte
 * (`engagerLEffectifDeDepart`).
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { ProfilDeCompagnie, RecrueDeCarriere, RecrueDuProfil } from './profilsDeCompagnie';
import type { Livre } from '../data/schemas/catalogue/composition';
import type { HerosEngage } from './creation/engagement';
import type { Combatant } from '../engine/types';
import { hashSeed } from '../engine/dice';
import { fluxDeCreation } from '../engine/character';
import { avecLaCompagnie, compagnieParId, effectifDeLaCompagnie, estUnLieuDeSaFaction, membreParId, videeParLaMort } from './compagnies';
import { jouerPourLIA } from './cascade';
import { jouerLesOpsDuMonde } from './opsDuMonde';
import { entreesDesOpsDuMonde } from './combatEffects';
import { surfaceTientLaMain } from './modalArbiter';
import { battleRng } from './battleRng';
import { WORLD_STEP_OWNER } from './pendings';
import {
  careerTalentOptions,
  especesOffertes,
  newDraft,
  probeHero,
  rollDraftName,
  tirerUneEspeceOfferte,
  withCareer,
  withCareerTalent,
  withPettySpellToggled,
  withSpecies,
  type CreatorDraft,
} from './creation/brouillon';
import { magieMineureOuverte } from '../engine/grimoire';
import { talentMaxReached } from '../engine/careerSlots';
import { planDe } from './monde/planDuNiveau';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { fillDraftDefaults } from './creation/defauts';
import { logerLaCompagnieASonLieu } from './lieuDeLaReserve';

/** Un tour de compagnie se joue-t-il sur `s` : hors combat, étal fermé, aucune fenêtre qui tienne la main. */
const tourJouable = (s: Jeu): boolean => !s.battle && !s.merchant && !surfaceTientLaMain(s);

/** Un geste du pilote au nom de l'acteur `acteurId`, qui ne tient que les verbes du joueur ; rend son refus, sinon
 *  `null` (`jouerPourLIA`). */
type JouerPourLIA = (acteurId: string, geste: (actions: ActionsDuNoyau) => void) => string | null;

/** Ce qui apparie un membre à la recrue `r` : la carrière d'une recrue de la création, la créature d'une recrue de la
 *  donnée (`Combatant.creatureId`). MyEdO/game#5958 */
const appariement = (r: RecrueDuProfil<Livre>): ((h: Combatant) => boolean) =>
  'fiche' in r ? (h) => h.creatureId === r.fiche.ref : (h) => h.career === r.carriere;

/** Les recrues du profil `p` qui manquent à l'effectif vivant `vivants`, dans leur ordre : celles qu'aucun membre ne
 *  couvre, chaque membre vivant couvrant une recrue qui l'apparie (`appariement`) ; aucune si l'effectif est complet.
 *  MyEdO/game#5958 */
function recruesManquantes(p: ProfilDeCompagnie<Livre>, vivants: readonly Combatant[]): RecrueDuProfil<Livre>[] {
  if (vivants.length >= p.effectif) return [];
  const libres = [...vivants];
  return p.recrues.filter((r) => {
    const i = libres.findIndex(appariement(r));
    if (i < 0) return true;
    libres.splice(i, 1);
    return false;
  });
}

/** Le Talent de carrière du brouillon `d` que vise la recrue `r` : le premier Talent du niveau 1 de son plan (`planDe`)
 *  parmi les options du Talent de carrière (`careerTalentOptions`) dont ses Talents d'espèce n'atteignent pas le Maxi
 *  (`talentMaxReached`). LDB 05 l.535 ; LDB 10 l.18 ; CRB 016 l.5 */
function talentDuPlan(d: CreatorDraft, r: RecrueDeCarriere<Livre>, cat: Catalogue): RefDesignee | undefined {
  const especeSeule = probeHero(d, false, false, cat);
  const options = careerTalentOptions(d, cat)
    .flatMap((o) => o.choices ?? (o.selected ? [o.selected] : []))
    .filter((o) => !talentMaxReached(especeSeule, o.id, o.spec, cat));
  const vises = planDe({ career: r.carriere, planDeCarriere: r.plan }, cat)?.talents['1'] ?? [];
  return vises.flatMap((v) => options.filter((o) => refCouvre(v, o)))[0];
}

/** Le brouillon `d` dont les sorts retenus sont ceux du niveau 1 du plan de la recrue `r` (`planDe`) ouverts à sa Magie
 *  mineure (`magieMineureOuverte`), chacun par `withPettySpellToggled`, dans l'ordre du plan. LDB 10 l.714 */
function sortsDuPlan(d: CreatorDraft, r: RecrueDeCarriere<Livre>, cat: Catalogue): CreatorDraft {
  const ouverts = magieMineureOuverte(probeHero(d, true, false, cat), cat);
  const vises = planDe({ career: r.carriere, planDeCarriere: r.plan }, cat)?.sorts?.['1'] ?? [];
  return vises.filter(({ id }) => ouverts.includes(id)).reduce<CreatorDraft>((b, { id }) => withPettySpellToggled(b, id, cat), { ...d, pettySpells: [] });
}

/** L'engagement de la recrue `r` sous la graine `graine` : la fiche d'une recrue de la donnée ; pour une recrue de la
 *  création, un brouillon de création de cette graine, son espèce (celle que la recrue fixe, sinon tirée au flux de l'espèce parmi celles qui offrent sa carrière) et son nom tirés aux flux de la
 *  création (`fluxDeCreation`), complété par les défauts de la création jusqu'à l'étape des Compétences, qui tire ses Talents
 *  d'espèce, puis son Talent de carrière celui que vise son plan (`talentDuPlan`), ses sorts de Magie mineure ceux qu'il vise
 *  sous son quota (`sortsDuPlan`), complété par les défauts de la création (`fillDraftDefaults`), sous le plan et le budget
 *  de la recrue, un PNJ important ou non selon elle (LDB 17 l.9) ; aucun si aucune espèce n'offre plus sa carrière, que l'ouverture a admise (`refusDuProfil`) sous des
 *  règles maison changées depuis (`Partie.recomposer`). MyEdO/game#5958 */
function engagementDeLaRecrue(r: RecrueDuProfil<Livre>, graine: number, cat: Catalogue): HerosEngage | undefined {
  if ('fiche' in r) return { fiche: r.fiche };
  const vierge = newDraft(graine, cat);
  const espece = r.espece ?? tirerUneEspeceOfferte(vierge, fluxDeCreation(graine, 'espece'), { especes: especesOffertes(vierge, cat).map((e) => e.id), carriere: r.carriere }, cat);
  if (typeof espece !== 'string') return undefined;
  const choisi = withCareer(withSpecies(vierge, espece), r.carriere);
  const doue = fillDraftDefaults(rollDraftName(choisi, hashSeed(`${graine}/nom`), false, cat), 'skills', cat);
  const vise = withCareerTalent(doue, talentDuPlan(doue, r, cat) ?? doue.careerTalent);
  const brouillon = fillDraftDefaults(sortsDuPlan(vise, r, cat), 'presentation', cat);
  return { brouillon, budget: r.budget, ...(r.plan !== undefined ? { plan: r.plan } : {}), pnj: r.important ? { important: true } : {} };
}

/** Engage au siège du monde, la décision de groupe qu'est un engagement par budget, la recrue `r` du profil `p` à la
 *  compagnie `compagnie`, sous la graine que l'état du tirage de la partie `graine`, lu sans tirer (`RNGAGraine.graine`,
 *  celui que la save garde), la compagnie, le marqueur `marque` et le rang de la recrue dérivent (`hashSeed`) ; rend si le
 *  recrutement l'admet. Un refus se tait, il se lit à l'état inchangé, comme celui du pilote IA en combat. */
function engagerLaRecrue(lire: Get, jouer: JouerPourLIA, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>, r: RecrueDuProfil<Livre>, graine: number, marque: string): boolean {
  const engagement = engagementDeLaRecrue(r, hashSeed(`recrue/${graine}/${compagnie}/${marque}/${p.recrues.indexOf(r)}`), lire().catalogue);
  return engagement !== undefined && jouer(WORLD_STEP_OWNER, (actions) => actions.recruterLeHeros(engagement, compagnie)) === null;
}

/** Les membres vivants de la compagnie `compagnie` sur `s`. */
const vivantsDe = (s: Jeu, compagnie: IdDeCompagnie): Combatant[] => effectifDeLaCompagnie(s, compagnie).filter((h) => !h.dead);

/** Engage à la compagnie de départ `compagnie`, à sa pose, toutes les recrues manquantes de son profil `p`
 *  (`recruesManquantes`), dans l'ordre du profil, chacune par `engagerLaRecrue` sous le marqueur `pose`
 *  (`poserLesCompagniesDeDepart`). MyEdO/game#5906 */
export function engagerLEffectifDeDepart(get: Get, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>): void {
  const graine = battleRng().graine();
  const jouer: JouerPourLIA = (acteurId, geste) => jouerPourLIA(get, acteurId, geste);
  for (const r of recruesManquantes(p, vivantsDe(get(), compagnie))) engagerLaRecrue(get, jouer, compagnie, p, r, graine, 'pose');
}

/** La compagnie `compagnie` lève-t-elle une recrue sur `s` : pas si la mort l'a vidée (`videeParLaMort`) ; une compagnie
 *  d'une faction posée sur la carte (à un lieu, ou en marche par un trajet du tour) seulement à un lieu de sa faction
 *  (`estUnLieuDeSaFaction`) ; toute autre, toujours. MyEdO/game#5959 */
function leveUneRecrue(s: ReturnType<Get>, compagnie: IdDeCompagnie): boolean {
  if (videeParLaMort(s, compagnie)) return false;
  const c = compagnieParId(s, compagnie)!;
  if (c.faction === undefined) return true;
  if (!c.position) return !s.tourDeCampagne?.trajets[compagnie];
  return estUnLieuDeSaFaction(s, c, c.position.lieu);
}

/** Le pilote de la compagnie `compagnie` sous le profil `p`, à son tour daté `tour` : s'il lève une recrue
 *  (`leveUneRecrue`), il engage la première recrue manquante (`recruesManquantes`) que le recrutement admet
 *  (`engagerLaRecrue`, sous le marqueur du tour), puis fait suivre son plan à chaque membre vivant, à son siège. Il ne lit
 *  que l'état (`lire`) et ne joue que les verbes du joueur (`jouer`). */
function jouerLePilote(lire: Get, jouer: JouerPourLIA, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>, tour: number): void {
  const graine = battleRng().graine();
  if (leveUneRecrue(lire(), compagnie)) recruesManquantes(p, vivantsDe(lire(), compagnie)).some((r) => engagerLaRecrue(lire, jouer, compagnie, p, r, graine, `${tour}`));
  for (const { id } of vivantsDe(lire(), compagnie)) jouer(id, (actions) => actions.suivreLePlanDuHeros(id));
}

/** La récompense d'une période du profil `p` (l'op `px` de son terme de barème), un fait du monde joué sur les membres de
 *  la compagnie `compagnie`, le premier pour référent. LDB 51 l.232-249 ; CRB 076 l.127-138 */
function recompenser(get: Get, set: Set, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>): void {
  const membres = effectifDeLaCompagnie(get(), compagnie).map((h) => h.id);
  const { lignes } = jouerLesOpsDuMonde(get, set, [{ op: 'px', amount: p.recompense }], {
    label: compagnieParId(get(), compagnie)?.label, rng: battleRng(),
    referent: () => (membres.length ? membreParId(get(), membres[0]) : undefined), heros: () => membres,
  });
  for (const entree of entreesDesOpsDuMonde(lignes)) get().ecrireAuJournal(entree);
}

/** Les tours dus des compagnies pilotées : pour chacune, un tour par période échue depuis `dernierTour`, qui avance d'une
 *  période AVANT le tour qu'il date (un verbe du tour qui fait passer le temps ne rejoue pas la même période) ; chaque
 *  recrue que le tour engage loge au lieu de sa compagnie (`logerLaCompagnieASonLieu`). Le tour ne
 *  se joue que s'il est jouable (`tourJouable`), relu avant chaque tour : sinon ce tour et les suivants, de toutes les
 *  compagnies, attendent l'entretien suivant, leur date gardée. */
export function jouerLesToursDesCompagnies(get: Get, set: Set): void {
  for (const { id } of get().compagnies) {
    for (;;) {
      const s = get();
      const pilotage = compagnieParId(s, id)?.pilotage;
      if (!pilotage) break;
      const profil = s.profilsDeCompagnie[pilotage.profil];
      if (s.gameTime - pilotage.dernierTour < profil.periode) break;
      if (!tourJouable(s)) return;
      const dernierTour = pilotage.dernierTour + profil.periode;
      set((etat) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (c) => ({ ...c, pilotage: { ...pilotage, dernierTour } })) }));
      recompenser(get, set, id, profil);
      const avant = new Set(effectifDeLaCompagnie(get(), id).map((h) => h.id));
      jouerLePilote(get, (acteurId, geste) => jouerPourLIA(get, acteurId, geste), id, profil, dernierTour);
      logerLaCompagnieASonLieu(get, set, id, effectifDeLaCompagnie(get(), id).map((h) => h.id).filter((m) => !avant.has(m)));
    }
  }
}
