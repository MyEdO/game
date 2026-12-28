/**
 * L'ÉCHOPPE PAR LE PONT (#3534) : le forgeron de Steinbruck joué comme Godot le joue. L'étal par famille, chaque article
 * à son prix, le panier et son total, la bourse, chaque possession des héros à vendre et le lot (`marchandEnVue`) ; un
 * choix que le corps porte ne se redessine pas en réglage.
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { departDeLaCarte, drainer, table, gestesDessines } from './pont.testkit';
import type { Bouton, Element, Entite, Puce } from '../../../src/hote/elements';
import type { Pont } from './pont';
import type { Suite } from './vue';
import { imposerLesD100 } from '../../../src/noyau/battleRng.testkit';
import { giveTrappingSchema } from '../../../src/data/schemas/defs-scenes/effets';
import { withBourseMoney } from '../../../src/engine/bourse';
import { combattantDeTest } from '../../../src/engine/combattantDeTest.testkit';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { ecrireLaSauvegarde } from '../../../src/hote/sauvegardes';
import { contenu as contenuDeTest } from '../../../src/scenes/fixtures/contenuDuCommun';
import { catalogueDuBanc, surUnBancHorsTest } from '../../../src/noyau/banc.testkit';
import { applyEffects } from '../../../src/noyau/effets/effets';
import { catalogEntryOf } from '../../../src/engine/articles';
import { emptyScene } from '../../../src/noyau/monde/scene';
import { snapshotSave } from '../../../src/noyau/persistance/save';
import { jugerSousCatalogue } from '../../../src/data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';

let ouvert: Pont | null = null;
afterEach(() => { ouvert?.appeler('quitter'); ouvert = null; vi.restoreAllMocks(); });

/** Une partie du scénario `voyage` arrivée à Steinbruck, l'échoppe du forgeron ouverte. */
function echoppe() {
  const { pont, appel } = table();
  ouvert = pont;
  const jouer = (jeu: Bouton['jeu']): Suite => drainer(appel, appel('jouer', jeu)).suite;
  let s = drainer(appel, appel('demarrer', { scenario: 'voyage', graine: 7 })).suite;
  const avancer = (jusqua?: string) => {
    for (let pas = 0; s.vue.projection.fenetre && s.vue.projection.fenetre.cle !== jusqua; pas++) {
      expect(pas, 'les fenêtres se vident').toBeLessThan(80);
      const g = gestesDessines(s.vue);
      s = jouer((g.find((x): x is Bouton => x.type === 'bouton' && x.focus) ?? g.find((x): x is Bouton => x.type === 'bouton' && !x.refus)!).jeu);
    }
  };
  avancer();
  s = jouer(s.vue.zones['exploration.gestes'].find((b) => b.libelle === 'Carte du monde')!.jeu);
  s = jouer(departDeLaCarte(s.vue, 'r-grandroute').valeurs[0].jeu);
  avancer('ecranDuLieu');
  s = jouer(((s.vue.zones['fenetre.corps'].find((e) => e.id === 'service/forgeron') as Entite).elements.find((e): e is Bouton => e.type === 'bouton')!).jeu);
  return { suite: s, jouer };
}

const corps = (s: Suite) => Object.fromEntries(s.vue.zones['fenetre.corps'].map((e: Element) => [e.id, e]));
const boutons = (e: Element) => (e as Entite).elements as Bouton[];

describe('l’échoppe par le pont', () => {
  it('l’étal par famille et ses prix, la bourse, le panier vide qui ne se paie pas, les possessions à vendre', () => {
    const { suite } = echoppe();
    expect(suite.vue.disposition, 'l’échoppe a son écran').toBe('marchand');
    const c = corps(suite);
    expect((c['bourse'] as Puce).valeur, 'la bourse du groupe').toMatch(/\d/);
    const familles = Object.keys(c).filter((id) => id.startsWith('etal/'));
    expect(familles.length, 'l’étal rangé par famille').toBeGreaterThan(1);
    expect(boutons(c[familles[0]]).every((b) => / · /.test(b.libelle)), 'chaque article dit son prix').toBe(true);
    expect(suite.vue.projection.marchand?.panier, 'le panier vide en données').toMatchObject({ lignes: [], total: { gold: 0, silver: 0, brass: 0 } });
    expect(boutons(c['panier']).map((b) => [b.libelle, b.refus]), 'le panier vide ne se paie pas').toEqual([['Payer', 'Le panier est vide.']]);
    expect(Object.keys(c).filter((id) => id.startsWith('vente/')), 'les possessions de chaque héros').toEqual(['vente/bjorn', 'vente/mira', 'vente/aldric', 'vente/greta']);
    expect(suite.vue.zones['fenetre.reglages'].map((r) => r.id), 'l’étal et les ventes ne se redisent pas en listes').not.toContain('fenetreChoisir@marchand#ajouterAuPanier');
  });

  it('un article au panier : pressé à l’étal, sa ligne et son total, et le paiement ouvert', () => {
    const { suite, jouer } = echoppe();
    const article = Object.values(corps(suite)).filter((e) => e.id.startsWith('etal/')).flatMap(boutons).find((b) => !b.refus)!;
    const s = jouer(article.jeu);
    const c = corps(s);
    const nom = article.libelle.split(' · ')[0];
    expect(Object.values(c).filter((e) => e.id.startsWith('etal/')).flatMap(boutons).find((b) => b.id === article.id)?.presse, 'l’article pressé à l’étal').toBe(true);
    const panier = boutons(c['panier']);
    expect(panier[0].libelle, 'sa ligne au panier').toMatch(new RegExp(`^${nom} ×1 · `));
    expect(panier.find((b) => b.id === 'payer'), 'le paiement de son total, ouvert').toMatchObject({ refus: null });
  });

  it('une possession au lot : pressée chez son héros, et la vente ouverte', () => {
    const { suite, jouer } = echoppe();
    expect(corps(suite)['vendre'], 'un lot vide ne se vend pas').toMatchObject({ refus: expect.any(String) });
    const cape = boutons(corps(suite)['vente/bjorn']).find((b) => !b.refus)!;
    const c = corps(jouer(cape.jeu));
    expect(boutons(c['vente/bjorn']).find((b) => b.id === cape.id)?.presse, 'la possession pressée au lot').toBe(true);
    expect(c['vendre'], 'le lot se vend').toMatchObject({ refus: null });
  });
});

describe('le Marchandage joué par le pont (LDB 59 l.43 ; maquettes `marchandage-avant-le-de` et `marchandage`)', () => {
  const jet = (suite: Suite) => suite.vue.projection.jets.find((j) => j.flux === 'cascade')!;
  /** Les boutons de `fenetre.gestes` : leur libellé, `*` pour celui de l'Entrée. */
  const boutonsDeLaFenetre = (suite: Suite) => gestesDessines(suite.vue).filter((g): g is Bouton => g.type === 'bouton').map((g) => `${g.libelle}${g.focus ? ' *' : ''}`);
  /** La ligne du marchand dans le corps. */
  const leMarchand = (suite: Suite) => suite.vue.zones['fenetre.corps'].find((e) => e.id === 'jets/0/fige');
  const geste = (suite: Suite, libelle: string) => gestesDessines(suite.vue).find((g): g is Bouton => g.type === 'bouton' && g.libelle === libelle)!;

  it.each(['achat', 'vente'] as const)('un testeur et le Soutien du groupe contre le seuil masqué du marchand, puis le prix (%s)', (sens) => {
    const { jouer } = echoppe();
    imposerLesD100(29);
    let s = jouer({ type: 'fenetreChoisir', args: ['marchand', 'marchander', sens] });
    expect(s.vue.disposition).toBe('cascade/oppose');
    expect(s.vue.projection.fenetre?.cle, 'le Marchandage dans le bandeau de jet').toBe('cascade');
    expect(jet(s), 'le marchand masqué, un seul testeur du côté des héros').toMatchObject({ sorte: 'oppose', lignes: [
      { id: 'adversaire', etat: 'masque', cible: null, jet: null, reference: { genre: 'competence', id: 'marchandage' } },
      { genre: 'test', qui: expect.any(String), etat: 'aJouer', cible: expect.any(Number), jet: null, reference: { genre: 'competence', id: 'marchandage' } },
    ] });
    const testeur = jet(s).lignes[1];
    if (testeur.genre !== 'test') throw new Error('le testeur jette un Test');
    const soutien = testeur.mods?.find((m) => m.ref?.id === 'soutien');
    expect(soutien?.by?.map((b) => b.id), 'le Soutien du groupe, porté par les autres héros').toEqual(expect.arrayContaining([expect.any(String)]));
    expect(soutien?.by?.map((b) => b.id)).not.toContain(testeur.qui);
    expect(s.vue.zones['fenetre.corps'].filter((e) => e.type === 'jet'), 'le seuil du marchand caché avant le dé').toMatchObject([
      { id: 'jets/0/reponse', combattant: testeur.qui, cible: '≤ ' + testeur.cible, resultat: null, modificateurs: expect.arrayContaining([expect.objectContaining({ libelle: `${soutien?.label} (${soutien?.by?.map((b) => b.label).join(', ')})` })]) },
      { id: 'jets/0/fige', cible: null, resultat: 'jet caché' },
    ]);
    expect(boutonsDeLaFenetre(s), 'avant le dé : lancer, forcer la réussite, ou ne pas marchander').toEqual(['Lancer *', 'Résilience', 'Annuler']);
    imposerLesD100(5);
    s = jouer(geste(s, 'Lancer').jeu);
    expect(jet(s), 'les deux camps jetés, le DR net').toMatchObject({ sorte: 'oppose', oppose: { drNet: expect.any(Number) }, lignes: [
      { id: 'adversaire', etat: 'revele', cible: null, jet: { d100: 29, dr: expect.any(Number) } },
      { qui: testeur.qui, etat: 'revele', jet: { d100: 5, verdict: 'reussite' } },
    ] });
    expect(leMarchand(s), 'le dé et le DR du marchand, son seuil masqué').toMatchObject({ resultat: '29', cible: null, dr: expect.stringMatching(/^DR /) });
    expect(jet(s).lignes[1].consequences, 'le prix que « Conclure » appliquera').toEqual([expect.objectContaining({ genre: 'prix', qui: testeur.qui, detail: expect.objectContaining({ sens }) })]);
    expect(boutonsDeLaFenetre(s), 'après le dé : conclure, les influences ouvertes, ou refuser le marché').toEqual(['Conclure *', 'Chance : +1 DR', 'Pacte', 'Refuser le marché']);
    expect(s.vue.zones['fenetre.gestes'].some((e) => e.type === 'bouton' && e.libelle === 'Refuser le marché'), '« Refuser le marché » en bouton de la fenêtre').toBe(true);
    s = jouer(geste(s, 'Conclure').jeu);
    expect(s.vue.projection.fenetre?.cle, 'l’échoppe reprend la main').toBe('marchand');
  });

  it('le seuil du marchand reste masqué après la Relance', () => {
    const { jouer } = echoppe();
    imposerLesD100(29);
    let s = jouer({ type: 'fenetreChoisir', args: ['marchand', 'marchander', 'achat'] });
    imposerLesD100(96);
    s = jouer(geste(s, 'Lancer').jeu);
    expect(jet(s).lignes[1], 'le testeur échoue').toMatchObject({ jet: { verdict: 'echec' } });
    imposerLesD100(5);
    s = jouer(geste(s, 'Relancer').jeu);
    expect(jet(s).lignes[1], 'la Relance réussit').toMatchObject({ jet: { d100: 5, verdict: 'reussite' } });
    expect(leMarchand(s), 'le dé du marchand, son seuil masqué').toMatchObject({ resultat: '29', cible: null });
  });

  it('« Refuser le marché » clôt la fenêtre et rend l’échoppe', () => {
    const { jouer } = echoppe();
    imposerLesD100(29);
    let s = jouer({ type: 'fenetreChoisir', args: ['marchand', 'marchander', 'achat'] });
    imposerLesD100(5);
    s = jouer(geste(s, 'Lancer').jeu);
    s = jouer(geste(s, 'Refuser le marché').jeu);
    expect(s.vue.projection.fenetre?.cle).toBe('marchand');
  });

  it('« Annuler » avant le dé clôt la fenêtre et rend l’échoppe', () => {
    const { jouer } = echoppe();
    imposerLesD100(29);
    let s = jouer({ type: 'fenetreChoisir', args: ['marchand', 'marchander', 'achat'] });
    s = jouer(geste(s, 'Annuler').jeu);
    expect(s.vue.projection.fenetre?.cle).toBe('marchand');
  });
});

describe('les contacts de Guilde par le pont (LDB 68 l.46-48)', () => {
  it('joue les boutons de l’étal, du choix de Guilde et des deux jets, puis rend l’étal', () => {
    const { sauvegarde, echec } = surUnBancHorsTest((banc) => {
      banc.recomposer(catalogueDuBanc({ 'marche-membres-de-guildes': true }));
      const g = banc.getState;
      const scene = emptyScene('bourg', 4, 4);
      scene.entities.push({
        id: 'medecin-du-bourg', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 },
        merchant: { merchantArchetype: { id: 'medecin' }, settlement: 'village' },
      });
      const heros = withBourseMoney(combattantDeTest({ id: 'heros', kind: 'heros' }), { gold: 100, silver: 0, brass: 0 }, idsDeTest);
      banc.setState({ party: [heros], scene, gameTime: 8 * 60 });
      applyEffects(g, banc.setState, [jugerSousCatalogue(catalogueDuProcessus(), () => giveTrappingSchema.parse({
        type: 'giveTrapping', objet: { id: 'licence-guilde-des-medecins' }, heroId: heros.id,
      }))]);
      g().ouvrirLeMarchand('medecin-du-bourg');
      const ratage = g().merchantStocks['medecin-du-bourg'].echecs?.find((e) => e.availability === 'rare' && catalogEntryOf(e.id)?.price);
      expect(ratage, 'un échec véritable du marchand').toBeDefined();
      return {
        sauvegarde: snapshotSave(g(), '2026-11-21T20:00:00Z'),
        echec: ratage!,
      };
    });

    const { pont, appel, stockage } = table();
    ouvert = pont;
    expect(ecrireLaSauvegarde(stockage, contenuDeTest, 1, sauvegarde)).toBe(true);
    let s = drainer(appel, appel('charger', { charger: 1 })).suite;
    const article = () => Object.values(corps(s)).filter((e) => e.id.startsWith('etal/'))
      .flatMap(boutons).find((b) => b.id === echec.id);
    const jouer = (b?: Bouton) => {
      expect(b, 'un bouton dessiné et autorisé').toMatchObject({ refus: null });
      s = drainer(appel, appel('jouer', b!.jeu)).suite;
    };
    const geste = (verbe: string, valeur?: string) => gestesDessines(s.vue)
      .flatMap((g): Bouton[] => g.type === 'bouton' ? [g] : g.type === 'choix' || g.type === 'liste' ? g.valeurs : [])
      .find((b) => b.refus === null && 'type' in b.jeu && b.jeu.type === verbe
        && b.jeu.args[0] === 'cascade' && (valeur === undefined || b.jeu.args[2] === valeur));

    expect(s.vue.projection.fenetre?.cle).toBe('marchand');
    expect(article()?.libelle).toMatch(/contacts de Guilde/i);
    jouer(article());
    expect(s.vue.projection.fenetre?.cle).toBe('cascade');
    jouer(geste('jetRegler', 'consulter'));
    jouer(geste('jetValider'));

    imposerLesD100(4, 5);
    jouer(geste('jetLancer'));
    jouer(geste('jetValider'));
    const relance = s.vue.projection.jets.find((j) => j.flux === 'cascade')?.lignes.find((l) => l.genre === 'test');
    expect(relance?.cible).toBe(echec.target);
    jouer(geste('jetLancer'));
    jouer(geste('jetValider'));
    if (s.vue.projection.fenetre?.cle === 'cascade') jouer(geste('fenetreFermer'));
    expect(s.vue.projection.fenetre?.cle).toBe('marchand');
    expect(article()?.libelle).toContain(catalogEntryOf(echec.id)!.label);
    expect(article()?.libelle).not.toMatch(/contacts de Guilde/i);
    jouer(article());
    expect(boutons(corps(s)['panier']).some((b) => b.id === echec.id)).toBe(true);
  });
});
