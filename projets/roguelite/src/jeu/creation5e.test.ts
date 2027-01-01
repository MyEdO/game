import { porterParLeBudget } from '../../../../src/noyau/monde/planDuNiveau';
import { races } from '../../../../src/data/index';
import { casesDuNiveau } from '../../../../src/engine/casesDeCarriere';
import { catalogueDuProcessus } from '../../../../src/data/catalogueDuProcessus';
import { entreeDe } from '../../../../src/data/schemas/catalogue/catalogue';
import { describe, expect, it } from 'vitest';
import {
  nouvellePartie,
  recrue,
  PROFILS,
  type Heros,
  type Profil,
} from './index';
import { especeDeLaRecrue, JEU_DU_ROGUELITE, planDuNiveau, porterAuNiveau } from '../noyau';
import { composerLeJeu } from '../../../../src/hote/catalogue';
import { brouillonDeLaPartie, carriereSousLEdition, fabriqueLocale, recrueDeLaCarriere } from '../../../../src/noyau';
import { rangeesDuTirageDEspece } from '../../../../src/noyau/creation/tiragesDuBrouillon';
import { modeleDe, type Combatant } from '../../../../src/noyau';
import { detenteur } from '../../../../src/lib/detenteur.testkit';
import { sourceDeLaGraine } from '../noyau';

/** Le jeu du roguelite, sous son cœur par défaut. */
const JEU = composerLeJeu(JEU_DU_ROGUELITE.composition);
/** Le poids de chaque espèce au tirage d'une recrue du profil `profil`, dans sa carrière sous l'édition du jeu : ses faces
 *  du dé (`rangeesDuTirageDEspece`). */
function poids(profil: string): Record<string, number> {
  const compte: Record<string, number> = {};
  const brouillon = recrueDeLaCarriere(brouillonDeLaPartie(0, 0, JEU), carriereSousLEdition(profil, JEU)!);
  for (const r of rangeesDuTirageDEspece(brouillon, JEU)) for (const id of r.ids) compte[id] = (compte[id] ?? 0) + r.max - r.min + 1;
  return compte;
}
/** Les espèces que le tirage peut donner à la recrue de `p`. */
const especesDe = (p: Profil) => Object.keys(poids(p.id));

/** Les recrues de `p` que le relais d'une partie tire, une de chaque espèce de `especesDe(p)` : chaque graine tire d'abord
 *  l'espèce seule, et n'engendre sa recrue que si l'espèce est neuve. */
function recruesDe(p: Profil): Heros[] {
  const voulues = especesDe(p);
  const e = nouvellePartie(p.id.length * 97);
  const ensemencer = (graine: number) => e.etat.ensemencerLeTirage(graine);
  const parEspece = new Map<string, Heros>();
  for (let n = 0; n < 5000 && parEspece.size < voulues.length; n++) {
    ensemencer(n);
    if (parEspece.has(especeDeLaRecrue(e.session.partie, e.contenu.graine, p.id))) continue;
    ensemencer(n);
    const h = recrue(e, p);
    parEspece.set(h.c.species!, h);
  }
  expect([...parEspece.keys()].sort(), p.id).toEqual([...voulues].sort());
  return [...parEspece.values()];
}
/** Les recrues de chaque profil (`recruesDe`), tirées une fois pour le fichier. */
const recruesTirees = detenteur(() => new Map<Profil, Heros[]>());
/** Les recrues du profil `p` (`recruesDe`), tirées une fois pour le fichier, au premier cas qui les lit. */
function recruesDuProfil(p: Profil): Heros[] {
  const tirees = recruesTirees();
  if (!tirees.has(p)) tirees.set(p, recruesDe(p));
  return tirees.get(p)!;
}
/** Les recrues de chaque profil (`recruesDuProfil`). */
const recruesDesProfils = () => PROFILS.map((p) => [p, recruesDuProfil(p)] as const);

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

  it('l’espèce d’une recrue se tire au poids de la table des espèces du CRB, parmi celles dont la colonne offre sa carrière. CRB 006 l.11-17 ; CRB 013 l.23-100', () => {
    expect(poids('soldat')).toEqual({ 'humains-reiklander': 90, halflings: 4, nains: 4, 'hauts-elfes': 1, 'elfes-sylvains': 1 });
    expect(poids('duelliste')).toEqual({ 'humains-reiklander': 90, nains: 4, 'hauts-elfes': 1 });
    expect(poids('tueur')).toEqual({ nains: 4 });
    expect(poids('nonne')).toEqual({ 'humains-reiklander': 90 });
  });

  it.each(PROFILS.map((p) => [p.id, p] as const))('%s × espèces : la recrue au niveau du profil en 5e ; portée au niveau suivant par son plan, ses PX exacts et ses cases au seuil de chaque niveau passé ; portée par un budget, un reliquat sous le coût de l’étape suivante. CRB 018 l.21-25 ; CRB 048 l.45', (_, p) => {
    const ecarts: string[] = [];
    const BUDGET = 1500;
    for (const h of recruesDuProfil(p)) {
      const cle = `${p.id} × ${h.c.species}`;
      const c = h.c;
      if (c.progression !== '5e') ecarts.push(`${cle} : progression ${c.progression}`);
      if (c.careerLevel !== p.niveau) ecarts.push(`${cle} : niveau ${c.careerLevel}`);
      const passage = modeleDe(c).passage;
      if (passage.type !== 'cases') { ecarts.push(`${cle} : passage ${passage.type}`); continue; }
      const casesAuSeuil = (x: Combatant, jusquA: number, quoi: string) => {
        for (let n = 1; n <= jusquA; n++) {
          const cases = casesDuNiveau(x, x.career!, n);
          if (cases !== passage.seuils[n - 1]) ecarts.push(`${cle} ${quoi} : ${cases} cases au niveau ${n} pour un seuil de ${passage.seuils[n - 1]}`);
        }
      };
      casesAuSeuil(c, p.niveau - 1, 'recrue');
      ecarts.push(...horsDuPas(c).map((x) => `${cle} : ${x}`));

      const porte = porterAuNiveau({ ...c, xp: 0 }, p.niveau + 1, fabriqueLocale('b'), sourceDeLaGraine);
      if (porte.careerLevel !== p.niveau + 1 || (porte.xp ?? 0) !== 0) ecarts.push(`${cle} : porté au niveau ${porte.careerLevel}, ${porte.xp} PX restants`);
      casesAuSeuil(porte, p.niveau, 'porté');
      ecarts.push(...horsDuPas(porte).map((x) => `${cle} porté : ${x}`));

      const budget = porterParLeBudget({ ...c, xp: 0 }, { px: BUDGET, argent: { gold: 0, silver: 0, brass: 0 } }, fabriqueLocale('b'), sourceDeLaGraine);
      const reliquat = budget.xp ?? 0;
      const suivante = planDuNiveau(budget, sourceDeLaGraine)[0];
      if (reliquat < 0 || (suivante && reliquat >= suivante.cout)) ecarts.push(`${cle} : budget de ${BUDGET} PX, reliquat ${reliquat} pour une étape suivante à ${suivante?.cout}`);
      for (let n = 1; n <= (budget.careerLevel ?? 1); n++) {
        const cases = casesDuNiveau(budget, budget.career!, n);
        if (cases > passage.seuils[n - 1]) ecarts.push(`${cle} budget : ${cases} cases au niveau ${n} au-delà du seuil de ${passage.seuils[n - 1]}`);
      }
    }
    expect(ecarts).toEqual([]);
  }, 60_000);

  it('le nom d’une recrue se tire au sexe tiré de la recrue : son prénom, et le suffixe de son patronyme nain, dans la banque de son sexe, ou composé des racines de sa race ; le nom de clan suit. LDB 06 l.305-363', () => {
    const ecarts: string[] = [];
    const sexes = new Set<string>();
    for (const [p, recrues] of recruesDesProfils()) {
      for (const h of recrues) {
        const sexe = h.c.appearance?.sex;
        const banque = races.find((n) => n.id === entreeDe('species', h.c.species, catalogueDuProcessus())?.refChar.id)!;
        const [prenom, ...reste] = h.c.label.split(' ');
        const { firstNamePrefixes: racines, firstNameMiddles: medianes = [], firstNameSuffixes: finales = [] } = banque;
        const prenoms = racines ? racines.flatMap((r) => ['', ...medianes].flatMap((m) => finales.map((f) => `${r}${m}${f}`)))
          : sexe === 'F' ? banque.femaleFirstNames : banque.maleFirstNames;
        const suffixes = banque.lastNameSuffixes?.[sexe!];
        if (!sexe) { ecarts.push(`${p.id} × ${h.c.species} : sans sexe`); continue; }
        sexes.add(sexe);
        if (!prenoms.includes(prenom)) ecarts.push(`${p.id} × ${h.c.species} (${sexe}) : prénom ${prenom}`);
        if (suffixes && !suffixes.some((s) => banque.clanNames!.some((clan) => reste.join(' ').endsWith(`${s} ${clan}`)))) ecarts.push(`${p.id} × ${h.c.species} (${sexe}) : patronyme ${reste.join(' ')}`);
      }
    }
    expect(ecarts).toEqual([]);
    expect([...sexes].sort()).toEqual(['F', 'M']);
  }, 60_000);
});
