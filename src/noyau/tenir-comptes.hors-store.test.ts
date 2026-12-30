/** « Tenir les comptes » (`marche-tenir-comptes`) au Statut de qui achète, et au-dessus. LDB 59 l.9-11 ; MyEdO/game#5307 ; MyEdO/game#8017 */
import { verserEnBourse } from './bourse.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { statutLePlusHaut } from '../engine/statut.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fromBrass, statusBudgetBrass, toBrass } from '../engine/money';
import { actorStatus } from '../engine/social';
import type { Combatant } from '../engine/types';
import type { Composition } from '../data/schemas/catalogue/catalogue';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { partyMoneyTotal } from './bourseFlow';
import { etapeDuGenre, marchanderChezLeMarchand, validerLeMarchandage } from './cargaison.testkit';
import { lireSave, snapshotSave } from './persistance/save';
import { type SceneEntity } from './monde/scene';
import { emptyScene } from './monde/sceneNeuve';

const RICHE = 'riche';
const MENDIANT = 'mendiant';
/** Au-dessus du Statut du mendiant, sous celui du riche. */
const ARTICLE = 'dague';

const heros = (id: string, carriere: { career: string; careerLevel: number }): Combatant =>
  combattantDeTest({ id, label: id, camp: 'groupe', career: carriere.career, careerLevel: carriere.careerLevel, items: [], skills: [], talents: [], characteristics: { sociabilite: 40 }, wounds: blessuresDeBase(10), conditions: [], weapons: [] });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const g = () => banc.getState();
const total = () => toBrass(partyMoneyTotal(banc.getState));
const choisir = (...args: ['payeur' | 'ajouterAuPanier' | 'payer', string | true]) => g().fenetreChoisir('marchand', ...args as ['payer', true]);
const reserver = () => banc.setState((s) => ({ merchantStocks: { pnj: { stock: [{ id: ARTICLE, qty: 3 }], rolledAt: s.gameTime } } }));

/** L'échoppe ouverte au groupe `ids`, sous les `regles`, chaque héros en `fonds`, `n` articles au panier. */
function ouvrir(ids: readonly string[], { regles = {}, fonds = 2400, n = 1, payeur, marche = {} }: {
  regles?: Composition['regles']; fonds?: number; n?: number; payeur?: string; marche?: Partial<NonNullable<SceneEntity['merchant']>>;
} = {}): void {
  banc.recomposer(catalogueDuBanc({ 'marche-tenir-comptes': true, ...regles }));
  const scene = emptyScene('scene-test', 4, 4);
  scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville', ...marche } });
  const { career, careerLevel } = statutLePlusHaut();
  const tous: Record<string, Combatant> = { [RICHE]: heros(RICHE, { career, careerLevel }), [MENDIANT]: heros(MENDIANT, { career: 'mendiant', careerLevel: 1 }) };
  banc.setState({ party: ids.map((id) => tous[id]), scene });
  if (fonds) for (const id of ids) verserEnBourse(banc.getState, banc.setState, id, fromBrass(fonds));
  remplir(n, payeur);
}

/** L'échoppe rouverte, son stock refait, `n` articles au panier de `payeur`. */
function remplir(n: number, payeur?: string): void {
  reserver();
  g().ouvrirLeMarchand('pnj');
  if (payeur) choisir('payeur', payeur);
  for (let i = 0; i < n; i++) choisir('ajouterAuPanier', ARTICLE);
}

/** Le panier payé et l'étal quitté : ce que le groupe a déboursé et ce qui l'a refusé. */
function payer(): { debit: number; motif: string | undefined } {
  const avant = total();
  banc.setState({ refus: null });
  choisir('payer', true);
  const motif = g().refus?.raison.motif;
  if (motif === undefined) g().fenetreValider('marchand');
  return { debit: avant - total(), motif };
}

/** Le Marchandage d'achat, gagné ou perdu ; rend sa Difficulté. */
function marchander(gagne: boolean): string | undefined {
  marchanderChezLeMarchand(banc.getState, 'achat', gagne ? 95 : 5);
  const difficulte = etapeDuGenre(banc.getState, 'marchand-marchandage')?.difficulty;
  validerLeMarchandage(banc.getState, () => {}, gagne ? 1 : 95);
  return difficulte;
}

const prixPlein = (): number => {
  ouvrir([RICHE], { regles: { 'marche-tenir-comptes': false } });
  return payer().debit;
};

describe('au Statut de l’acheteur (LDB 59 l.11, MyEdO/game#5307)', () => {
  it('le prix de l’article départage les deux Statuts', () => {
    const { tier, standing } = actorStatus(heros(MENDIANT, { career: 'mendiant', careerLevel: 1 }));
    const plein = prixPlein();
    expect(plein).toBeGreaterThan(statusBudgetBrass(tier, standing));
    expect(plein).toBeLessThanOrEqual(statutLePlusHaut().budget);
  });

  it('sous le Statut du payeur, rien ne se compte, autant de fois que voulu', () => {
    ouvrir([RICHE, MENDIANT], { payeur: RICHE, n: 3 });
    expect(payer()).toEqual({ debit: 0, motif: undefined });
    expect(g().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === ARTICLE)).toHaveLength(3);
  });

  it('au-dessus du Statut du payeur, rien n’est offert, même quand un autre membre a le Statut qui suffit', () => {
    ouvrir([RICHE, MENDIANT], { payeur: MENDIANT });
    expect(payer()).toEqual({ debit: 0, motif: 'marchandageAuDessusDuStatut' });
  });

  it('la cotisation achète au plus haut Statut de ceux dont la bourse paie', () => {
    ouvrir([RICHE, MENDIANT]);
    expect(payer()).toEqual({ debit: 0, motif: undefined });
    ouvrir([MENDIANT]);
    expect(payer().motif).toBe('marchandageAuDessusDuStatut');
  });

  it('un payeur sans le sou s’offre au choix quand son Statut suffit, non quand il faut des pièces', () => {
    ouvrir([RICHE, MENDIANT], { fonds: 0, payeur: RICHE });
    expect(g().merchant?.payeur).toBe(RICHE);
    choisir('payeur', MENDIANT);
    expect([g().merchant?.payeur, g().refus?.raison.motif]).toEqual([RICHE, 'bourseDuPayeurInsuffisante']);
  });
});

describe('au-dessus de son Statut, un objet par jour sur un Marchandage (LDB 59 l.11, MyEdO/game#8017)', () => {
  it('le Marchandage gagné ouvre l’achat, à son prix ; le second du jour se refuse, celui du lendemain passe', () => {
    const plein = prixPlein();
    ouvrir([MENDIANT]);
    marchander(true);
    const achat = payer();
    expect(achat.motif).toBeUndefined();
    expect(achat.debit).toBeGreaterThan(0);
    expect(achat.debit, 'le Marchandage gagné baisse le prix').toBeLessThanOrEqual(plein);

    g().fenetreFermer('marchand');
    remplir(1);
    expect(payer()).toEqual({ debit: 0, motif: 'unAchatAuDessusDuStatut' });

    const relue = lireSave(JSON.stringify(snapshotSave(g(), '2026-12-29T00:00:00.000Z')), null, g().catalogue);
    if (typeof relue === 'string') throw new Error(`save refusée : ${relue}`);
    expect(relue.data.party[0].activeEffects, 'le compte du jour passe la sauvegarde').toEqual(g().party[0].activeEffects);
    expect(relue.data.party[0].activeEffects).toHaveLength(1);
    g().fenetreFermer('marchand');
    g().avancerLeTemps(24 * 60);
    remplir(1);
    expect(payer().motif, 'le lendemain, un Marchandage neuf suffit').toBe('marchandageAuDessusDuStatut');
    marchander(true);
    expect(payer().motif).toBeUndefined();
  });

  it('un Marchandage perdu n’ouvre rien', () => {
    ouvrir([MENDIANT]);
    marchander(false);
    expect(payer()).toEqual({ debit: 0, motif: 'marchandageAuDessusDuStatut' });
  });

  it('deux objets au-dessus du Statut ne tiennent pas dans le même panier', () => {
    ouvrir([MENDIANT], { n: 2 });
    marchander(true);
    expect(payer()).toEqual({ debit: 0, motif: 'unAchatAuDessusDuStatut' });
  });

  it('un marché sans Marchandage n’en demande pas, et garde la limite du jour', () => {
    ouvrir([MENDIANT], { marche: { marketMode: 'sans-marchandage' } });
    expect(payer().debit).toBeGreaterThan(0);
    remplir(1);
    expect(payer().motif).toBe('unAchatAuDessusDuStatut');
  });

  it('le prix durcit le Test à chaque multiple du Statut, jusqu’à Très difficile ; au Statut ou l’option éteinte, il est Intermédiaire', () => {
    ouvrir([MENDIANT]);
    expect(marchander(true)).toBe('tresDifficile');
    ouvrir([RICHE]);
    expect(marchander(true)).toBe('intermediaire');
    ouvrir([MENDIANT], { regles: { 'marche-tenir-comptes': false } });
    expect(marchander(true)).toBe('intermediaire');
  });
});
