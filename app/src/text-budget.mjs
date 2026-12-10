// batch1-v2.1: one authorized downshift, v2.0 failure archived.
export const limits=Object.freeze({version:'batch1-v2.1',utf16:5000,utf8:10000,lines:100});
const encoder=new TextEncoder();
export function logicalLines(s){if(!s)return 0;let n=1;for(let i=0;i<s.length;i++){if(s[i]==='\r'){n++;if(s[i+1]==='\n')i++;}else if(s[i]==='\n')n++;}return n;}
export function withinBudget(s){return typeof s==='string'&&s.length<=limits.utf16&&encoder.encode(s).length<=limits.utf8&&logicalLines(s)<=limits.lines;}
// Preflight repeated concatenation as metrics, never allocating the output.
export function repeatFits(input,separator,n){
 const a={u:input.length,b:encoder.encode(input).length,k:logicalLines(input)-(input?1:0)},z={u:separator.length,b:encoder.encode(separator).length,k:logicalLines(separator)-(separator?1:0)};
 const u=n*a.u+(n-1)*z.u,b=n*a.b+(n-1)*z.b;
 const merged=separator?(Number(input.endsWith('\r')&&separator.startsWith('\n'))+Number(separator.endsWith('\r')&&input.startsWith('\n'))):Number(input.endsWith('\r')&&input.startsWith('\n'));
 const lines=1+n*a.k+(n-1)*z.k-(n-1)*merged;
 return Number.isSafeInteger(u)&&Number.isSafeInteger(b)&&Number.isSafeInteger(lines)&&u<=limits.utf16&&b<=limits.utf8&&lines<=limits.lines;
}
