import { dataLabel } from '../../data/schemas/dataLabel';
import { cielSubiPar } from '../meteoDuLieu';
import type { Get, Set } from '../flowTypes';
import type { Compagnie, Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { IdDeCompagnie, IdDeRoute } from '../designations';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { FaitDuTour, OuDuFait } from '../../engine/journal';
import { cranEntre, estAllieDe, relationsDe } from '../../engine/factions';
import type { Attitude } from '../../data/schemas/grammaire/faction';
import { reclame } from '../griefs';
import { enceinteDuLieu } from '../constructionsDuLieu';
import { compagnieParId, enLice, hommesDebout, membresDebout } from '../compagnies';
import { estTenueParUnSiege, tenuParUnHumain } from '../sieges';
import { deEnPleineNature, rencontresEnPleineNature } from '../rencontresDeVoyage';
import {
  designeLaRoute,
  designeLeLieu,
  enVille,
  routeEnMer,
  type MapRoute,
  placeById,
} from '../worldMap';
import { seNavigue } from '../bateauDuVoyage';
import { baseHoursPerDay, etapesDuJour } from '../travelFlow';
import { fatigueSesVoyageurs, marcheursDe, minuteDeMarche, seuilDEtape, seuilPasse, trajetDEtape, tranchesFinissantEntre } from '../voyageursDuTrajet';
import type { TrancheDeMarche } from '../voyageursDuTrajet';
import { garanti } from '../../lib/garanti';
import { applyTravelFatigue, heuresMarchees, partFaite } from '../../engine/travel';
import { idDansLaSequence, openSequence } from '../rollSeam';
import { etapeDeMarcheForcee } from '../restFlow';
import { nightBands } from '../nightBands';
import { touchActors } from '../combatOrParty';
import { sequenceEnAttente } from '../effets/suites';
import { cargaisonDe } from '../convoi';
import { t } from '../../i18n';
import { testDeRegle } from '../../engine/reglesChiffrees';
import { cleDuNoeud } from '../../data/schemas/grammaire/lieu';
import { catalogueDu } from '../../engine/catalogueDu';
import { gardeDuLieu, seBattentEnFiches } from '../garde';
import { enTreve } from '../camps';
import { unionDesVilles } from '../ententes';
import { seBattent } from '../hostilites';
import { hommesDeLaPlace, hommesDuCamp, placeAssiegee } from '../placeAssiegee';
import type { PlaceAssiegee } from '../placeAssiegee';
import { estVoilee, regardDe } from '../vueDesBandes';
import { entreeOfferteDe } from '../../data/schemas/catalogue/catalogue';
import type { Guet, MarcheDuTour } from './ordres';
import { ordresPossibles, marchesAnnoncees, refusDOrdonner, seGuette } from './ordres';
import type { CampsDuTour, OrdreDeCampagne, RencontreDuTour, TrajetDuTour, OuDeLaRencontre } from './etat';
import { dureeDuTour } from './reglage';
import { avecLeTour } from './journal';

/** Le guet que la compagnie `c` tiendrait ce tour : parmi ceux qu'elle peut recevoir (`ordresPossibles`), celui où passe, des marches annoncées (`marchesAnnoncees`), la proie (`proiesDe`) à la cargaison la
 *  plus riche (`cargaisonDe`), à égalité la première. PUR. DSLF 099 l.7 ; MyEdO/game#7467 ; MyEdO/game#7625 */
export function guetATenir(s: Jeu, c: Compagnie): Guet | undefined {
  const guets = ordresPossibles(s, c.id).filter((o): o is Guet => o.verbe === 'embusquer');
  const marches = marchesAnnoncees(s);
  return guets.flatMap((guet) => proiesDe(s, c, guet, marches).map(({ proie, minute }) => ({ guet, minute, valeur: cargaisonDe(s, proie, marches[proie]?.bateau !== undefined)?.valeur ?? 0 })))
    .sort((a, b) => b.valeur - a.valeur || a.minute - b.minute)[0]?.guet;
}

/** L'ordre de pister la compagnie qui se tient au lieu `lieu` et à qui la faction de la compagnie `c` réclame un objet (`reclame`) ;
 *  `undefined` : aucune, `c` voit tout (`estVoilee`), ou l'ordre ne se donne pas. Valeur maison. PUR. MyEdO/game#7875 */
export function proieDuGrief(s: Jeu & Partial<CatalogueDeLaPartie>, c: Compagnie, lieu: IdDeLieu): OrdreDeCampagne | undefined {
  const { faction } = c;
  if (!s.reglageDuTour?.pistage || !estVoilee(s, c) || faction === undefined) return undefined;
  const [regard, reclamee] = [regardDe(s, c), reclame(s)];
  return s.compagnies.filter((x) => regard(x).vue && x.position?.lieu === lieu && reclamee(faction, x.id))
    .map((x): OrdreDeCampagne => ({ verbe: 'pister', proie: x.id })).find((o) => refusDOrdonner(s, c.id, o) === null);
}

export const memeLieu = (a: RefDeLieu, b: RefDeLieu): boolean => cleDuNoeud(a) === cleDuNoeud(b);

/** Les camps, `nombre` au plus, des compagnies `presentes`, dans leur ordre, parmi celles qui se battent avec une autre (`battent`,
 *  `seBattent` lié à l'endroit) : au premier, la première et chaque suivante qui ne se bat avec aucune du premier ; à un
 *  autre, chaque suivante qui n'y a personne à combattre et se bat avec toutes celles des autres camps ; un camp de plus à celle qui se bat avec toutes celles de tous ;
 *  celle qu'aucun n'admet attend une rencontre suivante. La compagnie du groupe passe la première, puis celles que tient un siège (`estTenueParUnSiege`), avant
 *  les autres (MyEdO/game#5221, plan du lot B § « Choix de G2 » ; MyEdO/game#6358). `null` à moins de deux camps. Partage d'un lieu et
 *  d'une route. Puis chaque présente restée hors des camps entre à la fin de celui qui la rallie (`seRallie`) contre
 *  les autres, tels que les a formés le partage. PUR. MyEdO/game#6081 ; MyEdO/game#7129 ; MyEdO/game#7191 ; MyEdO/game#5210 */
export function campsDe(s: Jeu, presentes: readonly Compagnie[], battent: (a: Compagnie, b: Compagnie) => boolean, nombre = 2): CampsDuTour | null {
  const combattantes = presentes.filter((c) => presentes.some((d) => battent(c, d)));
  const passage = (c: Compagnie): number => (c.id === s.compagnieDuGroupe ? 0 : estTenueParUnSiege(s, c.id) ? 1 : 2);
  const formes: Compagnie[][] = [];
  const lesAutres = (rang: number): Compagnie[] => formes.filter((_, i) => i !== rang).flat();
  for (const c of [...combattantes].sort((a, b) => passage(a) - passage(b))) {
    const sien = formes.findIndex((camp, rang) => !camp.some((d) => battent(c, d)) && (rang === 0 || lesAutres(rang).every((d) => battent(c, d))));
    if (sien >= 0) formes[sien].push(c);
    else if (formes.length < nombre && formes.flat().every((d) => battent(c, d))) formes.push([c]);
  }
  const [premier, second, ...autres] = formes.map((camp) => camp.map((c) => c.id));
  if (!second) return null;
  const rallie = seRallie(s, battent);
  const camps: CampsDuTour = [premier, second, ...autres];
  const places = new Set(camps.flat());
  for (const c of presentes.filter((x) => !places.has(x.id))) camps[formes.findIndex((camp, rang) => rallie(c, camp, lesAutres(rang)))]?.push(c.id);
  return camps;
}

/** Les camps qu'une rencontre de bandes met au plus sur un plateau. MyEdO/game#5210 */
const CAMPS_AU_PLATEAU = 4;
/** Les camps d'une rencontre des compagnies `presentes` en `ou` (`campsDe`) : ceux d'un plateau quand elle s'y joue (`ReglageDuTour.rencontres`), chaque homme
 *  en fiche (`seBattentEnFiches`) ; deux aux dés de l'escarmouche et devant une enceinte (`enceinteDuLieu`). PUR. ADE II 29 l.11 ; MyEdO/game#5210 */
export function campsDeLaRencontre(s: Jeu, ou: OuDeLaRencontre, presentes: readonly Compagnie[], battent: (a: Compagnie, b: Compagnie) => boolean): CampsDuTour | null {
  const devantLEnceinte = 'lieu' in ou && enceinteDuLieu(s, garanti(placeById(s.worldMap!, ou.lieu.lieu), ou.lieu.lieu, 'lieu de la rencontre'));
  const camps = s.reglageDuTour!.rencontres === 'jouees' && !devantLEnceinte ? campsDe(s, presentes, battent, CAMPS_AU_PLATEAU) : null;
  const compagnies = camps?.map((camp) => presentes.filter((c) => camp.includes(c.id)));
  return camps && compagnies && (camps.length === 2 || seBattentEnFiches(s, compagnies)) ? camps : campsDe(s, presentes, battent);
}

/** La compagnie `x` se rallie-t-elle au camp `camp` contre le camp `autre` : aucun siège ne la tient
 *  (`estTenueParUnSiege`), elle tient pour alliée (`estAllieDe`, dans son seul sens) une compagnie
 *  de `camp` et d'aucune de `autre`, et elle ne se bat (`battent`) avec aucune de `camp`. Valeur maison du tour.
 *  Lustria 18 l.13, l.17 ; MyEdO/game#7129 */
export function seRallie(s: Jeu & Partial<CatalogueDeLaPartie>, battent: (a: Compagnie, b: Compagnie) => boolean): (x: Compagnie, camp: readonly Compagnie[], autre: readonly Compagnie[]) => boolean {
  const relations = relationsDe(s);
  const alliee = (x: Compagnie, d: Compagnie) => estAllieDe(relations, x, d);
  return (x, camp, autre) => !estTenueParUnSiege(s, x.id)
    && camp.some((d) => alliee(x, d)) && !autre.some((d) => alliee(x, d)) && !camp.some((d) => battent(x, d));
}

/** Une rencontre de lieu à révéler. */
type RencontreDeLieu = Omit<Extract<RencontreDuTour, { camps: unknown; lieu: RefDeLieu }>, 'fait'>;

/** Les faits du tour en cours de `s`, dans leur ordre. PUR. */
const faitsDeCeTour = (s: Jeu): FaitDuTour[] => {
  const { numero } = s.tourDeCampagne!;
  return s.faitsDuTour.flatMap(({ fait }) => (fait.numero === numero ? [fait] : []));
};

/** Les lieux de `s` où des camps se sont affrontés ce tour-ci (faits `rencontre`), hors des rixes. PUR. MyEdO/game#6316 */
export const lieuxDesAffrontements = (s: Jeu): string[] =>
  faitsDeCeTour(s).flatMap((f) => (f.genre === 'rencontre' && 'lieu' in f && !f.rixe ? [f.lieu.id] : []));

/** Les paires `paire` de deux membres de camps opposés parmi `camps`. PUR. */
const enPaires = <M, P>(camps: readonly (readonly M[])[], paire: (a: M, b: M) => P): P[] =>
  camps.flatMap((camp, rang) => camp.flatMap((a) => camps.slice(rang + 1).flat().map((b) => paire(a, b))));

/** Deux compagnies se sont-elles affrontées ce tour-ci au lieu `lieu` (faits `rencontre`, hors des rixes) depuis que l'une et l'autre y sont
 *  arrivées (faits `arrivee`). PUR. MyEdO/game#6316 */
function seSontAffrontees(s: Jeu, lieu: IdDeLieu): (a: IdDeCompagnie, b: IdDeCompagnie) => boolean {
  let paires: (readonly [string, string])[] = [];
  for (const f of faitsDeCeTour(s)) {
    if (f.genre === 'arrivee' && f.lieu.id === lieu) paires = paires.filter((p) => !p.includes(f.compagnie.id));
    else if (f.genre === 'rencontre' && 'lieu' in f && f.lieu.id === lieu && !f.rixe) paires = [...paires, ...enPaires(f.camps, (c, d) => [c.id, d.id] as const)];
  }
  return (a, b) => paires.some((p) => p.includes(a) && p.includes(b));
}

/** Les camps des compagnies `presentes` au lieu `lieu` (`partage`) dont une paire au moins y a son premier affrontement du
 *  tour (`seSontAffrontees`) ; à un partage déjà joué, celui des présentes sans son dernier camp, sinon sans le précédent. PUR. MyEdO/game#6316 */
function campsNeufs(s: Jeu, lieu: IdDeLieu, presentes: readonly Compagnie[], partage: (parmi: readonly Compagnie[]) => CampsDuTour | null): CampsDuTour | null {
  const affrontees = seSontAffrontees(s, lieu);
  const partager = (parmi: readonly Compagnie[]): CampsDuTour | null => {
    const camps = partage(parmi);
    if (!camps || enPaires(camps, affrontees).includes(false)) return camps;
    return [...camps].reverse().reduce<CampsDuTour | null>((neufs, camp) => neufs ?? partager(parmi.filter((c) => !camp.includes(c.id))), null);
  };
  return partager(presentes);
}

/** Les rencontres de lieu du monde `s`, lieu par lieu dans l'ordre de `worldMap.places`, à ceux de `lieux`, tous sans lui : les compagnies présentes en
 *  lice (`enLice`), et la garde du lieu (`gardeDuLieu`), partagées en camps (`campsDeLaRencontre`) qui ne s'y sont pas déjà affrontés (`campsNeufs`) de celles qui s'y battent
 *  (`seBattent`) ; à une place assiégée, celles du siège (`rencontreDuSiege`). PUR. MyEdO/game#7191 ; MyEdO/game#7672 ; MyEdO/game#6316 */
export function rencontresDuMonde(s: Jeu & Partial<CatalogueDeLaPartie>, lieux?: ReadonlySet<string>): RencontreDeLieu[] {
  const battent = seBattent(s);
  return (s.worldMap?.places ?? []).filter((p) => lieux?.has(p.id) ?? true).flatMap((p) => {
    const presentes = s.compagnies.filter((c) => c.position?.lieu === p.id && enLice(s, c));
    if (!presentes.length) return [];
    const auLieu = (a: Compagnie, b: Compagnie) => battent(a, b, { lieu: p.id });
    const siege = placeAssiegee(s, p.id);
    if (siege) return rencontreDuSiege(s, siege, presentes, auLieu);
    const garde = gardeDuLieu(s, p.id);
    const camps = campsNeufs(s, p.id, garde ? [...presentes, garde] : presentes, (parmi) => campsDeLaRencontre(s, { lieu: { lieu: p.id } }, parmi, auLieu));
    return camps ? [{ lieu: { lieu: p.id }, camps }] : [];
  });
}

/** Les rencontres de lieu que font les arrivées de ce tour (faits `arrivee`) à la minute de `s`, avant la fin du tour (`finDuTour`), qui révèle
 *  les autres ; aucune où les bandes choisissent d'abord (`ReglageDuTour.croisement`). PUR. MyEdO/game#6316 */
export function rencontresALArrivee(s: Jeu & Partial<CatalogueDeLaPartie>): RencontreDeLieu[] {
  if (s.reglageDuTour!.croisement || s.gameTime >= finDuTour(s)) return [];
  const lieux = new Set(faitsDeCeTour(s).flatMap((f) => (f.genre === 'arrivee' ? [f.lieu.id] : [])));
  return lieux.size ? rencontresDuMonde(s, lieux) : [];
}

/** Les compagnies `a` et `b` se parlent-elles au lieu `lieu` du monde `s` : elles ne s'y battent pas (`seBattent`), et ne
 *  se tiennent ni pour rivales, ni pour hostiles, ni pour ennemies en guerre (`cranEntre`). Valeur maison du tour. PUR. MyEdO/game#7128 */
export function seParlent(s: Jeu & Partial<CatalogueDeLaPartie>): (a: Compagnie, b: Compagnie, lieu: IdDeLieu) => boolean {
  const battent = seBattent(s);
  const relations = relationsDe(s);
  const fermes: readonly Attitude[] = ['rival', 'hostile', 'guerre'];
  return (a, b, lieu) => !battent(a, b, { lieu }) && !fermes.includes(cranEntre(relations, a, b));
}

/** La rencontre de ce tour à la place assiégée `p`, où se tiennent les compagnies `presentes` : l'assaut du camp dont une compagnie l'a ordonné (`ASSAILLIR`), sans
 *  les camps rivaux ; sinon, en rase campagne (`RencontreDuTour.rase`), la sortie d'une compagnie enfermée qui l'a ordonnée, ou les secours arrivés ce tour (fait `arrivee`), que la
 *  garde rejoint si son camp vaut les assiégeants (`hommesDeLaPlace`) ; sinon les seuls camps rivaux, qui se disputent la place. PUR. AA 21 l.261-263 ; EER 071 l.13-19 ; MyEdO/game#6316 */
function rencontreDuSiege(s: Jeu, p: PlaceAssiegee, presentes: readonly Compagnie[], battent: (a: Compagnie, b: Compagnie) => boolean): RencontreDeLieu[] {
  const { ordres } = s.tourDeCampagne!;
  const lieu = { lieu: p.lieu };
  const camps = (parmi: readonly Compagnie[]) => campsNeufs(s, p.lieu, parmi, (reste) => campsDe(s, reste, battent));
  const assaille = (c: Compagnie) => ordres[c.id]?.verbe === 'assaillir';
  const assiegeantes = p.camps.flat();
  const assaut = p.camps.find((camp) => camp.some(assaille));
  if (assaut) {
    const alAssaut = camps([...presentes.filter((c) => assaut.includes(c) || !assiegeantes.includes(c)), p.garde]);
    return alAssaut ? [{ lieu, camps: alAssaut }] : [];
  }
  const arrivee = (c: Compagnie) => faitsDeCeTour(s).some((f) => f.genre === 'arrivee' && f.compagnie.id === c.id);
  const enCampagne = p.defenseurs.some((c) => assaille(c) || arrivee(c));
  const enRase = camps(!enCampagne ? presentes.filter((c) => !p.defenseurs.includes(c)) : hommesDeLaPlace(s, p) >= hommesDuCamp(s, assiegeantes) ? [...presentes, p.garde] : presentes);
  return enRase ? [{ lieu, rase: true, camps: enRase }] : [];
}

/** Les bras de fer du monde `s` à son tour, lieu par lieu dans l'ordre de `worldMap.places` : à un lieu en ville
 *  (`enVille`), les compagnies présentes en lice (`enLice`) partagées en deux camps (`campsDe`) de celles dont le cran
 *  (`cranEntre`) est `rival` ou `hostile` et qui ne s'y battent pas (`seBattent`), quand une compagnie d'un camp y est
 *  arrivée au tour (fait `arrivee` à son numéro, `EtatDeJeu.faitsDuTour`). Le camp qui l'initie en premier : celui qui a
 *  un arrivant, et quand les deux en ont, celui qui compte le plus de membres debout (`membresDebout`), le premier de
 *  `campsDe` à égalité. Aucun dans une ville attaquée (`unionDesVilles`) ni un camp en trêve (`enTreve`). Valeur maison. PUR. DSLF 060 l.49 ; Lustria 18 l.25 ; MyEdO/game#7191 */
export function brasDeFerDuMonde(s: Jeu & Partial<CatalogueDeLaPartie>): { lieu: IdDeLieu; camps: readonly [readonly IdDeCompagnie[], readonly IdDeCompagnie[]] }[] {
  const cat = catalogueDu(s);
  const relations = relationsDe(s);
  const battent = seBattent(s);
  const arrivees = faitsDeCeTour(s).flatMap((f) => (f.genre === 'arrivee' ? [f] : []));
  const crans: readonly Attitude[] = ['rival', 'hostile'];
  const union = unionDesVilles(s, (c) => enLice(s, c));
  return (s.worldMap?.places ?? []).flatMap((p) => {
    if (!enVille(s.worldMap, { lieu: p.id }, cat) || enTreve(s, p.id) || union(p.id)?.attaquee) return [];
    const opposees = (a: Compagnie, b: Compagnie): boolean =>
      crans.includes(cranEntre(relations, a, b)) && !battent(a, b, { lieu: p.id });
    const camps = campsDe(s, s.compagnies.filter((c) => c.position?.lieu === p.id && enLice(s, c)), opposees);
    if (!camps) return [];
    const arrive = camps.map((camp) => camp.some((id) => arrivees.some((f) => f.compagnie.id === id && f.lieu.id === p.id)));
    if (!arrive[0] && !arrive[1]) return [];
    const [debout0, debout1] = camps.map((camp) => camp.reduce((n, id) => n + hommesDebout(s, id), 0));
    const secondInitie = arrive[0] && arrive[1] ? debout1 > debout0 : arrive[1];
    return [{ lieu: p.id, camps: secondInitie ? [camps[1], camps[0]] : [camps[0], camps[1]] }];
  });
}

/** La première minute où le trajet `tr` a passé `seuil` de ses `total` parts de route (`partFaite`), de la minute de marche
 *  où il lui en reste les heures (`minuteDeMarche`) ; `null` s'il ne le passe pas avant son arrivée. PUR. */
function minuteDuSeuil(tr: MarcheDuTour, seuil: number, total: number): number | null {
  const restantes = (1 - seuil / total) * tr.heures;
  let m = tr.depart + minuteDeMarche(Math.max(0, heuresMarchees(tr.arrivee - tr.depart, tr.H) - restantes), tr.H);
  while (m < tr.arrivee && !seuilPasse(seuil, partFaite(tr, m) * total)) m++;
  return m < tr.arrivee ? m : null;
}

/** La minute où les trajets `a` et `b`, sur la même route en sens inverse (lieux de départ distincts, l'établissement
 *  ignoré), se croisent avant la fin du tour `fin` : la première minute après celle d'où tous deux restent à confronter
 *  (`aConfronterDepuis`, la plus tardive des deux), au plus `fin` et avant chacune des deux arrivées, où leurs parts
 *  faites (`partFaite`) font la route entière ; `null` sans croisement à confronter. PUR. */
function croisement(a: TrajetDuTour, b: TrajetDuTour, fin: number): number | null {
  if (a.route !== b.route || a.depuis.lieu === b.depuis.lieu) return null;
  const croises = (t: number) => partFaite(a, t) + partFaite(b, t) >= 1 - 1e-9;
  let [bas, haut] = [Math.max(a.aConfronterDepuis, b.aConfronterDepuis), Math.min(fin, a.arrivee - 1, b.arrivee - 1)];
  if (haut <= bas || croises(bas) || !croises(haut)) return null;
  while (haut - bas > 1) {
    const milieu = Math.floor((bas + haut) / 2);
    if (croises(milieu)) haut = milieu;
    else bas = milieu;
  }
  return haut;
}

/** La fin du tour de `s` : son début et la durée du réglage (`dureeDuTour`) au catalogue de la partie. */
export const finDuTour = (s: Jeu & Partial<CatalogueDeLaPartie>): number => s.tourDeCampagne!.debut + dureeDuTour(s.reglageDuTour!, catalogueDu(s));

/** La route où le trajet `tr` de la compagnie `id`, qu'un joueur commande ou tient (`tenuParUnHumain`), rencontre les périls de la
 *  pleine nature (`rencontresEnPleineNature`) ; `undefined` ailleurs, et pour une compagnie que l'IA pilote (`Compagnie.pilotage`), valeur maison du tour. PUR. DSLF 113 l.5 */
function routeEnPleineNature(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, tr: TrajetDuTour): MapRoute | undefined {
  const route = s.worldMap?.routes.find((r) => r.id === tr.route);
  return route && (!compagnieParId(s, id)?.pilotage || tenuParUnHumain(s, id)) && rencontresEnPleineNature(s.worldMap, route, tr.contourne, catalogueDu(s)) ? route : undefined;
}

/** Les tranches non jugées (rang au moins `tranchesJugees`) du trajet de la compagnie `id` au tour de `s`, dans un
 *  mode qui fatigue (`fatigueSesVoyageurs`) ou en pleine nature (`routeEnPleineNature`), qui finissent dans ]`debut`, `fin`] ; aucune sans trajet. PUR. */
function tranchesAJuger(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie, debut: number, fin: number): TrancheDeMarche[] {
  const tr = s.tourDeCampagne!.trajets[id];
  if (!tr || (!fatigueSesVoyageurs(tr.mode, catalogueDu(s)) && !routeEnPleineNature(s, id, tr))) return [];
  return tranchesFinissantEntre(tr, debut, fin).filter((x) => x.rang >= tr.tranchesJugees);
}

/** La fatigue de marche du trajet de la compagnie `id` : chaque tranche non jugée qui finit dans la fenêtre du tour et au
 *  plus tard à `gameTime` (`tranchesAJuger`) se juge dans l'ordre, aux seuils du groupe (`travelFlow.ts`) : des heures qui
 *  atteignent la base (`baseHoursPerDay`) donnent à chaque membre qui marche (`marcheursDe`), la Fatigue d'Encombrement
 *  (`applyTravelFatigue`), écrite en faits d'État ; des heures qui la passent lui font passer le Test de marche forcée,
 *  étape `marche-forcee` jouée par la porte des jets (`openSequence`), au cœur de sa règle ; en pleine nature (`routeEnPleineNature`), chaque tranche, quel que soit le mode, ouvre son dé de rencontre (`deEnPleineNature`, DSLF 113 l.5). Le trajet porte ensuite `tranchesJugees` au rang
 *  suivant la dernière jugée : idempotent. LDB 61 l.35-48 ; LDB 51 l.195 ; CRB 085 l.51 ; plan § 3.17 */
export function jugerLaMarche(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const tranches = tranchesAJuger(s, id, s.tourDeCampagne!.debut, Math.min(finDuTour(s), s.gameTime));
  if (!tranches.length) return;
  const base = baseHoursPerDay(s.worldMap);
  const trajet = s.tourDeCampagne!.trajets[id]!;
  const sauvage = routeEnPleineNature(s, id, trajet);
  for (const { heures } of tranches) {
    const peril = sauvage && deEnPleineNature(get, { compagnie: id }, sauvage, idDansLaSequence(get, 'route-peripetie', 'test'));
    if (peril) openSequence(get, set, { title: t('tf.titreDuJour'), purpose: 'test', steps: [peril] });
    const { catalogue } = get();
    if (!fatigueSesVoyageurs(trajet.mode, catalogue)) continue;
    const membres = marcheursDe(get(), { compagnie: id });
    if (heures >= base - 1e-9) {
      const fatigue = membres.flatMap((h) => applyTravelFatigue(h, catalogue));
      set(touchActors(get(), membres.map((h) => h.id)));
      if (fatigue.length) get().ecrireAuJournal(fatigue);
    }
    if (heures <= base + 1e-9 || !entreeOfferteDe('regles', 'temps-de-voyage', catalogue)) continue;
    const etapes = membres.flatMap((h) => etapeDeMarcheForcee(h, cielSubiPar(get(), h.id), catalogue) ?? []);
    openSequence(get, set, { title: dataLabel(testDeRegle('temps-de-voyage', 'marche-forcee', catalogue).label), purpose: 'test', steps: nightBands(etapes) });
  }
  const tranchesJugees = tranches[tranches.length - 1].rang + 1;
  avecLeTour(set, (tour) => ({ ...tour, trajets: { ...tour.trajets, [id]: { ...tour.trajets[id]!, tranchesJugees } } }));
}

/** Les minutes des croisements à confronter (`croisement`) au tour de `s` entre les compagnies `ids` en lice
 *  (`enLice`) et en marche, qui se battent deux à deux sur la route (`seBattent`). PUR. plan § 3.13 ; MyEdO/game#7191 */
function croisementsEntre(s: Jeu, ids: readonly IdDeCompagnie[]): number[] {
  const { trajets } = s.tourDeCampagne!;
  const fin = finDuTour(s);
  const battent = seBattent(s);
  const enMarche = ids.flatMap((id) => {
    const [c, tr] = [compagnieParId(s, id), trajets[id]];
    return c && tr && enLice(s, c) ? [{ c, tr }] : [];
  });
  return enMarche.flatMap((a, i) => enMarche.slice(i + 1).flatMap((b) => {
    const m = battent(a.c, b.c, { route: a.tr.route }) ? croisement(a.tr, b.tr, fin) : null;
    return m === null ? [] : [m];
  }));
}

/** Les embuscades du tour de `s` pour une compagnie à l'ordre `guet` : chaque proie que les marches `marches` mènent sur la route guettée, ou au lieu guetté par leur dernière route, et
 *  la minute de ce tour où elle en passe le milieu (`minuteDuSeuil`), sauf quand sa dernière rencontre (`aConfronterDepuis`) l'y a laissée, dans l'ordre de ces minutes. Une proie est une compagnie en
 *  lice (`enLice`) d'une autre faction, que la bande `bande` ne tient pas pour alliée (`estAllieDe`) et qui ne la surpasse pas
 *  en membres debout ; en mer, elle passe sur son propre bateau (`TrajetDuTour.bateau`), devant une bande qui a encore le sien (`seGuette`) ; aucune sur un fleuve (`seNavigue`) ; l'une des deux au moins hors d'un siège (`estTenueParUnSiege`). Valeurs maison du tour. PUR.
 *  DSLF 099 l.7 ; MyEdO/game#7467 */
function proiesDe(s: Jeu & Partial<CatalogueDeLaPartie>, bande: Compagnie, guet: Guet, marches: Readonly<Record<IdDeCompagnie, MarcheDuTour | undefined>>): { proie: IdDeCompagnie; minute: number }[] {
  const { debut } = s.tourDeCampagne!;
  const relations = relationsDe(s);
  const force = membresDebout(s, bande.id).length;
  return s.compagnies.flatMap((c) => {
    const tr = marches[c.id];
    if (!tr || !('lieu' in guet ? tr.vers.lieu === guet.lieu && !tr.piste : tr.route === guet.route) || c.id === bande.id || !enLice(s, c) || membresDebout(s, c.id).length > force) return [];
    const route = garanti(s.worldMap?.routes.find((r) => r.id === tr.route), tr.route, 'route de la proie');
    if (seNavigue(route, relations.cat) || (routeEnMer(route, relations.cat) && (tr.bateau === undefined || !seGuette(s, bande, route)))) return [];
    if ((bande.faction !== undefined && bande.faction === c.faction) || estAllieDe(relations, bande, c)) return [];
    if (estTenueParUnSiege(s, bande.id) && estTenueParUnSiege(s, c.id)) return [];
    if (partFaite(tr, tr.aConfronterDepuis) + 2 / (60 * tr.heures) >= 1 / 2) return [];
    const minute = minuteDuSeuil(tr, 1, 2);
    return minute === null || minute <= debut || minute > finDuTour(s) ? [] : [{ proie: c.id, minute }];
  }).sort((a, b) => a.minute - b.minute);
}

/** Les embuscades du tour de `s` (`proiesDe`) que tend chaque compagnie en lice (`enLice`) à l'ordre `embusquer`, dans
 *  l'ordre de leurs minutes. PUR. DSLF 099 l.7 ; MyEdO/game#7467 */
export function embuscadesDuTour(s: Jeu): { bande: IdDeCompagnie; proie: IdDeCompagnie; minute: number }[] {
  return s.compagnies.flatMap((c) => {
    const ordre = s.tourDeCampagne!.ordres[c.id];
    return ordre?.verbe === 'embusquer' && enLice(s, c) ? proiesDe(s, c, ordre, s.tourDeCampagne!.trajets).map((p) => ({ bande: c.id, ...p })) : [];
  }).sort((a, b) => a.minute - b.minute);
}

/** La minute où le trajet de la compagnie `id` au tour de `s` passe le seuil de sa prochaine Étape (`seuilDEtape`) : la
 *  première où ses km faits le passent (`minuteDuSeuil`) ; aucune sans
 *  Étape à venir avant son arrivée. PUR. EDOC 048 l.9 ; MyEdO/game#7127 */
function minuteDeLEtapeSuivante(s: Jeu, id: IdDeCompagnie): number[] {
  const tr = s.tourDeCampagne!.trajets[id];
  const trajet = trajetDEtape(s, { compagnie: id });
  const ouvertes = trajet?.etapesOuvertes ?? 0;
  if (!tr || !trajet || trajet.etapes === undefined || ouvertes === 0 || ouvertes >= trajet.etapes) return [];
  const minute = minuteDuSeuil(tr, seuilDEtape(trajet, ouvertes), trajet.km);
  return minute === null ? [] : [minute];
}

/** La minute du prochain pas du tour de `s` : la plus proche fin de tranche non jugée (`tranchesAJuger`),
 *  arrivée d'un trajet, croisement à confronter (`croisementsEntre`), embuscade (`embuscadesDuTour`) ou seuil d'Étape (`minuteDeLEtapeSuivante`)
 *  strictement après `gameTime`, toutes compagnies confondues, sinon la fin du tour. PUR. plan § 3.13, § 3.17 ;
 *  MyEdO/game#6083 ; MyEdO/game#7127 */
export function minuteDuProchainPas(s: Jeu): number {
  const fin = finDuTour(s);
  const apres = (m: number) => m > s.gameTime;
  const arrivees = Object.values(s.tourDeCampagne!.trajets).flatMap((tr) => (tr && apres(tr.arrivee) ? [tr.arrivee] : []));
  const croisements = croisementsEntre(s, s.compagnies.map((c) => c.id)).filter(apres);
  const embuscades = embuscadesDuTour(s).map((e) => e.minute).filter(apres);
  const etapes = s.compagnies.flatMap(({ id }) => minuteDeLEtapeSuivante(s, id)).filter(apres);
  return Math.min(fin, ...arrivees, ...croisements, ...embuscades, ...etapes, ...s.compagnies.flatMap(({ id }) => tranchesAJuger(s, id, s.gameTime, fin).map((x) => x.fin)));
}

/** Les Étapes que chaque trajet du tour de `s` à arriver après `gameTime` atteint à sa minute (`partFaite`), à la loi de
 *  `etapesDuJour`, jouées par sa chaîne, tenue ou non (`tenuParUnHumain`). Rend `true` quand la séquence d'une Étape
 *  attend. EDOC 048 l.9 ; Lustria 83 l.9 ; MyEdO/game#7127 ; MyEdO/game#7138 */
export function ouvrirLesEtapesAuPas(get: Get, set: Set): boolean {
  for (const { id } of get().compagnies) {
    const tr = get().tourDeCampagne!.trajets[id];
    const trajet = trajetDEtape(get(), { compagnie: id });
    if (!tr || !trajet || trajet.etapes === undefined || tr.arrivee <= get().gameTime) continue;
    openSequence(get, set, { title: t('tf.titreDuJour'), purpose: 'test', steps: etapesDuJour(get, { compagnie: id }, partFaite(tr, get().gameTime) * trajet.km) });
    if (sequenceEnAttente(get())) return true;
  }
  return false;
}

/** Les rencontres en chemin du tour de `s` à sa minute (`gameTime`), route par route dans l'ordre de `worldMap.routes` :
 *  les compagnies en marche sur la route dont un croisement à confronter avec une compagnie qui s'y bat avec elle
 *  (`croisementsEntre`) tombe au plus à `gameTime`, partagées en camps (`campsDeLaRencontre`, `seBattent`), datées de
 *  `gameTime`. PUR. plan § 3.13 ; MyEdO/game#7191 */
export function rencontresEnChemin(s: Jeu): Omit<Extract<RencontreDuTour, { route: IdDeRoute }>, 'fait'>[] {
  const { trajets } = s.tourDeCampagne!;
  const battent = seBattent(s);
  return (s.worldMap?.routes ?? []).flatMap((r) => {
    const enChemin = s.compagnies.filter((c) => trajets[c.id]?.route === r.id && enLice(s, c));
    const croisent = enChemin.filter((c) => enChemin.some((d) => croisementsEntre(s, [c.id, d.id]).some((m) => m <= s.gameTime)));
    const camps = campsDeLaRencontre(s, { route: r.id }, croisent, (a, b) => battent(a, b, { route: r.id }));
    return camps ? [{ route: r.id, minute: s.gameTime, camps }] : [];
  });
}

/** Où se tient la rencontre `r`, désigné au journal : son lieu, ou les deux lieux de sa route (plan § 3.13). */
export const designeOu = (s: Pick<Jeu, 'worldMap'>, r: OuDeLaRencontre): OuDuFait =>
  ('lieu' in r ? { lieu: designeLeLieu(s.worldMap, r.lieu.lieu) } : { route: designeLaRoute(s, r.route) });
/** Le nom de l'endroit de la rencontre `r` : son lieu, ou sa route de l'un à l'autre de ses lieux. */
export function nomDuLieuDe(s: Pick<Jeu, 'worldMap'>, r: OuDeLaRencontre): string {
  const ou = designeOu(s, r);
  return 'lieu' in ou ? ou.lieu.nom : t('rf.lieuRoute', { from: ou.route[0].nom, to: ou.route[1].nom });
}
