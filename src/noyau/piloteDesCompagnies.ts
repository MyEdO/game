/**
 * LE PILOTE DES COMPAGNIES DE L'IA (MyEdO/game#5214, design v3 D4) : à l'entretien de l'horloge, chaque compagnie pilotée
 * joue un tour par période échue depuis son dernier tour (`jouerLesToursDesCompagnies`). Un tour reçoit d'abord la
 * récompense de sa période, un fait du monde (l'op `px`, `jouerLesOpsDuMonde`), puis son pilote joue par les seuls verbes
 * du joueur (`jouerPourLIA`) : il engage les recrues manquantes que le recrutement admet, une par renfort de son profil, puis fait suivre son plan à
 * chaque membre (`suivreLePlanDuHeros`, ou ses seuls objets sans PX : `acheterLesObjetsDuPlan`). Une compagnie de départ naît à son effectif par la même porte
 * (`engagerLEffectifDeDepart`), comme les candidats qu'un lieu présente au groupe (`offreDeRecrues.ts`).
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { TermeDeBareme } from '../engine/modeleDeProgression';
import type { Id } from '../data/schemas/grammaire/ref';
import type { CatalogueDeLaPartie, MachinerieDuNoyau } from './machinerieDuNoyau';
import type { ProfilDeCompagnie, RecrueACarriere, RecrueDeCarriere, RecrueDuProfil } from './profilsDeCompagnie';
import type { Livre } from '../data/schemas/catalogue/composition';
import { auxDesDuPlan, niveauDeLEngagement, nomDeLaRecrue, sousUnNomLibre, type HerosEngage, type RemplacantEngage } from './creation/engagement';
import { tirerLaBourse } from './creation/vueDeLaCreation';
import { repartitionDeCarriere } from '../engine/character';
import { graineDerivee, hashSeed } from '../engine/dice';
import { fromBrass, toBrass } from '../engine/money';
import { francTireur } from '../engine/gages';
import { carriereDeLaRecrue, effectifComplet, leveUneRecrue, recruesDeRenfort, recruesManquantes, vivantsDe } from './besoinsDeCompagnie';
import {
  avecLaCompagnie,
  compagnieParId,
  effectifDeLaCompagnie,
  herosDeLaReserve,
  herosPlaces,
  membreParId,
} from './compagnies';
import { jouerPourLIA } from './piloteDeCascade';
import { jouerLesOpsDuMonde } from './opsDuMonde';
import { surfaceTientLaMain } from './modalArbiter';
import { auxDesDe, graineDuTirage } from './battleRng';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import {
  careerTalentOptions,
  ilManqueUnDe,
  probeHero,
  withCareerTalent,
  withSortChoisi,
  careerSkillEntries,
  withCareerSkillSpec,
} from './creation/brouillon';
import {
  newDraft,
  recrueDeLaCarriere,
  withCareer,
  withSpecies,
  type CreatorDraft,
  dotationsDuBrouillon,
  draftPorteur,
} from './creation/tiragesDuBrouillon';
import { withFaction, withTrappingChoice } from './creation/choixDuBrouillon';
import { refusDeLaPrise } from '../engine/careerSlots';
import { emplacementsDeDotation, estEmplacementRacine, resolveTrappingChoices, valeursDeLEmplacement } from '../engine/trappingChoices';
import { archetypesDe } from '../data/schemas/catalogue/libelles';
import { planDe } from './monde/planDuNiveau';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { acheterLesObjetsDuPlan } from './delegationDuPlan';
import { logerLaCompagnieASonLieu } from './lieuDeLaReserve';
import { optionsDuMembre, type OptionsDeRecrutement } from './compositionDuGroupe';
import { hommesAMobiliser, mobiliser, mobiliserLaTroupe } from './garde';
import { procedureDe } from './creation/procedure';
import { type Combatant } from '../engine/types';
import { passeLeTourAuCamp } from './camps';
import { garanti } from '../lib/garanti';
import { soinAuCamp } from './affairesDuCamp';
import { jouerFlowEntier } from './effets/marche';
import { runFlow } from './effets/effets';
import { dataLabel } from '../data/schemas/dataLabel';
import { prixDAchat } from './etalDuMarchand';

/** Un tour de compagnie se joue-t-il sur `s` : hors combat, étal fermé, aucune fenêtre qui tienne la main hors l'écran du lieu, où le
 *  joueur attend le tour. MyEdO/game#7989 */
const tourJouable = (s: Jeu): boolean => !s.battle && !s.merchant && !surfaceTientLaMain(s, 'ecranDuLieu');

/** Un geste du pilote au nom de l'acteur `acteurId`, qui ne tient que les verbes du joueur ; rend son refus, sinon
 *  `null` (`jouerPourLIA`). */
type JouerPourLIA = (acteurId: string, geste: (actions: ActionsDuNoyau) => void) => RaisonDuRefus | null;

type MachineDesBrouillons = Pick<MachinerieDuNoyau, 'leverLeBrouillon' | 'leverLeTirage'>;
type EtatDeLaLevee = Pick<Jeu & CatalogueDeLaPartie, 'catalogue' | 'party' | 'compagnies' | 'detenus'>;

/** Le Talent de carrière du brouillon `d` que vise la recrue `r` : le premier Talent du niveau 1 de son plan (`planDe`)
 *  parmi les options du Talent de carrière (`careerTalentOptions`) que ses Talents d'espèce ne ferment pas
 *  (`refusDeLaPrise`) ; un joker que le plan nomme sans spécialisation est rendu sans elle, la levée la tire
 *  (`withDefaultCareerTalent`). LDB 06 l.219 ; LDB 10 l.18 ; CRB 016 l.5 */
function talentDuPlan(d: CreatorDraft, r: RecrueACarriere<Livre>, cat: Catalogue): RefDesignee | undefined {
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

/** Le brouillon `d` dont les Compétences de carrière vont d'abord à celles que vise le niveau 1 du plan de la recrue `r` (`planDe`), leur Spécialisation au choix celle
 *  qu'il nomme, puis aux autres (`repartitionDeCarriere`). MyEdO/game#5215 */
function competencesDuPlan(d: CreatorDraft, r: RecrueACarriere<Livre>, cat: Catalogue): CreatorDraft {
  const visees = planDe({ career: carriereDeLaRecrue(r, cat), planDeCarriere: r.plan }, cat)?.skills['1'] ?? [];
  const designe = visees.reduce<CreatorDraft>((b, v) => {
    const libre = v.spec === undefined || careerSkillEntries(b, cat).some((c) => c.designee && refCouvre(v, c.designee)) ? undefined : careerSkillEntries(b, cat).find((c) => !c.designee && c.ref.id === v.id);
    return libre ? withCareerSkillSpec(b, libre, v.spec!, cat) : b;
  }, d);
  const rang = (c: ReturnType<typeof careerSkillEntries>[number]) => { const i = visees.findIndex((v) => c.designee && refCouvre(v, c.designee)); return i < 0 ? visees.length : i; };
  return { ...designe, skillAdvances: repartitionDeCarriere([...careerSkillEntries(designe, cat)].sort((a, b) => rang(a) - rang(b)), procedureDe(designe, cat).competencesDeCarriere, cat) };
}

/** Le brouillon `d` dont les sorts retenus sont ceux du niveau 1 du plan de la recrue `r` (`planDe`) que les
 *  listes de ses Talents retiennent, chacun par `withSortChoisi`, dans l'ordre du plan. LDB 10 l.711 */
function sortsDuPlan(d: CreatorDraft, r: RecrueACarriere<Livre>, cat: Catalogue): CreatorDraft {
  const vises = planDe({ career: carriereDeLaRecrue(r, cat), planDeCarriere: r.plan }, cat)?.spells?.['1'] ?? [];
  return vises.reduce<CreatorDraft>((b, { id }) => withSortChoisi(b, id, cat), { ...d, sortsChoisis: [] });
}

/** Le brouillon `d` dont chaque dotation au choix que la recrue `r` n'a pas tranchée est celle que son plan porte au niveau 1 (`planDe`), sinon la moins chère.
 *  MyEdO/game#5215 */
function dotationsDuPlan(d: CreatorDraft, r: RecrueACarriere<Livre>, cat: Catalogue): CreatorDraft {
  const portes = new Set((planDe({ career: carriereDeLaRecrue(r, cat), planDeCarriere: r.plan }, cat)?.equipement['1'] ?? []).map((o) => o.id));
  const dotations = dotationsDuBrouillon(d, cat), porteur = draftPorteur(d, cat);
  return emplacementsDeDotation(dotations, cat).filter(estEmplacementRacine).reduce<CreatorDraft>((b, e) => {
    const offertes = valeursDeLEmplacement(e, porteur, cat).map((valeur) => ({ valeur, objets: resolveTrappingChoices(dotations, { [e.adresse]: valeur }, cat)
      .flatMap(({ adresse, ref }) => ((adresse === e.adresse || adresse.startsWith(`${e.adresse}.`)) && 'id' in ref ? ref.id : [])) }));
    const prix = (objets: readonly string[]) => objets.reduce((somme, id) => somme + toBrass(prixDAchat(id, 1, cat) ?? fromBrass(0)), 0);
    const vise = (offertes.find(({ objets }) => objets.some((id) => portes.has(id))) ?? [...offertes].sort((a, b) => prix(a.objets) - prix(b.objets))[0])?.valeur;
    return vise === undefined ? b : withTrappingChoice(b, e.adresse, vise, cat);
  }, d);
}

/** L'archétype que prend la recrue `r` (`archetypesDe`) à la graine `graine` : aucun à fixer si son plan est l'un d'eux ou n'en a qu'un. MyEdO/game#5215 */
function archetypeTire(r: RecrueACarriere<Livre>, graine: number, cat: Catalogue): { plan?: Id<'planDeCarriere'> } {
  const archetypes = r.archetype === undefined ? archetypesDe(r.plan ?? carriereDeLaRecrue(r, cat), cat).map((p) => p.id) : [r.archetype];
  return archetypes.length > 1 || r.archetype !== undefined ? { plan: archetypes[hashSeed(`archetype/${graine}`) % archetypes.length] as Id<'planDeCarriere'> } : {};
}

/** Les héros placés de `s`, sauf les candidats de la carrière `carriere` encore inconnus : la même personne, sous une autre arme (`completerLOffre`). PUR. MyEdO/game#5215 */
const horsDeSonOffre = (s: EtatDeLaLevee, carriere: string): Combatant[] => {
  const offerts = new Set(s.compagnies.flatMap((c) => (c.candidats ? herosDeLaReserve(c).filter((h) => h.career === carriere && !h.gages).map((h) => h.id) : [])));
  return herosPlaces(s).filter((h) => !offerts.has(h.id));
};

/** L'engagement de la recrue `r` par la faction `faction` (absente : sans faction) sous la graine `graine`, dans la partie dont la machinerie lève les brouillons : la fiche d'une recrue de la donnée, sous son nom (`nomDeLaRecrue`) ; pour une recrue de la
 *  création, un brouillon de création de cette graine, sous un nom que nul autre des héros placés ne porte (`sousUnNomLibre`), d'un PNJ important ou non selon elle, `figurant` sans l'être (`CreatorDraft.pnj`,
 *  LDB 17 l.9), à sa carrière, à l'espèce et à l'apparence qu'elle fixe, au profil moyen de cette espèce si elle naît de son budget (`BudgetDEngagement.naissance`),  sous l'archétype qu'elle fixe ou que tire sa graine (`archetypeTire`), levé dans la partie
 *  (`MachinerieDuNoyau.leverLeBrouillon`) jusqu'à l'étape des Compétences, son espèce sinon tirée par la porte parmi
 *  celles que la faction admet et qui offrent sa carrière, puis son Talent de carrière celui que vise son plan (`talentDuPlan`), ses Compétences de carrière
 *  d'abord celles qu'il vise (`competencesDuPlan`), ses sorts au choix ceux qu'il vise sous leur quota (`sortsDuPlan`), les dotations au choix de sa carrière celles qu'il porte (`dotationsDuPlan`), levé jusqu'à sa présentation, sous le plan et le budget
 *  de la recrue, ou au niveau où elle entre, les dés de ce plan tirés aux flux de cette graine
 *  (`auxDesDuPlan`), puis ceux de sa bourse au Statut du niveau qu'elle atteint (`tirerLaBourse`) ; aucun si aucune
 *  espèce n'offre plus sa carrière, que l'ouverture a admise (`refusDuProfil`) sous des règles maison changées depuis (`Partie.recomposer`). CRB 006 l.5-17 ;
 *  MyEdO/game#5958 ; #6118 */
export function engagementDeLaRecrue(machinerie: MachineDesBrouillons, etat: EtatDeLaLevee, visee: RecrueDeCarriere<Livre>, graine: number, faction: Id<'faction'> | undefined): RemplacantEngage | undefined;
export function engagementDeLaRecrue(machinerie: MachineDesBrouillons, etat: EtatDeLaLevee, visee: RecrueDuProfil<Livre>, graine: number, faction: Id<'faction'> | undefined, figurant?: boolean): HerosEngage | undefined;
export function engagementDeLaRecrue({ leverLeBrouillon, leverLeTirage }: MachineDesBrouillons, etat: EtatDeLaLevee, visee: RecrueDuProfil<Livre>, graine: number, faction: Id<'faction'> | undefined, figurant = false): HerosEngage | undefined {
  const { catalogue: cat } = etat;
  if ('fiche' in visee) {
    const nom = nomDeLaRecrue(visee.fiche, graine, herosPlaces(etat), cat);
    return { fiche: { ...visee.fiche, ...(nom === null ? {} : { nom }) } };
  }
  const r = { ...visee, ...archetypeTire(visee, graine, cat) };
  const { apparence, ...neuf } = withFaction(newDraft(graine, cat), faction, cat);
  const vierge: CreatorDraft = { ...neuf, deLaCampagne: true, ...('budget' in r && r.budget.naissance && { charMode: 'repartition' as const }), pnj: r.important ? { important: true } : figurant ? { important: false } : {}, apparence: { ...apparence, ...r.apparence } };
  const carriere = carriereDeLaRecrue(r, cat);
  const doue = leverLeBrouillon(r.espece ? withCareer(withSpecies(vierge, r.espece, cat), carriere) : recrueDeLaCarriere(vierge, carriere), 'skills');
  if ('refus' in doue) return undefined;
  const vise = competencesDuPlan(withCareerTalent(doue, talentDuPlan(doue, r, cat) ?? doue.careerTalent), r, cat);
  const brouillon = leverLeBrouillon(dotationsDuPlan(sortsDuPlan(vise, r, cat), r, cat), 'presentation');
  if ('refus' in brouillon) return undefined;
  const engagement = auxDesDuPlan({ brouillon: sousUnNomLibre(brouillon, graine, horsDeSonOffre(etat, carriere), cat), ...('niveau' in r ? { niveau: r.niveau } : { budget: r.budget }), ...(r.plan !== undefined ? { plan: r.plan } : {}) }, `recrue/${graine}`, leverLeTirage, cat);
  const niveau = niveauDeLEngagement(engagement, cat);
  return ilManqueUnDe(engagement.brouillon, niveau, cat) ? { ...engagement, brouillon: leverLeTirage(engagement.brouillon, tirerLaBourse(niveau)) } : engagement;
}

/** La recrue `r` est-elle un franc-tireur (`francTireur`) ? MyEdO/game#5215 */
export const estFrancTireur = (r: RecrueDuProfil<Livre>, cat: Catalogue): boolean => 'fiche' in r && francTireur({ creatureId: r.fiche.ref }, cat) !== undefined;

/** Engage au siège du monde, la décision de groupe qu'est un engagement par budget, la recrue `r` du profil `p` à la
 *  compagnie `compagnie`, sous la graine que l'état du tirage de la partie `graine`, lu sans tirer (`RNGAGraine.graine`,
 *  celui que la save garde), la compagnie, le marqueur `marque` et le rang de la recrue dérivent (`hashSeed`), par sa
 *  faction, celle du groupe pour des candidats (`Compagnie.candidats`), figurante hors d'eux ; à gages, sauf parmi des candidats, un franc-tireur (`estFrancTireur`)
 *  et, sous la règle `solde-des-hommes-de-main`, tout membre d'une bande qui a son chef (`optionsDuMembre`, MyEdO/game#7875), sous le `contrat` qu'il tient déjà ; rend si le
 *  recrutement l'admet. Un refus se tait, il se lit à l'état inchangé, comme celui du pilote IA en combat. */
export function engagerLaRecrue(lire: Get, jouer: JouerPourLIA, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>, r: RecrueDuProfil<Livre>, graine: number, marque: string, contrat: Pick<OptionsDeRecrutement, 'dejaPaye'> = {}): boolean {
  const s = lire();
  const candidats = compagnieParId(s, compagnie)?.candidats;
  const employeur = candidats ? s.compagnieDuGroupe : compagnie;
  const options = candidats ? {} : estFrancTireur(r, s.catalogue) ? { aGages: true } as const : regle('solde-des-hommes-de-main', s.catalogue) ? optionsDuMembre(s, compagnie) : {};
  const engagement = s.leverUneRecrue(() => engagementDeLaRecrue(s, lire(), r, hashSeed(`recrue/${graine}/${compagnie}/${marque}/${p.recrues.indexOf(r)}`), compagnieParId(s, employeur)?.faction, !candidats), compagnie);
  return engagement !== undefined && jouer(WORLD_STEP_OWNER, (actions) => actions.recruterLeHeros(engagement, compagnie, options.aGages ? { ...options, ...contrat } : options)) === null;
}

/** Engage à la compagnie `compagnie`, à sa pose, les recrues `recrues` de son profil `p` qui lui manquent
 *  (`recruesManquantes`), par défaut toutes hors les francs-tireurs, ou les premières que dit `ProfilDeCompagnie.depart`, alors payées de sa bourse, dans leur ordre, chacune par `engagerLaRecrue` sous le
 *  marqueur `pose` (`poserLesCompagniesDeDepart`, `offrirDesRecrues`), tant que son lieu a des hommes à lui donner (`hommesAMobiliser`, `mobiliser`), puis
 *  sa troupe en nombre (`mobiliserLaTroupe`) ; une recrue que sa Conscience professionnelle fait partir aussitôt est
 *  remplacée, sans être un homme du lieu. MyEdO/game#5906 ; MyEdO/game#5215 ;
 *  MyEdO/game#7672 ; AA 74 l.201 */
export function engagerLEffectifDeDepart(get: Get, set: Set, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>, recrues = p.recrues.filter((r) => !estFrancTireur(r, get().catalogue)).slice(0, p.depart)): void {
  const graine = graineDuTirage();
  const jouer: JouerPourLIA = (acteurId, geste) => jouerPourLIA(get, acteurId, geste);
  const vivants = () => vivantsDe(get(), compagnie);
  const manquantes = () => recruesManquantes({ recrues }, vivants(), get().catalogue);
  const engager = (r: RecrueDuProfil<Livre>, marque: string): boolean => {
    if (hommesAMobiliser(get(), compagnieParId(get(), compagnie)!) === 0) return false;
    const avant = vivants().length;
    const admise = engagerLaRecrue(get, jouer, compagnie, p, r, graine, marque, p.depart === undefined ? { dejaPaye: true } : {});
    if (vivants().length > avant) mobiliser(get, set, compagnie);
    return admise;
  };
  for (const r of manquantes()) engager(r, 'pose');
  for (let n = 1; manquantes().some((r) => engager(r, `pose/${n}`)); n++);
  if (p.troupe !== undefined) mobiliserLaTroupe(get, set, compagnie, p.troupe);
}

/** Engage un renfort à la compagnie `compagnie` sous le profil `p`, à son tour daté `tour`, si elle en lève un
 *  (`leveUneRecrue`) : la première recrue manquante (`recruesDeRenfort`), hors les francs-tireurs sous l'effectif de `p`, un franc-tireur
 *  à cet effectif ou dès son `depart`, francs-tireurs non comptés, que le recrutement admet (`engagerLaRecrue`, sous
 *  le marqueur du tour) ; faux : personne ne s'engage. */
function engagerUnRenfort(lire: Get, jouer: JouerPourLIA, compagnie: IdDeCompagnie, p: ProfilDeCompagnie<Livre>, tour: number): boolean {
  if (!leveUneRecrue(lire(), compagnie)) return false;
  const vivants = vivantsDe(lire(), compagnie), cat = lire().catalogue;
  const complete = effectifComplet(p, vivants, cat), francs = effectifComplet({ effectif: p.depart ?? p.effectif }, vivants, cat);
  return recruesDeRenfort(lire(), compagnie, p, vivants, cat).some((r) => (estFrancTireur(r, cat) ? francs : !complete) && engagerLaRecrue(lire, jouer, compagnie, p, r, graineDuTirage(), `${tour}`));
}

/** La récompense `recompense` de la compagnie `compagnie` (l'op `px` de son terme de barème, multiplié par `ReglageDuTour.progression`), un fait du monde joué sur
 *  ses membres, le premier pour référent : celle d'une période de son profil, ou d'une victoire (`ReglageDuTour.victoire`). LDB 51 l.232-249 ; CRB 076 l.127-138 */
export function recompenserLaCompagnie(get: Get, set: Set, compagnie: IdDeCompagnie, recompense: TermeDeBareme): void {
  const membres = effectifDeLaCompagnie(get(), compagnie).map((h) => h.id);
  const facteur = get().reglageDuTour?.progression;
  const { lignes } = jouerLesOpsDuMonde(get, set, [{ op: 'px', amount: facteur === undefined ? recompense : { times: { of: recompense, facteur } } }], {
    label: compagnieParId(get(), compagnie)?.label,
    referent: () => (membres.length ? membreParId(get(), membres[0]) : undefined), heros: () => membres,
  });
  get().ecrireAuJournal(lignes);
}

/** Les tours dus des compagnies pilotées : pour chacune, un tour par période échue depuis `dernierTour`, qui avance d'une
 *  période AVANT le tour qu'il date (un verbe du tour qui fait passer le temps ne rejoue pas la même période) : la récompense
 *  de la période, les renforts de son profil (`ProfilDeCompagnie.renforts`, `engagerUnRenfort`), chacun un homme de son lieu
 *  (`mobiliser`), puis le plan suivi par chaque membre vivant, à son siège, par les seuls verbes du joueur, ou, le tour passé au camp (`passeLeTourAuCamp`), le soin qu'il y reçoit (`soinAuCamp`, MyEdO/game#5215) ; chaque
 *  recrue que le tour engage loge au lieu de sa compagnie (`logerLaCompagnieASonLieu`). Le tour ne
 *  se joue que s'il est jouable (`tourJouable`), relu avant chaque tour : sinon ce tour et les suivants, de toutes les
 *  compagnies, attendent l'entretien suivant, leur date gardée. Sous un tour de campagne, chacun se joue aux dés de sa compagnie et de sa date (`graineDerivee`), que rien
 *  d'autre ne décale (MyEdO/game#7989), et cède ensuite.
 *  MyEdO/game#5982 */
export function* toursDesCompagnies(get: Get, set: Set): Generator<void, void> {
  for (const { id } of get().compagnies) {
    for (;;) {
      const s = get();
      const pilotage = compagnieParId(s, id)?.pilotage;
      if (!pilotage) break;
      const profil = s.profilsDeCompagnie[pilotage.profil];
      if (s.gameTime - pilotage.dernierTour < profil.periode) break;
      if (!tourJouable(s)) return;
      const dernierTour = pilotage.dernierTour + profil.periode;
      const jouerLeTour = (): void => {
        set((etat) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (c) => ({ ...c, pilotage: { ...pilotage, dernierTour } })) }));
        recompenserLaCompagnie(get, set, id, profil.recompense);
        const membres = () => effectifDeLaCompagnie(get(), id).map((h) => h.id);
        const jouer: JouerPourLIA = (acteurId, geste) => jouerPourLIA(get, acteurId, geste);
        const avant = new Set(membres());
        for (let n = 0; n < (profil.renforts ?? 1); n++) {
          const nombre = membres().length;
          if (!engagerUnRenfort(get, jouer, id, profil, dernierTour)) break;
          if (membres().length > nombre) mobiliser(get, set, id);
        }
        const auCamp = passeLeTourAuCamp(get(), garanti(compagnieParId(get(), id), id, 'compagnie pilotée'));
        for (const h of vivantsDe(get(), id)) {
          const soin = auCamp ? soinAuCamp(get(), id, h) : undefined;
          if (soin) jouerFlowEntier(runFlow(get, set, soin.flow, dataLabel(soin.label), { heroId: h.id, activite: soin.id }));
          else jouer(h.id, (actions) => (h.xp ? actions.suivreLePlanDuHeros(h.id) : acheterLesObjetsDuPlan(get, set, h.id)));
        }
        const recrues = membres().filter((m) => !avant.has(m));
        logerLaCompagnieASonLieu(get, set, id, recrues);
      };
      if (s.tourDeCampagne) auxDesDe(graineDerivee(s.tourDeCampagne.graine, 'tour-de-compagnie', id, dernierTour), jouerLeTour);
      else jouerLeTour();
      yield;
    }
  }
}
