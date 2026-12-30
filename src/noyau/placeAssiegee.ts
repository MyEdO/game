/**
 * UNE PLACE ASSIÉGÉE (MyEdO/game#7708), sous la règle optionnelle `affamer-une-place` : qui campe devant un lieu clos, qui le
 * défend, si le siège ferme ses routes, et ce que sa garnison peut encore tenir. AA 21 l.261-263
 */
import { catalogueDu } from '../engine/catalogueDu';
import { joursParSemaine } from '../engine/clock';
import { nombreDHommes, troupesDe } from '../engine/effectifs';
import { ligneDeValeur } from '../engine/reglesChiffrees';
import { tailleDuProfil } from '../data/schemas/catalogue/porteurs';
import { effectiveSize } from '../engine/size';
import { JOURS_DE_RESERVE, passeLesMurs, resistanceDe, rationsDe, tailleDeLaPorte, tiendraJusquALaFaim } from '../engine/siegeDUnePlace';
import { currentSeason } from '../engine/travelStages';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { EffectSource, ModLine } from '../engine/types';
import { entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { memoParIdentite } from '../lib/memoParIdentite';
import { captifsEnJeu } from './captifs';
import { compagnieParId, effectifDeLaCompagnie, enLice, estDUnJoueur, hommesDebout, membresDebout } from './compagnies';
import { effetsDesConstructions, enceinteDuLieu } from './constructionsDuLieu';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import { estEnferme } from './etatsDesLieux';
import { aUnComplice } from './renseignement';
import { commandeLePoste, gardeDuLieu, hommesDuLieuEntier, tenantEnPersonne } from './garde';
import { seBattent } from './hostilites';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { forceLEnceinte, machinesDe } from './monde/machinesDeSiege';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import type { Scene } from './monde/scene';
import { nombreDeRefugies } from './refugies';
import { placeById } from './worldMap';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** La règle du siège, enjeu de ses Tests et source de ses lignes. */
export const REGLE_DU_SIEGE = { kind: 'regle', id: 'affamer-une-place' } as const satisfies EffectSource;

/** Ce que vaut un défenseur derrière son enceinte (`enceinteDuLieu`), en assaillants que ses murs arrêtent. Valeur maison du
 *  tour. MyEdO/game#7566 ; MyEdO/game#7632 */
const ASSAILLANTS_PAR_DEFENSEUR = 2;

/** Les machines de siège des compagnies `ids` (`machinesDe`). PUR. */
export const machinesDesCompagnies = (s: Jeu, ids: readonly IdDeCompagnie[]) => machinesDe(s.possessions, ids.flatMap((id) => effectifDeLaCompagnie(s, id)));

/** Les compagnies `ids`, de `debout` hommes, ont-elles de quoi forcer une enceinte (`forceLEnceinte`). PUR. */
const forceLEnceinteDe = (s: EnJeu, ids: readonly IdDeCompagnie[], debout: number): boolean =>
  forceLEnceinte(machinesDesCompagnies(s, ids), debout, catalogueDu(s));

/** Les structures posées aux arêtes d'une scène. PUR. */
const structuresDe = memoParIdentite((scene: Scene) => (scene.walls ?? []).flatMap((w) => (w.structure === undefined ? [] : [w.structure])));

/** Les hommes debout des compagnies `ids` que n'arrêtent pas les murs du lieu `lieu` (`passeLesMurs`), dont la porte est celle de sa scène d'assaut. PUR. */
const hommesQuiPassentLesMurs = (s: EnJeu, ids: readonly IdDeCompagnie[], lieu: IdDeLieu): number => {
  const cat = catalogueDu(s);
  const enceinte = enceinteDuLieu(s, placeById(s.worldMap!, lieu));
  const scene = enceinte && sceneAuteurDuRegistre(enceinte.id);
  const porte = scene && tailleDeLaPorte(structuresDe(scene), cat);
  return ids.reduce((n, id) => n + membresDebout(s, id).filter((h) => passeLesMurs({ traits: h.traits, size: effectiveSize(h.size) }, porte, cat)).length
    + troupesDe(compagnieParId(s, id)?.effectif).reduce((m, t) => {
      const profil = garanti(entreeDe('creatures', t.id, cat), t.id, 'profil de la troupe');
      return m + (passeLesMurs({ traits: profil.traits, size: tailleDuProfil(profil, cat) }, porte, cat) ? t.nombre : 0);
    }, 0), 0);
};

/** Ce que vaut un défenseur du lieu `lieu` derrière son enceinte contre les compagnies `ids`, en assaillants : un, si elles ont de quoi la forcer (`forceLEnceinteDe`) ; sinon plus d'un, à
 *  mesure de la part d'entre eux que ses murs arrêtent, jusqu'à `ASSAILLANTS_PAR_DEFENSEUR`. PUR. MyEdO/game#6075 */
export function poidsDerriereLesMurs(s: EnJeu, ids: readonly IdDeCompagnie[], lieu: IdDeLieu): number {
  const debout = ids.reduce((n, id) => n + hommesDebout(s, id), 0);
  if (forceLEnceinteDe(s, ids, debout)) return 1;
  return debout ? ASSAILLANTS_PAR_DEFENSEUR - ((ASSAILLANTS_PAR_DEFENSEUR - 1) * hommesQuiPassentLesMurs(s, ids, lieu)) / debout : ASSAILLANTS_PAR_DEFENSEUR;
}

/** Les hommes debout des compagnies `cs`. PUR. */
export const hommesDuCamp = (s: Jeu, cs: readonly Compagnie[]): number => cs.reduce((n, c) => n + hommesDebout(s, c.id), 0);

/** Une place assiégée : sa garde, les compagnies de son camp qui s'y trouvent, et les camps qui l'assiègent, deux compagnies qui se
 *  battent l'une avec l'autre n'étant jamais du même. */
export interface PlaceAssiegee { readonly lieu: IdDeLieu; readonly garde: Compagnie; readonly defenseurs: readonly Compagnie[]; readonly camps: readonly (readonly Compagnie[])[] }

/** Le siège du lieu clos `lieu` : les compagnies en lice (`enLice`) qui s'y tiennent et se battraient avec sa garde ; `undefined` : aucune, ou
 *  la règle est éteinte. PUR. */
export function placeAssiegee(s: EnJeu, lieu: IdDeLieu): PlaceAssiegee | undefined {
  if (!regle(REGLE_DU_SIEGE.id, catalogueDu(s)) || !s.worldMap || !enceinteDuLieu(s, placeById(s.worldMap, lieu))) return undefined;
  const presentes = s.compagnies.filter((c) => c.position?.lieu === lieu && !c.garde && enLice(s, c));
  const garde = presentes.length ? gardeDuLieu(s, lieu) : undefined;
  if (!garde) return undefined;
  const battent = seBattent(s);
  const contre = (a: Compagnie, b: Compagnie) => battent(a, b, { lieu });
  const assiegeantes = presentes.filter((c) => contre(c, garde));
  if (!assiegeantes.length) return undefined;
  const camps: Compagnie[][] = [];
  for (const c of assiegeantes) {
    const camp = camps.find((cs) => !cs.some((d) => contre(c, d)));
    if (camp) camp.push(c);
    else camps.push([c]);
  }
  return { lieu, garde, camps, defenseurs: presentes.filter((c) => !assiegeantes.includes(c) && assiegeantes.some((a) => contre(c, a))) };
}

/** Les hommes de la place `p` : ceux de sa garde et des compagnies de son camp. PUR. */
export const hommesDeLaPlace = (s: Jeu, { garde, defenseurs }: Pick<PlaceAssiegee, 'garde' | 'defenseurs'>): number => nombreDHommes(garde.effectif) + hommesDuCamp(s, defenseurs);

/** Le camp qui ferme les routes de la place `p` : le premier dont les hommes valent les siens (`hommesDeLaPlace`). PUR. */
export const campQuiEnferme = (s: Jeu, p: PlaceAssiegee): readonly Compagnie[] | undefined => p.camps.find((camp) => hommesDuCamp(s, camp) >= hommesDeLaPlace(s, p));

/** Celle qui parle pour le camp `camp` : la première à compter le plus d'hommes debout. PUR. */
export const meneurDuCamp = (s: Jeu, camp: readonly Compagnie[]): Compagnie => camp.reduce((a, b) => (hommesDebout(s, b.id) > hommesDebout(s, a.id) ? b : a));

/** La compagnie `c` peut-elle assaillir (`OrdreDeCampagne`) : elle assiège la place où elle se tient, ou la défend. PUR. */
export function peutAssaillir(s: EnJeu, c: Compagnie): boolean {
  const p = c.position ? placeAssiegee(s, c.position.lieu) : undefined;
  return !!p && [...p.defenseurs, ...p.camps.flat()].some((d) => d.id === c.id);
}

/** Ce qu'un siège refuse à la compagnie `id`, qui va du lieu `de` au lieu `a` : sortir d'une place enfermée qu'elle défend ; entrer dans une autre, hors de qui s'y bat avec l'un
 *  des camps ; `null` : ses routes lui sont ouvertes. PUR. */
export function refusDuSiege(s: EnJeu, id: IdDeCompagnie, de: IdDeLieu, a: IdDeLieu): RaisonDuRefus | null {
  if (!estEnferme(s, de) && !estEnferme(s, a)) return null;
  const c = garanti(compagnieParId(s, id), id, 'compagnie en marche');
  if (estEnferme(s, de) && placeAssiegee(s, de)?.defenseurs.some((d) => d.id === id)) return { motif: 'enfermee', compagnie: dataLabel(c.label) };
  const p = estEnferme(s, a) ? placeAssiegee(s, a) : undefined;
  if (!p) return null;
  const battent = seBattent(s);
  return [p.garde, ...p.camps.flat()].some((x) => battent(c, x, { lieu: a })) ? null : { motif: 'placeFermee', lieu: dataLabel(placeById(s.worldMap!, a)!.label) };
}

/** Les compagnies en marche vers la place `p` pour la délivrer du camp `camp` : elles s'y battent avec lui, et pas avec la garde. PUR. */
export function secoursEnMarche(s: EnJeu, p: PlaceAssiegee, camp: readonly Compagnie[]): Compagnie[] {
  const battent = seBattent(s);
  return s.compagnies.filter((c) => s.tourDeCampagne?.trajets[c.id]?.vers.lieu === p.lieu && enLice(s, c)
    && !battent(c, p.garde, { lieu: p.lieu }) && camp.some((a) => battent(c, a, { lieu: p.lieu })));
}

/** Ce que valent les compagnies `camp` contre `defenseurs` hommes derrière l'enceinte du lieu `lieu` : leurs hommes debout pour un défenseur, à son poids (`poidsDerriereLesMurs`). PUR. */
export const rapportAuxMurs = (s: EnJeu, camp: readonly Compagnie[], defenseurs: number, lieu: IdDeLieu): number =>
  hommesDuCamp(s, camp) / (defenseurs * poidsDerriereLesMurs(s, camp.map((c) => c.id), lieu));

/** Les hommes pour qui le lieu `lieu` a des vivres, tous postes et travaux compris (`hommesDuLieuEntier`), hors des réfugiés qu'il abrite. PUR. */
export const hommesANourrir = (s: Pick<Jeu, 'worldMap' | 'postesDesLieux'>, lieu: IdDeLieu): number => nombreDHommes(hommesDuLieuEntier(s, lieu)) - nombreDeRefugies(s, lieu);

/** Les jours de vivres que garde le lieu clos `lieu` : ceux de toute place, et ceux de ses constructions (`effetsDesConstructions`). PUR. EERC 103 l.29 */
export const reserveDuLieu = (s: EnJeu, lieu: IdDeLieu): number => JOURS_DE_RESERVE + effetsDesConstructions(s, placeById(s.worldMap!, lieu)!, 'vivres');

/** Les bouches du lieu `lieu` que défendent les compagnies `defenseurs` : ses hommes, ses réfugiés, elles et ses captifs. PUR. */
export const bouchesDuLieu = (s: EnJeu, lieu: IdDeLieu, defenseurs: readonly Compagnie[]): number =>
  hommesANourrir(s, lieu) + nombreDeRefugies(s, lieu) + hommesDuCamp(s, defenseurs) + captifsEnJeu(s).reduce((n, c) => n + (c.lieu === lieu && c.gardien === undefined ? c.nombre : 0), 0);

/** Ce que tient encore la place `p` devant le camp `camp`, en jours (`resistanceDe`). PUR. */
export function resistanceDeLaPlace(s: EnJeu, p: PlaceAssiegee, camp: readonly Compagnie[]): number {
  const defenseurs = hommesDeLaPlace(s, p);
  const secours = secoursEnMarche(s, p, camp);
  return resistanceDe(s.postesDesLieux[p.lieu]?.vivres, {
    hommes: hommesANourrir(s, p.lieu), bouches: bouchesDuLieu(s, p.lieu, p.defenseurs), reserve: reserveDuLieu(s, p.lieu),
    secours: secours.length > 0 && defenseurs + hommesDuCamp(s, secours) >= hommesDuCamp(s, camp),
    intenable: rapportAuxMurs(s, camp, defenseurs, p.lieu) >= 1,
  });
}

/** La compagnie d'un joueur qui commande la garnison du lieu `lieu` où elle se tient : elle le tient, ou un de ses héros en est le chef ; `undefined` : la garnison
 *  ne répond que d'elle-même. PUR. */
export const commandantDeLaGarnison = (s: EnJeu, lieu: IdDeLieu): Compagnie | undefined =>
  s.compagnies.find((c) => c.position?.lieu === lieu && estDUnJoueur(c) && (tenantEnPersonne(s, lieu, c) || commandeLePoste(s, lieu, 'garnison', c)));

/** La compagnie `c` croit-elle avoir de quoi enfermer le lieu clos `lieu`, que garderaient `garde` hommes et que défendent `defenseurs`, jusqu'à la faim
 *  (`tiendraJusquALaFaim`), les vivres au plein, avec celles de son camp qui y campent. PUR. */
export function pourraitAffamer(s: EnJeu, c: Compagnie, lieu: IdDeLieu, garde: number, defenseurs: number): boolean {
  const cat = catalogueDu(s);
  if (!regle(REGLE_DU_SIEGE.id, cat) || !enceinteDuLieu(s, placeById(s.worldMap!, lieu)) || garde === 0) return false;
  const battent = seBattent(s);
  const allies = placeAssiegee(s, lieu)?.camps.find((camp) => !camp.some((d) => battent(c, d, { lieu }))) ?? [];
  const jours = Math.floor(rationsDe(undefined, garde, reserveDuLieu(s, lieu)) / Math.max(garde, defenseurs));
  return tiendraJusquALaFaim({
    assiegeants: hommesDuCamp(s, [...allies.filter((d) => d.id !== c.id), c]), defenseurs, jours, hiver: currentSeason(s.gameTime, cat) === 'hiver', parSemaine: joursParSemaine(cat),
  });
}

/** Ce que l'IA fait devant la place où campe la compagnie `c` : elle assaille si son camp vaut la garde derrière son enceinte
 *  (`rapportAuxMurs`), ou sans elle si un complice lui en ouvre la porte (`aUnComplice`) ; sinon elle attend, tant que son camp l'enferme et que des secours plus forts que lui n'approchent pas ; elle
 *  assaille alors à `rapportMin`, et à défaut lève le siège. `undefined` : elle n'assiège rien. PUR. AA 21 l.261-263 ; valeur maison */
export function conduiteDuSiege(s: EnJeu, c: Compagnie, rapportMin: number): 'assaillir' | 'tenir' | 'lever' | undefined {
  const p = c.position ? placeAssiegee(s, c.position.lieu) : undefined;
  const camp = p?.camps.find((cs) => cs.some((d) => d.id === c.id));
  if (!p || !camp) return undefined;
  const defenseurs = hommesDeLaPlace(s, p);
  const rapport = aUnComplice(s, p.lieu, camp.map((d) => d.id)) ? hommesDuCamp(s, camp) / defenseurs : rapportAuxMurs(s, camp, defenseurs, p.lieu);
  if (rapport >= 1) return 'assaillir';
  const hommes = hommesDuCamp(s, camp);
  const secours = secoursEnMarche(s, p, camp);
  if (hommes >= defenseurs && !(secours.length && defenseurs + hommesDuCamp(s, secours) > hommes)) return 'tenir';
  return rapport >= rapportMin ? 'assaillir' : 'lever';
}

/** La compagnie `c` de l'IA, prise au siège, a-t-elle avec les siens de quoi battre les camps qui l'assiègent. PUR. */
export function peutSortir(s: EnJeu, c: Compagnie): boolean {
  const p = c.position ? placeAssiegee(s, c.position.lieu) : undefined;
  return !!p?.defenseurs.some((d) => d.id === c.id) && hommesDeLaPlace(s, p) >= hommesDuCamp(s, p.camps.flat());
}

/** Ce que la faim ajoute aux Tests de Puissance d'un camp dont sont les compagnies `ids` : la ligne de sa garde affamée, retenue par son chef ou non ; vide
 *  sinon. PUR. ADE II 27 l.42 */
export function lignesDeLaFaim(s: EnJeu, ids: readonly IdDeCompagnie[]): ModLine[] {
  return ids.flatMap((id) => {
    const c = compagnieParId(s, id);
    const vivres = c?.garde && c.position ? s.postesDesLieux[c.position.lieu]?.vivres : undefined;
    const ligne = vivres?.faim ? ligneDeValeur(REGLE_DU_SIEGE.id, vivres.tenueJusquA === undefined ? 'vivres-epuises' : 'garnison-affamee', {}, catalogueDu(s)) : undefined;
    return ligne ? [ligne] : [];
  });
}
