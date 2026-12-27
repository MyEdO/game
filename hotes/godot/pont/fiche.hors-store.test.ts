/**
 * LA FICHE D'UN COMBATTANT PAR LE PONT (#3328, #3678) : la fiche se montre en statbloc, comme l'Atelier des PNJ
 * (PR #3633) : la tête de son porteur (son nom, son espèce et sa carrière, ses Blessures, ses Points s'il en a, ses
 * États), son profil (Mouvement, Caractéristiques, Blessures), une section en bandeau par partie non vide (Attaques,
 * Armure, Traits, Mutations, Compétences, Talents, Sorts, Prières, Possessions), chaque terme sa description au
 * survol, puis la source de son profil. Chaque héros du groupe est un bouton qui ouvre la sienne ; tout combattant en
 * combat a la sienne. Une possession s'y choisit et dit ses gestes ; elle s'ouvre et se ferme sans toucher la partie.
 * Chaque terme qui désigne une entrée du Codex la renvoie (#4020) : sa puce pressée, ou le bouton de l'arme et de la
 * possession choisie, ouvre le Compendium sur elle, instance comprise.
 */
import { describe, it, expect } from 'vitest';
import { drainer, erreurDe, ficheDuHeros, sectionDeLaFiche, suiteDe, table, enFocus } from './pont.testkit';
import { type Suite } from './pont';
import { clicDuCombattant } from '../../../src/hote/projection';
import type { Bouton, Choix, Entite, Jeu, Puce } from '../../../src/hote/elements';
import { nu } from '../../../src/hote/ficheDePnj';
import type { ZonesDuCompendium } from '../../../src/hote/compendium';
import { cleDEmplacement } from '../../../src/hote/sauvegardes';
import { contenu as contenuDeTest } from '../../../src/scenes/fixtures/contenuDuCommun';
import { findCreatureById, findSpellById, findTalentById, findTraitById, sourceRefLabel } from '../../../src/data';

const { appel, stockage } = table();

/** La description d'une entrée du catalogue ; son absence fait échouer le test. */
const descDe = (entree: { id: string; desc?: string } | undefined): string => {
  if (entree?.desc === undefined) throw new Error(`entrée sans description : ${entree?.id ?? 'introuvable'}`);
  return entree.desc;
};

/** Les puces de la section `id` de la fiche ouverte. */
const puces = (s: Suite, id: string): Puce[] => sectionDeLaFiche(s.vue, id) as Puce[];
/** Les armes de la section Attaques d'une suite, chacune une entité. */
const armes = (s: Suite): Entite[] => sectionDeLaFiche(s.vue, 'attaques') as Entite[];

/** Le nom que la fiche du Compendium donne à l'entrée que renvoie le jeu `jeu` d'un terme, ouvert sur elle comme
 *  l'hôte l'ouvre (`{ ouvrir }`, sa cible) : un terme de la fiche s'ouvre au volet (`{ fiche }`), dont le renvoi la
 *  rejoint ; `null` pour un jeu qui ne renvoie pas au Compendium. */
const ouvertSur = (jeu: Jeu | null): string | null => {
  if (jeu !== null && 'fiche' in jeu && jeu.fiche?.objet !== undefined) {
    const [volet] = suiteDe(appel('fiche', jeu)).vue.zones['fiche.objet'];
    return ouvertSur(volet?.elements.find((e): e is Bouton => e.type === 'bouton' && e.id === 'renvoi')?.jeu ?? null);
  }
  if (jeu === null || !('compendium' in jeu) || jeu.compendium?.geste !== 'suivre') return null;
  const { geste: _, ...cible } = jeu.compendium;
  const r = appel('compendium', { ouvrir: true, ...cible });
  expect(r.ok, JSON.stringify(r).slice(0, 300)).toBe(true);
  return (r as unknown as { zones: ZonesDuCompendium }).zones['compendium.fiche'][0].nom;
};

/** Les zones de la fiche d'une suite. */
const zonesDeLaFiche = (s: Suite) => (['fiche.porteur', 'fiche.gestes', 'fiche.profil', 'fiche.sections', 'fiche.source', 'fiche.objet'] as const).map((z) => s.vue.zones[z]);

/** Les héros du groupe du dôme. */
const HEROS = ['Ilyanwe la Voilée', 'Berta'];

describe('la fiche d’un porteur par le pont', () => {
  it('ouverte par le bouton d’un héros : sa tête, son profil, ses sections, une possession choisie, puis fermée', () => {
    const { suite: debut } = drainer(appel, appel('demarrer', { scenario: 'dome', graine: 7 }));
    expect(debut.vue.zones['groupe.heros'], 'en combat, aucune carte de héros : l’ordre du tour les porte').toEqual([]);
    const rangs = debut.vue.zones['combat.ordre'].filter((r): r is Entite => r.type === 'entite');
    expect(rangs.map((r) => r.nom), 'les héros du groupe ont leur rang').toEqual(expect.arrayContaining(HEROS));
    expect(rangs.some((r) => r.ton === 'echec'), 'témoin : un adversaire a son rang').toBe(true);
    const fiches = rangs.map((r) => r.elements.filter((e): e is Bouton => e.type === 'bouton').map((b) => [b.id, b.jeu]));
    expect(fiches, 'chaque rang, héros comme adversaire, porte le bouton qui ouvre la fiche de son combattant, d’id propre au rang')
      .toEqual(rangs.map((r) => {
        const id = r.id.slice(r.id.indexOf('/') + 1);
        return [[r.id.startsWith('suite/') ? `fiche/suite/${id}` : `fiche/${id}`, { fiche: { porteur: id } }]];
      }));
    expect(HEROS.some((h) => ficheDuHeros(debut.vue, h).presse), 'aucune fiche ouverte').toBe(false);
    expect(zonesDeLaFiche(debut), 'sans fiche, ses zones sont vides').toEqual([[], [], [], [], [], []]);

    let s = suiteDe(appel('fiche', ficheDuHeros(debut.vue, 'Ilyanwe la Voilée').jeu));
    expect(s.vue.projection.pas, 'ouvrir la fiche ne joue aucun geste de la partie').toBe(debut.vue.projection.pas);
    expect(ficheDuHeros(s.vue, 'Ilyanwe la Voilée').presse, 'le héros de la fiche ouverte est pressé').toBe(true);
    const [heros] = s.vue.zones['fiche.porteur'];
    expect(heros.nom).toBe('Ilyanwe la Voilée');
    expect(heros.elements.some((e) => e.id === 'bourse'), 'un héros du groupe a sa bourse').toBe(true);
    const identite = heros.elements.filter((e): e is Puce => e.type === 'puce' && ['espece', 'carriere'].includes(e.id));
    expect(identite.map((p) => [p.id, p.libelle, ouvertSur(p.jeu)]), 'son espèce et sa carrière, chacune en puce qui s’ouvre au volet, d’où le Compendium s’ouvre sur elle, sous le nom qu’il lui donne')
      .toEqual([['espece', 'Hauts elfes', 'Hauts elfes'], ['carriere', 'Sorcière', 'Sorcière']]);
    const points = Object.fromEntries(heros.elements.filter((e): e is Puce => e.type === 'puce' && !identite.includes(e)).map((p) => [p.libelle, p.valeur]));
    expect(points, 'ses Points de Destin, de Chance, de Résilience et de Détermination, sa bourse et ses PX').toEqual({ Destin: '4', Chance: '4', 'Résilience': '3', 'Détermination': '3', Bourse: expect.stringMatching(/\S/), PX: expect.stringMatching(/^\d+$/) });
    const pb = s.vue.projection.combat!.voisins.liste.find((c) => c.id === heros.id)!.pb;
    expect(heros.elements.find((e) => e.id === 'blessures'), 'ses Blessures en jauge').toMatchObject({ type: 'jauge', courant: pb[0], max: pb[1] });
    expect(s.vue.zones['fiche.gestes'].map((b) => b.libelle), 'sa fermeture').toEqual(['Fermer']);

    const profil = s.vue.zones['fiche.profil'];
    expect(profil.map((p) => p.libelle), 'son profil, une colonne par puce').toEqual(['M', 'CC', 'CT', 'F', 'E', 'I', 'Ag', 'Dex', 'Int', 'FM', 'Soc', 'B']);
    expect(profil.map((p) => p.detail), 'le nom de chaque colonne au survol')
      .toEqual(['Mouvement', 'Capacité de Combat', 'Capacité de Tir', 'Force', 'Endurance', 'Initiative', 'Agilité', 'Dextérité', 'Intelligence', 'Force Mentale', 'Sociabilité', 'Blessures']);
    expect(profil.every((p) => Number(p.valeur) > 0), 'chacune sa valeur').toBe(true);
    expect(profil[profil.length - 1].valeur, 'ses Blessures à leur maximum').toBe(String(pb[1]));
    expect(profil.map((p) => ouvertSur(p.jeu)), 'chaque colonne s’ouvre au volet, d’où le Compendium s’ouvre sur sa Caractéristique')
      .toEqual(['Mouvement', 'Capacité de Combat', 'Capacité de Tir', 'Force', 'Endurance', 'Initiative', 'Agilité', 'Dextérité', 'Intelligence', 'Force Mentale', 'Sociabilité', 'Blessure']);
    expect(heros.elements.some((e) => e.id === 'renvoi'), 'un héros n’instancie aucune créature du bestiaire').toBe(false);
    expect(profil.map((p) => p.jeu), 'chaque colonne, pressée, ouvre la fiche sur elle').toEqual(profil.map((p) => ({ fiche: { porteur: heros.id, objet: p.id } })));

    expect(s.vue.zones['fiche.sections'].map((e) => e.nom), 'chaque section non vide, dans l’ordre du statbloc').toEqual(['Attaques', 'Compétences', 'Talents', 'Sorts', 'Possessions', 'Parcours']);
    const competences = puces(s, 'competences').filter((p) => /^\d+$/.test(p.valeur ?? ''));
    expect(competences.length, 'chacune de ses Compétences, une par spécialisation').toBe(18);
    expect(competences.map((p) => p.libelle), 'par nom').toEqual(competences.map((p) => p.libelle).sort((a, b) => a.localeCompare(b, 'fr')));
    expect(competences.every((p) => /^\d+$/.test(p.valeur!) && /^\S+ \d+ \+ \d+$/.test(p.detail!)), 'la valeur de son Test, sa Caractéristique et ses Augmentations au survol').toBe(true);
    const hast = competences.find((p) => p.libelle === "Corps à corps (Armes d'hast)")!;
    expect([hast.jeu, ouvertSur(hast.jeu)], 'une Compétence s’ouvre au volet, d’où le Compendium s’ouvre sur son entrée, sa Spécialisation en instance')
      .toEqual([{ fiche: { porteur: heros.id, objet: hast.id } }, hast.libelle]);
    const [baton] = armes(s);
    expect(baton.nom, 'une arme, une entité qui la nomme').toBe('Bâton de combat');
    const termes = baton.elements.filter((e): e is Puce => e.type === 'puce');
    expect(termes[0], 'la valeur de son Test, celle de la Compétence qui l’emploie').toMatchObject({ id: 'test', libelle: 'Test', valeur: hast.valeur });
    expect(termes.slice(1).map((p) => [p.libelle, ouvertSur(p.jeu)]), 'ses Dégâts résolus, son Allonge, ses Atouts et Défauts, chacun en puce ; chaque Atout et Défaut ouvre le Compendium sur lui')
      .toEqual([[expect.stringMatching(/^Dégâts \+BF\+\d+ \(\d+\)$/), null], [expect.stringMatching(/^Allonge /), null], ['Assommante', 'Assommante'], ['Défensive', 'Défensive']]);
    const renvoiDuBaton = baton.elements.find((e): e is Bouton => e.type === 'bouton' && e.id === 'renvoi');
    expect([renvoiDuBaton?.libelle, ouvertSur(renvoiDuBaton?.jeu ?? null)], 'son bouton ouvre le Compendium sur l’arme du catalogue').toEqual(['Compendium', 'Bâton de combat']);
    const perspicace = puces(s, 'talents').find((p) => p.libelle === 'Perspicace');
    expect(perspicace?.detail, 'un Talent se nomme ; sa description au survol').toBe(descDe(findTalentById('perspicace')));
    expect(ouvertSur(perspicace!.jeu), 'pressé, il s’ouvre au volet, d’où le Compendium s’ouvre sur son entrée').toBe('Perspicace');
    const arcanes = puces(s, 'talents').find((p) => p.libelle === 'Magie des Arcanes (Feu)')!.detail!;
    expect(descDe(findTalentById('magie-des-arcanes')).startsWith(arcanes.replace(/…$/, '')), 'une description longue : son premier paragraphe, coupé au mot').toBe(true);
    expect(arcanes.length <= 300 && !arcanes.includes('\n'), 'qui se lit d’un coup d’œil').toBe(true);
    const flechette = puces(s, 'sorts').find((p) => p.libelle === 'Fléchette');
    expect(flechette?.detail, 'un sort se nomme ; sa description au survol').toBe(nu(findSpellById('flechette')!.desc!));
    expect(ouvertSur(flechette!.jeu), 'pressé, il s’ouvre au volet, d’où le Compendium s’ouvre sur son entrée').toBe('Fléchette');
    expect(s.vue.zones['fiche.source'], 'un héros n’a pas de profil sourcé').toEqual([]);

    const possessions = sectionDeLaFiche(s.vue, 'possessions') as Bouton[];
    expect(possessions.every((b) => b.type === 'bouton' && !b.presse), 'chaque possession est un bouton ; aucune choisie').toBe(true);
    const batonPossede = possessions.find((b) => b.libelle === 'Bâton de combat')!;
    const libelles = possessions.map((b) => b.libelle);
    expect(libelles.indexOf('Bâton de combat'), 'les possessions équipées d’abord').toBeLessThan(libelles.indexOf('Parchemin ×7'));
    expect(possessions.map((b) => b.libelle), 'les possessions pareilles comptées ensemble').toContain('Parchemin ×7');
    expect(s.vue.zones['fiche.objet'], 'aucune possession choisie, rien n’en est dit').toEqual([]);
    s = suiteDe(appel('fiche', batonPossede.jeu));
    expect(s.vue.projection.pas, 'choisir une possession ne joue aucun geste de la partie').toBe(debut.vue.projection.pas);
    expect((sectionDeLaFiche(s.vue, 'possessions') as Bouton[]).filter((b) => b.presse).map((b) => b.libelle), 'la choisie est pressée').toEqual(['Bâton de combat']);
    const [objet] = s.vue.zones['fiche.objet'];
    expect([objet.nom, objet.ton], 'la possession choisie se nomme, au ton d’une équipée').toEqual(['Bâton de combat', 'reussite']);
    const gestes = objet.elements.filter((e): e is Bouton | Choix => e.type === 'bouton' || e.type === 'liste');
    expect(gestes.map((g) => [g.id, g.libelle]), 'son renvoi au Compendium ; une arme se tient dans une main du set actif, se range dans un sac où elle tient, se donne à un héros à ses côtés, se pose au sol')
      .toEqual([['renvoi', 'Compendium'], ['main', 'Main principale'], ['secondaire', 'Main secondaire'], ['ranger', 'Ranger dans'], ['donner', 'Donner à'], ['poser', 'Poser au sol']]);
    expect(ouvertSur((gestes[0] as Bouton).jeu), 'qui ouvre le Compendium sur l’objet du catalogue qu’elle instancie').toBe('Bâton de combat');
    expect((gestes.find((g) => g.id === 'main') as Bouton | undefined)?.presse, 'la main qui la tient pressée').toBe(true);
    expect(gestes.slice(1).every((g) => g.refus === 'En combat, l’équipement se gère depuis la barre d’action.'), 'en combat, chacun de ses gestes refusé, sa raison dite').toBe(true);

    const avance = drainer(appel, appel('jouer', enFocus(debut.vue)!.jeu)).suite;
    expect(avance.vue.zones['fiche.objet'][0]?.nom, 'la fiche reste ouverte, sa possession choisie, quand la partie avance').toBe('Bâton de combat');

    s = suiteDe(appel('fiche', avance.vue.zones['fiche.gestes'].find((b) => b.id === 'fermer')!.jeu));
    expect(zonesDeLaFiche(s), 'fermée, ses zones se vident').toEqual([[], [], [], [], [], []]);
    s = suiteDe(appel('fiche', ficheDuHeros(s.vue, 'Berta').jeu));
    expect(s.vue.zones['fiche.porteur'][0].nom, 'le bouton d’un autre héros ouvre sa fiche').toBe('Berta');
    s = suiteDe(appel('fiche', ficheDuHeros(s.vue, 'Berta').jeu));
    expect(s.vue.zones['fiche.porteur'], 'son bouton pressé la ferme').toEqual([]);
  });

  it('la fiche d’un adversaire : sans Points, ses Attaques, son Armure, ses Traits, ses Talents accordés, la source de son profil', () => {
    const s = suiteDe(appel('fiche', { fiche: { porteur: 'enemy-enc-dome-1' } }));
    const [orc] = s.vue.zones['fiche.porteur'];
    const rang = s.vue.zones['combat.ordre'].find((r): r is Entite => r.type === 'entite' && r.id.endsWith('/enemy-enc-dome-1'));
    expect([orc.nom, orc.nom.length > 0], 'la fiche nomme son porteur comme son rang dans l’ordre du tour').toEqual([rang?.nom, true]);
    expect(orc.elements.some((e) => e.id === 'bourse'), 'un adversaire n’a pas de bourse').toBe(false);
    expect(orc.elements.map((e) => e.id).filter((id) => ['espece', 'carriere'].includes(id) || id.startsWith('reserve/')), 'ni espèce, ni carrière, ni Points pour une créature').toEqual([]);
    expect(HEROS.some((h) => ficheDuHeros(s.vue, h).presse), 'aucun héros pressé').toBe(false);
    expect(s.vue.zones['fiche.sections'].map((e) => e.nom), 'chaque section non vide, dans l’ordre du statbloc').toEqual(['Attaques', 'Armure', 'Traits', 'Talents']);
    expect(puces(s, 'talents').map((p) => p.libelle), 'le Trait Vision nocturne accorde le Talent homonyme (LDB 85 l.429)').toEqual(['Vision nocturne']);
    expect(armes(s).map((a) => [a.nom, ...(a.elements as Puce[]).map((p) => [p.libelle, p.valeur])]), 'une arme : la valeur de son Test, ses Dégâts résolus')
      .toEqual([['Arme', ['Test', '35'], ['Dégâts +8 (8)', null]]]);
    expect(puces(s, 'armure').map((p) => [p.libelle, p.valeur])[0], 'les PA de chaque localisation qui en porte').toEqual(['Tête', '3']);
    const belliqueux = puces(s, 'traits').find((p) => p.libelle === 'Belliqueux');
    expect(belliqueux?.detail, 'un Trait se nomme ; sa description au survol').toBe(descDe(findTraitById('belliqueux')));
    expect(ouvertSur(belliqueux!.jeu), 'pressé, il s’ouvre au volet, d’où le Compendium s’ouvre sur son entrée').toBe('Belliqueux');
    const source = findCreatureById('orc')!.source;
    expect(s.vue.zones['fiche.source'].map((p) => [p.libelle, p.jeu]), 'la source du profil dont il est l’instance, qui renvoie à son livre, sa page en instance')
      .toEqual([[`Profil : ${sourceRefLabel(source)}`, { compendium: { geste: 'suivre', categorie: 'books', id: source.book, instance: sourceRefLabel(source) } }]]);
    const renvoi = orc.elements.find((e): e is Bouton => e.type === 'bouton' && e.id === 'renvoi');
    expect([renvoi?.libelle, ouvertSur(renvoi?.jeu ?? null)], 'son bouton ouvre le Compendium sur la créature du bestiaire dont il est l’instance').toEqual(['Compendium', findCreatureById('orc')!.label]);
  });

  it('refuse un porteur inconnu, une chose que la fiche n’ouvre pas et une entrée hors de sa forme', () => {
    const s = suiteDe(appel('fiche', { fiche: { porteur: 'sorciere' } }));
    expect(erreurDe(appel('fiche', { fiche: { porteur: 'personne' } })), 'le refus nomme les combattants à fiche')
      .toMatchObject({ categorie: 'validation', message: expect.stringContaining('sorciere, protegee') });
    expect(erreurDe(appel('fiche', { fiche: { heros: 'sorciere' } })).categorie).toBe('validation');
    expect(erreurDe(appel('fiche', {})).categorie).toBe('validation');
    expect(erreurDe(appel('fiche', { fiche: { porteur: 'sorciere', objet: 'personne' } })), 'le refus dit ce que l’objet doit être')
      .toMatchObject({ categorie: 'validation', message: expect.stringContaining('une chose que la fiche ouvre') });
    const [possession] = sectionDeLaFiche(s.vue, 'possessions') as Bouton[];
    const [competence] = puces(s, 'competences');
    expect([possession.jeu, competence.jeu].map((jeu) => appel('fiche', jeu).ok), 'une possession, une Compétence : chacune s’ouvre').toEqual([true, true]);
  });

  it('hors combat, la case d’un PNJ en vue ouvre son statbloc sans jouer de geste', () => {
    appel('quitter');
    const { appel: explorer } = table();
    let { suite: debut } = drainer(explorer, explorer('demarrer', { scenario: 'dialogue-multi', graine: 7 }));
    while (debut.vue.projection.fenetre) {
      ({ suite: debut } = drainer(explorer, explorer('jouer', enFocus(debut.vue)!.jeu)));
    }
    expect(debut.vue.projection.combat).toBeNull();
    const porteur = debut.vue.occupants['5,3,0'];
    expect(porteur).toBe('gustav');
    expect(debut.vue.champ, 'le clic du champ est disponible en exploration').not.toBeNull();
    expect(clicDuCombattant(debut.vue, porteur), 'le clic de combat ne se joue pas en exploration').toBeNull();
    const ouverte = suiteDe(explorer('fiche', { fiche: { porteur } }));
    expect(ouverte.vue.projection.pas).toBe(debut.vue.projection.pas);
    expect(ouverte.vue.zones['fiche.porteur'].map((p) => p.nom)).toEqual(['Gustav']);
    expect(ouverte.vue.zones['fiche.profil'].map((p) => p.id)).toEqual(expect.arrayContaining(['profil/m', 'profil/b']));
    expect(ouverte.vue.zones['fiche.source'].map((p) => p.libelle)).toEqual([
      `Profil : ${sourceRefLabel(findCreatureById('humain')!.source)}`,
    ]);
    const fermee = suiteDe(explorer('fiche', ouverte.vue.zones['fiche.gestes'][0].jeu));
    expect(zonesDeLaFiche(fermee)).toEqual([[], [], [], [], [], []]);
    explorer('quitter');
    drainer(explorer, explorer('demarrer', { scenario: 'porte-close', graine: 7 }));
    expect(erreurDe(explorer('fiche', { fiche: { porteur } })).categorie).toBe('validation');
    explorer('quitter');
  });

  it('hors combat, un brigand embusqué reste absent des occupants et sa fiche est refusée', () => {
    const { appel: explorer } = table();
    try {
      const { suite } = drainer(explorer, explorer('demarrer', { scenario: 'poursuite-terrestre', graine: 1 }));
      const brigand = 'enemy-enc-rattrapage-0';
      expect(suite.vue.projection.combat).toBeNull();
      expect(Object.values(suite.vue.occupants)).not.toContain(brigand);
      const inconnu = erreurDe(explorer('fiche', { fiche: { porteur: 'personne' } }));
      expect(erreurDe(explorer('fiche', { fiche: { porteur: brigand } }))).toEqual(inconnu);
    } finally {
      explorer('quitter');
    }
  });

  it('chaque État du porteur, en puce, s’ouvre au volet, d’où le Compendium s’ouvre sur lui', () => {
    appel('quitter');
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    appel('jouer', s.vue.zones['groupe.pretires'][0].elements.find((x): x is Bouton => x.type === 'bouton')!.jeu);
    expect(appel('sauvegarder', { sauvegarder: 1 }).ok).toBe(true);
    appel('quitter');
    const save = JSON.parse(stockage.getItem(cleDEmplacement(contenuDeTest, 1))!);
    save.data.party[0].conditions = [{ id: 'a-terre', value: 1 }];
    stockage.setItem(cleDEmplacement(contenuDeTest, 1), JSON.stringify(save));
    const charge = suiteDe(appel('charger', { charger: 1 }));
    const [porteur] = suiteDe(appel('fiche', ficheDuHeros(charge.vue, 0).jeu)).vue.zones['fiche.porteur'];
    const etat = porteur.elements.find((e): e is Puce => e.type === 'puce' && e.id === 'etat/a-terre');
    expect([etat?.libelle, etat?.ton, etat?.jeu], 'l’État en alerte, qui s’ouvre au volet')
      .toEqual(['À Terre', 'alerte', { fiche: { porteur: porteur.id, objet: 'etat/a-terre' } }]);
    const nom = ouvertSur(etat!.jeu);
    appel('quitter');
    expect(nom, 'son volet ouvre le Compendium sur son entrée').toBe('À Terre');
  });

  it('hors combat, la bête d’un héros du groupe s’ouvre par le bouton de sa ligne et de son dossier ; celle d’une compagnie absente est refusée', () => {
    appel('quitter');
    const s = suiteDe(appel('ouvrir', { graine: 7 }));
    appel('jouer', s.vue.zones['groupe.pretires'][0].elements.find((x): x is Bouton => x.type === 'bouton')!.jeu);
    expect(appel('sauvegarder', { sauvegarder: 1 }).ok).toBe(true);
    appel('quitter');
    const save = JSON.parse(stockage.getItem(cleDEmplacement(contenuDeTest, 1))!);
    const bete = (uid: string, ownerId: string) => ({ uid, nature: 'bete', ownerId, label: 'Goupil', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'chien' } });
    save.data.possessions = [bete('pos-chien', save.data.party[0].id), bete('pos-absente', 'personne')];
    stockage.setItem(cleDEmplacement(contenuDeTest, 1), JSON.stringify(save));
    try {
      const charge = suiteDe(appel('charger', { charger: 1 }));
      const maitre = suiteDe(appel('fiche', ficheDuHeros(charge.vue, 0).jeu));
      const ligne = (sectionDeLaFiche(maitre.vue, 'possessions') as Entite[]).find((e) => e.id === 'bien/pos-chien')!;
      const boutonDe = (e: Entite, id: string) => e.elements.find((b): b is Bouton => b.type === 'bouton' && b.id === id)!;
      const dossier = suiteDe(appel('fiche', boutonDe(ligne, 'dossier/pos-chien').jeu)).vue.zones['fiche.objet'][0];
      const gestes = dossier.elements.find((e): e is Entite => e.type === 'entite' && e.id === 'gestes')!;
      for (const e of [ligne, gestes]) {
        expect(suiteDe(appel('fiche', boutonDe(e, 'fiche/pos-chien').jeu)).vue.zones['fiche.porteur'].map((p) => [p.id, p.nom])).toEqual([['pos-chien', 'Goupil']]);
      }
      const refus = erreurDe(appel('fiche', { fiche: { porteur: 'pos-absente' } }));
      expect(refus).toEqual(erreurDe(appel('fiche', { fiche: { porteur: 'inconnu' } })));
      expect(refus.message, 'le refus nomme la bête qui s’ouvre').toContain('pos-chien');
      expect(refus.message).not.toContain('pos-absente');
    } finally {
      appel('quitter');
    }
  });
});
