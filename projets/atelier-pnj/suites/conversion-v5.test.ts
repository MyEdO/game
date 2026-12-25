// @vitest-environment jsdom
/** Le convertisseur du document de la version 5 (MyEdO/game#7680) : au chargement de ses clés comme à l'import, les Sorts
 *  qu'un brouillon a choisis restent choisis, et rien d'autre ne change. */
import { beforeEach, expect, it } from 'vitest';
import { apresLeGeste, rubriquesDeLaPage } from '../../../src/noyau';
import { brouillonDuPJ, faconPJ, leve, type CreatorDraft, type SceneEntity } from '../atelier';
import { CLE_DU_PNJ_EN_COURS_V5, CLE_DU_STOCKAGE_V5 } from '../conversion-v5';
import { chargerLePnjEnCours, chargerMesPnj, CLE_DU_PNJ_EN_COURS, CLE_DU_STOCKAGE, FORMAT, lireLeDocument, rencontreNeuve } from '../mesPnj';
import v5 from './document-v5.json';
import { cat, POS } from './page.testkit';

/** Le brouillon `d` après chaque option du choix `id` de la page des Talents. */
const apresChaque = (d: CreatorDraft, id: string): CreatorDraft[] =>
  rubriquesDeLaPage(d, 'skills.talents', undefined, cat).flatMap((r) => (r.genre === 'choix' && r.id === id ? r.options.map((o) => apresLeGeste(d, o.geste, cat)) : []));
/** Un sorcier de Magie mineure dont le premier Sort d'office laisse sa place au dernier offert. */
const DEPART = leve(apresChaque(brouillonDuPJ('humains-reiklander', 'sorcier', 5, { important: true }), 'talentDeCarriere').find((d) => d.careerTalent?.id === 'magie-mineure')!, 'presentation');
const [BROUILLON] = apresChaque(apresChaque(DEPART, 'sorts')[0], 'sorts').slice(-1);
const ENTITE: SceneEntity = { ...faconPJ({ id: 'pnj-0', kind: 'personnage', pos: POS }, { brouillon: BROUILLON }, { sorcier: 1 }), label: 'Ancien' };
const { sortsChoisis, ...RESTE } = BROUILLON;
const TEXTE = JSON.stringify({ format: FORMAT, version: 5, pnj: [{ entite: ENTITE, brouillon: { ...RESTE, pettySpells: sortsChoisis } }], rencontres: [rencontreNeuve('Pont')] });
const ATTENDU = JSON.parse(JSON.stringify({ entite: ENTITE, brouillon: BROUILLON }));

beforeEach(() => localStorage.clear());

it('les Sorts choisis de la version 5 restent choisis à l’import, la rencontre avec eux', () => {
  expect(sortsChoisis).toHaveLength(DEPART.sortsChoisis.length);
  expect(sortsChoisis).not.toEqual(DEPART.sortsChoisis);
  const lu = lireLeDocument(TEXTE);
  if ('erreur' in lu) throw new Error(lu.erreur);
  expect([JSON.parse(JSON.stringify(lu.pnj)), lu.rencontres.map((r) => r.nom), lu.refus]).toEqual([[ATTENDU], ['Pont'], []]);
});

it('au chargement, les deux documents passent sous leur clé du jour, une seule fois', () => {
  localStorage.setItem(CLE_DU_STOCKAGE_V5, TEXTE);
  localStorage.setItem(CLE_DU_PNJ_EN_COURS_V5, TEXTE);
  const mes = chargerMesPnj();
  expect(JSON.parse(JSON.stringify([mes.pnj, chargerLePnjEnCours()]))).toEqual([[ATTENDU], { pnj: ATTENDU, refus: [] }]);
  expect([CLE_DU_STOCKAGE_V5, CLE_DU_PNJ_EN_COURS_V5].map((k) => localStorage.getItem(k))).toEqual([null, null]);
  expect([CLE_DU_STOCKAGE, CLE_DU_PNJ_EN_COURS].map((k) => JSON.parse(localStorage.getItem(k)!).version)).toEqual([6, 6]);
  expect(chargerMesPnj()).toEqual(mes);
});

it('un document qui n’est pas celui d’une version connue est refusé, un PNJ illisible écarté sans arrêter les autres', () => {
  expect(lireLeDocument(JSON.stringify({ ...v5, version: 7 }))).toHaveProperty('erreur');
  const lu = lireLeDocument(JSON.stringify({ ...v5, pnj: [null, { ...v5.pnj[0], brouillon: null }, v5.pnj[0]] }));
  if ('erreur' in lu) throw new Error(lu.erreur);
  expect([lu.pnj.length, lu.ecartes.pnj, lu.refus.length]).toEqual([2, [null], 2]);
});
