/** #3578 L2a — le Tableau des Classes et Carrières aléatoires (LDB 05 l.214-299), ses portions (MDG 09 l.9) et ses
 *  variantes (AA 02 l.109-128) : couverture du dé, une portion par colonne, étendue d'un seul tenant, coupures de la
 *  base, carrière détaillée d'une variante, portée des seconds jets portée par la colonne (`tableauDuLdb`). */
import { describe, expect, it } from 'vitest';
import { validateDataset } from '../validate';
import carrieresAleatoiresJson from '../../carrieres-aleatoires.json';
import speciesJson from '../../species.json';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

type Rangee = { id: string; min: number; max: number };
type Colonne = { id: string; die?: { n: number; sides: number }; kind: string; colonne?: string; carriere?: string; tableauDuLdb?: boolean; entries: Rangee[]; variants?: { when: { coeur: string }; source: { book: string; page: number }; entries: Rangee[] }[] };
const clone = () => structuredClone(carrieresAleatoiresJson) as unknown as Colonne[];
const doc = (docs: Colonne[], id: string) => docs.find((d) => d.id === id)!;
const FICHIER = 'carrieres-aleatoires.json';

describe('carrieres-aleatoires.json — colonnes, portions et couverture du dé', () => {
  it('le schéma accepte le document RÉEL', () => {
    expect(validateDataset(FICHIER, carrieresAleatoiresJson, catalogueDuProcessus())).toBeNull();
  });

  it('REFUSE, en la nommant, une seconde portion sur la même colonne', () => {
    const docs = clone();
    const copie = structuredClone(doc(docs, 'cotiers-humain'));
    copie.id = 'cotiers-humain-bis';
    copie.entries = copie.entries.map((r) => (r.min === 63 ? { ...r, id: 'officier' } : r));
    docs.push(copie);
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/cotiers-humain-bis : la colonne « humain » porte déjà la portion « cotiers-humain » : une seule portion par colonne/);
  });

  it('REFUSE, en la nommant, une rangée de base qui chevauche une borne de l’étendue de la portion', () => {
    const docs = clone();
    const base = doc(docs, 'humain').entries;
    base.find((r) => r.max === 59)!.max = 60;
    base.find((r) => r.min === 60)!.min = 61;
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/cotiers-humain : la rangée 59-60 \(sorcier\) de la colonne « humain » chevauche une borne de l'étendue 60-73 de la portion/);
  });

  it('REFUSE, en nommant le trou, une portion qui ne couvre pas son étendue d’un seul tenant', () => {
    const docs = clone();
    const portion = doc(docs, 'cotiers-humain');
    portion.entries = portion.entries.filter((r) => r.min !== 67);
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/cotiers-humain : les rangées de la portion ne couvrent pas 60-73 d'un seul tenant — .*68/);
  });

  it('REFUSE, en nommant le trou, une colonne de base qui ne couvre pas le d100', () => {
    const docs = clone();
    const base = doc(docs, 'ogre');
    base.entries.splice(3, 1);
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/ogre : les rangées ne couvrent pas le 1d100 d'un seul tenant/);
  });

  it('la variante d’une colonne sous un cœur couvre le d100, et sa portion s’y pose', () => {
    const sousLe5e = (entries: Rangee[]) => {
      const docs = clone();
      doc(docs, 'humain').variants = [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 36 }, entries }];
      return validateDataset(FICHIER, docs, catalogueDuProcessus());
    };
    const base = doc(clone(), 'humain').entries;
    expect(sousLe5e(base)).toBeNull();
    expect(sousLe5e(base.filter((r) => r.min !== 1))).toMatch(/humain : les rangées ne couvrent pas le 1d100 d'un seul tenant/);
    const decalees = base.map((r) => (r.max === 59 ? { ...r, max: 60 } : r.min === 60 ? { ...r, min: 61 } : r));
    expect(sousLe5e(decalees)).toMatch(/cotiers-humain : la rangée 59-60 \(sorcier\) de la colonne « humain » chevauche une borne de l'étendue 60-73 de la portion/);
  });

  it('REFUSE une portion dont `colonne` désigne une autre portion', () => {
    const docs = clone();
    doc(docs, 'cotiers-humain').colonne = 'cotiers-nain';
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/« cotiers-nain » est hors de la sous-liste « colonne »/);
  });

  it('REFUSE une espèce dont `refCareer` désigne une portion', () => {
    const especes = structuredClone(speciesJson);
    especes[0].refCareer = 'cotiers-humain';
    expect(validateDataset('species.json', especes, catalogueDuProcessus())).toMatch(/« cotiers-humain » est hors de la sous-liste « colonne »/);
  });

  it('REFUSE une espèce dont `refCareer` désigne une variante', () => {
    const especes = structuredClone(speciesJson);
    especes[0].refCareer = 'variantes-soldat';
    expect(validateDataset('species.json', especes, catalogueDuProcessus())).toMatch(/« variantes-soldat » est hors de la sous-liste « colonne »/);
  });

  it('REFUSE, en nommant le trou, une variante qui ne couvre pas le d100', () => {
    const docs = clone();
    doc(docs, 'variantes-soldat').entries.splice(2, 1);
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/variantes-soldat : les rangées ne couvrent pas le 1d100 d'un seul tenant/);
  });

  it('REFUSE, en la nommant, une variante dont aucune rangée ne désigne sa carrière détaillée', () => {
    const docs = clone();
    doc(docs, 'variantes-erudit').entries[0].id = 'artisan';
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/variantes-erudit : aucune rangée ne désigne la carrière détaillée « erudit »/);
  });

  it('REFUSE, en la nommant, une portion sans `colonne`', () => {
    const docs = clone();
    delete doc(docs, 'cotiers-nain').colonne;
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/« cotiers-nain » \(kind « portion »\) exige « colonne »/);
  });

  it('REFUSE, en la nommant, une portion qui porte un dé : elle se tire au dé de sa colonne (MDG 09 l.9)', () => {
    const docs = clone();
    doc(docs, 'cotiers-humain').die = { n: 1, sides: 100 };
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/« die » n’appartient qu’au\(x\) cas kind « colonne, variante » — refusée sur « cotiers-humain » \(kind « portion »\)/);
  });

  it('REFUSE, en la nommant, une colonne sans dé (LDB 05 l.214)', () => {
    const docs = clone();
    delete doc(docs, 'nain').die;
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/« nain » \(kind « colonne »\) exige « die »/);
  });

  it('REFUSE, en la nommant, une variante sans `carriere`', () => {
    const docs = clone();
    delete doc(docs, 'variantes-erudit').carriere;
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/« variantes-erudit » \(kind « variante »\) exige « carriere »/);
  });

  it('REFUSE, en la nommant, `tableauDuLdb` sur une portion et sur une variante : la portée est un fait de la colonne (AA 02 l.109 ; VDM 03 l.17)', () => {
    const surPortion = clone();
    doc(surPortion, 'cotiers-humain').tableauDuLdb = true;
    expect(validateDataset(FICHIER, surPortion, catalogueDuProcessus())).toMatch(/« tableauDuLdb » n’appartient qu’au\(x\) cas kind « colonne » — refusée sur « cotiers-humain » \(kind « portion »\)/);
    const surVariante = clone();
    doc(surVariante, 'variantes-sorcier').tableauDuLdb = true;
    expect(validateDataset(FICHIER, surVariante, catalogueDuProcessus())).toMatch(/« tableauDuLdb » n’appartient qu’au\(x\) cas kind « colonne » — refusée sur « variantes-sorcier » \(kind « variante »\)/);
  });

  it('REFUSE, en la nommant, une portée `colonnes` sur une variante', () => {
    const docs = clone();
    Object.assign(doc(docs, 'variantes-soldat'), { colonnes: ['humain'] });
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/élément « variantes-soldat »: Clé non reconnue : "colonnes"/);
  });

  it('REFUSE, en les nommant, deux variantes de la même carrière détaillée', () => {
    const docs = clone();
    const seconde = structuredClone(doc(docs, 'variantes-soldat'));
    seconde.id = 'variantes-soldat-bis';
    docs.push(seconde);
    expect(validateDataset(FICHIER, docs, catalogueDuProcessus())).toMatch(/variantes-soldat-bis : la carrière détaillée « soldat » porte déjà la variante « variantes-soldat » : une seule variante par carrière détaillée/);
  });
});
