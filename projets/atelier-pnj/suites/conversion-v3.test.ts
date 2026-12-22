// @vitest-environment jsdom
/** Le convertisseur du document de la version 3 (MyEdO/game#7427) : au chargement de ses clés comme à l'import, les choix
 *  du brouillon d'un PNJ créé façon PJ deviennent son brouillon entier, sa fiche inchangée, lui important (LDB 18 l.46) ; des choix abîmés laissent le
 *  PNJ sans brouillon, et c'est dit ; un document de la version 2 y passe par la version 3. */
import { beforeEach, describe, expect, it } from 'vitest';
import { careersForSpecies, especesOffertes, newDraft, refusDuBrouillon } from '../../../src/noyau';
import { brouillonDuPJ, faconPJ, ficheALaDivinite, personnageDuProfil, profilsDuBestiaire, type SceneEntity } from '../atelier';
import { CLE_DU_PNJ_EN_COURS_V2, CLE_DU_STOCKAGE_V2 } from '../conversion-v2';
import { CLE_DU_PNJ_EN_COURS_V3, CLE_DU_STOCKAGE_V3 } from '../conversion-v3';
import { chargerLePnjEnCours, chargerMesPnj, CLE_DU_PNJ_EN_COURS, CLE_DU_STOCKAGE, FORMAT, lireLeDocument } from '../mesPnj';
import { cat, POS, recharger } from './page.testkit';

const [ESPECE, CARRIERES] = especesOffertes(newDraft(0), cat).map((sp) => [sp.id, careersForSpecies(sp, false, cat).map((c) => c.id)] as const).find(([, c]) => c.length)!;
const CARRIERE = CARRIERES[0];
const D = brouillonDuPJ(ESPECE, CARRIERE, 5, { important: true });
/** Les choix d'un brouillon, tels que la version 3 les écrivait : ses Compétences d'espèce échangées, un choix de
 *  l'auteur que la graine seule ne rend pas. */
const [PLUS5, PLUS3] = [D.speciesPlus3, D.speciesPlus5];
const CHOIX = {
  seed: D.seed, speciesSkillAdvances: { plus5: PLUS5, plus3: PLUS3 }, speciesTalentChoices: D.speciesTalentChoices, randomSpecPicks: D.randomSpecPicks,
  talentRerolls: D.talentRerolls, talentsRolled: D.talentsRolled, specChoices: D.specChoices, ...(D.careerTalent ? { careerTalent: D.careerTalent } : {}),
};
/** L'entité de la version 3, sans importance écrite, sa fiche celle de ses choix au Niveau 2. */
const { important: _i, ...ENTITE } = { ...faconPJ({ id: 'pnj-0', kind: 'personnage', pos: POS }, { brouillon: { ...D, speciesPlus5: PLUS5, speciesPlus3: PLUS3 } }, { [CARRIERE]: 2 }), label: 'Ancien' } satisfies SceneEntity;
/** La même entité convertie. */
const CONVERTIE: SceneEntity = { ...ENTITE, important: true };
const documentDe = (version: 2 | 3, brouillon: unknown, rencontre?: string): string =>
  JSON.stringify({ format: FORMAT, version, pnj: [{ entite: ENTITE, ...(rencontre ? { rencontre } : {}), brouillon }], ...(version === 3 ? { rencontres: [] } : {}) });

beforeEach(() => localStorage.clear());

describe('le document de la version 3', () => {
  it.each([[3, CLE_DU_STOCKAGE_V3, CLE_DU_PNJ_EN_COURS_V3], [2, CLE_DU_STOCKAGE_V2, CLE_DU_PNJ_EN_COURS_V2]] as const)(
    'au chargement des clés de la version %i, le brouillon entier, complet, de même fiche ; les deux documents sous leur clé du jour, les anciennes effacées', (version, cle, cleEnCours) => {
      localStorage.setItem(cle, documentDe(version, CHOIX));
      localStorage.setItem(cleEnCours, documentDe(version, CHOIX));
      const mes = chargerMesPnj();
      const enCours = chargerLePnjEnCours();
      expect([mes.refus, enCours.refus]).toEqual([[], []]);
      for (const p of [mes.pnj[0], enCours.pnj!]) {
        expect(p.entite).toEqual(CONVERTIE);
        const d = p.brouillon!;
        expect([d.pnj, d.speciesPlus5, d.speciesPlus3, refusDuBrouillon(d, cat)]).toEqual([{ important: true }, PLUS5, PLUS3, null]);
        expect(ficheALaDivinite(d, ENTITE.heros!.carrieres, p.divinite)).toEqual(ENTITE.heros);
      }
      expect([cle, cleEnCours].map((k) => localStorage.getItem(k))).toEqual([null, null]);
      expect([CLE_DU_STOCKAGE, CLE_DU_PNJ_EN_COURS].map((k) => JSON.parse(localStorage.getItem(k)!).version)).toEqual([4, 4]);
      expect(chargerMesPnj().pnj).toEqual(JSON.parse(JSON.stringify(mes.pnj)));
    });

  it('un document de la version 2 passe de version en version : son PNJ façon PJ, et sa rencontre, dont le pion posé reste tel quel', () => {
    const lu = lireLeDocument(documentDe(2, CHOIX, 'Embuscade'));
    if ('erreur' in lu) throw new Error(lu.erreur);
    expect([lu.refus, lu.pnj[0].entite, !!lu.pnj[0].brouillon]).toEqual([[], CONVERTIE, true]);
    expect(lu.rencontres[0].scene.entities.filter((x) => x.heros).map((x) => 'important' in x)).toEqual([false]);
    expect(lu.rencontres.map((r) => [r.nom, r.scene.encounters.find((x) => x.id === r.combat)!.members!.length])).toEqual([['Embuscade', 1]]);
  });

  it('sans choix, un PNJ façon PJ devient important, un autre reste tel quel', () => {
    const autre = personnageDuProfil(profilsDuBestiaire()[0].id, 'pnj-1');
    const document = JSON.stringify({ format: FORMAT, version: 3, pnj: [{ entite: ENTITE }, { entite: autre }], rencontres: [] });
    expect(lireLeDocument(document)).toEqual({ pnj: [{ entite: CONVERTIE }, { entite: autre }], rencontres: [], refus: [] });
  });

  it.each<[string, unknown]>([
    ['null', null], ['une clé de trop', { ...CHOIX, inconnue: 1 }], ['un Talent inconnu', { ...CHOIX, careerTalent: { id: 'inconnu' } }],
  ])('des choix abîmés (%s) laissent le PNJ sans brouillon, sa fiche inchangée, et la page le dit une fois', (_, choix) => {
    for (const cle of [CLE_DU_STOCKAGE_V3, CLE_DU_PNJ_EN_COURS_V3]) localStorage.setItem(cle, documentDe(3, choix));
    const racine = recharger();
    expect(JSON.parse(localStorage.getItem(CLE_DU_STOCKAGE)!).pnj).toEqual([{ entite: CONVERTIE }]);
    expect(racine.querySelector('.message[role="status"]')!.textContent!.match(/Ancien : sa création pas à pas ne se reprend pas \(/g)).toHaveLength(1);
  });
});
