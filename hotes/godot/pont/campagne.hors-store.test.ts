/**
 * JOUER UNE CAMPAGNE PAR LE PONT (#3009) : une partie ouverte au groupe (`ouvrir`), son groupe composé par les boutons
 * des zones `groupe.pretires` et `groupe.heros`, ses places dites au titre (`groupe.titre`), une campagne remise par le jeu lancée par le bouton de `groupe.campagnes`
 * (`lancer`), la partie quittée (`quitter`), puis une autre ouverte sous le même pont ; `campagnes` rend les ids des
 * campagnes remises ; un candidat d'une autre compagnie porte son portrait, et la vue son corps (MyEdO/game#5236) ; chaque
 * campagne porte son affiche, l'ouverture de son paquet (MyEdO/game#7160).
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { boursesDuGroupe, drainer, erreurDe, fenetresVidees, suiteDe, table } from './pont.testkit';
import { t } from '../../../src/i18n';
import { campagneDuPaquet, etatInitialDuJeu, paquetDuJeu, pretiresOfferts } from '../../../src/noyau/index';
import { campagneDeTest, contenu } from '../../../src/scenes/fixtures/contenuDuCommun';
import paquetDeTest from '../../../src/scenes/fixtures/paquet-de-test.json';
import { ligne } from '../../../src/hote/elements';
import { engage } from '../../../src/noyau/creation/engagement.testkit';
import { PRETIRE_DE_TEST, poserLesPretires } from '../../../src/noyau/creation/pretireDeTest.testkit';
import { idDuPretire } from '../../../src/lib/idDeHerosDuRoster';
import type { Bouton, Element, Entite, Jauge, Jet } from '../../../src/hote/elements';
import type { Pont } from './pont';
import type { VueDuPont } from './vue';

let ouvert: Pont | null = null;
afterEach(() => { ouvert?.appeler('quitter'); ouvert = null; });

/** Deux pré-tirés de fixture, posés au registre avant que la table ne compose sa partie. */
const SECOND_PRETIRE = { ...PRETIRE_DE_TEST, id: 'second-pretire-de-test', label: 'Second prétiré de test' };
const poserDeuxPretires = () => poserLesPretires([PRETIRE_DE_TEST, SECOND_PRETIRE]);

/** Le bouton d'id `prefixe/…` de l'entité `id` de `entites`. */
function bouton(entites: Entite[], id: string, prefixe: string): Bouton {
  const b = entites.find((e) => e.id === id)?.elements.find((e): e is Bouton => e.type === 'bouton' && e.id.startsWith(`${prefixe}/`));
  if (!b) throw new Error(`aucun bouton ${prefixe} sur ${id} (${entites.map((e) => e.id).join(', ')})`);
  return b;
}
const recruter = (vue: VueDuPont, pretire: string): Bouton => bouton(vue.zones['groupe.pretires'], `pretire/${pretire}`, 'recruter');
/** Les places tenues sur la taille du groupe, que dit la jauge du titre de la composition. */
const places = (vue: VueDuPont): [number, number] => {
  const j = vue.zones['groupe.titre'][0]?.elements.find((e): e is Jauge => e.type === 'jauge' && e.id === 'places');
  if (!j) throw new Error(`aucune jauge des places au titre (${JSON.stringify(vue.zones['groupe.titre'])})`);
  return [j.courant, j.max];
};
const lancer = (vue: VueDuPont, campagne: string): Bouton => bouton(vue.zones['groupe.campagnes'], `campagne/${campagne}`, 'lancer');

describe('jouer une campagne par le pont', () => {
  it('une partie ouverte au groupe offre chaque pré-tiré et chaque campagne remise, le lancement refusé groupe vide', () => {
    const { pont, appel } = table();
    ouvert = pont;
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    expect(s.vue.projection.exploration, 'aucune scène avant le lancement').toBeNull();
    expect(s.vue.plateau).toBeNull();
    expect(s.vue.zones['groupe.heros']).toEqual([]);
    expect(s.vue.zones['groupe.titre'].map((e) => [e.id, e.nom]), 'la compagnie du groupe se compose').toEqual([['compagnie', t('compagnie.duGroupe')]]);
    expect(places(s.vue), 'aucune place tenue sur la taille du groupe que le jeu déclare').toEqual([0, contenu.tailleDuGroupe]);
    expect(s.vue.zones['groupe.titre'][0].elements.find((e): e is Jauge => e.type === 'jauge')?.texte, 'les places dites « n sur total »').toBe(t('ecran.groupe.places.texte', { courant: 0, max: contenu.tailleDuGroupe }));
    expect(s.vue.zones['groupe.pretires'].map((e) => e.id), 'chaque pré-tiré de la donnée').toEqual(pretiresOfferts(etatInitialDuJeu()).map((p) => `pretire/${p.id}`));
    expect(s.vue.zones['groupe.pretires'].every((e) => e.elements.some((x) => x.type === 'bouton' && x.refus === null)), 'chacun se recrute').toBe(true);
    expect(s.vue.zones['groupe.campagnes'].map((e) => e.id), 'chaque campagne remise').toEqual(contenu.campagnes.map((c) => `campagne/${c.id}`));
    expect(appel('campagnes'), 'les ids des campagnes remises, dans leur ordre').toEqual({ ok: true, campagnes: contenu.campagnes.map((c) => c.id) });
    expect(lancer(s.vue, campagneDeTest.id).refus, 'le noyau dit le refus').toBe(t('refus.groupeVide'));
    expect(erreurDe(appel('lancer', lancer(s.vue, campagneDeTest.id).jeu))).toEqual({ categorie: 'regle', message: t('refus.groupeVide') });
    expect(erreurDe(appel('lancer', { lancer: 'inconnue' })).categorie).toBe('validation');
    expect(erreurDe(appel('ouvrir', {})).message, 'une partie à la fois').toMatch(/quitter d’abord/);
    expect(erreurDe(appel('demarrer', { scenario: 'dome' })).message).toMatch(/quitter d’abord/);
  });

  it('chaque campagne remise porte son icône, et en page son affiche, l’ouverture de son paquet ; sans ouverture, aucune (MyEdO/game#7160)', () => {
    const { ouverture: _, ...sansOuverture } = paquetDeTest.narratif;
    const ouverture = { surtitre: 'Sur-titre de test', titre: 'Affiche de test', chapitre: 'Chapitre de test', pitch: 'Pitch de test.' };
    const affichee = campagneDuPaquet({ ...paquetDeTest, id: 'campagne-affichee', narratif: { ...paquetDeTest.narratif, ouverture } }, 'campagne-affichee-projet.json');
    const muette = campagneDuPaquet({ ...paquetDeTest, id: 'campagne-muette', narratif: sansOuverture }, 'campagne-muette-projet.json');
    const { pont, appel } = table(undefined, null, { ...contenu, campagnes: [campagneDeTest, affichee, muette] });
    ouvert = pont;
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    expect(s.vue.zones['groupe.campagnes'].map((e) => e.page)).toEqual([
      { type: 'entite', id: `affiche/${campagneDeTest.id}`, ton: 'neutre', nom: paquetDuJeu(campagneDeTest).narratif.ouverture!.titre, elements: [] },
      { type: 'entite', id: 'affiche/campagne-affichee', ton: 'neutre', nom: ouverture.titre, elements: [ligne('sur', ouverture.surtitre), ligne('chapitre', ouverture.chapitre)] },
      undefined,
    ]);
    expect(s.vue.zones['groupe.campagnes'].map((e) => e.icone)).toEqual([campagneDeTest.icon, affichee.icon, muette.icon]);
  });

  it('le candidat d’une autre compagnie au lieu du groupe : sa carte porte son portrait, la vue son corps (MyEdO/game#5236)', () => {
    const { pont, appel, stockage } = table();
    ouvert = pont;
    suiteDe(appel('ouvrir', { graine: 7 }));
    suiteDe(appel('jouer', { type: 'creerLaCompagnie', args: ['Candidats'] }));
    appel('sauvegarder', { sauvegarder: 1 });
    /** La compagnie créée, lue à la sauvegarde de la partie (`snapshotSave`). */
    const compagnie = (JSON.parse(stockage.getItem('wfrp4.save.commun.1')!) as { data: { compagnies: { id: string }[] } }).data.compagnies.slice(-1)[0].id;
    const s = suiteDe(appel('jouer', { type: 'recruterLeHeros', args: [engage('m'), compagnie] }));
    const [carte] = s.vue.zones['groupe.candidats'];
    expect(carte?.elements.find((e) => e.type === 'portrait'), 'son portrait').toEqual({ type: 'portrait', id: 'portrait', combattant: 'm' });
    expect(s.vue.corps.combattants, 'son corps, que son portrait montre').toHaveProperty(['m']);
  });

  it('le groupe se compose aux boutons des zones : recruter, le doublon refusé, renvoyer', () => {
    poserDeuxPretires();
    const { pont, appel } = table();
    ouvert = pont;
    let s = suiteDe(appel('ouvrir', { graine: 7 }));
    s = suiteDe(appel('jouer', recruter(s.vue, PRETIRE_DE_TEST.id).jeu));
    expect([s.vue.projection.fenetre?.cle, lancer(s.vue, campagneDeTest.id).refus], 'les dés de sa dotation tiennent la main (#7589)').toEqual(['cascade', t('refus.mainTenue')]);
    s = fenetresVidees(appel, s);
    s = fenetresVidees(appel, suiteDe(appel('jouer', recruter(s.vue, SECOND_PRETIRE.id).jeu)));
    expect(s.vue.zones['groupe.heros'].map((e) => e.id)).toEqual([`heros/${idDuPretire(PRETIRE_DE_TEST.id)}`, `heros/${idDuPretire(SECOND_PRETIRE.id)}`]);
    expect(places(s.vue), 'chaque recrue tient une place').toEqual([2, contenu.tailleDuGroupe]);
    const doublon = recruter(s.vue, PRETIRE_DE_TEST.id);
    expect(doublon.refus, 'le héros déjà au groupe ne se recrute plus').toBe(t('refus.partyDuplicate', { qui: s.vue.zones['groupe.heros'][0].nom }));
    expect(erreurDe(appel('jouer', doublon.jeu)), 'le noyau dit son refus, une erreur de règle').toEqual({ categorie: 'regle', message: doublon.refus });
    const refuse = suiteDe(appel('nouvelles'));
    expect([refuse.journal, refuse.vue.zones['groupe.heros']], 'le refus n’écrit rien ni ne change le groupe').toEqual([[], s.vue.zones['groupe.heros']]);
    expect(lancer(s.vue, campagneDeTest.id).refus).toBeNull();
    const renvoyer = bouton(s.vue.zones['groupe.heros'], `heros/${idDuPretire(PRETIRE_DE_TEST.id)}`, 'renvoyer');
    expect(renvoyer.refus).toBeNull();
    s = suiteDe(appel('jouer', renvoyer.jeu));
    expect(s.vue.zones['groupe.heros'].map((e) => e.id)).toEqual([`heros/${idDuPretire(SECOND_PRETIRE.id)}`]);
    expect(places(s.vue), 'le renvoyé rend sa place').toEqual([1, contenu.tailleDuGroupe]);
    expect(recruter(s.vue, PRETIRE_DE_TEST.id).refus, 'renvoyé, il se recrute de nouveau').toBeNull();
  });

  it('la campagne lancée entre en scène avec le groupe composé, ses zones de composition vidées', () => {
    poserDeuxPretires();
    const { pont, appel } = table();
    ouvert = pont;
    let s = suiteDe(appel('ouvrir', { graine: 7 }));
    s = fenetresVidees(appel, suiteDe(appel('jouer', recruter(s.vue, PRETIRE_DE_TEST.id).jeu)));
    s = fenetresVidees(appel, suiteDe(appel('jouer', recruter(s.vue, SECOND_PRETIRE.id).jeu)));
    const groupe = boursesDuGroupe(appel, s.vue);
    s = drainer(appel, appel('lancer', lancer(s.vue, campagneDeTest.id).jeu)).suite;
    expect(s.vue.projection.fenetre?.cle, 'la campagne s’ouvre sur sa fenêtre d’ouverture').toBe('ouverture');
    expect(s.vue.plateau, 'la scène d’entrée est posée').not.toBeNull();
    expect(appel('monde'), 'son monde se sert').toMatchObject({ ok: true, monde: expect.anything() });
    expect(boursesDuGroupe(appel, s.vue), 'le groupe composé, la bourse de chacun intacte').toEqual(groupe);
    expect(s.vue.zones['groupe.heros'].flatMap((e) => e.elements).some((x) => x.id.startsWith('renvoyer/')), 'plus de renvoi en cours de partie').toBe(false);
    expect(s.vue.zones['groupe.titre']).toEqual([]);
    expect(s.vue.zones['groupe.pretires']).toEqual([]);
    expect(s.vue.zones['groupe.campagnes']).toEqual([]);
    expect(s.vue.zones['partie.gestes'].map((b) => b.jeu), 'la partie se sauvegarde, se règle, se joue en ligne et se quitte à tout moment').toEqual([{ sauvegardes: true }, { reglages: true }, { salon: true }, { quitter: true }]);
    expect(erreurDe(appel('lancer', { lancer: campagneDeTest.id })).message, 'une partie en cours ne se relance pas').toMatch(/déjà en cours/);
  });

  it('la partie quittée, une autre s’ouvre sous le même pont, ses jetons numérotés à la suite', { timeout: 120_000 }, () => {
    const { pont, appel } = table();
    ouvert = pont;
    expect(erreurDe(appel('quitter')).categorie, 'rien à quitter').toBe('validation');
    /** Les jetons de la première suite du dôme qui en programme, laissés en attente : le round ouvert, puis les tours
     *  des héros finis. */
    const jetonsDuDome = (): number[] => {
      drainer(appel, appel('demarrer', { scenario: 'dome', graine: 7 }));
      drainer(appel, appel('jouer', { type: 'fenetreValider', args: ['debutDuRound'] }));
      let fin = appel('jouer', { type: 'terminerLeTour', args: [] });
      for (let tours = 0; !suiteDe(fin).programmes.length && tours < 8; tours++) fin = appel('jouer', { type: 'terminerLeTour', args: [] });
      return suiteDe(fin).programmes.map((j) => j.id);
    };
    const premiers = jetonsDuDome();
    expect(premiers.length, 'une fin de tour programme la suite du round').toBeGreaterThan(0);
    const suivant = Math.max(...premiers) + 1;
    expect(appel('quitter')).toEqual({ ok: true });
    expect(erreurDe(appel('vue')).message).toBe('aucune partie : demarrer ou ouvrir d’abord');
    expect(jetonsDuDome(), 'la même partie rejouée, ses jetons numérotés après ceux de la partie quittée').toEqual(premiers.map((id) => id + suivant));
    expect(erreurDe(appel('reprendre', { jeton: premiers[0] })), 'un jeton de la partie quittée ne se reprend pas').toEqual({ categorie: 'validation', message: `jeton inconnu : ${premiers[0]}` });
    appel('quitter');
    fenetresVidees(appel, suiteDe(appel('jouer', recruter(suiteDe(appel('ouvrir', { graine: 7 })).vue, 'wanda-weltschmertz').jeu)));
    expect(drainer(appel, appel('lancer', { lancer: campagneDeTest.id })).suite.vue.plateau, 'la campagne lancée après un scénario quitté').not.toBeNull();
  });

  it('sans graine, les dés d’une partie viennent de l’entropie de l’hôte', () => {
    /** Le d100 de la race du premier héros créé dans une partie ouverte par `entree`. */
    const d100 = (entree: { graine?: number }): string => {
      const { pont, appel } = table();
      ouvert = pont;
      const geste = (zone: Element[], id: string): unknown => zone.find((e): e is Bouton => e.type === 'bouton' && e.id === id)!.jeu;
      let s = suiteDe(appel('ouvrir', entree));
      s = suiteDe(appel('creation', geste(s.vue.zones['groupe.gestes'], 'creation')));
      s = fenetresVidees(appel, suiteDe(appel('creation', geste(s.vue.zones['creation.corps'], 'tirage'))));
      appel('quitter');
      return s.vue.zones['creation.corps'].find((e): e is Jet => e.type === 'jet' && e.id === 'tirage')!.resultat!;
    };
    const parGraine = [1, 2, 3, 7, 0x8000].map((graine) => d100({ graine }));
    expect(new Set(parGraine).size, 'le d100 suit la graine').toBeGreaterThan(1);
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(d100({}), 'la graine tirée de l’entropie : 0x8000').toBe(parGraine[4]);
    vi.spyOn(Math, 'random').mockReturnValue(7 / 0x10000);
    expect(d100({}), 'une autre entropie, une autre graine').toBe(parGraine[3]);
  });
});
