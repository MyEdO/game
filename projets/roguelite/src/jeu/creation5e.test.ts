import { beforeAll, describe, expect, it } from 'vitest';
import {
  ESPECES_RECRUTEES,
  nouvellePartie,
  recrue,
  PROFILS,
  type Heros,
  type Profil,
} from './index';
import { makeRNG, planDuNiveau, porterAuNiveau, porterParLeBudget, poserLesReglesDuRoguelite, tirerUneEspece } from '../noyau';
import { brouillonDeLaPartie, fabriqueLocale, findSpeciesById, names, especesOffertes } from '../../../../src/noyau';
import { casesDuNiveau, modeleDe, type Combatant } from '../../../../src/noyau';

beforeAll(() => poserLesReglesDuRoguelite());

/** Les espèces que `tirerUneEspece` donne à la carrière de `p`, sur 300 tirages. */
const especesDe = (p: Profil) => [...new Set(Array.from({ length: 300 }, (_, i) => tirerUneEspece(makeRNG(i), p.id, ESPECES_RECRUTEES)))];

/** Les recrues de `p` que le relais d'une partie tire jusqu'à en avoir une de chaque espèce de `especesDe(p)`. */
function recruesDe(p: Profil): Heros[] {
  const voulues = especesDe(p);
  const e = nouvellePartie(p.id.length * 97);
  const parEspece = new Map<string, Heros>();
  for (let n = 0; n < 1000 && parEspece.size < voulues.length; n++) {
    const h = recrue(e, p);
    if (h.c.species && !parEspece.has(h.c.species)) parEspece.set(h.c.species, h);
  }
  expect([...parEspece.keys()].sort(), p.id).toEqual([...voulues].sort());
  return [...parEspece.values()];
}

/** Les points de chaque Caractéristique et Compétence de `c` hors d'un multiple de 5. CRB 014 l.21 ; CRB 015 l.7 */
const horsDuPas = (c: Combatant): string[] => [
  ...Object.entries(c.charAdvances ?? {}).filter(([, n]) => (n ?? 0) % 5).map(([k, n]) => `${k} = ${n}`),
  ...c.skills.filter((s) => s.advances % 5).map((s) => `${s.id}:${s.spec ?? ''} = ${s.advances}`),
];

describe('recrues : la création 5e du noyau', () => {
  it('la compagnie de départ de `nouvellePartie` naît en 5e, sa première recrue comprise', () => {
    const e = nouvellePartie(3);
    expect(e.roster.map((h) => h.c.progression)).toEqual(['5e', '5e', '5e', '5e']);
    expect(e.candidats.every((h) => h.c.progression === '5e')).toBe(true);
  });

  it('les espèces du roguelite sont offertes au brouillon 5e (`especesOffertes`). CRB 006 l.5', () => {
    const offertes = especesOffertes(brouillonDeLaPartie(1, 0)).map((s) => s.id);
    expect(offertes).toEqual(expect.arrayContaining([...ESPECES_RECRUTEES]));
  });

  it('l’espèce d’une recrue se tire au poids de la table des espèces du CRB, parmi celles dont la colonne offre sa carrière. CRB 006 l.11-17 ; CRB 013 l.23-103', () => {
    const tirage = (carriere: string) => {
      const compte: Record<string, number> = {};
      for (let face = 1, fin = false; !fin; face++) {
        const rng = { int: (min: number, max: number) => { fin = face >= max; return Math.min(face, max) + min - 1; } };
        const e = tirerUneEspece(rng, carriere, ESPECES_RECRUTEES);
        compte[e] = (compte[e] ?? 0) + 1;
      }
      return compte;
    };
    expect(tirage('soldat')).toEqual({ 'humains-reiklander': 90, halflings: 4, nains: 4 });
    expect(tirage('duelliste')).toEqual({ 'humains-reiklander': 90, nains: 4 });
    expect(tirage('tueur')).toEqual({ nains: 4 });
    expect(tirage('nonne')).toEqual({ 'humains-reiklander': 90 });
  });

  it('PROFILS × espèces : la recrue au niveau du profil en 5e ; portée au niveau suivant par son plan, ses PX exacts et ses cases au seuil de chaque niveau passé ; portée par un budget, un reliquat sous le coût de l’étape suivante. CRB 018 l.21-25 ; CRB 048 l.45', () => {
    const ecarts: string[] = [];
    const BUDGET = 1500;
    for (const p of PROFILS) {
      for (const h of recruesDe(p)) {
        const cle = `${p.id} × ${h.c.species}`;
        const c = h.c;
        if (c.progression !== '5e') ecarts.push(`${cle} : progression ${c.progression}`);
        if (c.careerLevel !== p.niveau) ecarts.push(`${cle} : niveau ${c.careerLevel}`);
        const passage = modeleDe(c).passage;
        if (passage.type !== 'cases') { ecarts.push(`${cle} : passage ${passage.type}`); continue; }
        const casesAuSeuil = (x: Combatant, jusquA: number, quoi: string) => {
          for (let n = 1; n <= jusquA; n++) {
            const cases = casesDuNiveau(x, p.id, n);
            if (cases !== passage.seuils[n - 1]) ecarts.push(`${cle} ${quoi} : ${cases} cases au niveau ${n} pour un seuil de ${passage.seuils[n - 1]}`);
          }
        };
        casesAuSeuil(c, p.niveau - 1, 'recrue');
        ecarts.push(...horsDuPas(c).map((x) => `${cle} : ${x}`));

        const porte = porterAuNiveau({ ...c, xp: 0 }, p.niveau + 1, fabriqueLocale('b'));
        if (porte.careerLevel !== p.niveau + 1 || (porte.xp ?? 0) !== 0) ecarts.push(`${cle} : porté au niveau ${porte.careerLevel}, ${porte.xp} PX restants`);
        casesAuSeuil(porte, p.niveau, 'porté');
        ecarts.push(...horsDuPas(porte).map((x) => `${cle} porté : ${x}`));

        const budget = porterParLeBudget({ ...c, xp: 0 }, { px: BUDGET, argent: { gold: 0, silver: 0, brass: 0 } }, fabriqueLocale('b'));
        const reliquat = budget.xp ?? 0;
        const suivante = planDuNiveau(budget)[0];
        if (reliquat < 0 || (suivante && reliquat >= suivante.cout)) ecarts.push(`${cle} : budget de ${BUDGET} PX, reliquat ${reliquat} pour une étape suivante à ${suivante?.cout}`);
        for (let n = 1; n <= (budget.careerLevel ?? 1); n++) {
          const cases = casesDuNiveau(budget, p.id, n);
          if (cases > passage.seuils[n - 1]) ecarts.push(`${cle} budget : ${cases} cases au niveau ${n} au-delà du seuil de ${passage.seuils[n - 1]}`);
        }
      }
    }
    expect(ecarts).toEqual([]);
  }, 60_000);

  it('le nom d’une recrue se tire au sexe tiré de la recrue : son prénom, et le suffixe de son patronyme nain, dans la banque de son sexe. LDB 05 l.621-633', () => {
    const ecarts: string[] = [];
    const sexes = new Set<string>();
    for (const p of PROFILS) {
      for (const h of recruesDe(p)) {
        const sexe = h.c.appearance?.sex;
        const banque = names.find((n) => n.id === findSpeciesById(h.c.species)?.refChar)!;
        const [prenom, ...reste] = h.c.label.split(' ');
        const prenoms = sexe === 'F' ? banque.femaleFirstNames : banque.maleFirstNames;
        const suffixes = banque.lastNameSuffixes?.[sexe!];
        if (!sexe) { ecarts.push(`${p.id} × ${h.c.species} : sans sexe`); continue; }
        sexes.add(sexe);
        if (!prenoms.includes(prenom)) ecarts.push(`${p.id} × ${h.c.species} (${sexe}) : prénom ${prenom}`);
        if (suffixes && !suffixes.some((s) => reste.join(' ').endsWith(s))) ecarts.push(`${p.id} × ${h.c.species} (${sexe}) : patronyme ${reste.join(' ')}`);
      }
    }
    expect(ecarts).toEqual([]);
    expect([...sexes].sort()).toEqual(['F', 'M']);
  }, 60_000);
});
