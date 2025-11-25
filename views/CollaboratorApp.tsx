import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Event, Application, User, JobType } from '../types';
import { Icons } from '../components/Icons';
import { Button } from '../components/Button';
import { askAssistant } from '../services/geminiService';
import { Area, AreaChart, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis } from 'recharts';

interface CollaboratorAppProps {
  events: Event[];
  user: User;
  applications: Application[];
  onUpdateApplications: (apps: Application[]) => void;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  time: string;
}

export const CollaboratorApp: React.FC<CollaboratorAppProps> = ({ events, user, applications, onUpdateApplications }) => {
  const [activeTab, setActiveTab] = useState<'jobs' | 'schedule' | 'wallet' | 'profile'>('jobs');
  const [jobFilter, setJobFilter] = useState<'ALL' | 'RECOMMENDED' | 'WEEK'>('ALL');

  // --- LÓGICA DE DADOS COMPUTADOS (INTEGRAÇÃO) ---

  // 1. Carteira: Calcular ganhos reais baseados em jobs CONCLUÍDOS
  const walletStats = useMemo(() => {
    // Filtra apenas as applications DESTE usuário
    const myApps = applications.filter(a => a.userId === user.id);
    const completedApps = myApps.filter(app => app.status === 'CONCLUIDO');
    
    const totalEarnings = completedApps.reduce((total, app) => {
      // Buscar o valor original do job no evento
      const event = events.find(e => e.id === app.eventId);
      const job = event?.jobs.find(j => j.id === app.jobId);
      return total + (job?.payRate || 0);
    }, 0);

    // Gerar dados para o gráfico baseados no histórico
    const chartData = completedApps.map(app => {
      const event = events.find(e => e.id === app.eventId);
      return {
        day: event ? new Date(event.date).toLocaleDateString('pt-BR', { weekday: 'short' }) : 'Dia',
        val: events.find(e => e.id === app.eventId)?.jobs.find(j => j.id === app.jobId)?.payRate || 0
      };
    });

    // Se não tiver dados, mockar visualmente para não ficar vazio
    const finalChartData = chartData.length > 0 ? chartData : [
      { day: 'Seg', val: 0 }, { day: 'Ter', val: 0 }, { day: 'Qua', val: 0 }, 
      { day: 'Qui', val: 0 }, { day: 'Sex', val: 0 }, { day: 'Sab', val: 0 }, { day: 'Dom', val: 0 }
    ];

    return { totalEarnings, chartData: finalChartData, lastPayments: completedApps.slice(0, 5) };
  }, [applications, events, user.id]);

  // 2. Escala: Encontrar o PRÓXIMO evento aprovado (baseado em data)
  const nextShift = useMemo(() => {
    const myApps = applications.filter(a => a.userId === user.id);
    const approved = myApps.filter(app => app.status === 'APROVADO' || app.status === 'CHECK_IN');
    
    // Mapear para objetos com data real para ordenação
    const eventsWithDate = approved.map(app => {
      const event = events.find(e => e.id === app.eventId);
      return { app, event };
    }).filter(item => item.event !== undefined);

    // Ordenar por data
    const sorted = eventsWithDate.sort((a, b) => {
      const dateA = new Date(`${a.event!.date}T${a.event!.time}`).getTime();
      const dateB = new Date(`${b.event!.date}T${b.event!.time}`).getTime();
      return dateA - dateB;
    });

    return sorted.length > 0 ? sorted[0] : null;
  }, [applications, events, user.id]);

  // 3. Filtros de Vagas
  const filteredEvents = useMemo(() => {
    const today = new Date();
    today.setHours(0,0,0,0);
    
    const nextWeek = new Date();
    nextWeek.setDate(today.getDate() + 7);

    return events.filter(event => {
      // Regra básica: só mostra eventos futuros ou hoje
      const eventDate = new Date(event.date + 'T00:00:00');
      
      if (eventDate < today) return false;
      if (event.status === 'CANCELADO' || event.status === 'CONCLUÍDO') return false;

      if (jobFilter === 'RECOMMENDED') {
        // Mostra eventos que têm a vaga de preferência do usuário
        return event.jobs.some(j => j.role === user.jobPreference);
      }
      if (jobFilter === 'WEEK') {
        return eventDate <= nextWeek;
      }
      return true;
    });
  }, [events, jobFilter, user.jobPreference]);

  // --- ACTIONS ---

  const applyForJob = (event: Event, jobId: string, role: string) => {
    // Verificar se já aplicou
    if (applications.some(a => a.eventId === event.id && a.jobId === jobId && a.userId === user.id)) return;

    const newApp: Application = {
      id: Math.random().toString(36).substr(2, 9),
      eventId: event.id,
      jobId,
      status: 'PENDENTE', // Começa como Pendente
      userId: user.id,
      eventTitle: event.title,
      eventTime: event.time,
      jobRole: role
    };
    
    // Simula resposta da API e atualização local
    onUpdateApplications([...applications, newApp]);

    // Opcional: Auto-aprovar para fins de demonstração se for "HOJE"
    // Em um app real, isso esperaria aprovação do Admin
    /* setTimeout(() => {
       const shouldAutoApprove = Math.random() > 0.5; // 50% chance de aprovação imediata demo
       if (shouldAutoApprove) {
          onUpdateApplications(prev => prev.map(a => a.id === newApp.id ? { ...a, status: 'APROVADO' } : a));
       }
    }, 1500); */
  };

  const handleCheckIn = (appId: string) => {
    // Aqui entraria a validação de Geolocalização sugerida na pesquisa
    const updated = applications.map(app => 
      app.id === appId ? { ...app, status: 'CHECK_IN' } : app
    );
    onUpdateApplications(updated as Application[]);
  };

  const handleFinishJob = (appId: string) => {
    const updated = applications.map(app => 
      app.id === appId ? { ...app, status: 'CONCLUIDO' } : app
    );
    onUpdateApplications(updated as Application[]);
  };

  const getApplicationStatus = (eventId: string, jobId: string) => {
    const app = applications.find(a => a.eventId === eventId && a.jobId === jobId && a.userId === user.id);
    return app ? app.status : null;
  };

  // --- CHAT STATE ---
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { id: '1', sender: 'ai', text: `Olá ${user.name.split(' ')[0]}! Sou seu assistente virtual. Dúvidas sobre escala, pagamentos ou uniforme?`, time: 'Agora' }
  ]);
  const [chatQuery, setChatQuery] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages, isChatOpen]);

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatQuery.trim()) return;

    const newMsg: ChatMessage = {
      id: Math.random().toString(),
      sender: 'user',
      text: chatQuery,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, newMsg]);
    setChatQuery('');
    setIsChatLoading(true);

    const responseText = await askAssistant(newMsg.text, `Usuário: ${user.name}. Função: ${user.jobPreference}. Ganhos Atuais: R$ ${walletStats.totalEarnings}. Próximo Turno: ${nextShift ? nextShift.event?.title : 'Nenhum'}. Contexto: App do Colaborador.`);
    
    const aiMsg: ChatMessage = {
      id: Math.random().toString(),
      sender: 'ai',
      text: responseText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, aiMsg]);
    setIsChatLoading(false);
  };

  return (
    <div className="h-full flex flex-col bg-slate-50 font-sans relative">
      
      {/* TOP HEADER */}
      <div className="px-6 pt-12 pb-4 bg-white sticky top-0 z-10 flex justify-between items-center shadow-sm border-b border-slate-100">
        <div className="flex items-center gap-3" onClick={() => setActiveTab('profile')}>
           <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold border-2 border-indigo-100 cursor-pointer overflow-hidden">
             {user.imageUrl ? <img src={user.imageUrl} className="w-full h-full object-cover" /> : user.avatar}
           </div>
           <div>
             <p className="text-xs text-slate-500 font-medium">Bem-vindo de volta,</p>
             <p className="text-sm font-bold text-slate-900 leading-tight">{user.name.split(' ')[0]}</p>
           </div>
        </div>
        <div className="flex gap-3">
           <button 
            className="relative p-2 text-slate-400 hover:text-indigo-600 transition-colors"
            onClick={() => setActiveTab('schedule')}
           >
             <Icons.Bell className="w-6 h-6" />
             {nextShift && <span className="absolute top-1.5 right-2 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white animate-pulse"></span>}
           </button>
        </div>
      </div>

      {/* CONTENT AREA */}
      <div className="flex-1 overflow-y-auto p-5 pb-28 custom-scrollbar space-y-6 bg-slate-50/50">
        
        {/* --- JOBS TAB --- */}
        {activeTab === 'jobs' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-5">
            
            {/* Functional Filters */}
            <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
               <button 
                onClick={() => setJobFilter('ALL')}
                className={`px-4 py-2 rounded-xl text-xs font-bold shadow-sm whitespace-nowrap transition-colors ${jobFilter === 'ALL' ? 'bg-slate-900 text-white shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-200'}`}
               >
                 Todas as Vagas
               </button>
               <button 
                onClick={() => setJobFilter('RECOMMENDED')}
                className={`px-4 py-2 rounded-xl text-xs font-bold shadow-sm whitespace-nowrap transition-colors ${jobFilter === 'RECOMMENDED' ? 'bg-indigo-600 text-white shadow-indigo-600/20' : 'bg-white text-slate-600 border border-slate-200'}`}
               >
                 🔥 Recomendados
               </button>
               <button 
                onClick={() => setJobFilter('WEEK')}
                className={`px-4 py-2 rounded-xl text-xs font-bold shadow-sm whitespace-nowrap transition-colors ${jobFilter === 'WEEK' ? 'bg-slate-900 text-white shadow-slate-900/20' : 'bg-white text-slate-600 border border-slate-200'}`}
               >
                 📅 Esta Semana
               </button>
            </div>

            {filteredEvents.length > 0 ? filteredEvents.map((event, idx) => (
              <div key={event.id} className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 relative overflow-hidden group active:scale-[0.99] transition-all duration-200">
                {/* Badge para eventos urgentes (próximos 2 dias) */}
                {new Date(event.date) <= new Date(new Date().setDate(new Date().getDate() + 2)) && (
                  <div className="absolute top-0 right-0 bg-amber-400 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl shadow-sm animate-pulse">
                    ÚLTIMA CHAMADA
                  </div>
                )}
                
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-slate-900 text-lg leading-tight">{event.title}</h3>
                    <div className="flex items-center text-slate-500 text-xs mt-1">
                      <Icons.Location className="w-3 h-3 mr-1" /> {event.location}
                    </div>
                    <div className="flex items-center text-slate-400 text-[10px] mt-1">
                      <Icons.Time className="w-3 h-3 mr-1" /> {event.time} • {event.duration}
                    </div>
                  </div>
                  <div className="flex flex-col items-center bg-slate-50 rounded-2xl p-2 min-w-[3.5rem] border border-slate-100 flex-shrink-0 ml-2">
                     <span className="text-[10px] font-bold text-slate-400 uppercase">{new Date(event.date).toLocaleDateString('pt-BR', {weekday: 'short'}).slice(0,3)}</span>
                     <span className="text-xl font-black text-slate-900">{new Date(event.date).getUTCDate()}</span>
                  </div>
                </div>

                <div className="space-y-3">
                  {event.jobs.map(job => {
                    const status = getApplicationStatus(event.id, job.id);
                    const isPreference = user.jobPreference === job.role;
                    // Calcular slots cheios baseados em applications reais do sistema
                    const taken = applications.filter(a => a.eventId === event.id && a.jobId === job.id && a.status === 'APROVADO').length;
                    const isFull = taken >= job.slotsTotal;
                    
                    return (
                      <div key={job.id} className={`p-3 rounded-2xl border transition-all ${isPreference ? 'bg-indigo-50/50 border-indigo-100' : 'bg-slate-50 border-slate-100'}`}>
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-3">
                             <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isPreference ? 'bg-indigo-100 text-indigo-600' : 'bg-white text-slate-400'}`}>
                               <Icons.Role className="w-5 h-5" />
                             </div>
                             <div>
                               <p className="font-bold text-sm text-slate-800 flex items-center">
                                 {job.role}
                                 {isPreference && <Icons.Star className="w-3 h-3 text-amber-400 ml-1 fill-current" />}
                               </p>
                               <div className="flex items-center gap-2">
                                  <p className="text-xs text-slate-500 font-medium">R$ {job.payRate}</p>
                                  {isFull && !status && <span className="text-[10px] text-red-400 font-bold bg-red-50 px-1.5 rounded">Esgotado</span>}
                                  {!isFull && <span className="text-[10px] text-slate-400 bg-white px-1.5 rounded border border-slate-100">{job.slotsTotal - taken} vagas</span>}
                               </div>
                             </div>
                          </div>
                          
                          {/* Logic for Status Button */}
                          {status === 'PENDENTE' ? (
                            <span className="text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1.5 rounded-lg flex items-center">
                              <Icons.Time className="w-3 h-3 mr-1" /> Aguardando
                            </span>
                          ) : status === 'APROVADO' ? (
                            <span className="text-xs font-bold text-green-600 bg-green-50 px-3 py-1.5 rounded-lg flex items-center">
                              <Icons.Check className="w-3 h-3 mr-1" /> Aprovado
                            </span>
                          ) : status === 'CHECK_IN' ? (
                            <span className="text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg flex items-center animate-pulse">
                              <Icons.Location className="w-3 h-3 mr-1" /> Em Turno
                            </span>
                          ) : status === 'CONCLUIDO' ? (
                            <span className="text-xs font-bold text-slate-400 bg-slate-100 px-3 py-1.5 rounded-lg flex items-center">
                              Concluído
                            </span>
                          ) : (
                            <button 
                              onClick={() => applyForJob(event, job.id, job.role)}
                              disabled={isFull}
                              className={`text-xs font-bold px-4 py-2 rounded-xl shadow-lg transition-all active:scale-95
                                ${isFull 
                                  ? 'bg-slate-200 text-slate-400 cursor-not-allowed shadow-none' 
                                  : 'bg-slate-900 text-white shadow-slate-900/10 hover:bg-slate-800'}`}
                            >
                              {isFull ? 'Lotado' : 'Candidatar'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )) : (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <Icons.Search className="w-16 h-16 mb-4 opacity-20" />
                <p className="text-sm font-medium">Nenhuma vaga encontrada.</p>
                <p className="text-xs opacity-70 mb-4">Tente mudar os filtros.</p>
                <button onClick={() => setJobFilter('ALL')} className="text-indigo-600 text-xs font-bold bg-indigo-50 px-4 py-2 rounded-lg">Limpar filtros</button>
              </div>
            )}
          </div>
        )}

        {/* --- SCHEDULE TAB --- */}
        {activeTab === 'schedule' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-6">
            
            {/* Next Shift Dynamic Card */}
            {nextShift ? (
              <div className="bg-slate-900 rounded-3xl p-6 text-white shadow-xl shadow-slate-900/20 relative overflow-hidden">
                 <div className="absolute -top-10 -right-10 w-40 h-40 bg-indigo-500 rounded-full blur-3xl opacity-30"></div>
                 <div className="relative z-10">
                   <div className="flex justify-between items-center mb-6">
                     <span className={`text-[10px] font-bold px-3 py-1 rounded-full border uppercase tracking-wider ${
                        nextShift.app.status === 'CHECK_IN' 
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 animate-pulse' 
                        : 'bg-white/10 text-indigo-200 border-white/5'
                     }`}>
                       {nextShift.app.status === 'CHECK_IN' ? '● EM TURNO' : 'PRÓXIMO TURNO'}
                     </span>
                     {/* Data Formatada */}
                     <span className="text-sm font-mono opacity-80 bg-black/20 px-2 py-0.5 rounded">
                       {new Date(nextShift.event!.date).toLocaleDateString('pt-BR', {day: '2-digit', month: 'short'})}
                     </span>
                   </div>
                   
                   <h2 className="text-2xl font-bold leading-tight mb-1">{nextShift.event!.title}</h2>
                   <p className="text-indigo-200 text-sm mb-6 flex items-center">
                     <Icons.Role className="w-4 h-4 mr-1"/> {nextShift.app.jobRole} • {nextShift.event!.time}
                   </p>
                   
                   <div className="space-y-3">
                     {nextShift.app.status === 'APROVADO' && (
                       <div className="flex gap-3">
                        <Button 
                          onClick={() => handleCheckIn(nextShift.app.id)} 
                          className="flex-1 bg-white text-slate-900 hover:bg-indigo-50 font-bold border-0"
                        >
                          <Icons.Location className="w-4 h-4 mr-2" /> Fazer Check-in
                        </Button>
                        <a href={`https://maps.google.com/?q=${nextShift.event!.location}`} target="_blank" className="bg-white/10 p-3 rounded-xl hover:bg-white/20 text-white flex items-center justify-center">
                          <Icons.Location className="w-5 h-5" />
                        </a>
                       </div>
                     )}

                     {nextShift.app.status === 'CHECK_IN' && (
                       <Button 
                          onClick={() => handleFinishJob(nextShift.app.id)} 
                          className="w-full bg-emerald-500 text-white hover:bg-emerald-600 font-bold border-0 shadow-lg shadow-emerald-500/30"
                        >
                          <Icons.Check className="w-4 h-4 mr-2" /> Finalizar Turno
                       </Button>
                     )}
                   </div>
                 </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl p-8 text-center border border-slate-100 shadow-sm py-12">
                <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-4 text-indigo-300">
                  <Icons.Calendar className="w-8 h-8" />
                </div>
                <h3 className="font-bold text-slate-900">Agenda Livre</h3>
                <p className="text-sm text-slate-500 mt-1 mb-4 max-w-[200px] mx-auto">Você não tem turnos confirmados para os próximos dias.</p>
                <Button variant="secondary" onClick={() => setActiveTab('jobs')} size="sm">
                  Procurar Vagas
                </Button>
              </div>
            )}

            <div>
              <h3 className="font-bold text-slate-900 px-1 mb-3">Histórico de Eventos</h3>
              <div className="space-y-3">
                {applications.filter(a => a.userId === user.id && a.status === 'CONCLUIDO').length > 0 ? (
                  applications.filter(a => a.userId === user.id && a.status === 'CONCLUIDO').map(app => {
                    const event = events.find(e => e.id === app.eventId);
                    const job = event?.jobs.find(j => j.id === app.jobId);
                    return (
                      <div key={app.id} className="bg-white p-4 rounded-2xl border border-slate-100 flex justify-between items-center group hover:border-indigo-100 transition-colors">
                        <div>
                          <p className="font-bold text-sm text-slate-800">{app.eventTitle}</p>
                          <p className="text-xs text-slate-400 mt-0.5 flex items-center">
                            <Icons.Check className="w-3 h-3 mr-1 text-green-500"/> Concluído • {app.jobRole}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded">
                          + R$ {job?.payRate}
                        </span>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-slate-400 italic text-center py-4 bg-slate-100 rounded-xl border border-dashed border-slate-200">Nenhum evento concluído ainda.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* --- WALLET TAB --- */}
        {activeTab === 'wallet' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-6">
            {/* Dynamic Balance Card */}
            <div className="bg-gradient-to-br from-indigo-600 to-blue-700 rounded-[2rem] p-8 text-white shadow-xl shadow-indigo-500/20 relative overflow-hidden">
               <div className="absolute top-0 right-0 p-20 bg-white/10 rounded-full blur-2xl -translate-y-1/2 translate-x-1/3"></div>
               
               <p className="text-indigo-100 text-sm font-medium mb-1">Saldo Disponível</p>
               <h2 className="text-4xl font-bold tracking-tight mb-8">
                 R$ {walletStats.totalEarnings.toLocaleString('pt-BR', {minimumFractionDigits: 2})}
               </h2>
               
               <div className="flex gap-3">
                 <button className="flex-1 bg-white text-indigo-600 py-3 rounded-xl font-bold text-sm shadow-lg active:scale-95 transition-transform flex items-center justify-center hover:bg-indigo-50">
                   <Icons.Download className="w-4 h-4 mr-2" /> Sacar PIX
                 </button>
                 <button className="px-4 bg-white/20 text-white rounded-xl font-bold text-sm backdrop-blur-sm hover:bg-white/30 transition-colors">
                   <Icons.Add className="w-5 h-5" />
                 </button>
               </div>
            </div>

            {/* Dynamic Chart */}
            <div className="bg-white p-5 rounded-3xl border border-slate-100 shadow-sm">
              <h3 className="font-bold text-slate-900 text-sm mb-4">Histórico de Ganhos</h3>
              <div className="h-32 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={walletStats.chartData}>
                    <defs>
                      <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8'}} />
                    <RechartsTooltip 
                       contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 10px rgba(0,0,0,0.1)' }}
                       itemStyle={{ color: '#1e293b', fontWeight: 'bold', fontSize: '12px' }}
                       formatter={(value) => [`R$ ${value}`, '']}
                       labelStyle={{ display: 'none' }}
                    />
                    <Area type="monotone" dataKey="val" stroke="#4f46e5" strokeWidth={3} fillOpacity={1} fill="url(#colorVal)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Recent Transactions List */}
            <div>
              <h3 className="font-bold text-slate-900 text-sm mb-3 px-1">Extrato Recente</h3>
              <div className="bg-white rounded-3xl border border-slate-100 overflow-hidden">
                 {walletStats.lastPayments.length > 0 ? walletStats.lastPayments.map((app, i) => {
                   const jobValue = events.find(e => e.id === app.eventId)?.jobs.find(j => j.id === app.jobId)?.payRate || 0;
                   return (
                     <div key={i} className="p-4 flex items-center justify-between border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-green-50 text-green-600 rounded-full flex items-center justify-center">
                            <Icons.TrendingUp className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900 truncate max-w-[150px]">{app.eventTitle}</p>
                            <p className="text-xs text-slate-400">Recebido • {app.jobRole}</p>
                          </div>
                        </div>
                        <span className="font-bold text-slate-900 text-sm">+ R$ {jobValue}</span>
                     </div>
                   )
                 }) : (
                   <div className="p-8 text-center text-slate-400 text-xs">Sem transações recentes.</div>
                 )}
              </div>
            </div>
          </div>
        )}

        {/* --- PROFILE TAB --- */}
        {activeTab === 'profile' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 space-y-6 text-center pt-4">
             <div className="relative inline-block">
                <div className="w-24 h-24 bg-slate-900 text-white rounded-full flex items-center justify-center text-3xl font-bold mx-auto border-4 border-white shadow-xl overflow-hidden">
                  {user.imageUrl ? <img src={user.imageUrl} className="w-full h-full object-cover" /> : user.avatar}
                </div>
                <div className="absolute bottom-0 right-0 bg-indigo-500 text-white p-2 rounded-full border-4 border-white shadow-sm cursor-pointer hover:bg-indigo-600">
                  <Icons.Edit className="w-4 h-4" />
                </div>
             </div>
             
             <div>
               <h2 className="text-xl font-bold text-slate-900">{user.name}</h2>
               <p className="text-slate-500 text-sm">{user.email}</p>
               <span className="inline-block mt-2 px-3 py-1 bg-indigo-50 text-indigo-600 text-xs font-bold rounded-full border border-indigo-100">
                 {user.jobPreference}
               </span>
             </div>

             <div className="grid grid-cols-3 gap-4 text-center">
               <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                 <p className="text-2xl font-bold text-indigo-600">{user.rating?.toFixed(1) || 'N/A'}</p>
                 <p className="text-[10px] font-bold text-slate-400 uppercase">Avaliação</p>
               </div>
               <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                 <p className="text-2xl font-bold text-indigo-600">{applications.filter(a => a.userId === user.id && a.status === 'CONCLUIDO').length}</p>
                 <p className="text-[10px] font-bold text-slate-400 uppercase">Eventos</p>
               </div>
               <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100">
                 <p className="text-2xl font-bold text-emerald-500">100%</p>
                 <p className="text-[10px] font-bold text-slate-400 uppercase">Assiduidade</p>
               </div>
             </div>

             <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-slate-100 text-left">
                <button className="w-full p-4 flex items-center justify-between hover:bg-slate-50 border-b border-slate-50 transition-colors">
                   <div className="flex items-center gap-3">
                     <Icons.Role className="w-4 h-4 text-slate-400" />
                     <span className="text-sm font-medium text-slate-700">Preferências de Trabalho</span>
                   </div>
                   <Icons.ChevronDown className="w-4 h-4 text-slate-300 -rotate-90" />
                </button>
                <button className="w-full p-4 flex items-center justify-between hover:bg-slate-50 border-b border-slate-50 transition-colors">
                   <div className="flex items-center gap-3">
                     <Icons.Wallet className="w-4 h-4 text-slate-400" />
                     <span className="text-sm font-medium text-slate-700">Dados Bancários (PIX)</span>
                   </div>
                   <div className="flex items-center gap-2">
                     {user.pixKey ? <span className="text-[10px] bg-green-100 text-green-600 px-2 py-0.5 rounded font-bold">Verificado</span> : <span className="text-[10px] bg-red-100 text-red-500 px-2 py-0.5 rounded">Pendente</span>}
                     <Icons.ChevronDown className="w-4 h-4 text-slate-300 -rotate-90" />
                   </div>
                </button>
                <button className="w-full p-4 flex items-center justify-between hover:bg-red-50 text-red-500 transition-colors">
                   <div className="flex items-center gap-3">
                     <Icons.Close className="w-4 h-4" />
                     <span className="text-sm font-medium">Sair do App</span>
                   </div>
                </button>
             </div>
          </div>
        )}

      </div>

      {/* --- CHAT OVERLAY (FAB & MODAL) --- */}
      
      {/* Modal do Chat */}
      {isChatOpen && (
        <div className="absolute inset-0 z-30 bg-white flex flex-col animate-in slide-in-from-bottom-10 duration-300">
          <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/80 backdrop-blur-sm sticky top-0">
            <div className="flex items-center gap-3">
               <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white shadow-lg shadow-indigo-200">
                 <Icons.Chat className="w-5 h-5" />
               </div>
               <div>
                 <h3 className="font-bold text-slate-900 text-sm">Suporte IA</h3>
                 <p className="text-xs text-green-600 font-medium flex items-center">
                   <span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-1 animate-pulse"></span> Online
                 </p>
               </div>
            </div>
            <button onClick={() => setIsChatOpen(false)} className="p-2 bg-slate-100 rounded-full text-slate-500 hover:bg-slate-200 transition-colors">
              <Icons.Close className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 custom-scrollbar">
             {chatMessages.map(msg => (
               <div key={msg.id} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                 <div className={`max-w-[80%] p-3 rounded-2xl text-sm shadow-sm ${
                   msg.sender === 'user' 
                   ? 'bg-indigo-600 text-white rounded-tr-none' 
                   : 'bg-white text-slate-700 border border-slate-200 rounded-tl-none'
                 }`}>
                   {msg.text}
                   <p className={`text-[10px] mt-1 text-right ${msg.sender === 'user' ? 'text-indigo-200' : 'text-slate-300'}`}>
                     {msg.time}
                   </p>
                 </div>
               </div>
             ))}
             {isChatLoading && (
               <div className="flex justify-start">
                 <div className="bg-white p-3 rounded-2xl rounded-tl-none border border-slate-200 shadow-sm flex gap-1 items-center">
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-100"></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce delay-200"></span>
                 </div>
               </div>
             )}
             <div ref={chatEndRef} />
          </div>

          <form onSubmit={handleChatSubmit} className="p-4 bg-white border-t border-slate-100 flex gap-2">
             <input 
               className="flex-1 bg-slate-100 border-0 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all placeholder:text-slate-400"
               placeholder="Digite sua dúvida..."
               value={chatQuery}
               onChange={e => setChatQuery(e.target.value)}
             />
             <button type="submit" disabled={!chatQuery.trim() || isChatLoading} className="bg-indigo-600 text-white p-3 rounded-xl disabled:opacity-50 hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200">
               <Icons.Check className="w-5 h-5" />
             </button>
          </form>
        </div>
      )}

      {/* FAB Button */}
      {!isChatOpen && (
        <button 
          onClick={() => setIsChatOpen(true)}
          className="absolute bottom-24 right-5 z-20 bg-indigo-600 text-white p-4 rounded-full shadow-xl shadow-indigo-600/30 hover:scale-110 active:scale-95 transition-all"
        >
          <Icons.Chat className="w-6 h-6" />
        </button>
      )}

      {/* BOTTOM NAVIGATION */}
      <div className="absolute bottom-0 inset-x-0 bg-white border-t border-slate-100 p-2 pb-6 flex justify-around items-center z-20 rounded-b-[2.5rem]">
        {[
          { id: 'jobs', icon: Icons.Search, label: 'Vagas' },
          { id: 'schedule', icon: Icons.Calendar, label: 'Escala' },
          { id: 'wallet', icon: Icons.Wallet, label: 'Carteira' },
          { id: 'profile', icon: Icons.People, label: 'Perfil' }
        ].map((tab) => (
          <button 
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex flex-col items-center p-2 rounded-xl w-16 transition-all duration-300 ${
              activeTab === tab.id 
              ? 'text-indigo-600 -translate-y-1' 
              : 'text-slate-300 hover:text-slate-50'
            }`}
          >
            <tab.icon className="w-6 h-6 mb-1" strokeWidth={activeTab === tab.id ? 2.5 : 2} />
            {activeTab === tab.id && (
              <span className="w-1 h-1 bg-indigo-600 rounded-full absolute bottom-1 animate-in zoom-in"></span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};