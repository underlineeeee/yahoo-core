/* Meu Yahoo! Core: foto, nome, senha e exclusão da conta.
   Usa a sessão de /base.js (window.YC.auth). */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var auth = window.YC && window.YC.auth;
  var guest = $('meuGuest');
  var account = $('meuAccount');
  if (!auth || !guest || !account) return;

  var busy = false;

  function say(id, text, ok) {
    var el = $(id);
    if (!el) return;
    el.textContent = text || '';
    el.hidden = !text;
    el.classList.toggle('ok', !!ok);
  }

  function clearMessages() {
    ['msgPhoto', 'msgName', 'msgPass', 'msgDelete'].forEach(function (id) { say(id, ''); });
  }

  function sb() { return auth.sb; }

  /* ---------- tela ---------- */
  function safePhoto(url) {
    return typeof url === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(url) && url.length < 200000 ? url : '';
  }

  function countStored(key) {
    try {
      var list = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(list) ? list.length : 0;
    } catch (e) { return 0; }
  }

  function renderStored() {
    $('meuFavCount').textContent = String(countStored('yc_favorites'));
    $('meuRecentCount').textContent = String(countStored('yc_recent'));
  }

  function render(user) {
    var logged = !!user;
    guest.hidden = logged;
    account.hidden = !logged;
    if (!logged) return;

    var name = user.name || 'Visitante';
    var photo = safePhoto(user.avatar_url);
    var img = $('meuPhotoImg');
    if (photo) {
      img.src = photo;
      img.hidden = false;
    } else {
      img.removeAttribute('src');
      img.hidden = true;
    }
    $('meuPhotoInitial').hidden = !!photo;
    $('meuPhotoInitial').textContent = (name.trim().charAt(0) || 'V').toUpperCase();
    $('meuPhotoRemove').disabled = !photo;

    var nameInput = $('meuName');
    if (document.activeElement !== nameInput) nameInput.value = name;

    var remote = !!(user.id && sb());
    $('meuEmail').textContent = user.email || '—';
    $('meuKind').textContent = remote ? 'Conta Yahoo! Core (online)' : 'Conta local, só neste navegador';
    $('passForm').hidden = !remote;
    $('dangerBox').hidden = !remote;
    renderStored();
  }

  /* ---------- foto ---------- */
  function fileToSquareDataURL(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var size = 192;
        var canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        var cx = canvas.getContext('2d');
        var side = Math.min(img.width, img.height);
        cx.fillStyle = '#fff';
        cx.fillRect(0, 0, size, size);
        cx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }

  async function saveProfile(patch) {
    var user = auth.getUser();
    if (!user) return { error: 'Você saiu da conta. Entre de novo.' };
    if (user.id && sb()) {
      var row = { id: user.id, display_name: patch.name != null ? patch.name : (user.name || '') };
      if (patch.avatar_url !== undefined) row.avatar_url = patch.avatar_url;
      var result = await sb().from('profiles').upsert(row, { onConflict: 'id' });
      if (result && result.error) return { error: 'Não deu para salvar agora: ' + result.error.message };
      if (patch.name != null) {
        try { await sb().auth.updateUser({ data: { name: patch.name } }); } catch (e) { /* o perfil já foi salvo */ }
      }
    }
    var local = {};
    if (patch.name != null) local.name = patch.name;
    if (patch.avatar_url !== undefined) local.avatar_url = patch.avatar_url;
    auth.updateUser(local);
    return {};
  }

  async function onPhoto(event) {
    var file = event.target.files && event.target.files[0];
    event.target.value = '';
    if (!file || busy) return;
    say('msgPhoto', '');
    if (!/^image\//.test(file.type)) { say('msgPhoto', 'Escolha um arquivo de imagem.'); return; }
    if (file.size > 12 * 1024 * 1024) { say('msgPhoto', 'A imagem é grande demais (máximo 12 MB).'); return; }
    busy = true;
    try {
      var dataUrl = await fileToSquareDataURL(file);
      if (!dataUrl) { say('msgPhoto', 'Não consegui ler essa imagem.'); return; }
      var saved = await saveProfile({ avatar_url: dataUrl });
      say('msgPhoto', saved.error || 'Foto atualizada.', !saved.error);
    } finally { busy = false; }
  }

  async function onPhotoRemove() {
    if (busy) return;
    busy = true;
    try {
      var saved = await saveProfile({ avatar_url: null });
      say('msgPhoto', saved.error || 'Foto removida.', !saved.error);
    } finally { busy = false; }
  }

  /* ---------- nome ---------- */
  async function onName(event) {
    event.preventDefault();
    if (busy) return;
    var name = $('meuName').value.replace(/\s+/g, ' ').trim();
    if (!name) { say('msgName', 'Digite um nome.'); return; }
    if (name.length > 30) { say('msgName', 'O nome pode ter até 30 letras.'); return; }
    busy = true;
    try {
      var saved = await saveProfile({ name: name });
      say('msgName', saved.error || 'Nome salvo.', !saved.error);
    } finally { busy = false; }
  }

  /* ---------- senha ---------- */
  async function onPass(event) {
    event.preventDefault();
    if (busy || !sb()) return;
    var a = $('meuPass1').value;
    var b = $('meuPass2').value;
    if (a.length < 6) { say('msgPass', 'A senha precisa de pelo menos 6 caracteres.'); return; }
    if (a !== b) { say('msgPass', 'As duas senhas não são iguais.'); return; }
    busy = true;
    try {
      var result = await sb().auth.updateUser({ password: a });
      if (result && result.error) {
        say('msgPass', /same|different/i.test(result.error.message) ? 'Use uma senha diferente da atual.' : result.error.message);
        return;
      }
      $('meuPass1').value = '';
      $('meuPass2').value = '';
      say('msgPass', 'Senha trocada.', true);
    } finally { busy = false; }
  }

  /* ---------- excluir conta ---------- */
  async function onDelete(event) {
    event.preventDefault();
    if (busy || !sb()) return;
    if ($('meuDelete').value.trim() !== 'EXCLUIR') return;
    busy = true;
    $('meuDeleteBtn').disabled = true;
    try {
      var result = await sb().rpc('delete_my_account');
      if (result && result.error) {
        say('msgDelete', /function|schema cache|not find/i.test(result.error.message)
          ? 'A exclusão ainda não foi ativada no banco. Rode o arquivo supabase/conta.sql no Supabase.'
          : 'Não deu para excluir agora: ' + result.error.message);
        $('meuDeleteBtn').disabled = false;
        return;
      }
      try { localStorage.removeItem('yc.respostas.user'); } catch (e) { /* tudo bem */ }
      await auth.signOut();
      location.href = '/';
    } finally { busy = false; }
  }

  /* ---------- neste navegador ---------- */
  function clearKey(key) {
    try { localStorage.removeItem(key); } catch (e) { /* tudo bem */ }
    renderStored();
  }

  /* ---------- ligações ---------- */
  $('meuFile').addEventListener('change', onPhoto);
  $('meuPhotoRemove').addEventListener('click', onPhotoRemove);
  $('nameForm').addEventListener('submit', onName);
  $('passForm').addEventListener('submit', onPass);
  $('deleteForm').addEventListener('submit', onDelete);
  $('meuDelete').addEventListener('input', function () {
    $('meuDeleteBtn').disabled = $('meuDelete').value.trim() !== 'EXCLUIR';
  });
  $('meuLogout').addEventListener('click', function () { auth.signOut(); });
  $('meuFavClear').addEventListener('click', function () { clearKey('yc_favorites'); });
  $('meuRecentClear').addEventListener('click', function () { clearKey('yc_recent'); });
  $('guestEnter').addEventListener('click', function () { auth.open('enter'); });
  $('guestCreate').addEventListener('click', function () { auth.open('create'); });

  auth.onChange(function (user) {
    if (!user) clearMessages();
    render(user);
  });
  auth.ready.then(function () { render(auth.getUser()); });
})();
