/** La magie d'un objet porté dort, s'éveille et s'éteint sur une partie : lieu, heure, porteur, échéance, entretien.
 *  ADE II 21 l.159-172, l.287-295 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue, catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bonusDeForce, effectiveArmourAt, effectiveChar } from '../engine/characteristics';
import { MINUTES_PER_DAY, dawnMinute } from '../engine/clock';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, desDuTest, desEnSuite } from '../engine/dice.testkit';
import { compareEquip } from '../engine/equipCompare';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { objetInconnu } from '../engine/items/objetInconnu.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponWithAmmo } from '../engine/items/munitions';
import { incomingDamageNullified } from '../engine/mitigation';
import { sourceDuCoup } from '../engine/typesDeDegats';
import { estMagique, qualiteSuperflue } from '../engine/qualities/dispatch';
import { effectiveTalents } from '../engine/talentEffects';
import type { Combatant, ItemInstance, QualityInstance } from '../engine/types';
import { ditParLeGeste, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { roulerDe } from './tableDEtape';
import { naturalRollForTableRow } from './naturelsDeTable';
import { draineCascade } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import type { BattleState } from './etatDeBataille';
import { ficheDuPorteur } from './ficheDuPorteur';
import { gestesDeLObjet } from './gestesDeLObjet';
import { arena } from './mapSpec';
import { effectSourcesOf } from './triggeredEffects';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';

const source = { book: 'livre-du-banc', page: 1 };
type Qualite = NonNullable<LivreDeTest['qualities.json']>[number];
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const vide = catalogueDeTest({});
const astre = (id: string) => idDeFixtureSousCatalogue('astre', id, undefined, vide);
const qualite = (id: string, champs: Partial<Qualite>): Qualite => ({ id, type: 'qualities', label: id, polarite: 'atout', subType: 'objet', source, ...champs } as Qualite);
const objet = (id: string, champs: object): Objet => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, enc: 0, availability: null, qualities: [], price: null, source, ...champs,
} as unknown as Objet);
const arme = (id: string, champs: object = {}): Objet => objet(id, { categorie: 'melee', subType: { id: 'base' }, enc: 1, hands: 1, reach: 'Moyenne', damage: { plusBF: true, flat: 4 }, ...champs });
const plusVingt = [{ op: 'charMod', characteristic: 'force', mod: 20 }];
const A_L_AUBE = [{ trigger: 'onRoundStart', on: 'soi', flow: { kind: 'sequence', etapes: [] } }];
const RANGS = Array.from({ length: 100 }, (_, i) => i + 1);

const cat = catalogueAvec({
  'astres.json': [
    { id: astre('lune-du-banc'), type: 'astres', label: 'Lune du banc', source, deNuit: true },
    { id: astre('soleil-du-banc'), type: 'astres', label: 'Soleil du banc', source, deNuit: false },
  ],
  'traits.json': [{ id: 'spectral', type: 'traits', label: 'Spectral', source, passive: [{ op: 'mitigateIncoming', mode: 'nullify', contre: { magique: false } }], value: { base: 1 }, provenanceDeLaValeur: { maison: 'fixture' } } as never],
  'qualities.json': [
    qualite('ardente', { capabilities: { objetMagique: true }, passive: plusVingt } as never),
    qualite('solide-du-banc', { passive: [{ op: 'charMod', characteristic: 'agilite', mod: 5 }] } as never),
    qualite('blindee', { subType: 'armure', capabilities: { objetMagique: true, paDelta: 2 } } as never),
    qualite('doree', { capabilities: { objetMagique: true } } as never),
    qualite('lunaire', { polarite: 'defaut', subType: 'particularite', magieSi: { kind: 'astreVisible', astre: { id: astre('lune-du-banc') } } } as never),
    qualite('solaire', { polarite: 'defaut', subType: 'particularite', magieSi: { kind: 'astreVisible', astre: { id: astre('soleil-du-banc') } } } as never),
    qualite('mot', { polarite: 'defaut', subType: 'particularite', magieSi: { kind: 'objetIdentifie' } } as never),
    qualite('devote', { polarite: 'defaut', subType: 'particularite', specsSource: 'cultBlessings', magieSi: { kind: 'respectDesExigences', dieu: { id: '$arg' }, jours: 32 } } as never),
    qualite('ephemere', { polarite: 'defaut', subType: 'particularite' }),
    qualite('vorace', { polarite: 'defaut', subType: 'particularite', entretien: { blessures: 1, reprise: 3 } }),
    qualite('pesante', { polarite: 'defaut', subType: 'particularite', agit: 'sac', effects: A_L_AUBE, passive: [{ op: 'charMod', characteristic: 'sociabilite', mod: -10 }] } as never),
    qualite('discrete', { polarite: 'defaut', subType: 'particularite', effects: A_L_AUBE, passive: [{ op: 'charMod', characteristic: 'sociabilite', mod: -10 }] } as never),
  ],
  'trappings.json': [
    arme('lame'), arme('arc-du-banc', { categorie: 'distance', subType: { id: 'arc' }, hands: 2, reach: null, range: 50, munitions: ['fleche-du-banc'] }),
    objet('fleche-du-banc', { categorie: 'ammunition', subType: { id: 'arc' }, damage: { plusBF: false, flat: 0 } }),
    objet('cuirasse', { categorie: 'armor', subType: { id: 'plate' }, enc: 3, localisation: 'Corps', pa: 2 }),
    objet('anneau-du-banc', { subType: { id: 'vetements-et-accessoires' }, artefact: { id: 'talisman' }, passive: [{ op: 'grantTrait', trait: { id: 'spectral' } }, { op: 'grantTalent', talent: { id: 'sixieme-sens' } }, { op: 'skillDRBonus', skill: { id: 'perception' }, bonus: 1 }] }),
    objet('fiole-du-banc', { artefact: { id: 'talisman' }, recharge: { heures: 24 }, consumable: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'a-terre' } }] } } }),
  ],
  'tables.json': [{ id: 'atouts-du-banc' }, { id: 'atouts-a-la-porte', stake: { key: { dataset: 'combat', kind: 'particularites-et-maledictions' } } }].map((x) => ({
    ...x, type: 'tables', kind: 'tiree', label: x.id, die: { n: 1, sides: 100 }, source,
    entries: RANGS.map((n) => ({ min: n, max: n, id: `rang-${n}`, label: `rang ${n}`, ops: n === 41 || n === 82 ? [{ op: 'poserDesQualites', qualities: [{ id: n === 41 ? 'ardente' : 'doree' }] }] : [] })),
  })) as never,
}, { regles: SANS_DEROUTE });

const AUBE = dawnMinute(cat);
const MIDI = 12 * 60;
const MINUIT = 24 * 60;
const JOUR = MINUTES_PER_DAY;

const instance = (id: string, uid: string, qualities: QualityInstance[], champs: Partial<ItemInstance> = {}): ItemInstance => {
  const it = itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!;
  return { ...it, uid, qualities: [...it.qualities, ...qualities], ...champs };
};
function heros(items: ItemInstance[], champs: Partial<Combatant> = {}): Combatant {
  const c = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe', items, ...champs });
  const lame = items.find((i) => i.kind === 'melee' || i.kind === 'distance');
  if (lame) { c.loadouts = [{ id: 'l', label: 'l', main: lame.uid, secondaire: null }] as never; c.activeLoadoutId = 'l'; }
  recomputeLoadout(c, cat);
  return c;
}
const dehors = arena({ id: 'lande', label: 'Lande', w: 8, h: 8 });
const dedans = { ...dehors, id: 'cave', ambiance: 'interieur' as const };
function partie(h: Combatant, gameTime = MIDI, scene = dehors): Banc {
  const banc = ouvrirLeBanc({ catalogue: cat, etat: { scene, gameTime } });
  banc.setState({ party: [h] });
  return banc;
}
const porteur = (b: Banc): Combatant => b.getState().party[0];
const porte = (b: Banc, uid = 'o'): ItemInstance => porteur(b).items!.find((i) => i.uid === uid)!;
const dort = (b: Banc, uid = 'o'): string | undefined => porte(b, uid).magieEndormie?.id;
const avancer = (b: Banc, minutes: number): void => { b.getState().avancerLeTemps(minutes); draineCascade(b.getState); };
const mordu = (id: string, uid = 'o', champs: Partial<ItemInstance> = {}): ItemInstance => instance(id, uid, [{ id: 'ardente' }, { id: 'solide-du-banc' }, { id: 'lunaire' }], { equipped: true, ...champs });

describe('ce qui dort n’agit plus, le reste agit', () => {
  it('arme : ses Dégâts et ce qu’elle blesse par sa seule magie', () => {
    const b = partie(heros([mordu('lame')]));
    const spectre = combattantDeTest({ id: 's', camp: 'ennemis', traits: [{ id: 'spectral' }] });
    const lu = () => { const c = porteur(b); return { bf: bonusDeForce(c, cat), agilite: effectiveChar(c, 'agilite', cat), magique: estMagique(c.weapons[0], cat), sansEffet: incomingDamageNullified(spectre, sourceDuCoup(c.weapons[0], c, cat), cat) }; };
    const jour = lu();
    b.setState({ gameTime: MINUIT });
    const nuit = lu();
    expect([dort(b), nuit.bf - jour.bf, jour.agilite - nuit.agilite]).toEqual([undefined, 2, 0]);
    expect([jour.magique, jour.sansEffet, nuit.magique, nuit.sansEffet]).toEqual([false, true, true, false]);
  });

  it('armure : ses PA magiques', () => {
    const b = partie(heros([instance('cuirasse', 'o', [{ id: 'blindee' }, { id: 'lunaire' }], { equipped: true })]));
    const jour = effectiveArmourAt(porteur(b), 'corps', cat);
    b.setState({ gameTime: MINUIT });
    expect([jour, effectiveArmourAt(porteur(b), 'corps', cat)]).toEqual([2, 4]);
  });

  it('anneau : les Traits, les Talents et le DR de sa fiche', () => {
    const b = partie(heros([instance('anneau-du-banc', 'o', [{ id: 'lunaire' }], { equipped: true })]));
    const lu = () => [(porteur(b).traits ?? []).some((t) => t.id === 'spectral'), effectiveTalents(porteur(b), cat).some((x) => x.talentId === 'sixieme-sens'), skillDRBonus(porteur(b), { id: 'perception' }, undefined, cat)];
    expect(lu()).toEqual([false, false, 0]);
    b.setState({ gameTime: MINUIT });
    expect(lu()).toEqual([true, true, 1]);
  });

  it('objet insolite : son usage se refuse, sa raison dite si l’objet est identifié', () => {
    const connue = instance('fiole-du-banc', 'o', [{ id: 'lunaire' }]);
    const fiole = (identified: boolean) => (identified ? connue : objetInconnu(connue, cat));
    const user = (identified: boolean, heure: number) => {
      const b = partie(heros([fiole(identified)]), heure);
      return ditParLeGeste(b, () => b.actions.utiliserLObjet('o')).refus;
    };
    expect(user(true, MIDI)).toEqual({ motif: 'magieEndormie', objet: 'fiole-du-banc', raison: { category: 'qualities', id: 'lunaire' } });
    expect(user(false, MIDI)).toEqual({ motif: 'objetSansReaction', objet: 'Colifichet' });
    expect(user(true, MINUIT)).toBeNull();
  });

  it('un arc et sa flèche dorment chacun pour soi', () => {
    const tir = (arc: string, fleche: string) => {
      const b = partie(heros([instance('arc-du-banc', 'o', [{ id: 'doree' }, { id: arc }], { equipped: true }), instance('fleche-du-banc', 'f', [{ id: 'doree' }, { id: fleche }])]));
      const c = porteur(b);
      return [estMagique(c.weapons[0], cat), estMagique(weaponWithAmmo(c.weapons[0], porte(b, 'f'), cat), cat), dort(b), dort(b, 'f')];
    };
    expect(tir('lunaire', 'solaire')).toEqual([false, true, 'lunaire', undefined]);
    expect(tir('solaire', 'lunaire')).toEqual([true, true, undefined, 'lunaire']);
    expect(tir('lunaire', 'lunaire').slice(0, 2)).toEqual([false, false]);
  });

  it('ce que l’objet est se lit encore : la même capacité ne s’y repose pas, la fiche et la comparaison la nomment', () => {
    const b = partie(heros([mordu('lame')]));
    expect(qualiteSuperflue(porte(b), { id: 'ardente' }, cat)).toEqual({ motif: 'qualiteDejaLa', qualite: { id: 'ardente' } });
    const f = ficheDuPorteur(b.getState(), 'h')!;
    expect(f.possessions[0].dort).toEqual({ cause: 'lunaire' });
    expect(f.armes[0].qualites.map((q) => q.libelle)).toEqual(expect.arrayContaining(['ardente (endormie)', 'solide-du-banc']));
    expect(compareEquip(itemFromTrappingById('lame', idsDeTest, undefined, undefined, cat)!, porteur(b), cat).rows.find((r) => r.label === 'Qualités')!.current).toContain('ardente');
  });
});

describe('où et quand la magie s’éveille', () => {
  it('l’astre : jour, nuit, intérieur, voyage', () => {
    const b = partie(heros([mordu('lame')]));
    const releve = (ecrit: object) => { b.setState(ecrit as never); return dort(b); };
    expect([releve({}), releve({ gameTime: MINUIT }), releve({ scene: dedans })]).toEqual(['lunaire', undefined, 'lunaire']);
    expect(releve({ travelPlan: { routeId: 'r', fromPlaceId: 'a', toPlaceId: 'b', mode: 'pied', hoursPerDay: 8, km: 24, kmDone: 1, interrupted: true } })).toBeUndefined();
    expect([releve({ travelPlan: null }), releve({ scene: null })]).toEqual(['lunaire', undefined]);
  });

  it('deux Particularités : l’objet dort tant que l’une le veut', () => {
    const connue = instance('lame', 'o', [{ id: 'ardente' }, { id: 'lunaire' }, { id: 'mot' }], { equipped: true });
    const b = partie(heros([connue]));
    const heure = (gameTime: number, identified: boolean) => { b.setState({ gameTime, party: [{ ...porteur(b), items: [identified ? connue : objetInconnu(connue, cat)] }] }); return dort(b); };
    expect([heure(MIDI, false), heure(MINUIT, false), heure(MINUIT, true), heure(MIDI + JOUR, true)]).toEqual(['lunaire', 'mot', undefined, 'lunaire']);
  });

  it('le mot de commande : inconnu, puis connu ; un porteur muet ne le dit pas', () => {
    const connue = instance('lame', 'o', [{ id: 'ardente' }, { id: 'mot' }], { equipped: true });
    const b = partie(heros([objetInconnu(connue, cat)]));
    expect(dort(b)).toBe('mot');
    b.setState({ party: [{ ...porteur(b), items: [connue] }] });
    expect(dort(b)).toBeUndefined();
    const muet = cat['traumas.json']!.find((x) => x.effetCrb?.atteinte === 'parole')!;
    b.setState({ party: [{ ...porteur(b), traumas: [{ traumaId: muet.id }] as never }] });
    expect(dort(b)).toBe('mot');
  });
});

describe('les exigences d’un dieu, 32 jours de suite', () => {
  const benie = () => instance('lame', 'o', [{ id: 'ardente' }, { id: 'devote', arg: 'sigmar' }], { equipped: true });
  const auJour = (b: Banc, jour: number) => { b.setState({ gameTime: MIDI + jour * JOUR }); return dort(b); };
  it('un porteur sans ce dieu : depuis qu’il tient l’objet, à 31 jours non, à 32 oui ; un autre porteur recommence', () => {
    const b = partie(heros([benie()]));
    expect([auJour(b, 31), auJour(b, 32)]).toEqual(['devote', undefined]);
    b.setState({ party: [heros([], { id: 'h' }), heros([structuredClone(porte(b))], { id: 'autre' })] });
    expect(b.getState().party[1].items![0].magieEndormie?.id).toBe('devote');
  });
  it('un prêtre de ce dieu : depuis son dernier Péché', () => {
    const b = partie(heros([benie()], { talents: [{ talentId: 'beni', spec: 'sigmar', times: 1 }] as never }));
    expect(dort(b)).toBeUndefined();
    b.setState({ gameTime: MIDI + 20 * JOUR });
    applyEffects(b.getState, b.setState, [{ type: 'giveSin', heroId: 'h', amount: 1 }] as never);
    expect([dort(b), auJour(b, 51), auJour(b, 52)]).toEqual(['devote', 'devote', undefined]);
  });
});

describe('une Qualité posée pour un temps', () => {
  const temporaire = (jusquA: number, id = 'ardente', ...autres: QualityInstance[]) => instance('lame', 'o', [{ id, jusquA }, ...autres], { equipped: true });
  it('échue, elle quitte l’objet ; une Particularité échue l’endort pour de bon', () => {
    const b = partie(heros([temporaire(MIDI + 60, 'ardente', { id: 'solide-du-banc' })]));
    const force = effectiveChar(porteur(b), 'force', cat);
    avancer(b, 59);
    expect(porte(b).qualities.map((q) => q.id)).toEqual(['ardente', 'solide-du-banc']);
    avancer(b, 1);
    expect(porte(b).qualities.map((q) => q.id)).toEqual(['solide-du-banc']);
    expect(force - effectiveChar(porteur(b), 'force', cat)).toBe(20);
    const c = partie(heros([temporaire(MIDI + 60, 'ephemere', { id: 'ardente' })]));
    avancer(c, 60);
    expect([dort(c), porte(c).qualities.length]).toEqual(['ephemere', 2]);
    avancer(c, 5 * JOUR);
    expect(dort(c)).toBe('ephemere');
  });

  it('l’échéance passe pendant un repos, un voyage et un combat, sans une ligne au journal', () => {
    const repos = partie(heros([temporaire(22 * 60 + 90)]), 22 * 60);
    repos.getState().ouvrirLeRepos();
    repos.getState().fenetreValider('repos');
    draineCascade(repos.getState);
    const voyage = partie(heros([temporaire(MIDI + 60)]));
    voyage.setState({ travelPlan: { routeId: 'r', fromPlaceId: 'a', toPlaceId: 'b', mode: 'pied', hoursPerDay: 8, km: 24, kmDone: 1, interrupted: true } } as never);
    avancer(voyage, 60);
    const combat = partie(heros([temporaire(MIDI + 1)]));
    const c = structuredClone(porteur(combat));
    combat.setState({ battle: { combatants: [c], order: ['h'], baseOrder: ['h'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState });
    combat.setState({ gameTime: MIDI + 1 });
    for (const b of [repos, voyage, combat]) {
      expect(porte(b).qualities).toEqual([]);
      expect(JSON.stringify(b.getState().journal)).not.toContain('ardente');
    }
    expect(combat.getState().battle!.combatants[0].items![0].qualities).toEqual([]);
  });

  it('un enchantement temporaire : 82 au dé, la rangée 41, pour les jours tirés', () => {
    const b = partie(heros([instance('lame', 'o', [], { equipped: true })]));
    poserBattleRng(deDeLaPartie(desEnSuite([12, 82], { ensuite: 50 })));
    applyEffects(b.getState, b.setState, [{ type: 'ops', on: 'heros', heroId: 'h', pendantJours: { dice: { n: 1, sides: 100 } }, ops: [{ op: 'rollTable', table: { id: 'atouts-du-banc' }, diviseur: 2 }] }] as never, undefined, 'Flamme', { heroId: 'h', objet: { uid: 'o' } });
    draineCascade(b.getState);
    expect(porte(b).qualities).toEqual([{ id: 'ardente', jusquA: MIDI + 12 * JOUR }]);
    expect(estMagique(porteur(b).weapons[0], cat)).toBe(true);
    b.setState({ gameTime: MIDI + 12 * JOUR });
    expect(porte(b).qualities).toEqual([]);
  });

  it('un dé posé à 82 donne le total 41, et la rangée 41 se pose au plus petit dé qui la tire', () => {
    const b = partie(heros([instance('lame', 'o', [], { equipped: true })]));
    applyEffects(b.getState, b.setState, [{ type: 'ops', on: 'heros', heroId: 'h', ops: [{ op: 'rollTable', table: { id: 'atouts-a-la-porte' }, diviseur: 2 }] }] as never, undefined, 'Flamme', { heroId: 'h', objet: { uid: 'o' } });
    expect(b.getState().pendingCascade).not.toBeNull();
    draineCascade(b.getState, 5, () => 82);
    expect(porte(b).qualities).toEqual([{ id: 'ardente' }]);
    expect(roulerDe({ diviseur: 2, forcedRoll: 82 }, { n: 1, sides: 100 }, desDuTest).total).toBe(41);
    expect([41, 50, 51].map((n) => naturalRollForTableRow({ tableId: 'atouts-a-la-porte', diviseur: 2 } as never, { min: n, max: n } as never, cat))).toEqual([81, 99, null]);
  });

  it('une Particularité tirée pour un nombre de jours s’éteint à leur terme', () => {
    const b = partie(heros([instance('lame', 'o', [{ id: 'ardente' }], { equipped: true })]));
    poserBattleRng(deDeLaPartie(desEnSuite([7], { ensuite: 50 })));
    applyEffects(b.getState, b.setState, [{ type: 'ops', on: 'heros', heroId: 'h', ops: [{ op: 'poserDesQualites', qualities: [{ id: 'ephemere' }], jours: { dice: { n: 1, sides: 100 } } }] }] as never, undefined, 'Particularité', { heroId: 'h', objet: { uid: 'o' } });
    draineCascade(b.getState);
    expect(porte(b).qualities[1]).toEqual({ id: 'ephemere', jusquA: MIDI + 7 * JOUR });
    b.setState({ gameTime: MIDI + 7 * JOUR });
    expect(dort(b)).toBe('ephemere');
  });
});

describe('un objet à nourrir chaque matin', () => {
  const affame = (champs: Partial<ItemInstance> = {}, courantes = 12) =>
    partie(heros([instance('lame', 'o', [{ id: 'doree' }, { id: 'vorace' }], { equipped: true, ...champs })], { wounds: { ...blessuresDeBase(12), current: courantes } }), AUBE - 30);
  const matin = (b: Banc, minutes = JOUR) => { const avant = porteur(b).wounds.current; avancer(b, minutes); return [avant - porteur(b).wounds.current, dort(b)]; };
  it('nourri par son geste : 3 Blessures au réveil, 1 chaque matin suivant ; oublié il dort, repris il en coûte 3', () => {
    const b = affame();
    const geste = () => gestesDeLObjet(b.getState(), 'h', 'o')!.nourrir!;
    expect([geste().nourri, dort(b)]).toEqual([false, 'vorace']);
    const bascule = () => b.actions.nourrirLObjet('o', geste().geste.args[1] as boolean);
    bascule();
    expect(geste().nourri).toBe(true);
    // Sans repos : la nuit blanche sert son matin.
    expect(matin(b, 30)).toEqual([3, undefined]);
    b.setState({ party: [{ ...porteur(b), wounds: { ...porteur(b).wounds, current: 9 } }] });
    const servis = () => porte(b).nourriLe!;
    const premier = servis();
    avancer(b, JOUR);
    expect([servis() - premier, dort(b)]).toEqual([1, undefined]);
    bascule();
    avancer(b, JOUR);
    expect([servis() - premier, dort(b)]).toEqual([1, 'vorace']);
    bascule();
    avancer(b, JOUR);
    expect([servis() - premier, dort(b)]).toEqual([3, undefined]);
  });
  it.each([
    ['la veille servie', true, 2, [1, undefined]], ['la veille servie, à 1 Blessure', true, 1, [0, 'vorace']],
    ['la veille manquée', false, 4, [3, undefined]], ['la veille manquée, à 3 Blessures', false, 3, [0, 'vorace']],
  ] as const)('%s : ce qu’il prend, jamais sous 1 Blessure', (_nom, servie, courantes, attendu) => {
    const b = affame({ aNourrir: true, nourriLe: servie ? -1 : -5 }, courantes);
    expect(matin(b, 30)).toEqual(attendu);
  });
  it('lunaire et vorace : endormi le jour par l’astre, il ne coûte qu’une Blessure', () => {
    const b = partie(heros([instance('lame', 'o', [{ id: 'doree' }, { id: 'lunaire' }, { id: 'vorace' }], { equipped: true, aNourrir: true, nourriLe: -1 })], { wounds: { ...blessuresDeBase(12), current: 12 } }), AUBE - 30);
    expect(matin(b, 60)).toEqual([1, 'lunaire']);
  });
  it('le geste se refuse sur un objet qui ne se nourrit pas', () => {
    const b = partie(heros([instance('lame', 'o', [])]));
    expect(gestesDeLObjet(b.getState(), 'h', 'o')!.nourrir).toBeNull();
    expect(ditParLeGeste(b, () => b.actions.nourrirLObjet('o', true)).refus).toEqual({ motif: 'objetSansEntretien', objet: 'lame' });
  });
});

it('`agit: sac` agit au sac, son absence attend que l’objet soit porté', () => {
  const soc = (id: string, equipped: boolean) => effectiveChar(porteur(partie(heros([instance('anneau-du-banc', 'o', [{ id }], { equipped })]))), 'sociabilite', cat);
  const nu = soc('doree', true);
  expect([soc('pesante', false) - nu, soc('pesante', true) - nu, soc('discrete', false) - nu, soc('discrete', true) - nu]).toEqual([-10, -10, 0, -10]);
  const tire = (id: string, equipped: boolean) => effectSourcesOf(porteur(partie(heros([instance('anneau-du-banc', 'o', [{ id }], { equipped })]))), () => undefined, undefined, cat).some((s) => s.label === id);
  expect([tire('pesante', false), tire('discrete', false), tire('discrete', true)]).toEqual([true, false, true]);
});

it('posé au sol puis ramassé, l’objet compte ses jours de tenue à neuf (ADE II 21 l.159)', () => {
  const b = partie(heros([instance('lame', 'o', [{ id: 'ardente' }, { id: 'devote', arg: 'sigmar' }], { equipped: true })]));
  b.setState({ partyPos: { x: 1, y: 1 } });
  avancer(b, 40 * JOUR);
  const tenu = () => { const i = porte(b); return [Math.floor(b.getState().gameTime / JOUR) - i.tenuDepuis!.jour, i.magieEndormie?.id]; };
  expect(tenu()).toEqual([40, undefined]);
  b.actions.poserLObjet('o');
  avancer(b, 2 * JOUR);
  const [decor] = Object.keys(b.getState().objetsAuSol);
  b.actions.ramasserLObjet(decor, 'o', 'h');
  expect(tenu()).toEqual([0, 'devote']);
});

it('une partie sauvée et rechargée garde le sommeil, l’échéance, l’entretien et le compte des jours', () => {
  const b = partie(heros([instance('lame', 'o', [{ id: 'ardente', jusquA: MIDI + 90 }, { id: 'lunaire' }, { id: 'devote', arg: 'sigmar' }], { equipped: true, aNourrir: true, nourriLe: 0 })], { dernierPeche: 3 }));
  const avant = structuredClone(porteur(b));
  chargerSurLeBanc(b, sauverLeBanc(b));
  const lu = (c: Combatant) => { const i = c.items![0]; return [i.magieEndormie?.id, i.qualities, i.tenuDepuis, i.aNourrir, i.nourriLe, c.dernierPeche]; };
  expect(lu(porteur(b))).toEqual(lu(avant));
  expect(lu(avant).every((x) => x !== undefined)).toBe(true);
});
