/* 서버 대신 브라우저 안에서 /api/ 를 처리한다. 비밀번호로 데이터를 풀고, 쓰기는 받지 않는다. */
(() => {
  "use strict";
  let opened = null;
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const reply = (data, status=200) => new Response(JSON.stringify(data), {status, headers:{"Content-Type":"application/json"}});

  async function unlock(password){
    const s = window.SEALED;
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({name:"PBKDF2", salt:bytes(s.salt), iterations:s.iterations, hash:"SHA-256"}, base, {name:"AES-GCM", length:256}, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({name:"AES-GCM", iv:bytes(s.iv)}, key, bytes(s.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  window.fetch = async (url, opt={}) => {
    const [head, , tail] = String(url).replace(/^\/api\//,"").split("/"), method = opt.method || "GET";
    if (head === "login") {
      try { opened = await unlock(JSON.parse(opt.body).password.trim()); return reply({ok:true}); }
      catch (e) { return reply({error:"비밀번호가 다릅니다"}, 401); }
    }
    if (head === "logout") { opened = null; return reply({ok:true}); }
    if (!opened) return reply({error:"비밀번호를 입력해 주세요", setup:false}, 401);
    if (method !== "GET") return reply({error:"보기 전용이라 저장할 수 없습니다"}, 403);
    if (head === "state") return reply({me:{id:0, login:"view", name:"보기 전용", role:"그룹장", admin:false, active:true}, users:[], patches:[], seq:0,
      today:new Date().toLocaleDateString("sv-SE"), issues:structuredClone(opened.issues), guides:{...opened.guides}});
    if (head === "seq") return reply({seq:0});
    if (tail === "history") return reply([]);
    return reply({error:"없는 기능입니다"}, 404);
  };

  // 상세 창의 입력 칸은 눌리지 않게 한다
  new MutationObserver(() => document.querySelectorAll("#drawer select, #drawer input, #drawer [data-status], .card[draggable]").forEach(el => {
    if (el.matches(".card")) el.removeAttribute("draggable"); else el.disabled = true;
  })).observe(document.body, {childList:true, subtree:true});
})();
