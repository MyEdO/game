/**
 * LE MARCHÉ DE CARGAISON PAR LE PONT (#3534) : la halle de Grünburg (MSRC 13) et le port de Salzenmund (MDG 15) joués
 * comme Godot les joue (`marcheEnVue`). Chaque offre, son Enc et son prix, son achat composé par les choix du marché (le
 * porteur qui le charge, l'Enc, la conclusion, en réglages de la fenêtre), son Marchandage dans sa fenêtre de jet et le
 * prix qu'il projette ; le lot acheté, son porteur, sa vente, son bradage et son transfert vers un porteur co-localisé.
 */
import { afterEach, describe, it, expect } from 'vitest';
import { drainer, table, gestesDessines } from './pont.testkit';
import type { Bouton, Choix, Element, Entite, Formulaire, Saisie } from '../../../src/hote/elements';
import type { Pont, Suite } from './pont';
import type { DetailDePrix } from '../../../src/noyau/jetsEnVue';
import { formatMoney } from '../../../src/engine/money';
import { t } from '../../../src/i18n';

let ouvert: Pont | null = null;
afterEach(() => { ouvert?.appeler('quitter'); ouvert = null; });

/** Une partie du scénario `scenario` entrée par l'offre `entrer` de son service `service` dans le marché `cle`. */
function marche(scenario: string, service: string, cle: string) {
  const { pont, appel } = table();
  ouvert = pont;
  const jouer = (jeu: Bouton['jeu']): Suite => drainer(appel, appel('jouer', jeu)).suite;
  let s = drainer(appel, appel('demarrer', { scenario, graine: 7 })).suite;
  const vider = (jusqua?: string) => {
    for (let pas = 0; s.vue.projection.fenetre && s.vue.projection.fenetre.cle !== jusqua; pas++) {
      expect(pas, 'les fenêtres se vident').toBeLessThan(30);
      const g = gestesDessines(s.vue);
      s = jouer((g.find((x): x is Bouton => x.type === 'bouton' && x.focus) ?? g.find((x): x is Bouton => x.type === 'bouton' && !x.refus)!).jeu);
    }
  };
  vider('ecranDuLieu');
  if (!s.vue.projection.fenetre) s = jouer(s.vue.zones['exploration.gestes'].find((b) => b.libelle === 'Le lieu')!.jeu);
  s = jouer((s.vue.zones['fenetre.corps'].flatMap((e) => (e.type === 'entite' ? e.elements : [])).find((b) => b.type === 'bouton' && 'type' in b.jeu && b.jeu.type === 'prendreLOffre' && b.jeu.args[0] === service) as Bouton).jeu);
  vider(cle);
  return { suite: s, jouer };
}

const corps = (s: Suite) => Object.fromEntries(s.vue.zones['fenetre.corps'].map((e: Element) => [e.id, e]));
const dans = (e: Element, id: string) => (e as Entite).elements.find((x) => x.id === id);
const champ = (f: Formulaire, nom: string) => f.champs.find((c) => c.nom === nom) as Saisie;
const CHOIX_PORTEUR = 'fenetreChoisir@marcheDeTerre#porteur';

describe('le marché de cargaison par le pont', () => {
  it('la halle : chaque offre, son Enc et son prix par Enc, son achat composé sur un porteur de vrac', () => {
    const { suite, jouer } = marche('commerce-fluvial', 'marche', 'marcheDeTerre');
    expect(suite.vue.disposition, 'la halle a son écran').toBe('marcheDeTerre');
    const c = corps(suite);
    expect(c['bourse'], 'la bourse du groupe : les 5000 CO du scénario et les 3d10 pistoles de Berta, Marchande (LDB 08 l.419)').toMatchObject({ type: 'puce', valeur: expect.stringMatching(/^5000 CO \d+\/–$/) });
    const offre = c['offre/laine-terre'];
    expect([dans(offre, 'dispo'), dans(offre, 'prix')], 'son Enc et son prix, 1 CO les 10 Enc au livre (MSRC 13 l.91)').toMatchObject([{ valeur: '350 Enc' }, { valeur: '2/– / Enc' }]);
    expect(suite.vue.projection.marche?.offres.find((o) => o.id === 'laine-terre'), 'l’offre en données').toMatchObject({ dispo: 350, prixParEnc: { gold: 0, silver: 2, brass: 0 }, qualite: null, evaluer: null });
    expect(dans(offre, 'acheter'), 'l’achat ouvert, à composer').toMatchObject({ type: 'bouton', jeu: { type: 'fenetreChoisir', args: ['marcheDeTerre', 'offre', 'laine-terre'] }, presse: false, refus: null });
    expect(suite.vue.zones['fenetre.reglages'], 'rien à régler avant de composer').toEqual([]);
    const compose = jouer((dans(offre, 'acheter') as Bouton).jeu);
    expect(dans(corps(compose)['offre/laine-terre'], 'acheter'), 'l’achat composé, pressé').toMatchObject({ presse: true });
    const reglages = Object.fromEntries(compose.vue.zones['fenetre.reglages'].map((e) => [e.id, e]));
    expect(reglages[CHOIX_PORTEUR], 'chaque porteur de vrac et sa place, la barge retenue').toMatchObject({ valeurs: [
      { libelle: 'Charrette · 25/25 Enc libres', presse: false },
      { libelle: 'Mule · 14/14 Enc libres', presse: false },
      { libelle: 'Barge fluviale · 284/300 Enc libres', presse: true },
    ] });
    expect(Object.keys(reglages), 'le porteur, l’Enc, la conclusion').toEqual([CHOIX_PORTEUR, 'fenetreChoisir@marcheDeTerre#encombrement', 'fenetreChoisir@marcheDeTerre#acheter']);
  });

  function composerLAchat() {
    const { suite, jouer } = marche('commerce-fluvial', 'marche', 'marcheDeTerre');
    const compose = jouer((dans(corps(suite)['offre/laine-terre'], 'acheter') as Bouton).jeu);
    const porteurs = compose.vue.zones['fenetre.reglages'].find((e) => e.id === CHOIX_PORTEUR) as Choix;
    jouer(porteurs.valeurs[0].jeu);
    const marchande = jouer({ type: 'fenetreChoisir', args: ['marcheDeTerre', 'acheter', true] });
    expect(marchande.vue.projection.fenetre?.cle, 'l’achat du lot se tranche dans sa fenêtre de jet').toBe('cascade');
    const choix = marchande.vue.zones['fenetre.reglages'].find((e): e is Choix => e.type === 'choix' && e.id === 'jetRegler@cascade#choix')!;
    expect(choix.valeurs.map((v) => v.libelle), 'marchander, ou acheter au prix plein (MSRC 13 l.127)').toEqual(['Marchander', expect.stringMatching(/^Acheter à /)]);
    expect(marchande.vue.disposition).not.toBe('cascade/oppose');
    jouer(choix.valeurs[0].jeu);
    return { jouer, choix };
  }

  const prixDe = (x: Suite) => x.vue.projection.jets.flatMap((j) => j.lignes.flatMap((l) => l.consequences ?? [])).filter((f) => f.genre === 'prix');

  it('le duel de la halle, avant et après le lancer par le bouton du joueur', () => {
    const { jouer } = composerLAchat();
    const avant = jouer({ type: 'jetValider', args: ['cascade'] });
    expect(avant.vue.disposition).toBe('cascade/oppose');
    expect(avant.vue.zones['fenetre.corps'].filter(e => e.type === 'jet')).toMatchObject([
      { id: 'jets/0/reponse', marchandage: true }, { id: 'jets/0/fige', cible: null, verdict: null, dr: null },
    ]);
    expect(corps(avant)['jets/0/enjeu/0']).toMatchObject({ enjeu: { pourcent: -10 } });
    expect(corps(avant)['jets/0/consequence/0']).toBeUndefined();
    const lancer = avant.vue.zones['fenetre.gestes'].find((e): e is Bouton => e.type === 'bouton' && e.focus)!;
    const jete = jouer(lancer.jeu);
    const prevu = prixDe(jete);
    expect(prevu, 'le prix que la validation appliquera, projeté avant elle, du prix plein au prix conclu').toEqual([expect.objectContaining({ genre: 'prix', detail: { sens: 'achat', prix: { de: expect.any(Object), vers: expect.any(Object) } } })]);
    const { de, vers } = (prevu[0].detail as DetailDePrix).prix!;
    expect(corps(avant)['jets/0/estimation']).toMatchObject({ texte: expect.stringContaining(formatMoney(de)) });
    expect(jete.vue.disposition).toBe('cascade/oppose');
    expect(jete.vue.zones['fenetre.gestes'][0]).toMatchObject({ libelle: 'Conclure', focus: true });
    expect(corps(jete)['jets/0/enjeu/0']).toBeUndefined();
    expect(corps(jete)['jets/0/issue']).toMatchObject({ type: 'ligne' });
    expect(corps(jete)['jets/0/drNet']).toMatchObject({ type: 'ligne' });
    const consequences = Object.keys(corps(jete)).filter((id) => id.startsWith('jets/0/consequence/'));
    expect(corps(jete)[consequences[consequences.length - 1]], 'les biens et l’argent de l’achat, puis son prix').toMatchObject({ prix: { de: formatMoney(de), vers: formatMoney(vers) } });
  });

  it('un lot acheté : son porteur et son Enc, sa revente refusée au lieu d’achat, son bradage, son transfert vers la mule', () => {
    const { jouer, choix } = composerLAchat();
    const jete = jouer({ type: 'jetLancer', args: ['cascade'] });
    const prevu = prixDe(jete);
    expect(prevu).toHaveLength(1);
    const { de } = (prevu[0].detail as DetailDePrix).prix!;
    expect(choix.valeurs[1].libelle, 'le prix de départ est le prix plein du choix « Acheter »').toBe(t('cargo.acheterA', { prix: formatMoney(de) }));
    expect(prixDe(jouer({ type: 'jetValider', args: ['cascade'] })), 'le prix appliqué, au bilan de la fenêtre, est le prix prévu').toEqual(prevu);
    const achete = jouer({ type: 'fenetreFermer', args: ['cascade'] });
    expect(achete.vue.projection.fenetre?.cle, 'la halle reprend la main').toBe('marcheDeTerre');
    const c = corps(achete);
    const lot = Object.values(c).find((e) => e.id.startsWith('lot/'))!;
    expect(lot, 'le lot de laine').toMatchObject({ type: 'entite', nom: 'Laine' });
    expect(achete.vue.projection.marche?.cargaison.flatMap((p) => p.lots.map((l) => [p.id, l.uid, l.cargo, l.enc])), 'le lot en données, par son id de cargaison').toEqual([[expect.any(String), lot.id.slice('lot/'.length), 'laine-terre', 25]]);
    expect(dans(lot, 'porteur'), 'sur la charrette').toMatchObject({ libelle: 'Charrette', valeur: '25 Enc' });
    const recompose = jouer((dans(c['offre/laine-terre'], 'acheter') as Bouton).jeu);
    expect(recompose.vue.zones['fenetre.reglages'].find((e) => e.id === CHOIX_PORTEUR), 'charrette pleine, la barge reste disponible par défaut').toMatchObject({ valeurs: [
      { libelle: 'Charrette · 0/25 Enc libres', presse: false },
      { libelle: 'Mule · 14/14 Enc libres', presse: false },
      { libelle: 'Barge fluviale · 259/300 Enc libres', presse: true },
    ] });
    expect(dans(lot, 'vendre'), 'acheté ici, il ne s’y revend pas avant une semaine (MSRC 13 l.143)').toMatchObject({ jeu: { type: 'fenetreChoisir', args: ['marcheDeTerre', 'vendre', lot.id.slice('lot/'.length)] }, refus: expect.stringContaining('Laine') });
    expect(dans(lot, 'brader'), 'son bradage dit sa raison').toMatchObject({ jeu: { type: 'fenetreChoisir', args: ['marcheDeTerre', 'jeter', lot.id.slice('lot/'.length)] } });
    const deplacer = dans(lot, 'deplacer') as Formulaire;
    expect(deplacer, 'il passe sur la mule').toMatchObject({ verbe: 'deplacerLaCargaison', refus: null });
    expect(champ(deplacer, 'vers'), 'porteurs co-localisés').toMatchObject({ valeurs: [
      { libelle: 'Mule · 14/14 Enc libres', presse: true },
      { libelle: 'Barge fluviale · 259/300 Enc libres', presse: false },
    ] });
  });

  it('le port : la cale du navire de campagne, sa bourse, son écran', () => {
    const { suite } = marche('voyage-maritime', 'port', 'port');
    expect(suite.vue.disposition, 'le port a son écran').toBe('port');
    expect(corps(suite)['bourse'], 'la bourse du groupe').toMatchObject({ valeur: '40 CO' });
  });
});
