/**
 * LE PILOTE DES COMPAGNIES DE L'IA (MyEdO/game#5214, design v3 D4) : à l'entretien de l'horloge, chaque compagnie pilotée
 * joue un tour par période échue depuis son dernier tour (`jouerLesToursDesCompagnies`). Un tour reçoit d'abord la
 * récompense de sa période, un fait du monde (l'op `px`, `jouerLesOpsDuMonde`), puis son pilote joue par les seuls verbes
 * du joueur (`jouerPourLIA`) : il engage la première recrue manquante que le recrutement admet, puis fait suivre son plan à
 * chaque membre (`suivreLePlanDuHeros`). Une compagnie de départ naît à son effectif par la même porte
 * (`engagerLEffectifDeDepart`).
 */
import type { RaisonDuRefus } from '../engine/journal';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { TermeDeBareme } from '../engine/modeleDeProgression';
import type { ProfilDeCompagnie, RecrueDeCarriere, RecrueDuProfil } from './profilsDeCompagnie';
import type { Livre } from '../data/schemas/catalogue/composition';
import { auxDesDuPlan, niveauDeLEngagement, type RemplacantEngage } from './creation/engagement';
import { tirerLaBourse } from './creation/vueDeLaCreation';
import type { Combatant } from '../engine/types';
import type { PorteurDeFiche } from '../engine/statblock';
import { hashSeed } from '../engine/dice';
import { idDuGenre } from '../engine/fabriqueDId';
import { GENRE_DU_HEROS } from '../lib/idDeHerosDuRoster';
import { avecLaCompagnie, compagnieParId, effectifDeLaCompagnie, estUnLieuDeSaFaction, membreParId, videeParLaMort } from './compagnies';
import { jouerPourLIA } from './cascade';
import { jouerLesOpsDuMonde } from './opsDuMonde';
import { surfaceTientLaMain } from './modalArbiter';
import { battleRng } from './battleRng';
import { WORLD_STEP_OWNER } from './pendings';
import {
  careerTalentOptions,
  ilManqueUnDe,
  newDraft,
  probeHero,
  recrueDeLaCarriere,
  withCareer,
  withCareerTalent,
  withPettySpellToggled,
  withSpecies,
  type CreatorDraft,
} from './creation/brouillon';
import { magieMineureOuverte } from '../engine/grimoire';
import { refusDeLaPrise } from '../engine/careerSlots';
import { planDe } from './monde/planDuNiveau';
import { carriereSousLEdition } from '../data/schemas/catalogue/carrieresAleatoires';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { logerLaCompagnieASonLieu } from './lieuDeLaReserve';
import { hommesAMobiliser, mobiliser, mobiliserLaTroupe } from './garde';

/** Un tour de compagnie se joue-t-il sur `s` : hors combat, étal fermé, aucune fenêtre qui tienne la main. */
const tourJouable = (s: Jeu): boolean => !s.battle && !s.merchant && !surfaceTientLaMain(s);

/** Un geste du pilote au nom de l'acteur `acteurId`, qui ne tient que les verbes du joueur ; rend son refus, sinon
 *  `null` (`jouerPourLIA`). */
type JouerPourLIA = (acteurId: string, geste: (actions: ActionsDuNoyau) => void) => RaisonDuRefus | null;

/** La carrière que joue la recrue `r` sous l'édition de `cat` (`carriereSousLEdition`), que l'ouverture a admise
 *  (`refusDuProfil`). #1816 */
const carriereDeLaRecrue = (r: Pick<RecrueDeCarriere<Livre>, 'carriere'>, cat: Catalogue): string => carriereSousLEdition(r.carriere, cat) ?? r.carriere;

/** Les ids des gabarits de créature de la fiche `f`, dans leur ordre. */
const gabaritsDe = (f: Pick<PorteurDeFiche, 'gabarits'> | undefined): string => (f?.gabarits ?? []).map((g) => g.id).join(' ');

/** Ce qui apparie un membre à la recrue `r` : la carrière d'une recrue de la création (`carriereDeLaRecrue`), la créature
 *  d'une recrue de la donnée (`Combatant.creatureId`) et les gabarits de sa fiche, dans leur ordre. MyEdO/game#5958 ; CRB 113 ; MyEdO/game#7495 */
const appariement = (r: RecrueDuProfil<Livre>, cat: Catalogue): ((h: Combatant) => boolean) =>
  'fiche' in r ? (h) => h.creatureId === r.fiche.ref && gabaritsDe(h.porteurDeFiche) === gabaritsDe(r.fiche) : (h) => h.career === carriereDeLaRecrue(r, cat);

/** Les recrues du profil `p` qui manquent à l'effectif vivant `vivants`, dans leur ordre : celles qu'aucun membre ne
 *  couvre, chaque membre vivant couvrant une recrue qui l'apparie (`appariement`) ; aucune si l'effectif est complet.
 *  MyEdO/game#5958 */
function recruesManquantes(p: ProfilDeCompagnie<Livre>, vivants: readonly Combatant[], cat: Catalogue): RecrueDuProfil<Livre>[] {
  if (vivants.length >= p.effectif) return [];
  const libres = [...vivants];
  return p.recrues.filter((r) => {
    const i = libres.findIndex(appariement(r, cat));
    if (i < 0) return true;
    libres.splice(i, 1);
    return false;
  });
}

/** Une recrue de la création, sans dire ce qui la porte : un budget, ou le niveau de carrière où elle entre. */
type RecrueAuNiveau = Omit<RecrueDeCarriere<Livre>, 'budget'>;

/** Le Talent de carrière du brouillon `d` que vise la recrue `r` : le premier Talent du niveau 1 de son plan (`planDe`)
 *  parmi les options du Talent de carrière (`careerTalentOptions`) que ses Talents d'espèce ne ferment pas
 *  (`refusDeLaPrise`) ; un joker que le plan nomme sans spécialisation est rendu sans elle, la levée la tire
 *  (`withDefaultCareerTalent`). LDB 05 l.535 ; LDB 10 l.18 ; CRB 016 l.5 */
function talentDuPlan(d: CreatorDraft, r: RecrueAuNiveau, cat: Catalogue): RefDesignee | undefined {
  const especeSeule = probeHero(d, false, false, cat);
  const libre = (o: RefDesignee) => !refusDeLaPrise(especeSeule, o, cat);
  const vises = planDe({ career: carriereDeLaRecrue(r, cat), planDeCarriere: r.plan }, cat)?.talents['1'] ?? [];
  const options = careerTalentOptions(d, cat);
  for (const v of vises) {
    for (const o of options) {
      const couvertes = (o.choices ?? (o.selected ? [o.selected] : [])).filter((c) => refCouvre(v, c) && libre(c));
      if (couvertes.length) return o.choices && !v.spec ? { id: o.ref.id } : couvertes[0];
    }
  }
  return undefined;
}

/** Le brouillon `d` dont les sorts retenus sont ceux du niveau 1 du plan de la recrue `r` (`planDe`) ouverts à sa Magie
 *  mineure (`magieMineureOuverte`), chacun par `withPettySpellToggled`, dans l'ordre du plan. LDB 10 l.714 */
function sortsDuPlan(d: CreatorDraft, r: RecrueAuNiveau, cat: Catalogue): CreatorDraft {
  const ouverts = magieMineureOuverte(probeHero(d, true, false, cat), cat);
  const vises = planDe({ career: carriereDeLaRecrue(r, cat), planDeCarriere: r.plan }, cat)?.sorts?.['1'] ?? [];
  return vises.filter(({ id }) => ouverts.includes(id)).reduce<CreatorDraft>((b, { id }) => withPettySpellToggled(b, id, cat), { ...d, pettySpells: [] });
}

/** Une recrue de la création : toute recrue d'un profil sans fiche de la donnée. */
type RecrueDeLaCreation = Exclude<RecrueDuProfil<Livre>, { fiche: unknown }>;

/** L'engagement de la recrue de la création `r` sous la graine `graine` : un brouillon de création de cette graine, d'un PNJ important ou non selon elle (`CreatorDraft.pnj`,
 *  LDB 17 l.9), à sa carrière et à l'espèce qu'elle fixe, levé dans la partie
 *  (`MachinerieDuNoyau.leverLeBrouillon`) jusqu'à l'étape des Compétences, son espèce sinon tirée par la porte parmi
 *  celles qui offrent sa carrière, puis son Talent de carrière celui que vise son plan (`talentDuPlan`), ses sorts de
 *  Magie mineure ceux qu'il vise sous son quota (`sortsDuPlan`), levé jusqu'à sa présentation, sous le plan et le budget
 *  de la recrue, ou au niveau où elle entre, les dés de ce plan tirés aux flux de l'id que la partie forgera à la recrue
 *  (`auxDesDuPlan`), puis ceux de sa bourse au Statut du niveau qu'elle atteint (`tirerLaBourse`) ; aucun si aucune
 *  espèce n'offre plus sa carrière, que l'ouverture a admise (`refusDuProfil`) sous des règles maison changées depuis (`Partie.recomposer`). CRB 006 l.5-17 ;
 *  MyEdO/game#5958 ; #6118 */
export function engagementDeLaRecrue(lire: Get, r: RecrueDeLaCreation | (RecrueAuNiveau & { niveau: number }), graine: number): RemplacantEngage | undefined {
  const cat = lire().catalogue;
  const vierge: CreatorDraft = { ...newDraft(graine, cat), pnj: r.important ? { important: true } : {} };
  const carriere = carriereDeLaRecrue(r, cat);
  const doue = lire().leverLeBrouillon(r.espece ? withCareer(withSpecies(vierge, r.espece, cat), carriere) : recrueDeLaCarriere(vierge, carriere), 'skills');
  if ('refus' in doue) return undefined;
  const vise = withCareerTalent(doue, talentDuPlan(doue, r, cat) ?? doue.careerTalent);
  const brouillon = lire().leverLeBrouillon(sortsDuPlan(vise, r, cat), 'presentation');
  if ('refus' in brouillon) return undefined;
  const engagement = auxDesDuPlan({ brouillon, ...('niveau' in r ? { niveau: r.niveau } : { budget: r.budget }), ...(r.plan !== undefined ? { plan: r.plan } : {}) }, idDuGenre(GENRE_DU_HEROS, lire().prochainId), lire().leverLeTirage, cat);
  const niveau = niveauDeLEngagement(engagement, cat);
  return ilManqueUnDe(engagement.brouillon, niveau, cat) ? { ...engagement, brouillon: lire().leverLeTirage(engagement.brouillon, tirerLaBourse(niveau)) } : engagement;
}

/** Engage au siège du monde, la décision de groupe qu'est un engagement par budget, la recrue `r` du profil `p` à la
 *  compagnie `compagnie`, sous la graine que l'état du tirage de la partie `graine`, lu sans tirer (`RNGAGraine.graine`,
 *  celui que la save garde), la compagnie, le marqueur `marque` et le rang de la recrue dérivent (`hashSeed`) ; rend si le
 *  recrutement l'admet. Un refus se tait, il se lit à l'état inchangé, comme celui du pilote IA en combat. */
function engagerLaRecrue(lire: Get, jouer: JouerPourLIA, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>, r: RecrueDuProfil<Livre>, graine: number, marque: string): boolean {
  const engagement = lire().leverUneRecrue(() => 'fiche' in r ? { fiche: r.fiche } : engagementDeLaRecrue(lire, r, hashSeed(`recrue/${graine}/${compagnie}/${marque}/${p.recrues.indexOf(r)}`)), compagnie);
  return engagement !== undefined && jouer(WORLD_STEP_OWNER, (actions) => actions.recruterLeHeros(engagement, compagnie)) === null;
}

/** Les membres vivants de la compagnie `compagnie` sur `s`. */
const vivantsDe = (s: Jeu, compagnie: IdDeCompagnie): Combatant[] => effectifDeLaCompagnie(s, compagnie).filter((h) => !h.dead);

/** Engage à la compagnie de départ `compagnie`, à sa pose, toutes les recrues manquantes de son profil `p`
 *  (`recruesManquantes`), dans l'ordre du profil, chacune par `engagerLaRecrue` sous le marqueur `pose`
 *  (`poserLesCompagniesDeDepart`), tant que son lieu a des hommes à lui donner (`hommesAMobiliser`, `mobiliser`), puis
 *  sa troupe en nombre (`mobiliserLaTroupe`) ; une recrue que sa Conscience professionnelle fait partir aussitôt est
 *  remplacée, sans être un homme du lieu. MyEdO/game#5906 ;
 *  MyEdO/game#7672 ; AA 09 l.465 */
export function engagerLEffectifDeDepart(get: Get, set: Set, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>): void {
  const graine = battleRng().graine();
  const jouer: JouerPourLIA = (acteurId, geste) => jouerPourLIA(get, acteurId, geste);
  const vivants = () => vivantsDe(get(), compagnie);
  const manquantes = () => recruesManquantes(p, vivants(), get().catalogue);
  const engager = (r: RecrueDuProfil<Livre>, marque: string): boolean => {
    if (hommesAMobiliser(get(), compagnieParId(get(), compagnie)!) === 0) return false;
    const avant = vivants().length;
    const admise = engagerLaRecrue(get, jouer, compagnie, p, r, graine, marque);
    if (vivants().length > avant) mobiliser(get, set, compagnie);
    return admise;
  };
  for (const r of manquantes()) engager(r, 'pose');
  for (let n = 1; manquantes().some((r) => engager(r, `pose/${n}`)); n++);
  if (p.troupe !== undefined) mobiliserLaTroupe(get, set, compagnie, p.troupe);
}

/** La compagnie `compagnie` lève-t-elle une recrue sur `s` : pas si la mort l'a vidée (`videeParLaMort`) ; une compagnie
 *  d'une faction posée sur la carte (à un lieu, ou en marche par un trajet du tour) seulement à un lieu de sa faction
 *  (`estUnLieuDeSaFaction`) qui a un homme à lui donner (`hommesAMobiliser`) ; toute autre, toujours. MyEdO/game#5959 ;
 *  MyEdO/game#7672 */
function leveUneRecrue(s: ReturnType<Get>, compagnie: IdDeCompagnie): boolean {
  if (videeParLaMort(s, compagnie)) return false;
  const c = compagnieParId(s, compagnie)!;
  if (c.faction === undefined) return true;
  if (!c.position) return !s.tourDeCampagne?.trajets[compagnie];
  return estUnLieuDeSaFaction(s, c, c.position.lieu) && hommesAMobiliser(s, c) > 0;
}

/** Le pilote de la compagnie `compagnie` sous le profil `p`, à son tour daté `tour` : s'il lève une recrue
 *  (`leveUneRecrue`), il engage la première recrue manquante (`recruesManquantes`) que le recrutement admet
 *  (`engagerLaRecrue`, sous le marqueur du tour), puis fait suivre son plan à chaque membre vivant, à son siège. Il ne lit
 *  que l'état (`lire`) et ne joue que les verbes du joueur (`jouer`). */
function jouerLePilote(lire: Get, jouer: JouerPourLIA, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>, tour: number): void {
  const graine = battleRng().graine();
  if (leveUneRecrue(lire(), compagnie)) recruesManquantes(p, vivantsDe(lire(), compagnie), lire().catalogue).some((r) => engagerLaRecrue(lire, jouer, compagnie, p, r, graine, `${tour}`));
  for (const { id } of vivantsDe(lire(), compagnie)) jouer(id, (actions) => actions.suivreLePlanDuHeros(id));
}

/** La récompense `recompense` de la compagnie `compagnie` (l'op `px` de son terme de barème), un fait du monde joué sur
 *  ses membres, le premier pour référent : celle d'une période de son profil, ou d'une victoire (`ReglageDuTour.victoire`). LDB 51 l.232-249 ; CRB 076 l.127-138 */
export function recompenserLaCompagnie(get: Get, set: Set, compagnie: IdDeCompagnie, recompense: TermeDeBareme): void {
  const membres = effectifDeLaCompagnie(get(), compagnie).map((h) => h.id);
  const { lignes } = jouerLesOpsDuMonde(get, set, [{ op: 'px', amount: recompense }], {
    label: compagnieParId(get(), compagnie)?.label,
    referent: () => (membres.length ? membreParId(get(), membres[0]) : undefined), heros: () => membres,
  });
  get().ecrireAuJournal(lignes);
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
      recompenserLaCompagnie(get, set, id, profil.recompense);
      const avant = new Set(effectifDeLaCompagnie(get(), id).map((h) => h.id));
      jouerLePilote(get, (acteurId, geste) => jouerPourLIA(get, acteurId, geste), id, profil, dernierTour);
      const recrues = effectifDeLaCompagnie(get(), id).map((h) => h.id).filter((m) => !avant.has(m));
      if (recrues.length) mobiliser(get, set, id);
      logerLaCompagnieASonLieu(get, set, id, recrues);
    }
  }
}
