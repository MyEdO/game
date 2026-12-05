/**
 * GABARITS DE CRÉATURE (MyEdO/game#6005) : le dépliage des gabarits qu'applique une entité (`SceneEntity.combat.gabarits`)
 * dans les canaux de l'auteur au spawn (`SpawnExtras`) — Augmentations de Caractéristiques, Compétences, Talents, Traits
 * retirés (note « swap »), dotations (inventaire d'auteur), quotas de sorts (`QuotasDeSorts`). Chaque emplacement à choix
 * se désigne par `choix` ; un emplacement non désigné est une faute (`refusDesGabarits`), jamais un défaut silencieux.
 * CRB 113 ; TT p.16-17
 */
import type { CharKey, Characteristics } from './types';
import { skillCharacteristicById } from './character';
import { t } from '../i18n';
import type { QuotasDeSorts } from './sortsDuPnj';
import {
  emplacementsDeDotation,
  emplacementTranche,
  resolveTrappingChoices,
  valeursDeLEmplacement,
  type ChoixDeDotation,
  type PorteurDArme,
} from './trappingChoices';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { memeSpecialisation, refCouvre } from '../data/schemas/grammaire/ref';
import type { SkillRef, TalentRef } from '../data/schemas/catalogue/refFormatLivre';
import type { ChoixDeGabarit, GabaritApplique } from '../data/schemas/grammaire/gabaritDeCreature';
import type { InventaireDAuteur, ObjetsLibres } from '../data/schemas/defs-scenes/scene';
import type { OptionalSwap } from './statEntry';

type Gabarit = EntreeDuDataset<'creatureTemplates'>;
/** Une désignation concrète : un id, et sa spécialisation. */
type Designation = { id: string; spec?: string };
/** Un emplacement d'avancement d'un gabarit : désignation, spécialisation au choix, ou « n parmi ». */
type Emplacement = { id: string; spec?: string; choix?: true | string[] | 'toutes'; times?: number } | { pick: number; of: readonly Emplacement[] };

/** Les spécialisations que l'emplacement `e` admet, `undefined` s'il n'en vise aucune. */
function specsAdmises(e: { id: string; spec?: string; choix?: true | string[] | 'toutes' }, ds: 'skills' | 'talents', cat: Catalogue): readonly (string | undefined)[] {
  if (e.choix === undefined) return [e.spec];
  if (Array.isArray(e.choix)) return e.choix;
  const entree = entreeDe(ds, e.id, cat);
  return entree ? poolDeSpecs(entree, cat) : [];
}

/** `a` et `b` désignent-elles la même instance (`memeSpecialisation`) ? */
const meme = (a: Designation, b: Designation): boolean => a.id === b.id && memeSpecialisation(a.spec, b.spec);

/** Les désignations concrètes de l'emplacement `e` sous les choix `retenus`, ou la faute qui le laisse ouvert. */
function designer(e: Emplacement, retenus: readonly Designation[], ds: 'skills' | 'talents', cat: Catalogue): { designations: (Designation & { times?: number })[] } | { faute: string } {
  if ('pick' in e) {
    const options = e.of.flatMap((o) => ('pick' in o ? [] : [o]));
    const pris = retenus.filter((r) => options.some((o) => o.id === r.id && (o.choix === undefined ? meme(o, r) : specsAdmises(o, ds, cat).includes(r.spec))));
    if (pris.length !== e.pick || pris.some((r, i) => pris.findIndex((x) => meme(x, r)) !== i)) return { faute: t('gabarits.refus.parmi', { n: e.pick, options: options.map((o) => (o.spec ? `${o.id} (${o.spec})` : o.id)).join(', '), retenus: pris.length }) };
    return { designations: pris.map((r) => ({ ...r, ...(options.find((o) => o.id === r.id)?.times ? { times: options.find((o) => o.id === r.id)!.times } : {}) })) };
  }
  if (e.choix === 'toutes') return { designations: specsAdmises(e, ds, cat).map((spec) => ({ id: e.id, spec })) };
  if (e.choix === undefined) return { designations: [{ id: e.id, ...(e.spec ? { spec: e.spec } : {}), ...(e.times ? { times: e.times } : {}) }] };
  const admises = specsAdmises(e, ds, cat);
  const r = retenus.find((x) => x.id === e.id && admises.includes(x.spec));
  return r ? { designations: [{ id: r.id, spec: r.spec, ...(e.times ? { times: e.times } : {}) }] } : { faute: t('gabarits.refus.specialisation', { id: e.id, specs: admises.join(', ') }) };
}

/** Le gabarit `id` du catalogue ; lève s'il en est absent. */
const gabaritDe = (id: string, cat: Catalogue): Gabarit => {
  const def = entreeDe('creatureTemplates', id, cat);
  if (!def) throw new Error(`gabarit de créature « ${id} » hors du catalogue (#6005)`);
  return def;
};

/** Un choix ouvert d'un gabarit : la Compétence (`competences`) ou le Talent (`talents`) que l'auteur retient, au rang
 *  `rang` de sa liste de désignations (`ChoixDeGabarit`), parmi `options`. */
export interface ChoixOuvertDeGabarit { sorte: 'competences' | 'talents'; rang: number; options: Designation[] }

/** Les choix ouverts des emplacements `emplacements` de la sorte `sorte` : un par emplacement à spécialisation au choix,
 *  `pick` pour un « n parmi ». */
function choixOuverts(emplacements: readonly Emplacement[], sorte: ChoixOuvertDeGabarit['sorte'], cat: Catalogue): ChoixOuvertDeGabarit[] {
  const ds = sorte === 'competences' ? 'skills' : 'talents';
  const designations = (o: Exclude<Emplacement, { pick: number }>): Designation[] =>
    (o.choix === undefined ? [o.spec] : specsAdmises(o, ds, cat)).map((spec) => ({ id: o.id, ...(spec ? { spec } : {}) }));
  return emplacements.flatMap((e) => {
    if ('pick' in e) {
      const options = e.of.flatMap((o) => ('pick' in o ? [] : designations(o)));
      return Array.from({ length: e.pick }, () => options);
    }
    return e.choix === undefined || e.choix === 'toutes' ? [] : [designations(e)];
  }).map((options, rang) => ({ sorte, rang, options }));
}

/** Les choix ouverts du gabarit `id` : ses Compétences, puis ses Talents (`choixOuverts`). */
export function choixOuvertsDuGabarit(id: string, cat: Catalogue): ChoixOuvertDeGabarit[] {
  const def = gabaritDe(id, cat);
  return [
    ...choixOuverts(def.competences.flatMap((c) => c.emplacements) as Emplacement[], 'competences', cat),
    ...choixOuverts((def.talents ?? []) as Emplacement[], 'talents', cat),
  ];
}

/** Les choix du gabarit `id` pour le porteur `porteur`, chacun à sa première option : la k-ième d'un « n parmi » au
 *  k-ième rang, chaque emplacement de dotation à sa première valeur (`valeursDeLEmplacement`). */
export function choixParDefautDuGabarit(id: string, porteur: PorteurDArme, cat: Catalogue): ChoixDeGabarit {
  const ouverts = choixOuvertsDuGabarit(id, cat);
  const premieres = (sorte: ChoixOuvertDeGabarit['sorte']) => {
    const deLaSorte = ouverts.filter((o) => o.sorte === sorte);
    return deLaSorte.map((o, i) => o.options[deLaSorte.slice(0, i).filter((p) => p.options === o.options).length] ?? o.options[0]);
  };
  const competences = premieres('competences');
  const talents = premieres('talents');
  const dotations: ChoixDeDotation = {};
  for (const e of emplacementsDeDotation(gabaritDe(id, cat).dotations ?? [])) {
    const v = valeursDeLEmplacement(e, porteur, cat)[0];
    if (v !== undefined) dotations[e.adresse] = v;
  }
  return { ...(competences.length ? { competences } : {}), ...(talents.length ? { talents } : {}), ...(Object.keys(dotations).length ? { dotations } : {}) };
}

/** Les fautes des gabarits `gabarits` appliqués à la créature `creature` (absente : un statbloc) : un emplacement de
 *  Compétence, de Talent ou de dotation sans désignation, une créature que le gabarit exclut (TT p.8-9, p.11, p.13,
 *  l.292). */
export function refusDesGabarits(gabarits: readonly GabaritApplique[], creature: string | undefined, cat: Catalogue): string[] {
  return gabarits.flatMap((g) => {
    const def = entreeDe('creatureTemplates', g.id, cat);
    if (!def) return [];
    const fautes: string[] = [];
    if (creature !== undefined && def.exclut?.some((x) => x === creature)) fautes.push(t('gabarits.refus.exclu', { gabarit: g.id, creature }));
    for (const e of def.competences.flatMap((c) => c.emplacements)) {
      const d = designer(e as Emplacement, g.choix?.competences ?? [], 'skills', cat);
      if ('faute' in d) fautes.push(t('gabarits.refus.competence', { gabarit: g.id, faute: d.faute }));
    }
    for (const e of def.talents ?? []) {
      const d = designer(e as Emplacement, g.choix?.talents ?? [], 'talents', cat);
      if ('faute' in d) fautes.push(t('gabarits.refus.talent', { gabarit: g.id, faute: d.faute }));
    }
    const choix = (g.choix?.dotations ?? {}) as ChoixDeDotation;
    for (const e of emplacementsDeDotation(def.dotations ?? [])) {
      if (e.chemin.length === 1 && !emplacementTranche(e, choix)) fautes.push(t('gabarits.refus.dotation', { gabarit: g.id, adresse: e.adresse }));
    }
    return fautes;
  });
}

/** Ce que les gabarits ajoutent au profil d'un individu : ses Augmentations, ses Compétences (valeur de Test sur `base`),
 *  ses Talents, ses notes « swap » de Traits retirés. */
export interface DepliageDuProfil {
  charAdvances: Partial<Record<CharKey, number>>;
  skills: SkillRef[];
  talents: TalentRef[];
  optionals: OptionalSwap[];
}

/** Le dépliage des gabarits `gabarits` sur le profil `base` (celui où se lisent les avances des Compétences d'auteur),
 *  dont la créature imprime les Compétences `livre` (valeur de Test sur `baseDuLivre`) et les Talents `talentsDuLivre`,
 *  et l'auteur les Compétences `auteur`. Une Compétence reçoit max(ses avances, le bonus), un Talent max(son rang, celui du
 *  gabarit) ; plusieurs gabarits se cumulent. Lève sur un emplacement non désigné (`refusDesGabarits`). CRB 113 l.25 ;
 *  TT p.16 ; CRB 114 l.37 */
export function deplierLeProfil(
  gabarits: readonly GabaritApplique[],
  { livre, talentsDuLivre, baseDuLivre, base, auteur }: { livre: readonly SkillRef[]; talentsDuLivre: readonly TalentRef[]; baseDuLivre: Characteristics; base: Characteristics; auteur: readonly SkillRef[] },
  cat: Catalogue,
): DepliageDuProfil {
  const fautes = refusDesGabarits(gabarits, undefined, cat);
  if (fautes.length) throw new Error(`gabarits de créature : ${fautes.join(' ; ')} (#6005)`);
  const charAdvances: Partial<Record<CharKey, number>> = {};
  const skills: SkillRef[] = [...auteur];
  const talents: TalentRef[] = [];
  const optionals: OptionalSwap[] = [];
  // [maison] MyEdO/game#6005 : max(avances de la créature, bonus) — CRB 114 l.37 et TT p.16 ne départagent pas « max » de « remplace ».
  const avances = (d: Designation): number => {
    const ch = skillCharacteristicById(d.id, cat);
    const dAuteur = skills.find((s) => meme(s, d));
    if (dAuteur) return dAuteur.value - base[ch];
    const duLivre = livre.find((s) => meme(s, d)) ?? livre.find((s) => refCouvre(s, d));
    return duLivre ? duLivre.value - baseDuLivre[ch] : 0;
  };
  for (const g of gabarits) {
    const def = gabaritDe(g.id, cat);
    for (const [k, n] of Object.entries(def.caracteristiques)) charAdvances[k as CharKey] = (charAdvances[k as CharKey] ?? 0) + n!;
    for (const { plus, emplacements } of def.competences) {
      for (const e of emplacements) {
        const d = designer(e as Emplacement, g.choix?.competences ?? [], 'skills', cat);
        if ('faute' in d) continue;
        for (const x of d.designations) {
          const value = base[skillCharacteristicById(x.id, cat)] + Math.max(avances(x), plus);
          const i = skills.findIndex((s) => meme(s, x));
          const ref: SkillRef = { id: x.id, ...(x.spec ? { spec: x.spec } : {}), value };
          if (i >= 0) skills[i] = ref;
          else skills.push(ref);
        }
      }
    }
    for (const e of def.talents ?? []) {
      const d = designer(e as Emplacement, g.choix?.talents ?? [], 'talents', cat);
      if ('faute' in d) continue;
      for (const x of d.designations) {
        const i = talents.findIndex((t) => meme(t, x));
        const times = Math.max(x.times ?? 1, i >= 0 ? talents[i].times ?? 1 : 1, talentsDuLivre.find((t) => meme(t, x))?.times ?? 1);
        const ref: TalentRef = { id: x.id, ...(x.spec ? { spec: x.spec } : {}), ...(times > 1 ? { times } : {}) };
        if (i >= 0) talents[i] = ref;
        else talents.push(ref);
      }
    }
    if (def.retireTraits) optionals.push({ note: 'swap', label: def.label, remove: [...def.retireTraits], grant: [] });
  }
  return { charAdvances, skills, talents, optionals };
}

/** Ce que les dotations des gabarits `gabarits` ajoutent à l'inventaire d'auteur `inventaire` (chaque objet porté, à son
 *  nombre ; un objet que l'auteur tient déjà garde son entrée) et aux objets hors catalogue. TT p.16 */
export function deplierLesDotations(gabarits: readonly GabaritApplique[], inventaire: InventaireDAuteur, cat: Catalogue): { inventaire: InventaireDAuteur; objetsLibres: ObjetsLibres } {
  const out: Record<string, InventaireDAuteur[string]> = { ...inventaire };
  const libres: ObjetsLibres = [];
  for (const g of gabarits) {
    for (const ref of resolveTrappingChoices(gabaritDe(g.id, cat).dotations ?? [], (g.choix?.dotations ?? {}) as ChoixDeDotation, cat)) {
      if ('text' in ref) libres.push(ref);
      else if ('id' in ref && !('type' in ref) && !(ref.id in out)) {
        const nombre = ref.count && 'fixed' in ref.count ? ref.count.fixed : 1;
        out[ref.id] = nombre > 1 ? { porte: true, nombre } : true;
      }
    }
  }
  return { inventaire: out, objetsLibres: libres };
}

/** Les quotas de sorts des gabarits `gabarits` : ceux du dernier qui en fixe. CRB 113 l.119 ; TT p.16-17 */
export function quotasDesGabarits(gabarits: readonly GabaritApplique[] | undefined, cat: Catalogue): QuotasDeSorts | undefined {
  return (gabarits ?? []).reduce<QuotasDeSorts | undefined>((q, g) => gabaritDe(g.id, cat).sorts ?? q, undefined);
}
