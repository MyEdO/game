/**
 * LES AFFAIRES D'UNE VILLE (MyEdO/game#7769) : un lieu gouverné lève son impôt, paie son Guet, voit naître ses affaires et les tranche à
 * l'échéance, sans joueur ; la décision change la ville ; une prise suspend son gouvernement. EERC 102 ; EERC 108 ; EDOC 027 l.5-7
 */
import { describe, expect, it } from 'vitest';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import type { Gouvernement } from '../data/schemas/grammaire/gouvernement';
import type { EtatDeVille } from './etatDesCompagnies';
import { gouvernementEnPlace, gouvernementJoue, issuesOuvertes, villeDe } from './villes';
import { rouvrirLaSauvegarde, type PartieAuGroupe } from '../hote/partie';
import { lireSave, snapshotSave } from './persistance/save';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import {
  auLieu,
  deJours,
  enSaison,
  faits,
  fermer,
  garnison,
  groupeDe,
  guet,
  milice,
  partie,
  sousLesFactionsDeTest,
  tour,
  veille,
} from '../bancDeLaGarde.testkit';
import { bourseOf, ensureBourseInstance } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { statusBudgetBrass, toBrass } from '../engine/money';
import { auSiege } from '../hote/geste.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { intentAllowedFor } from './netOwnership';
import { etapeCourante, trancher } from './cargaison.testkit';
import { catalogueDuBanc, mettreLeMJ, ouvrirLeBanc } from './banc.testkit';
import { reactionAuStatutDe } from '../engine/social';
import { dispenseAuConseil, etapeDeLaVoix, oppositionAuConseil, refusDeBriguer, refusDePeser, refusDeProposer } from './siegerEnVille';
import { A, B, jouerLesOps } from './tourDeCampagne.testkit';
import { heros } from './herosDeRencontre.testkit';
import type { CascadeRoll } from './pendings/cascade';
import { composer } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';

sousLesFactionsDeTest();

const SEMAINE = deJours(8);
const CONSEIL: Gouvernement = { label: 'Conseil', sieges: [
  { id: 'temple', label: 'Le temple', poids: 2, penchants: { humbles: 2, foi: 1 } }, { id: 'marchands', label: 'Les marchands', penchants: { impot: 2, commerce: 1 } },
] };

/** La partie `o` rouverte, la ville A à l'état `v`, sous les postes `postes`. */
function poser(o: PartieAuGroupe, v: EtatDeVille, postes: ReturnType<typeof etat>['postesDesLieux'] = etat(o).postesDesLieux): PartieAuGroupe {
  const lue = lireSave(JSON.stringify(snapshotSave({ ...etat(o), villes: { [A]: v }, postesDesLieux: postes }, '2026-12-24T00:00:00.000Z')), null);
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  const rouverte = rouvrirLaSauvegarde(lue, SEMAINE, () => {});
  if (etat(o).party.length) etat(rouverte).ouvrirLeLieu();
  return rouverte;
}

/** Le héros « elu », `charme` Augmentations en Charme, sa carrière et ses Talents, `or` couronnes en bourse. */
function auConseiller({ or, charme, sac = [], ...carriere }: { career: string; careerLevel: number; charme?: number; or?: number; sac?: string[]; talents?: { talentId: string; times: number }[] }) {
  const h = heros('elu', 40, sac, { ...carriere, ...(charme === undefined ? {} : { skills: [{ id: 'charme', characteristic: 'sociabilite', advances: charme }] }) } as never);
  if (or) ensureBourseInstance(h, idsDeTest)!.money = { gold: or, silver: 0, brass: 0 };
  return h;
}

/** A, ville de la Guilde gouvernée par `g`, son Guet au complet, ouverte à l'état `ville` et à la popularité `score` ; le héros « elu », de la
 *  carrière `heros`, est en `ou`, là par défaut, avec sa compagnie, qui tient A en propre si `seigneur`. */
function ville(g: Gouvernement, v: Partial<EtatDeVille> = {}, { score, hommes = 10, complet = 10, manquants = 0, heros: carriere, seigneur = false, ou = A, habitants }: { score?: number; hommes?: number; complet?: number; manquants?: number; habitants?: number; seigneur?: boolean; ou?: typeof A; heros?: { career: string; careerLevel: number; charme?: number; or?: number; sac?: string[]; talents?: { talentId: string; times: number }[] } } = {}): PartieAuGroupe {
  const o = enSaison(partie({ [A]: milice(40, guet(hommes, garnison(4))) }, { sous: SEMAINE, tenants: { [A]: GUILDE }, guets: { [A]: veille(complet) }, gouvernements: { [A]: g }, ...(habitants === undefined ? {} : { habitants }),
    party: carriere ? [auConseiller(carriere)] : [] }), 'ete', SEMAINE);
  if (carriere) jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: ou } } } as never,
    ...(seigneur ? [{ op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { compagnie: { id: groupeDe(o) } } } as never] : []));
  const s = etat(o);
  const rouverte = poser(o, { ...villeDe(s, A), ...v }, score === undefined && !manquants ? undefined : { [A]: {
    ...(score === undefined ? {} : { jauges: { popularite: { score, depuis: s.gameTime } } }), ...(manquants ? { manquants: guet(manquants) } : {}),
  } });
  o.partie.fermer();
  return rouverte;
}
const etat = (o: PartieAuGroupe) => o.partie.etat();
const tranchees = (o: PartieAuGroupe) => faits(o, 'affaire-tranchee').map((f) => `${f.affaire.id}:${f.issue.id}:${f.par}`);

describe('une ville sans joueur se gouverne', () => {
  it('les rues entretenues se paient ; laissées, elles ne coûtent rien et fâchent les habitants (MCLB 30 l.38)', () => {
    const tenues = ville(CONSEIL, { caisse: 1e5 }), laissees = ville(CONSEIL, { caisse: 1e5, rues: 'laissees' });
    fermer(tenues, () => fermer(laissees, () => {
      tour(tenues);
      tour(laissees);
      expect(etat(laissees).villes[A].caisse - etat(tenues).villes[A].caisse, 'seize ouvriers, Bronze 3, huit jours').toBe(16 * statusBudgetBrass('bronze', 3) * 8);
      const notes = (o: PartieAuGroupe) => etat(o).postesDesLieux[A]?.jauges?.popularite?.notes ?? [];
      expect([notes(tenues).includes('rues-laissees'), notes(laissees).includes('rues-laissees')]).toEqual([false, true]);
    }));
  });

  it('le conseil qui laisse ses rues les laisse au tour même', () => {
    const o = ville(CONSEIL, { affaires: { 'regler-les-rues': { echeance: 0, dites: { temple: 'laisser-les-rues' } } } });
    fermer(o, () => {
      tour(o);
      expect(etat(o).villes[A].rues).toBe('laissees');
    });
  });

  it('l’impôt remplit la caisse, les gages du Guet la vident', () => {
    const o = ville(CONSEIL, { caisse: 1000 }), nu = ville(CONSEIL, { caisse: 1000 }, { hommes: 1 });
    fermer(nu, () => fermer(o, () => {
      tour(o);
      tour(nu);
      const [avec, sans] = [o, nu].map((x) => etat(x).villes[A].caisse);
      expect(avec).toBeGreaterThan(1000);
      expect(sans, 'moins d’hommes, moins de gages').toBeGreaterThan(avec);
    }));
  });

  it('mécontents, les habitants font naître une affaire ; à l’échéance, le conseil vote et la ville paie', () => {
    const o = ville(CONSEIL, {}, { score: 30 });
    fermer(o, () => {
      tour(o);
      expect(etat(o).villes[A].affaires).toHaveProperty('habitants-mecontents');
      expect(tranchees(o)).toEqual([]);
      const avant = etat(o).villes[A].caisse;
      tour(o);
      expect(tranchees(o)).toContain('habitants-mecontents:indemniser:majorite');
      expect(etat(o).villes[A].affaires?.['habitants-mecontents']).toBeUndefined();
      expect(etat(o).villes[A].caisse).toBeLessThan(avant);
      expect(etat(o).postesDesLieux[A]?.jauges?.popularite?.notes).toContain('indemnisation');
    });
  });

  it('caisse vide : les marchands haussent l’impôt, le temple renvoie des hommes du Guet à la milice', () => {
    const vide = { caisse: 0, affaires: { 'caisse-vide': { echeance: 0 } } };
    const impot = ville({ ...CONSEIL, sieges: [CONSEIL.sieges[1]] }, vide), licenciement = ville({ ...CONSEIL, sieges: [CONSEIL.sieges[0]] }, vide);
    fermer(licenciement, () => fermer(impot, () => {
      tour(impot);
      expect(etat(impot).villes[A].impot).toBe('haut');
      tour(licenciement);
      expect(etat(licenciement).worldMap!.places.find((p) => p.id === A)!.guet!.complet).toBe(8);
      expect([auLieu(licenciement, A, 'guet'), auLieu(licenciement, A, 'milice')]).toEqual([8, 42]);
    }));
  });

  it('une ville qui ne peut pas payer ne propose pas la dépense', () => {
    const o = ville(CONSEIL, { caisse: 0 });
    fermer(o, () => {
      const s = etat(o);
      const affaire = entreeDe('affairesDeVille', 'habitants-mecontents', s.catalogue)!;
      expect(issuesOuvertes(s, A, affaire).map((i) => i.id)).toEqual(['couvre-feu', 'laisser-crier']);
    });
  });

  it('une issue dite puis devenue trop chère ne se paie pas : la voix revient à ses penchants', () => {
    const dites = { marchands: 'plus-d-hommes', temple: 'plus-d-hommes' };
    const o = ville(CONSEIL, { caisse: 0, affaires: { 'regler-le-guet': { echeance: 0, dites } } });
    fermer(o, () => {
      tour(o);
      expect(tranchees(o)).toContain('regler-le-guet:moins-d-hommes:majorite');
      expect(etat(o).villes[A].caisse).toBeGreaterThanOrEqual(0);
    });
  });

  it('un couvre-feu tenu par cinquante hommes apaise la rue, sans eux il l’échauffe (EERC 108 l.39)', () => {
    const ordre = { ...CONSEIL, sieges: [{ id: 'garde', label: 'La garde', penchants: { ordre: 2 } }] };
    const notes = (hommes: number) => {
      const o = ville(ordre, { affaires: { 'habitants-mecontents': { echeance: 0 } } }, { score: 30, hommes });
      return fermer(o, () => { tour(o); return etat(o).postesDesLieux[A]?.jauges?.popularite?.notes; });
    };
    expect(notes(6)).toContain('couvre-feu');
    expect(notes(5)).toContain('couvre-feu-sans-hommes');
  });

  it('le Guet que l’on réduit pendant qu’il se renforce ferme d’abord ses places à pourvoir ; un petit Guet perd un homme au moins', () => {
    const licencier = { affaires: { 'regler-le-guet': { echeance: 0, dites: { garde: 'moins-d-hommes' } } } };
    const guetDe = (hommes: number, manquants: number, complet = 10) => {
      const o = ville({ ...CONSEIL, sieges: [{ id: 'garde', label: 'La garde' }] }, licencier, { hommes, complet, manquants });
      return fermer(o, () => {
        tour(o);
        const p = etat(o).worldMap!.places.find((x) => x.id === A)!;
        return [p.guet!.complet, auLieu(o, A, 'guet') + (etat(o).postesDesLieux[A]?.manquants?.guet?.[0]?.count ?? 0)];
      });
    };
    expect(guetDe(8, 2)).toEqual([8, 8]);
    expect(guetDe(2, 0, 2)).toEqual([1, 1]);
  });

  it('une ville sans recettes n’a pas la caisse pleine, et ses affaires naissent encore', () => {
    const o = ville(CONSEIL, { caisse: 0 }, { score: 30, habitants: 1 });
    fermer(o, () => {
      tour(o);
      expect(etat(o).villes[A].affaires).toHaveProperty('habitants-mecontents');
    });
  });

  it('nul ne l’emporte : l’issue sans décision vaut', () => {
    const o = ville({ ...CONSEIL, sieges: [{ id: 'muet', label: 'Muet' }] }, { affaires: { 'prime-aux-rats': { echeance: 0 } } });
    fermer(o, () => {
      tour(o);
      expect(tranchees(o)).toContain('prime-aux-rats:refuser:sinon');
    });
  });

  it('une affaire tranchée se repose', () => {
    const o = ville(CONSEIL, { affaires: { 'prime-aux-rats': { echeance: 0 } } });
    fermer(o, () => {
      for (let i = 0; i < 3; i++) tour(o);
      expect(tranchees(o).filter((t) => t.startsWith('prime-aux-rats'))).toHaveLength(1);
    });
  });
});

describe('qui gouverne', () => {
  it('une prise suspend le gouvernement jusqu’à ce que son tenant revienne', () => {
    const o = ville(CONSEIL);
    fermer(o, () => {
      const place = () => etat(o).worldMap!.places.find((p) => p.id === A)!;
      expect(gouvernementEnPlace(etat(o), place())).toMatchObject({ label: 'Conseil' });
      jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { faction: { id: LIGUE } } } as never);
      expect(gouvernementEnPlace(etat(o), place())).toBeUndefined();
      const { caisse } = etat(o).villes[A];
      tour(o);
      expect(etat(o).villes[A].caisse).toBe(caisse);
    });
  });

  it('les villes se rouvrent de la sauvegarde ; une affaire inconnue la refuse', () => {
    const o = ville(CONSEIL, { impot: 'bas', affaires: { 'caisse-pleine': { echeance: 5 } } });
    fermer(o, () => {
      expect(etat(o).villes[A]).toMatchObject({ impot: 'bas', affaires: { 'caisse-pleine': { echeance: 5 } } });
      const fausse = { ...etat(o), villes: { [A]: { caisse: 0, affaires: { inconnue: { echeance: 1 } } } } };
      expect(lireSave(JSON.stringify(snapshotSave(fausse, '2026-12-24T00:00:00.000Z')), null)).toBeTypeOf('string');
    });
  });
});

describe('un héros au conseil (EERC 100 l.63)', () => {
  const ELU: Gouvernement = { label: 'Conseil', sieges: [
    { id: 'guildes', label: 'Les guildes', poids: 3, pourvu: 'election', penchants: { commerce: 2 } }, { id: 'temple', label: 'Le temple', penchants: { foi: 2 }, pourvu: 'fonction' },
  ] };
  const IMPOT = 'regler-l-impot';
  /** Un héros au Statut d'un conseiller, à la compagnie qui se tient en A, sous l'état `etat`. */
  const auConseil = (etat: Partial<EtatDeVille> = {}, g = ELU, statut = true) => ville(g, etat, { heros: statut ? { career: 'marchand', careerLevel: 2 } : { career: 'mendiant', careerLevel: 1 } });
  const jouer = (o: PartieAuGroupe, verbe: 'peserSurUneVoix' | 'voterAuConseil' | 'briguerUnSiege' | 'proposerUneAffaire', ...args: string[]) => {
    auSiege(o, verbe, [groupeDe(o), 'elu', ...args]);
    draineCascade(() => o.partie.etat());
  };
  const affaires = { [IMPOT]: { echeance: 1e9 } };

  it('chaque tentative durcit la suivante ; à la quatrième, la voix n’écoute plus', () => {
    const o = auConseil({ affaires });
    fermer(o, () => {
      const essai = () => refusDePeser(etat(o), groupeDe(o), 'elu', IMPOT, 'temple', 'impot-haut', 'charme');
      const cibles: number[] = [];
      for (let i = 0; i < 4 && !essai(); i++) {
        auSiege(o, 'peserSurUneVoix', [groupeDe(o), 'elu', IMPOT, 'temple', 'impot-haut', 'charme']);
        cibles.push(etat(o).pendingCascade!.participants[0].target!);
        draineCascade(() => o.partie.etat());
        const { tentatives, affaires: ouvertes } = etat(o).villes[A];
        expect(tentatives?.temple).toBe(i + 1);
        if (ouvertes![IMPOT].dites?.temple) break;
      }
      expect(cibles.every((c, i) => i === 0 || c < cibles[i - 1])).toBe(true);
      const lassee = { ...etat(o), villes: { [A]: { ...etat(o).villes[A], affaires, tentatives: { temple: 4 } } } };
      expect(refusDePeser(lassee, groupeDe(o), 'elu', IMPOT, 'temple', 'impot-haut', 'charme')).toEqual({ motif: 'voixHostile' });
    });
  });

  const CAT_5E = composer(BIBLIOTHEQUE, { regles: {}, coeur: '5e' });

  /** Joue le Test au conseil par le geste `jouer`, le jet qui s'y oppose à `adverse`, celui du héros à `de`, chaque d10 du monde à `d10`. */
  const auDe = (o: PartieAuGroupe, verbe: 'peserSurUneVoix' | 'parlerAuConseil', args: string[], { adverse = 96, de, d10 = 5 }: { adverse?: number; de: number; d10?: number }) => {
    const get = () => o.partie.etat();
    lesDesA(d10, adverse, () => auSiege(o, verbe, [groupeDe(o), 'elu', ...args]));
    const { id } = etapeCourante(get);
    get().jetLancer('cascade', id);
    get().jetImposerLeResultat('cascade', de, id);
    lesDesA(d10, adverse, () => get().jetValider('cascade'));
  };
  /** Un héros au Statut d'un conseiller, riche de `or` couronnes, portant `talents`. */
  const beauParleur = (v: Partial<EtatDeVille>, { g = ELU, or = 20, talents = [], sac = [] }: { g?: Gouvernement; or?: number; sac?: string[]; talents?: { talentId: string; times: number }[] } = {}) =>
    ville(g, v, { heros: { career: 'marchand', careerLevel: 2, or, talents, sac } });
  const orDe = (o: PartieAuGroupe) => toBrass(bourseOf(etat(o).party[0]));

  it('soudoyée, une voix dit son prix, plus cher quand l’issue la dessert, et le Suborneur le rabat ; payée, elle soutient (LDB 09 l.539 ; DSLF 096 l.7-18)', () => {
    const DEUX: Gouvernement = { ...ELU, sieges: [...ELU.sieges, { id: 'octroi', label: 'L’octroi', penchants: { impot: 2 } }, { id: 'chapitre', label: 'Le chapitre', poids: 3, penchants: { foi: 2 } }] };
    const verse = (voix: string, talents: { talentId: string; times: number }[] = []) => {
      const o = beauParleur({ affaires }, { g: DEUX, talents });
      return fermer(o, () => {
        const avant = orDe(o);
        auDe(o, 'peserSurUneVoix', [IMPOT, voix, 'impot-bas', 'subornation'], { de: 2, d10: 5 });
        expect(etapeCourante(() => etat(o)).kind).toBe('voix-a-vendre');
        trancher(() => etat(o), 'oui');
        expect(etat(o).villes[A].affaires![IMPOT].dites).toEqual({ [voix]: 'impot-bas' });
        expect(etat(o).villes[A].percees).toEqual({ [voix]: { integrite: 'pliable', revenu: 15 * 12 } });
        return avant - orDe(o);
      });
    };
    expect(verse('temple'), 'trois dés à 5 pistoles, modéré, pliable : fois 3').toBe(15 * 12 * 3);
    expect(verse('octroi'), 'l’impôt bas dessert l’octroi : grave, fois 5').toBe(15 * 12 * 5);
    expect(verse('chapitre'), 'trois voix d’un bloc : la majorité des siens, deux fois le prix').toBe(15 * 12 * 3 * 2);
    expect(verse('temple', [{ talentId: 'suborneur', times: 2 }])).toBe(15 * 12 * 3 * 0.8);
  });

  /** Le seuil du discours de l'élu devant le conseil `g`. */
  const cibleDuDiscours = (o: PartieAuGroupe, g: Gouvernement) => etapeDeLaVoix(etat(o), A, g, etat(o).party[0], { deliberation: IMPOT, voix: null, issue: 'impot-bas', facon: 'discours' }).target!;

  const SOUDOYER = [IMPOT, 'temple', 'impot-bas', 'subornation'];
  it('le prix d’une voix est tiré une fois : refusé, il se redit sans Test ; à +0 DR, l’intégrité seule (DSLF 096 l.22-26)', () => {
    const o = beauParleur({ affaires }), juste = beauParleur({ affaires });
    fermer(juste, () => fermer(o, () => {
      auDe(o, 'peserSurUneVoix', SOUDOYER, { de: 2, d10: 5 });
      trancher(() => etat(o), 'non');
      lesDesA(9, 9, () => auSiege(o, 'peserSurUneVoix', [groupeDe(o), 'elu', ...SOUDOYER]));
      expect(etapeCourante(() => etat(o)).kind).toBe('voix-a-vendre');
      expect(etat(o).villes[A].percees).toEqual({ temple: { integrite: 'pliable', revenu: 15 * 12 } });
      const cible = etapeDeLaVoix(etat(juste), A, ELU, etat(juste).party[0], { deliberation: IMPOT, voix: 'temple', issue: 'impot-bas', facon: 'subornation' }).target!;
      auDe(juste, 'peserSurUneVoix', SOUDOYER, { de: cible });
      expect(etat(juste).pendingCascade).toBeNull();
      expect(etat(juste).villes[A].percees).toEqual({ temple: { integrite: 'pliable' } });
    }));
  });

  it('incorruptible, elle ne s’achète pas ; à −1 DR, elle comprend ; sans de quoi payer, le « oui » est refusé (DSLF 096 l.16-28)', () => {
    const o = beauParleur({ affaires }), rate = beauParleur({ affaires }), pauvre = beauParleur({ affaires }, { or: 0 });
    fermer(rate, () => fermer(pauvre, () => fermer(o, () => {
      auDe(o, 'peserSurUneVoix', SOUDOYER, { de: 2, d10: 1 });
      expect(etat(o).pendingCascade).toBeNull();
      expect([etat(o).villes[A].percees, etat(o).villes[A].tentatives]).toEqual([{ temple: { integrite: 'incorruptible' } }, undefined]);
      expect(refusDePeser(etat(o), groupeDe(o), 'elu', IMPOT, 'temple', 'impot-bas', 'subornation')).toEqual({ motif: 'voixIncorruptible' });
      auDe(rate, 'peserSurUneVoix', SOUDOYER, { de: 98 });
      expect([etat(rate).villes[A].percees, etat(rate).villes[A].tentatives]).toEqual([undefined, { temple: 1 }]);
      auDe(pauvre, 'peserSurUneVoix', SOUDOYER, { de: 2 });
      expect(etapeCourante(() => etat(pauvre)).options!.find((x) => x.key === 'oui')!.refus).toMatchObject({ motif: 'bourseInsuffisante' });
    })));
  });

  it('hostile, une voix ne prend que l’argent du prix qu’elle a dit (DSLF 096 l.28)', () => {
    const refus = (percees?: EtatDeVille['percees']) => {
      const o = beauParleur({ affaires, tentatives: { temple: 4 }, ...(percees ? { percees } : {}) });
      return fermer(o, () => refusDePeser(etat(o), groupeDe(o), 'elu', IMPOT, 'temple', 'impot-bas', 'subornation'));
    };
    expect([refus(), refus({ temple: { integrite: 'pliable' } })]).toEqual([{ motif: 'voixHostile' }, { motif: 'voixHostile' }]);
    expect(refus({ temple: { integrite: 'pliable', revenu: 180 } })).toBeNull();
  });

  it('une save dont une voix a une intégrité inconnue est refusée', () => {
    const o = beauParleur({ affaires, percees: { temple: { integrite: 'pliable' } } });
    fermer(o, () => expect(() => beauParleur({ affaires, percees: { temple: { integrite: 'inconnue' } } })).toThrow('save refusée'));
  });

  it('un MJ à la table jette l’intégrité, puis le revenu ; le héros tranche (DSLF 096 l.7-18)', () => {
    const o = beauParleur({ affaires });
    const banc = fermer(o, () => ouvrirLeBanc({ desFixes: true, etat: Object.fromEntries(Object.entries(etat(o)).filter(([, v]) => typeof v !== 'function')) }));
    mettreLeMJ(banc);
    const get = banc.getState;
    get().peserSurUneVoix(groupeDe(o) as never, 'elu' as never, IMPOT as never, 'temple' as never, 'impot-bas' as never, 'subornation');
    const { id } = etapeCourante(get);
    get().jetLancer('cascade', id);
    get().jetImposerLeResultat('cascade', 2, id);
    get().jetValider('cascade');
    const genres: string[] = [];
    for (const de of [5, 15]) {
      const etape = etapeCourante(get);
      genres.push(etape.kind);
      expect(etape).toMatchObject({ worldOwner: true, de: { auMJ: true } });
      get().jetLancer('cascadeTirage', etape.id);
      get().jetImposerLeResultat('cascadeTirage', de, etape.id);
      get().jetValider('cascade');
    }
    expect([...genres, etapeCourante(get).kind]).toEqual(['voix-percee', 'voix-percee', 'voix-a-vendre']);
    expect(get().villes[A].percees).toEqual({ temple: { integrite: 'pliable', revenu: 15 * 12 } });
  });

  it('la Réaction au Statut tombe au monde avant le Test de la voix, qui la lit (LDB 08 l.38-46)', () => {
    const o = beauParleur({ affaires });
    const banc = fermer(o, () => ouvrirLeBanc({ desFixes: true, catalogue: catalogueDuBanc({ 'social-reaction-au-statut': true }), etat: Object.fromEntries(Object.entries(etat(o)).filter(([cle, v]) => typeof v !== 'function' && cle !== 'catalogue')) }));
    const get = banc.getState;
    const jet = { deliberation: IMPOT, voix: 'temple', issue: 'impot-bas', facon: 'charme' } as const;
    for (const face of [1, 2]) {
      banc.setState({ pendingCascade: null });
      get().peserSurUneVoix(groupeDe(o) as never, 'elu' as never, IMPOT as never, 'temple' as never, 'impot-bas' as never, 'charme');
      const de = etapeCourante(get);
      expect(de).toMatchObject({ kind: 'voix-reaction', worldOwner: true });
      get().jetLancer('cascadeTirage', de.id);
      get().jetImposerLeResultat('cascadeTirage', face, de.id);
      get().jetValider('cascade');
      expect(etapeCourante(get)).toMatchObject({ kind: 'voix', target: etapeDeLaVoix(get(), A, ELU, get().party[0], jet, undefined, reactionAuStatutDe(face, get().catalogue)).target });
    }
  });

  it('au cœur 5e, le Suborneur est dispensé du Test, et toute salle s’oppose de son Calme (CRB 021 l.93 ; CRB 028 l.36)', () => {
    const o = beauParleur({ affaires }, { talents: [{ talentId: 'suborneur', times: 1 }] }), muette = beauParleur({ affaires }, { g: { ...ELU, sieges: ELU.sieges.map(({ penchants: _p, ...x }) => x) } });
    const discours = { deliberation: IMPOT, voix: null, issue: 'impot-bas', facon: 'discours' } as const;
    fermer(muette, () => fermer(o, () => {
      const [elu] = etat(o).party, au5e = { ...etat(muette), catalogue: CAT_5E };
      expect([dispenseAuConseil(etat(o), elu, 'subornation'), dispenseAuConseil({ ...etat(o), catalogue: CAT_5E }, elu, 'subornation')]).toEqual([undefined, 'suborneur']);
      expect(oppositionAuConseil(etat(muette), A, ELU, elu, discours)).toBeNull();
      expect(oppositionAuConseil(au5e, A, ELU, elu, discours)).toEqual({ valeur: 45, test: { skill: { id: 'calme' } } });
    }));
  });

  it('le seigneur dans la salle, c’est à son Statut que parle l’orateur (LDB 08 l.57)', () => {
    const cible = (g: Gouvernement) => {
      const o = beauParleur({ affaires }, { g });
      return fermer(o, () => cibleDuDiscours(o, g));
    };
    expect(cible({ ...ELU, seigneur: { label: 'Le baron', penchants: { impot: 2 } } } as Gouvernement)).toBeLessThan(cible(ELU));
  });

  it('l’écart des Statuts pèse sur le Test : un mendiant charme et trompe moins bien un conseiller qu’un marchand (LDB 08 l.57-73)', () => {
    const ligne = (career: string, facon: 'charme' | 'mensonge') => {
      const o = ville(ELU, { affaires }, { heros: { career, careerLevel: 1 } });
      return fermer(o, () => etapeDeLaVoix(etat(o), A, ELU, etat(o).party[0], { deliberation: IMPOT, voix: 'temple', issue: 'impot-bas', facon }).target!);
    };
    expect(ligne('marchand', 'charme') - ligne('mendiant', 'charme')).toBe(10);
    expect(ligne('marchand', 'mensonge') - ligne('mendiant', 'mensonge')).toBe(10);
  });

  it.each([
    ['ergoteur', 'charme', 'marchand', 1], ['ferveur-ardente', 'charme', 'marchand', 1], ['ferveur-ardente', 'mensonge', 'marchand', 0], ['ergoteur', 'mensonge', 'marchand', 0],
    ['cooperatif', 'charme', 'mendiant', 1], ['cooperatif', 'charme', 'marchand', 0],
    ['noblesse', 'charme', 'mendiant', 1], ['noblesse', 'charme', 'marchand', 0], ['noblesse', 'subornation', 'mendiant', 0],
  ] as const)('%s, « %s » d’un %s devant une voix : %i DR (LDB 10 l.259, l.409, l.457, l.822-824)', (talentId, facon, career, apport) => {
    const dr = (talents: { talentId: string; times: number }[]) => {
      const o = ville(ELU, { affaires }, { heros: { career, careerLevel: 2, or: 20, talents } });
      return fermer(o, () => {
        lesDesA(5, 96, () => auSiege(o, 'peserSurUneVoix', [groupeDe(o), 'elu', IMPOT, 'temple', 'impot-bas', facon]));
        const { id } = etapeCourante(() => etat(o));
        etat(o).jetLancer('cascade', id);
        etat(o).jetImposerLeResultat('cascade', 1, id);
        return (etapeCourante(() => etat(o)).result as CascadeRoll).sl;
      });
    };
    expect(dr([{ talentId, times: 1 }]) - dr([])).toBe(apport);
  });

  it('la salle démasque moins bien un visage difforme, qui ne change rien à un discours (EDOC 084 l.65)', () => {
    const contre = (facon: 'mensonge' | 'discours', mutations: unknown[]) => {
      const o = ville(ELU, { affaires }, { heros: { career: 'marchand', careerLevel: 2 } });
      Object.assign(etat(o).party[0], { mutations });
      return fermer(o, () => oppositionAuConseil(etat(o), A, ELU, etat(o).party[0], { deliberation: IMPOT, voix: facon === 'discours' ? null : 'temple', issue: 'impot-bas', facon } as never)?.valeur ?? 0);
    };
    const DIFFORME = { id: 'visage-de-test', label: 'Visage', kind: 'physique', passive: [{ op: 'incomingTestMod', skills: [{ id: 'intuition' }], amount: -20, contexte: 'mensonge' }] };
    expect((['mensonge', 'discours'] as const).map((f) => contre(f, [DIFFORME]) - contre(f, []))).toEqual([-20, 0]);
  });

  it('un mensonge gagne la voix ; démasqué, la rend hostile ; le Menteur n’a personne contre lui (CRB 028 l.38 ; LDB 10 l.792)', () => {
    const essai = (de: number, talents: { talentId: string; times: number }[] = [], adverse = 96) => {
      const o = beauParleur({ affaires }, { talents });
      return fermer(o, () => {
        const contre = oppositionAuConseil(etat(o), A, ELU, etat(o).party[0], { deliberation: IMPOT, voix: 'temple', issue: 'impot-bas', facon: 'mensonge' });
        auDe(o, 'peserSurUneVoix', [IMPOT, 'temple', 'impot-bas', 'mensonge'], { de, adverse });
        const { affaires: ouvertes, tentatives } = etat(o).villes[A];
        return [contre?.valeur ?? null, ouvertes![IMPOT].dites?.temple ?? null, tentatives?.temple ?? 0];
      });
    };
    expect(essai(2)).toEqual([45, 'impot-bas', 0]);
    expect(essai(99)).toEqual([45, null, 4]);
    expect(essai(2, [{ talentId: 'menteur', times: 1 }])[0]).toBeNull();
  });

  it('le Nectar de véracité oppose sa garde de Calme au mensonge, et à lui seul ; ratée, le mensonge est démasqué (VDM 75 l.391)', () => {
    const essai = (facon: 'mensonge' | 'charme', garde: number) => {
      const o = beauParleur({ affaires }, { sac: ['nectar-de-veracite'] });
      return fermer(o, () => {
        const get = () => etat(o);
        lesDesA(5, 100, () => { get().utiliserLObjet(get().party[0].items!.find((x) => x.trappingId === 'nectar-de-veracite')!.uid); draineCascade(get, 20, () => 5); get().avancerLeTemps(61); draineCascade(get, 200, () => 5); });
        lesDesA(5, 96, () => auSiege(o, 'peserSurUneVoix', [groupeDe(o), 'elu', IMPOT, 'temple', 'impot-bas', facon]));
        const demandes: (string | undefined)[] = [];
        lesDesA(5, 96, () => draineEtapes(get, 2, ({ teste, difficulty }) => {
          demandes.push(`${teste && 'skill' in teste ? teste.skill?.id : undefined}:${difficulty}`);
          return [2, garde][demandes.length - 1];
        }));
        return [demandes, get().villes[A].affaires![IMPOT].dites?.temple ?? null];
      });
    };
    const GARDE = 'calme:difficile', VOIX = 'charme:intermediaire';
    expect(essai('mensonge', 1)).toEqual([[VOIX, GARDE], 'impot-bas']);
    expect(essai('mensonge', 100)).toEqual([[VOIX, GARDE], null]);
    expect(essai('charme', 100)).toEqual([['charme:accessible'], 'impot-bas']);
  });

  it('un discours gagne les voix les moins lasses, au Bonus de Sociabilité et au DR, que l’Orateur multiplie ; stupéfiant d’échec, il retourne la salle (LDB 09 l.91-93)', () => {
    const FOULE: Gouvernement = { label: 'Conseil', sieges: Array.from({ length: 30 }, (_, i) => ({ id: `s${i}`, label: `Siège ${i}`, ...(i ? {} : { penchants: { impot: 2 } }) })) };
    const essai = (de: number, { talents, tentatives = { s1: 1, s2: 4 }, adverse }: { talents?: { talentId: string; times: number }[]; tentatives?: Record<string, number>; adverse?: number } = {}) => {
      const o = beauParleur({ affaires, tentatives }, { g: FOULE, ...(talents ? { talents } : {}) });
      return fermer(o, () => {
        auDe(o, 'parlerAuConseil', [IMPOT, 'impot-bas'], { de, ...(adverse ? { adverse } : {}) });
        return { dites: Object.keys(etat(o).villes[A].affaires![IMPOT].dites ?? {}), tentatives: etat(o).villes[A].tentatives! };
      });
    };
    const reussi = essai(40), orateur = essai(40, { talents: [{ talentId: 'orateur', times: 1 }] });
    const rate = essai(100, { adverse: 1, tentatives: Object.fromEntries(FOULE.sieges.map((x) => [x.id, 2])) });
    expect(reussi.dites.length).toBeGreaterThanOrEqual(3);
    expect(reussi.dites).toEqual(Array.from({ length: reussi.dites.length }, (_, i) => `s${i + 3}`));
    expect(reussi.tentatives).toMatchObject({ s0: 1, s1: 2, s2: 4, s3: 1 });
    expect(orateur.dites).toHaveLength(Math.min(29, reussi.dites.length * 5));
    expect(orateur.dites).not.toContain('s2');
    expect(rate.dites).toEqual([]);
    expect(Object.values(rate.tentatives)).toEqual(Array.from({ length: 30 }, () => 4));
  });

  it('à égalité parfaite, un mensonge ne change rien (LDB 12 l.160)', () => {
    const o = ville(ELU, { affaires }, { heros: { career: 'marchand', careerLevel: 2, charme: 15 } });
    fermer(o, () => {
      const cible = etapeDeLaVoix(etat(o), A, ELU, etat(o).party[0], { deliberation: IMPOT, voix: 'temple', issue: 'impot-bas', facon: 'mensonge' }).target!;
      auDe(o, 'peserSurUneVoix', [IMPOT, 'temple', 'impot-bas', 'mensonge'], { de: 10 * Math.floor(cible / 10) - 5, adverse: 35 });
      expect([etat(o).villes[A].affaires![IMPOT].dites, etat(o).villes[A].tentatives]).toEqual([undefined, undefined]);
    });
  });

  it('un siège à plusieurs suit un discours quand la majorité des siens est gagnée (LDB 09 l.91)', () => {
    const conseil = (...poids: number[]): Gouvernement => ({ label: 'Conseil', sieges: poids.map((n, i) => ({ id: `s${i}`, label: `Siège ${i}`, poids: n })) });
    const gagnes = (g: Gouvernement) => {
      const o = beauParleur({ affaires }, { g });
      return fermer(o, () => {
        auDe(o, 'parlerAuConseil', [IMPOT, 'impot-bas'], { de: cibleDuDiscours(o, g) });
        return Object.keys(etat(o).villes[A].affaires![IMPOT].dites ?? {});
      });
    };
    const portee = gagnes(conseil(...Array.from({ length: 12 }, () => 1))).length;
    expect(portee).toBeGreaterThanOrEqual(2);
    expect(gagnes(conseil(2 * portee - 1, 1))).toEqual(['s0']);
    expect(gagnes(conseil(2 * portee, 1, 1)), 'une majorité hors de portée laisse les autres suivre').toEqual(['s1', 's2']);
  });

  it('élu par les voix gagnées, il prend une voix des guildes, vote et propose une fois par mois', () => {
    const o = auConseil();
    fermer(o, () => {
      expect(refusDeProposer(etat(o), groupeDe(o), 'elu', IMPOT, 'impot-bas')).toEqual({ motif: 'sansVoixAuConseil' });
      jouer(o, 'briguerUnSiege', 'guildes');
      expect(refusDeBriguer(etat(o), groupeDe(o), 'elu', 'guildes')).toEqual({ motif: 'electionOuverte' });
      const { scrutins } = etat(o).villes[A];
      const gagnee = poser(o, { ...etat(o).villes[A], scrutins: { guildes: { ...scrutins!.guildes, echeance: 0, dites: { guildes: 'elire' } } } });
      fermer(gagnee, () => {
        tour(gagnee, groupeDe(gagnee));
        expect(faits(gagnee, 'siege-de-ville')).toMatchObject([{ elu: true, heros: { id: 'elu' } }]);
        expect(gouvernementJoue(etat(gagnee), A, ELU).sieges.map((x) => [x.id, x.poids ?? 1])).toEqual([['guildes', 2], ['elu', 1], ['temple', 1]]);
        jouer(gagnee, 'proposerUneAffaire', IMPOT, 'impot-haut');
        expect(etat(gagnee).villes[A].affaires![IMPOT].dites).toEqual({ elu: 'impot-haut' });
        expect(refusDeProposer(etat(gagnee), groupeDe(gagnee), 'elu', 'regler-le-guet', 'plus-d-hommes')).toEqual({ motif: 'propositionRecente' });
        jouer(gagnee, 'voterAuConseil', IMPOT, 'impot-bas');
        expect(etat(gagnee).villes[A].affaires![IMPOT].dites).toEqual({ elu: 'impot-bas' });
        tour(gagnee, groupeDe(gagnee));
        expect(etat(gagnee).villes[A].impot).toBe('bas');
      });
    });
  });

  it('sans voix pour lui, un autre est choisi ; sans le Statut, ou à un siège de fonction, il ne se présente pas', () => {
    const o = auConseil({ scrutins: { guildes: { echeance: 0, candidat: { id: 'elu' } } } }), pauvre = auConseil({}, ELU, false);
    fermer(pauvre, () => fermer(o, () => {
      expect(refusDeBriguer(etat(pauvre), groupeDe(pauvre), 'elu', 'guildes')).toMatchObject({ motif: 'statutTropBas' });
      expect(refusDeBriguer(etat(o), groupeDe(o), 'elu', 'temple')).toEqual({ motif: 'siegeFerme' });
      tour(o, groupeDe(o));
      expect(faits(o, 'siege-de-ville')).toMatchObject([{ elu: false }]);
      expect(etat(o).villes[A].tenus).toBeUndefined();
    }));
  });

  it('un siège ouvert à d’autres classes lui est fermé, et dit lesquelles', () => {
    const ouvertA = (...ids: string[]): Gouvernement => ({ ...ELU, sieges: ELU.sieges.map((x) => (x.id === 'guildes' ? { ...x, ouvertA: ids.map((id) => ({ id })) as never } : x)) });
    const o = auConseil({}, ouvertA('lettres', 'courtisans')), citadin = auConseil({}, ouvertA('citadins'));
    fermer(citadin, () => fermer(o, () => {
      expect(refusDeBriguer(etat(o), groupeDe(o), 'elu', 'guildes')).toEqual({ motif: 'siegeDUneAutreClasse', classes: ['lettres', 'courtisans'] });
      expect(refusDeBriguer(etat(citadin), groupeDe(citadin), 'elu', 'guildes')).toBeNull();
    }));
  });

  it('candidat à un siège, il n’en brigue pas un second', () => {
    const o = auConseil({ scrutins: { artisans: { echeance: 1e9, candidat: { id: 'elu' } } } }, { ...ELU, sieges: [...ELU.sieges, { id: 'artisans', label: 'Les artisans', pourvu: 'election' }] });
    fermer(o, () => expect(refusDeBriguer(etat(o), groupeDe(o), 'elu', 'guildes')).toEqual({ motif: 'electionOuverte' }));
  });

  it('élu parti en route, il ne compte pas dans la majorité, sauf s’il a voté avant (EERC 100 l.63)', () => {
    const DEUX: Gouvernement = { label: 'Conseil', sieges: [{ id: 'guildes', label: 'Les guildes', poids: 2, pourvu: 'election' }] };
    const issueDe = (dites: Record<string, string>) => {
      const o = ville(DEUX, { tenus: { guildes: [{ id: 'elu' }] }, affaires: { [IMPOT]: { echeance: 0, dites } } }, { heros: { career: 'marchand', careerLevel: 2 }, ou: B });
      return fermer(o, () => {
        tour(o, groupeDe(o));
        return tranchees(o);
      });
    };
    expect(issueDe({ guildes: 'impot-bas' })).toContain(`${IMPOT}:impot-bas:majorite`);
    expect(issueDe({ guildes: 'impot-bas', elu: 'impot-haut' })).toContain(`${IMPOT}:ne-rien-changer:sinon`);
  });

  it('la rue soulevée, l’élu remet son siège en jeu', () => {
    const o = ville(ELU, { tenus: { guildes: [{ id: 'elu' }] } }, { score: 10, heros: { career: 'marchand', careerLevel: 2 } });
    fermer(o, () => {
      tour(o, groupeDe(o));
      expect(etat(o).villes[A].scrutins?.guildes.candidat).toEqual({ id: 'elu' });
    });
  });

  it('mort ou parti, un héros perd son siège, et son élection', () => {
    const o = ville(ELU, { tenus: { guildes: [{ id: 'parti' }] }, scrutins: { guildes: { echeance: 1e9, candidat: { id: 'parti' } } } });
    fermer(o, () => {
      tour(o);
      expect(etat(o).villes[A].tenus).toBeUndefined();
      expect(etat(o).villes[A].scrutins).toBeUndefined();
    });
  });

  it('seigneur du lieu, il tranche seul, contre son conseil', () => {
    const o = ville(ELU, { affaires: { [IMPOT]: { echeance: 0 } } }, { heros: { career: 'marchand', careerLevel: 2 }, seigneur: true });
    fermer(o, () => {
      jouer(o, 'voterAuConseil', IMPOT, 'impot-haut');
      tour(o, groupeDe(o));
      expect(etat(o).villes[A].impot).toBe('haut');
      expect(tranchees(o)).toContain(`${IMPOT}:impot-haut:seigneur`);
    });
  });

  it('en coop, chaque héros agit au conseil au siège de son joueur (EERC 102 l.17)', () => {
    const o = auConseil({ affaires });
    fermer(o, () => {
      const s = { ...etat(o), net: { ...etat(o).net, ownership: { elu: 1 } } };
      for (const verbe of ['voterAuConseil', 'peserSurUneVoix', 'briguerUnSiege', 'proposerUneAffaire'])
        expect([0, 1].map((siege) => intentAllowedFor(s, siege, verbe, [groupeDe(o), 'elu'])), verbe).toEqual([false, true]);
    });
  });

  it('les portes : la ville fait fouiller les cargaisons, ou les laisse passer', () => {
    const o = ville({ ...CONSEIL, sieges: [{ id: 'garde', label: 'La garde', penchants: { ordre: 2 } }] }, { affaires: { 'regler-les-portes': { echeance: 0 } } });
    fermer(o, () => {
      tour(o);
      expect(etat(o).worldMap!.places.find((p) => p.id === A)!.controle).toEqual({ id: 'controle-des-cargaisons' });
    });
  });
});
