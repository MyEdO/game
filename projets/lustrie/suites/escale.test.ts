/** Les services du port jouent leurs gestes dans la partie de Lustrie. MyEdO/game#6506 */
import { expect, it } from 'vitest';
import type { Entite, Jeu } from '../../../src/hote/elements';
import { jouerLeJeu, jouerLeResultat } from '../../../src/hote/jouerLeJeu';
import { entreesDuJeu, ouvrirAuGroupe } from '../../../src/hote/partie';
import { escaleEnVue, fenetreDuJeu, itemFromTrappingById, lancementDuProjet, paquetDuJeu, type Combatant } from '../../../src/noyau';
import { colons } from '../colons';
import { COTE } from '../cote';
import { JEU } from '../partie';
import { pilote } from '../pilote.testkit';

it('à Swamp Town les devis du port suivent la pose, les salariés et les réserves de la cogue', () => {
  const o = { ...ouvrirAuGroupe(entreesDuJeu(3, JEU.composition.regles), JEU, () => {}), lignes: 0, jour: null };
  const etat = o.partie.etat;
  const { zones, passer } = pilote(o);
  const jouer = (jeu: Jeu) => expect(jouerLeJeu(o, jeu, null).resultats.filter((r) => r.refus)).toEqual([]);
  const service = (id: string) => zones()['fenetre.corps'].find((e): e is Entite => e.type === 'entite' && e.id === 'escale/' + id)!;
  try {
    const { catalogue, forgerUnId } = etat();
    const { worldMap, scenes } = paquetDuJeu(COTE);
    const lieu = worldMap!.places.find((x) => x.id === 'swamp-town')!;
    const depart = lancementDuProjet({ worldMap, scenes }, colons(o.partie, forgerUnId, catalogue, 3), lieu.scene.id, null);
    jouerLeResultat(o, o.partie.lancer({
      ...depart, bourse: { gold: 100, silver: 0, brass: 0 },
      vessel: {
        vehicleId: 'cogue',
        wounds: { current: 45, max: 50 }, waterLitres: 145, provisions: [],
      },
    }), null);
    expect(escaleEnVue(etat())).toBeNull();
    jouer({ type: 'ouvrirLePort', args: [] });
    passer(() => fenetreDuJeu(etat())?.cle === 'port');
    const role = () => service('role/mousse').elements.filter((e) => e.type === 'formulaire');
    const [embaucher, debarquer] = role();
    expect(debarquer.refus).toBeTruthy();
    expect(embaucher.champs[0]).toMatchObject({ type: 'fixe', valeur: 'mousse' });
    jouer({ type: embaucher.verbe, args: ['mousse', 2] });
    expect(role()[1].refus).toBeNull();
    jouer({ type: debarquer.verbe, args: ['mousse', 1] });
    expect(etat().vessel?.crew).toContainEqual({ role: 'mousse', count: 1 });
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

it.each([['outillé', true, true], ['sans ses outils', true, false], ['absent', false, false]])('la vergue brisée de la cogue à quai, le charpentier du groupe %s : neuf heures de travail, ou le refus dit pourquoi (#7286, MDG 13 l.690)', (_nom, expert, outille) => {
  const o = { ...ouvrirAuGroupe(entreesDuJeu(8, JEU.composition.regles), JEU, () => {}), lignes: 0, jour: null };
  const etat = o.partie.etat;
  try {
    const { catalogue, forgerUnId } = etat();
    const { worldMap, scenes } = paquetDuJeu(COTE);
    const lieu = worldMap!.places.find((x) => x.id === 'swamp-town')!;
    const outils = itemFromTrappingById('outils-professionnels-charpentier', forgerUnId, undefined, undefined, catalogue)!;
    const groupe = colons(o.partie, forgerUnId, catalogue, 8).map((h, i): Combatant => ({
      ...h, skills: [...h.skills.filter((s) => s.id !== 'metier'), ...(expert && !i ? [{ id: 'metier', spec: 'charpentier', characteristic: 'dexterite', advances: 10 } as const] : [])],
      items: [...(h.items ?? []), ...(outille && !i ? [outils] : [])],
    }));
    jouerLeResultat(o, o.partie.lancer({
      ...lancementDuProjet({ worldMap, scenes }, groupe, lieu.scene.id, null), bourse: { gold: 100, silver: 0, brass: 0 },
      vessel: { vehicleId: 'cogue', wounds: { current: 45, max: 50 }, waterLitres: 145, provisions: [], criticals: ['vergue-brisee'] },
    }), null);
    const debut = etat().gameTime;
    const reparer = () => jouerLeJeu(o, { type: 'reparerEnRoute', args: [] }, null);
    if (!outille) expect(reparer).toThrow(expert ? 'n’a pas les outils : Métier (Charpentier).' : 'Personne dans le groupe ne peut tenter le Test de Métier (Charpentier) : il faut d’abord apprendre cette Compétence.');
    else {
      reparer();
      const { decider, passer } = pilote(o);
      decider('heures/vergue-brisee');
      passer(() => !etat().pendingCascade);
    }
    expect([etat().gameTime - debut, etat().vessel!.criticals ?? []]).toEqual(outille ? [540, []] : [0, ['vergue-brisee']]);
  } finally { o.partie.fermer(); }
}, 60_000);
