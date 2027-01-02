/** L’éditeur de carte au poste : archives, scènes, essai et contenu. */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { fabricationAtouts } from '../data/schemas/catalogue/objets';
import { t } from '../i18n/index';
import { sourceDeLaGraine } from '../noyau/rollSeam';
import { statblockDeLaCreature } from '../noyau/monde/spawn';
import { emptyScene } from '../noyau/monde/sceneNeuve';
import { describe, expect, it } from 'vitest';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';
import { auPoste, refusDe, type Edition } from './auPoste.testkit';
import type { Bouton, Choix, Formulaire, Ligne } from './elements';
import { traits } from '../data';
import { pretire } from '../data/pregens';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { dotationsDuPnj, emplacementsDeDotation } from '../engine/trappingChoices';
import { adresseDeCreation } from '../engine/adresseDeCreation';
import { parseTraitInstance } from '../data/refFormatLivre';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { boutonDe, CAMPAGNE, contenuDeLEditeur, point, valeursDe, valeursDeLInspecteur } from './editeurAuPoste.testkit';

describe('l’éditeur de carte au poste, l’architecture', () => {
  it('un corps bâti sur la case pointée se nomme et se type ; un étage au-dessus devient la couche éditée, où se bâtit une partie ; le dernier étage ne se supprime pas', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const outil = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/architecture'));
    expect(boutonDe(outil, 'batir/corps').refus).toBe('Appuyez d’abord sur une case de cette couche');
    jouer({ geste: 'appui', point: point(2, 2) });
    const pointee = jouer({ geste: 'relache', point: point(2, 2) });
    const bati = presser(boutonDe(pointee, 'batir/corps'));
    const corps = valeursDe(bati, 'corps').find((b) => b.presse)!;
    expect(bati.surcouche.zones.find((z) => z.sorte === 'partie')?.cases, 'sa partie de départ, la case pointée').toEqual([{ x: 2, y: 2, z: 0 }]);
    const nomme = editer({ type: 'nommer', args: ['Relais'] });
    expect(valeursDe(nomme, 'corps').find((b) => b.presse)?.libelle).toBe('Relais');
    const style = (nomme.vue.zones['editeur.inspecteur'].find((el) => el.id === 'corps/style') as Choix).valeurs[1];
    expect(boutonDe(presser(style), style.id).presse).toBe(true);
    expect(boutonDe(nomme, 'architecture/supprimer').refus).toBeNull();

    const etage = presser(boutonDe(nomme, 'batir/etage'));
    expect(etage.vue.couche).toBe(1);
    expect(etage.vue.zones['editeur.inspecteur'].find((el) => el.id === 'etage')).toMatchObject({ type: 'ligne' });
    expect(boutonDe(etage, 'batir/partie').refus, 'la case pointée est au rez').toBe('Appuyez d’abord sur une case de cette couche');
    jouer({ geste: 'appui', point: point(4, 4) });
    const partie = presser(boutonDe(jouer({ geste: 'relache', point: point(4, 4) }), 'batir/partie'));
    expect(partie.surcouche.zones.find((z) => z.choisi)).toMatchObject({ sorte: 'partie', cases: [{ x: 4, y: 4, z: 1 }] });
    expect(partie.surcouche.poignee).toEqual({ x: 4, y: 4, z: 1 });

    const rez = presser(boutonDe(presser(boutonDe(partie, 'couche/0')), corps.id));
    expect(rez.vue.zones['editeur.inspecteur'].find((el) => el.id === 'corps/etages')).toMatchObject({ texte: '2 étages' });
  });

  it('une façade posée sur l’arête appuyée : son apparence, un ornement à sa sorte, à sa position, retiré', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/architecture'));
    jouer({ geste: 'appui', point: point(2, 2) });
    const bati = presser(boutonDe(jouer({ geste: 'relache', point: point(2, 2) }), 'batir/corps'));
    presser(boutonDe(bati, 'architecture/facade'));
    const posee = jouer({ geste: 'appui', point: { case: { x: 2, y: 2 }, f: { x: 2, y: 1.55 } } });
    const inspecteur = (e: Edition) => e.vue.zones['editeur.inspecteur'];
    expect(boutonDe(posee, 'architecture/selection').presse, 'la façade posée, le clic revient à la sélection').toBe(true);
    expect(inspecteur(posee).find((el) => el.id === 'facade/apparence')).toMatchObject({ type: 'liste' });
    const apparence = (inspecteur(posee).find((el) => el.id === 'facade/apparence') as Choix).valeurs.find((v) => !v.presse)!;
    expect(boutonDe(presser(apparence), apparence.id).presse).toBe(true);

    const orne = presser(boutonDe(posee, 'ornement/ajouter'));
    const sorte = inspecteur(orne).find((el) => el.id.startsWith('ornement/') && el.id.endsWith('/sorte')) as Choix;
    const id = sorte.id.slice(0, -'/sorte'.length);
    expect(inspecteur(orne).find((el) => el.id === `${id}/position`)).toMatchObject({ texte: 'Position : 50 % de l’arête (défaut)' });
    const decalee = presser(boutonDe(orne, `${id}/position/plus`));
    expect(inspecteur(decalee).find((el) => el.id === `${id}/position`)).toMatchObject({ texte: 'Position : 55 % de l’arête' });
    const autre = sorte.valeurs.find((v) => !v.presse)!;
    expect(boutonDe(presser(boutonDe(decalee, autre.id)), autre.id).presse).toBe(true);
    const retiree = presser(boutonDe(decalee, `${id}/retirer`));
    expect(inspecteur(retiree).some((el) => el.id.startsWith(`${id}/`))).toBe(false);
  });

  it('la toiture d’un corps : son profil, sa pente réglée puis suivie, sa couverture ; une exclusion tirée sur la couche, puis retirée', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const inspecteur = (e: Edition) => e.vue.zones['editeur.inspecteur'];
    presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/architecture'));
    jouer({ geste: 'appui', point: point(2, 2) });
    const bati = presser(boutonDe(jouer({ geste: 'relache', point: point(2, 2) }), 'batir/corps'));
    expect(boutonDe(bati, 'toiture/profil/suit').presse, 'sans intention, le profil suit la portée').toBe(true);
    expect(boutonDe(presser(boutonDe(bati, 'toiture/profil/shed')), 'toiture/egout/aucun').presse, 'un appentis déclare son égout').toBe(true);

    const pente = (e: Edition) => inspecteur(e).find((el) => el.id === 'toiture/pente');
    const avant = pente(bati);
    const relevee = presser(boutonDe(bati, 'toiture/pente/plus'));
    expect(pente(relevee)).not.toEqual(avant);
    expect(boutonDe(relevee, 'toiture/pente/defaut').presse).toBe(false);
    expect(pente(presser(boutonDe(relevee, 'toiture/pente/defaut')))).toEqual(avant);
    const couverture = (inspecteur(bati).find((el) => el.id === 'toiture/couverture') as Choix).valeurs.find((v) => !v.presse && v.id !== 'toiture/couverture/suit')!;
    const couverte = presser(couverture);
    expect(boutonDe(couverte, couverture.id).presse).toBe(true);
    expect(boutonDe(couverte, 'toiture/couverture/suit').presse).toBe(false);

    presser(boutonDe(couverte, 'architecture/exclusion'));
    jouer({ geste: 'appui', point: point(3, 3) });
    jouer({ geste: 'glisse', point: point(4, 5) });
    const exclue = jouer({ geste: 'relache', point: point(4, 5) });
    expect(boutonDe(exclue, 'architecture/selection').presse, 'l’exclusion tirée, le clic revient à la sélection').toBe(true);
    expect(inspecteur(exclue).find((el) => el.id === 'toiture/exclusion/0')).toMatchObject({ texte: 'Exclusion de toiture, en cases : 2 × 3 depuis 3, 3 · couche 0' });
    expect(inspecteur(presser(boutonDe(exclue, 'toiture/exclusion/0/retirer'))).some((el) => el.id.startsWith('toiture/exclusion/'))).toBe(false);
  });

  it('une masse bâtie sur la case pointée : ses niveaux bornés à un, son profil, son faîtage, sa pente', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const inspecteur = (e: Edition) => e.vue.zones['editeur.inspecteur'];
    presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/architecture'));
    jouer({ geste: 'appui', point: point(2, 2) });
    const bati = presser(boutonDe(jouer({ geste: 'relache', point: point(2, 2) }), 'batir/corps'));
    const masse = presser(boutonDe(bati, 'batir/masse'));
    expect(masse.surcouche.zones.find((z) => z.choisi)).toMatchObject({ sorte: 'masse', cases: [{ x: 2, y: 2, z: 0 }] });
    expect(boutonDe(masse, 'masse/couche/0').presse).toBe(true);
    expect(inspecteur(masse).find((el) => el.id === 'masse/niveaux')).toMatchObject({ texte: 'Niveaux : 1' });
    expect(boutonDe(masse, 'masse/niveaux/moins').refus).toBe('Déjà au minimum');
    const haute = presser(boutonDe(masse, 'masse/niveaux/plus'));
    expect(inspecteur(haute).find((el) => el.id === 'masse/niveaux')).toMatchObject({ texte: 'Niveaux : 2' });
    expect(boutonDe(presser(boutonDe(haute, 'masse/faitage/y')), 'masse/faitage/y').presse).toBe(true);
    const appentis = presser(boutonDe(haute, 'masse/profil/shed'));
    expect(boutonDe(appentis, 'masse/egout/aucun').presse).toBe(true);
    expect(boutonDe(presser(boutonDe(appentis, 'masse/egout/S')), 'masse/egout/S').presse).toBe(true);
    expect(boutonDe(presser(boutonDe(appentis, 'masse/egout/cour')), 'masse/egout/cour')).toMatchObject({ libelle: 'Cour', presse: true });
    const pente = inspecteur(appentis).find((el) => el.id === 'masse/pente');
    expect(inspecteur(presser(boutonDe(appentis, 'masse/pente/moins'))).find((el) => el.id === 'masse/pente')).not.toEqual(pente);
  });

  it('sans corps, la façade et les ouvrages d’un corps se refusent', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const outil = editer(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/architecture').jeu);
    expect(boutonDe(outil, 'architecture/facade').refus).toBe('Aucun corps dans la scène');
    expect(['etage', 'partie', 'masse'].map((o) => boutonDe(outil, `batir/${o}`).refus)).toEqual(Array(3).fill('Aucun corps dans la scène'));
  });
});

describe('l’éditeur de carte au poste, la scène', () => {
  it('sans sélection, l’inspecteur règle la scène : son nom, sa description, sa grille, son nord, sa météo, son relief, sa toiture, son repos, ses drapeaux', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const inspecteur = (e: Edition) => e.vue.zones['editeur.inspecteur'];
    const champ = (e: Edition, verbe: string) => (inspecteur(e).find((el) => el.type === 'formulaire' && el.verbe === verbe) as Formulaire).champs[0];
    const ouverte = editer({ ouvrir: CAMPAGNE });
    const texte = (e: Edition, id: string) => (inspecteur(e).find((el) => el.id === id) as Ligne).texte;
    const nombre = (e: Edition, id: string) => Number(/-?\d+/.exec(texte(e, id))![0]);
    expect(champ(ouverte, 'nommer')).toMatchObject({ valeur: ouverte.vue.zones['editeur.titre'][0].texte });
    expect(editer({ type: 'nommer', args: ['Relais de poste'] }).vue.zones['editeur.titre'][0]).toMatchObject({ texte: 'Relais de poste' });
    expect(champ(editer({ type: 'decrire', args: ['Une note'] }), 'decrire')).toMatchObject({ valeur: 'Une note' });
    expect(champ(editer({ type: 'decrire', args: [] }), 'decrire')).toMatchObject({ valeur: '' });

    const large = presser(boutonDe(ouverte, 'scene/bord/ouest/plus'));
    expect(nombre(large, 'scene/bord/est')).toBe(nombre(ouverte, 'scene/bord/est') + 1);
    expect(nombre(presser(boutonDe(large, 'scene/bord/nord/moins')), 'scene/bord/sud')).toBe(nombre(large, 'scene/bord/sud') - 1);
    expect(texte(large, 'scene/nord'), 'la scène ouverte ne déclare pas son nord').toBe('Nord : vers le haut du plan');
    const tourne = presser(boutonDe(large, 'scene/nord/plus'));
    expect(texte(tourne, 'scene/nord')).toBe('Nord : 15° dans le sens horaire');
    expect(boutonDe(presser(boutonDe(tourne, 'scene/nord/defaut')), 'scene/nord/defaut').presse).toBe(true);

    const degre = (e: Edition, axe: string) => valeursDeLInspecteur(e, `scene/meteo/${axe}`).find((b) => !b.presse)!;
    const temps = degre(tourne, 'temps'), sousLeTemps = presser(temps), vent = degre(sousLeTemps, 'vent'), sousLeVent = presser(vent);
    expect([temps, vent].map(({ id }) => boutonDe(sousLeVent, id).presse), 'chaque axe du ciel se pose sans défaire l’autre').toEqual([true, true]);
    const falaise = valeursDeLInspecteur(tourne, 'scene/relief/cliff').find((b) => !b.presse)!;
    expect(boutonDe(presser(falaise), falaise.id).presse).toBe(true);
    const pente = presser(boutonDe(tourne, 'scene/toiture/pente/plus'));
    expect(nombre(pente, 'scene/toiture/pente')).toBe(nombre(tourne, 'scene/toiture/pente') + 5);
    const camp = boutonDe(pente, 'scene/repos/camp');
    expect(boutonDe(presser(camp), 'scene/repos/camp').presse).toBe(!camp.presse);
    expect((['grande', 'pietre', 'normale'] as const).map((q) => valeursDeLInspecteur(presser(boutonDe(pente, `scene/repos/qualite/${q}`)), 'scene/repos/qualite').filter((b) => b.presse).map((b) => b.id)),
      'l’auteur pose chacune des trois qualités de la scène (LDB 66 l.5)').toEqual([['scene/repos/qualite/grande'], ['scene/repos/qualite/pietre'], ['scene/repos/qualite/normale']]);
    const couchagesAuBouton = (e: Edition) => inspecteur(e).map((el) => el.id).filter((id) => id.startsWith('scene/repos/couchage/'));
    const auberge = boutonDe(pente, 'scene/repos/auberge');
    const [sansAuberge, aubergiste] = auberge.presse ? [presser(auberge), pente] : [pente, presser(auberge)];
    expect(couchagesAuBouton(sansAuberge), 'sans auberge, la scène ne vend rien').toEqual([]);
    expect(couchagesAuBouton(aubergiste), 'l’auberge de la scène vend celles du catalogue (#5149)').toEqual(['commune', 'chambre', 'grande', 'repas'].map((o) => `scene/repos/couchage/${o}/retirer`));
    const sansRepas = presser(boutonDe(aubergiste, 'scene/repos/couchage/repas/retirer'));
    expect([couchagesAuBouton(sansRepas), valeursDeLInspecteur(sansRepas, 'scene/repos/couchage/ajouter').map((b) => b.id)])
      .toEqual([[...['commune', 'chambre', 'grande'].map((o) => `scene/repos/couchage/${o}/retirer`), 'scene/repos/couchage/ajouter'], ['scene/repos/couchage/ajouter/repas']]);
    const revendu = presser(valeursDeLInspecteur(sansRepas, 'scene/repos/couchage/ajouter')[0]);
    expect(couchagesAuBouton(revendu), 'le repas revendu, la liste d’ajout se retire').toEqual(['commune', 'chambre', 'grande', 'repas'].map((o) => `scene/repos/couchage/${o}/retirer`));
    const auCatalogue = (e: Edition) => inspecteur(e).some((el) => el.id === 'scene/repos/couchages/retirer');
    expect([auCatalogue(aubergiste), auCatalogue(sansRepas)], 'le retour au catalogue n’apparaît qu’avec des couchages déclarés').toEqual([false, true]);
    const sansLAuberge = presser(boutonDe(sansRepas, 'scene/repos/auberge'));
    expect([couchagesAuBouton(sansLAuberge), auCatalogue(sansLAuberge)], 'sans auberge, ses couchages déclarés se retirent encore').toEqual([[], true]);
    const rendue = presser(boutonDe(sansLAuberge, 'scene/repos/couchages/retirer'));
    expect([auCatalogue(rendue), couchagesAuBouton(presser(boutonDe(rendue, 'scene/repos/auberge')))], 'retirées, l’auberge revend celles du catalogue')
      .toEqual([false, ['commune', 'chambre', 'grande', 'repas'].map((o) => `scene/repos/couchage/${o}/retirer`)]);
    const videe = ['commune', 'chambre', 'grande', 'repas'].reduce((e, o) => presser(boutonDe(e, `scene/repos/couchage/${o}/retirer`)), aubergiste);
    expect([couchagesAuBouton(videe), auCatalogue(videe)], 'vidée par clics, la liste déclarée se retire encore')
      .toEqual([['scene/repos/couchage/ajouter'], true]);
    const sansListe = presser(boutonDe(videe, 'scene/repos/couchages/retirer'));
    expect([auCatalogue(sansListe), couchagesAuBouton(sansListe)], 'retirée, le champ quitte la scène : celles du catalogue reviennent')
      .toEqual([false, ['commune', 'chambre', 'grande', 'repas'].map((o) => `scene/repos/couchage/${o}/retirer`)]);

    const drapeau = editer({ type: 'drapeau', args: ['pont-leve'] });
    expect(boutonDe(drapeau, 'scene/drapeau/pont-leve').presse).toBe(true);
    expect(boutonDe(presser(boutonDe(drapeau, 'scene/drapeau/pont-leve')), 'scene/drapeau/pont-leve').presse).toBe(false);
    const retire = presser(boutonDe(drapeau, 'scene/drapeau/retirer/pont-leve'));
    expect(() => boutonDe(retire, 'scene/drapeau/pont-leve')).toThrow();
    expect(refusDe(() => editer({ type: 'drapeau', args: [' '] })).categorie).toBe('validation');
  });

  it('la validation relève le défaut que l’édition pose ; « Y aller » le suit en surcouche, à l’outil de sélection ; corrigé, il s’efface', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const defaut = (e: Edition) => e.surcouche.zones.filter((z) => z.sorte === 'defaut');
    const releve = (e: Edition, rang: number) => (e.vue.zones['editeur.validation'][rang] as Ligne).texte;
    const ouverte = editer({ ouvrir: CAMPAGNE });
    expect(releve(ouverte, 0)).toMatch(/^Validation : aucun défaut détecté/);

    const porte = { case: { x: 1, y: 1 }, f: { x: 1, y: 0.6 } };
    presser(boutonDe(presser(boutonDe(ouverte, 'outil/wall')), 'arete/door'));
    jouer({ geste: 'appui', point: porte });
    const isolee = jouer({ geste: 'relache', point: porte });
    const releves = isolee.vue.zones['editeur.validation'].filter((el): el is Ligne => el.type === 'ligne' && /^validation\/\d+$/.test(el.id)).map((l) => l.texte);
    expect(releves, 'chaque défaut de la porte posée seule, sur l’herbe').toEqual([
      expect.stringMatching(/^Avertissement : Mur en impasse à l’intérieur de la carte — le mur N de \(1,1\)/),
      expect.stringMatching(/^Avertissement : Mur en impasse à l’intérieur de la carte — le mur N de \(1,1\)/),
      expect.stringMatching(/^Avertissement : Porte posée sur une arête isolée — la porte N de \(1,1\)/),
    ]);
    expect(defaut(isolee), 'aucun défaut suivi avant « Y aller »').toEqual([]);

    const suivie = presser(boutonDe(isolee, `validation/${releves.findIndex((t) => t.includes('Porte posée'))}/aller`));
    expect(boutonDe(suivie, 'outil/select').presse).toBe(true);
    expect(defaut(suivie)).toEqual([{ sorte: 'defaut', nom: 'Défaut', cases: [{ x: 1, y: 1, z: 0 }], choisi: true }]);

    const corrigee = presser(boutonDe(suivie, 'annuler'));
    expect(releve(corrigee, 0)).toMatch(/^Validation : aucun défaut détecté/);
    expect(defaut(corrigee), 'le défaut corrigé ne se suit plus').toEqual([]);
  });
});

describe('l’éditeur de carte au poste, les scènes du projet', () => {
  it('chaque scène du projet s’édite à sa pression, ses changements gardés ; une scène s’ajoute vide, se duplique, se retire, se renomme', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const scenes = (e: Edition) => valeursDe({ ...e, vue: { ...e.vue, zones: { ...e.vue.zones, 'editeur.options': e.vue.zones['editeur.scenes'] } } }, 'scenes');
    const titre = (e: Edition) => e.vue.zones['editeur.titre'][0].texte;
    const derniere = (e: Edition) => scenes(e)[scenes(e).length - 1];
    const ouverte = editer({ ouvrir: CAMPAGNE });
    const [premiere, seconde] = scenes(ouverte);
    expect(scenes(ouverte).length, 'les scènes de la campagne, la première éditée').toBeGreaterThan(1);
    expect([premiere.presse, seconde.presse]).toEqual([true, false]);

    editer({ type: 'nommer', args: ['Relais de poste'] });
    const ailleurs = presser(seconde);
    expect([titre(ailleurs), scenes(ailleurs)[0].libelle, scenes(ailleurs)[1].presse]).toEqual([seconde.libelle, 'Relais de poste', true]);
    const revenue = presser(scenes(ailleurs)[0]);
    expect(titre(revenue), 'revenue, la scène garde son nom').toBe('Relais de poste');
    expect(titre(presser(boutonDe(presser(seconde), 'annuler'))), 'annuler depuis une autre scène montre la scène du cran').toBe(premiere.libelle);
    expect(titre(presser(boutonDe(revenue, 'retablir')))).toBe('Relais de poste');

    const neuve = presser(boutonDe(ailleurs, 'scenes/ajouter'));
    expect([titre(neuve), scenes(neuve).length, derniere(neuve).id]).toEqual(['Nouvelle scène', scenes(ouverte).length + 1, 'scenes/scene-0']);
    const copie = presser(boutonDe(neuve, 'scenes/dupliquer'));
    expect([titre(copie), derniere(copie).id]).toEqual(['Nouvelle scène (copie)', 'scenes/scene-1']);
    const retiree = presser(boutonDe(copie, 'scenes/retirer'));
    expect([titre(retiree), scenes(retiree).length], 'la copie retirée, sa précédente éditée').toEqual(['Nouvelle scène', scenes(neuve).length]);

    const renommee = editer({ type: 'identifier', args: ['cour'] });
    expect(derniere(renommee)).toMatchObject({ id: 'scenes/cour', presse: true });
    const pris = premiere.id.slice('scenes/'.length);
    expect(refusDe(() => editer({ type: 'identifier', args: [pris] }))).toMatchObject({
      categorie: 'regle', message: expect.stringContaining(`« ${pris} »`),
    });
    const apresRefus = editer({ type: 'identifier', args: ['cour'] });
    expect(scenes(apresRefus)).toEqual(scenes(renommee));
  });
});

describe('l’éditeur de carte au poste, l’essai', () => {
  it('« Tester la scène » rend l’essai de la scène éditée, à jour, par le groupe que l’hôte remet', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const ouverte = editer({ ouvrir: CAMPAGNE });
    const seconde = (ouverte.vue.zones['editeur.scenes'][0] as Choix).valeurs[1];
    const ailleurs = editer(seconde.jeu);
    editer({ type: 'nommer', args: ['Relais de poste'] });
    const { essai } = editer(boutonDe(ailleurs, 'tester').jeu);
    if (!essai) throw new Error('aucun essai');
    const groupe = [pretire(idsDeTest, 'wanda-weltschmertz')];
    const lance = essai.valeur(groupe);
    expect({ id: lance.scene.id, nom: lance.scene.label }, 'la scène éditée, à jour').toEqual({ id: seconde.id.slice('scenes/'.length), nom: 'Relais de poste' });
    expect(lance.party, 'jouée par le groupe remis').toEqual(groupe);
  });
});

describe('l’éditeur de carte au poste, le combat et l’ameublement', () => {
  it('un emplacement de siège posé à l’outil : son engin, son arc, ses servants et leur chef ; un personnage enrôlé dans une rencontre neuve, allié piloté', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const ouverte = editer({ ouvrir: CAMPAGNE });
    presser(boutonDe(ouverte, 'outil/personnage'));
    const pnj = jouer({ geste: 'appui', point: point(1, 1) });
    jouer({ geste: 'relache', point: point(1, 1) });
    const pnjId = pnj.surcouche.reperes.find((r) => r.choisi)!.id;
    const enrole = presser(boutonDe(pnj, 'rencontre/neuve'));
    const choixDeRencontre = enrole.vue.zones['editeur.inspecteur'].find((el) => el.type === 'choix' && el.id.startsWith('rencontre/') && el.valeurs.some((v) => v.id.endsWith('/enrole') && v.presse)) as Choix;
    const enc = choixDeRencontre.id;
    const campsDe = (r: typeof enrole) => (r.vue.zones['editeur.inspecteur'].find((el) => el.id === enc) as Choix).valeurs.flatMap((v) => (v.id.endsWith('/enrole') ? [] : [[v.id.slice(enc.length + 1), v.presse]]));
    expect(campsDe(enrole), 'le camp suivant s’offre').toEqual([['ennemis', true], ['groupe', false], ['camp-3', false]]);
    const tiers = presser(boutonDe(enrole, `${enc}/camp-3`));
    expect(campsDe(tiers), 'un troisième camp ouvre le quatrième (MyEdO/game#5210)').toEqual([['ennemis', false], ['groupe', false], ['camp-3', true], ['camp-4', false]]);
    const allie = presser(boutonDe(tiers, `${enc}/groupe`));
    expect(boutonDe(presser(boutonDe(allie, `${enc}/ia`)), `${enc}/ia`).presse).toBe(true);

    const engins = presser(boutonDe(allie, 'outil/emplacement'));
    const engin = valeursDe(engins, 'engins')[1];
    presser(engin);
    const pose = jouer({ geste: 'appui', point: point(3, 3) });
    jouer({ geste: 'relache', point: point(3, 3) });
    expect(boutonDe(pose, `poste/engin/${engin.id.slice('engin/'.length)}`).presse).toBe(true);
    const tribord = presser(boutonDe(pose, 'poste/arc/tribord'));
    expect([boutonDe(tribord, 'poste/arc/tribord').presse, boutonDe(tribord, 'poste/arc/omni').presse]).toEqual([true, false]);
    const servi = presser(boutonDe(tribord, `poste/servants/${pnjId}`));
    expect(boutonDe(servi, `poste/chef/${pnjId}`).presse).toBe(true);
    expect(boutonDe(servi, `equipage/${pnjId}`).presse, 'l’équipage exposé est une autre liste').toBe(false);
  });

  it('un personnage : son inventaire d’auteur, un objet ajouté du catalogue, porté, une seconde pièce de la même couche l’ôte, retiré (#3684)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const ouverte = editer({ ouvrir: CAMPAGNE });
    presser(boutonDe(ouverte, 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    expect(pnj.vue.zones['editeur.inspecteur'].some((el) => el.id === 'inventaire'), 'sans objet, une ligne le dit').toBe(true);
    const cotte = presser(boutonDe(pnj, 'inventaire/ajouter/cotte-de-mailles'));
    const chemise = presser(boutonDe(cotte, 'inventaire/ajouter/chemise-de-mailles'));
    expect(valeursDeLInspecteur(chemise, 'inventaire/cotte-de-mailles').map((b) => [b.id, b.presse])).toEqual([['inventaire/cotte-de-mailles/porte', false], ['inventaire/cotte-de-mailles/retirer', false]]);
    expect(valeursDeLInspecteur(chemise, 'inventaire/ajouter').some((b) => b.id === 'inventaire/ajouter/chemise-de-mailles'), 'un objet de l’inventaire ne s’y ajoute plus').toBe(false);
    const portee = presser(boutonDe(chemise, 'inventaire/cotte-de-mailles/porte'));
    expect(boutonDe(portee, 'inventaire/cotte-de-mailles/porte').presse).toBe(true);
    const otee = presser(boutonDe(portee, 'inventaire/chemise-de-mailles/porte'));
    expect([boutonDe(otee, 'inventaire/cotte-de-mailles/porte').presse, boutonDe(otee, 'inventaire/chemise-de-mailles/porte').presse], 'deux mailles sur le Corps ne se portent pas ensemble').toEqual([false, true]);
    const retiree = presser(boutonDe(otee, 'inventaire/cotte-de-mailles/retirer'));
    expect([boutonDe(retiree, 'inventaire/chemise-de-mailles/porte').presse, retiree.vue.zones['editeur.inspecteur'].some((el) => el.id === 'inventaire/cotte-de-mailles')]).toEqual([true, false]);
  });

  it('un personnage de carrière : une carrière ajoutée, son Niveau, un Talent désigné, une dotation choisie, son profil porté (#773)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const ligneDe = (e: Edition, id: string) => (e.vue.zones['editeur.inspecteur'].find((el) => el.id === id) as Ligne | undefined)?.texte;
    presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    expect(ligneDe(pnj, 'profil/statut'), 'sans carrière, aucun profil').toBeUndefined();
    const medecin = presser(boutonDe(pnj, 'carriere/ajouter/medecin'));
    const doktor = presser(boutonDe(medecin, 'carriere/medecin/niveau/3'));
    expect(boutonDe(doktor, 'carriere/medecin/niveau/3').presse).toBe(true);
    expect(ligneDe(doktor, 'profil/statut')).toMatch(/Argent 5/);
    expect(ligneDe(doktor, 'profil/mentions/personne'), 'ses mentions, une ligne par nature').toBe('Personnes : Apprenti');
    const chirurgien = presser(boutonDe(doktor, 'carriere/medecin/talents/2/chirurgie'));
    expect(boutonDe(chirurgien, 'carriere/medecin/talents/2/chirurgie').presse).toBe(true);
    expect(ligneDe(chirurgien, 'profil/talents')).toMatch(/Chirurgie/);
    const soldat = presser(boutonDe(presser(boutonDe(chirurgien, 'carriere/medecin/retirer')), 'carriere/ajouter/soldat'));
    const hallebardier = presser(boutonDe(presser(boutonDe(soldat, 'carriere/soldat/niveau/2')), 'carriere/dotation/dotation:3/hallebarde'));
    expect([boutonDe(hallebardier, 'carriere/dotation/dotation:3/hallebarde').presse, boutonDe(hallebardier, 'carriere/dotation/dotation:3/tiree').presse]).toEqual([true, false]);
    expect(ligneDe(hallebardier, 'profil/possessions')).toMatch(/Hallebarde/);
    const tirees = (e: Edition) => valeursDeLInspecteur(e, 'valeur/combat/randomChars').find((b) => (b.jeu as { args: unknown[] }).args[2] === true)!;
    expect(tirees(presser(tirees(presser(boutonDe(hallebardier, 'valeur/combat/ajouter'))))).presse, 'ses Caractéristiques tirées au formulaire de son rôle au combat').toBe(true);
    expect(ligneDe(presser(boutonDe(hallebardier, 'carriere/soldat/retirer')), 'profil/statut'), 'sa seule carrière retirée, le profil part').toBeUndefined();
  });

  it('un personnage de carrière : l’Atout au choix d’une arme au choix paraît comme un choix de plus, à son adresse', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    const duelliste = presser(boutonDe(presser(boutonDe(pnj, 'carriere/ajouter/duelliste')), 'carriere/duelliste/niveau/4'));
    const atout = emplacementsDeDotation(dotationsDuPnj('duelliste', 4), catalogueDuProcessus()).find((e) => e.sorte === 'atout' && e.chemin.length === 2)!;
    const joker = `carriere/dotation/${adresseDeCreation.dotation(atout.chemin.slice(0, 1))}`;
    const id = `carriere/dotation/${atout.adresse}`;
    expect(valeursDeLInspecteur(duelliste, joker).length, 'le choix de l’arme').toBeGreaterThan(1);
    expect(valeursDeLInspecteur(duelliste, id).map((b) => b.id)).toEqual([`${id}/tiree`, ...fabricationAtouts(catalogueDuProcessus()).map((q) => `${id}/${q}`)]);
    const solide = presser(boutonDe(duelliste, `${id}/solide`));
    expect([boutonDe(solide, `${id}/solide`).presse, boutonDe(solide, `${id}/tiree`).presse]).toEqual([true, false]);
  });

  it('un personnage du Bestiaire : son profil porté, son rôle au combat au formulaire tiré du schéma, ses options au contexte de sa fiche, ses onglets sans id commun (#3606 M1a)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const ligneDe = (e: Edition, id: string) => (e.vue.zones['editeur.inspecteur'].find((el) => el.id === id) as Ligne | undefined)?.texte;
    const valeurJouee = (b: Bouton) => (b.jeu as { args: unknown[] }).args[2];
    presser(boutonDe(presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/personnage')), 'personnage/griffon-zoo-imperial'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const griffon = jouer({ geste: 'relache', point: point(1, 1) });
    expect(ligneDe(griffon, 'profil/caracteristiques'), 'le profil porté se lit sans carrière').toMatch(/Blessures/);
    expect(ligneDe(griffon, 'profil/statut')).toBeUndefined();
    const ajouter = boutonDe(presser(boutonDe(griffon, 'valeur/combat/ajouter')), 'valeur/combat/optionals/ajouter');
    expect(ajouter.libelle).toBe('Ajouter : options');
    const option = presser(ajouter);
    const offerts = valeursDeLInspecteur(option, 'valeur/combat/optionals/0/id').map(valeurJouee);
    const fiche = entreeDe('creatures', 'griffon-zoo-imperial', catalogueDuProcessus())!;
    const facultatifs = fiche.optionals.flatMap((o) => ('id' in o && offerts.includes(o.id) ? [o.id] : []));
    const standard = traits.filter((t) => t.standard && !facultatifs.includes(t.id)).map((t) => t.id);
    expect([...offerts].sort(), 'chaque Trait du catalogue, une fois').toEqual(traits.map((t) => t.id).sort());
    expect(facultatifs.length, 'la fiche a des Traits facultatifs').toBeGreaterThan(0);
    expect(offerts.slice(0, facultatifs.length + standard.length), 'les Facultatifs de la fiche, puis les Traits standard (LDB 76 l.35)').toEqual([...facultatifs, ...standard]);
    const note = fiche.optionals.find((o) => 'note' in o);
    const variantes = valeursDeLInspecteur(option, 'valeur/combat/optionals/0/note');
    expect(variantes.map((b) => [b.presse, valeurJouee(b)]), 'le Trait posé, ou la note « swap » de la fiche, entière').toEqual([[true, { id: 'a-distance' }], [false, note]]);
    const swap = presser(variantes[1]);
    expect(ligneDe(swap, 'valeur/combat/optionals/0/remove'), 'posée, la note s’édite').toBeDefined();
  });

  it('un personnage : « PNJ important » se choisit à l’onglet Combat, puis se retire (#7426)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    const presses = (e: Edition) => ['true', 'aucune'].map((v) => boutonDe(e, `valeur/important/${v}`).presse);
    expect(boutonDe(pnj, 'valeur/important/true').libelle).toBe('PNJ important');
    expect(presses(pnj)).toEqual([false, true]);
    const important = presser(boutonDe(pnj, 'valeur/important/true'));
    expect(presses(important)).toEqual([true, false]);
    expect(presses(presser(boutonDe(important, 'valeur/important/aucune')))).toEqual([false, true]);
  });

  it('l’Indice d’un Trait posé s’écrit à l’écran en nombre ou par les formes de sa formule : « Arme (BF +4) » (LDB 76 l.35 ; #3606 M1a)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const forme = (e: Edition, id: string, libelle: string) => valeursDeLInspecteur(e, `${id}/forme`).find((b) => b.libelle === libelle)!;
    const saisie = (e: Edition, id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id) as Formulaire;
    const ecrire = (e: Edition, id: string, v: unknown) => { const f = saisie(e, id); return editer({ type: 'valeur', args: [(f.champs[0] as { valeur: unknown }).valeur, (f.champs[1] as { valeur: unknown }).valeur, v] }); };
    presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    const option = presser(boutonDe(presser(boutonDe(pnj, 'valeur/combat/ajouter')), 'valeur/combat/optionals/ajouter'));
    const V = 'valeur/combat/optionals/0/value';
    expect(valeursDeLInspecteur(option, `${V}/forme`).map((b) => b.libelle), 'Indice absent : le nombre et chaque forme de la formule').toEqual(expect.arrayContaining(['nombre', 'somme', 'bonus de caractéristique']));
    const trois = ecrire(presser(forme(option, V, 'nombre')), V, 3);
    expect(saisie(trois, V).champs.map((c) => c.type), 'un Indice chiffré se saisit en nombre').toEqual(['fixe', 'fixe', 'saisieNombre']);
    expect(valeursDeLInspecteur(trois, `${V}/forme`).find((b) => b.presse)?.libelle, 'et garde le choix de sa forme').toBe('nombre');
    const somme = presser(boutonDe(presser(forme(trois, V, 'somme')), `${V}/sum/ajouter`));
    const bonus = presser(valeursDeLInspecteur(presser(forme(somme, `${V}/sum/0`, 'bonus de caractéristique')), `${V}/sum/0/bonusOf`).find((b) => (b.jeu as { args: unknown[] }).args[2] === 'force')!);
    const arme = ecrire(presser(boutonDe(bonus, `${V}/sum/ajouter`)), `${V}/sum/1`, 4);
    expect(valeursDeLInspecteur(arme, `${V}/forme`).find((b) => b.presse)?.libelle).toBe('somme');
    expect((valeursDeLInspecteur(arme, `${V}/forme`).find((b) => b.presse)!.jeu as { args: unknown[] }).args[2], 'la valeur écrite est celle de « Arme (BF +4) »').toEqual(parseTraitInstance('Arme (BF +4)', catalogueDuProcessus()).value);
  });

  it('le PNJ d’un générateur se tire sur le personnage posé, une étape se relance, le tirage se fige ; trois annulations les défont (#7489)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (e: Edition, id: string) => editer(boutonDe(e, id).jeu);
    const etapes = (e: Edition) => e.vue.zones['editeur.inspecteur'].flatMap((el) => (el.type === 'ligne' && el.id.startsWith('tirage/etape/') ? [el.texte] : []));
    presser(editer({ ouvrir: CAMPAGNE }), 'outil/personnage');
    jouer({ geste: 'appui', point: point(1, 1) });
    const pose = jouer({ geste: 'relache', point: point(1, 1) });
    for (const edition of [{ geste: 'relancer', etape: 'niveau' }, { geste: 'tirer', generateur: 'absent' }]) expect(refusDe(() => editer({ edition })).categorie, JSON.stringify(edition)).toBe('validation');

    const tire = presser(pose, 'tirage/tirer/pnj-de-l-empire');
    expect(etapes(tire).map((l) => l.split(' : ')[0])).toEqual(['Espèce', 'Carrière', 'Niveau', 'Sexe', 'Trait de caractère', 'Motivation', 'Ambition', 'Manie']);
    const relance = presser(tire, 'tirage/etape/niveau/relancer');
    expect(etapes(relance).map((l, i) => l === etapes(tire)[i]), 'le Niveau seul change').toEqual([true, true, false, true, true, true, true, true]);
    const fige = presser(relance, 'tirage/figer');
    expect(etapes(fige)).toEqual([]);
    expect(refusDe(() => editer({ edition: { geste: 'relancer', etape: 'niveau' } })).categorie).toBe('validation');
    const annulee = [1, 2, 3].reduce((e) => presser(e, 'annuler'), fige);
    expect(annulee.surcouche.reperes.map((r) => r.nom)).toEqual(pose.surcouche.reperes.map((r) => r.nom));
  });

  it('une durée en formule d’une op de zone s’écrit de même : nombre, dés, somme (#3606 M1a)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const presser = (b: Bouton) => editer(b.jeu);
    const jouer = (edition: unknown) => editer({ edition });
    const ouverte = editer({ ouvrir: CAMPAGNE });
    presser(boutonDe(presser(boutonDe(ouverte, 'outil/zone')), 'zone/effect'));
    jouer({ geste: 'appui', point: point(2, 2) });
    const zone = jouer({ geste: 'relache', point: point(3, 3) });
    const op = presser(valeursDeLInspecteur(presser(boutonDe(zone, 'valeur/onCross/ajouter')), 'valeur/onCross/0/op').find((b) => (b.jeu as { args: unknown[] }).args[2] && ((b.jeu as { args: { op: string }[] }).args[2]).op === 'charMod')!);
    const formes = valeursDeLInspecteur(op, 'valeur/onCross/0/durationRounds/forme').map((b) => b.libelle);
    expect(formes, 'une durée absente : le nombre, les dés et chaque forme').toEqual(expect.arrayContaining(['nombre', 'dés', 'somme']));
    const des = presser(valeursDeLInspecteur(op, 'valeur/onCross/0/durationRounds/forme').find((b) => b.libelle === 'dés')!);
    expect(des.vue.zones['editeur.inspecteur'].some((el) => el.id.startsWith('valeur/onCross/0/durationRounds/dice')), 'les dés posés se décomposent').toBe(true);
  });

  it('une troupe : le formulaire borné pose N copies sur des cases libres, ids neufs, profils tirés, rencontre héritée ; une annulation la défait (#3704)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const ouverte = editer({ ouvrir: CAMPAGNE });
    presser(boutonDe(ouverte, 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = presser(boutonDe(jouer({ geste: 'relache', point: point(1, 1) }), 'rencontre/neuve'));
    const original = pnj.surcouche.reperes.find((r) => r.choisi)!;
    const enc = (pnj.vue.zones['editeur.inspecteur'].find((el) => el.type === 'choix' && el.id.startsWith('rencontre/') && el.valeurs.some((v) => v.id.endsWith('/enrole') && v.presse)) as Choix).id;
    expect(pnj.vue.zones['editeur.inspecteur'].find((el) => el.id === 'troupe')).toMatchObject({ type: 'formulaire', verbe: 'troupe', champs: [{ type: 'saisieNombre', nom: 'nombre', min: 2, max: 30, pas: 1 }] });
    for (const args of [[1], [31], [2.5], ['4'], [4, 1]]) expect(refusDe(() => editer({ type: 'troupe', args })).categorie, JSON.stringify(args)).toBe('validation');

    const troupe = editer({ type: 'troupe', args: [4] });
    const avant = pnj.surcouche.reperes;
    const copies = troupe.surcouche.reperes.filter((r) => !avant.some((a) => a.id === r.id));
    expect(copies.map((c) => [c.sorte, c.z]), 'quatre personnages neufs, sur la couche de l’original').toEqual(Array(4).fill(['personnage', original.z]));
    const cases = troupe.surcouche.reperes.map((r) => `${r.x},${r.y}`);
    expect(new Set(cases).size, 'aucune copie ne chevauche une entité').toBe(cases.length);
    expect(troupe.surcouche.reperes.find((r) => r.choisi)?.id, 'l’original reste sélectionné').toBe(original.id);
    jouer({ geste: 'appui', point: point(copies[0].x, copies[0].y) });
    const copie = jouer({ geste: 'relache', point: point(copies[0].x, copies[0].y) });
    expect(copie.surcouche.reperes.find((r) => r.choisi)?.id).toBe(copies[0].id);
    const tirees = valeursDeLInspecteur(copie, 'valeur/combat/randomChars').find((b) => b.presse);
    expect([(tirees?.jeu as { args: unknown[] } | undefined)?.args[2], boutonDe(copie, `${enc}/enrole`).presse], 'ses Caractéristiques tirées, enrôlée dans la rencontre de l’original').toEqual([true, true]);
    const annulee = presser(boutonDe(copie, 'annuler'));
    expect(annulee.surcouche.reperes.map((r) => r.id), 'un seul cran : l’annulation retire les quatre').toEqual(avant.map((r) => r.id));
  });

  it('une copie ou une troupe sans case où tenir se refuse, et dit pourquoi (#6653)', () => {
    const { editer } = auPoste();
    const scene = { ...emptyScene('serree', 1, 1), entities: [{ id: 'garde', kind: 'personnage', pos: { x: 0, y: 0 }, statblock: statblockDeLaCreature(entreeDe('creatures', 'l-ombre-du-fleuve', catalogueDuProcessus())!, 'garde', sourceDeLaGraine) }] };
    editer({ ouvrir: paquetDeTest.id, projet: { ...paquetDeTest, scenes: [scene, ...paquetDeTest.scenes] } });
    editer({ edition: { geste: 'appui', point: point(0, 0) } });
    const choisi = editer({ edition: { geste: 'relache', point: point(0, 0) } });
    const refus = { categorie: 'regle', message: t('ecran.editeur.copies.refus') };
    expect(refusDe(() => editer(boutonDe(choisi, 'dupliquer').jeu))).toMatchObject(refus);
    expect(refusDe(() => editer({ type: 'troupe', args: [2] }))).toMatchObject(refus);
  });

  it('un personnage de carrière : un Talent qu’ajoute un Talent choisi est offert aux Niveaux suivants (LDB 10 l.465 ; #773)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = jouer({ geste: 'relache', point: point(1, 1) });
    const flagellant = presser(boutonDe(presser(boutonDe(pnj, 'carriere/ajouter/flagellant')), 'carriere/flagellant/niveau/2'));
    const soldat = presser(boutonDe(flagellant, 'carriere/ajouter/soldat'));
    expect(() => boutonDe(soldat, 'carriere/soldat/talents/1/frenesie'), 'sans Flagellant, Frénésie n’est pas offerte au Soldat').toThrow();
    const voue = presser(boutonDe(soldat, 'carriere/flagellant/talents/2/flagellant'));
    expect(boutonDe(presser(boutonDe(voue, 'carriere/soldat/talents/1/frenesie')), 'carriere/soldat/talents/1/frenesie').presse).toBe(true);
  });

  it('un personnage lanceur de sorts : un sort choisi au formulaire, retiré ; au-delà du quota de Magie mineure, refusé ; les sorts au combat (#3715, #3606 étape S)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const ligneDe = (e: Edition, id: string) => (e.vue.zones['editeur.inspecteur'].find((el) => el.id === id) as Ligne | undefined)?.texte;
    const ajout = (e: Edition, id: string) => valeursDeLInspecteur(e, 'valeur/combat/spells/ajouter').find((b) => (b.jeu as { args: unknown[] }).args[2] === id);
    presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/personnage'));
    jouer({ geste: 'appui', point: point(1, 1) });
    const pnj = presser(boutonDe(jouer({ geste: 'relache', point: point(1, 1) }), 'valeur/combat/ajouter'));
    expect(ligneDe(pnj, 'sorts/connus'), 'sans Talent de lanceur, aucune section').toBeUndefined();
    expect(pnj.vue.zones['editeur.inspecteur'].some((el) => el.id.startsWith('valeur/combat/spells')), 'ni sorts à choisir').toBe(false);
    const niveau2 = presser(boutonDe(presser(boutonDe(pnj, 'carriere/ajouter/pyromancien')), 'carriere/pyromancien/niveau/2'));
    const pyromancien = presser(boutonDe(presser(boutonDe(niveau2, 'carriere/pyromancien/talents/1/magie-mineure')), 'carriere/pyromancien/talents/2/magie-des-arcanes|feu'));
    expect(ligneDe(pyromancien, 'sorts/connus'), 'les Sorts mineurs du quota, tirés').toMatch(/^Sorts au combat : [^,]+(, [^,]+)*$/);
    expect(ajout(pyromancien, 'cauteriser')?.libelle).toBe('Cautériser');
    const cauterise = presser(ajout(pyromancien, 'cauteriser')!);
    expect(ligneDe(cauterise, 'sorts/connus')).toMatch(/Cautériser/);
    expect(valeursDeLInspecteur(cauterise, 'valeur/combat/spells/0').find((b) => b.presse)?.libelle, 'le sort choisi se lit à son rang').toBe('Cautériser');
    const retire = presser(boutonDe(cauterise, 'valeur/combat/spells/0/retirer'));
    expect(ligneDe(retire, 'sorts/connus')).not.toMatch(/Cautériser/);
    expect(retire.vue.zones['editeur.inspecteur'].some((el) => el.id === 'valeur/combat'), 'son seul sort retiré, le rôle au combat vide part').toBe(false);
    let e = presser(boutonDe(retire, 'valeur/combat/ajouter'));
    const choisis: string[] = [];
    for (const id of ['alerte', 'bruits', 'choc', 'conservation', 'drain', 'flechette']) {
      if (ajout(e, id)!.refus) break;
      e = presser(ajout(e, id)!);
      choisis.push(id);
    }
    const refus = ajout(e, 'flechette')!.refus;
    expect(refus).toMatch(/Magie mineure : \d/);
    expect(choisis).toHaveLength(Number(refus!.match(/: (\d)/)![1]));
    expect(ajout(e, 'destrier-d-ombre'), 'un sort d’aucune liste ouverte n’est pas offert').toBeUndefined();
  });

  it('un décor : sa lumière allumée, son rayon au pas, son ton ; son assise ouverte, une place tenue par un emplacement du groupe', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const decors = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/prop'));
    presser(valeursDe(decors, 'decors').find((b) => b.id === 'prop/table-ronde-4-tabourets')!);
    const pose = jouer({ geste: 'appui', point: point(5, 5) });
    jouer({ geste: 'relache', point: point(5, 5) });
    const texte = (e: Edition, id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id && el.type === 'ligne') as Ligne | undefined;
    expect(texte(pose, 'lumiere/rayon'), 'éteinte, pas de rayon').toBeUndefined();
    const allumee = presser(boutonDe(pose, 'lumiere'));
    expect(texte(allumee, 'lumiere/rayon')?.texte).toBe('Rayon d’éclairage : 6 m');
    const plus = presser(boutonDe(allumee, 'lumiere/plus'));
    expect(texte(plus, 'lumiere/rayon')?.texte).toBe('Rayon d’éclairage : 7 m');
    expect(boutonDe(presser(boutonDe(plus, 'lumiere/ton/lanterne')), 'lumiere/ton/lanterne').presse).toBe(true);
    expect(boutonDe(presser(boutonDe(plus, 'assise')), 'assise').presse).toBe(true);
    const place = pose.vue.zones['editeur.inspecteur'].find((el) => el.type === 'liste' && el.id.startsWith('place/')) as Choix;
    expect(boutonDe(pose, `${place.id}/personne`).presse).toBe(true);
    const rangs = (e: Edition) => (e.vue.zones['editeur.inspecteur'].find((el) => el.id === place.id) as Choix).valeurs.map((b) => b.id).filter((id) => id.includes('/heros-'));
    expect(rangs(pose), 'aucun emplacement assis : le premier').toEqual([`${place.id}/heros-1`]);
    const tenue = presser(boutonDe(pose, `${place.id}/heros-1`));
    expect([boutonDe(tenue, `${place.id}/heros-1`).presse, boutonDe(tenue, `${place.id}/personne`).presse]).toEqual([true, false]);
    const troisieme = presser(boutonDe(presser(boutonDe(tenue, `${place.id}/heros-2`)), `${place.id}/heros-3`));
    expect(rangs(troisieme), 'le rang qui suit le plus haut assis, sans plafond').toEqual([1, 2, 3, 4].map((r) => `${place.id}/heros-${r}`));
  });

  it('un décor : une action ajoutée sous son identifiant libre, renommée à son formulaire, écrite au formulaire tiré du schéma, à l’onglet Rôles (#3606 M1e)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const decors = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/prop'));
    presser(valeursDe(decors, 'decors').find((b) => b.id === 'prop/brasero')!);
    jouer({ geste: 'appui', point: point(5, 5) });
    const pose = jouer({ geste: 'relache', point: point(5, 5) });
    const [fouiller] = valeursDeLInspecteur(pose, 'valeur/usable/ajouter');
    expect(fouiller.libelle).toBe('fouiller');
    const une = presser(fouiller);
    expect(boutonDe(une, 'valeur/usable/retirer').libelle, 'sans assise, l’utilisable se retire entier').toBe('Retirer : utilisable');
    const deux = presser(valeursDeLInspecteur(une, 'valeur/usable/actions/ajouter')[0]);
    const formulaire = (e: Edition, id: string) => e.vue.zones['editeur.inspecteur'].find((el) => el.id === id) as Formulaire | undefined;
    expect(formulaire(deux, 'identifier/action/fouiller-2')?.champs.map((c) => c.type)).toEqual(['fixe', 'saisieTexte']);
    expect(boutonDe(deux, 'valeur/usable/actions/1/flow/etapes/ajouter').libelle, 'les pas de l’enchaînement s’ajoutent au formulaire (#3606 M2b)').toMatch(/^Ajouter/);
    const renommee = editer({ type: 'identifier', args: ['fouiller-2', 'coffre'] });
    expect(formulaire(renommee, 'identifier/action/coffre')?.champs[1]).toMatchObject({ valeur: 'coffre' });
    expect(refusDe(() => editer({ type: 'identifier', args: ['coffre'] })).categorie, 'sans action désignée').toBe('validation');
    expect(refusDe(() => editer({ type: 'identifier', args: ['absente', 'x'] })).categorie, 'une action que l’inspecteur ne montre pas').toBe('validation');
    const consommee = presser(valeursDeLInspecteur(renommee, 'valeur/usable/actions/1/consume').find((b) => (b.jeu as { args: unknown[] }).args[2] === true)!);
    expect(valeursDeLInspecteur(consommee, 'valeur/usable/actions/1/consume').find((b) => b.presse)?.jeu).toMatchObject({ args: [{ sorte: 'entite' }, ['usable', 'actions', 1, 'consume'], true] });
  });

  it('une table à l’assise posée : « Retirer : utilisable », qui l’emporterait, n’est pas offert ; ses actions se retirent une à une, l’assise reste (#3606 M1e)', () => {
    const { editer } = auPoste(contenuDeLEditeur);
    const jouer = (edition: unknown) => editer({ edition });
    const presser = (b: Bouton) => editer(b.jeu);
    const decors = presser(boutonDe(editer({ ouvrir: CAMPAGNE }), 'outil/prop'));
    presser(valeursDe(decors, 'decors').find((b) => b.id === 'prop/table-ronde-4-tabourets')!);
    jouer({ geste: 'appui', point: point(5, 5) });
    const assise = presser(boutonDe(jouer({ geste: 'relache', point: point(5, 5) }), 'assise'));
    const avec = presser(valeursDeLInspecteur(assise, 'valeur/usable/actions/ajouter')[0]);
    const ids = (e: Edition) => e.vue.zones['editeur.inspecteur'].map((el) => el.id);
    expect(ids(avec)).toContain('valeur/usable/actions/0/retirer');
    expect(ids(avec)).not.toContain('valeur/usable/retirer');
    const { porteur } = (boutonDe(avec, 'valeur/usable/actions/0/retirer').jeu as { edition: { porteur: unknown } }).edition;
    expect(refusDe(() => editer({ type: 'valeur', args: [porteur, ['usable']] })).categorie, 'un retrait que l’inspecteur ne montre pas').toBe('validation');
    let retiree = avec;
    while (ids(retiree).includes('valeur/usable/actions/0/retirer')) retiree = presser(boutonDe(retiree, 'valeur/usable/actions/0/retirer'));
    expect(ids(retiree).filter((id) => id.startsWith('valeur/usable')), 'l’utilisable reste, sans action').toEqual(['valeur/usable', 'valeur/usable/actions/ajouter']);
    expect(boutonDe(retiree, 'assise').presse, 'l’assise reste').toBe(true);
  });
});
