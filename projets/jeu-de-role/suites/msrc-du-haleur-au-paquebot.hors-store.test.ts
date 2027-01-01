/**
 * « Mort sur le Reik Compagnon » : une nuit au Repos du Haleur (MSRC 36 et 38 à 41) et la traversée de l’Empereur Wilhelm
 * (MSRC 61 à 68), sur le paquet RÉEL. Aucune donnée de fixture. #7704
 */
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  banc,
  cachee,
  dialogue,
  duo,
  entite,
  gagner,
  gagnes,
  get,
  jouerLaCampagne,
  lancer,
  lire,
  objectifs,
  offertes,
  passerLaNuit,
  px,
  repondre,
  sonner,
  sous,
  suivre,
  tomber,
  toucher,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, HALEUR = 'msrc-repos-du-haleur', WILHELM = 'msrc-empereur-wilhelm', RAMEURS = 'msrc-empereur-wilhelm-rameurs';
const su = (id: string) => get().flags[`msrc-${id}`] === true;
const ou = () => get().scene?.id;
const tous = (n: number) => get().party.map(() => n);
const dormir = () => { passerLaNuit(); for (let i = 0; i < 8 && get().pendingRest; i++) get().fenetreFermer('repos'); };
/** `scene`, les drapeaux `ids` posés, `or` couronnes en poche ; un pas ouvre ce qui attend. */
function a(scene: string, ids: string[] = [], or = 5, heure = 19): void {
  lancer(duo(), scene, { 'edo-ch9-clos': true, 'msr-ch1-bateau': true, 'msr-ch2-clos': true, ...Object.fromEntries(ids.map((i) => [`msrc-${i}`, true])) });
  creditBourse(get, banc.setState, get().party[0].id, { gold: or, silver: 0, brass: 0 }, SOURCE_DE_TEST);
  sonner(heure);
  unPas();
}

describe('la porte du Repos du Haleur (MSRC, chapitres 36 et 38)', () => {
  const porte = () => { a(HALEUR, ['haleur-vu']); voir('homme-d-armes-1'); };

  it('on arrive le soir ; la porte s’ouvre au charme, à la pièce, ou aux poings', () => {
    a(HALEUR); expect(dialogue()).toBe('msrc-haleur-le-soir'); repondre('fin');
    porte(); repondre('charme', 1); expect([dialogue(), su('haleur-entres')]).toEqual(['msrc-haleur-entrez', true]); repondre('fin'); voir('homme-d-armes-1'); expect(offertes()).toEqual(['fin']);
    porte(); repondre('charme', RATE); expect(dialogue()).toBe('msrc-haleur-pas-drole'); repondre('fin'); voir('homme-d-armes-1'); expect(offertes()).not.toContain('charme'); repondre('payer'); expect(su('haleur-entres')).toBe(true);
    porte(); suivre('cheval', 'champion'); gagner(); expect([dialogue(), su('haleur-entres')]).toEqual(['msrc-haleur-cheval-battu', true]);
    porte(); suivre('cheval', 'champion'); tomber(); expect([dialogue(), su('haleur-entres')]).toEqual(['msrc-haleur-cheval-gagne', true]);
  });
});

describe('une nuit dans la salle (MSRC, chapitres 36 et 38 à 41)', () => {
  const salle = (...ids: string[]) => a(HALEUR, ['haleur-vu', 'haleur-entres', ...ids]);

  it('le baron s’ennuie, et sait des choses sur les Wittgenstein', () => {
    salle(); voir('baron'); repondre('raconter', 1); expect([dialogue(), su('baron-content')]).toEqual(['msrc-haleur-baron-content', true]); repondre('fin'); voir('baron'); expect(offertes()).not.toContain('raconter'); suivre('vampires', 'wittgenstein', 'fin'); expect(su('baron-wittgenstein')).toBe(true);
    salle(); voir('baron'); repondre('raconter', RATE); expect(dialogue()).toBe('msrc-haleur-baron-poli');
  });

  it('la dague de Roland : au soleil, ou contre l’homme pâle ; puis on la rend', () => {
    salle(); voir('roland'); suivre('quoi', 'oui'); expect(su('dague-demandee')).toBe(true); toucher('le-bateau-amarre', 'entrer'); repondre('aube', 1); expect([dialogue(), su('dague-trouvee')]).toEqual(['msrc-haleur-le-soleil', true]); dormir(); repondre('fin');
    const avant = sous(); voir('roland'); suivre('rendre', 'prendre'); expect([sous() > avant, su('dague-rendue')]).toEqual([true, true]);
    salle('dague-demandee'); toucher('le-bateau-amarre', 'entrer'); repondre('entrer'); expect(get().battle!.combatants.find((c) => c.id === 'roland')!.camp).toBe('groupe'); gagner('vampire-du-bateau'); expect([dialogue(), su('dague-trouvee')]).toEqual(['msrc-haleur-en-poussiere', true]);
    salle('dague-demandee'); toucher('le-bateau-amarre', 'entrer'); repondre('aube', RATE); dormir(); tomber(); expect([dialogue(), su('dague-trouvee'), su('dague-reglee')]).toEqual(['msrc-haleur-le-bateau-parti', false, true]);
  });

  it('les potions de Grugor, et celui qui le paie', () => {
    salle(); voir('grugor'); suivre('acheter'); repondre('boire', 1); expect(dialogue()).toBe('msrc-haleur-potion-bonne'); repondre('fin'); voir('grugor'); repondre('acheter'); repondre('boire', RATE); expect(dialogue()).toBe('msrc-haleur-potion-mauvaise'); repondre('fin');
    voir('grugor'); repondre('nerveux'); repondre('observer', 1); expect(dialogue()).toBe('msrc-haleur-grugor-avoue'); repondre('fin'); expect(objectifs()).toContain('msrc-mecene');
    const xp = px(); voir('gedesdiu'); suivre('culte', 'pourquoi', 'presenter', 'fin'); expect([su('grugor-regle'), objectifs().includes('msrc-mecene'), gagnes(xp)]).toEqual([true, false, tous(15)]);
    salle(); voir('gedesdiu'); suivre('pourquoi', 'mentir', 'fin'); expect([su('grugor-regle'), entite('grugor')]).toEqual([true, undefined]);
  });

  it('la caisse de Hans et Hannes : à bord, ou en terre', () => {
    salle(); voir('hans-le-porteur'); repondre('oui'); expect([su('caisse-a-bord'), objectifs().includes('msrc-caisse'), entite('la-caisse-de-hans')]).toEqual([true, true, undefined]);
    salle(); toucher('la-caisse-de-hans', 'lire'); suivre('ouvrir', 'pourquoi', 'wittgendorf', 'enterrer', 'fin'); expect([su('caisse-a-bord'), entite('hans-le-porteur')]).toEqual([false, undefined]);
  });

  it('Klaus raconte sa chasse, et Sigfrida tire à vingt pas', () => {
    salle(); voir('haleur-klaus'); suivre('bete', 'graf', 'fin'); expect(su('klaus-connu')).toBe(true); voir('sigfrida'); suivre('non', 'raconter', 'fin'); expect(su('sigfrida-amie')).toBe(true);
    salle(); voir('sigfrida'); repondre('oui'); repondre('tirer', 1); expect([dialogue(), su('sigfrida-amie')]).toEqual(['msrc-haleur-duel-gagne', true]);
    salle(); voir('sigfrida'); repondre('oui'); repondre('tirer', RATE); expect(dialogue()).toBe('msrc-haleur-duel-perdu'); repondre('fin'); voir('sigfrida'); suivre('oui', 'air', 'fin'); expect(su('sigfrida-amie')).toBe(true);
  });

  it('le champion du forain battu : sa sœur à l’étage, puis la cage la nuit', () => {
    salle(); voir('forain'); suivre('parier', 'fin'); voir('forain'); suivre('defier', 'combattre'); gagner(); expect([dialogue(), su('champion-battu')]).toEqual(['msrc-haleur-edgar-parle', true]); suivre('qui', 'monter'); repondre('jouer', RATE); gagner('judith'); expect(dialogue()).toBe('msrc-haleur-judith-prise'); repondre('fin');
    toucher('la-chambre-du-haleur', 'dormir'); repondre('reveil', 1); gagner(); dormir(); expect([dialogue(), su('cage')]).toEqual(['msrc-haleur-plus-de-forain', true]); repondre('fin'); expect([entite('forain'), entite('edgar')]).toEqual([undefined, undefined]);
  });

  it('on lui fait donner un supérieur ; on dort trop bien, et l’on se réveille en cage', () => {
    salle(); voir('forain'); suivre('defier', 'combattre'); tomber(); expect([dialogue(), su('champion-battu')]).toEqual(['msrc-haleur-edgar-parle', false]); suivre('qui', 'monter'); repondre('jouer', 1); expect(dialogue()).toBe('msrc-haleur-judith-part'); repondre('fin'); voir('forain'); expect(offertes()).toEqual(['fin']);
    salle('champion-battu', 'arene-faite'); toucher('la-chambre-du-haleur', 'dormir'); repondre('reveil', RATE); expect(dialogue()).toBe('msrc-haleur-dans-la-cage'); repondre('fin'); expect([su('cage'), entite('gros-bras-1')]).toEqual([true, undefined]);
  });
});

describe('le crime de l’Empereur Wilhelm (MSRC, chapitres 61 à 67)', () => {
  const abord = (...ids: string[]) => { a(WILHELM, ['wilhelm-pris', ...ids], 20, 9); if (dialogue()) lire(); };
  const crime = () => { abord('wilhelm-domestiques'); expect(su('wilhelm-accueil')).toBe(true); toucher('le-lit', 'nuit-1'); repondre('suite'); dormir(); expect([dialogue(), cachee('le-corps'), entite('handrijk')]).toEqual(['msrc-crime-le-cri', false, undefined]); suivre('coffre', 'fin'); expect(objectifs()).toContain('msrc-crime'); };

  it('les passagers parlent à qui voyage avec eux', () => {
    abord('wilhelm-luxe'); voir('duchesse'); suivre('luxe', 'fin'); voir('handrijk'); expect(offertes()).not.toContain('domestiques'); lire(); voir('nain-joueur'); repondre('jouer', 1); expect(dialogue()).toBe('msrc-paquebot-revanche'); repondre('fin'); voir('nain-joueur'); expect(offertes()).not.toContain('jouer');
  });

  it('une ficelle, une signature, une note et une cloche : Kleingeld avoue', () => {
    crime(); voir('willendorf'); repondre('accuser'); repondre('commissaire-sans-preuve'); lire();
    toucher('le-corps', 'examiner'); repondre('fouiller', RATE); suivre('encore', 'suite', 'fin'); toucher('le-corps', 'examiner'); expect(offertes()).not.toContain('fouiller'); suivre('note', 'fin'); toucher('le-registre', 'lire'); repondre('fin'); voir('wilhelm-anton'); suivre('vous', 'heure', 'fin');
    expect(['ficelle', 'note', 'registre', 'cloche'].map((i) => su(`crime-${i}`))).toEqual([true, true, true, true]);
    const xp = px(); voir('willendorf'); suivre('accuser', 'commissaire', 'fin', 'fin'); expect([dialogue(), su('crime-resolu'), entite('kleingeld'), gagnes(xp)]).toEqual(['msrc-crime-merci', true, undefined, tous(30)]);
  });

  it('accuser les autres ne mène nulle part', () => { crime(); voir('willendorf'); for (const qui of ['courtiere', 'nain', 'noble', 'anton']) { if (dialogue() !== 'msrc-crime-accuser') repondre('accuser'); suivre(qui, 'autre'); } expect(su('crime-resolu')).toBe(false); });

  const caisses = (...ids: string[]) => { abord('wilhelm-accueil', 'crime', 'crime-resolu', ...ids); toucher('le-lit', 'nuit-2'); suivre('pourquoi', 'jurer'); dormir(); expect([su('caisses'), objectifs().includes('msrc-ogre')]).toEqual([true, true]); };
  const descendre = () => { toucher('l-escalier', 'descendre'); expect(ou()).toBe(RAMEURS); toucher('la-caisse-ouverte', 'voir'); repondre('fin'); toucher('les-vestiaires', 'fouiller'); };

  it('la cuiller du professeur, une soupe, et l’ogre se recouche', () => {
    caisses(); voir('professeur'); repondre('paquet'); repondre('charme', 1); expect([dialogue(), su('cuiller')]).toEqual(['msrc-paquebot-la-cuiller', true]); repondre('fin'); descendre(); const xp = px(); suivre('cuiller', 'fin'); expect([dialogue(), su('ogre-regle'), gagnes(xp)]).toEqual(['msrc-ogre-fini', true, tous(40)]); repondre('fin');
    toucher('l-escalier-du-pont', 'monter'); expect(ou()).toBe(WILHELM); toucher('le-lit', 'arriver'); repondre('fin'); lire(); expect(ou()).toBe('altdorf-le-port');
  });

  it('sans la cuiller, on se bat ; le crime jamais résolu, l’arrivée coûte le pain', () => {
    caisses(); descendre(); expect(offertes()).not.toContain('cuiller'); repondre('reculer', 1); gagner(); expect(dialogue()).toBe('msrc-ogre-fini');
    caisses(); descendre(); repondre('reculer', RATE); tomber(); expect([dialogue(), su('ogre-regle')]).toEqual(['msrc-ogre-par-dessus-bord', true]);
    abord('wilhelm-accueil', 'crime', 'caisses', 'ogre-regle'); toucher('le-lit', 'arriver'); repondre('fin'); expect(dialogue()).toBe('msrc-paquebot-livres'); repondre('fin'); expect(ou()).toBe('altdorf-le-port');
  });
});
