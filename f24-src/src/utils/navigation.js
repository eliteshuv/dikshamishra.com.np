// Only the selected theme travels between the two origins. Never share credentials.
export function linkThemes(key,target){
 const current=new URL(location.href)
 const choice=current.searchParams.get('appearance')
 if(['system','light','dark'].includes(choice)){
    localStorage.setItem(key,choice)
    current.searchParams.delete('appearance')
    history.replaceState(null,'',current)
 }
 function forward(e){
   const a=e.target.closest?.('a[href]')
   if(!a)return
   const url=new URL(a.href)
   if(url.origin!==target)return
   url.searchParams.set('appearance',localStorage.getItem(key)||'system')
   a.href=url.href
 }
 document.addEventListener('click',forward,true)
 document.addEventListener('auxclick',forward,true)
}