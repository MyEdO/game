import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { describe, it, expect } from 'vitest';
import { crewRoleValue, undercrewPenalty, weeklyCrewWageBrass, soldeDuRole } from './crewMorale';
import { toBrass, priceToMoney } from './money';
import { crewRoles, crewTestTypes } from '../data';
import { traumaById } from './evolutionDesTraumas';
import type { Combatant, SkillInstance } from './types';
import { propulsionsDuNavire } from './shipBuild';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { avecSequelles } from './trauma';

/** Compétence de Navigation d'une Cogue (`propulsionsDuNavire`, MDG 60 l.8-9). */
const NAVIGATION = propulsionsDuNavire('cogue', undefined, 'maritime', catalogueDuProcessus())[0].competence;

/** Combattant d'équipage minimal : caractéristiques + compétences possédées (carac d'instance = Dex pour
 *  un score prévisible : valeur = Dex + avances). Calqué sur le `mk` de skills.test.ts. */
const mk = (chars: Partial<Record<string, number>>, skills: { id: string; advances: number; spec?: string }[] = []): Combatant =>
  combattantDeTest({
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30, ...chars },
    skills: skills.map((s) => ({ ...s, characteristic: 'dexterite' }) as SkillInstance),
    camp: 'groupe', wounds: blessuresDeBase(10), conditions: [], talents: [],
  });

describe('Catalogue des rôles d’équipage + types de Test (MDG 73) — données verbatim', () => {
  it('chaque rôle porte {id,label,skills≥1,desc}', () => {
    for (const r of crewRoles) {
      expect(r.id && r.label && r.desc).toBeTruthy();
      expect(r.skills.length).toBeGreaterThanOrEqual(1);
    }
    // Mousse = Voile OU Ramer (le RAW donne deux compétences pour ce rôle).
    expect(entreeDe('crewRoles', 'mousse', catalogueDuProcessus())!.skills.map((s) => s.id)).toEqual(['voile', 'ramer']);
  });

  it('chaque type de Test référence des rôles existants, dont son rôle ESSENTIEL', () => {
    for (const tt of crewTestTypes) {
      expect(tt.roles).toContain(tt.essential.id);
      for (const roleId of tt.roles) expect(entreeDe('crewRoles', roleId, catalogueDuProcessus())).toBeDefined();
    }
    // Tir de batterie → Artilleur essentiel (MDG 73).
    const batt = crewTestTypes.find((t) => t.id === 'batterie')!;
    expect(batt.essential.id).toBe('artilleur');
  });
});

describe('Barème d’embauche (MDG 77 l.11-20) — porté par le profil du bestiaire, #216', () => {
  it('chaque rôle prend un profil du bestiaire, et ce profil porte son barème (MDG 77 l.15-20)', () => {
    expect(Object.fromEntries(crewRoles.map((r) => [r.id, r.profil.id]))).toMatchObject({
      capitaine: 'officier-mer-des-griffes', navigateur: 'officier-mer-des-griffes',
      timonier: 'marin', vigie: 'marin', chansonnier: 'marin',
      mousse: 'mousse', artilleur: 'mercenaire-experimente', cuisinier: 'nautonier-mer-des-griffes', chirurgien: 'medecin-de-bord',
    });
    for (const r of crewRoles) expect(soldeDuRole(r), r.id).toEqual(entreeDe('creatures', r.profil.id, catalogueDuProcessus())!.embauche);
    // MDG 77 l.15-20 : une ligne par profil, colonnes NON multiples l'une de l'autre (verbatim).
    const bareme = (id: string) => entreeDe('creatures', id, catalogueDuProcessus())!.embauche;
    const ligne = (note: string, daily: [number, number], weekly: [number, number], ecart: object = {}) => ({
      daily: { gold: daily[0], silver: daily[1], brass: 0 }, weekly: { gold: weekly[0], silver: weekly[1], brass: 0 },
      source: { book: 'mer-des-griffes', page: 126, note }, ...ecart,
    });
    const PART = { partDePrise: true }; // MDG 77 l.9
    expect(bareme('mousse')).toEqual(ligne('MDG 77 l.15', [0, 3], [1, 4], PART));
    expect(bareme('marin')).toEqual(ligne('MDG 77 l.16', [0, 9], [3, 12], PART));
    expect(bareme('nautonier-mer-des-griffes')).toEqual(ligne('MDG 77 l.17', [0, 3], [1, 4]));
    expect(bareme('officier-mer-des-griffes')).toEqual(ligne('MDG 77 l.18', [0, 15], [5, 0]));
    expect(bareme('mercenaire-experimente')).toEqual(ligne('MDG 77 l.19', [0, 9], [3, 12], PART));
    expect(bareme('medecin-de-bord')).toEqual(ligne('MDG 77 l.20', [0, 15], [5, 0]));
    // Le Mousse porte le nom de son profil ; les autres rôles portent leur correspondance au champ `maison`.
    for (const r of crewRoles) expect(!!r.maison, r.id).toBe(r.id !== 'mousse');
  });

  it('weeklyCrewWageBrass = Σ count × coût hebdomadaire (sous de cuivre) ; roster absent/inconnu = 0', () => {
    // Mousse hebdo = 1 CO 4/– = 240 + 48 = 288 sc ; Capitaine hebdo = 5 CO = 1200 sc.
    expect(weeklyCrewWageBrass([{ role: 'mousse', count: 1 }])).toBe(288);
    expect(weeklyCrewWageBrass([{ role: 'capitaine', count: 1 }])).toBe(1200);
    expect(weeklyCrewWageBrass([{ role: 'mousse', count: 2 }, { role: 'capitaine', count: 1 }])).toBe(288 * 2 + 1200);
    expect(weeklyCrewWageBrass([{ role: 'mousse', count: 1 }])).toBe(toBrass(priceToMoney(soldeDuRole(entreeDe('crewRoles', 'mousse', catalogueDuProcessus())!)!.weekly)));
    expect(weeklyCrewWageBrass(undefined)).toBe(0);
    expect(weeklyCrewWageBrass([])).toBe(0);
    expect(weeklyCrewWageBrass([{ role: 'inexistant', count: 3 }])).toBe(0);
  });
});

describe('crewRoleValue — lit la VRAIE valeur de Compétence du membre (meilleure pour Mousse)', () => {
  it('Artilleur → Projectiles (Poudre noire) ; Mousse → meilleure de Voile/Ramer', () => {
    const artilleur = mk({ dexterite: 60 }, [{ id: 'projectiles', advances: 20, spec: 'poudre-noire' }]);
    expect(crewRoleValue(artilleur, entreeDe('crewRoles', 'artilleur', catalogueDuProcessus())!, NAVIGATION).value).toBe(80);
    const mousse = mk({ dexterite: 30 }, [{ id: 'voile', advances: 25, spec: 'cogue' }]); // Voile 55 > Ramer (repli 30)
    expect(crewRoleValue(mousse, entreeDe('crewRoles', 'mousse', catalogueDuProcessus())!, NAVIGATION).value).toBe(55);
  });
});

describe('crewRoleValue — la Compétence de propulsion du rôle porte la Spécialisation du navire (MDG 60 l.8-9)', () => {
  it('Timonier Voile (Drakkar) 30 / Voile (Cogue) 10 : la Cogue lit Voile (Cogue), le Knarr Voile (Drakkar)', () => {
    const timonier = mk({ dexterite: 40 }, [{ id: 'voile', advances: 30, spec: 'drakkar' }, { id: 'voile', advances: 10, spec: 'cogue' }]);
    const role = entreeDe('crewRoles', 'timonier', catalogueDuProcessus())!;
    expect(crewRoleValue(timonier, role, NAVIGATION)).toEqual({ value: 50, used: { id: 'voile', spec: 'cogue' } });
    const knarr = propulsionsDuNavire('knarr', undefined, 'maritime', catalogueDuProcessus())[0].competence;
    expect(crewRoleValue(timonier, role, knarr)).toEqual({ value: 70, used: { id: 'voile', spec: 'drakkar' } });
  });
});

describe('crewRoleValue — sens transmis au Test (Surdité, LDB 18 : « Tests de Perception basés sur l’ouïe » seulement)', () => {
  it('sense "vue" (voir la lumière d’un phare, MDG 64 l.33) : la Surdité NE pénalise PAS la Vigie', () => {
    const deaf = { ...mk({ dexterite: 40 }, [{ id: 'perception', advances: 0 }]), traumas: avecSequelles([], [traumaById('surdite', 'tete')]) };
    const vigie = entreeDe('crewRoles', 'vigie', catalogueDuProcessus())!;
    expect(crewRoleValue(deaf, vigie, NAVIGATION).value).toBe(20); // sans sens précisé : pénalité par défaut (conservateur)
    expect(crewRoleValue(deaf, vigie, NAVIGATION, 'ouie').value).toBe(20); // sens auditif explicite : pénalisé
    expect(crewRoleValue(deaf, vigie, NAVIGATION, 'vue').value).toBe(40); // sens visuel : la Surdité ne vise QUE l’ouïe
  });
});

describe('undercrewPenalty — Manque de bras (MDG 72 l.50)', () => {
  it('minimum atteint ou dépassé → aucune pénalité, petit équipage comme grand navire', () => {
    for (const grand of [false, true]) {
      expect(undercrewPenalty(8, 8, grand, catalogueDuProcessus())).toEqual({ tranches: 0, dr: 0, capSuccesMinime: false });
      expect(undercrewPenalty(8, 12, grand, catalogueDuProcessus())).toEqual({ tranches: 0, dr: 0, capSuccesMinime: false });
    }
  });

  it('petit équipage : un seul bras manquant → −2 DR et plafond Succès Minime', () => {
    expect(undercrewPenalty(8, 7, false, catalogueDuProcessus())).toEqual({ tranches: 1, dr: -2, capSuccesMinime: true });
  });

  it('petit équipage : −2 DR une fois, quel que soit le nombre de bras manquants', () => {
    expect(undercrewPenalty(8, 2, false, catalogueDuProcessus())).toEqual({ tranches: 1, dr: -2, capSuccesMinime: true });
  });

  it('grand navire : moins d’une tranche de 10 % manquante → aucune pénalité', () => {
    expect(undercrewPenalty(30, 28, true, catalogueDuProcessus())).toEqual({ tranches: 0, dr: 0, capSuccesMinime: false }); // 6,7 %
  });

  it('grand navire : −2 DR par tranche de 10 % manquante, plafond Succès Minime dès la première', () => {
    expect(undercrewPenalty(30, 27, true, catalogueDuProcessus())).toEqual({ tranches: 1, dr: -2, capSuccesMinime: true }); // 10 %
    expect(undercrewPenalty(30, 20, true, catalogueDuProcessus())).toEqual({ tranches: 3, dr: -6, capSuccesMinime: true }); // 33 %
  });
});
