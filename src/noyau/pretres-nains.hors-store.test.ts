/** Les Prêtres nains : le Prêtre de la Forge né à la création, monté au Niveau 2 et qui apprend une rune, les formes de rune
 *  de chacun, et les objets gravés que leurs dotations donnent. DPG 20 l.371-514 ; DPG 21 l.147-173 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { runesDuGenre } from '../data/schemas/catalogue/ids';
import { advancementLabel, trappingRefLabel } from '../data/schemas/catalogue/libelles';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { learnableTalents } from '../engine/apprentissage';
import { adresseDeCreation } from '../engine/adresseDeCreation';
import { refKey } from '../engine/careerSlots';
import { createHero } from '../engine/character';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import {
  dotationsDeLaClasse,
  dotationsDuPnj,
  emplacementsDeDotation,
  porteurDeLEspece,
  resolveTrappingChoices,
  valeursDeLEmplacement,
} from '../engine/trappingChoices';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { openAttackCascade } from './combat/attaque';
import type { BattleState } from './etatDeBataille';
import { buildAdvancementView } from './monde/advancement';
import { HORS_COMBAT } from './monde/planDuNiveau';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuBanc();
const [ORDINAIRE, MAITRESSE] = ['magie-des-runes', 'magie-des-runes-maitresses'];
const nain = (careerId: string, careerLevel = 1): Combatant =>
  createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId, careerLevel, label: 'Borin', seed: 7464 }, cat);
const offertes = (h: Combatant, talent: string) => buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, h).talents
  .flatMap((r) => r.options?.map((o) => o.refKey) ?? (r.talentId === talent ? [refKey(r.talentId, r.spec)] : []))
  .filter((k) => k.startsWith(`${talent}|`)).map((k) => k.slice(talent.length + 1)).sort();
const duGenre = (talent: string, ...genres: string[]) =>
  genres.flatMap((g) => runesDuGenre(talent === ORDINAIRE ? 'runes' : 'runesMajeures', g as never, cat)).sort();
/** Les runes du Talent `talent` qu'un tuteur enseigne à `h`, hors de sa Carrière. LDB 23 l.66 */
const auTuteur = (h: Combatant, talent: string) => learnableTalents(h, cat).filter((o) => o.id === talent).map((o) => o.spec).sort();
const toutes = (talent: string) => duGenre(talent, 'rune-d-arme', 'rune-d-armure', 'talisman-runique', 'rune-de-protection', 'rune-d-ingenierie');

it('un Initié de la Forge progresse, devient Prêtre et apprend plusieurs runes de protection, par les verbes du joueur', () => {
  const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [{ ...nain('pretre-de-la-forge'), xp: 20000 }] } });
  const lui = () => banc.getState().party[0];
  const { id } = lui();
  const vue = () => buildAdvancementView(banc.getState(), lui());
  const cible = () => vue().targets.find((x) => x.id === 'pretre-de-la-forge-2')!;
  banc.actions.acheterLeTalent(id, { id: ORDINAIRE, spec: 'rune-d-alarme' });
  expect(lui().talents.some((x) => x.talentId === ORDINAIRE), 'le Niveau 1 n’enseigne aucune rune').toBe(false);
  expect(vue().completed).toBe(false);
  expect([auTuteur(lui(), ORDINAIRE), auTuteur(lui(), MAITRESSE)], 'apprenti dès le Niveau 1 : un tuteur les enseigne toutes (DPG 32 l.17)').toEqual([toutes(ORDINAIRE), toutes(MAITRESSE)]);
  expect([auTuteur(nain('soldat'), ORDINAIRE), auTuteur(nain('soldat'), MAITRESSE)], 'un nain sans le métier n’en apprend aucune').toEqual([[], []]);

  for (let n = 0; n < 5; n++) {
    for (const c of ['endurance', 'dexterite', 'force-mentale'] as const) banc.actions.acheterLaCaracteristique(id, c);
    for (const skill of [{ id: 'calme' }, { id: 'resistance-a-l-alcool' }, { id: 'resistance' }, { id: 'evaluation' }, { id: 'marchandage' }, { id: 'divertissement', spec: 'chant' }, { id: 'corps-a-corps', spec: 'base' }, { id: 'savoir', spec: 'metallurgie' }])
      banc.actions.acheterLaCompetence(id, skill);
  }
  banc.actions.acheterLeTalent(id, { id: 'brouet' });
  expect([vue().completed, cible().refus]).toEqual([true, null]);
  banc.actions.changerDeCarriere(...cible().geste.args);
  expect(lui()).toMatchObject({ career: 'pretre-de-la-forge', careerLevel: 2 });

  for (const spec of ['rune-d-alarme', 'rune-de-fer', 'rune-de-bravoure']) banc.actions.acheterLeTalent(id, { id: ORDINAIRE, spec });
  expect(lui().talents.filter((x) => x.talentId === ORDINAIRE).map((x) => x.spec)).toEqual(['rune-d-alarme', 'rune-de-bravoure']);
  expect(auTuteur(lui(), ORDINAIRE), 'celles de son Niveau s’achètent, les autres restent au tuteur').toEqual(toutes(ORDINAIRE).filter((r) => !duGenre(ORDINAIRE, 'rune-de-protection').includes(r)));
});

describe('les runes que chaque Niveau enseigne (DPG 20 l.395-514)', () => {
  it.each([
    ['pretre-de-la-forge', 2, ORDINAIRE, ['rune-de-protection']], ['pretre-de-la-forge', 3, ORDINAIRE, ['rune-d-armure', 'rune-d-ingenierie']],
    ['pretre-du-foyer', 2, ORDINAIRE, ['rune-de-protection', 'talisman-runique']], ['pretre-du-foyer', 3, MAITRESSE, ['rune-de-protection']],
    ['pretre-du-foyer', 4, MAITRESSE, ['talisman-runique']], ['pretre-du-destin', 2, ORDINAIRE, ['rune-de-protection']],
    ['pretre-du-destin', 3, ORDINAIRE, ['rune-d-arme']], ['pretre-du-destin', 4, MAITRESSE, ['rune-de-protection', 'rune-d-arme']],
  ] as const)('%s %i, %s : %j', (career, niveau, talent, genres) => {
    expect(offertes(nain(career, niveau), talent)).toEqual(duGenre(talent, ...genres));
  });
  it('le Seigneur de la Forge les apprend toutes, de chaque sorte', () => {
    const h = nain('pretre-de-la-forge', 4);
    expect([offertes(h, ORDINAIRE), offertes(h, MAITRESSE)]).toEqual([toutes(ORDINAIRE), toutes(MAITRESSE)]);
  });
  it('l’emplacement nomme ses formes', () => {
    const talent = levelsForCareer('pretre-du-foyer', cat)[1].talents.find((x) => 'id' in x && x.id === ORDINAIRE)!;
    expect(advancementLabel('talents', talent, cat)).toBe('Magie des runes (Rune de protection et Talisman runique)');
  });
});

describe('les objets gravés des dotations (DPG 20 l.275, l.413, l.476, l.514, l.608)', () => {
  /** Les runes de l'emplacement de la dotation de `niveau` qui grave l'objet `objet`. */
  const emplacement = (niveau: string, objet: string) => emplacementsDeDotation(entreeDe('careerLevels', niveau, cat)!.trappings, cat)
    .find((e) => e.sorte === 'atout' && ('id' in e.ref ? e.ref.id === objet : 'lot' in e.ref && e.ref.lot.some((x) => x.id === objet)))!;
  const porteur = porteurDeLEspece(entreeDe('species', 'nains', cat)!, cat);
  const proposees = (niveau: string, objet: string) => valeursDeLEmplacement(emplacement(niveau, objet), porteur, cat);
  const sansCible = (talent: string, genre: string) => duGenre(talent, genre).filter((r) => !entreeDe('qualities', r, cat)!.specsSource);

  it.each([
    ['pretre-de-la-forge-4', 'marteau-nain', ORDINAIRE, 'rune-d-arme'], ['pretre-du-destin-4', 'hache-naine', ORDINAIRE, 'rune-d-arme'],
    ['pretre-du-foyer-4', 'bouclier', ORDINAIRE, 'rune-d-arme'], ['pleureur-de-guerre', 'hache-a-engrenages', ORDINAIRE, 'rune-d-arme'],
    ['martelier-3', 'etendard', ORDINAIRE, 'rune-de-protection'], ['thane-4', 'plastron-en-gromril', ORDINAIRE, 'rune-d-armure'],
    ['forgeron-des-runes-2', 'amulette', ORDINAIRE, 'talisman-runique'], ['forgeron-des-runes-4', 'marteau-nain', MAITRESSE, 'rune-d-arme'],
  ] as const)('%s, %s : une rune de %s, %s', (niveau, objet, talent, genre) => {
    expect([...proposees(niveau, objet)].sort()).toEqual(sansCible(talent, genre));
  });

  it('le Seigneur de la Forge créé reçoit son marteau gravé de la rune choisie, de la première à défaut', () => {
    const dotations = [...dotationsDeLaClasse('pretre-de-la-forge', cat), ...dotationsDuPnj('pretre-de-la-forge', 4, cat)];
    const rang = dotations.findIndex((r) => 'qualityChoice' in r && r.qualityChoice === 'rune');
    const ne = (trappingChoices = {}) => createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId: 'pretre-de-la-forge', careerLevel: 4, label: 'Borin', seed: 7464, trappingChoices }, cat)
      .items!.filter((i) => i.trappingId === 'marteau-nain').flatMap((i) => i.qualities.map((q) => q.id).filter((q) => q.startsWith('rune-')));
    expect(ne({ [adresseDeCreation.dotation([rang])]: 'rune-de-vitesse' })).toEqual(['rune-de-vitesse']);
    expect(ne()).toEqual([proposees('pretre-de-la-forge-4', 'marteau-nain')[0]]);
  });

  it('le bouclier du Voyant du Foyer frappe de sa rune d’arme, sa hache non (DPG 20 l.514 ; DPG 34 l.35)', () => {
    /** Le coup touchant de l'arme `arme` du Voyant né au bouclier gravé de `rune` : ses Dégâts, et l'État qu'il pose. */
    const coup = (rune: string, arme: string) => {
      const dotations = [...dotationsDeLaClasse('pretre-du-foyer', cat), ...dotationsDuPnj('pretre-du-foyer', 4, cat)];
      const rang = dotations.findIndex((r) => 'id' in r && r.id === 'bouclier' && 'qualityChoice' in r);
      const ne = createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId: 'pretre-du-foyer', careerLevel: 4, label: 'Borin', seed: 7464, trappingChoices: { [adresseDeCreation.dotation([rang])]: rune } }, cat);
      const objetTenu = (id: string) => ne.items!.find((i) => i.trappingId === id && (id !== 'bouclier' || i.qualities.some((q) => q.id === rune)))!.uid;
      const h: Combatant = {
        ...ne, pos: { x: 0, y: 0 }, characteristics: { ...ne.characteristics, 'capacite-de-combat': 60 },
        loadouts: [{ id: 'main', main: objetTenu('hache-naine'), secondaire: objetTenu('bouclier') }] as Combatant['loadouts'], activeLoadoutId: 'main',
      };
      recomputeLoadout(h, cat);
      const e = combattantDeTest({ id: 'e', camp: 'ennemis', pos: { x: 1, y: 0 }, wounds: blessuresDeBase(60) });
      const banc = ouvrirLeBanc({ catalogue: cat });
      const order = [h.id, e.id];
      banc.setState({
        mode: 'battle', scene: { ...emptyScene('forge', 12, 4), metresPerTile: 1 }, party: [h], pendingCascade: null, suspendedCascades: [],
        battle: { combatants: [h, e], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
      });
      openAttackCascade(banc.getState, banc.setState, { attackerId: h.id, targetId: e.id, weaponUid: objetTenu(arme), location: 'corps', result: null }, fixtureText('Attaque'), 'action/attaquer' as never);
      poserBattleRng(deDeLaPartie(desEnSuite([12], { ensuite: 50 })));
      lancerLAttaque(banc.getState());
      const { damage } = attaqueEnCours(banc.getState())!.result!;
      banc.getState().jetValider('cascade');
      draineCascade(banc.getState, 30, () => 50);
      return { damage, enFlammes: banc.getState().battle!.combatants[1].conditions.some((c) => c.id === 'en-flammes') };
    };
    const [feu, decoupe] = [coup('rune-de-feu', 'bouclier'), coup('rune-de-decoupe', 'bouclier')];
    expect([feu.enFlammes, decoupe.enFlammes, decoupe.damage! - feu.damage!]).toEqual([true, false, 1]);
    expect([coup('rune-de-feu', 'hache-naine').enFlammes, coup('rune-de-decoupe', 'hache-naine').damage! - coup('rune-de-feu', 'hache-naine').damage!]).toEqual([false, 0]);
  });

  it('l’armure runique porte la même rune sur ses trois pièces, et se nomme (DPG 34 l.119)', () => {
    const armure = entreeDe('careerLevels', 'thane-4', cat)!.trappings.flatMap((r) => ('of' in r ? r.of : [])).find((r) => 'lot' in r)!;
    const resolues = resolveTrappingChoices([armure as never], { [adresseDeCreation.dotation([0])]: 'rune-de-fer' }, cat).map(({ ref }) => ref);
    expect(resolues).toEqual(['plastron-en-gromril', 'brassards-en-gromril', 'jambieres-en-gromril'].map((id) => ({ id, qualities: [{ id: 'rune-de-fer' }] })));
    expect(trappingRefLabel(armure, cat)).toMatch(/\(rune au choix\)$/);
  });
});
