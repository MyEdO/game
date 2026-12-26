import { pathToFileURL } from 'node:url'
const R='/home/user/game/.wt-camps/', S='/tmp/claude-0/-home-user/84268e88-ca1c-50df-a01f-cbf2ca43375e/scratchpad/'
const { lancerSousLesPolices, pageServie } = await import(pathToFileURL(R+'scripts/recette/navigateur.mjs').href)
const nav=await lancerSousLesPolices(), e=[], J='.joueur-de-campagne:not([hidden])'
for (const f of (process.argv[2]??'clan-eshin,bande-de-mordheim,morts-vivants,peaux-vertes').split(',')) {
 const p=await pageServie(nav,{sortie:R+'dist/malepierre',origine:'http://malepierre.recette',erreurs:e},[1150,960],{},'[data-piece="entrees"]'); p.setDefaultTimeout(8000)
 await p.locator('[data-piece="entrees"] [data-id="jouer"]').first().click(); await p.locator(`${J} [data-id="faction/${f}"]`).first().click(); await p.locator(`${J} .fonder [data-id="choisir/${f}"]`).first().click(); await p.locator('.chefs').waitFor(); await p.waitForTimeout(900)
 for (const [w,h] of [[1150,960],[1280,720]]) { await p.setViewportSize({width:w,height:h}); await p.waitForTimeout(300); await p.screenshot({path:`${S}tour/chefs-${f}-${w}.png`}) }
 console.log(f, await p.evaluate(()=>[...document.querySelectorAll('.carte-chef')].map(c=>{const b=c.getBoundingClientRect();return [Math.round(b.top),Math.round(b.bottom),Math.round(b.width)]})), getComputedStyleName=await p.evaluate(()=>getComputedStyle(document.querySelector('.carte-chef .plaque')).fontFamily)); await p.close()
}
console.log(e); await nav.close()
var getComputedStyleName
