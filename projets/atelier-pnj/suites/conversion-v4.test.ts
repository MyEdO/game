// @vitest-environment jsdom
/** Le convertisseur du document de la version 4 (MyEdO/game#7507) : chaque PNJ rangé que sa rencontre ne tient pas s'y
 *  pose, ennemi, une fois ; les autres n'y entrent pas deux fois ; aucun ne garde sa rencontre. Un document de chaque
 *  version arrive à celle du jour sans double pose, et ce qui ne tient pas se dit une fois. */
import { beforeEach, describe, expect, it } from 'vitest';
import { nomme, personnageDuProfil, profilsDuBestiaire, type SceneEntity } from '../atelier';
import { convertirLExportV1 } from '../conversion-v1';
import { CLE_DU_STOCKAGE_V3 } from '../conversion-v3';
import { CLE_DU_PNJ_EN_COURS_V4, CLE_DU_STOCKAGE_V4 } from '../conversion-v4';
import {
  chargerLePnjEnCours,
  chargerMesPnj,
  CLE_DU_PNJ_EN_COURS,
  CLE_DU_STOCKAGE,
  FORMAT,
  lireLeBrut,
  rencontreNeuve,
  type Lecture,
  type RencontreGardee,
} from '../mesPnj';
import { ajouter, campDe, membresDe } from '../rencontres';

const [A, B] = profilsDuBestiaire();
const pnj = (id: string, label: string, profil = A.id): SceneEntity => nomme(personnageDuProfil(profil, id), label);
const [OTTO, HANS] = [pnj('pnj-1', 'Otto'), pnj('pnj-2', 'Hans', B.id)];
const range = (entite: SceneEntity, rencontre: string) => ({ entite, rencontre });
const v4 = (pnjBruts: unknown[], rencontres: unknown[]) => ({ format: FORMAT, version: 4, pnj: pnjBruts, rencontres });

/** Ce que la lecture de `brut` rend. */
function lu(brut: unknown): Lecture {
  const r = lireLeBrut(JSON.parse(JSON.stringify(brut)));
  if ('erreur' in r) throw new Error(r.erreur);
  return r;
}
/** Chaque rencontre : son nom, et ses pions, chacun son nom et son camp. */
const pions = (rencontres: readonly RencontreGardee[]) => rencontres.map((r) => [r.nom, membresDe(r).map((m) => [m.entite.label, campDe(m)])]);

beforeEach(() => localStorage.clear());

describe('le document de la version 4', () => {
  it('chaque PNJ rangé sans pion se pose, ennemi, dans sa rencontre ou dans une neuve ; il perd sa rencontre et reste gardé', () => {
    const l = lu(v4([range(OTTO, 'Pont'), range(HANS, 'Gué'), { entite: pnj('pnj-3', 'Libre') }], [rencontreNeuve('Pont')]));
    expect([pions(l.rencontres), l.refus]).toEqual([[['Pont', [['Otto', 'ennemis']]], ['Gué', [['Hans', 'ennemis']]]], []]);
    expect(l.pnj).toEqual([{ entite: OTTO }, { entite: HANS }, { entite: pnj('pnj-3', 'Libre') }]);
  });

  it('un PNJ déjà posé, à l’un ou l’autre camp, retouché sous son nom ou numéroté, ne se pose pas à nouveau, et sa scène reste telle quelle', () => {
    let r = ajouter(rencontreNeuve('Pont'), 'groupe', nomme(OTTO, 'Otto 2'), 1).rencontre;
    r = ajouter(r, 'ennemis', nomme(personnageDuProfil(A.id), 'Hans'), 1).rencontre;
    const l = lu(v4([range(OTTO, 'Pont'), range(HANS, 'Pont')], [r]));
    expect([l.rencontres, l.refus]).toEqual([[JSON.parse(JSON.stringify(r))], []]);
  });

  it('une troupe rangée se pose entière, ses exemplaires égaux compris', () => {
    const troupe = [1, 2, 3].map((n) => range(pnj(`pnj-${n}`, `Garde ${n}`), 'Pont'));
    expect(pions(lu(v4(troupe, [])).rencontres)).toEqual([['Pont', [1, 2, 3].map((n) => [`Garde ${n}`, 'ennemis'])]]);
  });

  it('un plateau sans rencontre à lancer en reçoit une, que ses PNJ rangés composent', () => {
    const { scene } = rencontreNeuve('Pont');
    const [r] = lu(v4([range(OTTO, 'Pont'), range(HANS, 'Pont')], [{ nom: 'Pont', scene: { ...scene, encounters: [] }, combat: null }])).rencontres;
    expect(r.combat).not.toBeNull();
    expect(pions([r])).toEqual([['Pont', [['Otto', 'ennemis'], ['Hans', 'ennemis']]]]);
  });

  it('ce qui ne tient pas, une rencontre illisible et un PNJ refusé se disent une fois', () => {
    const plein = rencontreNeuve('Plein');
    const { w, h } = plein.scene.dimensions;
    /** La case que le modèle de la première pose rend, la seconde la prend. */
    const foule = [w * h, 1].reduce((r, fois) => ajouter(r, 'ennemis', personnageDuProfil(A.id), fois).rencontre, plein);
    const refuse = { ...OTTO, id: 'pnj-4', creature: { id: 'hors-du-bestiaire' } };
    const l = lu(v4([range(OTTO, 'Plein'), range(refuse as SceneEntity, 'Plein')], [foule, { nom: 'Abîmée', scene: {}, combat: null }]));
    expect(l.refus.filter((x) => x === 'Rencontre « Plein » : Otto : posé 0 fois sur 1, faute de place')).toHaveLength(1);
    expect([l.refus.filter((x) => x.startsWith('Rencontre « Abîmée »')).length, l.refus.filter((x) => x.startsWith('PNJ 2 : ')).length, l.refus.length]).toEqual([1, 1, 3]);
    expect(l.pnj).toEqual([{ entite: OTTO }]);
  });

  it('au chargement, les deux documents passent sous leur clé du jour, une seule fois', () => {
    localStorage.setItem(CLE_DU_STOCKAGE_V4, JSON.stringify(v4([range(OTTO, 'Pont')], [])));
    localStorage.setItem(CLE_DU_PNJ_EN_COURS_V4, JSON.stringify(v4([range(OTTO, 'Pont')], [])));
    const mes = chargerMesPnj();
    expect([pions(mes.rencontres), chargerLePnjEnCours()]).toEqual([[['Pont', [['Otto', 'ennemis']]]], { pnj: { entite: OTTO }, refus: [] }]);
    expect([CLE_DU_STOCKAGE_V4, CLE_DU_PNJ_EN_COURS_V4].map((k) => localStorage.getItem(k))).toEqual([null, null]);
    expect([CLE_DU_STOCKAGE, CLE_DU_PNJ_EN_COURS].map((k) => JSON.parse(localStorage.getItem(k)!).version)).toEqual([7, 7]);
    expect(chargerMesPnj()).toEqual(mes);
  });
});

describe('les versions d’avant mènent à celle du jour sans double pose', () => {
  it('version 1 : le PNJ rangé se pose une fois', () => {
    const v1 = { nom: 'Otto', renc: 'Pont', ch: [4, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 12], sk: [], ta: [], tr: [], it: [] };
    const l = convertirLExportV1(JSON.stringify({ format: FORMAT, version: 1, pnj: [v1] }));
    if ('erreur' in l) throw new Error(l.erreur);
    expect([pions(l.rencontres), l.refus, 'rencontre' in l.pnj[0]]).toEqual([[['Pont', [['Otto', 'ennemis']]]], [], false]);
  });

  it('version 2 : chacun à son camp et à son nombre, sans plus ; ce qui ne tient pas se dit une fois', () => {
    const deux = (fois: number) => ({ format: FORMAT, version: 2, pnj: [{ ...range(OTTO, 'Pont'), dansLeCamp: { camp: 'allies', fois } }, range(HANS, 'Pont')] });
    expect(pions(lu(deux(2)).rencontres)).toEqual([['Pont', [['Otto', 'groupe'], ['Otto', 'groupe'], ['Hans', 'ennemis']]]]);
    const { w, h } = rencontreNeuve('Pont').scene.dimensions;
    const { refus } = lu(deux(w * h));
    expect([refus.filter((x) => x.includes('Hans')), refus.length]).toEqual([['Rencontre « Pont » : Hans : posé 0 fois sur 1, faute de place'], 2]);
  });

  it('version 3 : le PNJ déjà posé reste seul, l’autre entre', () => {
    const r = ajouter(rencontreNeuve('Pont'), 'groupe', OTTO, 1).rencontre;
    localStorage.setItem(CLE_DU_STOCKAGE_V3, JSON.stringify({ ...v4([range(OTTO, 'Pont'), range(HANS, 'Pont')], [r]), version: 3 }));
    expect(pions(chargerMesPnj().rencontres)).toEqual([['Pont', [['Otto', 'groupe'], ['Hans', 'ennemis']]]]);
  });
});
