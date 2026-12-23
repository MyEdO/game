/** Les gestes d'une rencontre de l'Atelier des PNJ : lire ses deux camps en lignes d'exemplaires égaux, y ajouter, régler
 *  un nombre, changer de camp ou de terrain, y tirer une bande au hasard sous un danger, dire sa mesure. Une rencontre est
 *  sa scène : chaque geste rend une rencontre neuve, écrite par la session d'édition de sa scène
 *  (`editionDeLaRencontre`). MyEdO/game#7507, MyEdO/game#6553 */
import { jsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import { editer, findTierEntry, makeRNG } from '../../src/noyau';
import {
  auNomFixe,
  editionDeLaRencontre,
  libelleDe,
  nomme,
  personnageDuProfil,
  sceneEditee,
  sousTitreDOffice,
  type Equipe,
  type MesureDeLaRencontre,
  type Scene,
  type SceneEntity,
} from './atelier';
import type { RencontreGardee } from './mesPnj';
import { faceALAutreCamp, poser, type Ancrage, type APoser } from './pose';
import { candidatsDuMilieu, tirerUneBande, valeurDuCamp, valeurDUnGroupeNeuf } from './tirage';

/** Ce qu'un geste rend : la rencontre, et le refus de chaque pose manquée. */
export interface Resultat { rencontre: RencontreGardee; refus: string[] }
/** Une ligne d'un camp : ses exemplaires égaux (`cleDe`), dans l'ordre où ils sont entrés dans la rencontre. */
export interface Ligne { ids: string[]; nom: string; sousTitre: string; nombre: number }
/** Un membre de la rencontre à lancer : l'entité de la scène, et son appartenance. */
export interface Enrole { entite: SceneEntity; membre: NonNullable<Scene['encounters'][number]['members']>[number] }

/** Le camp de l'enrôlé, ennemi d'office. */
export const campDe = ({ membre }: Enrole): Equipe => membre.side ?? 'ennemi';

/** Les membres de la rencontre à lancer de `r`, dans l'ordre où ils y sont entrés. */
export function membresDe({ scene, combat }: RencontreGardee): Enrole[] {
  const entites = new Map(scene.entities.map((e) => [e.id, e]));
  return (scene.encounters.find((enc) => enc.id === combat)?.members ?? []).flatMap((membre) => {
    const entite = entites.get(membre.entityId.id);
    return entite ? [{ entite, membre }] : [];
  });
}

/** Le premier `<base> <n>` que `noms` ne porte pas, `n` compté depuis 1. MyEdO/game#5817 */
export function numerote(base: string, noms: ReadonlySet<string>): string {
  let n = 1;
  while (noms.has(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}
/** Le nom `nom` sans le numéro que `numerote` lui donne. */
const sansNumero = (nom: string): string => nom.replace(/ \d+$/, '');

/** Ce que deux exemplaires d'un PNJ ont d'égal : l'entité hors son id, sa case, son étage et son numéro. */
function pnjDe({ id: _i, pos: _p, z: _z, label, ...entite }: SceneEntity) {
  return { entite, nom: label && sansNumero(label) };
}
/** Ce que deux exemplaires d'une ligne ont d'égal : le PNJ (`pnjDe`) et son appartenance, pilotage compris. */
function cleDe(x: Enrole): string {
  const { entityId: _e, ...membre } = x.membre;
  return jsonCanonique({ ...pnjDe(x.entite), membre: { ...membre, side: campDe(x) } });
}

/** Vrai si la rencontre à lancer de `r` tient, à l'un ou l'autre camp, un exemplaire de `ent` (`pnjDe`) ou un membre de
 *  son nom. */
export const tientDeja = (r: RencontreGardee, ent: SceneEntity): boolean => membresDe(r).some(({ entite }) =>
  (ent.label !== undefined && entite.label === ent.label) || jsonCanonique(pnjDe(entite)) === jsonCanonique(pnjDe(ent)));

/** Les membres du camp `camp` de `r`, réunis par ligne (`cleDe`). */
function lignesDe(r: RencontreGardee, camp: Equipe): Enrole[][] {
  const lignes = new Map<string, Enrole[]>();
  for (const m of membresDe(r)) if (campDe(m) === camp) lignes.set(cleDe(m), [...(lignes.get(cleDe(m)) ?? []), m]);
  return [...lignes.values()];
}

/** La ligne de `r` qui tient l'exemplaire d'id `id`. */
const ligneDe = (r: RencontreGardee, id: string): Enrole[] =>
  (['allie', 'ennemi'] as const).flatMap((camp) => lignesDe(r, camp)).find((l) => l.some((m) => m.entite.id === id))!;

/** Le nom d'une ligne de `nombre` exemplaires de `ent` : son nom, sans numéro à plusieurs ; sans nom, celui de son profil. */
function nomDeLaLigne(ent: SceneEntity, nombre: number): string {
  if (ent.label) return nombre > 1 ? sansNumero(ent.label) : ent.label;
  return ent.creature ? libelleDe('creatures', ent.creature.id) : auNomFixe(ent).label ?? ent.id;
}

/** Les deux camps de la rencontre à lancer de `r` : leurs lignes et leur valeur (`valeurDuCamp`). */
export function lireLaRencontre(r: RencontreGardee): Record<Equipe, { lignes: Ligne[]; valeur: number }> {
  const lire = (camp: Equipe) => ({
    lignes: lignesDe(r, camp).map((l): Ligne => ({
      ids: l.map((m) => m.entite.id), nom: nomDeLaLigne(l[0].entite, l.length), sousTitre: sousTitreDOffice(l[0].entite), nombre: l.length,
    })),
    valeur: valeurDuCamp(r.scene, r.combat, camp),
  });
  return { allie: lire('allie'), ennemi: lire('ennemi') };
}

/** `fois` exemplaires de `ent` à poser parmi les personnages de `scene` : chaque nommé son nom, numéroté s'il est pris ;
 *  un profil sans nom le reste, le combat lui en tire un. */
function exemplaires(scene: Scene, ent: SceneEntity, fois: number): APoser[] {
  const { label } = ent;
  if (!label) return [{ entite: ent, fois }];
  const base = sansNumero(label);
  const noms = new Set(scene.entities.flatMap((e) => (e.label ? [e.label] : [])));
  return Array.from({ length: fois }, () => {
    const nom = noms.has(label) ? numerote(base, new Set([...noms, `${base} 1`])) : label;
    noms.add(nom);
    return { entite: nomme(ent, nom), fois: 1 };
  });
}

/** `r` où chaque PNJ `aPoser` est posé autant de fois qu'il le dit au camp `camp`, à côté de sa ligne s'il en a une,
 *  sinon face à l'autre camp ; allié et `ia`, tenu par l'IA. Rend aussi les ids posés. */
function poserAuCamp(r: RencontreGardee, camp: Equipe, aPoser: readonly (APoser & { ia?: boolean })[]): Resultat & { ids: string[] } {
  let rencontre = r;
  const ids: string[] = [];
  const refus: string[] = [];
  for (const { entite: brute, fois, ia } of aPoser) {
    const entite = nomme(brute, brute.label ?? '');
    const cle = cleDe({ entite, membre: { entityId: { id: entite.id }, side: camp, ...(ia ? { ai: true } : {}) } });
    const voisin = lignesDe(rencontre, camp).find((l) => cleDe(l[0]) === cle)?.slice(-1)[0].entite.pos;
    const ancrage: Ancrage = voisin ? () => voisin : faceALAutreCamp;
    const posee = poser(editionDeLaRencontre(r.nom, rencontre.scene), exemplaires(rencontre.scene, entite, fois), { combat: rencontre.combat, camp, ancrage });
    const session = !ia ? posee.session : posee.ids.reduce((s, id) =>
      editer(editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id } }), { geste: 'membre', patch: { rencontre: posee.combat, camp, ia } }), posee.session);
    rencontre = { ...rencontre, scene: sceneEditee(session), combat: posee.combat };
    ids.push(...posee.ids);
    if (posee.ids.length < fois) refus.push(`${nomDeLaLigne(entite, fois)} : posé ${posee.ids.length} fois sur ${fois}, faute de place`);
  }
  return { rencontre, refus, ids };
}

/** `r` sans les exemplaires d'ids `ids` ; la rencontre à lancer reste, même vide. */
function sansLesExemplaires(r: RencontreGardee, ids: readonly string[]): RencontreGardee {
  const session = ids.reduce((s, id) => editer(editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id } }), { geste: 'supprimer' }), editionDeLaRencontre(r.nom, r.scene));
  return { ...r, scene: sceneEditee(session) };
}

/** `r` où le PNJ `entite` entre `fois` fois au camp `camp`, dans sa ligne s'il y est déjà. */
export function ajouter(r: RencontreGardee, camp: Equipe, entite: SceneEntity, fois: number): Resultat {
  const { rencontre, refus } = poserAuCamp(r, camp, [{ entite, fois }]);
  return { rencontre, refus };
}

/** `r` où la ligne de l'exemplaire `id` en compte `nombre` : les neufs posés à côté du dernier, les derniers entrés
 *  retirés d'abord ; à zéro, la ligne part. */
export function reglerLeNombre(r: RencontreGardee, id: string, nombre: number): Resultat {
  const ligne = ligneDe(r, id);
  if (nombre <= ligne.length) return { rencontre: sansLesExemplaires(r, ligne.slice(nombre).map((m) => m.entite.id)), refus: [] };
  const { rencontre, refus } = poserAuCamp(r, campDe(ligne[0]), [{ entite: ligne[0].entite, fois: nombre - ligne.length, ia: ligne[0].membre.ai }]);
  return { rencontre, refus };
}

/** `r` où la ligne de l'exemplaire `id` passe au camp `camp`, chacun sur sa case. */
export function changerDeCamp(r: RencontreGardee, id: string, camp: Equipe): Resultat {
  const session = ligneDe(r, id).reduce((s, { entite }) =>
    editer(editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id: entite.id } }), { geste: 'membre', patch: { rencontre: r.combat, camp } }), editionDeLaRencontre(r.nom, r.scene));
  return { rencontre: { ...r, scene: sceneEditee(session) }, refus: [] };
}

/** `r` sur le terrain `terrain`, ses lignes reposées, les alliés d'abord ; `r` telle quelle si aucune n'y tient. */
export function changerDeTerrain(r: RencontreGardee, terrain: Omit<RencontreGardee, 'nom'>): Resultat {
  let rencontre: RencontreGardee = { nom: r.nom, ...terrain };
  const refus: string[] = [];
  for (const camp of ['allie', 'ennemi'] as const) {
    const posee = poserAuCamp(rencontre, camp, lignesDe(r, camp).map((l) => ({ entite: l[0].entite, fois: l.length, ia: l[0].membre.ai })));
    rencontre = posee.rencontre;
    refus.push(...posee.refus);
  }
  if (membresDe(r).length && !membresDe(rencontre).length) return { rencontre: r, refus: ['Personne ne tient sur ce terrain : la rencontre garde le sien.'] };
  return { rencontre, refus };
}

/** Les dangers d'une rencontre : la part de la valeur des alliés que vise une bande tirée, et la part des combats
 *  gagnés par les alliés à partir de laquelle une mesure se lit ainsi. Valeurs d'adaptation de l'atelier, calées par
 *  `mesurerLaRencontre`. MyEdO/game#7507 */
export const DANGERS = [
  { id: 'facile', libelle: 'Facile', part: 0.4, seuil: 0.7 },
  { id: 'equilibree', libelle: 'Équilibrée', part: 0.7, seuil: 0.5 },
  { id: 'difficile', libelle: 'Difficile', part: 1, seuil: 0.3 },
  { id: 'mortelle', libelle: 'Mortelle', part: 1.5, seuil: 0 },
] as const;
export type Danger = (typeof DANGERS)[number]['id'];

/** L'effectif le plus grand d'une bande tirée : valeur d'adaptation de l'atelier. */
const EFFECTIF_MAX = 12;

/** Les exemplaires posés par un tirage, tels qu'il les a laissés : tout geste qui en touche un en écrit un neuf, et un id
 *  libéré puis repris désigne un autre objet. Elle vit le temps de la page : relue d'un document, elle ne reconnaît plus
 *  personne, et rien ne se retire. */
export type MemoireDuTirage = readonly Enrole[];

/** Ceux de la mémoire `memoire` que personne n'a touchés dans `r`. */
export const intactsDuTirage = (r: RencontreGardee, memoire: MemoireDuTirage): Enrole[] =>
  membresDe(r).filter((m) => memoire.some((p) => p.entite === m.entite && p.membre === m.membre));

/** La valeur que vise un tirage au danger `danger` : celle des alliés de `r`, sinon d'un groupe neuf tiré sur `graine`,
 *  à la part du danger. */
export function viseeDuTirage(r: RencontreGardee, danger: Danger, graine: number): { valeur: number; source: 'campDEnFace' | 'groupeNeuf' } {
  const enFace = valeurDuCamp(r.scene, r.combat, 'allie');
  return { valeur: (enFace || valeurDUnGroupeNeuf(graine)) * DANGERS.find((d) => d.id === danger)!.part, source: enFace ? 'campDEnFace' : 'groupeNeuf' };
}

/** Ce qu'un tirage a visé (`viseeDuTirage`) et tiré : la bande, chaque profil et son effectif. */
export interface Tirage extends Resultat { visee: ReturnType<typeof viseeDuTirage>; bande: ReturnType<typeof tirerUneBande>; memoire: MemoireDuTirage }

/** `r` où une bande tirée au milieu `lieu` entre chez les ennemis (`tirerUneBande`), à la place des exemplaires de
 *  `precedent` que personne n'a touchés ; sans bande, ou sans place pour elle, `r` et `precedent` tels quels. */
export function tirer(r: RencontreGardee, { lieu, danger, graine }: { lieu: string; danger: Danger; graine: number }, precedent: MemoireDuTirage = []): Tirage {
  const visee = viseeDuTirage(r, danger, graine);
  const bande = tirerUneBande(makeRNG(graine), candidatsDuMilieu(lieu), { valeur: visee.valeur, effectifMax: EFFECTIF_MAX });
  if (!bande.length) return { rencontre: r, refus: [`Aucun profil de ce lieu ne vaut ${Math.floor(visee.valeur)} ou moins.`], visee, bande, memoire: precedent };
  const { rencontre, refus, ids } = poserAuCamp(sansLesExemplaires(r, intactsDuTirage(r, precedent).map((m) => m.entite.id)), 'ennemi', bande.map((b) => ({ entite: personnageDuProfil(b.profil), fois: b.effectif })));
  if (!ids.length) return { rencontre: r, refus, visee, bande, memoire: precedent };
  return { rencontre, refus, visee, bande, memoire: membresDe(rencontre).filter((m) => ids.includes(m.entite.id)) };
}

/** La mesure `m` d'une rencontre sur l'échelle des dangers (`DANGERS`), par la part de ses combats que les alliés
 *  gagnent : son danger, le nom qu'il porte, et une phrase. */
export function lireLaMesure(m: MesureDeLaRencontre): { danger: Danger; libelle: string; phrase: string } {
  const { id, libelle } = findTierEntry(DANGERS, m.victoires / m.combats)!;
  return { danger: id, libelle, phrase: `Sur ${m.combats} combat${m.combats > 1 ? 's' : ''}, vos alliés ${m.victoires ? `en gagnent ${m.victoires}` : 'n’en gagnent aucun'}.` };
}

/** Le refus du nom `nom` pour une rencontre à côté de `autres` : vide, ou déjà pris ; `undefined` s'il convient. */
export function refusDuNom(nom: string, autres: readonly RencontreGardee[]): string | undefined {
  if (!nom) return 'Une rencontre porte un nom.';
  return autres.some((r) => r.nom === nom) ? `« ${nom} » est déjà le nom d’une autre rencontre.` : undefined;
}

/** `rencontres` où celle de nom `de` prend le nom `vers`, son bilan la suivant dans `bilans` ; ou le refus de ce nom
 *  (`refusDuNom`). MyEdO/game#7507 */
export function renommer<Bilan>(rencontres: readonly RencontreGardee[], bilans: ReadonlyMap<string, Bilan>, de: string, vers: string): { rencontres: RencontreGardee[]; bilans: Map<string, Bilan> } | { refus: string } {
  const nom = vers.trim();
  const refus = refusDuNom(nom, rencontres.filter((r) => r.nom !== de));
  if (refus) return { refus };
  return {
    rencontres: rencontres.map((r) => (r.nom === de ? { ...r, nom } : r)),
    bilans: new Map([...bilans].map(([cle, bilan]) => [cle === de ? nom : cle, bilan])),
  };
}
