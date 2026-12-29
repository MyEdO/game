/**
 * `miscast.json` — les ops d'une rangée sont le vocabulaire canonique (`OP_DEFS`) au dialecte du Péché
 * (`opsAuPecheSchema`) : toute feuille de `Formula` de premier niveau admet le terme « (Points de Péché) ».
 * LDB 40 l.46, l.61, l.67, l.72, l.77, l.79 ; LDB 16 l.117.
 */
import { describe, expect, it } from 'vitest';
import { schema } from './miscast';
import vivant from '../../../miscast.json';
import domainsJson from '../../../domains.json';
import { versDisque } from '../../grammaire/prose';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';

const miscastJson = versDisque(vivant);
const SOURCE = { book: 'livre-de-base', page: 218, note: 'Tableau de la Colère des dieux, LDB 40 l.72' } as const;

/** Le document, sa table de Colère réduite à UNE rangée dont les `ops` sont celles qu'on éprouve et à sa borne haute. */
const table = (ops: unknown[]) => ([{
  id: 'miscast-colere', gravite: 'colere', type: 'miscast', label: 'Colère des dieux', die: { n: 1, sides: 100 }, source: SOURCE,
  entries: [
    { id: 'colere-eprouvee', min: 1, max: 5, label: 'Éprouvée', ops, source: SOURCE },
    {
      id: 'colere-appele-a-rendre-des-comptes', min: 151, max: null, label: 'Appelé à rendre des comptes',
      source: { ...SOURCE, note: 'Tableau de la Colère des dieux, LDB 40 l.86' },
    },
  ],
}, ...miscastJson.filter((t) => t.gravite !== 'colere')]);

/** Premier message d'erreur rendu par le parse — le contrat se lit AU MESSAGE, pas au seul booléen. */
const refus = (data: unknown): string => {
  const r = parserSousCatalogue(schema, data, catalogueDuProcessus());
  expect(r.success, 'le schéma a ACCEPTÉ une entrée qu’il doit refuser').toBe(false);
  return r.success ? '' : r.error.issues.map((i) => i.message).join(' | ');
};

describe('miscast.json — `jours` formulaire et État RÉCURRENT à durée intrinsèque', () => {
  it('TÉMOIN : le dataset RÉEL est accepté', () => {
    expect(parserSousCatalogue(schema, miscastJson, catalogueDuProcessus()).success).toBe(true);
  });

  it('`jours` : la formule « 1d10 + (Points de Péché) » est ACCEPTÉE', () => {
    const ops = [{ op: 'castPenalty', skill: { id: 'priere' }, mod: -10, jours: { sum: [{ dice: { n: 1, sides: 10 } }, { sinPoints: true }] } }];
    expect(parserSousCatalogue(schema, table(ops), catalogueDuProcessus()).success).toBe(true);
  });

  it('`jours` : le nombre nu reste ACCEPTÉ (un nombre EST une Formula — `colere-pensez-a-vos-actes`)', () => {
    const ops = [{ op: 'castPenalty', skill: { id: 'priere' }, maxZeroDR: true, jours: 7 }];
    expect(parserSousCatalogue(schema, table(ops), catalogueDuProcessus()).success).toBe(true);
  });

  it('la perte de Béni et Invocation pour « 2d10 + (Points de Péché) » jours est ACCEPTÉE (LDB 40 l.79)', () => {
    const ops = [{ op: 'suppressTalents', talents: [{ id: 'beni' }, { id: 'invocation' }], durationDays: { sum: [{ dice: { n: 2, sides: 10 } }, { sinPoints: true }] } }];
    expect(parserSousCatalogue(schema, table(ops), catalogueDuProcessus()).success).toBe(true);
  });

  it('le malus aux Compétences du dieu, toutes pour des heures ou une au hasard pour des jours, est ACCEPTÉ (LDB 40 l.61, l.67)', () => {
    const duree = { sum: [{ dice: { n: 1, sides: 10 } }, { sinPoints: true }] };
    expect(parserSousCatalogue(schema, table([{ op: 'deitySkillMod', pick: 'all', mod: -10, durationHours: duree }]), catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schema, table([{ op: 'deitySkillMod', pick: 'random', mod: -10, durationDays: duree }]), catalogueDuProcessus()).success).toBe(true);
    expect(refus(table([{ op: 'deitySkillMod', pick: 'une', mod: -10, durationDays: duree }]))).not.toBe('');
    expect(refus(table([{ op: 'deitySkillMod', pick: 'all', mod: -10 }]))).toContain('durée EXCLUSIVE');
    expect(refus(table([{ op: 'deitySkillMod', pick: 'all', mod: -10, durationHours: duree, durationDays: duree }]))).toContain('durée EXCLUSIVE');
  });

  it('la forme de « Purifier la chair » est ACCEPTÉE : État PORTÉ pour 1d10 Rounds (LDB 40 l.72)', () => {
    const ops = [{ op: 'condition', id: { id: 'inconscient' }, value: 1, carried: true, durationRounds: { dice: { n: 1, sides: 10 } } }];
    expect(parserSousCatalogue(schema, table(ops), catalogueDuProcessus()).success).toBe(true);
  });

  it('un État PORTÉ tient sa durée de l’op ou de la rangée (`duration`) ; sans aucune, il est REFUSÉ (CRB 070 l.196)', () => {
    const portee = [{ op: 'condition', id: { id: 'aveugle' }, value: 1, carried: true }];
    const [colere, ...lesAutres] = table(portee);
    const [eprouvee, ...autres] = colere.entries;
    const avecDuree = [{ ...colere, entries: [{ ...eprouvee, duration: { durationHours: { dice: { n: 1, sides: 10 } } } }, ...autres] }, ...lesAutres];
    expect(parserSousCatalogue(schema, avecDuree, catalogueDuProcessus()).success).toBe(true);
    expect(refus([colere])).toContain('exige une durée');
    expect(refus([{ ...colere, entries: [{ ...eprouvee, ops: undefined, targetOps: portee }, ...autres] }])).toContain('exige une durée');
  });

  it('une op inconnue du vocabulaire canonique est REFUSÉE en la nommant', () => {
    expect(refus(table([{ op: 'opInconnue', amount: 1 }]))).toContain('opInconnue');
  });

  it('le terme de Péché est REFUSÉ hors d’une feuille de `Formula` : `castPenalty.mod` est un nombre', () => {
    expect(refus(table([{ op: 'castPenalty', skill: { id: 'priere' }, mod: { sum: [1, { sinPoints: true }] } }]))).not.toBe('');
  });

  it('les ops d’échec d’un Test imbriqué sont la famille FERMÉE : le terme de Péché y est REFUSÉ', () => {
    const rangee = (onFail: unknown[]) => {
      const [colere, ...normales] = table([]);
      const [eprouvee, ...autres] = colere.entries;
      const test = { test: { characteristic: 'force-mentale', difficulty: 'accessible' }, echec: onFail };
      return [{ ...colere, entries: [{ ...eprouvee, ops: undefined, test }, ...autres] }, ...normales];
    };
    expect(parserSousCatalogue(schema, rangee([{ op: 'condition', id: { id: 'sonne' }, value: 1 }]), catalogueDuProcessus()).success).toBe(true);
    expect(refus(rangee([{ op: 'condition', id: { id: 'sonne' }, value: { sum: [1, { sinPoints: true }] } }]))).not.toBe('');
  });

  it('la payload est CLOSE : un champ que l’op ne déclare pas est REFUSÉ en le nommant', () => {
    const ops = [{ op: 'condition', id: { id: 'inconscient' }, value: 1, champInconnu: { dice: { n: 1, sides: 10 } } }];
    expect(refus(table(ops))).toContain('champInconnu');
  });
});

describe('miscast.json — gravité, remplacement et relance d’une table', () => {
  const VDM = { kind: 'regle', rule: { id: 'magie-vdm-incantation' }, value: true };
  /** Le document, chaque table passée par `f` (`undefined` l'ôte). */
  const modifie = (f: (t: Record<string, unknown> & { id: string; entries: unknown[] }) => unknown) => miscastJson.map((t) => f(t)).filter((t) => t !== undefined);

  it('une gravité sans table normale, ou qui en a deux, est REFUSÉE', () => {
    expect(refus(modifie((t) => t.id === 'miscast-majeure' ? { ...t, gravite: 'mineure' } : t))).toMatch(/« mineure » a 2 table.*« majeure » a 0 table/);
  });

  it('toute table sans gravité ni remplacement est celle des Imparfaites d’un Domaine', () => {
    const tirees = new Set((domainsJson as { contrecoup?: { imparfaites?: { table: { id: string } } } }[]).map((d) => d.contrecoup?.imparfaites?.table.id));
    const seules = (miscastJson as { id: string; gravite?: string; remplace?: object }[]).filter((t) => !t.gravite && !t.remplace);
    expect(seules.map((t) => t.id).filter((id) => !tirees.has(id)), 'tables que rien ne tire').toEqual([]);
  });

  it('un remplacement : cycle, table inconnue, Colère et Condition que le tirage ne nourrit pas sont REFUSÉS', () => {
    const remplace = (tables: string[], when: unknown = VDM) => refus(modifie((t) => t.id === 'miscast-mineure-vdm' ? { ...t, remplace: { tables, when } } : t));
    expect(refus(modifie((t) => t.id === 'miscast-mineure-vdm' ? { ...t, remplace: { tables: ['miscast-mineure', 'miscast-majeure-vdm'], when: VDM } }
      : t.id === 'miscast-majeure-vdm' ? { ...t, remplace: { tables: ['miscast-majeure', 'miscast-mineure-vdm'], when: VDM } } : t))).toContain('elle se remplace elle-même');
    expect(remplace(['inconnue'])).toContain('tables d’Incantation Imparfaite');
    expect(remplace(['miscast-colere'])).toContain('ne se remplace pas');
    expect(remplace(['miscast-mineure'], { kind: 'flag', expr: 'x' })).toContain('n\'est pas évaluable au tirage');
  });

  it('deux remplaçantes d’une même table sans que l’une remplace l’autre sont REFUSÉES', () => {
    const autre = (tables: string[]) => [...miscastJson, { ...miscastJson[0], id: 'autre', gravite: undefined, remplace: { tables, when: VDM }, entries: miscastJson[0].entries.map((r) => ({ ...r, id: `autre-${r.id}` })) }];
    expect(refus(autre(['miscast-mineure']))).toContain('l\'une des deux remplace l\'autre');
    expect(parserSousCatalogue(schema, autre(['miscast-mineure', 'miscast-mineure-vdm']), catalogueDuProcessus()).success).toBe(true);
  });

  it('un id que portent deux rangées de deux tables est REFUSÉ en le nommant', () => {
    const { id } = miscastJson[0].entries[0];
    expect(refus(modifie((t) => t.id === 'miscast-majeure' ? { ...t, entries: t.entries.map((r, i) => (i === 0 ? { ...(r as object), id } : r)) } : t))).toContain(`« ${id} » désigne plusieurs`);
  });

  it('une rangée à table du Domaine sans relance est REFUSÉE (VDM 02 l.238)', () => {
    expect(refus(modifie((t) => ({ ...t, entries: t.entries.map((r) => 'domainTable' in (r as object) ? { ...(r as object), relance: undefined } : r) })))).toContain('porte la relance');
  });
});
