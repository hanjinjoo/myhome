export const dayAt=(ms=Date.now())=>new Date(ms+32400000).toISOString().slice(0,10);
export const shift=(day:string,n:number)=>new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10);
export const monthAt=(month:string,n:number)=>new Date(Date.UTC(+month.slice(0,4),+month.slice(5)-1+n,1)).toISOString().slice(0,7);
export const canPost=(day:string,now=Date.now())=>day===dayAt(now)||(day===shift(dayAt(now),-1)&&new Date(now+32400000).getUTCHours()<10);
export type Goal={id:string;goal:string;guide:string;mine:boolean};
export type Proof={status:string;reviewer:string;id:string;goal:string;memo:string;created:number;mine:boolean;revision:string};
export type Prize={month:string;title:string;sponsor:string;revision:string;mine:number;picture:number};
export type Data={closed:string;prizes:Prize[];scores:{id:string;points:number}[];today:string;month:string;goals:Goal[];proofs:Proof[]};
