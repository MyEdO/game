/**
 * LES HOMMES EN NOMBRE À BORD (MyEdO/game#7672) : la troupe de la compagnie du groupe embarque avec lui : elle prend les places du
 * navire, mange et boit la cale, prête ses bras et peut mourir en mer ; un marin passe de l'équipage à la troupe ou à un lieu, et
 * retour, au même métier. MDG 54 l.21 ; MDG 72 l.7, l.50, MDG 76 l.5, MDG 77 l.11-20
 */
import { membreDuBord, posteDuMembre, nombreDInscrits, shipboardSouls } from './registresDuBord';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { nombreDHommes } from '../engine/effectifs';
import { faitsDe } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { RESUMEES, SOLDAT, auLieu, garnison, partie, sousLesFactionsDeTest } from '../bancDeLaGarde.testkit';
import { A, jouerLesOps } from './tourDeCampagne.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { bordEnVue } from './bordEnVue';
import { espacesDEquipageOccupes, postesRecrutables } from './carriers';
import { applyEffects } from './effets/effets';
import { compagnieParId } from './compagnies';
import type { CampaignVessel } from './etat';
import { refusDAffecter, type Affectation } from './garde';
import { heros } from './herosDeRencontre.testkit';
import { perdreUnMembreDuBord, shipUndercrew } from './shipCrew';
import { porteursABord } from './conseilDeBord';
import { navireVise } from './navireOps';
import { rationsDeCale } from '../engine/provisions';
import { sourceDeLaGraine } from './rollSeam';

const MARIN = 'marin' as typeof SOLDAT;
const PRESERVEE = 'ration-nourriture-preservee';
const cogue = (reste: Partial<CampaignVessel> = {}): CampaignVessel => ({ uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), ...reste });

describe('la troupe du groupe embarque avec lui (MyEdO/game#7672)', () => {
  let banc: Banc;
  const soldats = (nombre: number) => banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, effectif: garnison(nombre) } : c)) }));
  const troupe = () => nombreDHommes(compagnieParId(banc.getState(), banc.getState().compagnieDuGroupe)?.effectif);
  beforeEach(() => {
    banc = ouvrirLeBanc();
    banc.setState({ battle: null, mode: 'exploration', journal: [], travelPlan: null, party: tousLesHerosDeScenario(idsDeTest).slice(0, 1), vessel: cogue({ crew: [{ role: 'mousse', count: 3 }] }) });
  });

  it('elle compte à bord sans s’inscrire au rôle, y occupe ses places et n’en laisse pas plus aux recrues', () => {
    const { vessel, catalogue } = banc.getState();
    const [avant, places] = [espacesDEquipageOccupes(banc.getState(), vessel!, catalogue), postesRecrutables(banc.getState(), catalogue)];
    soldats(5);
    expect(shipboardSouls(banc.getState())).toEqual({ heroes: 1, crew: 3, troupe: 5, total: 9 });
    expect(nombreDInscrits(vessel!)).toBe(3);
    expect(espacesDEquipageOccupes(banc.getState(), vessel!, catalogue)).toBe(avant + 5);
    expect(postesRecrutables(banc.getState(), catalogue)).toBe(places - 5);
    expect(bordEnVue(banc.getState(), false)).toMatchObject({ marins: 3, troupe: 5 });
    banc.setState({ vessel: null });
    expect(shipboardSouls(banc.getState()).troupe, 'sans navire, elle marche').toBe(0);
  });

  it('ses bras comblent le manque d’équipage (MDG 72 l.50)', () => {
    const coque = navireVise(banc.getState())!.coque;
    const manque = () => shipUndercrew(banc.getState, coque, []).dr;
    expect(manque()).toBeLessThan(0);
    soldats(4); // un héros, trois mousses, quatre soldats : l'équipage minimal d'une cogue
    expect(manque()).toBeCloseTo(0);
  });

  it('une manne nourrit la troupe comme l’équipage (MDG 76 l.5)', () => {
    soldats(5);
    banc.setState((s) => ({ vessel: { ...s.vessel!, provisions: [] } }));
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'navire', ops: [{ op: 'provisions', jours: 2, vivre: { id: PRESERVEE } }] } as never]);
    expect(rationsDeCale(banc.getState().vessel!.provisions!)).toBe(2 * (3 + 5));
  });

  it('le membre du bord tiré au sort peut être un de ses hommes, à son propre profil ; mort, il manque à la troupe et non à l’équipage', () => {
    soldats(2);
    const { catalogue } = banc.getState();
    expect([0, 2, 3, 4].map((i) => posteDuMembre(banc.getState(), i))).toEqual([
      { role: 'mousse', registre: 'crew' }, { role: 'mousse', registre: 'crew' },
      { homme: { poste: 'garnison', id: SOLDAT } }, { homme: { poste: 'garnison', id: SOLDAT } },
    ]);
    const poste = posteDuMembre(banc.getState(), 4);
    expect(membreDuBord({ vessel: null, catalogue }, poste, 'soldat-1', sourceDeLaGraine)).toMatchObject({ creatureId: SOLDAT });
    expect(faitsDe(perdreUnMembreDuBord(banc.getState, banc.setState, poste))).toEqual([expect.objectContaining({ genre: 'equipage', raison: 'mort', valeur: -1 })]);
    expect([troupe(), nombreDInscrits(banc.getState().vessel!)]).toEqual([1, 3]);
  });

  it('elle partage les maladies du bord, même sans un seul marin inscrit', () => {
    soldats(1);
    banc.setState({ vessel: cogue() });
    expect(porteursABord(banc.getState, banc.setState)).toHaveLength(2);
    perdreUnMembreDuBord(banc.getState, banc.setState, posteDuMembre(banc.getState(), 0));
    expect(porteursABord(banc.getState, banc.setState)).toHaveLength(1);
  });
});

sousLesFactionsDeTest();

describe('des marins aux rangs, et retour (MyEdO/game#7672)', () => {
  const groupe = (o: PartieAuGroupe) => o.partie.etat().compagnieDuGroupe;
  const poserLeNavire = (o: PartieAuGroupe, crew: { role: string; count: number }[]) =>
    o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'setVessel', navire: { id: 'cogue' }, crew } } } as never);
  const inscrits = (o: PartieAuGroupe, roleId: string) => (o.partie.etat().vessel?.crew ?? []).filter((h) => h.role === roleId).reduce((n, h) => n + h.count, 0);
  const rangs = (o: PartieAuGroupe) => nombreDHommes(compagnieParId(o.partie.etat(), groupe(o))!.effectif);

  it('des marins débarquent tenir une place, des hommes de la place embarquent au même métier ; nul ne naît ni ne se perd', () => {
    const o = partie({ [A]: { garnison: [{ id: SOLDAT, count: 3 }, { id: MARIN, count: 2 }] } }, { sous: RESUMEES, party: [heros('meneur', 40, [])] });
    try {
      const refus = (profil: typeof SOLDAT, nombre: number, de: Affectation['de'], vers: Affectation['vers']) => refusDAffecter(o.partie.etat(), groupe(o), { profil, nombre, de, vers })?.motif;
      const affecter = (nombre: number, de: Affectation['de'], vers: Affectation['vers']) => auSiege(o, 'affecterDesHommes', [groupe(o), { profil: MARIN, nombre, de, vers }]);
      const enA = { lieu: A, poste: 'garnison' } as Affectation['de'];
      const auxRangs = { poste: 'garnison' } as Affectation['de'];
      const timonier = { role: 'timonier' } as Affectation['de'];
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupe(o) }, vers: { lieu: { id: A } } } as never, { op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { compagnie: { id: groupe(o) } } } as never);
      expect(refus(MARIN, 1, timonier, auxRangs), 'sans navire').toBe('navireLoinDeLaCompagnie');
      poserLeNavire(o, [{ role: 'timonier', count: 4 }]);

      affecter(3, timonier, enA);
      expect([inscrits(o, 'timonier'), auLieu(o, A, 'garnison')]).toEqual([1, 8]);
      affecter(1, timonier, auxRangs);
      expect([inscrits(o, 'timonier'), rangs(o)]).toEqual([0, 1]);
      affecter(1, auxRangs, { role: 'vigie' } as Affectation['de']);
      affecter(5, enA, timonier);
      expect([inscrits(o, 'timonier'), inscrits(o, 'vigie'), rangs(o), auLieu(o, A, 'garnison')]).toEqual([5, 1, 0, 3]);

      expect(refus(SOLDAT, 1, enA, timonier), 'un soldat n’a pas le métier').toBe('roleHorsDuProfil');
      expect(refus(MARIN, 6, timonier, enA)).toBe('hommesManquants');
      expect(refus(MARIN, 1, enA, timonier)).toBe('hommesManquants');
    } finally {
      o.partie.fermer();
    }
  });
});
