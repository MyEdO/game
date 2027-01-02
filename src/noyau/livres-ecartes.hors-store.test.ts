/**
 * LES LIVRES ÉCARTÉS d'une partie (#4919, #5372) : la partie ne propose plus ce qu'un livre écarté est seul à publier, garde ce qu'elle
 * tient et ce que la campagne déclare, et aucun livre écarté, seul ou avec tous les autres, ne vide un tirage.
 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import {
  collectionDuCatalogue,
  composer,
  defautDeLaRegle,
  entreeDe,
  estPropose,
  regleActive,
  type Catalogue,
  type Composition,
} from '../data/schemas/catalogue/catalogue';
import { offreDuJet, tableDeCarrieres } from '../data/schemas/catalogue/carrieresAleatoires';
import { trappingsEnVente } from '../data/schemas/catalogue/objets';
import { uniteAchetableSchema } from '../data/schemas/grammaire/offreDuMarchand';
import { unitIdsOfKind } from '../engine/articles';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { learnableSpells } from '../engine/grimoire';
import { OPTIONAL_RULES } from '../engine/policy';
import { livresAuChoix, livresEcartesAvec } from './livresAuChoix';
import { carrieresOffertes, carrieresDeLEspece, especesOffertes, newDraft, rangeesDuTirageDEspece, withSpecies } from './creation/tiragesDuBrouillon';

const sous = (c: Partial<Composition>): Catalogue => composer(BIBLIOTHEQUE, { regles: {}, ...c });
const NU = sous({});
const TOUS = livresAuChoix(NU).map(({ livre }) => livre.id);
/** Chaque règle optionnelle à bascule d'un livre au choix, allumée. */
const ALLUMEES = Object.fromEntries(OPTIONAL_RULES.filter((r) => r.kind === 'flag' && !r.offreBlessures && TOUS.some((l) => l === r.source?.book)).map((r) => [r.id, true]));

/** Les défauts de la création sous `cat` : une espèce ou une carrière offerte d'un livre écarté, une espèce sans carrière, une
 *  rangée de tirage sans offre. */
function defautsDeLaCreation(cat: Catalogue): string[] {
  const neuf = newDraft(1, cat);
  const especes = especesOffertes(neuf, cat);
  const offertes = new Set<string>(especes.map((e) => e.id));
  return [
    ...rangeesDuTirageDEspece(neuf, cat).flatMap((r) => (r.ids.length && r.ids.every((id) => offertes.has(id)) ? [] : [`rangée d’espèce ${r.min} : ${r.ids.join()}`])),
    ...especes.flatMap((sp) => {
      const carrieres = carrieresDeLEspece(withSpecies(neuf, sp.id, cat), cat);
      const tables = sp.refCareer ? [false, true].map((cotiers) => tableDeCarrieres(sp.refCareer!.id, cotiers, cat)) : [];
      return [
        ...(estPropose(sp, cat) ? [] : [`espèce écartée ${sp.id}`]),
        ...(carrieres.length ? [] : [`${sp.id} sans carrière`]),
        ...carrieres.filter((c) => !estPropose(c, cat)).map((c) => `${sp.id} : carrière écartée ${c.id}`),
        ...tables.flatMap(({ die, entries }) => [
          ...(entries.length && entries[0].min === 1 && entries[entries.length - 1].max === die.sides * die.n ? [] : [`${sp.id} : table de ${entries.length} rangées au dé ${die.sides}`]),
          ...entries.flatMap((r) => {
            const offre = offreDuJet(sp, { id: r.id }, cat);
            return [
              ...(offre.length ? [] : [`${sp.id} : la rangée ${r.id} n’offre rien`]),
              ...offre.filter((id) => !estPropose(entreeDe('careers', id, cat)!, cat)).map((id) => `${sp.id} : ${r.id} offre ${id}`),
            ];
          }),
        ]),
      ];
    }),
  ];
}

describe('les livres écartés d’une partie', () => {
  it('le choix offre les suppléments qui apportent quelque chose, et ni le cœur des règles ni un livre du jeu', () => {
    expect(TOUS).toContain('aux-armes');
    expect(TOUS).not.toContain('livre-de-base');
    expect(TOUS).not.toContain('core-rulebook-5e');
    const duJeu = { ...entreeDe('books', 'aux-armes', NU)!, id: 'livre-du-jeu' }, espece = { ...entreeDe('species', 'humains-reiklander', NU)!, id: 'espece-du-jeu', source: { book: 'livre-du-jeu', page: 1 } };
    const cat = composer(BIBLIOTHEQUE, { regles: {}, livre: { 'books.json': [duJeu], 'species.json': [espece] } as never });
    expect(entreeDe('species', 'espece-du-jeu', cat)).toBeDefined();
    expect(livresAuChoix(cat).map(({ livre }) => livre.id)).toEqual(TOUS);
  });

  it('écarter puis proposer de nouveau rend le premier choix, dans l’ordre des livres', () => {
    const cat = sous({ livresEcartes: livresEcartesAvec(sous({ livresEcartes: [TOUS[2]] }), TOUS[0], false) });
    expect(cat.composition.livresEcartes).toEqual([TOUS[0], TOUS[2]]);
    expect(livresEcartesAvec(cat, TOUS[0], true)).toEqual([TOUS[2]]);
  });

  it.each(['4e', '5e'] as const)('%s : chaque livre écarté seul, puis tous, laisse à chaque tirage une offre, d’un livre proposé', { timeout: 600_000 }, (coeur) => {
    for (const regles of [{}, coeur === '4e' ? ALLUMEES : {}]) {
      expect(defautsDeLaCreation(sous({ coeur, regles })), 'sans livre écarté').toEqual([]);
      for (const livresEcartes of [...TOUS.map((l) => [l]), TOUS]) expect(defautsDeLaCreation(sous({ coeur, regles, livresEcartes })), `sans ${livresEcartes.join()}`).toEqual([]);
    }
  });

  it('tous écartés : ni boutique ni sort au choix n’en propose rien, et chaque entrée se résout encore', () => {
    const cat = sous({ livresEcartes: TOUS });
    expect(trappingsEnVente(cat).filter((o) => !estPropose(o, cat))).toEqual([]);
    expect(trappingsEnVente(cat).length).toBeGreaterThan(0);
    for (const kind of uniteAchetableSchema.options) {
      const entree = (id: string) => entreeDe('creatures', id, cat) ?? entreeDe('siegeEngines', id, cat) ?? entreeDe('vehicles', id, cat);
      expect(unitIdsOfKind(kind, cat).filter((id) => !estPropose(entree(id)!, cat)), kind).toEqual([]);
    }
    for (const quoi of ['species', 'careers', 'spells', 'trappings', 'talents'] as const) expect(collectionDuCatalogue(quoi, cat).length).toBe(collectionDuCatalogue(quoi, NU).length);
  });

  it('une entrée que deux livres publient se propose tant que l’un d’eux l’est', () => {
    const rangerEn = (...livresEcartes: string[]) => {
      const cat = sous({ livresEcartes });
      return estPropose(entreeDe('careers', 'patrouilleur-des-karak', cat)!, cat);
    };
    expect([rangerEn('archives-de-l-empire-1'), rangerEn('guide-des-nains'), rangerEn('archives-de-l-empire-1', 'guide-des-nains')]).toEqual([true, true, false]);
  });

  it('écarter le livre d’une greffe laisse s’offrir, au même prix, chaque sort et chaque espèce du livre de base qui la porte (MyEdO/game#5373)', () => {
    const duLivreDeBase = (x: { source: { book: string } }) => x.source.book === 'livre-de-base';
    const sorts = (cat: Catalogue) => collectionDuCatalogue('domains', cat).flatMap(({ id }) => {
      const sorcier = combattantDeTest({ talents: [{ talentId: 'magie-des-arcanes', spec: id, times: 1 }] });
      return learnableSpells(sorcier, cat).filter(({ spell }) => duLivreDeBase(spell)).map(({ spell, domaine, cost }) => `${id} ${spell.id} ${domaine} ${cost}`);
    });
    const especes = (cat: Catalogue) => especesOffertes(newDraft(1, cat), cat).filter(duLivreDeBase).map((e) => e.id);
    expect(new Set(sorts(NU).map((x) => x.split(' ')[1])).size).toBeGreaterThan(70);
    expect(sorts(sous({ livresEcartes: ['vents-de-la-magie'] }))).toEqual(sorts(NU));
    expect(especes(sous({ livresEcartes: ['aux-armes'] }))).toEqual(especes(NU));
  });

  it('l’option d’un livre écarté s’éteint à son défaut, et reste où le jeu l’a réglée', () => {
    const REGLE = 'carrieres-naines-dpg', livresEcartes = ['guide-des-nains'] as const;
    const def = OPTIONAL_RULES.find((r) => r.id === REGLE)!;
    expect([regleActive(REGLE, NU), regleActive(REGLE, sous({ livresEcartes })), regleActive(REGLE, sous({ livresEcartes, regles: { [REGLE]: true } }))]).toEqual([true, false, true]);
    expect(defautDeLaRegle(def, sous({ livresEcartes }))).toBe(false);
  });

  it('un personnage que la campagne déclare garde l’espèce et la carrière d’un livre écarté, celui du joueur non', () => {
    const cat = sous({ livresEcartes: TOUS });
    const ecartee = collectionDuCatalogue('species', cat).find((e) => !estPropose(e, cat) && !e.horsDeLaCreation && !e.gatedByRule && especesOffertes(newDraft(1, NU), NU).some((x) => x.id === e.id))!;
    const neuf = newDraft(1, cat);
    expect(especesOffertes(neuf, cat).map((e) => e.id)).not.toContain(ecartee.id);
    expect(especesOffertes({ ...neuf, deLaCampagne: true }, cat).map((e) => e.id)).toContain(ecartee.id);
    expect(especesOffertes({ ...neuf, admis: { especes: [ecartee.id] } as never }, cat).map((e) => e.id)).toEqual([ecartee.id]);
    const offre = (d: typeof neuf) => carrieresOffertes(withSpecies(d, 'humains-reiklander', cat), cat);
    expect(offre(neuf).filter((c) => !estPropose(c, cat))).toEqual([]);
    expect(offre({ ...neuf, deLaCampagne: true }).filter((c) => !estPropose(c, cat)).length).toBeGreaterThan(0);
  });
});
