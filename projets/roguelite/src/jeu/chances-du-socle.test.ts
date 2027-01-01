import { rendre } from '../../../../hotes/ancien/renduDAventure';
import { describe, expect, it } from 'vitest';
import { poserLEtat } from '../../../../src/engine/poseDesEtats';
import { voiesTentables } from '../noyau';
import { frequenceDuDe } from '../../../../src/noyau/frequenceDuDe.testkit';
import { jouerLEpreuve } from '../noyau.testkit';
import { ecranDeLExpedition } from '../ui/lieux';
import { ACTIONS_A_JET, agirDansLaSalle, herosDuGroupe, refusDAction, refusDuPatient, SOIN_EN_ROUTE, viseeDAction, viseeDuSoigneur } from './index';
import { devant, recit } from './salles.testkit';
import { cibleDuTest } from '../../../../src/engine/tests';
import { getTestPolicy } from '../../../../src/engine/testPolicy';
import { testValue } from '../../../../src/engine/skills';
import { duProfil } from './groupe.testkit';
import { poserLesBlessures } from '../../../../src/engine/characteristics';
import { COND } from '../../../../src/engine/etatsNommes';

/** La carte du héros `id` au socle de l'écran `html` au geste `geste` (sa voie `cle`, s'il en a une) : la carte de
 *  choix du kit (`carte`). */
const carte = (html: string, id: string, geste = 'tenter', cle?: number): string => {
  const m = new RegExp(`<button type="button" class="[^"]*\\bcarte\\b[^"]*" data-a="${geste}" data-id="${id}"${cle === undefined ? '' : ` data-k="${cle}"`}[\\s\\S]*?</button>`).exec(html);
  if (!m) throw new Error(`carte de ${id} absente du socle`);
  return m[0];
};

describe('le socle dit les chances de chaque héros avant de choisir', () => {
  it('« Qui intimide ? » : chaque carte dit la cible et les chances du Test que le noyau joue pour ce héros', () => {
    const e = devant('rencontre', 7);
    const groupe = herosDuGroupe(e);
    const cat = e.etat.catalogue;
    poserLEtat(groupe[1].c, COND.extenue, 2, cat);
    const { epreuve } = ACTIONS_A_JET.intimider;
    const html = rendre(ecranDeLExpedition(e, '', null, '', { action: 'intimider' }));
    expect(html).toContain('Qui intimide ?');
    let tentables = 0;
    for (const h of groupe) {
      const c = carte(html, h.c.id);
      const refus = refusDAction(e, h, 'intimider');
      if (refus) { expect(c).toContain(' disabled'); expect(c).toContain(refus); continue; }
      tentables++;
      const issue = jouerLEpreuve([h.c], epreuve, 1, cat);
      if ('refus' in issue) throw new Error(issue.refus);
      const intimidation = { skill: { id: 'intimidation' as const } };
      const chances = frequenceDuDe(h.c, intimidation, cibleDuTest(testValue(h.c, intimidation, undefined, cat), epreuve.flux.test.difficulty, 0, getTestPolicy(cat)), cat);
      expect(c).toContain(`Intimidation ${issue.cible} · <b class="chiffres">${chances}\u00a0%</b>`);
    }
    expect(tentables).toBeGreaterThan(0);
  });

  it('« Qui est soigné ? » : la case de Guérison du soigneur dit ses meilleures chances ; au socle, chaque blessé refusé dit son refus', () => {
    const e = devant('camp', 2, ['medecin']);
    recit(agirDansLaSalle(e, 'reposer'));
    const groupe = herosDuGroupe(e);
    poserLesBlessures(groupe[0].c, { ...groupe[0].c.wounds, current: 2 });
    const soigneur = groupe.find((h) => viseeDuSoigneur(e, h))!;
    const v = viseeDuSoigneur(e, soigneur)!;
    expect(rendre(ecranDeLExpedition(e, '', null, '', null))).toContain(`${v.chances} % au mieux`);
    const html = rendre(ecranDeLExpedition(e, '', null, '', { action: 'soigner', soigneur: soigneur.c.id }));
    expect(html).toContain(SOIN_EN_ROUTE.patient);
    let soignables = 0;
    for (const h of groupe) {
      const refus = refusDuPatient(soigneur, h, e);
      if (refus) { expect(carte(html, h.c.id)).toContain(refus); continue; }
      soignables++;
    }
    expect(soignables).toBeGreaterThan(0);
  });

  it('« Qui désarme ? » puis la voie : qui sait tenter Piégeage et Crochetage choisit sa Compétence, chaque carte à sa visée, la plus forte présélectionnée ; le Test se joue sur la voie choisie (EDOC 050 l.9 ; LDB 12 l.195)', () => {
    const e = devant('tresor', 5, ['chasseur']);
    const h = herosDuGroupe(e).find(duProfil(e, 'chasseur'))!;
    h.c.skills.push({ id: 'crochetage', characteristic: 'dexterite', advances: 1 });
    const voies = voiesTentables(h.c, ACTIONS_A_JET.desarmer.epreuve.flux);
    expect(voies.map((v) => v.skill?.id)).toEqual(['piegeage', 'crochetage']);
    const visees = voies.map((v) => viseeDAction(e, h, 'desarmer', v)!);
    expect(visees.map((v) => v.competence)).toEqual(['Piégeage', 'Crochetage']);
    const html = rendre(ecranDeLExpedition(e, '', null, '', { action: 'desarmer', heros: h.c.id }));
    expect(visees[0].chances).toBeGreaterThan(visees[1].chances);
    visees.forEach((v, i) => {
      const c = carte(html, h.c.id, 'voie', i);
      expect(c).toContain(`${v.competence} ${v.cible} · <b class="chiffres">${v.chances}\u00a0%</b>`);
      expect(c).toContain(`aria-pressed="${i === 0}"`);
    });
    const r = recit(agirDansLaSalle(e, 'desarmer', h.c.id, voies[1])).epreuve!;
    expect([r.testeur, r.competence]).toEqual([h.c.id, 'Crochetage']);
  });

  it('« Qui désarme ? » : qui ne sait tenter qu’une voie n’a pas de choix de Compétence ; sa carte vise sa seule voie, qu’il jette (LDB 09 l.30)', () => {
    const e = devant('tresor', 5, ['chasseur']);
    const h = herosDuGroupe(e).find(duProfil(e, 'chasseur'))!;
    expect(voiesTentables(h.c, ACTIONS_A_JET.desarmer.epreuve.flux).map((v) => v.skill?.id)).toEqual(['piegeage']);
    const v = viseeDAction(e, h, 'desarmer')!;
    expect(carte(rendre(ecranDeLExpedition(e, '', null, '', { action: 'desarmer' })), h.c.id)).toContain(`Piégeage ${v.cible} · <b class="chiffres">${v.chances}\u00a0%</b>`);
    expect(recit(agirDansLaSalle(e, 'desarmer', h.c.id)).epreuve!.competence).toBe('Piégeage');
  });
});
