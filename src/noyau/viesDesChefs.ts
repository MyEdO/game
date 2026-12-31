/**
 * LA VIE DES CHEFS EN PARTIE (MyEdO/game#7711) : qui est chef, d'un poste d'un lieu ou d'une compagnie que mène l'ordinateur, ce que la partie
 * constate de lui, et son compte à la clôture du tour (`engine/vieDeChef.ts`). AA 19 l.11
 */
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Combatant } from '../engine/types';
import type { Id } from '../data/schemas/grammaire/ref';
import { caractereDeChefSchema, type ConstatDuChef } from '../data/schemas/grammaire/jauge';
import { regle } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { t } from '../i18n';
import { POSTES_DU_LIEU, type PosteDuLieu } from '../engine/effectifs';
import { palierAtteint } from '../engine/jauges';
import { nomDe } from '../engine/nom';
import { avecLAvis, avecLeFait, estimeAFaire, loyauteDuChef, vieComptee, type VieDeChef } from '../engine/vieDeChef';
import { changerLaCompagnie, compagnieParId, designeLaCompagnie } from './compagnies';
import { meneurParmi } from './lieutenants';
import { chefDuPoste, factionDuTenant, nommerLeChef } from './garde';
import { sourceDeLaGraine } from './rollSeam';
import { deSansFenetre } from './testSansFenetre';
import { designeLeLieu, placeById } from './worldMap';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Le chef d'un poste d'un lieu. */
export interface ChefDuLieu { readonly lieu: IdDeLieu; readonly poste: PosteDuLieu }
/** Un chef : celui d'un poste d'un lieu, ou d'une compagnie que mène l'ordinateur. */
export type RefDeChef = ChefDuLieu | { readonly compagnie: IdDeCompagnie };

/** La règle de la loyauté des chefs est-elle en jeu. PUR. */
export const chefsLoyaux = (s: Partial<CatalogueDeLaPartie>): boolean => regle('loyaute-des-chefs', catalogueDu(s));

/** Le chef de la compagnie `c`, son capitaine si elle est franche, sinon celui qui mène ses lieutenants (`meneurParmi`), sinon son premier membre vivant ; nul ne vient d'une autre ; `undefined` : un joueur la mène, ou elle n'a pas de vie à elle : sans faction, garde d'un lieu,
 *  cachée, équipe d'un héros, expédition, réponse à un grief, prétendant à un lieu. PUR. */
export function chefDeLaCompagnie(c: Compagnie): Combatant | undefined {
  const { pilotage } = c;
  if (c.franche) return c.reserve.find((m) => m.heros.id === c.franche!.capitaine && !m.heros.dead)?.heros;
  if (!pilotage || c.faction === undefined || c.garde || c.cachee || pilotage.equipe || pilotage.expedition || pilotage.grief || pilotage.pretention) return undefined;
  const membres = c.reserve.map((m) => m.heros).filter((h) => h.gages?.detacheDe === undefined);
  return (c.lieutenants && meneurParmi(membres, c.lieutenants)) ?? membres.find((h) => !h.dead);
}

/** Le chef `ref` tel que la partie le connaît : son nom, sa vie, absente tant qu'elle n'est pas tirée ; `undefined` : nul ne tient ce poste, ou un héros. PUR. */
export function leChef(s: EnJeu, ref: RefDeChef): { nom: string; vie?: VieDeChef } | undefined {
  if ('compagnie' in ref) {
    const c = compagnieParId(s, ref.compagnie);
    const heros = c && chefDeLaCompagnie(c);
    return heros && { nom: nomDe(heros), ...(c.chef?.membre === heros.id ? { vie: c.chef.vie } : {}) };
  }
  const chef = chefDuPoste(s, ref.lieu, ref.poste);
  if (!chef || chef.heros || chef.vacantDepuis !== undefined) return undefined;
  return { nom: chef.nom ?? refLabel('creatures', { id: chef.id }, undefined, catalogueDu(s)), ...(chef.vie ? { vie: chef.vie } : {}) };
}

/** Les chefs du lieu `lieu`, un par poste au plus. PUR. */
export const chefsDuLieu = (s: EnJeu, lieu: IdDeLieu): ChefDuLieu[] =>
  POSTES_DU_LIEU.map((poste) => ({ lieu, poste })).filter((ref) => leChef(s, ref) !== undefined);

/** Tous les chefs de la partie, ceux des lieux dans l'ordre de la carte, puis ceux des compagnies. PUR. */
export const lesChefs = (s: EnJeu): RefDeChef[] => [
  ...(s.worldMap?.places ?? []).flatMap(({ id }) => chefsDuLieu(s, id)),
  ...s.compagnies.filter((c) => chefDeLaCompagnie(c)).map(({ id }) => ({ compagnie: id })),
];

/** La faction que servent les hommes du poste `poste` du lieu `lieu` : pour le Guet, celle qu'il nomme, sinon celle du tenant. PUR. */
export const factionDuPoste = (s: EnJeu, lieu: IdDeLieu, poste: PosteDuLieu): Id<'faction'> | undefined =>
  (poste === 'guet' ? placeById(s.worldMap!, lieu)?.guet?.faction?.id : undefined) ?? factionDuTenant(s, lieu);

/** La faction que sert le chef `ref` ; `undefined` : aucune. PUR. */
export const factionDuChef = (s: EnJeu, ref: RefDeChef): Id<'faction'> | undefined =>
  ('compagnie' in ref ? compagnieParId(s, ref.compagnie)?.faction : factionDuPoste(s, ref.lieu, ref.poste));

/** Le caractère d'un chef `ref` sans vie, tiré à la graine de la partie : ses dés ne dépendent pas de ceux qu'on a jetés avant. */
const caractereALaGraine = (s: EnJeu, ref: RefDeChef) => {
  const cle = 'compagnie' in ref ? chefDeLaCompagnie(compagnieParId(s, ref.compagnie)!)!.id : `${ref.lieu}/${ref.poste}/${leChef(s, ref)!.nom}`;
  return sourceDeLaGraine(`caractere-de-chef/${s.suiteDesBrouillons.graine}/${cle}`).parmi(caractereDeChefSchema.options, t('recrutement.caractere'))!;
};

/** Écrit la vie du chef `ref`, d'après celle qu'il a ou, sans elle, une vie neuve au caractère tiré à chances égales ; rien où il n'y a pas de chef, ou la règle éteinte. */
export function ecrireLaVie(get: Get, set: Set, ref: RefDeChef, f: (vie: VieDeChef) => VieDeChef): void {
  const chef = leChef(get(), ref);
  if (!chef || !chefsLoyaux(get())) return;
  const vie = f(chef.vie ?? { caractere: caractereALaGraine(get(), ref) });
  if ('poste' in ref) return nommerLeChef(get, set, ref.lieu, ref.poste, { ...chefDuPoste(get(), ref.lieu, ref.poste)!, vie });
  changerLaCompagnie(set, ref.compagnie, (c) => ({ ...c, chef: { membre: chefDeLaCompagnie(c)!.id, vie } }));
}

/** Le chef `ref` sert un nouveau maître : ce qu'il devait à l'ancien s'oublie. */
export function changerDeMaitre(get: Get, set: Set, ref: RefDeChef): void {
  if (leChef(get(), ref)?.vie) ecrireLaVie(get, set, ref, ({ jauges: _ancien, ...vie }) => vie);
}

/** Note chez le chef `ref` le constat `fait` envers qui il sert ; il se compte à la fin de la semaine. */
export const constater = (get: Get, set: Set, ref: RefDeChef, fait: ConstatDuChef): void =>
  ecrireLaVie(get, set, ref, (vie) => avecLeFait(vie, fait, get().gameTime, catalogueDu(get())));

/** Note chez le chef `ref` le constat `fait` envers la compagnie `compagnie`, si un joueur la mène. */
export function juger(get: Get, set: Set, ref: RefDeChef, compagnie: IdDeCompagnie, fait: ConstatDuChef): void {
  const c = compagnieParId(get(), compagnie);
  if (c && !c.pilotage && !c.garde) ecrireLaVie(get, set, ref, (vie) => avecLAvis(vie, compagnie, fait, get().gameTime, catalogueDu(get())));
}

/** Pose d'un coup l'estime du chef `ref` envers la compagnie `compagnie` : `score`, absent : sa base. */
export const poserLEstime = (get: Get, set: Set, ref: RefDeChef, compagnie: IdDeCompagnie, score?: number): void =>
  ecrireLaVie(get, set, ref, (vie) => estimeAFaire(vie, compagnie, score, get().gameTime, catalogueDu(get())));

/** Ce que la rencontre des camps `camps`, gagnée par le premier, fait à leurs chefs : victoire ou défaite, l'abandon d'une garde battue seule, l'avis de chacun sur
 *  les compagnies de la partie à ses côtés et en face. MyEdO/game#7711 */
export function jugerLaRencontre(get: Get, set: Set, camps: readonly (readonly IdDeCompagnie[])[]): void {
  const chefs = camps.map((camp) => camp.flatMap((id): RefDeChef[] => {
    const c = compagnieParId(get(), id);
    if (!c?.garde) return c ? [{ compagnie: id }] : [];
    return c.reserve.flatMap((m) => (m.chef && !m.heros.dead ? [{ lieu: c.position!.lieu, poste: m.chef }] : []));
  }));
  camps.forEach((camp, i) => {
    const seule = camp.length === 1 && compagnieParId(get(), camp[0])?.garde;
    for (const ref of chefs[i]) {
      constater(get, set, ref, i === 0 ? 'victoire' : 'defaite');
      if (i === 1 && seule) constater(get, set, ref, 'abandonne');
      if (i === 0) for (const id of camp) juger(get, set, ref, id, 'vaincuEnsemble');
      for (const id of camps[1 - i]) juger(get, set, ref, id, 'combattu');
    }
  });
}

/** Compte à la clôture d'un tour la vie de tous les chefs (`vieComptee`), dés du monde en silence, et dit au journal chaque palier de loyauté qu'un chef atteint. */
export function compterLesChefs(get: Get, set: Set): void {
  if (!chefsLoyaux(get())) return;
  for (const ref of lesChefs(get())) {
    const s = get(), cat = catalogueDu(s);
    const avant = loyauteDuChef(leChef(s, ref)?.vie, cat).score;
    ecrireLaVie(get, set, ref, (vie) => vieComptee(vie, s.gameTime, deSansFenetre, (id) => compagnieParId(s, id) !== undefined, cat));
    const { nom, vie } = leChef(get(), ref)!;
    const { jauge, score } = loyauteDuChef(vie, cat);
    const palier = palierAtteint(jauge, avant, score);
    if (palier) s.ecrireAuJournal({ sorte: 'tour', fait: { genre: 'loyaute-d-un-chef', numero: s.tourDeCampagne!.numero, chef: nom, ...ouEstLeChef(s, ref), palier: { id: palier.id, nom: palier.label } } });
  }
}

/** Où commande le chef `ref`, pour le journal : son lieu et son poste, ou sa compagnie. PUR. */
export const ouEstLeChef = (s: EnJeu, ref: RefDeChef) =>
  ('compagnie' in ref ? { compagnie: designeLaCompagnie(s, ref.compagnie) } : { lieu: designeLeLieu(s.worldMap, ref.lieu), poste: ref.poste });
