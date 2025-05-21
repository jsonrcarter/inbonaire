import { useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Lock,
  Unlock,
  Heart,
  Award,
  Star,
  Gift,
  Check,
  User
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter
} from "@/components/ui/dialog";

// Demo passcode for testing
const ADMIN_PASSCODE = "123456";

interface CRPTabContentProps {
  businessAccount: any;
}

export function CRPTabContent({ businessAccount }: CRPTabContentProps) {
  // State for passcode protection
  const [isPasscodeDialogOpen, setIsPasscodeDialogOpen] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  
  // State for loyalty program
  const [activeProgram, setActiveProgram] = useState('points');
  const [programEnabled, setProgramEnabled] = useState(false);
  const [programName, setProgramName] = useState('InBonaire Rewards');
  const [pointsPerDollar, setPointsPerDollar] = useState(10);
  const [redemptionThreshold, setRedemptionThreshold] = useState(100);
  const [expiryDays, setExpiryDays] = useState(365);

  // Handle passcode verification
  const verifyPasscode = () => {
    if (passcode === ADMIN_PASSCODE) {
      setIsUnlocked(true);
      setIsPasscodeDialogOpen(false);
      setPasscodeError('');
    } else {
      setPasscodeError('Invalid passcode. Please try again.');
    }
    setPasscode('');
  };

  // If the feature is locked, show the locked view
  if (!isUnlocked) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Customer Relationship Program (CRP)</CardTitle>
          <CardDescription>
            Manage your loyalty programs, promotions, and customer engagement tools
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center p-6 border rounded-lg bg-muted/30">
            <Lock className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium">Passcode Protected</h3>
            <p className="text-sm text-muted-foreground mb-4">
              This feature requires admin authentication with a 6-digit passcode
            </p>
            <Button onClick={() => setIsPasscodeDialogOpen(true)}>Enter Passcode</Button>
          </div>
          
          <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
            <h3 className="text-sm font-medium text-amber-800 dark:text-amber-400 mb-2">CRP Features Include:</h3>
            <ul className="text-sm space-y-2 text-amber-700 dark:text-amber-300">
              <li>• Points-based loyalty programs with customizable rewards</li>
              <li>• Customer tier systems with special benefits</li>
              <li>• Punch card systems for repeat customers</li>
              <li>• Targeted promotions based on customer segments</li>
              <li>• Customer data collection and segmentation</li>
            </ul>
          </div>
        </CardContent>
        
        {/* Passcode Dialog */}
        <Dialog open={isPasscodeDialogOpen} onOpenChange={setIsPasscodeDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Enter Admin Passcode</DialogTitle>
              <DialogDescription>
                Please enter the 6-digit passcode to access CRP management features
              </DialogDescription>
            </DialogHeader>
            
            <div className="py-4">
              <Label htmlFor="passcode" className="mb-2 block">
                6-Digit Passcode
              </Label>
              <Input
                id="passcode"
                placeholder="Enter passcode"
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                className={passcodeError ? "border-red-500" : ""}
              />
              {passcodeError && (
                <p className="text-sm text-red-500 mt-1">{passcodeError}</p>
              )}
            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsPasscodeDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={verifyPasscode}>Verify Passcode</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Card>
    );
  }

  // If the feature is unlocked, show the management interface
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              Customer Relationship Program
              <Badge variant={programEnabled ? "default" : "outline"}>
                {programEnabled ? "Active" : "Inactive"}
              </Badge>
            </CardTitle>
            <CardDescription>
              Design and manage your loyalty programs, promotions, and customer engagement tools
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="flex items-center gap-1">
              <Unlock className="h-3.5 w-3.5" />
              Edit Mode
            </Badge>
            <Button 
              variant="outline" 
              onClick={() => setIsUnlocked(false)}
              size="sm"
            >
              Lock Settings
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* Program Type Selector */}
        <div className="flex items-center gap-4 p-4 bg-muted/30 rounded-lg">
          <div className="flex-1">
            <h3 className="text-base font-medium mb-1">Program Type</h3>
            <p className="text-sm text-muted-foreground">Select your loyalty program strategy</p>
          </div>
          <div className="flex gap-2">
            <Button 
              variant={activeProgram === 'points' ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveProgram('points')}
              className="flex items-center gap-1"
            >
              <Star className="h-4 w-4" />
              Points
            </Button>
            <Button 
              variant={activeProgram === 'tier' ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveProgram('tier')}
              className="flex items-center gap-1"
            >
              <Award className="h-4 w-4" />
              Tiers
            </Button>
            <Button 
              variant={activeProgram === 'punch' ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveProgram('punch')}
              className="flex items-center gap-1"
            >
              <Check className="h-4 w-4" />
              Punch Card
            </Button>
          </div>
        </div>
        
        {/* Program Settings */}
        <div className="border rounded-lg p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-medium">Program Settings</h3>
            <div className="flex items-center space-x-2">
              <Label htmlFor="program-enabled" className="text-sm">
                {programEnabled ? "Program Active" : "Program Inactive"}
              </Label>
              <Switch
                id="program-enabled"
                checked={programEnabled}
                onCheckedChange={setProgramEnabled}
              />
            </div>
          </div>
          
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="program-name">Program Name</Label>
                <Input
                  id="program-name"
                  value={programName}
                  onChange={(e) => setProgramName(e.target.value)}
                  placeholder="e.g. Star Rewards"
                />
              </div>
              
              {/* Points Program Specific Fields */}
              {activeProgram === 'points' && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="points-per-dollar">Points Per $1 Spent</Label>
                    <Input
                      id="points-per-dollar"
                      type="number"
                      value={pointsPerDollar}
                      onChange={(e) => setPointsPerDollar(parseInt(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="redemption-threshold">Points Needed for $10 Reward</Label>
                    <Input
                      id="redemption-threshold"
                      type="number"
                      value={redemptionThreshold}
                      onChange={(e) => setRedemptionThreshold(parseInt(e.target.value) || 0)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="expiry-days">Points Expire After (Days)</Label>
                    <Input
                      id="expiry-days"
                      type="number"
                      value={expiryDays}
                      onChange={(e) => setExpiryDays(parseInt(e.target.value) || 0)}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
        
        {/* Points Program Preview Card */}
        {activeProgram === 'points' && programEnabled && (
          <Card className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/50 dark:to-orange-950/50 border border-amber-200 dark:border-amber-800">
            <CardHeader>
              <CardTitle className="text-base font-medium text-amber-800 dark:text-amber-400">
                <Star className="h-4 w-4 inline mr-2" />
                Points Program Preview
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="p-3 bg-white/70 dark:bg-gray-900/70 rounded-lg">
                  <div className="text-muted-foreground mb-1">When a customer spends</div>
                  <div className="text-xl font-semibold">$10.00</div>
                  <div className="text-green-600 dark:text-green-400 mt-1">
                    They earn {pointsPerDollar * 10} points
                  </div>
                </div>
                <div className="p-3 bg-white/70 dark:bg-gray-900/70 rounded-lg">
                  <div className="text-muted-foreground mb-1">Reward threshold</div>
                  <div className="text-xl font-semibold">{redemptionThreshold} points</div>
                  <div className="text-green-600 dark:text-green-400 mt-1">
                    Worth $10.00 in rewards
                  </div>
                </div>
              </div>
              <div className="mt-4 p-3 border border-dashed rounded-lg border-amber-300 dark:border-amber-700 bg-white/50 dark:bg-gray-900/50">
                <div className="text-center text-sm text-amber-800 dark:text-amber-400">
                  Customer needs to spend ${Math.ceil(redemptionThreshold / pointsPerDollar)} to earn a $10 reward
                </div>
              </div>
            </CardContent>
          </Card>
        )}
        
        {/* Current Members Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              <User className="h-4 w-4 inline mr-2" />
              Current Program Members
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center p-4 border border-dashed rounded-lg">
              <div className="text-3xl font-bold text-muted-foreground mb-2">0</div>
              <p className="text-sm text-muted-foreground">
                No members in the program yet. Activate the program to start enrolling customers.
              </p>
            </div>
          </CardContent>
        </Card>
      </CardContent>
      
      <CardFooter className="flex items-center justify-between border-t p-4">
        <Button variant="outline" onClick={() => setIsUnlocked(false)}>
          Exit Edit Mode
        </Button>
        <Button>
          Save Changes
        </Button>
      </CardFooter>
    </Card>
  );
}