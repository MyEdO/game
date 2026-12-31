/** L'épreuve hors d'un combat à la fenêtre du bas de l'ancien kit. MyEdO/game#7160, #7875 */
import type { Choix, Element, Entite, Ligne, Jet, Puce } from '../../src/hote/elements';
import type { DessinsDeLHote } from '../kit/elements';
import { type Testeur, type Corps, texteDe, estUneQuestion, type Zones, textesDe, choixDe, testeursDe, courantDe, auDe, de } from '../kit/epreuve';
import { fenetreDeCombat } from './tour';

/** Ce que le kit écrit lui-même à l'épreuve. */
const MOTS = { suite: 'Lancer la suite', chacun: 'Chacun son Test', posteApresPoste: 'poste après poste', decision: 'Décision', test: 'Test',
  suiteDetail: 'Lancer les tests restants automatiquement et avancer jusqu’à la prochaine décision.' };

/** Ce qui arrête la route sous le Test : son titre, son jour, et si la fenêtre l'a déjà nommé. */
interface ArretDuTest { titre: string; jour: string; nomme?: true }

/** Les gestes offerts à chaque autre testeur que `t`, à son nom : la fenêtre du Test les replie (`fenetreDeCombat`). */
const gestesDesAutres = (t: Testeur, ts: readonly Testeur[]): Choix[] => ts.filter((x) => x !== t).flatMap((x) => {
  const valeurs = x.gestes.flatMap((g) => (g.type === 'bouton' && g.refus === null ? [{ ...g, detail: null }] : []));
  return valeurs.length ? [{ type: 'choix', id: `gestes/${x.jet.combattant}`, ton: 'neutre', libelle: x.jet.qui, focus: false, refus: null, valeurs }] : [];
});

/** La bande des Tests de `ts` au large de la fenêtre, celui de `t` en lumière : le Test qu'ils passent, une case par
 *  testeur, les Tests entre lesquels on y choisit (`choix`), ce qu'il joue et ce qu'il décide. */
function bandeDesTests(t: Testeur, ts: readonly Testeur[], corps: Corps, phrase: string, choix: readonly Choix[]): Entite {
  const libelles = [...new Set(ts.map((x) => x.jet.libelle))], enjeux = t.jet.poste?.enjeux ?? [];
  const sous = ts.some((x) => x.jet.poste) ? MOTS.posteApresPoste : libelles.length === 1 ? libelles[0] : '';
  return { type: 'entite', id: 'bande', ton: 'neutre', nom: texteDe(corps, 'sorte') || MOTS.chacun, elements: [
    ...(sous ? [ligneDit('sous', sous)] : []),
    ...ts.map((x, k): Entite => ({ type: 'entite', id: `testeur/${k}`, ton: x === t ? 'alerte' : 'neutre', nom: x.jet.qui, elements: [x.jet, ...(x.h?.elements ?? []).filter((e) => e.type === 'bouton' && 'fiche' in e.jeu)] })),
    ...choix,
    ...(enjeux.length ? enjeuxDuTest(enjeux) : phrase ? [ligneDit('phrase', phrase)] : []),
    ...corps.filter((e) => e.id.startsWith('consequence/')),
  ] };
}

const ligneDit = (id: string, texte: string): Ligne => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null });

const enjeuxDuTest = (enjeux: NonNullable<NonNullable<Jet['poste']>['enjeux']>): Puce[] =>
  enjeux.map((e, k) => ({ type: 'puce', id: `enjeu/${k}`, ton: 'neutre', libelle: e.titre ?? '', valeur: e.effet, detail: null, jeu: null }));

/** Le Test au ruban, le premier de `noms` qui y tient ; `question` : celui d'avant lui, trop long, que la fenêtre dit sous le ruban. */
function nommerLeTest(noms: readonly string[]): { titre: string; question: string } {
  const [premier = '', ...autres] = noms.filter(Boolean);
  if (!estUneQuestion([{ texte: premier }])) return { titre: premier, question: '' };
  return { titre: autres.find((n) => !estUneQuestion([{ texte: n }])) ?? MOTS.test, question: premier };
}

/** La fenêtre du Test de `t`, place par place (`fenetreDeCombat`) : ce qu'il joue, sur l'`arret` ou au poste tenu, et
 *  ce qu'il décide ; à plusieurs (`ts`), la bande au large. */
export function fenetreDuTest(t: Testeur, ts: readonly Testeur[], z: Zones, arret: ArretDuTest | null, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], { jet } = t, enBande = ts.length > 1;
  const enjeux = jet.poste?.enjeux ?? [];
  const { titre, question } = nommerLeTest([arret?.nomme ? '' : textesDe(z['fenetre.etape']), enBande ? textesDe(z['fenetre.titre']) : '', jet.libelle]);
  const phrase = [question, arret?.nomme ? '' : ['voyage/enjeu', 'cascade/enjeu', 'phrase'].map((id) => texteDe(corps, id)).find(Boolean) ?? '', enBande ? '' : jet.chances?.dit ?? ''].filter(Boolean).join(' · ');
  const sur = arret ? [arret.titre, arret.jour].filter(Boolean).join(' · ') : '';
  const reglages = z['fenetre.reglages'] ?? [], gestes = t.gestes.filter((e) => e.type !== 'choix' && !z['fenetre.gestes']?.includes(e));
  const choix = [...choixDe(t.gestes), ...ts.flatMap((x) => choixDe(reglages).filter((c) => x.jet.combattant && c.id.endsWith(`/${x.jet.combattant}`)).map((c) => ({ ...c, libelle: `${x.jet.qui} · ${c.libelle}` })))];
  const suivants = (z['fenetre.gestes'] ?? []).filter((g) => !ts.some((x) => x !== t && x.gestes.includes(g))).map((g) => (enBande && g.type === 'bouton' && g.id === 'jetLancer@cascade*' ? { ...g, libelle: MOTS.suite, detail: MOTS.suiteDetail } : g));
  return fenetreDeCombat({
    'fenetre.titre': [ligneDit('titre', titre)],
    'fenetre.corps': enBande ? [{ ...jet, id: 'jet' }, bandeDesTests(t, ts, corps, phrase, choix)] : [
      { ...jet, id: 'jet' },
      ...(sur ? [ligneDit('sujet', sur)] : []),
      ...(phrase && !enjeux.length ? [ligneDit(jet.verdict === null ? 'phrase' : 'issue', phrase)] : []),
      ...(enjeux.length ? [{ type: 'entite' as const, id: 'enjeu', ton: 'neutre' as const, nom: '', elements: enjeuxDuTest(enjeux) }] : []),
      ...corps.filter((e) => e.id === 'sorte' || e.id.startsWith('consequence/')),
    ],
    'fenetre.reglages': enBande ? [...reglages.filter((e) => !choix.some((c) => c.id === e.id)), ...gestesDesAutres(t, ts)] : [...reglages, ...choixDe(t.gestes)],
    'fenetre.gestes': [...gestes, ...suivants],
  }, d);
}

/** L'épreuve ouverte aux zones `z` : la bande de ceux qui la passent, quand les héros portent leur Test ou qu'ils se suivent à la
 *  fenêtre (`rangee/<k>`), sinon son jet, aux places de l'hôte (`fenetreDuCombat`). Vide quand aucun dé ne se joue. */
export function epreuveDuGroupe(z: Zones, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], auxHeros = testeursDe({ 'groupe.heros': z['groupe.heros'] ?? [] });
  const testeurs = auxHeros.length ? auxHeros : corps.some((e) => e.id.startsWith('rangee/')) ? testeursDe({ 'fenetre.corps': corps, 'fenetre.gestes': z['fenetre.gestes'] ?? [] }) : [];
  const courant = courantDe(testeurs);
  if (courant && ((z['fenetre.gestes'] ?? []).length || courant.gestes.length)) return fenetreDuTest(courant, testeurs, z, null, d);
  return corps.some(auDe) ? fenetreHorsDuCombat(z, d) : '';
}

/** La fenêtre qui tient la main hors d'un combat, sur les places de l'hôte (`fenetreDuCombat`) quand un jet la porte ; sinon
 *  ses choix en cartes, et en consigne la question qu'elle pose (`fenetre.etape`, ou son titre s'il en est une, `estUneQuestion`) et ce qu'elle dit. */
export function fenetreHorsDuCombat(z: Zones, d: DessinsDeLHote): string {
  const [titre, etape, corps, reglages, gestes] = [z['fenetre.titre'] ?? [], z['fenetre.etape'] ?? [], z['fenetre.corps'] ?? [], z['fenetre.reglages'] ?? [], z['fenetre.gestes'] ?? []];
  const auJet = nommerLeTest([textesDe(titre), ...de(corps, 'jet').map((j) => j.libelle)]);
  if (corps.some(auDe)) {
    const jets = de(corps, 'jet'), dite = jets.length === 1 ? [texteDe(corps, 'cascade/enjeu'), jets[0].chances?.dit ?? ''].filter(Boolean).join(' ') : '';
    const dits = dite ? [...corps.filter((e) => e.id !== 'cascade/enjeu'), ligneDit(jets[0].verdict === null ? 'phrase' : 'issue', dite)] : corps;
    return fenetreDeCombat({
      'fenetre.titre': auJet.question ? [ligneDit('titre', auJet.titre)] : titre, 'fenetre.etape': etape,
      'fenetre.corps': auJet.question ? [ligneDit('sujet', auJet.question), ...dits] : dits, 'fenetre.reglages': reglages, 'fenetre.gestes': gestes,
    }, d);
  }
  // La fenêtre pagine elle-même ses cartes : un choix en liste s'y offre comme un autre.
  const enChoix = (e: Element): Element => (e.type === 'liste' ? { ...e, type: 'choix' } : e);
  const choix = choixDe([...reglages, ...gestes].map(enChoix)), question = estUneQuestion(titre);
  return fenetreDeCombat({
    'fenetre.titre': question ? [ligneDit('titre', MOTS.decision)] : titre,
    'fenetre.corps': [...(question ? titre : []), ...etape, ...corps].map((e, k) => (e.type === 'ligne' ? { ...e, id: `consigne/${k}` } : e)),
    // La fenêtre nomme déjà son seul choix.
    'fenetre.reglages': [...reglages.filter((e) => enChoix(e).type !== 'choix'), ...(choix.length === 1 ? [{ ...choix[0], libelle: '' }] : choix)],
    'fenetre.gestes': gestes.filter((e) => enChoix(e).type !== 'choix'),
  }, d);
}
