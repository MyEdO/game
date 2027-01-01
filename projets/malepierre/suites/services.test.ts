/** Les services des quartiers de Mordheim (MyEdO/game#5215), pris par le groupe au quartier que sa bande tient et refusés
 *  au même quartier libre : l'hospice et ses soins payants (LDB 75 l.19), la forge et ses réparations (LDB 63 l.62), les
 *  étals et ce qu'ils vendent, l'érudit et l'Activité d'interlude qu'il offre (ADE II 21 l.43-52), les recrues à gages (LDB 75 l.5). */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  candidatsOfferts, carriereSousLEdition, catalogueDu, entreeDe, exporterLaSauvegarde, fenetreDuJeu, flowFromEffects, gestesDExploration, humanizeRefus, interludeEnVue, lieuEnVue, lireSave, paquetDuJeu, placeDuHeros, toBrass, totalDesBourses, type SaveGame,
} from '../../../src/noyau';
import type { Flow } from '../../../src/data/schemas/defs-scenes/effets';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { withBourseMoney } from '../../../src/engine/bourse';
import { francTireur } from '../../../src/engine/gages';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { fromBrass } from '../../../src/engine/money';
import { battleRng } from '../../../src/noyau/battleRng';
import { carriedFlows, walkFlow } from '../../../src/noyau/moteur.testkit';
import { lesDesA } from '../../../src/noyau/battleRng.testkit';
import { soinTenu } from '../../../src/noyau/soin.testkit';
import { degatsSubis } from '../../../src/engine/repair';
import { ficheDeLArticle } from '../../../src/noyau/etalDuMarchand';
import { coutDeLActivite } from '../../../src/noyau/verdictsDInterlude/offre';
import { refusDeLActivite } from '../../../src/noyau/verdictsDInterlude/apprentissage';
import { validateScene } from '../../../src/noyau/validateScene';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { malepierre, PROFILS } from '../contenu';
import { IDS_DES_BANDES } from '../livre';
import { JEU, leverLaBande } from '../partie';
import { ouvrirLaCampagne, ouvrirLInterlude, recharger, sauver } from './bandes.testkit';
import { resoudreAuSiege } from '../../../src/tourAuSiege.testkit';

const BANDE = { faction: { id: 'bande-de-mordheim' } };
const REFUS = 'Ce quartier ne vous appartient pas.';
const REFUS_DE_L_ERUDIT = 'L’érudit ne travaille que pour les maîtres du quartier, et pour qui passe la semaine sur place.';

let base: SaveGame;
let ouverte: PartieDeLHote | undefined;

/** La campagne de deux membres au groupe, posée au lieu `lieu` par les ops du monde, que la bande tient (`tenu`) ou que
 *  nul ne tient. */
function poseAu(lieu: string, tenu: boolean): PartieDeLHote {
  const lue = lireSave(exporterLaSauvegarde(structuredClone(base)), null, composerLeJeu(JEU.composition));
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  const o = (ouverte = recharger(lue));
  const ici = { lieu: { id: lieu } };
  jouerLesOps(o, [{ op: 'deplacerCompagnie', vers: ici }, ...(lieu === 'havre' ? [] : [{ op: 'changerDeTenant', lieu: ici, tenant: tenu ? BANDE : null }])] as GameOp[]);
  return o;
}
/** Cette campagne à l'écran du lieu, le groupe portant ce que lui donnent les ops `ops`. */
function auLieu(lieu: string, tenu: boolean, ops: GameOp[] = []): PartieDeLHote {
  const o = poseAu(lieu, tenu);
  if (ops.length) jouerLesOps(o, ops);
  auSiege(o, 'ouvrirLeLieu');
  return o;
}
const jouerLesOps = (o: PartieDeLHote, ops: GameOp[]) =>
  expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops }]) }).issue).toBe('appliquee');
const vue = (o: PartieDeLHote) => lieuEnVue(o.partie.etat())!;
const refusDit = (o: PartieDeLHote, r: Parameters<typeof humanizeRefus>[0]) => humanizeRefus(r, o.partie.etat().catalogue);
/** La bourse des membres du groupe, en sous de cuivre. */
const bourse = (o: PartieDeLHote) => toBrass(totalDesBourses(o.partie.etat().party));
/** Les refus, dits au joueur, des offres de l'établissement `id` à l'écran du lieu ; `null` : l'offre se prend. */
const refusDesOffres = (o: PartieDeLHote, id: string) => vue(o).services.find((s) => s.id === id)!.gestes.filter((g) => !g.jamais).map((g) => g.refus && refusDit(o, g.refus));
/** Entre à l'échoppe `id`, les tirages de son étal joués. */
const entrer = (o: PartieDeLHote, id: string) => {
  auSiege(o, 'prendreLOffre', [id, 'entrer']);
  jusqua(o, 'marchand');
};
/** Joue les gestes attendus jusqu'à la fenêtre `cle`, ou au repos. */
const jusqua = (o: PartieDeLHote, cle: string) => jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, (s) => (fenetreDuJeu(s)?.cle === cle ? true : null));

beforeAll(() => {
  const o = ouvrirLaCampagne(2, ['bande-de-mordheim']);
  leverLaBande(o, 2);
  jouerLesGestesAttendus(o, [], {}, () => null);
  base = sauver(o, '2026-01-01T00:00:00.000Z');
  o.partie.fermer();
}, 60_000);
afterEach(() => {
  ouverte?.partie.fermer();
  ouverte = undefined;
});

describe('les services des quartiers de Mordheim (MyEdO/game#5215)', () => {
  sousLaCadence('auto');

  describe.each([['temple-de-morr'], ['roc'], ['temple-de-sigmar'], ['havre']])('l’hospice de « %s »', (lieu) => {
    const soigneur = `soigneur-${lieu}`;
    /** Le groupe entré à l'hospice du lieu par l'écran du lieu, son premier membre blessé, et le geste du soigneur. */
    const aLHospice = (tenu: boolean) => {
      const o = auLieu(lieu, tenu);
      const { verbe, args } = vue(o).pointsDInteret[0]!.geste.geste;
      auSiege(o, verbe, [...args]);
      expect(o.partie.etat().scene?.id).toBe(`hospice-${lieu}`);
      jouerLesOps(o, [{ op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }] as GameOp[]);
      const geste = gestesDExploration(o.partie.etat()).find((g) => g.gestes[0]?.verbe === 'jouerAction')!;
      expect(geste.gestes[0]!.args).toEqual([soigneur, 'se-faire-soigner']);
      return { o, geste };
    };

    it('sa scène n’est le plateau d’aucun lieu ni d’aucune route, et le soigneur pratique chaque acte de son tarif', () => {
      const { scenes, worldMap } = paquetDuJeu(malepierre);
      const scene = scenes.find((s) => s.id === `hospice-${lieu}`)!;
      expect([...worldMap!.places.map((p) => p.scene.id), ...worldMap!.routes.map((r) => r.ambush?.scene.id)]).not.toContain(scene.id);
      expect(validateScene(scenes, worldMap, undefined, composerLeJeu(JEU.composition)).filter((x) => x.sceneId === scene.id)).toEqual([]);
    });

    it('soigne un blessé au tarif de l’acte, puis le groupe rend la main au tour de campagne', () => {
      // Le premier nombre de dés jetés avant l'acte dont le Test du soigneur réussit.
      const soigner = (tirages: number): PartieDeLHote => {
        const { o, geste } = aLHospice(true);
        expect(geste.refus).toBeUndefined();
        for (let i = 0; i < tirages; i++) battleRng().int(1, 100);
        auSiege(o, 'jouerAction', geste.gestes[0]!.args as unknown[]);
        return o;
      };
      const reussi = (o: PartieDeLHote): boolean => {
        auSiege(o, 'fenetreValider', ['infirmerie']);
        auSiege(o, 'jetLancer', ['cascade', soinTenu(o.partie.etat())!.etape!.id]);
        return !!soinTenu(o.partie.etat())!.success;
      };
      const tirages = Array.from({ length: 20 }, (_, n) => n).find((n) => reussi(soigner(n)))!;
      const o = soigner(tirages);
      expect(o.partie.etat().medic!.npc).toMatchObject({ id: soigneur, acts: ['blessures', 'hemorragique', 'traumatisme', 'chirurgie'].map((act) => ({ act })) });
      const { targetId, mode } = soinTenu(o.partie.etat())!;
      expect(mode).toBe('blessures');
      const pv = () => o.partie.etat().party.find((h) => h.id === targetId)!.wounds.current;
      const [avant, blesse] = [bourse(o), pv()];
      expect(reussi(o)).toBe(true);
      auSiege(o, 'jetValider', ['cascade']);
      expect(avant - bourse(o), 'quatre pistoles').toBe(48);
      expect(pv(), 'les Blessures soignées').toBeGreaterThan(blesse);
      auSiege(o, 'fenetreFermer', ['infirmerie']);
      auSiege(o, 'ouvrirLeLieu');
      resoudreAuSiege(o);
      expect(o.partie.etat().refus ?? null).toBeNull();
    });

    it.skipIf(lieu === 'havre')('quartier non tenu : le soigneur refuse', () => {
      const { o, geste } = aLHospice(false);
      expect(refusDit(o, geste.refus!)).toBe(REFUS);
      auSiege(o, 'jouerAction', geste.gestes[0]!.args as unknown[]);
      expect(o.partie.etat().medic).toBeNull();
    });
  });

  it('la forge des Corbeaux répare l’armure abîmée d’un membre, à ses frais', () => {
    const o = poseAu('baraquements', true);
    jouerLesOps(o, [{ op: 'giveTrapping', objet: { id: 'justaucorps-de-cuir' } }] as GameOp[]);
    const cuir = () => o.partie.etat().party.flatMap((h) => h.items!).find((i) => i.trappingId === 'justaucorps-de-cuir')!;
    o.partie.etat().equiperLObjet(cuir().uid, true);
    jouerLesOps(o, [{ op: 'damageArmour', matiere: 'cuir' }] as GameOp[]);
    expect(degatsSubis(cuir())).toBe(1);
    auSiege(o, 'ouvrirLeLieu');
    entrer(o, 'forge');
    const avant = bourse(o);
    auSiege(o, 'fenetreChoisir', ['marchand', 'reparer', cuir().uid]);
    expect(degatsSubis(cuir())).toBe(0);
    expect(bourse(o)).toBeLessThan(avant);
  });

  /** Chaque étal des quartiers, et les familles d'objets que sa ligne de la table promet. */
  const ETALS = [
    ['baraquements', 'forge', ['base', 'deux-mains', 'arbalete']], ['quartier-nain', 'armurerie', ['mailles', 'plate']],
    ['artisans', 'ateliers', ['outils-et-necessaires', 'possessions-diverses']], ['receleurs', 'empoisonneuse', ['drogues-et-poisons']],
    ['temple-de-morr', 'herboristerie', ['herbes-et-potions']], ['roc', 'herboristerie', ['herbes-et-potions']], ['temple-de-sigmar', 'herboristerie', ['herbes-et-potions']],
    ['marche', 'luxe', ['vetements-et-accessoires', 'escrime', 'outils-et-necessaires']], ['marchands', 'magasin', ['poudre-noire', 'poudre-noire-et-ingenierie']], ['marchands', 'etals', ['arc', 'plate', 'vetements-et-accessoires']],
    ['bibliotheque', 'erudit', ['livres-et-documents']],
  ] as const;

  it.each(ETALS)('« %s », « %s » : ouvert à la bande qui tient le quartier, il vend ce que promet la table ; fermé sinon', (lieu, id, familles) => {
    const ferme = auLieu(lieu, false);
    expect(refusDesOffres(ferme, id)[0]).toBe(REFUS);
    entrer(ferme, id);
    expect(ferme.partie.etat().merchant).toBeNull();
    ferme.partie.fermer();
    const o = auLieu(lieu, true);
    expect(refusDesOffres(o, id)[0]).toBeNull();
    entrer(o, id);
    const cat = catalogueDu(o.partie.etat());
    const vendues = new Set<string | undefined>(o.partie.etat().merchant!.stock.map((l) => ficheDeLArticle(l.id, cat)?.subType?.id));
    expect(familles.filter((f) => !vendues.has(f))).toEqual([]);
  });

  it.each([['receleurs', 'receleur'], ['quais', 'comptoir']])('« %s », « %s » : la bande y vend son butin, le quartier tenu ; fermé sinon', (lieu, id) => {
    const ferme = auLieu(lieu, false);
    expect(new Set(refusDesOffres(ferme, id))).toEqual(new Set([REFUS]));
    ferme.partie.fermer();
    const o = auLieu(lieu, true, [{ op: 'giveTrapping', objet: { id: 'joyau' } }] as GameOp[]);
    const joyau = () => o.partie.etat().party.flatMap((h) => h.items!).filter((i) => i.trappingId === 'joyau');
    entrer(o, id);
    const avant = bourse(o);
    auSiege(o, 'fenetreChoisir', ['marchand', 'ajouterALaVente', joyau()[0]!.uid]);
    auSiege(o, 'fenetreChoisir', ['marchand', 'vendre', true]);
    expect(joyau()).toHaveLength(1);
    expect(bourse(o)).toBeGreaterThan(avant);
  });

  /** Chaque lieu qui recrute, le service qui l'offre, s'il l'offre sans que la bande le tienne, les métiers de ses recrues, et son franc-tireur. */
  const RECRUTEURS = [
    ['bourg', 'recruteur', true, ['chasseur', 'duelliste', 'eclaireur', 'medecin', 'soldat', 'voleur'], []], ['coupe-gorges', 'recruteur', true, Array(4).fill('hors-la-loi'), []],
    ['geoles', 'recruteur', false, Array(4).fill('hors-la-loi'), ['geolier-a-louer']], ['petit-moot', 'recruteur', false, ['eclaireur', 'herboriste', 'milicien', 'voleur'], ['halfling-a-louer']],
    ['amphitheatre', 'recruteur', false, Array(3).fill('gladiateur'), ['gladiateur-a-louer']], ['porte-sud', 'recruteur', false, ['soldat', 'soldat', 'spadassin', 'spadassin'], []],
    ['palais', 'intendant', false, [], ['chevalier-solitaire']], ['quartier-nain', 'armurerie', false, [], ['tueur-de-trolls-a-louer']], ['baraquements', 'forge', false, [], ['ogre-a-louer']],
    ['bibliotheque', 'erudit', false, [], ['mage-a-louer']], ['marchands', 'magasin', false, [], ['eclaireur-elfe']],
    ['porte-riviere', 'recruteur', false, [], ['vieux-prospecteur']], ['jardins', 'recruteur', false, [], ['garde-noir-a-louer']], ['quartier-riche', 'recruteur', false, [], ['barde-a-louer']],
    ['porte-est', 'recruteur', false, [], ['tireur-d-elite-tileen']], ['receleurs', 'receleur', false, [], ['voleur-a-louer']], ['artisans', 'ateliers', false, [], ['pyromane-a-louer']],
  ] as const;
  const refusDeRecruter = (o: PartieDeLHote, service: string) => {
    const refus = vue(o).services.find((x) => x.id === service)!.gestes.find((g) => g.geste.args[1] === 'recruter')!.refus;
    return refus && refusDit(o, refus);
  };

  it.each(RECRUTEURS)('« %s » présente une fois par tour les recrues que la bande n’a pas déjà à gages, et elle en engage une à gages ; par « %s », sans le tenir, l’offre libre : %s', (lieu, service, libre, metiers, francs) => {
    const candidats = (o: PartieDeLHote) => candidatsOfferts(o.partie.etat());
    const ferme = auLieu(lieu, false);
    expect(refusDeRecruter(ferme, service)).toBe(libre ? null : REFUS);
    ferme.partie.fermer();
    const o = auLieu(lieu, true);
    const chef = o.partie.etat().party[0]!;
    Object.assign(chef, withBourseMoney(chef, fromBrass(240 * 100), idsDeTest, catalogueDu(o.partie.etat())));
    const deja = candidats(o).length;
    const manquants = metiers.map((m) => carriereSousLEdition(m, catalogueDu(o.partie.etat())));
    for (const { career, gages } of o.partie.etat().party) if (gages && manquants.includes(career!)) manquants.splice(manquants.indexOf(career!), 1);
    auSiege(o, 'prendreLOffre', [service, 'recruter']);
    const venus = candidats(o).slice(deja);
    const fiche = (id: string) => placeDuHeros(o.partie.etat(), id)!.heros;
    const estFranc = (c: (typeof venus)[number]) => francTireur(fiche(c.id), catalogueDu(o.partie.etat())) !== undefined;
    const deMetier = venus.filter((c) => !estFranc(c));
    expect(deMetier.map((c) => fiche(c.id).career).sort()).toEqual(manquants);
    expect(venus.filter(estFranc).map((c) => fiche(c.id).creatureId)).toEqual(francs);
    if (lieu === 'petit-moot') expect(deMetier.map((c) => fiche(c.id).species)).toEqual(Array(manquants.length).fill('halflings'));
    expect(refusDeRecruter(o, service)).toBe(refusDit(o, { motif: 'candidatsDejaLa' }));
    const [recrue] = venus;
    expect(recrue!.refus).toBeNull();
    lesDesA(1, 1, () => auSiege(o, recrue!.engagement.type, [...recrue!.engagement.args]));
    expect(placeDuHeros(o.partie.etat(), recrue!.id)).toMatchObject({ compagnie: o.partie.etat().compagnieDuGroupe, heros: { gages: {} } });
  });

  it('chaque offre de recrues du paquet nomme un profil du jeu', () => {
    const profils: string[] = [];
    const relever = (porteur: unknown): void => carriedFlows(porteur).forEach(({ flow }) => walkFlow(flow as Flow, (noeud) => {
      if (noeud.kind !== 'effet') return;
      if (noeud.effet.type === 'offrirDesRecrues') profils.push(noeud.effet.profil);
      relever(noeud.effet);
    }));
    relever(paquetDuJeu(malepierre));
    expect(profils, 'une offre par lieu qui recrute, une chez elle par bande, une par personnage célèbre, Ulli et Marquand ensemble').toHaveLength(RECRUTEURS.length + IDS_DES_BANDES.length + 8);
    expect(IDS_DES_BANDES.filter((id) => !profils.includes(`recrues-${id}`))).toEqual([]);
    expect(profils.filter((id) => !(id in PROFILS))).toEqual([]);
  });

  it.each([['bibliotheque'], ['manoir-des-sorciers']])('l’érudit de « %s » offre à l’interlude l’identification d’un artefact, sans dépense d’Activité, au prix de sa semaine ; quartier non tenu, aucun achat ne s’ouvre', (lieu) => {
    const aLInterlude = (tenu: boolean) => {
      const o = poseAu(lieu, tenu);
      ouvrirLInterlude(o);
      jusqua(o, 'interlude');
      return o;
    };
    const cout = (o: PartieDeLHote) => o.partie.etat().party.map((h) => coutDeLActivite(o.partie.etat(), h.id, entreeDe('activities', 'identify', catalogueDu(o.partie.etat()))!));
    const achat = (o: PartieDeLHote) => interludeEnVue(o.partie.etat())!.achats!.find((a) => a.id === 'erudit/faire-identifier')!;
    expect(refusDesOffres(auLieu(lieu, true), 'erudit'), 'hors de l’interlude').toContain(REFUS_DE_L_ERUDIT);
    ouverte!.partie.fermer();
    const refuse = aLInterlude(false);
    expect(interludeEnVue(refuse.partie.etat())!.achats, 'aucun achat ouvert ici : la phase des achats passe').toBeNull();
    refuse.partie.fermer();
    const o = aLInterlude(true);
    expect([achat(o).refus, cout(o)]).toEqual([null, [1, 1]]);
    const avant = bourse(o);
    auSiege(o, 'prendreLOffre', ['erudit', 'faire-identifier']);
    expect([cout(o), avant - bourse(o)]).toEqual([[0, 0], 672]);
  });

  it('l’interlude d’une bande n’offre ni Revenus, ni mendicité, ni banque, que le même jeu sans son choix offre (LDB 21 l.108-110)', () => {
    const FERMEES = ['revenus', 'revenus-5e', 'mendier'];
    const o = poseAu('pont', true);
    ouvrirLInterlude(o);
    jusqua(o, 'interlude');
    const offres = () => interludeEnVue(o.partie.etat())!.heros.map((h) => ({ activites: h.composition.find((c) => c.axe === 'activite')!.valeurs.flatMap((v) => v.geste.args), depot: h.depot !== null }));
    const refuses = () => FERMEES.filter((id) => refusDeLActivite(o.partie.etat(), o.partie.etat().party[0]!.id, entreeDe('activities', id, catalogueDu(o.partie.etat()))!)?.motif === 'activiteFermee');
    const deposer = () => {
      auSiege(o, 'deposerALaBanque', [o.partie.etat().party[0]!.id, 'planque', 12]);
      return o.partie.etat().bank.length;
    };
    const fermees = offres();
    expect(fermees.map((h) => [FERMEES.filter((id) => h.activites.includes(id)), h.depot])).toEqual([[[], false], [[], false]]);
    expect(Math.min(...fermees.map((h) => h.activites.length)), 'un choix reste à chacun').toBeGreaterThan(0);
    expect(refuses()).toEqual(FERMEES);
    expect(deposer()).toBe(0);
    const { activities: _, ...modifications } = JEU.composition.modifications!;
    o.partie.recomposer(composerLeJeu({ ...JEU.composition, regles: { ...JEU.composition.regles, 'operations-bancaires': true }, modifications }));
    expect(offres().map((h) => [FERMEES.filter((id) => h.activites.includes(id)), h.depot])).toEqual([[['revenus-5e'], true], [['revenus-5e'], true]]);
    expect(refuses(), 'l’autre édition reste fermée').toEqual(['revenus', 'mendier']);
    expect(deposer()).toBe(1);
  });
});
