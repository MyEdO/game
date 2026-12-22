// @vitest-environment jsdom
/** Le convertisseur du document de la version 3 (MyEdO/game#6123), sur un document que l'atelier de la version 3 a écrit
 *  (`document-v3.json`) : chaque PNJ créé façon PJ garde sa fiche, et son brouillon les Talents d'espèce qu'il avait tirés,
 *  relances et utilisations comprises ; au chargement, il se réécrit sous la clé courante et la sienne s'efface. */
import { beforeEach, describe, expect, it } from 'vitest';
import { apresLeGesteDEspece, brouillonRepris, lisTalent, talentsDEspece, talentsDEspeceRetires } from '../atelier';
import { CLE_DU_STOCKAGE_V2 } from '../conversion-v2';
import { CLE_DU_STOCKAGE_V3 } from '../conversion-v3';
import { chargerMesPnj, CLE_DU_STOCKAGE, lireLeDocument, type Lecture } from '../mesPnj';
import v3 from './document-v3.json';

/** Les Talents d'espèce tirés de chaque PNJ, tels que l'atelier de la version 3 les montrait. */
const TIRES: Record<string, string[]> = {
  'pnj-garde': ['Très fort', 'Perspicace', 'Attirant'],
  'pnj-relance': ['Sixième sens', 'Réflexes foudroyants', 'Maître artisan'],
  'pnj-utilisation': ['Dur à cuire', 'Artiste (Mosaïque)'],
};
const lu = (texte: string): Lecture => {
  const l = lireLeDocument(texte);
  if ('erreur' in l) throw new Error(l.erreur);
  return l;
};
const suivi = (l: Lecture, id: string) => {
  const { entite, brouillon } = l.pnj.find((p) => p.entite.id === id)!;
  return { entite, suivi: brouillonRepris(entite, brouillon!) };
};
const tires = (l: Lecture) => Object.fromEntries(l.pnj.map(({ entite: { id } }) => [id, talentsDEspece(suivi(l, id).suivi.brouillon).tires.map((x) => x.nom)]));

beforeEach(() => localStorage.clear());

describe('le document de la version 3', () => {
  it('converti, chaque PNJ garde sa fiche et ses Talents tirés ; la relance porte deux jets', () => {
    const l = lu(JSON.stringify(v3));
    expect(l.refus).toEqual([]);
    expect(l.pnj.map((p) => p.entite)).toEqual(v3.pnj.map((p) => p.entite));
    expect(tires(l)).toEqual(TIRES);
    expect(Object.values(l.pnj.find((p) => p.entite.id === 'pnj-relance')!.brouillon!.jetsDesTalents).map((j) => j.length)).toEqual([1, 1, 2]);
  });

  it('un brouillon aux Talents non tirés n’en garde aucun', () => {
    const l = lu(JSON.stringify({ ...v3, pnj: v3.pnj.map((p) => ({ ...p, brouillon: { ...p.brouillon, talentsRolled: false } })) }));
    expect([l.refus, l.pnj.map((p) => p.brouillon!.jetsDesTalents)]).toEqual([[], [{}, {}, {}]]);
  });

  it('au chargement de sa clé, il passe sous la clé courante et la sienne s’efface ; relu, il est le même', () => {
    localStorage.setItem(CLE_DU_STOCKAGE_V3, JSON.stringify(v3));
    const converti = chargerMesPnj();
    expect([localStorage.getItem(CLE_DU_STOCKAGE_V3), JSON.parse(localStorage.getItem(CLE_DU_STOCKAGE)!).version]).toEqual([null, 4]);
    expect(chargerMesPnj()).toEqual(converti);
  });

  it('le brouillon d’un document de la version 2 se convertit aussi', () => {
    localStorage.setItem(CLE_DU_STOCKAGE_V2, JSON.stringify({ format: v3.format, version: 2, pnj: v3.pnj }));
    const l = chargerMesPnj();
    expect([l.refus, tires(l)]).toEqual([[], TIRES]);
  });
});

describe('les Talents d’espèce du brouillon suivi, retirés par la porte (LDB 05 l.484)', () => {
  it('retirés tous, chaque tirage a son jet et son utilisation, dont la fiche porte le Talent', () => {
    const { entite, suivi: avant } = suivi(lu(JSON.stringify(v3)), 'pnj-garde');
    for (let graine = 1; graine <= 6; graine++) {
      const { ent, suivi: apres } = talentsDEspeceRetires(entite, avant, graine);
      const noms = talentsDEspece(apres.brouillon).tires.map((x) => x.nom);
      expect(Object.values(apres.brouillon.jetsDesTalents)).toHaveLength(3);
      for (const nom of noms) expect(ent.heros!.talents.map(({ id, spec }) => ({ id, spec })), nom).toContainEqual({ spec: undefined, ...lisTalent(nom) });
    }
  });

  it('la relance d’un doublon tombe sur la graine donnée, les autres tirages gardés', () => {
    const { entite, suivi: neuf } = suivi(lu(JSON.stringify(v3)), 'pnj-garde');
    const [premier, second] = Object.keys(neuf.brouillon.jetsDesTalents) as (keyof typeof neuf.brouillon.jetsDesTalents)[];
    const doublon = { ...neuf.brouillon, jetsDesTalents: { ...neuf.brouillon.jetsDesTalents, [second]: neuf.brouillon.jetsDesTalents[premier] } };
    const relance = talentsDEspece(doublon).tires[1].relance!;
    const apres = [1, 2, 3].map((g) => apresLeGesteDEspece(entite, { brouillon: doublon, applique: doublon }, relance, g).suivi.brouillon.jetsDesTalents);
    expect(new Set(apres.map((j) => j[second][1])).size, 'trois graines, plusieurs jets').toBeGreaterThan(1);
    expect(apres.map((j) => ({ ...j, [second]: [j[second][0]] }))).toEqual(apres.map(() => doublon.jetsDesTalents));
  });
});
