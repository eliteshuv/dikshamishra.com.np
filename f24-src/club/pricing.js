export function price(plan,days){
if(!Number.isInteger(days)||days<1||days>365||!['Plus','Exclusive'].includes(plan))return 0
return Math.round((plan==='Plus'?999:1999)*(days/365)**.68)
}
