/** Le caractère d'un engagé à gages, le lien qui le noue à un autre engagé, et le passé qu'il vit à son engagement. MyEdO/game#7915 ;
 *  GMB 36 l.154-209 ; GMI 01 l.38-64 ; AA 74 l.95-234 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { CARACTERE, ETAPES, LIEN, LIVRE_DU_GENERATEUR, PASSE } from '../data/schemas/defs/regles/generateurDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass } from '../engine/money';
import { ouvrirLeBanc } from './banc.testkit';
import { caractereDe, caractereTire } from './caractereDesCompagnons';
import { engagementDuPersonnage, herosDeLEngagement } from './creation/engagement';
import { engage, metierDeLEngage } from './creation/engagement.testkit';
import { ficheDuPorteur } from './ficheDuPorteur';
import { journal } from './interlude.testkit';

const catalogue = (active: boolean) => catalogueAvec(
  { 'tables.json': LIVRE_DU_GENERATEUR['tables.json'], 'generateurs.json': [CARACTERE, LIEN] },
  { ...catalogueDuProcessus().composition, regles: { 'caractere-des-compagnons': active } },
);
const CAT = catalogue(true);

/** Le groupe d'un joueur, `a`, qui a de quoi payer, et les recrues `ids` engagées à gages. */
function groupe(ids: readonly string[], cat = CAT) {
  const b = ouvrirLeBanc({ catalogue: cat, etat: { party: [withBourseMoney(combattantDeTest({ id: 'a', label: 'A', camp: 'groupe' }), fromBrass(100_000), idsDeTest)] } });
  for (const id of ids) b.getState().recruterLeHeros(engage(id, id.toUpperCase()), undefined, { aGages: true });
  const de = (id: string) => b.getState().party.find((h) => h.id === id)!;
  return { b, de, liens: (id: string) => (de(id).tirages ?? []).filter((x) => x.generateur.id === LIEN.id).map((x) => x.avec) };
}

describe('qui s’engage à gages', () => {
  it('arrive avec son caractère, sans lien quand il est seul engagé ; le héros du joueur n’en tire aucun', () => {
    const { de, liens } = groupe(['m']);
    expect(caractereDe(de('m'), CAT).map((r) => r.etape.id)).toEqual(expect.arrayContaining(CARACTERE.etapes.map((e) => e.id)));
    expect([liens('m'), de('a').tirages]).toEqual([[], undefined]);
  });

  it('connaît un autre engagé, celui qui a le moins de liens, jamais le héros du joueur, et le journal le dit', () => {
    const { b, liens } = groupe(['m', 'n', 'o']);
    expect([liens('m'), liens('n'), liens('o')]).toEqual([[], ['m'], ['m']]);
    expect(journal(b)).toContain('N et M se connaissent déjà.');
    const lu = (id: string) => ficheDuPorteur(b.getState(), id)?.caractere?.rangees.filter((r) => r.etape === ETAPES.lieu.label).map((r) => r.avec);
    expect([lu('m'), lu('n'), lu('a')]).toEqual([['N', 'O'], ['M'], undefined]);
  });

  it('la fiche ne montre plus le lien à qui a quitté la compagnie', () => {
    const { b } = groupe(['m', 'n']);
    b.getState().renvoyerLeHeros('m');
    const rangees = ficheDuPorteur(b.getState(), 'n')?.caractere?.rangees ?? [];
    expect([rangees.length > 0, rangees.every((r) => r.avec === null && r.etape !== ETAPES.lieu.label)]).toEqual([true, true]);
  });

  it('règle éteinte : rien ne se tire', () => {
    const { de } = groupe(['m', 'n'], catalogue(false));
    expect([de('m').tirages, de('n').tirages]).toEqual([undefined, undefined]);
  });

  it('garde le caractère sous lequel il s’est présenté', () => {
    const b = ouvrirLeBanc({ catalogue: CAT, etat: { party: [withBourseMoney(combattantDeTest({ id: 'a', camp: 'groupe' }), fromBrass(100_000), idsDeTest)] } });
    const presente = { generateur: { id: CARACTERE.id }, des: { temoin: 4 } };
    b.getState().recruterLeHeros({ ...engage('m', 'M'), tirages: [presente] }, undefined, { aGages: true });
    expect(b.getState().party[1].tirages?.filter((x) => x.generateur.id === CARACTERE.id)).toEqual([presente]);
  });
});

it('le même engagé a le même caractère dans la même partie, un autre a le sien', () => {
  const s = ouvrirLeBanc({ catalogue: CAT }).getState();
  const des = (cle: string) => JSON.stringify(caractereTire(s, cle).tirages);
  expect(des('x')).toBe(des('x'));
  expect(new Set(Array.from({ length: 20 }, (_, i) => des(`x${i}`))).size).toBeGreaterThan(1);
});

it('une personne de la scène s’engage au caractère que son auteur lui donne, sous le nom que dit l’engagement', () => {
  const tirage = { generateur: { id: CARACTERE.id }, des: { temoin: 1 } };
  const carriere = metierDeLEngage()!;
  const ent = { id: 'veit', kind: 'personnage' as const, pos: { x: 0, y: 0 }, label: 'Un inconnu', creature: { id: 'humain' as const }, carrieres: { [carriere]: 1 }, tirage };
  const { fiche } = engagementDuPersonnage(ent, CAT, 'Veit')!;
  const heros = herosDeLEngagement({ fiche, id: 'v', faces: {} }, idsDeTest, CAT);
  expect([heros.label, heros.tirages, engagementDuPersonnage(ent, CAT)?.fiche.nom]).toEqual(['Veit', [tirage], 'Un inconnu']);
});

describe('le passé d’un engagé (AA 74 l.95-234)', () => {
  const sous = (active: boolean) => catalogueAvec(
    { 'tables.json': LIVRE_DU_GENERATEUR['tables.json'], 'generateurs.json': [PASSE] },
    { ...catalogueDuProcessus().composition, regles: { 'tables-de-personnage': active } },
  );
  const nu = (cat: ReturnType<typeof sous>) => herosDeLEngagement(engage('m', 'M'), idsDeTest, cat);

  it('sa variante change son profil, sa particularité le blesse, une seule fois ; la fiche tait la variante', () => {
    const cat = sous(true);
    const { b, de } = groupe(['m'], cat);
    const avant = nu(cat);
    const m = de('m');
    expect(m.characteristics['capacite-de-combat'] - avant.characteristics['capacite-de-combat']).toBe(-10);
    expect(m.movement - avant.movement).toBe(-1);
    expect(m.traumas?.map((x) => x.traumaId)).toEqual(['oeil-perdu']);
    expect(m.items?.filter((i) => i.trappingId === 'masque').length).toBe((avant.items?.filter((i) => i.trappingId === 'masque').length ?? 0) + 1);
    expect(caractereDe(m, cat).map((r) => r.etape.id)).toEqual(['marque']);
    b.getState().renvoyerLeHeros('m');
    expect(m.tirages).toEqual([expect.objectContaining({ vecu: true })]);
  });

  it('qui revient à gages garde le profil qu’il a : rien ne se rejoue', () => {
    const cat = sous(true);
    const vecu = { generateur: { id: PASSE.id }, des: { marque: 1, variante: 1 }, vecu: true as const };
    const b = ouvrirLeBanc({ catalogue: cat, etat: { party: [withBourseMoney(combattantDeTest({ id: 'a', camp: 'groupe' }), fromBrass(100_000), idsDeTest)] } });
    b.getState().recruterLeHeros({ ...engage('m', 'M'), tirages: [vecu] }, undefined, { aGages: true });
    expect(b.getState().party[1].movement).toBe(nu(cat).movement);
  });

  it('qui ne commande personne ne vit aucun passé : le Trait Stupide garde son profil (LDB 85 l.335)', () => {
    const cat = sous(true);
    const stupide = collectionDuCatalogue('creatures', cat).find((c) => c.traits?.some((x) => x.id === 'stupide'))!;
    const fiche = { fiche: { ref: stupide.id, nom: 'T' }, id: 't' };
    const { b, de } = groupe([], cat);
    b.getState().recruterLeHeros(fiche, undefined, { aGages: true });
    const avant = herosDeLEngagement({ ...fiche, faces: {} }, idsDeTest, cat);
    expect([de('t').characteristics, de('t').movement, de('t').traumas ?? []]).toEqual([avant.characteristics, avant.movement, avant.traumas ?? []]);
    expect(de('t').tirages).toEqual([expect.not.objectContaining({ vecu: true })]);
  });

  it('règle éteinte, ou héros du joueur : rien', () => {
    const { de } = groupe(['m'], sous(false));
    expect([de('m').tirages, de('m').movement, de('a').tirages]).toEqual([undefined, nu(sous(false)).movement, undefined]);
  });

  it('un joueur ne le tire jamais depuis sa fiche', () => {
    const { b } = groupe([], sous(true));
    b.getState().tirerSurLaFiche('a', PASSE.id);
    expect([b.getState().party[0].tirages, b.getState().refus?.raison]).toEqual([undefined, { motif: 'champFerme' }]);
  });
});
