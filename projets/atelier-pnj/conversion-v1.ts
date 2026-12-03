/** Le convertisseur des exports de l'atelier d'origine (document `atelier-des-pnj` version 1) en PNJ de l'atelier
 *  (version 2), par l'entrée « Convertir un export v1 » de la page, distincte de l'import. Un PNJ v1 devient un statbloc,
 *  ses mutations, ses sorts, ses possessions du catalogue et son nom ; le reste va à ses notes, et chaque perte au
 *  rapport de conversion. Chaque entité convertie est jugée comme à l'import (`fautesDuPersonnage`).
 *  À retirer, avec ses tables, le 2027-06-03. MyEdO/game#5705 */
import { z } from 'zod';
import { RENFORTS, MODELES_DE_CARRIERE } from './aides';
import {
  auCatalogue,
  caracteristiqueDeLaCompetence,
  CHAR_KEYS,
  cheminLisible,
  fautesDuPersonnage,
  formatMoney,
  libelleDe,
  portees,
  type SceneEntity,
  type Statbloc,
} from './atelier';
import { FORMAT, type PnjGarde } from './mesPnj';

/** Les profils v1 du guide de Frenchy dont l'id commun n'est pas celui de l'atelier sans son préfixe
 *  `guide-<page>-`, appariés par (page, libellé). */
const PROFILS_V1: Readonly<Record<string, string>> = {
  'guide-40-jeune-recrue': 'jeune-recrue-patrouilleurs-ruraux',
  'guide-42-sergent': 'sergent-patrouilleurs-ruraux',
  'guide-43-capitaine': 'capitaine-patrouilleurs-ruraux',
  'guide-46-jeune-recrue': 'jeune-recrue-embarcation-de-patrouilleurs-fluviaux',
  'guide-48-sergent': 'sergent-embarcation-de-patrouilleurs-fluviaux',
  'guide-50-capitaine': 'capitaine-embarcation-de-patrouilleurs-fluviaux',
  'guide-62-jeune-recrue': 'jeune-recrue-soldats-mercenaires',
  'guide-82-marchand': 'marchand-habitants-des-villes',
  'guide-83-maistre-marchand': 'maistre-marchand-habitants-des-villes',
  'guide-116-pretre-voleur-de-ranald': 'pretre-voleur-de-ranald-niveau-2',
  'guide-118-pretre-voleur-de-ranald': 'pretre-voleur-de-ranald-niveau-3',
  'guide-130-marchand': 'marchand-habitants-des-champs',
  'guide-131-maistre-marchand': 'maistre-marchand-habitants-des-champs',
  'guide-215-rat-geant': 'rat-geant-hcvm',
  'guide-262-guerrier-du-chaos': 'guerrier-du-chaos-hcvm',
  'guide-276-furie-du-chaos': 'furie-du-chaos-hcvm',
  'guide-278-sanguinaire-de-khorne': 'sanguinaire-de-khorne-hcvm',
  'guide-350-jeune-recrue': 'jeune-recrue-vermines-de-choc',
  'guide-351-vermine-de-choc': 'vermine-de-choc-hcvm',
  'guide-429-gobelin': 'gobelin-hcvm',
  'guide-458-snotling': 'snotling-hcvm',
  'guide-485-troll': 'troll-hcvm',
  'guide-532-zombie': 'zombie-hcvm',
  'guide-536-squelette': 'squelette-hcvm',
  'guide-545-fantome': 'fantome-hcvm',
  'guide-550-banshee': 'banshee-hcvm',
  'guide-568-vampire': 'vampire-hcvm',
};

/** Les Traits v1 du *Bestiaire non officiel* dont l'id commun n'est pas celui de l'atelier sans son préfixe `bno-`. */
const TRAITS_V1: Readonly<Record<string, string>> = { 'bno-studieux': 'studieux-bno' };

/** Les sorts v1 du guide de Frenchy (`guide-<titre VO>`) au catalogue commun, appariés par page du guide et libellé
 *  normalisé ou titre VO. */
const SORTS_V1: Readonly<Record<string, string>> = {
  'guide-armour-of-darkness': 'armure-d-obscurite',
  'guide-crackling-doom': 'crepitement-funeste',
  'guide-death-frenzy': 'rage-meurtriere-hcvm',
  'guide-flensing-ruin': 'depecage',
  'guide-ghostly-flame': 'flamme-verdatre',
  'guide-howling-warpgale': 'rafale-hurlante',
  'guide-vector': 'immuno-deficience',
  'guide-warp-shield': 'bouclier-hcvm',
  'guide-wrack': 'hebetement',
  'guide-filth': 'arme-souillee',
  'guide-cacophonic-caress': 'cacophonie-scabreuse',
  'guide-cutting-wit': 'langue-aceree',
  'guide-heart-of-the-wolf': 'courage-du-loup',
  'guide-brainbursta': 'prise-de-tete',
  'guide-gaze-of-mork': 'z-oeils-de-mork',
  'guide-the-evil-sun': 'soleil-noir',
  'guide-vindictive-glare': 'crepitements-vengeurs',
  'guide-eadbutt': 'coup-d-boule',
  'guide-curse-of-da-bad-moon': 'lune-de-malheur',
  'guide-pestilent-breath': 'haleine-fetide',
  'guide-veil-of-flies': 'nuee-de-mouches',
  'guide-swift-scamper': 'poudre-d-escampette',
  'guide-sticky-paws': 'pattes-gluantes',
  'guide-aspect-of-the-horned-rat': 'avatar-du-rat-cornu',
  'guide-waaagh': 'waaagh',
  'guide-spirit-walk': 'forme-spectrale',
};

/** Un nombre du profil v1, ou sa case vide. */
const caseV1 = z.number().nullable();
/** Un PNJ v1, tel que `build()` de l'atelier d'origine le garde ; les champs que la conversion ne lit pas passent. */
const pnjV1Schema = z.looseObject({
  nom: z.string().optional(),
  genre: z.enum(['m', 'f']).optional(),
  desc: z.string().optional(),
  model: z.string().optional(),
  career: z.string().optional(),
  level: z.number().optional(),
  next: z.array(z.looseObject({ id: z.string(), n: z.number() })).optional(),
  hero: z.string().optional(),
  base: z.array(caseV1).optional(),
  cadv: z.array(z.number()).optional(),
  ch: z.array(caseV1),
  bAuto: z.boolean().optional(),
  sk: z.array(z.looseObject({ id: z.string(), spec: z.string().nullish(), adv: z.number() })),
  ta: z.array(z.looseObject({ id: z.string(), spec: z.string().nullish(), n: z.number().nullish() })),
  tr: z.array(z.looseObject({ id: z.string(), v: z.unknown(), arg: z.string().nullish(), r: z.number().nullish(), n: z.number().nullish() })),
  it: z.array(z.looseObject({ i: z.string().optional(), t: z.string().optional(), c: z.string().optional() })),
  sp: z.array(z.string()).optional(),
  mu: z.array(z.string()).optional(),
  app: z.boolean().optional(),
  appV: z.string().optional(),
  purse: z.boolean().optional(),
  purseV: z.union([z.array(z.number()), z.string()]).nullish(),
  notes: z.string().optional(),
  renc: z.string().optional(),
});
/** Un PNJ v1. */
type PnjV1 = z.infer<typeof pnjV1Schema>;
/** Le document v1. */
const documentV1Schema = z.looseObject({ format: z.literal(FORMAT), version: z.literal(1), pnj: z.array(z.unknown()) });

/** Ce qu'une conversion garde, et son rapport, une ligne par PNJ qui perd quelque chose. */
interface Conversion { pnj: PnjGarde[]; rapport: string[] }

/** L'id commun de l'id v1 `id` : sa table, sinon l'id sans son préfixe `prefixe` d'atelier, s'il est au catalogue
 *  `cle`. */
function idCommun(cle: 'creatures' | 'traits' | 'spells', table: Readonly<Record<string, string>>, id: string, prefixe?: RegExp): string | undefined {
  const commun = table[id] ?? (prefixe ? id.replace(prefixe, '') : id);
  return auCatalogue(cle, commun) ? commun : undefined;
}

/** La bourse v1 : `[or, argent, cuivre]`, ou son ancienne forme en texte. */
function bourseV1(v: PnjV1['purseV']): [number, number, number] | undefined {
  if (Array.isArray(v)) return [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0];
  if (typeof v !== 'string') return undefined;
  const somme: [number, number, number] = [0, 0, 0];
  for (const [, n, u] of v.matchAll(/(\d+)\s*(CO|pa|s)\b/gi)) somme[{ co: 0, pa: 1, s: 2 }[u.toLowerCase() as 'co' | 'pa' | 's']] += Number(n);
  return somme;
}

/** Le libellé d'une carrière v1 : un modèle de carrière (`tpl:<id>`) ou une carrière du catalogue. */
const carriereV1 = (id: string): string => MODELES_DE_CARRIERE.find((m) => `tpl:${m.id}` === id)?.label ?? libelleDe('careers', id);

/** Le PNJ v1 `v1`, au rang `rang` de son document, en PNJ de l'atelier, et ce qu'il perd. */
function convertirUnPnj(v1: PnjV1, rang: number): { pnj: PnjGarde; pertes: string[] } {
  const pertes: string[] = [];
  const base = v1.base ?? v1.ch;
  const renfort = RENFORTS.find((r) => r.id === v1.hero)?.profil ?? {};
  const char: Statbloc['char'] = {};
  if (base[0] != null) char.M = base[0];
  CHAR_KEYS.forEach((k, i) => {
    const v = base[i + 1];
    if (v != null) char[k] = v + (v1.cadv?.[i + 1] ?? 0) + (renfort[k] ?? 0);
  });
  if (v1.bAuto === false && base[11] != null) char.B = base[11];

  const garde = <T>(sorte: string, cle: Parameters<typeof auCatalogue>[0], id: string, x: T): T[] => {
    if (auCatalogue(cle, id)) return [x];
    pertes.push(`${sorte} « ${id} » hors du catalogue, retiré`);
    return [];
  };
  const skills = v1.sk.flatMap((s) => garde('Compétence', 'skills', s.id, s)).map((s) => {
    return { id: s.id, ...(s.spec ? { spec: s.spec } : {}), value: (char[caracteristiqueDeLaCompetence(s.id)] ?? 0) + s.adv };
  });
  const talents = v1.ta.flatMap((t) => garde('Talent', 'talents', t.id, t)).map((t) => ({ id: t.id, ...(t.spec ? { spec: t.spec } : {}), ...(t.n && t.n > 1 ? { times: t.n } : {}) }));
  const traits = v1.tr.flatMap((t) => {
    const id = idCommun('traits', TRAITS_V1, t.id, /^bno-/);
    if (!id) {
      pertes.push(`Trait « ${t.id} » hors du catalogue, retiré`);
      return [];
    }
    if (t.v != null && typeof t.v !== 'number') pertes.push(`Indice non chiffré du Trait « ${id} » perdu`);
    return [{
      id, ...(typeof t.v === 'number' ? { value: t.v } : {}),
      ...(t.arg ? { arg: t.arg } : {}), ...(t.r != null ? { range: t.r } : {}), ...(t.n != null ? { count: t.n } : {}),
    }];
  });
  const sorts = (v1.sp ?? []).flatMap((id) => {
    const commun = idCommun('spells', SORTS_V1, id);
    if (!commun) pertes.push(`Sort « ${id} » hors du catalogue, retiré`);
    return commun ? [commun] : [];
  });
  const mutations = (v1.mu ?? []).flatMap((id) => garde('Mutation', 'mutations', id, id));
  const inventaire = v1.it.flatMap((x) => (x.i ? garde('Possession', 'trappings', x.i, x.i) : []));
  const texte = v1.it.flatMap((x) => (x.t ? [x.t] : x.c ? [libelleDe('creatures', x.c)] : []));

  const profil = v1.model && v1.model !== 'aucun' ? idCommun('creatures', PROFILS_V1, v1.model, /^(guide|bno)-\d+-/) : undefined;
  if (v1.model && v1.model !== 'aucun' && !profil) pertes.push(`profil « ${v1.model} » sans profil commun : le statbloc prend le nom du PNJ`);
  const nom = v1.nom?.trim() || (profil ? libelleDe('creatures', profil) : `PNJ v1 ${rang + 1}`);
  const parcours = [...(v1.career ? [`${carriereV1(v1.career)} ${v1.level ?? 1}`] : []), ...(v1.next ?? []).map((x) => `${carriereV1(x.id)} ${x.n}`)];
  if (parcours.length) pertes.push(`parcours de carrière perdu (${parcours.join(', ')}) : le statbloc garde ses valeurs`);

  const statblock: Statbloc = {
    type: 'statblock', label: profil ? libelleDe('creatures', profil) : nom, char,
    ...(traits.length ? { traits } : {}), ...(skills.length ? { skills } : {}), ...(talents.length ? { talents } : {}),
  };
  const entite: SceneEntity = {
    id: `v1-${rang + 1}`, kind: 'personnage', pos: { x: 0, y: 0 }, label: nom, statblock,
    ...(mutations.length ? { mutations } : {}),
    ...(sorts.length ? { combat: { spells: sorts } } : {}),
    ...(inventaire.length ? { inventaire: portees(inventaire) } : {}),
    ...(v1.genre ? { appearance: { sex: v1.genre === 'f' ? 'F' : 'M' } } : {}),
  };
  const bourse = v1.purse ? bourseV1(v1.purseV) : undefined;
  const notes = [
    v1.notes?.trim(),
    v1.desc?.trim() && `Description : ${v1.desc.trim()}`,
    v1.app && v1.appV?.trim() && `Apparence : ${v1.appV.trim()}`,
    bourse && `Bourse : ${formatMoney({ gold: bourse[0], silver: bourse[1], brass: bourse[2] })}`,
    texte.length && `Possessions : ${texte.join(', ')}`,
  ].filter((x): x is string => !!x).join('\n');
  return { pnj: { entite, ...(notes ? { notes } : {}), ...(v1.renc ? { rencontre: v1.renc } : {}) }, pertes };
}

/** L'export v1 `texte` converti : ses PNJ admis, chacun jugé comme à l'import, et le rapport de ce qui s'écarte ou se
 *  perd ; un texte qui n'est pas un export v1 est refusé entier. */
export function convertirLExportV1(texte: string): Conversion | { erreur: string } {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return { erreur: 'Ce fichier n’est pas un export de l’ancien atelier.' };
  }
  const doc = documentV1Schema.safeParse(brut);
  if (!doc.success) return { erreur: 'Ce fichier n’est pas un export de l’ancien atelier (version 1).' };
  const conversion: Conversion = { pnj: [], rapport: [] };
  doc.data.pnj.forEach((x, i) => {
    const v1 = pnjV1Schema.safeParse(x);
    if (!v1.success) return void conversion.rapport.push(`PNJ ${i + 1} : illisible, écarté (${v1.error.issues[0].path.join(' › ')} : ${v1.error.issues[0].message})`);
    const { pnj, pertes } = convertirUnPnj(v1.data, i);
    const nom = pnj.entite.label!;
    const fautes = fautesDuPersonnage(pnj.entite);
    if (fautes.length) return void conversion.rapport.push(`${nom} : écarté, ${fautes.map((f) => `${cheminLisible(f.lieu)} : ${f.message}`).join(' ; ')}`);
    conversion.pnj.push(pnj);
    if (pertes.length) conversion.rapport.push(`${nom} : ${pertes.join(' ; ')}`);
  });
  return conversion;
}
