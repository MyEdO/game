import { relireLaPartie } from './partie.testkit';
import { describe, expect, it } from 'vitest';
import {
  acheter, acheterUneArme, acheterUneArmure, acheterUneProvision, ameliorer, armesEnVente, armuresEnVente,
  panoplie, partir, provisionsEnVente, provisionsPortees, recrue, utiliserUneProvision, voieDe,
  ARMES_DE_LA_FORGE, ECHELLE_DES_PRIX, MUNITIONS, PROFILS, type Coeur, type Heros, type PartieDuRoguelite,
} from './index';
import { article } from './boutiques';
import { partieNeuve } from './salles.testkit';
import {
  articleDuCatalogue,
  DISPONIBILITES,
  gabaritDObjet,
  leDieuReprouveLePort,
  objetsEnRayon,
  porterAuNiveau,
  priestCult,
  prixDAchat,
  protection,
  toBrass,
  PA_PER_CO,
} from '../noyau';
import { couronnes, poserLaBourse, poserLesTrophees } from './bourse.testkit';
import { nomDe } from '../../../../src/engine/nom';
import { t } from '../../../../src/i18n';
import { humanizeRefus } from '../noyau';
import { sourceDeLaGraine } from '../noyau';
import { poserLesBlessures } from '../../../../src/engine/characteristics';
import { poserLInventaire } from '../../../../src/engine/items/pose';

/** Les Disponibilités qu'ouvre chaque palier de la forge et de l'hospice (arbitrage du 2026-11-23, MyEdO/game#4947). */
const OUVERTES = [1, 2, 3, 4].map((n) => DISPONIBILITES.slice(0, n));
const DISPONIBILITE = new Map(objetsEnRayon().map((o) => [o.id, o.disponibilite]));
const profilDe = (id: string) => PROFILS.find((p) => p.id === id)!;
/** Une partie riche, sous le cœur `coeur` (absent : celui du jeu), la forge et l'hospice bâtis par le jeu (`ameliorer`)
 *  jusqu'aux paliers donnés. */
function auHameau(graine: number, forge: number, hospice = 0, coeur?: Coeur): PartieDuRoguelite {
  const e = partieNeuve(graine, coeur);
  poserLaBourse(e, 10_000); poserLesTrophees(e, 10);
  for (let i = 0; i < forge; i++) expect(ameliorer(e, 'forge')).toBeNull();
  for (let i = 0; i < hospice; i++) expect(ameliorer(e, 'hospice')).toBeNull();
  return e;
}

describe('la sélection de la forge', () => {
  it('chaque arme de la table est une arme du catalogue de son Groupe, et la sélection couvre chaque Disponibilité', () => {
    for (const [groupe, ids] of Object.entries(ARMES_DE_LA_FORGE)) {
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) expect([id, articleDuCatalogue(id).groupe, DISPONIBILITE.has(id)]).toEqual([id, groupe, true]);
    }
    const disponibilites = new Set(Object.values(ARMES_DE_LA_FORGE).flat().map((id) => DISPONIBILITE.get(id)));
    expect([...disponibilites].sort()).toEqual([...OUVERTES[3]].sort());
  });

  it('une arme à une main dont le Groupe oppose sans malus de main secondaire s’y tient, une autre non (LDB 62 l.149)', () => {
    const tenue = (id: string) => article(id).tenue;
    expect([tenue('main-gauche'), tenue('filet-leste'), tenue('arme-simple')]).toEqual(['secondaire', 'main', 'main']);
  });

  it('chaque palier ouvre une Disponibilité de plus de la sélection, dans les Groupes du héros', () => {
    const vendues = [0, 1, 2, 3].map((palier) => {
      const e = auHameau(5, palier);
      return armesEnVente(e, recrue(e, profilDe('ingenieur'))).map((a) => a.id).sort();
    });
    expect(vendues).toEqual([
      ['arbalete', 'arc', 'arme-simple', 'bouclier'],
      ['arbalete', 'arc', 'arc-long', 'arme-simple', 'arquebuse', 'bouclier', 'pique-d-armes'],
      ['arbalete', 'arc', 'arc-long', 'arme-simple', 'arquebus-a-repetition', 'arquebuse', 'bouclier', 'pique-d-armes', 'pistolet', 'pistolet-a-repetition'],
      ['arbalete', 'arc', 'arc-long', 'arme-simple', 'arquebus-a-repetition', 'arquebuse', 'bouclier', 'long-fusil-d-hochland', 'pique-d-armes', 'pistolet', 'pistolet-a-repetition'],
    ]);
  });
});

describe('la forge et le dieu du héros (LDB 40 l.25-31)', () => {
  it('elle ne vend à la nonne de Shallya aucune arme', () => {
    const e = auHameau(3, 3);
    const h = recrue(e, profilDe('nonne'));
    expect(armesEnVente(e, h)).toEqual([]);
    expect(acheterUneArme(e, h.c.id, 'arme-simple')).toBe('La forge ne la lui vend pas.');
    expect(armesEnVente(e, { c: { ...h.c, talents: [] } }).map((a) => a.id)).toContain('arme-simple');
  });

  it.each(['4e', '5e'] as const)('sous la %s, aucun prêtre-guerrier n’entre avec une arme que son dieu réprouve, aucune nonne n’en tient, et aucune fenêtre ne reste ouverte', (coeur) => {
    const cultes = new Set<string | undefined>();
    for (let graine = 0; graine < 8; graine++) for (const id of ['nonne', 'pretre-guerrier']) {
      const e = auHameau(graine, 0, 0, coeur);
      const { c } = recrue(e, profilDe(id));
      const mains = (c.loadouts ?? []).flatMap((l) => [l.main, l.secondaire]);
      cultes.add(priestCult(c));
      expect((c.items ?? []).filter((i) => i.kind !== 'ammo' && (id === 'pretre-guerrier' || mains.includes(i.uid)) && leDieuReprouveLePort(c, i, e.etat.catalogue)).map((i) => i.trappingId), `${id} ${graine}`).toEqual([]);
      expect(e.etat.pendingCascade, `${id} ${graine}`).toBeNull();
      if (id === 'pretre-guerrier') expect(mains.some(Boolean), `${id} ${graine} désarmé`).toBe(true);
    }
    expect([...cultes]).toEqual(expect.arrayContaining(['shallya', 'ulric']));
  });
});

describe('la forge filtre par les Compétences du héros', () => {
  const groupesVendus = (e: PartieDuRoguelite, carriere: string) => [...new Set(armesEnVente(e, recrue(e, profilDe(carriere))).map((a) => a.groupe))].sort();

  it('sous la 4e, un Soldat humain voit les armes de Base, l’arbalète et l’arc de ses Projectiles (Arc) d’espèce, rien d’autre', () => {
    const e = auHameau(3, 3, 0, '4e');
    const h = recrue(e, profilDe('soldat'));
    expect([h.c.species, h.c.skills.filter((s) => s.id === 'projectiles').map((s) => s.spec)]).toEqual(['humains-reiklander', ['arc']]);
    expect([...new Set(armesEnVente(e, h).map((a) => a.groupe))].sort()).toEqual(['arbalete', 'arc', 'base']);
    expect(acheterUneArme(e, h.c.id, 'arquebuse')).toBe('La forge ne la lui vend pas.');
  });

  it('un Duelliste voit les Groupes de mêlée de son Corps à corps (Au choix) de carrière, et à distance, humain, la Poudre noire de sa carrière, l’arc de ses Compétences d’espèce et l’arbalète de tous (CRB 018 l.841 ; CRB 086 l.112-114)', () => {
    const e = auHameau(1, 3);
    expect(groupesVendus(e, 'duelliste')).toEqual(['arbalete', 'arc', 'armes-d-hast', 'base', 'deux-mains', 'escrime', 'fleau', 'poudre-noire']);
    const humain = (n = 0): Heros => { const h = recrue(e, profilDe('duelliste')); return h.c.species === 'humains-reiklander' || n > 40 ? h : humain(n + 1); };
    const aDistance = armesEnVente(e, humain()).filter((a) => a.categorie === 'distance');
    expect([...new Set(aDistance.map((a) => a.groupe))].sort()).toEqual(['arbalete', 'arc', 'poudre-noire']);
  });

  it('sous la 4e, un Chasseur de primes voit les Entraves et l’arbalète de sa carrière, l’arc de ses Compétences d’espèce', () => {
    expect(groupesVendus(auHameau(3, 3, 0, '4e'), 'chasseur-de-primes')).toEqual(['arbalete', 'arc', 'base', 'entraves']);
  });
});

describe('les achats de la forge', () => {
  it('l’Ingénieur achète une arme d’ingénierie au palier rare, avec ses munitions', () => {
    const e = auHameau(2, 2);
    const h = recrue(e, profilDe('ingenieur'));
    expect(acheterUneArme(e, h.c.id, 'pistolet-a-repetition')).toBeNull();
    const tir = panoplie(e.heros(h.c.id)!).tir;
    expect(tir).toMatchObject({ id: 'pistolet-a-repetition', munitions: { label: 'Balle et Poudre' } });
    expect(tir?.munitions?.nombre).toBeGreaterThan(0);
  });

  it('une arme à distance dont la fiche ne nomme aucune munition reçoit celle de sa famille', () => {
    const e = auHameau(3, 1);
    const h = recrue(e, profilDe('ingenieur'));
    expect(acheterUneArme(e, h.c.id, 'arquebuse')).toBeNull();
    expect(MUNITIONS.arquebuse).toBe('balle-et-poudre');
    expect(panoplie(e.heros(h.c.id)!).tir?.munitions?.nombre).toBeGreaterThan(0);
  });

  it('l’arbalète va au set de tir d’un héros sans Projectiles et lui laisse son arme de mêlée', () => {
    const e = auHameau(7, 0);
    const h = recrue(e, profilDe('soldat'));
    const melee = panoplie(h).main!.id;
    expect(acheterUneArme(e, h.c.id, 'arbalete')).toBeNull();
    expect(panoplie(e.heros(h.c.id)!)).toMatchObject({ main: { id: melee }, tir: { id: 'arbalete' } });
  });

  it('le Duelliste de niveau 3 qui manie deux armes achète un second pistolet, tenu en main secondaire du set de tir', () => {
    const e = auHameau(6, 2);
    for (let i = 0; i < 2; i++) expect(ameliorer(e, 'salle')).toBeNull();
    const auPistolet = (n = 0): Heros => { const r = recrue(e, { ...profilDe('duelliste'), niveau: 3 }); return panoplie(r).tir?.id === 'pistolet' || n > 40 ? r : auPistolet(n + 1); };
    const h = auPistolet();
    h.c.xp = 1000;
    expect(acheter(e, h.c.id, { genre: 'talent', ref: { id: 'maniement-de-deux-armes' } })).toBeNull();
    if (panoplie(e.heros(h.c.id)!).tir?.id !== 'pistolet') expect(acheterUneArme(e, h.c.id, 'pistolet')).toBeNull(); // l'arme de tir de la recrue est tirée au sort
    expect(acheterUneArme(e, h.c.id, 'pistolet')).toBeNull();
    const membre = e.heros(h.c.id)!.c;
    const tir = membre.loadouts!.find((l) => membre.items!.find((i) => i.uid === l.main)?.trappingId === 'pistolet')!;
    expect(membre.items!.find((i) => i.uid === tir.secondaire)?.trappingId).toBe('pistolet');
  });
});

describe('l’achat paie par les bourses des héros', () => {
  it('l’arme se paie par la cotisation de la compagnie quand la bourse de l’acheteur n’y suffit pas, et va à l’acheteur', () => {
    const e = auHameau(7, 0);
    const h = recrue(e, profilDe('soldat'));
    const prix = toBrass(prixDAchat('arbalete', ECHELLE_DES_PRIX)!) / PA_PER_CO;
    poserLaBourse(e, 0);
    poserLaBourse(e, prix, e.roster.filter((x) => x.c.id !== h.c.id));
    expect(acheterUneArme(e, h.c.id, 'arbalete')).toBeNull();
    expect(couronnes(e.roster)).toBe(0);
    expect(panoplie(e.heros(h.c.id)!).tir?.id).toBe('arbalete');
    expect(e.roster.filter((x) => x.c.id !== h.c.id).every((x) => !x.c.items?.some((i) => i.trappingId === 'arbalete'))).toBe(true);
  });

  it('une arme que le héros ne peut pas tenir n’est pas achetée : rien n’est débité ni remis', () => {
    const e = auHameau(7, 0);
    const h = recrue(e, profilDe('pyromancien'));
    expect(panoplie(h).main?.mains).toBe(2);
    const bourses = e.roster.map((x) => couronnes([x]));
    const objets = h.c.items!.map((i) => i.uid);
    expect(acheterUneArme(e, h.c.id, 'bouclier')).toBe(humanizeRefus({ motif: 'offHandTwoHanded' }));
    expect(e.roster.map((x) => couronnes([x]))).toEqual(bourses);
    expect(e.heros(h.c.id)!.c.items!.map((i) => i.uid)).toEqual(objets);
  });

  it('un achat que les bourses de la compagnie ne couvrent pas est refusé sans débit', () => {
    const e = auHameau(5, 0);
    poserLaBourse(e, 0);
    const h = e.roster[0];
    const rations = () => provisionsPortees(e, e.heros(h.c.id)!).find((p) => p.id === 'ration')?.nombre ?? 0;
    const avant = rations();
    const prix = prixDAchat('ration', ECHELLE_DES_PRIX)!;
    expect(acheterUneProvision(e, h.c.id, 'ration')).toBe(humanizeRefus({ motif: 'bourseInsuffisante', cout: prix }));
    expect([rations(), couronnes(e.roster)]).toEqual([avant, 0]);
  });
});

describe('armures de la forge', () => {
  const soldat = (e: PartieDuRoguelite) => { const h = recrue(e, profilDe('soldat')); return h; };
  /** Un soldat sans armure : sa dotation laissée au sac des autres. */
  const sansArmure = (e: PartieDuRoguelite) => { const h = soldat(e); poserLInventaire(h.c, h.c.items!.filter((i) => i.kind !== 'armor')); return h; };
  const partout = (n: number) => ['Tête', 'Bras', 'Corps', 'Jambes'].map((zone) => ({ zone, pa: n }));
  const armuresDe = (h: ReturnType<typeof soldat>) => h.c.items!.filter((i) => i.kind === 'armor').map((i) => i.trappingId).sort();
  /** Un lanceur de sorts de la carrière `id`, sa Voie apprise au jeu (`acheter`), à la forge de palier 2. */
  const mage = (id: string) => {
    const e = auHameau(11, 2);
    expect(ameliorer(e, 'salle')).toBeNull();
    const h = recrue(e, profilDe(id));
    Object.assign(h.c, porterAuNiveau(h.c, 2, e.etat.forgerUnId, sourceDeLaGraine));
    h.c.xp = 1000;
    const voie = voieDe(h.c.career, h.c, e.etat.catalogue)!;
    expect(acheter(e, h.c.id, { genre: 'talent', ref: { id: voie.talent, spec: voie.spec } })).toBeNull();
    return { e, h };
  };

  it('la forge vend exactement les trois armures de l’option, chacune au palier de sa Disponibilité (CRB 087 l.93-95)', () => {
    expect([0, 1, 2, 3].map((palier) => { const e = auHameau(1, palier); return armuresEnVente(e, sansArmure(e)).map((a) => a.id); })).toEqual([
      ['armure-legere'], ['armure-legere', 'armure-moyenne'], ['armure-legere', 'armure-moyenne', 'armure-lourde'], ['armure-legere', 'armure-moyenne', 'armure-lourde'],
    ]);
  });

  it('la recrue porte sa dotation lue en armure d’une pièce ; l’armure moyenne achetée, tenue entière, la remplace sur toutes les Localisations (CRB 087 l.89, l.93-94)', () => {
    const e = auHameau(4, 1);
    const h = soldat(e);
    expect(armuresDe(h)).toEqual(['armure-legere']);
    const or = couronnes(e.roster);
    const moyenne = armuresEnVente(e, h).find((a) => a.id === 'armure-moyenne')!;
    expect(acheterUneArmure(e, h.c.id, 'armure-moyenne')).toBeNull();
    expect(couronnes(e.roster)).toBe(or - toBrass(moyenne.prix) / PA_PER_CO);
    const membre = e.heros(h.c.id)!;
    expect(armuresDe(membre)).toEqual(['armure-moyenne']);
    expect(membre.c.items!.filter((i) => i.kind === 'armor').map((i) => i.equipped)).toEqual([true]);
    expect(protection(membre.c)).toEqual(partout(3));
    expect(protection(membre.c)).toEqual(moyenne.pa);
    expect(panoplie(membre).armure).toMatchObject({ label: 'Armure moyenne', enc: moyenne.enc });
    expect(acheterUneArmure(e, h.c.id, 'armure-moyenne')).toBe('Il la porte déjà.');
    expect(armuresEnVente(e, membre).map((a) => a.id)).toEqual(['armure-legere']);
  });

  it('les trois armures d’une pièce sont des tenues entières : la dernière revêtue remplace la précédente (CRB 087 l.89, l.93-95)', () => {
    const porte = (ids: string[]) => {
      const e = auHameau(2, 2), h = sansArmure(e);
      for (const id of ids) expect(acheterUneArmure(e, h.c.id, id)).toBeNull();
      const membre = e.heros(h.c.id)!;
      return { armures: armuresDe(membre), pa: protection(membre.c) };
    };
    expect(porte(['armure-legere', 'armure-lourde'])).toEqual({ armures: ['armure-lourde'], pa: partout(5) });
    expect(porte(['armure-lourde', 'armure-moyenne'])).toEqual({ armures: ['armure-moyenne'], pa: partout(3) });
    expect(porte(['armure-moyenne', 'armure-legere'])).toEqual({ armures: ['armure-legere'], pa: partout(1) });
  });

  it('l’offre dit ce que le héros porterait : PA, Encombrement et Défauts de l’armure, tenue entière (CRB 087 l.89)', () => {
    const e = auHameau(1, 2), h = soldat(e);
    expect(acheterUneArmure(e, h.c.id, 'armure-moyenne')).toBeNull();
    const membre = e.heros(h.c.id)!;
    const lourde = armuresEnVente(e, membre).find((a) => a.id === 'armure-lourde')!;
    expect(lourde.prix).toEqual(prixDAchat('armure-lourde', ECHELLE_DES_PRIX));
    expect(lourde.pa).toEqual(partout(5));
    expect(lourde.enc).toBeGreaterThan(panoplie(membre).armure!.enc);
    expect(lourde.qualites.filter((q) => q.defaut).map((q) => q.nom)).toContain('Points faibles');
    expect(new Set(lourde.qualites.map((q) => q.nom)).size).toBe(lourde.qualites.length);
  });

  it('les anciennes mailles rechargées forment une armure moyenne, que la lourde remplace (CRB 087 l.89)', () => {
    const e = auHameau(3, 2), h = soldat(e);
    const mailles = ['coiffe-de-mailles', 'cotte-de-mailles', 'chausses-de-mailles'].map((id) => ({
      ...gabaritDObjet(id)!, uid: `v2-${id}`, equipped: true,
    }));
    poserLInventaire(h.c, [...h.c.items!.filter((i) => i.kind !== 'armor'), ...mailles]);
    const relue = relireLaPartie(e), r = relue.roster.find((x) => x.c.id === h.c.id)!;
    expect(armuresDe(r)).toEqual(['armure-moyenne']);
    expect(armuresEnVente(relue, r).map((a) => a.id)).toEqual(['armure-legere', 'armure-lourde']);
    expect(acheterUneArmure(relue, r.c.id, 'armure-moyenne')).toBe('Il la porte déjà.');
    expect(acheterUneArmure(relue, r.c.id, 'armure-lourde')).toBeNull();
    const membre = relue.heros(r.c.id)!;
    expect([armuresDe(membre), protection(membre.c)]).toEqual([['armure-lourde'], partout(5)]);
  });

  it('la forge refuse au Pyromancien toute armure, et à l’Alchimiste, qui porte déjà la moyenne, le cuir des autres (CRB 070 l.143 ; CRB 087 l.89)', () => {
    const refus = (id: string) => {
      const { e, h } = mage(id);
      return ['armure-legere', 'armure-moyenne', 'armure-lourde'].map((a) => {
        const relue = relireLaPartie(e);
        try {
          return acheterUneArmure(relue, h.c.id, a)?.match(/−\d DR/)?.[0] ?? null;
        } finally {
          relue.session.partie.fermer();
        }
      });
    };
    expect(refus('pyromancien')).toEqual(['−1 DR', '−3 DR', '−5 DR']);
    expect(refus('alchimiste')).toEqual(['−1 DR', null, '−1 DR']);
  });
});

describe('potions et remèdes à l’Hospice de Shallya', () => {
  it('sous le 4e, le relais ne vend pas la potion de guérison ; l’hospice relevé la vend (LDB 72 l.24)', () => {
    const e = auHameau(5, 0, 0, '4e');
    for (let i = 0; i < 2; i++) expect(ameliorer(e, 'relais')).toBeNull();
    const h = recrue(e, profilDe('soldat'));
    expect(acheterUneProvision(e, h.c.id, 'potion-de-guerison')).toBe('L’hospice n’en vend pas encore.');
    expect(ameliorer(e, 'hospice')).toBeNull();
    expect(provisionsEnVente(e).map((a) => a.id)).toContain('potion-de-guerison');
    expect(acheterUneProvision(e, h.c.id, 'potion-de-guerison')).toBeNull();
    expect(provisionsPortees(e, e.heros(h.c.id)!).map((p) => p.id)).toEqual(['potion-de-guerison']);
  });

  it('lit le refus de la potion sur la partie : héros en réserve, puis dose de la rencontre (LDB 72 l.24)', () => {
    const e = auHameau(5, 0, 1, '4e');
    try {
      const id = e.roster[0].c.id;
      const potion = 'potion-de-guerison';
      const h = () => e.heros(id)!;
      const portee = () => provisionsPortees(e, h()).find((p) => p.id === potion)!;
      expect(acheterUneProvision(e, id, potion)).toBeNull();
      expect(acheterUneProvision(e, id, potion)).toBeNull();
      poserLesBlessures(h().c, { ...h().c.wounds, current: 1 });
      expect(portee().refus).toBe(t('refus.objetHorsDesHeros'));

      expect(partir(e, 'reikwald', [id])).toBeNull();
      expect(portee().refus).toBeNull();
      const nombre = portee().nombre;
      utiliserUneProvision(e, id, portee().uid);
      expect(h().c.wounds.current).toBeGreaterThan(1);
      expect(portee().nombre).toBe(nombre - 1);

      poserLesBlessures(h().c, { ...h().c.wounds, current: 1 });
      const refus = t('refus.doseDejaPrise.rencontre', { qui: nomDe(h().c), objet: portee().label });
      expect(portee().refus).toBe(refus);
      expect(utiliserUneProvision(e, id, portee().uid)).toBe(refus);
      expect(portee().nombre).toBe(nombre - 1);
    } finally { e.session.partie.fermer(); }
  });

  it('chaque palier de l’hospice relevé ouvre une Disponibilité de plus de sa sélection, offerte par le cœur de la partie (CRB 097 ; #6981)', () => {
    const paliers = (coeur?: Coeur) => [1, 2, 3].map((palier) => provisionsEnVente(auHameau(1, 0, palier, coeur)).map((a) => a.id).sort());
    expect(paliers()).toEqual([
      ['cataplasme-de-guerison', 'potion-de-vitalite', 'soude-commune'],
      ['cataplasme-de-guerison', 'faxtoryll', 'potion-de-vitalite', 'racine-des-tombes', 'soude-commune'],
      ['cataplasme-de-guerison', 'faxtoryll', 'potion-de-vitalite', 'racine-des-tombes', 'soude-commune'],
    ]);
    expect(paliers('4e')).toEqual([
      ['cataplasme-de-guerison', 'potion-de-guerison', 'potion-de-vitalite', 'soude-commune'],
      ['cataplasme-de-guerison', 'potion-de-guerison', 'potion-de-vitalite', 'racine-des-tombes', 'soude-commune'],
      ['cataplasme-de-guerison', 'faxtoryll', 'potion-de-guerison', 'potion-de-vitalite', 'racine-des-tombes', 'soude-commune'],
    ]);
  });
});
