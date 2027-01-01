// Carte du vocabulaire mécanique. Les charges de GameOp et les formes de Condition et Flow
// viennent des nœuds exécutés par leur parse dans la grammaire.
// La résolution d'une op se lit aux tables du moteur ; les résolveurs et les usages en donnée se mesurent.
// Le lexique indexe chaque op par son nom, ses champs et son libellé.
import { readFileSync } from 'node:fs'
import { parLibelle, listerArbre } from '../guards/lib/lister.mjs'
import { estFichierVitest, estKitDeTest } from '../guards/lib/fichierVitest.mjs'
import { EXTENSIONS_DE_SCRIPT } from '../guards/lib/dialecte.mjs'
import { basename } from 'node:path'
import { loadSource, readSchemaUnionMembers, renderFields } from './lib/jsdocUnion.mjs'
import { lancerDepuisCLI } from './lib/ecriture-derives.mjs'
import { mesurerCanaux } from './lib/canauxMecaniques.mjs'
import { estObjet } from '../../src/lib/objet.mjs'
import { CHAMPS_A_CHOIX, CHAMPS_RESERVES } from '../../src/data/schemas/grammaire/mecanique/declarationsRecursives.ts'
import { OP_DEFS } from '../../src/data/schemas/grammaire/mecanique/opsRecursives.ts'
import { CONDITIONS_RESERVEES, REGIMES_DU_MONDE } from '../../src/data/schemas/grammaire/mecanique/regimes.ts'
import { conditionSchema } from '../../src/data/schemas/grammaire/mecanique/conditions.ts'
import { effetsDeSortSchema } from '../../src/data/schemas/grammaire/sort.ts'
import { effetDeclencheDeManoeuvreSchema } from '../../src/data/schemas/grammaire/mecanique/usages.ts'
import {
  estNomDAttaqueGratuite,
  estNomDAttaquesSubies,
  estNomDeMarqueurDeCombat,
  estNomDeZone,
  estNomDOpDesHerosVises,
  estNomDOpDifferee,
  estNomDOpDuGroupe,
  estNomDOpDuNavire,
} from '../../src/engine/famillesDOps.ts';
import { JOUEURS, OPS_DU_NOYAU, OPS_SEULEMENT_LUES } from '../../src/engine/ops.ts'
import { defDe, enfantsDe, ouverts, valeursAdmises } from '../../src/data/schemas/grammaire/descente.ts'
import { DECLENCHEURS_D_ATTAQUE_GRATUITE } from '../../src/engine/flowCore.ts'
import { nomDeNoeud } from '../../src/data/schemas/grammaire/meta.ts'

/** Le corps rendu et les messages du lanceur, sans rien écrire. */
function rendu() {
  const OPS_SRC = 'src/engine/ops'
  const MECA_SRC = 'src/data/schemas/grammaire/mecanique/'
  const DECLENCHEURS_SRC = `${MECA_SRC}declencheurs.ts`
  const OUT = 'docs/vocabulaire-mecanique.md'
  const TOOL = 'build-vocabulaire'

  // Périmètre MESURÉ des colonnes « Résolveurs » et « Usage en donnée » (déclaré dans le .md).
  const RESOLVER_ROOTS = ['src/engine', 'src/noyau']
  const DATA_ROOT = 'src/data'

  // ---------------------------------------------------------------------------
  // Lexique de concepts (français), appliqué aux noms, champs et libellés des opérations.
  // ---------------------------------------------------------------------------
  const CONCEPTS = [
    ['Bêtes possédées : incidents, séquelles de monte, naissance, lien', /^(?:porteeDuLien|incidentDeBete|sequelleDeMonte|lierLaBete|naitreLeFamilier|desapprendreLeTrait)\b/i],
    ['Véhicule attelé : son avance, son allure, son cap', /^(?:avancerLaCoque|conduire|subirUnProbleme)\b/i],
    ['Combat monté : tomber de selle, s\'y tenir, quitter la rencontre, ralentir la Charge, jouer un effet sur le cavalier ou la monture, prendre une selle, garder le pied dans l\'étrier', /^(?:desarconner|tenirEnSelle|quitterLaRencontre|prendreLaSelle|prendreLePiedDansLEtrier|ralentirLaCharge|aLAutreEnSelle)\b/i],
    ['Ambitions : en recevoir une, l\'accomplir', /\bAmbition\b/i],
    ['Armure, Points d\'Armure, protection', /\bPA\b|armure|bouclier|d[ôo]me|prot[ée]ction|prot[ée]g/i],
    ['Armes : enchanter, altérer, invoquer, désarmer', /\barmes?\b|d'arme|lame|d[ée]sarm|\bl[âa]che l'objet|atout\/d[ée]faut|passif d'arme/i],
    ['Attaquer : touche, attaque gratuite, mot-clé d\'attaque', /^(?:sansDefense|localisationAbsente|coupsDetournes)\b|attaqu|\btouche\b|frapp|riposte|\bcharge\b|assaut|mot-cl[ée]/i],
    ['Avantage', /avantage/i],
    ['Blessures, dégâts, Coups Critiques', /blessur|d[ée]g[âa]ts?\b|critiques?\b|h[ée]morrag|\bamput(?:er|ations?)\b|\bPB\b|^(?:fracturer|poserLaSequelle|sequelleRefusee|premierCoupAmorti)\b/i],
    ['Caractéristiques et attributs (max de Blessures, Chance…)', /caract[ée]ristique|attribut secondaire|bonus de force|^initiativeContre\b/i],
    ['Compagnies : position sur la carte et faction', /compagnie/i],
    ['Rumeurs : en entendre une', /^rumeur\b/i],
    ['Alliés : en perdre un', /^alliePerdu\b/i],
    ['Compétences, Talents, Carrières : octroyer, modifier', /^px\b|comp[ée]tence|talent|carri[èe]re/i],
    ['Composition : séquence d\'ops, palier, tableau, récurrence', /tableau|\btable\b|paliers?\b|jet [àa] paliers|r[ée]current|tirage sur|^parChance\b/i],
    ['Contacts d\'un héros', /^(?:etablirUnContact|contactEvolue|contact)\b/i],
    ['Corruption, Chaos, mutation, Péché', /corruption|corruptrice|chaos|\bmutations?\b|p[ée]ch[ée]|damnation|d[ée]moniaque|^(?:penitenceAchevee|difficulteEnversLesFideles|gardeDesCommandements)\b/i],
    ['Durée, horloge, effet différé, expiration', /^(?:tempsSuspendu|facteurDeTemps)\b|dur[ée]e|temporis|diff[ée]r[ée]e?s?\b|[ée]ch[ée]ance|horloge|expiration|multi-rounds|^(?:leverL)?effetDurable\b|^(?:fermerLeR|r)achat\b/i],
    ['Empoignade, entrave, immobilisation', /empoign|emp[êe]tr|entrav|immobilis|grapple|escapeStrength|entangle|^tailleEnForceOpposee\b/i],
    ['États (LDB 16) : poser, retirer, ignorer une pénalité d\'État', /[ÉéEe]tats?\b|condition|^(?:sentinelle|sansDefense)\b/i],
    ['Factions : tenue d\'un lieu, présence, attitude', /faction|\btenant\b|attitude/i],
    ['Fret, ravitaillement et état d\'un lieu : structures, ruine, blocus, jungle', /\bfret\b|ravitaillement|vivres|structures?\b|ruine|blocus|jungle|d[ée]fricher/i],
    ['Faim, provisions, alcool, ivresse', /\bfaim\b|\bnourrir\b|manger|\bboire\b|provision|fourrage|\brations?\b|alcool|ivresse|boisson/i],
    ['Hommes d\'un lieu : garde, postes, arrivée, refus de servir', /^(?:refusDeServir|peuplerLeLieu)\b/i],
    ['Intermède : activités, événements et marchés', /^(?:disponibiliteAuTroc|ecouler|renseignerSurLaCible|disponibilite|dette|identiteDEmprunt|rabaisDIntermede|modificateurDuMarche|coursMajore|revenusInterdits|depotsDIntermede|activitesDIntermede|plafondDActivites|reparerUnObjet|planquePillee|argentParEchelon|coutDActivite|activiteOfferte|depotsRestreints|activitesDuGroupe|failliteBancaire|faveurAcquise|faveurAcquittee|inversionDuJet|devoirsDuPouvoirLeves|financerUneExpedition|retarderLOuvrage|recommencerLOuvrage|avancerLOuvrage|commanderUnOuvrage|expertTrouve|expertConnu|abandonnerLAmbition|interetMajore|entrepriseSaisie|faveurAuCreancier|revenusObliges|financementInterdit|niveauProvisoire|interetOffert|interetMultiplie|niveauPerdu|detteReduite|entrepriseRachetee|bienDeLEntreprise|graceDuCulte|competenceAuChoix|creancierChange|evenementDeLaSorte|sourceInventee|modDeGain|suiteDEvenement|suiteLevee|faveurRabaissee|marquer|demarquer|mettreAuTravail|rivalite|adherer|quotaAcquitte)\b/i],
    ['Justice : délit, casier, mandat, piste, confiscation, geôle', /^(?:delit|delitSolde|horsLaLoi|confisquer|emprisonner|liberer|renforcerLeGuet|mandat|pister|lotsIllicites)\b/i],
    ['Jauges nommées : variation, facteur, palier', /\bjauge\b/i],
    ['Lieu fragile : Intégrité, éboulement, effondrement', /^perilDuLieu\b/i],
    ['Lumière, vision, bruit, invisibilité, brouillard de guerre', /^(?:inapercu|percer|revele|reveler|regardDepuis|bruit|feuDuDecor|porteeDeVoix)\b|lumi[èe]re|\bvision\b|brouillard|^(?:visionLointaine|invisibleJusquAuTir|demasquerLeFaux)\b/i],
    ['Magie, incantation, prière, miracle, contrecoup', /incantation|magi|\bsorts?\b|pri[èe]re|focalisation|imparfaite|mirac|b[ée]n[ée]diction|aethyr|sorci[èe]re|^(?:tirageDeDivinite|sansVoix|consacrerLeCorps|phenomene)\b/i],
    ['Maladies : exposer, contracter, guérir, symptômes', /maladies?\b|sympt[ôo]me|infect|^maladieDeBete\b/i],
    ['Mort, retrait du jeu, bannissement', /\bmort\b|mourr|banni|retrait du jeu|[àa] la mort|^consacrerLeCorps\b/i],
    ['Monnaie, bourse, argent', /monnaie|bourse|sous? de cuivre|pistole|couronne d'or|^refuserLePret\b/i],
    ['Mouvement, allonge, terrain', /mouvement|\bterrain\b|\bfuite\b|\bforbidFlee\b|^(?:esquiveInterdite|traverserLesObstacles|agrandirLeDecor|poursuiteDeRoute)\b/i],
    ['Narration de campagne', /narrati/i],
    ['Navire, aéronef, coque, équipage, poste d\'artillerie', /navire|altitude|\bbateau\b|coque|remonterEnSurface|[ée]quipage|pi[èe]ce d'artillerie|\bcommandant\b|\bposte\b|\bmer\b|\bcargaison\b|\btransport\b|\bport\b|\bescale\b|\bmanann\b/i],
    ['Objets, possessions, inventaire', /\bobjets?\b|\bouvrage\b|possession|inventaire|cr[ée]e un objet|^(?:revelerLeDefaut|serrureDuGraveur|decalageDeSite|trouvaillesAuMaximum)\b/i],
    ['Position, zone, flanc, poussée, téléportation, rebond', /\bzone\b|\bsurnombre\b|pouss[ée]e|t[ée]l[ée]portation|attaques en cha[îi]ne|positionnel|sur la grille|^(?:soulever|deplacerLaZone|altitude)\b/i],
    ['Psychologie : Peur, Terreur, Frénésie, Animosité, Obsession', /psycholog|fr[ée]n[ée]s|\bpeur\b|terreur|animosit|pr[ée]jug|obsession|psy\b|\bcommand[ée] par\b/i],
    ['Ressources : Chance, Destin, Résilience, Détermination', /(?:points?|regain) de chance|chance d[ée]pens[ée]e|\bdestin\b|r[ée]silience|d[ée]termination|relancer le prochain|^(?:chanceInterdite|reserveFermee|reserveDeChance)\b/i],
    ['Sens et organes : vue, ouïe, cécité, surdité', /organe|\bvue\b|ou[ïi]e|c[ée]cit|surdit|sensoriel|^sonEtouffe\b/i],
    ['Soin, guérison, régénération, aide médicale', /\bsoins?\b|soign|gu[ée]ri|convalescence|blessures rendues|aide m[ée]dicale/i],
    ['Statut social, Réputation, Standing', /standing|r[ée]putation|statut/i],
    ['Suffocation, respiration, exposition météo', /suffocation|suffoqu|respirer|m[ée]t[ée]o|exposition m[ée]t[ée]o|intemp[ée]ries|^echecDExposition\b/i],
    ['Tests : modificateur, DR, relance, inversion, gate', /modificateur de test|modificateur au test|\bDR\b|relanc|inversion|\bgate\b|tests? (?:du|de la|d'|li[ée]s|par)|tous les tests|^(?:reussiteDOffice|assistance|maladresseIgnoree|incomingTestMod|testInterdit|imposeLeDe|issueDuTest|deuxJets|testEtenduDeChacun)\b/i],
    ['Traits de créature : octroyer, retirer', /\btraits?\b/i],
    ['Voyage par Étapes : nombre d’Étapes, Activités de voyage, embuscade de la route, monture en fuite, retard du trajet, événement dû, porte et Test étendu en chemin, bête cédée, gain de la victoire', /^(?:evenementDu|enfoncerEnRoute|testEtenduEnRoute|cederUneBete|aLaVictoireEnRoute)\b|[ée]tapes du trajet|activit[ée] de voyage|embuscade de la route|monture (?:en fuite|retrouv[ée]e|perdue)|exposition \(voyage\)|retard du trajet/i],
    ['Transformation, métamorphose, forme alternative, couleur prise', /^teinter\b|m[ée]tamorphose|transformation|forme bestiale|forme alternative/i],
    ['Tour de jeu : gagner ou perdre son Action, son Mouvement', /^(?:actionSupplementaire|restriction|tourImpose|testDAgir|gesteOffert|fermerLeGesteOffert|retirerDuJeu)\b|perd(?:re| sa prochaine) (?:action|mouvement)|test par action|gate d'action|perte de tour/i],
    ['Enfants : consentir, concevoir', /^concevoir\b/i],
    ['Invocation, créatures, bestiaire, reconstitution', /invocation|invoque|cr[ée]atures?\b|bestiaire|reconstitution|ré-invocation|^(?:detourneDeLAuteur|allegeance|donnerUnOrdre)\b/i],
  ]

  // ---------------------------------------------------------------------------
  // Mesure — modules qui NOMMENT l'op (là où une op que le moteur ne joue pas est réellement résolue).
  // ---------------------------------------------------------------------------
  /** Fichiers de PRODUCTION de `dir` portant une des extensions, en ORDRE TOTAL (hors `node_modules`). */
  function fichiersSources(dir, exts) {
    return listerArbre(dir, {
      descendre: (rel) => !rel.split('/').includes('node_modules'),
      filtre: (rel) => exts.some((x) => rel.endsWith(x)) && !estFichierVitest(rel) && !estKitDeTest(rel),
    }).map((rel) => `${dir}/${rel}`)
  }

  function measureResolvers(opNames) {
    const byOp = new Map(opNames.map((n) => [n, new Set()]))
    const files = RESOLVER_ROOTS.flatMap((r) => fichiersSources(r, EXTENSIONS_DE_SCRIPT)).filter((f) => f !== `${OPS_SRC}.ts` && !f.startsWith(`${OPS_SRC}/`))
    for (const f of files) {
      const text = readFileSync(f, 'utf8')
      // Restreint aux modules du vocabulaire (ils nomment le type d'une op ou discriminent sur `.op`) : évite
      // qu'un `case 'push'` d'un mode de ciblage soit compté comme résolveur de l'op `push`.
      if (!/GameOp|OpChargee|OpPassive|\.op\s*[!=]==/.test(text)) continue
      for (const name of opNames) {
        // Formes RÉELLES d'une référence à une op dans le code : discrimination (`.op === 'x'`,
        // `.op !== 'x'`), construction (`op: 'x'`), aiguillage (`case 'x'`), argument d'un collecteur
        // (`pmods(c, 'x')`) et liste d'ids d'ops (`[… , 'x', …]`).
        const rx = new RegExp(`\\.op\\s*[!=]==\\s*'${name}'|\\bop:\\s*'${name}'|\\bcase\\s+'${name}'|[(,]\\s*'${name}'\\s*[,)\\]]`)
        if (rx.test(text)) byOp.get(name).add(f)
      }
    }
    return byOp
  }

  // ---------------------------------------------------------------------------
  // Mesure — usages en DONNÉE (src/data).
  // ---------------------------------------------------------------------------
  function measureDataUsage(opNames) {
    const known = new Set(opNames)
    const byOp = new Map(opNames.map((n) => [n, []]))
    const push = (op, file, id) => { if (known.has(op)) byOp.get(op).push({ file: basename(file), id }) }

    // `id` REMONTÉ = celui de l'entrée porteuse la plus proche. La clé ne fait office d'id qu'à la
    // RACINE d'une base indexée (`{ "<id>": { … } }`) — sinon un champ interne nommé `effect`/`passive`
    // se ferait passer pour l'entrée (l'id affiché mentirait).
    const walkJson = (node, nearestId, file, depth) => {
      if (Array.isArray(node)) { for (const v of node) walkJson(v, nearestId, file, depth + 1); return }
      if (!node || typeof node !== 'object') return
      const id = typeof node.id === 'string' ? node.id : nearestId
      if (typeof node.op === 'string') push(node.op, file, id)
      for (const k of Object.keys(node)) {
        const v = node[k]
        const rootKeyed = depth === 0 && id == null && estObjet(v)
        walkJson(v, rootKeyed ? k : id, file, depth + 1)
      }
    }

    for (const f of fichiersSources(DATA_ROOT, ['.json'])) {
      let parsed
      try { parsed = JSON.parse(readFileSync(f, 'utf8')) } catch { continue }
      walkJson(parsed, null, f, 0)
    }
    // Données MANUSCRITES déclarées dans le code (criticals, defs/…) : pas d'`id` remontable
    // sans typage — le fichier suffit à prouver l'usage.
    for (const f of fichiersSources(DATA_ROOT, EXTENSIONS_DE_SCRIPT).filter((f) => !f.startsWith(MECA_SRC))) {
      const text = readFileSync(f, 'utf8')
      for (const m of text.matchAll(/\bop:\s*'([A-Za-z][\w]*)'/g)) push(m[1], f, null)
    }
    return byOp
  }

  // ---------------------------------------------------------------------------
  // Extraction des unions
  // ---------------------------------------------------------------------------
  function lireFormes(noeud, discriminant, nom) {
    const formes = ouverts([noeud])
    const objets = formes.filter((n) => defDe(n)?.type === 'object')
    if (!objets.length || objets.some((n) => !valeursAdmises(n)[discriminant]?.has(nom))) {
      throw new Error(`${TOOL} — aucune forme objet lisible pour ${discriminant}=${nom} dans ${MECA_SRC}`)
    }
    const sousDiscriminant = formes.map((n) => defDe(n)?.discriminator).find((d) => d !== undefined)
    return objets.map((n) => enfantsDe(n)
      .filter((e) => e.cle !== undefined && e.cle !== discriminant)
      .map(({ cle, noeud }) => {
        const nomDuChamp = noeud.safeParse(undefined).success ? `${cle}?` : cle
        const sousValeurs = cle === sousDiscriminant ? valeursAdmises(n)[cle] : undefined
        return sousValeurs?.size ? `${nomDuChamp}: ${[...sousValeurs].join(' / ')}` : nomDuChamp
      }))
  }

  function lireBranches(schema, discriminant) {
    const union = ouverts([schema]).find((n) => defDe(n)?.discriminator === discriminant)
    if (!union) throw new Error(`${TOOL} — union discriminée par ${discriminant} introuvable dans ${MECA_SRC}`)
    return enfantsDe(union).filter((e) => e.segment.startsWith('|')).map(({ noeud }) => {
      const noms = [...(valeursAdmises(noeud)[discriminant] ?? [])]
      if (noms.length !== 1 || typeof noms[0] !== 'string') {
        throw new Error(`${TOOL} — branche sans nom unique pour ${discriminant} dans ${MECA_SRC}`)
      }
      const [name] = noms
      return { name, fieldGroups: lireFormes(noeud, discriminant, name), role: nomDeNoeud(noeud)?.label }
    })
  }

  const opRows = Object.entries(OP_DEFS).map(([name, noeud]) => ({
    name,
    fieldGroups: lireFormes(noeud, 'op', name),
    role: nomDeNoeud(noeud)?.label,
  }))
  if (!opRows.length) throw new Error(`${TOOL} — charges de GameOp introuvables dans ${MECA_SRC}`)
  const opRawCount = opRows.reduce((compte, r) => compte + r.fieldGroups.length, 0)
  const conditions = lireBranches(conditionSchema, 'kind')
  // Les effets d'un sort et ceux d'une manœuvre : à eux deux, les familles qui admettent chaque forme.
  const flowDeManoeuvre = enfantsDe(effetDeclencheDeManoeuvreSchema).find((e) => e.cle === 'flow')?.noeud
  const flows = [...new Map([flowDeManoeuvre, effetsDeSortSchema].flatMap((s) => lireBranches(s, 'kind')).map((b) => [b.name, b])).values()]
  const declencheurs = loadSource(DECLENCHEURS_SRC)

  const RESOLUTION = new Map([...Object.keys(JOUEURS).map((op) => [op, 'jouée']), ...OPS_DU_NOYAU.map((op) => [op, 'au noyau']), ...OPS_SEULEMENT_LUES.map((op) => [op, 'lue'])])
  const OP_NAMES = opRows.map((r) => r.name)
  const RESOLVERS = measureResolvers(OP_NAMES)
  const DATA_USAGE = measureDataUsage(OP_NAMES)

  // --- les TROIS canaux de mécanique en donnée (déclarations de champs, AST) ---
  // Périmètre : les racines qui déclarent les entités mécaniques. Pré-filtre textuel pour ne parser
  // que les fichiers qui peuvent porter un canal (l'AST sur toute la racine coûterait sans rien rendre).
  // ANGLE MORT : ce pré-filtre BORNE la mesure — une déclaration de canal écrite hors de ces motifs
  // (champ renommé, canal déclaré par un type intermédiaire) n'est JAMAIS parsée, et le garde ci-dessous
  // ne mord que sur le zéro absolu, jamais sur une entité manquante.
  const CANAUX_ROOTS = [DATA_ROOT, ...RESOLVER_ROOTS]
  const CANAUX = mesurerCanaux(
    CANAUX_ROOTS.flatMap((r) => fichiersSources(r, EXTENSIONS_DE_SCRIPT)).filter((f) => /^\s*(passive|effects|capabilities|combat)\??:|(interface|type)\s+\w*(Capabilities|CombatFeature)\b|const\s+\w*(Capabilities|combatFeature)Schema\b/m.test(readFileSync(f, 'utf8'))),
  )
  if (!CANAUX.entites.length || !CANAUX.typesDrapeaux.length) {
    console.error(`${TOOL} — aucun canal mesuré sous ${CANAUX_ROOTS.join(', ')} (les champs \`passive\`/\`effects\`/\`capabilities\` ont changé de forme).`)
    process.exit(1)
  }
  for (const t of CANAUX.typesDrapeaux) {
    if (!t.fichier || !t.champs.length) {
      console.error(`${TOOL} — type de drapeaux « ${t.nom} » référencé mais introuvable (hors périmètre ${CANAUX_ROOTS.join(', ')}) : la carte mentirait par omission.`)
      process.exit(1)
    }
  }

  // --- index inversé concept → ops, et garde d'exhaustivité ---
  const conceptOf = new Map(OP_NAMES.map((n) => [n, []]))
  const opsOfConcept = new Map(CONCEPTS.map(([label]) => [label, []]))
  for (const r of opRows) {
    const hay = `${r.name} ${r.fieldGroups.flat().join(' ')} ${r.role ?? ''}`
    for (const [label, rx] of CONCEPTS) {
      if (rx.test(hay)) { conceptOf.get(r.name).push(label); opsOfConcept.get(label).push(r.name) }
    }
  }

  const errors = []
  for (const r of opRows) {
    if (!r.role) errors.push(`op \`${r.name}\` : aucun libellé de charge dans ${MECA_SRC}`)
    if (!conceptOf.get(r.name).length) errors.push(`op \`${r.name}\` : ne tombe dans AUCUN concept du lexique de ${TOOL} — ajouter/élargir un motif CONCEPTS`)
  }
  for (const [label, list] of opsOfConcept) {
    if (!list.length) errors.push(`concept « ${label} » : 0 op — motif mort, à retirer ou corriger`)
  }
  if (errors.length) {
    console.error(`${TOOL} — ${errors.length} manque(s) d'exhaustivité :`)
    for (const e of errors) console.error(`  ${e}`)
    process.exit(1)
  }

  // ---------------------------------------------------------------------------
  // Rendu
  // ---------------------------------------------------------------------------
  const esc = (s) => (s ?? '—').split('|').join('\\|')
  const rel = (f) => f.replace(/^src\//, '')

  function usageCell(name) {
    const hits = DATA_USAGE.get(name)
    if (!hits.length) return '**0**'
    const shown = hits.slice(0, 2).map((h) => (h.id ? `${h.file}:${h.id}` : h.file))
    return `${hits.length} — ${shown.map((s) => `\`${s}\``).join(', ')}${hits.length > 2 ? ' …' : ''}`
  }
  function resolverCell(name) {
    const list = [...RESOLVERS.get(name)].sort()
    if (!list.length) return '—'
    return list.slice(0, 3).map((f) => `\`${rel(f)}\``).join(', ') + (list.length > 3 ? ` +${list.length - 3}` : '')
  }

  let out = `# Vocabulaire mécanique du moteur — GÉNÉRÉ\n\n`
  out += `> ⚠️ Fichier GÉNÉRÉ par \`node --import tsx scripts/docs/build-vocabulaire.mjs\` (\`npm run docs:vocabulaire\`) — NE PAS ÉDITER À LA MAIN.\n`
  out += `> Les schémas d’écriture de \`GameOp\`, \`Condition\`, \`Flow\`, \`EffectTrigger\` et \`EffectTargeting\` sont déclarés dans \`${MECA_SRC}\`.\n`
  out += `> Ils sont partagés par les sorts, traits, talents, états, maladies, qualités d’arme, consommables et flux de combat.\n`
  out += `> Le vocabulaire de SCÈNE (\`Effect\`) vit dans \`docs/campagne-effects.md\`.\n\n`

  out += `## Comment lire cette carte\n\n`
  out += `**Colonne « Résolution »** — qui résout l'op, lu aux tables de \`src/engine/ops.ts\` :\n\n`
  out += `- **jouée** — \`applyOps\` (moteur pur) mute le \`Combatant\` et rend ses lignes de journal ; un passif se pose ainsi en effet actif.\n`
  out += `- **au noyau** — l'op touche au monde (grille, initiative, horloge, navire, bourse) : la couche \`src/noyau\` la joue.\n`
  out += `- **lue** — un passif que sa source porte, LU au point de calcul par son collecteur.\n\n`
  out += `Aucune n'est « inutilisable » : la colonne « Résolveurs » dit où une op se joue ou se lit.\n\n`
  out += `**Colonne « Résolveurs »** — modules de \`src/engine\`/\`src/noyau\` (hors tests, hors \`engine/ops\`) qui nomment l'op.\n`
  out += `**Colonne « Donnée »** — occurrences dans \`src/data\` : \`fichier:id-de-l-entrée\`. Un **0** signale une op qu'AUCUNE donnée\n`
  out += `n'emploie — candidate au code mort, à instruire (elle peut être employée par du code, cf. « Résolveurs »).\n\n`
  out += `**Périmètre mesuré / angles morts** — la table des TROIS CANAUX est dérivée des déclarations de champs ;\n`
  out += `« Résolveurs » et « Donnée » sont des mesures TEXTUELLES bornées :\n`
  out += `hors périmètre, donc invisibles ici, les ops construites dynamiquement dans \`src/engine\`/\`src/noyau\` (\`engine/miscast\`,\n`
  out += `\`engine/polymorph\`… fabriquent des \`GameOp\` en code), les JSON de campagne hors \`src/data\` et les tests.\n`
  out += `Un **0** en « Donnée » n'est donc pas une preuve de mort : c'est une PISTE.\n\n`

  out += `## Les trois canaux de mécanique en donnée\n\n`
  out += `\`GameOp\` est la langue de l'axe EFFET/MODIFICATEUR — une op s'APPLIQUE à une cible (\`applyOps(target, ops)\`).\n`
  out += `Ce n'est pas le seul canal par lequel une entité porte sa mécanique en donnée ; la table ci-dessous est\n`
  out += `DÉRIVÉE des DÉCLARATIONS de champs (AST) des sources de \`${CANAUX_ROOTS.join('`, `')}\`, jamais des commentaires :\n\n`
  out += `- **\`passive: OpPassive[]\`** — modificateurs de VALEUR, lus par le collecteur \`passiveMods\` ;\n`
  out += `- **\`effects: TriggeredEffect[]\`** — effets DÉCLENCHÉS sur un \`EffectTrigger\`, dispatchés par \`fireTriggers\` ;\n`
  out += `- **\`capabilities\` / \`combat\`** — DRAPEAUX sans cible, lus par des dispatchers génériques qui ne nomment\n`
  out += `  aucune entité. Un drapeau n'est pas une op inachevée : n'ayant AUCUNE cible, il n'est pas un effet\n`
  out += `  appliqué mais une propriété que la règle consulte — le porter en \`GameOp\` fabriquerait une op que seul\n`
  out += `  son dispatcher lirait.\n\n`
  out += `Un champ ne compte pour un canal que si son TYPE le porte : \`SpellData.effects: Flow\` (flux authored) et\n`
  out += `\`WeaponGroupData.combat: 'melee' \\| 'distance'\` (étiquette) n'y figurent pas.\n\n`
  out += `| Entité | Déclarée | \`passive\` | \`effects\` | Drapeaux |\n|---|---|---|---|---|\n`
  for (const e of CANAUX.entites) {
    // `import('…').X[]` → `X[]` : le chemin d'import est du bruit de rendu, le TYPE reste mesuré.
    const c = (id) => (e.canaux[id] ? `\`${e.canaux[id].champ}: ${esc(e.canaux[id].type.replace(/import\('[^']+'\)\./g, ''))}\`` : '—')
    const herite = e.heritage.length ? ` (étend ${e.heritage.map((h) => `\`${h}\``).join(', ')})` : ''
    out += `| \`${e.entite}\`${herite} | \`${e.fichier}:${e.ligne}\` | ${c('passive')} | ${c('effects')} | ${c('drapeaux')} |\n`
  }
  out += `\n_${CANAUX.entites.length} entités déclarant au moins un canal. Une entité qui étend une autre HÉRITE de ses canaux — la\ntable ne montre que les champs DÉCLARÉS._\n\n`

  out += `### Le vocabulaire des drapeaux (${CANAUX.typesDrapeaux.length} types)\n\n`
  out += `| Type | Site | Drapeaux déclarés |\n|---|---|---|\n`
  for (const t of CANAUX.typesDrapeaux) {
    out += `| \`${t.nom}\` | \`${t.fichier}:${t.ligne}\` | ${t.champs.length} — ${t.champs.map((n) => `\`${n}\``).join(', ')} |\n`
  }
  out += `\n`

  out += `## GameOp — index par concept (français)\n\n`
  out += `Les noms d'ops sont en anglais, le projet et ses sources sont en français : cette table est l'entrée par le SENS.\n`
  out += `Elle est DÉRIVÉE (motifs du lexique appliqués au nom, aux champs et au libellé de chaque op) — une op qui ne tombe dans aucun\n`
  out += `concept fait ÉCHOUER la génération, donc la CI. Une op apparaît sous plusieurs concepts.\n\n`
  out += `| Concept | Ops |\n|---|---|\n`
  for (const [label, list] of [...opsOfConcept].sort((a, b) => parLibelle(a[0], b[0]))) {
    out += `| ${esc(label)} | ${list.map((n) => `\`${n}\``).join(', ')} |\n`
  }

  out += `\n## GameOp — les ${opRows.length} opérations\n\n`
  out += `Les formes ci-dessous sont celles des charges du schéma général. Les porteurs déclarent les champs réservés ou à choix qu’ils admettent.\n\n`
  out += `- Champs réservés : ${CHAMPS_RESERVES.map((n) => `\`${n}\``).join(', ')}.\n`
  out += `- Champs à choix : ${CHAMPS_A_CHOIX.map((n) => `\`${n}\``).join(', ')}.\n`
  out += `- Ops des héros visés, refusées par toute famille hors du régime \`opsDesHerosVises\` (\`REGIMES_DES_HEROS_VISES\`, seul admis par une liste jouée une fois par héros : conséquence de rangée de table, \`delayed\`, \`tirageDeDivinite.ops\`) : ${Object.keys(OP_DEFS).filter(estNomDOpDesHerosVises).map((n) => `\`${n}\``).join(', ')}.\n`
  out += `- Ops du groupe, refusées par toute famille hors du régime \`opsDuGroupe\` (\`REGIMES_DU_MONDE\` : ${Object.keys(REGIMES_DU_MONDE).map((n) => `\`${n}\``).join(', ')}) : ${Object.keys(OP_DEFS).filter(estNomDOpDuGroupe).map((n) => `\`${n}\``).join(', ')}.\n`
  out += `- Ops de navire, refusées par toute famille hors du régime \`opsDuNavire\`, admises dans une feuille de scène à \`on: navire\` (\`REGIMES_DE_SCENE\`) : ${Object.keys(OP_DEFS).filter(estNomDOpDuNavire).map((n) => `\`${n}\``).join(', ')}.\n`
  out += `- Attaques subies, refusées par toute famille hors du régime \`attaquesSubies\` (\`REGIMES_DE_SCENE\`), seules dans une feuille de scène à cible unique : ${Object.keys(OP_DEFS).filter(estNomDAttaquesSubies).map((n) => `\`${n}\``).join(', ')}.\n`
  out += `- Ops différées, refusées par toute famille hors du régime \`opsDifferees\` (feuille de scène, sort, consommable), programmées au premier niveau de leur feuille : ${Object.keys(OP_DEFS).filter(estNomDOpDifferee).map((n) => `\`${n}\``).join(', ')}.\n`
  out += `- Zones, refusées par toute famille hors du régime \`zones\` (sort, effet déclenché d'une source énumérée, \`REGIMES_DES_EFFETS_DECLENCHES\`) : ${Object.keys(OP_DEFS).filter(estNomDeZone).map((n) => `\`${n}\``).join(', ')}.\n`
  out += `- Attaques gratuites, refusées par toute famille hors du régime \`attaquesGratuites\` (effet déclenché à ${DECLENCHEURS_D_ATTAQUE_GRATUITE.map((d) => `\`${d}\``).join(', ')}, passif de Psychologie) : ${Object.keys(OP_DEFS).filter(estNomDAttaqueGratuite).map((n) => `\`${n}\``).join(', ')}.\n`
  out += `- Ops internes au combat, admises par aucune famille d'auteur (\`marqueursDeCombat\`) : ${Object.keys(OP_DEFS).filter(estNomDeMarqueurDeCombat).map((n) => `\`${n}\``).join(', ')}.\n\n`
  out += `| Op | Champs | Résolution | Résolveurs | Donnée | Libellé |\n|---|---|---|---|---|---|\n`
  for (const r of [...opRows].sort((a, b) => parLibelle(a.name, b.name))) {
    const resolution = RESOLUTION.get(r.name)
    out += `| \`${r.name}\` | ${renderFields(r.fieldGroups)} | ${resolution === 'jouée' ? 'jouée' : `**${resolution}**`} | ${resolverCell(r.name)} | ${usageCell(r.name)} | ${esc(r.role)} |\n`
  }
  const tally = { 'jouée': 0, 'au noyau': 0, 'lue': 0 }
  for (const r of opRows) tally[RESOLUTION.get(r.name)]++
  const zero = opRows.filter((r) => !DATA_USAGE.get(r.name).length).map((r) => r.name).sort()
  out += `\n_${opRows.length} ops (${opRawCount} formes de charge) — ${tally['jouée']} jouées par \`applyOps\`, ${tally['au noyau']} au noyau, ${tally['lue']} lues (cf. « Résolveurs »)._\n`

  out += `\n### Ops à ZÉRO usage en donnée (${zero.length})\n\n`
  out += zero.length
    ? zero.map((n) => `- \`${n}\`\n`).join('')
    : '- (aucune)\n'
  out += `\nÀ instruire : soit du vocabulaire posé d'avance (l'op attend sa donnée), soit du code mort. Croiser avec la\ncolonne « Résolveurs » avant de conclure.\n`

  function table(title, rows, preamble, header, intro, source) {
    const withFields = rows.some((r) => r.fieldGroups.some((g) => g.length))
    let s = `\n## ${title}\n\n`
    if (preamble) s += `${preamble}\n\n`
    if (intro) s += `${intro}\n\n`
    s += withFields ? `| ${header} | Champs | Rôle |\n|---|---|---|\n` : `| ${header} | Rôle |\n|---|---|\n`
    for (const r of rows) {
      s += withFields
        ? `| \`${r.name}\` | ${renderFields(r.fieldGroups)} | ${esc(r.role)} |\n`
        : `| \`${r.name}\` | ${esc(r.role)} |\n`
    }
    s += `\n_${rows.length} entrées — dérivées de \`${source}\`._\n`
    return s
  }
  function sectionDeSchema(title, schema, header, intro) {
    const { rows, doc } = readSchemaUnionMembers(declencheurs.sf, declencheurs.text, schema, TOOL)
    return table(title, rows, doc, header, intro, DECLENCHEURS_SRC)
  }

  out += table(
    'Condition — les prédicats des flux', conditions, null, '`kind`',
    `\`evalCondition\` évalue les prédicats du nœud \`si\`, des verrous d’État et des tests. \`all\`, \`any\` et \`not\` les composent. `
      + `Conditions réservées à leur porteur : ${CONDITIONS_RESERVEES.map((n) => `\`${n}\``).join(', ')}.`,
    MECA_SRC,
  )
  out += table('Flow — les nœuds de flux à éditer', flows, null, '`kind`', null, MECA_SRC)
  out += sectionDeSchema(
    'EffectTrigger — les déclencheurs d\'effet',
    'effectTriggerSchema', 'Déclencheur',
    'Valeurs du champ `trigger` d\'un `TriggeredEffect`, dispatchées par `fireTriggers` (`src/noyau/declenchement.ts`).',
  )
  out += sectionDeSchema(
    'EffectTargeting — la ou les cibles d\'un effet déclenché',
    'effectTargetingSchema', 'Cible',
    'Valeurs du champ `on` d\'un `TriggeredEffect`.',
  )
  return {
    out,
    path: OUT,
    staleMsg: `docs:vocabulaire — ${OUT} est PÉRIMÉ (diverge de ${MECA_SRC} / ${OPS_SRC}.ts).`,
    rerunMsg: '  → relancer `npm run docs:vocabulaire` (dérivé jamais commité, #2203).',
    okMsg: `docs:vocabulaire — OK (${OUT} à jour, ${opRows.length} GameOp, ${conditions.length} Conditions, ${flows.length} Flow)`,
    writeMsg: `${OUT} — ${opRows.length} GameOp (${tally['jouée']} jouées / ${tally['au noyau']} au noyau / ${tally['lue']} lues, ${zero.length} sans usage en donnée) · ${conditions.length} Conditions · ${flows.length} formes de Flow.`,
  }
}

/** Contrat `rendre()` de `GENERATORS` (scripts/docs/build-all.mjs) : cible → texte, sans écrire. */
export function rendre() {
  const { path, out } = rendu()
  return new Map([[path, out]])
}

export function* produire() {
  yield rendu()
}

if (import.meta.main) await lancerDepuisCLI(import.meta, produire)
