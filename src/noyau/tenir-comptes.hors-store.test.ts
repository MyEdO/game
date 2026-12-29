/** « Tenir les comptes » (`marche-tenir-comptes`) au Statut de qui achète. LDB 59 l.9-11 ; MyEdO/game#5307 */
import { beforeEach, describe, expect, it } from 'vitest';
import { statutLePlusHaut } from '../engine/statut.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fromBrass, statusBudgetBrass, toBrass } from '../engine/money';
import { actorStatus } from '../engine/social';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { creditBourse, partyMoneyTotal } from './bourseFlow';
import { acheterAuPanier } from './marchand.testkit';
import { emptyScene } from './monde/scene';

const RICHE = 'riche';
const MENDIANT = 'mendiant';
/** Au-dessus du Statut du mendiant, sous celui du riche. */
const ARTICLE = 'dague';

const heros = (id: string, carriere: { career: string; careerLevel: number }): Combatant =>
  combattantDeTest({ id, label: id, career: carriere.career, careerLevel: carriere.careerLevel, items: [], skills: [], talents: [], characteristics: {}, wounds: blessuresDeBase(10), conditions: [], weapons: [] });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const total = () => toBrass(partyMoneyTotal(banc.getState));
const recus = () => banc.getState().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === ARTICLE).length;

/** Ce que coûte un `ARTICLE` au groupe `ids`, l'option à `active`, chaque héros en `fonds`, sur la bourse de `payeur`, à défaut la cotisation. */
function acheter(ids: readonly string[], active: boolean, payeur?: string, fonds: Record<string, number> = {}): number {
  banc.recomposer(catalogueDuBanc({ 'marche-tenir-comptes': active }));
  const scene = emptyScene('scene-test', 4, 4);
  scene.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } });
  const { career, careerLevel } = statutLePlusHaut();
  const tous: Record<string, Combatant> = { [RICHE]: heros(RICHE, { career, careerLevel }), [MENDIANT]: heros(MENDIANT, { career: 'mendiant', careerLevel: 1 }) };
  banc.setState({ party: ids.map((id) => tous[id]), scene });
  for (const id of ids) creditBourse(banc.getState, banc.setState, id, fromBrass(fonds[id] ?? 2400));
  banc.setState((s) => ({ merchantStocks: { pnj: { stock: [{ id: ARTICLE, qty: 3 }], rolledAt: s.gameTime } } }));
  banc.getState().ouvrirLeMarchand('pnj');
  if (payeur) banc.getState().fenetreChoisir('marchand', 'payeur', payeur);
  const avant = total();
  acheterAuPanier(banc.getState, ARTICLE);
  return avant - total();
}

describe('Tenir les comptes (LDB 59 l.9-11)', () => {
  it('le prix de l’article départage les deux Statuts', () => {
    const plein = acheter([RICHE], false);
    const { tier, standing } = actorStatus(heros(MENDIANT, { career: 'mendiant', careerLevel: 1 }));
    expect(plein).toBeGreaterThan(statusBudgetBrass(tier, standing));
    expect(plein).toBeLessThanOrEqual(statutLePlusHaut().budget);
  });

  it('sous le Statut du payeur, aucune pièce ne se compte ; option éteinte, l’achat se débite', () => {
    expect([acheter([RICHE, MENDIANT], true, RICHE), recus()]).toEqual([0, 1]);
    expect(acheter([RICHE, MENDIANT], false, RICHE)).toBeGreaterThan(0);
  });

  it('au-dessus du Statut du payeur, l’achat se débite, même quand un autre membre a le Statut qui suffit (MyEdO/game#5307)', () => {
    const plein = acheter([RICHE, MENDIANT], false, MENDIANT);
    expect([acheter([RICHE, MENDIANT], true, MENDIANT), recus()]).toEqual([plein, 1]);
  });

  it('la cotisation achète au plus haut Statut de ceux dont la bourse paie (MyEdO/game#5307)', () => {
    expect(acheter([RICHE, MENDIANT], true)).toBe(0);
    expect(acheter([MENDIANT], true)).toBeGreaterThan(0);
  });

  it('un payeur sans le sou s’offre au choix quand son Statut suffit, non quand il faut des pièces', () => {
    acheter([RICHE, MENDIANT], true, undefined, { [RICHE]: 0, [MENDIANT]: 0 });
    const s = banc.getState();
    s.fenetreChoisir('marchand', 'ajouterAuPanier', ARTICLE);
    s.fenetreChoisir('marchand', 'payeur', RICHE);
    expect(banc.getState().merchant?.payeur).toBe(RICHE);
    s.fenetreChoisir('marchand', 'payeur', MENDIANT);
    expect([banc.getState().merchant?.payeur, banc.getState().refus?.raison]).toEqual([RICHE, expect.anything()]);
  });
});
