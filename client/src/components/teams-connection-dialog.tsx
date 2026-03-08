
import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Smartphone, Wifi, WifiOff, QrCode } from 'lucide-react';
import { useTeamsSync } from './teams-sync-provider';
import { useToast } from '@/hooks/use-toast';

interface TeamsConnectionDialogProps {
  children: React.ReactNode;
}

export function TeamsConnectionDialog({ children }: TeamsConnectionDialogProps) {
  const [teamCode, setTeamCode] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const { isTeamsConnected, connectToTeams, disconnectFromTeams } = useTeamsSync();
  const { toast } = useToast();

  const handleConnect = () => {
    if (teamCode.trim()) {
      connectToTeams(teamCode.trim().toUpperCase());
      setIsOpen(false);
      setTeamCode('');
    }
  };

  const handleDisconnect = () => {
    disconnectFromTeams();
    setIsOpen(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {children}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" />
            inBonaire Teams Connection
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="flex items-center justify-center p-4 border rounded-lg">
            {isTeamsConnected ? (
              <div className="text-center space-y-2">
                <Wifi className="h-8 w-8 text-green-500 mx-auto" />
                <Badge variant="default" className="bg-green-500">
                  Connected to Teams
                </Badge>
                <p className="text-sm text-muted-foreground">
                  Real-time sync is active
                </p>
              </div>
            ) : (
              <div className="text-center space-y-2">
                <WifiOff className="h-8 w-8 text-gray-400 mx-auto" />
                <Badge variant="outline">
                  Not Connected
                </Badge>
                <p className="text-sm text-muted-foreground">
                  Enter your Teams code to connect
                </p>
              </div>
            )}
          </div>

          {!isTeamsConnected ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="teamCode">Team Code</Label>
                <Input
                  id="teamCode"
                  placeholder="Enter 6-digit code (e.g., ABC123)"
                  value={teamCode}
                  onChange={(e) => setTeamCode(e.target.value.toUpperCase())}
                  maxLength={6}
                />
                <p className="text-xs text-muted-foreground">
                  Get this code from your inBonaire Teams app
                </p>
              </div>

              <div className="flex gap-2">
                <Button onClick={handleConnect} disabled={!teamCode.trim()} className="flex-1">
                  Connect to Teams
                </Button>
                <Button variant="outline" size="icon" onClick={() => {
                  toast({
                    title: 'QR Scanner',
                    description: 'QR Scanner coming soon. Please enter the code manually.',
                  });
                }}>
                  <QrCode className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-3 bg-green-50 dark:bg-green-950 rounded-lg">
                <h4 className="font-medium text-green-800 dark:text-green-200 mb-2">
                  Teams Features Active:
                </h4>
                <ul className="text-sm text-green-700 dark:text-green-300 space-y-1">
                  <li>• Real-time order notifications</li>
                  <li>• Inventory sync alerts</li>
                  <li>• Team messaging</li>
                  <li>• Business status updates</li>
                </ul>
              </div>
              
              <Button onClick={handleDisconnect} variant="destructive" className="w-full">
                Disconnect from Teams
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
