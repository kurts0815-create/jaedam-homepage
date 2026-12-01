/* "상담 문의" 단추를 누르면 연락 방법을 고르는 창을 연다.
   창을 열 수 없는 브라우저에서는 단추가 원래 주소(오시는 길 구역)로 간다. */
(function () {
  var box = document.getElementById('ask');
  if (!box || !box.showModal) return;
  document.querySelectorAll('[data-ask]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      box.showModal();
    });
  });
  // 창 바깥(어두운 부분)을 누르면 닫는다
  box.addEventListener('click', function (e) {
    if (e.target === box) box.close();
  });
  // 연락 방법을 고르면 창을 닫는다
  box.querySelectorAll('a').forEach(function (a) {
    a.addEventListener('click', function () { box.close(); });
  });
})();

/* 휴대폰 상담 창(아래에서 올라오는 창): 손잡이와 제목 부분을 아래로 끌어 닫는다 */
(function () {
  var box = document.getElementById('ask');
  var head = box && box.querySelector('.ask-head');
  if (!head || !window.PointerEvent || !window.matchMedia) return;
  var phone = window.matchMedia('(max-width: 560px)');
  var id = null, y0 = 0, t0 = 0, dy = 0;
  head.addEventListener('pointerdown', function (e) {
    if (!phone.matches || id !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    id = e.pointerId; y0 = e.clientY; t0 = Date.now(); dy = 0;
    head.setPointerCapture(id);
    box.style.transition = 'none';
  });
  head.addEventListener('pointermove', function (e) {
    if (e.pointerId !== id) return;
    dy = e.clientY - y0;
    // 위로 끌면 뻑뻑하게 조금만 따라온다
    box.style.transform = 'translateY(' + (dy > 0 ? dy : dy / 8) + 'px)';
  });
  function end(e) {
    if (e.pointerId !== id) return;
    id = null;
    var fast = dy > 16 && dy / Math.max(1, Date.now() - t0) > 0.4;
    var close = e.type === 'pointerup' && (fast || dy > box.offsetHeight * 0.3);
    box.style.transition = '';
    box.getBoundingClientRect();
    box.style.transform = '';
    if (close) box.close();
  }
  head.addEventListener('pointerup', end);
  head.addEventListener('pointercancel', end);
})();

/* 간편 상담 양식: 빠뜨린 칸은 그 칸 아래에 알려 주고, 페이지를 떠나지 않고 접수한다. */
(function () {
  var form = document.querySelector('[data-consult]');
  if (!form || !window.fetch || !window.FormData) return;
  form.noValidate = true;   // 브라우저 말풍선 대신 칸 아래 안내를 쓴다(이 스크립트가 없으면 말풍선이 그대로 나온다)
  var msg = form.querySelector('.form-msg');
  var btn = form.querySelector('button[type="submit"]');
  var label = btn.querySelector('.btn-label');
  var idle = label.textContent;
  var sending = false;

  function say(text, kind) {
    msg.textContent = text;
    msg.classList.toggle('is-bad', kind === 'bad');
    msg.classList.toggle('sr', kind === 'quiet');   // 진행 중 안내는 단추에 보이므로 화면 읽기 프로그램에만
  }

  var checks = {
    'c-name': function (el) { return el.value.trim() ? '' : '성함을 입력해 주세요.'; },
    'c-tel': function (el) {
      if (!el.value.trim()) return '전화번호를 입력해 주세요.';
      return el.value.replace(/\D/g, '').length >= 8 ? '' : '전화번호를 다시 확인해 주세요. 예: 010-1234-5678';
    },
    'c-email': function (el) { return el.validity.typeMismatch ? '이메일 주소를 다시 확인해 주세요. 예: name@example.com' : ''; },
    'c-topic': function (el) { return (topicValue ? topicValue() : el.value) ? '' : '상담 분야를 하나 이상 선택해 주세요.'; },
    'c-msg': function (el) { return el.value.trim() ? '' : '궁금하신 점을 적어 주세요.'; },
    'c-agree': function (el) { return el.checked ? '' : '개인정보 수집·이용에 동의하셔야 접수할 수 있습니다.'; }
  };
  var fields = Object.keys(checks).map(function (k) { return document.getElementById(k); }).filter(Boolean);

  function check(el) {
    var text = checks[el.id](el);
    var err = document.getElementById(el.id + '-err');
    err.textContent = text;
    err.hidden = !text;
    [el, el.id === 'c-topic' ? form.querySelector('.chips') : null].forEach(function (x) {
      if (!x) return;
      if (text) x.setAttribute('aria-invalid', 'true'); else x.removeAttribute('aria-invalid');
    });
    return !text;
  }
  fields.forEach(function (el) {
    // 이미 오류가 떠 있는 칸은 고치는 즉시 사라지고, 이메일·전화번호 형식은 칸을 떠날 때 본다
    el.addEventListener(el.type === 'checkbox' || el.tagName === 'SELECT' ? 'change' : 'input', function () {
      if (el.hasAttribute('aria-invalid')) check(el);
    });
    if (el.id === 'c-email' || el.id === 'c-tel') {
      el.addEventListener('blur', function () { if (el.value.trim()) check(el); });
    }
  });

  // 상담 분야 단추(중복 선택): 고른 값을 쉼표로 이어 숨은 칸 "상담 분야"에 담는다. 목록(select)은 스크립트가 없을 때만 쓰인다
  var topic = document.getElementById('c-topic');
  var chips = form.querySelector('.chips');
  var topicValue = null;
  if (topic && chips) {
    var boxes = [].slice.call(chips.querySelectorAll('input'));
    var picked = document.createElement('input');
    picked.type = 'hidden';
    picked.name = topic.name;
    topic.removeAttribute('name');
    topic.required = false;
    topic.parentNode.insertBefore(picked, topic);
    chips.hidden = false;
    form.classList.add('has-chips');
    topicValue = function () { return picked.value; };
    var sync = function () {
      picked.value = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.value; }).join(', ');
      if (topic.hasAttribute('aria-invalid')) check(topic);
    };
    boxes.forEach(function (b) { b.addEventListener('change', sync); });
    form.addEventListener('reset', function () { boxes.forEach(function (b) { b.checked = false; }); setTimeout(sync); });
    window.addEventListener('pageshow', sync);
    sync();
  }
  function focusField(el) {
    var first = el === topic && chips && getComputedStyle(topic).display === 'none' ? chips.querySelector('input') : el;
    first.focus({ preventScroll: true });
  }

  function busy(on) {
    sending = on;
    // disabled 를 쓰면 키보드 초점이 사라지므로 aria-disabled 로 막는다
    if (on) { btn.setAttribute('aria-disabled', 'true'); btn.setAttribute('aria-busy', 'true'); }
    else { btn.removeAttribute('aria-disabled'); btn.removeAttribute('aria-busy'); }
    label.textContent = on ? '접수 중…' : idle;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    var bad = fields.filter(function (el) { return !check(el); });
    if (bad.length) {
      say('');
      focusField(bad[0]);
      (bad[0].closest('.field, .agree') || bad[0]).scrollIntoView({ block: 'center' });
      return;
    }
    busy(true);
    say('접수하는 중입니다.', 'quiet');
    // 한글 항목 이름이 깨지지 않도록 JSON 으로 보내고, 비워 둔 칸(이메일 등)은 보내지 않는다
    var data = {};
    new FormData(form).forEach(function (v, k) { if (String(v).trim() !== '') data[k] = v; });
    var stop = window.AbortController ? new AbortController() : null;
    var late = false;
    var timer = setTimeout(function () { late = true; if (stop) stop.abort(); }, 20000);
    fetch(form.action, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data), signal: stop ? stop.signal : undefined })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.success) throw new Error(d.message || 'fail');
        form.reset();
        say('접수되었습니다. 확인하는 대로 연락드리겠습니다.');
      })
      .catch(function () {
        say(late ? '응답이 늦어 접수되었는지 확인하지 못했습니다. 031-8023-9870으로 전화해 주세요.'
                 : '접수하지 못했습니다. 잠시 뒤 다시 시도하시거나 031-8023-9870으로 전화해 주세요.', 'bad');
      })
      .then(function () { clearTimeout(timer); busy(false); });
  });
})();

/* 첫 페이지: 메뉴로 구역을 옮겨 다녀도 주소에 #구역 표시를 남기지 않고,
   새로 고침하면 항상 맨 위에서 시작한다. */
(function () {
  if (!document.body.classList.contains('home')) return;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  var clean = location.pathname + location.search;
  if (nav && nav.type === 'reload') {
    if (location.hash) history.replaceState(null, '', clean);
    window.scrollTo(0, 0);
  } else if (location.hash) {
    // 다른 페이지에서 구역을 찍어 들어온 경우: 그 구역을 보여 준 뒤 주소만 정리한다
    window.addEventListener('load', function () { history.replaceState(null, '', clean); });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || a.hasAttribute('data-ask') || a.classList.contains('skip')) return;
    var id = a.getAttribute('href').slice(1);
    var to = id && document.getElementById(id);
    if (!to) return;
    e.preventDefault();
    to.scrollIntoView();
  });
})();

/* 업무 목록: 하나를 열면 나머지는 닫는다(같은 기능이 없는 오래된 브라우저용). */
(function () {
  var items = document.querySelectorAll('.svc-list details');
  items.forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (!d.open) return;
      items.forEach(function (o) { if (o !== d) o.open = false; });
    });
  });
})();


/* 머리글 메뉴 단추: 로고와 메뉴 단추는 처음부터 떠 있고 스크롤해도 모양이 그대로다 */
(function () {
  var top = document.querySelector('.top');
  var btn = top && top.querySelector('.menu-btn');
  var menu = document.getElementById('top-menu');
  if (!top || !btn || !menu) return;
  function setOpen(open) {
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    menu.hidden = !open;
  }
  btn.addEventListener('click', function () { setOpen(menu.hidden); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus(); } });
  document.addEventListener('click', function (e) { if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) setOpen(false); });
})();
