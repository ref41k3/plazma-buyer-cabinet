"""Generate two explicitly fictional invoice snapshots for the demo states."""
import json
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.enums import TA_RIGHT
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Table, TableStyle, Spacer

root=Path(__file__).resolve().parents[1]
src=json.loads((root/'dist/data.js').read_text().removeprefix('const order = ').strip().removesuffix(';'))
fontdir=Path('/usr/share/fonts/truetype/dejavu')
pdfmetrics.registerFont(TTFont('D','%s/DejaVuSans.ttf'%fontdir))
pdfmetrics.registerFont(TTFont('DB','%s/DejaVuSans-Bold.ttf'%fontdir))
styles={
 'title':ParagraphStyle('title',fontName='DB',fontSize=22,leading=27,textColor=colors.HexColor('#172332')),
 'body':ParagraphStyle('body',fontName='D',fontSize=9,leading=13,textColor=colors.HexColor('#263343')),
 'small':ParagraphStyle('small',fontName='D',fontSize=8,leading=11,textColor=colors.HexColor('#526474')),
 'head':ParagraphStyle('head',fontName='DB',fontSize=8,leading=11,textColor=colors.HexColor('#ffffff')),
 'total':ParagraphStyle('total',fontName='DB',fontSize=13,leading=18,alignment=TA_RIGHT,textColor=colors.HexColor('#172332')),
 'warn':ParagraphStyle('warn',fontName='DB',fontSize=9,leading=13,textColor=colors.HexColor('#915a15')),
}
def p(s,style='body'): return Paragraph(s,styles[style])
def money(n): return f'{n/100:,.2f}'.replace(',',' ').replace('.',',')
nine=[x for x in src['items'] if x['status']=='matched']
tenth=dict(id=10,supplierName='Тройник ПВХ DN160/110 45° (демо)',quantity=4,unit='шт.',unitPriceKopecks=100000,lineTotalKopecks=400000)
for all_ten in (False,True):
    rows=nine+[tenth] if all_ten else nine
    path=root/'dist/materials'/('invoice-demo-v2.pdf' if all_ten else 'invoice-demo-current-9.pdf')
    doc=SimpleDocTemplate(str(path),pagesize=A4,leftMargin=40,rightMargin=40,topMargin=35,bottomMargin=40,title='Учебный счёт DEMO-853933',author='Демонстрационный кабинет покупателя')
    story=[p('УЧЕБНЫЙ СЧЁТ','title'),p('DEMO-853933  /  Заявка №853933  /  '+('Версия 2, демонстрация' if all_ten else 'Демонстрационная версия на 9 позиций')),Spacer(1,12),p('ВЫМЫШЛЕННЫЕ ДАННЫЕ. НЕ ДЛЯ РЕАЛЬНЫХ ПЛАТЕЖЕЙ.','warn'),Spacer(1,14),p('Поставщик: ООО Учебный поставщик (вымышленная организация).'),p('Плательщик: '+src['payer']['name']),p('ИНН '+src['payer']['inn']+' / КПП '+src['payer']['kpp']),p(src['payer']['address']+' / '+src['payer']['email']),p('Банковские реквизиты не указаны: документ учебный.'),Spacer(1,14)]
    data=[[p(x,'head') for x in ['№','Товар поставщика','Кол-во','Цена, руб.','Сумма, руб.']]]
    for x in rows:
        data.append([p(str(x['id']),'small'),p(x['supplierName'],'small'),p(str(x['quantity'])+' '+x['unit'],'small'),p(money(x['unitPriceKopecks']),'small'),p(money(x['lineTotalKopecks']),'small')])
    tab=Table(data,colWidths=[34,243,59,80,99],repeatRows=1)
    tab.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),colors.HexColor('#294f72')),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#f4f6f9')]),('LINEBELOW',(0,1),(-1,-1),0.4,colors.HexColor('#dce2e9'))]))
    val=sum(x['quantity']*x['unitPriceKopecks'] for x in rows)
    story.extend([tab,Spacer(1,14),p('Итого: '+money(val)+' руб.','total'),Spacer(1,8),p('Учебная сумма; отдельное начисление НДС не предусмотрено.','small'),Spacer(1,12)])
    if all_ten:story.append(p('В счёт включены 10 позиций. Цена позиции 10 (1 000,00 руб. за единицу) и предложенный товар — условные данные для проверки интерфейса.','warn'))
    else:story.append(p('Позиция 10: Тройник DN160/110 45°, 4 шт. - не включена в счёт. В счёт включены только 9 согласованных или подобранных позиций.','warn'))
    story.extend([Spacer(1,9),p('Документ демонстрирует состояние предложения; фактическое состояние оплаты отображается в кабинете.','small')])
    doc.build(story)
    print(path.name,val)
