/** Les sorts du personnage, le Domaine ou le dieu dont il les tient. */
import {
  effectTableDie,
  entreeDe,
  findEffectTableById,
  findTableEntry,
  brouillonALaDivinite,
  divinitesDeLaCarriere,
  diviniteDuTalentDeCarriere,
  ficheEditee,
  makeRNG,
  listesDeSorts,
  quotasDesGabarits,
  roll,
  newDraft,
  refKey,
  talentsDuParcours,
  withSpecies,
  type CreatorDraft,
  type RNG,
  type SceneEntity,
} from '../../src/noyau';
import {
  auCombat,
  auStatbloc,
  auxTalentsEcrits,
  brouillonDuPJ,
  type BrouillonSuivi,
  carrieresOuvertes,
  catalogue,
  type Choix,
  entreesDe,
  especesDeCreation,
  type Figes,
  leve,
  NARRATIF,
  parcoursDuPersonnage,
  specialisationsDe,
  type TalentEcrit,
  talentsEcrits,
} from './atelier';

/** Le Niveau que `rng` tire à l'étape du Niveau du générateur `pnj-de-l-empire`. MyEdO/game#5817 ; MyEdO/game#7489 */
function niveauDuHasard(rng: RNG): number {
  const cat = catalogue();
  const generateur = entreeDe('generateurs', 'pnj-de-l-empire', cat);
  if (generateur?.sortie.genre !== 'pnj') throw new Error('le générateur « pnj-de-l-empire » ne rend pas un PNJ');
  const de = effectTableDie('niveau-de-pnj', cat);
  return generateur.sortie.niveau.parRangee[findTableEntry(findEffectTableById('niveau-de-pnj', cat).entries, roll(de.n, de.sides, rng)).id ?? ''];
}
/** Le PNJ que tire « Au hasard » sur la graine `graine`, hors ce que l'auteur fige (`figes`) : l'espèce et la
 *  carrière comme à la création d'un héros, levées par la porte (`leve`, LDB 04 l.91, LDB 05 l.204), une carrière de la classe figée parmi celles ouvertes à l'espèce, le Niveau (`niveauDuHasard`),
 *  le sexe, et une divinité de la carrière (`divinitesOffertes`), la figée si la carrière l'offre ; l'espèce tirée est alors l'une de celles qui la prennent. MyEdO/game#5817 ;
 *  MyEdO/game#6622 */
export function tirageDuHasard(graine: number, figes: Figes): { espece: string; carriere: string; niveau: number; sexe: 'M' | 'F'; divinite?: string } {
  const rng = makeRNG(graine);
  const neuf = newDraft(graine);
  const d = leve(figes.espece ? withSpecies(neuf, figes.espece) : neuf, 'career');
  const deLaClasse = figes.classe ? carrieresOuvertes(d.speciesId, false).filter((c) => entreeDe('careers', c.id, catalogue())?.class.id === figes.classe) : [];
  const carriere = figes.carriere ?? (deLaClasse.length ? deLaClasse[rng.int(0, deLaClasse.length - 1)].id : d.careerId);
  const pieuses = figes.espece || !figes.divinite ? [] : especesDeCreation().filter((s) => divinitesDeLaCarriere(carriere, s.id, catalogue()).includes(figes.divinite!)).map((s) => s.id);
  const espece = !pieuses.length || pieuses.includes(d.speciesId) ? d.speciesId : pieuses[rng.int(0, pieuses.length - 1)];
  const tire = { espece, carriere, niveau: niveauDuHasard(rng), sexe: rng.int(0, 1) ? 'F' as const : 'M' as const };
  const dieux = divinitesDeLaCarriere(carriere, espece, catalogue());
  const divinite = figes.divinite && dieux.includes(figes.divinite) ? figes.divinite : dieux.length ? dieux[rng.int(0, dieux.length - 1)] : undefined;
  return { ...tire, ...(divinite ? { divinite } : {}) };
}

/** Le brouillon suivi du brouillon `d` à une divinité de sa carrière (`divinitesDeLaCarriere`, `brouillonALaDivinite`) :
 *  `divinite`, sinon celle de son Talent de carrière, chacune si sa carrière l'offre, sinon une tirée sur la graine du
 *  brouillon ; sans divinité offerte, `d` tel quel. MyEdO/game#6622 */
export function suiviALaDivinite(d: CreatorDraft, divinite: string | undefined): BrouillonSuivi {
  const dieux = divinitesDeLaCarriere(d.careerId, d.speciesId, catalogue());
  if (!dieux.length) return { brouillon: d };
  const dieu = [divinite, diviniteDuTalentDeCarriere(d, catalogue())].find((x) => x !== undefined && dieux.includes(x));
  return brouillonALaDivinite(d, dieu ?? dieux[makeRNG(d.seed).int(0, dieux.length - 1)], catalogue());
}

/** Le brouillon suivi neuf du personnage créé façon PJ d'espèce `espece` et de carrière `carriere`, sur la graine
 *  `graine`, PNJ ou Personnage Joueur (`brouillonDuPJ`), à la divinité `divinite` (`suiviALaDivinite`).
 *  MyEdO/game#5815 ; MyEdO/game#6622 */
export const brouillonSuiviNeuf = (espece: string, carriere: string, graine: number, pnj: CreatorDraft['pnj'], divinite?: string): BrouillonSuivi =>
  suiviALaDivinite(brouillonDuPJ(espece, carriere, graine, pnj), divinite);
/** `ent` aux sorts choisis `sorts` (`combat.spells`). */
const auxSorts = (ent: SceneEntity, sorts: readonly string[]): SceneEntity => auCombat(ent, 'spells', sorts.length ? [...sorts] : undefined);

/** Le Talent de lanceur du catalogue de la famille d'incantation `kind` (`combat.castingKind`). */
const talentDeLanceur = (kind: string): string | undefined => entreesDe('talents').find((t) => entreeDe('talents', t.id, catalogue())?.combat?.castingKind === kind)?.id;
/** Les Talents de lanceur que règlent le Domaine (Magie des Arcanes) et le Dieu (Béni, Invocation). */
const TALENTS_DU_DOMAINE = ['arcane'] as const;
const TALENTS_DU_DIEU = ['beni', 'invocation'] as const;
const talentsDeLanceur = (kinds: readonly string[]): string[] => kinds.flatMap((k) => talentDeLanceur(k) ?? []);

/** Les Domaines des Arcanes, et les Dieux : les spécialisations connues de Magie des Arcanes et de Béni. MyEdO/game#5816 */
export const domainesDesArcanes = (): Choix[] => talentsDeLanceur(TALENTS_DU_DOMAINE).flatMap((id) => specialisationsDe('talents', id) ?? []);
export const dieux = (): Choix[] => talentsDeLanceur(TALENTS_DU_DIEU).slice(0, 1).flatMap((id) => specialisationsDe('talents', id) ?? []);

/** Les Talents que l'auteur écrit à `ent` (ceux de son statbloc, de sa fiche de héros ou ses Talents d'auteur), et
 *  l'écriture de leur liste. */
function talentsModifiables(ent: SceneEntity): { liste: readonly TalentEcrit[]; ecrire: (l: readonly TalentEcrit[]) => SceneEntity } {
  const sb = ent.statblock;
  if (sb) return { liste: sb.talents ?? [], ecrire: (l) => { const { talents: _t, ...autres } = sb; return auStatbloc(ent, l.length ? { ...autres, talents: [...l] } : autres); } };
  return { liste: talentsEcrits(ent), ecrire: (l) => auxTalentsEcrits(ent, l) };
}

/** La spécialisation des Talents de lanceur `ids` que tient la fiche de `ent`, `''` sans elle. */
function specDesTalents(ent: SceneEntity, ids: readonly string[]): string {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  return c?.talents.find((t) => ids.includes(t.talentId) && t.spec)?.spec ?? '';
}
/** Le Domaine et le Dieu que tient la fiche de `ent`, `''` sans eux. MyEdO/game#5816 */
export const domaineDuPersonnage = (ent: SceneEntity): string => specDesTalents(ent, talentsDeLanceur(TALENTS_DU_DOMAINE));
export const dieuDuPersonnage = (ent: SceneEntity): string => specDesTalents(ent, talentsDeLanceur(TALENTS_DU_DIEU));

/** `ent`, PNJ de carrière, dont chaque Talent `ids` que lui donne son parcours est choisi à la spécialisation `spec`, à
 *  la carrière dont un Niveau atteint l'offre ainsi (`talentsDuParcours`), à la place du choix ou du tirage de ce Talent ;
 *  rendu au tirage si `spec` est vide. MyEdO/game#5817 */
function aLaSpecDuParcours(ent: SceneEntity, ids: readonly string[], spec: string): SceneEntity {
  const c = ent.heros || ent.statblock || !ent.carrieres ? undefined : ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return ent;
  const ecrits = talentsEcrits(ent);
  const { niveaux } = talentsDuParcours({ carrieres: parcoursDuPersonnage(ent), talentsDeCarriere: ent.talentsDeCarriere }, catalogue());
  const choisis = Object.fromEntries(Object.entries(ent.talentsDeCarriere ?? {}).map(([k, refs]) => [k, refs.filter((r) => !ids.includes(r.id))]));
  for (const id of new Set(c.talents.map((t) => t.talentId).filter((t) => ids.includes(t) && !ecrits.some((e) => e.id === t)))) {
    const carriere = spec && Object.entries(niveaux).find(([, ns]) => ns.some((n) => n.offerts.includes(refKey(id, spec))))?.[0];
    if (carriere) choisis[carriere] = [...(choisis[carriere] ?? []), { id, spec }];
  }
  const { talentsDeCarriere: _t, ...reste } = ent;
  return Object.values(choisis).some((l) => l.length) ? { ...reste, talentsDeCarriere: Object.fromEntries(Object.entries(choisis).filter(([, l]) => l.length)) } : reste;
}

/** `ent` dont les Talents `ids` prennent la spécialisation `spec` : ceux de son parcours (`aLaSpecDuParcours`), ceux
 *  qu'écrit l'auteur, et ceux de son profil imprimés sans elle, que le Talent d'auteur précise ; le premier ajouté si sa
 *  fiche n'en tient aucun ; ceux de l'auteur retirés si `spec` est vide. */
function auxTalentsDeLanceur(ent: SceneEntity, ids: readonly string[], spec: string): SceneEntity {
  const parcouru = aLaSpecDuParcours(ent, ids, spec);
  const { liste, ecrire } = talentsModifiables(parcouru);
  const autres = liste.filter((t) => !ids.includes(t.id));
  if (!spec) return ecrire(autres);
  const tenus = liste.filter((t) => ids.includes(t.id)).map(({ spec: _s, ...t }) => ({ ...t, spec }));
  const imprimes = parcouru.heros || parcouru.statblock ? [] : (entreeDe('creatures', parcouru.creature?.id, catalogue())?.talents ?? []).filter((t) => ids.includes(t.id) && t.spec === undefined && !tenus.some((x) => x.id === t.id)).map(({ choix: _c, ...t }) => ({ ...t, spec }));
  const parLeParcours = ficheEditee(parcouru, NARRATIF, catalogue())?.talents.some((t) => ids.includes(t.talentId) && t.spec === spec && !tenus.some((x) => x.id === t.talentId) && !imprimes.some((x) => x.id === t.talentId));
  return ecrire([...autres, ...tenus, ...imprimes, ...(tenus.length || imprimes.length || parLeParcours ? [] : [{ id: ids[0], spec }])]);
}

/** Les sorts que l'auteur écrit à `ent` : ceux de sa fiche de héros, de son statbloc, ou ses sorts choisis
 *  (`combat.spells`) ; `undefined` si son profil du bestiaire imprime les siens. MyEdO/game#5816 */
export function sortsEcrits(ent: SceneEntity): readonly string[] | undefined {
  if (ent.heros) return ent.heros.spells;
  if (ent.statblock) return ent.statblock.spells ?? [];
  return entreeDe('creatures', ent.creature?.id, catalogue())?.spells?.length ? undefined : ent.combat?.spells ?? [];
}
/** `ent` aux sorts écrits `sorts` (`sortsEcrits`). */
function auxSortsEcrits(ent: SceneEntity, sorts: readonly string[]): SceneEntity {
  if (ent.heros) return { ...ent, heros: { ...ent.heros, spells: [...sorts] as typeof ent.heros.spells } };
  const sb = ent.statblock;
  if (sb) {
    const { spells: _s, ...autres } = sb;
    return auStatbloc(ent, sorts.length ? { ...autres, spells: [...sorts] } : autres);
  }
  return auxSorts(ent, sorts);
}
/** `ent` qui écrit de plus les sorts `ids`, ou sans le sort `id`. MyEdO/game#5816 */
export const avecLesSorts = (ent: SceneEntity, ids: readonly string[]): SceneEntity => {
  const tenus = sortsEcrits(ent) ?? [];
  return auxSortsEcrits(ent, [...tenus, ...ids.filter((id) => !tenus.includes(id))]);
};
export const sansLeSort = (ent: SceneEntity, id: string): SceneEntity => auxSortsEcrits(ent, (sortsEcrits(ent) ?? []).filter((x) => x !== id));

/** `ent` sans ses sorts choisis qu'aucune liste de sorts de sa fiche n'admet plus (`listesDeSorts`), hors statbloc et
 *  fiche de héros, qui impriment les leurs. */
function sansLesSortsHorsListes(ent: SceneEntity): SceneEntity {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  const choisis = ent.combat?.spells;
  if (!c || !choisis || ent.heros || ent.statblock) return ent;
  const listes = listesDeSorts(c, catalogue(), quotasDesGabarits(ent.combat?.gabarits, catalogue()));
  return auxSorts(ent, choisis.filter((id) => { const sp = entreeDe('spells', id, catalogue()); return sp && listes.some((l) => l.admet(sp)); }));
}

/** `ent` au Domaine des Arcanes `domaine` (Magie des Arcanes, LDB 10 l.679), retiré s'il est vide. MyEdO/game#5816 */
export const auDomaine = (ent: SceneEntity, domaine: string): SceneEntity => sansLesSortsHorsListes(auxTalentsDeLanceur(ent, talentsDeLanceur(TALENTS_DU_DOMAINE), domaine));
/** `ent` au Dieu `dieu` (Béni, Invocation), Béni ajouté s'il ne tient ni l'un ni l'autre, ses sorts choisis qu'aucune
 *  liste n'admet plus retirés ; ses Bénédictions sont celles que la fiche donne à Béni (LDB 10, Béni). MyEdO/game#5816 */
export const auDieu = (ent: SceneEntity, dieu: string): SceneEntity => sansLesSortsHorsListes(auxTalentsDeLanceur(ent, talentsDeLanceur(TALENTS_DU_DIEU), dieu));

/** Une liste de sorts que la fiche de `ent` ouvre (`listesDeSorts`) : son nom, le nombre qu'elle donne d'office, ses
 *  sorts que la fiche connaît, et la réserve des autres qu'elle admet. MyEdO/game#5816 */
export interface ListeDeSortsDuPersonnage { cle: string; libelle: string; quota?: number; connus: string[]; reserve: string[] }

/** Les listes de sorts de `ent`, et ses sorts connus d'aucune liste (`autres`) ; aucune s'il est refusé. MyEdO/game#5816 */
export function sortsDuPersonnage(ent: SceneEntity): { listes: ListeDeSortsDuPersonnage[]; autres: string[] } {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return { listes: [], autres: [] };
  const connus = c.spells ?? [];
  const places = new Set<string>();
  const listes = listesDeSorts(c, catalogue(), quotasDesGabarits(ent.combat?.gabarits, catalogue())).map((l) => {
    const admis = entreesDe('spells').filter((s) => l.admet(entreeDe('spells', s.id, catalogue())!)).map((s) => s.id);
    const ici = connus.filter((id) => admis.includes(id) && !places.has(id));
    for (const id of ici) places.add(id);
    return { cle: l.cle, libelle: l.libelle, ...(l.quota === undefined ? {} : { quota: l.quota }), connus: ici, reserve: admis.filter((id) => !connus.includes(id)) };
  });
  return { listes, autres: connus.filter((id) => !places.has(id)) };
}

/** Les choix de magie que `ent` n'a pas faits : le Dieu de Béni ou d'Invocation, le Domaine de Magie des Arcanes, le type
 *  de magie d'un Trait Lanceur de Sorts, les sorts d'une liste qui n'en donne aucun. MyEdO/game#5816 */
export function aFaireEnMagie(ent: SceneEntity): string[] {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  if (!c) return [];
  const sans = (ids: readonly string[]) => c.talents.some((t) => ids.includes(t.talentId) && !t.spec);
  return [
    ...(sans(talentsDeLanceur(TALENTS_DU_DIEU)) ? ['choisissez le Dieu de Béni ou d’Invocation'] : []),
    ...(sans(talentsDeLanceur(TALENTS_DU_DOMAINE)) ? ['choisissez le Domaine de Magie des Arcanes'] : []),
    ...((c.traits ?? []).some((t) => entreeDe('traits', t.id, catalogue())?.capabilities?.spellcaster && !t.arg) ? ['précisez le type de magie du Trait Lanceur de Sorts'] : []),
    ...sortsDuPersonnage(ent).listes.filter((l) => l.quota === undefined && !l.connus.length && l.reserve.length).map((l) => `choisissez ses sorts de ${l.libelle}, aucun n’est donné d’office`),
  ];
}
