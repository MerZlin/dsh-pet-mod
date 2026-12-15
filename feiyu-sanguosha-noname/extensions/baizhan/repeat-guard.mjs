/* GPL-3.0-only. Detect repeated identical board states, not long productive combos. */
export class RepeatGuard {
  constructor(limit=128){this.limit=limit;this.turn=null;this.counts=new Map();this.trace=[];}
  observe(turn,key,state){
    if(turn!==this.turn){this.turn=turn;this.counts.clear();this.trace=[];}
    const signature=key+'\n'+state,count=(this.counts.get(signature)||0)+1;
    this.counts.set(signature,count);if(this.counts.size>512)this.counts.delete(this.counts.keys().next().value);
    this.trace.push(key);if(this.trace.length>12)this.trace.shift();
    return count>=this.limit;
  }
  reset(){this.counts.clear();this.trace=[];}
}
