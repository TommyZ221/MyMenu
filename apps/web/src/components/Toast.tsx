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
          className={`${typeStyles[toast.type]} text-white px-5 py-3 rounded-xl shadow-lg text-sm max-w-sm animate-slide-up`}
          onClick={() => dismissToast(toast.id)}
          role="alert"
        >
          {toast.message}
        </div>
      ))}

      <style>{`
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .animate-slide-up {
          animation: slide-up 0.25s ease-out;
        }
      `}</style>
    </div>
  );
}
