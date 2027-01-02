/**
 * VISER L'EMPLACEMENT D'UNE COQUE par la surface du noyau (`./index`) : la fenêtre d'attaque l'offre, le jet en porte le
 * malus, le Critique s'ouvre là. EDOC 047 l.5, l.23-38 ; MDG 68 l.7-20 ; LDB 14 l.73 ; #7491
 */
import { emplacementDuJet } from '../engine/shipBuild';
import { personnagesDeScene } from './monde/acteurDeScene';
import { afterEach, describe, expect, it } from 'vitest';
import { creerPartie, etatInitialDuJeu, fenetreDAttaque, type EntreesDeLaPartie, type Partie } from './index';
import { catalogueDuBanc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { lieuxVisables } from './fenetreDAttaque';
import { critiquesDeNavireDe } from '../engine/journal.testkit';
import { documentDeCritiques } from '../engine/shipCritical.testkit';
import { hasCondition } from '../engine/conditions';
import { vehicleCombatant } from '../engine/vehicle';
import { faitsDe } from '../engine/faits';
import type { Combatant } from '../engine/types';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { FabriqueDId } from '../engine/fabriqueDId';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { bibliothequeDe, composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { arena } from './mapSpec';
import { avecRencontres } from './monde/encounterAuthoring';
import { poserLAltitude } from './monde/shipPostes';
import { garanti } from '../lib/garanti';
import { redigerLEntree } from '../hote/journal';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const SOURCE = { book: 'mer-des-griffes', page: 1 };
const chute = [{ op: 'fall', hauteur: { metres: 1 } }];
const moitie = [{ op: 'wounds', amount: { parTranche: 2, of: { degatsDuCoup: true } }, ignoreTB: false, ignoreAP: false }];
const horsDUsage = [{ op: 'condition', id: { id: 'vehicule-hors-d-usage' }, value: 1 }];

/** Le livre du jeu, plus trois tables de coque que rien d'autre n'écrit : `carriole` (sans tirage : essieu, plateau),
 *  `nef` (enveloppe et nacelle, tirées) et `aerostat` (un lieu par côté), leurs Critiques, et un véhicule pour chacune. */
const CAT: Catalogue = (() => {
  const base = catalogueDuBanc();
  const vehicule = (id: string, de: string) => {
    const { alsoIn: _, ...v } = garanti(entreeDe('vehicles', de, base), de, 'véhicule');
    return { ...v, id, label: `Fixture ${id}`, tableDeCoque: { id: `table-${id}` }, hull: { ...v.hull!, char: { ...v.hull!.char, endurance: 10 } } };
  };
  const document = (table: string, lieu: string, entries: unknown[], sides?: number) => documentDeCritiques(table as never, lieu as never, entries as never, sides);
  return composer({
    ...bibliothequeDe(base),
    'localisations-de-coque.json': [...base['localisations-de-coque.json'],
      ...['essieu', 'plateau', 'enveloppe', 'nacelle'].map((id) => ({ id, type: 'localisations-de-coque', label: `Fixture ${id}`, source: SOURCE }))],
    'tables-de-coque.json': [...base['tables-de-coque.json'],
      { id: 'table-carriole', type: 'tables-de-coque', label: 'Carriole', source: SOURCE, critiqueAZero: 'depassement' },
      { id: 'table-nef', type: 'tables-de-coque', label: 'Nef', source: SOURCE, critiqueAZero: 'depassement', parDefaut: { id: 'nacelle' },
        tirage: { selon: 'aucun', entries: [{ min: 1, max: 60, localisation: { id: 'enveloppe' } }, { min: 61, max: 100, localisation: { id: 'nacelle' } }] } },
      { id: 'table-aerostat', type: 'tables-de-coque', label: 'Aérostat', source: SOURCE, critiqueAZero: 'toutCoup', parDefaut: { id: 'nacelle' },
        tirage: { selon: 'cote', entries: [{ min: 1, max: 100, avant: { id: 'enveloppe' }, cote: { id: 'nacelle' }, arriere: { id: 'essieu' } }] } }],
    'critiques-de-coque.json': [...base['critiques-de-coque.json'],
      document('table-carriole', 'essieu', [{ id: 'essieu-rompu', label: 'Essieu rompu', note: 'Fixture.', ops: horsDUsage, crewHit: { crewTarget: { occupants: 'tous' }, ops: chute } }]),
      document('table-carriole', 'plateau', [{ id: 'plateau-troue', label: 'Plateau troué', note: 'Fixture.', crewHit: { crewTarget: { occupants: 'un' }, ops: moitie } }]),
      document('table-nef', 'enveloppe', [{ min: 1, max: 6, id: 'toile-eraflee', label: 'Toile éraflée', note: 'Fixture.' }], 6),
      document('table-nef', 'nacelle', [{ id: 'nacelle-crevee', label: 'Nacelle crevée', note: 'Fixture.' }]),
      ...['enveloppe', 'nacelle', 'essieu', 'plateau'].map((lieu) => document('table-aerostat', lieu, [{ id: `aerostat-${lieu}`, label: lieu, note: 'Fixture.' }]))],
    'vehicles.json': [...base['vehicles.json'], vehicule('carriole', 'charrette'), vehicule('nef', 'barque-fluviale'), vehicule('aerostat', 'barque-fluviale')],
  } as never, base.composition);
})();

const COQUE = 'enemy-enc-0';
const OCCUPANTS = ['enemy-enc-1', 'enemy-enc-2'];
const [SOLDAT, CHASSEUR] = ['soldat', 'chasseur'] as const;

let partie: Partie | null = null;
afterEach(() => { partie?.fermer(); partie = null; });
const etat = () => partie!.etat();
const enJeu = (id: string): Combatant => garanti(etat().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const entrees = () => etat().battle!.log.map((l) => l.entree);
const critiquesDits = () => critiquesDeNavireDe(entrees());

/** Le chasseur de scénario, sa fronde en main. */
function frondeur(idNeuf: FabriqueDId): Combatant {
  const [h] = groupeDeScenario(idNeuf, 'chasseur');
  const { uid } = h.items!.find((i) => i.trappingId === 'fronde')!;
  h.loadouts = [{ id: 'fronde', main: uid }];
  h.activeLoadoutId = 'fronde';
  recomputeLoadout(h);
  return h;
}

/** Le combat où `role` (le soldat au contact, le chasseur à trois cases) tient le tour face à `vehicule` et à ses deux
 *  occupants, que le même siège mène en MJ : chaque dé de la coque s'ouvre. `depuis` : sa case ; `aZero` : la coque n'a
 *  plus de Blessures. */
function face(vehicule: string, role: typeof SOLDAT | typeof CHASSEUR, cat = CAT, { depuis = { x: role === SOLDAT ? 7 : 4, y: 6 }, aZero = false, altitude = 0 } = {}): void {
  const entreesDuJeu: EntreesDeLaPartie = { graine: 7, catalogue: cat, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };
  const brigand = (y: number) => ({ creature: { id: 'humain' }, pos: { x: 15, y }, label: `Occupant ${y}` });
  const scene = avecRencontres(arena({ id: 'cour', label: 'Cour', w: 20, h: 14, heroStart: { x: 3, y: 6 } }), [
    { id: 'enc', enemies: [{ vehicule: { id: vehicule }, pos: { x: 8, y: 6 }, label: 'Coque', equipage: personnagesDeScene(...OCCUPANTS) }, brigand(2), brigand(11)] as never },
  ]);
  const ouverture = creerPartie(etatInitialDuJeu(), entreesDuJeu);
  ouverture.lancer({ party: role === SOLDAT ? groupeDeScenario(idsDeTest, SOLDAT) : [frondeur(idsDeTest)], scene, projet: null, combatDirect: 'enc' });
  draineCascade(ouverture.etat);
  ouverture.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
  const garde = ouverture.etat();
  ouverture.fermer();
  const battle = garde.battle!;
  const heros = battle.combatants.find((c) => c.camp === 'groupe')!;
  heros.pos = depuis;
  if (aZero) poserLesBlessures(battle.combatants.find((c) => c.id === COQUE)!, { ...battle.combatants.find((c) => c.id === COQUE)!.wounds, current: 0 });
  poserLAltitude(battle.combatants, battle.combatants.find((c) => c.id === COQUE)!, altitude);
  partie = creerPartie({ ...garde, net: { ...garde.net, gmSeat: 0 }, battle: { ...battle, turn: battle.order.indexOf(heros.id), acted: false, movementUsed: 0 } }, entreesDuJeu);
}

const declarer = () => {
  const c = enJeu(COQUE);
  partie!.envoyer({ type: 'cliquerLaCase', args: [{ ...c.pos! }, c.id, { confirm: true }] });
};
const viser = (lieu: string | null) => partie!.envoyer({ type: 'jetRegler', args: ['cascade', 'localisation', lieu, idDeLAttaque(etat())] });
const offres = () => fenetreDAttaque(etat())?.localisation?.options.map((o) => o.valeur) ?? null;
/** Frappe à `jet`, par défaut au double 11 (un Coup Critique) ; les dés que la suite demande tombent sur `de`. */
function frapper(de = 1, jet = 11): string[] {
  const genres: string[] = [];
  partie!.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(etat())] });
  partie!.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', jet, idDeLAttaque(etat())] });
  partie!.envoyer({ type: 'jetValider', args: ['cascade'] });
  for (let p = etat().pendingCascade; p && genres.length < 10; p = etat().pendingCascade) {
    genres.push(String(p.participants[p.cursor]?.kind));
    avanceEtapeCascade(etat, () => de);
  }
  return genres;
}

describe('la coque offre ses emplacements à la visée', () => {
  it.each([SOLDAT, CHASSEUR])('le %s lit les emplacements de la table, chacun au malus de la rangée', (role) => {
    face('carriole', role);
    declarer();
    expect(offres()).toEqual([null, 'essieu', 'plateau']);
    const [auHasard, ...lieux] = fenetreDAttaque(etat())!.localisation!.options;
    expect(lieux.map((o) => o.libelle)).toEqual(['Fixture essieu', 'Fixture plateau']);
    const chances = (o: typeof auHasard) => Number(/\d+/.exec(garanti(o.detail, String(o.valeur), 'chances'))?.[0]);
    expect(lieux.map((o) => chances(auHasard) - chances(o))).toEqual([20, 20]);
    const cible = () => { const j = fenetreDAttaque(etat())!.jet; return j && 'pending' in j ? j.pending.target! : NaN; };
    const libre = cible();
    viser('essieu');
    expect(fenetreDAttaque(etat())!.localisation!.choisie).toBe('essieu');
    expect(cible(), 'EDOC 047 l.5 : −20').toBe(libre - 20);
    viser(null);
    expect(cible()).toBe(libre);
  });

  it('un emplacement que la coque n’a pas est refusé, la visée intacte', () => {
    face('carriole', SOLDAT);
    declarer();
    viser('essieu');
    viser('nacelle');
    expect(etat().refus?.raison).toMatchObject({ motif: 'choixInconnu', cle: 'nacelle', voies: ['essieu', 'plateau'] });
    expect(attaqueEnCours(etat())).toMatchObject({ emplacement: { id: 'essieu' }, location: null });
    viser('tete');
    expect(attaqueEnCours(etat())).toMatchObject({ emplacement: { id: 'essieu' }, location: null });
  });
});

describe('le Critique d’un coup visé s’ouvre à l’emplacement', () => {
  it.each([SOLDAT, CHASSEUR])('le %s rompt l’essieu : la coque hors d’usage, tous ses occupants chutent d’un mètre', (role) => {
    face('carriole', role);
    declarer();
    viser('essieu');
    const avant = OCCUPANTS.map((id) => enJeu(id).wounds.current);
    const genres = frapper(10);
    expect(genres).not.toContain('localisationDeNavire');
    expect(critiquesDits()).toEqual([{ localisation: 'essieu', rangee: { category: 'rangeesDeCritiqueDeCoque', id: 'essieu-rompu' } }]);
    expect(enJeu(COQUE).criticalWounds).toBe(1);
    expect(hasCondition(enJeu(COQUE), 'vehicule-hors-d-usage', CAT)).toBe(true);
    const chutes = faitsDe(entrees()).filter((f) => f.genre === 'blessures' && OCCUPANTS.includes(f.cible));
    expect([...new Set(chutes.map((f) => f.cible))].sort()).toEqual(OCCUPANTS);
    OCCUPANTS.forEach((id, i) => expect(enJeu(id).wounds.current, id).toBeLessThan(avant[i]));
    expect(etat().pendingCascade).toBeNull();
  });

  it('le plateau rend la moitié des Dégâts à l’occupant que le dé désigne, réduite de son BE et de ses PA', () => {
    face('carriole', SOLDAT);
    declarer();
    viser('plateau');
    partie!.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(etat())] });
    partie!.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 11, idDeLAttaque(etat())] });
    const degats = attaqueEnCours(etat())!.result!.damage!;
    const touche = enJeu(OCCUPANTS[1]);
    const be = Math.floor(touche.characteristics.endurance / 10);
    const avant = OCCUPANTS.map((id) => enJeu(id).wounds.current);
    partie!.envoyer({ type: 'jetValider', args: ['cascade'] });
    draineCascade(etat, 50, () => 2);
    const perte = Math.max(0, Math.floor(degats / 2) - be - touche.armour.corps);
    expect(perte, 'prémisse : le coup traverse').toBeGreaterThan(0);
    expect(OCCUPANTS.map((id, i) => avant[i] - enJeu(id).wounds.current)).toEqual([0, perte]);
  });

  it('non visé, une table sans tirage ne porte aucun Critique', () => {
    face('carriole', SOLDAT);
    declarer();
    expect(frapper()).toEqual([]);
    expect(critiquesDits()).toEqual([]);
    expect(enJeu(COQUE).criticalWounds ?? 0).toBe(0);
    expect(entrees()).toContainEqual(expect.objectContaining({ sorte: 'sansObjet', raison: { motif: 'critiqueEcartee', cause: 'sansTable' } }));
  });

  it('une table à tirage se vise aussi : sa Localisation n’est plus tirée', () => {
    face('nef', SOLDAT);
    declarer();
    expect(offres()).toEqual([null, 'enveloppe', 'nacelle']);
    viser('enveloppe');
    expect(frapper(1)).toEqual(['critiqueDeNavire']);
    expect(critiquesDits().map((c) => c.localisation)).toEqual(['enveloppe']);
  });

  it.each([[SOLDAT, 11, 'enveloppe'], [CHASSEUR, 11, 'enveloppe'], [SOLDAT, 7, 'nacelle']] as const)('sans visée, le %s au %i la touche au dé d’attaque inversé : %s (MDG 68 l.7)', (role, jet, lieu) => {
    face('nef', role, CAT, { aZero: true });
    declarer();
    expect(frapper(1, jet)).not.toContain('localisationDeNavire');
    expect(critiquesDits().map((c) => c.localisation)).toEqual([lieu]);
  });
});

describe('un aéronef encaisse comme un personnage et garde son cap (DPG 28 l.23)', () => {
  it.each([SOLDAT, CHASSEUR])('le %s le blesse ; lui seul se tourne', (role) => {
    face('dirigeable-moyen', role);
    const heros = garanti(etat().battle!.combatants.find((c) => c.camp === 'groupe'), role, 'héros').id;
    expect(etat().facing[COQUE], 'sans cap écrit : le nord').toBe('N');
    declarer();
    partie!.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(etat())] });
    partie!.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 12, idDeLAttaque(etat())] });
    const degats = attaqueEnCours(etat())!.result!.damage!;
    partie!.envoyer({ type: 'jetValider', args: ['cascade'] });
    const { wounds: { current, max }, characteristics: { endurance } } = enJeu(COQUE);
    expect(max - current).toBe(Math.max(1, degats - Math.floor(endurance / 10)));
    expect([etat().facing[heros], etat().facing[COQUE]]).toEqual(['E', 'N']);
  });
});

describe('où porte chaque coup sur un aéronef : le dé d’attaque inversé, au côté d’où il vient (EER 014 l.49-62)', () => {
  const AVANT = { x: 8, y: 2 }, FLANC = { x: 4, y: 6 }, ARRIERE = { x: 8, y: 11 };
  const touches = () => entrees().flatMap((e) => (e.sorte === 'coup' && 'chiffres' in e ? [e] : []));

  it.each([['l’avant', AVANT, 'ballon'], ['le flanc', FLANC, 'coque'], ['l’arrière', ARRIERE, 'ballon']] as const)('un tir au 17 depuis %s touche au 71 ; l’écran et le journal le disent', (_, depuis, lieu) => {
    face('dirigeable-moyen', CHASSEUR, CAT, { depuis });
    declarer();
    partie!.envoyer({ type: 'jetLancer', args: ['cascade', idDeLAttaque(etat())] });
    partie!.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 17, idDeLAttaque(etat())] });
    expect(attaqueEnCours(etat())!.result).toMatchObject({ hit: true, critical: false, emplacement: { id: lieu } });
    expect(fenetreDAttaque(etat())!.issue!.coup).toMatchObject({ chiffres: { emplacement: { id: lieu } } });
    partie!.envoyer({ type: 'jetValider', args: ['cascade'] });
    expect(touches()).toHaveLength(1);
    expect(redigerLEntree(touches()[0])).toMatch(new RegExp(`Coque.* \\(${lieu}\\) : `));
    expect(etat().pendingCascade).toBeNull();
    expect(critiquesDits()).toEqual([]);
  });

  it.each([['l’avant', AVANT, 'coque'], ['le flanc', FLANC, 'ballon'], ['l’arrière', ARRIERE, 'moteur']] as const)('un double 11 depuis %s ouvre son Critique sans d100 de Localisation', (_, depuis, lieu) => {
    face('dirigeable-moyen', CHASSEUR, CAT, { depuis });
    declarer();
    expect(frapper()).not.toContain('localisationDeNavire');
    expect(critiquesDits().map((c) => c.localisation)).toEqual([lieu]);
  });

  it('en vol, le double tiré du sol fait tomber le dé d’altitude : l’appareil et son équipage descendent (DPG 29 l.21)', () => {
    face('dirigeable-moyen', CHASSEUR, CAT, { depuis: FLANC, altitude: 90 });
    declarer();
    expect(frapper(14)).toEqual(['altitudePerdue']);
    expect(critiquesDits().map((c) => c.localisation)).toEqual(['ballon']);
    expect([COQUE, ...OCCUPANTS].map((id) => enJeu(id).altitude)).toEqual([76, 76, 76]);
    expect(entrees().map((e) => redigerLEntree(e)).join('\n')).toContain('altitude −14 pieds (76)');
  });

  it.each([
    ...[8, 9, 10].map((x) => [`devant sa colonne ${x}`, { x, y: 2 }, 'coque'] as const),
    ...[6, 7, 8].map((y) => [`au flanc, à sa rangée ${y}`, { x: 4, y }, 'ballon'] as const),
    ...[8, 9, 10].map((x) => [`derrière sa colonne ${x}`, { x, y: 11 }, 'moteur'] as const),
    ['au-delà de son coin', { x: 11, y: 2 }, 'ballon'] as const,
  ])('trois cases de côté, cap au nord : un double 11 %s', (_, depuis, lieu) => {
    face('dirigeable-moyen', CHASSEUR, CAT, { depuis });
    declarer();
    frapper();
    expect(critiquesDits().map((c) => c.localisation)).toEqual([lieu]);
  });

  it('un soldat au contact touche par le même dé', () => {
    face('dirigeable-moyen', SOLDAT, CAT, { depuis: { x: 8, y: 9 } });
    declarer();
    expect(frapper()).not.toContain('localisationDeNavire');
    expect(critiquesDits().map((c) => c.localisation)).toEqual(['moteur']);
  });

  it('un coup visé porte où il vise', () => {
    face('dirigeable-moyen', CHASSEUR, CAT, { depuis: AVANT });
    declarer();
    viser('moteur');
    expect(frapper()).not.toContain('localisationDeNavire');
    expect(critiquesDits().map((c) => c.localisation)).toEqual(['moteur']);
  });

  it('à 0 Blessure, un coup sans double porte son Critique où il touche (l.62)', () => {
    face('dirigeable-moyen', CHASSEUR, CAT, { depuis: AVANT, aZero: true });
    declarer();
    expect(frapper(1, 17)).not.toContain('localisationDeNavire');
    expect(critiquesDits().map((c) => c.localisation)).toEqual(['ballon']);
  });

  it('le coup d’un bateau ne nomme pas son emplacement, que son Critique lit au même dé (MDG 68 l.7)', () => {
    face('barque-fluviale', SOLDAT, CAT, { aZero: true });
    declarer();
    expect(frapper(50, 12)).not.toContain('localisationDeNavire');
    expect(touches().map((e) => e.chiffres.emplacement)).toEqual([undefined]);
    expect(critiquesDits()[0].localisation).toBe(emplacementDuJet(enJeu(COQUE), 12, undefined, CAT));
  });
});

describe('les véhicules du livre (EDOC 044 l.9-68, EDOC 047 l.23-38)', () => {
  const lieux = (id: string) => lieuxVisables(vehicleCombatant(garanti(entreeDe('vehicles', id, CAT), id, 'véhicule'), id, undefined, CAT)!, CAT).map((l) => l.emplacement);
  it('chaque véhicule routier offre les emplacements de sa table ; un navire tait son équipage', () => {
    for (const id of ['diligence', 'chariot-leger', 'chariot-moyen', 'chariot-lourd']) expect(lieux(id), id).toEqual(['harnachement', 'roues', 'chargement']);
    for (const id of ['charrette', 'charrette-a-bras']) expect(lieux(id), id).toEqual(['harnachement', 'roues', 'chargement']);
    expect(lieux('chaise'), 'EDOC 047 l.23 : ni roues ni harnachement').toEqual(['chargement']);
    expect(lieux('cogue')).not.toContain('equipage');
    expect(lieux('cogue')).toContain('greement');
    expect(lieux('cogue'), 'MDG 68 l.7 : une cogue n’a pas d’avirons').not.toContain('avirons');
  });

  it('un aéronef offre l’union des trois côtés, sans doublon, dans l’ordre de sa table ; sans enveloppe, aucun ballon (EER 014 l.53-58)', () => {
    expect(lieux('dirigeable-moyen')).toEqual(['coque', 'ballon', 'moteur', 'pont']);
    expect(lieux('gyrocoptere')).toEqual(['coque', 'moteur', 'pont']);
    expect(lieux('aerostat'), 'un lieu par côté, le plateau d’aucun').toEqual(['enveloppe', 'nacelle', 'essieu']);
  });

  it('la roue d’un chariot l’immobilise sans jeter ses occupants (l.343)', () => {
    face('chariot-leger', SOLDAT);
    declarer();
    viser('roues');
    frapper();
    expect(critiquesDits().map((c) => c.rangee?.id)).toEqual(['roue-cassee']);
    expect(hasCondition(enJeu(COQUE), 'vehicule-hors-d-usage', CAT)).toBe(true);
    expect(faitsDe(entrees()).filter((f) => OCCUPANTS.includes(f.cible))).toEqual([]);
  });

  it.each([['diligence', 'chargement', 1], ['charrette', 'roues', 10]] as [string, string, number][])('%s, %s : la bête qui la tire n’est pas un occupant (EDOC 047 l.34, l.38)', (vehicule, lieu, de) => {
    face(vehicule, SOLDAT);
    declarer();
    viser(lieu);
    enJeu(OCCUPANTS[0]).station = 'attelage';
    for (const id of OCCUPANTS) enJeu(id).characteristics.endurance = 10;
    frapper(de);
    expect([...new Set(faitsDe(entrees()).filter((f) => f.genre === 'blessures' && OCCUPANTS.includes(f.cible)).map((f) => f.cible))]).toEqual([OCCUPANTS[1]]);
  });
});
