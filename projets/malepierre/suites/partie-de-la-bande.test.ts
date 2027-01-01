/** La partie d'une bande de Malepierre chez son joueur (MyEdO/game#5325) : sa fondation et sa semaine jouées hors du monde et
 *  rendues, et les neuf scénarios de bataille, joués dans leur partie dérivée et rendus sans perte (MyEdO/game#5215). */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  candidatsOfferts, compagnieParId, effectifDeLaCompagnie, exporterLaSauvegarde, fenetreDuJeu, flowFromEffects, gesteDeResoudreLeTour, lieuEnVue, lireSave, type SaveGame,
} from '../../../src/noyau';
import type { Effect } from '../../../src/data/schemas/defs-scenes/effets';
import { neGarderQue } from '../../../src/noyau/bandesDeJoueurs.testkit';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { jeuBranche } from '../../../src/noyau/branchement';
import { runFlow } from '../../../src/noyau/effets/effets';
import { tenantDe } from '../../../src/engine/factions';
import { garanti } from '../../../src/lib/garanti';
import { t } from '../../../src/i18n';
import { tableTotale } from '../../../src/lib/tableTotale';
import { bourseDeLaCompagnie } from '../../../src/noyau/bourseFlow';
import { initialNet, type EtatDeJeu } from '../../../src/noyau/etat';
import { PLAGE_D_IDS, plusGrandRangPorte } from '../../../src/noyau/idsDuMonde';
import { reglageDuChoixDeFenetre } from '../../../src/noyau/choixDeFenetre';
import { partDeLaCle, PART_DES_CLES } from '../../../src/noyau/partDesCles';
import { fermerLeSiege } from '../../../src/noyau/sieges';
import { ordresDuSiege, siegesEnAttente } from '../../../src/noyau/tourDeCampagne/sieges';
import { type OrdreDeCampagne } from '../../../src/noyau/tourDeCampagne/etat';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { combatParReprise, jouerLeCombat } from '../../../src/hote/combat';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { lierAuChef } from '../../../src/hote/joueurDeCampagne';
import { rouvrirLaSauvegarde, type PartieAuGroupe } from '../../../src/hote/partie';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { jouerLeTourDeCampagne, ouvrirLaRencontre, rendreLeRapport } from '../../../src/hote/tour';
import { REGLAGES } from '../contenu';
import { COMPOSITION, type Bande } from '../livre';
import { brouillonLeve, JEU, leverLaBande, leverLeMembre } from '../partie';
import { IA_EN_LIGNE, ouvrirLaCampagne, recharger, sauver } from './bandes.testkit';
import { attaquerAuCroisement, draineLeTour, resoudreAuSiege } from '../../../src/tourAuSiege.testkit';

const QUAND = '2026-01-01T00:00:00.000Z';
const CATALOGUE = composerLeJeu(COMPOSITION);
const parties: PartieAuGroupe[] = [];
afterEach(() => { for (const o of parties.splice(0)) o.partie.fermer(); });
const tenue = <P extends PartieAuGroupe>(o: P): P => { parties.push(o); return o; };
const etat = (o: Pick<PartieAuGroupe, 'partie'>) => o.partie.etat();
/** La sauvegarde `save` rouverte comme une page l'ouvre, sous le jeu `jeu`. */
const rouvrir = (save: SaveGame, jeu: typeof JEU = JEU): PartieDeLHote => {
  const lue = lireSave(exporterLaSauvegarde(save), null, CATALOGUE);
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  return tenue({ ...rouvrirLaSauvegarde(lue, jeu, () => {}), lignes: 0, jour: null });
};
const auRepos = (o: PartieDeLHote) => {
  draineLeTour(o);
  jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
};
/** Fonde la bande de `o` : son chef, les recrues de son campement, quatre engagées que leur Conscience professionnelle garde. */
const fonder = (o: PartieDeLHote) => {
  leverLeMembre(o, brouillonLeve(o, o.partie.tirerUnBrouillon()));
  if (!etat(o).lieuOuvert) auSiege(o, 'ouvrirLeLieu');
  auSiege(o, 'prendreLOffre', ['campement', 'recruter']);
  for (const c of candidatsOfferts(etat(o)).filter((x) => !x.refus)) {
    if (membres(o, etat(o).compagnieDuGroupe).length === 5) break;
    auSiege(o, c.engagement.type, [...c.engagement.args]);
    if (membres(o, etat(o).compagnieDuGroupe).includes(c.id)) auSiege(o, 'engagerLeHeros', [c.id]);
  }
  lierAuChef(o, etat(o).compagnieDuGroupe, null);
};
const membres = (o: PartieAuGroupe, id: string) => effectifDeLaCompagnie(etat(o), id).map((h) => h.id).sort();

describe('une bande de Malepierre chez son joueur', () => {
  /** La campagne à deux joueurs, Marc aux Sœurs, Anna aux peaux-vertes. */
  const aDeux = () => {
    const o = ouvrirLaCampagne(3, ['soeurs-de-sigmar', 'peaux-vertes']);
    parties.push(o);
    etat(o).poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Marc', 1: 'Anna' }, presence: { 1: 'present' } });
    const bande = etat(o).compagnies.find((c) => String(c.faction) === 'peaux-vertes')!.id;
    o.partie.envoyer({ type: 'affecterLaCompagnieAuSiege', args: [bande, 1] });
    return { o, bande };
  };
  const envoyer = (o: PartieDeLHote, bande: string): PartieDeLHote => rouvrir(o.partie.envoyerLaBande(bande).partie!);

  const tenirLeGroupe = (o: PartieDeLHote) => auSiege(o, 'ordonner', [etat(o).compagnieDuGroupe, { verbe: 'tenir' }]);

  it('fonde en même temps que l’hôte : ses membres, sa bourse et le reste de ses candidats au monde, aucun id en double', () => {
    const { o, bande } = aDeux();
    const chez = envoyer(o, bande);
    const debut = etat(chez).prochainId;
    fonder(chez);
    fonder(o);
    const [siens, bourse, candidats] = [membres(chez, bande), bourseDeLaCompagnie(etat(chez), bande), etat(chez).compagnies.filter((c) => c.candidats).flatMap((c) => membres(chez, c.id))];
    const deLHote = membres(o, etat(o).compagnieDuGroupe);
    expect(siens.every((id) => plusGrandRangPorte(id) >= debut && plusGrandRangPorte(id) < debut + PLAGE_D_IDS)).toBe(true);
    expect(o.partie.rendreLaBande(sauver(chez, QUAND)).refus).toBeUndefined();
    expect([siens.length, membres(o, bande), bourseDeLaCompagnie(etat(o), bande), membres(o, etat(o).compagnieDuGroupe)]).toEqual([4, siens, bourse, deLHote]);
    const ici = compagnieParId(etat(o), bande)!.position!.lieu;
    expect(etat(o).compagnies.filter((c) => c.candidats && c.position?.lieu === ici).flatMap((c) => membres(o, c.id)), 'ses candidats restants').toEqual(candidats);
    const tous = etat(o).compagnies.flatMap((c) => membres(o, c.id));
    expect(new Set(tous).size).toBe(tous.length);
    const deNouveau = envoyer(o, bande);
    auSiege(deNouveau, 'ouvrirLeLieu');
    const avant = etat(deNouveau).compagnies.length;
    deNouveau.partie.envoyer({ type: 'prendreLOffre', args: ['campement', 'recruter'] } as never);
    expect(etat(deNouveau).compagnies.length, 'l’offre prise ne se reprend pas').toBe(avant);
  }, 120_000);

  it('joue sa semaine et la rend : le tour, qui l’attendait, suit son ordre ; aucune clé de part `partie` qu’elle change ne lui manque au monde', () => {
    const { o, bande } = aDeux();
    fonder(o);
    const fondation = envoyer(o, bande);
    fonder(fondation);
    expect(o.partie.rendreLaBande(sauver(fondation, QUAND)).refus).toBeUndefined();
    const chez = envoyer(o, bande);
    const avant = sauver(chez, QUAND).data;
    const { compagnie, offre } = ordresDuSiege(etat(chez), 0).find((x) => x.compagnie === bande)!;
    const [sortie] = offre.flatMap((x) => (x.verbe === 'sortir' ? [x] : []));
    auSiege(chez, 'ordonner', [compagnie, sortie]);
    const apres = sauver(chez, QUAND).data;
    const changees = (Object.keys(PART_DES_CLES) as (keyof typeof apres)[]).filter((k) => partDeLaCle(k) === 'partie' && JSON.stringify(apres[k]) !== JSON.stringify(avant[k]));
    expect(changees.filter((k) => k !== 'net')).toEqual([]);
    if (!etat(o).lieuOuvert) auSiege(o, 'ouvrirLeLieu');
    expect(gesteDeResoudreLeTour(etat(o)).refus).toEqual({ motif: 'ordresAttendus', sieges: ['Anna'] });
    expect(o.partie.rendreLaBande(sauver(chez, QUAND)).refus).toBeUndefined();
    expect([siegesEnAttente(etat(o)), gesteDeResoudreLeTour(etat(o)).refus]).toEqual([[], null]);
    neGarderQue(o.partie, { factions: ['soeurs-de-sigmar', 'peaux-vertes'], ...IA_EN_LIGNE });
    resoudreAuSiege(o);
    auRepos(o);
    const arrivees = etat(o).faitsDuTour.flatMap(({ fait }) => (fait.genre === 'arrivee' && fait.compagnie.id === bande ? [fait.lieu.id] : []));
    expect(arrivees).toEqual([sortie.lieu]);
  }, 120_000);

  it('deux joueurs vivent chacun à son camp : celle d’Anna sort de chez elle, rentre et tient ce qu’elle a pris ; ni l’un ni l’autre ne lit le camp de l’autre ; la partie rouverte le garde', () => {
    const { o: fondee, bande } = aDeux();
    // Sans fouille, aucune visite n'attend Anna ; nulle bataille de l'ordinateur ne se lit.
    const o = rouvrir(sauver(fondee, QUAND), { ...JEU, reglageDuTour: { ...REGLAGES.tour, fouille: undefined, rencontres: 'resumees' } } as unknown as typeof JEU);
    etat(o).poserLeReseau(etat(fondee).net);
    fonder(o);
    const fondation = envoyer(o, bande);
    fonder(fondation);
    expect(o.partie.rendreLaBande(sauver(fondation, QUAND)).refus).toBeUndefined();
    const camp = (p: PartieDeLHote, id: string) => { const { camp, position } = compagnieParId(etat(p), id)!; return [camp, position?.lieu]; };
    const deMarc = etat(o).compagnieDuGroupe, [chezMarc, chezAnna] = [camp(o, deMarc)[1]!, camp(o, bande)[1]!];
    // Une première semaine au camp l'établit.
    const semaine = (ordre: (p: PartieDeLHote) => OrdreDeCampagne): PartieDeLHote => {
      const chez = envoyer(o, bande);
      auSiege(chez, 'ordonner', [bande, ordre(chez)]);
      expect(o.partie.rendreLaBande(sauver(chez, QUAND)).refus).toBeUndefined();
      if (!etat(o).lieuOuvert) auSiege(o, 'ouvrirLeLieu');
      tenirLeGroupe(o);
      neGarderQue(o.partie, { factions: ['soeurs-de-sigmar', 'peaux-vertes'], ...IA_EN_LIGNE });
      jouerLeTourDeCampagne(o, JEU, { choisir: choisirSansJoueur });
      return envoyer(o, bande);
    };
    const chez = semaine(() => ({ verbe: 'tenir' }));
    expect([camp(o, deMarc), camp(o, bande)]).toEqual([[chezMarc, chezMarc], [chezAnna, chezAnna]]);
    expect(camp(chez, bande)).toEqual([chezAnna, chezAnna]);
    expect(compagnieParId(etat(chez), deMarc)!.camp, 'Anna ne lit pas où vit Marc').toBeUndefined();
    let sortie: Extract<OrdreDeCampagne, { verbe: 'sortir' | 'camper' }> | undefined;
    semaine((p) => (sortie = ordresDuSiege(etat(p), 0)[0].offre.flatMap((x) => (x.verbe === 'sortir' ? [x] : []))[0]));
    const rouverte = rouvrir(sauver(o, QUAND));
    for (const p of [o, rouverte]) expect([camp(p, bande), camp(p, deMarc)]).toEqual([[chezAnna, chezAnna], [chezMarc, chezMarc]]);
    expect(etat(o).faitsDuTour.some(({ fait }) => fait.genre === 'arrivee' && fait.compagnie.id === bande && fait.lieu.id === sortie!.lieu)).toBe(true);
    expect([etat(o).tourDeCampagne!.numero, tenantDe(etat(o), { lieu: sortie!.lieu })], 'elle tient sans y rester').toEqual([3, { faction: { id: 'peaux-vertes' } }]);
  }, 180_000);

  it('Anna partie, l’IA ordonne sa bande au profil de départ de sa faction, le temps du tour ; sa compagnie n’en garde rien, et Anna revenue l’ordonne', () => {
    const { o, bande } = aDeux();
    fonder(o);
    const chez = envoyer(o, bande);
    fonder(chez);
    expect(o.partie.rendreLaBande(sauver(chez, QUAND)).refus).toBeUndefined();
    const ordresDAnna = () => etat(o).faitsDuTour.flatMap(({ fait }) => (fait.genre === 'ordre' && fait.compagnie.id === bande ? [fait.numero] : []));
    if (!etat(o).lieuOuvert) auSiege(o, 'ouvrirLeLieu');
    const { net, tourDeCampagne } = etat(o);
    expect([gesteDeResoudreLeTour(etat(o)).refus, ordresDAnna()], 'présente, le tour l’attend').toEqual([{ motif: 'ordresAttendus', sieges: ['Anna'] }, []]);
    etat(o).poserLeReseau(fermerLeSiege(net, 1));
    tenirLeGroupe(o);
    neGarderQue(o.partie, { factions: ['soeurs-de-sigmar', 'peaux-vertes'], ...IA_EN_LIGNE });
    jouerLeTourDeCampagne(o, JEU);
    expect([ordresDAnna(), etat(o).tourDeCampagne!.numero]).toEqual([[tourDeCampagne!.numero], tourDeCampagne!.numero + 1]);
    expect([compagnieParId(etat(o), bande)!.pilotage, compagnieParId(etat(o), bande)!.participant]).toEqual([undefined, 1]);

    etat(o).poserLeReseau({ ...etat(o).net, seatNames: { 0: 'Marc', 1: 'Anna' }, presence: { 1: 'present' } });
    o.partie.envoyer({ type: 'affecterLeParticipantAuSiege', args: [1, 1] } as never);
    expect(siegesEnAttente(etat(o)), 'le tour l’attend de nouveau').toContain(1);
  }, 120_000);

  /** Le monde des deux bandes fondées, toutes deux riches au lieu `lieu`, l'hôte devant son écran. */
  const auMemeLieu = (lieu: string) => {
    const { o, bande } = aDeux();
    fonder(o);
    const chez = envoyer(o, bande);
    fonder(chez);
    expect(o.partie.rendreLaBande(sauver(chez, QUAND)).refus).toBeUndefined();
    if (etat(o).lieuOuvert) auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
    const vers = { lieu: { id: lieu } };
    const ops = (on: object, liste: object[]) => ({ type: 'ops', ...on, ops: liste }) as unknown as Effect;
    expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([
      ops({}, [{ op: 'deplacerCompagnie', vers }, { op: 'deplacerCompagnie', compagnie: { id: bande }, vers },
        ...(etat(o).worldMap!.places.some((p) => p.id === lieu && p.site) ? [{ op: 'changerDeTenant', lieu: vers, tenant: { faction: { id: 'soeurs-de-sigmar' } } }] : [])]),
      ops({ on: 'groupe' }, [{ op: 'money', montant: { brass: 24000 } }]),
    ]) }).issue).toBe('appliquee');
    auRepos(o);
    if (!etat(o).lieuOuvert) auSiege(o, 'ouvrirLeLieu');
    return { o, bande };
  };
  /** Les gestes de l'écran du lieu de `o`, ouverts et fermés : ses services, son site et ses points d'intérêt. */
  const gestesDuLieu = (o: PartieDeLHote) => {
    const vue = lieuEnVue(etat(o))!;
    return [...vue.services.flatMap((x) => x.gestes), ...vue.site?.gestes ?? [], ...vue.pointsDInteret.map((p) => p.geste)];
  };

  it.each(['bourg', 'brigandsburg', 'marche'])('au lieu « %s » qu’une bande joue chez elle, l’hôte ne trouve ni offre, ni échoppe, ni site ; tout lui rouvre au retour, tel qu’elle le laisse', (lieu) => {
    const { o, bande } = auMemeLieu(lieu);
    expect(o.partie.envoyerLaBande(bande).refus, 'l’hôte y joue encore').toEqual({ motif: 'lieuOccupe' });
    tenirLeGroupe(o);
    const avant = gestesDuLieu(o).map((g) => g.refus);
    const chez = envoyer(o, bande);
    const pendant = gestesDuLieu(o);
    expect(avant, 'prémisse : l’hôte y trouvait un geste ouvert').toContain(null);
    expect(pendant.map((g) => g.refus)).toEqual(pendant.map(() => ({ motif: 'lieuOccupe' })));
    const figee = sauver(o, QUAND).data;
    for (const { geste } of pendant) o.partie.envoyer({ type: geste.verbe, args: [...geste.args ?? []] } as never);
    const apres = sauver(o, QUAND).data;
    expect((Object.keys(apres) as (keyof typeof apres)[]).filter((k) => JSON.stringify(apres[k]) !== JSON.stringify(figee[k])), 'rien ne s’y joue, seul le refus se dit').toEqual(['refus']);
    if (!etat(chez).lieuOuvert) auSiege(chez, 'ouvrirLeLieu');
    expect(o.partie.rendreLaBande(sauver(chez, QUAND)).refus).toBeUndefined();
    expect(gestesDuLieu(o).map((g) => g.refus)).toEqual(avant);
  }, 120_000);

  it('les candidats du lieu qu’une bande joue chez elle ne s’engagent pas à l’hôte avant son retour', () => {
    const { o, bande } = aDeux();
    leverLeMembre(o, brouillonLeve(o, o.partie.tirerUnBrouillon()));
    const ici = compagnieParId(etat(o), etat(o).compagnieDuGroupe)!.position!.lieu;
    if (etat(o).lieuOuvert) auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
    expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', ops: [{ op: 'deplacerCompagnie', compagnie: { id: bande }, vers: { lieu: { id: ici } } }] } as unknown as Effect]) }).issue).toBe('appliquee');
    auSiege(o, 'ouvrirLeLieu');
    auSiege(o, 'prendreLOffre', ['campement', 'recruter']);
    tenirLeGroupe(o);
    const avant = candidatsOfferts(etat(o));
    expect(avant.map((c) => c.refus), 'prémisse : l’hôte peut engager').toContain(null);
    const chez = envoyer(o, bande);
    expect(candidatsOfferts(etat(o)).map((c) => c.refus)).toEqual(avant.map(() => ({ motif: 'lieuOccupe' })));
    const { engagement } = avant.find((c) => !c.refus)!;
    o.partie.envoyer({ type: engagement.type, args: [...engagement.args] } as never);
    expect(membres(o, etat(o).compagnieDuGroupe)).toHaveLength(1);
    expect(o.partie.rendreLaBande(sauver(chez, QUAND)).refus).toBeUndefined();
    expect(candidatsOfferts(etat(o)).map((c) => c.refus)).toEqual(avant.map((c) => c.refus));
  }, 120_000);

  it('l’offre exclusive que l’hôte a prise, elle la sait prise sans savoir par qui ; prise chez elle, puis au monde, son retour est refusé', () => {
    /** Les refus de l'offre à l'écran du lieu de `x`, aucun si elle ne s'y montre pas. */
    const contrats = (x: PartieDeLHote) => lieuEnVue(etat(x))!.services.flatMap((v) => v.gestes).filter((g) => g.geste.args?.[1] === 'passer-au-pont').map((g) => g.refus);
    const { o, bande } = auMemeLieu('brigandsburg');
    tenirLeGroupe(o);
    const elle = envoyer(o, bande);
    if (!etat(elle).lieuOuvert) auSiege(elle, 'ouvrirLeLieu');
    expect(contrats(elle), 'prémisse : libre, elle le voit').toEqual([null]);
    auSiege(elle, 'prendreLOffre', ['commanditaire', 'passer-au-pont']);
    auRepos(elle);
    expect(etat(elle).objectives.map((x) => x.id)).toContain('passer-au-pont');
    const sienne = sauver(elle, QUAND);
    const monde = recharger(sauver(o, QUAND));
    parties.push(monde);
    etat(monde);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    runFlow(get, set, { kind: 'effet', effet: { type: 'setObjective', id: 'passer-au-pont', titre: 'Pont', desc: 'Pont', when: { kind: 'flag', expr: 'jamais' } } as Effect }, 'Effet');
    expect(monde.partie.rendreLaBande(sienne).refus).toMatchObject({ motif: 'offreAbsente' });
    expect(o.partie.rendreLaBande(sienne).refus).toBeUndefined();
    const autre = auMemeLieu('brigandsburg');
    auSiege(autre.o, 'prendreLOffre', ['commanditaire', 'passer-au-pont']);
    auRepos(autre.o);
    tenirLeGroupe(autre.o);
    if (!etat(autre.o).lieuOuvert) auSiege(autre.o, 'ouvrirLeLieu');
    const partie = autre.o.partie.envoyerLaBande(autre.bande).partie!;
    expect(partie.data.objectives.map((x) => x.id)).not.toContain('passer-au-pont');
    const chez = rouvrir(partie);
    if (!etat(chez).lieuOuvert) auSiege(chez, 'ouvrirLeLieu');
    expect(contrats(chez)).toEqual([]);
  }, 120_000);

  it('Johann engagé par l’hôte ne se présente plus à la bande, qui n’apprend pas qui le tient ; son retour avec un second est refusé', () => {
    const { o, bande } = auMemeLieu('brigandsburg');
    const engager = (x: PartieDeLHote) => {
      if (etat(x).lieuOuvert) auSiege(x, 'fenetreFermer', ['ecranDuLieu']);
      x.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'offrirDesRecrues', profil: 'johann-le-surin', label: 'Johann' } as unknown as Effect]) });
      auSiege(x, 'ouvrirLeLieu');
      const c = candidatsOfferts(etat(x)).find((y) => y.nom.startsWith('Johann'));
      if (c) auSiege(x, c.engagement.type, [...c.engagement.args]);
      return !!c;
    };
    tenirLeGroupe(o);
    const libre = envoyer(o, bande);
    expect(engager(libre), 'prémisse : libre, il se présente').toBe(true);
    const sienne = sauver(libre, QUAND);
    const monde = recharger(sauver(o, QUAND));
    parties.push(monde);
    etat(monde).recruterLeHeros({ fiche: { ref: 'johann-le-surin' } } as never);
    expect(effectifDeLaCompagnie(etat(monde), etat(monde).compagnieDuGroupe).map((h) => h.creatureId)).toContain('johann-le-surin');
    expect(monde.partie.rendreLaBande(sienne).refus).toEqual({ motif: 'autresMembres' });
    expect(o.partie.rendreLaBande(sienne).refus).toBeUndefined();

    const autre = auMemeLieu('brigandsburg');
    expect(engager(autre.o)).toBe(true);
    tenirLeGroupe(autre.o);
    const partie = autre.o.partie.envoyerLaBande(autre.bande).partie!;
    expect([partie.data.personnagesTenus, JSON.stringify(partie.data.compagnies).includes('"johann-le-surin"')]).toEqual([['johann-le-surin'], false]);
    const chez = rouvrir(partie);
    expect(engager(chez)).toBe(false);
  }, 120_000);
});

describe('ce qu’une bande invitée fait en semaine ne change aucune clé qu’elle ne rend pas', () => {
  sousLaCadence('auto');
  /** Les clés de part `monde` que sa partie avance pour elle, et pourquoi le monde ne les attend pas. */
  const AVANCEES_CHEZ_ELLE: Partial<Record<keyof typeof PART_DES_CLES, string>> = {
    gameTime: 'l’horloge du monde avance à la résolution du tour',
    prochainId: 'ses ids sont à la plage que le monde lui a laissée',
    suiteDesBrouillons: 'sa suite de brouillons se dérive du tour et de sa plage',
    lignesAuJournal: 'le compte des lignes de son journal',
    campaignSceneId: 'la scène où elle s’est rendue : la partie n’en lit que l’ouverture',
    faitsDuTour: 'les contrats offerts à son groupe et ses objectifs remplis, faits privés que garde son journal',
    contratsOffertsAuGroupe: 'les contrats que son groupe a vus, relus des objectifs qu’elle rend quand elle prend le groupe',
  };
  const jouer = (chez: PartieDeLHote, geste: { verbe: string; args?: readonly unknown[] }) => auSiege(chez, geste.verbe as never, [...geste.args ?? []]);
  const fermer = (chez: PartieDeLHote) => jouerLesGestesAttendus(chez, [], { choisir: choisirSansJoueur }, (s) => (fenetreDuJeu(s)?.cle === 'marchand' ? true : null));
  const effets = (chez: PartieDeLHote, ...liste: object[]) => {
    if (etat(chez).lieuOuvert) auSiege(chez, 'fenetreFermer', ['ecranDuLieu']);
    expect(chez.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: liste as GameOp[] }]) }).issue).toBe('appliquee');
    fermer(chez);
  };

  let semaine: PartieDeLHote;
  let fondation: SaveGame['data'][];
  beforeAll(() => {
    const o = ouvrirLaCampagne(3, ['soeurs-de-sigmar', 'peaux-vertes']);
    const bande = etat(o).compagnies.find((c) => String(c.faction) === 'peaux-vertes')!.id;
    etat(o).poserLeReseau({ ...initialNet(), mode: 'hote', roomCode: 'ABC234', seatNames: { 0: 'Marc', 1: 'Anna' }, presence: { 1: 'present' } });
    o.partie.envoyer({ type: 'affecterLaCompagnieAuSiege', args: [bande, 1] });
    semaine = recharger(o.partie.envoyerLaBande(bande).partie!);
    o.partie.fermer();
    fondation = [sauver(semaine, QUAND).data];
    fonder(semaine);
    fondation.push(sauver(semaine, QUAND).data);
    effets(semaine, { op: 'money', montant: { brass: 24000 } }, { op: 'giveTrapping', objet: { id: 'justaucorps-de-cuir' } }, { op: 'giveTrapping', objet: { id: 'joyau' } });
    for (const h of etat(semaine).party) auSiege(semaine, 'equiperLObjet', [garanti(h.items?.find((i) => i.trappingId === 'justaucorps-de-cuir'), h.id, 'justaucorps').uid, true] as never);
    effets(semaine, { op: 'damageArmour', localisation: 'corps' });
  }, 60_000);

  /** Les gestes ouverts de l'écran du lieu que `faits` n'a pas joués : ses services, son site, ses points d'intérêt et ses
   *  compagnies. */
  const offerts = (chez: PartieDeLHote, faits: ReadonlySet<string>) => {
    const vue = garanti(lieuEnVue(etat(chez)) ?? undefined, 'lieuOuvert', 'écran du lieu');
    return [...vue.services.flatMap((x) => x.gestes), ...vue.site?.gestes ?? [], ...vue.pointsDInteret.map((p) => p.geste), ...vue.compagnies.flatMap((c) => c.gestes)]
      .filter((g) => !g.refus && !faits.has(JSON.stringify(g.geste))).map((g) => g.geste);
  };
  /** Joue une fois chaque axe ouvert de l'échoppe, dans l'ordre d'un marché, puis la ferme. */
  const marchander = (chez: PartieDeLHote, joues: Set<string>) => {
    for (const axe of ['chercher', 'ajouterAuPanier', 'marchander', 'payer', 'ajouterALaVente', 'baisserLePrix', 'vendre', 'reparer', 'trocCeder', 'trocRecevoir', 'troquer'] as const) {
      if (fenetreDuJeu(etat(chez))?.cle !== 'marchand') break;
      const ouverte = reglageDuChoixDeFenetre(etat(chez), 'marchand', axe).valeurs?.find((v) => !v.refus);
      if (!ouverte) continue;
      joues.add(axe);
      auSiege(chez, 'fenetreChoisir', ['marchand', axe, ouverte.valeur] as never);
      fermer(chez);
    }
    if (fenetreDuJeu(etat(chez))?.cle === 'marchand') auSiege(chez, 'fenetreFermer', ['marchand']);
  };

  /** Les clés de part `monde` que `apres` ne tient plus comme `avant`. */
  const clesDuMonde = (avant: SaveGame['data'], apres: SaveGame['data']) =>
    (Object.keys(PART_DES_CLES) as (keyof typeof PART_DES_CLES)[]).filter((k) => partDeLaCle(k) === 'monde' && JSON.stringify(apres[k]) !== JSON.stringify(avant[k]));

  it('chaque offre et service de ses lieux, joués, aucun site à fouiller', () => {
    const joues = new Set<string>();
    const changees = new Set(clesDuMonde(fondation[0]!, fondation[1]!));
    for (const { id } of etat(semaine).worldMap!.places) {
      effets(semaine, { op: 'deplacerCompagnie', vers: { lieu: { id } } });
      if (!etat(semaine).lieuOuvert) auSiege(semaine, 'ouvrirLeLieu');
      const avant = sauver(semaine, QUAND).data;
      const faits = new Set<string>();
      for (let [g] = offerts(semaine, faits); g; [g] = offerts(semaine, faits)) {
        faits.add(JSON.stringify(g));
        joues.add(g.verbe);
        jouer(semaine, g);
        for (let n = 0; n < 5; n++) {
          fermer(semaine);
          const cle = fenetreDuJeu(etat(semaine))?.cle;
          if (cle === 'marchand') marchander(semaine, joues);
          else break;
          joues.add(cle);
        }
        if (!etat(semaine).lieuOuvert) auSiege(semaine, 'ouvrirLeLieu');
      }
      for (const cle of clesDuMonde(avant, sauver(semaine, QUAND).data)) changees.add(cle);
    }
    expect([...joues].sort(), 'prémisse : ce qui se joue en semaine s’est joué').toEqual([
      'ajouterALaVente', 'ajouterAuPanier', 'baisserLePrix', 'chercher', 'fenetreChoisir', 'marchand', 'marchander', 'payer',
      'prendreLOffre', 'reparer', 'trocCeder', 'trocRecevoir', 'troquer', 'vendre',
    ]);
    expect([...changees].filter((k) => !(k in AVANCEES_CHEZ_ELLE))).toEqual([]);
    expect([...new Set(sauver(semaine, QUAND).data.faitsDuTour.slice(fondation[0]!.faitsDuTour.length).map((x) => x.fait.genre))].sort()).toEqual(['contrat-offert', 'objectif-rempli']);
  }, 240_000);
});

/** Un scénario par situation d'un lieu : tenu, libre, chemin ; `bataille-entre-joueurs` les joue tous. */
const UN_PAR_SITUATION = ['defense-du-butin', 'prospection', 'combat-de-rue'];

describe('les scénarios de bataille traversent leur partie dérivée', () => {
  sousLaCadence('auto');
  const SCENARIOS = REGLAGES.tour.scenarios!;
  const [LA_MIENNE, L_AUTRE]: Bande[] = ['bande-de-mordheim', 'peaux-vertes'];
  const poser = (o: PartieAuGroupe, ...effets: Effect[]) => expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects(effets) }).issue).toBe('appliquee');
  const ops = (...liste: object[]) => ({ type: 'ops', on: 'groupe', ops: liste as GameOp[] }) as Effect;

  let menee: SaveGame;
  beforeAll(() => {
    const o = ouvrirLaCampagne(3, [LA_MIENNE]);
    leverLaBande(o, 1);
    poser(o, ops({ op: 'money', montant: { brass: 24_000 } }));
    leverLaBande(o, 5);
    jouerLesGestesAttendus(o, [], {}, () => null);
    menee = sauver(o, QUAND);
    o.partie.fermer();
  }, 60_000);

  /** Le monde où la bande de l'hôte rencontre une bande rivale à la situation du scénario `id`. */
  const auCombat = (id: string) => {
    const scenario = SCENARIOS.find((x) => x.id === id)!;
    const jeu = { ...JEU, reglageDuTour: { ...REGLAGES.tour, scenarios: [scenario], rencontres: 'resumees' as const } };
    const o = rouvrir(menee, jeu);
    const s = etat(o);
    const rivale = s.compagnies.find((c) => String(c.faction) === L_AUTRE)!.id;
    const route = s.worldMap!.routes.find((r) => [r.a.id, r.b.id].every((l) => s.worldMap!.places.find((p) => p.id === l)!.rapporte) && !r.when)!;
    const [ici, la] = [route.a.id, route.b.id];
    const enChemin = !scenario.situations.some((x) => x !== 'chemin');
    poser(o, ops(
      { op: 'deplacerCompagnie', vers: { lieu: { id: ici } } }, { op: 'deplacerCompagnie', compagnie: { id: rivale }, vers: { lieu: { id: enChemin ? la : ici } } },
      { op: 'changerDeTenant', lieu: { lieu: { id: ici } }, tenant: scenario.situations.includes('tenu') ? { faction: { id: LA_MIENNE } } : null },
    ));
    auSiege(o, 'ouvrirLeLieu');
    const sortir = (lieu: string) => ({ verbe: 'sortir', lieu });
    for (const c of etat(o).compagnies.filter((x) => x.pilotage || x.id === s.compagnieDuGroupe)) {
      const ordre = !enChemin ? { verbe: 'tenir' } : c.id === rivale ? sortir(ici) : c.id === s.compagnieDuGroupe ? sortir(la) : { verbe: 'tenir' };
      etat(o).ordonner(c.id, ordre as OrdreDeCampagne);
    }
    resoudreAuSiege(o);
    draineLeTour(o, undefined, undefined, attaquerAuCroisement);
    auRepos(o);
    return { o, jeu, rivale, groupe: s.compagnieDuGroupe };
  };

  it.each(UN_PAR_SITUATION)('« %s » : le corps et le sac de chaque membre, et ce que la bataille a posé, se retrouvent au monde, avant la suite du tour', (id) => {
    const { o, jeu, groupe } = auCombat(id);
    const [rencontre] = etat(o).tourDeCampagne!.rencontres;
    expect('camps' in rencontre && rencontre.camps.flat(), 'prémisse : la bande de l’hôte se bat').toContain(groupe);
    const derivee = ouvrirLaRencontre(o, jeu);
    expect(etat(derivee).scene!.startMessage!.texte, 'prémisse : le scénario se joue').toContain(SCENARIOS.find((x) => x.id === id)!.label);
    const { issue } = jouerLeCombat(derivee, [derivee.lancement]);
    jouerLesGestesAttendus(derivee, [], { choisir: choisirSansJoueur }, () => null);
    etat(derivee);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    runFlow(get, set, { kind: 'effet', effet: { type: 'setFlag', flag: `vu-${id}`, value: true } as Effect }, 'Effet');
    const releve = (s: EtatDeJeu) => tableTotale((rencontre as { camps: readonly string[][] }).camps.flat(), (c) => effectifDeLaCompagnie(s, c)
      .map((h) => ({ id: h.id, mort: h.dead ?? false, blessures: h.wounds.current, sac: (h.items ?? []).map((i) => i.uid) })));
    const [rendu, drapeaux] = [releve(etat(derivee)), { ...etat(derivee).flags }];
    const { marquerLesIdsPortes } = etat(o);
    const auMonde: unknown[] = [];
    vi.spyOn(etat(o), 'marquerLesIdsPortes').mockImplementationOnce((rapport) => {
      auMonde.push(releve(etat(o)));
      marquerLesIdsPortes(rapport);
    });
    const { rapport } = rendreLeRapport(o, derivee, issue);
    expect(rapport.bande!.compagnieDuGroupe).toBe(groupe);
    expect(auMonde).toEqual([rendu]);
    expect(etat(o).flags).toMatchObject(drapeaux);
    expect(typeof lireSave(exporterLaSauvegarde(sauver(o, QUAND)), null, CATALOGUE)).toBe('object');
  }, 180_000);

  describe('un évènement survient dans la bataille (MyEdO/game#5215)', () => {
    const EVENEMENTS = REGLAGES.tour.evenementsDeBataille!;
    let monde: ReturnType<typeof auCombat>;
    beforeAll(() => { monde = auCombat('prospection'); parties.pop(); }, 60_000);
    afterAll(() => monde.o.partie.fermer());

    /** La bataille où survient `evenement` à l’ouverture de son premier Round, ouverte. */
    const ouverte = (evenement: (typeof EVENEMENTS.liste)[number]) => {
      const { o, jeu } = monde;
      return tenue(ouvrirLaRencontre(o, { ...jeu, reglageDuTour: { ...jeu.reglageDuTour, evenementsDeBataille: { chance: 100, auRound: [1, 1] as const, liste: [evenement] } } }));
    };

    it.each(EVENEMENTS.liste.map((e) => [e.id, e] as const))('« %s » survient à son Round, sans rien bloquer', (_, evenement) => {
      const derivee = ouverte(evenement), rounds: (number | undefined)[] = [];
      for (const _pas of combatParReprise(derivee, [derivee.lancement], {})) {
        const b = etat(derivee).battle;
        if (b?.evenement) rounds.push(b.evenement.round);
        if (!b || b.round > 1) break;
      }
      expect([...new Set(rounds)]).toEqual([1]);
      expect(etat(derivee).battle?.evenement).toMatchObject(evenement.annonce);
    }, 60_000);

    it('des créatures venues se battre repartent avec la bataille : chaque bande n’y a que les siens', () => {
      const evenement = EVENEMENTS.liste.find((e) => JSON.stringify(e.flow).includes('"summon"'))!, derivee = ouverte(evenement);
      const [rencontre] = etat(monde.o).tourDeCampagne!.rencontres;
      const { pas, issue } = jouerLeCombat(derivee, [derivee.lancement]);
      expect(pas.flatMap((p) => p['journal.lignes'].map((l) => l.texte))).toContain(t('journal.jalon.combat.evenement', { nom: evenement.annonce.label, texte: evenement.annonce.texte }));
      expect(['victoire', 'defaite', 'fuite']).toContain(issue);
      jouerLesGestesAttendus(derivee, [], { choisir: choisirSansJoueur }, () => null);
      const effectifs = (s: EtatDeJeu) => (rencontre as { camps: readonly string[][] }).camps.flat().map((c) => effectifDeLaCompagnie(s, c).map((h) => h.id).sort());
      expect(effectifs(etat(derivee))).toEqual(effectifs(etat(monde.o)));
    }, 180_000);
  });
});
