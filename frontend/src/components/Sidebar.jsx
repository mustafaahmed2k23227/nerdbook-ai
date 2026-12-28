import { Link, useLocation } from 'react-router-dom';

export default function Sidebar() {
  const location = useLocation();

  
  const navItems = [
    { name: 'Documents', path: '/dashboard', icon: '📄' },
    { name: 'Analytics', path: '/analytics', icon: '📊' },
    { name: 'Planner', path: '/planner', icon: '📅' },
    { name: 'Dry Run', path: '/dryrun', icon: '💻' },
    { name: 'Profile', path: '/profile', icon: '👤' },
  ];

  return (
    <>
      {/* DESKTOP SIDEBAR (Hidden on mobile) */}
      <div className="hidden md:flex w-64 bg-gray-900 text-white min-h-screen flex-col">
        <div className="p-6 text-2xl font-bold text-blue-400 border-b border-gray-800">
          NerdBook AI
        </div>
        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item) => (
            <Link
              key={item.name}
              to={item.path}
              className={`block px-4 py-3 rounded-lg transition-colors ${
                location.pathname === item.path
                  ? 'bg-blue-600 text-white'
                  : 'hover:bg-gray-800 text-gray-300'
              }`}
            >
              <span className="mr-3">{item.icon}</span>
              {item.name}
            </Link>
          ))}
        </nav>
        
      </div>

      {/* MOBILE BOTTOM NAV (Hidden on desktop) */}
      <div className="md:hidden fixed bottom-0 w-full bg-gray-900 text-white flex justify-around p-2 border-t border-gray-800 z-50">
        {navItems.map((item) => (
          <Link
            key={item.name}
            to={item.path}
            className={`flex flex-col items-center p-2 text-xs ${
              location.pathname === item.path ? 'text-blue-400' : 'text-gray-400'
            }`}
          >
            <span className="text-xl mb-1">{item.icon}</span>
            {item.name}
          </Link>
        ))}
        
      </div>
    </>
  );
}