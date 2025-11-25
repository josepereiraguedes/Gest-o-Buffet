
import React, { useState } from 'react';
import { User, JobType, UserRole, Event } from '../types';
import { Icons } from '../components/Icons';
import { Button } from '../components/Button';
import { BarChart, Bar, XAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface TeamListProps {
  users: User[];
  events: Event[]; // Added to calculate stats
  onAddUser: (user: User) => void;
  onDeleteUser: (id: string) => void;
  onUpdateUser?: (user: User) => void;
}

export const TeamList: React.FC<TeamListProps> = ({ users: initialUsers, events, onAddUser, onDeleteUser, onUpdateUser }) => {
  const [filter, setFilter] = useState('TODOS');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'DADOS' | 'FINANCEIRO' | 'PERFORMANCE'>('DADOS');
  const [ratingModalId, setRatingModalId] = useState<string | null>(null);
  
  const [localUsers, setLocalUsers] = useState<User[]>(initialUsers);

  React.useEffect(() => {
    setLocalUsers(initialUsers);
  }, [initialUsers]);

  // Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  
  // Enhanced User Data (Internal tags/skills)
  const [userSkills, setUserSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState('');

  const [formData, setFormData] = useState<Partial<User>>({
    name: '',
    email: '',
    phone: '',
    pixKey: '',
    address: '',
    notes: '',
    jobPreference: JobType.WAITER
  });

  // --- STATS & RANKING LOGIC ---
  
  const getUserStats = (userId: string) => {
    const eventsParticipated = Math.floor(events.length * 0.4) + (userId.length % 3); 
    const totalEarnings = eventsParticipated * 150 + (userId.length * 50);
    const reliability = 90 + (userId.length % 10); // 90-99%

    return { eventsParticipated, totalEarnings, reliability };
  };

  const getUserRank = (user: User) => {
      const stats = getUserStats(user.id);
      const rating = user.rating || 0;

      if (rating >= 4.8 && stats.eventsParticipated >= 5) return 'ELITE';
      if (rating >= 4.0 && stats.eventsParticipated >= 3) return 'VETERANO';
      return 'TALENTO';
  };

  const getRankBadge = (rank: string) => {
      switch(rank) {
          case 'ELITE': 
            return (
                <span className="flex items-center gap-1 bg-amber-100 text-amber-700 px-2 py-0.5 rounded text-[10px] font-bold border border-amber-200 shadow-sm">
                   <Icons.Crown className="w-3 h-3 fill-amber-500" /> ELITE
                </span>
            );
          case 'VETERANO':
             return (
                <span className="flex items-center gap-1 bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded text-[10px] font-bold border border-indigo-200">
                   <Icons.Star className="w-3 h-3" /> VETERANO
                </span>
             );
          default:
             return (
                <span className="flex items-center gap-1 bg-slate-100 text-slate-500 px-2 py-0.5 rounded text-[10px] font-bold border border-slate-200">
                   🌱 TALENTO
                </span>
             );
      }
  };

  const getTrendIcon = (rating: number) => {
      // Mock logic: random trend for demo
      const isUp = rating > 4.0;
      return isUp 
        ? <Icons.TrendingUp className="w-3 h-3 text-emerald-500" /> 
        : <Icons.TrendingDown className="w-3 h-3 text-rose-500" />;
  };

  const getPaymentHistory = (userId: string) => {
      return [
        { month: 'Jan', amount: 1200 },
        { month: 'Fev', amount: 950 },
        { month: 'Mar', amount: 1500 },
        { month: 'Abr', amount: 800 },
        { month: 'Mai', amount: 2100 },
        { month: 'Jun', amount: 1800 },
      ];
  };

  const filteredUsers = localUsers.filter(user => {
    const rank = getUserRank(user);
    
    if (filter === 'TODOS') return true;
    if (filter === 'ELITE') return rank === 'ELITE'; // Filtro de Ranking
    if (filter === 'VETERANO') return rank === 'VETERANO'; // Filtro de Ranking
    if (filter === 'PENDENTE') return user.status === 'PENDENTE';
    if (filter === 'GARÇOM') return user.jobPreference === JobType.WAITER;
    if (filter === 'COZINHA') return user.jobPreference === JobType.KITCHEN;
    
    return true;
  });

  // --- ACTIONS ---

  const openModalForCreate = () => {
    setEditingId(null);
    setPreviewUrl(null);
    setUserSkills([]);
    resetForm();
    setActiveTab('DADOS');
    setIsModalOpen(true);
  };

  const openModalForEdit = (user: User) => {
    setEditingId(user.id);
    setPreviewUrl(user.imageUrl || null);
    
    // Parse skills from notes or mock
    const existingSkills = user.notes?.includes('Skills:') 
        ? user.notes.split('Skills:')[1].split(',').map(s => s.trim()) 
        : [];
    setUserSkills(existingSkills);

    setFormData({
      name: user.name,
      email: user.email,
      phone: user.phone,
      pixKey: user.pixKey,
      address: user.address,
      notes: user.notes?.split('Skills:')[0].trim() || user.notes,
      jobPreference: user.jobPreference
    });
    setActiveTab('DADOS');
    setIsModalOpen(true);
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const url = URL.createObjectURL(e.target.files[0]);
      setPreviewUrl(url);
    }
  };

  const handleAddSkill = () => {
      if (newSkill && !userSkills.includes(newSkill)) {
          setUserSkills([...userSkills, newSkill]);
          setNewSkill('');
      }
  };

  const handleRemoveSkill = (skill: string) => {
      setUserSkills(userSkills.filter(s => s !== skill));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Combine notes with skills for storage
    const combinedNotes = `${formData.notes || ''} ${userSkills.length > 0 ? 'Skills: ' + userSkills.join(', ') : ''}`.trim();

    if (editingId) {
      // Editar Existente
      const originalUser = localUsers.find(u => u.id === editingId);
      if (originalUser) {
        const updatedUser: User = {
          ...originalUser,
          name: formData.name || originalUser.name,
          email: formData.email,
          phone: formData.phone,
          pixKey: formData.pixKey,
          address: formData.address,
          notes: combinedNotes,
          jobPreference: formData.jobPreference,
          imageUrl: previewUrl || undefined,
          avatar: formData.name ? formData.name.substring(0, 2).toUpperCase() : originalUser.avatar
        };
        
        if (onUpdateUser) onUpdateUser(updatedUser);
        setLocalUsers(prev => prev.map(u => u.id === editingId ? updatedUser : u));
      }
    } else {
      // Criar Novo
      const newUser: User = {
        id: Math.random().toString(36).substr(2, 9),
        name: formData.name || 'Novo Usuário',
        role: UserRole.COLLABORATOR,
        avatar: formData.name ? formData.name.substring(0, 2).toUpperCase() : 'NU',
        imageUrl: previewUrl || undefined,
        rating: 0,
        status: 'ATIVO',
        jobPreference: formData.jobPreference || JobType.WAITER,
        email: formData.email,
        phone: formData.phone,
        pixKey: formData.pixKey,
        address: formData.address,
        notes: combinedNotes
      };
      onAddUser(newUser);
      setLocalUsers([newUser, ...localUsers]);
    }
    
    setIsModalOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setFormData({ 
      name: '', email: '', phone: '', pixKey: '', address: '', notes: '', jobPreference: JobType.WAITER 
    });
    setEditingId(null);
    setPreviewUrl(null);
    setUserSkills([]);
  };

  const toggleStatus = (userId: string) => {
    setLocalUsers(prev => prev.map(u => {
      if (u.id !== userId) return u;
      let newStatus: User['status'] = 'ATIVO';
      if (u.status === 'PENDENTE') newStatus = 'ATIVO';
      else if (u.status === 'ATIVO') newStatus = 'INATIVO';
      else newStatus = 'ATIVO';
      
      const updatedUser = { ...u, status: newStatus };
      if (onUpdateUser) onUpdateUser(updatedUser);
      return updatedUser;
    }));
  };

  const updateRating = (userId: string, newRating: number) => {
    setLocalUsers(prev => prev.map(u => {
      if (u.id !== userId) return u;
      const updatedUser = { ...u, rating: newRating };
      if (onUpdateUser) onUpdateUser(updatedUser);
      return updatedUser;
    }));
    setRatingModalId(null);
  };

  const openWhatsApp = (phone?: string) => {
    if (!phone) return;
    const cleanNum = phone.replace(/\D/g, '');
    const url = `https://wa.me/55${cleanNum}`;
    window.open(url, '_blank');
  };

  const inputStyle = "w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder:text-slate-400";
  const labelStyle = "block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1";
  
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-end items-center mb-2">
        <Button onClick={openModalForCreate} className="shadow-xl shadow-indigo-200 flex-shrink-0">
          <Icons.Add className="w-4 h-4 mr-2" />
          Novo Profissional
        </Button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide border-b border-slate-200">
          {/* RANKING FILTERS */}
          <div className="flex bg-slate-100 p-1 rounded-lg mr-4">
             {['TODOS', 'ELITE', 'VETERANO'].map(f => (
                <button
                   key={f}
                   onClick={() => setFilter(f)}
                   className={`px-3 py-1.5 text-[10px] font-bold rounded-md transition-all ${
                       filter === f 
                       ? 'bg-white text-indigo-600 shadow-sm' 
                       : 'text-slate-500 hover:text-slate-700'
                   }`}
                >
                    {f === 'ELITE' && <Icons.Crown className="w-3 h-3 inline mr-1" />}
                    {f}
                </button>
             ))}
          </div>

          {['GARÇOM', 'COZINHA', 'PENDENTE'].map(f => (
            <button 
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 text-xs font-bold whitespace-nowrap transition-colors border-b-2 
                ${filter === f 
                  ? 'border-indigo-600 text-indigo-600' 
                  : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
              {f}
            </button>
          ))}
      </div>

      {/* Team Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-visible">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/50 border-b border-slate-100">
              <tr>
                <th className="px-6 py-4 font-bold text-slate-400 text-xs uppercase tracking-wider">Profissional</th>
                <th className="px-6 py-4 font-bold text-slate-400 text-xs uppercase tracking-wider text-center">Nível</th>
                <th className="px-6 py-4 font-bold text-slate-400 text-xs uppercase tracking-wider text-center">Eventos</th>
                <th className="px-6 py-4 font-bold text-slate-400 text-xs uppercase tracking-wider text-center">Avaliação</th>
                <th className="px-6 py-4 font-bold text-slate-400 text-xs uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 font-bold text-slate-400 text-xs uppercase tracking-wider text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredUsers.length > 0 ? filteredUsers.map((user) => {
                const stats = getUserStats(user.id);
                const rank = getUserRank(user);

                return (
                <tr key={user.id} className="hover:bg-slate-50/80 transition-colors group">
                  
                  {/* Nome, Foto e Função */}
                  <td className="px-6 py-4">
                    <div className="flex items-center cursor-pointer" onClick={() => openModalForEdit(user)}>
                      <div className="w-10 h-10 rounded-full bg-slate-100 border-2 border-white shadow-sm overflow-hidden flex-shrink-0 mr-3 relative">
                         {user.imageUrl ? (
                           <img src={user.imageUrl} alt={user.name} className="w-full h-full object-cover" />
                         ) : (
                           <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-600 font-bold text-sm">
                             {user.avatar}
                           </div>
                         )}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{user.name}</p>
                        <div className="flex items-center mt-0.5 gap-1">
                           <span className="text-[10px] font-bold px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded border border-indigo-100 uppercase">
                             {user.jobPreference}
                           </span>
                           {user.notes && user.notes.includes('Skills') && (
                               <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                                   +Skills
                               </span>
                           )}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Rank Badge */}
                  <td className="px-6 py-4 text-center">
                    <div className="flex justify-center">
                        {getRankBadge(rank)}
                    </div>
                  </td>

                  {/* Performance Snapshot */}
                  <td className="px-6 py-4 text-center">
                    <div className="flex flex-col items-center">
                        <span className="font-bold text-slate-700">{stats.eventsParticipated}</span>
                    </div>
                  </td>

                  {/* Rating Clickable with Trend */}
                  <td className="px-6 py-4 relative text-center">
                    <div className="flex items-center justify-center gap-1">
                        <button 
                        onClick={() => setRatingModalId(user.id)}
                        className="inline-flex items-center justify-center group/stars hover:bg-slate-100 px-2 py-1 rounded transition-colors"
                        >
                        {user.rating && user.rating > 0 ? (
                            <>
                            <Icons.Star className="w-4 h-4 mr-1 fill-amber-400 text-amber-400" />
                            <span className="font-bold text-slate-700">{user.rating.toFixed(1)}</span>
                            </>
                        ) : (
                            <span className="text-xs text-slate-400 font-medium italic">--</span>
                        )}
                        </button>
                        {user.rating && user.rating > 0 && getTrendIcon(user.rating)}
                    </div>

                    {/* Mini Modal de Avaliação */}
                    {ratingModalId === user.id && (
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 z-20 bg-white p-2 rounded-lg shadow-xl border border-slate-100 flex items-center gap-1 animate-in zoom-in-95">
                        <button 
                          onClick={() => updateRating(user.id, 0)}
                          className="p-1 hover:bg-red-50 rounded text-slate-400 hover:text-red-500 mr-2 border-r border-slate-100 pr-2 transition-colors"
                        >
                          <Icons.Close className="w-3 h-3" />
                        </button>
                        {[1, 2, 3, 4, 5].map(star => (
                          <button 
                            key={star}
                            onClick={() => updateRating(user.id, star)}
                            className="p-0.5 hover:scale-110 transition-transform"
                          >
                            <Icons.Star 
                              className={`w-5 h-5 transition-colors ${
                                star <= (user.rating || 0) 
                                  ? 'fill-amber-400 text-amber-400' 
                                  : 'text-slate-200 fill-slate-50'
                              }`} 
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </td>

                  {/* Status Toggle */}
                  <td className="px-6 py-4">
                    <button 
                      onClick={() => toggleStatus(user.id)}
                      className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border transition-all active:scale-95 cursor-pointer hover:shadow-sm w-24 text-center
                        ${user.status === 'ATIVO' ? 'bg-emerald-100 text-emerald-700 border-emerald-200 hover:bg-emerald-200' : 
                          user.status === 'PENDENTE' ? 'bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-200' : 
                          'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'}`}
                    >
                      {user.status}
                    </button>
                  </td>

                  {/* Ações */}
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {user.phone && (
                        <button 
                          onClick={() => openWhatsApp(user.phone)}
                          className="p-2 text-[#25D366] hover:bg-green-50 rounded-lg transition-colors mr-1"
                          title="Conversar no WhatsApp"
                        >
                          <Icons.WhatsApp className="w-4 h-4 fill-current" />
                        </button>
                      )}
                      <button 
                        onClick={() => openModalForEdit(user)}
                        className="text-xs font-bold text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded transition-colors mr-2"
                      >
                        Ver Perfil
                      </button>
                      <button 
                        onClick={() => onDeleteUser(user.id)}
                        className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Icons.Delete className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              )}) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center text-slate-400">
                      <Icons.People className="w-12 h-12 mb-3 opacity-20" />
                      <p className="text-sm">Nenhum colaborador encontrado com este filtro.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

       {/* --- DETAILED PROFILE MODAL --- */}
       {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 transition-all">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl h-[90vh] flex flex-col animate-in zoom-in-95 border border-slate-100 overflow-hidden">
             
             {/* Modal Header */}
             <div className="p-6 bg-slate-900 text-white flex justify-between items-start">
                 <div className="flex items-center gap-4">
                     <div className="relative group cursor-pointer">
                        <div className="w-20 h-20 rounded-full border-4 border-white/20 overflow-hidden bg-slate-800 flex items-center justify-center">
                            {previewUrl ? <img src={previewUrl} className="w-full h-full object-cover"/> : <span className="text-2xl font-bold">{formData.name?.substring(0,2).toUpperCase() || 'NU'}</span>}
                        </div>
                        <input type="file" onChange={handleImageChange} className="absolute inset-0 opacity-0 cursor-pointer" />
                     </div>
                     <div>
                         <h2 className="text-2xl font-bold">{formData.name || 'Novo Profissional'}</h2>
                         <div className="flex items-center gap-2 text-indigo-200 text-sm mt-1">
                            {/* Rank Badge no Header do Perfil */}
                            {editingId && getRankBadge(getUserRank(localUsers.find(u => u.id === editingId)!))}
                            <span className="w-1 h-1 bg-indigo-400 rounded-full"></span>
                            <span>{formData.jobPreference}</span>
                            <span className="w-1 h-1 bg-indigo-400 rounded-full"></span>
                            <span className={`${formData.email ? '' : 'italic opacity-50'}`}>{formData.email || 'Sem email'}</span>
                         </div>
                     </div>
                 </div>
                 <button onClick={() => setIsModalOpen(false)} className="bg-white/10 hover:bg-white/20 p-2 rounded-full text-white transition-colors">
                     <Icons.Close className="w-5 h-5" />
                 </button>
             </div>

             {/* Navigation Tabs */}
             <div className="flex border-b border-slate-200 bg-slate-50 px-6">
                 {[
                     { id: 'DADOS', label: 'Dados Pessoais', icon: Icons.People },
                     { id: 'FINANCEIRO', label: 'Financeiro & Pagamentos', icon: Icons.Wallet },
                     { id: 'PERFORMANCE', label: 'Histórico & Performance', icon: Icons.TrendingUp },
                 ].map(tab => (
                     <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`flex items-center px-6 py-4 text-sm font-bold border-b-2 transition-colors gap-2 ${activeTab === tab.id ? 'border-indigo-600 text-indigo-600 bg-white' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                     >
                         <tab.icon className="w-4 h-4" /> {tab.label}
                     </button>
                 ))}
             </div>

             {/* Modal Body */}
             <div className="flex-1 overflow-y-auto p-8 bg-white custom-scrollbar">
                 
                 {/* TAB: DADOS */}
                 {activeTab === 'DADOS' && (
                    <form id="teamForm" onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-4">
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-2">Informações Básicas</h4>
                            <div>
                                <label className={labelStyle}>Nome Completo</label>
                                <input required className={inputStyle} value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={labelStyle}>Função Principal</label>
                                    <select className={inputStyle} value={formData.jobPreference} onChange={e => setFormData({...formData, jobPreference: e.target.value as JobType})}>
                                        {Object.values(JobType).map(r => <option key={r} value={r}>{r}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelStyle}>Celular / WhatsApp</label>
                                    <input required className={inputStyle} value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} placeholder="(11) 99999-9999" />
                                </div>
                            </div>
                            <div>
                                <label className={labelStyle}>Email</label>
                                <input type="email" className={inputStyle} value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
                            </div>
                            <div>
                                <label className={labelStyle}>Endereço</label>
                                <input className={inputStyle} value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} />
                            </div>
                        </div>

                        <div className="space-y-4">
                            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-2">Habilidades & Detalhes</h4>
                            
                            {/* Skills Tag Input */}
                            <div>
                                <label className={labelStyle}>Tags / Habilidades</label>
                                <div className="flex gap-2 mb-2">
                                    <input 
                                        className={inputStyle} 
                                        placeholder="Ex: Bilingue, Líder..." 
                                        value={newSkill}
                                        onChange={e => setNewSkill(e.target.value)}
                                        onKeyPress={e => e.key === 'Enter' && (e.preventDefault(), handleAddSkill())}
                                    />
                                    <Button type="button" onClick={handleAddSkill} size="sm">Adicionar</Button>
                                </div>
                                <div className="flex flex-wrap gap-2 min-h-[40px] p-2 bg-slate-50 rounded-lg border border-slate-100">
                                    {userSkills.map(skill => (
                                        <span key={skill} className="text-xs bg-indigo-100 text-indigo-700 px-2 py-1 rounded-full flex items-center gap-1">
                                            {skill}
                                            <button type="button" onClick={() => handleRemoveSkill(skill)} className="hover:text-indigo-900"><Icons.Close className="w-3 h-3"/></button>
                                        </span>
                                    ))}
                                    {userSkills.length === 0 && <span className="text-xs text-slate-400 italic">Nenhuma skill adicionada.</span>}
                                </div>
                            </div>

                            <div>
                                <label className={labelStyle}>Chave PIX</label>
                                <div className="relative">
                                    <Icons.Wallet className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                                    <input className={`${inputStyle} pl-9`} value={formData.pixKey} onChange={e => setFormData({...formData, pixKey: e.target.value})} placeholder="CPF/Email/Tel" />
                                </div>
                            </div>

                            <div>
                                <label className={labelStyle}>Observações Internas</label>
                                <textarea className={inputStyle} rows={3} value={formData.notes} onChange={e => setFormData({...formData, notes: e.target.value})} placeholder="Notas sobre comportamento, restrições, etc." />
                            </div>
                        </div>
                    </form>
                 )}

                 {/* TAB: FINANCEIRO */}
                 {activeTab === 'FINANCEIRO' && editingId && (
                     <div className="space-y-6">
                         <div className="grid grid-cols-3 gap-6">
                            <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100">
                                <p className="text-xs text-emerald-600 font-bold uppercase mb-1">Total Pago (Histórico)</p>
                                <h3 className="text-2xl font-bold text-emerald-700">R$ {getUserStats(editingId).totalEarnings.toLocaleString()}</h3>
                            </div>
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                                <p className="text-xs text-slate-500 font-bold uppercase mb-1">Média por Evento</p>
                                <h3 className="text-2xl font-bold text-slate-700">R$ 150,00</h3>
                            </div>
                            <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                                <p className="text-xs text-indigo-600 font-bold uppercase mb-1">Último Pagamento</p>
                                <h3 className="text-2xl font-bold text-indigo-700">15/07/2024</h3>
                            </div>
                         </div>

                         <div>
                             <h4 className="font-bold text-slate-800 mb-4">Evolução de Ganhos (Últimos 6 Meses)</h4>
                             <div className="h-64 bg-white border border-slate-100 rounded-xl p-4">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={getPaymentHistory(editingId)}>
                                        <XAxis dataKey="month" axisLine={false} tickLine={false} />
                                        <Tooltip cursor={{fill: '#f1f5f9'}} />
                                        <Bar dataKey="amount" fill="#6366f1" radius={[4,4,0,0]} barSize={40} />
                                    </BarChart>
                                </ResponsiveContainer>
                             </div>
                         </div>
                     </div>
                 )}
                 {activeTab === 'FINANCEIRO' && !editingId && (
                     <div className="flex items-center justify-center h-full text-slate-400">Salve o usuário primeiro para ver dados financeiros.</div>
                 )}

                 {/* TAB: PERFORMANCE */}
                 {activeTab === 'PERFORMANCE' && editingId && (
                     <div className="space-y-8">
                        <div className="flex items-center gap-6">
                            <div className="flex-1">
                                <h4 className="font-bold text-slate-800 mb-6">Métricas Operacionais</h4>
                                <div className="space-y-4">
                                    <div>
                                        <div className="flex justify-between text-sm mb-1">
                                            <span className="text-slate-600">Assiduidade (Presença confirmada)</span>
                                            <span className="font-bold text-slate-900">100%</span>
                                        </div>
                                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                            <div className="h-full bg-emerald-500 w-full"></div>
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex justify-between text-sm mb-1">
                                            <span className="text-slate-600">Pontualidade (Check-in no horário)</span>
                                            <span className="font-bold text-slate-900">{getUserStats(editingId).reliability}%</span>
                                        </div>
                                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                            <div className="h-full bg-indigo-500" style={{ width: `${getUserStats(editingId).reliability}%` }}></div>
                                        </div>
                                    </div>
                                    <div>
                                        <div className="flex justify-between text-sm mb-1">
                                            <span className="text-slate-600">Avaliação Média dos Gestores</span>
                                            <span className="font-bold text-slate-900">{localUsers.find(u => u.id === editingId)?.rating?.toFixed(1) || 0}/5.0</span>
                                        </div>
                                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                            <div className="h-full bg-amber-400" style={{ width: `${((localUsers.find(u => u.id === editingId)?.rating || 0) / 5) * 100}%` }}></div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            
                            {/* Visual Badge Area */}
                            <div className="w-1/3 bg-slate-50 p-6 rounded-xl border border-slate-100 text-center">
                                <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-3 shadow-sm text-4xl overflow-hidden">
                                   {getUserRank(localUsers.find(u => u.id === editingId)!) === 'ELITE' ? '👑' : 
                                    getUserRank(localUsers.find(u => u.id === editingId)!) === 'VETERANO' ? '⭐' : '🌱'}
                                </div>
                                <h4 className="font-bold text-slate-800">
                                   Nível: {getUserRank(localUsers.find(u => u.id === editingId)!)}
                                </h4>
                                <p className="text-xs text-slate-500 mt-2">
                                    {getUserRank(localUsers.find(u => u.id === editingId)!) === 'ELITE' 
                                     ? 'Este colaborador está entre os melhores do buffet.' 
                                     : 'Continue avaliando para subir de nível.'}
                                </p>
                            </div>
                        </div>

                        <div>
                            <h4 className="font-bold text-slate-800 mb-3">Histórico de Eventos Recentes</h4>
                            <div className="border border-slate-100 rounded-xl overflow-hidden">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-slate-50 text-slate-500 font-bold text-xs uppercase">
                                        <tr>
                                            <th className="px-4 py-3">Data</th>
                                            <th className="px-4 py-3">Evento</th>
                                            <th className="px-4 py-3">Função</th>
                                            <th className="px-4 py-3 text-right">Avaliação</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-50">
                                        <tr>
                                            <td className="px-4 py-3 text-slate-500">15/07/2024</td>
                                            <td className="px-4 py-3 font-medium">Casamento Villa Real</td>
                                            <td className="px-4 py-3 text-slate-600">Garçom</td>
                                            <td className="px-4 py-3 text-right text-amber-500 font-bold">5.0 ★</td>
                                        </tr>
                                        <tr>
                                            <td className="px-4 py-3 text-slate-500">20/06/2024</td>
                                            <td className="px-4 py-3 font-medium">Aniversário Infantil</td>
                                            <td className="px-4 py-3 text-slate-600">Garçom</td>
                                            <td className="px-4 py-3 text-right text-amber-500 font-bold">4.5 ★</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                     </div>
                 )}
             </div>

             {/* Footer Actions */}
             <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-between items-center">
                {activeTab === 'DADOS' ? (
                    <>
                        <Button variant="ghost" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
                        <Button type="submit" form="teamForm">
                            {editingId ? 'Salvar Alterações' : 'Cadastrar Profissional'}
                        </Button>
                    </>
                ) : (
                    <Button onClick={() => setIsModalOpen(false)} className="ml-auto">Fechar Visualização</Button>
                )}
             </div>

          </div>
        </div>
      )}
    </div>
  );
};
