/**
 * LE CALENDRIER D'UN TEST OPPOSÉ À JET FIGÉ EN COOP (#990, #3059 J6), sur transport en mémoire (`FakeTransport`) :
 * l'hôte du siège 0 tient le rôle MJ et jette pour l'ennemi ; l'invité du siège 1 répond avec son héros, chez l'hôte
 * (`appliquerLIntentionDUnSiege`). Avant la réponse, le jet figé de l'ennemi est révélé à l'hôte, qui l'a jeté, et
 * masqué chez l'invité (`jetFigeRevele`), dans la fenêtre comme dans ses jets en vue (`jetsEnVue`) ; après, les deux côtés
 * voient la même ligne. En Défense, puis au Contre-sort : le jet du lanceur caché au candidat jusqu'au « Valider » de
 * l'hôte d'incantation (`JET_FIGE.incantation`), puis révélé par la bande opposée à sa réponse (`JET_FIGE.cascade`).
 * Fiche `user-doctrine-declaration-avant-jets`.
 */
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect, onTestFinished, vi } from 'vitest';
import { FakeTransport } from './transport.testkit';
import { HostSession, GuestSession } from './session';
import { ouvrirLeBanc, type Banc } from '../../noyau/banc.testkit';
import { appliquerLIntentionDUnSiege } from '../../noyau/intentionsDeSiege';
import { contreSortAttendu } from '../../noyau/combat/contreSort';
import { openAttackCascade } from '../../noyau/combat/attaque';
import { JET_FIGE, jetFigeRevele } from '../../noyau/netOwnership';
import { jetsEnVue } from '../../noyau/jetsEnVue';
import type { FlowKey } from '../../noyau/flowVerbs';
import { seedBattleRng } from '../../noyau/battleRng';
import { armerLeCarreau, lancerLeCarreau, netDuTest as NET, repondantDuContreSort } from '../../noyau/contre-sort.testkit';
import { imposerLesD100 } from '../../noyau/battleRng.testkit';
import { fermetureDuReglage } from '../../noyau/rollFlowSpecs';
import { PROJECTION_SANS_BORNE } from '../formesDeLaProjection';
import { projeter } from '../projection';
import { fenetreADessiner } from '../gestes';
import { zonesDeLEcran } from '../ecran/ensemble';
import { rendreLaVue } from '../../../hotes/texte/vue';
import { t } from '../../i18n';
import { testScene } from '../../scenes/scene.testkit';
import { herosDeScenario } from '../../scenes/test-scenarios/_heros';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { appliquerLInstantane, instantaneDeLaCoop } from '../../noyau/coop';
import { type Jeu } from '../../noyau/etat';
import { type BattleState } from '../../noyau/etatDeBataille';
import type { Combatant, Weapon } from '../../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';

import { MINUTES_PER_DAY } from '../../engine/clock';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { planEnMer } from '../../noyau/aubeDeVoyage.testkit';
import { moralDeTest } from '../../engine/moralDeTest.testkit';
import { defenseEnCours } from '../../noyau/combat/oppositionDuCoup';
import { idDeLaDefense } from '../../noyau/defenseReactive.testkit';
import { attaqueEnCours } from '../../noyau/combat/attaqueEnCours';
import { lancerLAttaque } from '../../noyau/attaque.testkit';
import { idDeLIncantation, jeterLIncantation } from '../../noyau/incantation.testkit';
import { incantationEnCours } from '../../noyau/etapeDIncantation';
import { fixtureText } from '../../i18n/fixtureText';
import { etatInitialDuJeu } from '../../noyau/etatInitial';

const sorcierDeTest = () => herosDeScenario(idsDeTest, 'sorcier');

function table(banc: Banc, invite: string) {
  const host = new HostSession({
    build: 'test',
    applyIntent: (action, args, seat) => { appliquerLIntentionDUnSiege(banc.getState, seat, action, args); },
    getSnapshot: () => instantaneDeLaCoop(banc.getState()),
  });
  const invites = [1, 2, 3].map((siege) => {
    let recu: Record<string, unknown> | null = null;
    const [a, b] = FakeTransport.pair();
    const guest = new GuestSession({ build: 'test', label: 'Antoine', applySnapshot: (snapshot) => { recu = snapshot; } });
    host.addGuest(a, siege);
    guest.connect(b);
    const etat = (): Jeu => {
      host.broadcastSnapshot();
      expect(recu).not.toBeNull();
      return { ...banc.getState(), ...appliquerLInstantane(recu!, { ...etatInitialDuJeu(), net: NET('invite', siege, invite) }).etat };
    };
    return { guest, etat };
  });
  return { guest: invites[0].guest, chezLInvite: invites[0].etat, invites };
}

/** Les deux sorties de présentation produites ensemble par l'hôte, après sérialisation. */
function presentation(etat: Jeu) {
  const projection = projeter(etat, 0, etat.journal.length, PROJECTION_SANS_BORNE);
  const zones = zonesDeLEcran(etat, projection, fenetreADessiner(etat), null, null, []);
  const json = JSON.stringify({ projection, zones });
  return { ...JSON.parse(json) as { projection: typeof projection; zones: typeof zones }, json };
}

const chars = { 'capacite-de-combat': 45, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 40, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 };
const rapiere: Weapon = { name: 'Rapière', label: 'Rapière', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'ra', qualities: [{ id: 'rapide' }] } as unknown as Weapon;
const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, camp, characteristics: { ...chars }, conditions: [], engagedWith: [], skills: [], talents: [], items: [],
     weapons: [rapiere], advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(18),
     armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4 }) as unknown as Combatant);

/** Ce que la Défense montre de l'attaque figée : son verdict de révélation, et la ligne de l'attaquant. */
function attaqueVue(s: Jeu): { revele: boolean; ligne: unknown } {
  const pd = defenseEnCours(s)!;
  return { revele: jetFigeRevele(s, JET_FIGE.defense(pd)), ligne: pd.result ? pd.result.attackerDetail : pd.atk };
}

/** La ligne de `qui` dans les jets en vue du flux `flux`. */
const ligneEnVue = (s: Jeu, flux: FlowKey, qui: string) => jetsEnVue(s).find((v) => v.flux === flux)?.lignes.find((l) => l.qui === qui);

/** L'invité de `guest` déclare « Contrer seul » à l'étape de déclaration qui tient le curseur. */
function declarerSeul(get: () => Jeu, guest: GuestSession): void {
  const seq = get().pendingCascade!;
  const etape = seq.participants[seq.cursor];
  expect(etape.kind, 'chemin : une déclaration de Contre-sort tient le curseur').toBe('declaration-de-contre-sort');
  guest.sendIntent('jetRegler', ['cascade', 'choix', 'solo', etape.id]);
  guest.sendIntent('jetValider', ['cascade']);
}

/** La rangée de `id` dans la bande du Contre-sort. */
const rangeeDuContreSort = (get: () => Jeu, id: string) =>
  get().pendingCascade!.participants.find((st) => st.kind === 'contre-sort')!.participants!.find((p) => p.id === id)!;

describe('Test opposé à jet figé en coop : masqué chez l’invité avant sa réponse, la même ligne ensuite', () => {
  it.each(['mêlée', 'tir en mer'] as const)('Défense du héros de l’invité contre l’ennemi que l’hôte jette au siège MJ (%s)', (attaque) => {
    const banc = ouvrirLeBanc({ etat: { net: NET('hote', 0, 'h') } });
    seedBattleRng(7);
    const enMer = attaque === 'tir en mer';
    const arc: Weapon = { label: 'Arc', uid: 'arc', type: 'distance', damage: { plusBF: false, flat: 3 }, range: 150, qualities: [] };
    const arme = enMer ? arc : rapiere;
    const ennemi = mk('e', 'ennemis', { x: enMer ? 6 : 1, y: 0 });
    ennemi.weapons = [arme];
    const combatants = [ennemi, mk('h', 'groupe', { x: 0, y: 0 })];
    const order = combatants.map((c) => c.id);
    banc.setState({
      battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
        movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
      mode: 'battle', scene: { ...testScene(), metresPerTile: 2 }, party: combatants.filter((c) => c.camp === 'groupe'),
    });
    if (enMer) {
      banc.setState({ gameTime: 8 * 60, vessel: {
        uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(),
        meteosImposees: [{ label: 'Brouillard', jusqua: MINUTES_PER_DAY, meteo: { visibilite: { id: 'brouillard' } } }],
      } });
      const plan = planEnMer(banc.getState, 'route', lieuDeTest('a'), lieuDeTest('b'), { id: 'mer', km: 100, seaHeading: 'est' })!;
      banc.setState({ travelPlan: { ...plan, interrupted: true } });
    }
    const { guest, chezLInvite } = table(banc, 'h');
    openAttackCascade(banc.getState, banc.setState, { attackerId: 'e', targetId: 'h', location: null, result: null, weaponUid: arme.uid }, fixtureText('Attaque'), 'action/attaquer');
    lancerLAttaque(banc.getState());
    const attaqueJouee = attaqueEnCours(banc.getState())!.result!.attackerDetail!;
    banc.getState().jetValider('cascade');
    const pd = defenseEnCours(banc.getState());
    expect(pd?.result, 'chemin : la Défense du héros de l’invité s’ouvre, sans réponse').toBeNull();
    const modsDR = enMer ? [expect.objectContaining({ label: 'Brouillard', dr: -2 })] : undefined;
    expect(attaqueJouee.modsDR).toEqual(modsDR);
    expect(attaqueVue(banc.getState()).revele, 'l’hôte a jeté l’attaque : il la voit').toBe(true);
    expect(attaqueVue(chezLInvite()).revele, 'l’invité n’a pas répondu : l’attaque lui est masquée').toBe(false);
    const jetDeLAttaque = { d100: attaqueJouee.roll, dr: attaqueJouee.sl, reussi: attaqueJouee.success };
    expect(ligneEnVue(banc.getState(), 'cascade', 'e'), 'jets en vue de l’hôte : l’attaque tombée')
      .toMatchObject({ jet: jetDeLAttaque, ...(modsDR ? { modsDR } : {}) });
    expect(ligneEnVue(chezLInvite(), 'cascade', 'e'), 'jets en vue de l’invité : l’attaque à lancer, sans d100 ni DR ni verdict')
      .toMatchObject({ genre: 'test', qui: 'e', etat: 'masque', cible: null, jet: null });
    expect(jetsEnVue(chezLInvite()).find((v) => v.flux === 'cascade')?.oppose, 'aucune gagnante ni DR net chez l’invité').toBeNull();
    guest.sendIntent('jetLancer', ['cascade', idDeLaDefense(banc.getState())]);
    expect(defenseEnCours(banc.getState())?.result, 'la réponse de l’invité est posée chez l’hôte').toBeTruthy();
    expect(attaqueVue(chezLInvite())).toEqual({ ...attaqueVue(banc.getState()), revele: true });
    expect(ligneEnVue(chezLInvite(), 'cascade', 'e'), 'après la réponse : l’attaque tombée chez l’invité')
      .toMatchObject({ jet: jetDeLAttaque, ...(modsDR ? { modsDR } : {}) });
    expect(jetsEnVue(chezLInvite()), 'après la réponse : les mêmes jets en vue des deux côtés').toEqual(jetsEnVue(banc.getState()));
  });

  it('Contre-sort : le jet figé caché au candidat jusqu’au « Valider » de l’hôte, puis la bande opposée le révèle à sa réponse', () => {
    onTestFinished(() => { vi.restoreAllMocks(); });
    const banc = ouvrirLeBanc();
    const get = banc.getState;
    armerLeCarreau(banc, testScene(), sorcierDeTest);
    const { guest, invites } = table(banc, repondantDuContreSort);
    expect(incantationEnCours(get())?.result).toBeNull();

    const vues = () => [get(), ...invites.map((invite) => invite.etat())].map(presentation);
    const lanceur = (p: ReturnType<typeof presentation>) => p.projection.jets.find((j) => j.flux === 'cascade')!.lignes[0];
    const elementDuDe = (p: ReturnType<typeof presentation>) => p.zones['fenetre.corps'].find((e) => e.id === 'jet');
    const avant = vues();
    for (const p of avant) {
      const ligne = lanceur(p);
      expect(ligne).toMatchObject({ etat: 'aJouer', cible: 75, reference: { genre: 'competence', id: 'langue', spec: 'magick' }, sort: { genre: 'sort', id: 'carreau' }, composition: { base: 65 }, mods: [expect.objectContaining({ value: 10 })], jet: null });
      expect(elementDuDe(p)).toMatchObject({ cible: '≤ 75', resultat: null, dr: null, modificateurs: [expect.objectContaining({ valeur: '+10' })] });
    }

    lancerLeCarreau(banc, 95);
    expect(contreSortAttendu(get(), incantationEnCours(get())!).map((c) => c.id), 'chemin : le sorcier de l’invité doit déclarer').toEqual([repondantDuContreSort]);
    const test = incantationEnCours(get())!.result!;
    expect(test).toMatchObject({ roll: 30, target: 75 });
    const [hote, ...avantDeclaration] = vues();
    expect(elementDuDe(hote)).toMatchObject({ resultat: '30', cible: '≤ 75', dr: 'DR +4' });
    expect(lanceur(hote)).toMatchObject({ etat: 'revele', jet: { d100: 30, dr: 4 } });
    for (const p of avantDeclaration) {
      expect(elementDuDe(p)).toMatchObject({ resultat: t('ecran.jet.cache'), cible: null, dr: null, verdict: null, detail: null, modificateurs: [] });
      expect(p.json).not.toMatch(/"≤ 75"|"d100":30|"resultat":"30"|"DR \+4"|"1 pas sur 1"/);
      expect(p.zones['fenetre.corps'].map((e) => e.id)).not.toContain('surincantation');
      expect(lanceur(p)).toMatchObject({ etat: 'masque', cible: null, jet: null });
      expect(lanceur(p)).not.toHaveProperty('composition');
      expect(lanceur(p)).not.toHaveProperty('mods');
      expect(p.projection.fenetre!.gestes.filter((g) => g.flux === 'cascade'), 'du jet masqué, seule la validation, qui cède la main').toEqual([{ verbe: 'jetValider', flux: 'cascade' }]);
      expect(Object.keys(p.projection.fenetre!.fermes).every((id) => !/^jet.*@cascade/.test(id))).toBe(true);
      const ligneTexte = rendreLaVue(p.projection).find((l) => l.startsWith('jet cascade :'));
      expect(ligneTexte).toContain(t('ecran.jet.cache'));
      expect(ligneTexte).not.toContain('30/75');
    }

    get().jetValider('cascade');
    declarerSeul(get, guest);
    const bande = (p: ReturnType<typeof presentation>) => p.projection.jets.find((j) => j.flux === 'cascadeEnBande')!;
    const [hoteBande, ...avantReponse] = vues();
    expect(bande(hoteBande).lignes[0]).toMatchObject({ etat: 'revele', jet: { d100: 30, dr: 4 } });
    for (const p of avantReponse) {
      expect(bande(p).lignes.map((l) => l.etat), 'la bande opposée : le jet figé masqué, la rangée à jouer').toEqual(['masque', 'aJouer']);
      expect(bande(p).oppose, 'aucune opposition avant la réponse').toBeNull();
      expect(p.json).not.toMatch(/"d100":30|"DR \+4"/);
    }

    guest.sendIntent('jetLancer', ['cascadeEnBande', repondantDuContreSort]);
    expect(rangeeDuContreSort(get, repondantDuContreSort).result, 'la réponse de l’invité est posée chez l’hôte').toBeTruthy();
    for (const p of vues()) {
      expect(bande(p).lignes[0]).toMatchObject({ etat: 'revele', jet: { d100: 30, dr: 4, verdict: 'reussite' } });
    }
    get().jetValider('cascade');
    expect(incantationEnCours(get())?.result).toBeTruthy();
    for (const p of vues()) {
      expect(p.projection.jets.some((j) => j.flux === 'cascadeEnBande')).toBe(false);
      expect(lanceur(p)).toMatchObject({ etat: 'revele', cible: 75, jet: { d100: 30, dr: 4, verdict: 'reussite' } });
      expect(elementDuDe(p)).toMatchObject({ resultat: '30', cible: '≤ 75', dr: 'DR +4' });
    }
  });

  it('Contre-sort : l’Incantation Critique reste cachée au candidat avant et après son choix, son effet figé après la cession', () => {
    onTestFinished(() => { vi.restoreAllMocks(); });
    const banc = ouvrirLeBanc();
    const get = banc.getState;
    armerLeCarreau(banc, testScene(), sorcierDeTest);
    const { guest, chezLInvite } = table(banc, repondantDuContreSort);
    imposerLesD100(33, 95);
    jeterLIncantation(get());
    expect(incantationEnCours(get())!.result, 'chemin : un double réussi, Incantation Critique (LDB 46 l.26)').toMatchObject({ roll: 33, cast: true, isCritical: true });
    const gestesDuJet = (p: ReturnType<typeof presentation>) => p.projection.fenetre!.gestes.filter((g) => g.flux === 'cascade');
    const fuites = [/"d100":33/, /"resultat":"33"/, /"DR \+4"/, /isCritical/, /lanceCritique/, new RegExp(t('refus.jetFerme.choixCritiqueDu'))];
    const masqueChezLInvite = (moment: string) => {
      expect(contreSortAttendu(get(), incantationEnCours(get())!).map((c) => c.id), `${moment} : le candidat doit déclarer`).toEqual([repondantDuContreSort]);
      const p = presentation(chezLInvite());
      expect(p.projection.jets.find((j) => j.flux === 'cascade')!.lignes[0], moment).toMatchObject({ etat: 'masque', jet: null });
      for (const fuite of fuites) expect(p.json, `${moment} : ${fuite}`).not.toMatch(fuite);
      return p;
    };
    expect(fermetureDuReglage(get, 'cascade', 'effetCritique', idDeLIncantation(get())), 'l’hôte qui jette le lanceur choisit son effet').toBeNull();
    expect(Object.values(presentation(get()).projection.fenetre!.fermes), 'chemin : chez l’hôte, « Valider » attend le choix').toContainEqual({ motif: 'jetFerme', fermeture: 'choixCritiqueDu' });
    expect(gestesDuJet(masqueChezLInvite('Critique sans choix')), 'la validation fermée ne se montre pas').toEqual([]);

    get().jetRegler('cascade', 'effetCritique', 'puissance', idDeLIncantation(get()));
    expect(incantationEnCours(get())!.critChoice).toBe('puissance');
    expect(gestesDuJet(masqueChezLInvite('Critique choisi')), 'la validation ouverte cède la main').toEqual([{ verbe: 'jetValider', flux: 'cascade' }]);

    get().jetValider('cascade');
    declarerSeul(get, guest);
    guest.sendIntent('jetLancer', ['cascadeEnBande', repondantDuContreSort]);
    get().jetValider('cascade');
    const seq = get().pendingCascade!;
    expect(seq.participants[seq.cursor].kind, 'l’hôte qui reprend l’incantation tient le curseur').toBe('incantation');
    expect(fermetureDuReglage(get, 'cascade', 'effetCritique', idDeLIncantation(get())), 'jet figé (`RollFlowSpec.jetFige`) : le Critique est tranché avant la cession (`choixCritiqueDu`)').toBe('jetFige');
    get().jetRegler('cascade', 'effetCritique', 'critique', idDeLIncantation(get()));
    expect(incantationEnCours(get())!.critChoice, 'l’effet reste celui d’avant le Contre-sort').toBe('puissance');
  });

  it('Contre-sort : deux répondants reçoivent le jet figé de la bande après leur réponse respective', () => {
    onTestFinished(() => { vi.restoreAllMocks(); });
    const banc = ouvrirLeBanc();
    const get = banc.getState;
    const [premier, second] = armerLeCarreau(banc, testScene(), sorcierDeTest, 2);
    const { invites } = table(banc, premier);
    lancerLeCarreau(banc, 95, 98);
    const lire = () => invites.map(({ etat }) => presentation(etat()).projection.jets);
    expect(lire().map((jets) => jets.find((j) => j.flux === 'cascade')!.lignes[0].etat)).toEqual(['masque', 'masque', 'masque']);

    get().jetValider('cascade');
    declarerSeul(get, invites[0].guest);
    declarerSeul(get, invites[1].guest);
    /** Par siège, l'état du jet figé face à chaque rangée de la bande. */
    const etats = () => lire().map((jets) => jets.filter((j) => j.flux === 'cascadeEnBande').map((j) => j.lignes[0].etat));
    expect(etats()).toEqual([['masque', 'masque'], ['masque', 'masque'], ['masque', 'masque']]);

    invites[0].guest.sendIntent('jetLancer', ['cascadeEnBande', premier]);
    expect([rangeeDuContreSort(get, premier).result, rangeeDuContreSort(get, second).result ?? null]).toEqual([expect.anything(), null]);
    expect(etats()).toEqual([['revele', 'revele'], ['masque', 'masque'], ['revele', 'revele']]);

    invites[1].guest.sendIntent('jetLancer', ['cascadeEnBande', second]);
    expect(rangeeDuContreSort(get, second).result).toBeTruthy();
    expect(etats()).toEqual([['revele', 'revele'], ['revele', 'revele'], ['revele', 'revele']]);
  });
});
