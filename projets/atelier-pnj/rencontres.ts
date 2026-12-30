/** Les gestes d'une rencontre de l'Atelier des PNJ : lire ses deux camps en lignes d'exemplaires égaux, y ajouter, régler
 *  un nombre, changer de camp ou de terrain, y tirer une bande au hasard sous un danger, dire sa mesure. Une rencontre est
 *  sa scène : chaque geste rend une rencontre neuve, écrite par la session d'édition de sa scène
 *  (`editionDeLaRencontre`). MyEdO/game#7507, MyEdO/game#6553 */
import type { IssueDuCombat } from '../../src/hote/combat';
import { pluriel } from '../../src/i18n';
import { jsonCanonique } from '../../src/lib/jsonCanonique.mjs';
import { numerote } from '../../src/lib/numerote';
import { editer, EFFECTIF_MAX, findTierEntry, sourceDeLaGraine, tirerUneBande, type Bande } from '../../src/noyau';
import {
  auNomFixe,
  editionDeLaRencontre,
  libelleDe,
  memePersonne,
  nomme,
  personnageDuProfil,
  sceneEditee,
  sousTitreDeCarriere,
  sousTitreDOffice,
  titreDeCarriere,
  type CampDeLAtelier,
  type Scene,
  type SceneEntity,
} from './atelier';
import { mesurerLaRencontre, type MesureDeLaRencontre } from './combatDeRencontre';
import type { PnjGarde, RencontreGardee } from './mesPnj';
import { faceALAutreCamp, poser, type Ancrage, type APoser } from './pose';
import { candidatsDuMilieu, valeurDuCamp, valeurDUnGroupeNeuf } from './tirage';

/** Ce qu'un geste rend : la rencontre, et le refus de chaque pose manquée. */
export interface Resultat { rencontre: RencontreGardee; refus: string[] }
/** Une ligne d'un camp : ses exemplaires égaux (`cleDe`), dans l'ordre où ils sont entrés dans la rencontre. */
export interface Ligne { ids: string[]; nom: string; sousTitre: string; nombre: number }
/** Un membre de la rencontre à lancer : l'entité de la scène, et son appartenance. */
export interface Enrole { entite: SceneEntity; membre: NonNullable<Scene['encounters'][number]['members']>[number] }

/** Le camp de l'enrôlé, `ennemis` d'office. */
export const campDe = ({ membre }: Enrole): CampDeLAtelier => (membre.camp === 'groupe' ? 'groupe' : 'ennemis');

/** Les membres de la rencontre à lancer de `r`, dans l'ordre où ils y sont entrés. */
export function membresDe({ scene, combat }: RencontreGardee): Enrole[] {
  const entites = new Map(scene.entities.map((e) => [e.id, e]));
  return (scene.encounters.find((enc) => enc.id === combat)?.members ?? []).flatMap((membre) => {
    const entite = entites.get(membre.entityId.id);
    return entite ? [{ entite, membre }] : [];
  });
}

/** Le nom `nom` sans le numéro que `numerote` lui donne. */
export const sansNumero = (nom: string): string => nom.replace(/ \d+$/, '');

/** Ce que deux exemplaires d'un PNJ ont d'égal : l'entité hors son id, l'identité de ses tirages, sa case, son étage, son numéro et la disposition de
 *  ses raccourcis. */
function pnjDe({ id: _i, individu: _n, pos: _p, z: _z, label, combat: { barre: _b, ...combat } = {}, ...entite }: SceneEntity) {
  return { entite: Object.keys(combat).length ? { ...entite, combat } : entite, nom: label && sansNumero(label) };
}
type Barre = NonNullable<NonNullable<SceneEntity['combat']>['barre']>;
const aLaBarre = (ent: SceneEntity, barre: Barre | undefined): SceneEntity => (barre ? { ...ent, combat: { ...ent.combat, barre } } : ent);

/** La rencontre `r` et les PNJ gardés `mes`, chacun aux raccourcis que lui laissent les `combattants` d'un combat : l'exemplaire
 *  aux siens, le PNJ gardé à ceux de son exemplaire (`pnjDe`). MyEdO/game#7796 */
export function auxBarresDuCombat(r: RencontreGardee, mes: readonly PnjGarde[], combattants: IssueDuCombat['combattants']): { rencontre: RencontreGardee; mes: PnjGarde[] } {
  const barres = new Map(combattants.flatMap((c) => (c.camp === 'groupe' && c.barre ? [[c.id, c.barre] as const] : [])));
  const parPnj = new Map(r.scene.entities.flatMap((x) => (barres.has(x.id) ? [[jsonCanonique(pnjDe(x)), barres.get(x.id)] as const] : [])));
  return {
    rencontre: { ...r, scene: { ...r.scene, entities: r.scene.entities.map((x) => aLaBarre(x, barres.get(x.id))) } },
    mes: mes.map((p) => ({ ...p, entite: aLaBarre(p.entite, parPnj.get(jsonCanonique(pnjDe(p.entite)))) })),
  };
}
/** Ce que deux exemplaires d'une ligne ont d'égal : le PNJ (`pnjDe`) et son appartenance, pilotage compris. */
function cleDe(x: Enrole): string {
  const { entityId: _e, ...membre } = x.membre;
  return jsonCanonique({ ...pnjDe(x.entite), membre: { ...membre, camp: campDe(x) } });
}

/** Vrai si la rencontre à lancer de `r` tient, à l'un ou l'autre camp, un exemplaire de `ent` (`pnjDe`) ou un membre de
 *  son nom. */
export const tientDeja = (r: RencontreGardee, ent: SceneEntity): boolean => membresDe(r).some(({ entite }) =>
  (ent.label !== undefined && entite.label === ent.label) || jsonCanonique(pnjDe(entite)) === jsonCanonique(pnjDe(ent)));

/** Les membres du camp `camp` de `r`, réunis par ligne (`cleDe`). */
function lignesDe(r: RencontreGardee, camp: CampDeLAtelier): Enrole[][] {
  const lignes = new Map<string, Enrole[]>();
  for (const m of membresDe(r)) if (campDe(m) === camp) lignes.set(cleDe(m), [...(lignes.get(cleDe(m)) ?? []), m]);
  return [...lignes.values()];
}

/** La ligne de `r` qui tient l'exemplaire d'id `id`. */
const ligneDe = (r: RencontreGardee, id: string): Enrole[] =>
  (['groupe', 'ennemis'] as const).flatMap((camp) => lignesDe(r, camp)).find((l) => l.some((m) => m.entite.id === id))!;

/** Le nom d'une ligne de `nombre` exemplaires de `ent` : son nom, sans numéro à plusieurs ; sans nom, son
 *  Niveau de carrière, ou son profil. */
function nomDeLaLigne(ent: SceneEntity, nombre: number): string {
  if (ent.label) return nombre > 1 ? sansNumero(ent.label) : ent.label;
  return ent.creature ? titreDeCarriere(ent)?.titre ?? libelleDe('creatures', ent.creature.id) : auNomFixe(ent).label ?? ent.id;
}

/** Les deux camps de la rencontre à lancer de `r` : leurs lignes et leur valeur (`valeurDuCamp`). */
export function lireLaRencontre(r: RencontreGardee): Record<CampDeLAtelier, { lignes: Ligne[]; valeur: number }> {
  const lire = (camp: CampDeLAtelier) => ({
    lignes: lignesDe(r, camp).map((l): Ligne => ({
      ids: l.map((m) => m.entite.id), nom: nomDeLaLigne(l[0].entite, l.length), sousTitre: sousTitreDeCarriere(l[0].entite) ?? sousTitreDOffice(l[0].entite), nombre: l.length,
    })),
    valeur: valeurDuCamp(r.scene, r.combat, camp),
  });
  return { groupe: lire('groupe'), ennemis: lire('ennemis') };
}

/** `fois` exemplaires de `ent` à poser parmi les personnages de `scene` : chaque nommé son nom, numéroté s'il est pris ;
 *  un profil sans nom le reste, le combat lui en tire un. */
function exemplaires(scene: Scene, ent: SceneEntity, fois: number): APoser[] {
  const { label } = ent;
  if (!label) return [{ entite: ent, fois }];
  const base = sansNumero(label);
  const noms = new Set(scene.entities.flatMap((e) => (e.label ? [e.label] : [])));
  return Array.from({ length: fois }, () => {
    const nom = noms.has(label) ? numerote(base, noms, 2) : label;
    noms.add(nom);
    return { entite: nomme(ent, nom), fois: 1 };
  });
}

/** `r` où chaque PNJ `aPoser` est posé autant de fois qu'il le dit au camp `camp`, à côté de sa ligne s'il en a une,
 *  sinon face à l'autre camp ; allié et `ia`, tenu par l'IA. Rend aussi les ids posés. */
function poserAuCamp(r: RencontreGardee, camp: CampDeLAtelier, aPoser: readonly (APoser & { ia?: boolean })[]): Resultat & { ids: string[] } {
  let rencontre = r;
  const ids: string[] = [];
  const refus: string[] = [];
  for (const { entite: brute, fois, ia } of aPoser) {
    const entite = nomme(brute, brute.label ?? '');
    const cle = cleDe({ entite, membre: { entityId: { id: entite.id }, camp, ...(ia ? { ai: true } : {}) } });
    const voisin = lignesDe(rencontre, camp).find((l) => cleDe(l[0]) === cle)?.slice(-1)[0].entite;
    const ancrage: Ancrage = (s, ...ou) => (voisin && (voisin.z ?? 0) === s.z ? voisin.pos : faceALAutreCamp(s, ...ou));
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
export function ajouter(r: RencontreGardee, camp: CampDeLAtelier, entite: SceneEntity, fois: number): Resultat {
  const { rencontre, refus } = poserAuCamp(r, camp, [{ entite: memePersonne(entite), fois }]);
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
export function changerDeCamp(r: RencontreGardee, id: string, camp: CampDeLAtelier): Resultat {
  const session = ligneDe(r, id).reduce((s, { entite }) =>
    editer(editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id: entite.id } }), { geste: 'membre', patch: { rencontre: r.combat, camp } }), editionDeLaRencontre(r.nom, r.scene));
  return { rencontre: { ...r, scene: sceneEditee(session) }, refus: [] };
}

/** `r` sur le terrain `terrain`, ses lignes reposées, les alliés d'abord ; `r` telle quelle si aucune n'y tient. */
export function changerDeTerrain(r: RencontreGardee, terrain: Omit<RencontreGardee, 'nom'>): Resultat {
  let rencontre: RencontreGardee = { nom: r.nom, ...terrain };
  const refus: string[] = [];
  for (const camp of ['groupe', 'ennemis'] as const) {
    const posee = poserAuCamp(rencontre, camp, lignesDe(r, camp).map((l) => ({ entite: memePersonne(l[0].entite), fois: l.length, ia: l[0].membre.ai })));
    rencontre = posee.rencontre;
    refus.push(...posee.refus);
  }
  if (membresDe(r).length && !membresDe(rencontre).length) return { rencontre: r, refus: ['Personne ne tient sur ce terrain : la rencontre garde le sien.'] };
  return { rencontre, refus };
}

/** Les dangers d'une rencontre : la part de la valeur des alliés par où commence un tirage, et la part des combats gagnés
 *  par les alliés à partir de laquelle une mesure se lit ainsi. Valeurs d'adaptation de l'atelier. MyEdO/game#7507,
 *  MyEdO/game#7799 */
export const DANGERS = [
  { id: 'facile', libelle: 'Facile', part: 0.4, seuil: 0.9 },
  { id: 'equilibree', libelle: 'Équilibrée', part: 0.7, seuil: 0.65 },
  { id: 'difficile', libelle: 'Difficile', part: 1, seuil: 0.35 },
  { id: 'mortelle', libelle: 'Mortelle', part: 1.5, seuil: 0 },
] as const;
export type Danger = (typeof DANGERS)[number]['id'];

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
  const enFace = valeurDuCamp(r.scene, r.combat, 'groupe');
  return { valeur: (enFace || valeurDUnGroupeNeuf(graine)) * DANGERS.find((d) => d.id === danger)!.part, source: enFace ? 'campDEnFace' : 'groupeNeuf' };
}

/** Ce qu'un tirage a visé (`viseeDuTirage`) et tiré : la bande, chaque profil et son effectif, et sa valeur. */
export interface Tirage extends Resultat { visee: ReturnType<typeof viseeDuTirage>; bande: Bande; valeur: number; memoire: MemoireDuTirage }

/** Le lieu, le danger et la graine d'un tirage. */
interface Ordre { lieu: string; danger: Danger; graine: number }

/** `r` où une bande tirée au milieu `lieu` entre chez les ennemis (`tirerUneBande`), à la place des exemplaires de
 *  `precedent` que personne n'a touchés ; sans bande, ou sans place pour elle, `r` et `precedent` tels quels. Elle vise
 *  `valeur`, d'office celle du danger, et ne prend que les profils `parmi` s'ils sont dits. */
export function tirer(r: RencontreGardee, { lieu, danger, graine }: Ordre, precedent: MemoireDuTirage = [], { valeur: exacte, parmi }: { valeur?: number; parmi?: ReadonlySet<string> } = {}): Tirage {
  const duDanger = viseeDuTirage(r, danger, graine);
  const visee = { ...duDanger, valeur: exacte ?? duDanger.valeur };
  const candidats = candidatsDuMilieu(lieu).filter((c) => !parmi || parmi.has(c.profil));
  const bande = tirerUneBande(sourceDeLaGraine(`bande:${graine}`), candidats, { valeur: visee.valeur, effectifMax: EFFECTIF_MAX });
  const valeur = bande.reduce((s, b) => s + b.effectif * candidats.find((c) => c.profil === b.profil)!.valeur, 0);
  if (!bande.length) return { rencontre: r, refus: [`Aucun profil de ce lieu ne vaut ${Math.floor(visee.valeur)} ou moins.`], visee, bande, valeur, memoire: precedent };
  const { rencontre, refus, ids } = poserAuCamp(sansLesExemplaires(r, intactsDuTirage(r, precedent).map((m) => m.entite.id)), 'ennemis', bande.map((b) => ({ entite: personnageDuProfil(b.profil), fois: b.effectif })));
  if (!ids.length) return { rencontre: r, refus, visee, bande, valeur, memoire: precedent };
  return { rencontre, refus, visee, bande, valeur, memoire: membresDe(rencontre).filter((m) => ids.includes(m.entite.id)) };
}

/** Combien de combats l’essai joue d’une rencontre, et combien disent si une bande tirée est à retirer ; combien de
 *  bandes un tirage essaie au plus. Valeurs d'adaptation de l'atelier. MyEdO/game#7799 */
export const COMBATS_MESURES = 20;
const COMBATS_D_ESSAI = 10;
const ESSAIS_DU_TIRAGE = 8;
/** De combien une part lue sur `COMBATS_D_ESSAI` combats peut s'écarter du danger demandé sans que la bande se retire. */
const MARGE = 0.1;
/** Le pas d'un essai au suivant tant que l'autre borne manque, en rapport de valeurs. */
const PAS = 1.5;

const dangerDe = (m: Pick<MesureDeLaRencontre, 'victoires' | 'combats'>) => findTierEntry(DANGERS, m.victoires / m.combats)!;
/** La plus petite et la plus grande part de combats gagnés qui se lisent `danger`. */
function partsDuDanger(danger: Danger): [bas: number, haut: number] {
  const rang = DANGERS.findIndex((d) => d.id === danger);
  return [DANGERS[rang].seuil, rang ? DANGERS[rang - 1].seuil : 1];
}
/** Vrai si `m`, menée jusqu'à `COMBATS_D_ESSAI` combats, reste à plus de `MARGE` des parts de `danger`. */
function horsDePortee({ combats, victoires }: MesureDeLaRencontre, danger: Danger): boolean {
  const [bas, haut] = partsDuDanger(danger);
  const reste = COMBATS_D_ESSAI - combats;
  return reste >= 0 && (victoires + reste < (bas - MARGE) * COMBATS_D_ESSAI || victoires > (haut + MARGE) * COMBATS_D_ESSAI);
}

/** Où en est un tirage vérifié : la bande posée, sa mesure, l'essai en cours. */
export interface EssaiDuTirage { tirage: Tirage; mesure?: MesureDeLaRencontre; essai: number }

/** Tire une bande (`tirer`) face aux alliés de `r`, la mesure, et la corrige jusqu'à ce que ses combats se lisent au danger
 *  demandé : les mêmes profils en plus ou moins grand nombre, d'autres quand le nombre n'y suffit plus. Rend chaque combat
 *  joué, un par appel, ou une part quand `ceder` le dit (`mesurerLaRencontre`), puis la bande la plus proche. Sans allié ou sans bande, le seul tirage. MyEdO/game#7799 */
export function* tirerAuDanger(r: RencontreGardee, ordre: Ordre, precedent: MemoireDuTirage = [], ceder?: () => boolean): Generator<EssaiDuTirage, void> {
  let tirage = tirer(r, ordre, precedent);
  yield { tirage, essai: 1 };
  if (tirage.rencontre === r || tirage.visee.source === 'groupeNeuf') return;
  let proche: { pas: EssaiDuTirage; ecart: number } | undefined;
  const milieu = partsDuDanger(ordre.danger).reduce((a, b) => a + b) / 2;
  /** Les valeurs entre lesquelles ces profils se cherchent. */
  let entre = { bas: 0, haut: Infinity };
  for (let essai = 1; essai <= ESSAIS_DU_TIRAGE; essai++) {
    const { scene, combat } = tirage.rencontre;
    let mesure: MesureDeLaRencontre | undefined;
    for (mesure of mesurerLaRencontre(scene, combat!, ordre.graine + essai * COMBATS_MESURES, COMBATS_MESURES, ceder)) {
      yield { tirage, mesure, essai };
      if (horsDePortee(mesure, ordre.danger)) break;
    }
    const ecart = mesure!.victoires / mesure!.combats - milieu;
    if (!proche || Math.abs(ecart) < Math.abs(proche.ecart)) proche = { pas: { tirage, mesure, essai }, ecart };
    if (dangerDe(mesure!).id === ordre.danger) break;
    entre = ecart > 0 ? { ...entre, bas: tirage.valeur } : { ...entre, haut: tirage.valeur };
    const { bas, haut } = entre;
    const valeur = haut === Infinity ? bas * PAS : bas ? Math.sqrt(bas * haut) : haut / PAS;
    const [graine, profils] = [ordre.graine + essai, new Set(tirage.bande.map((b) => b.profil))];
    const memes = tirer(r, { ...ordre, graine }, precedent, { valeur, parmi: profils });
    if (memes.bande.length && memes.valeur > bas && memes.valeur < haut) { tirage = memes; continue; }
    const autres = tirer(r, { ...ordre, graine }, precedent, { valeur });
    if (!autres.bande.length) break;
    entre = { bas: 0, haut: Infinity };
    tirage = autres;
  }
  if (proche) yield proche.pas;
}

const virgule = (n: number): string => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** La mesure `m` d'une rencontre sur l'échelle des dangers (`DANGERS`), par la part de ses combats que les alliés
 *  gagnent : son danger, le nom qu'il porte, les deux noms que l'erreur type de cette part n'écarte pas, et ce que les
 *  combats donnent, alliés tombés compris. */
export function lireLaMesure(m: Omit<MesureDeLaRencontre, 'joues'>): { danger: Danger; libelle: string; phrase: string } {
  /** Combien des alliés, en moyenne par combat, sont dans le cas que dit le verbe, au singulier puis au pluriel. */
  const enMoyenne = (fois: number, [un, plusieurs]: readonly [string, string]) => (fois ? [`${virgule(fois / m.combats)} ${fois / m.combats >= 2 ? plusieurs : un}`] : []);
  const part = m.victoires / m.combats;
  const erreur = Math.sqrt((part * (1 - part)) / m.combats);
  const [doux, dur] = [part + erreur, part - erreur].map((x) => findTierEntry(DANGERS, Math.max(0, x))!.libelle);
  const { engages, horsDeCombat, morts, fuites } = m.parCamp.groupe;
  const pertes = [...enMoyenne(horsDeCombat + morts, ['tombe', 'tombent']), ...enMoyenne(fuites, ['s’enfuit', 's’enfuient'])];
  return {
    danger: dangerDe(m).id,
    libelle: doux === dur ? doux : `${doux} à ${dur.toLowerCase()}`,
    phrase: `Sur ${m.combats} combat${m.combats > 1 ? 's' : ''}, vos alliés ${m.victoires ? `en gagnent ${m.victoires}` : 'n’en gagnent aucun'}. ${pertes.length ? `En moyenne, sur ${Math.round(engages / m.combats)} allié${pluriel(Math.round(engages / m.combats))}, ${pertes.join(' et ')}` : 'Aucun ne tombe'}.`,
  };
}

/** Le refus du nom `nom` pour une rencontre à côté de `autres` : vide, ou déjà pris ; `undefined` s'il convient. */
function refusDuNom(nom: string, autres: readonly RencontreGardee[]): string | undefined {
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
