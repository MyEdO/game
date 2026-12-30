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
import { valeurDuCamp } from '../tirage';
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
    camp: (c: 'ennemis' | 'groupe') => ouverte().camps.find((x) => x.camp === c)!,
    lignes: (c: 'ennemis' | 'groupe') => ouverte().camps.find((x) => x.camp === c)!.lignes.map((l) => [l.nom, l.nombre]),
    ajouter: (sorte: 'ennemis' | 'groupe', valeur: string) => jouer('ajouterALaRencontre', { valeur, sorte }),
    message: () => projet.donnees().message,
    liste: () => page.donnees().liste.map((l) => l.nom),
    /** Combien de personnages montre chaque camp de chaque rencontre. */
    effectifs: () => page.donnees().liste.map(({ nom, terrain, camps }) => [nom, camps.ennemis.length, camps.groupe.length, terrain]),
  };
}
type Page = ReturnType<typeof ouvrir>;
const LOUP = 'profil|loup';
/** Une rencontre ouverte de quatre loups contre un personnage gardé. */
function peuplee(p: Page = ouvrir()): Page {
  p.personnage('auHasard');
  p.personnage('garder');
  p.jouer('nouvelleRencontre');
  p.ajouter('ennemis', LOUP);
  p.ajouter('groupe', p.ouverte().offre.groupes![0].entrees![0].cle);
  return p;
}
beforeEach(() => stockageWeb('localStorage')!.clear());

describe('les rencontres du document', () => {
  /** Deux rencontres d'un loup chacune, la seconde ouverte. */
  function deux(): Page {
    const p = ouvrir();
    for (let n = 0; n < 2; n++) {
      p.jouer('nouvelleRencontre');
      p.ajouter('ennemis', LOUP);
    }
    return p;
  }

  it('« Nouvelle » numérote et ouvre ; quitter, revoir ; tout revient au rechargement, sauf celle où rien n’est venu', () => {
    const p = deux();
    expect([p.liste(), p.ouverte().nom, p.ouverte().terrain]).toEqual([['Rencontre 1', 'Rencontre 2'], 'Rencontre 2', 'Terrain vide']);
    p.jouer('quitterLaRencontre');
    expect(p.page.donnees().ouverte).toBeUndefined();
    p.jouer('voirLaRencontre', { k: 'Rencontre 1' });
    p.ajouter('ennemis', LOUP);
    p.jouer('nouvelleRencontre');
    p.jouer('quitterLaRencontre');
    const recharge = ouvrir();
    expect([recharge.effectifs(), recharge.page.donnees().ouverte]).toEqual([[['Rencontre 1', 2, 0, 'Terrain vide'], ['Rencontre 2', 1, 0, 'Terrain vide']], undefined]);
  });

  it('un nom neuf se garde, sa rencontre reste ouverte ; vide ou pris, il se refuse et le dit', () => {
    const p = deux();
    p.jouer('nomDeLaRencontre', { valeur: ' Le pont ' });
    expect([p.ouverte().nom, rencontresGardees().map((r) => r.nom)]).toEqual(['Le pont', ['Rencontre 1', 'Le pont']]);
    p.jouer('nomDeLaRencontre', { valeur: 'Rencontre 1' });
    expect([p.ouverte().nom, p.message()]).toEqual(['Le pont', '« Rencontre 1 » est déjà le nom d’une autre rencontre.']);
    p.jouer('nomDeLaRencontre', { valeur: ' ' });
    expect([p.ouverte().nom, p.message()]).toEqual(['Le pont', 'Une rencontre porte un nom.']);
  });

  it('supprimer se confirme, et n’ôte qu’elle', () => {
    const p = deux();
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
    p.ajouter('ennemis', LOUP);
    p.personnage('quelPnj', '2|garde');
    p.personnage('garder');
    p.jouer('nouvelleRencontre');
    const [mes, ...autres] = p.ouverte().offre.groupes!;
    expect([mes.nom, ...autres.map((g) => g.nom)]).toEqual(['Mes personnages', 'Bestiaire', 'Carrières', 'Modèles']);
    const affiche = () => { const { message, ...reste } = p.projet.donnees(); return [JSON.stringify(reste), message]; };
    const [avant] = affiche();
    const modele = autres[2].entrees![0].cle;
    p.ajouter('groupe', mes.entrees![0].cle);
    for (const cle of [LOUP, '1|soldat', modele]) p.ajouter('ennemis', cle);
    expect(affiche()).toEqual([avant, '']);
    expect(p.lignes('groupe')).toEqual([[mes.entrees![0].nom, 1]]);
    expect(p.camp('ennemis').lignes.map((l) => l.nombre)).toEqual([1, 1, 1]);
    expect(p.camp('ennemis').lignes[0]).toMatchObject({ nom: 'Loup', sousTitre: '' });
    expect(p.camp('ennemis').lignes[1].sousTitre).toMatch(/Soldate? 1/);
    expect(p.effectifs()[0]).toEqual(['Rencontre 1', 1, 0, 'Terrain vide']);
  });

  it('le nombre d’une ligne se tape ; effacé, il reste ; à zéro, la ligne part', () => {
    const p = peuplee();
    const taper = (valeur: string) => { p.jouer('combienDansLeCamp', { id: p.camp('ennemis').lignes[0].id, valeur }); return p.lignes('ennemis'); };
    expect([taper('6'), taper(''), taper('2'), taper('0')]).toEqual([[['Loup', 6]], [['Loup', 6]], [['Loup', 2]], []]);
  });

  it('« Quatre aventuriers débutants » pose quatre alliés nommés, chacun de sa carrière au premier Niveau, sans rien garder dans Mes personnages', () => {
    const p = ouvrir();
    p.jouer('nouvelleRencontre');
    p.jouer('groupeDebutant');
    const { lignes } = p.camp('groupe');
    expect([lignes.map((l) => l.nombre), new Set(lignes.map((l) => l.nom)).size, lignes.every((l) => / 1\)$/.test(l.sousTitre))]).toEqual([[1, 1, 1, 1], 4, true]);
    expect([p.ouverte().offre.groupes![0].nom, p.projet.donnees().message]).toEqual(['Bestiaire', '']);
  });

  it('plus et moins règlent le nombre, moins à un retire la ligne ; la fiche fait passer en face', () => {
    const p = peuplee();
    const id = () => p.camp('ennemis').lignes[0].id;
    p.jouer('plusDUn', { id: id() });
    p.jouer('plusDUn', { id: id() });
    p.jouer('moinsDUn', { id: id() });
    expect(p.lignes('ennemis')).toEqual([['Loup', 2]]);
    p.jouer('ficheDeLaRencontre', { id: id() });
    expect(p.page.regarde()).toMatchObject({ nom: 'Loup', nombre: 2, enFace: 'groupe' });
    p.jouer('passerEnFace', { id: id(), k: 'groupe' });
    expect([p.lignes('ennemis'), p.lignes('groupe')[0], p.page.regarde()]).toEqual([[], ['Loup', 2], undefined]);
    expect(p.ouverte().refus).toBe('Ajoutez un adversaire pour jouer.');
    p.jouer('moinsDUn', { id: p.camp('groupe').lignes[1].id });
    expect(p.lignes('groupe')).toEqual([['Loup', 2]]);
  });

  it('changer de terrain garde les personnages, et dit ce qui ne tient pas', () => {
    const p = peuplee();
    const avant = [p.lignes('ennemis'), p.lignes('groupe')];
    p.jouer('changerDeTerrain');
    expect(p.page.dialogue()).toEqual({ sorte: 'terrain' });
    p.page.poserSurLeTerrain(PLATEAU);
    expect([p.page.dialogue(), p.ouverte().terrain, p.lignes('ennemis'), p.lignes('groupe')]).toEqual([undefined, PLATEAU.label, ...avant]);
    for (let i = 0; i < 80; i++) p.jouer('plusDUn', { id: p.camp('ennemis').lignes[0].id });
    p.jouer('terrainVide');
    expect(p.ouverte().terrain).toBe('Terrain vide');
    expect(p.message()).toMatch(/^Loup : posé \d+ fois sur 81, faute de place$/);
  });
});

describe('tirer au hasard', () => {
  it('le lieu et le danger choisis restent proposés au tirage suivant', () => {
    const p = peuplee();
    p.jouer('tirerUneBande');
    p.jouer('lieuDuTirage', { valeur: 'foret' });
    p.jouer('dangerDuTirage', { k: 'mortelle' });
    expect(p.page.dialogue()).toMatchObject({ sorte: 'tirage', lieu: 'foret', danger: 'mortelle', ajuste: true });
    p.jouer('tirerLaBande');
    expect(p.ouverte().tiree).toBe(true);
    expect(p.lignes('ennemis')[0]).toEqual(['Loup', 1]);
    expect(p.lignes('ennemis').length).toBeGreaterThan(1);
    p.jouer('tirerUneBande');
    expect(p.page.dialogue()).toMatchObject({ lieu: 'foret', danger: 'mortelle' });
  });

  it('sans allié, aucun combat d’essai ne corrige la bande', () => {
    const p = ouvrir();
    p.jouer('nouvelleRencontre');
    p.jouer('tirerUneBande');
    expect(p.page.dialogue()).toMatchObject({ ajuste: false });
    p.jouer('tirerLaBande');
    expect(p.lignes('ennemis').length).toBeGreaterThan(0);
    expect([p.ouverte().mesure, p.page.avancerLaMesure().reste]).toEqual([undefined, false]);
  });

  it('face à des alliés, les combats corrigent la bande posée ; un pion touché arrête tout', () => {
    const p = peuplee();
    p.jouer('dangerDuTirage', { k: 'facile' });
    p.jouer('tirerUneBande');
    p.jouer('tirerLaBande');
    expect(p.ouverte().mesure).toMatchObject({ enCours: true, joues: 0 });
    p.page.avancerLaMesure();
    expect(p.ouverte().mesure).toMatchObject({ enCours: true, joues: 1, lecture: { phrase: expect.stringMatching(/^Sur 1 combat/) } });
    p.jouer('plusDUn', { id: p.camp('ennemis').lignes[0].id });
    expect([p.ouverte().mesure, p.page.avancerLaMesure().reste]).toEqual([undefined, false]);
  });

  it('à nouveau remplace la bande et laisse les pions du MJ ; sans pion intact, il ne se propose plus', () => {
    const p = peuplee();
    p.jouer('tirerUneBande');
    p.jouer('lieuDuTirage', { valeur: 'souterrain' });
    p.jouer('tirerLaBande');
    const valeur = () => { const [r] = rencontresGardees(); return valeurDuCamp(r.scene, r.combat, 'ennemis'); };
    const [mien, premiere] = [p.camp('ennemis').lignes[0].id, valeur()];
    p.jouer('tirerANouveau');
    expect([p.camp('ennemis').lignes[0].id, p.lignes('ennemis')[0], p.lignes('ennemis').length > 1]).toEqual([mien, ['Loup', 1], true]);
    expect(valeur(), 'la seconde bande s’est ajoutée à la première').toBeLessThan(1.5 * premiere);
    while (p.camp('ennemis').lignes.length > 1) p.jouer('moinsDUn', { id: p.camp('ennemis').lignes[1].id });
    expect(p.ouverte().tiree).toBe(false);
  });
});

describe('mesurer et jouer', () => {
  it('un combat par appel ; arrêtée, la lecture porte sur ceux déjà joués', () => {
    const p = peuplee();
    expect(p.page.avancerLaMesure().reste).toBe(false);
    p.jouer('mesurerLaRencontre');
    expect(p.ouverte().mesure).toEqual({ enCours: true, joues: 0, lecture: undefined });
    expect([p.page.avancerLaMesure().reste, p.page.avancerLaMesure().reste]).toEqual([true, true]);
    expect(p.ouverte().mesure).toMatchObject({ enCours: true, joues: 2, lecture: { phrase: expect.stringMatching(/^Sur 2 combats/) } });
    p.jouer('arreterLaMesure');
    expect([p.page.avancerLaMesure().reste, p.ouverte().mesure]).toMatchObject([false, { enCours: false, joues: 2 }]);
  });

  it('chaque combat mesuré garde son journal : ses coups avec leurs dés, les homonymes numérotés ; un seul ou tous s’exportent', () => {
    const p = peuplee();
    p.jouer('plusDUn', { id: p.camp('ennemis').lignes[0].id });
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

  it('le récit ouvert reste celui qu’on lit pendant que l’essai continue', () => {
    const p = peuplee();
    p.jouer('mesurerLaRencontre');
    p.page.avancerLaMesure();
    p.jouer('lireLesCombats');
    const ouvert = p.page.dialogue();
    p.page.avancerLaMesure();
    expect([p.ouverte().mesure?.joues, p.page.dialogue()]).toEqual([2, ouvert]);
  });

  it('la rencontre retouchée après un essai rappelle l’essai d’avant ; une autre rencontre, non', () => {
    const p = peuplee();
    p.jouer('mesurerLaRencontre');
    p.page.avancerLaMesure();
    p.jouer('arreterLaMesure');
    p.jouer('plusDUn', { id: p.camp('ennemis').lignes[0].id });
    expect([p.ouverte().mesure, p.ouverte().essaiDAvant]).toEqual([undefined, expect.objectContaining({ combats: 1 })]);
    p.jouer('nouvelleRencontre');
    expect(p.ouverte().essaiDAvant).toBeUndefined();
  });

  it('menée au bout, elle s’arrête à vingt combats', () => {
    const p = peuplee();
    p.jouer('mesurerLaRencontre');
    let n = 1;
    while (p.page.avancerLaMesure().reste) n += 1;
    expect([n, p.ouverte().mesure]).toMatchObject([20, { enCours: false, joues: 20 }]);
  });

  it.each<[string, (p: Page) => void]>([
    ['un nombre réglé', (p) => p.jouer('plusDUn', { id: p.camp('ennemis').lignes[0].id })],
    ['un ajout', (p) => p.ajouter('ennemis', LOUP)],
    ['un terrain', (p) => p.jouer('terrainVide')],
    ['un autre lieu de l’atelier', (p) => { p.jouer('lieu'); p.jouer('voirLaRencontre', { k: 'Rencontre 1' }); }],
    ['la quitter', (p) => { p.jouer('quitterLaRencontre'); p.jouer('voirLaRencontre', { k: 'Rencontre 1' }); }],
    ['la jouer', (p) => { p.page.jouer().partie.partie.fermer(); }],
    ['un pion posé sur le plateau', (p) => {
      const r = p.projet.rencontre('Rencontre 1');
      const s = r.edition();
      const id = p.camp('ennemis').lignes[0].id;
      r.editer(editer(editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id } }), { geste: 'supprimer' }));
    }],
  ])('%s efface la mesure et le bilan', (_, geste) => {
    const p = peuplee();
    const { fin } = p.page.jouer();
    p.jouer('mesurerLaRencontre');
    const debout = { ...ficheEditee(personnageDuProfil('loup', 'loup'), emptyNarratif(), catalogue())!, camp: 'groupe', label: 'Croc', wounds: { current: 3, max: 9 }, conditions: [] };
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
    r.editer(editer(s, { geste: 'selectionner', porteur: { sorte: 'entite', id: p.camp('ennemis').lignes[0].id } }));
    p.jouer('nomDeLaRencontre', { valeur: 'Le pont' });
    expect(p.ouverte().mesure).toMatchObject({ joues: 1 });
    expect(sceneEditee(s)).toEqual(rencontresGardees()[0].scene);
  });
});

describe('« Ajouter à une rencontre »', () => {
  it('dans une neuve, puis dans une de la liste, au camp choisi ; la rencontre s’ouvre', () => {
    const p = ouvrir();
    p.personnage('quelPnj', '2|garde');
    p.personnage('garder');
    const nom = p.projet.donnees().fiche!.nom;
    p.jouer('dansUneRencontre', { k: 'fiche' });
    expect(p.page.dialogue()).toMatchObject({ sorte: 'dans', qui: [nom], vers: '', camp: 'ennemis' });
    p.jouer('campDansLaRencontre', { k: 'groupe' });
    p.jouer('poserDansLaRencontre');
    expect([p.page.dialogue(), p.ouverte().nom, p.lignes('groupe')]).toEqual([undefined, 'Rencontre 1', [[nom, 1]]]);
    p.jouer('quitterLaRencontre');
    p.jouer('dansUneRencontre', { k: 'fiche' });
    expect(p.page.dialogue()).toMatchObject({ rencontres: ['Rencontre 1'], vers: 'Rencontre 1' });
    p.jouer('poserDansLaRencontre');
    expect([p.page.dialogue(), p.lignes('groupe'), p.lignes('ennemis')]).toEqual([undefined, [[nom, 1]], [[`${nom} 2`, 1]]]);
  });
});

it('chaque état se dessine, et chaque dialogue', () => {
  const p = peuplee();
  expect(rencontresEnScene(p.page.donnees(), { choisi: null, defait: { annuler: false, retablir: false }, refus: null })).toMatchObject({ sorte: 'ouverte', nom: { valeur: 'Rencontre 1' } });
  for (const a of ['tirerUneBande', 'changerDeTerrain', 'supprimerLaRencontre', 'dansUneRencontre']) {
    p.jouer(a, { k: 'fiche' });
    expect(dialogueDesRencontres(p.page.dialogue()!).titre, a).toBeTruthy();
  }
});
