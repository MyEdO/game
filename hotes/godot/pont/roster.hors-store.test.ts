/**
 * LE ROSTER PAR LE PONT (#3009) : les héros du roster de l'hôte montrés tant que le groupe se compose (`groupe.roster`),
 * recrutés au groupe, retirés du roster, exportés en fichier ou importés d'un fichier par la méthode `roster`, ce que
 * leur chargement ou leur import retire dit en `groupe.avis`, et le héros du roster que le noyau persiste en partie
 * mis à jour dans le stockage ; « Modifier », sur la carte d'un héros du groupe, qui le rouvre dans la création (#6079).
 */
import { afterEach, describe, it, expect } from 'vitest';
import { drainer, enFocus, erreurDe, fenetresVidees, suiteDe, table } from './pont.testkit';
import { t } from '../../../src/i18n';
import { rosterDeTest } from '../../../src/engine/idsDeTest.testkit';
import { brouillonComplet } from '../../../src/noyau/creation/engagement.testkit';
import { chargerLaSave, engagement, rosterExport, type RosterEntry } from '../../../src/noyau/index';
import { cleDEmplacement } from '../../../src/hote/sauvegardes';
import { bourseOf } from '../../../src/engine/bourse';
import { toBrass } from '../../../src/engine/money';
import { GENRE_DU_HEROS, idDuPretire, prefixeDId } from '../../../src/lib/idDeHerosDuRoster';
import { PRETIRE_DE_TEST, poserLesPretires } from '../../../src/noyau/creation/pretireDeTest.testkit';
import { ajouterAuRoster, chargerLeRoster, retirerDuRoster } from '../../../src/hote/roster';
import type { Bouton, Choix, Element, Entite, Ligne } from '../../../src/hote/elements';
import { redigerLEntree } from '../../../src/hote/journal';
import type { Pont } from './pont';
import type { Suite } from './vue';
import { campagneDeTest, contenu } from '../../../src/scenes/fixtures/contenuDuCommun';

/** La clé du roster du jeu de la table. */
const CLE = `wfrp4.roster.${contenu.id}`;

let ouvert: Pont | null = null;
afterEach(() => { ouvert?.appeler('quitter'); ouvert = null; });

/** Une table dont le stockage porte au roster un héros par nom de `noms`, chacun sous un id de sa session. */
function tableAuRoster(...noms: string[]) {
  const ouverte = table();
  ouvert = ouverte.pont;
  const entrees = noms.map((nom): RosterEntry => {
    const ids = rosterDeTest(nom);
    return engagement(brouillonComplet(nom), ids, ids(GENRE_DU_HEROS));
  });
  for (const e of entrees) ajouterAuRoster(ouverte.roster, ouverte.catalogue, e);
  return { ...ouverte, entrees };
}
const carte = (s: Suite, id: string): Entite => s.vue.zones['groupe.roster'].find((e) => e.id === `roster/${id}`)!;
const boutonDe = (s: Suite, id: string, geste: 'recruter' | 'retirer' | 'exporter'): Bouton => carte(s, id).elements.find((x): x is Bouton => x.type === 'bouton' && x.id === `${geste}/${id}`)!;
const groupe = (s: Suite): string[] => s.vue.zones['groupe.heros'].map((e) => e.id);

describe('le roster par le pont', () => {
  it('chaque héros du roster se montre au groupe à composer, avec ce qui le recrute et ce qui le retire', () => {
    const { appel, entrees } = tableAuRoster('Alda', 'Bruno');
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    expect(s.vue.zones['groupe.roster'].map((e) => [e.id, e.nom])).toEqual(entrees.map((e) => [`roster/${e.hero.id}`, e.hero.label]));
    expect((carte(s, entrees[0].hero.id).elements[0] as Ligne).texte, 'son espèce et sa carrière').toMatch(new RegExp(`.+${t('ecran.separateur')}.+`));
    expect(carte(s, entrees[0].hero.id).elements.filter((x): x is Bouton => x.type === 'bouton').map((b) => [b.libelle, b.jeu, b.refus])).toEqual([
      [t('ecran.groupe.recruter'), { roster: { recruter: entrees[0].hero.id } }, null],
      [t('picker.hero.delete'), { roster: { retirer: entrees[0].hero.id } }, null],
      [t('picker.hero.export'), { roster: { exporter: entrees[0].hero.id } }, null],
    ]);
    expect(s.vue.zones['groupe.import'].map((b) => [b.libelle, b.jeu, b.refus])).toEqual([[t('picker.import.btn'), { roster: { importer: true } }, null]]);
    expect(s.vue.zones['groupe.avis']).toEqual([]);
  });

  it('recruté, le héros rejoint le groupe sous l’id que le roster garde, avec sa Richesse, et ne se recrute plus', () => {
    const { appel, entrees, roster, catalogue } = tableAuRoster('Alda', 'Bruno');
    const [alda, bruno] = entrees.map((e) => e.hero.id);
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    const recrute = suiteDe(appel('roster', boutonDe(s, alda, 'recruter').jeu));
    expect(groupe(recrute)).toEqual([`heros/${alda}`]);
    expect(recrute.vue.projection.pas, 'le recrutement est un geste de la partie').toBe(s.vue.projection.pas + 1);
    expect(recrute.zones['journal.lignes'].some((l) => l.texte.includes('Alda')), 'sa bourse de départ au journal').toBe(true);
    expect(boutonDe(recrute, alda, 'recruter').refus, 'déjà au groupe').toBe(t('refus.partyDuplicate', { qui: 'Alda' }));
    expect(erreurDe(appel('roster', { roster: { recruter: alda } })), 'le bouton refusé se refuse en règle').toEqual({ categorie: 'regle', message: t('refus.partyDuplicate', { qui: 'Alda' }) });
    expect(boutonDe(recrute, bruno, 'recruter').refus).toBeNull();
    expect(chargerLeRoster(roster, catalogue).map((e) => e.hero.id), 'le roster garde ses deux héros').toEqual([alda, bruno]);
  });

  it('retiré, le héros quitte le roster et son stockage, la partie intacte', () => {
    const { appel, entrees, roster, catalogue } = tableAuRoster('Alda', 'Bruno');
    const [alda, bruno] = entrees.map((e) => e.hero.id);
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    const retire = suiteDe(appel('roster', boutonDe(s, alda, 'retirer').jeu));
    expect(retire.vue.zones['groupe.roster'].map((e) => e.id)).toEqual([`roster/${bruno}`]);
    expect([retire.vue.projection.pas, retire.programmes, retire.journal], 'aucun geste de la partie').toEqual([s.vue.projection.pas, [], []]);
    expect(chargerLeRoster(roster, catalogue).map((e) => e.hero.id)).toEqual([bruno]);
    expect(erreurDe(appel('roster', { roster: { retirer: alda } })).categorie, 'un geste que l’écran n’offre plus').toBe('validation');
    expect(erreurDe(appel('roster', { roster: { oublier: bruno } })).categorie, 'ni un geste inconnu').toBe('validation');
  });

  it('exporté, le héros est remis en fichier ; importé de ce fichier, il revient au roster qui l’avait perdu', () => {
    const { appel, entrees, roster, catalogue } = tableAuRoster('Alda', 'Bruno');
    const [alda, bruno] = entrees.map((e) => e.hero.id);
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    const exporte = suiteDe(appel('roster', boutonDe(s, alda, 'exporter').jeu)) as Suite & { fichier?: { nom: string; texte: string } };
    expect(exporte.fichier).toEqual({ nom: 'wfrp4-perso-alda.json', texte: rosterExport(entrees[0]) });
    expect([exporte.vue.projection.pas, exporte.programmes, exporte.journal], 'aucun geste de la partie').toEqual([s.vue.projection.pas, [], []]);
    appel('roster', boutonDe(s, alda, 'retirer').jeu);
    const demande = suiteDe(appel('roster', s.vue.zones['groupe.import'][0].jeu)) as Suite & { choix?: boolean };
    expect(demande.choix, 'l’hôte fait choisir un fichier').toBe(true);
    expect(suiteDe(appel('roster', { roster: { importe: null } })).vue.zones['groupe.roster'].map((e) => e.id), 'le joueur renonce').toEqual([`roster/${bruno}`]);
    const importe = suiteDe(appel('roster', { roster: { importe: exporte.fichier!.texte } }));
    expect(importe.vue.zones['groupe.roster'].map((e) => e.id)).toEqual([`roster/${bruno}`, `roster/${alda}`]);
    expect(importe.vue.zones['groupe.avis']).toEqual([]);
    expect(chargerLeRoster(roster, catalogue).map((e) => e.hero), 'le héros importé est celui exporté').toEqual([entrees[1].hero, entrees[0].hero]);
  });

  it('un export qui lève en `interne` laisse à la `Suite` suivante ce que la partie avait produit avant lui', () => {
    const { appel, entrees, roster, catalogue } = tableAuRoster('Alda');
    const alda = entrees[0].hero.id;
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    const pretire = s.vue.zones['groupe.pretires'][0];
    const recrutement = pretire.elements.find((e): e is Bouton => e.type === 'bouton' && e.id.startsWith('recruter/'))!;
    let bourse = suiteDe(appel('jouer', recrutement.jeu));
    const valider = { type: 'jetValider', args: ['cascade'] };
    const gestes = () => bourse.vue.zones['fenetre.gestes'] as Bouton[];
    while (gestes().length > 1 || JSON.stringify(gestes()[0].jeu) !== JSON.stringify(valider)) bourse = drainer(appel, appel('jouer', (enFocus(bourse.vue) as Bouton).jeu)).suite;
    expect(erreurDe(appel('jouer', { suite: [valider, { type: 'inconnu' }] })).categorie, 'sa bourse de départ versée, puis un geste refusé').toBe('validation');
    retirerDuRoster(roster, catalogue, alda);
    expect(erreurDe(appel('roster', boutonDe(s, alda, 'exporter').jeu)).categorie, 'le héros exporté n’est plus au stockage').toBe('interne');
    expect(suiteDe(appel('regarder', { regard: 'tactique' })).journal.map((l) => ('entree' in l ? redigerLEntree(l.entree) : null)))
      .toEqual([expect.stringContaining(pretire.nom)]);
  });

  it('un fichier qui n’est pas un export de héros se refuse en avis, le roster intact ; un import réussi l’efface', () => {
    const { appel, entrees, roster, catalogue } = tableAuRoster('Alda');
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    const refuse = suiteDe(appel('roster', { roster: { importe: '{"kind":"autre"}' } }));
    expect(refuse.vue.zones['groupe.avis'].map((l) => [l.texte, l.ton])).toEqual([['Fichier de personnage invalide.', 'alerte']]);
    expect(chargerLeRoster(roster, catalogue).map((e) => e.hero.id)).toEqual([entrees[0].hero.id]);
    expect(suiteDe(appel('roster', { roster: { importe: rosterExport(entrees[0]) } })).vue.zones['groupe.avis']).toEqual([]);
    expect(erreurDe(appel('roster', { roster: { importe: 3 } })).categorie, 'un texte, ou null').toBe('validation');
    appel('roster', boutonDe(s, entrees[0].hero.id, 'recruter').jeu);
    appel('lancer', { lancer: campagneDeTest.id });
    expect(erreurDe(appel('roster', { roster: { importe: rosterExport(entrees[0]) } })).categorie, 'la partie lancée n’offre plus l’import').toBe('validation');
  });

  it('un roster d’un autre format est retiré, et dit tant que le groupe de cette partie se compose', () => {
    const { appel, stockage } = tableAuRoster();
    stockage.setItem(CLE, '{"version":"ancienne","heros":[]}');
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    expect(s.vue.zones['groupe.avis'].map((l) => [l.texte, l.ton])).toEqual([[t('picker.roster.retire'), 'alerte']]);
    expect(stockage.getItem(CLE), 'retiré du stockage').toBeNull();
    const pretire = s.vue.zones['groupe.pretires'][0].elements.find((x): x is Bouton => x.type === 'bouton')!;
    expect(suiteDe(appel('jouer', pretire.jeu)).vue.zones['groupe.avis'].map((l) => l.texte), 'un geste plus tard, il se dit encore').toEqual([t('picker.roster.retire')]);
    appel('quitter');
    expect(suiteDe(appel('ouvrir', { graine: 7 })).vue.zones['groupe.avis'], 'la partie suivante ne le redit pas').toEqual([]);
  });

  it('la partie lancée ne montre plus le roster, et y met à jour le héros que le noyau persiste', () => {
    const { appel, entrees, roster, catalogue } = tableAuRoster('Alda');
    const alda = entrees[0].hero.id;
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    appel('roster', boutonDe(s, alda, 'recruter').jeu);
    const lancee = suiteDe(appel('lancer', { lancer: campagneDeTest.id }));
    expect([lancee.vue.zones['groupe.roster'], lancee.vue.zones['groupe.avis']]).toEqual([[], []]);
    suiteDe(appel('jouer', { type: 'ecrireLHistorique', args: [alda, { motivation: 'sigmar' }] }));
    expect(chargerLeRoster(roster, catalogue).map((e) => [e.hero.id, e.hero.motivation, e.draft.motivation])).toEqual([[alda, 'sigmar', 'sigmar']]);
  });
});

describe('un héros du groupe rouvert dans la création (#6079)', () => {
  /** Le bouton `geste` de la carte du héros `id` du groupe. */
  const auGroupe = (s: Suite, id: string, geste: 'renvoyer' | 'modifier'): Bouton | undefined => s.vue.zones['groupe.heros'].find((e) => e.id === `heros/${id}`)!.elements
    .find((x): x is Bouton => x.type === 'bouton' && x.id === `${geste}/${id}`);
  const dansLaCreation = (s: Suite, zone: 'creation.gestes' | 'creation.corps', id: string): Bouton | undefined => (s.vue.zones[zone] as Element[]).find((e): e is Bouton => e.type === 'bouton' && e.id === id);
  type Table = ReturnType<typeof tableAuRoster>;
  /** Le groupe de la partie du pont, relu de sa sauvegarde. */
  const groupeSauve = ({ appel, stockage, catalogue }: Pick<Table, 'appel' | 'stockage' | 'catalogue'>) => {
    expect(appel('sauvegarder', { sauvegarder: 1 }).ok, 'témoin : la partie sauvée').toBe(true);
    return chargerLaSave(JSON.parse(stockage.getItem(cleDEmplacement(contenu, 1))!), catalogue).etat;
  };
  /** Chaque page de la création montrée par `s` tranchée par ses boutons jusqu'à l'engagement : un choix ouvert à sa
   *  première option libre, chaque geste du corps une fois, les Augmentations et le Destin à leur dernière option. */
  const jusquALEngagement = (appel: Table['appel'], s: Suite): Suite => {
    const joues = new Set<string>();
    for (let n = 0; !dansLaCreation(s, 'creation.gestes', 'engager') && n < 200; n++) {
      const suivante = dansLaCreation(s, 'creation.gestes', 'suivante')!;
      const choix = s.vue.zones['creation.corps'].filter((e): e is Choix => e.type === 'choix' || e.type === 'liste');
      const ouvert = choix.find((e) => !e.valeurs.some((v) => v.presse) && e.valeurs.some((v) => !v.refus));
      const bouton = s.vue.zones['creation.corps'].find((e): e is Bouton => e.type === 'bouton' && !e.presse && !e.refus && !joues.has(e.id));
      const aRepartir = choix.filter((e) => e.id.startsWith('augmentation/') || e.id === 'destin').map((e) => e.valeurs.filter((v) => !v.refus).slice(-1)[0]).find((v) => v && !v.presse);
      const geste = suivante.refus === null ? suivante : ouvert?.valeurs.find((v) => !v.refus) ?? bouton ?? aRepartir!;
      joues.add(geste.id);
      s = fenetresVidees(appel, suiteDe(appel('creation', geste.jeu)));
      if (geste === suivante) joues.clear();
    }
    return s;
  };
  /** Le héros `id` du groupe rouvert par « Modifier », renommé `nom` et engagé. */
  const editer = (appel: Table['appel'], s: Suite, id: string, nom: string): Suite => {
    const ouverte = jusquALEngagement(appel, suiteDe(appel('creation', auGroupe(s, id, 'modifier')!.jeu)));
    appel('jouer', { type: 'fenetreChoisir', args: ['creation', 'renommer', nom] });
    return suiteDe(appel('creation', dansLaCreation(ouverte, 'creation.gestes', 'engager')!.jeu));
  };
  const recruterLePretire = (appel: Table['appel'], s: Suite): Suite => fenetresVidees(appel, suiteDe(appel('jouer', recrutementDuPretire(s).jeu)));
  const recrutementDuPretire = (s: Suite): Bouton => s.vue.zones['groupe.pretires'][0].elements.find((x): x is Bouton => x.type === 'bouton')!;

  it('« Modifier », après « Renvoyer » : le héros du roster se rouvre à son brouillon exact, change de carrière et de nom, et s’engage à sa place, sa bourse et son entrée celles du brouillon', () => {
    const ouverte = tableAuRoster('Alda', 'Bruno', 'Carla', 'Dorn');
    const { appel, entrees, roster, catalogue } = ouverte;
    const ids = entrees.map((e) => e.hero.id);
    const [alda, bruno] = ids;
    let s = suiteDe(appel('ouvrir', { graine: 7 }));
    expect(ids.length, 'témoin : le groupe sera plein').toBe(contenu.tailleDuGroupe);
    for (const id of ids) s = suiteDe(appel('roster', boutonDe(s, id, 'recruter').jeu));
    const boutons = s.vue.zones['groupe.heros'][0].elements.filter((x): x is Bouton => x.type === 'bouton').slice(-2);
    expect(boutons.map((b) => [b.id, b.libelle, b.refus])).toEqual([[`renvoyer/${alda}`, 'Renvoyer', null], [`modifier/${alda}`, 'Modifier', null]]);
    const jouer = (b: Bouton | undefined): Suite => suiteDe(appel('creation', b!.jeu));
    s = jouer(auGroupe(s, alda, 'modifier'));
    expect(groupeSauve(ouverte).creation?.brouillon, 'le brouillon exact de son entrée').toEqual(entrees[0].draft);
    const enCours = auGroupe(s, bruno, 'modifier')!;
    expect(enCours.refus, 'une création à la fois').toBe(t('refus.creationDejaOuverte', { siege: t('party.seat.host') }));
    expect(erreurDe(appel('creation', enCours.jeu))).toEqual({ categorie: 'regle', message: enCours.refus });

    s = jouer(dansLaCreation(s, 'creation.gestes', 'suivante'));
    const carrieres = s.vue.zones['creation.corps'].find((e): e is Choix => (e.type === 'choix' || e.type === 'liste') && e.id === 'carriere')!;
    s = jouer(carrieres.valeurs.find((v) => !v.presse && !v.refus));
    jusquALEngagement(appel, s);
    s = suiteDe(appel('jouer', { type: 'fenetreChoisir', args: ['creation', 'renommer', 'Alda la Jeune'] }));
    const { brouillon } = groupeSauve(ouverte).creation!;
    expect([brouillon.label, brouillon.careerId === entrees[0].draft.careerId], 'témoin : le nom et la carrière changés').toEqual(['Alda la Jeune', false]);
    s = jouer(dansLaCreation(s, 'creation.gestes', 'engager'));

    expect(s.vue.zones['groupe.heros'].map((e) => [e.id, e.nom]), 'au même id, à la même place').toEqual(entrees.map((e) => [`heros/${e.hero.id}`, e.hero.id === alda ? 'Alda la Jeune' : e.hero.label]));
    expect(s.vue.zones['creation.titre'], 'la création fermée').toEqual([]);
    const entree = chargerLeRoster(roster, catalogue).filter((e) => e.hero.id === alda);
    expect([chargerLeRoster(roster, catalogue).length, entree.length, entree[0].draft]).toEqual([4, 1, brouillon]);
    const [heros] = groupeSauve(ouverte).party;
    expect([heros.career, toBrass(bourseOf(heros))]).toEqual([brouillon.careerId, toBrass(bourseOf(entree[0].hero)) + toBrass(entree[0].wealth)]);
  });

  it('un pré-tiré, sans entrée de roster, se rouvre à ce que son héros rend : son nom, son espèce, sa carrière', () => {
    poserLesPretires();
    const ouverte = tableAuRoster();
    const { appel } = ouverte;
    const id = idDuPretire(PRETIRE_DE_TEST.id);
    let s = suiteDe(appel('ouvrir', { graine: 7 }));
    s = recruterLePretire(appel, s);
    s = suiteDe(appel('creation', auGroupe(s, id, 'modifier')!.jeu));
    expect(s.vue.zones['creation.titre'], 'la création montrée').toHaveLength(1);
    const c = groupeSauve(ouverte).creation!;
    expect([c.entree, c.brouillon.label, c.brouillon.speciesId, c.brouillon.careerId], 'à engager sous un id de l’entropie, jamais celui du pré-tiré')
      .toEqual([{ idDeLEntree: expect.stringMatching(new RegExp(`^${prefixeDId(GENRE_DU_HEROS)}`)), heroId: id }, PRETIRE_DE_TEST.label, 'halflings', 'herboriste']);
  });

  it('un pré-tiré édité et le pré-tiré d’origine : un doublon dans la même partie, deux héros dans une partie neuve, où rien de l’un n’atteint l’autre', () => {
    poserLesPretires();
    const ouverte = tableAuRoster();
    const { appel, roster, catalogue } = ouverte;
    const id = idDuPretire(PRETIRE_DE_TEST.id);
    const entreesDuRoster = () => chargerLeRoster(roster, catalogue).map((e) => [e.hero.id, e.hero.label, e.hero.motivation, e.draft.label]);
    let s = editer(appel, recruterLePretire(appel, suiteDe(appel('ouvrir', { graine: 7 }))), id, 'Édité');
    const [membre] = groupeSauve(ouverte).party;
    const entree = membre.idDeRoster!;
    const ecrites = [[entree, 'Édité', membre.motivation, 'Édité']];
    expect([membre.id, membre.label, entreesDuRoster()]).toEqual([id, 'Édité', ecrites]);
    expect([recrutementDuPretire(s).refus, boutonDe(s, entree, 'recruter').refus]).toEqual(Array(2).fill(t('refus.partyDuplicate', { qui: 'Édité' })));

    appel('quitter');
    s = recruterLePretire(appel, suiteDe(appel('ouvrir', { graine: 8 })));
    expect(boutonDe(s, entree, 'recruter').refus).toBeNull();
    s = suiteDe(appel('roster', boutonDe(s, entree, 'recruter').jeu));
    expect(s.vue.zones['groupe.heros'].map((e) => [e.id, e.nom])).toEqual([[`heros/${id}`, PRETIRE_DE_TEST.label], [`heros/${entree}`, 'Édité']]);
    for (const [heros, nom] of [[id, PRETIRE_DE_TEST.label], [entree, 'Édité']]) {
      suiteDe(appel('creation', auGroupe(s, heros, 'modifier')!.jeu));
      const c = groupeSauve(ouverte).creation!;
      expect([c.brouillon.label, 'idDeLEntree' in c.entree && c.entree.idDeLEntree === entree], `« Modifier » sur ${nom}`).toEqual([nom, heros === entree]);
      s = suiteDe(appel('creation', { creation: null }));
    }
    appel('lancer', { lancer: campagneDeTest.id });
    suiteDe(appel('jouer', { type: 'ecrireLHistorique', args: [id, { motivation: 'sigmar' }] }));
    expect(entreesDuRoster(), 'le pré-tiré persisté en partie n’écrit pas l’entrée de l’édité').toEqual(ecrites);
  });

  it('l’entrée d’un héros du groupe retirée, puis le héros édité : sa nouvelle entrée se refuse comme doublon', () => {
    const ouverte = tableAuRoster('Alda');
    const { appel, entrees, roster, catalogue } = ouverte;
    const alda = entrees[0].hero.id;
    let s = suiteDe(appel('roster', boutonDe(suiteDe(appel('ouvrir', { graine: 7 })), alda, 'recruter').jeu));
    s = suiteDe(appel('roster', boutonDe(s, alda, 'retirer').jeu));
    s = editer(appel, s, alda, 'Alda la Jeune');
    const [entree] = chargerLeRoster(roster, catalogue).map((e) => e.hero.id);
    expect(groupeSauve(ouverte).party.map((h) => [h.id, h.idDeRoster]), 'témoin : une entrée neuve, que le héros désigne').toEqual([[alda, entree]]);
    const refus = t('refus.partyDuplicate', { qui: 'Alda la Jeune' });
    expect(boutonDe(s, entree, 'recruter').refus).toBe(refus);
    expect(erreurDe(appel('roster', { roster: { recruter: entree } }))).toEqual({ categorie: 'regle', message: refus });

    s = suiteDe(appel('roster', boutonDe(s, entree, 'retirer').jeu));
    editer(appel, s, alda, 'Alda l’Aînée');
    expect(chargerLeRoster(roster, catalogue).map((e) => [e.hero.id, e.hero.label]), 'réédité, il garde l’id de son entrée retirée').toEqual([[entree, 'Alda l’Aînée']]);
  });

  it('l’ancienne entrée ré-importée pendant l’édition : le héros désigne l’entrée que son engagement écrit', () => {
    const ouverte = tableAuRoster('Alda');
    const { appel, entrees, roster, catalogue } = ouverte;
    const alda = entrees[0].hero.id;
    let s = suiteDe(appel('roster', boutonDe(suiteDe(appel('ouvrir', { graine: 7 })), alda, 'recruter').jeu));
    s = suiteDe(appel('roster', boutonDe(s, alda, 'retirer').jeu));
    s = suiteDe(appel('creation', auGroupe(s, alda, 'modifier')!.jeu));
    appel('roster', { roster: { importe: rosterExport(entrees[0]) } });
    s = jusquALEngagement(appel, s);
    appel('jouer', { type: 'fenetreChoisir', args: ['creation', 'renommer', 'Alda la Jeune'] });
    s = suiteDe(appel('creation', dansLaCreation(s, 'creation.gestes', 'engager')!.jeu));
    const [{ idDeRoster }] = groupeSauve(ouverte).party;
    expect(chargerLeRoster(roster, catalogue).map((e) => [e.hero.id, e.hero.label])).toEqual([[alda, 'Alda'], [idDeRoster, 'Alda la Jeune']]);
    for (const id of [alda, idDeRoster!]) expect(boutonDe(s, id, 'recruter').refus, id).toBe(t('refus.partyDuplicate', { qui: 'Alda la Jeune' }));
  });

  it('la partie en cours, la carte n’offre plus « Modifier », et le geste se refuse', () => {
    const { appel, entrees } = tableAuRoster('Alda');
    const alda = entrees[0].hero.id;
    let s = suiteDe(appel('ouvrir', { graine: 7 }));
    s = suiteDe(appel('roster', boutonDe(s, alda, 'recruter').jeu));
    const { jeu } = auGroupe(s, alda, 'modifier')!;
    s = drainer(appel, appel('lancer', { lancer: campagneDeTest.id })).suite;
    expect(auGroupe(s, alda, 'modifier')).toBeUndefined();
    expect(erreurDe(appel('creation', jeu)).categorie).toBe('validation');
  });
});
