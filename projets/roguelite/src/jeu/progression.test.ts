import { equipementManquant } from '../../../../src/noyau/monde/planDuNiveau';
import { casesDuNiveau } from '../../../../src/engine/casesDeCarriere';
import { describe, expect, it } from 'vitest';
import {
  acheter,
  acheterUnPas,
  acheterUneArmure,
  ameliorer,
  suivreLePlanDuHeros,
  competencesMontrees,
  objetDuHameau,
  offresDeCarriere,
  recrue,
  refusDeLObjet,
  selectionDuRoguelite,
  PROFILS,
  type CibleDuPas,
  type PartieDuRoguelite,
  type Heros,
} from './index';
import { prixDuPas } from './carrieres.testkit';
import { partieNeuve } from './salles.testkit';
import {
  planDuNiveau,
  porterAuNiveau,
  prixDuSort,
  progression,
  sortsDeLaVoie,
  type EtapeDuPlan,
} from '../noyau';
import { memeSpecialisation, planDe, refCouvre } from '../../../../src/noyau';
import { createHero } from '../../../../src/engine/character';
import { buildAdvancementView, HORS_COMBAT, type Combatant } from '../../../../src/noyau';
import { alchimiste4eAvecMetiers, heros4e, JEU_4E, jouerLesAchatsAuNoyau, recrue5e, verifierLePrixDuPlan } from './recrue5e.testkit';
import { couronnes, poserLaBourse, poserLesTrophees } from './bourse.testkit';
import { sourceDeLaGraine } from '../noyau';

/** Une recrue de `carriere` portée au niveau `niveau`, la salle d'armes bâtie par le jeu (`ameliorer`) jusqu'à
 *  enseigner le niveau 3. */
function recrueDe(carriere: string, niveau: number, xp: number): { e: PartieDuRoguelite; h: Heros } {
  const e = partieNeuve(7);
  poserLaBourse(e, 10_000); poserLesTrophees(e, 10);
  expect(ameliorer(e, 'salle')).toBeNull();
  expect(ameliorer(e, 'salle')).toBeNull();
  const h = recrue(e, PROFILS.find((p) => p.id === carriere)!);
  Object.assign(h.c, porterAuNiveau(h.c, niveau, e.etat.forgerUnId, sourceDeLaGraine));
  h.c.xp = xp;
  return { e, h };
}
const soldat = (niveau: number, xp: number) => recrueDe('soldat', niveau, xp);
/** Un Soldat 4e (`heros4e`) au roster d'une partie sous la 4e dont la salle d'armes est bâtie. */
function soldat4e(xp: number): { e: PartieDuRoguelite; h: Heros } {
  const e = partieNeuve(7, '4e');
  poserLaBourse(e, 10_000); poserLesTrophees(e, 10);
  expect(ameliorer(e, 'salle')).toBeNull();
  const h = heros4e('soldat', 3, xp, createHero);
  e.etat.fixerLeGroupe([...e.etat.party, h.c]);
  return { e, h: e.heros(h.c.id)! };
}

/** Le plan conseillé du héros sous la sélection du roguelite, lu au noyau. */
const competencesTenues = (c: Combatant) => progression(c, JEU_4E).conditions.find((x) => x.genre === 'competences')?.n;
const planDuHeros = (e: PartieDuRoguelite, h: Heros) => planDuNiveau(h.c, sourceDeLaGraine, selectionDuRoguelite(e, h), e.etat.catalogue);
const totalDe = (etapes: readonly EtapeDuPlan[]) => etapes.reduce((s, x) => s + x.cout, 0);
/** Le coût des achats d'un suivi jusqu'à son premier passage de niveau compris (`suivreLePlan` recommence au niveau
 *  atteint). */
const coutDuPremierNiveau = (achats: readonly EtapeDuPlan[]) => totalDe(achats.slice(0, achats.findIndex((a) => a.genre === 'niveau') + 1));
/** Le plan du héros suivi par l'exécuteur du noyau, sur le canal d'achat du roguelite. */
const suivre = (e: PartieDuRoguelite, h: Heros) => suivreLePlanDuHeros(e, h.c.id);

const CC: CibleDuPas = { genre: 'carac', id: 'capacite-de-combat' };
const augsCC = (h: Heros) => h.c.charAdvances?.['capacite-de-combat'] ?? 0;
function prixCC(c: Combatant, fois = 1): number {
  const joue = jouerLesAchatsAuNoyau({ ...c, xp: 100_000 }, [{ ...CC, fois }]);
  expect(joue.refus).toBeNull();
  return joue.couts[0];
}

describe('progression 4e : pas de +5', () => {
  it('de +3 à +5, un pas achète 2 Augmentations au prix du noyau ; de +5 à +10, il en achète 5', () => {
    const { e, h } = soldat4e(5000);
    const membre = () => e.heros(h.c.id)!;
    while (augsCC(membre()) % 5 !== 3) expect(acheter(e, h.c.id, CC)).toBeNull();
    const trois = augsCC(membre());
    const deux = prixCC(membre().c, 2);
    expect(prixDuPas(e, membre(), CC)).toBe(deux);
    expect(acheterUnPas(e, h.c.id, CC)).toEqual({ fois: 2, cout: deux, refus: null });
    expect(augsCC(membre())).toBe(trois + 2);
    const cinq = prixCC(membre().c, 5);
    expect(prixDuPas(e, membre(), CC)).toBe(cinq);
    expect(acheterUnPas(e, h.c.id, CC)).toEqual({ fois: 5, cout: cinq, refus: null });
    expect(augsCC(membre())).toBe(trois + 7);
  });

  it('PX insuffisants : le pas s’arrête au refus du noyau et ne débite que ce qui a été acheté', () => {
    const { e, h } = soldat4e(0);
    const avant = augsCC(h);
    const prix = prixCC(h.c);
    h.c.xp = prix + 1;
    const r = acheterUnPas(e, h.c.id, CC);
    expect(r).toMatchObject({ fois: 1, cout: prix });
    expect(r.refus).toBeTruthy();
    const membre = e.heros(h.c.id)!;
    expect(augsCC(membre)).toBe(avant + 1);
    expect(membre.c.xp).toBe(1);
  });
});

describe('progression : plan conseillé', () => {
  it('en 4e le plan apprend le Talent du niveau et paie les achats annoncés. LDB 07 l.124 ; LDB 10 l.887', () => {
    const { e, h } = soldat4e(20_000);
    h.c.talents = [{ talentId: 'oreille-absolue', times: 1 }];
    h.c.skills.push({ id: 'divertissement', spec: 'chant', characteristic: 'sociabilite', advances: 5 });
    const affichee = progression(h.c, e.etat.catalogue);
    const plan = planDuHeros(e, h);
    expect(affichee.competences).toContainEqual(expect.objectContaining({ ref: { id: 'divertissement', spec: 'chant' }, points: 5 }));
    expect(affichee.conditions).toContainEqual({ genre: 'talent', n: 0, sur: 1 });
    expect(plan[0]?.genre).toBe('talent');
    const joue = verifierLePrixDuPlan(h.c, plan);
    expect(joue.careerLevel).toBe(2);
    const r = suivre(e, h);
    expect(e.heros(h.c.id)!.c.careerLevel).toBeGreaterThanOrEqual(2);
    expect(coutDuPremierNiveau(r.achats)).toBe(totalDe(plan));
  });

  it('en 4e le plan achète une seule des deux options d’un emplacement ouvert. VDM 30 l.36', () => {
    const { c } = alchimiste4eAvecMetiers(9, createHero);
    const optionDuMetier = (r: { id: string; spec?: string }) => r.id === 'metier' && (r.spec === 'forgeron' || r.spec === 'orfevre');
    const metiers = (hero: Combatant) => progression(hero, JEU_4E).competences
      .filter((k) => optionDuMetier(k.ref))
      .map((k) => ({ spec: k.ref.spec, points: k.points }));
    expect(competencesTenues(c)).toBe(6);
    expect(metiers(c)).toEqual([{ spec: 'forgeron', points: 9 }, { spec: 'orfevre', points: 9 }]);

    const plan = planDuNiveau(c, sourceDeLaGraine, (a) => a.genre !== 'competence' || optionDuMetier(a.ref), JEU_4E);
    const achatsMetier = plan.filter((x) => x.genre === 'competence' && optionDuMetier(x.ref));
    expect(achatsMetier).toHaveLength(1);
    const premier = achatsMetier[0];
    if (premier?.genre !== 'competence') throw new Error('Le plan doit acheter un Métier.');
    const apres = jouerLesAchatsAuNoyau(c, [premier], '4e');
    expect(apres.refus).toBeNull();
    expect(apres.couts).toEqual([premier.cout]);
    expect(metiers(apres.heros)).toEqual([{ spec: premier.ref.spec, points: 10 }]);
    expect(competencesTenues(apres.heros)).toBe(7);

    const joue = verifierLePrixDuPlan(c, plan, '4e');
    expect(joue.careerLevel).toBe(3);
    expect(competencesTenues({ ...joue, careerLevel: 2 })).toBe(8);
  });

  it.each([5, 4])('signale le refus de passage quand Musicien est au seuil sans désignation (CC +%i). LDB 08 l.1386', (cc) => {
    const { e, h } = soldat4e(20_000);
    const c = h.c;
    c.careerSlotChoices = {};
    const vue = buildAdvancementView(HORS_COMBAT, c);
    c.charAdvances = Object.fromEntries(vue.chars.filter((r) => r.inCareer).map((r) => [r.key, r.key === CC.id ? cc : 5]));
    const musiciens = vue.skillSlotsOpen.flatMap((r) => r.options).filter((r) => r.skill.id === 'musicien');
    expect(musiciens).toHaveLength(2);
    c.skills = vue.skills.filter((r) => r.inCareer && r.dansUnEmplacement && r.skill.id !== 'musicien')
      .map((r) => ({ ...r.skill, characteristic: r.characteristic, advances: 5 }));
    c.skills.push(...musiciens.map((r) => ({ ...r.skill, characteristic: r.characteristic, advances: 5 })));
    expect(competencesTenues(c)).toBe(7);

    const plan = planDuHeros(e, h);
    expect(plan).toHaveLength(5 - cc);
    const joue = jouerLesAchatsAuNoyau(c, [...plan, { genre: 'niveau', fois: 1 }]);
    expect(joue.refus).toBeTruthy();
    const r = suivre(e, h);
    expect({ achats: r.achats.filter((a) => a.genre !== 'objet'), cout: r.cout, refus: r.refus }).toEqual({ achats: plan, cout: totalDe(plan), refus: joue.refus });
    const membre = e.heros(h.c.id)!.c;
    expect(membre.careerLevel).toBe(1);
    expect(membre.skills.filter((s) => s.id === 'musicien').map((s) => s.advances)).toEqual([5, 5]);
    expect(competencesTenues(membre)).toBe(7);
  });

  it('chaque étape de Caractéristique ou de Compétence est un pas, qui finit sur un multiple de cinq', () => {
    for (const p of PROFILS) {
      const { e, h } = recrueDe(p.id, 1, 0);
      const augs = new Map<string, number>([
        ...progression(h.c, e.etat.catalogue).caracs.map((k) => [k.id, k.points] as [string, number]),
        ...progression(h.c, e.etat.catalogue).competences.map((k) => [`${k.ref.id}:${k.ref.spec ?? ''}`, k.points] as [string, number]),
      ]);
      for (const x of planDuHeros(e, h)) {
        if (x.genre !== 'carac' && x.genre !== 'competence') continue;
        const cle = x.genre === 'carac' ? x.id : `${x.ref.id}:${x.ref.spec ?? ''}`;
        const fin = augs.get(cle)! + x.points;
        expect(x.fois, `${p.id} ${x.label}`).toBeLessThanOrEqual(5);
        expect(fin % 5, `${p.id} ${x.label}`).toBe(0);
        augs.set(cle, fin);
      }
    }
  });

  it('suivi en un clic avec assez de PX, il passe un Soldat de niveau 1 au niveau 2 au prix annoncé', () => {
    const { e, h } = soldat(1, 5000);
    const plan = planDuHeros(e, h);
    expect(plan[plan.length - 1]).toMatchObject({ genre: 'niveau' });
    expect(totalDe(plan)).toBeLessThanOrEqual(5000);
    const r = suivre(e, h);
    const membre = e.heros(h.c.id)!.c;
    expect(membre.careerLevel).toBeGreaterThanOrEqual(2);
    expect(coutDuPremierNiveau(r.achats)).toBe(totalDe(plan));
    expect(membre.xp).toBe(5000 - r.cout);
  });

  it('avec peu de PX, le plan s’achète dans l’ordre jusqu’à épuisement', () => {
    const { e, h } = soldat(1, 0);
    const plan = planDuHeros(e, h);
    const premiere = plan[0];
    h.c.xp = premiere.cout + 1;
    const joue = jouerLesAchatsAuNoyau(h.c, plan);
    const r = suivre(e, h);
    const [qui, cout] = [h.c.label, plan[joue.couts.length].cout];
    expect(joue.refus).toEqual({ motif: 'pxInsuffisantsDuHeros', qui, cout });
    expect(r.refus).toBe(`${qui} : PX insuffisants (${cout}).`);
    expect(r.achats.map((x) => x.cout)).toEqual(joue.couts);
    expect(r.achats[0]).toEqual(premiere);
    expect(r.achats.length).toBeLessThanOrEqual(2);
    const membre = e.heros(h.c.id)!.c;
    expect(membre.careerLevel).toBe(1);
    expect(membre.xp).toBe(premiere.cout + 1 - r.cout);
  });

  it('le plan préfère une Compétence utile à Musicien et Pari quand les deux complètent l’exigence', () => {
    const { e, h } = soldat(2, 0);
    const offertes = offresDeCarriere(e, h).competences;
    expect(offertes.find((k) => k.ref.id === 'musicien')?.utile).toBe(false);
    expect(offertes.find((k) => k.ref.id === 'survie-en-exterieur')?.utile).toBe(true);
    const etapes = planDuHeros(e, h).flatMap((x) => (x.genre === 'competence' ? [x.ref] : []));
    const competences = etapes.map((r) => r.id);
    expect(etapes.filter((r) => !offertes.find((k) => k.ref.id === r.id && k.ref.spec === r.spec)?.utile)).toEqual([]);
    expect(competences).not.toContain('musicien');
    expect(competences).not.toContain('pari');
  });
});

describe('progression : plan de carrière', () => {
  it('le suivi du plan porte le héros relu au niveau que la salle d’armes enseigne', () => {
    const e = partieNeuve(7000);
    poserLaBourse(e, 1e6); poserLesTrophees(e, 99);
    ameliorer(e, 'relais'); ameliorer(e, 'salle'); ameliorer(e, 'salle');
    const { id } = recrue(e, PROFILS[0]).c;
    e.heros(id)!.c.xp = 15_000;
    suivreLePlanDuHeros(e, id);
    expect(e.heros(id)!.c.careerLevel).toBe(3);
  });

  it('le suivi achète aux échoppes l’objet traduit du plan qui manque à la recrue et le lui fait porter ; l’objet que la forge ne vend pas encore est sauté, puis acheté quand son palier l’ouvre ; un deuxième suivi ne rachète rien', () => {
    const e = partieNeuve(7);
    poserLaBourse(e, 10_000); poserLesTrophees(e, 10);
    expect(ameliorer(e, 'salle')).toBeNull();
    const { id } = recrue(e, PROFILS.find((p) => p.id === 'soldat')!).c;
    e.heros(id)!.c.xp = 5000;
    const membre = () => e.heros(id)!;
    const objetsPris = () => suivreLePlanDuHeros(e, id).achats.flatMap((a) => (a.genre === 'objet' ? [a.ref.id] : []));
    const porte = (ref: string) => {
      const objet = objetDuHameau(ref)!;
      const tenus = new Set((membre().c.loadouts ?? []).flatMap((l) => [l.main, l.secondaire]));
      return (membre().c.items ?? []).some((i) => i.trappingId === objet.id && (objet.genre === 'munition' || objet.genre === 'remede' || i.equipped || tenus.has(i.uid)));
    };
    const sautes = () => equipementManquant(membre().c).map(({ ref }) => ({ ref: ref.id, refus: refusDeLObjet(e, membre(), ref.id) }));

    const or = couronnes(e.roster);
    const pris = objetsPris();
    expect(membre().c.careerLevel).toBe(2);
    expect(pris.length).toBeGreaterThan(0);
    for (const ref of pris) expect(porte(ref), ref).toBe(true);
    expect(couronnes(e.roster)).toBeLessThan(or);
    const avant = sautes();
    expect(avant.length).toBeGreaterThan(0);
    for (const x of avant) expect(x.refus, x.ref).toBeTruthy();
    expect(objetsPris()).toEqual([]);

    expect(ameliorer(e, 'forge')).toBeNull();
    expect(ameliorer(e, 'forge')).toBeNull();
    const plusTard = objetsPris();
    expect(plusTard.length).toBeGreaterThan(0);
    for (const ref of plusTard) {
      expect(avant.map((x) => x.ref), ref).toContain(ref);
      expect(porte(ref), ref).toBe(true);
    }
    for (const x of sautes()) expect(x.refus, x.ref).toBeTruthy();
    expect(objetsPris()).toEqual([]);
  });

  it('l’armure d’une pièce achetée plus lourde que la pièce du plan la couvre : rien ne manque à la recrue, le suivi n’achète aucun objet (MyEdO/game#5601)', () => {
    const e = partieNeuve(7);
    poserLaBourse(e, 10_000); poserLesTrophees(e, 10);
    expect(ameliorer(e, 'forge')).toBeNull();
    expect(ameliorer(e, 'forge')).toBeNull();
    const { id } = recrue(e, PROFILS.find((p) => p.id === 'soldat')!).c;
    expect(acheterUneArmure(e, id, 'armure-moyenne')).toBeNull();
    expect(equipementManquant(e.heros(id)!.c)).toEqual([]);
    expect(suivreLePlanDuHeros(e, id).achats.filter((a) => a.genre === 'objet')).toEqual([]);
  });

  /** Une recrue du profil `pid`, le hameau bâti au maximum, riche et pourvue de PX ; `objets` suit son plan et rend les
   *  objets achetés. */
  function suiviAuMaximum(pid: string) {
    const e = partieNeuve(7000); poserLaBourse(e, 1e6); poserLesTrophees(e, 99);
    for (const b of ['relais', 'salle', 'forge', 'hospice'] as const) while (!ameliorer(e, b));
    const { id } = recrue(e, PROFILS.find((p) => p.id === pid)!).c;
    e.heros(id)!.c.xp = 15_000;
    const objets = () => suivreLePlanDuHeros(e, id).achats.flatMap((a) => (a.genre === 'objet' ? [a.ref.id] : []));
    return { e, id, objets };
  }

  it.each(PROFILS.map((p) => p.id))('%s : après un suivi du plan, rien de ce que le hameau lui remet ne manque, et un deuxième suivi ne rachète aucun objet', (pid) => {
    const { e, id, objets } = suiviAuMaximum(pid);
    objets();
    expect(equipementManquant(e.heros(id)!.c).filter(({ ref }) => !refusDeLObjet(e, e.heros(id)!, ref.id))).toEqual([]);
    expect(objets()).toEqual([]);
    expect(e.etat.pendingCascade).toBeNull();
  });

  it('le chasseur reçoit chaque lot de munition que son plan nomme : après un suivi au niveau 3 ou au-delà, rien ne lui manque (MyEdO/game#5601)', () => {
    const { e, id, objets } = suiviAuMaximum('chasseur');
    objets();
    expect(e.heros(id)!.c.careerLevel).toBeGreaterThanOrEqual(3);
    expect(equipementManquant(e.heros(id)!.c).filter(({ ref }) => objetDuHameau(ref.id)?.genre === 'munition')).toEqual([]);
  });

  it('un Talent que le plan de la carrière nomme au niveau de la recrue, offert, retenu et pas encore pris, est pris par son plan et par le suivi', () => {
    const pris: string[] = [];
    for (const p of PROFILS) {
      const { e, h } = recrueDe(p.id, p.niveau, 100_000);
      const niveau = String(h.c.careerLevel ?? 1) as '1';
      const retenu = selectionDuRoguelite(e, h);
      const nommes = (planDe(h.c)?.talents[niveau] ?? []).flatMap((t) => progression(h.c, e.etat.catalogue).talents
        .filter((o) => refCouvre(t, o.ref) && retenu({ genre: 'talent', ref: o.ref }) && !h.c.talents.some((x) => x.talentId === o.ref.id))
        .slice(0, 1).map((o) => o.ref));
      for (const ref of nommes) {
        expect(planDuHeros(e, h), `${p.id} ${ref.id}`).toContainEqual(expect.objectContaining({ genre: 'talent', ref }));
        suivre(e, h);
        expect(e.heros(h.c.id)!.c.talents.some((x) => x.talentId === ref.id && memeSpecialisation(x.spec, ref.spec)), `${p.id} ${ref.id}`).toBe(true);
        pris.push(`${p.id}:${ref.id}`);
      }
    }
    expect(pris.length, 'aucune recrue dont le plan nomme un Talent à prendre').toBeGreaterThan(0);
  });
});

describe('progression : Compétences montrées', () => {
  it('seules les utiles, plus celles « pour le niveau » que le plan conseillé prend', () => {
    for (const p of PROFILS) {
      const { e, h } = recrueDe(p.id, 1, 0);
      const plan = planDuHeros(e, h).flatMap((x) => (x.genre === 'competence' ? [`${x.ref.id}:${x.ref.spec ?? ''}`] : []));
      for (const k of competencesMontrees(e, h)) {
        expect(k.utile !== k.pourLeNiveau, `${p.id} ${k.label}`).toBe(true);
        if (k.pourLeNiveau) expect(plan, `${p.id} ${k.label}`).toContain(`${k.ref.id}:${k.ref.spec ?? ''}`);
      }
      const montrees = competencesMontrees(e, h).map((k) => `${k.ref.id}:${k.ref.spec ?? ''}`);
      expect(offresDeCarriere(e, h).competences.filter((k) => k.utile).every((k) => montrees.includes(`${k.ref.id}:${k.ref.spec ?? ''}`))).toBe(true);
    }
  });
});

describe('progression 5e : le même code, au barème du héros', () => {
  it('le prix d’un Sort se lit au catalogue de la partie : le premier offert au cœur 5e, payé au cœur 4e (CRB 021 l.33 ; LDB 10 l.623)', () => {
    const { e, h } = recrue5e(5000);
    const c: Combatant = { ...h.c, spells: [], talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] };
    const prix = [e.etat.catalogue, JEU_4E].map((cat) => prixDuSort(c, sortsDeLaVoie('magie-des-arcanes', 'feu', cat)[0], cat));
    expect(prix).toEqual([0, 100]);
  });

  it('un pas de +5 achète une Augmentation de 5 points, au prix du noyau', () => {
    const { e, h } = recrue5e(5000);
    const avant = augsCC(h);
    const prix = prixCC(h.c);
    expect(prixDuPas(e, h, CC)).toBe(prix);
    expect(acheterUnPas(e, h.c.id, CC)).toEqual({ fois: 1, cout: prix, refus: null });
    expect(augsCC(e.heros(h.c.id)!)).toBe(avant + 5);
  });

  it('le plan avec un Talent paie chaque étape au prix du geste réel et s’arrête à dix cases', () => {
    const { e, h } = recrue5e(100_000);
    h.c.talents = [];
    expect(progression(h.c, e.etat.catalogue).complet).toBe(false);
    const plan = planDuHeros(e, h);
    const premiere = plan[0];
    if (premiere?.genre !== 'talent') throw new Error('Le premier achat doit être un Talent.');
    const joue = verifierLePrixDuPlan(h.c, plan);
    expect(joue.careerLevel).toBe(2);
    expect(joue.talents).toEqual(expect.arrayContaining([expect.objectContaining({ talentId: premiere.ref.id })]));
    const r = suivre(e, h);
    expect(coutDuPremierNiveau(r.achats)).toBe(totalDe(plan));
    const membre = e.heros(h.c.id)!.c;
    expect(membre.careerLevel).toBeGreaterThanOrEqual(2);
    expect(casesDuNiveau(membre, membre.career!, 1)).toBe(10);
  });

  it.each([300, 200])('suivi à %i PX par retour, le plan valide le niveau au prix du plan payé en une fois (#5014)', (apport) => {
    const { e, h } = recrue5e(0);
    const enUneFois = totalDe(planDuHeros(e, h));
    let paye = 0;
    const membre = () => e.heros(h.c.id)!.c;
    for (let retour = 0; retour < 20 && membre().careerLevel === 1; retour++) {
      const c = membre();
      c.xp = (c.xp ?? 0) + apport;
      const { achats } = suivre(e, h);
      paye += achats.some((a) => a.genre === 'niveau') ? coutDuPremierNiveau(achats) : totalDe(achats);
    }
    expect(membre().careerLevel).toBeGreaterThanOrEqual(2);
    expect(paye).toBe(enUneFois);
  });

  it('porté au niveau 3 par `porterAuNiveau` : 10 puis 12 cases, chaque valeur sur un multiple de 5 points', () => {
    const { e, h } = recrue5e(0);
    const c = porterAuNiveau(h.c, 3, e.etat.forgerUnId, sourceDeLaGraine);
    expect(c.careerLevel).toBe(3);
    expect([casesDuNiveau(c, c.career!, 1), casesDuNiveau(c, c.career!, 2)]).toEqual([10, 12]);
    expect(progression({ ...c, careerLevel: 2 }, e.etat.catalogue).complet).toBe(true);
    expect(Object.values(c.charAdvances ?? {}).filter((n) => n % 5)).toEqual([]);
    expect(c.skills.filter((s) => s.advances % 5).map((s) => s.id)).toEqual([]);
  });

  it('au niveau 2, les Talents offerts comprennent ceux du niveau 1 (CRB 045 l.58)', () => {
    const { e, h } = recrue5e(0);
    const cle = (t: { ref: { id: string; spec?: string } }) => `${t.ref.id}:${t.ref.spec ?? ''}`;
    const niveau1 = progression(h.c, e.etat.catalogue).talents.map(cle);
    expect(niveau1.length).toBeGreaterThan(0);
    expect(progression(porterAuNiveau(h.c, 2, e.etat.forgerUnId, sourceDeLaGraine), e.etat.catalogue).talents.map(cle)).toEqual(expect.arrayContaining(niveau1));
  });
});
