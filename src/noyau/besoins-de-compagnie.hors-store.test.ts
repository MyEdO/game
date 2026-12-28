/**
 * CE QUE CHERCHE UNE COMPAGNIE DE L'IA (MyEdO/game#7781) : elle ne prend que qui répond à un de ses besoins et n'est pas de
 * ses ennemis ; elle cherche d'abord chez elle ; une faction à Signes secrets ne se fait entendre que de qui les lit ; le
 * groupe qui s'est dit prêt à partir reçoit sa proposition. Carte et factions CONSTRUITES. LDB 09 l.498-516 ; EDO 01 l.204-218
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resoudreLeTour } from '../bancDeLExpedition.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { collectionDuCatalogue, composer } from '../data/schemas/catalogue/catalogue';
import { FACTIONS_DU_BANC, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { SkillInstance } from '../engine/types';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { affichesLues, gestesAupresDesCompagnies, peutSOffrir } from './compagnieRejointe';
import { avecLaCompagnie, compagnieParId, effectifDeLaCompagnie, employeurDuGroupe } from './compagnies';
import { engage, metierDeLEngage } from './creation/engagement.testkit';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import { lancementDuProjet } from './lancementDeScenario';
import { lieuEnVue } from './lieuEnVue';
import { premierTour } from './tourDeCampagne/reglage';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import { afficheDe, gagesOffertsAuPoste, poserLAffiche } from './recrutement';
import { A, CONQUERANTS, ENTREES, JEU_D_UN_JOUR, carte, poserSous, sceneDu } from './tourDeCampagne.testkit';
import type { WorldMap } from './worldMap';

const SIGNES = { id: 'signes-secrets', spec: 'voleur' };
/** La Compétence de Signes secrets, une Augmentation. */
const LIT_LES_SIGNES: SkillInstance = { ...SIGNES, characteristic: 'intelligence', advances: 1 };
/** Un métier que l'engagé (`engage`) n'a pas, ni sa Compétence de gain. */
const AUTRE = 'medecin';
const recrue = (carriere: string) => ({ ...CONQUERANTS.recrues[0], carriere }) as ProfilDeCompagnie['recrues'][number];
const profil = (...metiers: string[]): ProfilDeCompagnie => ({ ...CONQUERANTS, effectif: metiers.length, recrues: metiers.map(recrue) });

const HEBERGEMENT = garanti(collectionDuCatalogue('lieuxServices', catalogueDuBanc()).find((x) => x.hebergement), 'hebergement', 'service d’hébergement').id;
/** La chaîne du tour, tenue par `tenant`, une auberge au premier lieu, sa garnison vide si `deserte`. */
const auberge = (deserte = false): WorldMap => ({
  ...carte(),
  places: carte().places.map((p) => (p.id === A ? { ...p, services: [{ id: etablissementDeTest('auberge'), label: 'Auberge', kind: { id: HEBERGEMENT } }], ...(deserte && { effectif: { garnison: [] } }) } : p)),
}) as never;
const factions = (signes: boolean) => FACTIONS_DU_BANC.map((f) => (signes && f.id === GUILDE ? { ...f, signes: SIGNES } : f));

/** Le groupe (`g1`, `g2`) et une compagnie de la guilde (`v1`), sous le profil `metiers`, à l'auberge du premier lieu. */
function auLieu(metiers: ProfilDeCompagnie, { signes = false, deserte = true }: { signes?: boolean; deserte?: boolean } = {}) {
  const banc = ouvrirLeBanc({ catalogue: composer({ ...BIBLIOTHEQUE, 'factions.json': factions(signes) }, { regles: {} }), etat: { worldMap: auberge(deserte), profilsDeCompagnie: { voyageurs: metiers } } });
  const s = () => banc.getState();
  for (const id of ['g1', 'g2']) s().recruterLeHeros(engage(id));
  s().creerLaCompagnie('Voyageurs', 'voyageurs');
  const qui = s().compagnies[s().compagnies.length - 1].id;
  s().recruterLeHeros(engage('v1'), qui);
  const poser = (id: IdDeCompagnie, plus: object) => banc.setState((x: Jeu) => ({ compagnies: avecLaCompagnie(x.compagnies, id, (c) => ({ ...c, position: { lieu: A }, ...plus })) }));
  poser(s().compagnieDuGroupe, {});
  poser(qui, { faction: GUILDE });
  return { banc, s, qui, refus: () => gestesAupresDesCompagnies(s()).find((g) => g.compagnie === qui)!.refus, duGroupe: (faction: string) => poser(s().compagnieDuGroupe, { faction }) };
}

describe('la compagnie que le groupe veut rejoindre', () => {
  it('prend le groupe quand un de ses héros a le métier qui lui manque, et nul autre', () => {
    expect(auLieu(profil(metierDeLEngage(), metierDeLEngage())).refus()).toBeNull();
    expect(auLieu(profil(metierDeLEngage(), AUTRE)).refus()).toEqual({ motif: 'compagnieSansPlace', qui: 'Voyageurs' });
  });

  it('ne se propose pas quand le tour rend la main au groupe où il arrive : il mène sa propre histoire (MyEdO/game#7939)', () => {
    const { banc, s } = auLieu(profil(metierDeLEngage(), metierDeLEngage()));
    expect(gestesAupresDesCompagnies(s())).toHaveLength(1);
    banc.setState({ reglageDuTour: { duree: { semaines: 1 }, rencontre: 'rencontre', rendLaMain: true } as never });
    expect([gestesAupresDesCompagnies(s()), peutSOffrir(s())]).toEqual([[], false]);
  });

  it('un jeu où nul ne se loue n’en propose aucune, et le groupe ne s’y offre pas (#7875)', () => {
    const { banc, s } = auLieu(profil(metierDeLEngage(), metierDeLEngage()));
    const offre = () => [gestesAupresDesCompagnies(s()).length > 0, peutSOffrir(s())];
    banc.setState((x: Jeu) => ({ reglageDuTour: { duree: { semaines: 1 }, rencontre: 'rencontre', rencontres: 'jouees' }, tourDeCampagne: premierTour(x.gameTime, 1) }));
    expect(offre()).toEqual([true, true]);
    banc.setState((x: Jeu) => ({ reglageDuTour: { ...x.reglageDuTour!, sansLouage: true } }));
    expect(offre()).toEqual([false, false]);
  });

  it('un métier se tient aussi par sa Compétence de gain, une Augmentation au moins', () => {
    const { banc, refus } = auLieu(profil(metierDeLEngage(), AUTRE));
    banc.setState((x: Jeu) => ({ party: x.party.map((h) => (h.id === 'g2' ? { ...h, skills: [...h.skills.filter((k) => k.id !== 'guerison'), { id: 'guerison', characteristic: 'intelligence' as const, advances: 1 }] } : h)) }));
    expect(refus()).toBeNull();
  });

  it('ne cherche personne : au complet, chez elle où elle lève ses hommes, ou à qui manque un PNJ important ou une créature', () => {
    const sansBesoin = { motif: 'compagnieSansBesoin', qui: 'Voyageurs' };
    expect(auLieu(profil(metierDeLEngage())).refus()).toEqual(sansBesoin);
    expect(auLieu(profil(metierDeLEngage(), metierDeLEngage()), { deserte: false }).refus()).toEqual(sansBesoin);
    const important = { ...profil(metierDeLEngage(), metierDeLEngage()), recrues: [recrue(metierDeLEngage()), { ...recrue(metierDeLEngage()), important: true }] } as ProfilDeCompagnie;
    expect(auLieu(important).refus()).toEqual(sansBesoin);
    const creature = { ...profil(metierDeLEngage(), metierDeLEngage()), recrues: [recrue(metierDeLEngage()), { fiche: { ref: 'mutant' } }] } as ProfilDeCompagnie;
    expect(auLieu(creature).refus()).toEqual(sansBesoin);
  });

  it('au complet, prend en plus un homme de chaque métier que son profil accueille', () => {
    const { s, qui, refus } = auLieu({ ...profil(metierDeLEngage()), accueille: [metierDeLEngage() as never] });
    expect(refus()).toBeNull();
    s().recruterLeHeros(engage('v2'), qui);
    expect(refus()).toEqual({ motif: 'compagnieSansBesoin', qui: 'Voyageurs' });
  });

  it('cherche le poste de marche que nul des siens ne tient à la valeur voulue', () => {
    const { ordres } = CONQUERANTS;
    const poste = garanti(collectionDuCatalogue('activities', catalogueDuBanc()).find((a) => a.id === 'trouver-un-abri'), 'trouver-un-abri', 'Activité').id;
    const cherche = (valeur: number) => auLieu({ ...profil(metierDeLEngage()), ordres: { ...ordres!, postes: [{ poste, valeur }] } }).refus();
    expect(cherche(1)).toEqual({ motif: 'compagnieSansBesoin', qui: 'Voyageurs' });
    expect(cherche(1000)).toEqual({ motif: 'compagnieSansPlace', qui: 'Voyageurs' });
  });

  it('refuse les gens d’une faction ennemie, même quand il lui manque quelqu’un', () => {
    const { refus, duGroupe } = auLieu(profil(metierDeLEngage(), metierDeLEngage()));
    duGroupe(LIGUE);
    expect(refus()).toEqual({ motif: 'compagnieEnnemie', qui: 'Voyageurs' });
  });

  it('un réserviste s’y engage par le même verdict, par le verbe compris', () => {
    const { s, qui } = auLieu(profil(metierDeLEngage()));
    s().mettreEnReserve('g2');
    s().changerDeCompagnie('g2', qui, { aGages: true });
    expect([s().refus?.raison, effectifDeLaCompagnie(s(), qui).map((h) => h.id)]).toEqual([{ motif: 'compagnieSansBesoin', qui: 'Voyageurs' }, ['v1']]);
  });
});

describe('une faction à Signes secrets', () => {
  const poserPour = ({ banc, s, qui }: ReturnType<typeof auLieu>, plus: object = {}) =>
    poserLAffiche(banc.setState, { compagnie: qui, lieu: A, poste: { carriere: metierDeLEngage() }, gages: gagesOffertsAuPoste({ carriere: metierDeLEngage() }, s().catalogue)[0], ...plus });
  const lecteur = ({ banc }: ReturnType<typeof auLieu>) =>
    banc.setState((x: Jeu) => ({ party: x.party.map((h) => (h.id === 'g1' ? { ...h, skills: [...h.skills, LIT_LES_SIGNES] } : h)) }));

  it('n’est lue que de qui connaît ses Signes, et tait son besoin aux autres', () => {
    const lieu = auLieu(profil(metierDeLEngage(), metierDeLEngage()), { signes: true });
    poserPour(lieu);
    expect([affichesLues(lieu.s()), lieu.refus()]).toEqual([[], { motif: 'compagnieSansBesoin', qui: 'Voyageurs' }]);
    lecteur(lieu);
    expect([affichesLues(lieu.s()).map((a) => a.refus), lieu.refus()]).toEqual([[null], null]);
    lieu.banc.setState({ lieuOuvert: true });
    const lue = lieuEnVue(lieu.s())!.services.flatMap((x) => x.gestes).find((g) => g.affiche)!.affiche!;
    expect([lue.signes, lue.vers]).toEqual([expect.stringContaining('Voleur'), null]);
  });

  it('se propose au grand jour au groupe qui s’est dit prêt : il l’accepte, ou la décline et n’en lit plus rien', () => {
    const lieu = auLieu(profil(metierDeLEngage(), metierDeLEngage()), { signes: true });
    poserPour(lieu, { propose: lieu.s().compagnieDuGroupe });
    const [a] = affichesLues(lieu.s());
    expect(a.refus).toBeNull();
    lieu.banc.setState({ lieuOuvert: true });
    lieu.s().fenetreChoisir('ecranDuLieu', 'refuser', a.id);
    expect([affichesLues(lieu.s()), afficheDe(lieu.s(), lieu.qui, A, a.poste)?.declinee]).toEqual([[], true]);
    poserPour(lieu, { propose: lieu.s().compagnieDuGroupe });
    lieu.s().fenetreChoisir('ecranDuLieu', 'engager', a.id);
    expect([employeurDuGroupe(lieu.s())?.id, lieu.s().affiches]).toEqual([lieu.qui, []]);
  });
});

describe('le tour de l’IA', () => {
  let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
  beforeAll(() => {
    bibliotheque = bibliothequeDeLHote();
    remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': factions(false) } as never);
  });
  afterAll(() => remplacerLaBibliotheque(bibliotheque));

  /** La partie d'un groupe d'un héros et d'une compagnie riche à qui manque un homme de `metierDeLEngage()`, à l'auberge du premier lieu, le groupe prêt à
   *  partir si `pret`, après un tour d'un jour. */
  function apresUnTour(pret: boolean, faire: (o: PartieAuGroupe, id: IdDeCompagnie) => void): void {
    const map = auberge(true);
    const o = ouvrirLeLancement(ENTREES, { ...JEU_D_UN_JOUR, profilsDeCompagnie: { voyageurs: profil(metierDeLEngage(), metierDeLEngage()) } } as JeuOuvert,
      () => lancementDuProjet({ scenes: [...map.places.map((p) => p.id), 'route'].map((l) => sceneDu(l)), worldMap: map }, [], `scene-${A}`, null), () => {});
    try {
      const id = poserSous(o, 'Voyageurs', ['v1'], A, GUILDE, 'voyageurs');
      o.partie.etat().recruterLeHeros(engage('g1'));
      o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: 'v1', ops: [{ op: 'money', montant: { brass: 24_000 } } as GameOp] } } });
      o.partie.etat().ouvrirLeLieu();
      expect(peutSOffrir(o.partie.etat())).toBe(true);
      if (pret) o.partie.etat().fenetreChoisir('ecranDuLieu', 'offrir', true);
      resoudreLeTour(o);
      faire(o, id);
    } finally { o.partie.fermer(); }
  }

  it('affiche l’homme qui manque à ses rangs, ou l’engage quand il est au lieu', () => {
    apresUnTour(false, (o, id) => {
      const s = o.partie.etat();
      const engages = effectifDeLaCompagnie(s, id).filter((h) => h.gages).length;
      expect([engages, afficheDe(s, id, A, { carriere: metierDeLEngage() }) ? 1 : 0].reduce((a, b) => a + b, 0)).toBe(1);
    });
  }, 60_000);

  it('le propose d’abord au groupe qui s’est dit prêt, et l’attend un tour', () => {
    apresUnTour(true, (o, id) => {
      const s = o.partie.etat();
      expect([afficheDe(s, id, A, { carriere: metierDeLEngage() })?.propose, compagnieParId(s, id)?.position?.lieu, effectifDeLaCompagnie(s, id)]).toEqual([s.compagnieDuGroupe, A, [expect.objectContaining({ id: 'v1' })]]);
      expect(affichesLues(s).map((a) => [a.compagnie, a.titulaire, a.refus])).toEqual([[id, 'g1', null]]);
    });
  }, 60_000);
});
