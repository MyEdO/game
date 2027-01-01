/**
 * Les échanges que la race d'un personnage offre sur les dotations et les Compétences d'armes de sa carrière
 * (`races.json` › `echanges`), sous leur règle : chaque dotation visée devient un choix dont elle est la valeur par
 * défaut. DPG 20 l.31-45 ; MDG 35 l.49-51
 */
import { memeJsonCanonique } from '../../../lib/jsonCanonique.mjs';
import type { EchangeDeDotation, ObjetDeCatalogue, DotationDePossession, TrappingRef } from '../grammaire/reference';
import { entreeDe, ouvertParSaRegle, type Catalogue, type EntreeDuDataset } from './catalogue';
import { groupeDeLArme, type BrancheDeDotation } from './objets';

/** Ce qu'un échange lit de son porteur : son espèce, dont la race porte les échanges. */
export type PorteurDEchange = { readonly species?: string };

/** Un choix de dotation, et la branche qu'il retient sans choix : son rang, ou celui que retient la dotation qui le
 *  précède. */
export type DotationAuChoix = Extract<TrappingRef, { pick: 1 }> & { parDefaut?: number | 'commeLaPrecedente' };

type Competence = EntreeDuDataset<'careerLevels'>['skills'][number];

const echangesDe = (p: PorteurDEchange, cat: Catalogue): readonly EchangeDeDotation[] => {
  const echanges = entreeDe('races', entreeDe('species', p.species, cat)?.refChar.id, cat)?.echanges;
  return echanges && (!echanges.species || echanges.species.some((id) => id === p.species)) && ouvertParSaRegle(echanges, cat) ? echanges.lignes : [];
};

const membres = (b: BrancheDeDotation) => ('lot' in b ? b.lot : [b]);
const possedeLObjet = (r: BrancheDeDotation | ObjetDeCatalogue | DotationDePossession): r is ObjetDeCatalogue => 'id' in r && !('type' in r);

/** Le Groupe de l'arme que donne `r`, `undefined` hors d'une arme. */
function groupeDonne(r: BrancheDeDotation | ObjetDeCatalogue | DotationDePossession, cat: Catalogue): string | undefined {
  if ('wildcard' in r) return r.wildcard === 'arme' ? r.groupe?.id : undefined;
  const objet = possedeLObjet(r) ? entreeDe('trappings', r.id, cat) : undefined;
  return objet && (objet.categorie === 'melee' || objet.categorie === 'distance') ? groupeDeLArme(objet, cat) : undefined;
}

/** L'échange `e` vise-t-il la dotation `b`, ou un membre de son lot ? */
const vise = (e: EchangeDeDotation, b: BrancheDeDotation, cat: Catalogue): boolean => membres(b).some((r) => {
  const groupe = groupeDonne(r, cat);
  return (groupe !== undefined && !!e.groupes?.some((g) => g === groupe))
    || (possedeLObjet(r) ? !!e.objets?.some((id) => id === r.id) : 'type' in r && r.type === 'creature' && !!e.betes?.some((id) => id === r.id));
});

/** `suivante` est-elle la munition de l'arme que donne `ref` ? */
function estSaMunition(ref: TrappingRef | undefined, suivante: TrappingRef | undefined, cat: Catalogue): boolean {
  if (!ref || !suivante || 'pick' in ref || !possedeLObjet(suivante)) return false;
  const munition = entreeDe('trappings', suivante.id, cat);
  const groupe = groupeDonne(ref, cat);
  return munition?.categorie === 'ammunition' && groupe !== undefined && groupeDeLArme(munition, cat) === groupe;
}

/** Les dotations `refs`, dans leur ordre et à leur rang, chacune que vise un échange du porteur `p` offerte au choix
 *  contre ce qu'il donne ; la munition d'une arme échangée suit son arme. DPG 20 l.31-43 */
export function dotationsEchangeables(refs: readonly TrappingRef[], p: PorteurDEchange, cat: Catalogue): TrappingRef[] {
  const echanges = echangesDe(p, cat);
  const contre = (ref: TrappingRef): BrancheDeDotation[] => {
    const branches = 'pick' in ref ? ref.of : [ref];
    return echanges.filter((e) => branches.some((b) => vise(e, b, cat))).flatMap((e) => e.contre).filter((c) => !branches.some((b) => memeJsonCanonique(b, c)));
  };
  /** Le `rang`-ième objet de chaque lot « arme et munition » de `contre(ref)`. */
  const duLot = (ref: TrappingRef, rang: number): BrancheDeDotation[] => contre(ref).map((c) => ('lot' in c ? c.lot[rang] ?? c.lot[0] : c));
  return refs.map((ref, i) => {
    const arme = refs[i - 1];
    if (estSaMunition(arme, ref, cat)) {
      const of = duLot(arme, 1);
      const choix: DotationAuChoix = { pick: 1, of: [ref, ...of], parDefaut: 'commeLaPrecedente' };
      return of.length ? choix : ref;
    }
    const of = estSaMunition(ref, refs[i + 1], cat) ? duLot(ref, 0) : contre(ref);
    if (!of.length) return ref;
    if ('pick' in ref) return { ...ref, of: [...ref.of, ...of] };
    const choix: DotationAuChoix = { pick: 1, of: [ref, ...of], parDefaut: 0 };
    return choix;
  });
}

/** Les Compétences `refs`, dans leur ordre et à leur rang, chaque spécialisation d'arme que vise un échange du porteur
 *  `p` offerte au choix contre celles des armes qu'il donne. DPG 20 l.45 */
export function competencesEchangeables(refs: readonly Competence[], p: PorteurDEchange, cat: Catalogue): readonly Competence[] {
  const echanges = echangesDe(p, cat).filter((e) => e.groupes);
  if (!echanges.length) return refs;
  type Simple = Extract<Competence, { id: string }>;
  const maniement = (groupe: string): Simple | undefined => {
    const combat = entreeDe('weaponGroups', groupe, cat)?.combat;
    return combat && ({ id: combat === 'melee' ? 'corps-a-corps' : 'projectiles', spec: groupe } as Simple);
  };
  const couvre = (r: Competence, m: Simple): boolean => ('of' in r
    ? r.of.some((x) => couvre(x, m))
    : 'id' in r && r.id === m.id && (r.spec === m.spec || (Array.isArray(r.choix) && r.choix.some((s) => s === m.spec))));
  return refs.map((ref) => {
    const contre = echanges
      .filter((e) => e.groupes!.some((g) => { const m = maniement(g); return m && couvre(ref, m); }))
      .flatMap((e) => e.contre.flatMap((c) => membres(c).flatMap((r) => maniement(groupeDonne(r, cat) ?? '') ?? [])));
    const neuves = contre.filter((m, i) => !couvre(ref, m) && contre.findIndex((x) => memeJsonCanonique(x, m)) === i);
    if (!neuves.length) return ref;
    return 'of' in ref ? { ...ref, of: [...ref.of, ...neuves] } : { pick: 1, of: [ref, ...neuves] } as Competence;
  });
}
