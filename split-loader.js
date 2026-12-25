(function () {
  "use strict";
  const manifest = {"Build/Granny Forsaken Web Build.data.unityweb":{"total":92417982,"sha256":"eed08b60c3f40afc37ea98ec2b38e80c65a11a62ca883e61c789e7bb6a86cc5c","parts":[{"suffix":".part000","bytes":20000000,"sha256":"8af98c58599c99e3d89ffb9e1b0f3a6c1e80afa84c227182179ee5883e47d025"},{"suffix":".part001","bytes":20000000,"sha256":"e7438f421153347299dacd93e5412298fbf740eea2ac92bb744f3a69f04ea74f"},{"suffix":".part002","bytes":20000000,"sha256":"1bb0de85b7919d281629f0aa4acc5ac5592f8c3e44c21d9038dd6e956150c493"},{"suffix":".part003","bytes":20000000,"sha256":"733abdd0aa6f2d17fd8e3f092a5ae1d2d811e39c8a2366838408803995109024"},{"suffix":".part004","bytes":12417982,"sha256":"a8856003f6e1f5695c762ce597c7c3d7454cb3b7f74b95941cc3e252a31e1b5d"}]}};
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
      const part=entry.parts[i], url=key+part.suffix;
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
