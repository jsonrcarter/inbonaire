import { useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, HeartHandshake } from "lucide-react";

interface CRPTabContentProps {
  businessAccount: any;
}

export function CRPTabContent({ businessAccount }: CRPTabContentProps) {
  const [isUnlocked, setIsUnlocked] = useState(false);
  
  // Simple implementation just to make it visible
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
          <HeartHandshake className="h-12 w-12 mx-auto mb-4 text-primary" />
          <h3 className="text-lg font-medium">Customer Relationship Program</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Build customer loyalty with points, rewards, and personalized promotions
          </p>
          <Button onClick={() => setIsUnlocked(!isUnlocked)}>
            {isUnlocked ? "Lock Settings" : "Manage Program"}
          </Button>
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
        
        {isUnlocked && (
          <div className="p-4 border rounded-lg">
            <h3 className="font-medium mb-2">Quick Setup Guide</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Configure your customer loyalty program in just a few steps
            </p>
            <div className="space-y-2">
              <div className="p-3 bg-background rounded-lg border">
                <h4 className="text-sm font-medium">1. Choose your program type</h4>
                <p className="text-xs text-muted-foreground">Points, tiers, or punch cards</p>
              </div>
              <div className="p-3 bg-background rounded-lg border">
                <h4 className="text-sm font-medium">2. Set reward thresholds</h4>
                <p className="text-xs text-muted-foreground">Define when customers earn benefits</p>
              </div>
              <div className="p-3 bg-background rounded-lg border">
                <h4 className="text-sm font-medium">3. Create targeted promotions</h4>
                <p className="text-xs text-muted-foreground">Special offers for loyal customers</p>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}