import React, { useState } from 'react';
import { Compass, Loader2 } from 'lucide-react';

const OPERATOR_TYPES = ['WBTC', 'CSTC', 'SBSTC', 'NBSTC', 'PRIVATE'] as const;

interface OperatorSetupCardProps {
  onCreate: (data: { code: string; name: string; type: string }) => Promise<void>;
}

/**
 * Shown in place of the dashboard when the logged-in BUS_OWNER has no
 * Operator linked yet. Signup never sets User.operatorId — there was
 * previously no way at all to get past this, blocking every downstream
 * fleet workflow (routes, buses, dispatch).
 */
export default function OperatorSetupCard({ onCreate }: OperatorSetupCardProps) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<string>('PRIVATE');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onCreate({ code, name, type });
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to create operator');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-[70vh] p-6 animate-fade-in">
      <form
        onSubmit={handleSubmit}
        className="glass-panel rounded-2xl p-6 border border-zinc-200 dark:border-white/10 w-full max-w-md space-y-5"
      >
        <div className="flex items-center gap-3 border-b border-zinc-200 dark:border-white/5 pb-4">
          <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-emerald-500 shadow-md shrink-0">
            <Compass className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-sm font-display font-bold text-zinc-900 dark:text-white">Set Up Your Operator</h2>
            <p className="text-[11px] text-zinc-500 dark:text-gray-400">One-time step before routes, buses, and dispatch are available.</p>
          </div>
        </div>

        <div className="space-y-3.5">
          <div className="space-y-1.5">
            <label className="text-[10px] font-mono text-zinc-500 dark:text-gray-400 uppercase tracking-wider">Operator code</label>
            <input
              type="text"
              required
              placeholder="e.g. KOI-01"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full p-2 bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-300 dark:border-white/10 rounded-md text-xs text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-gray-600 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-mono text-zinc-500 dark:text-gray-400 uppercase tracking-wider">Operator name</label>
            <input
              type="text"
              required
              placeholder="e.g. Koi Bus Transit Co."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full p-2 bg-black/[0.02] dark:bg-white/[0.02] border border-zinc-300 dark:border-white/10 rounded-md text-xs text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-gray-600 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-mono text-zinc-500 dark:text-gray-400 uppercase tracking-wider">Operator type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full p-2 bg-zinc-100 dark:bg-[#0a0a0c] border border-zinc-300 dark:border-white/10 rounded-md text-xs text-zinc-900 dark:text-white focus:outline-none"
            >
              {OPERATOR_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          {error && <p className="text-xs text-red-500 dark:text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs tracking-wider rounded-lg transition shadow-md flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            CREATE OPERATOR
          </button>
        </div>
      </form>
    </div>
  );
}
