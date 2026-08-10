"use client";
import React from 'react';
import { CheckCircle2, XCircle, X } from 'lucide-react';
import { useToast } from '@/stores/useToast';

export default function ToastContainer() {
  const { toasts, dismiss } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2.5 max-w-sm w-full">
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        return (
          <div
            key={toast.id}
            className={`rounded-xl border px-4 py-3 flex items-start gap-3 shadow-lg animate-fade-in bg-white dark:bg-zinc-900 ${
              isSuccess ? 'border-emerald-500/30' : 'border-red-500/30'
            }`}
          >
            {isSuccess ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            )}
            <p className="text-xs text-zinc-700 dark:text-gray-200 flex-1">{toast.message}</p>
            <button
              onClick={() => dismiss(toast.id)}
              className="text-zinc-400 dark:text-gray-500 hover:text-zinc-900 dark:hover:text-white transition shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
