import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { Icons } from '../components/Icons';
import { Event, Transaction, User } from '../types';

interface AdminDashboardProps {
  events: Event[];
  transactions: Transaction[];
  users: User[];
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ events, transactions, users }) => {
  // Cálculos Dinâmicos
  const totalReceita = transactions
    .filter(t => t.category === 'RECEITA')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalDespesa = transactions
    .filter(t => t.category === 'DESPESA' || t.category === 'PAGAMENTO_STAFF')
    .reduce((acc, curr) => acc + curr.amount, 0);

  const lucro = totalReceita - totalDespesa;
  const activeStaff = users.filter(u => u.status === 'ATIVO').length;

  // Dados para o gráfico (Mockados para o exemplo, idealmente viriam de histórico real)
  const chartData = [
    { name: 'Jan', lucro: 4000, custo: 2400 },
    { name: 'Fev', lucro: 3000, custo: 1398 },
    { name: 'Mar', lucro: 2000, custo: 9800 },
    { name: 'Abr', lucro: 2780, custo: 3908 },
    { name: 'Mai', lucro: 1890, custo: 4800 },
    { name: 'Jun', lucro: 2390, custo: 3800 },
    { name: 'Jul', lucro: lucro > 0 ? lucro : 0, custo: totalDespesa > 0 ? totalDespesa : 1000 },
  ];

  return (
    <div className="space-y-6">
      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 font-medium">Eventos Ativos</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{events.length}</h3>
            </div>
            <div className="p-3 bg-blue-50 rounded-full text-blue-600">
              <Icons.Calendar className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-xs text-green-600 font-medium">
            <Icons.Check className="w-3 h-3 mr-1" /> Agenda atualizada
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 font-medium">Staff Ativo</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{activeStaff}</h3>
            </div>
            <div className="p-3 bg-indigo-50 rounded-full text-indigo-600">
              <Icons.People className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-xs text-slate-400 font-medium">
            De um total de {users.length} cadastrados
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 font-medium">Receita Estimada</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">R$ {(totalReceita / 1000).toFixed(1)}k</h3>
            </div>
            <div className="p-3 bg-emerald-50 rounded-full text-emerald-600">
              <Icons.Wallet className="w-6 h-6" />
            </div>
          </div>
          <div className="mt-4 flex items-center text-xs text-green-600 font-medium">
            <Icons.Check className="w-3 h-3 mr-1" /> +8.4% crescimento
          </div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <h4 className="text-lg font-semibold text-slate-900 mb-6">Visão Financeira (Semestral)</h4>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fill: '#64748b', fontSize: 12}} 
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{fill: '#64748b', fontSize: 12}}
                  tickFormatter={(value) => `R$${value}`}
                />
                <Tooltip 
                  formatter={(value: number) => [`R$ ${value}`, '']}
                  cursor={{fill: '#f8fafc'}}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="lucro" name="Lucro" fill="#0f172a" radius={[4, 4, 0, 0]} barSize={20} />
                <Bar dataKey="custo" name="Custo" fill="#cbd5e1" radius={[4, 4, 0, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Recent Activity Feed - Mock */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
           <h4 className="text-lg font-semibold text-slate-900 mb-4">Atividade Recente</h4>
           <div className="space-y-4">
             {[1, 2, 3, 4].map((_, i) => (
               <div key={i} className="flex items-start space-x-3 pb-4 border-b border-slate-50 last:border-0 last:pb-0">
                 <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0 text-indigo-600 font-bold text-xs">
                   JD
                 </div>
                 <div>
                   <p className="text-sm text-slate-800 font-medium">João D. aceitou um turno</p>
                   <p className="text-xs text-slate-500 mt-0.5">Casamento Plaza • Garçom</p>
                   <p className="text-[10px] text-slate-400 mt-1">há 2 horas</p>
                 </div>
               </div>
             ))}
           </div>
        </div>
      </div>
    </div>
  );
};