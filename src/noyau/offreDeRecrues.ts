/**
 * LES RECRUES QU'UN LIEU OFFRE AU GROUPE (MyEdO/game#5215) : une liste où chacune s'offre une fois, ou une bande libre (`ProfilDeCompagnie.places`), dont
 * chaque métier s'offre tant qu'il lui reste une place, sous chacun de ses archétypes, la même personne à chaque arme.
 */
import { catalogueDu } from '../engine/catalogueDu';
import { detachMutation } from '../engine/corruption';
import { mutationsDuPlan } from '../engine/gages';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { attacherLaMutation, rapprocherDesMutations } from '../engine/items/usure';
import { mutationById } from '../data/schemas/catalogue/mutations';
import { garanti } from '../lib/garanti';
import type { Livre } from '../data/schemas/catalogue/composition';
import { archetypesDe, idDuMetier, planTitre } from '../data/schemas/catalogue/libelles';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { Combatant } from '../engine/types';
import { graineDuTirage, seedBattleRng } from './battleRng';
import { metierDeLaRecrue, recruesDeRenfort, recruesManquantes, vivantsDe } from './besoinsDeCompagnie';
import { changerLaCompagnie, compagnieParId, herosPlaces, nommesPlaces, placeDuHeros, positionDuGroupe, sujetsDuTransfert } from './compagnies';
import { mutationFranchitLesLimites } from './corruptionFlow';
import { candidatsOfferts, type HerosEngage } from './creation/engagement';
import type { IdDeProfil, IdDeHerosPlace, IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import type { Get, Set as Poser } from './flowTypes';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { ecrireActeur } from './monde/combatants';
import { decidingSeat } from './netOwnership';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { engagerLEffectifDeDepart, engagerLaRecrue } from './piloteDesCompagnies';
import { refusDeLaRecrue, type PlacesDuProfil, type ProfilDeCompagnie, type RecrueDuProfil } from './profilsDeCompagnie';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { jouerPourLIA } from './piloteDeCascade';
import {
  changerDeCompagnie,
  compositionRefusee,
  creerLaCompagnie,
  laisserPartirLeHeros,
  refusComposition,
  refusDeComposerLeHeros,
  renvoyerLeHeros,
} from './compositionDuGroupe';
import type { OptionsDeRecrutement } from './compositionDuGroupe';
import type { GestesDe } from './classesDesActions';
import { idArg } from './sieges';

type EtatDesPlacesPrises = Pick<Jeu, 'party' | 'compagnies' | 'compagnieDuGroupe' | 'detenus'> & Partial<CatalogueDeLaPartie>;
type Profil = ProfilDeCompagnie<Livre>;

/** Les places `de` se comptent-elles au métier `metier` sous le plan `plan`, ou sous celui dont il est l'archétype. MyEdO/game#5215 */
const nomme = (de: readonly string[], metier: string | undefined, plan: string | undefined, cat: Catalogue): boolean =>
  [metier, plan, plan && entreeDe('plansDeCarriere', plan, cat)?.archetypeDe?.id].some((id) => id !== undefined && de.includes(id));
const estDe = (h: Combatant, de: readonly string[], cat: Catalogue): boolean => nomme(de, idDuMetier(h, cat), h.planDeCarriere, cat);

/** Qui prend une place dans la bande du groupe de `s` : ses vivants, et la détenue titrée dont elle garde la place (`planTitre`). */
const quiPrendPlace = (s: EtatDesPlacesPrises, cat: Catalogue): Combatant[] =>
  [...vivantsDe(s, s.compagnieDuGroupe), ...s.detenus.flatMap((d) => (d.compagnie === s.compagnieDuGroupe && !d.heros.dead && planTitre(d.heros, cat) ? d.heros : []))];

/** Les places `p` dans la bande `bande` : `prises`, sur `max`. */
const compteDesPlaces = (p: PlacesDuProfil, bande: readonly Combatant[], cat: Catalogue): { prises: number; max: number } => ({
  prises: bande.filter((h) => estDe(h, p.de, cat)).length,
  max: Math.min(p.max ?? Infinity, p.parHomme ? p.parHomme.nombre * bande.filter((h) => estDe(h, p.parHomme!.pour, cat)).length : Infinity),
});

/** Le métier de la recrue `h` (`idDuMetier`) que le profil `profil` offre au groupe de `s` : combien il en a pris, sur combien de places, celles qui se ferment d'abord, `null` sans
 *  limite, et les PX que ses recrues ont dépensés avant de s'engager. PUR. MyEdO/game#5215 */
export function metierOffert(s: EtatDesPlacesPrises & Pick<Jeu, 'profilsDeCompagnie'>, profil: IdDeProfil, h: Combatant): { prises: number; max: number | null; px: number } {
  const cat = catalogueDu(s), bande = quiPrendPlace(s, cat), p: Profil = s.profilsDeCompagnie[profil];
  const [ferme = { prises: bande.filter((x) => idDuMetier(x, cat) === idDuMetier(h, cat)).length, max: null }] = (p.places ?? []).filter((x) => estDe(h, x.de, cat))
    .map((x) => compteDesPlaces(x, bande, cat)).sort((a, b) => (a.max - a.prises) - (b.max - b.prises));
  const recrue = p.recrues.find((r) => !r.chef && metierDeLaRecrue(r, cat) === idDuMetier(h, cat));
  return { ...ferme, px: recrue && 'budget' in recrue ? recrue.budget.px : 0 };
}

/** Chaque métier du profil `p` que la bande libre du groupe de `s` peut prendre, hors son chef : une recrue, et ses archétypes (`undefined` sans plan)
 *  auxquels il reste une place. */
function recruesOuvertes(s: EtatDesPlacesPrises, p: Profil, cat: Catalogue): { metier: string; recrue: RecrueDuProfil<Livre>; archetypes: (string | undefined)[] }[] {
  const bande = quiPrendPlace(s, cat), faction = compagnieParId(s, s.compagnieDuGroupe)?.faction;
  const closes = (p.places ?? []).filter((x) => { const { prises, max } = compteDesPlaces(x, bande, cat); return prises >= max; });
  const parMetier = new Map(p.recrues.filter((r) => !r.chef).reverse().map((r) => [metierDeLaRecrue(r, cat), r]));
  return [...parMetier].reverse().filter(([, r]) => refusDeLaRecrue(r, cat, faction) === null).map(([metier, recrue]) => {
    const plans = 'fiche' in recrue ? [] : archetypesDe(recrue.plan ?? recrue.carriere, cat).map((x) => x.id);
    return { metier, recrue, archetypes: (plans.length ? plans : [undefined]).filter((x) => !closes.some(({ de }) => nomme(de, metier, x, cat))) };
  });
}

/** Les recrues du profil `p` offertes au groupe de `s` : d'une bande libre, chaque métier ouvert (`recruesOuvertes`) ; sinon celles que n'apparie aucun de ses vivants à gages
 *  (`recruesDeRenfort`), son chef hors du compte, que sa faction engage (`refusDeLaRecrue`) et qui ne sont pas un personnage
 *  nommé déjà placé, vivant ou mort (`nommesPlaces`), ou tenu ailleurs (`Jeu.personnagesTenus`) ; ou le refus : elle n'en engage aucune, ou les a
 *  toutes. MyEdO/game#5215 */
function recruesPourLeGroupe(s: EtatDesPlacesPrises & Pick<Jeu, 'personnagesTenus'>, p: Profil): { offertes: RecrueDuProfil<Livre>[] } | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const admise = (r: RecrueDuProfil<Livre>) => refusDeLaRecrue(r, cat, compagnieParId(s, s.compagnieDuGroupe)?.faction) === null;
  if (!p.recrues.some(admise)) return { refus: { motif: 'recruesNonAdmises' } };
  const pris = new Set<string>([...nommesPlaces(herosPlaces(s), cat), ...s.personnagesTenus]);
  const prise = (r: RecrueDuProfil<Livre>) => 'fiche' in r && pris.has(r.fiche.ref);
  const offertes = p.places ? recruesOuvertes(s, p, cat).flatMap((o) => (o.archetypes.length ? o.recrue : []))
    : recruesDeRenfort(s, s.compagnieDuGroupe, p, vivantsDe(s, s.compagnieDuGroupe).filter((h) => h.gages), cat).filter((r) => admise(r) && !prise(r));
  return offertes.length ? { offertes } : { refus: { motif: 'recruesDejaEngagees' } };
}
type EtatDeLOffre = Pick<Jeu, 'battle' | 'party' | 'detenus' | 'compagnies' | 'compagnieDuGroupe' | 'profilsDeCompagnie' | 'personnagesTenus'> & Partial<CatalogueDeLaPartie>;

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
export function offrirDesRecrues(get: Get, set: Poser, profil: IdDeProfil, label: string): void {
  const offre = offreDeRecrues(get(), profil);
  if ('refus' in offre) return;
  creerLaCompagnie(get, set, label, undefined, { sansRichesseDeDepart: true });
  const { compagnies } = get();
  const { id } = compagnies[compagnies.length - 1];
  const p = get().profilsDeCompagnie[profil];
  changerLaCompagnie(set, id, (c) => ({ ...c, candidats: true, ...(p.places && { offre: profil }) }));
  if (p.places) completerLOffre(get, set);
  else engagerLEffectifDeDepart(get, set, id, p, offre.offertes);
}

/** Complète l'offre d'une bande libre au lieu du groupe (`Compagnie.offre`) : de chaque métier, un inconnu sous chaque archétype qui a une place
 *  (`recruesOuvertes`), la même personne sous l'arme de chacun, aux mêmes dés (`seedBattleRng`) ; quand l'un s'est engagé, le suivant se présente, et d'un métier complet tous s'en
 *  vont, ceux qui ont déjà servi (`OptionsDeRecrutement.aServi`) compris. MyEdO/game#5215 */
function completerLOffre(get: Get, set: Poser): void {
  const lieu = positionDuGroupe(get())?.lieu;
  const c = get().compagnies.find((x) => x.offre !== undefined && lieu !== undefined && x.position?.lieu === lieu);
  if (!c) return;
  const cat = catalogueDu(get()), p = get().profilsDeCompagnie[c.offre!];
  for (const { metier, recrue, archetypes } of recruesOuvertes(get(), p, cat)) {
    const presents = vivantsDe(get(), c.id).filter((h) => idDuMetier(h, cat) === metier), inconnus = presents.filter((h) => !h.gages);
    if (archetypes.length && inconnus.length === archetypes.length && inconnus.every((h) => archetypes.includes(h.planDeCarriere) || archetypes[0] === undefined)) continue;
    for (const h of archetypes.length ? inconnus : presents) laisserPartirLeHeros(get, set, h.id);
    const graine = graineDuTirage(), marque = `offre/${metier}/${get().prochainId}`;
    for (const x of archetypes) {
      seedBattleRng(graine);
      engagerLaRecrue(get, (acteurId, geste) => jouerPourLIA(get, acteurId, geste), c.id, p, x === undefined ? recrue : { ...recrue, archetype: x as Id<'planDeCarriere'> }, graine, marque);
    }
  }
}

/** Un homme prêté au groupe avant sa campagne : la recrue de son profil, l'engagement qui l'a levé et ce qu'il y a appris (`acquisDe`), `null` s'il est mort. MyEdO/game#5215 */
export interface HommePrete { recrue: RecrueDuProfil<Livre>; engagement: HerosEngage | null; acquis: AcquisDuPrete | null }

/** Ce que `h` a appris, ses Points d'Expérience et ce qu'il en a fait, reposé. LDB 07 l.118 ; CRB 045 l.25 */
export const acquisDe = ({ career, careerLevel, careerHistory, casesDeCarriere, characteristics, charAdvances, skills, talents, spells, movement, wounds, xp, xpGagnes }: Combatant) =>
  structuredClone({ career, careerLevel, careerHistory, casesDeCarriere, characteristics, charAdvances, skills, talents, spells, movement, wounds: { ...wounds, current: wounds.max }, xp, xpGagnes });
type AcquisDuPrete = ReturnType<typeof acquisDe>;

/** Parmi les candidats présentés au groupe à son lieu (`offrirDesRecrues`), rend à chacun des `pretes` la place de la recrue de son profil : le
 *  vivant s'y présente, dans une liste close à la place de l'inconnu, sans prime à payer (`OptionsDeRecrutement.aServi`), avec ce qu'il a appris, le mort n'y laisse personne ; rien sans candidats. MyEdO/game#5215 */
export function rappelerLesPretes(get: Get, set: Poser, pretes: readonly HommePrete[]): void {
  const lieu = positionDuGroupe(get())?.lieu;
  const candidats = get().compagnies.find((c) => c.candidats && lieu !== undefined && c.position?.lieu === lieu);
  if (!candidats) return;
  for (const { recrue, engagement, acquis } of pretes) {
    const inconnu = candidats.offre === undefined && vivantsDe(get(), candidats.id).find((h) => !h.gages && !recruesManquantes({ recrues: [recrue] }, [h], get().catalogue).length);
    if (inconnu) laisserPartirLeHeros(get, set, inconnu.id);
    if (!engagement) continue;
    const presents = new Set(vivantsDe(get(), candidats.id).map((h) => h.id));
    jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => actions.recruterLeHeros(engagement, candidats.id, { aServi: true }));
    const revenu = vivantsDe(get(), candidats.id).find((h) => !presents.has(h.id));
    if (!revenu) continue;
    set((s) => ecrireActeur(s, [revenu.id], (h) => {
      const aguerri = { ...structuredClone(h), ...structuredClone(acquis) };
      recomputeLoadout(aguerri, get().catalogue);
      return aguerri;
    }));
  }
}

/** Le refus de donner à la recrue `herosId` la mutation `id`, ou de la lui reprendre si elle la porte : la composition est close, elle n'est pas offerte au groupe, son plan ne
 *  la propose pas, elle n'en porterait plus aucune, ou une de plus franchirait ses Limites ; `null` sinon. PUR. LDB 19 l.87 ; MyEdO/game#5215 */
export function refusDeLaMutation(s: Parameters<typeof candidatsOfferts>[0] & Parameters<typeof refusDeComposerLeHeros>[0] & Parameters<typeof decidingSeat>[0], herosId: string, id: string): RaisonDuRefus | null {
  const cat = catalogueDu(s), h = placeDuHeros(s, herosId)?.heros;
  const refus = refusDeComposerLeHeros(s, herosId, decidingSeat(s));
  if (refus) return refus;
  const offertes = h && !h.gages && candidatsOfferts(s).some((c) => c.id === herosId) ? mutationsDuPlan(h, cat) : [];
  const vise = offertes.find((m) => m.id === id);
  if (!h || !vise) return { motif: 'mutationHorsDuPlan' };
  if (vise.portee) return offertes.filter((m) => m.portee).length > 1 ? null : { motif: 'mutationNecessaire' };
  return mutationFranchitLesLimites(h, garanti(mutationById(id, cat), id, 'mutation du plan'), cat) ? { motif: 'limitesDeMutation' } : null;
}

/** Donne à la recrue `herosId` la mutation `id`, ou la lui reprend, sous `refusDeLaMutation`. MyEdO/game#5215 */
function changerLaMutation(get: Get, set: Poser, herosId: string, id: string): void {
  if (compositionRefusee(get, set, refusDeLaMutation(get(), herosId, id))) return;
  const { catalogue: cat } = get();
  set((s) => ecrireActeur(s, [herosId], (avant) => {
    const h = structuredClone(avant), portee = h.mutations?.find((m) => m.id === id);
    if (portee) rapprocherDesMutations(h, () => detachMutation(h, portee, cat), null, cat);
    else attacherLaMutation(h, garanti(mutationById(id, cat), id, 'mutation du plan'), [], null, cat);
    return h;
  }));
}

/** Les actions que `creerActionsDeLOffre` joue. */
export interface ActionsDeLOffre {
  /** Renvoie un héros du groupe ou de la réserve d'une compagnie (propriétaire seul). */
  renvoyerLeHeros: (herosPlaceId: IdDeHerosPlace) => void;
  /** Donne à la recrue offerte au groupe une mutation que propose son plan, ou la lui reprend (`refusDeLaMutation`). MyEdO/game#5215 */
  changerLaMutation: (herosPlaceId: IdDeHerosPlace, mutation: Id<'mutation'>) => void;
  changerDeCompagnie: (herosPlaceId: IdDeHerosPlace, compagnie: IdDeCompagnie, options?: OptionsDeRecrutement) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  renvoyerLeHeros: { classe: 'invité', qui: 'toujours', sujets: [0] },
  changerLaMutation: { classe: 'invité', qui: 'toujours' },
  changerDeCompagnie: {
    classe: 'monde',
    sujets: (s, [membre, vers, opts]) => sujetsDuTransfert(s, idArg(membre), idArg(vers), (opts ?? {}) as { aGages?: true }),
  },
} as const satisfies GestesDe<ActionsDeLOffre>;

/** Les gestes qui font ou défont une place dans la bande du groupe, l'offre complétée derrière eux. MyEdO/game#5215 */
export function creerActionsDeLOffre(get: Get, set: Poser) {
  return {
    changerLaMutation: (herosPlaceId, mutation) => changerLaMutation(get, set, herosPlaceId, mutation),
    changerDeCompagnie: (herosPlaceId, compagnie, options) => { changerDeCompagnie(get, set, herosPlaceId, compagnie, options); completerLOffre(get, set); },
    renvoyerLeHeros: (heroId) => { renvoyerLeHeros(get, set, heroId); completerLOffre(get, set); },
  } satisfies FabriqueDuNoyau;
}
