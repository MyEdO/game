/** Le convertisseur des exports de l'atelier d'origine (document `atelier-des-pnj` version 1) en document de la
 *  version 2, que la chaîne des conversions mène au jour (`lireLeBrut`), par l'entrée « Convertir un export v1 » de la
 *  page, distincte de l'import. Un PNJ v1 devient un statbloc,
 *  ses mutations, ses sorts, ses possessions (du catalogue à leur nombre, ou hors catalogue), sa bourse et son nom ; son
 *  sous-titre, sa description d'accroche et son apparence passent à l'encadré ; le reste va à ses notes, et chaque perte au
 *  rapport de conversion. Chaque entité convertie est jugée comme à l'import (`fautesDuPersonnage`).
 *  À retirer, avec ses tables, le 2027-06-03. MyEdO/game#5705 */
import { z } from 'zod';
import { aidesDeLaSorte } from './aides';
import { aLaBourse } from './possessions';
import {
  auCatalogue,
  CHAR_KEYS,
  fauteLisible,
  fautesDuPersonnage,
  libelleDe,
  lisCompetence,
  lisTalent,
  lisTrait,
  type ObjetDAuteur,
  type SceneEntity,
  type Statbloc,
  valeurDeLaCompetence,
} from './atelier';
import { FORMAT, lireLeBrut, type Lecture, type PnjGarde } from './mesPnj';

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
  'guide-tremor': 'tremblement',
  'guide-mystic-mist': 'brume-mystique-magie-du-marais',
  'guide-crack-s-call': 'appel-fissurant',
  'guide-mark-of-the-horned-rat': 'marque-du-rat-cornu',
  'guide-poisonous-pustule': 'pustule-toxique',
  'guide-skitterleap': 'bond-sournois',
  'guide-favour-of-the-horned-rat': 'faveur-du-rat-cornu',
  'guide-crush-the-weak': 'aneantissement-des-faibles',
  'guide-snitch': 'mouchard',
  'guide-leer': 'regard-lubrique',
  'guide-cursed-caress': 'caresse-maudite',
  'guide-chaos-spawn': 'engeance-du-chaos',
  'guide-buoyant-passage': 'passage-flottant',
  'guide-beast-tongue': 'langue-bestiale-de-tzeentch',
  'guide-mantle-of-contagion': 'voile-de-contagion',
  'guide-putrefy': 'putrefaction-skaven',
  'guide-rat-thrall': 'servitude-du-rat',
  'guide-toxic-rain': 'pluie-toxique',
  'guide-warp-star-infusion': 'etoiles-impregnees-de-malepierre',
};

/** Les libellés que l'atelier d'origine montrait pour ses Traits et sorts du guide de Frenchy absents du catalogue
 *  commun, nommés au rapport de conversion. */
const LIBELLES_V1: Readonly<Record<string, string>> = {
  'guide-aura-de-dhar-nurgle': 'Aura de Dhar (Nurgle)',
  'guide-charnier': 'Charnier',
  'guide-aura-de-dhar-slaanesh': 'Aura de Dhar (Slaanesh)',
  'guide-soporific-lull': 'Berceuse Soporifique',
  'guide-zone-of-sanctuary': 'Sanctuaire',
  'guide-rhya-s-abundance': 'Abondance de Rhya',
  'guide-rhya-s-taming': 'Dressage de Rhya',
  'guide-bonesetter': 'Ramanchage',
  'guide-fertilise': 'Fertilisation',
  'guide-trankraft': 'Bouillon Revigorant',
  'guide-lose-the-loot': 'Bon Débarras !',
  'guide-poor-man-s-face': 'Aux Innocents les Mains Pleines !',
  'guide-nature-s-repast': 'Bénédicité de Taal',
  'guide-pax-of-taal': 'Trêve de Taal',
  'guide-wilderness-way': 'Les Voies de la Nature',
  'guide-cunnin-words': 'Douces Paroles',
  'guide-itchy-nuisance': 'Démangeaison Agaçante',
  'guide-the-great-green-spite': 'Malveillance Absolue',
  'guide-bash-em-lads': 'Cogne-Fort',
  'guide-bonesnapper': 'Pierre de Souffrance',
};

/** Un nombre du profil v1, ou sa case vide. */
const caseV1 = z.number().nullable();
/** Un PNJ v1, tel que `build()` de l'atelier d'origine le garde ; les champs que la conversion ne lit pas passent. */
const pnjV1Schema = z.looseObject({
  nom: z.string().optional(),
  genre: z.enum(['m', 'f']).optional(),
  desc: z.string().optional(),
  sous: z.string().optional(),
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
  origin: z.string().optional(),
  it: z.array(z.looseObject({ i: z.string().optional(), t: z.string().optional(), c: z.string().optional(), nb: z.number().optional() })),
  sp: z.array(z.string()).optional(),
  mu: z.array(z.string()).optional(),
  app: z.boolean().optional(),
  appV: z.string().optional(),
  notesOn: z.boolean().optional(),
  purse: z.boolean().optional(),
  purseV: z.union([z.array(z.number()), z.string()]).nullish(),
  notes: z.string().optional(),
  renc: z.string().optional(),
});
/** Un PNJ v1. */
type PnjV1 = z.infer<typeof pnjV1Schema>;
/** Le document v1. */
const documentV1Schema = z.looseObject({ format: z.literal(FORMAT), version: z.literal(1), pnj: z.array(z.unknown()) });

/** Un PNJ v1 converti, et la rencontre qui le range en version 2. */
type PnjDeLaV2 = PnjGarde & { rencontre?: string };

/** Ce que la table `table` du format v1 rend de l'id v1 `id`. */
const traduire = (table: Readonly<Record<string, string>>, id: string): string | undefined => table[id];

/** L'id commun de l'id v1 `id` : sa table, sinon l'id sans son préfixe `prefixe` d'atelier, s'il est au catalogue
 *  `cle`. */
function idCommun(cle: 'creatures' | 'traits' | 'spells', table: Readonly<Record<string, string>>, id: string, prefixe?: RegExp): string | undefined {
  const commun = traduire(table, id) ?? (prefixe ? id.replace(prefixe, '') : id);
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
const carriereV1 = (id: string): string => aidesDeLaSorte('modele').find((m) => `tpl:${m.id}` === id)?.label ?? libelleDe('careers', id);

/** Le libellé que l'atelier d'origine montrait pour l'id `id` hors du catalogue : le sien, sinon l'id rendu lisible
 *  comme il le faisait. */
const libelleV1 = (id: string): string => traduire(LIBELLES_V1, id) ?? (id.replace(/\b([dl])-/g, '$1’').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()));

/** Les listes d'un statbloc qu'un PNJ v1 remplit, et le nom de leurs entrées au rapport. */
const LISTES = { skills: 'Compétence', talents: 'Talent', traits: 'Trait' } as const;
/** Les champs d'une entrée de liste que la saisie v1 pose sans que le statbloc les admette, et leur nom au rapport. */
const CHAMPS = {
  spec: 'spécialisation « {v} » hors du catalogue, retirée', arg: 'argument « {v} » hors du catalogue, retiré',
  choix: 'spécialisation au choix non désignée, retirée',
} as const;

/** `ent` sans les champs des Compétences, Talents et Traits que le schéma refuse : la spécialisation ou l'argument d'une
 *  entrée refusée retiré seul, l'entrée entière si elle reste refusée, chacun nommé dans `pertes` ; `undefined` si une faute
 *  tombe ailleurs. */
function sansLesChampsRefuses(ent: SceneEntity, pertes: string[]): SceneEntity | undefined {
  let ici = ent;
  for (let fautes = fautesDuPersonnage(ici); fautes.length; fautes = fautesDuPersonnage(ici)) {
    const [racine, liste, rang, champ] = fautes[0].chemin;
    if (racine !== 'statblock' || !(typeof liste === 'string' && liste in LISTES) || typeof rang !== 'number') return undefined;
    const cle = liste as keyof typeof LISTES;
    const entrees = [...(ici.statblock![cle] ?? [])] as Record<string, unknown>[];
    const entree = entrees[rang];
    const nom = `${LISTES[cle]} ${libelleDe(cle, String(entree.id))}`;
    const fautif = (typeof champ === 'string' && champ in CHAMPS ? [champ as keyof typeof CHAMPS] : (Object.keys(CHAMPS) as (keyof typeof CHAMPS)[]))
      .find((c) => entree[c] !== undefined);
    if (fautif) {
      const { [fautif]: retire, ...reste } = entree;
      entrees[rang] = reste;
      pertes.push(`${nom} : ${CHAMPS[fautif].replace('{v}', String(retire))}`);
    } else {
      entrees.splice(rang, 1);
      pertes.push(`${nom} retiré (${fautes[0].message})`);
    }
    ici = { ...ici, statblock: { ...ici.statblock!, [cle]: entrees } as Statbloc };
  }
  return ici;
}

/** Le PNJ v1 `v1` en PNJ de l'atelier d'identifiant `id`, et ce qu'il perd. */
function convertirUnPnj(v1: PnjV1, id: string): { pnj: PnjDeLaV2; pertes: string[] } {
  const pertes: string[] = [];
  const base = v1.base ?? v1.ch;
  const renfort = aidesDeLaSorte('renfort').find((r) => r.id === v1.hero)?.profil ?? {};
  const char: Statbloc['char'] = {};
  if (base[0] != null) char.M = base[0];
  CHAR_KEYS.forEach((k, i) => {
    const v = base[i + 1];
    if (v != null) char[k] = v + (v1.cadv?.[i + 1] ?? 0) + (renfort[k] ?? 0);
  });
  if (!v1.bAuto && base[11] != null) char.B = base[11];

  const garde = <T>(sorte: string, cle: Parameters<typeof auCatalogue>[0], idV1: string, x: T): T[] => {
    if (auCatalogue(cle, idV1)) return [x];
    pertes.push(`${sorte} « ${libelleV1(idV1)} » hors du catalogue, retiré`);
    return [];
  };
  /** La saisie « format livre » de l'entrée `id` de `cle` à la spécialisation ou l'argument v1 `texte`. */
  const saisie = (cle: 'skills' | 'talents' | 'traits', id: string, texte: string) => `${libelleDe(cle, id)} (${texte})`;
  const skills = v1.sk.flatMap((s) => garde('Compétence', 'skills', s.id, s)).map((s) => ({
    ...(s.spec ? lisCompetence(saisie('skills', s.id, s.spec)) : { id: s.id }), value: valeurDeLaCompetence(char, s.id, s.adv),
  }));
  const talents = v1.ta.flatMap((t) => garde('Talent', 'talents', t.id, t)).map((t) => ({
    ...(t.spec ? lisTalent(saisie('talents', t.id, t.spec)) : { id: t.id }), ...(t.n && t.n > 1 ? { times: t.n } : {}),
  }));
  const traits = v1.tr.flatMap((t) => {
    const idTrait = idCommun('traits', TRAITS_V1, t.id, /^bno-/);
    if (!idTrait) {
      pertes.push(`Trait « ${libelleV1(t.id)} » hors du catalogue, retiré`);
      return [];
    }
    if (t.v != null && typeof t.v !== 'number') pertes.push(`Trait ${libelleDe('traits', idTrait)} : Indice non chiffré perdu`);
    return [{
      ...(t.arg ? { ...lisTrait(saisie('traits', idTrait, t.arg)), id: idTrait } : { id: idTrait }),
      ...(typeof t.v === 'number' ? { value: t.v } : {}), ...(t.r != null ? { range: t.r } : {}), ...(t.n != null ? { count: t.n } : {}),
    }];
  });
  const sorts = (v1.sp ?? []).flatMap((idV1) => {
    const commun = idCommun('spells', SORTS_V1, idV1);
    if (!commun) pertes.push(`Sort « ${libelleV1(idV1)} » hors du catalogue, retiré`);
    return commun ? [commun] : [];
  });
  const mutations = (v1.mu ?? []).flatMap((idV1) => garde('Mutation', 'mutations', idV1, idV1));
  const inventaire = Object.fromEntries(v1.it.flatMap((x) => (x.i ? garde('Possession', 'trappings', x.i, x.i) : [])
    .map((id): [string, ObjetDAuteur] => [id, x.nb && x.nb > 1 ? { porte: true, count: x.nb } : true])));
  const objetsLibres = v1.it.flatMap((x) => {
    const texte = x.t ?? (x.c ? libelleDe('creatures', x.c) : undefined);
    return texte ? [{ texte, ...(x.nb && x.nb > 1 ? { count: { fixed: x.nb } } : {}) }] : [];
  });
  const bourse = bourseV1(v1.purseV);
  const espece = v1.origin && auCatalogue('species', v1.origin) ? v1.origin : undefined;
  if (v1.origin && !espece) pertes.push(`espèce « ${libelleV1(v1.origin)} » hors du catalogue, perdue`);

  const profil = v1.model && v1.model !== 'aucun' ? idCommun('creatures', PROFILS_V1, v1.model, /^(guide|bno)-\d+-/) : undefined;
  if (v1.model && v1.model !== 'aucun' && !profil) pertes.push(`profil « ${libelleV1(v1.model.replace(/^(guide|bno)-\d+-/, ''))} » sans profil commun : le statbloc prend le nom du PNJ`);
  const nom = v1.nom?.trim() || (profil ? libelleDe('creatures', profil) : `PNJ v1 ${id}`);
  const parcours = [...(v1.career ? [`${carriereV1(v1.career)} ${v1.level ?? 1}`] : []), ...(v1.next ?? []).map((x) => `${carriereV1(x.id)} ${x.n}`)];
  if (parcours.length) pertes.push(`parcours de carrière perdu (${parcours.join(', ')}) : le statbloc garde ses valeurs`);

  const statblock: Statbloc = {
    type: 'statblock', label: profil ? libelleDe('creatures', profil) : nom, char,
    ...(traits.length ? { traits } : {}), ...(skills.length ? { skills } : {}), ...(talents.length ? { talents } : {}),
  };
  const apparence = { ...(espece ? { species: espece } : {}), ...(v1.genre ? { sex: v1.genre === 'f' ? 'F' as const : 'M' as const } : {}) };
  const sansBourse: SceneEntity = {
    id, kind: 'personnage', pos: { x: 0, y: 0 }, label: nom, ...(profil ? { creature: { id: profil } } : {}), statblock,
    ...(mutations.length ? { mutations } : {}),
    ...(sorts.length ? { combat: { spells: sorts } } : {}),
    ...(Object.keys(inventaire).length ? { inventaire } : {}), ...(objetsLibres.length ? { objetsLibres } : {}),
    ...(Object.keys(apparence).length ? { appearance: apparence } : {}),
  };
  const entite = bourse ? aLaBourse(sansBourse, { gold: bourse[0], silver: bourse[1], brass: bourse[2] }) : sansBourse;
  const notes = v1.notes?.trim() ?? '';
  const [sousTitre, description, texteDApparence] = [v1.sous, v1.desc, v1.appV].map((x) => x?.trim());
  const habillage = {
    ...(sousTitre ? { sousTitre } : {}), ...(description ? { description } : {}), ...(texteDApparence ? { apparence: texteDApparence } : {}),
    ...(v1.app && texteDApparence ? { apparenceDansLEncadre: true as const } : {}), ...(v1.notesOn && v1.notes?.trim() ? { notesDansLEncadre: true as const } : {}),
    ...(v1.purse ? { bourseDansLEncadre: true as const } : {}),
  };
  return { pnj: { entite, ...(notes ? { notes } : {}), ...(v1.renc ? { rencontre: v1.renc } : {}), ...habillage }, pertes };
}

/** L'export v1 `texte` converti : ses PNJ admis, chacun jugé comme à l'import et d'un id hors de `pris`, leurs rencontres
 *  remplies par la conversion de la version 2, et ce qui s'écarte ou se perd, une ligne par PNJ qui perd quelque chose ;
 *  un texte qui n'est pas un export v1 est refusé entier. */
export function convertirLExportV1(texte: string, pris: ReadonlySet<string> = new Set()): Lecture | { erreur: string } {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch {
    return { erreur: 'Ce fichier n’est pas un export de l’ancien atelier.' };
  }
  const doc = documentV1Schema.safeParse(brut);
  if (!doc.success) return { erreur: 'Ce fichier n’est pas un export de l’ancien atelier (version 1).' };
  const pnjDeLaV2: PnjDeLaV2[] = [];
  const refus: string[] = [];
  const ids = new Set(pris);
  let rangLibre = 0;
  /** Un id `v1-<n>` que ni `pris` ni la conversion ne tiennent. */
  const idLibre = (): string => {
    do rangLibre += 1; while (ids.has(`v1-${rangLibre}`));
    ids.add(`v1-${rangLibre}`);
    return `v1-${rangLibre}`;
  };
  doc.data.pnj.forEach((x, i) => {
    const v1 = pnjV1Schema.safeParse(x);
    if (!v1.success) return void refus.push(`PNJ ${i + 1} : illisible, écarté (${v1.error.issues[0].path.join(' › ')} : ${v1.error.issues[0].message})`);
    const { pnj, pertes } = convertirUnPnj(v1.data, idLibre());
    const nom = pnj.entite.label!;
    const entite = sansLesChampsRefuses(pnj.entite, pertes);
    if (!entite) {
      const fautes = fautesDuPersonnage(pnj.entite);
      return void refus.push(`${nom} : écarté, ${fautes.map(fauteLisible).join(' ; ')}`);
    }
    pnjDeLaV2.push({ ...pnj, entite });
    if (pertes.length) refus.push(`${nom} : ${pertes.join(' ; ')}`);
  });
  const lu = lireLeBrut({ format: FORMAT, version: 2, pnj: pnjDeLaV2 });
  return 'erreur' in lu ? lu : { ...lu, refus: [...refus, ...lu.refus] };
}
