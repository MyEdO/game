/** Rituels d’invocation de démon et de bête monstrueuse. VDM 12 l.256-278, l.348-364 */
import { poserLInventaire } from '../engine/items/pose';
import { stacks } from '../engine/pionsDEtat';
import { COND } from '../engine/etatsNommes';
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { type Banc } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { pratiquer } from './interlude.testkit';
import { refusDuRituel } from './rituelFlow';
import { jouerLeRound } from './testEtendu.testkit';
import { jetNaturelDeFocalisation } from './combat/etapes';
import { imposerLesD100 } from './battleRng.testkit';
import { applySummon, jouerLesAppelsEnAttente, tenirLaZone } from './summonFlow';
import { hebergerLePnjGarde } from './combatPlacement';
import { libererLesPnjsHeberges } from './cascade';
import { runCombatFlow } from './combat/triggeredTest';
import type { Possession } from '../engine/possession';
import { campOf } from '../engine/relations';
import { gestesDesEffets } from '../engine/gesteOffert';
import { testScene } from '../scenes/scene.testkit';
import { garanti } from '../lib/garanti';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import {
  ACTIVITE,
  REUSSI,
  MANQUE,
  ouvrir,
  heros,
  etape,
  jouer,
  surLeTour,
  incanter,
  sortDe,
  lanceurDe,
  refus,
  avecPresents,
  invoquees,
  mener,
  drainer,
} from './rituel.testkit';

describe('« Invocation de démon » (VDM 12 l.256-278)', () => {
  const JUMEAU = 'appel-d-essai', OCTOGRAMME = 'octogramme', DEMON = 'invocation-de-demon';
  // Le même Rituel sous un autre Groupe et une autre durée : aucun code ne le nomme.
  poserLeDataset('spells', (livre) => [...livre, { ...livre.find((s) => s.id === DEMON)!, id: JUMEAU, label: 'Appel d’essai', duration: { kind: 'clock', value: 2, unite: 'days' }, ritual: { ...livre.find((s) => s.id === DEMON)!.ritual!, creature: { de: 'creatures', groupe: { id: 'demons-de-khorne' } } } }] as never);
  const bete = (ownerId: string, i: number): Possession => ({ uid: `vie-${i}`, nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'destrier-cheval-de-guerre-lourd' } }) as Possession;
  const tracer = (b: Banc) => tenirLaZone(b.getState, b.setState as never, heros(b), OCTOGRAMME, b.getState().partyPos, b.getState().gameTime + 60);
  const pret = (o: { sort?: string; interlude?: boolean; vies?: number; trace?: boolean; connait?: boolean } = {}) => {
    const ouvert = ouvrir({ sorts: [o.sort ?? DEMON, ...(o.connait === false ? [] : [OCTOGRAMME])], domaines: ['demonologie'], objets: [], interlude: o.interlude ?? false });
    const { banc, id } = ouvert;
    heros(banc).skills.push({ id: 'savoir', spec: 'demonologie', characteristic: 'intelligence', advances: 30 }, { id: 'focalisation', spec: 'dhar', characteristic: 'force-mentale', advances: 35 });
    banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, 'force-mentale': 95, intelligence: 95, force: 40, endurance: 40 }, wounds: { ...c.wounds, max: 40, current: 40 } })), possessions: Array.from({ length: o.vies ?? 3 }, (_, i) => bete(id, i)) }) as never);
    if (o.trace !== false && !o.interlude) tracer(banc);
    return ouvert;
  };
  const promettre = (b: Banc) => { while (etape(b)?.kind === 'carnageDuRituel') jouer(b, etape(b)!.options![0]!.key); };
  const commencer = (b: Banc, creature: string) => { jouer(b, creature); promettre(b); if (etape(b)?.kind === 'rechercheDuRituel') jouer(b, 'commencer'); surLeTour(b); };
  const zones = (b: Banc) => (b.getState().scene!.zonesPosees ?? []).filter((z) => z.source?.id === OCTOGRAMME);

  it('sans Octogramme dans la scène, ou sans assez de bêtes, il se refuse ; entre deux aventures, connaître le Sort suffit', () => {
    expect([pret({ trace: false }), pret({ vies: 0 }), pret()].map((o) => refus(o.banc, DEMON))).toEqual(['rituelSansZone', 'rituelSansVies', undefined]);
    const enActivite = (connait: boolean) => { const { banc } = pret({ interlude: true, connait }); return refusDuRituel(banc.getState(), heros(banc), sortDe(banc, DEMON), undefined, ACTIVITE)?.motif; };
    expect([enActivite(true), enActivite(false)]).toEqual([undefined, 'rituelSansZone']);
  });

  it('les bêtes promises, choisies une à une jusqu’au NI, meurent au paiement ; les autres vivent', () => {
    const { banc, id } = pret({ vies: 9 });
    banc.actions.focaliserLeSort(id, DEMON);
    jouer(banc, 'sanguinaire-de-khorne');
    expect(banc.getState().possessions.some((p) => p.destroyed)).toBe(false);
    promettre(banc);
    expect(banc.getState().possessions.some((p) => p.destroyed)).toBe(false);
    jouer(banc, 'commencer');
    surLeTour(banc);
    const mortes = banc.getState().possessions.filter((p) => p.destroyed);
    const { victimes } = etape(banc)!.meta!.rituel!;
    expect([mortes.map((p) => p.uid), mortes.every((p) => 'corps' in p && p.corps?.dead), mortes.length < 9]).toEqual([victimes, true, true]);
  });

  it('les recherches aident la Focalisation et les épreuves du Round, trois DR au plus, l’Octogramme tenu le temps qu’elles durent', () => {
    const { banc, id } = pret({ vies: 9 });
    banc.actions.focaliserLeSort(id, DEMON);
    jouer(banc, 'sanguinaire-de-khorne');
    promettre(banc);
    const avant = banc.getState().gameTime;
    for (const dr of [2, 5]) { jouer(banc, 'rechercher'); jouerLeRound(banc, dr); }
    surLeTour(banc);
    expect([banc.getState().gameTime - avant, zones(banc).length]).toEqual([120, 1]);
    const { rituel } = etape(banc)!.meta!;
    expect(rituel).toMatchObject({ creature: 'sanguinaire-de-khorne', cn: 70, recherches: 3 });
    const lignes = jetNaturelDeFocalisation(banc.getState(), heros(banc), sortDe(banc, DEMON), banc.getState().catalogue, true, rituel).env.foule;
    expect(lignes).toEqual([expect.objectContaining({ label: 'Recherches du Rituel', dr: 3 })]);
    jouer(banc, 'focaliser');
    expect([etape(banc)?.kind, JSON.stringify(etape(banc))]).toEqual(['testDeclenche', expect.stringContaining('Recherches du Rituel')]);
  });

  it.each([[1, [39, 40]], [2, [40, 39]]])('l’épreuve du Round manquée ôte à jamais un point tiré au d2 (%i)', (de, attendu) => {
    const { banc, id } = pret({ vies: 9 });
    banc.actions.focaliserLeSort(id, DEMON);
    commencer(banc, 'sanguinaire-de-khorne');
    jouer(banc, 'focaliser');
    for (let n = 0; n < 9 && etape(banc)?.kind !== 'tourDuRituel'; n++) avanceEtapeCascade(banc.getState, (e) => (e.kind === 'focalisation' ? REUSSI : e.target != null ? MANQUE : de));
    expect([heros(banc).characteristics.force, heros(banc).characteristics.endurance]).toEqual(attendu);
  });

  it.each([[DEMON, 10], [JUMEAU, 2]])('%s : le démon paraît dans l’Octogramme, neutre, y reste %i jours avec lui, puis s’en va', (sort, jours) => {
    const { banc, id } = pret({ sort, vies: 9 });
    banc.actions.focaliserLeSort(id, sort);
    commencer(banc, 'sanguinaire-de-khorne');
    mener(banc);
    const debut = banc.getState().gameTime;
    incanter(banc, REUSSI, sort);
    draineCascade(banc.getState);
    const [demon] = invoquees(banc);
    expect([demon!.creatureId, campOf(demon!), demon!.summon!.expiresAtTime! - debut]).toEqual(['sanguinaire-de-khorne', 'neutre', jours * 1440]);
    const [zone] = zones(banc);
    expect(zone!.duration).toEqual({ scale: 'clock', until: demon!.summon!.expiresAtTime });
    const { pos } = banc.getState().scene!.entities.find((e) => e.id === demon!.id)!;
    expect(zone!.tiles.some((c) => c.x === pos.x && c.y === pos.y)).toBe(true);
    banc.actions.avancerLeTemps(jours * 1440);
    draineCascade(banc.getState);
    expect([invoquees(banc), zones(banc)]).toEqual([[], []]);
  });

  it.each([['faille-du-warp', 2], ['portail-magique', 2], ['jonction-saturee', 1]])('au lieu d’un phénomène « %s », il en vient %i (VDM 87 l.63, l.69)', (phenomene, nombre) => {
    const { banc, id } = pret({ vies: 9 });
    reglerLaPartie('magie-vdm-environnementale', true);
    banc.setState((s) => ({ scene: { ...s.scene!, magie: { phenomena: [{ id: phenomene }] } } }) as never);
    banc.actions.focaliserLeSort(id, DEMON);
    commencer(banc, 'sanguinaire-de-khorne');
    mener(banc);
    incanter(banc, REUSSI, DEMON);
    draineCascade(banc.getState);
    expect(invoquees(banc).map((c) => c.creatureId)).toEqual(Array(nombre).fill('sanguinaire-de-khorne'));
  });

  it('le pacte : un sacrifice choisi, il sert, et l’Octogramme s’efface ; le geste ne s’offre plus', () => {
    const { banc, id } = pret({ vies: 9 });
    banc.actions.focaliserLeSort(id, DEMON);
    commencer(banc, 'sanguinaire-de-khorne');
    mener(banc);
    incanter(banc, REUSSI, DEMON);
    draineCascade(banc.getState);
    const [demon] = invoquees(banc);
    const [pacte] = gestesDesEffets(heros(banc));
    banc.actions.jouerLeGesteOffert(id, pacte!.id, demon!.id);
    expect(etape(banc)?.options?.map((o) => o.key)).toEqual(['blessures', 'force', 'endurance', 'rien']);
    jouer(banc, 'force');
    draineCascade(banc.getState);
    expect([invoquees(banc).map(campOf), zones(banc), heros(banc).characteristics.force]).toEqual([['groupe'], [], 39]);
  });

  it.each([['sanguinaire-de-khorne', 'sanguinaire-de-khorne'], ['porte-peste-de-nurgle', 'porte-peste-de-nurgle'], ['furie-du-chaos', 'demons-mineurs-profil-generique']])('l’affront de %s : le Test opposé perdu, %s attaque ; gagné, personne ne vient', (appele, venu) => {
    const essai = (invocateur: number, creature: number) => {
      const { banc, id } = pret({ vies: 9 });
      banc.actions.focaliserLeSort(id, DEMON);
      commencer(banc, appele);
      imposerLesD100(invocateur, creature, invocateur, creature);
      jouer(banc, 'renoncer');
      drainer(banc, invocateur, creature);
      return [invoquees(banc).map((c) => [c.creatureId, campOf(c)]), [...banc.getState().pnjsHeberges, ...banc.getState().fichesDesPnj].filter((h) => h.fiche.id.startsWith('offensee')).length];
    };
    expect(essai(95, 1)).toEqual([[[venu, 'ennemis']], 0]);
    expect(essai(1, 95)).toEqual([[], 0]);
  });

  it('accompli en Activité, le démon paraît à la scène suivante, dans un Octogramme tracé pour lui', () => {
    const { banc, id } = pret({ vies: 9, interlude: true });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: DEMON });
    jouer(banc, 'sanguinaire-de-khorne');
    promettre(banc);
    surLeTour(banc);
    expect(etape(banc)?.meta?.rituel?.recherches).toBe(3);
    mener(banc);
    incanter(banc, REUSSI, DEMON);
    draineCascade(banc.getState);
    banc.setState({ interlude: null, screen: 'campaign' });
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect([invoquees(banc).map(campOf), zones(banc).length]).toEqual([['neutre'], 1]);
  });
});

describe('la faille du Warp ne double que les démons, et que d’un Sort (VDM 87 l.63)', () => {
  it.each([['sanguinaire-de-khorne', 'dechirer-l-aethyr', 2], ['loup', 'roi-de-la-nature', 1], ['sanguinaire-de-khorne', undefined, 1]])('%s, du Sort %s : %i', (creature, spellId, nombre) => {
    const { banc } = ouvrir({ interlude: false });
    reglerLaPartie('magie-vdm-environnementale', true);
    banc.setState((s) => ({ scene: { ...s.scene!, magie: { phenomena: [{ id: 'faille-du-warp' }] } } }) as never);
    applySummon(banc.getState, banc.setState as never, heros(banc), { op: 'summon', creature: { id: creature }, count: 1, camp: 'neutre' } as never, { ...(spellId ? { spellId } : {}), jusqua: banc.getState().gameTime + 60 } as never);
    draineCascade(banc.getState);
    expect(invoquees(banc).map((c) => c.creatureId)).toEqual(Array(nombre).fill(creature));
  });
});

describe('« Lier une bête monstrueuse » (VDM 12 l.348-364)', () => {
  const LIER = 'lier-une-bete-monstrueuse', GRIFFON = 'griffon-0';
  const pret = () => {
    const ouvert = lanceurDe(LIER);
    const { banc } = ouvert;
    avecPresents(banc, ['griffon', 2]);
    banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, 'force-mentale': 95, intelligence: 95 }, wounds: { ...c.wounds, max: 60, current: 60 } })) }) as never);
    poserLInventaire(heros(banc), [...heros(banc).items!, { ...garanti(itemFromTrappingById('pieces-de-creature', idsDeTest), 'pieces-de-creature', 'objet'), spec: 'griffon' }]);
    return ouvert;
  };
  const fiche = (b: Banc) => b.getState().battle?.combatants.find((c) => c.id === GRIFFON) ?? b.getState().fichesDesPnj.find((g) => g.fiche.id === GRIFFON)?.fiche;
  const enScene = (b: Banc) => b.getState().scene!.entities.some((e) => e.id === GRIFFON);
  const lier = (invocateur = 1, creature = 95) => {
    const ouvert = pret();
    const { banc, id } = ouvert;
    banc.actions.focaliserLeSort(id, LIER);
    mener(banc);
    imposerLesD100(creature, invocateur, creature, invocateur);
    incanter(banc, REUSSI, LIER);
    drainer(banc, invocateur, creature);
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    return ouvert;
  };

  it('gagnée, elle sert (Bonus de Force Mentale) jours, suit le groupe et combat avec lui ; au terme, elle s’en va', () => {
    const { banc, id } = lier();
    expect([campOf(fiche(banc)!), fiche(banc)!.summon?.byId, banc.getState().battle]).toEqual(['groupe', id, null]);
    banc.actions.entrerDansLaScene({ ...testScene(), id: 'ailleurs' });
    draineCascade(banc.getState);
    expect([enScene(banc), invoquees(banc).map((c) => [c.id, campOf(c)])]).toEqual([true, [[GRIFFON, 'groupe']]]);
    banc.actions.avancerLeTemps(8 * 1440);
    draineCascade(banc.getState);
    expect(enScene(banc)).toBe(true);
    banc.actions.avancerLeTemps(1440);
    draineCascade(banc.getState);
    expect([enScene(banc), invoquees(banc), banc.getState().battle]).toEqual([false, [], null]);
  });

  it('blessée à son service, elle attaque son maître au terme', () => {
    const { banc } = lier();
    const bete = hebergerLePnjGarde(banc.getState, banc.setState as never, banc.getState().scene!.id, fiche(banc)!);
    runCombatFlow({ get: banc.getState, set: banc.setState as never, target: bete, caster: heros(banc), label: 'Coup' as never }, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }] } });
    libererLesPnjsHeberges(banc.getState, banc.setState as never);
    expect(fiche(banc)!.activeEffects!.some((e) => e.effectId === 'blessee-au-service')).toBe(true);
    banc.actions.avancerLeTemps(9 * 1440);
    draineCascade(banc.getState);
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    expect([banc.getState().battle?.combatants.find((c) => c.id === GRIFFON)?.camp, campOf(fiche(banc)!)]).toEqual(['ennemis', 'ennemis']);
  });

  it.each([['le Test opposé perdu', () => lier(95, 1).banc], ['le Rituel manqué', () => { const { banc, id } = pret(); banc.actions.focaliserLeSort(id, LIER); jouer(banc, 'renoncer'); draineCascade(banc.getState); jouerLesAppelsEnAttente(banc.getState, banc.setState); return banc; }]])('%s, elle attaque le lanceur', (_quoi, jouerLe) => {
    const banc = jouerLe();
    expect([banc.getState().battle?.combatants.some((c) => c.id === GRIFFON), campOf(fiche(banc)!)]).toEqual([true, 'ennemis']);
  });

  it('l’épreuve du Round manquée exténue le lanceur', () => {
    const { banc, id } = pret();
    banc.actions.focaliserLeSort(id, LIER);
    jouer(banc, 'focaliser');
    jouer(banc, undefined, MANQUE);
    expect(stacks(heros(banc), COND.extenue)).toBe(1);
  });
});
