import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createHmac,timingSafeEqual} from 'node:crypto'
import {Club} from './club.mjs'
import {price} from '../club/pricing.js'
if(!crypto.subtle.timingSafeEqual)crypto.subtle.timingSafeEqual=timingSafeEqual
function fixture(){
const db=new DatabaseSync(':memory:')
const sql={exec(q,...args){
 if(q.startsWith('CREATE')){db.exec(q);return {toArray:()=>[]}}
 return {toArray:()=>db.prepare(q).all(...args)}
}}
const ctx={storage:{sql,transactionSync:fn=>fn()}}
const sign=x=>createHmac('sha256','test').update(x).digest('hex')
const club=new Club(ctx,{KEY:'test',BOOT:sign('pw:'+'b'.repeat(64)),OWNER:sign('login:operator'),PAY:btoa('fixture')})
return ip=>{
 let cookie=''
 return async(action,data={},status=200)=>{
 const response=await club.fetch(new Request('https://local.test/api/'+action,{method:'POST',headers:{cookie,'CF-Connecting-IP':ip},body:JSON.stringify(data)}))
 cookie=response.headers.get('Set-Cookie')?.split(';')[0]??cookie
 const body=await response.json()
 assert.equal(response.status,status,action+' · '+(body.error||response.status))
 return body
 }
}
}
test('pricing covers day, half-year, annual and invalid inputs',()=>{
assert.deepEqual([1,182,365].map(d=>price('Plus',d)),[18,622,999])
assert.equal(price('Exclusive',365),1999)
assert.equal(price('Exclusive',0),0)
assert.equal(price('Exclusive',1.5),0)
})
const points=[[85,27,4000,1700000000000],[85.01,27,4100,1700000060000]]
test('anonymous trial grants time-limited tools but no membership',async()=>{
const guest=fixture()('guest')
await guest('analyze',{points},403)
const t=await guest('trial')
assert.equal(t.trial,360000)
assert.equal(t.user,null)
await guest('trial',{},429)
assert.match((await guest('analyze',{points})).kml,/1249.7/)
await guest('admin',{},401)
await guest('log',{entry:'Test'},401)
})
test('manual membership, expiry controls, photo moderation and session recovery',async()=>{
const db=fixture(),user=db('customer'),owner=db('dispatch'),visitor=db('v')
const account={email:'test@example.invalid',proof:'a'.repeat(64)}
const m=await user('signup',account)
assert.equal(m.tier,'Free')
await user('grant',{plan:'Exclusive',days:365,id:m.user.id},403)
await user('rename',{name:'Wings'},403)
const req={plan:'Plus',days:182,ref:'TEST123'}
assert.equal((await user('checkout',req)).amount,price('Plus',182))
await user('order',{...req,amount:0})
assert.equal((await user('me')).tier,'Free')
await user('order',req,400)
await owner('login',{email:'operator',proof:'b'.repeat(64)})
const pending=(await owner('admin')).orders[0]
assert.equal(pending.amount,price('Plus',182))
await owner('review',{id:pending.id,approve:true})
await owner('review',{id:pending.id,approve:true},400)
assert.equal((await user('me')).tier,'Plus')
const plus=await user('analyze',{points})
assert(!plus.kml&&plus.csv)
await owner('grant',{id:m.user.id,plan:'Exclusive',days:365})
assert.equal((await user('rename',{name:'Wings'})).user.name,'Wings')
assert((await user('analyze',{points})).geojson)
await user('log',{entry:'Test'})
assert.equal((await owner('me')).logs.length,0)
await user('post',{image:'data:image/jpeg;base64,/9j/AA==',caption:'Test'})
assert.equal((await visitor('gallery')).posts.length,0)
await owner('publish',{id:1})
assert.equal((await visitor('gallery')).posts.length,1)
await user('remove',{id:1})
assert.equal((await visitor('gallery')).posts.length,0)
await owner('grant',{id:m.user.id,plan:'Free'})
assert.equal((await user('me')).tier,'Free')
await user('logout')
await user('login',account)
await visitor('reset',{...account,proof:'c'.repeat(64),code:m.recovery})
assert.equal((await user('me')).user,null)
await user('login',account,401)
})
