// @vitest-environment jsdom
/** Le convertisseur d'un export de l'atelier d'origine (version 1) : un PNJ v1 à talent à modificateur, à mutation et à
 *  renfort majeur garde, en statbloc, les valeurs que l'ancien atelier affichait (recalculées ici depuis la fixture, au
 *  format de `build()` de l'atelier d'origine) ; un id hors du catalogue est retiré et nommé au rapport par son libellé
 *  v1 ; une spécialisation écrite en libellé prend son id, une « au choix » se retire seule ; les Blessures écrites à la
 *  main, l'espèce et la quantité d'une possession passent ; deux conversions ne partagent aucun id ; l'import refuse un
 *  export v1, « Convertir un export v1 » l'accepte. MyEdO/game#5705 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bibliothequeDeLHote } from '../../../src/hote/catalogue';
import { CHAR_KEYS, categoryByKey, entreeDe, type CharKey } from '../../../src/noyau';
import { caracteristiqueDeLaCompetence, libelleDe, profilsDuBestiaire } from '../atelier';
import { RENFORTS } from '../aides';
import { convertirLExportV1 } from '../conversion-v1';
import { REFUS_DE_LA_VERSION_1 } from '../mesPnj';
import { campDe, membresDe } from '../rencontres';
import { cat, ficheDuNoyau, gardes, page, rencontresGardees } from './page.testkit';

/** Un passif de profil du catalogue : un modificateur de Caractéristique, plancher compris, ou de Mouvement. */
type Passif = { op: string; characteristic?: CharKey; mod: number; min?: number };
/** Les passifs de l'entrée `id` de la collection `cle`. */
const passifs = (cle: 'talents' | 'mutations', id: string): Passif[] => ((entreeDe(cle, id, cat) as { passive?: Passif[] } | undefined)?.passive ?? []);
/** Les ids de la catégorie `cle` du Compendium. */
const ids = (cle: string): string[] => categoryByKey(cle, bibliothequeDeLHote(), cat)!.items.map((x) => x.id);
/** La première entrée de `cle` dont tous les passifs sont des modificateurs de profil, l'un au moins de Caractéristique. */
const aModificateur = (cle: 'talents' | 'mutations'): string => ids(cle).find((id) => {
  const p = passifs(cle, id);
  return p.some((x) => x.op === 'charMod') && p.every((x) => x.op === 'charMod' || x.op === 'moveMod');
})!;
const talent = aModificateur('talents');
/** La Caractéristique que `talent` modifie. */
const modifiee = passifs('talents', talent).find((x) => x.op === 'charMod')!.characteristic!;
const mutation = aModificateur('mutations');
const renfort = RENFORTS.find((r) => r.id === 'majeur')!;
/** Une Compétence sans spécialisation, sur la Caractéristique que `talent` modifie. */
const competence = ids('skills').find((id) => !entreeDe('skills', id, cat)!.specsSource && caracteristiqueDeLaCompetence(id) === modifiee)!;
const profil = profilsDuBestiaire()[0].id;
/** Une Compétence à spécialisations listées au catalogue, et la première dont le libellé n'est pas l'id. */
const aSpecs = ids('skills').find((id) => !entreeDe('skills', id, cat)!.specsSource
  && (entreeDe('skills', id, cat) as { specs?: { id: string; label?: string }[] }).specs?.some((x) => x.label && x.label !== x.id))!;
const specEnLibelle = (entreeDe('skills', aSpecs, cat) as { specs: { id: string; label?: string }[] }).specs.find((x) => x.label && x.label !== x.id)!;

/** Un PNJ v1 au format de l'atelier d'origine (`build()`, `template.html`) : talent à modificateur, mutation, renfort
 *  majeur posé comme `build()` le pose (Arme et Armure, Traits et Talent du renfort), un Trait et un sort hors du
 *  catalogue, une carrière ; `ch`, le profil affiché, est rempli par `profilV1`. */
const PNJ_V1 = {
  nomAuto: false, nom: 'PNJ de test', genre: 'f', noms: 'humain', desc: 'Description de test', sous: 'Sous-titre de test', model: profil, origin: '',
  career: ids('careers')[0], level: 2, next: [], talMode: 'un', hero: renfort.id, beast: '', src: null,
  base: [4, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, null], base0: [4, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, null],
  cadv: [0, 5, 0, 5, 10, 0, 0, 5, 0, 0, 0, 0], ch: [] as (number | null)[], bAuto: true,
  sk: [{ id: competence, spec: null, adv: 7 }],
  ta: [{ id: talent, spec: null, n: 1 }, ...(renfort.talents ?? []).map((id) => ({ id, spec: null, n: 1 }))],
  tr: [
    { id: 'guide-trait-hors-du-catalogue', v: null, arg: null, r: null, n: null },
    { id: 'armure', v: renfort.armure, arg: null, r: null },
    ...(renfort.traits ?? []).map((id) => ({ id, v: null, arg: null, r: null })),
  ],
  it: [{ i: ids('trappings')[0] }, { t: 'Objet de test' }], sp: ['guide-sort-hors-du-catalogue'], mu: [mutation],
  spSk: {}, spRnd: [], spPick: {}, spPickR: {}, app: true, appV: 'Apparence de test', purse: true, purseV: [1, 2, 3],
  notes: 'Note de test', notesOn: true, renc: 'Rencontre de test',
};
/** L'export v1 des PNJ `pnj`. */
const exportV1 = (...pnj: object[]): string => JSON.stringify({ format: 'atelier-des-pnj', version: 1, pnj });
/** La conversion de l'export v1 des PNJ `pnj`, hors des ids `pris`. */
function converti(pnj: object[], pris?: ReadonlySet<string>) {
  const lu = convertirLExportV1(exportV1(...pnj), pris);
  if ('erreur' in lu) throw new Error(lu.erreur);
  return lu;
}

/** Le profil que l'ancien atelier affichait pour `PNJ_V1` (`recompute`, `profMods`, `calcB`) : M, les 10
 *  Caractéristiques, les Blessures, Dur à cuire compris. */
function profilV1(): { M: number; ch: Record<CharKey, number>; B: number } {
  const ch = {} as Record<CharKey, number>;
  CHAR_KEYS.forEach((k, i) => { ch[k] = PNJ_V1.base[i + 1]! + PNJ_V1.cadv[i + 1]; });
  let M = PNJ_V1.base[0]!;
  const sources: Passif[][] = [passifs('talents', talent), passifs('mutations', mutation), Object.entries(renfort.profil).map(([k, mod]) => ({ op: 'charMod', characteristic: k as CharKey, mod }))];
  for (const p of sources) for (const x of p) {
    if (x.op === 'moveMod') M += x.mod;
    else if (x.characteristic) ch[x.characteristic] += x.min !== undefined && x.mod < 0 ? Math.min(0, Math.max(x.mod, x.min - ch[x.characteristic])) : x.mod;
  }
  const b = (v: number) => Math.floor(v / 10);
  const durACuire = PNJ_V1.ta.some((t) => t.id === 'dur-a-cuire') ? b(ch.endurance) : 0;
  return { M, ch, B: b(ch.force) + 2 * b(ch.endurance) + b(ch['force-mentale']) + durACuire };
}
{
  const v1 = profilV1();
  PNJ_V1.ch = [v1.M, ...CHAR_KEYS.map((k) => v1.ch[k]), v1.B];
}
const EXPORT_V1 = exportV1(PNJ_V1);
/** Un PNJ v1 minimal, sans profil ni carrière. */
const NU = { nom: 'Nu', base: [4, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, null], cadv: Array(12).fill(0), ch: [], bAuto: true, sk: [], ta: [], tr: [], it: [] };

beforeEach(() => localStorage.clear());

describe('convertisseur v1', () => {
  it('garde les valeurs affichées v1 : profil, Blessures et Compétence sur la Caractéristique du talent, mutation et renfort majeur', () => {
    const lu = converti([PNJ_V1]);
    expect(lu.pnj).toHaveLength(1);
    const f = ficheDuNoyau(lu.pnj[0].entite);
    const v1 = profilV1();
    expect(f.mouvement).toBe(v1.M);
    expect(Object.fromEntries(f.caracteristiques.map((c) => [c.cle, c.valeur]))).toEqual(v1.ch);
    expect(f.blessures[1]).toBe(v1.B);
    expect(f.competences.map((c) => c.valeur)).toEqual([v1.ch[modifiee] + 7]);
    expect(lu.pnj[0].entite.statblock!.traits).toEqual([{ id: 'armure', value: renfort.armure }, ...(renfort.traits ?? []).map((id) => ({ id }))]);
    expect(lu.pnj[0].entite.statblock!.talents).toEqual([{ id: talent }, ...(renfort.talents ?? []).map((id) => ({ id }))]);
    expect(lu.pnj[0]).toMatchObject({
      entite: { label: PNJ_V1.nom, mutations: [mutation], appearance: { sex: 'F' }, inventaire: { [ids('trappings')[0]]: true, bourse: { money: { gold: 1, silver: 2, brass: 3 } } }, objetsLibres: [{ texte: 'Objet de test' }] },
      notes: PNJ_V1.notes,
    });
    expect(lu.rencontres.map((r) => [r.nom, membresDe(r).map((m) => [m.entite.label, campDe(m)])])).toEqual([[PNJ_V1.renc, [[PNJ_V1.nom, 'ennemi']]]]);
    expect(lu.pnj[0].bourseDansLEncadre).toBe(true);
    expect(lu.pnj[0]).toMatchObject({ sousTitre: PNJ_V1.sous, description: PNJ_V1.desc, apparence: PNJ_V1.appV, apparenceDansLEncadre: true, notesDansLEncadre: true });
  });

  it('retire et nomme au rapport, par son libellé v1, chaque id hors du catalogue, et le parcours de carrière perdu', () => {
    const lu = converti([PNJ_V1]);
    expect(lu.refus).toHaveLength(1);
    expect(lu.refus[0]).toContain('Trait « Guide trait hors du catalogue » hors du catalogue, retiré');
    expect(lu.refus[0]).toContain('Sort « Guide sort hors du catalogue » hors du catalogue, retiré');
    expect(lu.refus[0]).toContain(`parcours de carrière perdu (${libelleDe('careers', PNJ_V1.career)} 2)`);
    expect(lu.pnj[0].entite.combat).toBeUndefined();
  });

  it('apparie au catalogue le sort du guide homonyme d’une entrée officielle, que le rapport ne nomme plus', () => {
    const lu = converti([{ ...NU, sp: ['guide-tremor', 'guide-mystic-mist'] }]);
    expect(lu.pnj[0].entite.combat).toEqual({ spells: ['tremblement', 'brume-mystique-magie-du-marais'] });
    expect(lu.refus).toEqual([]);
  });

  /** LRCC 23 l.51, l.71, l.109, l.187, l.351. MyEdO/game#5924 */
  it('apparie au catalogue les sorts skavens du guide entrés depuis le Compagnon du Rat Cornu', () => {
    const lu = converti([{ ...NU, sp: ['guide-favour-of-the-horned-rat', 'guide-mark-of-the-horned-rat', 'guide-skitterleap', 'guide-crack-s-call', 'guide-poisonous-pustule'] }]);
    expect(lu.pnj[0].entite.combat).toEqual({ spells: ['faveur-du-rat-cornu', 'marque-du-rat-cornu', 'bond-sournois', 'appel-fissurant', 'pustule-toxique'] });
    expect(lu.refus).toEqual([]);
  });

  /** PDTC 27 l.53, l.103, l.198 ; PDTC 35 l.13 ; PDTC 76 l.27. MyEdO/game#5924 */
  it('apparie au catalogue les sorts du guide entrés depuis le Pouvoir derrière le trône Compagnon', () => {
    const lu = converti([{ ...NU, sp: ['guide-crush-the-weak', 'guide-snitch', 'guide-leer', 'guide-cursed-caress', 'guide-chaos-spawn'] }]);
    expect(lu.pnj[0].entite.combat).toEqual({ spells: ['aneantissement-des-faibles', 'mouchard', 'regard-lubrique', 'caresse-maudite', 'engeance-du-chaos'] });
    expect(lu.refus).toEqual([]);
  });

  it('résout par la porte la spécialisation ou l’argument écrit en libellé ou en id, et retire seul ce qui ne se résout pas ni ne se désigne, le PNJ restant', () => {
    const valeur = (adv: number) => NU.base[CHAR_KEYS.indexOf(caracteristiqueDeLaCompetence(aSpecs)) + 1]! + adv;
    const lu = converti([{
      ...NU,
      sk: [{ id: aSpecs, spec: specEnLibelle.label, adv: 5 }, { id: aSpecs, spec: specEnLibelle.id, adv: 4 }, { id: aSpecs, spec: 'au choix', adv: 3 }, { id: aSpecs, spec: 'Spécialité inconnue', adv: 2 }],
      tr: [{ id: 'taille', v: null, arg: 'Grande', r: null }, { id: 'taille', v: null, arg: 'grande', r: null }, { id: 'taille', v: null, arg: 'Petite - Enorme', r: null }],
    }]);
    expect(lu.pnj).toHaveLength(1);
    expect(lu.pnj[0].entite.statblock!.skills).toEqual([
      { id: aSpecs, spec: specEnLibelle.id, value: valeur(5) }, { id: aSpecs, spec: specEnLibelle.id, value: valeur(4) },
      { id: aSpecs, value: valeur(3) }, { id: aSpecs, value: valeur(2) },
    ]);
    expect(lu.pnj[0].entite.statblock!.traits).toEqual([{ id: 'taille', arg: 'grande' }, { id: 'taille', arg: 'grande' }, { id: 'taille' }]);
    expect(lu.refus).toEqual([[
      'Nu : Trait Taille : argument « Petite - Enorme » hors du catalogue, retiré',
      `Compétence ${libelleDe('skills', aSpecs)} : spécialisation au choix non désignée, retirée`,
      `Compétence ${libelleDe('skills', aSpecs)} : spécialisation « Spécialité inconnue » hors du catalogue, retirée`,
    ].join(' ; ')]);
  });

  it('écrit les Blessures d’un PNJ v1 qui ne les calcule pas, et calcule celles d’un PNJ qui les calcule', () => {
    const ecrites = converti([{ nom: 'Ancien', ch: [4, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 99], sk: [], ta: [], tr: [], it: [] }]);
    expect(ecrites.pnj[0].entite.statblock!.char.B).toBe(99);
    expect(ficheDuNoyau(ecrites.pnj[0].entite).blessures[1]).toBe(99);
    const calculees = converti([{ ...NU, base: [...NU.base.slice(0, 11), 99] }]);
    expect(calculees.pnj[0].entite.statblock!.char.B).toBeUndefined();
  });

  it('porte l’espèce du catalogue et le nombre de chaque possession, nomme au rapport l’espèce perdue, et ôte de l’encadré la bourse que la v1 n’y montrait pas', () => {
    const espece = 'humains-reiklander';
    expect(entreeDe('species', espece, cat)).toBeDefined();
    const possession = ids('trappings')[0];
    const lu = converti([{ ...NU, origin: espece, it: [{ i: possession, nb: 3 }, { t: 'Objet de test', nb: 2 }] }, { ...NU, nom: 'Autre', origin: 'espece-hors-du-catalogue' }]);
    expect(lu.pnj.map((x) => x.entite.appearance?.species)).toEqual([espece, undefined]);
    expect(lu.pnj[0].entite).toMatchObject({ inventaire: { [possession]: { porte: true, count: 3 } }, objetsLibres: [{ texte: 'Objet de test', count: { fixed: 2 } }] });
    expect(lu.pnj[0].bourseDansLEncadre).toBeUndefined();
    expect(lu.refus).toEqual(['Autre : espèce « Espece hors du catalogue » hors du catalogue, perdue']);
  });

  it('donne à chaque PNJ converti un id que ni les PNJ gardés ni la conversion ne tiennent', () => {
    expect(converti([NU, NU], new Set(['v1-1', 'v1-3'])).pnj.map((x) => x.entite.id)).toEqual(['v1-2', 'v1-4']);
  });

  it('l’import refuse un export v1 ; « Convertir un export v1 » l’accepte, affiche son rapport, et deux conversions gardent deux PNJ', async () => {
    const racine = page();
    const envoyer = async (a: string, texte: string) => {
      const avant = racine.querySelector('.message[role="status"]')!.textContent;
      const input = racine.querySelector<HTMLInputElement>(`[data-a="${a}"]`)!;
      Object.defineProperty(input, 'files', { value: [new File([texte], 'export.json')], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await expect.poll(() => racine.querySelector('.message[role="status"]')!.textContent).not.toBe(avant);
      return racine.querySelector('.message[role="status"]')!.textContent;
    };
    expect(await envoyer('importer', EXPORT_V1)).toBe(REFUS_DE_LA_VERSION_1);
    const lu = converti([PNJ_V1]);
    expect(await envoyer('convertir', EXPORT_V1)).toBe(['1 personnage et 1 rencontre convertis.', ...lu.refus].join('\n'));
    expect([gardes(), rencontresGardees()]).toEqual([lu.pnj, lu.rencontres]);
    await envoyer('convertir', exportV1(NU));
    expect(gardes().map((x) => x.entite.id)).toEqual(['v1-1', 'v1-2']);
  });
});
