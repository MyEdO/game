// Le manuel d'un jeu en une page : la charte du guide, les chapitres que le jeu tire de ses données.
import { CHARTE } from './charte.mjs'
import { phrase } from './html.mjs'

const PARTIES = ['joueur', 'solution']
const NUMERO = /^\*\*(\d+)\*\*$/
const RENVOI = /\b((?:allez|commencez) au) <b>(\d+)<\/b>/g
const PUCE = /^(?:-|(\d+)\.) /

/** Les blocs d'un corps : ses paragraphes, ses listes et ses titres, séparés par une ligne vide ou un titre. */
const blocsDe = (corps) => corps.replace(/^(#{2,3} .*)$/gm, '\n$1\n').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)

/** Le corps d'un chapitre en HTML : un `##` titre, un `###` se déplie, « allez au **n** » mène au « **n** » de sa section. */
function corpsHtml({ id, corps }) {
  const sections = [{ blocs: [] }]
  for (const bloc of blocsDe(corps)) {
    const [, niveau, titre] = /^(#{2,3}) (.*)$/.exec(bloc) ?? []
    if (titre) sections.push({ niveau: niveau.length, titre, blocs: [] })
    else sections.at(-1).blocs.push(bloc)
  }
  return sections.map(({ niveau, titre, blocs }, k) => {
    const ancre = (n) => `${id}-${k}-${n}`
    const numeros = new Set(blocs.flatMap((b) => NUMERO.exec(b)?.[1] ?? []))
    const texte = (md) => phrase(md).replace(RENVOI, (_, mots, n) => {
      if (!numeros.has(n)) throw new Error(`manuel, chapitre « ${id} », section « ${titre} » : aucun paragraphe ${n}, où le texte envoie`)
      return `${mots} <a href="#${ancre(n)}"><b>${n}</b></a>`
    })
    const html = blocs.map((b) => {
      const [, n] = NUMERO.exec(b) ?? []
      if (n) return `<h5 id="${ancre(n)}">${n}</h5>`
      if (!PUCE.test(b)) return `<p>${texte(b.replaceAll('\n', ' '))}</p>`
      const liste = PUCE.exec(b)[1] ? 'ol' : 'ul'
      return `<${liste}>${b.split(/\n(?=(?:-|\d+\.) )/).map((l) => `<li>${texte(l.replace(PUCE, '').replaceAll('\n', ' '))}</li>`).join('')}</${liste}>`
    }).join('')
    if (niveau === 3) return `<details class="pli" id="${id}-${k}"><summary>${phrase(titre)}</summary>${html}</details>`
    return `${titre ? `<h4 id="${id}-${k}">${phrase(titre)}</h4>` : ''}${html}`
  }).join('')
}

const chapitreHtml = (c) => `<details class="carte" id="${c.id}"><summary>${phrase(c.titre)}</summary><div class="dans">${corpsHtml(c)}</div></details>`

/**
 * La page d'un manuel : la partie du joueur ouverte, la solution derrière son avertissement. PURE.
 * @param {string} titre
 * @param {{ id: string, partie: 'joueur' | 'solution', titre: string, corps: string }[]} chapitres
 */
export function pageDuManuel(titre, chapitres) {
  const perdu = chapitres.find(({ partie }) => !PARTIES.includes(partie))
  if (perdu) throw new Error(`manuel, chapitre « ${perdu.id} » : partie « ${perdu.partie} » inconnue (${PARTIES.join(', ')})`)
  const [joueur, solution] = PARTIES.map((p) => chapitres.filter(({ partie }) => partie === p).map(chapitreHtml).join(''))
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>${phrase(titre)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
${CHARTE}
h5{font-size:17px;font-weight:800;color:var(--acc);margin:16px 0 0;scroll-margin-top:56px}h5:target{background:var(--tint);border-radius:6px;padding:0 8px}
#solution{margin-top:18px}#solution .dans p{font-size:inherit;color:inherit;margin:7px 0}
.carte[hidden],.pli[hidden]{display:none}.dans h4,.pli{scroll-margin-top:48px}
</style>
</head>
<body>
<main>
<h1>${phrase(titre)}</h1>
<input id="recherche" type="search" placeholder="Chercher dans le manuel" aria-label="Chercher dans le manuel">
<p class="note" id="rien" hidden>Rien de tel dans ce que tu as ouvert du manuel.</p>
<section>${joueur}</section>
${solution && `<details class="choix" id="solution"><summary><b>La solution</b><u>Révéler</u></summary><p>Elle dit chaque réplique, chaque condition et chaque issue. La recherche n'y regarde qu'une fois ouverte.</p><section>${solution}</section></details>`}
</main>
<script>
{
const plat = (t) => t.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/’/g, "'").toLowerCase()
const ouvrir = () => {
  const cible = document.getElementById(decodeURIComponent(location.hash.slice(1)))
  for (let e = cible; e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true
  cible?.scrollIntoView()
}
addEventListener('hashchange', ouvrir)
ouvrir()
const solution = document.getElementById('solution')
const chapitres = [...document.querySelectorAll('.carte')].map((c) => ({ c, texte: plat(c.textContent), plis: [...c.querySelectorAll('.pli')].map((p) => ({ p, texte: plat(p.textContent) })) }))
const champ = document.getElementById('recherche')
const chercher = () => {
  const mots = plat(champ.value).split(/\\s+/).filter(Boolean)
  const dit = (texte) => mots.every((m) => texte.includes(m))
  let vus = 0
  for (const { c, texte, plis } of chapitres) {
    const ici = dit(texte)
    c.hidden = !ici
    c.open = Boolean(mots.length) && ici
    const siens = plis.filter((x) => dit(x.texte))
    for (const { p } of plis) { p.hidden = siens.length > 0 && !siens.some((x) => x.p === p); p.open = Boolean(mots.length) && !p.hidden && siens.length > 0 }
    if (ici && (!solution?.contains(c) || solution.open)) vus++
  }
  document.getElementById('rien').hidden = vus > 0
}
champ.addEventListener('input', chercher)
solution?.addEventListener('toggle', () => { if (champ.value) chercher() })
}
</script>
</body>
</html>
`
}
