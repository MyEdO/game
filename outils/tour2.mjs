import { pathToFileURL } from 'node:url'
const R = '/home/user/game/.wt-camps/', S='/tmp/claude-0/-home-user/84268e88-ca1c-50df-a01f-cbf2ca43375e/scratchpad/'
const { lancerSousLesPolices, pageServie } = await import(pathToFileURL(R + 'scripts/recette/navigateur.mjs').href)
const nav = await lancerSousLesPolices(), J = '.joueur-de-campagne:not([hidden])', erreurs=[]
const [sortie,f='clan-eshin']=process.argv.slice(2)
const page = await pageServie(nav, { sortie, origine: 'http://malepierre.recette', erreurs }, [1150, 960], {}, '[data-piece="entrees"]')
page.setDefaultTimeout(8000)
const T=[[1150,960],[1280,720],[1920,1080]]
const clic = (s) => page.locator(s).first().click()
const photo = async (n) => { for (const [w,h] of T) { await page.setViewportSize({width:w,height:h}); await page.waitForTimeout(450); await page.screenshot({path:`${S}tour/${n}-${w}.png`}) } await page.setViewportSize({width:1150,height:960}); await page.waitForTimeout(200)
 console.log(n, erreurs.splice(0)) }
const fait = async (n,fn) => { try { await fn(); await page.waitForTimeout(700); await photo(n) } catch (e) { console.log(n,'ECHEC',String(e).split('\n')[0].slice(0,160)); await page.screenshot({path:`${S}tour/${n}-echec.png`}) } }
await photo('01-accueil')
await fait('02-factions',()=>clic('[data-piece="entrees"] [data-id="jouer"]'))
await fait('03-chef',async()=>{await clic(`${J} [data-id="faction/${f}"]`); await clic(`${J} .fonder [data-id="choisir/${f}"]`)})
await fait('04-recrues',async()=>{ await clic(`${J} [data-id^="recruter/chef-pret/"]:enabled`); await page.waitForTimeout(400)
 for (let i=0;i<30 && await page.locator(`${J} [data-id^="engager/"]:enabled`).count();i++) { await clic(`${J} [data-id^="engager/"]:enabled`); await page.waitForTimeout(120) } })
await fait('05-scene',async()=>{ await clic(`${J} [data-geste="commencer"]:enabled`); await page.locator('.gs-lieu').waitFor(); await page.waitForTimeout(1200) })
const retour = async()=>{ for (let i=0;i<4;i++){ if (await page.locator('.gs-lieu:visible').count() && !await page.locator('[data-piece="entrees"] [data-geste="reprendre"]:visible').count()) { const v=await page.locator('.gs-outil:visible').count(); if(v) return } await page.keyboard.press('Escape'); await page.waitForTimeout(400)} }
for (const [n,k] of [['06-cite','c'],['07-journal','j'],['08-bande','b'],['09-personnage','i'],['10-menu','Escape'],['12-ordres','o'],['13-lieu','l'],['14-interlude','r']].filter(([n]) => !process.env.SEULS || process.env.SEULS.split(',').includes(n))) {
  await fait(n,()=>page.keyboard.press(k))
  if (process.env.SONDE && n==='09-personnage') { console.log(await page.evaluate(()=>{const o=[];for(const r of ['#bandeau','#identite']){const v=(e,d)=>{const b=e.getBoundingClientRect(),c=getComputedStyle(e);if(d<7)o.push(' '.repeat(d)+e.tagName+'.'+e.className+' '+(e.dataset.place||'')+' '+[b.x,b.y,b.width,b.height].map(Math.round)+' '+c.display+' p'+c.padding);[...e.children].slice(0,d>3?3:9).forEach(x=>v(x,d+1))};v(document.querySelector(r),0)}return o.join('\n')})) ; await retour(); continue }
  if (n==='09-personnage') { const o=await page.locator('[role=tab]:visible, .onglets button:visible').allInnerTexts(); console.log(o); for (const t of o) await fait('09-'+t.trim().toLowerCase().normalize('NFD').replace(/[^a-z]/g,''),()=>page.getByText(t.trim(),{exact:true}).first().click()) }
  if (n==='10-menu') { await fait('11-options',()=>page.locator('button:visible',{hasText:'Options'}).first().click()) }
  await retour()
}
await nav.close()
