/** Ce que joue un objet non identifié s'attribue à une propriété inconnue : journal, survol d'un jet, geste, offre, refus, vente. ADE II 21 l.41-52 ;
 *  MyEdO/game#7305 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { derivedStake, enjeuDAgirMalgre, porteurDEnjeu } from '../data/schemas/catalogue/enjeuDeCascade';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { gestesDesEffets } from '../engine/gesteOffert';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { detecterLObjet, exclureLaMagie, identifierLObjet, revelerLObjet } from '../engine/items/connaissance';
import { itemFromGive } from '../engine/items/don';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { objetChargeDe, refusDUsage } from '../engine/consumables';
import { lignesDeResistance } from '../engine/testDeMagie';
import { ciblePsy } from '../engine/psych/ciblage';
import { entreeDeDonnee } from '../engine/journal';
import { fromBrass, toBrass } from '../engine/money';
import type { TestResult } from '../engine/tests';
import type { FlowTest } from '../engine/flowCore';
import type { Combatant, ItemInstance } from '../engine/types';
import { arena } from '../noyau/mapSpec';
import type { AxeDe } from '../noyau/choixDesFenetres';
import { OUVERTS_DU_CHOIX, reglageDuChoixDeFenetre } from '../noyau/choixDeFenetre';
import { combatantSections } from '../noyau/codex/registry';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from '../noyau/compagnies';
import { emplacementsRapides, garnituresDe } from '../noyau/emplacementsRapides';
import { marchandEnVue } from '../noyau/marchandEnVue';
import { spawnEnemy } from '../noyau/monde/spawn';
import { sourceDeLaGraine } from '../noyau/rollSeam';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { annulationDeMaladresse } from '../noyau/combat/passive';
import { entreeDuTestDeclenche } from '../noyau/combat/jetDuTestDeclenche';
import { applyEffects } from '../noyau/effets/effets';
import { ligneApprise } from '../noyau/effets/butin';
import { etapesDesCiblesARenommer } from '../noyau/interlude/suites';
import { sellGain, sellRefusal } from '../noyau/merchantFlow';
import { effectSourcesOf } from '../noyau/triggeredEffects';
import { refusDeLaRuneAGraver } from '../noyau/verdictsDInterlude/artefact';
import { zonesDeLEcran } from './ecran/ensemble';
import { fenetreADessiner } from './gestes';
import { texteAuJournal } from './journal';
import { texteDeLaCause } from './journalDesRevelations';
import { PROJECTION_SANS_BORNE } from './formesDeLaProjection';
import { projeter } from './projection';

const cat = catalogueDuBanc();
const INCONNUE = 'Propriété inconnue';
const IDENTIFIER = { category: 'activities', id: 'identify' };

/** L'objet du catalogue `id` aux Qualités `qualities`, équipé, que nul n'a identifié. */
const inconnu = (id: string, qualities: string[], uid = id): ItemInstance => ({ ...itemFromGive({ trappingId: id, qualities, identified: false }, idsDeTest), uid, equipped: true });
const identifie = (o: ItemInstance): ItemInstance => { const su = structuredClone(o); revelerLObjet(su); return su; };
function anna(items: ItemInstance[], x: Partial<Combatant> = {}): Combatant {
  const h = combattantDeTest({ id: 'anna', label: 'Anna', camp: 'groupe', items, loadouts: [{ id: 'l', main: items[0].uid }], activeLoadoutId: 'l', ...x });
  recomputeLoadout(h, cat);
  return h;
}
const bancDe = (h: Combatant) => {
  const b = ouvrirLeBanc({ catalogue: cat, etat: { scene: arena({ id: 'lande', label: 'Lande', w: 8, h: 8 }) } });
  b.setState({ party: [h] });
  return b;
};

describe('la propriété ignorée agit sans se nommer', () => {
  it('au journal : l’État qu’elle donne, le bruit de son occupant, la mort qu’elle cause', () => {
    const b = bancDe(combattantDeTest({ id: 'anna', label: 'Anna', camp: 'groupe' }));
    applyEffects(b.getState, b.setState, [{ type: 'giveTrapping', objet: { id: 'epee' }, qualities: ['faim-anormale'], identified: false }]);
    b.actions.avancerLeTemps(60);
    const dit = b.getState().journal.map((e) => texteAuJournal(e, b.getState())).join('\n');
    expect(dit).toContain(`Exténué — ${INCONNUE}`);
    expect(dit).not.toMatch(/faim anormale/i);
    const bruit = entreeDeDonnee({ category: 'qualities', id: 'farfadet-captif', tue: true }, { nature: 'occupantEnMain', bruit: 'Bruit métallique' });
    expect(texteAuJournal(bruit, b.getState())).toBe(`${INCONNUE} : Bruit métallique se fait entendre`);
    expect(texteDeLaCause({ genre: 'effet', source: { category: 'qualities', id: 'objet-vampirique', tue: true } })).toContain(INCONNUE);
  });

  it('au Test qu’elle impose : sa phrase, son enjeu et la fiche qu’il ouvre', () => {
    const source = { kind: 'qualite' as const, id: 'armure-argentee-scintillante', tue: true as const };
    const flow = entreeDe('qualities', source.id, cat)!.effects![0].flow as { alors: { test: FlowTest } };
    const h = anna([inconnu('epee', [])]), jet = { success: true, roll: 12, sl: 2, target: 40 } as TestResult;
    const phrase = texteAuJournal(entreeDuTestDeclenche(h, { characteristic: 'agilite' }, flow.alors.test, 'accessible', jet, source), bancDe(h).getState());
    expect(phrase).toContain(INCONNUE);
    expect(phrase).not.toMatch(/argentée/i);
    expect(porteurDEnjeu(derivedStake(source, cat).from, cat)).toEqual({ fiche: IDENTIFIER, label: INCONNUE });
    expect(enjeuDAgirMalgre(source, cat)).toMatchObject({ key: { entryId: IDENTIFIER.id, entryCategory: IDENTIFIER.category } });
    expect(enjeuDAgirMalgre({ kind: 'qualite', id: source.id }, cat)).toMatchObject({ key: { entryId: source.id, entryCategory: 'qualities' } });
  });

  it('au survol d’un jet : sa ligne ouvre comment l’apprendre', () => {
    const o = inconnu('epee', ['rune-de-brise-sort']), sort = entreeDe('spells', 'flechette', cat)!;
    expect(lignesDeResistance([anna([o])], sort, cat)).toMatchObject([{ label: INCONNUE, ref: IDENTIFIER }]);
    expect(lignesDeResistance([anna([identifie(o)])], sort, cat)).toMatchObject([{ ref: { category: 'qualities', id: 'rune-de-brise-sort' } }]);
  });

  it('au coup de l’artefact tenu : l’effet à la touche ne nomme pas l’arme', () => {
    const o = inconnu('silence', []);
    const sources = (x: ItemInstance) => {
      const h = anna([x]);
      return effectSourcesOf(h, trappingDuCatalogue(cat), h.weapons[0], cat).filter((s) => s.key === 'weapon:silence').flatMap((s) => s.effects.map((e) => e.source));
    };
    expect(sources(o)).toEqual([{ kind: 'objet', id: 'silence', tue: true }]);
    expect(sources(identifie(o))).toEqual([{ kind: 'objet', id: 'silence' }]);
  });

  it('au geste qu’elle offre', () => {
    const o = inconnu('anneau', ['rune-de-distance']);
    expect(gestesDesEffets(anna([inconnu('epee', []), o]), cat).map((g) => g.effet.label)).toEqual([INCONNUE]);
    expect(gestesDesEffets(anna([inconnu('epee', []), identifie(o)]), cat).map((g) => g.effet.label)).toEqual(['Rune de Distance']);
  });
});

describe('ce que le groupe ignore ne s’offre ni ne se refuse par son nom', () => {
  it('l’annulation d’une Maladresse et la Cible à renommer attendent que la rune soit connue', () => {
    const forge = inconnu('pistolet', ['rune-de-forge']), s = bancDe(anna([forge])).getState();
    expect([forge, identifie(forge)].map((o) => annulationDeMaladresse(s, o) !== undefined)).toEqual([false, true]);
    const [skavens, nains] = [ciblePsy.groupe('skaven'), ciblePsy.groupe('nain')];
    const rancune = inconnu('epee', []);
    rancune.qualities = [...rancune.qualities, { id: 'rune-de-rancune', arg: skavens, tue: true }];
    const renommees = (o: ItemInstance) => { const h = anna([o], { psychTraits: [{ type: 'haine', cible: nains }] }); return etapesDesCiblesARenommer(bancDe(h).getState, [h], cat).length; };
    expect([rancune, identifie(rancune)].map(renommees)).toEqual([0, 1]);
  });

  it('un artefact dont le nom est tu n’offre pas le pouvoir de sa fiche', () => {
    const o = inconnu('baton-interdit', []);
    const offert = (x: ItemInstance) => objetChargeDe(anna([x]), 'blessuresContreDR', trappingDuCatalogue(cat), 0, cat) !== undefined;
    expect([o, identifie(o)].map(offert)).toEqual([false, true]);
  });

  it('l’usage d’un artefact endormi que nul n’a identifié ne dit pas que sa magie dort', () => {
    const o = { ...inconnu('derniere-gorgee', []), magieEndormie: { category: 'qualities', id: 'puissance-d-un-astre' } };
    const refus = (x: ItemInstance) => refusDUsage(anna([inconnu('epee', []), x]), x, 0, trappingDuCatalogue(cat), cat)?.motif;
    expect([o, identifie(o)].map(refus)).toEqual(['objetSansReaction', 'magieEndormie']);
  });

  it('la gravure qu’elle empêche le dit sans la nommer', () => {
    const o = inconnu('epee', ['de-plaies-atroces']), h = anna([o]), s = bancDe(h).getState();
    const refus = (x: ItemInstance) => refusDeLaRuneAGraver(s as never, h, x, 'rune-de-brise-sort')?.motif;
    expect([o, identifie(o)].map(refus)).toEqual(['proprieteInconnue', 'dejaMagique']);
  });

  it('un artefact au nom tu ne se vend pas, quel que soit son prix au catalogue', () => {
    for (const id of ['medaille-magique', 'cape-du-loup']) expect(sellRefusal(inconnu(id, []), trappingDuCatalogue(cat), undefined, cat)?.motif, id).toBe('outOfTrade');
    expect(sellRefusal(identifie(inconnu('medaille-magique', [])), trappingDuCatalogue(cat), undefined, cat)).toBeNull();
  });
});

describe('le catalogue entier des artefacts, tous inconnus dans le sac', () => {
  const artefacts = collectionDuCatalogue('trappings', cat).filter((t) => t.artefact);
  /** Les noms que les vues doivent taire : chaque artefact, et le Sort du parchemin et de l'anneau. */
  const NOMS = [...artefacts.map((t) => t.label), 'Fléchette'];
  const sac = (): ItemInstance[] => artefacts.map((t, i) => ({
    ...itemFromGive({ trappingId: t.id, identified: false, ...(['parchemin-de-sort', 'anneau-de-sort'].includes(t.id) ? { spec: 'flechette' } : {}) }, idsDeTest), uid: `u${i}`,
  }));
  /** Anna, le premier artefact en main, les autres au sac. */
  const porteuse = (items: ItemInstance[]) => anna(items, { pos: { x: 1, y: 1 } });
  const nommes = (vues: unknown): string[] => {
    const dit = JSON.stringify(vues, (_cle, v) => (v instanceof Map || v instanceof Set ? [...v] : v)).toLocaleLowerCase('fr');
    return NOMS.filter((n) => dit.includes(n.toLocaleLowerCase('fr')));
  };
  /** Les zones de l'écran et ce que la barre de `h` montre et propose. */
  const ecran = (b: Banc, h: Combatant) => {
    const s = b.getState();
    return [zonesDeLEcran(s, projeter(s, 0, 0, PROJECTION_SANS_BORNE), fenetreADessiner(s), { fiche: { porteur: h.id } }, null, []), emplacementsRapides(s, h).map((r) => r && [r.label, r.sort]), garnituresDe(s, h).map((g) => g.label)];
  };
  const marchande = (items: ItemInstance[]): Banc => {
    const b = bancDe(porteuse(items));
    b.setState({ screen: 'campaign', merchant: {
      entityId: 'forgeron', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville', stock: [], buyMarkup: 1, resaleRate: 0.5, cart: [],
      bargainBuy: null, bargainSell: null, bargainLocked: false, pendingDistribution: null,
    } });
    return b;
  };

  it('ni la fiche, ni les emplacements rapides, ni le Compendium ne les nomment', () => {
    const b = bancDe(porteuse(sac())), h = b.getState().party[0];
    b.setState({ screen: 'campaign' });
    expect(nommes([ecran(b, h), combatantSections(anna(sac().filter((i) => i.kind === 'melee').map((i) => ({ ...i, equipped: true }))), undefined, cat)])).toEqual([]);
  });

  it('ni l’échoppe, sa vente, son Troc, et leurs prix', () => {
    const b = marchande(sac());
    const choix = (Object.keys(OUVERTS_DU_CHOIX.marchand) as AxeDe<'marchand'>[]).map((axe) => reglageDuChoixDeFenetre(b.getState(), 'marchand', axe));
    expect(nommes([ecran(b, b.getState().party[0]), marchandEnVue(b.getState(), cat), choix])).toEqual([]);
    const gains = marchandEnVue(b.getState(), cat)!.vente.heros[0].possessions.filter((p) => p.uid.startsWith('u')).map((p) => toBrass(p.gain));
    expect(new Set(gains)).toEqual(new Set([0]));
    const [medaille] = sac().filter((i) => i.trappingId === 'medaille-magique');
    expect(sellGain(identifie(medaille), b.getState().merchant!, trappingDuCatalogue(cat), b.getState(), cat)).not.toEqual(fromBrass(0));
  });

  it('ni le combat, où le Sort d’un parchemin ne s’offre qu’une fois le parchemin connu', () => {
    const enCombat = (items: ItemInstance[]) => {
      const h = porteuse(items), e = spawnEnemy({ ref: 'humain' }, 'e', { x: 6, y: 6 }, sourceDeLaGraine), order = [h.id, e.id], b = bancDe(h);
      b.setState({ mode: 'battle', screen: 'campaign', battle: {
        combatants: [h, e], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, zones: [],
      } });
      return { b, h };
    };
    const { b, h } = enCombat(sac());
    expect(nommes(ecran(b, h))).toEqual([]);
    const su = enCombat(sac().map(identifie));
    expect(nommes(garnituresDe(su.b.getState(), su.h).map((g) => g.label))).toEqual(expect.arrayContaining(['Parchemin de sort', 'Pierre Assoiffée', 'Fléchette']));
  });
});

describe('ce qu’un examen apprend', () => {
  it('la Fabrication cachée d’une arme magique sans fiche d’artefact échappe à un Succès, et se dit quand elle est percée', () => {
    const lame = () => anna([inconnu('epee', ['de-plaies-atroces', 'peu-fiable'])]);
    const [h, percee] = [lame(), lame()];
    identifierLObjet(h.items![0], h, cat);
    expect(h.items![0].qualities.filter((q) => q.tue).map((q) => q.id)).toEqual(['peu-fiable']);
    expect(identifierLObjet(percee.items![0], percee, cat, () => true).map((q) => q.id)).toEqual(['peu-fiable']);
  });

  it('une Détection qui ne trouve aucune magie lève le doute sur un objet identifié, et laisse l’inconnu inconnu', () => {
    const [su, inexamine] = [inconnu('epee', []), inconnu('epee', [])];
    identifierLObjet(su, anna([su]), cat);
    expect(su.particularitesTues).toBe(true);
    for (const o of [su, inexamine]) exclureLaMagie(o);
    expect([su.particularitesTues, inexamine.identified]).toEqual([undefined, false]);
  });

  it('au butin, une rune apprise d’un objet qui la porte deux fois n’apprend pas l’autre', () => {
    const s = bancDe(anna([inconnu('epee', [])])).getState();
    const effect = { type: 'giveTrapping' as const, objet: { id: 'epee' }, qualities: ['rune-de-brise-sort', 'rune-de-brise-sort'], identified: false as const };
    const ligne = ligneApprise(s, { uid: 'g', label: 'Épée', effect } as never, (it) => detecterLObjet(it, 1, cat));
    expect(ligne.effect.qualitesSues).toEqual(['rune-de-brise-sort']);
    const { objet: _objet, type: _type, ...reste } = ligne.effect;
    const livre = itemFromGive({ ...reste, trappingId: 'epee' } as never, idsDeTest);
    expect(livre.qualities.filter((q) => q.id === 'rune-de-brise-sort').map((q) => !!q.tue).sort()).toEqual([false, true]);
  });
});
