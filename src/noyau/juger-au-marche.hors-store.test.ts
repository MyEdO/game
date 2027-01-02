/** Le dressage d'une bête et la fabrication d'un objet jugés au rayon avant l'achat, et la Cavalerie de choc qui s'apprend après la Guerre. AA 68 l.5, l.7, l.21 ; LDB 60 l.42 */
import { beforeEach, describe, expect, it } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { marchandEnVue } from './marchandEnVue';
import { ciblesDeDressage } from './dressage';
import { entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import { qualitesDArtisanat } from '../data/schemas/catalogue/objets';
import { setBourseBrass } from '../engine/bourse';
import { parseRefKey } from '../engine/careerSlots';
import { toBrass } from '../engine/money';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { troquer } from './marchand.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { prixDAchat } from './etalDuMarchand';

const DESTRIER = 'destrier-cheval-de-guerre-lourd', LEGER = 'cheval-de-guerre-leger';
let banc: Banc;

const dispoDe = (id: string) => entreeDe('trappings', parseRefKey(id).id, banc.getState().catalogue)?.availability;
const heros = (dressage: boolean): Combatant => combattantDeTest({
  id: 'h', label: 'H', characteristics: { intelligence: 40 },
  skills: dressage ? [{ id: 'dressage', spec: 'cheval', characteristic: 'intelligence', advances: 10 }] : [],
});
function auMaquignon(dressage = true) {
  const scene = emptyScene('scene-test', 4, 4);
  scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'maquignon' }, settlement: 'ville' } } as never);
  banc.setState({ party: [heros(dressage)], scene, merchant: null, merchantStocks: {}, possessions: [] });
  banc.getState().ouvrirLeMarchand('pnj');
}
const article = (id: string) => marchandEnVue(banc.getState())!.etal.flatMap((f) => f.articles).find((a) => a.id === id)!;
/** Juge le dressage de la bête `id`, tous les dés sur `de`. */
function juger(id: string, de: number) {
  deDeCombat(de);
  banc.getState().fenetreChoisir('marchand', 'jugerLArticle', id);
  draineCascade(banc.getState);
}

describe('juger le dressage d’une bête avant de l’acheter (AA 68 l.5)', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc();
    banc.recomposer(catalogueDuBanc({ 'marche-mode': 'sans-disponibilite' }));
  });

  it('le dressage de chaque bête du rayon est à juger, et d’elles seules', () => {
    auMaquignon();
    expect(article(LEGER).jugement).toMatchObject({ sujet: 'dressage', reconnus: null, juger: { refus: null } });
    expect(article('selle-et-harnais').jugement).toBeUndefined();
  });

  it('réussi, le Test de Dressage Intermédiaire dit chaque Trait Dressé, à l’étal comme au journal', () => {
    auMaquignon();
    const journal = capterLesEntrees(banc);
    juger(LEGER, 1);
    expect(journal).toContainEqual(expect.objectContaining({ sorte: 'jet', camp: expect.objectContaining({ sujet: { teste: { skill: { id: 'dressage', spec: 'cheval' } }, difficulte: 'intermediaire' } }) }));
    expect(journal).toContainEqual(expect.objectContaining({ sorte: 'fait', fait: expect.objectContaining({ issue: 'dressageJuge', dressages: [{ id: 'dresse-dompte' }, { id: 'dresse-guerre' }, { id: 'dresse-monture' }] }) }));
    expect(article(LEGER).jugement!.reconnus).toEqual(['Dressé (Dompté)', 'Dressé (Guerre)', 'Dressé (Monture)']);
    expect(article(LEGER).jugement!.juger.refus?.motif).toBe('dressageJuge');
    expect(article(DESTRIER).jugement!.reconnus).toBeNull();
  });

  it('manqué, il n’apprend rien et attend le délai d’une Évaluation manquée', () => {
    auMaquignon();
    juger(LEGER, 100);
    expect(article(LEGER).jugement!.reconnus).toBeNull();
    expect(article(LEGER).jugement!.juger.refus?.motif).toBe('evaluationARetenter');
    banc.setState((s) => ({ gameTime: s.gameTime + MINUTES_PER_DAY * Number(regle('marche-evaluation-delai-jours', s.catalogue)) }));
    expect(article(LEGER).jugement!.juger.refus).toBeNull();
  });

  it('un troc garde ce qui a été jugé', () => {
    auMaquignon();
    juger(LEGER, 1);
    juger(DESTRIER, 100);
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: Array.from({ length: 30 }, () => itemFromTrappingById('hallebarde', idsDeTest)!) })) }));
    troquer(banc.getState, { giveHeroId: 'h', giveArticle: 'hallebarde', getStockId: 'selle-et-harnais', getCount: 1 });
    expect(banc.getState().party[0].items!.some((i) => i.trappingId === 'selle-et-harnais'), 'prémisse : le troc a eu lieu').toBe(true);
    expect(article(LEGER).jugement!.reconnus).toContain('Dressé (Guerre)');
    expect(article(DESTRIER).jugement!.juger.refus?.motif).toBe('evaluationARetenter');
  });

  it('personne ne le juge sans la Compétence Dressage de la bête', () => {
    auMaquignon(false);
    expect(article(LEGER).jugement!.juger.refus?.motif).toBe('nonTentable');
  });
});

describe('repérer le Défaut que le vendeur tait (LDB 60 l.42)', () => {
  /** L'armurerie d'une ville, à la part de défectueux `part`. */
  function aLArmurerie({ part = 100, guilde = false, skills = [{ id: 'evaluation', characteristic: 'intelligence' as const, advances: 10 }] as Combatant['skills'] } = {}) {
    banc = ouvrirLeBanc();
    banc.recomposer(catalogueDuBanc({ 'marche-defectueux-part': part, 'marche-guildes': guilde }));
    const scene = emptyScene('scene-test', 4, 4);
    scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } } as never);
    const h = combattantDeTest({ id: 'h', label: 'H', characteristics: { intelligence: 40 }, skills });
    setBourseBrass(h, 1_000_000, banc.getState().forgerUnId, banc.getState().catalogue);
    banc.setState({ party: [h], scene, merchant: null, merchantStocks: {}, possessions: [] });
    banc.getState().ouvrirLeMarchand('pnj');
  }
  const rayon = () => banc.getState().merchant!.stock;
  const tus = () => rayon().filter((l) => l.defautTu !== undefined);
  const examiner = (id: string, de: number) => {
    deDeCombat(de);
    banc.getState().fenetreChoisir('marchand', 'jugerLArticle', id);
    draineCascade(banc.getState);
  };
  const acheter = (id: string) => {
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', id);
    banc.getState().fenetreChoisir('marchand', 'payer', true);
    return banc.getState().party[0].items!.find((i) => i.trappingId === parseRefKey(id).id)!;
  };
  const defauts = (it: { qualities?: { id: string }[] }) => (it.qualities ?? []).map((q) => q.id);

  it('absent sain, l’article est au rayon avec un Défaut d’artisanat ; ni sous Guilde, ni à part nulle', () => {
    aLArmurerie();
    expect(tus().length).toBeGreaterThan(0);
    for (const l of tus()) expect([['limitee' as const, 'rare' as const].some((d) => d === dispoDe(l.id)), qualitesDArtisanat(banc.getState().catalogue).defauts.includes(l.defautTu as never)]).toEqual([true, true]);
    for (const o of [{ guilde: true }, { part: 0 }]) {
      aLArmurerie(o);
      expect([rayon().length > 0, tus()]).toEqual([true, []]);
    }
  });

  it('tu, le Défaut se paie au plein prix et se découvre à la remise ; repéré, il divise le prix par deux', () => {
    aLArmurerie();
    const { id, defautTu } = tus()[0], plein = toBrass(article(id).prix!);
    expect(plein).toBe(toBrass(prixDAchat(id, banc.getState().merchant!.buyMarkup ?? 1, banc.getState().catalogue)!));
    expect(article(id).jugement).toMatchObject({ sujet: 'facture', reconnus: null, juger: { refus: null } });
    expect(defauts(acheter(id))).toContain(defautTu);

    aLArmurerie();
    examiner(id, 1);
    expect([article(id).jugement!.reconnus?.length, article(id).jugement!.juger.refus?.motif]).toEqual([1, 'factureJugee']);
    expect(toBrass(article(id).prix!)).toBe(Math.round(plein / 2));
    expect(defauts(acheter(id))).toContain(defautTu);
  });

  it('l’article sain s’examine aussi, et le succès le dit sans défaut ; manqué, le Test ne dit rien', () => {
    aLArmurerie();
    const { id } = rayon().find((l) => l.defautTu === undefined && article(l.id).jugement)!, prix = article(id).prix;
    examiner(id, 100);
    expect([article(id).jugement!.reconnus, article(id).jugement!.juger.refus?.motif]).toEqual([null, 'evaluationARetenter']);
    aLArmurerie();
    examiner(id, 1);
    expect([article(id).jugement!.reconnus, article(id).prix]).toEqual([[], prix]);
  });

  it('le maniement de l’arme et le Métier qui la fait servent autant que l’Évaluation', () => {
    aLArmurerie();
    const arme = tus().map((l) => l.id).find((id) => entreeDe('trappings', id, banc.getState().catalogue)?.categorie === 'melee')!;
    const spec = entreeDe('trappings', arme, banc.getState().catalogue)!.subType!.id;
    const teste = (skills: Combatant['skills']) => {
      aLArmurerie({ skills });
      const journal = capterLesEntrees(banc);
      examiner(arme, 1);
      return JSON.stringify(journal.filter((e) => e.sorte === 'jet'));
    };
    expect(teste([{ id: 'corps-a-corps', spec, characteristic: 'capacite-de-combat', advances: 60 }])).toContain('"corps-a-corps"');
    expect(teste([{ id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 60 }])).toContain('"metier"');
  });
});

describe('Dressé (Cavalerie de choc) s’apprend par le Dressage (AA 68 l.7, l.21)', () => {
  it('à la seule bête dressée pour la guerre', () => {
    banc = ouvrirLeBanc();
    const h = heros(true);
    const offertes = (id: string) => {
      banc.setState({ party: [h], possessions: [{ uid: 'b', nature: 'bete', ownerId: h.id, items: [], location: { kind: 'avec-son-proprietaire' }, ref: { id } }] as never });
      return ciblesDeDressage(banc.getState(), banc.getState().party[0], {}).flatMap((c) => c.disciplines.map((d) => d.id));
    };
    expect(offertes(LEGER)).toContain('dresse-cavalerie-de-choc');
    expect(offertes('cheval-de-monte')).not.toContain('dresse-cavalerie-de-choc');
    expect(offertes('cheval-de-monte')).toContain('dresse-guerre');
  });
});
