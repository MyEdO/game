/**
 * Gardes de groupe (#3059 L7) : chaque verdict est UNE fonction du noyau, que le geste DIT quand il
 * refuse — composition du groupe, Rassemblement, table de taverne, récupération de nuit, réponse de
 * dialogue. Oracles littéraux.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { initialNet } from './etat';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { profilsStandardDe } from '../data/schemas/catalogue/porteurs';
import { pretire } from '../data/pregens';
import { PRETIRE_DE_TEST, poserLesPretires } from './creation/pretireDeTest.testkit';
import { ensureBourse, setBourseBrass } from '../engine/bourse';
import { seedBattleRng } from './battleRng';
import { refusDAjoutAuGroupe } from './compositionDuGroupe';
import { refusDeRassemblement } from './massBattleFlow';
import { refusDeJouer, type ReglageDePartie } from './tavernFlow';
import { refusDeRecuperation, needsRecoveryRoll, applyRecoveryDay } from '../engine/rest';
import { restCost } from './chambresDuRepos';
import { refusDeLaValidationNommee } from './validationDeFenetre';
import { appliquerLIntentionDUnSiege, refusDeLIntention } from './intentionsDeSiege';
import { boutonsDuVerbe } from '../hote/ecran.testkit';
import { toBrass } from '../engine/money';
import { fixtureText } from '../i18n/fixtureText';
import { hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { ouvrirDialogue, reponsesDuNoeud } from './dialogue';
import type { Dialogue } from './monde/scene';
import type { Combatant } from '../engine/types';
import { humanizeRefus } from './codex/refus';
import { toMoney } from '../engine/money';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { poserLesPretires(); banc = ouvrirLeBanc(); seedBattleRng(7); });
const get = () => banc.getState();
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const dernier = () => get().refus?.raison;

const heros = (n: number): Combatant[] =>
  groupeDeScenario(idsDeTest, ['soldat', 'tueur', 'sorcier', 'pretre', 'chasseur']).slice(0, n).map((h) => ensureBourse(h, idsDeTest));
/** L'engagement du prétiré de test, posé au registre par `poserLesPretires`. */
const engagement = { pretire: PRETIRE_DE_TEST.id };

describe('composition du groupe — `refusDAjoutAuGroupe`', () => {
  it('hôte coop au quota épuisé, groupe 1/4 : le verdict et le geste disent le quota', () => {
    const [a] = heros(1);
    banc.setState({ party: [a], net: { ...initialNet(), mode: 'hote', slots: [0, 1, 1, 1], ownership: { [a.id]: 0 } } });
    expect(refusDAjoutAuGroupe(get(), 0)).toEqual({ motif: 'seatSlotsSpent' });
    get().recruterLeHeros(engagement);
    expect(get().party.map((h) => h.id)).toEqual([a.id]);
    expect(dernier()).toEqual({ motif: 'seatSlotsSpent' });
  });

  it('groupe plein : le geste dit le groupe complet', () => {
    banc.setState({ party: heros(4) });
    get().recruterLeHeros(engagement);
    expect(get().party).toHaveLength(4);
    expect(dernier()).toEqual({ motif: 'partyFull', max: 4 });
  });

  it('pré-tiré inconnu : le geste le refuse et le dit', () => {
    const [a] = heros(1);
    banc.setState({ party: [a] });
    get().recruterLeHeros({ pretire: 'inconnu' });
    expect(get().party.map((h) => h.id)).toEqual([a.id]);
    expect(dernier()).toEqual({ motif: 'pretireInconnu', id: 'inconnu' });
  });

  it('héros déjà présent : le geste le nomme', () => {
    const a = pretire(idsDeTest, PRETIRE_DE_TEST.id);
    banc.setState({ party: [a] });
    get().recruterLeHeros(engagement);
    expect(dernier()).toEqual({ motif: 'partyDuplicate', qui: 'Prétiré de test' });
  });
});

describe('Rassemblement — `refusDeRassemblement` (ADE II 29 l.13 : « tous les Personnages »)', () => {
  it('un héros NON blessé peut se rassembler entre deux Rounds', () => {
    const [a] = heros(1);
    expect(a.wounds.current).toBe(a.wounds.max);
    const mb = { phase: 'round', awaitingNext: true, ralliedHeroes: [] } as never;
    expect(refusDeRassemblement({ massBattle: mb, party: [a] })).toBeNull();
  });

  it('tous l’ont tenté ce Round : le refus le dit', () => {
    const [a] = heros(1);
    const mb = { phase: 'round', awaitingNext: true, ralliedHeroes: [a.id] } as never;
    expect(refusDeRassemblement({ massBattle: mb, party: [a] })).toEqual({ motif: 'rallyNobody' });
  });
});

describe('table de taverne — `refusDeJouer` (NADJ 55 l.7)', () => {
  const alZahr = (extra: Partial<ReglageDePartie> = {}): ReglageDePartie => ({
    gameId: 'al-zahr', opponent: { nature: 'profil', id: profilsStandardDe(collectionDuCatalogue('species', catalogueDuProcessus()))[0] }, ...extra,
  });

  it('challenger à 11 sous de cuivre, mise de 11 sous : la partie s’ouvre, mise entière', () => {
    const [a] = heros(1);
    setBourseBrass(a, 11, idsDeTest);
    banc.setState({ party: [a] });
    const partie = alZahr({ stakeBrass: 11, tablePlayers: 3 });
    expect(refusDeJouer(get(), a.id, partie)).toBeNull();
    get().jouerALaTaverne(a.id, partie);
    expect((get().sequence!.chargeUtile as { stakeBrass: number }).stakeBrass).toBe(11);
  });

  it('table de 12 joueurs : acceptée, douze sièges', () => {
    const [a] = heros(1);
    setBourseBrass(a, 11, idsDeTest);
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, alZahr({ stakeBrass: 1, tablePlayers: 12 }));
    expect((get().sequence!.chargeUtile as { seats: unknown[] }).seats).toHaveLength(12);
  });

  it('sans mise : le verdict et le geste rendent le même refus', () => {
    const [a] = heros(1);
    banc.setState({ party: [a] });
    const partie = alZahr({ stakeBrass: 0 });
    const refus = { motif: 'potSansMise', qui: a.label };
    expect(refusDeJouer(get(), a.id, partie)).toEqual(refus);
    get().jouerALaTaverne(a.id, partie);
    expect(get().sequence).toBeNull();
    expect(dernier()).toEqual(refus);
  });
});

describe('récupération de nuit — `refusDeRecuperation` (LDB 18 l.336, LDB 16 l.74, l.105)', () => {
  const blesse = (): Combatant => {
    const [a] = heros(1);
    poserLesBlessures(a, { ...a.wounds, current: a.wounds.max - 5 });
    return a;
  };

  it('héros assoiffé : pas de récupération', () => {
    const a = blesse();
    a.thirst = { days: 1, tests: 0, failures: 0 } as never;
    expect(refusDeRecuperation(a)).toBe('prive');
    expect(needsRecoveryRoll(a)).toBe(false);
  });

  it('Hémorragique : à stabiliser', () => {
    const a = blesse();
    poserLEtat(a, 'hemorragique', 1, catalogueDuProcessus(), { auteur: null });
    expect(refusDeRecuperation(a)).toBe('instable');
  });

  it('Empoisonné : bloque le soin à 0 Blessure, pas au-dessus', () => {
    const a = blesse();
    poserLEtat(a, 'empoisonne', 1, catalogueDuProcessus(), { auteur: null });
    expect(refusDeRecuperation(a)).toBeNull();
    poserLesBlessures(a, { ...a.wounds, current: 0 });
    expect(refusDeRecuperation(a)).toBe('soinBloque');
  });

  it('Empoisonné à 0 Blessure : la nuit ne soigne aucune Blessure, mais l’Exténué se dissipe', () => {
    const a = blesse();
    poserLesBlessures(a, { ...a.wounds, current: 0 });
    poserLEtat(a, 'empoisonne', 1, catalogueDuProcessus(), { auteur: null });
    poserLEtat(a, 'extenue', 1, catalogueDuProcessus());
    applyRecoveryDay(a, { sl: 3, success: true }, []);
    expect(a.wounds.current).toBe(0);
    expect(hasCondition(a, 'extenue')).toBe(false);
  });
});

describe('nuit — la validation du repos (`refusDeLaValidationNommee`, LDB 66)', () => {
  const ouvrir = (places: Record<string, boolean>) => get().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places } as never);

  it('solo, nuit gratuite : « Dormir » ouvre la nuit d’un appel', () => {
    banc.setState({ party: heros(1) });
    ouvrir({ camp: true });
    expect(refusDeLaValidationNommee(get(), 'repos')).toBeNull();
    get().fenetreValider('repos');
    expect(get().pendingRest, 'la nuit s’est ouverte').toBeNull();
  });

  it('coop : l’appel de l’hôte le marque prêt ; l’invité, prêt, ne dort pas ; l’hôte, au quorum, dort', () => {
    const [a, b] = heros(2);
    banc.setState({ party: [a, b], net: { ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte', 1: 'Invité' }, ownership: { [a.id]: 0, [b.id]: 1 }, slots: [1, 1, 0, 0] } });
    ouvrir({ camp: true });
    get().fenetreValider('repos');
    expect(get().pendingRest?.readyBySeat, '« Dormir » avant le quorum marque l’hôte prêt').toEqual({ 0: true });
    expect(refusDeLaValidationNommee(get(), 'repos')).toEqual({ motif: 'jetFerme', fermeture: 'quorumAttendu' });
    expect(appliquerLIntentionDUnSiege(get, 1, 'fenetreValider', ['repos'])).toBe('appliquee');
    expect(get().pendingRest?.readyBySeat, 'le dernier prêt d’un invité ne dort pas pour l’hôte').toEqual({ 0: true, 1: true });
    get().fenetreValider('repos');
    expect(get().pendingRest, 'au quorum, l’hôte dort').toBeNull();
  });

  it('hôte seul non prêt : son appel le marque prêt et, seul siège requis, la nuit s’ouvre', () => {
    const [a] = heros(1);
    banc.setState({ party: [a], net: { ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte' }, ownership: { [a.id]: 0 } } });
    ouvrir({ camp: true });
    expect(refusDeLaValidationNommee(get(), 'repos')).toBeNull();
    get().fenetreValider('repos');
    expect(get().pendingRest, 'la nuit s’est ouverte').toBeNull();
  });

  it('bourse insuffisante pour la chambre : refusé, la raison dite', () => {
    const [a] = heros(1);
    setBourseBrass(a, 0, idsDeTest);
    banc.setState({ party: [a] });
    ouvrir({ auberge: true });
    get().fenetreChoisir('repos', 'couchage', 'chambre-1', a.id);
    expect(toBrass(restCost(get().pendingRest!, get().party)), 'témoin : la chambre a un prix').toBeGreaterThan(0);
    expect(refusDeLaValidationNommee(get(), 'repos')).toEqual({ motif: 'jetFerme', fermeture: 'noteNonCouverte' });
  });
});

describe('dialogue — le refus d’une réponse est un TEXTE, dit par le choix `dialogue.reponse`', () => {
  const dlg: Dialogue = { id: 'dlg-l7', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: 'Alors ?', choix: [{ id: 'payer', label: 'Payer', price: { montant: { brass: 12000 }, payeur: 'groupe' }, next: { id: 'n1' } }] }] } as Dialogue;

  it('bourse trop courte : l’écran et le geste disent le même texte', () => {
    const [a] = heros(1);
    setBourseBrass(a, 0, idsDeTest);
    banc.setState({ party: [a] });
    banc.setState({ screen: 'campaign', dialogue: ouvrirDialogue(get(), dlg) });
    expect(reponsesDuNoeud(get())[0].refus).toEqual({ motif: 'bourseInsuffisante', cout: toMoney({ gold: 50 }) });
    get().fenetreChoisir('dialogue', 'reponse', 'payer');
    expect(dernier()).toEqual({ motif: 'bourseInsuffisante', cout: toMoney({ gold: 50 }) });
  });

  it('siège qui ne décide pas pour le groupe : l’écran et le clic nomment le siège qui répond (#5298)', () => {
    const [a] = heros(1);
    banc.setState({ party: [a], net: { ...initialNet(), mode: 'hote', gmSeat: 1, seatNames: { 1: 'Greta' } } });
    banc.setState({ screen: 'campaign', dialogue: ouvrirDialogue(get(), dlg) });
    const clic = { type: 'fenetreChoisir', args: ['dialogue', 'reponse', 'payer'] };
    expect(boutonsDuVerbe(get(), 'fenetreChoisir').map((b) => b.refus)).toEqual([humanizeRefus(refusDeLIntention(get(), clic))]);
    expect(refusDeLIntention(get(), clic)).toEqual({ motif: 'decideParUnAutreSiege', siege: 'Greta' });
    get().fenetreChoisir('dialogue', 'reponse', 'payer');
    expect(dernier(), 'le corps dit le même refus que l’écran').toEqual(refusDeLIntention(get(), clic));
  });
});
