/**
 * Le remède du commerce à l'échoppe : une ligne de stock par symptôme soigné, keyée par sa clé d'article (`refKey`), chacune
 * au prix du groupe de son symptôme ; le panier de deux symptômes paie deux prix et fait naître deux remèdes spécialisés ;
 * le rabais d'intermède ne réduit que la ligne qu'il désigne. Remède, symptômes et groupes de fixture, sur le catalogue du
 * banc au cœur 5e. CRB 097 l.15-17 ; CRB 047 l.41
 */
import { describe, expect, it } from 'vitest';
import { bibliothequeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { withBourseMoney } from '../engine/bourse';
import { refKey } from '../engine/careerSlots';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { t } from '../i18n';
import { codexLookupById } from './codex/registry';
import { acheterAuPanier, troquer } from './marchand.testkit';
import { catalogEntryOf } from '../engine/articles';
import { contexteDAchat, devisDuPanier } from './etalDuMarchand';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { tirerSansEffet } from './interlude.testkit';
import { interludeEnVue } from './interludeEnVue';
import { devisDeTroc } from './troc';
import { emptyScene } from './monde/sceneNeuve';

const CRB = { book: 'core-rulebook-5e', page: 182 } as const;
const REMEDE = 'remede-de-l-echoppe';
const LEGER = idDeFixtureSousCatalogue('groupeDeRemedes', 'groupe-leger', undefined, catalogueDeTest({}));
const LOURD = idDeFixtureSousCatalogue('groupeDeRemedes', 'groupe-lourd', undefined, catalogueDeTest({}));
const FIEVRE = 'fievre-de-l-echoppe';
const MALAISE = 'malaise-de-l-echoppe';
const A = refKey(REMEDE, MALAISE);
const B = refKey(REMEDE, FIEVRE);
type Symptome = NonNullable<LivreDeTest['symptoms.json']>[number];
type Regle = NonNullable<LivreDeTest['regles.json']>[number];

/** Le catalogue du banc au cœur 5e où seuls les symptômes de fixture nomment un groupe, celui de la règle de fixture. */
function catalogueDeLEchoppe(): Catalogue {
  const docs = livreDe(catalogueDuJeu5e());
  const sansGroupe = (s: Symptome): Symptome => {
    const { groupeDeRemede: _groupe, ...reste } = s;
    return { ...reste, ...(s.variants ? { variants: s.variants.map((v) => ({ ...v, groupeDeRemede: null })) } : {}) } as Symptome;
  };
  const regle: Regle = {
    id: 'remedes-du-commerce', type: 'regles', label: 'Remèdes de l’échoppe', desc: 'Remèdes de fixture.', source: CRB,
    groupesDeSymptomes: [
      { id: LEGER, price: { gold: 0, silver: 2, brass: 0 }, difficulty: 'accessible' },
      { id: LOURD, price: { gold: 0, silver: 3, brass: 0 }, difficulty: 'complexe' },
    ],
  };
  return catalogueDeTest({
    ...docs,
    'regles.json': [...(docs['regles.json'] ?? []).filter((r) => r.id !== regle.id), regle],
    'symptoms.json': [
      ...(docs['symptoms.json'] ?? []).map(sansGroupe),
      { type: 'symptoms', id: MALAISE, label: 'Malaise de l’échoppe', source: CRB, groupeDeRemede: { id: LEGER } },
      { type: 'symptoms', id: FIEVRE, label: 'Fièvre de l’échoppe', source: CRB, groupeDeRemede: { id: LOURD } },
    ],
    'trappings.json': [...(docs['trappings.json'] ?? []), {
      id: REMEDE, type: 'trappings', label: 'Remède de l’échoppe', accord: 'masculin', categorie: 'trapping', subType: null,
      qualities: [], availability: 'commune', price: null, source: CRB, specsSource: 'remedes',
    }],
  });
}

function ouvrirLEchoppe() {
  const banc = ouvrirLeBanc({ catalogue: catalogueDeLEchoppe() });
  const scene = emptyScene('place-de-l-echoppe', 5, 5);
  scene.entities.push({
    id: 'herboriste', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 1 },
    merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'village', rayon: [REMEDE], buyMarkup: 1 },
  });
  banc.setState({ screen: 'campaign', scene, party: [withBourseMoney(combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', items: [] }), fromBrass(600), idsDeTest)] });
  banc.getState().ouvrirLeMarchand('herboriste');
  return banc;
}

describe('le remède du commerce à l’échoppe (CRB 097 l.15-17)', () => {
  it('l’étal tient une ligne par symptôme soigné, chacune au prix de son groupe', () => {
    const banc = ouvrirLEchoppe();
    const { merchant, catalogue } = banc.getState();
    expect(merchant!.stock.filter((l) => l.qty > 0).map((l) => l.id)).toEqual([A, B]);
    expect([A, B].map((cle) => catalogEntryOf(cle, catalogue)?.price)).toEqual([{ gold: 0, silver: 2, brass: 0 }, { gold: 0, silver: 3, brass: 0 }]);
    expect(catalogEntryOf(REMEDE, catalogue)).toMatchObject({ label: 'Remède de l’échoppe', price: null });
  });

  it('le panier de deux symptômes paie deux prix et fait naître deux remèdes spécialisés', () => {
    const banc = ouvrirLEchoppe();
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', A);
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', B);
    const m = banc.getState().merchant!;
    const devis = devisDuPanier(m, contexteDAchat(banc.getState(), m, banc.getState().catalogue), banc.getState().catalogue);
    expect(devis.lignes.map((l) => [l.id, l.unitaire && toBrass(l.unitaire)])).toEqual([[A, 24], [B, 36]]);
    banc.getState().fenetreChoisir('marchand', 'payer', true);
    const repartition = banc.getState().merchant!.pendingDistribution ?? [];
    expect(repartition.map((d) => ('item' in d ? [d.item.trappingId, d.item.spec] : null))).toEqual([[REMEDE, MALAISE], [REMEDE, FIEVRE]]);
  });

  it('le rabais d’intermède ne réduit que la ligne du symptôme qu’il désigne (CRB 047 l.41)', () => {
    const banc = ouvrirLEchoppe();
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', A);
    banc.getState().fenetreChoisir('marchand', 'ajouterAuPanier', B);
    const s = banc.getState();
    const m = s.merchant!;
    const devis = devisDuPanier(m, { ...contexteDAchat(s, m, s.catalogue), rabaisDIntermede: { beneficiaireId: 'h', articleId: B } }, s.catalogue);
    expect(devis.lignes.map((l) => [l.id, l.uniteEnRabais && toBrass(l.uniteEnRabais)])).toEqual([[A, undefined], [B, 18]]);
  });
});

describe('le Troc d’un remède spécialisé (LDB 59 l.64-76 ; CRB 097 l.15-17)', () => {
  it('le remède cédé vaut le prix de son groupe, et le Troc rend le remède acquis à sa spécialisation', () => {
    const banc = ouvrirLEchoppe();
    acheterAuPanier(banc.getState, A);
    acheterAuPanier(banc.getState, A);
    const s = banc.getState();
    const demande = { giveHeroId: 'h', giveArticle: A, getStockId: B };
    expect(devisDeTroc(s.merchant!, s, demande, objetDuNarratif(s.campaignNarratif, s.catalogue), s.catalogue)).toMatchObject({ refus: null, quote: { giveCount: 2 } });
    troquer(banc.getState, demande);
    const remedes = (banc.getState().party[0].items ?? []).filter((i) => i.trappingId === REMEDE).map((i) => i.spec);
    expect(remedes).toEqual([FIEVRE]);
  });
});

describe('l’interlude au cœur 5e, où le remède n’a de prix qu’à sa spécialisation (CRB 097 l.15-17)', () => {
  it('s’ouvre et se rend pour le héros', () => {
    const h = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', items: [] });
    const banc = ouvrirLeBanc({ catalogue: catalogueDeLEchoppe(), graine: 7, desFixes: false, etat: { party: [h], screen: 'interlude' } });
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
    expect(interludeEnVue(banc.getState())?.heros.map((v) => v.id)).toEqual(['h']);
  });
});

describe('le Codex dit le prix du remède par groupe et le remède de chaque symptôme (CRB 097 l.15-17 ; CRB 039 l.211-215)', () => {
  const cat = catalogueDeLEchoppe();
  const lignes = (categorie: string, id: string, titre: string) => codexLookupById(categorie, id, bibliothequeDe(cat), cat)?.sections
    ?.find((x) => x.title === titre)?.rows.map((r) => (r.t === 'kv' ? [r.k, r.v] : null));

  it('la fiche du remède liste un prix par groupe ; la fiche du symptôme, son groupe, son prix et sa Difficulté', () => {
    expect(lignes('trappings', REMEDE, t('codex.fiche.prixParSujet'))).toEqual([['Malaise de l’échoppe', '2/–'], ['Fièvre de l’échoppe', '3/–']]);
    expect(lignes('symptoms', FIEVRE, t('codex.fiche.groupeDeRemedes'))).toEqual([['Fièvre de l’échoppe', '3/– · Complexe (−1 DR)']]);
  });
});
