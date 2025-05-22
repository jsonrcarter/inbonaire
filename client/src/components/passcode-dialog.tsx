import React, { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Lock } from 'lucide-react';

interface PasscodeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  title?: string;
  description?: string;
  passcode?: string; // For demo purposes, allows setting a custom passcode
}

// Default passcode for demo purposes (normally this would be secure and server-validated)
const DEFAULT_PASSCODE = '123456';

export function PasscodeDialog({ 
  open, 
  onOpenChange, 
  onSuccess, 
  title = "Enter Admin Passcode", 
  description = "Please enter the passcode to continue",
  passcode = DEFAULT_PASSCODE
}: PasscodeDialogProps) {
  const [inputPasscode, setInputPasscode] = useState('');
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);

  const handleVerify = () => {
    if (inputPasscode === passcode) {
      setInputPasscode('');
      setError('');
      setAttempts(0);
      onOpenChange(false);
      onSuccess();
    } else {
      setAttempts(prev => prev + 1);
      setError(`Invalid passcode. ${3 - attempts} attempts remaining.`);
      
      // Lock after 3 failed attempts (in a real app, this would be more sophisticated)
      if (attempts >= 2) {
        setError('Too many failed attempts. Please try again later.');
        setTimeout(() => {
          onOpenChange(false);
          setInputPasscode('');
          setAttempts(0);
        }, 2000);
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleVerify();
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-background">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4" />
            {title}
          </DialogTitle>
          <DialogDescription>
            {description}
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex flex-col gap-4 py-4">
          <Input
            type="password"
            placeholder="Enter passcode"
            value={inputPasscode}
            onChange={(e) => {
              setInputPasscode(e.target.value);
              if (error) setError('');
            }}
            onKeyDown={handleKeyDown}
            className={error ? "border-red-500" : ""}
          />
          {error && (
            <p className="text-sm text-red-500 mt-1">{error}</p>
          )}
        </div>
        
        <DialogFooter className="flex justify-between">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleVerify}>
            Verify
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}