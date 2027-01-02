/**
 * Âge, taille, yeux et cheveux d'un héros : la procédure 4e les tire au document de SA race, la procédure 5e les laisse au
 * choix du joueur et lui propose ceux de la fiche de son espèce, sinon ceux de sa race ; le Codex de l'espèce les affiche.
 * LDB 06 l.389-452 ; NADJ 51 l.80-112 ; ADE II 08 l.177-214 ; CRB 006 l.21 ; CRB 008 l.45-51
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { libelleDeCouleur } from '../../data/schemas/catalogue/creation';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuBanc } from '../banc.testkit';
import { raceDetailSection } from '../codex/categories/personnage';
import { draftSpecies, newDraft, withSpecies } from './tiragesDuBrouillon';
import { choixDesYeux, physiquePropose, withCouleurDesCheveux, withCouleurDesYeux } from './physiqueAuChoix';
import { avecLePhysique } from './remplir.testkit';
import { rubriquesDeLaPage } from './vueDeLaCreation';
import { withAge, withTaille } from './choixDuBrouillon';
import { apresLeGeste } from './pagesDeLaCreation';

const livre = livreDe(catalogueDuBanc());
const source = { book: 'livre-de-base', page: 40 };

/** Chaque race reçoit des tables propres : un dé à une face d'Âge et de Taille, une rangée unique de couleur sur le dé du tableau,
 *  un ou deux tirages des yeux en alternance. */
const fixture: LivreDeTest = {
  ...livre,
  'races.json': livre['races.json']!.map((race, k) => ({
    ...race,
    age: { dice: { n: 1, sides: 1, plus: 100 + k }, source },
    taille: { dice: { n: 1, sides: 1, plus: 200 + k }, source },
    yeux: { source, tirages: (k % 2) + 1, entries: [{ id: 'yeux-de-test', label: `Yeux ${race.id}`, min: 2, max: 20 }] },
    cheveux: { source, entries: [{ id: 'cheveux-de-test', label: `Cheveux ${race.id}`, min: 2, max: 20 }] },
  })),
};
const races = fixture['races.json']!.map((r) => r.id);

const QUATRE = catalogueDeTest(fixture);
const CINQ = catalogueDeTest({ ...fixture, regles: { ...fixture.regles, 'creation-5e': true } });
/** Le même, la première espèce jouée en 5e sans physique à sa fiche. */
const [SANS_FICHE] = fixture['especesCrb.json']!.map((e) => e.id);
const CINQ_SANS_FICHE = catalogueDeTest({
  ...fixture, regles: { ...fixture.regles, 'creation-5e': true },
  'especesCrb.json': fixture['especesCrb.json']!.map(({ physique, ...e }) => (e.id === SANS_FICHE ? e : { ...e, physique })) as never,
});

/** Les espèces du catalogue que la procédure de `cat` sait jouer, chacune à sa race. */
const especesJouees = (cat: Catalogue) => collectionDuCatalogue('species', cat).filter((e) => !e.horsDeLaCreation).flatMap(({ id }) => {
  const espece = draftSpecies(withSpecies(newDraft(1, cat), id), cat);
  return espece ? [{ id, race: espece.refChar.id }] : [];
});

/** Les textes d'aide que la fiche de l'espèce `id` affiche, hors des rangées tirées de ses dés et de ses tables. */
const textesDAide = (id: string, race: string, cat: Catalogue) => {
  const textes = raceDetailSection(collectionDuCatalogue('species', cat).find((e) => e.id === id)!, cat).rows.flatMap((r) => (r.t === 'text' ? [r.text] : []));
  return textes.filter((texte) => !/^1d1\+/.test(texte) && texte !== `Yeux ${race}` && texte !== `Cheveux ${race}`);
};

describe('détails physiques au document de la race', () => {
  it('procédure 4e : chaque espèce jouée tire les tables de sa race, et ne propose rien au choix', () => {
    const cat = QUATRE;
    expect(newDraft(1, cat).procedure).toBe('4e');
    const especes = especesJouees(cat);
    expect(especes.length).toBeGreaterThan(0);
    for (const { id, race } of especes) {
      const d = avecLePhysique(withSpecies(newDraft(4242, cat), id), cat);
      const k = races.indexOf(race);
      const yeux = { id: 'yeux-de-test', colonne: race };
      expect({ age: d.age, taille: d.height, yeux: d.yeux, cheveux: d.cheveux }, id).toEqual({
        age: 101 + k,
        taille: 201 + k,
        yeux: k % 2 ? [yeux, yeux] : [yeux],
        cheveux: { id: 'cheveux-de-test', colonne: race },
      });
      expect([libelleDeCouleur('yeux', d.yeux?.[0], cat), libelleDeCouleur('cheveux', d.cheveux, cat)], id).toEqual([`Yeux ${race}`, `Cheveux ${race}`]);
      expect(physiquePropose(d, cat), id).toBeUndefined();
      expect([withTaille(d, 150, cat), withAge(d, 30, cat), withCouleurDesCheveux(d, 'cheveux-de-test', cat)].every((x) => x === d), id).toBe(true);
    }
  });

  it('procédure 5e : chaque espèce propose le physique de sa fiche, que le joueur pose à son gré (CRB 006 l.21 ; CRB 008 l.45-51)', () => {
    expect(newDraft(1, CINQ).procedure).toBe('5e');
    const especes = especesJouees(CINQ).filter(({ id }) => entreeDe('especesCrb', id, CINQ)!.physique);
    expect(especes.length).toBeGreaterThan(0);
    for (const { id } of especes) {
      const { age, taille, yeux, cheveux } = entreeDe('especesCrb', id, CINQ)!.physique!;
      const nu = withSpecies(newDraft(4242, CINQ), id);
      const bornes = ({ n, sides, plus = 0, fois = 1 }: { n: number; sides: number; plus?: number; fois?: number }) => [Math.round(n * fois + plus), Math.round(n * sides * fois + plus)];
      const propose = physiquePropose(nu, CINQ)!;
      expect([[propose.age.min, propose.age.max], [propose.height.min, propose.height.max]], id).toEqual([bornes(age.dice), bornes(taille.dice)]);
      expect([propose.yeux.map((c) => c.id), propose.cheveux.map((c) => c.id)], id).toEqual([yeux.map((c) => c.id), cheveux.map((c) => c.id)]);
      expect(choixDesYeux(nu, CINQ).couleurs, id).toEqual(propose.yeux);
      const [oeil, poil] = [yeux[yeux.length - 1], cheveux[cheveux.length - 1]];
      const pose = withCouleurDesCheveux(withCouleurDesYeux(withTaille(withAge(nu, propose.age.max + 7, CINQ), propose.height.min - 3, CINQ), 0, oeil.id, CINQ), poil.id, CINQ);
      expect({ age: pose.age, taille: pose.height, yeux: pose.yeux, cheveux: pose.cheveux }, `${id} : hors des bornes proposées aussi`).toEqual({
        age: propose.age.max + 7, taille: propose.height.min - 3, yeux: [{ id: oeil.id, colonne: id }], cheveux: { id: poil.id, colonne: id },
      });
      expect([libelleDeCouleur('yeux', pose.yeux?.[0], CINQ), libelleDeCouleur('cheveux', pose.cheveux, CINQ)], id).toEqual([oeil.label, poil.label]);
      expect(withCouleurDesCheveux(pose, 'cheveux-de-test', CINQ), `${id} : couleur de la race, hors de la fiche`).toBe(pose);
    }
  });

  it('procédure 5e : la page de l’identité offre l’âge, la taille, les yeux et les cheveux au choix, sans dé (CRB 006 l.21)', () => {
    let d = withSpecies(newDraft(4242, CINQ), especesJouees(CINQ)[0].id);
    const page = () => rubriquesDeLaPage(d, 'details', undefined, CINQ);
    expect(page().some((r) => r.id === 'physique'), 'aucun tirage').toBe(false);
    for (const id of ['reglerLAge', 'reglerLaTaille', 'choixYeux', 'choixCheveux']) {
      const r = page().find((x) => x.id === id);
      const offertes = r?.genre === 'choix' ? r.options.flatMap((o) => ('geste' in o && o.geste ? [o.geste] : [])) : [];
      expect(offertes.length, id).toBeGreaterThan(0);
      d = apresLeGeste(d, offertes[offertes.length - 1], CINQ);
    }
    const propose = physiquePropose(d, CINQ)!;
    expect({ age: d.age, taille: d.height, yeux: d.yeux, cheveux: d.cheveux }).toEqual({
      age: propose.age.max, taille: propose.height.max, yeux: [propose.yeux[propose.yeux.length - 1]], cheveux: propose.cheveux[propose.cheveux.length - 1],
    });
  });

  it('l’âge et la taille posés sont retenus entre leurs voisins : le plus proche d’avant les baisse, le plus proche d’après les monte (MyEdO/game#7875)', () => {
    const nu = withSpecies(newDraft(4242, CINQ), especesJouees(CINQ)[0].id);
    const pose = withTaille(withAge(nu, 30, CINQ), 150, CINQ);
    const reglage = (id: string) => {
      const r = rubriquesDeLaPage(pose, 'details', undefined, CINQ).find((x) => x.id === id);
      const nombres = r?.genre === 'choix' ? r.options.flatMap((o) => (o.genre === 'nombre' ? [o] : [])) : [];
      const k = nombres.findIndex((o) => o.choisie);
      return [nombres[k - 1]?.n, nombres[k]?.n, nombres[k + 1]?.n];
    };
    expect([reglage('reglerLAge'), reglage('reglerLaTaille')]).toEqual([[29, 30, 31], [149, 150, 151]]);
  });

  it('procédure 5e : une espèce dont la fiche ne dit rien du physique propose celui de sa race', () => {
    const cat = CINQ_SANS_FICHE;
    const d = withSpecies(newDraft(4242, cat), SANS_FICHE);
    const race = draftSpecies(d, cat)!.refChar.id;
    const k = races.indexOf(race);
    expect(physiquePropose(d, cat)).toEqual({
      age: { min: 101 + k, max: 101 + k }, height: { min: 201 + k, max: 201 + k },
      yeux: [{ id: 'yeux-de-test', colonne: race }], cheveux: [{ id: 'cheveux-de-test', colonne: race }],
    });
  });

  it('les deux procédures jouent à elles deux chaque race qu’une espèce de la création prend', () => {
    const jouees = new Set([QUATRE, CINQ].flatMap((cat) => especesJouees(cat).map(({ race }) => race)));
    expect([...jouees].sort()).toEqual([...new Set(fixture['species.json']!.filter((e) => !e.horsDeLaCreation).map((e) => e.refChar.id))].sort());
  });

  it('le Codex d’une espèce affiche l’Âge, la Taille et les couleurs du document de sa race', () => {
    const cat = QUATRE;
    for (const espece of collectionDuCatalogue('species', cat).filter((e) => !e.horsDeLaCreation)) {
      const k = races.indexOf(espece.refChar.id);
      const textes = raceDetailSection(espece, cat).rows.flatMap((r) => (r.t === 'text' ? [r.text] : []));
      expect(textes, espece.id).toEqual(expect.arrayContaining([
        `1d1+${100 + k} ans`, `1d1+${200 + k} cm`, `Yeux ${espece.refChar.id}`, `Cheveux ${espece.refChar.id}`,
      ]));
    }
  });

  it('une race affiche les textes d’aide de son document, et la Taille commune quand elle n’en a pas la sienne (#5951)', () => {
    const [aidee, nue] = [...new Set(collectionDuCatalogue('species', QUATRE).filter((e) => !e.horsDeLaCreation).map((e) => e.refChar.id))];
    const cat = catalogueDeTest({ ...fixture, 'races.json': fixture['races.json']!.map(({ aides: _, ...race }) => (race.id === aidee ? { ...race, aides: { nom: 'Aide au nom', age: 'Aide à l’âge', taille: 'Aide à la taille' } } : race)) });
    const espece = (race: string) => collectionDuCatalogue('species', cat).find((e) => !e.horsDeLaCreation && e.refChar.id === race)!.id;
    expect(textesDAide(espece(aidee), aidee, cat)).toEqual(['Aide à l’âge', 'Aide à la taille', 'Aide au nom']);
    expect(textesDAide(espece(nue), nue, cat)).toEqual([cat['details.json']!.texts.taille]);
  });
});
