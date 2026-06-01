import { Route, Routes, Link } from 'react-router-dom';

function Home() {
  return (
    <div className="min-h-screen bg-primary-50 p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-4xl font-bold text-primary-800 mb-2">MyMenu</h1>
        <p className="text-primary-700 mb-6">今天吃什么？让 MyMenu 帮你决定</p>
        <div className="grid grid-cols-2 gap-4">
          <Link
            to="/recipes"
            className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition"
          >
            <h2 className="text-lg font-semibold text-primary-800">菜谱库</h2>
            <p className="text-sm text-gray-600 mt-1">管理你的家常菜</p>
          </Link>
          <Link
            to="/menus"
            className="bg-white rounded-lg p-6 shadow-sm hover:shadow-md transition"
          >
            <h2 className="text-lg font-semibold text-primary-800">菜单</h2>
            <p className="text-sm text-gray-600 mt-1">生成周菜单 + 采购清单</p>
          </Link>
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="*" element={<div className="p-8">页面不存在</div>} />
    </Routes>
  );
}

export default App;
