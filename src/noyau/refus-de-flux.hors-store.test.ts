/**
 * Un fait de flux refusé se dit au journal par sa raison typée (`entreeDeRefus`), jamais par une prose composée ; ses
 * consommateurs qui veulent une chaîne la rédigent par `humanizeRefus`. #6719
 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { testValue } from '../engine/skills';
import { setRule } from '../engine/policy';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { ouvrirLeBanc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import {
  acheterAuMarche,
  auPortDeTest,
  etapeCourante,
  marchander,
  NAVIRE_DE_TEST,
  poserLeDeDuMarchandeur,
  prixEnVue,
  trancher,
  validerLeMarchandage,
} from './cargaison.testkit';
import { drainGroup, partyMoneyTotal, refusDuMontant } from './bourseFlow';
import { humanizeRefus } from './codex/humanize';
import { emptyScene } from './monde/scene';

/** Un marchandeur à Marchandage `valeur`, Négociateur. */
function marchand(valeur = 45) {
  setRule('test-bandes-auto', 'off');
  const [h] = tousLesHerosDeScenario(idsDeTest);
  h.talents = [{ talentId: 'negociateur', times: 1 }];
  h.skills = [...h.skills.filter((s) => s.id !== 'marchandage'), { id: 'marchandage', advances: 45 } as (typeof h.skills)[number]];
  h.skills[h.skills.length - 1].advances += valeur - testValue(h, { skill: { id: 'marchandage' } });
  return h;
}

/** Le groupe à quai au port de test, l'achat de 20 Enc de bois ouvert à son choix de négoce. */
function achatOuvert() {
  const banc = ouvrirLeBanc();
  const get = banc.getState;
  auPortDeTest(get, banc.setState, [marchand()]);
  banc.setState({ scene: emptyScene('scene-P', 2, 2) });
  lesDesA(10, 100, () => acheterAuMarche(get, 'port', NAVIRE_DE_TEST, 'bois-mer', 20));
  return { banc, get, set: banc.setState, reprendre: () => banc.reprendreLesEnAttente() };
}

describe('l’achat au port refusé à sa conclusion se dit par sa raison', () => {
  it('cale pleine entre le choix et l’achat : le journal reçoit le seul refus `calePleine`', () => {
    const { get, set } = achatOuvert();
    expect(etapeCourante(get).options?.map((o) => o.key)).toContain('acheter');
    set({ vessel: { ...get().vessel!, cargo: [...get().vessel!.cargo!, { uid: 'lest', cargoId: 'bois-mer', enc: 100_000, basePriceGold: 0 }] } });
    const avant = get().journal.length;
    trancher(get, 'acheter');
    expect(get().journal.slice(avant).filter((e) => e.sorte === 'refus')).toEqual([{ sorte: 'refus', raison: { motif: 'calePleine' } }]);
  });

  it('bourses vidées pendant le Marchandage : le refus `bourseInsuffisante` au prix marchandé', () => {
    const { get, set, reprendre } = achatOuvert();
    marchander(get);
    drainGroup(get, set, partyMoneyTotal(get));
    poserLeDeDuMarchandeur(get, 1);
    const prix = prixEnVue(get)[0]?.detail;
    if (!prix || !('prix' in prix) || !prix.prix) throw new Error('aucun prix annoncé');
    const journal = validerLeMarchandage(get, reprendre);
    expect(journal.filter((e) => e.sorte === 'refus')).toEqual([{ sorte: 'refus', raison: { motif: 'bourseInsuffisante', cout: prix.prix.vers }, deFixe: true }]);
  });
});

describe('`refusDuMontant` rend la raison typée du refus d’une dépense', () => {
  it('bourses insuffisantes : `bourseInsuffisante` au montant ; prix sans payeur : `prixSansPayeur` ; rédigés comme avant', () => {
    const { get } = achatOuvert();
    const montant = { gold: 1_000_000, silver: 0, brass: 0 };
    const [manque, sansPayeur] = [refusDuMontant(get(), montant), refusDuMontant(get(), montant, { heros: undefined })];
    expect([manque, sansPayeur]).toEqual([{ motif: 'bourseInsuffisante', cout: montant }, { motif: 'prixSansPayeur' }]);
    expect([humanizeRefus(manque!), humanizeRefus(sansPayeur!)]).toEqual(['Pas assez d’argent : il faut 1000000 CO.', 'Aucun héros ne paie ce prix.']);
  });
});
