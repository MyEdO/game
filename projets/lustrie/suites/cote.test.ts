/** Les lieux de la côte et le bois de la compagnie (MyEdO/game#6499, #6502, #6503, #7031). */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { jouerLeJeu, jouerLeResultat } from '../../../src/hote/jouerLeJeu';
import { entreesDuJeu, ouvrirAuGroupe } from '../../../src/hote/partie';
import { projeter } from '../../../src/hote/projection';
import { PROJECTION_SANS_BORNE } from '../../../src/hote/formesDeLaProjection';
import { activityById } from '../../../src/engine/activities';
import { entiteConnue, entreeDe, interludeEnVue, lancementDuProjet, paquetDuJeu } from '../../../src/noyau';
import { ECRAN_DE_LA_CARTE_DU_MONDE } from '../../../src/noyau/miseEnPageDuPlan';
import { planDepuis } from '../../../src/noyau/carteEnVue';
import { outiller } from '../../../src/noyau/interlude.testkit';
import { metierDeLOuvrage } from '../../../src/noyau/verdictsDInterlude/metier';
import { colons } from '../colons';
import { COTE, RELAIS_DU_COMPTOIR, SALLE_DU_COMPTOIR } from '../cote';
import { cycle } from '../cycle';
import { JEU, ouvrir } from '../partie';
import { DEFI_DU_MAITRE, pillage } from '../pillage';
import { pilote } from '../pilote.testkit';

describe('la côte de Lustrie', () => {
  it('le maître d’un site reste inconnu à l’exploration et se montre au défi, sur le plan du lieu', () => {
    const paquet = paquetDuJeu(COTE);
    const lieux = paquet.worldMap!.places.filter((p) => p.site && paquet.scenes.find((s) => s.id === p.scene.id)?.encounters.some((r) => r.members?.length));
    expect(lieux.length).toBeGreaterThan(0);
    for (const lieu of lieux) {
      const o = { ...ouvrirAuGroupe(entreesDuJeu(7, JEU.composition.regles), JEU, () => {}), lignes: 0, jour: null };
      try {
        const { catalogue, forgerUnId } = o.partie.etat();
        const depart = lancementDuProjet(paquet, colons(o.partie, forgerUnId, catalogue, 7), lieu.scene.id, null);
        expect(jouerLeResultat(o, o.partie.lancer(depart), null).resultats.filter((r) => r.refus)).toEqual([]);
        const entrer = cycle(o).commandes.find((c) => c.id === 'entrerAuSite')!.jouer();
        expect(('issue' in entrer ? jouerLeResultat(o, entrer, null) : jouerLeJeu(o, entrer, null)).resultats.filter((r) => r.refus)).toEqual([]);
        const exploration = o.partie.etat();
        const plan = exploration.scene!;
        const rencontre = plan.encounters.find((r) => r.members?.length)!;
        const maitres = plan.entities.filter((e) => rencontre.members?.some((m) => m.entityId.id === e.id));
        expect(maitres.length, lieu.id).toBeGreaterThan(0);
        const vus = projeter(exploration, 0, o.lignes, PROJECTION_SANS_BORNE).exploration!.entites.liste.map((e) => e.id);
        for (const m of maitres) {
          expect(entiteConnue(exploration, m), lieu.id + ' ' + m.id).toBe(false);
          expect(vus, lieu.id).not.toContain(m.id);
        }

        const defi = pillage(o).find((a) => a.id === DEFI_DU_MAITRE)!;
        expect(defi.titre).toContain(entreeDe('creatures', maitres[0].creature!.id, catalogue)!.label);
        const affronter = defi.jouer();
        expect(('issue' in affronter ? jouerLeResultat(o, affronter, null) : jouerLeJeu(o, affronter, null)).resultats.filter((r) => r.refus)).toEqual([]);
        const combat = o.partie.etat();
        expect(combat.scene?.layers, lieu.id).toEqual(plan.layers);
        expect(combat.scene?.label).toBe(lieu.label);
        const adversaires = combat.battle!.combatants.filter((c) => c.camp === 'ennemis');
        expect(adversaires.map((c) => c.pos), lieu.id).toEqual(maitres.map((m) => expect.objectContaining({ x: m.pos.x, y: m.pos.y })));
      } finally { o.partie.fermer(); }
    }
  }, 60_000);

  it('la mer et la zone du continent couvrent la carte jusqu’à ses quatre coins ; au plan de la côte, chaque sortie dit son nom dès le premier niveau (#7160)', () => {
    const carte = paquetDuJeu(COTE).worldMap!;
    const coinsVifs = (contour: readonly { x: number; y: number }[]) => [[0, 0], [100, 0], [100, 100], [0, 100]].map(([x, y]) => contour.filter((p) => p.x === x && p.y === y).length);
    expect([carte.decor!.zones!.find((s) => s.id === 'grand-ocean')!, carte.regions!.find((r) => r.contour)!].map((z) => coinsVifs(z.contour!))).toEqual([[2, 2, 2, 2], [2, 2, 2, 2]]);
    const o = ouvrirAuGroupe(entreesDuJeu(7, JEU.composition.regles), JEU, () => {});
    try {
      const plans = carte.regions!.filter((r) => r.plan).map((r) => planDepuis(o.partie.etat(), carte, null, ECRAN_DE_LA_CARTE_DU_MONDE, r.id));
      const sorties = plans.flatMap((p) => p.lieux.filter((l) => l.sortie));
      expect(sorties.length).toBeGreaterThan(0);
      expect(sorties.filter((l) => l.apparition !== 0).map((l) => l.id)).toEqual([]);
    } finally { o.partie.fermer(); }
  });

  it('le bois initial couvre les quatre établissements de la compagnie', () => {
    const cat = composerLeJeu(JEU.composition);
    for (const [id, enc] of Object.entries({
      [RELAIS_DU_COMPTOIR]: 20, 'hospice-du-comptoir': 40, 'forge-du-comptoir': 40, [SALLE_DU_COMPTOIR]: 30,
    })) {
      expect(entreeDe('lieuxServices', id, cat)?.niveaux).toMatchObject([
        { price: { objets: [{ cargo: { id: 'bois-mer' }, enc }] } },
      ]);
    }
  });

  it('la forge bâtie ouvre son atelier au forgeron de la colonie, que nul autre lieu ne lui ouvre (LDB 23 l.74 ; MyEdO/game#7464)', () => {
    const o = ouvrir(11);
    const { passer, agir } = pilote(o);
    try {
      passer(() => o.partie.etat().interlude?.phase === 'activities');
      const { id } = interludeEnVue(o.partie.etat())!.heros.find((h) => h.restantes > 0)!;
      const forger = () => {
        const s = o.partie.etat();
        const heros = s.party.find((h) => h.id === id)!;
        const forgeron = outiller({ ...heros, skills: [...heros.skills, { id: 'metier', spec: 'forgeron', characteristic: 'dexterite' as const, advances: 5 }] }, 'outils', 'forgeron');
        const lu = metierDeLOuvrage(s, forgeron, activityById('craft', s.catalogue) as never, 'epee');
        return 'refus' in lu ? lu.refus.motif : lu.metier;
      };
      expect(forger()).toBe('sansAtelier');
      for (const args of [['activite', 'batir-au-comptoir'], ['batiment', 'forge-du-comptoir'], ['pratiquer', true]] as const) agir({ type: 'fenetreChoisir', args: ['interlude', ...args, id] } as never);
      expect(forger()).toEqual({ id: 'metier', spec: 'forgeron' });
    } finally { o.partie.fermer(); }
  }, 60_000);
});
