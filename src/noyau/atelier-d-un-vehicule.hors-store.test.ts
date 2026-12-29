/**
 * L'atelier d'une ville équipe un véhicule possédé : ce qu'il propose, à quel prix et en combien de jours, ce qu'il refuse, ce que la
 * pose change au véhicule, sur la route comme à la relecture. Joué par les gestes du noyau et lu sur la fiche. EW 20 ; SWC 05 l.81-83 ; #7491
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { Combatant } from '../engine/types';
import { totalDesBourses } from './bourseFlow';
import { withBourseMoney } from '../engine/bourse';
import { createHero } from '../engine/character';
import { MINUTES_PER_DAY } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { fromBrass, toBrass, toMoney } from '../engine/money';
import { possessionCapacity, type Possession } from '../engine/possession';
import { zonesDeLaFiche } from '../hote/fiche';
import { coqueDuVehicule, tractionDe } from './attelage';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { buildScene } from './mapSpec';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { dossierDuBien } from './possessionsEnVue';
import { jouerLeRound, testEtendu } from './testEtendu.testkit';
import { ameliorationsALAtelier, poseParLeGroupe } from './voyageEnMer/chantier';
import type { WorldMap } from './worldMap';

const TANK = 'tank-a-vapeur-au-triple-canon';
const [VILLE, HAMEAU] = ['ville', 'hameau'].map(lieuDeTest);
let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;

/** Le groupe, `couronnes` en bourse, et son véhicule posés au lieu `ou`. */
function poser({ vehicleId = TANK, ou = VILLE, couronnes = 900, plus = {} }: { vehicleId?: string; ou?: string; couronnes?: number; plus?: object } = {}): void {
  banc = ouvrirLeBanc();
  const nu = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'garde', label: 'Berta', motivation: 'explorer', seed: 20, id: 'berta' });
  g().fixerLeGroupe([withBourseMoney(nu, toMoney({ gold: couronnes }), idsDeTest)]);
  const place = (id: string) => buildScene({ id, label: id, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });
  const worldMap = {
    id: 'm', label: 'Carte',
    places: [{ id: VILLE, label: 'Nuln', taille: 4, richesse: 4, pos: { x: 0, y: 0 }, scene: { id: 'place-ville' } }, { id: HAMEAU, label: 'Bögenhof', taille: 1, richesse: 1, pos: { x: 90, y: 0 }, scene: { id: 'place-hameau' } }],
    routes: [{ id: 'r', a: { id: VILLE }, b: { id: HAMEAU }, km: 60, modes: ['pied'], perilDie: 0 }],
  } as unknown as WorldMap;
  g().chargerLeProjet({ scenes: [place('place-ville'), place('place-hameau')], entryId: ou === VILLE ? 'place-ville' : 'place-hameau', worldMap, projet: null });
  banc.setState({ possessions: [{ uid: 'engin', ownerId: 'berta', nature: 'vehicule', vehicleId, location: { kind: 'avec-son-proprietaire' }, items: [], cargo: [], ...plus } as Possession], refus: null, pendingCascade: null });
}
const lui = () => g().possessions.find((p) => p.uid === 'engin') as Possession & { nature: 'vehicule' };
const portees = () => (lui().upgrades ?? []).map(({ id }) => id);
const offres = () => dossierDuBien(g(), 'berta', 'engin')!.atelier;
/** Pose `id` par le bouton de la fiche ; le refus que le geste a dit. */
function installer(id: string) {
  banc.setState({ refus: null });
  g().installerLAmelioration(id as never, 1, undefined, 'engin' as never);
  draineCascade(banc.getState);
  return g().refus?.raison ?? null;
}
beforeEach(() => poser());

describe('la pose', () => {
  it('le prix quitte la bourse, les jours passent, la coque change au registre', () => {
    const offre = offres().find((x) => x.id === 'toit-ouvert')!;
    const [avant, debut] = [toBrass(totalDesBourses(g().party)), g().gameTime];
    expect(offre.refus).toBeNull();
    expect(installer('toit-ouvert')).toBeNull();
    expect(fromBrass(avant - toBrass(totalDesBourses(g().party)))).toEqual(offre.prix);
    expect([(g().gameTime - debut) / MINUTES_PER_DAY, portees()]).toEqual([Number(offre.jours), ['toit-ouvert']]);
    expect([coqueDuVehicule(lui(), cat())!.wounds.max, coqueDuVehicule(lui(), cat())!.characteristics.endurance]).toEqual([60, 60]);
  });
  it('le mortier attend le toit ouvert, que plus rien n’ôte ensuite ; une arme principale en remplace une autre', () => {
    expect(installer('mortier-de-tank')).toEqual({ motif: 'upgradeRequires', amelioration: { id: 'mortier-de-tank' }, autre: { id: 'toit-ouvert' } });
    expect([installer('toit-ouvert'), installer('mortier-de-tank'), portees()]).toEqual([null, null, ['toit-ouvert', 'mortier-de-tank']]);
    expect(installer('plate-forme-de-tank')).toEqual({ motif: 'upgradeSupports', amelioration: { id: 'plate-forme-de-tank' }, autre: { id: 'mortier-de-tank' } });
    expect([installer('proue-renforcee'), portees()]).toEqual([null, ['toit-ouvert', 'proue-renforcee']]);
    expect([installer('plate-forme-de-tank'), portees()]).toEqual([null, ['proue-renforcee', 'plate-forme-de-tank']]);
  });
  it('ce que la pose remplace d’une Amélioration de série la quitte, et celle-ci se propose de nouveau', () => {
    poser({ vehicleId: 'tank-implacable' });
    expect(offres().map((x) => x.id)).not.toContain('mortier-de-tank');
    expect(installer('canon-a-vapeur-de-tank')).toBeNull();
    expect(coqueDuVehicule(lui(), cat())!.postes!.map((p) => p.item.trappingId ?? p.item.label)).toEqual(['canon-a-vapeur']);
    expect(offres().map((x) => x.id)).toContain('mortier-de-tank');
  });
  it('des Blessures au-delà du nouveau maximum tombent, une pièce ôtée ne revient pas de son état', () => {
    poser({ plus: { wounds: { current: 75, max: 80 } } });
    installer('toit-ouvert');
    expect(lui().wounds).toBeUndefined();
    poser({ plus: { wounds: { current: 30, max: 80 } } });
    installer('toit-ouvert');
    expect(lui().wounds).toEqual({ current: 30, max: 60 });
  });
});

describe('la pose par le groupe', () => {
  const metier = { id: 'metier', spec: 'ingenieur', characteristic: 'dexterite' as const, advances: 20 };
  const parLeGroupe = (id = 'toit-ouvert') => {
    banc.setState({ refus: null });
    const { verbe, args } = offres().find((x) => x.id === id)!.parLeGroupe!.geste;
    (g()[verbe] as (...a: unknown[]) => void)(...args);
  };
  const ingenieur = (outils: string[] = [], sien = metier) => g().fixerLeGroupe(g().party.map((h): Combatant => {
    const items: Combatant['items'] = [...(h.items ?? []), ...outils.map((id) => itemFromTrappingById(id, idsDeTest)!)];
    return { ...h, skills: [...h.skills, sien], items };
  }));

  it('un jour par Test, et les pièces se paient quand le DR est atteint', () => {
    ingenieur();
    const { prix, dr, refus } = offres().find((x) => x.id === 'toit-ouvert')!.parLeGroupe!;
    expect([prix, dr, refus]).toEqual([toMoney({ gold: 15 }), 8, null]);
    const [avant, debut] = [toBrass(totalDesBourses(g().party)), g().gameTime];
    parLeGroupe();
    expect(testEtendu(g())).toMatchObject({ drCible: 8, minutesParRound: MINUTES_PER_DAY });
    jouerLeRound(banc, 5);
    expect([portees(), avant - toBrass(totalDesBourses(g().party))]).toEqual([[], 0]);
    jouerLeRound(banc, 4);
    draineCascade(banc.getState);
    expect([portees(), avant - toBrass(totalDesBourses(g().party)), (g().gameTime - debut) / MINUTES_PER_DAY]).toEqual([['toit-ouvert'], toBrass(prix), 2]);
  });
  it('sans le Métier, le geste est refusé', () => {
    parLeGroupe();
    expect([g().refus?.raison?.motif, testEtendu(g())]).toEqual(['nonTentable', null]);
  });
  it('loin d’une ville, un tank se modifie avec ses outils et ses pièces payées, jamais par l’artisan (EW 19 l.143)', () => {
    poser({ ou: HAMEAU });
    ingenieur();
    parLeGroupe();
    expect([g().refus?.raison?.motif, testEtendu(g())]).toEqual(['sansOutils', null]);
    poser({ ou: HAMEAU });
    ingenieur(['outils-professionnels-ingenieur']);
    const offre = offres().find((x) => x.id === 'toit-ouvert')!;
    expect(offre.refus?.motif).toBe('sansAtelierDAppareil');
    expect(offre.parLeGroupe!.refus).toBeNull();
    const avant = toBrass(totalDesBourses(g().party));
    parLeGroupe();
    jouerLeRound(banc, 9);
    draineCascade(banc.getState);
    expect([portees(), avant - toBrass(totalDesBourses(g().party))]).toEqual([['toit-ouvert'], toBrass(offre.parLeGroupe!.prix)]);
  });
  it('les faux de roues d’un char ne se posent qu’à la ville', () => {
    poser({ ou: HAMEAU, vehicleId: 'char-moyen' });
    ingenieur(['outils-professionnels-forgeron'], { ...metier, spec: 'forgeron' });
    parLeGroupe('faux-de-roues');
    expect([g().refus?.raison?.motif, testEtendu(g())]).toEqual(['sansAtelierDAppareil', null]);
  });
});

describe('la porte', () => {
  it('hors d’une ville, l’offre et le geste disent pourquoi', () => {
    poser({ ou: HAMEAU });
    expect([offres()[0].refus?.motif, installer('toit-ouvert')?.motif, portees()]).toEqual(['sansAtelierDAppareil', 'sansAtelierDAppareil', []]);
  });
  it('en combat rien ne se pose ; au tour de campagne, l’artisan comme le groupe y passent leurs jours', () => {
    const refus = (etat: object) => {
      banc.setState(etat as never);
      return [ameliorationsALAtelier(g(), lui(), cat()).find((d) => d.traitId === 'toit-ouvert')!.refus?.motif, poseParLeGroupe(g(), lui(), 'toit-ouvert', cat())!.refus?.motif];
    };
    expect(refus({ battle: { combatants: [] } })).toEqual(['tempsEnRounds', 'tempsEnRounds']);
    expect(refus({ battle: null, tourDeCampagne: { trajets: {} } })).toEqual([undefined, 'nonTentable']);
  });
  it('sans l’argent, rien ne se pose', () => {
    poser({ couronnes: 1 });
    expect([installer('toit-ouvert')?.motif === undefined, portees()]).toEqual([false, []]);
  });
  it('un char reçoit les faux de roues, et rien de ce qui est d’un tank ; un tank, ni faux de roues ni bélier de navire', () => {
    poser({ vehicleId: 'char-moyen' });
    expect(offres().map((x) => x.id)).toEqual(['faux-de-roues']);
    expect([installer('faux-de-roues'), portees()]).toEqual([null, ['faux-de-roues']]);
    poser();
    expect(offres().map((x) => x.id)).toEqual(expect.not.arrayContaining(['faux-de-roues', 'belier', 'ancre']));
    expect(installer('ancre')).toEqual({ motif: 'upgradeNoPrice', amelioration: { id: 'ancre' } });
  });
  it('la fiche du bien porte chaque offre, son prix, ses jours et son bouton', () => {
    const ecran = JSON.stringify(zonesDeLaFiche(g(), { porteur: 'berta', objet: 'bien/engin/ameliorations' } as never));
    expect(ecran).toContain('Poser Toit ouvert');
    expect(ecran).toContain('Jours de travaux');
  });
});

describe('après la pose', () => {
  it('la chaudière d’appoint divise par deux la marche sur la route', () => {
    const marche = () => tractionDe(g(), lui(), cat()).marche;
    const nue = marche();
    installer('chaudiere-d-appoint');
    expect([nue > 0, marche()]).toEqual([true, nue / 2]);
  });
  it('la sauvegarde rend le véhicule équipé, et son chargement', () => {
    installer('toit-ouvert');
    const texte = sauverLeBanc(banc), capacite = possessionCapacity(lui(), cat());
    poser();
    chargerSurLeBanc(banc, texte);
    expect([portees(), possessionCapacity(lui(), cat())]).toEqual([['toit-ouvert'], capacite]);
  });
});
