/** Les gestes d'une rencontre : ses camps lus en lignes, un nombre réglé, un camp et un terrain changés, une bande tirée
 *  puis retirée sans toucher aux pions du MJ, la mesure dite et prise combat par combat, la rencontre composée jouée, renommée, exportée seule. MyEdO/game#7507 */
import { describe, expect, it } from 'vitest';
import { lireLesPaquets } from '../../../scripts/source/projetLivre.mjs';
import { plateauxDesProjets } from '../../../src/hote/plateauxDesProjets';
import { chebyshev, editer, type GesteDEdition } from '../../../src/noyau';
import {
  editionDeLaRencontre,
  ficheDuPersonnage,
  nomme,
  personnageDuProfil,
  sceneEditee,
  valeurDuPersonnage,
  varie,
  type Scene,
} from '../atelier';
import { mesurerLaRencontre, type MesureDeLaRencontre } from '../combatDeRencontre';
import { ecrireLeDocument, lireLeDocument, rencontreNeuve, type RencontreGardee } from '../mesPnj';
import {
  ajouter,
  changerDeCamp,
  changerDeTerrain,
  DANGERS,
  lireLaMesure,
  lireLaRencontre,
  reglerLeNombre,
  renommer,
  tirer,
  tirerAuDanger,
} from '../rencontres';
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
const lignes = (r: RencontreGardee, camp: 'groupe' | 'ennemis') => lireLaRencontre(r)[camp].lignes.map((l) => [l.nom, l.nombre]);
const ids = (r: RencontreGardee, camp: 'groupe' | 'ennemis') => lireLaRencontre(r)[camp].lignes.flatMap((l) => l.ids);

describe('lire', () => {
  it('chaque camp ses lignes et sa valeur ; un pion déplacé reste dans la sienne, une fiche retouchée ou un allié tenu par l’IA font la leur', () => {
    let r = ajouter(vide(), 'ennemis', GOBELIN, 3).rencontre;
    r = ajouter(r, 'ennemis', varie(GOBELIN, true, 7), 1).rencontre;
    r = ajouter(r, 'groupe', OTTO, 2).rencontre;
    const cible = caseLibre(r);
    const deplace = ids(r, 'ennemis')[1];
    r = glisse(r, deplace, cible);
    expect(pion(r, deplace).pos).toEqual(cible);
    expect(lignes(r, 'ennemis')).toEqual([['Gobelin', 3], ['Gobelin', 1]]);
    expect(lignes(r, 'groupe')).toEqual([['Otto le Borgne', 2]]);
    const { groupe } = lireLaRencontre(r);
    expect(groupe.valeur).toBe(2 * valeurDuPersonnage(OTTO)!);
    r = aLEditeur(r, viser(groupe.lignes[0].ids[1]), { geste: 'membre', patch: { rencontre: r.combat, ia: true } });
    expect(lignes(r, 'groupe')).toEqual([['Otto le Borgne', 1], ['Otto le Borgne 2', 1]]);
  });

  it('une rencontre sans rien à lancer a deux camps vides', () => {
    expect(lireLaRencontre(surLePlateau(plateaux[0]))).toEqual({ groupe: { lignes: [], valeur: 0 }, ennemis: { lignes: [], valeur: 0 } });
  });
});

describe('ajouter', () => {
  it('rejoint sa ligne ; les exemplaires d’un nommé se numérotent, un profil sans nom le reste', () => {
    let r = ajouter(vide(), 'ennemis', OTTO, 2).rencontre;
    r = ajouter(r, 'ennemis', GOBELIN, 2).rencontre;
    r = ajouter(r, 'ennemis', OTTO, 1).rencontre;
    expect(lignes(r, 'ennemis')).toEqual([['Otto le Borgne', 3], ['Gobelin', 2]]);
    expect(ids(r, 'ennemis').map((id) => pion(r, id).label)).toEqual(['Otto le Borgne', 'Otto le Borgne 2', 'Otto le Borgne 3', undefined, undefined]);
  });

  it('un nom déjà numéroté compte à sa suite', () => {
    const r = ajouter(vide(), 'ennemis', nomme(GOBELIN, 'Garde 1'), 3).rencontre;
    expect(ids(r, 'ennemis').map((id) => pion(r, id).label)).toEqual(['Garde 1', 'Garde 2', 'Garde 3']);
  });

  it('sans place pour tous, dit combien ont tenu', () => {
    const cases = vide().scene.dimensions.w * vide().scene.dimensions.h;
    const { rencontre, refus } = ajouter(vide(), 'ennemis', GOBELIN, cases + 1);
    const [[, poses]] = lignes(rencontre, 'ennemis');
    expect(refus).toEqual([`Gobelin : posé ${poses} fois sur ${cases + 1}, faute de place`]);
  });
});

describe('la fiche d’un personnage gardé', () => {
  const garde = varie(nomme(personnageDuProfil('humain', 'pnj-3'), 'Berta'), true, 7);
  const fiche = (ent: Scene['entities'][number]) => ficheDuPersonnage(nomme(ent, 'Berta'));

  it('est la même dans la rencontre, à chaque exemplaire et sur un autre terrain', () => {
    const { rencontre } = ajouter(vide(), 'ennemis', garde, 2);
    const ailleurs = changerDeTerrain(rencontre, { scene: plateaux[0], combat: null }).rencontre;
    const poses = [rencontre, ailleurs].flatMap((r) => ids(r, 'ennemis').map((id) => pion(r, id)));
    expect(poses).toHaveLength(4);
    for (const p of poses) expect(fiche({ ...p, id: garde.id })).toEqual(fiche(garde));
  });

  it('un profil sans nom tire la sienne à chaque exemplaire', () => {
    const { rencontre } = ajouter(vide(), 'ennemis', varie(personnageDuProfil('humain'), true), 2);
    const [a, b] = ids(rencontre, 'ennemis').map((id) => fiche(pion(rencontre, id)));
    expect(a).not.toEqual(b);
  });
});

describe('régler le nombre', () => {
  const depart = ajouter(ajouter(vide(), 'groupe', OTTO, 2).rencontre, 'ennemis', GOBELIN, 3).rencontre;
  const [premier, , dernier] = ids(depart, 'ennemis');

  it('plus pose à côté du dernier, pilotage compris, et laisse les autres tels quels', () => {
    const loin = glisse(depart, dernier, caseLibre(depart));
    const r = reglerLeNombre(loin, premier, 4).rencontre;
    expect(lignes(r, 'ennemis')).toEqual([['Gobelin', 4]]);
    expect(chebyshev(pion(r, ids(r, 'ennemis')[3]).pos, pion(r, dernier).pos)).toBe(1);
    expect(r.scene.entities).toEqual(expect.arrayContaining(loin.scene.entities));
    const [allie] = ids(depart, 'groupe');
    const tenu = aLEditeur(depart, viser(allie), { geste: 'membre', patch: { rencontre: depart.combat, ia: true } });
    expect(lireLaRencontre(reglerLeNombre(tenu, allie, 3).rencontre).groupe.lignes.map((l) => l.nombre)).toEqual([3, 1]);
  });

  it('moins retire les derniers entrés, zéro la ligne ; la rencontre vidée reste à lancer et se repeuple', () => {
    const un = reglerLeNombre(depart, dernier, 1).rencontre;
    expect(ids(un, 'ennemis')).toEqual([premier]);
    expect(ids(un, 'groupe')).toEqual(ids(depart, 'groupe'));
    const zero = reglerLeNombre(reglerLeNombre(un, premier, 0).rencontre, ids(un, 'groupe')[0], 0).rencontre;
    expect([lignes(zero, 'groupe'), lignes(zero, 'ennemis')]).toEqual([[], []]);
    expect(zero.scene.encounters.map((e) => e.id)).toEqual([zero.combat]);
    expect(lignes(ajouter(zero, 'ennemis', GOBELIN, 1).rencontre, 'ennemis')).toEqual([['Gobelin', 1]]);
  });
});

it('changer de camp : toute la ligne passe, sur ses cases, et rejoint la sienne en face', () => {
  const r = ajouter(ajouter(vide(), 'groupe', GOBELIN, 1).rencontre, 'ennemis', GOBELIN, 2).rencontre;
  const passee = changerDeCamp(r, ids(r, 'ennemis')[1], 'groupe').rencontre;
  expect([lignes(passee, 'groupe'), lignes(passee, 'ennemis')]).toEqual([[['Gobelin', 3]], []]);
  expect(passee.scene.entities).toEqual(r.scene.entities);
  expect(lignes(changerDeCamp(passee, ids(passee, 'groupe')[0], 'ennemis').rencontre, 'ennemis')).toEqual([['Gobelin', 3]]);
});

describe('changer de terrain', () => {
  const peuplee = (() => {
    const r = ajouter(ajouter(ajouter(vide(), 'groupe', OTTO, 3).rencontre, 'ennemis', GOBELIN, 4).rencontre, 'ennemis', varie(OTTO, true, 3), 1).rencontre;
    return aLEditeur(r, viser(ids(r, 'groupe')[2]), { geste: 'membre', patch: { rencontre: r.combat, ia: true } });
  })();

  it.each(plateaux.map((s) => [s.id, s] as const))('%s : les mêmes lignes, reposées, sans impasse au combat', (_, scene) => {
    const { rencontre, refus } = changerDeTerrain(peuplee, { scene, combat: null });
    const nombres = (r: RencontreGardee) => (['groupe', 'ennemis'] as const).map((camp) => lireLaRencontre(r)[camp].lignes.map((l) => l.nombre));
    expect(refus).toEqual([]);
    expect(nombres(rencontre)).toEqual(nombres(peuplee));
    expect(nombres(rencontre)).toEqual([[2, 1], [4, 1]]);
    expect(lireLaRencontre(rencontre).ennemis.valeur).toBe(lireLaRencontre(peuplee).ennemis.valeur);
    expect(rencontre.scene.entities).toEqual(expect.arrayContaining(scene.entities));
    expect(rencontre.scene.encounters.find((e) => e.id === rencontre.combat)!.members!.filter((m) => m.ai).length).toBe(1);
    expect([...mesurerLaRencontre(rencontre.scene, rencontre.combat!, 1, 2)].map((m) => m.impasses)).toEqual([0, 0]);
  });

  it('sur le pont d’un navire, un exemplaire de plus se pose à côté de sa ligne', () => {
    const fleuve = scenes.find((s) => s.id === 'combat-fleuve')!;
    const { rencontre, refus } = changerDeTerrain(ajouter(vide(), 'ennemis', GOBELIN, 2).rencontre, { scene: fleuve, combat: null });
    const plus = reglerLeNombre(rencontre, ids(rencontre, 'ennemis')[0], 3);
    expect([refus, plus.refus, lignes(plus.rencontre, 'ennemis')]).toEqual([[], [], [['Gobelin', 3]]]);
    expect(new Set(ids(plus.rencontre, 'ennemis').map((id) => pion(plus.rencontre, id).z)).size).toBe(1);
  });

  it('ce qui ne tient pas va au refus', () => {
    const foule = ajouter(surLePlateau(plateaux[0]), 'ennemis', GOBELIN, 90).rencontre;
    const { nom: _, ...arene } = vide();
    const { rencontre, refus } = changerDeTerrain(foule, arene);
    const [[, poses]] = lignes(rencontre, 'ennemis');
    expect(poses).toBeLessThan(90);
    expect(refus).toEqual([`Gobelin : posé ${poses} fois sur 90, faute de place`]);
  });
});

describe('tirer une bande', () => {
  const ordre = { lieu: LIEU, danger: 'equilibree', graine: 1 } as const;
  const allies = ajouter(surLePlateau(plateaux[0]), 'groupe', OTTO, 4).rencontre;
  const enFace = lireLaRencontre(allies).groupe.valeur;
  const tirage = tirer(allies, ordre);

  it('vise les alliés à la part du danger, sinon un groupe neuf, et dit ce qu’elle vise et tire', () => {
    for (const { id, part } of DANGERS) {
      expect(tirer(allies, { ...ordre, danger: id }).visee).toEqual({ valeur: enFace * part, source: 'campDEnFace' });
    }
    expect(tirer(surLePlateau(plateaux[0]), { ...ordre, danger: 'difficile' }).visee)
      .toEqual({ valeur: valeurDUnGroupeNeuf(1) * DANGERS.find((d) => d.id === 'difficile')!.part, source: 'groupeNeuf' });
    expect(tirage.refus).toEqual([]);
    expect(lireLaRencontre(tirage.rencontre).ennemis.lignes.map((l) => l.nombre)).toEqual(tirage.bande.map((b) => b.effectif));
    expect(lireLaRencontre(tirage.rencontre).ennemis.valeur).toBeLessThanOrEqual(tirage.visee.valeur);
    expect(tirage.memoire.map((m) => m.entite.id)).toEqual(ids(tirage.rencontre, 'ennemis'));
  });

  it('à nouveau : les intacts partent, le pion déplacé, passé en face ou ajouté par le MJ reste', () => {
    const large = Array.from({ length: 20 }, (_, graine) => tirer(allies, { ...ordre, danger: 'mortelle', graine })).find((t) => t.memoire.length > 2)!;
    const [deplace, passe, ...intacts] = large.memoire.map((m) => m.entite.id);
    let r = glisse(large.rencontre, deplace, caseLibre(large.rencontre));
    r = aLEditeur(r, viser(passe), { geste: 'membre', patch: { rencontre: r.combat, camp: 'groupe' } });
    r = ajouter(r, 'ennemis', OTTO, 1).rencontre;
    const gardes = r.scene.entities.filter((e) => !intacts.includes(e.id));
    const neuf = tirer(r, { ...ordre, graine: 2 }, large.memoire);
    expect(neuf.rencontre.scene.entities).toEqual([...gardes, ...neuf.memoire.map((m) => m.entite)]);
    expect(lireLaRencontre(neuf.rencontre).ennemis.lignes.map((l) => l.nom)).toContain('Otto le Borgne 5');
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
    expect(pion(tirer(repris, { ...ordre, graine: 2 }, tirage.memoire).rencontre, cible.id)).toEqual(cible);
  });

  it('sans candidat ou sans place, le dit et ne retire rien', () => {
    const faible = candidatsDuMilieu(LIEU).reduce((a, b) => (b.valeur < a.valeur ? b : a));
    const pauvre = tirer(ajouter(surLePlateau(plateaux[0]), 'groupe', personnageDuProfil(faible.profil), 1).rencontre, ordre);
    const rien = tirer(pauvre.rencontre, { ...ordre, danger: 'facile' }, pauvre.memoire);
    expect([rien.rencontre === pauvre.rencontre, rien.memoire === pauvre.memoire, rien.bande]).toEqual([true, true, []]);
    expect(rien.refus).toEqual([`Aucun profil de ce lieu ne vaut ${Math.floor(rien.visee.valeur)} ou moins.`]);
    const pleine = ajouter(vide(), 'groupe', GOBELIN, 200).rencontre;
    const serree = tirer(pleine, ordre);
    expect([serree.rencontre === pleine, serree.memoire, serree.refus.length]).toEqual([true, [], serree.bande.length]);
  });

  it('une bande tirée se joue sans impasse sur trois plateaux', () => {
    for (const scene of plateaux) {
      const { rencontre } = tirer(ajouter(surLePlateau(scene), 'groupe', OTTO, 4).rencontre, ordre);
      expect([...mesurerLaRencontre(rencontre.scene, rencontre.combat!, 1, 2)].map((m) => m.impasses)).toEqual([0, 0]);
    }
  }, 120_000);
});

const membresDuTirage = (t: ReturnType<typeof tirer>) => lireLaRencontre(t.rencontre).ennemis.lignes.reduce((n, l) => n + l.nombre, 0);

describe('tirer au danger demandé', () => {
  const allies = ajouter(vide(), 'groupe', OTTO, 2).rencontre;
  const essais = (danger: 'facile' | 'mortelle') => [...tirerAuDanger(allies, { lieu: LIEU, danger, graine: 3 })];

  it.each(['facile', 'mortelle'] as const)('%s : les combats corrigent la bande jusqu’au danger, ou rendent la plus proche', (danger) => {
    const pas = essais(danger);
    expect(pas[0]).toEqual({ tirage: expect.anything(), essai: 1 });
    const fin = pas[pas.length - 1];
    const part = (p: typeof fin) => p.mesure!.victoires / p.mesure!.combats;
    expect(lireLaMesure(fin.mesure!).danger === danger || Math.max(...pas.map((p) => p.essai)) > 1).toBe(true);
    expect(membresDuTirage(fin.tirage)).toBe(fin.tirage.bande.reduce((n, b) => n + b.effectif, 0));
    expect(part(fin)).toBe((danger === 'facile' ? Math.max : Math.min)(...pas.filter((p) => p.mesure && p.mesure.combats === fin.mesure!.combats).map(part)));
  }, 120_000);

  it('sans allié, ou sans bande, tire sans combattre', () => {
    expect([...tirerAuDanger(vide(), { lieu: LIEU, danger: 'facile', graine: 3 })].map((p) => p.mesure)).toEqual([undefined]);
  });
});

describe('les dangers', () => {
  it('vont du plus faible au plus fort', () => {
    const parts = DANGERS.map((d) => d.part);
    expect(parts).toEqual([...parts].sort((a, b) => a - b));
    expect(DANGERS.map((d) => d.libelle)).toEqual(['Facile', 'Équilibrée', 'Difficile', 'Mortelle']);
  });

  it('une mesure se lit sur la même échelle, en une phrase', () => {
    const pertes = { engages: 0, horsDeCombat: 0, morts: 0, fuites: 0 };
    const mesure = (victoires: number, impasses = 0) => lireLaMesure({ combats: 20, victoires, defaites: 20 - victoires - impasses, impasses, parCamp: { groupe: pertes, ennemis: pertes } });
    for (const { id, seuil } of DANGERS) expect(mesure(Math.ceil(seuil * 20)).danger).toBe(id);
    expect(mesure(20)).toEqual({ danger: 'facile', libelle: 'Facile', phrase: 'Sur 20 combats, vos alliés en gagnent 20. Aucun ne tombe.' });
    expect(mesure(0)).toEqual({ danger: 'mortelle', libelle: 'Mortelle', phrase: 'Sur 20 combats, vos alliés n’en gagnent aucun. Aucun ne tombe.' });
    expect(mesure(0, 20).danger).toBe('mortelle');
    expect(lireLaMesure({ combats: 1, victoires: 1, defaites: 0, impasses: 0, parCamp: { groupe: pertes, ennemis: pertes } }).phrase).toMatch(/^Sur 1 combat, vos alliés en gagnent 1\./);
  });

  it('au bord de deux dangers, dit les deux ; les alliés tombés, morts compris, et ceux qui ont fui se comptent par combat', () => {
    const allie = { engages: 80, horsDeCombat: 30, morts: 6, fuites: 10 };
    const lue = lireLaMesure({ combats: 20, victoires: 13, defaites: 7, impasses: 0, parCamp: { groupe: allie, ennemis: allie } });
    expect(lue).toEqual({ danger: 'equilibree', libelle: 'Équilibrée à difficile', phrase: 'Sur 20 combats, vos alliés en gagnent 13. En moyenne, sur 4 alliés, 1,8 tombe et 0,5 s’enfuit.' });
    expect(lireLaMesure({ combats: 20, victoires: 10, defaites: 10, impasses: 0, parCamp: { groupe: allie, ennemis: allie } }).libelle).toBe('Difficile');
  });
});

describe('mesurer pas à pas', () => {
  const duel = ajouter(ajouter(vide(), 'groupe', OTTO, 2).rencontre, 'ennemis', GOBELIN, 2).rencontre;
  const mesurer = (graine: number, combats: number) => mesurerLaRencontre(duel.scene, duel.combat!, graine, combats);

  it('chaque combat rend la mesure de ceux déjà joués, et l’hôte s’arrête quand il veut', () => {
    const pas = [...mesurer(1, 4)];
    expect(pas.map((m) => [m.combats, m.victoires + m.defaites + m.impasses, m.parCamp.groupe.engages])).toEqual([1, 2, 3, 4].map((n) => [n, n, 2 * n]));
    const arretee = mesurer(1, 4);
    expect([arretee.next().value, arretee.next().value]).toEqual(pas.slice(0, 2));
    for (const m of pas) expect(lireLaMesure(m).phrase).toContain(`Sur ${m.combats} combat`);
  });

  it('chaque combat est celui de sa graine, joué seul', () => {
    const chiffres = (m: MesureDeLaRencontre) => [m.victoires, m.defaites, ...(['groupe', 'ennemis'] as const).flatMap((c) => [m.parCamp[c].horsDeCombat, m.parCamp[c].morts])];
    const seuls = [5, 6, 7, 8].map((graine) => chiffres([...mesurer(graine, 1)][0]));
    expect(new Set(seuls.map(String)).size, 'des combats distincts').toBeGreaterThan(1);
    expect([...mesurer(5, 4)].map(chiffres)).toEqual(seuls.map((_, n) => seuls[0].map((_x, k) => seuls.slice(0, n + 1).reduce((a, s) => a + s[k], 0))));
  });
});

describe('renommer', () => {
  const liste = [rencontreNeuve('Pont'), rencontreNeuve('Gué')];
  const bilans = new Map([['Pont', 'gagné'], ['Gué', 'perdu']]);

  it('la rencontre garde sa scène et sa place, son bilan la suit', () => {
    expect(renommer(liste, bilans, 'Pont', ' Vieux pont ')).toEqual({ rencontres: [{ ...liste[0], nom: 'Vieux pont' }, liste[1]], bilans: new Map([['Vieux pont', 'gagné'], ['Gué', 'perdu']]) });
    expect(renommer(liste, bilans, 'Pont', 'Pont')).toEqual({ rencontres: liste, bilans });
  });

  it('un nom vide ou déjà pris se refuse et le dit', () => {
    expect(renommer(liste, bilans, 'Pont', '  ')).toEqual({ refus: 'Une rencontre porte un nom.' });
    expect(renommer(liste, bilans, 'Pont', 'Gué')).toEqual({ refus: '« Gué » est déjà le nom d’une autre rencontre.' });
  });
});

it('une rencontre exportée seule n’emporte qu’elle, et revient telle quelle', () => {
  const r = ajouter(vide(), 'ennemis', GOBELIN, 2).rencontre;
  expect(lireLeDocument(ecrireLeDocument([], [r]))).toEqual({ pnj: [], rencontres: [r], refus: [], ecartes: { pnj: [], rencontres: [] } });
});
