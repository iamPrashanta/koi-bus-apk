import React from 'react';
import { RealDevice } from '../types';
import { Cpu, CheckCircle, AlertOctagon, Bus as BusIcon } from 'lucide-react';

interface DevicesPanelProps {
  devices: RealDevice[];
}

export default function DevicesPanel({ devices }: DevicesPanelProps) {
  if (devices.length === 0) {
    return (
      <div className="glass-panel rounded-2xl p-12 border border-zinc-200 dark:border-white/5 text-center">
        <Cpu className="w-8 h-8 text-zinc-400 dark:text-gray-600 mx-auto mb-3" />
        <p className="text-sm text-zinc-500 dark:text-gray-400">No telemetry devices registered for this operator yet.</p>
      </div>
    );
  }

  const activeCount = devices.filter((d) => d.isActive).length;
  const inactiveCount = devices.length - activeCount;

  return (
    <div className="space-y-6">
      {/* Top statistics section — real counts only */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-panel p-4 rounded-xl flex items-center space-x-4">
          <div className="p-3 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 rounded-xl">
            <CheckCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-display font-bold text-zinc-900 dark:text-white">{activeCount}</h3>
            <p className="text-xs text-zinc-500 dark:text-gray-400">Active Devices</p>
          </div>
        </div>

        <div className="glass-panel p-4 rounded-xl flex items-center space-x-4">
          <div className="p-3 bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 rounded-xl">
            <AlertOctagon className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-xl font-display font-bold text-zinc-900 dark:text-white">{inactiveCount}</h3>
            <p className="text-xs text-zinc-500 dark:text-gray-400">Inactive Devices</p>
          </div>
        </div>
      </div>

      {/* Grid of Devices */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {devices.map((device) => (
          <div
            key={device.id}
            className="glass-panel rounded-xl p-5 border border-zinc-200 dark:border-white/5 flex items-center justify-between"
          >
            <div>
              <h3 className="text-sm font-display font-bold text-zinc-900 dark:text-white font-mono">{device.serialNumber}</h3>
              <p className="text-[10px] font-mono text-zinc-500 dark:text-gray-400 mt-1 flex items-center gap-1.5">
                <BusIcon className="w-3 h-3" />
                {device.bus ? device.bus.registrationNumber : 'Unassigned'}
              </p>
            </div>

            <span
              className={`px-2 py-0.5 text-[9px] font-mono font-bold rounded border ${
                device.isActive
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
              }`}
            >
              {device.isActive ? 'ACTIVE' : 'INACTIVE'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
