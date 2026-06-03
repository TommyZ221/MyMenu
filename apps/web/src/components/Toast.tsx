import { useUIStore } from '../stores/ui.store';

const typeStyles: Record<string, string> = {
  success: 'bg-green-500',
  error: 'bg-red-500',
  info: 'bg-[#0071e3]',
};

export default function Toast() {
  const { toasts, dismissToast } = useUIStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`${typeStyles[toast.type]} text-white px-4 py-3 rounded-xl shadow-lg text-sm max-w-sm animate-slide-up flex items-center gap-3`}
          role="alert"
        >
          <span className="flex-1">{toast.message}</span>
          <button
            onClick={() => dismissToast(toast.id)}
            onKeyDown={(e) => e.key === 'Enter' && dismissToast(toast.id)}
            className="text-white/80 hover:text-white transition-colors text-base leading-none"
            aria-label="关闭通知"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
