
import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';
import { Transaction, Event, Recipe, Ingredient } from '../types';
import { Icons } from '../components/Icons';
import { Button } from '../components/Button';

interface FinanceDashboardProps {
  transactions: Transaction[];
  events: Event[];
  recipes: Recipe[];
  ingredients: Ingredient[];
}

export const FinanceDashboard: React.FC<FinanceDashboardProps> = ({ transactions, events, recipes, ingredients }) => {
  
  // 1. Calcular Custo Total de Staff
  const calculateEventLaborCost = (event: Event) => {
    return event.jobs.reduce((acc, job) => acc + (job.slotsTotal * job.payRate), 0);
  };

  // 2. Calcular Custo de Alimentos (CMV)
  const calculateEventFoodCost = (event: Event) => {
    if (!event.menuIds || event.menuIds.length === 0) return 0;
    
    // Filtra receitas do evento
    const eventRecipes = recipes.filter(r => event.menuIds?.includes(r.id));
    
    // Custo por pessoa (soma das receitas)
    const costPerHead = eventRecipes.reduce((acc, recipe) => {
        if (recipe.costType === 'MANUAL') return acc + (recipe.manualCost || 0);
        
        // Custo dinâmico (Ingredientes)
        const recipeCost = recipe.items.reduce((rAcc, item) => {
            const ing = ingredients.find(i => i.id === item.ingredientId);
            return rAcc + (ing ? ing.costPerUnit * item.quantity : 0);
        }, 0);
        return acc + recipeCost;
    }, 0);

    return costPerHead * event.guestCount;
  };

  // 3. Agregar dados para visualização
  const financialData = events.map(event => {
    const laborCostProjected = calculateEventLaborCost(event);
    const foodCostProjected = calculateEventFoodCost(event);
    
    // Receita: Prefere valor cadastrado (expectedRevenue)
    const projectedRevenue = event.expectedRevenue && event.expectedRevenue > 0 
        ? event.expectedRevenue 
        : transactions
            .filter(t => t.category === 'RECEITA' && (t.eventId === event.id || t.description.includes(event.title)))
            .reduce((acc, curr) => acc + curr.amount, 0);

    const otherCosts = event.additionalCosts && event.additionalCosts > 0
        ? event.additionalCosts
        : transactions
            .filter(t => t.category === 'DESPESA' && (t.eventId === event.id || t.description.includes(event.title)))
            .reduce((acc, curr) => acc + curr.amount, 0);

    const totalCost = laborCostProjected + foodCostProjected + otherCosts;
    const profit = projectedRevenue - totalCost;

    return {
      id: event.id,
      name: event.title,
      date: event.date,
      revenue: projectedRevenue,
      laborCost: laborCostProjected,
      foodCost: foodCostProjected,
      otherCost: otherCosts,
      profit: profit,
      staffCount: event.jobs.reduce((acc, j) => acc + j.slotsTotal, 0),
      status: event.status
    };
  });

  // Totais Gerais do Sistema
  const totalRevenue = financialData.reduce((acc, d) => acc + d.revenue, 0);
  const totalProjectedLabor = financialData.reduce((acc, d) => acc + d.laborCost, 0); 
  const totalFoodCost = financialData.reduce((acc, d) => acc + d.foodCost, 0);
  const totalOtherExpenses = financialData.reduce((acc, d) => acc + d.otherCost, 0);
  
  const totalOperationalCost = totalProjectedLabor + totalFoodCost + totalOtherExpenses;
  const netResult = totalRevenue - totalOperationalCost;

  return (
    <div className="space-y-8">
      
      {/* HEADER ACTIONS (Title Removed) */}
      <div className="flex justify-end items-center">
        <Button variant="outline" className="shadow-sm bg-white hover:bg-slate-50" onClick={() => alert('Exportando PDF...')}>
          <Icons.Download className="w-4 h-4 mr-2" /> Relatório Detalhado
        </Button>
      </div>

      {/* KPI CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Receita Total */}
        <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-100 flex flex-col justify-between h-32">
          <div className="flex justify-between items-start">
             <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Receita Projetada</span>
             <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600"><Icons.TrendingUp className="w-4 h-4" /></div>
          </div>
          <div>
            <h3 className="text-2xl font-bold text-slate-900">R$ {(totalRevenue/1000).toFixed(1)}k</h3>
            <p className="text-[10px] text-slate-400 mt-1">Soma dos contratos ativos</p>
          </div>
        </div>

        {/* Custo Menu (CMV) */}
        <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-100 flex flex-col justify-between h-32 relative overflow-hidden">
          <div className="absolute right-0 top-0 h-full w-1 bg-orange-500"></div>
          <div className="flex justify-between items-start">
             <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Custo Alimentos (CMV)</span>
             <div className="p-2 bg-orange-50 rounded-lg text-orange-600"><Icons.Food className="w-4 h-4" /></div>
          </div>
          <div>
            <h3 className="text-2xl font-bold text-slate-900">R$ {totalFoodCost.toLocaleString('pt-BR', {maximumFractionDigits: 0})}</h3>
            <p className="text-[10px] text-slate-400 mt-1">Baseado nas Fichas Técnicas</p>
          </div>
        </div>

        {/* Orçamento Staff */}
        <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-100 flex flex-col justify-between h-32 relative overflow-hidden">
          <div className="absolute right-0 top-0 h-full w-1 bg-indigo-500"></div>
          <div className="flex justify-between items-start">
             <span className="text-xs font-bold text-slate-400 uppercase tracking-wide">Orçamento Staff</span>
             <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600"><Icons.People className="w-4 h-4" /></div>
          </div>
          <div>
            <h3 className="text-2xl font-bold text-slate-900">R$ {totalProjectedLabor.toLocaleString('pt-BR', {maximumFractionDigits: 0})}</h3>
            <p className="text-[10px] text-slate-400 mt-1">Cachês previstos</p>
          </div>
        </div>

        {/* Resultado */}
        <div className={`p-5 rounded-xl shadow-lg flex flex-col justify-between h-32 text-white ${netResult >= 0 ? 'bg-slate-900' : 'bg-rose-600'}`}>
          <div className="flex justify-between items-start">
             <span className="text-xs font-bold opacity-70 uppercase tracking-wide">Lucro Líquido</span>
             <Icons.Wallet className="w-4 h-4 opacity-70" />
          </div>
          <div>
            <h3 className="text-2xl font-bold">R$ {netResult.toLocaleString('pt-BR', {maximumFractionDigits: 0})}</h3>
            <p className="text-[10px] opacity-70 mt-1">Margem Global: {totalRevenue > 0 ? ((netResult/totalRevenue)*100).toFixed(1) : 0}%</p>
          </div>
        </div>
      </div>

      {/* CHART SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-100">
           <div className="flex justify-between items-center mb-6">
              <h4 className="font-bold text-slate-900">Composição de Receita e Custos</h4>
              <div className="flex gap-3 text-[10px] uppercase font-bold text-slate-500">
                <span className="flex items-center"><span className="w-2 h-2 bg-slate-900 rounded-full mr-1"></span> Receita</span>
                <span className="flex items-center"><span className="w-2 h-2 bg-indigo-500 rounded-full mr-1"></span> Staff</span>
                <span className="flex items-center"><span className="w-2 h-2 bg-orange-500 rounded-full mr-1"></span> Comida</span>
              </div>
           </div>
           <div className="h-72 w-full">
             <ResponsiveContainer width="100%" height="100%">
               <BarChart data={financialData} margin={{top: 10, right: 30, left: 0, bottom: 0}}>
                 <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                 <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10}} interval={0} tickFormatter={(val) => val.length > 10 ? val.substring(0,8)+'...' : val} />
                 <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 10}} tickFormatter={(val) => `R$${val/1000}k`} />
                 <Tooltip 
                    cursor={{fill: '#f8fafc'}}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                 />
                 <Bar dataKey="revenue" name="Receita" fill="#0f172a" radius={[4, 4, 0, 0]} barSize={25} />
                 {/* Stacked Costs for comparison visual */}
                 <Bar dataKey="laborCost" stackId="a" name="Staff" fill="#6366f1" radius={[0, 0, 4, 4]} barSize={25} />
                 <Bar dataKey="foodCost" stackId="a" name="Comida" fill="#f97316" radius={[4, 4, 0, 0]} barSize={25} />
               </BarChart>
             </ResponsiveContainer>
           </div>
        </div>

        {/* ALERTS / INSIGHTS */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <h4 className="font-bold text-slate-900 mb-4">Insights de Margem</h4>
          <div className="space-y-4">
            {financialData.map((data, i) => {
              const margin = data.revenue > 0 ? (data.profit / data.revenue) : 0;
              const isLowMargin = margin < 0.25; // Alerta se margem < 25%
              
              // Only show low margin events or top 2
              if (!isLowMargin && i > 1) return null;

              return (
                <div key={data.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                  <div className="flex justify-between items-start mb-2">
                    <p className="text-xs font-bold text-slate-800 line-clamp-1">{data.name}</p>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${isLowMargin ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                      {isLowMargin ? 'BAIXA MG' : 'OK'}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-slate-500 mb-1">
                    <span>Lucro Real:</span>
                    <span className={`font-mono font-bold ${data.profit > 0 ? 'text-emerald-600' : 'text-red-600'}`}>R$ {data.profit.toLocaleString()}</span>
                  </div>
                  <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden flex">
                    <div className="h-full bg-indigo-500" style={{width: `${Math.min((data.laborCost / (data.revenue || 1)) * 100, 100)}%`}} title="Staff"></div>
                    <div className="h-full bg-orange-500" style={{width: `${Math.min((data.foodCost / (data.revenue || 1)) * 100, 100)}%`}} title="Food"></div>
                  </div>
                </div>
              )
            })}
             <div className="p-3 rounded-lg border border-orange-100 bg-orange-50/50 flex items-start gap-3 mt-auto">
               <Icons.Food className="w-4 h-4 text-orange-600 mt-0.5" />
               <div>
                 <p className="text-xs text-orange-900 font-bold">Custo de Cozinha</p>
                 <p className="text-[10px] text-orange-700 leading-relaxed">
                   O CMV atual representa {totalRevenue > 0 ? ((totalFoodCost/totalRevenue)*100).toFixed(0) : 0}% da receita global. Mantenha abaixo de 30% para saúde financeira.
                 </p>
               </div>
             </div>
          </div>
        </div>
      </div>

      {/* DETAILED TABLE */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
           <h4 className="font-bold text-slate-900">Detalhamento Financeiro por Evento</h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-100 text-xs font-bold text-slate-500 uppercase tracking-wider">
               <tr>
                 <th className="px-6 py-3">Evento</th>
                 <th className="px-6 py-3 text-right">Receita</th>
                 <th className="px-6 py-3 text-right text-indigo-600">Staff</th>
                 <th className="px-6 py-3 text-right text-orange-600">Menu (CMV)</th>
                 <th className="px-6 py-3 text-right">Outros</th>
                 <th className="px-6 py-3 text-right">Lucro</th>
               </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {financialData.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/80">
                  <td className="px-6 py-4">
                    <p className="font-bold text-slate-900">{row.name}</p>
                    <p className="text-xs text-slate-400">{new Date(row.date).toLocaleDateString()}</p>
                  </td>
                  <td className="px-6 py-4 text-right font-medium text-slate-600">
                    R$ {row.revenue.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-right font-bold text-indigo-600 bg-indigo-50/20">
                    R$ {row.laborCost.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-right font-bold text-orange-600 bg-orange-50/20">
                    R$ {row.foodCost.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-right text-slate-500">
                    R$ {row.otherCost.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <span className={`font-bold ${row.profit > 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      R$ {row.profit.toLocaleString()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
