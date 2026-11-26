function s(i,n){const t=Number.isFinite(i)?Math.max(i,0):0,e=Number.isFinite(n)?Math.max(n,0):0,a=Math.min(e,t);return{total:t,available:t-a,pending:a}}export{s as g};
