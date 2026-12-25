// Ideas board and "While you were away". Load this after app.js; it changes nothing inside app.js.
(() => {
  // Ideas is a new shared list that syncs like tasks do
  if (!COLLECTIONS.includes('Ideas')) COLLECTIONS.push('Ideas');
  db.Ideas ||= [];
  // Hidden from backup import checks, so older backups still load
  Object.defineProperty(SCHEMA, 'Ideas', { value: [['name', 'Idea'], ['description', 'Details', 'area']], enumerable: false });
  NAV.Overview.splice(2, 0, 'Ideas');
  ICONS.Ideas = 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c1 1 1 1.5 1 2.5h6c0-1 0-1.5 1-2.5A6 6 0 0 0 12 3z';

  const votes = i => LEADS.filter(n => i['vote_' + n] === '1');
  let draft = '';

  const ideaCard = i => {
    const who = votes(i), mine = who.includes(me);
    return `<div class="panel"><h3>${esc(i.name)}</h3>${i.description ? `<p>${esc(i.description)}</p>` : ''}
<small>${i.by ? 'From ' + esc(i.by) : ''}${who.length ? ' · Liked by ' + esc(who.join(' and ')) : ''}</small>
<div class="toolbar" style="margin:12px 0 0"><button data-like="${i.id}" class="${mine ? 'on' : ''}">👍 ${who.length}</button>
${i.task ? '<span class="pill">Task created</span>' : `<button data-totask="${i.id}">Make task</button>`}
<button data-edit="${i.id}">Edit</button></div></div>`;
  };

  const board = () => {
    const ideas = [...db.Ideas].sort((a, b) => !!a.task - !!b.task || votes(b).length - votes(a).length || b.id - a.id);
    return head() + `<div class="toolbar"><input id="newidea" maxlength="120" placeholder="Type an idea and press Enter" style="flex:1" value="${esc(draft)}"><button id="addidea">Add idea</button></div>`
      + (ideas.length ? `<div class="two">${ideas.map(ideaCard).join('')}</div>` : '<div class="panel"><small>No ideas yet. Add the first one above.</small></div>');
  };

  const appRender = render;
  render = function () {
    const typing = document.activeElement?.id === 'newidea';
    appRender();
    if (page === 'Ideas') {
      $('main').innerHTML = board();
      if (typing) { const box = $('#newidea'); box.focus(); box.setSelectionRange(draft.length, draft.length); }
    }
    remember();
  };

  const addIdea = () => {
    const name = draft.trim();
    if (!name) return;
    db.Ideas.push({ id: uid(), name, description: '', by: me });
    draft = '';
    save(); render(); toast('Idea added');
  };

  document.addEventListener('input', e => { if (e.target.id === 'newidea') draft = e.target.value; });
  document.addEventListener('keydown', e => { if (e.target.id === 'newidea' && e.key === 'Enter' && !e.isComposing) addIdea(); });
  document.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.id === 'addidea') return addIdea();
    const idea = db.Ideas.find(i => i.id == (t.dataset.like || t.dataset.totask));
    if (!idea) return;
    if (t.dataset.like) {
      if (!me) return;
      idea['vote_' + me] = idea['vote_' + me] === '1' ? '' : '1';
    } else {
      const task = { id: uid(), name: idea.name, description: idea.description || '', status: 'To Do', priority: 'Medium', assignee: LEADS.includes(me) ? me : '' };
      db.Tasks.push(task); idea.task = String(task.id);
      report(null, task); note('Added ' + task.name); toast('Task added');
    }
    save(); render();
  });

  // While you were away: compare with what was on screen the last time you looked
  const KEY = 'awaySnapshot';
  let ready = false;
  const snapshot = () => ({
    tasks: Object.fromEntries(db.Tasks.map(t => [t.id, [t.status, lines(t.comments).length]])),
    ideas: db.Ideas.map(i => i.id),
  });
  function remember() {
    if (ready && document.visibilityState === 'visible' && !$('#away').open) keepLocal(KEY, JSON.stringify(snapshot()));
  }

  const dialog = document.createElement('dialog');
  dialog.id = 'away';
  document.body.append(dialog);

  function welcomeBack() {
    let old;
    try { old = JSON.parse(stored(KEY)); } catch {}
    if (old && !$('dialog').open) {
      const added = [], finished = [], moved = [], talked = [];
      for (const t of db.Tasks) {
        const was = old.tasks[t.id];
        if (!was) { added.push(t.name + (t.assignee ? ` (for ${t.assignee})` : '')); continue; }
        if (was[0] !== t.status) (t.status === 'Completed' ? finished : moved).push(t.status === 'Completed' ? t.name : `${t.name} → ${t.status}`);
        if (lines(t.comments).length > was[1]) talked.push(t.name);
      }
      const ideas = db.Ideas.filter(i => !old.ideas.includes(i.id)).map(i => i.name);
      const sections = [['New tasks', added], ['Completed', finished], ['Moved', moved], ['New comments', talked], ['New ideas', ideas]].filter(s => s[1].length);
      if (sections.length) {
        dialog.innerHTML = `<form method="dialog"><h3>While you were away</h3>${sections.map(([title, items]) =>
          `<p style="margin-top:14px"><small>${title} · ${items.length}</small></p>${items.slice(0, 5).map(x => `<p>${esc(x)}</p>`).join('')}${items.length > 5 ? `<p><small>and ${items.length - 5} more</small></p>` : ''}`).join('')}
<div class="buttons" style="margin-top:18px"><button value="save">Got it</button></div></form>`;
        dialog.onclose = remember;
        if (!dialog.open) dialog.showModal();
      }
    }
    remember();
  }

  // app.js calls announce() each time it has loaded the latest data
  const appAnnounce = announce;
  announce = function () {
    appAnnounce();
    if (!ready && document.visibilityState === 'visible') { ready = true; welcomeBack(); }
    else remember();
  };
  // Coming back from the tray or a minimised window: give the sync a moment, then check
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    if (ready && Date.now() - hiddenAt > 60000) { ready = false; }
  });

  render();
})();
