import React, { useState, useEffect, useRef } from 'react';
import { useToast } from "@/hooks/use-toast";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@/components/ui/tabs";
import {
  RadioGroup,
  RadioGroupItem,
} from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Lock,
  Unlock,
  Clock,
  Heart,
  Award,
  Star,
  ShieldCheck,
  Save,
  Edit,
  Eye,
  Users,
  Gift,
  Calendar,
  Check,
  AlertTriangle
} from "lucide-react";
import { cn } from "@/lib/utils";

// Mock passcode for demonstration (in real implementation, this would be authenticated securely)
const ADMIN_PASSCODE = "123456";

interface CRPTabContentProps {
  businessAccount: any;
}

export function CRPTabContent({ businessAccount }: CRPTabContentProps) {
  const { toast } = useToast();
  const [isPasscodeDialogOpen, setIsPasscodeDialogOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState('');
  const [passcodeAttempts, setPasscodeAttempts] = useState(0);
  const [isLocked, setIsLocked] = useState(false);
  const [lockTimer, setLockTimer] = useState(0);
  const [editModeTimer, setEditModeTimer] = useState(0);
  const [activeTab, setActiveTab] = useState('loyalty');
  const [loyaltyType, setLoyaltyType] = useState('points');
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const editTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Mock loyalty program data
  const [loyaltyProgram, setLoyaltyProgram] = useState({
    enabled: false,
    name: "InBonaire Rewards",
    type: "points",
    pointsPerDollar: 10,
    redemptionRate: 100, // 100 points = $10
    expiryDays: 365,
    tiers: [
      { name: "Bronze", threshold: 0, benefits: "Basic rewards" },
      { name: "Silver", threshold: 500, benefits: "5% bonus points, Free delivery" },
      { name: "Gold", threshold: 1000, benefits: "10% bonus points, Priority service" },
    ],
    punchCardItems: 10,
    punchCardReward: "Free item",
    customFields: [
      { name: "Birthday", type: "date" },
      { name: "Favorite Dish", type: "text" }
    ],
    promotions: [
      { name: "Birthday Special", rule: "During birthday month", reward: "20% off" },
      { name: "Welcome Bonus", rule: "First visit", reward: "100 points" }
    ]
  });

  // Handle passcode verification
  const verifyPasscode = () => {
    if (isLocked) {
      toast({
        title: "Access Locked",
        description: `Please try again in ${Math.ceil(lockTimer / 60)} minutes.`,
        variant: "destructive"
      });
      return;
    }

    if (passcode === ADMIN_PASSCODE) {
      setIsPasscodeDialogOpen(false);
      setIsEditMode(true);
      setPasscodeAttempts(0);
      setPasscodeError('');
      // Start the 30-minute edit mode timer
      startEditModeTimer();
      toast({
        title: "Edit Mode Activated",
        description: "You can now make changes to the CRP settings for 30 minutes.",
      });
    } else {
      setPasscodeError('Invalid passcode. Please try again.');
      setPasscodeAttempts(prev => prev + 1);
      
      if (passcodeAttempts + 1 >= 3) {
        setIsLocked(true);
        // Lock for 15 minutes (900 seconds)
        setLockTimer(900);
        startLockTimer();
        toast({
          title: "Access Locked",
          description: "Too many failed attempts. Access locked for 15 minutes.",
          variant: "destructive"
        });
      }
    }
    setPasscode('');
  };

  // Start the lock timer
  const startLockTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    timerRef.current = setInterval(() => {
      setLockTimer(prev => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          setIsLocked(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Start the edit mode timer
  const startEditModeTimer = () => {
    // 30 minutes in seconds
    setEditModeTimer(30 * 60);

    if (editTimerRef.current) {
      clearInterval(editTimerRef.current);
    }

    editTimerRef.current = setInterval(() => {
      setEditModeTimer(prev => {
        if (prev <= 1) {
          if (editTimerRef.current) clearInterval(editTimerRef.current);
          setIsEditMode(false);
          toast({
            title: "Edit Mode Expired",
            description: "The edit session has ended. Settings have been saved.",
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Format timer for display
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Clean up timers when component unmounts
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (editTimerRef.current) clearInterval(editTimerRef.current);
    };
  }, []);

  // Handle form input changes
  const handleInputChange = (field: string, value: any) => {
    if (!isEditMode) return;

    setLoyaltyProgram(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // Save changes and exit edit mode
  const saveChanges = () => {
    if (editTimerRef.current) clearInterval(editTimerRef.current);
    setIsEditMode(false);
    setEditModeTimer(0);
    
    // In a real implementation, you would save to database here
    toast({
      title: "Changes Saved",
      description: "Your CRP settings have been updated successfully."
    });
    
    // Log the action for audit trail
    console.log("CRP settings updated by admin", new Date().toISOString());
  };

  return (
    <>
      <Card className="mb-4">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-xl flex items-center">
              Customer Relationship Program
              <Badge className="ml-3" variant={loyaltyProgram.enabled ? "default" : "outline"}>
                {loyaltyProgram.enabled ? "Active" : "Inactive"}
              </Badge>
            </CardTitle>
            <CardDescription>
              Design and manage your loyalty programs, promotions, and customer engagement tools
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {isEditMode ? (
              <Badge variant="outline" className="flex items-center gap-1 bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400">
                <Clock className="h-3.5 w-3.5" />
                Edit Mode Active: {formatTime(editModeTimer)}
              </Badge>
            ) : (
              <Badge variant="outline" className="flex items-center gap-1">
                <Eye className="h-3.5 w-3.5" />
                View Mode
              </Badge>
            )}
            
            {isEditMode ? (
              <Button onClick={saveChanges} className="gap-1">
                <Save className="h-4 w-4" />
                Save Changes
              </Button>
            ) : (
              <Button onClick={() => setIsPasscodeDialogOpen(true)} className="gap-1">
                <Edit className="h-4 w-4" />
                Enter Edit Mode
              </Button>
            )}
          </div>
        </CardHeader>
        
        {isEditMode && (
          <div className="px-6 py-2 bg-amber-50 dark:bg-amber-900/20 border-y border-amber-200 dark:border-amber-800 flex items-center justify-between">
            <div className="flex items-center text-amber-600 dark:text-amber-400 text-sm font-medium">
              <AlertTriangle className="h-4 w-4 mr-2" />
              You are in Edit Mode. Changes will be automatically saved when the session expires.
            </div>
            <Progress 
              value={(editModeTimer / (30 * 60)) * 100} 
              className="w-32 h-2 bg-amber-200 dark:bg-amber-700"
            />
          </div>
        )}
        
        <CardContent className="p-6">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList>
              <TabsTrigger value="loyalty" className="flex items-center gap-1">
                <Heart className="h-4 w-4" />
                Loyalty Program
              </TabsTrigger>
              <TabsTrigger value="promotions" className="flex items-center gap-1">
                <Gift className="h-4 w-4" />
                Promotions
              </TabsTrigger>
              <TabsTrigger value="segments" className="flex items-center gap-1">
                <Users className="h-4 w-4" />
                Customer Segments
              </TabsTrigger>
              <TabsTrigger value="settings" className="flex items-center gap-1">
                <ShieldCheck className="h-4 w-4" />
                Security Settings
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="loyalty" className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">Loyalty Program Setup</h3>
                <div className="flex items-center space-x-2">
                  <Label htmlFor="loyalty-enabled" className="text-sm font-medium">
                    {loyaltyProgram.enabled ? "Program Active" : "Program Inactive"}
                  </Label>
                  <Switch
                    id="loyalty-enabled"
                    checked={loyaltyProgram.enabled}
                    onCheckedChange={(checked) => handleInputChange('enabled', checked)}
                    disabled={!isEditMode}
                  />
                </div>
              </div>
              
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="program-name">Program Name</Label>
                  <Input
                    id="program-name"
                    value={loyaltyProgram.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    disabled={!isEditMode}
                    placeholder="e.g. Star Rewards"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label>Program Type</Label>
                  <RadioGroup 
                    value={loyaltyProgram.type} 
                    onValueChange={(value) => handleInputChange('type', value)}
                    disabled={!isEditMode}
                    className="flex space-x-4"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="points" id="points" />
                      <Label htmlFor="points" className="cursor-pointer">Points</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="tier" id="tier" />
                      <Label htmlFor="tier" className="cursor-pointer">Tiers</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="punch" id="punch" />
                      <Label htmlFor="punch" className="cursor-pointer">Punch Card</Label>
                    </div>
                  </RadioGroup>
                </div>
              </div>
              
              {loyaltyProgram.type === 'points' && (
                <div className="p-4 border rounded-md bg-gray-50 dark:bg-gray-900 space-y-4">
                  <h4 className="font-medium flex items-center">
                    <Star className="h-4 w-4 mr-2 text-amber-500" />
                    Points Program Configuration
                  </h4>
                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label htmlFor="points-per-dollar">Points Per $1 Spent</Label>
                      <Input
                        id="points-per-dollar"
                        type="number"
                        value={loyaltyProgram.pointsPerDollar}
                        onChange={(e) => handleInputChange('pointsPerDollar', parseInt(e.target.value))}
                        disabled={!isEditMode}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="redemption-rate">Points Needed for $10</Label>
                      <Input
                        id="redemption-rate"
                        type="number"
                        value={loyaltyProgram.redemptionRate}
                        onChange={(e) => handleInputChange('redemptionRate', parseInt(e.target.value))}
                        disabled={!isEditMode}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="expiry-days">Points Expire After (Days)</Label>
                      <Input
                        id="expiry-days"
                        type="number"
                        value={loyaltyProgram.expiryDays}
                        onChange={(e) => handleInputChange('expiryDays', parseInt(e.target.value))}
                        disabled={!isEditMode}
                      />
                    </div>
                  </div>
                  
                  <div className="mt-4 p-3 bg-white dark:bg-gray-800 rounded border">
                    <h5 className="text-sm font-medium mb-2">Points Calculation Preview:</h5>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded">
                        <span>Customer spends $10</span>
                        <span className="font-medium">{loyaltyProgram.pointsPerDollar * 10} points</span>
                      </div>
                      <div className="flex justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded">
                        <span>{loyaltyProgram.redemptionRate} points worth</span>
                        <span className="font-medium">$10 reward</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              {loyaltyProgram.type === 'tier' && (
                <div className="p-4 border rounded-md bg-gray-50 dark:bg-gray-900 space-y-4">
                  <h4 className="font-medium flex items-center">
                    <Award className="h-4 w-4 mr-2 text-amber-500" />
                    Tier Program Configuration
                  </h4>
                  
                  <div className="space-y-3">
                    {loyaltyProgram.tiers.map((tier, index) => (
                      <div key={index} className="p-3 border rounded-md bg-white dark:bg-gray-800 flex items-center">
                        <div className={cn(
                          "w-2 h-full mr-3 rounded-full",
                          index === 0 ? "bg-yellow-600" : 
                          index === 1 ? "bg-gray-400" : 
                          "bg-yellow-400"
                        )} />
                        <div className="flex-1 grid grid-cols-3 gap-2">
                          <div className="space-y-1">
                            <Label className="text-xs">Tier Name</Label>
                            <Input 
                              value={tier.name} 
                              disabled={!isEditMode}
                              onChange={(e) => {
                                if (!isEditMode) return;
                                const updatedTiers = [...loyaltyProgram.tiers];
                                updatedTiers[index].name = e.target.value;
                                handleInputChange('tiers', updatedTiers);
                              }}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Spending Threshold ($)</Label>
                            <Input 
                              type="number"
                              value={tier.threshold} 
                              disabled={!isEditMode || index === 0}
                              onChange={(e) => {
                                if (!isEditMode) return;
                                const updatedTiers = [...loyaltyProgram.tiers];
                                updatedTiers[index].threshold = parseInt(e.target.value);
                                handleInputChange('tiers', updatedTiers);
                              }}
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Benefits</Label>
                            <Input 
                              value={tier.benefits} 
                              disabled={!isEditMode}
                              onChange={(e) => {
                                if (!isEditMode) return;
                                const updatedTiers = [...loyaltyProgram.tiers];
                                updatedTiers[index].benefits = e.target.value;
                                handleInputChange('tiers', updatedTiers);
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              {loyaltyProgram.type === 'punch' && (
                <div className="p-4 border rounded-md bg-gray-50 dark:bg-gray-900 space-y-4">
                  <h4 className="font-medium flex items-center">
                    <Check className="h-4 w-4 mr-2 text-amber-500" />
                    Punch Card Configuration
                  </h4>
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="punch-items">Items Needed for Reward</Label>
                      <Input
                        id="punch-items"
                        type="number"
                        value={loyaltyProgram.punchCardItems}
                        onChange={(e) => handleInputChange('punchCardItems', parseInt(e.target.value))}
                        disabled={!isEditMode}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="punch-reward">Reward Description</Label>
                      <Input
                        id="punch-reward"
                        value={loyaltyProgram.punchCardReward}
                        onChange={(e) => handleInputChange('punchCardReward', e.target.value)}
                        disabled={!isEditMode}
                        placeholder="e.g. Free coffee"
                      />
                    </div>
                  </div>
                  
                  <div className="mt-2 flex items-center justify-center space-x-1 py-4">
                    {Array.from({ length: Math.min(loyaltyProgram.punchCardItems, 10) }).map((_, i) => (
                      <div key={i} className="w-8 h-8 rounded-full border-2 border-primary flex items-center justify-center">
                        {i < 3 && <Check className="h-4 w-4 text-primary" />}
                      </div>
                    ))}
                    {loyaltyProgram.punchCardItems > 10 && (
                      <div className="text-sm font-medium ml-1">+{loyaltyProgram.punchCardItems - 10} more</div>
                    )}
                  </div>
                </div>
              )}
              
              <div className="p-4 border rounded-md bg-gray-50 dark:bg-gray-900 space-y-4">
                <h4 className="font-medium">Custom Customer Fields</h4>
                <p className="text-sm text-muted-foreground">
                  Add custom fields to collect additional customer information for your loyalty program
                </p>
                
                <div className="space-y-3">
                  {loyaltyProgram.customFields.map((field, index) => (
                    <div key={index} className="flex items-center space-x-2">
                      <Input 
                        value={field.name} 
                        className="flex-1"
                        disabled={!isEditMode}
                        onChange={(e) => {
                          if (!isEditMode) return;
                          const updatedFields = [...loyaltyProgram.customFields];
                          updatedFields[index].name = e.target.value;
                          handleInputChange('customFields', updatedFields);
                        }}
                      />
                      <select 
                        value={field.type}
                        className="h-10 rounded-md border border-input px-3 py-2"
                        disabled={!isEditMode}
                        onChange={(e) => {
                          if (!isEditMode) return;
                          const updatedFields = [...loyaltyProgram.customFields];
                          updatedFields[index].type = e.target.value;
                          handleInputChange('customFields', updatedFields);
                        }}
                      >
                        <option value="text">Text</option>
                        <option value="number">Number</option>
                        <option value="date">Date</option>
                        <option value="boolean">Yes/No</option>
                      </select>
                      {isEditMode && (
                        <Button 
                          variant="destructive" 
                          size="sm"
                          onClick={() => {
                            const updatedFields = loyaltyProgram.customFields.filter((_, i) => i !== index);
                            handleInputChange('customFields', updatedFields);
                          }}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
                
                {isEditMode && (
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      const updatedFields = [...loyaltyProgram.customFields, { name: "", type: "text" }];
                      handleInputChange('customFields', updatedFields);
                    }}
                  >
                    Add Field
                  </Button>
                )}
              </div>
            </TabsContent>
            
            <TabsContent value="promotions" className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">Promotional Campaigns</h3>
                {isEditMode && (
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      const updatedPromotions = [...loyaltyProgram.promotions, { name: "New Promotion", rule: "", reward: "" }];
                      handleInputChange('promotions', updatedPromotions);
                    }}
                  >
                    Add Promotion
                  </Button>
                )}
              </div>
              
              <div className="space-y-4">
                {loyaltyProgram.promotions.map((promo, index) => (
                  <Card key={index}>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-center">
                        <CardTitle className="text-base">
                          {isEditMode ? (
                            <Input 
                              value={promo.name} 
                              className="text-base font-semibold"
                              onChange={(e) => {
                                const updatedPromotions = [...loyaltyProgram.promotions];
                                updatedPromotions[index].name = e.target.value;
                                handleInputChange('promotions', updatedPromotions);
                              }}
                            />
                          ) : (
                            promo.name
                          )}
                        </CardTitle>
                        {isEditMode && (
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => {
                              const updatedPromotions = loyaltyProgram.promotions.filter((_, i) => i !== index);
                              handleInputChange('promotions', updatedPromotions);
                            }}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="pb-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Eligibility Rule</Label>
                          {isEditMode ? (
                            <Input 
                              value={promo.rule} 
                              onChange={(e) => {
                                const updatedPromotions = [...loyaltyProgram.promotions];
                                updatedPromotions[index].rule = e.target.value;
                                handleInputChange('promotions', updatedPromotions);
                              }}
                              placeholder="e.g. First-time customers"
                            />
                          ) : (
                            <p className="text-sm">{promo.rule}</p>
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label>Reward</Label>
                          {isEditMode ? (
                            <Input 
                              value={promo.reward} 
                              onChange={(e) => {
                                const updatedPromotions = [...loyaltyProgram.promotions];
                                updatedPromotions[index].reward = e.target.value;
                                handleInputChange('promotions', updatedPromotions);
                              }}
                              placeholder="e.g. 20% off"
                            />
                          ) : (
                            <p className="text-sm">{promo.reward}</p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              
              {loyaltyProgram.promotions.length === 0 && (
                <div className="text-center p-8 border rounded-md bg-gray-50 dark:bg-gray-900">
                  <Gift className="mx-auto h-12 w-12 text-muted-foreground mb-3" />
                  <h3 className="text-lg font-medium mb-1">No Promotions Created</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Create targeted promotions based on customer behavior and preferences
                  </p>
                  {isEditMode && (
                    <Button 
                      variant="default"
                      onClick={() => {
                        const updatedPromotions = [...loyaltyProgram.promotions, { name: "New Promotion", rule: "", reward: "" }];
                        handleInputChange('promotions', updatedPromotions);
                      }}
                    >
                      Create Your First Promotion
                    </Button>
                  )}
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="segments" className="space-y-4">
              <div className="text-center p-8 border rounded-md bg-gray-50 dark:bg-gray-900">
                <Users className="mx-auto h-12 w-12 text-muted-foreground mb-3" />
                <h3 className="text-lg font-medium mb-1">Customer Segmentation</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Create targeted customer groups based on purchasing habits, frequency, and preferences
                </p>
                {isEditMode ? (
                  <Button variant="default">Create Customer Segment</Button>
                ) : (
                  <p className="text-sm font-medium">Enter Edit Mode to create segments</p>
                )}
              </div>
            </TabsContent>
            
            <TabsContent value="settings" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Security Settings</CardTitle>
                  <CardDescription>
                    Configure access control and security settings for the CRP module
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-4 border rounded-md">
                    <div>
                      <h4 className="font-medium mb-1">Admin Passcode</h4>
                      <p className="text-sm text-muted-foreground">
                        6-digit code required to make changes to CRP settings
                      </p>
                    </div>
                    {isEditMode ? (
                      <Button variant="outline">Change Passcode</Button>
                    ) : (
                      <Badge variant="outline">●●●●●●</Badge>
                    )}
                  </div>
                  
                  <div className="flex items-center justify-between p-4 border rounded-md">
                    <div>
                      <h4 className="font-medium mb-1">Edit Mode Duration</h4>
                      <p className="text-sm text-muted-foreground">
                        How long edit access remains active after passcode entry
                      </p>
                    </div>
                    <div className="flex items-center">
                      <span className="font-medium mr-3">30 minutes</span>
                      {isEditMode && (
                        <select
                          className="h-10 rounded-md border border-input px-3 py-2"
                          defaultValue="30"
                          disabled
                        >
                          <option value="15">15 minutes</option>
                          <option value="30">30 minutes</option>
                          <option value="60">60 minutes</option>
                        </select>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between p-4 border rounded-md">
                    <div>
                      <h4 className="font-medium mb-1">Audit Logging</h4>
                      <p className="text-sm text-muted-foreground">
                        Record all changes made to CRP settings
                      </p>
                    </div>
                    <Switch
                      checked={true}
                      disabled={!isEditMode}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
        
        <CardFooter className="border-t px-6 py-4 flex justify-between">
          <div className="text-sm text-muted-foreground">
            Last updated: {new Date().toLocaleDateString()}
          </div>
          <div>
            {isEditMode ? (
              <Button variant="ghost" onClick={saveChanges} className="gap-1">
                <Eye className="h-4 w-4" />
                Exit Edit Mode
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => setIsPasscodeDialogOpen(true)}>
                <Lock className="h-4 w-4 mr-1" />
                Enter Admin Mode
              </Button>
            )}
          </div>
        </CardFooter>
      </Card>
      
      {/* Passcode Dialog */}
      <Dialog open={isPasscodeDialogOpen} onOpenChange={setIsPasscodeDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Enter Admin Passcode</DialogTitle>
            <DialogDescription>
              Enter your 6-digit admin passcode to edit CRP settings.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center space-x-2 py-4">
            <div className="grid flex-1 gap-2">
              <Label htmlFor="passcode" className="sr-only">
                Passcode
              </Label>
              <Input
                id="passcode"
                type="password"
                maxLength={6}
                placeholder="••••••"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
              />
              {passcodeError && (
                <p className="text-sm font-medium text-destructive">{passcodeError}</p>
              )}
            </div>
          </div>
          <DialogFooter className="flex items-center justify-between">
            {isLocked ? (
              <div className="text-sm text-destructive flex items-center">
                <Lock className="h-4 w-4 mr-1" />
                Locked for {Math.ceil(lockTimer / 60)} minutes
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {3 - passcodeAttempts} attempts remaining
              </p>
            )}
            <Button
              type="button"
              onClick={verifyPasscode}
              disabled={passcode.length !== 6 || isLocked}
            >
              Verify
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}