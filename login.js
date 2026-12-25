const $=i=>document.getElementById(i);
$('go').onclick=async()=>{$('go').disabled=true;$('msg').textContent='Finish signing in using your browser.';
try{await window.store.login()}catch(e){$('msg').textContent=e.message.replace(/^.*Error: /,'');$('go').disabled=false}};
