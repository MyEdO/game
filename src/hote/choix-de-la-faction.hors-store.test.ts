/**
 * LE CHOIX DE LA FACTION À LA NOUVELLE PARTIE (MyEdO/game#5215) : la zone `groupe.factions` sert chaque faction d'une
 * compagnie de départ de la carte qui déclare ses espèces, celle du groupe pressée ; refusée comme `groupe.coeur`, vide la
 * partie en cours.
 */
import { describe, expect, it } from 'vitest';
import { bibliothequeAvecLeChapitre, CHAPITRE, LE_CHAPITRE, LIGUE } from '../engine/factionsDeTest.testkit';
import { ouvrirLeBanc } from '../noyau/banc.testkit';
import { engage } from '../noyau/creation/engagement.testkit';
import type { Jeu } from '../noyau/index';
import { A, carte, D } from '../noyau/tourDeCampagne.testkit';
import { testScene } from '../scenes/scene.testkit';
import { t } from '../i18n';
import type { Bouton } from './elements';
import { factionARouvrir, zonesDeLaPartie } from './groupe';
import { ErreurDeGeste } from './partie';

/** La partie neuve sur une carte où le chapitre, qui déclare ses espèces, part de A, et la ligue, qui n'en déclare aucune, de D. */
function partieNeuve() {
  const c = carte();
  const places = c.places.map((p) => (p.id === A ? { ...p, compagnies: [{ faction: { id: CHAPITRE }, label: 'Chapitre', profil: 'x', presentation: { nomCourt: 'Chapitre', propos: 'Trois nains.', rang: 1 } }] } : p.id === D ? { ...p, compagnies: [{ faction: { id: LIGUE }, label: 'Ligue', profil: 'x' }] } : p));
  return ouvrirLeBanc({ etat: { worldMap: { ...c, places } } as Partial<Jeu>, catalogue: bibliothequeAvecLeChapitre() });
}
const factionsDe = (etat: Parameters<typeof zonesDeLaPartie>[0]) => zonesDeLaPartie(etat, null, [])['groupe.factions'];
const choix = (etat: Parameters<typeof zonesDeLaPartie>[0]) => factionsDe(etat).map((e) => e.elements.find((x): x is Bouton => x.type === 'bouton')!);

describe('le choix de la faction à la nouvelle partie', () => {
  it('sert les seules factions de départ qui déclarent leurs espèces : lieu, espèces, effectif, et le geste qui la choisit', () => {
    const [faction, ...autres] = factionsDe(partieNeuve().getState());
    expect(autres).toEqual([]);
    expect([faction!.id, faction!.nom]).toEqual([`faction/${CHAPITRE}`, LE_CHAPITRE.label]);
    const puces = Object.fromEntries(faction!.elements.flatMap((e) => (e.type === 'puce' ? [[e.id, e.valeur]] : [])));
    expect(puces).toEqual({ depart: carte().places.find((p) => p.id === A)!.label, especes: 'Nains', effectif: '3 membres au plus' });
    expect(faction!.elements.flatMap((e) => (e.type === 'ligne' ? [[e.id, e.texte]] : [])), 'sa présentation').toEqual([['court', 'Chapitre'], ['texte', 'Trois nains.']]);
    expect(faction!.elements.find((e) => e.type === 'bouton')).toMatchObject({ id: `choisir/${CHAPITRE}`, jeu: { faction: CHAPITRE }, presse: false, refus: null });
  });

  it('un membre au groupe ou un salon ouvert : le choix refusé, sa raison rendue à qui le demande', () => {
    const banc = partieNeuve();
    const etat = banc.getState();
    expect(factionARouvrir(etat, CHAPITRE)).toEqual({ graine: etat.suiteDesBrouillons.graine });
    const enSalon = { ...etat, net: { ...etat.net, mode: 'hote' as const } };
    expect([choix(enSalon)[0]!.refus, factionARouvrir(enSalon, CHAPITRE)]).toEqual([t('ecran.groupe.coeur.refus.salon'), { refus: t('ecran.groupe.coeur.refus.salon') }]);
    etat.recruterLeHeros(engage('r'));
    expect([choix(banc.getState())[0]!.refus, factionARouvrir(banc.getState(), CHAPITRE)]).toEqual([t('ecran.groupe.coeur.refus.groupe'), { refus: t('ecran.groupe.coeur.refus.groupe') }]);
  });

  it('la faction de la compagnie du groupe se presse et ne demande rien ; une faction que la zone n’offre pas : erreur de validation', () => {
    const etat = partieNeuve().getState();
    const sienne = { ...etat, compagnies: etat.compagnies.map((c) => (c.id === etat.compagnieDuGroupe ? { ...c, faction: CHAPITRE } : c)) };
    expect([choix(sienne)[0]!.presse, factionARouvrir(sienne, CHAPITRE)]).toEqual([true, null]);
    let erreur: unknown = null;
    try { factionARouvrir(etat, LIGUE); } catch (e) { erreur = e; }
    expect(erreur instanceof ErreurDeGeste && erreur.categorie).toBe('validation');
  });

  it('la partie en cours, la zone se vide', () => {
    expect(factionsDe({ ...partieNeuve().getState(), scene: testScene(), pendingCampaign: null })).toEqual([]);
  });
});
