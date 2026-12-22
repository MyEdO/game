/** Les gestes d'une rencontre : ses camps lus en lignes, un nombre réglé, un camp et un terrain changés, une bande tirée
 *  puis retirée sans toucher aux pions du MJ, la mesure dite, et la rencontre composée jouée. MyEdO/game#7507 */
import { describe, expect, it } from 'vitest';
import { lireLesPaquets } from '../../../scripts/source/projetLivre.mjs';
import { plateauxDesProjets } from '../../../src/hote/plateauxDesProjets';
import { chebyshev, editer, type GesteDEdition } from '../../../src/noyau';
import { editionDeLaRencontre, mesurerLaRencontre, nomme, personnageDuProfil, sceneEditee, valeurDuPersonnage, varie, type Scene } from '../atelier';
import { rencontreNeuve, type RencontreGardee } from '../mesPnj';
import { ajouter, changerDeCamp, changerDeTerrain, DANGERS, lireLaMesure, lireLaRencontre, numerote, reglerLeNombre, tirer } from '../rencontres';
import { candidatsDuMilieu, valeurDUnGroupeNeuf } from '../tirage';

const GOBELIN = personnageDuProfil('gobelin');
const OTTO = nomme(GOBELIN, 'Otto le Borgne');
const LIEU = 'foret';
const scenes = plateauxDesProjets(lireLesPaquets()).flatMap((p) => p.plateaux.map((x) => x.scene));
/** Trois plateaux de trois tailles. */
const plateaux = ['ruines', 'plateau-auberge', 'cote-arche-des-fougeres'].map((id) => scenes.find((s) => s.id === id)!);
const vide = () => rencontreNeuve('Essai');
const surLePlateau = (scene: Scene): RencontreGardee => ({ nom: 'Essai', scene, combat: null });

/** `r` après les gestes `gestes` du MJ à l'éditeur du plateau. */
const aLEditeur = (r: RencontreGardee, ...gestes: GesteDEdition[]): RencontreGardee => ({ ...r, scene: sceneEditee(gestes.reduce(editer, editionDeLaRencontre(r.nom, r.scene))) });
const viser = (id: string): GesteDEdition => ({ geste: 'selectionner', porteur: { sorte: 'entite', id } });
const pion = (r: RencontreGardee, id: string) => r.scene.entities.find((e) => e.id === id)!;
/** Une case libre de `r`, au plus loin de tous. */
function caseLibre(r: RencontreGardee) {
  const { w, h } = r.scene.dimensions;
  const loin = (p: { x: number; y: number }) => Math.min(...r.scene.entities.map((e) => chebyshev(p, e.pos)));
  return Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w) })).reduce((a, b) => (loin(b) > loin(a) ? b : a));
}
/** `r` où le MJ glisse le pion `id` sur la case `a`. */
function glisse(r: RencontreGardee, id: string, a: { x: number; y: number }): RencontreGardee {
  const de = pion(r, id).pos;
  const [p, q] = [{ case: de, f: de }, { case: a, f: a }];
  return aLEditeur(r, { geste: 'appui', point: p }, { geste: 'glisse', point: q }, { geste: 'relache', point: q });
}
const lignes = (r: RencontreGardee, camp: 'allie' | 'ennemi') => lireLaRencontre(r)[camp].lignes.map((l) => [l.nom, l.nombre]);
const ids = (r: RencontreGardee, camp: 'allie' | 'ennemi') => lireLaRencontre(r)[camp].lignes.flatMap((l) => l.ids);

describe('lire', () => {
  it('chaque camp ses lignes et sa valeur ; un pion déplacé reste dans la sienne, une fiche retouchée ou un allié tenu par l’IA font la leur', () => {
    let r = ajouter(vide(), 'ennemi', GOBELIN, 3).rencontre;
    r = ajouter(r, 'ennemi', varie(GOBELIN, true, 7), 1).rencontre;
    r = ajouter(r, 'allie', OTTO, 2).rencontre;
    const cible = caseLibre(r);
    const deplace = ids(r, 'ennemi')[1];
    r = glisse(r, deplace, cible);
    expect(pion(r, deplace).pos).toEqual(cible);
    expect(lignes(r, 'ennemi')).toEqual([['Gobelin', 3], ['Gobelin', 1]]);
    expect(lignes(r, 'allie')).toEqual([['Otto le Borgne', 2]]);
    const { allie } = lireLaRencontre(r);
    expect(allie.valeur).toBe(2 * valeurDuPersonnage(OTTO)!);
    r = aLEditeur(r, viser(allie.lignes[0].ids[1]), { geste: 'membre', patch: { rencontre: r.combat, ia: true } });
    expect(lignes(r, 'allie')).toEqual([['Otto le Borgne', 1], ['Otto le Borgne 2', 1]]);
  });

  it('une rencontre sans rien à lancer a deux camps vides', () => {
    expect(lireLaRencontre(surLePlateau(plateaux[0]))).toEqual({ allie: { lignes: [], valeur: 0 }, ennemi: { lignes: [], valeur: 0 } });
  });
});

describe('ajouter', () => {
  it('rejoint sa ligne ; les exemplaires d’un nommé se numérotent, un profil sans nom le reste', () => {
    let r = ajouter(vide(), 'ennemi', OTTO, 2).rencontre;
    r = ajouter(r, 'ennemi', GOBELIN, 2).rencontre;
    r = ajouter(r, 'ennemi', OTTO, 1).rencontre;
    expect(lignes(r, 'ennemi')).toEqual([['Otto le Borgne', 3], ['Gobelin', 2]]);
    expect(ids(r, 'ennemi').map((id) => pion(r, id).label)).toEqual(['Otto le Borgne', 'Otto le Borgne 2', 'Otto le Borgne 3', undefined, undefined]);
  });

  it('un nom déjà numéroté compte à sa suite', () => {
    const r = ajouter(vide(), 'ennemi', nomme(GOBELIN, 'Garde 1'), 3).rencontre;
    expect(ids(r, 'ennemi').map((id) => pion(r, id).label)).toEqual(['Garde 1', 'Garde 2', 'Garde 3']);
    expect(numerote('Garde', new Set(['Garde 1', 'Garde 3']))).toBe('Garde 2');
  });

  it('sans place pour tous, dit combien ont tenu', () => {
    const cases = vide().scene.dimensions.w * vide().scene.dimensions.h;
    const { rencontre, refus } = ajouter(vide(), 'ennemi', GOBELIN, cases + 1);
    const [[, poses]] = lignes(rencontre, 'ennemi');
    expect(refus).toEqual([`Gobelin : posé ${poses} fois sur ${cases + 1}, faute de place`]);
  });
});

describe('régler le nombre', () => {
  const depart = ajouter(ajouter(vide(), 'allie', OTTO, 2).rencontre, 'ennemi', GOBELIN, 3).rencontre;
  const [premier, , dernier] = ids(depart, 'ennemi');

  it('plus pose à côté du dernier, pilotage compris, et laisse les autres tels quels', () => {
    const loin = glisse(depart, dernier, caseLibre(depart));
    const r = reglerLeNombre(loin, premier, 4).rencontre;
    expect(lignes(r, 'ennemi')).toEqual([['Gobelin', 4]]);
    expect(chebyshev(pion(r, ids(r, 'ennemi')[3]).pos, pion(r, dernier).pos)).toBe(1);
    expect(r.scene.entities).toEqual(expect.arrayContaining(loin.scene.entities));
    const [allie] = ids(depart, 'allie');
    const tenu = aLEditeur(depart, viser(allie), { geste: 'membre', patch: { rencontre: depart.combat, ia: true } });
    expect(lireLaRencontre(reglerLeNombre(tenu, allie, 3).rencontre).allie.lignes.map((l) => l.nombre)).toEqual([3, 1]);
  });

  it('moins retire les derniers entrés, zéro la ligne ; la rencontre vidée reste à lancer et se repeuple', () => {
    const un = reglerLeNombre(depart, dernier, 1).rencontre;
    expect(ids(un, 'ennemi')).toEqual([premier]);
    expect(ids(un, 'allie')).toEqual(ids(depart, 'allie'));
    const zero = reglerLeNombre(reglerLeNombre(un, premier, 0).rencontre, ids(un, 'allie')[0], 0).rencontre;
    expect([lignes(zero, 'allie'), lignes(zero, 'ennemi')]).toEqual([[], []]);
    expect(zero.scene.encounters.map((e) => e.id)).toEqual([zero.combat]);
    expect(lignes(ajouter(zero, 'ennemi', GOBELIN, 1).rencontre, 'ennemi')).toEqual([['Gobelin', 1]]);
  });
});

it('changer de camp : toute la ligne passe, sur ses cases, et rejoint la sienne en face', () => {
  const r = ajouter(ajouter(vide(), 'allie', GOBELIN, 1).rencontre, 'ennemi', GOBELIN, 2).rencontre;
  const passee = changerDeCamp(r, ids(r, 'ennemi')[1], 'allie').rencontre;
  expect([lignes(passee, 'allie'), lignes(passee, 'ennemi')]).toEqual([[['Gobelin', 3]], []]);
  expect(passee.scene.entities).toEqual(r.scene.entities);
  expect(lignes(changerDeCamp(passee, ids(passee, 'allie')[0], 'ennemi').rencontre, 'ennemi')).toEqual([['Gobelin', 3]]);
});

describe('changer de terrain', () => {
  const peuplee = (() => {
    const r = ajouter(ajouter(ajouter(vide(), 'allie', OTTO, 3).rencontre, 'ennemi', GOBELIN, 4).rencontre, 'ennemi', varie(OTTO, true, 3), 1).rencontre;
    return aLEditeur(r, viser(ids(r, 'allie')[2]), { geste: 'membre', patch: { rencontre: r.combat, ia: true } });
  })();

  it.each(plateaux.map((s) => [s.id, s] as const))('%s : les mêmes lignes, reposées, sans impasse au combat', (_, scene) => {
    const { rencontre, refus } = changerDeTerrain(peuplee, { scene, combat: null });
    const nombres = (r: RencontreGardee) => (['allie', 'ennemi'] as const).map((camp) => lireLaRencontre(r)[camp].lignes.map((l) => l.nombre));
    expect(refus).toEqual([]);
    expect(nombres(rencontre)).toEqual(nombres(peuplee));
    expect(nombres(rencontre)).toEqual([[2, 1], [4, 1]]);
    expect(lireLaRencontre(rencontre).ennemi.valeur).toBe(lireLaRencontre(peuplee).ennemi.valeur);
    expect(rencontre.scene.entities).toEqual(expect.arrayContaining(scene.entities));
    expect(rencontre.scene.encounters.find((e) => e.id === rencontre.combat)!.members!.filter((m) => m.ai).length).toBe(1);
    expect(mesurerLaRencontre(rencontre.scene, rencontre.combat!, 1, 2).impasses).toBe(0);
  });

  it('ce qui ne tient pas va au refus', () => {
    const foule = ajouter(surLePlateau(plateaux[0]), 'ennemi', GOBELIN, 90).rencontre;
    const { nom: _, ...arene } = vide();
    const { rencontre, refus } = changerDeTerrain(foule, arene);
    const [[, poses]] = lignes(rencontre, 'ennemi');
    expect(poses).toBeLessThan(90);
    expect(refus).toEqual([`Gobelin : posé ${poses} fois sur 90, faute de place`]);
  });
});

describe('tirer une bande', () => {
  const ordre = { lieu: LIEU, danger: 'equilibree', graine: 1 } as const;
  const allies = ajouter(surLePlateau(plateaux[0]), 'allie', OTTO, 4).rencontre;
  const enFace = lireLaRencontre(allies).allie.valeur;
  const tirage = tirer(allies, 'ennemi', ordre);

  it('vise le camp d’en face à la part du danger, sinon un groupe neuf, et dit ce qu’elle vise et tire', () => {
    for (const { id, part } of DANGERS) {
      expect(tirer(allies, 'ennemi', { ...ordre, danger: id }).visee).toEqual({ valeur: enFace * part, source: 'campDEnFace' });
    }
    expect(tirer(surLePlateau(plateaux[0]), 'ennemi', { ...ordre, danger: 'difficile' }).visee)
      .toEqual({ valeur: valeurDUnGroupeNeuf(1) * DANGERS.find((d) => d.id === 'difficile')!.part, source: 'groupeNeuf' });
    expect(tirage.refus).toEqual([]);
    expect(lireLaRencontre(tirage.rencontre).ennemi.lignes.map((l) => l.nombre)).toEqual(tirage.bande.map((b) => b.effectif));
    expect(lireLaRencontre(tirage.rencontre).ennemi.valeur).toBeLessThanOrEqual(tirage.visee.valeur);
    expect(tirage.memoire.map((m) => m.entite.id)).toEqual(ids(tirage.rencontre, 'ennemi'));
  });

  it('à nouveau : les intacts partent, le pion déplacé, passé en face ou ajouté par le MJ reste', () => {
    const large = tirer(allies, 'ennemi', { ...ordre, danger: 'mortelle', graine: 4 });
    const [deplace, passe, ...intacts] = large.memoire.map((m) => m.entite.id);
    expect(intacts.length).toBeGreaterThan(0);
    let r = glisse(large.rencontre, deplace, caseLibre(large.rencontre));
    r = aLEditeur(r, viser(passe), { geste: 'membre', patch: { rencontre: r.combat, camp: 'allie' } });
    r = ajouter(r, 'ennemi', OTTO, 1).rencontre;
    const gardes = r.scene.entities.filter((e) => !intacts.includes(e.id));
    const neuf = tirer(r, 'ennemi', { ...ordre, graine: 2 }, large.memoire);
    expect(neuf.rencontre.scene.entities).toEqual([...gardes, ...neuf.memoire.map((m) => m.entite)]);
    expect(lireLaRencontre(neuf.rencontre).ennemi.lignes.map((l) => l.nom)).toContain('Otto le Borgne 5');
  });

  it('un pion que le MJ pose sous l’id, la fiche et la case d’un tiré qu’il a retiré reste', () => {
    const cible = tirage.memoire[0].entite;
    const sans = aLEditeur(tirage.rencontre, viser(cible.id), { geste: 'supprimer' });
    const coller = (r: RencontreGardee, p: { x: number; y: number }) => {
      const point = { case: p, f: p };
      return aLEditeur(r, { geste: 'appui', point }, { geste: 'relache', point }, { geste: 'coller', entite: cible }, { geste: 'membre', patch: { rencontre: r.combat, enrole: true } });
    };
    const repris = coller(coller(sans, caseLibre(sans)), cible.pos);
    expect(pion(repris, cible.id)).toEqual(cible);
    expect(pion(tirer(repris, 'ennemi', { ...ordre, graine: 2 }, tirage.memoire).rencontre, cible.id)).toEqual(cible);
  });

  it('sans candidat ou sans place, le dit et ne retire rien', () => {
    const faible = candidatsDuMilieu(LIEU).reduce((a, b) => (b.valeur < a.valeur ? b : a));
    const pauvre = tirer(ajouter(surLePlateau(plateaux[0]), 'allie', personnageDuProfil(faible.profil), 1).rencontre, 'ennemi', ordre);
    const rien = tirer(pauvre.rencontre, 'ennemi', { ...ordre, danger: 'facile' }, pauvre.memoire);
    expect([rien.rencontre === pauvre.rencontre, rien.memoire === pauvre.memoire, rien.bande]).toEqual([true, true, []]);
    expect(rien.refus).toEqual([`Aucun profil de ce lieu ne vaut ${Math.floor(rien.visee.valeur)} ou moins.`]);
    const pleine = ajouter(vide(), 'allie', GOBELIN, 200).rencontre;
    const serree = tirer(pleine, 'ennemi', ordre);
    expect([serree.rencontre === pleine, serree.memoire, serree.refus.length]).toEqual([true, [], serree.bande.length]);
  });

  it('une bande tirée se joue sans impasse sur trois plateaux', () => {
    for (const scene of plateaux) {
      const { rencontre } = tirer(ajouter(surLePlateau(scene), 'allie', OTTO, 4).rencontre, 'ennemi', ordre);
      expect(mesurerLaRencontre(rencontre.scene, rencontre.combat!, 1, 2).impasses).toBe(0);
    }
  });
});

describe('les dangers', () => {
  it('vont du plus faible au plus fort', () => {
    const parts = DANGERS.map((d) => d.part);
    expect(parts).toEqual([...parts].sort((a, b) => a - b));
    expect(DANGERS.map((d) => d.libelle)).toEqual(['Facile', 'Équilibrée', 'Difficile', 'Mortelle']);
  });

  it('une mesure se lit sur la même échelle, en une phrase', () => {
    const pertes = { engages: 0, horsDeCombat: 0, morts: 0 };
    const mesure = (victoires: number, impasses = 0) => lireLaMesure({ combats: 20, victoires, defaites: 20 - victoires - impasses, impasses, parCamp: { allie: pertes, ennemi: pertes } });
    for (const { id, seuil } of DANGERS) expect(mesure(Math.ceil(seuil * 20)).danger).toBe(id);
    expect(mesure(20).phrase).toBe('Facile. Sur 20 combats, vos alliés en gagnent 20.');
    expect(mesure(0).phrase).toBe('Mortelle. Sur 20 combats, vos alliés n’en gagnent aucun.');
    expect(mesure(0, 20).danger).toBe('mortelle');
  });
});
