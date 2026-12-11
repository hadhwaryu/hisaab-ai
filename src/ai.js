import { label, requireThat } from './identity.js';
import { integer } from './ledger.js';

export function assistant({model,voice=false,fetcher=fetch}) {
  async function call(url,body,isForm=false) {
    try {
      const response=await fetcher(url,{method:'POST',body:isForm?body:JSON.stringify(body),
        headers:isForm?{}:{'Content-Type':'application/json'},signal:AbortSignal.timeout(15000),redirect:'error'});
      if(!response.ok) throw new Error('Provider failed');
      const reader=response.body.getReader();
      const chunks=[];
      let length=0;
      try {
        for(let next=await reader.read();!next.done;next=await reader.read()) {
          length+=next.value.length;
          if(length>10000) throw new Error('Provider response too large');
          chunks.push(next.value);
        }
      } finally { await reader.cancel(); }
      return JSON.parse(Buffer.concat(chunks).toString());
    } catch { requireThat(false,'Local AI unavailable. Use manual entry.',503); }
  }
  return async ({text,audio})=>{
    if(audio!==undefined) {
      requireThat(voice,'Voice is disabled. Enter the expense manually.',503);
      requireThat(typeof audio==='string' && audio.length<=200000 && /^[A-Za-z0-9+/]+=*$/.test(audio),'Invalid audio clip');
      const form=new FormData();
      form.append('file',new Blob([Buffer.from(audio,'base64')]),'clip');
      form.append('model','whisper-1');
      ({text}=await call('http://127.0.0.1:8080/v1/audio/transcriptions',form,true));
    }
    requireThat(typeof text==='string' && text.trim() && text.length<=1000,'Enter a short expense description');
    const result=await call('http://127.0.0.1:11434/api/generate',{model,stream:false,format:'json',
      system:'Extract one explicit USD amount and an expense title. Return JSON with only title and integer cents. If ambiguous, return {}. Never infer payer or participants.',
      prompt:JSON.stringify({description:text}),options:{num_predict:128,temperature:0}});
    let value;
    try { value=JSON.parse(result.response); } catch { requireThat(false,'Could not read a draft. Use manual entry.'); }
    requireThat(value && Object.keys(value).length===2 && Object.hasOwn(value,'title') && Object.hasOwn(value,'cents'),'Could not read a draft. Use manual entry.');
    return {title:label(value.title),cents:integer(value.cents)};
  };
}
