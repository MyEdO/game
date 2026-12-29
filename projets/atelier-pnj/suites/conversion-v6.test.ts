// @vitest-environment jsdom
/** Le convertisseur du document de la version 6 (MyEdO/game#1463) : au chargement de ses clés comme à l'import, chaque
 *  PNJ, son brouillon et sa rencontre restent, aux noms de champ du jour, et les textes de l'auteur ne changent pas. */
import { beforeEach, expect, it } from 'vitest';
import { CLE_DU_PNJ_EN_COURS_V6, CLE_DU_STOCKAGE_V6 } from '../conversion-v6';
import { chargerLePnjEnCours, chargerMesPnj, CLE_DU_PNJ_EN_COURS, CLE_DU_STOCKAGE, ecrireLeDocument, lireLeBrut, lireLeDocument } from '../mesPnj';
import { membresDe } from '../rencontres';
import v6 from './document-v6.json';

const TEXTE = JSON.stringify(v6);

beforeEach(() => localStorage.clear());

it('un document que la version 6 a écrit se lit sans rien perdre ni refuser', () => {
  const lu = lireLeDocument(TEXTE);
  if ('erreur' in lu) throw new Error(lu.erreur);
  expect([lu.refus, lu.ecartes]).toEqual([[], { pnj: [], rencontres: [] }]);
  const [ilse, meneur] = lu.pnj;
  expect([ilse.notes, ilse.apparence, ilse.entite.objetsLibres, ilse.entite.inventaire?.dague]).toEqual([
    'cible : le bailli', 'Brune', [{ texte: 'Lettre cachetée', count: { fixed: 3 } }], { count: 4 },
  ]);
  const { eyes, hair, jetsDuPhysique } = v6.pnj[0].brouillon!;
  expect([ilse.brouillon?.yeux, ilse.brouillon?.cheveux, ilse.brouillon?.jetsDuPhysique]).toEqual([
    eyes, hair, { age: jetsDuPhysique!.age, height: jetsDuPhysique!.height, yeux: jetsDuPhysique!.eyes, cheveux: jetsDuPhysique!.hair },
  ]);
  expect([meneur.entite.combat?.gabarits?.[0].choix, meneur.entite.combat?.optionals?.[0]]).toEqual([
    { skills: v6.pnj[1].entite.combat!.gabarits[0].choix.competences }, { id: 'souffle', value: 10, arg: 'poison', difficulty: 'difficile' },
  ]);
  expect(lu.rencontres.map((r) => [r.nom, membresDe(r).length])).toEqual([['Pont', 2]]);
});

it('au chargement, les deux documents passent sous leur clé du jour, une seule fois', () => {
  localStorage.setItem(CLE_DU_STOCKAGE_V6, TEXTE);
  localStorage.setItem(CLE_DU_PNJ_EN_COURS_V6, JSON.stringify({ ...v6, pnj: v6.pnj.slice(0, 1), rencontres: [] }));
  const mes = chargerMesPnj();
  expect(chargerLePnjEnCours().pnj).toEqual(mes.pnj[0]);
  expect([CLE_DU_STOCKAGE_V6, CLE_DU_PNJ_EN_COURS_V6].map((k) => localStorage.getItem(k))).toEqual([null, null]);
  expect([CLE_DU_STOCKAGE, CLE_DU_PNJ_EN_COURS].map((k) => JSON.parse(localStorage.getItem(k)!).version)).toEqual([7, 7]);
  expect(chargerMesPnj()).toEqual(mes);
});

it('un personnage gardé par la version 5 se lit aux noms du jour, et ce que la version 7 écrit ne change plus', () => {
  const lu = lireLeBrut({ ...v6, version: 5 });
  if ('erreur' in lu) throw new Error(lu.erreur);
  expect([lu.pnj.length, lu.rencontres.length, lu.refus]).toEqual([2, 1, []]);
  expect(lireLeDocument(ecrireLeDocument(lu.pnj, lu.rencontres))).toEqual(lu);
});

it('la mort prédite que les versions 6 et 7 ont écrite en spécialisation se lit au Talent, et la version du jour la garde (MyEdO/game#1621)', () => {
  const lire = (brut: unknown) => {
    const lu = lireLeBrut(brut);
    if ('erreur' in lu) throw new Error(lu.erreur);
    return lu;
  };
  const [garde] = lire(v6).pnj;
  const heros = { ...garde.entite.heros!, talents: garde.entite.heros!.talents.map((t) => (t.id === 'destinee' ? { ...t, spec: 'Un pont brisé' } : t)) };
  const lu = lire({ format: v6.format, version: 7, pnj: [{ ...garde, entite: { ...garde.entite, heros } }], rencontres: [] });
  expect(lu.refus).toEqual([]);
  expect(lu.pnj[0].entite.heros?.talents.find((t) => t.id === 'destinee')).toEqual({ id: 'destinee', times: 1, prediction: 'Un pont brisé' });
  expect(lireLeDocument(ecrireLeDocument(lu.pnj, []))).toEqual(lu);
});
