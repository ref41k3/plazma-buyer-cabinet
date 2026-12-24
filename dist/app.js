"use strict";
const icons={
download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
truck:'<path d="M3 5h12v12H3zm12 4h4l3 4v4h-7"/><circle cx="7.5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/>',
building:'<path d="M4 21V4h12v17m0-12h4v12M2 21h20M8 8h4m-4 4h4m-4 4h4"/>',
alert:'<path d="M12 3 2 21h20L12 3zm0 6v5m0 3h.01"/>',
home:'<path d="m3 10 9-7 9 7v10H3zM9 20v-7h6v7"/>',
box:'<path d="m3 7 9-4 9 4v10l-9 4-9-4zm0 0 9 5 9-5M12 12v9M7.5 5l9 5"/>',
chat:'<path d="M20 11a8 8 0 0 1-8 8 8.5 8.5 0 0 1-3-.6L4 20l1.4-4.9A8 8 0 1 1 20 11Z"/><path d="M8 11h.01m4 0h.01m4 0h.01"/>',
more:'<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>',
edit:'<path d="m4 20 4-.8L20 7l-4-4L4 15zM13 6l4 4"/>'
};
function svg(n){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(x=>x.innerHTML=svg(x.dataset.icon));
const $=id=>document.getElementById(id);
const fmt=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n/100)+' ₽';
const nPos=n=>n===1?'позиция':n>=2&&n<=4?'позиции':'позиций';
let expanded=false,mode='split',sent=false,stage='matching',item='pending',paymentReported=null;
let model=getScenario(stage,item,order);
const requestedChanges=new Map();
const messages=[];
let activeScreen='home';
const isNarrow=()=>document.body.getBoundingClientRect().width<=760;
const canEdit=()=>model.mutable||model.early;
const quantityEdit=x=>canEdit()?'<button type="button" class="quantity-edit" data-edit-quantity="'+x.id+'" aria-label="Изменить количество позиции '+x.id+'">'+svg('edit')+' Изменить</button>':'';
const quantityRequest=x=>requestedChanges.has(x.id)?'<span class="quantity-requested">Запрошено: '+requestedChanges.get(x.id)+' '+x.unit+'</span>':'';
const moreToggle=$('more-toggle'),moreMenu=$('more-menu');
function closeMore(restoreFocus=false){
 if(moreMenu.hidden)return;
 moreMenu.hidden=true;moreToggle.setAttribute('aria-expanded','false');
 if(restoreFocus)moreToggle.focus();
}
moreToggle.addEventListener('click',()=>{
 if(!moreMenu.hidden){closeMore(true);return;}
 moreMenu.hidden=false;moreToggle.setAttribute('aria-expanded','true');
 moreMenu.querySelector('button').focus();
});
function showScreen(screen){
 closeMore();
 if(!isNarrow()){if(screen==='items'){expanded=true;renderProducts();$('items-title').scrollIntoView({block:'start',behavior:'smooth'});}else if(screen==='contact'){openPanel('contact')}else window.scrollTo({top:0,behavior:'smooth'});return;}
 activeScreen=screen;document.body.dataset.screen=screen;
 document.querySelectorAll('.mobile-nav [data-screen-choice]').forEach(btn=>{if(btn.dataset.screenChoice===screen)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current')});
 if(screen==='contact')moreToggle.setAttribute('aria-current','page');else moreToggle.removeAttribute('aria-current');
 if(screen==='items'){expanded=true;renderProducts();}
 if(screen==='contact')renderContact($('contact-page'));
 window.scrollTo({top:0,behavior:'instant'});
}
function renderContact(container){
 container.innerHTML='<div class="contact-context"><span class="contact-context-icon">'+svg('chat')+'</span><div><strong>Поставщик</strong><small>Обращение по заявке №853933</small></div></div><div class="contact-log" aria-live="polite"></div><form class="contact-form"><label>Сообщение<textarea name="message" placeholder="Например, уточните срок отгрузки…" maxlength="500" required></textarea></label><p class="panel-footnote">Демо: ответы имитируются автоматически. Реальному поставщику сообщения не отправляются.</p><button class="primary" type="submit">Отправить сообщение</button></form>';
 const log=container.querySelector('.contact-log');
 if(!messages.length){const empty=document.createElement('p');empty.className='contact-empty';empty.textContent='Задайте вопрос о товарах, оплате или отгрузке.';log.append(empty);}
 for(const msg of messages){const entry=document.createElement('div');entry.className='message'+(msg.role==='supplier'?' message-reply':'');entry.append(document.createTextNode(msg.text));const caption=document.createElement('small');caption.textContent=msg.role==='supplier'?'Поставщик · автоответ демо':'Вы · сохранено в демо';entry.append(caption);log.append(entry);}
 const form=container.querySelector('form');
 form.addEventListener('submit',e=>{e.preventDefault();const value=form.elements.message.value.trim();if(!value){form.elements.message.setCustomValidity('Введите сообщение');form.elements.message.reportValidity();return;}messages.push({role:'buyer',text:value},{role:'supplier',text:getDemoReply(value)});renderContact(container);const feedback=document.createElement('p');feedback.className='contact-result';feedback.role='status';feedback.textContent='Сообщение сохранено, получен демонстрационный ответ.';container.querySelector('form').append(feedback)});
 form.elements.message.addEventListener('input',()=>form.elements.message.setCustomValidity(''));
}

const stageControl=$('order-state'),itemControl=$('item-state');
function renderProducts(){
 const {matched,outstanding,early,tenth,mutable}=model;
 const finalized=!model.mutable&&!model.early;
 const list=$('product-list'),btn=$('show-all');
 list.hidden=!expanded||!matched.length;
 $('matched-header').hidden=!matched.length;
 $('matched-header').querySelector('h3').innerHTML=(finalized?'Согласованный состав':'Подобрано поставщиком')+' <span>'+matched.length+'</span>';
 btn.hidden=!matched.length;
 btn.innerHTML=(expanded?'Свернуть список':'Показать все '+matched.length+(finalized?' согласованных позиций':' подобранных позиций'))+' <span class="chevron-down '+(expanded?'up':'')+'"></span>';
 btn.setAttribute('aria-expanded',String(expanded));
 if(expanded){
  const header='<div class="product-row table-header"><span>№</span><span>Товар по заявке / предложение</span><span>Кол-во</span><span>Цена за ед.</span><span>Сумма</span><span>Отгрузка</span></div>';
  const rows=matched.map(x=>'<article class="product-row"><span class="row-index">'+String(x.id).padStart(2,'0')+'</span><div class="product-name"><strong>'+x.clientName+'</strong><span class="offer-label">Предложено</span><p>'+x.supplierName+'</p><small>'+x.supplierSku+'</small></div><div class="quantity"><span class="mobile-label">Количество</span><b>'+x.quantity+' '+x.unit+'</b>'+quantityRequest(x)+quantityEdit(x)+'</div><div class="price"><span class="mobile-label">Цена за ед.</span><b>'+fmt(x.unitPriceKopecks)+'</b></div><div class="line-total"><span class="mobile-label">Сумма</span><b>'+fmt(x.lineTotalKopecks)+'</b></div><div class="eta"><span class="mobile-label">Отгрузка</span>'+x.shippingEta.replace(' рабочих дня после оплаты',' раб. дн.').replace(' рабочих дней после оплаты',' раб. дн.')+'<small>после оплаты</small></div></article>').join('');
  list.innerHTML=header+rows;
 }else list.innerHTML='';
 const pending=$('pending-block');pending.hidden=!outstanding.length||finalized;
 if(finalized){pending.innerHTML='';return;}
 if(early){
  pending.innerHTML='<div class="pending-top"><span class="warning-icon">'+svg('alert')+'</span><h3>Заявка на подбор</h3><span class="pending-count">10 позиций</span></div>'+outstanding.map(x=>'<div class="pending-item"><div><strong>'+x.clientName+'</strong><p>'+x.quantity+' '+x.unit+' · Цена и срок уточняются</p>'+quantityRequest(x)+quantityEdit(x)+'</div><div class="pending-status"><span class="status-chip">Ожидает подбора</span></div></div>').join('');
 }else if(outstanding.length){
  const state=itemStates[tenth];
  pending.innerHTML='<div class="pending-top"><span class="warning-icon">'+svg('alert')+'</span><h3>'+state.group+'</h3><span class="pending-count">1 позиция</span></div><div class="pending-item"><div><strong>'+outstanding[0].clientName+'</strong><p>'+outstanding[0].quantity+' '+outstanding[0].unit+' · '+state.desc+'</p>'+quantityRequest(outstanding[0])+quantityEdit(outstanding[0])+'</div><div class="pending-status"><span class="status-chip">'+state.label+'</span><small>Не включён в счёт</small></div></div>'+(state.action?'<p class="pending-action">'+state.action+'</p>':'')+(tenth==='unavailable'&&model.mutable?'<button type="button" class="secondary agree-button" id="agree-nine" '+(requestedChanges.size?'disabled':'')+'>Согласовать 9 доступных позиций</button>':'');
  $('agree-nine')?.addEventListener('click',()=>{if(requestedChanges.size)return;stage='payment';paymentReported=null;expanded=false;render();if(isNarrow())showScreen('home')});
 }
}
function render(){
 model=getScenario(stage,item,order);
 const m=model, meta=m.meta, complete=stage==='delivered', paid=['preparing','shipping','delivered'].includes(stage), preliminary=m.mutable||m.early, finalized=!preliminary, reportPending=stage==='payment'&&!!paymentReported;
 stageControl.value=stage;itemControl.value=m.tenth;itemControl.disabled=!m.mutable;itemControl.closest('label').hidden=finalized;
 $('order-badge').innerHTML='<span class="dot"></span>'+meta.label;
 $('order-badge').classList.toggle('success-chip',complete);
 $('total').textContent=m.count?fmt(m.total):'Не рассчитана';
 $('total').classList.toggle('no-amount',!m.count);
 $('amount-label').textContent=preliminary?'Предварительная стоимость':'Сумма согласованных товаров';
 $('amount-note').textContent=m.early?'Цены и сроки ещё уточняются':preliminary?(m.count===10?'По 10 из 10 позиций · уточните предложение':'По 9 из 10 позиций · итог может измениться'):'По '+m.count+' согласованным позициям';
 $('count-label').textContent=finalized?'Согласовано товаров':'Подбор товаров';
 const scope=finalized?m.count:10;
 $('count').innerHTML=m.count+'<span> / '+scope+'</span>';
 const progress=document.querySelector('.progress-track');
 progress.setAttribute('aria-valuenow',m.count);progress.setAttribute('aria-valuemax',scope);progress.setAttribute('aria-label',(finalized?'Согласовано ':'Подобрано ')+m.count+' из '+scope);
 progress.firstElementChild.style.width=(scope?m.count/scope*100:0)+'%';
 $('count-note').textContent=finalized?'Состав заявки согласован':m.early?'10 позиций ожидают подбора':m.count===10?'Все позиции подобраны':m.tenth==='excluded'?'1 позиция исключена':itemStates[m.tenth].label+' · 1 позиция';
 $('stage-list').innerHTML=stageNames.map((name,i)=>'<li class="'+((i<meta.step||complete)?'done':i===meta.step?'current':'')+'"><span class="step-marker">'+((i<meta.step||complete)?'✓':i+1)+'</span><span>'+name+'</span></li>').join('');
 $('stage-short').textContent=complete?'Все этапы завершены':'Этап '+(meta.step+1)+' из 6 · '+stageNames[meta.step];
 $('stage-segments').innerHTML=stageNames.map((_,i)=>'<span class="'+((i<meta.step||complete)?'done':i===meta.step?'current':'')+'"></span>').join('');
 $('stage-next').textContent=complete?'Заказ завершён':reportPending?'Далее: подтверждение оплаты':stage==='review'&&m.count<10&&m.tenth!=='unavailable'?'Далее: уточнение состава':'Далее: '+meta.next;
 $('stage-copy').textContent=reportPending?'Вы сообщили об оплате. Поставщик проверит поступление средств (демо).':m.early?meta.copy:stage==='matching'?(m.count===10?'Все 10 позиций подобраны. Следующий шаг — согласование.':'9 позиций подобраны. '+itemStates[m.tenth].desc):stage==='shipping'&&mode==='single'?'Единая партия отгружена. Ожидается получение покупателем (демо).':stage==='review'&&m.count<10?'Проверьте 9 подобранных позиций. '+(itemStates[m.tenth].action||'Уточните состав с поставщиком.'):meta.copy;
 $('payment-badge').innerHTML='<span class="dot"></span>'+(reportPending?'Проверяется':meta.payment);
 $('payment-badge').classList.toggle('checking-chip',reportPending);
 $('payment-badge').classList.toggle('success-chip',paid);
 $('invoice-title').textContent=m.invoice?'Счёт DEMO-853933'+(m.tenth==='matched'?' · версия 2':''):'Счёт ещё не сформирован';
 $('invoice-sub').textContent=m.invoice?'На '+m.count+' '+nPos(m.count):'Будет доступен после подбора';
 $('download').hidden=!m.invoice;
 if(m.invoice){$('download').href='materials/'+m.invoice;$('download').download=m.invoice;}
 $('invoice-note').hidden=!m.invoice||finalized;
 $('invoice-note').querySelector('.invoice-note-text').textContent=m.count===10?'Все 10 позиций включены в счёт':m.tenth==='excluded'?'Одна позиция исключена из заявки':'Одна позиция не включена в счёт';
 $('invoice-note').classList.toggle('all-included',m.count===10);
 $('agree-all').hidden=!(stage==='review'&&m.count===10);
 $('payment-report').hidden=stage!=='payment';
 $('payment-report').textContent=reportPending?'Сведения об оплате':'Сообщить об оплате';
 $('payment-help').hidden=!(stage==='payment'||(m.mutable&&m.invoice));
 $('payment-help').textContent=reportPending?'Сообщение зарегистрировано в демо. Оплата пока не подтверждена.':stage==='payment'?'После перевода сообщите об оплате. Подтверждает поставщик.':'Предварительный счёт. Оплата после согласования состава.';
 $('items-count').textContent=scope;
 $('items-summary').textContent=finalized?m.count+' согласовано':m.early?'10 ожидают подбора':m.count+' подобрано'+(m.count===10?'':m.tenth==='excluded'?' · 1 исключена':' · 1 требует внимания');
 $('item-total').hidden=!m.count;
 $('item-total-value').textContent=fmt(m.total);
 $('item-total-label').textContent=finalized?'Итого по согласованному составу':'Итого по оценённым позициям';
 $('item-total-note').textContent=finalized?'Состав согласован.':m.count===10?'Все позиции учтены. Цена позиции 10 условная.':m.tenth==='excluded'?'Одна позиция исключена.':'Одна позиция не включена. Итог предварительный.';
 $('shipping-label').textContent=m.early?'После подбора':stage==='delivered'?'Завершена':stage==='shipping'?(mode==='single'?'Единая партия отгружена':'Первая партия отгружена'):paid?'Согласована · демо':sent?'На согласовании · демо':'Требует согласования';
 renderProducts();
 const hasChanges=requestedChanges.size>0;
 $('change-warning').hidden=!hasChanges;
 $('quantity-summary').hidden=!hasChanges;
 $('quantity-summary').textContent=hasChanges?'Запрошено изменение количества: '+requestedChanges.size+' '+nPos(requestedChanges.size)+'. Текущие цены, итог и PDF остаются без изменений до подтверждения поставщиком.':'';
 $('agree-all').disabled=hasChanges;
 if(hasChanges){$('amount-note').textContent='По текущему предложению · количество уточняется';$('stage-copy').textContent='Запрошено изменение количества. Дождитесь нового предложения поставщика.';$('stage-next').textContent='Далее: уточнение количества';}
 $('nav-count').hidden=!m.outstanding.length||finalized;
 $('nav-count').textContent=m.outstanding.length;
 if(isNarrow()&&activeScreen==='contact')renderContact($('contact-page'));
}
$('agree-all').addEventListener('click',()=>{if(requestedChanges.size)return;stage='payment';paymentReported=null;expanded=false;render()});
$('show-all').addEventListener('click',()=>{expanded=!expanded;renderProducts()});
stageControl.addEventListener('change',()=>{requestedChanges.clear();stage=stageControl.value;paymentReported=null;if(stage==='received'){item='pending';mode='split';sent=false;}else if((stage==='matching'||stage==='review')&&item==='excluded'){item='pending';sent=false;}expanded=isNarrow()&&activeScreen==='items';render()});
itemControl.addEventListener('change',()=>{requestedChanges.delete(10);item=itemControl.value;paymentReported=null;sent=false;expanded=isNarrow()&&activeScreen==='items';render()});
$('reset-demo').addEventListener('click',()=>{requestedChanges.clear();messages.length=0;stage='matching';item='pending';expanded=false;sent=false;mode='split';paymentReported=null;render();if(isNarrow())showScreen('home')});
const dialog=$('panel'),title=$('panel-title'),body=$('panel-body');
function openPanel(which){closeMore(true);renderPanel(which);if(!dialog.open)dialog.showModal();document.body.classList.add('panel-open')}
function renderQuantity(id){
 const x=model.matched.find(p=>p.id===id)||model.outstanding.find(p=>p.id===id);
 if(!x||!canEdit())return;
 title.textContent='Изменить количество';
 body.innerHTML='<p class="section-label">Позиция '+id+'</p><p class="panel-desc"></p><form class="quantity-form" id="quantity-form"><label for="requested-quantity">Необходимое количество ('+x.unit+')</label><input id="requested-quantity" class="quantity-input" type="number" inputmode="numeric" min="1" max="999999" step="1" required value="'+(requestedChanges.get(id)||x.quantity)+'"><p class="panel-footnote">Сейчас в '+(x.status==='matched'&&!model.early?'предложении':'заявке')+': '+x.quantity+' '+x.unit.replace(/\.$/,'')+'. Это запрос на изменение: сумма и PDF обновятся только после нового предложения поставщика. В демо запрос сохраняется локально до смены сценария.</p><button class="primary" type="submit">Запросить изменение</button>'+(requestedChanges.has(id)?'<button class="secondary" id="cancel-quantity" type="button">Отменить запрос</button>':'')+'</form>';
 body.querySelector('.panel-desc').textContent=x.clientName;
 $('quantity-form').addEventListener('submit',e=>{e.preventDefault();const n=Number($('requested-quantity').value);if(!Number.isSafeInteger(n)||n<1||n>999999)return;if(n===x.quantity)requestedChanges.delete(id);else requestedChanges.set(id,n);render();dialog.close();});
 $('cancel-quantity')?.addEventListener('click',()=>{requestedChanges.delete(id);render();dialog.close();});
 if(!dialog.open)dialog.showModal();document.body.classList.add('panel-open');
}
function renderPanel(which){
 if(which==='contact'){title.textContent='Связь с поставщиком';body.innerHTML='<div id="contact-modal"></div>';renderContact($('contact-modal'));
 }else if(which==='payment'){
  title.textContent='Сообщение об оплате';
  if(stage!=='payment'){body.innerHTML='<p class="panel-desc">Сообщить об оплате можно после согласования состава заявки.</p>';return;}
  if(paymentReported){
   body.innerHTML='<span class="status-chip progress-chip">Проверяется</span><p class="panel-desc">Сообщение зарегистрировано в демо-режиме. Ожидается подтверждение поступления средств поставщиком.</p><dl class="details-list"><div><dt>Счёт</dt><dd id="reported-invoice"></dd></div><div><dt>Сумма</dt><dd id="reported-amount"></dd></div><div><dt>Платёжное поручение</dt><dd id="reported-file"></dd></div></dl><p class="panel-footnote">Данные не отправлялись поставщику. В демо подтверждение оплаты можно показать, выбрав «Подготовка к отгрузке».</p>';
   $('reported-invoice').textContent=paymentReported.invoice;
   $('reported-amount').textContent=fmt(paymentReported.total);
   $('reported-file').textContent=paymentReported.fileName;
   return;
  }
  body.innerHTML='<p class="section-label">Сумма по согласованному счёту</p><strong class="panel-amount">'+fmt(model.total)+'</strong><p class="panel-desc">Если вы уже перечислили деньги, приложите платёжное поручение или подтверждение перевода.</p><form id="payment-form"><label class="receipt-label" for="receipt">Платёжное поручение <span>обязательно</span></label><input id="receipt" type="file" required accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg" aria-describedby="receipt-status"><p id="receipt-status" class="receipt-status" role="status">Прикрепите документ в формате PDF, PNG или JPG.</p><p class="panel-footnote">Только учебные файлы. В прототипе сохраняется лишь имя файла; ничего не отправляется. Сообщение не подтверждает оплату.</p><button id="submit-payment" class="primary" type="submit" disabled>Сообщить об оплате</button></form>';
  const receipt=$('receipt'), submit=$('submit-payment'), receiptStatus=$('receipt-status');
  const validateReceipt=()=>{
   const file=receipt.files[0];
   const valid=Boolean(file&&file.size>0&&/\.(pdf|png|jpe?g)$/i.test(file.name));
   submit.disabled=!valid;
   receipt.setCustomValidity(!file?'':valid?'':'Выберите непустой PDF, PNG или JPG.');
   receiptStatus.textContent=valid?'Документ приложен.':file?'Нужен непустой файл PDF, PNG или JPG.':'Прикрепите документ в формате PDF, PNG или JPG.';
   receiptStatus.classList.toggle('receipt-error',Boolean(file&&!valid));
   return valid;
  };
  receipt.addEventListener('change',validateReceipt);
  $('payment-form').addEventListener('submit',event=>{
   event.preventDefault();
   if(stage!=='payment'||!validateReceipt()){receipt.reportValidity();return;}
   paymentReported={fileName:receipt.files[0].name,total:model.total,invoice:$('invoice-title').textContent};
   render();renderPanel('payment');
  });
 }else if(which==='invoice'){
  const m=model;
  title.textContent='Состав счёта';
  const excluded=m.tenth==='excluded',state=itemStates[m.tenth];
  body.innerHTML='<p class="section-label">'+(m.mutable?'Предварительная стоимость':'Сумма согласованных товаров')+'</p><strong class="panel-amount">'+fmt(m.total)+'</strong><p class="panel-desc">В счёт включено '+m.count+' из 10 товарных позиций.</p>'+(m.outstanding.length?'<div class="panel-notice"><strong>Не включено в счёт</strong><p><b>'+m.outstanding[0].clientName+'</b> · '+m.outstanding[0].quantity+' '+m.outstanding[0].unit+'</p><p>'+state.label+'. '+state.desc+'</p><p>'+ (excluded?'Остальные позиции согласованы. Исключённая позиция не оплачивается.':state.action+' Цена отсутствует — это не бесплатный товар. Сумма может измениться при подборе и согласовании.')+'</p></div>':'<div class="panel-notice all-included">Все позиции учтены. Цена позиции 10 — учебная.</div>')+'<p class="panel-footnote">Учебный счёт. Не предназначен для оплаты.</p>';
 }else if(which==='stages'){
  title.textContent='Этапы заявки';
  body.innerHTML='<ol class="modal-stage-list">'+stageNames.map((name,i)=>'<li class="'+((i<model.meta.step||stage==='delivered')?'done':i===model.meta.step?'current':'')+'"><span class="step-marker">'+((i<model.meta.step||stage==='delivered')?'✓':i+1)+'</span><div><b>'+name+'</b><small>'+((i<model.meta.step||stage==='delivered')?'Завершён':i===model.meta.step?'Текущий этап':'Предстоит')+'</small></div></li>').join('')+'</ol><div class="panel-notice">'+$('stage-copy').textContent+'</div>';
 }else if(which==='shipping'){
  title.textContent='Условия отгрузки';
  if(!model.count){body.innerHTML='<p class="panel-desc">Сроки и способ отгрузки будут доступны после подбора товаров.</p>';return;}
  const slow=model.count-7,paid=['preparing','shipping','delivered'].includes(stage);
  body.innerHTML='<span class="status-chip progress-chip">'+(stage==='delivered'?'Получено':stage==='shipping'?(mode==='single'?'Единая партия отгружена':'Часть отгружена'):paid?'Готовится к отгрузке · демо':sent?'На согласовании':'Требует согласования')+'</span><p class="panel-desc">'+(paid?'Отгрузка согласованных позиций (учебный сценарий).':'Выберите предпочтительный вариант для '+model.count+' подобранных позиций.')+'</p><form id="shipping-form"><fieldset '+(sent||paid?'disabled':'')+'><legend class="section-label">Способ отгрузки</legend><label class="ship-option"><input name="ship" type="radio" value="split" '+(mode==='split'?'checked':'')+'><span><b>Поэтапно</b><small>7 позиций — 2–3 рабочих дня; '+slow+' '+nPos(slow)+' — 5–7 рабочих дней после оплаты.</small></span></label><label class="ship-option"><input name="ship" type="radio" value="single" '+(mode==='single'?'checked':'')+'><span><b>Единой партией</b><small>Ориентировочно 5–7 рабочих дней после оплаты и согласования.</small></span></label></fieldset><div class="panel-notice"><strong>Стоимость доставки требует уточнения</strong><p>Возможность выбранного способа и его условия подтверждает поставщик.</p></div>'+(paid?'<p class="panel-footnote">Демо-статус, фактическое движение товаров не отслеживается.</p>':sent?'<div class="success-note">Запрос сформирован в демо-режиме. Фактически не отправлен.</div><button type="button" class="secondary" id="change-shipping">Изменить предпочтение</button>':'<button class="primary" type="submit">Отправить на согласование</button>')+'</form>';
  const form=$('shipping-form');
  form.addEventListener('change',e=>{if(e.target.name==='ship')mode=e.target.value});
  form.addEventListener('submit',e=>{e.preventDefault();sent=true;$('shipping-label').textContent='На согласовании · демо';renderPanel('shipping')});
  $('change-shipping')?.addEventListener('click',()=>{sent=false;$('shipping-label').textContent='Требует согласования';renderPanel('shipping')});
 }else{
  title.textContent='Реквизиты плательщика';
  body.innerHTML='<p class="payer-title">'+order.payer.name+'</p><dl class="details-list"><div><dt>ИНН</dt><dd>'+order.payer.inn+'</dd></div><div><dt>КПП</dt><dd>'+order.payer.kpp+'</dd></div><div><dt>Адрес</dt><dd>'+order.payer.address+'</dd></div><div><dt>Электронная почта</dt><dd>'+order.payer.email+'</dd></div></dl><div class="panel-notice">Все реквизиты вымышленные. Не для реальных платежей.</div>';
 }
}
document.addEventListener('click',event=>{
 if(!moreMenu.hidden&&!moreMenu.contains(event.target)&&!moreToggle.contains(event.target))closeMore();
 if(event.target.closest('[data-more-contact]')){showScreen('contact');return;}
 const qty=event.target.closest('[data-edit-quantity]');if(qty){renderQuantity(Number(qty.dataset.editQuantity));return;}
 const screen=event.target.closest('[data-screen-choice]');if(screen){event.preventDefault();showScreen(screen.dataset.screenChoice);return;}
 const panel=event.target.closest('[data-panel]');if(panel)openPanel(panel.dataset.panel);
});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!moreMenu.hidden){event.preventDefault();closeMore(true);}});
$('mobile-preview').addEventListener('click',()=>{const enabled=document.body.classList.toggle('mobile-preview');$('mobile-preview').setAttribute('aria-pressed',String(enabled));$('mobile-preview').textContent=enabled?'Вернуться к ПК':'Вид телефона';document.querySelector('.demo-settings').open=!enabled;showScreen('home');});
if(isNarrow())document.querySelector('.demo-settings').open=false;
window.addEventListener('resize',()=>{if(!isNarrow()){closeMore();moreToggle.removeAttribute('aria-current');activeScreen='home';document.body.dataset.screen='home';document.querySelectorAll('.mobile-nav [data-screen-choice]').forEach(btn=>{if(btn.dataset.screenChoice==='home')btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current')});}});
document.querySelector('[data-close]').addEventListener('click',()=>dialog.close());
dialog.addEventListener('close',()=>document.body.classList.remove('panel-open'));
dialog.addEventListener('click',event=>{if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close()}});
render();
