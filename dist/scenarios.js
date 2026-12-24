"use strict";
// Учебные цены и характеристики позиции 10 добавлены только для демонстрации.
const demoStates = {
 received:{label:"Получена",step:0,payment:"Счёт не выставлен",copy:"Заявка получена. Поставщик приступит к подбору.",next:"подбор товаров"},
 matching:{label:"В обработке",step:1,payment:"Не оплачено",copy:"Поставщик подбирает товары.",next:"согласование предложения"},
 review:{label:"На согласовании",step:2,payment:"Не оплачено",copy:"Проверьте предложение и согласуйте состав заявки.",next:"согласование состава и оплата"},
 payment:{label:"Ожидает оплаты",step:3,payment:"Ожидает оплаты",copy:"Состав согласован. Следующий шаг — оплата выставленного счёта.",next:"подготовка к отгрузке после оплаты"},
 preparing:{label:"Готовится к отгрузке",step:4,payment:"Оплачено",copy:"Оплата подтверждена. Поставщик готовит товары к отгрузке.",next:"отгрузка"},
 shipping:{label:"Отгружается",step:4,payment:"Оплачено",copy:"Первая партия отгружена; оставшиеся товары готовятся к отгрузке (демо).",next:"получение"},
 delivered:{label:"Заказ получен",step:5,payment:"Оплачено",copy:"Все согласованные позиции получены покупателем (демо).",next:"заказ завершён"}
};
const itemStates={
 pending:{label:"В подборе",group:"Ожидает подбора",desc:"Предложение ещё не сформировано.",action:"Ожидайте завершения подбора."},
 matched:{label:"Подобран",group:"Подобран",desc:"Учебная цена и срок добавлены для демонстрации."},
 alternative:{label:"Предложена замена",group:"Нужно согласование",desc:"Предложен учебный аналог: тройник ПВХ DN160/110 45°. Цена уточняется.",action:"Согласуйте соответствие аналога с поставщиком."},
 partial:{label:"Подобран частично",group:"Нужно согласование",desc:"Доступно 2 из 4 шт. (учебный сценарий). Цена уточняется.",action:"Согласуйте доступное количество или дождитесь полной партии."},
 clarify:{label:"Требуется уточнение",group:"Требуются данные",desc:"Нужно подтвердить требования к товару (демо).",action:"Уточните характеристики с поставщиком."},
 unavailable:{label:"Нет в наличии",group:"Товар недоступен",desc:"Поставщик не смог подтвердить наличие (демо).",action:"Согласуйте оставшиеся 9 позиций или уточните альтернативу."},
 excluded:{label:"Исключён",group:"Не входит в согласованный состав",desc:"Покупатель согласовал остальные позиции (демо)."}
};
const stageNames=["Получена","Подбор","Согласование","Ожидание оплаты","Отгрузка","Получение"];
const tenthDemo={id:10,clientName:"Тройник DN160/110 45°",supplierName:"Тройник ПВХ DN160/110 45° (демо)",supplierSku:"DEMO-010",quantity:4,unit:"шт.",unitPriceKopecks:100000,lineTotalKopecks:400000,shippingEta:"5-7 рабочих дней после оплаты",status:"matched"};
function getScenario(stage,item,orderData){
 const early=stage==="received";
 const mutable=stage==="matching"||stage==="review";
 const tenth=early?"pending":mutable?item:item==="matched"?"matched":"excluded";
 const matched=early?[]:orderData.items.filter(x=>x.status==="matched").map(x=>({...x}));
 if(tenth==="matched")matched.push(tenthDemo);
 const total=matched.reduce((a,x)=>a+x.quantity*x.unitPriceKopecks,0);
 const outstanding=early?orderData.items: tenth==="matched"?[]:[orderData.items[9]];
 return {stage,tenth,early,mutable,matched,total,outstanding,meta:demoStates[stage],count:matched.length,invoice:!matched.length?null: tenth==="matched"?"invoice-demo-v2.pdf":tenth==="pending"?"invoice-demo.pdf":"invoice-demo-current-9.pdf"};
}

// Predetermined demo replies; no real supplier communication or AI service.
function getDemoReply(message){
 const text=message.toLowerCase();
 if(/оплат|платёж|платеж|сч[её]т|перевод/.test(text))return 'Спасибо! Уточним информацию по счёту и оплате. Если перевод уже сделан, приложите платёжное поручение в разделе оплаты.';
 if(/отгруз|достав|срок|партия|привез|получ/.test(text))return 'Запрос по отгрузке принят. Уточним сроки и условия у поставщиков. Предпочтительный способ можно выбрать в разделе «Отгрузка».';
 if(/товар|позици|количеств|налич|тройник|замен|аналог/.test(text))return 'Спасибо за уточнение по товару! Проверим наличие и возможность изменений. Актуальное предложение будет отражено в заявке.';
 return 'Здравствуйте! Сообщение получили, заявка не потерялась. Уточним ваш вопрос и вернёмся с ответом.';
}
