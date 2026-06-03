interface HeroButtonProps {
  onClick: () => void;
  loading: boolean;
  hasMenu: boolean;
}

export default function HeroButton({ onClick, loading, hasMenu }: HeroButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="inline-flex items-center justify-center h-16 px-10 rounded-full bg-[#0071e3] text-white text-lg font-semibold hover:bg-[#0077ed] active:bg-[#006edb] transition-all shadow-md hover:shadow-lg disabled:opacity-60 disabled:cursor-not-allowed"
    >
      {loading ? (
        <>
          <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
          正在为你搭配...
        </>
      ) : hasMenu ? (
        '🔄 换一批'
      ) : (
        '🔍 帮我决定！'
      )}
    </button>
  );
}
