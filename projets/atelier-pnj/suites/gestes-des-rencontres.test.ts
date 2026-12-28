// @vitest-environment jsdom
/** Les gestes de la page Rencontres, par l'objet du projet : chacun ne touche que la rencontre ouverte, et le document
 *  gardé le porte. MyEdO/game#7507, MyEdO/game#6553 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { SaisieDAtelier } from '../../../hotes/pions/pageDAtelier';
import { dialogueDesRencontres, rencontresEnScene } from '../../../hotes/pions/rencontresDAtelier';
import { areneDuCombat } from '../../../src/hote/combat';
import { stockageWeb } from '../../../src/hote/stockageWeb';
import { editer, emptyNarratif, ficheEditee } from '../../../src/noyau';
import { catalogue, personnageDuProfil, sceneEditee } from '../atelier';
import { lireLeDocument } from '../mesPnj';
import { projetDeLAtelier } from '../page';
import { rencontresGardees } from './page.testkit';

/** Un plateau plus grand que l'arène d'une rencontre neuve. */
const PLATEAU = { ...areneDuCombat({ effectif: 10, adversaires: [], lumiere: 'jour' }), id: 'clairiere', label: 'Clairière', encounters: [] };

/** Le projet sur le stockage tel qu'il est, et de quoi jouer ses gestes. */
function ouvrir() {
  let graine = 1;
  const projet = projetDeLAtelier(() => graine++);
  const page = projet.pageDesRencontres;
  const saisie = (s: Partial<SaisieDAtelier>): SaisieDAtelier => ({ valeur: '', rang: NaN, cochee: false, nombre: false, i: NaN, ...s });
  const jouer = (a: string, s: Partial<SaisieDAtelier> = {}) => page.saisir(a, saisie(s));
  const ouverte = () => page.donnees().ouverte!;
  return {
    projet, page, jouer, ouverte,
    personnage: (a: string, valeur = '') => projet.saisir(a, saisie({ valeur })),
    camp: (c: 'ennemi' | 'allie') => ouverte().camps.find((x) => x.camp === c)!,
    lignes: (c: 'ennemi' | 'allie') => ouverte().camps.find((x) => x.camp === c)!.lignes.map((l) => [l.nom, l.nombre]),
    ajouter: (sorte: 'ennemi' | 'allie', valeur: string) => jouer('ajouterALaRencontre', { valeur, sorte }),
    message: () => projet.donnees().message,
    liste: () => page.donnees().liste.map((l) => l.nom),
    /** Combien de personnages montre chaque camp de chaque rencontre. */
    effectifs: () => page.donnees().liste.map(({ nom, terrain, camps }) => [nom, camps.ennemi.length, camps.allie.length, terrain]),
  };
}
type Page = ReturnType<typeof ouvrir>;
const LOUP = 'profil|loup';
/** Une rencontre ouverte de quatre loups contre un personnage gardé. */
function peuplee(p: Page = ouvrir()): Page {
  p.personnage('auHasard');
  p.personnage('garder');
  p.jouer('nouvelleRencontre');
  p.ajouter('ennemi', LOUP);
  p.ajouter('allie', p.ouverte().offre.groupes![0].entrees![0].cle);
  return p;
}
beforeEach(() => stockageWeb('localStorage')!.clear());

describe('les rencontres du document', () => {
  it('« Nouvelle » numérote et ouvre ; quitter, revoir ; tout revient au rechargement', () => {
    const p = ouvrir();
    p.jouer('nouvelleRencontre');
    p.jouer('nouvelleRencontre');
    expect([p.liste(), p.ouverte().nom, p.ouverte().terrain]).toEqual([['Rencontre 1', 'Rencontre 2'], 'Rencontre 2', 'Terrain vide']);
    p.jouer('quitterLaRencontre');
    expect(p.page.donnees().ouverte).toBeUndefined();
    p.jouer('voirLaRencontre', { k: 'Rencontre 1' });
    p.ajouter('ennemi', LOUP);
    const recharge = ouvrir();
    expect([recharge.effectifs(), recharge.page.donnees().ouverte]).toEqual([[['Rencontre 1', 1, 0, 'Terrain vide'], ['Rencontre 2', 0, 0, 'Terrain vide']], undefined]);
  });

  it('un nom neuf se garde, sa rencontre reste ouverte ; vide ou pris, il se refuse et le dit', () => {
    const p = ouvrir();
    p.jouer('nouvelleRencontre');
    p.jouer('nouvelleRencontre');
    p.jouer('nomDeLaRencontre', { valeur: ' Le pont ' });
    expect([p.ouverte().nom, rencontresGardees().map((r) => r.nom)]).toEqual(['Le pont', ['Rencontre 1', 'Le pont']]);
    p.jouer('nomDeLaRencontre', { valeur: 'Rencontre 1' });
    expect([p.ouverte().nom, p.message()]).toEqual(['Le pont', '« Rencontre 1 » est déjà le nom d’une autre rencontre.']);
    p.jouer('nomDeLaRencontre', { valeur: ' ' });
    expect([p.ouverte().nom, p.message()]).toEqual(['Le pont', 'Une rencontre porte un nom.']);
  });

  it('supprimer se confirme, et n’ôte qu’elle', () => {
    const p = ouvrir();
    p.jouer('nouvelleRencontre');
    p.jouer('nouvelleRencontre');
    p.jouer('supprimerLaRencontre');
    expect([p.page.dialogue(), p.liste().length]).toEqual([{ sorte: 'supprimer', nom: 'Rencontre 2' }, 2]);
    p.jouer('oublierLaRencontre');
    expect([p.liste(), p.page.donnees().ouverte, p.page.dialogue(), rencontresGardees().map((r) => r.nom)]).toEqual([['Rencontre 1'], undefined, undefined, ['Rencontre 1']]);
  });

  it('exporter n’emporte que l’ouverte', () => {
    const p = peuplee();
    p.jouer('nouvelleRencontre');
    p.jouer('voirLaRencontre', { k: 'Rencontre 1' });
    const { nom, contenu } = p.page.exporter();
    const lu = lireLeDocument(contenu);
    expect([nom, 'pnj' in lu && [lu.pnj, lu.rencontres.map((r) => r.nom), lu.refus]]).toEqual(['Rencontre 1', [[], ['Rencontre 1'], []]]);
  });
});

describe('les camps', () => {
  it('un gardé, un profil et un Niveau de carrière entrent un à un, sans toucher au personnage affiché ni aux autres rencontres', () => {
    const p = ouvrir();
    p.jouer('nouvelleRencontre');
    p.personnage('quelPnj', '2|garde');
    p.personnage('garder');
    p.jouer('nouvelleRencontre');
    const [mes, ...autres] = p.ouverte().offre.groupes!;
    expect([mes.nom, ...autres.map((g) => g.nom)]).toEqual(['Mes personnages', 'Bestiaire', 'Carrières', 'Modèles']);
    const affiche = () => { const { message, ...reste } = p.projet.donnees(); return [JSON.stringify(reste), message]; };
    const [avant] = affiche();
    const modele = autres[2].entrees![0].cle;
    p.ajouter('allie', mes.entrees![0].cle);
    for (const cle of [LOUP, '1|soldat', modele]) p.ajouter('ennemi', cle);
    expect(affiche()).toEqual([avant, '']);
    expect(p.lignes('allie')).toEqual([[mes.entrees![0].nom, 1]]);
    expect(p.camp('ennemi').lignes.map((l) => l.nombre)).toEqual([1, 1, 1]);
    expect(p.camp('ennemi').lignes[0]).toMatchObject({ nom: 'Loup', sousTitre: 'Bestiaire' });
    expect(p.camp('ennemi').lignes[1].sousTitre).toMatch(/Soldate? 1/);
    expect(p.effectifs()[0]).toEqual(['Rencontre 1', 0, 0, 'Terrain vide']);
  });

  it('plus et moins règlent le nombre, moins à un retire la ligne ; la fiche fait passer en face', () => {
    const p = peuplee();
    const id = () => p.camp('ennemi').lignes[0].id;
    p.jouer('plusDUn', { id: id() });
    p.jouer('plusDUn', { id: id() });
    p.jouer('moinsDUn', { id: id() });
    expect(p.lignes('ennemi')).toEqual([['Loup', 2]]);
    p.jouer('ficheDeLaRencontre', { id: id() });
    expect(p.page.dialogue()).toMatchObject({ sorte: 'fiche', nom: 'Loup', nombre: 2, camp: 'ennemi', fiche: { fiche: { nom: 'Loup' } } });
    p.jouer('passerEnFace', { id: id(), k: 'allie' });
    expect([p.lignes('ennemi'), p.lignes('allie')[0], p.page.dialogue()]).toEqual([[], ['Loup', 2], undefined]);
    expect(p.ouverte().refus).toBe('Ajoutez un adversaire pour jouer.');
    p.jouer('moinsDUn', { id: p.camp('allie').lignes[1].id });
    expect(p.lignes('allie')).toEqual([['Loup', 2]]);
  });

  it('changer de terrain garde les personnages, et dit ce qui ne tient pas', () => {
    const p = peuplee();
    const avant = [p.lignes('ennemi'), p.lignes('allie')];
    p.jouer('changerDeTerrain');
    expect(p.page.dialogue()).toEqual({ sorte: 'terrain' });
    p.page.poserSurLeTerrain(PLATEAU);
    expect([p.page.dialogue(), p.ouverte().terrain, p.lignes('ennemi'), p.lignes('allie')]).toEqual([undefined, PLATEAU.label, ...avant]);
    for (let i = 0; i < 80; i++) p.jouer('plusDUn', { id: p.camp('ennemi').lignes[0].id });
    p.jouer('terrainVide');
    expect(p.ouverte().terrain).toBe('Terrain vide');
    expect(p.message()).toMatch(/^Loup : posé \d+ fois sur 81, faute de place$/);
  });
});

describe('tirer au hasard', () => {
  it('le lieu et le danger choisis restent proposés ; la bande se dit, valeur tirée et visée', () => {
    const p = peuplee();
    p.jouer('tirerUneBande');
    p.jouer('lieuDuTirage', { valeur: 'foret' });
    p.jouer('dangerDuTirage', { k: 'mortelle' });
    const d = p.page.dialogue()!;
    expect(d).toMatchObject({ sorte: 'tirage', lieu: 'foret', danger: 'mortelle', allies: p.camp('allie').valeur });
    p.jouer('tirerLaBande');
    expect(p.ouverte().tirage).toMatch(/^Tirés : .+, valeur .+\. Danger demandé : mortelle\.$/);
    expect(p.lignes('ennemi')[0]).toEqual(['Loup', 1]);
    expect(p.lignes('ennemi').length).toBeGreaterThan(1);
    p.jouer('tirerUneBande');
    expect(p.page.dialogue()).toMatchObject({ lieu: 'foret', danger: 'mortelle' });
  });

  it('sans allié, vise quatre personnages neufs, la valeur dite avant le tirage', () => {
    const p = ouvrir();
    p.jouer('nouvelleRencontre');
    p.jouer('tirerUneBande');
    const d = p.page.dialogue()!;
    expect('allies' in d && d.allies).toBeUndefined();
    p.jouer('tirerLaBande');
    expect(p.ouverte().tirage).toContain(`pour ${'vise' in d ? d.vise : '?'} visés`);
    expect([p.ouverte().mesure, p.page.avancerLaMesure()]).toEqual([undefined, false]);
  });

  it('face à des alliés, les combats corrigent la bande posée ; un pion touché arrête tout', () => {
    const p = peuplee();
    p.jouer('dangerDuTirage', { k: 'facile' });
    p.jouer('tirerUneBande');
    p.jouer('tirerLaBande');
    expect(p.ouverte().mesure).toMatchObject({ enCours: true, joues: 0, bande: 1 });
    p.page.avancerLaMesure();
    expect(p.ouverte().mesure).toMatchObject({ enCours: true, joues: 1, bande: 1, lecture: { phrase: expect.stringMatching(/^Sur 1 combat/) } });
    p.jouer('plusDUn', { id: p.camp('ennemi').lignes[0].id });
    expect([p.ouverte().mesure, p.page.avancerLaMesure()]).toEqual([undefined, false]);
  });

  it('à nouveau remplace la bande et laisse les pions du MJ ; sans pion intact, il ne se propose plus', () => {
    const p = peuplee();
    const chiffre = (t: string) => Number(t.replace(/\s/g, ''));
    const duMj = chiffre(p.camp('ennemi').valeur);
    const tiree = () => chiffre(/, valeur (.+?)\./.exec(p.ouverte().tirage!)![1]);
    // Chaque valeur s'affiche arrondie : leur somme s'écarte d'une unité au plus de celle du camp.
    const ecart = () => Math.abs(chiffre(p.camp('ennemi').valeur) - duMj - tiree());
    p.jouer('tirerUneBande');
    p.jouer('lieuDuTirage', { valeur: 'souterrain' });
    p.jouer('tirerLaBande');
    const [mien] = p.camp('ennemi').lignes.map((l) => l.id);
    expect(ecart()).toBeLessThanOrEqual(1);
    p.jouer('tirerANouveau');
    expect(ecart()).toBeLessThanOrEqual(1);
    expect([p.camp('ennemi').lignes[0].id, p.lignes('ennemi')[0]]).toEqual([mien, ['Loup', 1]]);
    while (p.camp('ennemi').lignes.length > 1) p.jouer('moinsDUn', { id: p.camp('ennemi').lignes[1].id });
    expect(p.ouverte().tirage).toBeUndefined();
  });
});

describe('mesurer et jouer', () => {
  it('un combat par appel ; arrêtée, la lecture porte sur ceux déjà joués', () => {
    const p = peuplee();
    expect(p.page.avancerLaMesure()).toBe(false);
    p.jouer('mesurerLaRencontre');
    expect(p.ouverte().mesure).toEqual({ enCours: true, joues: 0, lecture: undefined });
    expect([p.page.avancerLaMesure(), p.page.avancerLaMesure()]).toEqual([true, true]);
    expect(p.ouverte().mesure).toMatchObject({ enCours: true, joues: 2, lecture: { phrase: expect.stringMatching(/^Sur 2 combats/) } });
    p.jouer('arreterLaMesure');
    expect([p.page.avancerLaMesure(), p.ouverte().mesure]).toMatchObject([false, { enCours: false, joues: 2 }]);
  });

  it('chaque combat mesuré garde son journal : ses coups avec leurs dés, les homonymes numérotés ; un seul ou tous s’exportent', () => {
    const p = peuplee();
    p.jouer('plusDUn', { id: p.camp('ennemi').lignes[0].id });
    p.jouer('mesurerLaRencontre');
    expect(p.ouverte().journaux).toBe(0);
    p.page.avancerLaMesure();
    p.page.avancerLaMesure();
    p.jouer('arreterLaMesure');
    expect(p.ouverte().journaux).toBe(2);
    p.jouer('lireLesCombats');
    p.jouer('combatALire', { valeur: '1' });
    const d = p.page.dialogue();
    if (d?.sorte !== 'journaux') throw new Error('le dialogue des journaux n’est pas ouvert');
    expect([d.rang, d.combats.length, d.combats[1].startsWith('Combat 2 : ')]).toEqual([1, 2, true]);
    expect(d.lu.fin[1].combattants.map((x) => x.split(' : ')[0])).toEqual(['Loup 1', 'Loup 2']);
    const jets = d.lu.lignes.flatMap((l) => l.details).filter((x) => / pour \d+ \(base \d+/.test(x));
    expect(jets.some((x) => /^Loup [12], .* : \d+ pour \d+ \(base \d+.*\), DR [+−]\d+, arme : /.test(x))).toBe(true);
    const sansNumero = d.lu.lignes.map((l) => l.texte).filter((x) => /\bLoup(?! [12]\b)/.test(x) && !/ vs |^Combat /.test(x));
    expect(sansNumero, 'un Loup que l’événement désigne reste sans numéro').toEqual([]);
    const [un, tous] = [p.page.exporterLesJournaux(1), p.page.exporterLesJournaux()];
    expect([un.nom, tous.nom, un.contenu.split('\n', 2)]).toEqual(['Rencontre 1 - combat 2', 'Rencontre 1 - journaux', ['Rencontre 1, Terrain vide, combat 2', d.lu.issue]]);
    expect([tous.contenu.includes(un.contenu), tous.contenu.includes('Sur 2 combats')]).toEqual([true, true]);
    for (const l of d.lu.lignes) expect(un.contenu).toContain(l.texte);
  });

  it('un combat quitté garde aussi son journal, celui de la mesure lui cédant la place', () => {
    const p = peuplee();
    const { quitter } = p.page.jouer();
    quitter([]);
    p.jouer('lireLesCombats');
    expect([p.ouverte().journaux, p.page.dialogue()]).toMatchObject([1, { sorte: 'journaux', combats: ['Combat joué : Combat quitté avant sa fin'] }]);
    p.jouer('fermerDialogue');
    p.jouer('mesurerLaRencontre');
    expect(p.ouverte().journaux).toBe(0);
  });

  it('menée au bout, elle s’arrête à vingt combats', () => {
    const p = peuplee();
    p.jouer('mesurerLaRencontre');
    let n = 1;
    while (p.page.avancerLaMesure()) n += 1;
    expect([n, p.ouverte().mesure]).toMatchObject([20, { enCours: false, joues: 20 }]);
  });

  it.each<[string, (p: Page) => void]>([
    ['un nombre réglé', (p) => p.jouer('plusDUn', { id: p.camp('ennemi').lignes[0].id })],
    ['un ajout', (p) => p.ajouter('ennemi', LOUP)],
    ['un terrain', (p) => p.jouer('terrainVide')],
    ['un autre lieu de l’atelier', (p) => p.jouer('lieu')],
    ['la quitter', (p) => { p.jouer('quitterLaRencontre'); p.jouer('voirLaRencontre', { k: 'Rencontre 1' }); }],
    ['la jouer', (p) => { p.page.jouer().partie.partie.fermer(); }],
    ['un pion posé sur le plateau', (p) => {
      const r = p.projet.rencontre('Rencontre 1');
      const s = r.edition();
      const id = p.camp('ennemi').lignes[0].id;
      r.editer(editer(editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id } }), { geste: 'supprimer' }));
    }],
  ])('%s efface la mesure et le bilan', (_, geste) => {
    const p = peuplee();
    const { fin } = p.page.jouer();
    p.jouer('mesurerLaRencontre');
    const debout = { ...ficheEditee(personnageDuProfil('loup', 'loup'), emptyNarratif(), catalogue())!, kind: 'heros', label: 'Croc', wounds: { current: 3, max: 9 }, conditions: [] };
    fin({ issue: 'victoire', combattants: [debout], faits: [] } as unknown as Parameters<typeof fin>[0]);
    expect([p.ouverte().bilan, p.ouverte().mesure]).toEqual([{ issue: 'Le camp allié l’emporte', camps: [{ titre: 'Alliés debout', survivants: [{ nom: 'Croc', etat: '3/9 Blessures' }] }, { titre: 'Adversaires debout', survivants: [] }] }, expect.anything()]);
    geste(p);
    expect([p.ouverte().bilan, p.ouverte().mesure]).toEqual([undefined, undefined]);
  });

  it('une sélection sur le plateau, ou un nom neuf, les laisse', () => {
    const p = peuplee();
    p.jouer('mesurerLaRencontre');
    p.page.avancerLaMesure();
    const r = p.projet.rencontre('Rencontre 1');
    const s = r.edition();
    r.editer(editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id: p.camp('ennemi').lignes[0].id } }));
    p.jouer('nomDeLaRencontre', { valeur: 'Le pont' });
    expect(p.ouverte().mesure).toMatchObject({ joues: 1 });
    expect(sceneEditee(s)).toEqual(rencontresGardees()[0].scene);
  });
});

describe('« Ajouter à une rencontre »', () => {
  it('dans une neuve nommée ici, puis dans une de la liste, au camp et au nombre dits', () => {
    const p = ouvrir();
    p.personnage('quelPnj', '2|garde');
    p.personnage('garder');
    const nom = p.projet.donnees().fiche!.nom;
    p.jouer('dansUneRencontre', { k: 'fiche' });
    expect(p.page.dialogue()).toMatchObject({ sorte: 'dans', qui: [nom], vers: '', nom: 'Rencontre 1', camp: 'ennemi', nombre: 1 });
    p.jouer('nomDeLaNeuve', { valeur: '' });
    p.jouer('poserDansLaRencontre');
    expect([p.page.dialogue(), p.liste()]).toMatchObject([{ refus: 'Une rencontre porte un nom.' }, []]);
    p.jouer('nomDeLaNeuve', { valeur: 'Embuscade du pont' });
    p.jouer('campDansLaRencontre', { k: 'allie' });
    p.jouer('poserDansLaRencontre');
    expect(p.page.dialogue()).toEqual({ sorte: 'pose', nom: 'Embuscade du pont', refus: [], dit: `${nom} est dans « Embuscade du pont ».` });
    p.jouer('fermerDialogue');
    p.jouer('dansUneRencontre', { k: 'fiche' });
    p.jouer('nombreDansLaRencontre', { valeur: '3' });
    p.jouer('poserDansLaRencontre');
    expect(p.page.dialogue()).toMatchObject({ dit: `${nom} est dans « Embuscade du pont », 3 fois.` });
    p.jouer('voirLaRencontre', { k: 'Embuscade du pont' });
    expect([p.page.dialogue(), p.lignes('allie'), p.lignes('ennemi').map(([, n]) => n)]).toEqual([undefined, [[nom, 1]], [3]]);
  });
});

it('chaque état se dessine, et chaque dialogue', () => {
  const p = peuplee();
  expect(rencontresEnScene(p.page.donnees(), { enPlacement: false, choisi: null, defait: { annuler: false, retablir: false }, refus: null })).toMatchObject({ sorte: 'ouverte', nom: { valeur: 'Rencontre 1' } });
  for (const a of ['tirerUneBande', 'changerDeTerrain', 'supprimerLaRencontre', 'dansUneRencontre']) {
    p.jouer(a, { k: 'fiche' });
    expect(dialogueDesRencontres(p.page.dialogue()!).titre, a).toBeTruthy();
  }
});
