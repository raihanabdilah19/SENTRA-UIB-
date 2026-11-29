import React, { useState } from 'react';
import { Server, Radio, Copy, Check, ArrowRight, Users } from 'lucide-react';
import { Banner } from '../components/Banner';
import { MetricCards } from '../components/MetricCards';
import { FinanceChart } from '../components/FinanceChart';
import { AgendaCard } from '../components/AgendaCard';
import { QuickMenu } from '../components/QuickMenu';
import { useApp } from '../context/AppContext';
import { toMillisSafe } from '../services/serverClientSync';

export const DashboardView: React.FC = () => {
  const { state, serverClients, setCurrentTab, showToast } = useApp();
  const [copied, setCopied] = useState(false);

  const isServerMode = (state.currentUser.accountMode || 'client') === 'server';
  const serverCode = state.currentUser.serverCode || '';

  const handleCopy = async () => {
    if (!serverCode) return;
    try {
      await navigator.clipboard.writeText(serverCode);
      setCopied(true);
      showToast('Kode Server Disalin', `Bagikan kode "${serverCode}" ke akun Client.`, 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Kode Server', `Kode Server Anda: ${serverCode}`, 'info');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-10 sm:pb-12 animate-in fade-in duration-200">
      {/* Server Live Monitor Panel for mpm_uib */}
      {isServerMode && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 dark:border-blue-900/60 p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Monitor Server — Data &amp; Unggahan Masuk dari Client
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                    <Radio className="w-3 h-3 animate-pulse" /> Real-Time
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Akun Server Pusat (<span className="font-mono font-bold text-blue-600 dark:text-blue-400">{serverCode || 'MPM-UIB'}</span>) •{' '}
                  <strong>{serverClients.length}</strong> Client aktif mengirim unggahan
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>Salin Kode</span>
              </button>
              <button
                type="button"
                onClick={() => setCurrentTab('server-monitor')}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <span>Buka Rekap Dashboard Per Client</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {serverClients.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
              {serverClients.slice(0, 6).map((feed) => {
                const totalSurat = (feed.suratMasuk?.length || 0) + (feed.suratKeluar?.length || 0);
                const totalPropLpj = feed.proposalLpj?.length || 0;
                const totalLainnya =
                  (feed.dokumen?.length || 0) +
                  (feed.transaksi?.length || 0) +
                  (feed.agenda?.length || 0) +
                  (feed.kejadianPenting?.length || 0);
                return (
                  <button
                    key={feed.clientKey}
                    type="button"
                    onClick={() => setCurrentTab('server-monitor')}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-blue-50/60 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/60 flex flex-col gap-1.5 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                        <Users className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                        <span className="truncate">{feed.clientName}</span>
                      </p>
                      <span className="text-[10px] font-mono tabular-nums text-slate-400 shrink-0">
                        {toMillisSafe(feed.updatedAt)
                          ? new Date(toMillisSafe(feed.updatedAt)).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Baru'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate w-full">
                      {feed.lastAction || 'Mengirim pembaruan data'}
                    </p>
                    <p className="text-[10.5px] font-mono tabular-nums text-blue-600 dark:text-blue-400 font-semibold">
                      {totalSurat} surat · {totalPropLpj} prop/LPJ · {totalLainnya} arsip/kas/agenda
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-xl px-3 py-2 border border-dashed border-slate-200 dark:border-slate-700">
              Setiap kali akun Client lain mengunggah surat, arsip, proposal, LPJ, keuangan, atau agenda dari sidebar, hasilnya langsung tampil di sini secara otomatis.
            </p>
          )}
        </div>
      )}

      {/* 1. Welcome Banner */}
      <Banner />

      {/* 2. Top Statistic Metric Cards */}
      <MetricCards />

      {/* 3. Middle Row: Finance Line Chart + Agenda Terdekat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <div className="lg:col-span-7">
          <FinanceChart />
        </div>
        <div className="lg:col-span-5">
          <AgendaCard />
        </div>
      </div>

      {/* 4. Menu Cepat */}
      <div>
        <QuickMenu />
      </div>
    </div>
  );
};
