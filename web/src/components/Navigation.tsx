import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FlaskConical, LayoutDashboard, Upload, User, LogOut, UserPlus } from 'lucide-react';

export function Navigation() {
  const { isAuthenticated, user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    window.location.href = '/';
  };

  if (!isAuthenticated) {
    return null;
  }

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/main', label: 'Analyze', icon: Upload },
    { path: '/profile', label: 'Profile', icon: User },
  ];

  return (
    <header className="sticky top-0 z-50 w-full bg-secondary text-secondary-foreground border-b border-white/10">
      <div className="container mx-auto flex h-14 items-center justify-between px-4 md:px-6">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-primary text-primary-foreground">
              <FlaskConical className="h-4 w-4" data-testid="icon-home-logo" />
            </div>
            <span className="font-display font-bold tracking-tight text-base text-[#FAF9F6]" data-testid="text-app-name">
              CHEMIZER<span className="text-primary">.</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-1.5 rounded-sm px-2.5 sm:px-3 py-1.5 font-mono text-[11px] sm:text-xs uppercase tracking-wider transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-primary text-primary-foreground font-semibold'
                      : 'text-neutral-300 hover:bg-white/10 hover:text-[#FAF9F6]'
                  }`}
                  data-testid={`link-${item.label.toLowerCase()}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user?.is_guest && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/auth/signup')}
              className="hidden sm:inline-flex border-white/15 bg-white/5 text-[#FAF9F6] hover:bg-white/10 hover:text-white font-mono text-xs uppercase tracking-wider"
            >
              <UserPlus className="h-3.5 w-3.5 mr-1.5 text-primary" />
              Save Account
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="gap-2 rounded-sm text-neutral-200 hover:bg-white/10 hover:text-white"
                data-testid="button-user-menu"
              >
                <User className="h-4 w-4 text-primary" />
                <span className="hidden sm:inline text-xs font-mono uppercase tracking-wider">
                  {user?.full_name || user?.username}
                </span>
                {user?.is_guest && (
                  <span className="rounded-sm bg-primary/20 border border-primary/40 px-1.5 py-0.5 text-[10px] font-mono font-semibold uppercase tracking-widest text-primary">
                    Guest
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel data-testid="text-user-info">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{user?.full_name || user?.username}</p>
                  <p className="text-xs leading-none text-muted-foreground font-mono">
                    {user?.is_guest ? 'Guest Session' : user?.email}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/profile" data-testid="link-profile-menu">
                  <User className="mr-2 h-4 w-4" />
                  Profile Settings
                </Link>
              </DropdownMenuItem>
              {user?.is_guest && (
                <DropdownMenuItem asChild>
                  <Link to="/auth/login">
                    <UserPlus className="mr-2 h-4 w-4" />
                    Sign In to Account
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive" data-testid="button-logout">
                <LogOut className="mr-2 h-4 w-4" />
                {user?.is_guest ? 'Exit Guest Session' : 'Log out'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
