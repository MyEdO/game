/**
 * Le Domaine d'un lancement, joué par les verbes du jeu : achat, réglage d'Incantation et de Focalisation, IA, fiche,
 * article lié à un Vent. LDB 46 l.20, l.133 ; HEPG 35 l.23-29 ; HEPG 37 l.5-11 ; VDM 72 l.19, VDM 73 l.11 ; VDM 80 l.16 ;
 * LDB 50 l.43 ; #7492 ; #7503
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { poser } from './combatDeTest.testkit';
import { castSpell } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { fenetreADessiner } from '../hote/gestes';
import { fermetureDuReglage } from './rollFlowSpecs';
import { ficheDuPorteur } from './ficheDuPorteur';
import { offresDeSort } from './monde/advancement';
import { refKey } from '../engine/careerSlots';
import { articleACommander, orderCatalog } from '../engine/activities';
import { clesDeLObjet } from '../engine/articles';
import { heroDeFiche } from '../engine/heroDeFiche';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { ficheDeHerosSchema, partDeLaFiche } from '../data/schemas/grammaire/ficheDeHeros';
import { FICHE_DE_HEROS_DE_TEST } from '../data/schemas/grammaire/ficheDeHeros.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { DOMAINE_A, DOMAINE_B, SORT_A, SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import {
  arcanes, BATON, catalogueAPlusieursDomaines, DOMAINE_NOIR, focalisation, IMMUNISE_AU_DOMAINE_A, mageDeDeuxDomaines, ROBE, SORT_A_B, SORT_NOIR,
} from '../engine/plusieursDomaines.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

const [A, B] = [DOMAINE_A.id, DOMAINE_B.id];
let banc: Banc;
const g = () => banc.getState();
const w = () => (g().battle?.combatants ?? g().party).find((c) => c.id === 'w')!;
beforeEach(() => {
  banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.recomposer(catalogueAPlusieursDomaines(g().catalogue));
});

describe('acheter un Sort commun sous chacun de ses Domaines (HEPG 35 l.27)', () => {
  it('deux achats, chacun à son prix ; un troisième refusé ; la fiche dit le Domaine', () => {
    banc.setState({ party: [mageDeDeuxDomaines({ xp: 1000, characteristics: { intelligence: 10, 'force-mentale': 40 }, spells: [SORT_A.id] })] });
    const offres = () => offresDeSort(g(), w()).filter((o) => o.sort === SORT_COMMUN.id).map((o) => [o.id, o.label, o.cout]);
    expect(offres()).toEqual([[refKey(SORT_COMMUN.id, A), `${SORT_COMMUN.label} (${DOMAINE_A.label})`, 100], [refKey(SORT_COMMUN.id, B), `${SORT_COMMUN.label} (${DOMAINE_B.label})`, 100]]);
    g().acheterLeSort('w', refKey(SORT_COMMUN.id, A));
    expect([w().spells, w().sortsParDomaine, w().xp]).toEqual([[SORT_A.id, SORT_COMMUN.id], { [A]: [SORT_COMMUN.id] }, 900]);
    g().acheterLeSort('w', refKey(SORT_COMMUN.id, B));
    expect([w().spells, w().sortsParDomaine, w().xp]).toEqual([[SORT_A.id, SORT_COMMUN.id], { [A]: [SORT_COMMUN.id], [B]: [SORT_COMMUN.id] }, 700]);
    g().acheterLeSort('w', refKey(SORT_COMMUN.id, B));
    expect([w().xp, g().refus?.raison.motif]).toEqual([700, 'sortDejaConnu']);
    expect(ficheDuPorteur(g(), 'w')!.sorts.map((s) => s.libelle)).toEqual([SORT_A.label, `${SORT_COMMUN.label} (${DOMAINE_A.label})`, `${SORT_COMMUN.label} (${DOMAINE_B.label})`]);
  });

  it('la fiche de héros garde les Domaines de ses sorts, écrite puis relue', () => {
    const cat = g().catalogue;
    const ecrite = { ...FICHE_DE_HEROS_DE_TEST, talents: [...FICHE_DE_HEROS_DE_TEST.talents, { id: 'magie-des-arcanes', spec: A }, { id: 'magie-des-arcanes', spec: B }], spells: [SORT_COMMUN.id], sortsParDomaine: { [B]: [SORT_COMMUN.id] } };
    const lue = parserSousCatalogue(ficheDeHerosSchema, JSON.parse(JSON.stringify(ecrite)), cat);
    if (!lue.success) throw new Error(lue.error.message);
    const heros = heroDeFiche({ ...partDeLaFiche(lue.data), id: 'f', label: 'F' }, idsDeTest, cat);
    expect([heros.spells, heros.sortsParDomaine]).toEqual([[SORT_COMMUN.id], { [B]: [SORT_COMMUN.id] }]);
  });
});

/** Un combat entre le mage `w` des Domaines A et B et `cible`, au contact. */
function combat(sorts: string[], champs: Parameters<typeof mageDeDeuxDomaines>[0] = {}, cible = combattantDeTest({ id: 'cible', label: 'Cible', camp: 'ennemis', pos: { x: 4, y: 3 }, porteurDeFiche: FICHE_DE_TEST })) {
  poser(banc, [mageDeDeuxDomaines({ pos: { x: 3, y: 3 }, spells: sorts, ...champs }), cible], 'w');
  return g().battle!.combatants.find((c) => c.id === 'cible')!;
}

const incanter = (sort: string) => castSpell(banc.getState, banc.setState, w(), g().battle!.combatants.find((c) => c.id === 'cible')!, sort, null);

describe('le réglage `domaine` de l’Incantation (HEPG 35 l.29 ; HEPG 37 l.11)', () => {
  const domaineLance = () => effectiveSpellOf(incantationEnCours(g())!, w(), g().catalogue)?.domain?.id;
  it.each([SORT_COMMUN.id, SORT_A_B.id])('%s : le premier par défaut, l’autre au choix, dit par la fenêtre', (sort) => {
    combat([sort]);
    incanter(sort);
    expect(domaineLance()).toBe(A);
    const vue = fenetreADessiner(g());
    expect(JSON.stringify(vue)).toContain('jetRegler@cascade#domaine');
    g().jetRegler('cascade', 'domaine', B, idDeLIncantation(g()));
    expect([domaineLance(), g().refus]).toEqual([B, null]);
    g().jetRegler('cascade', 'domaine', DOMAINE_NOIR.id, idDeLIncantation(g()));
    expect([domaineLance(), g().refus?.raison.motif]).toEqual([B, 'domaineNonOffert']);
  });

  it('un seul Domaine possible : rien à régler', () => {
    combat([SORT_COMMUN.id], { talents: arcanes(A) });
    incanter(SORT_COMMUN.id);
    expect([domaineLance(), fermetureDuReglage(g, 'cascade', 'domaine', idDeLIncantation(g()))]).toEqual([A, 'nonOffert']);
  });

  it('le moteur retient le premier Domaine auquel sa cible n’est pas immunisée (VDM 80 l.16)', () => {
    const lancer = (traits: { id: string }[]) => {
      const heros = mageDeDeuxDomaines({ id: 'cible', traits, pos: { x: 4, y: 3 } });
      const mage = mageDeDeuxDomaines({ camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, spells: [SORT_COMMUN.id], pos: { x: 3, y: 3 } });
      poser(banc, [mage, heros], 'w');
      banc.setState({ pendingCascade: null });
      castSpell(banc.getState, banc.setState, w(), g().battle!.combatants.find((c) => c.id === 'cible')!, SORT_COMMUN.id, null);
      return incantationEnCours(g())?.domaine;
    };
    expect([lancer([]), lancer([IMMUNISE_AU_DOMAINE_A])]).toEqual([A, B]);
  });
});

describe('le réglage `domaine` de la Focalisation (LDB 46 l.133 ; HEPG 35 l.29)', () => {
  const etape = () => g().pendingCascade!.participants[g().pendingCascade!.cursor];
  it('l’étape change de Compétence avec le Domaine, et la réserve garde le Domaine focalisé', () => {
    combat([SORT_COMMUN.id]);
    g().focaliserLeSort('w', SORT_COMMUN.id);
    const cible = etape().target;
    expect(JSON.stringify(fenetreADessiner(g())), 'la fenêtre offre le Domaine').toContain('jetRegler@cascade#domaine');
    g().jetRegler('cascade', 'domaine', B, etape().id);
    expect(etape().target).toBe(cible! - 10);
    avanceEtapeCascade(g, () => 21);
    expect(w().focus).toMatchObject({ spell: SORT_COMMUN.id, domaine: B });
    incanter(SORT_COMMUN.id);
    expect(effectiveSpellOf(incantationEnCours(g())!, w(), g().catalogue)?.domain?.id, 'le lancement suit la Focalisation').toBe(B);
  });

  it('sans la Focalisation du second Domaine, il n’est pas offert', () => {
    combat([SORT_COMMUN.id], { skills: [focalisation(A, 20)] });
    g().focaliserLeSort('w', SORT_COMMUN.id);
    expect(fermetureDuReglage(g, 'cascade', 'domaine', etape().id)).toBe('nonOffert');
  });

  it('le mage du Domaine noir focalise au Vent B un sort de son Domaine, en combat (LDB 50 l.43 ; #7503)', () => {
    combat([SORT_NOIR.id], { talents: arcanes(DOMAINE_NOIR.id), skills: [focalisation(B, 10)] });
    g().focaliserLeSort('w', SORT_NOIR.id);
    avanceEtapeCascade(g, () => 21);
    expect(w().focus).toMatchObject({ spell: SORT_NOIR.id, domaine: DOMAINE_NOIR.id, dr: 3 });
    banc.setState({ pendingCascade: null });
    combat([SORT_NOIR.id], { talents: arcanes(DOMAINE_NOIR.id), skills: [focalisation(A, 20)] });
    g().focaliserLeSort('w', SORT_NOIR.id);
    expect([g().pendingCascade, g().refus?.raison]).toEqual([null, expect.objectContaining({ motif: 'noFocusSkill', canaux: [B] })]);
  });
});

describe('un objet lié à un Domaine se vend et se commande par Domaine (VDM 72 l.19, VDM 73 l.11)', () => {
  it('une clé par Vent, jamais l’objet nu', () => {
    const cat = g().catalogue;
    const cles = clesDeLObjet(entreeDe('trappings', ROBE.id, cat)!, cat);
    expect(cles).toEqual(expect.arrayContaining([refKey(ROBE.id, A), refKey(ROBE.id, B)]));
    expect(cles).not.toContain(ROBE.id);
    const commandes = orderCatalog(cat).map((o) => o.id);
    expect([commandes.includes(refKey(BATON.id, A)), commandes.includes(BATON.id), articleACommander(BATON.id, cat)]).toEqual([true, false, undefined]);
  });
});
