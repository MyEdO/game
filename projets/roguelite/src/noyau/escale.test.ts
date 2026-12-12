/** Les services du port jouent leurs gestes dans la partie de Lustrie. MyEdO/game#6506 */
import { expect, it } from 'vitest';
import { zonesDeLEcran } from '../../../../src/hote/ecran';
import type { Bouton, Entite, Jeu } from '../../../../src/hote/elements';
import { fenetreADessiner } from '../../../../src/hote/gestes';
import { jouerLeJeu, jouerLeResultat } from '../../../../src/hote/jouerLeJeu';
import { entreesDuJeu, ouvrirAuGroupe } from '../../../../src/hote/partie';
import { projeter, PROJECTION_SANS_BORNE } from '../../../../src/hote/projection';
import { escaleEnVue, fenetreDuJeu, lancementDuProjet } from '../../../../src/noyau';
import { colons } from './colons';
import { carteDeLustrie, scenesDeLustrie } from './cote';
import { JEU } from './lustrie';

it('à Swamp Town les devis du port suivent la pose, les salariés et les réserves de la cogue', () => {
  const o = { ...ouvrirAuGroupe(entreesDuJeu(3, JEU.composition.regles), JEU, () => {}), lignes: 0, jour: null };
  const etat = o.partie.etat;
  const zones = () => zonesDeLEcran(etat(), projeter(etat(), 0, o.lignes, PROJECTION_SANS_BORNE), fenetreADessiner(etat()), null, null, []);
  const jouer = (jeu: Jeu) => expect(jouerLeJeu(o, jeu, null).resultats.filter((r) => r.refus)).toEqual([]);
  const service = (id: string) => zones()['fenetre.corps'].find((e): e is Entite => e.type === 'entite' && e.id === 'escale/' + id)!;
  try {
    const { catalogue, forgerUnId } = etat();
    const worldMap = carteDeLustrie(catalogue);
    const scenes = scenesDeLustrie(worldMap, catalogue);
    const lieu = worldMap.places.find((x) => x.id === 'swamp-town')!;
    const depart = lancementDuProjet({ worldMap, scenes }, colons(o.partie, forgerUnId, catalogue, 3), lieu.scene.id, null);
    jouerLeResultat(o, o.partie.lancer({
      ...depart, bourse: { gold: 100, silver: 0, brass: 0 },
      vessel: {
        vehicleId: 'cogue', morale: { score: 75, lastMoraleWeek: 0, factors: [] },
        wounds: { current: 45, max: 50 }, waterLitres: 145, provisions: [],
      },
    }), null);
    expect(escaleEnVue(etat())).toBeNull();
    jouer({ type: 'ouvrirLePort', args: [] });
    for (let i = 0; i < 50 && fenetreDuJeu(etat())?.cle !== 'port'; i++) {
      const z = zones();
      const gestes = [...z['fenetre.gestes'], ...z['groupe.heros'].flatMap((h) => h.elements)]
        .filter((e): e is Bouton => e.type === 'bouton' && 'type' in e.jeu && !e.refus);
      jouer((gestes.find((e) => e.focus) ?? gestes[0]).jeu);
    }
    const role = () => service('role/mousse').elements.filter((e) => e.type === 'formulaire');
    const [embaucher, debarquer] = role();
    expect(debarquer.refus).toBeTruthy();
    expect(embaucher.champs[0]).toMatchObject({ type: 'fixe', valeur: 'mousse' });
    jouer({ type: embaucher.verbe, args: ['mousse', 2] });
    expect(role()[1].refus).toBeNull();
    jouer({ type: debarquer.verbe, args: ['mousse', 1] });
    expect(etat().vessel?.crew).toContainEqual({ roleId: 'mousse', count: 1 });
    const eau = service('avitaillement').elements.find((e) => e.type === 'formulaire')!;
    jouer({ type: eau.verbe, args: [{ 'ration-biscuits-de-mer': 12 }, 2] });
    expect(escaleEnVue(etat())?.avitaillement).toMatchObject({ rations: 12, eau: { reserve: 435 } });
    const pose = service('pose/nid-de-pie').elements.find((e) => e.type === 'bouton')!;
    expect(pose.refus).toBeNull();
    jouer(pose.jeu);
    expect(etat().vessel?.upgrades).toContainEqual({ id: 'nid-de-pie' });
    expect(service('pose/nid-de-pie')).toBeUndefined();
  } finally { o.partie.fermer(); }
}, 60_000);
