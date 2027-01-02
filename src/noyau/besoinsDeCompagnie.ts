/**
 * LES BESOINS D'UNE COMPAGNIE DE L'IA (MyEdO/game#7781) : les recrues de son profil qui lui manquent, si elle les lève chez
 * elle (`leveUneRecrue`) ou les cherche hors de ses rangs (`recruesCherchees`), et ce qu'elle répond à qui veut partir avec
 * elle (`refusDeLaCompagnie`). Lu par son pilote, son tour, ses affiches et l'écran du lieu.
 */
import { nomDe } from '../engine/nom';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { travelActivitySpec, type ActivityDef } from '../engine/equipageDEtape';
import { catalogueDu } from '../engine/catalogueDu';
import { ennemies, memeVille, relationsDe } from '../engine/factions';
import { francTireur } from '../engine/gages';
import { possesses, testValue } from '../engine/skills';
import type { PorteurDeFiche } from '../engine/statblock';
import type { Combatant } from '../engine/types';
import { carriereSousLEdition } from '../data/schemas/catalogue/carrieresAleatoires';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Livre } from '../data/schemas/catalogue/composition';
import { idDuMetier, planTitre } from '../data/schemas/catalogue/libelles';
import { premierNiveau } from '../data/schemas/catalogue/porteurs';
import { dataLabel } from '../data/schemas/dataLabel';
import { refCouvre } from '../data/schemas/grammaire/ref';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { campDe } from './camps';
import { compagnieParId, effectifDeLaCompagnie, estUnLieuDeSaFaction, membresDebout, videeParLaMort } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import { hommesAMobiliser } from './garde';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { ProfilDeCompagnie, RecrueDeCarriere, RecrueDuProfil } from './profilsDeCompagnie';
import { villeDuLieu } from './worldMap';

/** Ce qu'une compagnie cherche : qui tiendrait une Activité de sa route, ou un homme de métier pour ses rangs. */
export type PosteARecruter = { activite: ActivityDef['id'] } | { carriere: string };

/** Un besoin : son poste, et la valeur au-dessous de laquelle nul ne le tient au gré de la compagnie. */
export interface Besoin { poste: PosteARecruter; valeur?: number }

type EtatDesBesoins = Parameters<typeof hommesAMobiliser>[0] & Pick<Jeu, 'detenus' | 'affiches' | 'ententes' | 'reputations' | 'accords' | 'profilsDeCompagnie' | 'tourDeCampagne' | 'reglageDuTour'> & Partial<CatalogueDeLaPartie>;

/** La clé du poste `p`, unique parmi les postes à recruter. */
export const cleDuPosteARecruter = (p: PosteARecruter): string => ('activite' in p ? p.activite : `rangs/${p.carriere}`);

/** La carrière que joue la recrue `r` sous l'édition de `cat` (`carriereSousLEdition`), que l'ouverture a admise
 *  (`refusDuProfil`). #1816 */
export const carriereDeLaRecrue = (r: Pick<RecrueDeCarriere<Livre>, 'carriere'>, cat: Catalogue): string => carriereSousLEdition(r.carriere, cat) ?? r.carriere;

/** Le métier de la recrue `r` sous l'édition de `cat` (`idDuMetier`). */
export const metierDeLaRecrue = (r: RecrueDuProfil<Livre>, cat: Catalogue): string =>
  ('fiche' in r ? r.fiche.ref : garanti(idDuMetier({ career: carriereDeLaRecrue(r, cat), planDeCarriere: r.plan }, cat), r.carriere, 'métier de la recrue'));

/** Les ids des gabarits de créature de la fiche `f`, dans leur ordre. */
const gabaritsDe = (f: Pick<PorteurDeFiche, 'gabarits'> | undefined): string => (f?.gabarits ?? []).map((g) => g.id).join(' ');

/** Ce qui apparie un membre à la recrue `r` : le métier d'une recrue de la création (`metierDeLaRecrue`), la créature
 *  d'une recrue de la donnée (`Combatant.creatureId`) et les gabarits de sa fiche, dans leur ordre. MyEdO/game#5958 ; CRB 113 ; MyEdO/game#7495 */
const appariement = (r: RecrueDuProfil<Livre>, cat: Catalogue): ((h: Combatant) => boolean) =>
  'fiche' in r ? (h) => h.creatureId === r.fiche.ref && gabaritsDe(h.porteurDeFiche) === gabaritsDe(r.fiche) : (h) => idDuMetier(h, cat) === metierDeLaRecrue(r, cat);

/** Les recrues du profil `p` qu'aucun des membres vivants `vivants` ne couvre, dans leur ordre, chacun couvrant une recrue qui
 *  l'apparie (`appariement`), d'abord une dont le nom est pris (`nomDeLaRecrue`), et les membres `enPlus` qui n'en couvrent aucune. */
function rangsDuProfil(p: Pick<ProfilDeCompagnie<Livre>, 'recrues'>, vivants: readonly Combatant[], cat: Catalogue): { vides: RecrueDuProfil<Livre>[]; enPlus: Combatant[] } {
  const enPlus = [...vivants];
  const portes = new Set<string>(vivants.map((h) => nomDe(h)));
  const nomPris = (r: RecrueDuProfil<Livre>): boolean => 'fiche' in r && r.fiche.nom !== undefined && portes.has(r.fiche.nom);
  const rangs = [...p.recrues.keys()];
  const couverts = new Set([...rangs.filter((k) => nomPris(p.recrues[k]!)), ...rangs.filter((k) => !nomPris(p.recrues[k]!))].filter((k) => {
    const i = enPlus.findIndex(appariement(p.recrues[k]!, cat));
    if (i >= 0) enPlus.splice(i, 1);
    return i >= 0;
  }));
  return { vides: p.recrues.filter((_, k) => !couverts.has(k)), enPlus };
}

/** Les recrues de la liste du profil `p` qu'aucun des vivants `vivants` ne couvre (`rangsDuProfil`). MyEdO/game#5958 ; MyEdO/game#5215 */
export const recruesManquantes = (p: Pick<ProfilDeCompagnie<Livre>, 'recrues'>, vivants: readonly Combatant[], cat: Catalogue): RecrueDuProfil<Livre>[] =>
  rangsDuProfil(p, vivants, cat).vides;

/** Celles (`recruesManquantes`) qui rejoignent en renfort la compagnie `compagnie` de vivants `vivants` : ni qui l'a menée dès le départ
 *  (`RecrueDuProfil.chef`), ni la place qu'y garde une détenue titrée (`planTitre`). MyEdO/game#5215 */
export function recruesDeRenfort(s: Pick<Jeu, 'detenus'>, compagnie: IdDeCompagnie, p: Pick<ProfilDeCompagnie<Livre>, 'recrues'>, vivants: readonly Combatant[], cat: Catalogue): RecrueDuProfil<Livre>[] {
  const detenues = s.detenus.flatMap((d) => (d.compagnie === compagnie && !d.heros.dead && planTitre(d.heros, cat) ? d.heros : []));
  return recruesManquantes(p, [...vivants, ...detenues], cat).filter((r) => !r.chef);
}

/** Les vivants `vivants`, francs-tireurs non comptés (`francTireur`), atteignent-ils l'effectif du profil `p` ? MyEdO/game#5215 */
export const effectifComplet = (p: Pick<ProfilDeCompagnie<Livre>, 'effectif'>, vivants: readonly Combatant[], cat: Catalogue): boolean =>
  vivants.filter((h) => !francTireur(h, cat)).length >= p.effectif;

/** Les membres vivants de la compagnie `compagnie` sur `s`. */
export const vivantsDe = (s: Pick<Jeu, 'party' | 'compagnies' | 'compagnieDuGroupe'>, compagnie: IdDeCompagnie): Combatant[] => effectifDeLaCompagnie(s, compagnie).filter((h) => !h.dead);

/** La compagnie `compagnie` lève-t-elle une recrue sur `s` : pas si la mort l'a vidée (`videeParLaMort`) ; une compagnie
 *  d'une faction posée sur la carte (à un lieu, ou en marche par un trajet du tour) seulement à un lieu de sa faction
 *  (`estUnLieuDeSaFaction`), ou d'où qu'elle soit sortie de son camp (`campDe`), qui a un homme à lui donner (`hommesAMobiliser`) ; toute autre, toujours. MyEdO/game#5959 ;
 *  MyEdO/game#7672 ; MyEdO/game#7875 */
export function leveUneRecrue(s: EtatDesBesoins, compagnie: IdDeCompagnie): boolean {
  if (videeParLaMort(s, compagnie)) return false;
  const c = garanti(compagnieParId(s, compagnie), compagnie, 'compagnie qui lève');
  if (c.faction === undefined || c.franche) return true;
  if (!c.position) return !s.tourDeCampagne?.trajets[compagnie];
  return (campDe(s, c) !== undefined || estUnLieuDeSaFaction(s, c, c.position.lieu)) && hommesAMobiliser(s, c) > 0;
}

/** Les métiers que la compagnie `compagnie` cherche hors de ses rangs à son lieu, dans l'ordre de son profil : les recrues de
 *  la création qui lui manquent (`recruesDeRenfort`) quand elle ne lève personne ici (`leveUneRecrue`), hors d'un PNJ
 *  important, d'un métier titré (`metierDeLaRecrue`), d'une garde et d'une équipe, dont les hommes viennent de leur poste. Valeur maison. PUR. MyEdO/game#7781 */
export function recruesCherchees(s: EtatDesBesoins, compagnie: IdDeCompagnie): Besoin[] {
  const c = compagnieParId(s, compagnie);
  if (!c?.pilotage || !c.position || c.garde || c.pilotage.equipe || videeParLaMort(s, compagnie) || leveUneRecrue(s, compagnie)) return [];
  const cat = catalogueDu(s);
  const profil = garanti(s.profilsDeCompagnie[c.pilotage.profil], c.pilotage.profil, 'profil de la compagnie');
  const vivants = vivantsDe(s, compagnie);
  if (effectifComplet(profil, vivants, cat)) return [];
  const metiers = recruesDeRenfort(s, compagnie, profil, vivants, cat).flatMap((r) => ('fiche' in r || r.important || metierDeLaRecrue(r, cat) !== carriereDeLaRecrue(r, cat) ? [] : [carriereDeLaRecrue(r, cat)]));
  return [...new Set(metiers)].map((carriere) => ({ poste: { carriere } }));
}

/** La valeur à laquelle le héros `h` tient le besoin `b`, `null` s'il n'y répond pas : au poste d'une route, celle de son Test
 *  (`travelActivitySpec`), au moins celle que veut la compagnie ; dans ses rangs, celle de la Compétence de gain du métier,
 *  s'il en est ou s'il y a une Augmentation. Valeur maison. PUR. LDB 07 l.82 ; MyEdO/game#5602 ; MyEdO/game#7781 */
export function valeurAuPoste(h: Combatant, { poste, valeur = 0 }: Besoin, cat: Catalogue): number | null {
  if ('activite' in poste) {
    const spec = travelActivitySpec(h, garanti(entreeDe('activities', poste.activite, cat), poste.activite, 'Activité du poste'), {}, cat);
    return spec !== null && !spec.refus && spec.value >= valeur ? spec.value : null;
  }
  const gain = premierNiveau(poste.carriere, cat)?.gain;
  if (!gain) return h.career === poste.carriere ? 0 : null;
  const formee = h.skills.find((k) => k.advances > 0 && refCouvre(gain, k));
  if (h.career !== poste.carriere && !formee) return null;
  return possesses(h, formee ?? gain, cat) ? testValue(h, { skill: formee ?? gain }, undefined, cat) : 0;
}

/** La faction de la compagnie `c` recrute-t-elle en secret, et le héros `h` lit-il ses Signes (`factions.signes`) ? Une faction
 *  sans Signes recrute au grand jour. Se lit sans Test. PUR. LDB 09 l.496-514 */
export function litSesSignes(s: Partial<CatalogueDeLaPartie>, faction: string | undefined, h: Combatant): boolean {
  const cat = catalogueDu(s);
  const signes = entreeDe('factions', faction, cat)?.signes;
  return signes === undefined || possesses(h, signes, cat);
}

/** Les postes que le profil de la compagnie `compagnie` juge indispensables à sa marche (`ordres.postes`) et que nul de ses
 *  membres debout ne tient à la valeur voulue. PUR. MyEdO/game#5602 ; MyEdO/game#7781 */
export function postesSansTitulaire(s: EtatDesBesoins, compagnie: IdDeCompagnie): (Besoin & { poste: { activite: ActivityDef['id'] } })[] {
  const profil = compagnieParId(s, compagnie)?.pilotage?.profil;
  const cat = catalogueDu(s);
  const debout = membresDebout(s, compagnie);
  return ((profil !== undefined && s.profilsDeCompagnie[profil]?.ordres?.postes) || [])
    .map(({ poste, valeur }) => ({ poste: { activite: poste }, valeur }))
    .filter((b) => !debout.some((h) => valeurAuPoste(h, b, cat) !== null));
}

/** Les hommes de métier que la compagnie de l'IA `compagnie` prend en plus de ses rangs quand il s'en présente, un de chaque
 *  métier de son profil (`ProfilDeCompagnie.accueille`). PUR. MyEdO/game#7781 */
export function metiersAccueillis(s: EtatDesBesoins, compagnie: IdDeCompagnie): Besoin[] {
  const id = compagnieParId(s, compagnie)?.pilotage?.profil;
  const profil = id === undefined ? undefined : s.profilsDeCompagnie[id];
  if (!profil?.accueille) return [];
  const cat = catalogueDu(s);
  const { enPlus } = rangsDuProfil(profil, vivantsDe(s, compagnie), cat);
  return profil.accueille.map((c): Besoin => ({ poste: { carriere: carriereDeLaRecrue({ carriere: c }, cat) } }))
    .filter((b) => !enPlus.some((h) => valeurAuPoste(h, b, cat) !== null));
}

/** Ce que la compagnie de l'IA `compagnie` cherche là où elle se tient, et que les héros `heros` peuvent savoir : ce que disent
 *  ses affiches dans sa ville, puis les postes de marche que nul n'y tient (`postesSansTitulaire`) les métiers qui manquent à ses rangs (`recruesCherchees`) et ceux qu'elle prend en plus (`metiersAccueillis`) ; à qui ne lit pas les Signes de
 *  sa faction (`litSesSignes`), ce qu'elle lui propose, et rien d'autre. PUR. */
function besoinsConnus(s: EtatDesBesoins, compagnie: IdDeCompagnie, heros: readonly Combatant[]): Besoin[] {
  const c = compagnieParId(s, compagnie);
  const ici = c?.position?.lieu;
  if (ici === undefined) return [];
  const siennes = s.affiches.filter((a) => a.compagnie === compagnie && memeVille({ villeDuLieu: (l: IdDeLieu) => villeDuLieu(s.worldMap, l) }, a.lieu, ici));
  return heros.some((h) => litSesSignes(s, c?.faction, h)) ? [...siennes, ...postesSansTitulaire(s, compagnie), ...recruesCherchees(s, compagnie), ...metiersAccueillis(s, compagnie)] : siennes.filter((a) => a.propose === s.compagnieDuGroupe);
}

/** La compagnie `c` et celle du groupe sont-elles ennemies (`ennemies`). */
function ennemieDuGroupe(s: EtatDesBesoins, c: Pick<Compagnie, 'id' | 'faction'>): boolean {
  const sienne = compagnieParId(s, s.compagnieDuGroupe);
  return sienne !== undefined && ennemies(relationsDe(s), sienne, c);
}

/** Le groupe, qui s'est dit prêt à partir au lieu `lieu` (`Compagnie.disponible`), répond-il au besoin `b` de la compagnie de
 *  l'IA `compagnie` : elle n'est pas son ennemie, et un de ses héros vivants le tient (`valeurAuPoste`). PUR. MyEdO/game#7781 */
export function groupeDisponible(s: EtatDesBesoins, compagnie: IdDeCompagnie, lieu: IdDeLieu, b: Besoin): boolean {
  const groupe = compagnieParId(s, s.compagnieDuGroupe);
  return !!groupe?.disponible && groupe.position?.lieu === lieu && compagnie !== groupe.id
    && !ennemieDuGroupe(s, garanti(compagnieParId(s, compagnie), compagnie, 'compagnie qui recrute'))
    && s.party.some((h) => !h.dead && valeurAuPoste(h, b, catalogueDu(s)) !== null);
}

/** Pourquoi la compagnie `compagnie` refuse que les héros `heros` du groupe partent avec elle ; `null` : elle les prend. Celle
 *  que nul pilote ne tient les prend tous. Une compagnie de l'IA refuse les gens d'une faction ennemie (`ennemies`), puis qui
 *  ne répond à aucun des besoins qu'il lui connaît (`besoinsConnus`). Un seul des héros répond d'un besoin, les autres l'accompagnent. Valeur maison. PUR. MyEdO/game#7781 */
export function refusDeLaCompagnie(s: EtatDesBesoins, compagnie: IdDeCompagnie, heros: readonly Combatant[]): RaisonDuRefus | null {
  const c = compagnieParId(s, compagnie);
  if (!c?.pilotage) return null;
  const cat = catalogueDu(s);
  const qui = dataLabel(c.label);
  if (ennemieDuGroupe(s, c)) return { motif: 'compagnieEnnemie', qui };
  const besoins = besoinsConnus(s, compagnie, heros);
  if (!besoins.length) return { motif: 'compagnieSansBesoin', qui };
  return besoins.some((b) => heros.some((h) => valeurAuPoste(h, b, cat) !== null)) ? null : { motif: 'compagnieSansPlace', qui };
}
