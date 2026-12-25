(function () {
  "use strict";
  const manifest = {"Build/Granny Forsaken Web Build.data.unityweb":{"total":92419211,"sha256":"3c7413b3ecbfdf1ee7c97bb5736dd4cc468f04f648bf433dc94e5ee86f9846ea","parts":[{"suffix":".part000","bytes":20000000,"sha256":"219635f9211e46721638f95aa035a9adcb084d9164c8c163a41f0341623da411"},{"suffix":".part001","bytes":20000000,"sha256":"0565b54a34275f0bc224400ecd719784427889b056d1bdeed95cf7db1674d1ff"},{"suffix":".part002","bytes":20000000,"sha256":"b2a2704e387226db6c64ab5a482448dc24ded9a0ee1f3e65e78ca409d6987f65"},{"suffix":".part003","bytes":20000000,"sha256":"26bf981bcf14455c11da8d30b8d12e643ce2cb4c27d20f1fc3e90ab668110f98"},{"suffix":".part004","bytes":12419211,"sha256":"195c101896f87f0086100885364ca4e3e4127b673bd706bef87530ea56eb48e8"}]}};
  const byUrl = new Map(Object.entries(manifest).map(([key,value]) => [new URL(key,document.baseURI).href,value]));
  const keyFor = input => { const u = new URL(typeof input === "string" ? input : input.url,document.baseURI); u.search=""; u.hash=""; return u.href; };
  const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
  const hex = bytes => Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
  async function download(input,options={}) {
    const key=keyFor(input), entry=byUrl.get(key);
    if(!entry) throw new Error("No split manifest entry for "+key);
    const output=new Uint8Array(entry.total);
    let completed=0, currentMax=0;
    const notify=(type,loaded)=>{if(typeof options.onProgress==="function")options.onProgress({type,total:entry.total,loaded,lengthComputable:true,chunk:null});};
    notify("progress",0);
    for(let i=0;i<entry.parts.length;i++){
      const part=entry.parts[i], url=key+part.suffix+"?v="+part.sha256.slice(0,12);
      let lastError;
      currentMax=0;
      for(let attempt=0;attempt<3;attempt++){
        let reader=null;
        try {
          const response=await fetch(url,{cache:attempt ? "reload" : "default",credentials:"same-origin",signal:options.signal});
          if(!response.ok) throw new Error("HTTP "+response.status);
          let read=0;
          if(response.body && response.body.getReader){
            reader=response.body.getReader();
            while(true){
              const chunk=await reader.read();
              if(chunk.done)break;
              if(read+chunk.value.length>part.bytes)throw new Error("Part exceeds expected length");
              output.set(chunk.value,completed+read);read+=chunk.value.length;
              currentMax=Math.max(currentMax,read);
              notify("progress",completed+currentMax);
            }
          }else{
            const bytes=new Uint8Array(await response.arrayBuffer());
            if(bytes.length>part.bytes)throw new Error("Part exceeds expected length");
            output.set(bytes,completed);read=bytes.length;
            currentMax=Math.max(currentMax,read);notify("progress",completed+currentMax);
          }
          if(read!==part.bytes)throw new Error("Incomplete part: "+read+" / "+part.bytes);
          if(window.crypto && crypto.subtle){
            const digest=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",output.subarray(completed,completed+part.bytes))));
            if(digest!==part.sha256)throw new Error("SHA-256 mismatch");
          }
          completed+=part.bytes;lastError=null;notify("progress",completed);break;
        }catch(error){
          lastError=error;if(reader)try{await reader.cancel();}catch(_){}
          if(attempt<2)await sleep(350*(attempt+1));
        }
      }
      if(lastError){
        const msg="Could not load game data part "+(i+1)+" of "+entry.parts.length+": "+lastError.message+". Refresh to retry.";
        if(window.PortLoader)window.PortLoader.fail(msg);
        throw new Error(msg);
      }
    }
    if(completed!==entry.total)throw new Error("Incomplete assembled file");
    notify("load",completed);
    return {parsedBody:output};
  }
  window.PortSplitFetch={has(input){return byUrl.has(keyFor(input));},download};
})();
