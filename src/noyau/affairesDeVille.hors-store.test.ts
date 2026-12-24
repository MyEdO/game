/**
 * LES AFFAIRES D'UNE VILLE (MyEdO/game#7769) : un lieu gouverné lève son impôt, paie son Guet, voit naître ses affaires et les tranche à
 * l'échéance, sans joueur ; la décision change la ville ; une prise suspend son gouvernement. EERC 102 ; EERC 108 ; EDOC 05 l.238-240
 */
import { describe, expect, it } from 'vitest';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import type { Gouvernement } from '../data/schemas/grammaire/gouvernement';
import type { EtatDeVille } from './etat';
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
import { statusBudgetBrass } from '../engine/money';
import { auSiege } from '../hote/geste.testkit';
import { draineCascade } from './cascade.testkit';
import { intentAllowedFor } from './netOwnership';
import { refusDeBriguer, refusDePeser, refusDeProposer } from './siegerEnVille';
import { A, B, jouerLesOps } from './tourDeCampagne.testkit';
import { heros } from './herosDeRencontre.testkit';

sousLesFactionsDeTest();

const SEMAINE = deJours(8);
const CONSEIL: Gouvernement = { label: 'Conseil', habitants: 8000, sieges: [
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

/** A, ville de la Guilde gouvernée par `g`, son Guet au complet, ouverte à l'état `ville` et à la popularité `score` ; le héros « elu », de la
 *  carrière `heros`, est en `ou`, là par défaut, avec sa compagnie, qui tient A en propre si `seigneur`. */
function ville(g: Gouvernement, v: Partial<EtatDeVille> = {}, { score, hommes = 10, complet = 10, manquants = 0, heros: carriere, seigneur = false, ou = A }: { score?: number; hommes?: number; complet?: number; manquants?: number; seigneur?: boolean; ou?: typeof A; heros?: { career: string; careerLevel: number } } = {}): PartieAuGroupe {
  const o = enSaison(partie({ [A]: milice(40, guet(hommes, garnison(4))) }, { sous: SEMAINE, tenants: { [A]: GUILDE }, guets: { [A]: veille(complet) }, gouvernements: { [A]: g },
    party: carriere ? [{ ...heros('elu', 40, []), ...carriere } as never] : [] }), 'ete', SEMAINE);
  if (carriere) jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: ou } } } as never,
    ...(seigneur ? [{ op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { compagnie: { id: groupeDe(o) } } } as never] : []));
  const s = etat(o);
  const rouverte = poser(o, { ...villeDe(s, A, g), ...v }, score === undefined && !manquants ? undefined : { [A]: {
    ...(score === undefined ? {} : { jauges: { popularite: { score, depuis: s.gameTime } } }), ...(manquants ? { manquants: guet(manquants) } : {}),
  } });
  o.partie.fermer();
  return rouverte;
}
const etat = (o: PartieAuGroupe) => o.partie.etat();
const tranchees = (o: PartieAuGroupe) => faits(o, 'affaire-tranchee').map((f) => `${f.affaire.id}:${f.issue.id}:${f.par}`);

describe('une ville sans joueur se gouverne', () => {
  it('les rues entretenues se paient ; laissées, elles ne coûtent rien et fâchent les habitants (MCLB 02 l.2304)', () => {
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
      expect(issuesOuvertes(s, A, CONSEIL, affaire).map((i) => i.id)).toEqual(['couvre-feu', 'laisser-crier']);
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
        return [p.guet!.complet, auLieu(o, A, 'guet') + (etat(o).postesDesLieux[A]?.manquants?.guet?.[0]?.nombre ?? 0)];
      });
    };
    expect(guetDe(8, 2)).toEqual([8, 8]);
    expect(guetDe(2, 0, 2)).toEqual([1, 1]);
  });

  it('une ville sans recettes n’a pas la caisse pleine, et ses affaires naissent encore', () => {
    const o = ville({ ...CONSEIL, habitants: 1 }, { caisse: 0 }, { score: 30 });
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
  const ELU: Gouvernement = { label: 'Conseil', habitants: 8000, sieges: [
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
      const essai = () => refusDePeser(etat(o), groupeDe(o), 'elu', IMPOT, 'temple', 'impot-haut');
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
      expect(refusDePeser(lassee, groupeDe(o), 'elu', IMPOT, 'temple', 'impot-haut')).toEqual({ motif: 'voixHostile' });
    });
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
    const DEUX: Gouvernement = { label: 'Conseil', habitants: 8000, sieges: [{ id: 'guildes', label: 'Les guildes', poids: 2, pourvu: 'election' }] };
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
