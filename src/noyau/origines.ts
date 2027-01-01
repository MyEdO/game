import { evalCondition, type ConditionCtx } from '../engine/conditionsDuFlux';
import { refusDAcces } from '../engine/flowCore';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { catalogueDu } from '../engine/catalogueDu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Origine } from '../data/schemas/defs-scenes/narratif';
import { conditionCtxDe } from './bourseFlow';
import type { Jeu } from './etat';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { apercuDuHeros } from './creation/choixDuBrouillon';
import { carrieresOffertes, especesOffertes, newDraft, withCareer, withSpecies, type CreatorDraft } from './creation/tiragesDuBrouillon';
import type { Combatant } from '../engine/types';

/** Une origine de la campagne devant le groupe ou un candidat : ce qui la lui ferme (`refusDAcces`, `null` : ouverte), et le
 *  texte de sa première variante vraie (`selonLePersonnage`). */
export interface OrigineEnVue { origine: Origine; refus: RaisonDuRefus | null; selonLui: string | null }

/** Qui pourrait vivre une origine avant d'être créé : son Espèce et sa Carrière, à son premier Niveau, par id. */
export interface CandidatDOrigine { species: string; career: string }

type EtatDesOrigines = Jeu & Partial<CatalogueDeLaPartie>;

/** Le contexte `ctx` devant un candidat seul, sur la fiche `vierge` d'un personnage que la création commence. */
const contexteDuCandidat = (ctx: ConditionCtx, vierge: Combatant, candidat: CandidatDOrigine): ConditionCtx => ({ ...ctx, party: [{ ...vierge, ...candidat, careerLevel: 1, careerHistory: undefined }] });

/** La fiche d'un personnage que la création commence : sa première Espèce, sa première Carrière. */
const ficheVierge = memoParIdentite((cat: Catalogue): Combatant => {
  const d = newDraft(0, cat);
  const premiere = withSpecies(d, especesOffertes(d, cat)[0].id, cat);
  return apercuDuHeros(withCareer(premiere, carrieresOffertes(premiere, cat)[0].id), cat);
});

/** Les origines de la campagne (`narratif.origines`) dans l'ordre du paquet, devant le groupe composé (un membre qui remplit
 *  l'accès l'ouvre à tous), ou devant `candidat`. PUR. MyEdO/game#7827 */
export function originesDuGroupe(s: EtatDesOrigines, candidat?: CandidatDOrigine): OrigineEnVue[] {
  const cat = catalogueDu(s);
  const duGroupe = conditionCtxDe(s);
  const ctx = candidat ? contexteDuCandidat(duGroupe, ficheVierge(cat), candidat) : duGroupe;
  return (s.campaignNarratif?.origines ?? []).map((origine) => ({
    origine,
    refus: refusDAcces(origine, ctx, cat),
    selonLui: origine.selonLePersonnage?.find((v) => evalCondition(v.when, ctx, cat))?.desc ?? null,
  }));
}

/** Ce que l'accès de l'origine `id` admet à la création (`CreatorDraft.admis`) : les Espèces qu'une Carrière au moins y fait
 *  entrer, les Carrières qu'une Espèce au moins y fait entrer ; une liste entière ne s'écrit pas, `undefined` sans l'une ni
 *  l'autre. PUR. MyEdO/game#7883 */
export function admisParLOrigine(s: EtatDesOrigines, id: string): CreatorDraft['admis'] {
  const when = s.campaignNarratif?.origines?.find((o) => o.id === id)?.when;
  if (!when) return undefined;
  const cat = catalogueDu(s);
  const ctx = conditionCtxDe(s);
  const d = newDraft(0, cat);
  const offre = especesOffertes(d, cat).map((e) => ({ species: e.id, careers: carrieresOffertes(withSpecies(d, e.id, cat), cat).map((c) => c.id) }));
  const entrent = offre.map(({ species, careers }) => ({ species, careers: careers.filter((career) => evalCondition(when, contexteDuCandidat(ctx, ficheVierge(cat), { species, career }), cat)) }))
    .filter((e) => e.careers.length > 0);
  const toutes = (l: typeof offre) => [...new Set(l.flatMap((e) => e.careers))];
  const carrieres = toutes(entrent);
  const admis = {
    ...(entrent.length < offre.length && { especes: entrent.map((e) => e.species) }),
    ...(carrieres.length < toutes(offre).length && { carrieres }),
  };
  return Object.keys(admis).length ? admis : undefined;
}
