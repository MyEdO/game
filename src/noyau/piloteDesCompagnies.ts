/**
 * LE PILOTE DES COMPAGNIES DE L'IA (MyEdO/game#5214, design v3 D4) : à l'entretien de l'horloge, chaque compagnie pilotée
 * joue un tour par période échue depuis son dernier tour (`jouerLesToursDesCompagnies`). Un tour reçoit d'abord la
 * récompense de sa période, un fait du monde (l'op `px`, `jouerLesOpsDuMonde`), puis son pilote joue par les seuls verbes
 * du joueur (`jouerPourLIA`) : il engage la première recrue manquante que le recrutement admet, puis fait suivre son plan à
 * chaque membre (`suivreLePlanDuHeros`). Une compagnie de départ naît à son effectif par la même porte
 * (`engagerLEffectifDeDepart`), comme les candidats qu'un lieu présente au groupe (`offrirDesRecrues`).
 */
import type { RaisonDuRefus } from '../engine/journal';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { isNamed } from '../data/schemas/catalogue/porteurs';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { IdDeCompagnie, IdDeProfil } from './designations';
import type { TermeDeBareme } from '../engine/modeleDeProgression';
import type { Id } from '../data/schemas/grammaire/ref';
import type { CatalogueDeLaPartie, MachinerieDuNoyau } from './machinerieDuNoyau';
import { refusDeLaRecrue, type ProfilDeCompagnie, type RecrueDeCarriere, type RecrueDuProfil } from './profilsDeCompagnie';
import type { Livre } from '../data/schemas/catalogue/composition';
import type { HerosEngage } from './creation/engagement';
import type { Combatant } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { hashSeed } from '../engine/dice';
import { francTireur } from '../engine/gages';
import {
  avecLaCompagnie,
  compagnieParId,
  effectifDeLaCompagnie,
  estUnLieuDeSaFaction,
  herosPlaces,
  membreParId,
  positionDuGroupe,
  videeParLaMort,
} from './compagnies';
import { jouerPourLIA } from './cascade';
import { jouerLesOpsDuMonde } from './opsDuMonde';
import { surfaceTientLaMain } from './modalArbiter';
import { battleRng } from './battleRng';
import { WORLD_STEP_OWNER } from './pendings';
import {
  careerTalentOptions,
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
import { talentMaxReached } from '../engine/careerSlots';
import { planDe } from './monde/planDuNiveau';
import { carriereSousLEdition } from '../data/schemas/catalogue/carrieresAleatoires';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { logerLaCompagnieASonLieu } from './lieuDeLaReserve';
import { creerLaCompagnie, refusComposition } from './partyFlow';

/** Un tour de compagnie se joue-t-il sur `s` : hors combat, étal fermé, aucune fenêtre qui tienne la main. */
const tourJouable = (s: Jeu): boolean => !s.battle && !s.merchant && !surfaceTientLaMain(s);

/** Un geste du pilote au nom de l'acteur `acteurId`, qui ne tient que les verbes du joueur ; rend son refus, sinon
 *  `null` (`jouerPourLIA`). */
type JouerPourLIA = (acteurId: string, geste: (actions: ActionsDuNoyau) => void) => RaisonDuRefus | null;

/** La carrière que joue la recrue `r` sous l'édition de `cat` (`carriereSousLEdition`), que l'ouverture a admise
 *  (`refusDuProfil`). #1816 */
const carriereDeLaRecrue = (r: RecrueDeCarriere<Livre>, cat: Catalogue): string => carriereSousLEdition(r.carriere, cat) ?? r.carriere;

/** Ce qui apparie un membre à la recrue `r` : la carrière d'une recrue de la création (`carriereDeLaRecrue`), la créature
 *  d'une recrue de la donnée (`Combatant.creatureId`). MyEdO/game#5958 */
const appariement = (r: RecrueDuProfil<Livre>, cat: Catalogue): ((h: Combatant) => boolean) =>
  'fiche' in r ? (h) => h.creatureId === r.fiche.ref : (h) => h.career === carriereDeLaRecrue(r, cat);

/** Les recrues de la liste du profil `p` qu'aucun des vivants `vivants` ne couvre, dans leur ordre, chaque vivant couvrant
 *  une recrue qui l'apparie (`appariement`). MyEdO/game#5958 ; MyEdO/game#5215 */
function recruesManquantes(p: ProfilDeCompagnie<Livre>, vivants: readonly Combatant[], cat: Catalogue): RecrueDuProfil<Livre>[] {
  const libres = [...vivants];
  return p.recrues.filter((r) => {
    const i = libres.findIndex(appariement(r, cat));
    if (i < 0) return true;
    libres.splice(i, 1);
    return false;
  });
}

/** Le Talent de carrière du brouillon `d` que vise la recrue `r` : le premier Talent du niveau 1 de son plan (`planDe`)
 *  parmi les options du Talent de carrière (`careerTalentOptions`) dont ses Talents d'espèce n'atteignent pas le Maxi
 *  (`talentMaxReached`) ; un joker que le plan nomme sans spécialisation est rendu sans elle, la levée la tire
 *  (`withDefaultCareerTalent`). LDB 05 l.535 ; LDB 10 l.18 ; CRB 016 l.5 */
function talentDuPlan(d: CreatorDraft, r: RecrueDeCarriere<Livre>, cat: Catalogue): RefDesignee | undefined {
  const especeSeule = probeHero(d, false, false, cat);
  const libre = (o: RefDesignee) => !talentMaxReached(especeSeule, o.id, o.spec, cat);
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
function sortsDuPlan(d: CreatorDraft, r: RecrueDeCarriere<Livre>, cat: Catalogue): CreatorDraft {
  const ouverts = magieMineureOuverte(probeHero(d, true, false, cat), cat);
  const vises = planDe({ career: carriereDeLaRecrue(r, cat), planDeCarriere: r.plan }, cat)?.sorts?.['1'] ?? [];
  return vises.filter(({ id }) => ouverts.includes(id)).reduce<CreatorDraft>((b, { id }) => withPettySpellToggled(b, id, cat), { ...d, pettySpells: [] });
}

/** L'engagement de la recrue `r` par la faction `faction` (absente : sans faction) sous la graine `graine`, dans la partie dont `lever` lève les brouillons : la fiche d'une recrue de la donnée ; pour une recrue de la
 *  création, un brouillon de création de cette graine, d'un PNJ important ou non selon elle (`CreatorDraft.pnj`,
 *  LDB 17 l.9), à sa carrière et à l'espèce qu'elle fixe, levé dans la partie
 *  (`MachinerieDuNoyau.leverLeBrouillon`) jusqu'à l'étape des Compétences, son espèce sinon tirée par la porte parmi
 *  celles que la faction admet et qui offrent sa carrière, puis son Talent de carrière celui que vise son plan (`talentDuPlan`), ses sorts de
 *  Magie mineure ceux qu'il vise sous son quota (`sortsDuPlan`), levé jusqu'à sa présentation, sous le plan et le budget
 *  de la recrue ; aucun si aucune espèce n'offre plus sa carrière, que
 *  l'ouverture a admise (`refusDuProfil`) sous des règles maison changées depuis (`Partie.recomposer`). CRB 006 l.5-17 ;
 *  MyEdO/game#5958 ; #6118 */
export function engagementDeLaRecrue(lever: MachinerieDuNoyau['leverLeBrouillon'], cat: Catalogue, r: RecrueDuProfil<Livre>, graine: number, faction: Id<'faction'> | undefined): HerosEngage | undefined {
  if ('fiche' in r) return { fiche: r.fiche };
  const vierge: CreatorDraft = { ...newDraft(graine, cat), pnj: r.important ? { important: true } : {}, ...(faction === undefined ? {} : { faction }) };
  const carriere = carriereDeLaRecrue(r, cat);
  const doue = lever(r.espece ? withCareer(withSpecies(vierge, r.espece), carriere) : recrueDeLaCarriere(vierge, carriere), 'skills');
  if ('refus' in doue) return undefined;
  const vise = withCareerTalent(doue, talentDuPlan(doue, r, cat) ?? doue.careerTalent);
  const brouillon = lever(sortsDuPlan(vise, r, cat), 'presentation');
  if ('refus' in brouillon) return undefined;
  return { brouillon, budget: r.budget, ...(r.plan !== undefined ? { plan: r.plan } : {}) };
}

/** La recrue `r` est-elle un franc-tireur (`francTireur`) ? MyEdO/game#5215 */
export const estFrancTireur = (r: RecrueDuProfil<Livre>, cat: Catalogue): boolean => 'fiche' in r && francTireur({ creatureId: r.fiche.ref }, cat) !== undefined;

/** Engage au siège du monde, la décision de groupe qu'est un engagement par budget, la recrue `r` du profil `p` à la
 *  compagnie `compagnie`, sous la graine que l'état du tirage de la partie `graine`, lu sans tirer (`RNGAGraine.graine`,
 *  celui que la save garde), la compagnie, le marqueur `marque` et le rang de la recrue dérivent (`hashSeed`), par sa
 *  faction, celle du groupe pour des candidats (`Compagnie.candidats`) ; un franc-tireur (`estFrancTireur`), à gages, sauf
 *  parmi des candidats ; rend si le
 *  recrutement l'admet. Un refus se tait, il se lit à l'état inchangé, comme celui du pilote IA en combat. */
function engagerLaRecrue(lire: Get, jouer: JouerPourLIA, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>, r: RecrueDuProfil<Livre>, graine: number, marque: string): boolean {
  const s = lire();
  const candidats = compagnieParId(s, compagnie)?.candidats;
  const employeur = candidats ? s.compagnieDuGroupe : compagnie;
  const engagement = engagementDeLaRecrue(s.leverLeBrouillon, s.catalogue, r, hashSeed(`recrue/${graine}/${compagnie}/${marque}/${p.recrues.indexOf(r)}`), compagnieParId(s, employeur)?.faction);
  return engagement !== undefined && jouer(WORLD_STEP_OWNER, (actions) => actions.recruterLeHeros(engagement, compagnie, !candidats && estFrancTireur(r, s.catalogue) ? { aGages: true } : {})) === null;
}

/** Les membres vivants de la compagnie `compagnie` sur `s`. */
const vivantsDe = (s: Pick<Jeu, 'party' | 'compagnies' | 'compagnieDuGroupe'>, compagnie: IdDeCompagnie): Combatant[] => effectifDeLaCompagnie(s, compagnie).filter((h) => !h.dead);

/** Engage à la compagnie `compagnie`, à sa pose, les recrues `recrues` de son profil `p`, par défaut toutes hors les
 *  francs-tireurs, dans leur ordre, chacune par `engagerLaRecrue` sous le marqueur `pose` (`poserLesCompagniesDeDepart`, `offrirDesRecrues`).
 *  MyEdO/game#5906 ; MyEdO/game#5215 */
export function engagerLEffectifDeDepart(get: Get, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>, recrues = p.recrues.filter((r) => !estFrancTireur(r, get().catalogue))): void {
  const graine = battleRng().graine();
  const jouer: JouerPourLIA = (acteurId, geste) => jouerPourLIA(get, acteurId, geste);
  for (const r of recrues) engagerLaRecrue(get, jouer, compagnie, p, r, graine, 'pose');
}

/** Les recrues du profil `p` offertes au groupe de `s` : celles que n'apparie aucun de ses vivants à gages
 *  (`recruesManquantes`), son chef hors du compte, que sa faction engage (`refusDeLaRecrue`) et qui ne sont pas un personnage
 *  nommé (`isNamed`) déjà placé, vivant ou mort (`herosPlaces`) ; ou le refus : elle n'en engage aucune, ou les a
 *  toutes. MyEdO/game#5215 */
function recruesPourLeGroupe(s: Pick<Jeu, 'party' | 'compagnies' | 'compagnieDuGroupe' | 'detenus'> & Partial<CatalogueDeLaPartie>, p: ProfilDeCompagnie<Livre>): { offertes: RecrueDuProfil<Livre>[] } | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const admise = (r: RecrueDuProfil<Livre>) => refusDeLaRecrue(r, cat, compagnieParId(s, s.compagnieDuGroupe)?.faction) === null;
  if (!p.recrues.some(admise)) return { refus: { motif: 'recruesNonAdmises' } };
  const places = new Set(herosPlaces(s).map((h) => h.creatureId));
  const prise = (r: RecrueDuProfil<Livre>) => 'fiche' in r && places.has(r.fiche.ref) && isNamed(entreeDe('creatures', r.fiche.ref, cat)!);
  const offertes = recruesManquantes(p, vivantsDe(s, s.compagnieDuGroupe).filter((h) => h.gages), cat).filter((r) => admise(r) && !prise(r));
  return offertes.length ? { offertes } : { refus: { motif: 'recruesDejaEngagees' } };
}

type EtatDeLOffre = Pick<Jeu, 'battle' | 'party' | 'detenus' | 'compagnies' | 'compagnieDuGroupe' | 'profilsDeCompagnie'> & Partial<CatalogueDeLaPartie>;

/** Les recrues du profil `profil` que `offrirDesRecrues` présente au groupe (`recruesPourLeGroupe`), ou le refus :
 *  composition close, groupe hors de tout lieu, profil que le jeu ne déclare pas, candidats déjà présentés à ce lieu ce
 *  tour-ci, engagés ou non (`Compagnie.candidats`), ou aucune recrue pour lui. PUR. MyEdO/game#5215 */
function offreDeRecrues(s: EtatDeLOffre, profil: IdDeProfil): ReturnType<typeof recruesPourLeGroupe> {
  const lieu = positionDuGroupe(s)?.lieu;
  const refus = refusComposition(s)
    ?? (lieu === undefined ? { motif: 'horsDesLieux' as const } : null)
    ?? (Object.keys(s.profilsDeCompagnie).includes(profil) ? null : { motif: 'profilInconnu' as const })
    ?? (s.compagnies.some((c) => c.candidats && c.position?.lieu === lieu) ? { motif: 'candidatsDejaLa' as const } : null);
  return refus ? { refus } : recruesPourLeGroupe(s, s.profilsDeCompagnie[profil]);
}

/** Le refus d'offrir au groupe les recrues du profil `profil` (`offreDeRecrues`) ; `null` : elles se présentent. PUR.
 *  MyEdO/game#5215 */
export function refusDOffrirDesRecrues(s: EtatDeLOffre, profil: IdDeProfil): RaisonDuRefus | null {
  const offre = offreDeRecrues(s, profil);
  return 'refus' in offre ? offre.refus : null;
}

/** Présente au groupe, à son lieu, les recrues du profil `profil` qu'il n'a pas (`recruesPourLeGroupe`,
 *  `engagerLEffectifDeDepart`) : des candidats
 *  (`Compagnie.candidats`) réunis sous le nom `label`, sans faction, pilotage ni richesse de départ, que le groupe engage à
 *  gages (`candidatsOfferts`) ; rien sous `refusDOffrirDesRecrues`. L'Effet `offrirDesRecrues`. MyEdO/game#5215 */
export function offrirDesRecrues(get: Get, set: Set, profil: IdDeProfil, label: string): void {
  const offre = offreDeRecrues(get(), profil);
  if ('refus' in offre) return;
  creerLaCompagnie(get, set, label, undefined, { sansRichesseDeDepart: true });
  const { compagnies } = get();
  const { id } = compagnies[compagnies.length - 1];
  set((s) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, candidats: true })) }));
  engagerLEffectifDeDepart(get, id, get().profilsDeCompagnie[profil], offre.offertes);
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

/** Le pilote de la compagnie `compagnie` sous le profil `p`, à son tour daté `tour` : sous l'effectif de
 *  `p`, francs-tireurs non comptés, s'il lève une recrue (`leveUneRecrue`), il engage la première recrue manquante
 *  (`recruesManquantes`) hors les francs-tireurs, à l'effectif le premier franc-tireur manquant, que le
 *  recrutement admet (`engagerLaRecrue`, sous le marqueur du tour), puis fait suivre son plan à chaque membre vivant, à son siège. Il ne lit
 *  que l'état (`lire`) et ne joue que les verbes du joueur (`jouer`). */
function jouerLePilote(lire: Get, jouer: JouerPourLIA, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>, tour: number): void {
  const graine = battleRng().graine();
  const vivants = vivantsDe(lire(), compagnie);
  if (leveUneRecrue(lire(), compagnie)) {
    const cat = lire().catalogue;
    const complet = vivants.filter((h) => !francTireur(h, cat)).length >= p.effectif;
    recruesManquantes(p, vivants, cat).some((r) => estFrancTireur(r, cat) === complet && engagerLaRecrue(lire, jouer, compagnie, p, r, graine, `${tour}`));
  }
  for (const { id } of vivantsDe(lire(), compagnie)) jouer(id, (actions) => actions.suivreLePlanDuHeros(id));
}

/** La récompense `recompense` de la compagnie `compagnie` (l'op `px` de son terme de barème), un fait du monde joué sur
 *  ses membres, le premier pour référent : celle d'une période de son profil, ou d'une victoire (`ReglageDuTour.victoire`). LDB 51 l.232-249 ; CRB 076 l.127-138 */
export function recompenserLaCompagnie(get: Get, set: Set, compagnie: IdDeCompagnie, recompense: TermeDeBareme): void {
  const membres = effectifDeLaCompagnie(get(), compagnie).map((h) => h.id);
  const { lignes } = jouerLesOpsDuMonde(get, set, [{ op: 'px', amount: recompense }], {
    label: compagnieParId(get(), compagnie)?.label, rng: battleRng(),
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
      logerLaCompagnieASonLieu(get, set, id, effectifDeLaCompagnie(get(), id).map((h) => h.id).filter((m) => !avant.has(m)));
    }
  }
}
