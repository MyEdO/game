/**
 * LE PRIX ET LA CORRUPTION PRÉVUS (#4574 lot 3, #4810) : la fenêtre de Corruption, celle du Marchandage et l'étape du
 * négoce de cargaison publient, tant qu'elles attendent leur validation, les faits que leur application rendra — un
 * seul résolveur au jet comme à l'application (`faitDuGainDeCorruption`, `variationDuMarchandage`, la décision du
 * négoce).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { battleRng } from './battleRng';
import { applyEffects } from './combatEffects';
import { jetsEnVue, type ConsequenceEnVue } from './jetsEnVue';
import { createHero } from '../engine/character';
import { type FaitDeCorruption } from '../engine/faits';
import { bargainBuyFactor } from '../engine/bargain';
import { sellGain } from './merchantFlow';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { emptyScene } from './monde/scene';
import { testValue } from '../engine/skills';
import { setRule } from '../engine/policy';
import { partyMoneyTotal, payFromGroup } from './bourseFlow';
import {
  acheterAuMarche, aLaHalleDeTest, auPortDeTest, CONVOI_DE_TEST, etapeCourante, marchander, PORT_DE_TEST, poserLeDeDuMarchandeur, prixEnVue,
  trancherLaConclusion, trouverLAcheteur,
} from './cargaison.testkit';
import { lesDesA } from './battleRng.testkit';
import { devisDAchatEnPort } from './portFlow';
import { devisDAchatDeCargaison } from './landMarketFlow';
import { sellOfferPct } from '../engine/landCargo';
import { formatMoney, fromBrass, toBrass, toMoney } from '../engine/money';
import { t } from '../i18n';
import { offerPricePct } from '../engine/seaVoyage';
import type { Jeu } from './etat';
import type { Combatant, ItemInstance, SkillInstance } from '../engine/types';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

/** Les conséquences que publient les rangées des jets en vue. */
const consequences = (): ConsequenceEnVue[] => jetsEnVue(get()).flatMap((j) => j.lignes.flatMap((l) => l.consequences ?? []));

describe('la fenêtre de Corruption prévoit le gain que sa validation applique (LDB 19 l.35)', () => {
  /** Sigmund, sans Talent tiré, ouvert sur une Exposition Mineure ratée (+1 Point). */
  function expositionRatee(sigmund: Partial<Combatant> = {}, battle?: Partial<NonNullable<Jeu['battle']>>): Combatant {
    const h = Object.assign(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Sigmund', id: 'h-sigmund', seed: 101, talentsRolled: false }), sigmund);
    set({ party: [h], journal: [], pendingCorruption: null, corruptionQueue: [], battle: battle ? { combatants: [h], ...battle } as Jeu['battle'] : null });
    applyEffects(get, set, [{ type: 'corruptionExposure', level: 'mineure', nature: 'physique', heroId: h.id }]);
    const pc = get().pendingCorruption;
    if (pc) set({ pendingCorruption: { ...pc, roll: 99, target: 30, sl: drFixe(-7), success: verdictFixe(false) } });
    return h;
  }

  /** La conséquence prévue est celle du fait que la validation applique : sa ligne au journal, son total sur la fiche. */
  function valideEtCompare(h: Combatant, prevu: FaitDeCorruption): void {
    const avant = h.corruption ?? 0;
    get().jetValider('corruption');
    expect(get().journal, 'le fait prévu est celui que l’application journalise').toContainEqual(expect.objectContaining({ sorte: 'fait', fait: prevu }));
    expect(h.corruption ?? 0).toBe('total' in prevu ? prevu.total : avant);
  }

  it('un gain : la valeur et le total que `gainCorruption` applique', () => {
    const h = expositionRatee();
    const prevu: FaitDeCorruption = { genre: 'corruption', cible: h.id, camp: 'groupe', valeur: 1, total: 1 };
    expect(consequences()).toEqual([{ genre: 'corruption', valeur: 1, qui: h.id, ton: 'echec', detail: { total: 1 } }]);
    valideEtCompare(h, prevu);
  });

  it('sous la Protection de Phâ (LDB 48 l.393) : le gain écarté, prévu comme appliqué', () => {
    const h = expositionRatee({ pos: { x: 5, y: 5 } }, { zones: [{ label: 'Protection de Phâ', tiles: [{ x: 5, y: 5 }], rounds: 3, noCorruption: true }] as never });
    expect(consequences()).toEqual([{ genre: 'corruption', valeur: 0, qui: h.id, ton: 'reussite', detail: { contre: 'protection' } }]);
    valideEtCompare(h, { genre: 'corruption', cible: h.id, camp: 'groupe', valeur: 0, contre: 'protection' });
  });

  it('une Exposition repoussée ne prévoit rien, et la validation n’applique rien', () => {
    const h = expositionRatee();
    set({ pendingCorruption: { ...get().pendingCorruption!, roll: 5, target: 30, sl: drFixe(2), success: verdictFixe(true) } });
    expect(consequences()).toEqual([]);
    get().jetValider('corruption');
    expect(h.corruption ?? 0).toBe(0);
  });

  it('qui ne reçoit pas la Corruption (LDB 19 l.29, l.70) : rien de prévu, rien d’appliqué', () => {
    const h = expositionRatee();
    const sansRegles = { ...h, kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST, followsCharacterRules: false } as Combatant;
    set({ party: [sansRegles] });
    expect(consequences()).toEqual([]);
    get().jetValider('corruption');
    expect(sansRegles.corruption ?? 0).toBe(0);
    expect(get().journal.filter((l) => (l.sorte === 'fait' ? l.fait.genre === 'corruption' : l.sorte === 'ligne' && l.texte.includes('Corruption')))).toEqual([]);
  });
});

/** Meneur Négociateur à exactement 80 en Marchandage. */
function negociateur(): Combatant {
  const [h] = tousLesHerosDeScenario(idsDeTest);
  h.talents = [...h.talents.filter((t) => t.talentId !== 'negociateur'), { talentId: 'negociateur', times: 1 }];
  h.skills = h.skills.filter((s) => s.id !== 'marchandage');
  h.skills.push({ id: 'marchandage', advances: 0 } as SkillInstance);
  h.skills[h.skills.length - 1].advances = 80 - testValue(h, { skill: { id: 'marchandage' } });
  return h;
}

describe('la fenêtre du Marchandage prévoit le prix que sa validation fige (LDB 59 l.43, l.54 ; LDB 10 l.818)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));

  /** Ouvre l'armurier ambulant (Marchandage 45) et marchande `mode`, d100 imposés (joueur, marchand). */
  function marchander(mode: 'achat' | 'vente', joueur: number, marchand: number): Combatant {
    const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
    sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { archetype: { id: 'armurier' }, settlement: 'ville' } } as never);
    const h = negociateur();
    set({ party: [h], scene: sc, merchant: null, merchantStocks: {}, journal: [], pendingCascade: null, pendingBargain: null } as never);
    get().ouvrirLeMarchand('pnj');
    get().fenetreChoisir('marchand', 'marchander', mode);
    imposerLesD100(joueur, marchand);
    get().jetLancer('marchandage');
    return h;
  }

  it('achat gagné : la remise prévue est le facteur que les prix du marchand lisent', () => {
    const h = marchander('achat', 70, 40);
    expect(consequences()).toEqual([{ genre: 'prix', valeur: -20, qui: h.id, ton: 'reussite', detail: { sens: 'achat' } }]);
    get().jetValider('marchandage');
    expect(bargainBuyFactor(get().merchant!.bargainBuy!)).toBe((100 - 20) / 100);
  });

  /** Le gain de vente que le marchand affiche (`sellGain`) pour un objet pré-valué à 1 CO, avant le Marchandage de vente
   *  `joueur` contre `marchand` puis après sa validation, et le prix que sa fenêtre prévoit entre les deux. */
  function venteMarchandee(joueur: number, marchand: number): { avant: number; apres: number; prevu: ConsequenceEnVue[] } {
    const sc = emptyScene('scene-test', 4, 4); sc.id = 'm';
    sc.entities.push({ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { archetype: { id: 'armurier' }, settlement: 'ville' } } as never);
    const h = negociateur();
    const objet = { uid: 'piece-pre-valuee', label: 'Pièce pré-valuée', price: { gold: 1, silver: 0, brass: 0 } } as ItemInstance;
    h.items = [...(h.items ?? []), objet];
    set({ party: [h], scene: sc, merchant: null, merchantStocks: {}, journal: [], pendingCascade: null, pendingBargain: null } as never);
    get().ouvrirLeMarchand('pnj');
    const gain = () => toBrass(sellGain(objet, get().merchant!, objetDuNarratif(get().campaignNarratif)));
    const avant = gain();
    get().fenetreChoisir('marchand', 'marchander', 'vente');
    imposerLesD100(joueur, marchand);
    get().jetLancer('marchandage');
    const prevu = consequences();
    get().jetValider('marchandage');
    return { avant, apres: gain(), prevu };
  }

  it('vente gagnée de 6 DR par un Négociateur : le gain affiché varie du pourcent prévu', () => {
    const { avant, apres, prevu } = venteMarchandee(5, 95);
    expect(prevu).toEqual([{ genre: 'prix', valeur: 140, qui: get().party[0].id, ton: 'reussite', detail: { sens: 'vente' } }]);
    expect(apres / avant - 1).toBe(Number(prevu[0].valeur) / 100);
  });

  it('vente perdue : le gain affiché ne bouge pas, et rien n’est prévu', () => {
    const { avant, apres, prevu } = venteMarchandee(99, 5);
    expect(apres).toBe(avant);
    expect(prevu).toEqual([]);
  });

  it('achat perdu : aucune variation, aucune conséquence, le prix plein', () => {
    marchander('achat', 99, 5);
    expect(consequences()).toEqual([]);
    get().jetValider('marchandage');
    expect(bargainBuyFactor(get().merchant!.bargainBuy!)).toBe(1);
  });
});

describe('le négoce de cargaison prévoit le prix que sa validation applique (MSRC 13 l.127-131, l.158 ; MDG 15 l.335, l.385 ; LDB 59 l.43)', () => {
  beforeEach(() => setRule('test-bandes-auto', 'off'));
  const auPort = (meneur: Combatant): void => auPortDeTest(get, set, [meneur]);
  const aLaHalle = (meneur: Combatant): void => aLaHalleDeTest(get, set, [meneur]);

  /** Valide l'étape du négoce par le geste du joueur, le jet du marchandeur posé à `d100` : les libellés du choix qui
   *  propose de marchander, le prix que la fenêtre publie avant la validation, les faits que la validation laisse sur
   *  l'étape quand la cascade se poursuit (la vente, qui insère sa conclusion), les dés qu'elle tire (aucun : l'opposition est figée à l'ouverture, le jet du marchandeur est posé) et ce que la
   *  bourse a varié. */
  function validerLeNegoce(genre: string, d100: number) {
    const libelles = (etapeCourante(get).options ?? []).map((o) => o.label);
    expect(marchander(get).kind).toBe(genre);
    const { id } = poserLeDeDuMarchandeur(get, d100);
    const prevus = prixEnVue(get);
    const avant = toBrass(partyMoneyTotal(get));
    const espion = vi.spyOn(battleRng(), 'int');
    get().jetValider('cascade');
    const desALaValidation = espion.mock.calls.length;
    espion.mockRestore();
    const appliques = get().pendingCascade?.participants.find((p) => p.id === id)?.faits ?? [];
    banc.reprendreLesEnAttente();
    return { libelles, prevus, appliques, desALaValidation, varie: toBrass(partyMoneyTotal(get)) - avant };
  }

  /** Le marchandeur l'emporte (dé 1 contre un marchand aux dés hauts) : un fait de prix du meneur, publié avant la
   *  validation, dans le sens du groupe ; la validation ne tire aucun dé. Rend la variation et les montants prévus, les
   *  faits appliqués et les libellés du choix qui l'a ouvert. */
  function marchandeGagne(genre: string, meneur: Combatant, sens: 'achat' | 'vente') {
    const r = validerLeNegoce(genre, 1);
    expect(r.desALaValidation, 'la validation ne tire aucun dé').toBe(0);
    expect(r.prevus).toHaveLength(1);
    expect(r.prevus[0]).toMatchObject({ genre: 'prix', qui: meneur.id, detail: { sens } });
    const { valeur } = r.prevus[0];
    if (typeof valeur !== 'number') throw new Error('un prix prévu est un pourcentage signé');
    expect(Math.sign(valeur), 'le groupe l’emporte : le prix va dans son sens').toBe(sens === 'achat' ? -1 : 1);
    const { detail } = r.prevus[0];
    if (!detail || !('prix' in detail) || !detail.prix) throw new Error('le prix d’une cargaison porte ses montants');
    return { valeur, prix: detail.prix, appliques: r.appliques, libelles: r.libelles, varie: r.varie };
  }

  it('port, achat d’un lot partiel : le prix payé est le prix affiché que le fait varie', () => {
    const meneur = negociateur();
    auPort(meneur);
    const affiche = devisDAchatEnPort(get(), 'vessel', 'bois-mer', 20).estimationGold;
    lesDesA(10, 100, () => expect(acheterAuMarche(get, 'port', 'vessel', 'bois-mer', 20)).toBeNull());
    const { valeur, prix, libelles, varie } = marchandeGagne('port-achat-marchandage', meneur, 'achat');
    expect(-varie).toBe(toBrass(toMoney({ gold: Math.round(affiche * (1 + valeur / 100)) })));
    expect(prix.de, 'le prix de départ est le prix plein du devis').toEqual(toMoney({ gold: affiche }));
    expect(libelles, 'le prix de départ est celui du choix « Acheter »').toContain(t('cargo.acheterA', { prix: formatMoney(prix.de) }));
    expect(toBrass(prix.vers), 'le prix conclu est le prix payé').toBe(-varie);
  });

  /** La vente du Marchandage validé conclue (MSRC 13 l.158 ; MDG 15 l.385) : la recette que « Conclure » encaisse. */
  function conclue(): number {
    const avant = toBrass(partyMoneyTotal(get));
    trancherLaConclusion(get, 'conclure');
    return toBrass(partyMoneyTotal(get)) - avant;
  }

  it('port, vente : la recette conclue est le prix d’offre que le fait varie', () => {
    const meneur = negociateur();
    auPort(meneur);
    get().fenetreChoisir('port', 'vendre', 'lot-1');
    trouverLAcheteur(get, () => banc.reprendreLesEnAttente(), 1, 10, 100);
    const { valeur, prix, appliques, libelles, varie } = marchandeGagne('port-vente-marchandage', meneur, 'vente');
    expect(varie, 'le Marchandage validé n’encaisse rien : la conclusion suit').toBe(0);
    expect(appliques, 'la validation applique le fait prévu').toEqual([expect.objectContaining({ genre: 'prix', cible: meneur.id, valeur, sens: 'vente', prix })]);
    expect(libelles, 'le prix de départ est celui de la conclusion sans marchander').toContain(t('cargo.conclure', { prix: formatMoney(prix.de) }));
    const recette = conclue();
    expect(recette).toBe(toBrass(toMoney({ gold: Math.round(20 * 10 * (offerPricePct(PORT_DE_TEST, 'bois-mer') / 100) * (1 + valeur / 100)) })));
    expect(toBrass(prix.vers), 'le prix conclu est la recette encaissée').toBe(recette);
  });

  it('halle, achat d’un lot partiel : le prix payé est le prix affiché, majoré du lot partiel, que le fait varie', () => {
    const meneur = negociateur();
    aLaHalle(meneur);
    const devis = devisDAchatDeCargaison(get(), CONVOI_DE_TEST, 'vin-eau-de-vie', 10);
    expect(devis.partiel).toBe(true);
    lesDesA(10, 100, () => expect(acheterAuMarche(get, 'marcheDeTerre', CONVOI_DE_TEST, 'vin-eau-de-vie', 10)).toBeNull());
    const { valeur, prix, libelles, varie } = marchandeGagne('halle-achat-marchandage', meneur, 'achat');
    expect(-varie).toBe(toBrass(toMoney({ gold: devis.estimationGold * (1 + valeur / 100) })));
    expect(toBrass(prix.de), 'le prix de départ est le prix plein du devis').toBe(toBrass(toMoney({ gold: devis.estimationGold })));
    expect(libelles, 'le prix de départ est celui du choix « Acheter »').toContain(t('cargo.acheterA', { prix: formatMoney(prix.de) }));
    expect(toBrass(prix.vers), 'le prix conclu est le prix payé').toBe(-varie);
  });

  it('halle, vente : la recette conclue est la mise à prix que le fait varie', () => {
    const meneur = negociateur();
    aLaHalle(meneur);
    get().fenetreChoisir('marcheDeTerre', 'vendre', 'lot-2');
    trouverLAcheteur(get, () => banc.reprendreLesEnAttente(), 1, 10, 100);
    const { valeur, prix, appliques, libelles, varie } = marchandeGagne('halle-vente-marchandage', meneur, 'vente');
    expect(varie, 'le Marchandage validé n’encaisse rien : la conclusion suit').toBe(0);
    expect(appliques, 'la validation applique le fait prévu').toEqual([expect.objectContaining({ genre: 'prix', cible: meneur.id, valeur, sens: 'vente', prix })]);
    expect(libelles, 'le prix de départ est celui de la conclusion sans marchander').toContain(t('cargo.conclure', { prix: formatMoney(prix.de) }));
    const miseAPrix = 20 * 10 * sellOfferPct(get().landMarket!.market) / 100;
    const recette = conclue();
    expect(recette).toBe(toBrass(toMoney({ gold: miseAPrix * (1 + valeur / 100) })));
    expect(toBrass(prix.vers), 'le prix conclu est la recette encaissée').toBe(recette);
  });

  /** La bourse ramenée entre le plancher et le prix affiché du devis `devis`, le marchand l'emporte (dés bas contre un
   *  dé 100) : la fenêtre prévoit la hausse que la validation applique au refus, sans tirer de dé ni toucher la bourse. */
  function refusApresLeJet(devis: { plancherGold: number; estimationGold: number }, acheter: () => void, genre: string): void {
    payFromGroup(get, set, fromBrass(toBrass(partyMoneyTotal(get)) - toBrass(toMoney({ gold: (devis.plancherGold + devis.estimationGold) / 2 }))), { motif: 'perte' });
    lesDesA(1, 1, acheter);
    const j0 = get().journal.length;
    const r = validerLeNegoce(genre, 100);
    expect(r.prevus).toHaveLength(1);
    expect(r.prevus[0]).toMatchObject({ genre: 'prix', detail: { sens: 'achat' } });
    const prixAuJournal = get().journal.slice(j0).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'prix' ? [e.fait] : []));
    expect(prixAuJournal, 'le refus dit la hausse prévue, une fois').toEqual([expect.objectContaining({ sens: 'achat', valeur: r.prevus[0].valeur })]);
    expect(r.desALaValidation).toBe(0);
    expect(r.varie).toBe(0);
  }

  it('port, bourse entre le plancher et le prix, Marchandage perdu : la hausse prévue est celle du refus, la bourse ne bouge pas', () => {
    auPort(negociateur());
    refusApresLeJet(devisDAchatEnPort(get(), 'vessel', 'bois-mer', 20), () => acheterAuMarche(get, 'port', 'vessel', 'bois-mer', 20), 'port-achat-marchandage');
    expect(get().port!.offers[0].enc).toBe(40);
  });

  it('halle, bourse entre le plancher et le prix, Marchandage perdu : la hausse prévue est celle du refus, la bourse ne bouge pas', () => {
    aLaHalle(negociateur());
    refusApresLeJet(devisDAchatDeCargaison(get(), CONVOI_DE_TEST, 'vin-eau-de-vie', 20), () => acheterAuMarche(get, 'marcheDeTerre', CONVOI_DE_TEST, 'vin-eau-de-vie', 20), 'halle-achat-marchandage');
    expect(get().landMarket!.offers[0].enc).toBe(20);
  });
});
