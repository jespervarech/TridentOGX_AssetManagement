import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Search, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/lib/supabase';

export function Header() {
  const { appUser, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [serialQuery, setSerialQuery] = useState('');
  const [tracking, setTracking] = useState(false);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const handleTrackBySerial = async (e: React.FormEvent) => {
    e.preventDefault();

    const query = serialQuery.trim();
    if (!query) return;

    setTracking(true);
    try {
      const { data, error } = await supabase
        .from('assets')
        .select('id, serial_number')
        .ilike('serial_number', query)
        .limit(1)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        const { data: partialData, error: partialError } = await supabase
          .from('assets')
          .select('id, serial_number')
          .ilike('serial_number', `%${query}%`)
          .limit(1)
          .maybeSingle();

        if (partialError) throw partialError;

        if (!partialData) {
          toast({
            title: 'Asset not found',
            description: `No machine found with serial number "${query}".`,
            variant: 'destructive',
          });
          return;
        }

        navigate(`/assets/${partialData.id}`);
        return;
      }

      navigate(`/assets/${data.id}`);
    } catch (error: any) {
      toast({
        title: 'Search error',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setTracking(false);
    }
  };

  return (
    <header className="flex h-16 items-center justify-between border-b bg-card px-6">
      <div className="flex flex-1 items-center gap-4">
        <form onSubmit={handleTrackBySerial} className="relative w-96">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Track machine by serial number..."
            className="pl-10"
            value={serialQuery}
            onChange={(e) => setSerialQuery(e.target.value)}
            disabled={tracking}
          />
        </form>
      </div>

      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="h-5 w-5" />
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2">
              <Avatar className="h-8 w-8">
                <AvatarImage src={appUser?.avatar_url || undefined} />
                <AvatarFallback>{appUser ? getInitials(appUser.name) : 'U'}</AvatarFallback>
              </Avatar>
              <div className="text-left">
                <div className="text-sm font-medium">{appUser?.name || 'User'}</div>
                <div className="text-xs text-muted-foreground">{appUser?.role || 'Guest'}</div>
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>{appUser?.email}</DropdownMenuItem>
            <DropdownMenuItem>
              Role: <span className="ml-auto font-medium">{appUser?.role}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
