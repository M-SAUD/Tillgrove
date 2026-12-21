import { z } from 'zod';
import { valueDatedAmounts, type DatedAmount } from '../../shared/currency-valuation';
import type { ReportResult, ReportType } from '../../shared/types';
import { cacheHistoricalRates } from './exchange-rates.service';
import { ledgerService } from './ledger.service';

/** Produces a native report and its optional estimated conversion from one ledger snapshot. */
export async function generateReport(workspaceId:string,type:ReportType,from:string,to:string,currency?:string):Promise<ReportResult> {
  const report=ledgerService.report(workspaceId,type,from,to);
  if(!currency) return report;
  const display=z.string().regex(/^[A-Z]{3}$/).parse(currency);
  const snapshot=['balance-sheet','net-worth','debt'].includes(type);
  const lines=ledgerService.reportDatedLines(workspaceId,type,from,to);
  const groups:Array<{label:string;amounts:DatedAmount[]}> = [];
  if(type==='balance-sheet'||type==='debt') {
    const classes=type==='debt'?['liability']:['asset','liability','equity'];
    for(const klass of classes){
      const amounts=report.sections.flatMap(section=>section.rows.filter(row=>row.class===klass).map(row=>({currency:section.currency,date:to,amount:row.amount})));
      groups.push({label:klass==='asset'?'Assets':klass==='liability'?'Liabilities':'Equity',amounts});
    }
  } else {
    groups.push({label:type==='net-worth'?'Net worth':type==='cash-flow'?'Net cash flow':'Net income less expenses',amounts:ledgerService.reportDatedAmounts(workspaceId,type,from,to)});
  }
  const requested=new Map<string,{currency:string;date:string}>();
  for(const {currency:source,date} of [...lines,...groups.flatMap(group=>group.amounts)])requested.set(`${source}:${date}`,{currency:source,date});
  const requests=[...requested.values()];
  const {rates,failedYears}=await cacheHistoricalRates(workspaceId,display,requests);
  const byAccount=new Map<string,DatedAmount[]>();
  for(const line of lines){const amounts=byAccount.get(line.accountId)??[];amounts.push(line);byAccount.set(line.accountId,amounts);}
  // An account that nets to zero in its native currency can still have a non-zero
  // entry-date conversion when the rate changed between postings.
  if(!snapshot&&type!=='income-expense-trend'){
    const visible=new Set(report.sections.flatMap(section=>section.rows.map(row=>row.id)));
    for(const line of lines){
      if(visible.has(line.accountId))continue;
      visible.add(line.accountId);
      const converted=valueDatedAmounts(byAccount.get(line.accountId)??[],display,rates);
      if(converted.total==='0')continue;
      let section=report.sections.find(item=>item.currency===line.currency);
      if(!section){section={currency:line.currency,rows:[],total:'0'};report.sections.push(section);}
      section.rows.push({id:line.accountId,name:line.accountName,class:line.klass,amount:'0'});
    }
  }
  const rowValues=report.sections.flatMap(section=>section.rows.map(row=>({accountId:row.id,valuation:valueDatedAmounts(byAccount.get(row.id)??[],display,rates)})));
  const months=[...new Set((report.trend??[]).map(point=>point.month))];
  const trend=months.map(month=>({month,income:valueDatedAmounts(lines.filter(line=>line.date.slice(0,7)===month&&line.klass==='income'),display,rates),expenses:valueDatedAmounts(lines.filter(line=>line.date.slice(0,7)===month&&line.klass==='expense'),display,rates)}));
  report.conversion={currency:display,basis:snapshot?'closing-date':'entry-date',failedYears,groups:groups.map(group=>({label:group.label,valuation:valueDatedAmounts(group.amounts,display,rates)})),rows:rowValues,trend};
  return report;
}
