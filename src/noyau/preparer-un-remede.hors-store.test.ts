/**
 * PRÉPARER UN REMÈDE : l'usage des ingrédients d'un symptôme prend un quart d'heure hors combat, à la Difficulté de leur groupe, et
 * donne le remède de ce symptôme, daté du jour, qui agit selon l'issue de sa préparation ; le remède passé ses jours de garde se
 * refuse, bu ou administré. Objets, symptôme et règle de fixture. CRB 031 l.50, l.54, l.58-64, l.72-83
 */
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { blesseDeTest } from '../engine/combattantDeTest.testkit';
import { issueDeMarge } from '../engine/issueDeTest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingRef } from '../engine/items/gabarit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { itemLabel } from '../engine/items/don';
import type { Combatant, ItemInstance } from '../engine/types';
import { catalogueDuJeu5e, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { touchActors } from './combatOrParty';
import { gestesDeLObjet } from './gestesDeLObjet';
import { confirmerLeTestDuFlow } from './interlude.testkit';
import { remedeDe, remedesPour } from './remede';
import { testOuvert } from './testDeScene.testkit';
import { testScene } from '../scenes/scene.testkit';
import { poserLInventaire } from '../engine/items/pose';

const vide = catalogueDeTest({});
const source = { book: 'core-rulebook-5e', page: 154 } as const;
const FIEVRE = idDeFixtureSousCatalogue('symptome', 'fievre-de-la-marmite', undefined, vide);
const REMEDE = idDeFixtureSousCatalogue('trapping', 'remede-de-la-marmite', undefined, vide);
const HERBES = idDeFixtureSousCatalogue('trapping', 'herbes-de-la-marmite', undefined, vide);
const HERBORISTE = { id: 'metier', spec: 'herboriste' } as const;
const GARDE = 33;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
type Regle = NonNullable<LivreDeTest['regles.json']>[number];
const VIDE: Flow = { kind: 'sequence', etapes: [] };
const feuille = (...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', ops } });
const suspendre = (duree: Pick<Extract<GameOp, { op: 'suppressSymptom' }>, 'durationHours' | 'durationDays'>): Flow => feuille({ op: 'suppressSymptom', symptom: { id: '$arg' }, ...duree } as GameOp);
/** Ce que fait le remède selon l'issue de sa préparation : trois jours, un jour, rien, ou une heure au Test de Calme raté. */
const SELON_SA_PREPARATION: Flow = {
  kind: 'si', condition: { kind: 'testReussi' },
  alors: { kind: 'si', condition: { kind: 'any', of: [{ kind: 'testReussi', critique: true }, { kind: 'slThreshold', op: '>=', value: 6 }] }, alors: suspendre({ durationDays: 3 }), sinon: suspendre({ durationHours: 24 }) },
  sinon: { kind: 'si', condition: { kind: 'slThreshold', op: '<', value: 0 }, alors: VIDE, sinon: { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, reussite: VIDE, echec: suspendre({ durationHours: 1 }) } },
};
const objet = (id: string, reste: Partial<Objet>): Objet => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source, specsSource: 'remedes', ...reste,
} as Objet);

const CAT: Catalogue = (() => {
  const livre = livreDe(catalogueDuJeu5e());
  const regle = {
    id: 'remedes-du-commerce', type: 'regles', label: 'Remèdes', desc: 'Remèdes de fixture.', source,
    groupesDeSymptomes: [{ id: 'fievreux', symptomes: [FIEVRE], objets: [{ id: REMEDE, price: { gold: 0, silver: 3, brass: 0 }, difficulty: 'intermediaire' }, { id: HERBES, difficulty: 'complexe' }] }],
  } as Regle;
  return catalogueDeTest({
    ...livre,
    'regles.json': [...(livre['regles.json'] ?? []).filter((r) => r.id !== regle.id), regle],
    'symptoms.json': [...(livre['symptoms.json'] ?? []), { type: 'symptoms', id: FIEVRE, label: 'Fièvre', source }],
    'trappings.json': [...(livre['trappings.json'] ?? []),
      objet(REMEDE, { joursDeGarde: GARDE, consumable: SELON_SA_PREPARATION as Objet['consumable'] }),
      objet(HERBES, {
        minutesDUsage: 15,
        consumable: {
          kind: 'test', test: { skill: HERBORISTE, argDifficulty: true },
          reussite: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'giveTrapping', objet: { id: REMEDE, spec: '$arg' }, count: 0, parDR: { every: 1, amount: 1 } }] } },
          echec: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'giveTrapping', objet: { id: REMEDE, spec: '$arg' } }] } },
        } as Objet['consumable'],
      }),
    ],
  });
})();
const porte = (id: typeof REMEDE, uid: string, champs: Partial<ItemInstance> = {}): ItemInstance =>
  ({ ...itemFromTrappingRef({ id, spec: FIEVRE }, idsDeTest, undefined, undefined, CAT)!, uid, ...champs });
const herboriste = (...items: ItemInstance[]): Combatant => blesseDeTest(5, {
  id: 'h', label: 'H', camp: 'groupe', items,
  skills: [{ ...HERBORISTE, characteristic: 'dexterite', advances: 10 }, { id: 'guerison', characteristic: 'intelligence', advances: 10 }] as Combatant['skills'],
});
const REUSSIE = issueDeMarge(1);
const sac = (banc: Banc) => (banc.getState().party[0].items ?? []).map((i) => ({ objet: i.trappingId, spec: i.spec, le: i.preparee?.le }));

describe('préparer un remède (CRB 031 l.50-64)', () => {
  it('le Test se joue à la Difficulté du groupe ; il donne une dose par DR du remède de ce symptôme, datée, un quart d’heure plus tard', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT, etat: { party: [herboriste(porte(HERBES, 'herbes'))] } });
    const debut = banc.getState().gameTime;
    banc.actions.utiliserLObjet('herbes');
    expect(testOuvert(banc.getState())?.difficulty).toBe('complexe');
    confirmerLeTestDuFlow(banc, true, 2);
    expect(sac(banc)).toEqual(Array.from({ length: 2 }, () => ({ objet: REMEDE, spec: FIEVRE, le: debut })));
    expect(banc.getState().gameTime - debut).toBe(15);
  });

  it('le Test raté fait lui aussi une dose, et prend le même temps', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT, etat: { party: [herboriste(porte(HERBES, 'herbes'))] } });
    const debut = banc.getState().gameTime;
    banc.actions.utiliserLObjet('herbes');
    confirmerLeTestDuFlow(banc, false, -2);
    expect(sac(banc)).toEqual([{ objet: REMEDE, spec: FIEVRE, le: debut }]);
    expect(banc.getState().gameTime - debut).toBe(15);
  });

  it('un usage d’un quart d’heure se refuse en combat', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT });
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    poserLInventaire(H, [porte(HERBES, 'herbes')]);
    banc.setState(touchActors(banc.getState()));
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('herbes')).refus).toEqual({ motif: 'usageTropLongEnCombat', objet: HERBES, minutes: 15 });
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.items).toHaveLength(1);
  });
});

describe('un remède agit selon l’issue de sa préparation (CRB 031 l.72-83)', () => {
  /** Le remède que donne une préparation à `sl` DR, réussie ou non, et ce que son usage suspend, en heures. */
  function preparerEtPrendre(reussi: boolean, sl: number, alors?: (banc: Banc) => void, roll?: number) {
    const banc = ouvrirLeBanc({ catalogue: CAT, etat: { party: [herboriste(porte(HERBES, 'herbes'))] } });
    banc.actions.utiliserLObjet('herbes');
    confirmerLeTestDuFlow(banc, reussi, sl, roll);
    const [remede] = banc.getState().party[0].items!;
    const debut = banc.getState().gameTime;
    const { refus } = ditParLeGeste(banc, () => banc.actions.utiliserLObjet(remede.uid));
    alors?.(banc);
    const heures = (banc.getState().party[0].activeEffects ?? []).map((e) => (e.duration.scale === 'clock' ? (e.duration.until - debut) / 60 : null));
    return { nom: itemLabel(remede, CAT), refus, heures };
  }

  it.each([[7, 72], [6, 72], [5, 24], [0, 24]])('réussie à %i DR, il suspend le symptôme %i heures', (sl, heures) => {
    expect(preparerEtPrendre(true, sl)).toEqual({ nom: `${REMEDE} (Fièvre), préparé à DR +${sl}`, refus: null, heures: [heures] });
  });

  it('réussie sur un double, elle est Critique', () => {
    expect(preparerEtPrendre(true, 2, undefined, 22).heures).toEqual([72]);
  });

  it('ratée à −0 DR, il ne vaut que la foi du malade, au Test de Calme raté', () => {
    const boire = (reussi: boolean) => preparerEtPrendre(false, 0, (banc) => {
      expect(testOuvert(banc.getState())?.difficulty).toBe('accessible');
      confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
    });
    expect(boire(false)).toEqual({ nom: `${REMEDE} (Fièvre), préparé à DR −0`, refus: null, heures: [1] });
    expect(boire(true).heures).toEqual([]);
  });

  it('ratée au-delà, il ne fait rien : il ne se prend pas', () => {
    expect(preparerEtPrendre(false, -3)).toMatchObject({ refus: { motif: 'objetNonConsommable' }, heures: [] });
  });
});

describe('un remède se garde (CRB 031 l.50, l.54)', () => {
  const bancDu = (jours: number): Banc => {
    const banc = ouvrirLeBanc({ catalogue: CAT, etat: { party: [herboriste(porte(REMEDE, 'remede', { preparee: { le: 0, issue: REUSSIE } }))] } });
    banc.setState({ gameTime: jours * MINUTES_PER_DAY });
    return banc;
  };
  const refus = { motif: 'objetPerime', objet: REMEDE, jours: GARDE };

  it('se prend jusqu’au dernier de ses jours, plus après', () => {
    const utiliser = (jours: number) => gestesDeLObjet(bancDu(jours).getState(), 'h', 'remede')?.utiliser?.refus;
    expect([utiliser(GARDE - 1), utiliser(GARDE)]).toEqual([null, refus]);
  });

  it('périmé, il ne s’administre pas ; le même, frais, s’offre à sa place', () => {
    const banc = bancDu(GARDE);
    const [h] = banc.getState().party;
    const [perime] = h.items!;
    const frais = porte(REMEDE, 'frais', { preparee: { le: banc.getState().gameTime, issue: REUSSIE } });
    expect(remedeDe(banc.getState(), h, perime, h)).toEqual(refus);
    expect(remedesPour(banc.getState(), [{ ...h, items: [perime, frais] }], h).map((r) => r.item.uid)).toEqual(['frais']);
  });

  it('acheté, il ne porte pas de date et se prend', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT, etat: { party: [herboriste(porte(REMEDE, 'remede', { preparee: undefined }))] } });
    banc.setState({ gameTime: 10 * GARDE * MINUTES_PER_DAY });
    expect(gestesDeLObjet(banc.getState(), 'h', 'remede')?.utiliser?.refus).toBeNull();
  });
});
