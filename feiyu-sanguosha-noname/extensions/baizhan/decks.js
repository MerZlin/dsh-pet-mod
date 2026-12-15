/* GPL-3.0-only. Mode-local native DOM piles; never virtualize cards in players' hands. */
import {lib,game,ui,get,_status} from 'noname';
import {shuffled} from './content.mjs';

export function installDecks(profiles,seed){
  const publicPile=ui.cardPile,piles=new Map(),owners=new Map();let explicit=null,shuffleCount=0;
  const originals={cards:get.cards,bottomCards:get.bottomCards,position:get.position,washCard:game.washCard,descriptor:Object.getOwnPropertyDescriptor(ui,'cardPile')};
  for(const card of publicPile.childNodes)owners.set(card,'public');
  for(const [index,{player,deck}] of profiles.entries()){
    const key=player.playerid,pile=document.createElement('div');pile.className='cardpile';pile.dataset.baizhanOwner=key;pile.style.display='none';ui.window.append(pile);piles.set(key,pile);
    for(const entry of shuffled(deck,seed+index*65537)){
      const c=game.createCard2(entry.name,entry.suit,entry.number,entry.nature);owners.set(c,key);pile.append(c);
    }
    player.getTopCards=function(num=1,putBack=false){return scoped(key,()=>take(num,putBack));};
  }
  function owner(){
    if(explicit!==null)return explicit;
    let e=_status.event;const visited=new Set();
    while(e&&!visited.has(e)){
      visited.add(e);
      if(e.baizhanPile)return e.baizhanPile;
      if(e.name==='wugu'||e.name==='wuguBefore'||e.card?.name==='wugu'&&e.name!=='draw')return 'public';
      if(e.player&&piles.has(e.player.playerid))return e.player.playerid;
      e=e.parent;
    }
    return 'public';
  }
  const pileFor=key=>piles.get(key)||publicPile;
  function scoped(key,fn){const previous=explicit;explicit=key;try{return fn();}finally{explicit=previous;}}
  function wash(key=owner()){
    const pile=pileFor(key),eligible=Array.from(ui.discardPile.childNodes).filter(c=>(owners.get(c)||'public')===key);
    for(const card of eligible){
      if(get.info(card)?.vanish||card.storage?.vanish){card.remove();continue;}
      card.vanishtag?.splice(0);card.clearKnowers?.();
    }
    const live=eligible.filter(c=>c.parentNode===ui.discardPile);
    const cards=shuffled([...pile.childNodes,...live],seed+(++shuffleCount)*7919);
    if(live.length){
      game.shuffleNumber++;if(_status.discarded)_status.discarded=_status.discarded.filter(c=>!live.includes(c));
      scoped(key,()=>game.cardsGotoPile(cards,'triggeronly','washCard',['shuffleNumber',game.shuffleNumber],['baizhanPile',key]));
      game.log('百战成名：',key==='public'?'公共供给':game.playerMap?.[key]||'个人牌堆','洗牌');
    }
    return live.length>0;
  }
  function take(num=1,putBack=false,bottom=false){
    if(typeof num!=='number')num=1;if(num<=0)return [];
    const key=owner(),pile=pileFor(key),out=[];
    for(let i=0;i<num;i++){
      if(!pile.childNodes.length)wash(key);
      const c=bottom?pile.lastChild:pile.firstChild;if(!c)break;
      c.remove();c.original='c';out.push(c);
    }
    if(putBack)for(let i=out.length-1;i>=0;i--){if(bottom)pile.append(out[i]);else pile.insertBefore(out[i],pile.firstChild);}
    game.updateRoundNumber();return out;
  }
  // Native guanxing, cardPile searches and cardsGotoPile now address the acting role.
  // The public discard DOM is retained: native retrieval and theft can still reach every card.
  Object.defineProperty(ui,'cardPile',{configurable:true,get(){return pileFor(owner());},set(value){throw new Error('百战成名不支持替换整副牌堆：'+String(value));}});
  get.cards=(n,back)=>take(n,back);get.bottomCards=(n,back)=>take(n,back,true);game.washCard=()=>wash();
  get.position=function(card,ordering){if(card?.parentNode?.dataset?.baizhanOwner||card?.destiny?.dataset?.baizhanOwner)return 'c';return originals.position.call(this,card,ordering);};
  const api={piles,publicPile,owners,scoped,take,wash,owner,
    snapshot(){return profiles.map(({player})=>({id:player.playerid,name:player.name,draw:piles.get(player.playerid).childNodes.length,discard:Array.from(ui.discardPile.childNodes).filter(c=>owners.get(c)===player.playerid).length}));},
    dispose(){get.cards=originals.cards;get.bottomCards=originals.bottomCards;get.position=originals.position;game.washCard=originals.washCard;if(originals.descriptor)Object.defineProperty(ui,'cardPile',originals.descriptor);else{delete ui.cardPile;ui.cardPile=publicPile;}for(const {player}of profiles)delete player.getTopCards;for(const pile of piles.values())pile.remove();},
  };game.baizhanDecks=api;return api;
}
