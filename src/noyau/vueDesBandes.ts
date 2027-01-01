/**
 * CE QU'UNE BANDE VOIT DES AUTRES sur la carte (`ReglageDuTour.vue`, MyEdO/game#7875) : le seul lecteur de l'écran, de l'IA et
 * de la partie qu'un joueur en ligne reçoit, et le seul écrivain de ce dont elle se souvient (`Compagnie.aVu`).
 */
import type { FaitDuTour } from '../engine/journal';
import type { IdDeLieu } from '../lib/idDeLieu';
import { campDe, lieuxAPortee } from './camps';
import { compagnieParId, compagniesDuParticipant, hommesDebout, menaceDe, participantDeLaCompagnie, videeParLaMort } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { BandeVue } from './etatDesCompagnies';
import type { Compagnie, Jeu } from './etat';

/** Ce qu'une bande sait d'une autre : elle la voit, ou se la rappelle (`souvenir`, absent : jamais vue), `partie` quand elle voit
 *  le lieu de ce souvenir sans l'y trouver. */
export type Regard = { readonly vue: true } | { readonly vue: false; readonly souvenir?: BandeVue; readonly partie?: true };

const EN_VUE: Regard = { vue: true };

/** La compagnie `c` ne sait-elle des autres que ce qu'elle voit : toute compagnie sous `ReglageDuTour.vue` `voisins`, celles que l'IA ne conduit pas sous `sur-place`. PUR. */
export const estVoilee = (s: Jeu, c: Compagnie): boolean => (s.reglageDuTour?.vue === 'sur-place' ? !c.pilotage : s.reglageDuTour?.vue !== undefined);

/** Où se tient la compagnie `c` : son lieu, ou les deux bouts de la route où elle marche. */
function lieuxDe(s: Jeu, c: Compagnie): IdDeLieu[] {
  if (c.position) return [c.position.lieu];
  const trajet = s.tourDeCampagne?.trajets[c.id];
  return trajet ? [trajet.depuis.lieu, trajet.vers.lieu] : [];
}

/** Les lieux qu'une route joint à celui où se tient la compagnie `c`. */
function lieuxVoisins(s: Jeu, c: Compagnie): IdDeLieu[] {
  const ici = c.position?.lieu;
  return ici === undefined ? [] : (s.worldMap?.routes ?? []).flatMap(({ a, b }) => (a.id === ici ? [b.id] : b.id === ici ? [a.id] : []));
}

/** Les lieux que voit la compagnie `c` : ceux où elle se tient (`lieuxDe`), ceux qu'une route y joint sous `ReglageDuTour.vue` `voisins`, et de son camp (`campDe`),
 *  lui et ceux à sa portée (`lieuxAPortee`). */
function lieuxEnVue(s: Jeu, c: Compagnie): ReadonlySet<IdDeLieu> {
  const camp = campDe(s, c);
  return new Set([...lieuxDe(s, c), ...(s.reglageDuTour?.vue === 'voisins' ? lieuxVoisins(s, c) : []), ...(camp === undefined ? [] : [camp, ...lieuxAPortee(s, c).map((p) => p.id)])]);
}

/** Les compagnies dont la compagnie `c` partage les yeux : celles de son joueur, sinon elle seule. */
function memesYeux(s: Jeu, c: Compagnie): readonly Compagnie[] {
  const siennes = compagniesDuParticipant(s, participantDeLaCompagnie(s, c.id));
  return siennes.some((x) => x.id === c.id) ? siennes : [c];
}

/** Les lieux de la carte que la compagnie `c` ne voit pas en ce moment, par ses yeux ni par ceux de son joueur ; aucun à qui voit tout (`estVoilee`). PUR. */
export function lieuxHorsDeVue(s: Jeu, c: Compagnie): IdDeLieu[] {
  if (!estVoilee(s, c)) return [];
  const portees = memesYeux(s, c).map((x) => lieuxEnVue(s, x));
  return (s.worldMap?.places ?? []).map((p) => p.id).filter((l) => !portees.some((vus) => vus.has(l)));
}

/** Ceux des lieux hors de vue de la compagnie `c` (`lieuxHorsDeVue`) où elle peut envoyer un éclaireur : tous sous `ReglageDuTour.vue` `voisins`, les voisins sous `sur-place`. PUR. */
export function lieuxAEclairer(s: Jeu, c: Compagnie): IdDeLieu[] {
  const caches = lieuxHorsDeVue(s, c);
  if (s.reglageDuTour?.vue !== 'sur-place') return caches;
  const voisins = new Set(lieuxVoisins(s, c));
  return caches.filter((l) => voisins.has(l));
}

const estEnVue = (s: Jeu, vus: ReadonlySet<IdDeLieu>, x: Compagnie): boolean => {
  const lieux = lieuxDe(s, x);
  return !x.cachee && lieux.length > 0 && lieux.every((l) => vus.has(l));
};

/** Ce que la compagnie `c` sait de chaque autre du monde `s` ; sans voile (`estVoilee`), elle les voit toutes, comme toujours celles
 *  de son joueur, la garde d'un lieu, une menace (`menaceDe`) et les candidats qu'il offre. PUR. */
export function regardDe(s: Jeu, c: Compagnie): (x: Compagnie) => Regard {
  if (!estVoilee(s, c)) return () => EN_VUE;
  const siennes = memesYeux(s, c);
  const portees = siennes.map((x) => lieuxEnVue(s, x));
  return (x) => {
    if (x.garde || x.candidats || menaceDe(s, x) || siennes.some((y) => y.id === x.id) || portees.some((vus) => estEnVue(s, vus, x))) return EN_VUE;
    const [souvenir] = siennes.flatMap((y) => y.aVu?.[x.id] ?? []).sort((a, b) => b.minute - a.minute);
    return { vue: false, ...(souvenir ? { souvenir, ...(portees.some((vus) => vus.has(souvenir.lieu)) ? { partie: true as const } : {}) } : {}) };
  };
}

/** Le monde `s` tel que le voit la compagnie `id` : de celles qu'elle ne voit pas, ni place, ni ordre, ni marche. PUR. */
export function mondeVuPar<S extends Jeu>(s: S, id: IdDeCompagnie): S {
  const c = compagnieParId(s, id);
  if (!c || !estVoilee(s, c)) return s;
  const regard = regardDe(s, c);
  const hors = new Set(s.compagnies.flatMap((x) => (regard(x).vue ? [] : [x.id])));
  const enVue = <T extends object>(par: T): T => Object.fromEntries(Object.entries(par).filter(([cle]) => !hors.has(cle))) as T;
  return {
    ...s, compagnies: s.compagnies.map((x) => (hors.has(x.id) ? { ...x, position: null } : x)),
    tourDeCampagne: s.tourDeCampagne && { ...s.tourDeCampagne, ordres: enVue(s.tourDeCampagne.ordres), trajets: enVue(s.tourDeCampagne.trajets) },
  };
}

/** Le patch où chaque compagnie de `s` se souvient (`Compagnie.aVu`) de celles qu'elle voit en ce moment : leur lieu, en marche
 *  celui qu'elles gagnent, l'heure, et leurs hommes debout ; vide sans `ReglageDuTour.vue`. PUR. */
export function bandesVuesNotees(s: Jeu): Partial<Pick<Jeu, 'compagnies'>> {
  if (!s.reglageDuTour?.vue) return {};
  const connues = new Set(s.compagnies.map((c) => c.id));
  return {
    compagnies: s.compagnies.map((c) => {
      if (c.garde || c.candidats || !estVoilee(s, c)) return c;
      const vus = lieuxEnVue(s, c);
      const autres = s.compagnies.filter((x) => x.id !== c.id && !x.garde && !x.candidats && !menaceDe(s, x) && !videeParLaMort(s, x.id) && estEnVue(s, vus, x));
      const aVu = {
        ...Object.fromEntries(Object.entries(c.aVu ?? {}).filter(([id]) => connues.has(id))),
        ...Object.fromEntries(autres.map((x): [IdDeCompagnie, BandeVue] => [x.id, { lieu: lieuxDe(s, x).pop()!, minute: s.gameTime, effectif: hommesDebout(s, x.id) }])),
      };
      const { aVu: _avant, ...reste } = c;
      return Object.keys(aVu).length ? { ...reste, aVu } : reste;
    }),
  };
}

/** Les compagnies qu'un éclaireur de la compagnie `c` trouve au lieu `lieu` : elles s'y tiennent, ou y ont leur camp (`campDe`). PUR. */
export const bandesTrouveesA = (s: Jeu, c: Compagnie, lieu: IdDeLieu): Compagnie[] =>
  s.compagnies.filter((x) => !memesYeux(s, c).some((y) => y.id === x.id) && !x.garde && !x.candidats && !x.cachee && !videeParLaMort(s, x.id) && (x.position?.lieu === lieu || campDe(s, x) === lieu));

/** Les compagnies que la compagnie `c`, sans les voir, se rappelle au lieu `lieu`, et ce qu'elle s'en rappelle. PUR. */
export function bandesRappeleesA(s: Jeu, c: Compagnie, lieu: IdDeLieu): { bande: Compagnie; souvenir: BandeVue }[] {
  const regard = regardDe(s, c);
  return s.compagnies.flatMap((x) => {
    const vu = regard(x);
    return !vu.vue && vu.souvenir?.lieu === lieu ? [{ bande: x, souvenir: vu.souvenir }] : [];
  });
}

/** Les compagnies de `s` où celles dont la compagnie `c` partage les yeux ont le rapport `vues` du lieu `lieu` pour seul souvenir de
 *  ce lieu (`Compagnie.aVu`). PUR. ADE II 28 l.46 */
export function avecLeRapport(s: Jeu, c: Compagnie, lieu: IdDeLieu, vues: Readonly<Record<IdDeCompagnie, BandeVue>>): Pick<Jeu, 'compagnies'> {
  const yeux = new Set(memesYeux(s, c).map((x) => x.id));
  const oubliees = new Set(bandesRappeleesA(s, c, lieu).map(({ bande }) => bande.id));
  return { compagnies: s.compagnies.map((x) => (!yeux.has(x.id) ? x : { ...x, aVu: { ...Object.fromEntries(Object.entries(x.aVu ?? {}).filter(([id]) => !oubliees.has(id))), ...vues } })) };
}

/** La compagnie `c` connaît-elle les membres de la compagnie `x` : elles ont le même joueur. PUR. */
export const montreSesMembres = (s: Jeu, c: Compagnie, x: Compagnie): boolean => memesYeux(s, c).some((y) => y.id === x.id);

/** Combien d'hommes la compagnie `c` compte à la compagnie `x`, qu'elle voit : ses hommes debout, ou, d'une partie qui ne les porte
 *  pas (`partieDeLaBande`), ceux dont elle se souvient. PUR. */
export const effectifEnVue = (s: Jeu, c: Compagnie, x: Compagnie): number =>
  hommesDebout(s, x.id) || (memesYeux(s, c).flatMap((y) => y.aVu?.[x.id] ?? []).sort((a, b) => b.minute - a.minute)[0]?.effectif ?? 0);

/** Les champs d'un fait du tour qui nomment une compagnie. */
const CHAMPS_DE_BANDE = ['compagnie', 'camps', 'compagnies', 'vainqueurs', 'vaincus', 'bande', 'proie', 'chasseur', 'auteur', 'pour'] as const;

/** Les ids des compagnies que nomme le fait du tour `fait` (`CHAMPS_DE_BANDE`). PUR. */
export const bandesDuFait = (fait: FaitDuTour): IdDeCompagnie[] =>
  CHAMPS_DE_BANDE.flatMap((champ) => [(fait as Partial<Record<string, unknown>>)[champ]].flat(3))
    .flatMap((x) => (typeof x === 'object' && x !== null && 'id' in x ? [String(x.id)] : []));

/** Les faits du tour qu'une bande garde pour elle, dite ou non en vue : elle seule les apprend. */
const FAITS_SECRETS: ReadonlySet<FaitDuTour['genre']> = new Set(['eclaireur', 'piste', 'plans-suivis', 'hommes-equipes']);

/** Le fait `fait` se passe-t-il hors de la vue de la compagnie `id` : il ne nomme que des bandes de la partie qu'elle ne voit pas
 *  (`regardDe`), la garde d'un lieu à part, ou il est le secret d'une autre (`FAITS_SECRETS`). PUR. */
export function horsDeSaVue(s: Jeu, id: IdDeCompagnie, fait: FaitDuTour): boolean {
  const c = compagnieParId(s, id);
  if (!c || !estVoilee(s, c)) return false;
  if (FAITS_SECRETS.has(fait.genre)) return !bandesDuFait(fait).some((x) => memesYeux(s, c).some((y) => y.id === x));
  const regard = regardDe(s, c);
  const bandes = bandesDuFait(fait).flatMap((x) => compagnieParId(s, x) ?? []).filter((x) => !x.garde);
  return bandes.length > 0 && !bandes.some((x) => regard(x).vue);
}
