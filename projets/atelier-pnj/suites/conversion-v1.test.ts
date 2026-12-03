// @vitest-environment jsdom
/** Le convertisseur d'un export de l'atelier d'origine (version 1) : un PNJ v1 à talent à modificateur, à mutation et à
 *  renfort garde, en statbloc, les valeurs que l'ancien atelier affichait (recalculées ici depuis la fixture, au format
 *  de `build()` de l'atelier d'origine) ; un id hors du catalogue est retiré et nommé au rapport ; l'import refuse un
 *  export v1, « Convertir un export v1 » l'accepte. MyEdO/game#5705 */
import { beforeEach, describe, expect, it } from 'vitest';
import { bibliothequeDeLHote } from '../../../src/hote/catalogue';
import { CHAR_KEYS, categoryByKey, entreeDe, type CharKey } from '../../../src/noyau';
import { caracteristiqueDeLaCompetence, libelleDe, profilsDuBestiaire } from '../atelier';
import { RENFORTS } from '../aides';
import { convertirLExportV1 } from '../conversion-v1';
import { REFUS_DE_LA_VERSION_1 } from '../mesPnj';
import { cat, ficheDuNoyau, gardes, page } from './page.testkit';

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
const mutation = aModificateur('mutations');
const renfort = RENFORTS[RENFORTS.length - 1];
/** Une Compétence sans spécialisation. */
const competence = ids('skills').find((id) => !entreeDe('skills', id, cat)!.specsSource)!;
const profil = profilsDuBestiaire()[0].id;

/** Un PNJ v1 au format de l'atelier d'origine (`build()`, `template.html`), à talent à modificateur, à mutation et à
 *  renfort, un Trait et un sort hors du catalogue, une carrière. */
const PNJ_V1 = {
  nomAuto: false, nom: 'PNJ de test', genre: 'f', noms: 'humain', desc: 'Description de test', sous: '', model: profil, origin: '',
  career: ids('careers')[0], level: 2, next: [], talMode: 'un', hero: renfort.id, beast: '', src: null,
  base: [4, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, null], base0: [4, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, null],
  cadv: [0, 5, 0, 5, 10, 0, 0, 5, 0, 0, 0, 0], ch: [], bAuto: true,
  sk: [{ id: competence, spec: null, adv: 7 }], ta: [{ id: talent, spec: null, n: 1 }],
  tr: [{ id: 'guide-trait-hors-du-catalogue', v: null, arg: null, r: null, n: null }],
  it: [{ i: ids('trappings')[0] }, { t: 'Objet de test' }], sp: ['guide-sort-hors-du-catalogue'], mu: [mutation],
  spSk: {}, spRnd: [], spPick: {}, spPickR: {}, app: true, appV: 'Apparence de test', purse: true, purseV: [1, 2, 3],
  notes: 'Note de test', notesOn: true, renc: 'Rencontre de test',
};
const EXPORT_V1 = JSON.stringify({ format: 'atelier-des-pnj', version: 1, pnj: [PNJ_V1] });

/** Le profil que l'ancien atelier affichait pour `PNJ_V1` (`recompute`, `profMods`, `calcB`) : M, les 10
 *  Caractéristiques, les Blessures. */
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
  return { M, ch, B: b(ch.force) + 2 * b(ch.endurance) + b(ch['force-mentale']) };
}

beforeEach(() => localStorage.clear());

describe('convertisseur v1', () => {
  it('garde les valeurs affichées v1 : profil, Blessures et Compétence, talent à modificateur, mutation et renfort', () => {
    const lu = convertirLExportV1(EXPORT_V1);
    if ('erreur' in lu) throw new Error(lu.erreur);
    expect(lu.pnj).toHaveLength(1);
    const f = ficheDuNoyau(lu.pnj[0].entite);
    const v1 = profilV1();
    expect(f.mouvement).toBe(v1.M);
    expect(Object.fromEntries(f.caracteristiques.map((c) => [c.cle, c.valeur]))).toEqual(v1.ch);
    expect(f.blessures[1]).toBe(v1.B);
    expect(f.competences.map((c) => c.valeur)).toEqual([v1.ch[caracteristiqueDeLaCompetence(competence)] + 7]);
    expect(lu.pnj[0]).toMatchObject({ entite: { label: PNJ_V1.nom, mutations: [mutation], appearance: { sex: 'F' }, inventaire: { [ids('trappings')[0]]: true } }, rencontre: PNJ_V1.renc });
    for (const x of [PNJ_V1.notes, PNJ_V1.desc, PNJ_V1.appV, 'Objet de test']) expect(lu.pnj[0].notes).toContain(x);
  });

  it('retire et nomme au rapport chaque id hors du catalogue, et le parcours de carrière perdu', () => {
    const lu = convertirLExportV1(EXPORT_V1);
    if ('erreur' in lu) throw new Error(lu.erreur);
    expect(lu.rapport).toHaveLength(1);
    expect(lu.rapport[0]).toContain('« guide-trait-hors-du-catalogue »');
    expect(lu.rapport[0]).toContain('« guide-sort-hors-du-catalogue »');
    expect(lu.rapport[0]).toContain(`parcours de carrière perdu (${libelleDe('careers', PNJ_V1.career)} 2)`);
    expect(lu.pnj[0].entite.statblock!.traits).toBeUndefined();
    expect(lu.pnj[0].entite.combat).toBeUndefined();
  });

  it('l’import refuse un export v1 ; « Convertir un export v1 » l’accepte et affiche son rapport', async () => {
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
    const lu = convertirLExportV1(EXPORT_V1);
    if ('erreur' in lu) throw new Error(lu.erreur);
    expect(await envoyer('convertir', EXPORT_V1)).toBe(['1 PNJ converti(s).', ...lu.rapport].join('\n'));
    expect(gardes()).toEqual(lu.pnj);
  });
});
